import { randomBytes, createHmac, timingSafeEqual } from "crypto";
import * as db from "../db";
import { sendTutorSequenceEmail, sendLearnerSequenceEmail, sendWeeklyJobsEmail } from "./email";

const APP_URL = process.env.APP_URL || "https://linguamarket.org";
const jobsEmailSecret = () => process.env.JWT_SECRET || "linguamarket-weekly-jobs";
export function weeklyJobsToken(userId: number) { return `${userId}.${createHmac("sha256", jobsEmailSecret()).update(String(userId)).digest("hex")}`; }
export function verifyWeeklyJobsToken(token: string) { const [rawId, signature] = token.split("."); const userId = Number(rawId); if (!Number.isInteger(userId) || !signature) return null; const expected = createHmac("sha256", jobsEmailSecret()).update(String(userId)).digest("hex"); const a = Buffer.from(signature); const b = Buffer.from(expected); return a.length === b.length && timingSafeEqual(a, b) ? userId : null; }

function daysSince(date: Date | string | null): number {
  if (!date) return 0;
  const ms = Date.now() - new Date(date).getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

async function sendSequenceEmail(
  type: "tutor_activation" | "learner_booking",
  emailNumber: 1 | 2 | 3,
  userId: number,
  name: string,
  email: string,
  redirectPath: string,
) {
  const clickToken = randomBytes(24).toString("hex");
  const trackingUrl = `${APP_URL}/go/${clickToken}`;

  try {
    if (type === "tutor_activation") {
      await sendTutorSequenceEmail(email, name, emailNumber, trackingUrl);
    } else {
      await sendLearnerSequenceEmail(email, name, emailNumber, trackingUrl);
    }
    await db.logSequenceEmail({ userId, sequenceType: type, emailNumber, clickToken, redirectUrl: redirectPath });
    console.error(`[Sequence] Sent ${type} email #${emailNumber} to userId=${userId}`);
  } catch (err: any) {
    console.error(`[Sequence] Failed ${type} #${emailNumber} userId=${userId}:`, err?.message);
  }
}

export async function runEmailSequences() {
  try {
    const dbInstance = await db.getDb();
    if (!dbInstance) return;

    const { tutorProfiles, learnerProfiles, sessions: sessTable, users } = await import("../../drizzle/schema");
    const { eq } = await import("drizzle-orm");
    // Reserve most of the provider's 200/hour allowance for transactional mail.
    let sequenceBudget = 25;

    // ── Tutor Activation Sequence ────────────────────────────────────────────
    const inactiveTutors = await dbInstance.select({
      userId: tutorProfiles.userId,
      createdAt: tutorProfiles.createdAt,
    }).from(tutorProfiles).where(eq((tutorProfiles as any).registrationFeePaid, false));

    for (const tutor of inactiveTutors) {
      const days = daysSince(tutor.createdAt);
      if (days < 3) continue;

      const user = await db.getUserById(tutor.userId);
      if (!user?.email || !user?.name) continue;

      const sent = await db.getSentSequenceEmails(tutor.userId, "tutor_activation");
      const sentNums = new Set(sent.map(s => s.emailNumber));

      if (sequenceBudget > 0 && days >= 3  && !sentNums.has(1)) { await sendSequenceEmail("tutor_activation", 1, tutor.userId, user.name, user.email, "/tutor/registration-fee"); sequenceBudget--; }
      if (sequenceBudget > 0 && days >= 10 && !sentNums.has(2)) { await sendSequenceEmail("tutor_activation", 2, tutor.userId, user.name, user.email, "/tutor/registration-fee"); sequenceBudget--; }
      if (sequenceBudget > 0 && days >= 30 && !sentNums.has(3)) { await sendSequenceEmail("tutor_activation", 3, tutor.userId, user.name, user.email, "/tutor/registration-fee"); sequenceBudget--; }
    }

    // ── Learner First-Booking Sequence ───────────────────────────────────────
    const allLearners = await dbInstance.select({
      userId: learnerProfiles.userId,
      createdAt: learnerProfiles.createdAt,
    }).from(learnerProfiles);

    for (const learner of allLearners) {
      const days = daysSince(learner.createdAt);
      if (days < 3) continue;

      // Check if learner has ever booked
      const booked = await dbInstance.select({ id: sessTable.id }).from(sessTable)
        .where(eq(sessTable.learnerId, learner.userId)).limit(1);
      if (booked.length > 0) continue;

      const user = await db.getUserById(learner.userId);
      if (!user?.email || !user?.name) continue;

      const sent = await db.getSentSequenceEmails(learner.userId, "learner_booking");
      const sentNums = new Set(sent.map(s => s.emailNumber));

      if (sequenceBudget > 0 && days >= 3  && !sentNums.has(1)) { await sendSequenceEmail("learner_booking", 1, learner.userId, user.name, user.email, "/tutors"); sequenceBudget--; }
      if (sequenceBudget > 0 && days >= 10 && !sentNums.has(2)) { await sendSequenceEmail("learner_booking", 2, learner.userId, user.name, user.email, "/tutors"); sequenceBudget--; }
      if (sequenceBudget > 0 && days >= 30 && !sentNums.has(3)) { await sendSequenceEmail("learner_booking", 3, learner.userId, user.name, user.email, "/tutors"); sequenceBudget--; }
    }

    console.error("[Sequence] Run complete.");
  } catch (err: any) {
    console.error("[Sequence] Runner error:", err?.message);
  }
}

export async function runWeeklyJobsRoundup() {
  try {
    if (process.env.WEEKLY_JOBS_EMAILS_ENABLED !== "true") { console.error("[Weekly Jobs] Bulk sending paused pending approval."); return; }
    const database = await db.getDb(); if (!database) return;
    const { users, teachingOpportunities } = await import("../../drizzle/schema");
    const { and, desc, eq, lte, ne, or, sql } = await import("drizzle-orm");
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [recipients, jobs] = await Promise.all([
      // Keep a large safety margin below the host's 200-messages-per-hour limit.
      database.select().from(users).where(and(eq(users.weeklyJobsEmail, true), ne(users.role, "banned"), or(sql`${users.lastWeeklyJobsEmailAt} IS NULL`, lte(users.lastWeeklyJobsEmailAt, cutoff)))).limit(50),
      database.select().from(teachingOpportunities).where(eq(teachingOpportunities.status, "open")).orderBy(desc(teachingOpportunities.createdAt)).limit(6),
    ]);
    if (!jobs.length) return;
    for (const user of recipients) {
      if (!user.email) continue;
      const dashboardUrl = user.userType === "tutor" ? `${APP_URL}/tutor/dashboard?section=jobs` : `${APP_URL}/role-selection`;
      const unsubscribeUrl = `${APP_URL}/jobs/unsubscribe/${weeklyJobsToken(user.id)}`;
      const sent = await sendWeeklyJobsEmail(user.email, user.name || "LinguaMarket member", jobs, dashboardUrl, unsubscribeUrl);
      if (sent) await database.update(users).set({ lastWeeklyJobsEmailAt: new Date() }).where(eq(users.id, user.id));
    }
    console.error(`[Weekly Jobs] Sent ${recipients.length} round-up(s).`);
  } catch (error: any) { console.error("[Weekly Jobs] Runner error:", error?.message); }
}
