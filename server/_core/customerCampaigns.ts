import { and, asc, eq, inArray, lt, lte, ne, or, sql } from "drizzle-orm";
import { basicEmailCampaignRecipients, intasendCheckouts, tutorProfiles, users } from "../../drizzle/schema";
import { getDb } from "../db";
import { weeklyJobsToken } from "./emailSequence";
import { sendCustomerServiceWeekEmail, sendProUpgradePaymentRestoredReminderEmail } from "./email";

export const PRO_RECOVERY_CAMPAIGN_KEY = "pro-payment-restored-reminder-2026-10-09-v1";
export const CUSTOMER_SERVICE_CAMPAIGN_KEY = "customer-service-week-2026-v1";

// Production currently uses a mailbox capped at 200 messages/hour. Keeping 25
// slots free protects password resets, verification, and payment receipts.
export const CUSTOMER_CAMPAIGN_BATCH_SIZE = 175;
export const CUSTOMER_CAMPAIGN_INTERVAL_MS = 65 * 60 * 1000;
const APP_URL = process.env.APP_URL || "https://linguamarket.org";
const CAMPAIGNS = [PRO_RECOVERY_CAMPAIGN_KEY, CUSTOMER_SERVICE_CAMPAIGN_KEY] as const;

let workerRunning = false;

function validEmail(email: string | null): email is string {
  return Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));
}

async function insertRecipients(
  database: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  campaignKey: string,
  recipients: Array<{ id: number; email: string | null; name: string | null }>,
  firstSend: Date,
) {
  for (let offset = 0; offset < recipients.length; offset += 100) {
    await database.insert(basicEmailCampaignRecipients).values(
      recipients.slice(offset, offset + 100).map((user, index) => {
        const position = offset + index;
        const batchNumber = Math.floor(position / CUSTOMER_CAMPAIGN_BATCH_SIZE) + 1;
        return {
          campaignKey,
          userId: user.id,
          email: user.email!.trim().toLowerCase(),
          name: user.name?.trim() || "LinguaMarket member",
          batchNumber,
          scheduledAt: new Date(firstSend.getTime() + (batchNumber - 1) * CUSTOMER_CAMPAIGN_INTERVAL_MS),
        };
      }),
    );
  }
}

/** Freezes both audiences once. The appreciation campaign starts after recovery reminders. */
export async function initializeCustomerCampaigns() {
  const database = await getDb();
  if (!database) throw new Error("Database unavailable");
  const existing = await database.select({ campaignKey: basicEmailCampaignRecipients.campaignKey })
    .from(basicEmailCampaignRecipients)
    .where(inArray(basicEmailCampaignRecipients.campaignKey, [...CAMPAIGNS]))
    .limit(1);
  if (existing.length) return getCustomerCampaignSchedule();

  const [failedAttempts, successfulAttempts, profiles, accounts] = await Promise.all([
    database.select({ userId: intasendCheckouts.userId })
      .from(intasendCheckouts)
      .where(and(eq(intasendCheckouts.purpose, "tutor_registration"), eq(intasendCheckouts.status, "failed"))),
    database.select({ userId: intasendCheckouts.userId })
      .from(intasendCheckouts)
      .where(and(eq(intasendCheckouts.purpose, "tutor_registration"), eq(intasendCheckouts.status, "succeeded"))),
    database.select({ userId: tutorProfiles.userId, paid: tutorProfiles.registrationFeePaid }).from(tutorProfiles),
    database.select({
      id: users.id, email: users.email, name: users.name, role: users.role,
      userType: users.userType, accountTier: users.accountTier,
      loginMethod: users.loginMethod, weeklyJobsEmail: users.weeklyJobsEmail,
      createdAt: users.createdAt,
    }).from(users).orderBy(asc(users.createdAt), asc(users.id)),
  ]);

  const failedIds = new Set(failedAttempts.map(row => row.userId));
  const paidIds = new Set([
    ...successfulAttempts.map(row => row.userId),
    ...profiles.filter(row => row.paid).map(row => row.userId),
  ]);
  const unique = (rows: typeof accounts) => {
    const seen = new Set<string>();
    return rows.filter(row => {
      if (!validEmail(row.email)) return false;
      const email = row.email.trim().toLowerCase();
      if (seen.has(email)) return false;
      seen.add(email);
      return true;
    });
  };

  const proRecovery = unique(accounts.filter(user =>
    user.role !== "banned"
    && user.userType === "tutor"
    && user.accountTier === "basic"
    && user.loginMethod !== "marketer"
    && failedIds.has(user.id)
    && !paidIds.has(user.id)
  ));
  // weeklyJobsEmail is the existing user-controlled non-essential email opt-out.
  const celebration = unique(accounts.filter(user => user.role !== "banned" && user.weeklyJobsEmail));

  const firstSend = new Date(Date.now() + 30_000);
  const recoveryBatchCount = Math.ceil(proRecovery.length / CUSTOMER_CAMPAIGN_BATCH_SIZE);
  const celebrationFirstSend = new Date(firstSend.getTime() + recoveryBatchCount * CUSTOMER_CAMPAIGN_INTERVAL_MS);
  await insertRecipients(database, PRO_RECOVERY_CAMPAIGN_KEY, proRecovery, firstSend);
  await insertRecipients(database, CUSTOMER_SERVICE_CAMPAIGN_KEY, celebration, celebrationFirstSend);
  console.log(`[CustomerCampaigns] Frozen ${proRecovery.length} unpaid failed-Pro recipients and ${celebration.length} appreciation recipients`);
  return getCustomerCampaignSchedule();
}

async function sendWithConcurrency<T>(items: T[], concurrency: number, task: (item: T) => Promise<void>) {
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) await task(items[cursor++]);
  }));
}

async function outstandingCount(database: NonNullable<Awaited<ReturnType<typeof getDb>>>, campaignKey: string) {
  const [row] = await database.select({ count: sql<number>`count(*)` })
    .from(basicEmailCampaignRecipients)
    .where(and(
      eq(basicEmailCampaignRecipients.campaignKey, campaignKey),
      or(
        eq(basicEmailCampaignRecipients.status, "pending"),
        eq(basicEmailCampaignRecipients.status, "sending"),
        and(eq(basicEmailCampaignRecipients.status, "failed"), lt(basicEmailCampaignRecipients.attempts, 3)),
      ),
    ));
  return Number(row?.count || 0);
}

export async function runCustomerCampaignWorker() {
  if (workerRunning) return { accepted: 0, failed: 0, skipped: "already_running" };
  workerRunning = true;
  try {
    const database = await getDb();
    if (!database) return { accepted: 0, failed: 0, skipped: "database_unavailable" };
    let campaignKey: string = PRO_RECOVERY_CAMPAIGN_KEY;
    if (await outstandingCount(database, PRO_RECOVERY_CAMPAIGN_KEY) === 0) campaignKey = CUSTOMER_SERVICE_CAMPAIGN_KEY;

    const due = await database.select().from(basicEmailCampaignRecipients).where(and(
      eq(basicEmailCampaignRecipients.campaignKey, campaignKey),
      lte(basicEmailCampaignRecipients.scheduledAt, new Date()),
      or(
        eq(basicEmailCampaignRecipients.status, "pending"),
        and(eq(basicEmailCampaignRecipients.status, "failed"), lt(basicEmailCampaignRecipients.attempts, 3)),
      ),
    )).orderBy(asc(basicEmailCampaignRecipients.batchNumber), asc(basicEmailCampaignRecipients.id)).limit(CUSTOMER_CAMPAIGN_BATCH_SIZE);
    if (!due.length) return { accepted: 0, failed: 0, skipped: "nothing_due" };

    await database.update(basicEmailCampaignRecipients).set({ status: "sending" })
      .where(inArray(basicEmailCampaignRecipients.id, due.map(row => row.id)));
    let accepted = 0;
    let failed = 0;
    await sendWithConcurrency(due, 5, async recipient => {
      let sent = false;
      let errorMessage: string | null = null;
      try {
        sent = campaignKey === PRO_RECOVERY_CAMPAIGN_KEY
          ? await sendProUpgradePaymentRestoredReminderEmail(recipient.email, recipient.name)
          : await sendCustomerServiceWeekEmail(
            recipient.email,
            recipient.name,
            `${APP_URL}/jobs/unsubscribe/${weeklyJobsToken(recipient.userId)}`,
          );
        if (!sent) errorMessage = "Mail provider did not accept the message";
      } catch (error) {
        errorMessage = error instanceof Error ? error.message : String(error);
      }
      if (sent) accepted += 1; else failed += 1;
      await database.update(basicEmailCampaignRecipients).set({
        status: sent ? "sent" : "failed",
        attempts: recipient.attempts + 1,
        lastError: errorMessage,
        sentAt: sent ? new Date() : null,
      }).where(eq(basicEmailCampaignRecipients.id, recipient.id));
    });
    console.log(`[CustomerCampaigns] ${campaignKey}: provider accepted ${accepted}; failed ${failed}`);
    return { accepted, failed, skipped: null, campaignKey };
  } finally {
    workerRunning = false;
  }
}

export async function getCustomerCampaignSchedule() {
  const database = await getDb();
  if (!database) throw new Error("Database unavailable");
  const rows = await database.select().from(basicEmailCampaignRecipients)
    .where(inArray(basicEmailCampaignRecipients.campaignKey, [...CAMPAIGNS]))
    .orderBy(asc(basicEmailCampaignRecipients.scheduledAt), asc(basicEmailCampaignRecipients.id));
  const grouped = new Map<string, { campaignKey: string; batchNumber: number; scheduledAt: Date; recipients: number; pending: number; accepted: number; failed: number }>();
  for (const row of rows) {
    const key = `${row.campaignKey}:${row.batchNumber}`;
    const item = grouped.get(key) || { campaignKey: row.campaignKey, batchNumber: row.batchNumber, scheduledAt: row.scheduledAt, recipients: 0, pending: 0, accepted: 0, failed: 0 };
    item.recipients += 1;
    if (row.status === "sent") item.accepted += 1;
    else if (row.status === "failed" && row.attempts >= 3) item.failed += 1;
    else item.pending += 1;
    grouped.set(key, item);
  }
  return {
    providerLimit: "200/hour",
    batchSize: CUSTOMER_CAMPAIGN_BATCH_SIZE,
    intervalMinutes: CUSTOMER_CAMPAIGN_INTERVAL_MS / 60_000,
    batches: Array.from(grouped.values()),
  };
}
