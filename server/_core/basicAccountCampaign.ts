import { and, asc, eq, inArray, lte } from "drizzle-orm";
import { basicEmailCampaignRecipients, emailSequenceLogs, intasendCheckouts, tutorProfiles, users } from "../../drizzle/schema";
import { getDb } from "../db";
import { sendBasicTranslationJobsAnnouncementEmail } from "./email";

export const BASIC_CAMPAIGN_KEY = "basic-translation-launch-2026-09-14-v3";
export const BASIC_CAMPAIGN_BATCH_SIZE = 190;
export const BASIC_CAMPAIGN_INTERVAL_MS = 65 * 60 * 1000;
export const BASIC_CAMPAIGN_FIRST_SEND = new Date("2026-09-14T03:00:00.000Z"); // 06:00 EAT
export const BASIC_CAMPAIGN_CUTOFF = new Date("2026-09-13T21:21:14.000Z"); // fixed existing-account snapshot

let workerRunning = false;

export async function initializeBasicAccountCampaign() {
  const database = await getDb();
  if (!database) throw new Error("Database unavailable");
  const existing = await database.select({ id: basicEmailCampaignRecipients.id })
    .from(basicEmailCampaignRecipients)
    .where(eq(basicEmailCampaignRecipients.campaignKey, BASIC_CAMPAIGN_KEY))
    .limit(1);
  if (existing.length) return getBasicAccountCampaignSchedule();

  // Legacy tutors predate accountTier and were defaulted to "pro". Eligibility
  // therefore comes from the source of truth: no successful $1 activation.
  const [tutorAccounts, profiles, successfulCheckouts, convertedActivations] = await Promise.all([
    database.select({
      id: users.id, email: users.email, name: users.name, createdAt: users.createdAt,
      loginMethod: users.loginMethod, accountTier: users.accountTier,
    }).from(users).where(and(
      eq(users.userType, "tutor"),
      eq(users.role, "user"),
      lte(users.createdAt, BASIC_CAMPAIGN_CUTOFF),
    )).orderBy(asc(users.createdAt), asc(users.id)),
    database.select({ userId: tutorProfiles.userId, paid: tutorProfiles.registrationFeePaid }).from(tutorProfiles),
    database.select({ userId: intasendCheckouts.userId }).from(intasendCheckouts).where(and(
      eq(intasendCheckouts.purpose, "tutor_registration"),
      eq(intasendCheckouts.status, "succeeded"),
    )),
    database.select({ userId: emailSequenceLogs.userId }).from(emailSequenceLogs).where(and(
      eq(emailSequenceLogs.sequenceType, "tutor_activation"),
      // A conversion timestamp means activation was completed through a campaign.
      lte(emailSequenceLogs.convertedAt, new Date()),
    )),
  ]);
  const paidTutorIds = new Set<number>([
    ...profiles.filter(profile => profile.paid).map(profile => profile.userId),
    ...successfulCheckouts.map(checkout => checkout.userId),
    ...convertedActivations.map(conversion => conversion.userId),
  ]);
  const eligible = tutorAccounts.filter(user => user.loginMethod !== "marketer" && !paidTutorIds.has(user.id));

  // Legacy accounts were defaulted to Pro when tiers were introduced. Now that
  // unpaid historical tutors are explicitly defined as Basic, normalize them
  // without touching paid, campaign-activated, admin, banned, or marketer users.
  for (let offset = 0; offset < eligible.length; offset += 500) {
    await database.update(users).set({ accountTier: "basic" }).where(
      inArray(users.id, eligible.slice(offset, offset + 500).map(user => user.id)),
    );
  }

  const seenEmails = new Set<string>();
  const recipients = eligible.filter((user) => {
    const email = user.email?.trim().toLowerCase();
    if (!email || !email.includes("@") || seenEmails.has(email)) return false;
    seenEmails.add(email);
    return true;
  });

  for (let offset = 0; offset < recipients.length; offset += 100) {
    await database.insert(basicEmailCampaignRecipients).values(
      recipients.slice(offset, offset + 100).map((user, index) => {
        const position = offset + index;
        const batchNumber = Math.floor(position / BASIC_CAMPAIGN_BATCH_SIZE) + 1;
        return {
          campaignKey: BASIC_CAMPAIGN_KEY,
          userId: user.id,
          email: user.email!.trim().toLowerCase(),
          name: user.name?.trim() || "Tutor",
          batchNumber,
          scheduledAt: new Date(BASIC_CAMPAIGN_FIRST_SEND.getTime() + (batchNumber - 1) * BASIC_CAMPAIGN_INTERVAL_MS),
        };
      }),
    );
  }
  console.log(`[BasicCampaign] Frozen ${recipients.length} recipients in oldest-first order`);
  return getBasicAccountCampaignSchedule();
}

async function sendWithConcurrency<T>(items: T[], concurrency: number, task: (item: T) => Promise<void>) {
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      await task(item);
    }
  }));
}

export async function runBasicAccountCampaignWorker() {
  if (workerRunning) return;
  workerRunning = true;
  try {
    const database = await getDb();
    if (!database) return;
    const due = await database.select().from(basicEmailCampaignRecipients).where(and(
      eq(basicEmailCampaignRecipients.campaignKey, BASIC_CAMPAIGN_KEY),
      eq(basicEmailCampaignRecipients.status, "pending"),
      lte(basicEmailCampaignRecipients.scheduledAt, new Date()),
    )).orderBy(asc(basicEmailCampaignRecipients.batchNumber), asc(basicEmailCampaignRecipients.id)).limit(BASIC_CAMPAIGN_BATCH_SIZE);
    if (!due.length) return;

    await database.update(basicEmailCampaignRecipients)
      .set({ status: "sending" })
      .where(inArray(basicEmailCampaignRecipients.id, due.map(row => row.id)));
    await sendWithConcurrency(due, 5, async (recipient) => {
      let sent = false;
      let errorMessage: string | null = null;
      try {
        sent = await sendBasicTranslationJobsAnnouncementEmail(recipient.email, recipient.name);
        if (!sent) errorMessage = "Mail provider did not accept the message";
      } catch (error) {
        errorMessage = error instanceof Error ? error.message : String(error);
      }
      await database.update(basicEmailCampaignRecipients).set({
        status: sent ? "sent" : "failed",
        attempts: recipient.attempts + 1,
        lastError: errorMessage,
        sentAt: sent ? new Date() : null,
      }).where(eq(basicEmailCampaignRecipients.id, recipient.id));
    });
  } finally {
    workerRunning = false;
  }
}

export async function getBasicAccountCampaignSchedule() {
  const database = await getDb();
  if (!database) throw new Error("Database unavailable");
  const rows = await database.select().from(basicEmailCampaignRecipients)
    .where(eq(basicEmailCampaignRecipients.campaignKey, BASIC_CAMPAIGN_KEY))
    .orderBy(asc(basicEmailCampaignRecipients.batchNumber), asc(basicEmailCampaignRecipients.id));
  const batches = new Map<number, { batchNumber: number; scheduledAt: Date; recipients: number; pending: number; sent: number; failed: number }>();
  for (const row of rows) {
    const batch = batches.get(row.batchNumber) || { batchNumber: row.batchNumber, scheduledAt: row.scheduledAt, recipients: 0, pending: 0, sent: 0, failed: 0 };
    batch.recipients += 1;
    if (row.status === "sent") batch.sent += 1;
    else if (row.status === "failed") batch.failed += 1;
    else batch.pending += 1;
    batches.set(row.batchNumber, batch);
  }
  return { campaignKey: BASIC_CAMPAIGN_KEY, cutoff: BASIC_CAMPAIGN_CUTOFF, total: rows.length, batches: Array.from(batches.values()) };
}
