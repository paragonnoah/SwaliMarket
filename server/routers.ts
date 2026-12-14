import { COOKIE_NAME } from "@shared/const";
import * as mpesa from "./_core/mpesa";
import * as intasend from "./_core/intasend";
import * as pesapal from "./_core/pesapal";
import * as paystack from "./_core/paystack";
import * as email from "./_core/email";
import { getProActivationFeeUsd, getProActivationFeeKes } from "../shared/proPricing";
import { PRIVACY_POLICY_VERSION, TERMS_VERSION } from "../shared/legalVersions";
import * as daily from "./_core/daily";
import { randomBytes, createHash, scryptSync, timingSafeEqual } from "crypto";

// Secure password helpers — scrypt with random salt
// Stored format: "scrypt:<salt_hex>:<hash_hex>"
function hashPasswordSecure(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
function verifyPasswordSecure(password: string, stored: string): boolean {
  if (stored.startsWith("scrypt:")) {
    const [, salt, storedHash] = stored.split(":");
    const hash = scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(storedHash, "hex");
    if (hash.length !== storedBuf.length) return false;
    return timingSafeEqual(hash, storedBuf);
  }
  // Legacy SHA-256 fallback for old accounts
  const legacyHash = createHash("sha256").update(password + "linguamarket_salt_2026").digest("hex");
  return timingSafeEqual(Buffer.from(legacyHash), Buffer.from(stored));
}
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import * as db from "./db";
import { eq, desc, sql, gte, lte, lt, gt, and, or, like } from "drizzle-orm";
import { users as usersTable, sessions as sessionsTable, payments as paymentsTable, payouts as payoutsTable, referrals as referralsTable, walletTransactions as walletTxTable, notifications as notificationsTable, sessionBids as sessionBidsTable, expenses as expensesTable, aiLearningArtifacts, directMessages, sessionSummaries, aiUserSettings, aiUsageLogs, homeworkAssignments, tutorProfiles, tutorVerifications, tutorAvailability, learnerProfiles, learnerVerifications, intasendCheckouts, emailSequenceLogs, teachingOpportunities, opportunityApplications, translationTaskAssignments, marketerDashboardOverrides, paymentFailureNotifications, companyDocuments, companyDocumentShares } from "../drizzle/schema";
import { canAccessSession, canCompleteSession, canReviewSession, passesPayoutAccountGate } from "./securityPolicy";
import { invokeLLM } from "./_core/llm";
import { invokeGeminiAudio } from "./_core/llm";
import { TRANSLATION_WORDS } from "../shared/translationWords";
import { ALL_LANGUAGES } from "../client/src/lib/languages";
import { calculateSessionPayment, extractInsertId, isWithinTutorAvailability, validateBookingStart, validatePesapalResult } from "./sessionBooking";
import { createCompanyDocumentShareToken, hashCompanyDocumentShareToken, isCompanyDocumentShareActive, publicCompanyDocumentShare } from "./companyDocuments";

// Keep the original languages first so previously issued virtual opportunity IDs
// continue to resolve to the same language as the catalogue grows.
const CORE_TRANSLATION_LANGUAGES = ["Swahili", "Kikuyu", "Luo", "Luganda", "Kinyarwanda", "Somali", "Kamba", "Maasai", "Kalenjin", "Meru", "Amharic", "Tigrinya", "Arabic", "French", "English"];
const TRANSLATION_LANGUAGES = [
  ...CORE_TRANSLATION_LANGUAGES,
  ...ALL_LANGUAGES.filter(language => !CORE_TRANSLATION_LANGUAGES.includes(language)),
];

// Admin-only procedure
const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
  }
  return next({ ctx });
});

async function notifyPaymentGatewayFailure(details: { gateway: string; purpose: string; reference: string; userId?: number; userEmail?: string | null; userName?: string | null; error?: string }) {
  try {
    const database = await db.getDb();
    if (!database) return;
    const admins = await database.select({ email: usersTable.email, name: usersTable.name }).from(usersTable).where(eq(usersTable.role, "admin"));
    const messages = admins.filter(admin => admin.email).map(admin => email.sendPaymentGatewayFailureEmail(admin.email!, admin.name || "Administrator", details));
    await Promise.allSettled(messages);
    if (details.userEmail) {
      const sent = await email.sendPaymentGatewayCustomerFailureEmail(details.userEmail, details.userName || "there");
      if (sent && details.userId) {
        await database.insert(paymentFailureNotifications).values({ userId: details.userId, firstFailedReference: details.reference }).onDuplicateKeyUpdate({ set: { sentAt: new Date() } });
      }
    }
  } catch (error) {
    console.error("[Payments] Could not send gateway failure notifications:", error);
  }
}

const redactForAI = (value: unknown) => JSON.parse(JSON.stringify(value).replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[email redacted]").replace(/(?:\+?\d[\s().-]*){8,}/g, "[phone/number redacted]"));

async function structuredAI(userId: number, feature: string, system: string, input: unknown, name: string, schema: Record<string, unknown>) {
  const database = await db.getDb();
  if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
  const [settings] = await database.select().from(aiUserSettings).where(eq(aiUserSettings.userId, userId)).limit(1);
  if (!settings?.consent) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Enable AI and accept the privacy notice before using this feature." });
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const [{ count }] = await database.select({ count: sql<number>`count(*)` }).from(aiUsageLogs).where(and(eq(aiUsageLogs.userId, userId), gte(aiUsageLogs.createdAt, start)));
  if (Number(count) >= settings.dailyLimit) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Daily AI limit reached (${settings.dailyLimit}). Try again tomorrow.` });
  try {
    const safeInput = settings.privacyMode ? redactForAI(input) : input;
    const result = await invokeLLM({ messages: [{ role: "system", content: `${system}\nNever request or expose passwords, payment credentials, government IDs, private contact details, or secrets.` }, { role: "user", content: JSON.stringify(safeInput) }], maxTokens: 1800, responseFormat: { type: "json_schema", json_schema: { name, strict: true, schema } } });
    await database.insert(aiUsageLogs).values({ userId, feature, success: true });
    return JSON.parse(String(result.choices[0]?.message.content || "{}"));
  } catch (error) {
    await database.insert(aiUsageLogs).values({ userId, feature, success: false }).catch(() => {});
    throw error;
  }
}

export async function syncVerificationDocumentStatus(userId: number) {
  const user = await db.getUserById(userId);
  const documents = await db.getVerificationDocuments(userId);
  const latestBySlot = new Map<string, any>();
  for (const document of [...documents].sort((a: any, b: any) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())) {
    const key = String(document.fileKey || "");
    const slot = key.includes(":") ? key.split(":")[0] : `${document.documentType}:${document.id}`;
    if (!latestBySlot.has(slot)) latestBySlot.set(slot, document);
  }
  const latest = Array.from(latestBySlot.values());
  const effectiveLatest = latest.filter(item => !(item.status === "rejected" && latest.some(other =>
    other.documentType === item.documentType
    && other.status !== "rejected"
    && new Date(other.uploadedAt).getTime() > new Date(item.uploadedAt).getTime()
  )));
  const statusFor = (items: any[]) => {
    if (items.some(item => item.status === "rejected")) return "rejected" as const;
    if (items.length && items.every(item => item.status === "approved")) return "approved" as const;
    return "pending" as const;
  };
  const latestReason = effectiveLatest.find(item => item.status === "rejected")?.rejectionReason || null;

  if (user?.userType === "tutor") {
    const nationalIdStatus = statusFor(effectiveLatest.filter(item => item.documentType === "national_id" || item.documentType === "government_id"));
    const selfieStatus = statusFor(effectiveLatest.filter(item => item.documentType === "selfie"));
    const current = await db.getTutorVerification(userId);
    const rejected = nationalIdStatus === "rejected" || selfieStatus === "rejected";
    await db.updateTutorVerification(userId, {
      nationalIdStatus,
      selfieStatus,
      overallStatus: rejected ? "rejected" : current?.overallStatus === "verified" && nationalIdStatus === "approved" && selfieStatus === "approved" ? "verified" : "pending",
      rejectionReason: rejected ? latestReason : (current?.rejectionReason || null),
    });
  } else if (user?.userType === "learner") {
    const governmentIdStatus = statusFor(effectiveLatest.filter(item => item.documentType === "government_id"));
    const current = await db.getLearnerVerification(userId);
    await db.updateLearnerVerification(userId, {
      governmentIdStatus,
      overallStatus: governmentIdStatus === "rejected" ? "rejected" : current?.overallStatus === "verified" && governmentIdStatus === "approved" ? "verified" : "pending",
      rejectionReason: governmentIdStatus === "rejected" ? latestReason : (current?.rejectionReason || null),
    });
  }
}

export async function synchronizeAllVerificationStatuses() {
  const documents = await db.getAllVerificationDocuments();
  const userIds = Array.from(new Set(documents.map(document => document.userId)));
  for (const userId of userIds) await syncVerificationDocumentStatus(userId);
  return { synchronizedUsers: userIds.length };
}

async function reviewPendingDocuments(userId: number, status: "approved" | "rejected", reviewerId: number, reason?: string) {
  const dbInstance = await db.getDb();
  if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
  const { verificationDocuments } = await import("../drizzle/schema");
  await dbInstance.update(verificationDocuments).set({
    status,
    reviewedAt: new Date(),
    reviewedBy: reviewerId,
    rejectionReason: status === "rejected" ? (reason || "Documents not approved") : null,
  }).where(and(eq(verificationDocuments.userId, userId), eq(verificationDocuments.status, "pending")));
}

export const appRouter = router({
  paymentGateways: router({
    availability: publicProcedure.query(() => ({ paystack: paystack.isConfigured() })),
  }),

  system: systemRouter,
  opportunities: router({
    myTranslationHistory: protectedProcedure.query(async ({ ctx }) => {
      const database = await db.getDb();
      if (!database) return [];
      return database
        .select({
          id: translationTaskAssignments.id,
          opportunityId: translationTaskAssignments.opportunityId,
          sourceText: translationTaskAssignments.sourceText,
          sourceLanguage: translationTaskAssignments.sourceLanguage,
          targetLanguage: translationTaskAssignments.targetLanguage,
          reward: translationTaskAssignments.reward,
          platformFee: translationTaskAssignments.platformFee,
          netReward: translationTaskAssignments.netReward,
          submittedText: translationTaskAssignments.submittedText,
          status: translationTaskAssignments.status,
          completedAt: translationTaskAssignments.completedAt,
        })
        .from(translationTaskAssignments)
        .where(and(eq(translationTaskAssignments.tutorId, ctx.user.id), eq(translationTaskAssignments.status, "completed")))
        .orderBy(desc(translationTaskAssignments.completedAt));
    }),
    list: protectedProcedure.query(async ({ ctx }) => {
      const database = await db.getDb(); if (!database) return [];
      // Pro tutors manage only genuine learner bookings in the session tabs.
      if ((ctx.user.accountTier || "pro") === "pro") return [];
      const translationLanguages = TRANSLATION_LANGUAGES;
      const translationCountries = ["Kenya", "China", "United States", "United Kingdom", "Germany", "Canada", "Japan", "France", "India", "Brazil"];
      const virtualBase = 1_000_000;
      const opportunityTotal = 302 + Math.floor(Math.random() * 199);
      const teachingTarget = Math.floor(opportunityTotal / 2);
      const translationTarget = opportunityTotal - teachingTarget;
      const [teachingJobs, learnerTranslationJobs, applications, tasks] = await Promise.all([
        database.select().from(teachingOpportunities).where(and(eq(teachingOpportunities.status, "open"), eq(teachingOpportunities.opportunityType, "teaching"))).orderBy(sql`RAND()`).limit(teachingTarget),
        database.select().from(teachingOpportunities).where(and(eq(teachingOpportunities.status, "open"), eq(teachingOpportunities.opportunityType, "translation"))).orderBy(sql`RAND()`).limit(Math.min(40, translationTarget)),
        database.select().from(opportunityApplications).where(eq(opportunityApplications.tutorId, ctx.user.id)),
        database.select().from(translationTaskAssignments).where(and(eq(translationTaskAssignments.tutorId, ctx.user.id), sql`${translationTaskAssignments.status} <> 'completed'`)),
      ]);
      const chosen = new Set<number>();
      tasks.slice(-translationTarget).forEach(task => {
        const index = task.opportunityId - virtualBase;
        if (index >= 0 && index < translationLanguages.length * TRANSLATION_WORDS.length) chosen.add(index);
      });
      const generatedTranslationTarget = Math.max(0, translationTarget - learnerTranslationJobs.length);
      while (chosen.size < generatedTranslationTarget) chosen.add(Math.floor(Math.random() * (translationLanguages.length * TRANSLATION_WORDS.length)));
      const translationJobs = Array.from(chosen).slice(0, generatedTranslationTarget).map(index => {
        const languageIndex = Math.floor(index / TRANSLATION_WORDS.length);
        const wordIndex = index % TRANSLATION_WORDS.length;
        const targetLanguage = translationLanguages[languageIndex];
        const sourceText = TRANSLATION_WORDS[wordIndex];
        return { id: virtualBase + index, title: `Translate “${sourceText}” into ${targetLanguage}`, opportunityType: "translation" as const, language: "English", learnerCountry: translationCountries[index % translationCountries.length], sourceText, targetLanguage, learnerProfile: `Short ${targetLanguage} vocabulary translation`, goal: `Provide an accurate natural translation for “${sourceText}”`, level: "Micro-task", hourlyRate: ["0.10", "0.11", "0.12", "0.13"][index % 4], rateUnit: "task" as const, status: "open" as const, createdAt: new Date(), updatedAt: new Date() };
      });
      const applicationMap = new Map(applications.map(application => [application.opportunityId, application.status]));
      const taskMap = new Map(tasks.map(task => [task.opportunityId, { id: task.id, status: task.status, submittedText: task.submittedText }]));
      const decorate = (job: any) => ({ ...job, applicationStatus: job.opportunityType === "translation" ? null : (applicationMap.get(job.id) || null), task: taskMap.get(job.id) || null });
      const basic = [...learnerTranslationJobs, ...translationJobs].map(decorate).sort((a, b) => Number(Boolean(b.task)) - Number(Boolean(a.task)));
      const pro = teachingJobs.map(decorate);
      // If either source is unexpectedly undersupplied, trim the larger pool to
      // the maximum that can still be displayed without a run of three.
      if (basic.length > (pro.length + 1) * 2) basic.splice((pro.length + 1) * 2);
      if (pro.length > (basic.length + 1) * 2) pro.splice((basic.length + 1) * 2);
      const mixed: any[] = [];
      while (basic.length || pro.length) {
        const last = mixed[mixed.length - 1]?.opportunityType;
        const previous = mixed[mixed.length - 2]?.opportunityType;
        const mustSwitch = last && last === previous;
        let source: any[];
        if (mustSwitch) source = last === "translation" ? pro : basic;
        else source = Math.random() < 0.5 ? basic : pro;
        if (!source.length) source = source === basic ? pro : basic;
        mixed.push(source.shift());
      }
      return mixed;
    }),
    claimTranslation: protectedProcedure.input(z.object({ opportunityId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      if (ctx.user.userType !== "tutor" || ctx.user.accountTier !== "basic") throw new TRPCError({ code: "FORBIDDEN", message: "Basic tutor account required." });
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [lastCompleted] = await database.select({ completedAt: translationTaskAssignments.completedAt }).from(translationTaskAssignments).where(and(eq(translationTaskAssignments.tutorId, ctx.user.id), eq(translationTaskAssignments.status, "completed"))).orderBy(desc(translationTaskAssignments.completedAt)).limit(1);
      if (lastCompleted?.completedAt) {
        const availableAt = new Date(lastCompleted.completedAt).getTime() + 19 * 60 * 60 * 1000;
        const remainingMs = availableAt - Date.now();
        if (remainingMs > 0) {
          const hours = Math.floor(remainingMs / 3600000);
          const minutes = Math.ceil((remainingMs % 3600000) / 60000);
          throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Basic accounts can complete only 1 translation task every 19 hours. Your next task will be available in ${hours}h ${minutes}m.` });
        }
      }
      const virtualIndex = input.opportunityId - 1_000_000;
      if (virtualIndex < 0) {
        const [learnerTask] = await database.select().from(teachingOpportunities).where(and(eq(teachingOpportunities.id, input.opportunityId), eq(teachingOpportunities.opportunityType, "translation"), eq(teachingOpportunities.status, "open"))).limit(1);
        if (!learnerTask) throw new TRPCError({ code: "NOT_FOUND", message: "This translation request is no longer available." });
        if (!learnerTask.sourceText || !learnerTask.targetLanguage) throw new TRPCError({ code: "BAD_REQUEST", message: "This translation task is incomplete." });
        await database.insert(translationTaskAssignments).values({ opportunityId: learnerTask.id, tutorId: ctx.user.id, sourceText: learnerTask.sourceText, sourceLanguage: learnerTask.language || "English", targetLanguage: learnerTask.targetLanguage, reward: learnerTask.hourlyRate, origin: "system", status: "claimed" }).onDuplicateKeyUpdate({ set: { opportunityId: learnerTask.id } });
        const [task] = await database.select({ id: translationTaskAssignments.id, status: translationTaskAssignments.status }).from(translationTaskAssignments).where(and(eq(translationTaskAssignments.opportunityId, learnerTask.id), eq(translationTaskAssignments.tutorId, ctx.user.id))).limit(1);
        return { success: true, taskId: task.id, status: task.status };
      }
      if (virtualIndex >= TRANSLATION_LANGUAGES.length * TRANSLATION_WORDS.length) throw new TRPCError({ code: "BAD_REQUEST", message: "This task is not available." });
      const languages = TRANSLATION_LANGUAGES;
      const languageIndex = Math.floor(virtualIndex / TRANSLATION_WORDS.length);
      const wordIndex = virtualIndex % TRANSLATION_WORDS.length;
      await database.insert(translationTaskAssignments).values({ opportunityId: input.opportunityId, tutorId: ctx.user.id, sourceText: TRANSLATION_WORDS[wordIndex], sourceLanguage: "English", targetLanguage: languages[languageIndex], reward: ["0.10", "0.11", "0.12", "0.13"][virtualIndex % 4], origin: "system", status: "claimed" }).onDuplicateKeyUpdate({ set: { opportunityId: input.opportunityId } });
      const [task] = await database.select({ id: translationTaskAssignments.id, status: translationTaskAssignments.status }).from(translationTaskAssignments).where(and(eq(translationTaskAssignments.opportunityId, input.opportunityId), eq(translationTaskAssignments.tutorId, ctx.user.id))).limit(1);
      return { success: true, taskId: task.id, status: task.status };
    }),
    submitTranslation: protectedProcedure.input(z.object({ taskId: z.number().int().positive(), translation: z.string().trim().min(1).max(1000) })).mutation(async ({ ctx, input }) => {
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      return database.transaction(async tx => {
        await tx.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.id, ctx.user.id)).limit(1).for("update");
        const [task] = await tx.select().from(translationTaskAssignments).where(and(eq(translationTaskAssignments.id, input.taskId), eq(translationTaskAssignments.tutorId, ctx.user.id))).limit(1).for("update");
        if (!task) throw new TRPCError({ code: "NOT_FOUND", message: "Translation task not found." });
        if (task.status === "completed") return { success: true, alreadyCompleted: true, reward: task.reward };
        const now = new Date();
        if (task.origin === "learner") {
          await tx.update(translationTaskAssignments).set({ submittedText: input.translation, status: "submitted", submittedAt: now }).where(eq(translationTaskAssignments.id, task.id));
          return { success: true, submitted: true, reward: task.reward };
        }
        if (ctx.user.accountTier === "basic") {
          const [lastCompleted] = await tx.select({ completedAt: translationTaskAssignments.completedAt }).from(translationTaskAssignments).where(and(eq(translationTaskAssignments.tutorId, ctx.user.id), eq(translationTaskAssignments.status, "completed"))).orderBy(desc(translationTaskAssignments.completedAt)).limit(1);
          if (lastCompleted?.completedAt) {
            const availableAt = new Date(lastCompleted.completedAt).getTime() + 19 * 60 * 60 * 1000;
            const remainingMs = availableAt - Date.now();
            if (remainingMs > 0) {
              const hours = Math.floor(remainingMs / 3600000);
              const minutes = Math.ceil((remainingMs % 3600000) / 60000);
              throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Basic accounts can complete only 1 translation task every 19 hours. Your next task will be available in ${hours}h ${minutes}m.` });
            }
          }
        }
        const grossReward = Number(task.reward);
        const platformFee = Number((grossReward * 0.20).toFixed(2));
        const netReward = Number((grossReward - platformFee).toFixed(2));
        await tx.update(translationTaskAssignments).set({ submittedText: input.translation, status: "completed", submittedAt: now, completedAt: now, platformFee: platformFee.toFixed(2), netReward: netReward.toFixed(2) }).where(eq(translationTaskAssignments.id, task.id));
        await tx.update(usersTable).set({ walletBalance: sql`walletBalance + ${netReward}` }).where(eq(usersTable.id, ctx.user.id));
        await tx.insert(walletTxTable).values({ userId: ctx.user.id, type: "earning", amount: netReward.toFixed(2), description: `Translation earning — gross $${grossReward.toFixed(2)}, 20% platform fee $${platformFee.toFixed(2)}`, relatedId: task.id });
        await tx.insert(expensesTable).values({ category: "Translation task rewards", description: `Net tutor reward for system-funded translation task #${task.id} (after 20% platform fee)`, amount: netReward.toFixed(2), currency: "USD", date: now.toISOString().slice(0, 10), createdBy: ctx.user.id });
        await tx.insert(notificationsTable).values({ userId: ctx.user.id, type: "payment", title: "Translation completed", message: `$${netReward.toFixed(2)} was added to your wallet after the 20% platform fee ($${platformFee.toFixed(2)}).`, relatedEntityId: task.id, relatedEntityType: "translation_task" });
        return { success: true, completed: true, reward: netReward.toFixed(2), grossReward: grossReward.toFixed(2), platformFee: platformFee.toFixed(2) };
      });
    }),
    applyToJob: protectedProcedure.input(z.object({ opportunityId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      if (ctx.user.userType !== "tutor") throw new TRPCError({ code: "FORBIDDEN", message: "Complete tutor registration before applying." });
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const isVirtualTranslation = input.opportunityId >= 1_000_000 && input.opportunityId < 1_000_000 + (TRANSLATION_LANGUAGES.length * TRANSLATION_WORDS.length);
      const [storedJob] = isVirtualTranslation ? [] : await database.select().from(teachingOpportunities).where(and(eq(teachingOpportunities.id, input.opportunityId), eq(teachingOpportunities.status, "open"))).limit(1);
      const job = isVirtualTranslation ? { opportunityType: "translation" as const } : storedJob;
      if (!job) throw new TRPCError({ code: "NOT_FOUND", message: "This opportunity is no longer open." });
      const [profile] = await database.select({ paid: tutorProfiles.registrationFeePaid }).from(tutorProfiles).where(eq(tutorProfiles.userId, ctx.user.id)).limit(1);
      const registrationFeeWaived = ctx.user.loginMethod === "marketer";
      const isBasicTranslation = ctx.user.accountTier === "basic" && job.opportunityType === "translation";
      if (!isBasicTranslation && !registrationFeeWaived && !profile?.paid) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Upgrade to Pro and pay the tutor registration fee before applying for teaching jobs." });
      }
      if (job.opportunityType === "teaching") {
        const verification = await db.getTutorVerification(ctx.user.id);
        if (verification?.overallStatus !== "verified") throw new TRPCError({ code: "FORBIDDEN", message: "Complete tutor verification before applying for teaching jobs." });
      }
      await database.insert(opportunityApplications).values({ opportunityId: input.opportunityId, tutorId: ctx.user.id, status: "queued" }).onDuplicateKeyUpdate({ set: { status: "queued" } });
      return { success: true, status: "queued" as const };
    }),
    withdraw: protectedProcedure.input(z.object({ opportunityId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await database.update(opportunityApplications).set({ status: "withdrawn" }).where(and(eq(opportunityApplications.opportunityId, input.opportunityId), eq(opportunityApplications.tutorId, ctx.user.id)));
      return { success: true };
    }),
  }),
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),

    register: publicProcedure
      .input(z.object({
        email: z.string().trim().toLowerCase().email("Enter a valid email address"),
        password: z.string().min(6),
        name: z.string().trim().min(1, "Enter your full name"),
        acceptTerms: z.literal(true),
        acceptPrivacy: z.literal(true),
        referralCode: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const existing = await db.getUserByEmail(input.email);
        if (existing) throw new TRPCError({ code: "CONFLICT", message: "An account with this email already exists" });

        // Generate unique referral code: username prefix + 4 random hex chars
        const nameSlug = input.name.split(" ")[0].replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 8);
        const newReferralCode = `${nameSlug}-${randomBytes(2).toString("hex").toUpperCase()}`;

        // Look up who referred them
        let referrerId: number | undefined;
        if (input.referralCode) {
          const dbInstance = await db.getDb();
          if (dbInstance) {
            const [referrer] = await dbInstance.select().from(usersTable)
              .where(eq(usersTable.referralCode, input.referralCode)).limit(1);
            if (referrer) referrerId = referrer.id;
          }
        }

        const openId = `local_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        const acceptedAt = new Date();
        await db.upsertUser({
          openId, name: input.name, email: input.email, loginMethod: "email",
          lastSignedIn: new Date(), passwordHash: hashPasswordSecure(input.password),
          referralCode: newReferralCode,
          termsAcceptedAt: acceptedAt,
          privacyAcceptedAt: acceptedAt,
          termsVersion: TERMS_VERSION,
          privacyVersion: PRIVACY_POLICY_VERSION,
          ...(referrerId ? { referredBy: referrerId } : {}),
        } as any);

        const user = await db.getUserByEmail(input.email);
        if (!user) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "User creation failed" });

        // Create pending referral record
        if (referrerId) {
          const dbInstance = await db.getDb();
          if (dbInstance) {
            await dbInstance.insert(referralsTable).values({
              referrerId, referredId: user.id, bonusAmount: "5.00", status: "pending",
            });
          }
        }

        const { createSessionToken } = await import("./_core/auth");
        const { ONE_YEAR_MS } = await import("@shared/const");
        const token = await createSessionToken(user.id, input.email, input.name);
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: ONE_YEAR_MS });
        return { success: true, user: { id: user.id, email: user.email, name: user.name, role: (user as any).role } };
      }),

    login: publicProcedure
      .input(z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address"), password: z.string().min(1) }))
      .mutation(async ({ ctx, input }) => {
        const user = await db.getUserByEmail(input.email);
        if (!user || !(user as any).passwordHash) throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password" });
        if (!(user as any).role || (user as any).role === "banned") throw new TRPCError({ code: "FORBIDDEN", message: "Your account has been suspended. Contact support@linguamarket.org" });
        if (!verifyPasswordSecure(input.password, (user as any).passwordHash)) throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password" });
        // Re-hash with scrypt if account still uses legacy SHA-256
        if (!(user as any).passwordHash.startsWith("scrypt:")) {
          await db.updateUser(user.id, { passwordHash: hashPasswordSecure(input.password) });
        }
        await db.updateUser(user.id, { lastSignedIn: new Date() });
        const { createSessionToken } = await import("./_core/auth");
        const { ONE_YEAR_MS } = await import("@shared/const");
        const token = await createSessionToken(user.id, user.email!, user.name!);
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: ONE_YEAR_MS });
        return { success: true, user: { id: user.id, email: user.email, name: user.name, userType: user.userType, role: (user as any).role } };
      }),

    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, cookieOptions);
      return { success: true } as const;
    }),

    // One-time admin setup — only works if no admin exists yet
    makeAdmin: publicProcedure
      .input(z.object({ email: z.string().email(), secret: z.string() }))
      .mutation(async ({ input }) => {
        const SETUP_SECRET = process.env.JWT_SECRET?.slice(0, 16) || "linguamarket2026";
        if (input.secret !== SETUP_SECRET) throw new TRPCError({ code: "FORBIDDEN", message: "Invalid secret" });
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [existingAdmin] = await dbInstance.select().from(usersTable).where(eq((usersTable as any).role, "admin")).limit(1);
        if (existingAdmin) throw new TRPCError({ code: "FORBIDDEN", message: "Admin already exists" });
        const user = await db.getUserByEmail(input.email);
        if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "No account found with that email" });
        await db.updateUser(user.id, { role: "admin" } as any);
        return { success: true, message: `${user.email} is now admin` };
      }),
  }),

  // User Role Selection
  user: router({
    updatePreferences: protectedProcedure.input(z.object({
      language: z.enum(["en","sw","fr","es","de","ar","hi","zh-CN"]),
      currency: z.string().regex(/^[A-Z]{3}$/),
      timezone: z.string().min(1).max(80),
    })).mutation(async ({ ctx, input }) => {
      await db.updateUser(ctx.user.id, {
        preferredLanguage: input.language,
        preferredCurrency: input.currency,
        preferredTimezone: input.timezone,
      } as any);
      return { success: true } as const;
    }),

    setUserType: protectedProcedure
      .input(z.object({ userType: z.enum(["tutor", "learner"]), accountTier: z.enum(["basic", "pro"]).optional() }))
      .mutation(async ({ ctx, input }) => {
        const user = ctx.user;
        if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });

        // Update user type in the users table
        const dbInstance = await db.getDb();
        if (dbInstance) {
          await dbInstance.update(usersTable).set({ userType: input.userType, ...(input.userType === "tutor" && input.accountTier ? { accountTier: input.accountTier } : {}) }).where(eq(usersTable.id, user.id));
        }

        // Create profile based on user type
        if (input.userType === "tutor") {
          const existingProfile = await db.getTutorProfile(user.id);
          if (!existingProfile) {
            await db.createTutorProfile(user.id, {
              bio: "",
              languages: JSON.stringify([]),
              yearsOfExperience: 0,
              hourlyRate: "20.00",
            });
          }
          const existingVerification = await db.getTutorVerification(user.id);
          if (!existingVerification) {
            await db.createTutorVerification(user.id);
          }
        } else if (input.userType === "learner") {
          const existingProfile = await db.getLearnerProfile(user.id);
          if (!existingProfile) {
            await db.createLearnerProfile(user.id, {
              bio: "",
              proficiencyLevel: "beginner",
              learningGoals: JSON.stringify([]),
            });
          }
          const existingVerification = await db.getLearnerVerification(user.id);
          if (!existingVerification) {
            await db.createLearnerVerification(user.id);
          }
        }

        return { success: true, userType: input.userType, accountTier: input.accountTier };
      }),

    getTutorProfile: protectedProcedure
      .query(async ({ ctx }) => {
        const profile = await db.getTutorProfile(ctx.user.id);
        const verification = await db.getTutorVerification(ctx.user.id);
        return { profile, verification };
      }),

    getLearnerProfile: protectedProcedure
      .query(async ({ ctx }) => {
        const profile = await db.getLearnerProfile(ctx.user.id);
        const verification = await db.getLearnerVerification(ctx.user.id);
        return { profile, verification };
      }),

    updateTutorProfile: protectedProcedure
      .input(z.object({
        bio: z.string().optional(),
        languages: z.array(z.string()).optional(),
        yearsOfExperience: z.number().optional(),
        countryOfOrigin: z.string().optional(),
        city: z.string().optional(),
        qualification: z.string().optional(),
        teachingCertificate: z.boolean().optional(),
        hourlyRate: z.string().optional(),
        avatarUrl: z.string().optional(),
        cvUrl: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const updateData: any = {};
        if (input.bio !== undefined) updateData.bio = input.bio;
        if (input.languages !== undefined) updateData.languages = JSON.stringify(input.languages);
        if (input.yearsOfExperience !== undefined) updateData.yearsOfExperience = input.yearsOfExperience;
        if (input.countryOfOrigin !== undefined) updateData.countryOfOrigin = input.countryOfOrigin;
        if (input.city !== undefined) updateData.city = input.city;
        if (input.qualification !== undefined) updateData.qualification = input.qualification;
        if (input.teachingCertificate !== undefined) updateData.teachingCertificate = input.teachingCertificate;
        if (input.avatarUrl !== undefined) updateData.avatarUrl = input.avatarUrl;
        if (input.cvUrl !== undefined) updateData.cvUrl = input.cvUrl;
        if (input.hourlyRate !== undefined) {
          const rate = Math.max(5, parseFloat(input.hourlyRate) || 5);
          updateData.hourlyRate = rate.toFixed(2);
        }

        await db.updateTutorProfile(ctx.user.id, updateData);
        return { success: true };
      }),

    updatePersonalInfo: protectedProcedure
      .input(z.object({
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        phoneNumber: z.string().min(7),
        dateOfBirth: z.string(),
        gender: z.enum(["male","female","other","prefer_not_to_say"]),
        nationalIdNumber: z.string().optional(),
        onboardingComplete: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await db.updateUser(ctx.user.id, {
          firstName: input.firstName,
          lastName: input.lastName,
          phoneNumber: input.phoneNumber,
          dateOfBirth: input.dateOfBirth,
          gender: input.gender,
          nationalIdNumber: input.nationalIdNumber,
          onboardingComplete: input.onboardingComplete ?? false,
        });
        return { success: true };
      }),

    updateLearnerProfile: protectedProcedure
      .input(z.object({
        bio: z.string().optional(),
        proficiencyLevel: z.enum(["beginner", "intermediate", "advanced"]).optional(),
        learningGoals: z.array(z.string()).optional(),
        countryOfOrigin: z.string().optional(),
        targetLanguage: z.string().optional(),
        city: z.string().optional(),
        currentLevel: z.enum(["complete_beginner","beginner","intermediate","advanced","native"]).optional(),
        learningPurpose: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const updateData: any = {};
        if (input.bio !== undefined) updateData.bio = input.bio;
        if (input.proficiencyLevel !== undefined) updateData.proficiencyLevel = input.proficiencyLevel;
        if (input.learningGoals !== undefined) updateData.learningGoals = JSON.stringify(input.learningGoals);
        if (input.countryOfOrigin !== undefined) updateData.countryOfOrigin = input.countryOfOrigin;
        if (input.targetLanguage !== undefined) updateData.targetLanguage = input.targetLanguage;
        if (input.city !== undefined) updateData.city = input.city;
        if (input.currentLevel !== undefined) updateData.currentLevel = input.currentLevel;
        if (input.learningPurpose !== undefined) updateData.learningPurpose = input.learningPurpose;

        await db.updateLearnerProfile(ctx.user.id, updateData);
        return { success: true };
      }),
  }),

  // Country-based one-time Pro activation fee; Pesapal checkout is denominated in KES.
  registrationFee: router({
    getStatus: protectedProcedure
      .query(async ({ ctx }) => {
        const profile = await db.getTutorProfile(ctx.user.id);
        const activationFeeUsd = getProActivationFeeUsd(profile?.countryOfOrigin);
        const marketerWaiver = ctx.user.loginMethod === "marketer";
        const basicWaiver = ctx.user.accountTier === "basic";
        return {
          paid: basicWaiver || marketerWaiver || ((profile as any)?.registrationFeePaid ?? false),
          actualPaid: (profile as any)?.registrationFeePaid ?? false,
          waived: basicWaiver || marketerWaiver,
          accountTier: ctx.user.accountTier || "pro",
          ref: (profile as any)?.registrationFeeRef ?? null,
          phone: (profile as any)?.mpesaPhone ?? null,
          country: profile?.countryOfOrigin ?? null,
          activationFeeUsd,
          activationFeeKes: Math.round(activationFeeUsd * 130),
        };
      }),

    initializeIntasend: protectedProcedure
      .mutation(async () => {
        throw new TRPCError({ code: "FORBIDDEN", message: "IntaSend checkout is unavailable. Please use PesaPal." });
      }),

    initializePesapal: protectedProcedure.mutation(async ({ ctx }) => {
      if (!ctx.user.email) throw new TRPCError({ code: "BAD_REQUEST", message: "Email required for payment" });
      const profile = await db.getTutorProfile(ctx.user.id);
      const activationFeeUsd = getProActivationFeeUsd(profile?.countryOfOrigin);
      const activationFeeKes = getProActivationFeeKes(profile?.countryOfOrigin);
      const reference = pesapal.generateReference("REG");
      const siteUrl = process.env.SITE_URL || "https://linguamarket.org";
      try {
        const result = await pesapal.initializeCheckout({
          reference,
          email: ctx.user.email,
          amount: activationFeeKes,
          currency: "KES",
          description: `LinguaMarket Pro Activation Fee ($${activationFeeUsd.toFixed(2)})`,
          callbackUrl: `${siteUrl}/tutor/registration-fee?provider=pesapal&ref=${reference}`,
          cancellationUrl: `${siteUrl}/tutor/registration-fee?upgrade=pro`,
          firstName: ctx.user.name || undefined,
        });
        await db.createIntasendCheckout({
          reference, checkoutId: result.trackingId, signature: "pesapal",
          purpose: "tutor_registration", userId: ctx.user.id,
          amount: activationFeeKes.toFixed(2), currency: "KES", amountUSD: activationFeeUsd.toFixed(2),
        });
        return { reference, authorizationUrl: result.url };
      } catch (error: any) {
        await db.createIntasendCheckout({ reference, checkoutId: `failed-${reference}`, signature: "pesapal", purpose: "tutor_registration", userId: ctx.user.id, amount: activationFeeKes.toFixed(2), currency: "KES", amountUSD: activationFeeUsd.toFixed(2), status: "failed" }).catch(() => {});
        await notifyPaymentGatewayFailure({ gateway: "PesaPal", purpose: "Pro tutor activation", reference, userId: ctx.user.id, userEmail: ctx.user.email, userName: ctx.user.name, error: error?.message });
        throw new TRPCError({ code: "BAD_GATEWAY", message: error?.message || "PesaPal is temporarily unavailable" });
      }
    }),

    initializePaystack: protectedProcedure.mutation(async ({ ctx }) => {
      if (!ctx.user.email) throw new TRPCError({ code: "BAD_REQUEST", message: "Email required for payment" });
      const profile = await db.getTutorProfile(ctx.user.id);
      const activationFeeUsd = getProActivationFeeUsd(profile?.countryOfOrigin);
      const activationFeeKes = getProActivationFeeKes(profile?.countryOfOrigin);
      const reference = pesapal.generateReference("REGPS");
      const siteUrl = process.env.SITE_URL || "https://linguamarket.org";
      try {
        const result = await paystack.initializeCheckout({
          reference, email: ctx.user.email, amountMinor: Math.round(activationFeeKes * 100), currency: "KES",
          description: `LinguaMarket Pro Activation Fee ($${activationFeeUsd.toFixed(2)})`,
          callbackUrl: `${siteUrl}/tutor/registration-fee?provider=paystack&ref=${encodeURIComponent(reference)}`,
          metadata: { userId: ctx.user.id, purpose: "tutor_registration" },
        });
        await db.createIntasendCheckout({
          reference, checkoutId: result.reference, signature: "paystack", purpose: "tutor_registration",
          userId: ctx.user.id, amount: activationFeeKes.toFixed(2), currency: "KES", amountUSD: activationFeeUsd.toFixed(2),
        });
        return { reference, authorizationUrl: result.url };
      } catch (error: any) {
        await db.createIntasendCheckout({ reference, checkoutId: reference, signature: "paystack", purpose: "tutor_registration", userId: ctx.user.id, amount: activationFeeKes.toFixed(2), currency: "KES", amountUSD: activationFeeUsd.toFixed(2), status: "failed" }).catch(() => {});
        await notifyPaymentGatewayFailure({ gateway: "Paystack", purpose: "Pro tutor activation", reference, userId: ctx.user.id, userEmail: ctx.user.email, userName: ctx.user.name, error: error?.message });
        throw new TRPCError({ code: "BAD_GATEWAY", message: error?.message || "Paystack is temporarily unavailable" });
      }
    }),

    verifyIntasend: protectedProcedure
      .input(z.object({ reference: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const checkout = await db.getIntasendCheckoutByReference(input.reference);
        if (!checkout || checkout.userId !== ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Payment session not found" });
        }
        if (checkout.status !== "succeeded") {
          const status = checkout.signature === "paystack"
            ? await paystack.verifyTransaction(checkout.reference, { amountMinor: Math.round(Number(checkout.amount) * 100), currency: checkout.currency }).then(result => ({ success: true, paid: result.paid }))
            : checkout.signature === "pesapal"
            ? await pesapal.getTransactionStatus(checkout.checkoutId).then(result => ({ success: true, paid: result.paid }))
            : await intasend.checkCheckoutStatus(checkout.checkoutId, checkout.signature);
          if (!status.success || !status.paid) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Payment not confirmed" });
          }
          const claimed = await db.markIntasendCheckoutSucceeded(checkout.id);
          if (!claimed) throw new TRPCError({ code: "CONFLICT", message: "Payment was already processed" });
        }
        await db.updateTutorProfile(ctx.user.id, {
          registrationFeePaid: true,
          registrationFeeRef: input.reference,
        });
        await db.updateUser(ctx.user.id, { accountTier: "pro" });
        await db.creditMarketerActivationCommission(ctx.user.id);
        db.recordSequenceConversions(ctx.user.id, "tutor_activation").catch(() => {});
        return { success: true, ref: input.reference };
      }),

    initiateStkPush: protectedProcedure
      .input(z.object({ phone: z.string().min(9) }))
      .mutation(async ({ ctx, input }) => {
        const profile = await db.getTutorProfile(ctx.user.id);
        const activationFeeKes = getProActivationFeeKes(profile?.countryOfOrigin);
        const phone = mpesa.normalizeMpesaPhone(input.phone);
        await db.updateTutorProfile(ctx.user.id, { mpesaPhone: phone });
        const result = await mpesa.initiateStkPush({
          phone,
          amount: activationFeeKes,
          accountRef: "LINGUAREG",
          description: `LinguaMarket Pro Activation Fee ($${getProActivationFeeUsd(profile?.countryOfOrigin).toFixed(2)})`,
        });
        if (!result.success) throw new TRPCError({ code: "BAD_REQUEST", message: result.error || "STK push failed" });
        if (result.checkoutRequestId) {
          await db.updateTutorProfile(ctx.user.id, { mpesaCheckoutRequestId: result.checkoutRequestId });
        }
        return { success: true, phone, message: `STK push sent. Enter your M-Pesa PIN to pay KSh ${activationFeeKes.toLocaleString()}.` };
      }),

    confirmPayment: protectedProcedure
      .input(z.object({ confirmationCode: z.string().min(6) }))
      .mutation(async () => {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Manual confirmation codes are disabled. Complete payment through M-Pesa or IntaSend so it can be verified automatically.",
        });
      }),
  }),


  // Reviews & Ratings
  reviews: router({
    getForTutor: publicProcedure
      .input(z.object({ tutorId: z.number() }))
      .query(async ({ input }) => {
        const reviewList = await db.getTutorReviews(input.tutorId);
        const rating = await db.getTutorAverageRating(input.tutorId);
        return { reviews: reviewList, ...rating };
      }),

    create: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        tutorId: z.number(),
        rating: z.number().min(1).max(5),
        comment: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session || !canReviewSession(ctx.user.id, input.tutorId, session)) {
          throw new TRPCError({ code: "FORBIDDEN", message: "You can only review your own tutor for this session" });
        }
        const existing = await db.getSessionReview(input.sessionId);
        if (existing) throw new TRPCError({ code: "CONFLICT", message: "Already reviewed this session" });
        await db.createReview({
          sessionId: input.sessionId,
          tutorId: input.tutorId,
          learnerId: ctx.user.id,
          rating: input.rating,
          comment: input.comment || null,
        });
        return { success: true };
      }),
  }),

  // Password Reset
  passwordReset: router({
    request: publicProcedure
      .input(z.object({ email: z.string().email() }))
      .mutation(async ({ input }) => {
        const user = await db.getUserByEmail(input.email);
        // Always return success to prevent email enumeration
        if (!user) return { success: true };
        const token = randomBytes(32).toString("hex");
        await db.createPasswordResetToken(user.id, token);
        const resetUrl = `${process.env.APP_URL || "http://localhost:3000"}/reset-password?token=${token}`;
        await email.sendPasswordResetEmail(user.email!, user.name!, resetUrl);
        return { success: true };
      }),

    reset: publicProcedure
      .input(z.object({ token: z.string(), newPassword: z.string().min(6) }))
      .mutation(async ({ input }) => {
        const record = await db.getPasswordResetToken(input.token);
        if (!record) throw new TRPCError({ code: "NOT_FOUND", message: "Invalid or expired reset link" });
        if (record.usedAt) throw new TRPCError({ code: "BAD_REQUEST", message: "Reset link already used" });
        if (Date.now() > new Date(record.expiresAt).getTime()) throw new TRPCError({ code: "BAD_REQUEST", message: "Reset link has expired" });
        await db.updateUser(record.userId, { passwordHash: hashPasswordSecure(input.newPassword) });
        await db.markPasswordResetTokenUsed(record.id);
        return { success: true };
      }),
  }),

  // PayPal Payment
  paypalPayment: router({
    createOrder: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        amount: z.number(),
        description: z.string(),
      }))
      .mutation(async () => {
        throw new TRPCError({ code: "FORBIDDEN", message: "PayPal checkout is unavailable. Please use PesaPal." });
      }),

    captureOrder: protectedProcedure
      .input(z.object({ orderId: z.string(), sessionId: z.number() }))
      .mutation(async () => {
        throw new TRPCError({ code: "FORBIDDEN", message: "PayPal checkout is unavailable. Please use PesaPal." });
      }),
  }),

  // M-Pesa Payouts (tutor requests payout)
  mpesaPayouts: router({
    request: protectedProcedure
      .input(z.object({
        method: z.enum(["mpesa", "paypal", "bank"]).default("mpesa"),
        phone: z.string().optional(),
        paypalEmail: z.string().email().optional(),
        bankDetails: z.string().trim().min(10).max(500).optional(),
        amount: z.number().min(0.1).max(500),
      }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.userType !== "tutor") throw new TRPCError({ code: "FORBIDDEN", message: "Only tutors can request earnings payouts" });
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        if (input.method === "mpesa" && (!input.phone || input.phone.length < 9)) throw new TRPCError({ code: "BAD_REQUEST", message: "Enter a valid M-Pesa phone number" });
        if (input.method === "paypal" && !input.paypalEmail) throw new TRPCError({ code: "BAD_REQUEST", message: "Enter a valid PayPal email address" });
        if (input.method === "bank" && !input.bankDetails) throw new TRPCError({ code: "BAD_REQUEST", message: "Enter your bank account details" });
        const destination = input.method === "mpesa" ? mpesa.normalizeMpesaPhone(input.phone!) : input.method === "paypal" ? input.paypalEmail! : input.bankDetails!;
        const [currentUser] = await dbInstance.select().from(usersTable).where(eq(usersTable.id, ctx.user.id)).limit(1);
        if (!passesPayoutAccountGate(currentUser?.accountTier, input.amount)) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Basic accounts can withdraw by upgrading to Pro or by requesting a minimum payout of $50." });
        }
        const [referrals, previousWithdrawals, verification] = await Promise.all([
          dbInstance.select().from(referralsTable).where(eq(referralsTable.referrerId, ctx.user.id)),
          dbInstance.select().from(walletTxTable).where(and(eq(walletTxTable.userId, ctx.user.id), eq(walletTxTable.type, "withdrawal"))),
          db.getTutorVerification(ctx.user.id),
        ]);
        const creditedCount = referrals.filter(referral => referral.status === "credited").length;
        if (creditedCount < 2) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "You need at least 2 credited referrals before completing a payout request." });
        const isVerified = verification?.overallStatus === "verified";
        const withdrawalCap = creditedCount >= 5 && isVerified ? 500 : creditedCount >= 5 ? 300 : 100;
        const withdrawn = previousWithdrawals.reduce((sum, transaction) => sum + Math.abs(parseFloat(transaction.amount || "0")), 0);
        const remainingCap = Math.max(0, withdrawalCap - withdrawn);
        if (input.amount > remainingCap) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `Your referral milestone allows $${remainingCap.toFixed(2)} more in withdrawals. ${creditedCount >= 5 ? "Complete verification to unlock the $500 milestone." : `Refer ${5 - creditedCount} more people to unlock $300.`}` });
        await dbInstance.transaction(async tx => {
          const [wallet] = await tx.select({ balance: usersTable.walletBalance }).from(usersTable).where(eq(usersTable.id, ctx.user.id)).limit(1).for("update");
          if (parseFloat(wallet?.balance || "0") < input.amount) throw new TRPCError({ code: "BAD_REQUEST", message: "Insufficient wallet balance" });
          const debit = await tx.update(usersTable).set({ walletBalance: sql`walletBalance - ${input.amount}` }).where(and(eq(usersTable.id, ctx.user.id), sql`walletBalance >= ${input.amount}`));
          const debitedRows = Number((debit as any)?.[0]?.affectedRows ?? (debit as any)?.affectedRows ?? 0);
          if (debitedRows !== 1) throw new TRPCError({ code: "CONFLICT", message: "Available balance changed. Refresh and try again." });
          await tx.insert(walletTxTable).values({
            userId: ctx.user.id,
            type: "withdrawal",
            amount: String(-input.amount),
            description: `${input.method === "mpesa" ? "M-Pesa" : input.method === "paypal" ? "PayPal" : "Bank"} payout request — $${input.amount.toFixed(2)}`,
          });
          await tx.insert(payoutsTable).values({
            tutorId: ctx.user.id,
            amount: input.amount.toFixed(2),
            currency: "USD",
            mpesaPhone: input.method === "mpesa" ? destination : null,
            mpesaRef: "pending",
            payoutMethod: input.method,
            payoutDetails: destination,
            status: "pending",
          });
        });
        if (ctx.user.email) await email.sendPayoutEmail(ctx.user.email, ctx.user.name || "Tutor", `$${input.amount.toFixed(2)}`, "Pending admin processing");
        return { success: true, pending: true };
      }),
  }),

  // Verification
  verification: router({
    uploadDocument: protectedProcedure
      .input(z.object({
        documentType: z.enum(["national_id", "selfie", "government_id"]),
        slot: z.enum(["national_id_front", "national_id_back", "selfie", "government_id_front", "government_id_back"]).optional(),
        fileUrl: z.string(),
        fileKey: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        const slot = input.slot || input.documentType;
        const documents = await db.getVerificationDocuments(ctx.user.id);
        const userVerification = ctx.user.userType === "tutor"
          ? await db.getTutorVerification(ctx.user.id)
          : ctx.user.userType === "learner" ? await db.getLearnerVerification(ctx.user.id) : null;
        const isResubmission = documents.some((document: any) => {
          const storedSlot = String(document.fileKey || "").split(":", 1)[0];
          return document.status === "rejected" && (storedSlot === slot || document.documentType === input.documentType);
        }) || (userVerification as any)?.overallStatus === "rejected";
        const activeDocument = documents.find((document: any) => {
          if (document.status === "rejected") return false;
          const storedSlot = String(document.fileKey || "").split(":", 1)[0];
          return storedSlot === slot || (!String(document.fileKey || "").includes(":") && document.documentType === input.documentType);
        });
        if (activeDocument) {
          throw new TRPCError({
            code: "CONFLICT",
            message: activeDocument.status === "approved"
              ? "This document has already been approved"
              : "This document is already under review. Please wait for an admin decision.",
          });
        }
        await db.createVerificationDocument({
          userId: ctx.user.id,
          documentType: input.documentType,
          fileUrl: input.fileUrl,
          fileKey: `${slot}:${isResubmission ? "resubmitted:" : ""}${input.fileKey}`,
          status: "pending",
        });
        await syncVerificationDocumentStatus(ctx.user.id);
        return { success: true };
      }),

    getVerificationStatus: protectedProcedure
      .query(async ({ ctx }) => {
        const user = ctx.user;
        const documents = await db.getVerificationDocuments(user.id);
        const latestDocuments = [...documents].sort((a: any, b: any) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
        const resubmitted = latestDocuments.some((document: any) => document.status === "pending" && String(document.fileKey || "").includes(":resubmitted:"));
        const historicalReason = latestDocuments.find((document: any) => document.status === "rejected" && document.rejectionReason)?.rejectionReason || null;
        if (user.userType === "tutor") {
          const status = await db.getTutorVerification(user.id);
          return status ? { ...status, displayStatus: resubmitted ? "resubmitted" : status.overallStatus, lastRejectionReason: status.rejectionReason || historicalReason } : null;
        } else if (user.userType === "learner") {
          const status = await db.getLearnerVerification(user.id);
          return status ? { ...status, displayStatus: resubmitted ? "resubmitted" : status.overallStatus, lastRejectionReason: status.rejectionReason || historicalReason } : null;
        }
        return null;
      }),

    getDocuments: protectedProcedure
      .query(async ({ ctx }) => {
        return await db.getVerificationDocuments(ctx.user.id);
      }),

    getUserDocuments: adminProcedure
      .input(z.object({ userId: z.number() }))
      .query(async ({ input }) => {
        return await db.getVerificationDocuments(input.userId);
      }),

    sendEmailVerification: protectedProcedure
      .mutation(async ({ ctx }) => {
        const token = randomBytes(32).toString("hex");
        const expires = new Date(Date.now() + 24 * 3600 * 1000);
        await db.updateLearnerVerification(ctx.user.id, {
          emailVerificationToken: token,
          emailVerificationExpires: expires,
        });
        const verifyUrl = `${process.env.APP_URL || "https://linguamarket.org"}/verify-email?token=${token}`;
        if (ctx.user.email) {
          await email.sendEmailVerificationEmail(ctx.user.email, ctx.user.name || "Learner", verifyUrl);
        }
        console.log(`[EmailVerification] Link for user ${ctx.user.id}: ${verifyUrl}`);
        return { success: true, verifyUrl: process.env.NODE_ENV !== "production" ? verifyUrl : undefined };
      }),

    verifyEmailToken: publicProcedure
      .input(z.object({ token: z.string() }))
      .mutation(async ({ input }) => {
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { learnerVerifications } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const results = await dbInstance.select().from(learnerVerifications)
          .where(eq(learnerVerifications.emailVerificationToken, input.token))
          .limit(1);
        if (!results.length) throw new TRPCError({ code: "NOT_FOUND", message: "Invalid or expired verification link" });
        const record = results[0];
        if (!record.emailVerificationExpires || new Date() > record.emailVerificationExpires) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Verification link has expired" });
        }
        await db.updateLearnerVerification(record.userId, {
          emailVerificationStatus: "approved",
          emailVerificationToken: null,
          emailVerificationExpires: null,
        });
        return { success: true };
      }),

    // Admin: Get all pending verifications
    getPendingDocuments: adminProcedure
      .query(async () => {
        return await db.getPendingVerificationDocuments();
      }),

    // Admin: Approve document
    approveDocument: adminProcedure
      .input(z.object({ documentId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { verificationDocuments } = await import("../drizzle/schema");
        const [document] = await dbInstance.select().from(verificationDocuments).where(eq(verificationDocuments.id, input.documentId)).limit(1);
        if (!document) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });
        await db.updateVerificationDocument(input.documentId, {
          status: "approved",
          reviewedAt: new Date(),
          reviewedBy: ctx.user.id,
          rejectionReason: null,
        });
        await syncVerificationDocumentStatus(document.userId);
        return { success: true };
      }),

    // Admin: Reject document
    rejectDocument: adminProcedure
      .input(z.object({ documentId: z.number(), reason: z.string().trim().min(5, "A clear rejection reason is required").max(1000) }))
      .mutation(async ({ input, ctx }) => {
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { verificationDocuments } = await import("../drizzle/schema");
        const [document] = await dbInstance.select().from(verificationDocuments).where(eq(verificationDocuments.id, input.documentId)).limit(1);
        if (!document) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });
        await db.updateVerificationDocument(input.documentId, {
          status: "rejected",
          rejectionReason: input.reason,
          reviewedAt: new Date(),
          reviewedBy: ctx.user.id,
        });
        await syncVerificationDocumentStatus(document.userId);
        return { success: true };
      }),

    // Admin: Approve tutor
    sendVerificationReminder: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input }) => {
        try {
          const user = await db.getUserById(input.userId);
          console.error(`[reminder] user lookup for ${input.userId}:`, user ? user.email : "NOT FOUND");
          if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
          if (user.email) {
            email.sendVerificationReminderEmail(user.email, user.name || "Tutor").catch((e: any) => {
              console.error("[reminder] email error:", e?.message);
            });
          }
          await db.createNotification({
            userId: input.userId,
            type: "verification_approved",
            title: "Complete Your Verification",
            message: "Please upload your National ID and selfie to activate your tutor profile.",
            relatedEntityType: "user",
          }).catch((e: any) => {
            console.error("[reminder] notification error:", e?.message);
          });
          return { success: true };
        } catch (err: any) {
          console.error("[reminder] mutation error:", err?.message, err?.code);
          throw err;
        }
      }),

    approveTutor: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await reviewPendingDocuments(input.userId, "approved", ctx.user.id);
        await db.updateTutorVerification(input.userId, {
          nationalIdStatus: "approved",
          selfieStatus: "approved",
          overallStatus: "verified",
          profileApprovalStatus: "approved",
        });
        await db.updateTutorProfile(input.userId, {
          isVerified: true,
          verificationBadge: true,
        });
        const user = await db.getUserById(input.userId);
        if (user?.email) {
          email.sendVerifiedTutorEmail(user.email, user.name || "Tutor").catch(() => {});
        }
        await db.createNotification({
          userId: input.userId,
          type: "verification_approved",
          title: "You're Verified! 🎉",
          message: "Your tutor profile has been approved. You can now receive bookings and start earning.",
          relatedEntityType: "user",
        });
        return { success: true };
      }),

    // Admin: Reject tutor
    rejectTutor: adminProcedure
      .input(z.object({ userId: z.number(), reason: z.string().trim().min(5, "A clear rejection reason is required").max(1000) }))
      .mutation(async ({ input, ctx }) => {
        await reviewPendingDocuments(input.userId, "rejected", ctx.user.id, input.reason);
        const user = await db.getUserById(input.userId);
        if (user?.userType === "learner") {
          await db.updateLearnerVerification(input.userId, {
            governmentIdStatus: "rejected",
            overallStatus: "rejected",
            rejectionReason: input.reason,
          });
        } else {
          await db.updateTutorVerification(input.userId, {
            nationalIdStatus: "rejected",
            selfieStatus: "rejected",
            profileApprovalStatus: "rejected",
            overallStatus: "rejected",
            rejectionReason: input.reason,
          });
        }
        if (user?.email) {
          email.sendVerificationResultEmail(user.email, user.name || (user.userType === "learner" ? "Learner" : "Tutor"), false, input.reason).catch(() => {});
        }
        return { success: true };
      }),

    // Admin: Approve learner
    approveLearner: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await reviewPendingDocuments(input.userId, "approved", ctx.user.id);
        await db.updateLearnerVerification(input.userId, {
          governmentIdStatus: "approved",
          overallStatus: "verified",
        });
        await db.updateLearnerProfile(input.userId, {
          isVerified: true,
        });
        const user = await db.getUserById(input.userId);
        if (user?.email) {
          email.sendVerifiedLearnerEmail(user.email, user.name || "Learner").catch(() => {});
        }
        await db.createNotification({
          userId: input.userId,
          type: "verification_approved",
          title: "You're Verified! 🎉",
          message: "Your identity has been approved. You can now book sessions with verified tutors.",
          relatedEntityType: "user",
        });
        return { success: true };
      }),

    // Admin: Reject learner
    rejectLearner: adminProcedure
      .input(z.object({ userId: z.number(), reason: z.string().trim().min(5, "A clear rejection reason is required").max(1000) }))
      .mutation(async ({ input, ctx }) => {
        await reviewPendingDocuments(input.userId, "rejected", ctx.user.id, input.reason);
        await db.updateLearnerVerification(input.userId, {
          governmentIdStatus: "rejected",
          overallStatus: "rejected",
          rejectionReason: input.reason,
        });
        const user = await db.getUserById(input.userId);
        if (user?.email) {
          email.sendVerificationResultEmail(user.email, user.name || "Learner", false, input.reason).catch(() => {});
        }
        return { success: true };
      }),
  }),

  // Tutor Availability
  availability: router({
    set: protectedProcedure
      .input(z.array(z.object({
        dayOfWeek: z.number().min(0).max(6),
        startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      })))
      .mutation(async ({ ctx, input }) => {
        if (input.some(slot => slot.startTime >= slot.endTime)) throw new TRPCError({ code: "BAD_REQUEST", message: "Availability end time must be after its start time" });
        const database = await db.getDb();
        if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        await database.transaction(async tx => {
          // Same lock used by sessions.create: schedule edits and bookings cannot race.
          const [profile] = await tx.select({ id: tutorProfiles.id }).from(tutorProfiles)
            .where(eq(tutorProfiles.userId, ctx.user.id)).limit(1).for("update");
          if (!profile) throw new TRPCError({ code: "FORBIDDEN", message: "Tutor profile required" });
          await tx.update(tutorAvailability).set({ isActive: false }).where(eq(tutorAvailability.userId, ctx.user.id));
          if (input.length) await tx.insert(tutorAvailability).values(input.map(slot => ({ userId: ctx.user.id, ...slot, isActive: true })));
        });

        return { success: true };
      }),

    get: protectedProcedure
      .query(async ({ ctx }) => {
        return await db.getTutorAvailability(ctx.user.id);
      }),
  }),

  // Tutors (Browse)
  tutors: router({
    getVerified: publicProcedure
      .query(async () => {
        return await db.getVerifiedTutors();
      }),

    getById: publicProcedure
      .input(z.object({ tutorId: z.number() }))
      .query(async ({ input }) => {
        const profile = await db.getTutorProfile(input.tutorId);
        const availability = await db.getTutorAvailability(input.tutorId);
        const user = await db.getUserById(input.tutorId);
        return { profile, availability, name: user?.name ?? null };
      }),

    trackView: protectedProcedure
      .input(z.object({ tutorId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.id === input.tutorId) return { success: true };
        const already = await db.hasProfileViewNotification(input.tutorId, ctx.user.id);
        if (!already) {
          const viewer = await db.getUserById(ctx.user.id);
          await db.createNotification({
            userId: input.tutorId,
            type: "profile_view",
            title: "Profile Viewed",
            message: `${viewer?.name || "Someone"} viewed your profile.`,
            relatedEntityId: ctx.user.id,
            relatedEntityType: "user",
          });
        }
        return { success: true };
      }),
  }),

  // Sessions
  sessions: router({
    create: protectedProcedure
      .input(z.object({
        tutorId: z.number(),
        startTime: z.date(),
        durationMinutes: z.union([z.literal(30), z.literal(60), z.literal(90), z.literal(120)]),
        acceptanceDeadlineMinutes: z.number().min(30).max(10080).default(120),
      }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.userType !== "learner") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Only learners can book sessions" });
        }

        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

        try { validateBookingStart(input.startTime); }
        catch (error) { throw new TRPCError({ code: "BAD_REQUEST", message: (error as Error).message }); }

        const [learnerVerification] = await dbInstance.select({
          overallStatus: learnerVerifications.overallStatus,
          profileVerified: learnerProfiles.isVerified,
        }).from(learnerVerifications)
          .innerJoin(learnerProfiles, eq(learnerVerifications.userId, learnerProfiles.userId))
          .where(eq(learnerVerifications.userId, ctx.user.id)).limit(1);
        if (learnerVerification?.overallStatus !== "verified" || !learnerVerification.profileVerified) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Complete learner verification before booking a tutor" });
        }

        const sessionId = await dbInstance.transaction(async tx => {
          // Lock one stable row for this tutor. Concurrent bookings for the same
          // tutor must wait here before checking availability and overlaps.
          const [lockedProfile] = await tx.select().from(tutorProfiles)
            .where(eq(tutorProfiles.userId, input.tutorId)).limit(1).for("update");
          if (!lockedProfile) throw new TRPCError({ code: "NOT_FOUND", message: "Tutor profile not found" });

          const [tutorUser] = await tx.select().from(usersTable).where(eq(usersTable.id, input.tutorId)).limit(1);
          const [verification] = await tx.select().from(tutorVerifications).where(eq(tutorVerifications.userId, input.tutorId)).limit(1);
          const slots = await tx.select().from(tutorAvailability).where(and(eq(tutorAvailability.userId, input.tutorId), eq(tutorAvailability.isActive, true)));
          const feeEligible = lockedProfile.registrationFeePaid || tutorUser?.loginMethod === "marketer";
          if (!tutorUser || tutorUser.userType !== "tutor" || tutorUser.role === "banned" || tutorUser.accountTier !== "pro" || !lockedProfile.isVerified || verification?.overallStatus !== "verified" || !feeEligible) {
            throw new TRPCError({ code: "FORBIDDEN", message: "This tutor is not currently eligible for bookings" });
          }
          const agreedRate = Number(lockedProfile.hourlyRate);
          if (!Number.isFinite(agreedRate) || agreedRate <= 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Tutor pricing is unavailable" });

          const endTime = new Date(input.startTime.getTime() + input.durationMinutes * 60000);
          if (!isWithinTutorAvailability(input.startTime, endTime, slots, tutorUser.preferredTimezone)) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "The selected session must fit entirely within the tutor's availability" });
          }
          const [overlap] = await tx.select({ id: sessionsTable.id }).from(sessionsTable)
            .where(and(eq(sessionsTable.tutorId, input.tutorId), or(eq(sessionsTable.status, "awaiting_payment"), eq(sessionsTable.status, "pending"), eq(sessionsTable.status, "confirmed")), lt(sessionsTable.startTime, endTime), gt(sessionsTable.endTime, input.startTime))).limit(1);
          if (overlap) throw new TRPCError({ code: "CONFLICT", message: "This tutor already has a booking during that time" });

          const acceptanceDeadline = new Date(Date.now() + input.acceptanceDeadlineMinutes * 60000);
          const { learnerTotal } = calculateSessionPayment(input.durationMinutes, agreedRate);
          const sessionResult = await tx.insert(sessionsTable).values({
            tutorId: input.tutorId,
            learnerId: ctx.user.id,
            startTime: input.startTime,
            endTime,
            durationMinutes: input.durationMinutes,
            status: "awaiting_payment",
            agreedRate: agreedRate.toFixed(2),
            acceptanceDeadline,
          } as any);
          const newSessionId = extractInsertId(sessionResult);
          await tx.insert(paymentsTable).values({
            sessionId: newSessionId,
            learnerId: ctx.user.id,
            tutorId: input.tutorId,
            amount: learnerTotal.toFixed(2),
            currency: "USD",
            status: "pending",
          });
          return newSessionId;
        });

        db.recordSequenceConversions(ctx.user.id, "learner_booking").catch(() => {});
        return { success: true, sessionId };
      }),

    getTutorSessions: protectedProcedure
      .query(async ({ ctx }) => {
        return await db.getTutorSessions(ctx.user.id);
      }),

    getLearnerSessions: protectedProcedure
      .query(async ({ ctx }) => {
        return await db.getLearnerSessions(ctx.user.id);
      }),

    getById: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        if (!canAccessSession(ctx.user, session)) throw new TRPCError({ code: "FORBIDDEN" });
        return session;
      }),

    updateStatus: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        status: z.enum(["awaiting_payment", "pending", "open", "confirmed", "completed", "cancelled"]),
        cancellationReason: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });

        // Verify authorization
        if (ctx.user.id !== session.tutorId && ctx.user.id !== session.learnerId) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }

        if (input.status !== "cancelled") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Session status is controlled by the booking workflow" });
        }
        if (["completed", "cancelled"].includes(session.status)) throw new TRPCError({ code: "BAD_REQUEST", message: "This session is already closed" });
        const updateData: any = { status: input.status };
        if (input.status === "cancelled") {
          updateData.cancellationReason = input.cancellationReason;
          updateData.cancelledBy = ctx.user.id;
          updateData.cancelledAt = new Date();
        }

        await db.updateSession(input.sessionId, updateData);

        return { success: true };
      }),


    markComplete: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
        if (session.tutorId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        if (session.status === "completed") throw new TRPCError({ code: "CONFLICT", message: "Session earnings have already been credited" });
        if (!canCompleteSession(ctx.user.id, session, Date.now(), session.endTime)) throw new TRPCError({ code: "BAD_REQUEST", message: "Only an ended, confirmed session can be completed by its tutor" });
        const payment = await db.getPaymentBySessionId(input.sessionId);
        if (!payment || payment.status !== "succeeded") throw new TRPCError({ code: "BAD_REQUEST", message: "Payment has not been confirmed" });
        const rate = parseFloat((session as any).agreedRate || "20");
        const earned = ((Number(session.durationMinutes) / 60) * rate).toFixed(2);
        // Credit tutor wallet
        const dbInstance = await db.getDb();
        if (dbInstance) {
          const completion = await dbInstance.update(sessionsTable).set({ status: "completed" })
            .where(and(eq(sessionsTable.id, input.sessionId), eq(sessionsTable.status, "confirmed")));
          const affectedRows = Number((completion as any)?.[0]?.affectedRows ?? (completion as any)?.affectedRows ?? 0);
          if (affectedRows !== 1) throw new TRPCError({ code: "CONFLICT", message: "Session was already completed" });
          await dbInstance.update(usersTable)
            .set({ walletBalance: sql`walletBalance + ${earned}` })
            .where(eq(usersTable.id, ctx.user.id));
          await dbInstance.insert(walletTxTable).values({
            userId: ctx.user.id, type: "earning", amount: earned,
            description: `Session #${input.sessionId} completed`, relatedId: input.sessionId,
          });
        }
        await db.createNotification({
          userId: ctx.user.id, type: "payment",
          title: "Session Completed",
          message: `You earned $${earned} from session #${input.sessionId}. Request payout from your dashboard.`,
          relatedEntityId: input.sessionId, relatedEntityType: "session",
        });
        await db.createNotification({
          userId: session.learnerId, type: "review_request",
          title: "How was your session?",
          message: `Rate your session #${input.sessionId} and help other learners find great tutors.`,
          relatedEntityId: input.sessionId, relatedEntityType: "session",
        });
        return { success: true, earned };
      }),

    setMeetingLink: protectedProcedure
      .input(z.object({ sessionId: z.number(), meetingLink: z.string().url() }))
      .mutation(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        if (session.tutorId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN", message: "Only the tutor can set the meeting link" });
        await db.updateSession(input.sessionId, { meetingLink: input.meetingLink });
        // Notify learner
        await db.createNotification({
          userId: session.learnerId,
          type: "session_reminder",
          title: "Meeting Link Added",
          message: `Your tutor has added a meeting link for session #${input.sessionId}`,
          relatedEntityId: input.sessionId,
          relatedEntityType: "session",
        });
        return { success: true };
      }),

    cancel: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        reason: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });

        if (ctx.user.id !== session.tutorId && ctx.user.id !== session.learnerId) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }

        await db.updateSession(input.sessionId, {
          status: "cancelled",
          cancellationReason: input.reason,
          cancelledBy: ctx.user.id,
          cancelledAt: new Date(),
        });

        return { success: true };
      }),

    getOpenJobs: protectedProcedure
      .query(async ({ ctx }) => {
        if (ctx.user.userType !== "tutor") throw new TRPCError({ code: "FORBIDDEN" });
        const verification = await db.getTutorVerification(ctx.user.id);
        if (verification?.overallStatus !== "verified") return [];
        const profile = await db.getTutorProfile(ctx.user.id);
        let tutorLanguages: string[] = [];
        try { tutorLanguages = JSON.parse((profile as any)?.languages || "[]"); } catch {}
        return await db.getOpenSessions(tutorLanguages);
      }),

    // Tutor accepts a pending booking (payment confirmed)
    acceptBooking: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.userType !== "tutor") throw new TRPCError({ code: "FORBIDDEN" });
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        if (session.tutorId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        if (session.status !== "pending") throw new TRPCError({ code: "BAD_REQUEST", message: "Session is not awaiting acceptance" });

        // Create private Daily.co video room for this session
        let meetingLink: string | undefined;
        try {
          const { roomUrl } = await daily.createRoom(
            input.sessionId,
            session.startTime ? new Date(session.startTime) : null,
            Number(session.durationMinutes) || 60,
          );
          meetingLink = roomUrl;
        } catch (err) {
          console.error("[Daily.co] Failed to create room:", err);
        }

        await db.updateSession(input.sessionId, {
          status: "confirmed",
          ...(meetingLink ? { meetingLink } : {}),
        });
        await db.createNotification({
          userId: session.learnerId,
          type: "booking_confirmation",
          title: "Tutor Accepted!",
          message: `Your tutor accepted the session booking. Your call room is ready!`,
          relatedEntityId: input.sessionId,
          relatedEntityType: "session",
        });
        return { success: true };
      }),

    getMeetingToken: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        // Only the tutor or learner of this session can get a token
        const isTutor   = ctx.user.id === session.tutorId;
        const isLearner = ctx.user.id === session.learnerId;
        if (!isTutor && !isLearner) throw new TRPCError({ code: "FORBIDDEN" });
        if (session.status !== "confirmed") throw new TRPCError({ code: "BAD_REQUEST", message: "Session is not confirmed" });
        if (!session.meetingLink) throw new TRPCError({ code: "NOT_FOUND", message: "Meeting room not created yet" });

        const roomName = `lm-session-${input.sessionId}`;
        const token = await daily.getMeetingToken(
          roomName,
          ctx.user.name || (isTutor ? "Tutor" : "Learner"),
          isTutor,
          Number(session.durationMinutes) || 60,
          session.startTime ? new Date(session.startTime) : null,
        );

        return { token, roomUrl: session.meetingLink };
      }),

    reportViolation: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        violationType: z.enum(["contact_sharing", "outside_payment", "harassment", "recording", "other"]),
        description: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        const isTutor   = ctx.user.id === session.tutorId;
        const isLearner = ctx.user.id === session.learnerId;
        if (!isTutor && !isLearner) throw new TRPCError({ code: "FORBIDDEN" });

        const reportedUserId = isTutor ? session.learnerId : session.tutorId;
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { sessionViolations } = await import("../drizzle/schema");

        // Record the violation
        await dbInstance.insert(sessionViolations).values({
          sessionId: input.sessionId,
          reportedBy: ctx.user.id,
          reportedUserId,
          violationType: input.violationType,
          description: input.description || null,
          status: "pending",
        } as any);

        // Immediately disconnect both users by deleting the Daily.co room
        if (session.meetingLink) {
          const roomName = `lm-session-${input.sessionId}`;
          daily.deleteRoom(roomName).catch(() => {});
        }

        // Mark session as cancelled with reason
        await db.updateSession(input.sessionId, {
          status: "cancelled",
          cancellationReason: `Policy violation reported: ${input.violationType}`,
          cancelledBy: ctx.user.id,
          cancelledAt: new Date(),
        });

        // Email both parties
        const reporter    = await db.getUserById(ctx.user.id);
        const reportedUser = await db.getUserById(reportedUserId);
        if (reporter?.email)     email.sendPolicyViolationEmail(reporter.email, reporter.name || "User", input.violationType, input.sessionId, true).catch(() => {});
        if (reportedUser?.email) email.sendPolicyViolationEmail(reportedUser.email, reportedUser.name || "User", input.violationType, input.sessionId, false).catch(() => {});

        // Notify admin
        const adminUsers = await dbInstance.select().from(usersTable).where(eq((usersTable as any).role, "admin"));
        for (const admin of adminUsers) {
          await db.createNotification({
            userId: admin.id,
            type: "system",
            title: "⚠️ Policy Violation Reported",
            message: `Session #${input.sessionId}: ${input.violationType} reported by user #${ctx.user.id}. Session disconnected.`,
            relatedEntityId: input.sessionId,
            relatedEntityType: "session",
          });
        }

        return { success: true };
      }),

    // Tutor declines — session goes open for bidding
    declineBooking: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.userType !== "tutor") throw new TRPCError({ code: "FORBIDDEN" });
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        if (session.tutorId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        if (session.status !== "pending") throw new TRPCError({ code: "BAD_REQUEST", message: "Session is not awaiting acceptance" });
        await db.updateSession(input.sessionId, { status: "open" });
        await db.createNotification({
          userId: session.learnerId,
          type: "session_open",
          title: "Tutor Unavailable",
          message: `Your tutor couldn't accept the session. It's now open — other tutors can bid.`,
          relatedEntityId: input.sessionId,
          relatedEntityType: "session",
        });
        return { success: true };
      }),

    // Tutor bids on an open session
    bid: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.userType !== "tutor") throw new TRPCError({ code: "FORBIDDEN" });
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        if (session.status !== "open") throw new TRPCError({ code: "BAD_REQUEST", message: "Session is not open for bids" });
        await db.createSessionBid(input.sessionId, ctx.user.id);
        await db.createNotification({
          userId: session.learnerId,
          type: "bid_received",
          title: "New Bid Received",
          message: `${ctx.user.name || "A tutor"} wants to teach your session. Review and pick a tutor.`,
          relatedEntityId: input.sessionId,
          relatedEntityType: "session",
        });
        return { success: true };
      }),

    // Learner selects a bidder to confirm the session
    selectBidder: protectedProcedure
      .input(z.object({ sessionId: z.number(), tutorId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        if (session.learnerId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        if (session.status !== "open") throw new TRPCError({ code: "BAD_REQUEST", message: "Session is not open" });
        await db.updateSession(input.sessionId, { tutorId: input.tutorId, status: "confirmed" });
        const tutor = await db.getUserById(input.tutorId);
        await db.createNotification({
          userId: input.tutorId,
          type: "booking_confirmation",
          title: "You Got the Session!",
          message: `The learner selected you. Session confirmed!`,
          relatedEntityId: input.sessionId,
          relatedEntityType: "session",
        });
        return { success: true };
      }),

    // Get bids on all open sessions belonging to the learner
    getBids: protectedProcedure
      .query(async ({ ctx }) => {
        return await db.getBidsForLearnerSessions(ctx.user.id);
      }),

    // Legacy claim (kept for backward compat — now just places a bid)
    claimJob: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.userType !== "tutor") throw new TRPCError({ code: "FORBIDDEN" });
        const verification = await db.getTutorVerification(ctx.user.id);
        if (verification?.overallStatus !== "verified") throw new TRPCError({ code: "FORBIDDEN", message: "Your documents must be approved before you can take Pro jobs." });
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        if (session.status !== "open") throw new TRPCError({ code: "BAD_REQUEST", message: "This session is not open for bidding" });
        await db.createSessionBid(input.sessionId, ctx.user.id);
        await db.createNotification({
          userId: session.learnerId,
          type: "bid_received",
          title: "New Bid Received",
          message: `${ctx.user.name || "A tutor"} wants to teach your session. Review and pick a tutor.`,
          relatedEntityId: input.sessionId,
          relatedEntityType: "session",
        });
        return { success: true };
      }),
  }),

  // Payments
  payments: router({
    getBySession: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        if (!canAccessSession(ctx.user, session)) throw new TRPCError({ code: "FORBIDDEN" });
        return await db.getPaymentBySessionId(input.sessionId);
      }),

    updateStatus: adminProcedure
      .input(z.object({
        paymentId: z.number(),
        status: z.enum(["pending", "succeeded", "failed", "refunded"]),
        stripePaymentIntentId: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        await db.updatePayment(input.paymentId, {
          status: input.status,
          stripePaymentIntentId: input.stripePaymentIntentId,
        });
        return { success: true };
      }),
  }),

  // Earnings
  earnings: router({
    getSummary: protectedProcedure
      .query(async ({ ctx }) => {
        return await db.getTutorEarningsSummary(ctx.user.id);
      }),

    getPayouts: protectedProcedure
      .query(async ({ ctx }) => {
        return await db.getTutorPayouts(ctx.user.id);
      }),
  }),

  // Notifications
  notifications: router({
    getAll: protectedProcedure
      .query(async ({ ctx }) => {
        return await db.getUserNotifications(ctx.user.id);
      }),

    markAsRead: protectedProcedure
      .input(z.object({ notificationId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { notifications } = await import("../drizzle/schema");
        await dbInstance.update(notifications).set({ isRead: true }).where(and(eq(notifications.id, input.notificationId), eq(notifications.userId, ctx.user.id)));
        return { success: true };
      }),
  }),

  // Admin
  admin: router({
    getCompanyDocuments: adminProcedure.query(async () => {
      const database = await db.getDb();
      if (!database) return [];
      const [documents, shares] = await Promise.all([
        database.select().from(companyDocuments).orderBy(desc(companyDocuments.createdAt)),
        database.select().from(companyDocumentShares).orderBy(desc(companyDocumentShares.createdAt)),
      ]);
      return documents.map(document => ({
        ...document,
        activeShare: (() => {
          const share = shares.find(candidate => candidate.documentId === document.id && isCompanyDocumentShareActive(candidate));
          return share ? publicCompanyDocumentShare(share) : null;
        })(),
      }));
    }),

    createCompanyDocumentShare: adminProcedure
      .input(z.object({ documentId: z.number().int().positive(), expiresInHours: z.number().int().min(1).max(168).default(24) }))
      .mutation(async ({ input, ctx }) => {
        const database = await db.getDb();
        if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const token = createCompanyDocumentShareToken();
        const expiresAt = new Date(Date.now() + input.expiresInHours * 60 * 60_000);
        await database.transaction(async transaction => {
          const [document] = await transaction.select({ id: companyDocuments.id }).from(companyDocuments)
            .where(eq(companyDocuments.id, input.documentId)).limit(1).for("update");
          if (!document) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });
          await transaction.update(companyDocumentShares).set({ revokedAt: new Date() })
            .where(and(eq(companyDocumentShares.documentId, input.documentId), sql`${companyDocumentShares.revokedAt} IS NULL`));
          await transaction.insert(companyDocumentShares).values({
            documentId: input.documentId,
            tokenHash: hashCompanyDocumentShareToken(token),
            createdBy: ctx.user.id,
            expiresAt,
          });
        });
        return { url: `/api/company-documents/shared/${token}`, expiresAt };
      }),

    revokeCompanyDocumentShare: adminProcedure
      .input(z.object({ shareId: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        const database = await db.getDb();
        if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        await database.update(companyDocumentShares).set({ revokedAt: new Date() }).where(eq(companyDocumentShares.id, input.shareId));
        return { success: true };
      }),

    getPaymentStats: adminProcedure
      .input(z.object({ period: z.enum(["day", "week", "month"]) }))
      .query(async ({ input }) => {
        const database = await db.getDb();
        if (!database) return null;
        const days = input.period === "day" ? 1 : input.period === "week" ? 7 : 30;
        const since = new Date();
        since.setHours(0, 0, 0, 0);
        since.setDate(since.getDate() - (days - 1));
        // Reconcile older IntaSend checkouts against the provider before
        // reporting. Historical placeholder rows cannot be queried remotely.
        const unresolved = await database.select().from(intasendCheckouts)
          .where(and(eq(intasendCheckouts.status, "pending"), sql`${intasendCheckouts.signature} NOT IN ('pesapal','paystack','intasend')`, sql`${intasendCheckouts.checkoutId} NOT LIKE 'historical-%'`))
          .limit(50);
        await Promise.allSettled(unresolved.map(async checkout => {
          const result = await intasend.checkCheckoutStatus(checkout.checkoutId, checkout.signature);
          if (result.paid) await database.update(intasendCheckouts).set({ status: "succeeded" }).where(eq(intasendCheckouts.id, checkout.id));
          else if (["FAILED", "CANCELLED", "CANCELED", "INVALID", "REJECTED"].includes(String(result.state || "").toUpperCase())) await database.update(intasendCheckouts).set({ status: "failed" }).where(eq(intasendCheckouts.id, checkout.id));
        }));
        const rows = await database.select().from(intasendCheckouts).where(gte(intasendCheckouts.createdAt, since)).orderBy(desc(intasendCheckouts.createdAt));
        const gatewayOf = (row: any) => row.signature === "paystack" ? "Paystack" : row.signature === "pesapal" ? "PesaPal" : row.checkoutId?.startsWith("ws_CO_") ? "M-Pesa" : "IntaSend";
        const now = Date.now();
        const abandoned = rows.filter((row: any) => row.status === "pending" && now - new Date(row.createdAt).getTime() > 30 * 60_000);
        const gateways = ["Paystack", "PesaPal", "IntaSend", "M-Pesa"].map(gateway => {
          const items = rows.filter((row: any) => gatewayOf(row) === gateway);
          return { gateway, initiated: items.length, succeeded: items.filter((row: any) => row.status === "succeeded").length, failed: items.filter((row: any) => row.status === "failed").length, pending: items.filter((row: any) => row.status === "pending" && now - new Date(row.createdAt).getTime() <= 30 * 60_000).length, abandoned: items.filter((row: any) => row.status === "pending" && now - new Date(row.createdAt).getTime() > 30 * 60_000).length };
        });
        const succeeded = rows.filter((row: any) => row.status === "succeeded");
        return {
          period: input.period,
          initiated: rows.length,
          succeeded: succeeded.length,
          failed: rows.filter((row: any) => row.status === "failed").length,
          pending: rows.filter((row: any) => row.status === "pending").length - abandoned.length,
          cancelledOrAbandoned: abandoned.length,
          proActivations: rows.filter((row: any) => row.purpose === "tutor_registration").length,
          learnerPayments: rows.filter((row: any) => row.purpose === "session_payment").length,
          walletTopups: rows.filter((row: any) => row.purpose === "wallet_topup").length,
          conversionRate: rows.length ? Number(((succeeded.length / rows.length) * 100).toFixed(1)) : 0,
          successfulVolumeKES: succeeded.reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0),
          gateways,
          recent: rows.slice(0, 25).map((row: any) => ({ reference: row.reference, purpose: row.purpose, gateway: gatewayOf(row), status: row.status === "pending" && now - new Date(row.createdAt).getTime() > 30 * 60_000 ? "abandoned" : row.status, amount: row.amount, currency: row.currency, createdAt: row.createdAt })),
        };
      }),
    getPendingVerifications: adminProcedure
      .query(async () => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return [];
        const { tutorVerifications, learnerVerifications } = await import("../drizzle/schema");
        const [documents, users, tutorStatuses, learnerStatuses] = await Promise.all([
          db.getAllVerificationDocuments(),
          dbInstance.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, userType: usersTable.userType }).from(usersTable),
          dbInstance.select().from(tutorVerifications),
          dbInstance.select().from(learnerVerifications),
        ]);
        const userMap = new Map(users.map(user => [user.id, user]));
        const tutorStatusMap = new Map(tutorStatuses.map(status => [status.userId, status]));
        const learnerStatusMap = new Map(learnerStatuses.map(status => [status.userId, status]));
        return [...documents].filter(document => document.status === "pending").sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()).map(document => ({
          ...document,
          userName: userMap.get(document.userId)?.name || "Unnamed user",
          userEmail: userMap.get(document.userId)?.email || null,
          userType: userMap.get(document.userId)?.userType || null,
          displayStatus: document.status === "pending" && (
            String(document.fileKey || "").includes(":resubmitted:")
            || tutorStatusMap.get(document.userId)?.overallStatus === "rejected"
            || learnerStatusMap.get(document.userId)?.overallStatus === "rejected"
          ) ? "resubmitted" : document.status,
        }));
      }),

    getUsers: adminProcedure
      .query(async () => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return [];
        return await dbInstance.select().from(usersTable).orderBy(desc(usersTable.createdAt)).limit(200);
      }),

    getUsersPage: adminProcedure
      .input(z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(50),
        search: z.string().max(200).default(""),
        filter: z.enum(["", "tutor", "learner", "marketer", "admin", "banned"]).default(""),
      }))
      .query(async ({ input }) => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return { users: [], total: 0, page: input.page, pageSize: input.pageSize, counts: { all: 0, tutors: 0, learners: 0, marketers: 0, admins: 0, banned: 0 } };

        const conditions: any[] = [];
        const search = input.search.trim();
        if (search) {
          const pattern = `%${search}%`;
          conditions.push(or(
            like(usersTable.name, pattern),
            like(usersTable.email, pattern),
            sql`CAST(${usersTable.id} AS CHAR) LIKE ${pattern}`,
          ));
        }
        if (input.filter === "tutor" || input.filter === "learner") conditions.push(eq(usersTable.userType, input.filter));
        if (input.filter === "admin" || input.filter === "banned") conditions.push(eq(usersTable.role, input.filter));
        if (input.filter === "marketer") conditions.push(eq(usersTable.loginMethod, "marketer"));
        const whereClause = conditions.length ? and(...conditions) : undefined;

        let usersQuery = dbInstance.select().from(usersTable).$dynamic();
        let totalQuery = dbInstance.select({ value: sql<number>`COUNT(*)` }).from(usersTable).$dynamic();
        if (whereClause) {
          usersQuery = usersQuery.where(whereClause);
          totalQuery = totalQuery.where(whereClause);
        }
        const [pageUsers, totalRows, countRows] = await Promise.all([
          usersQuery.orderBy(desc(usersTable.createdAt)).limit(input.pageSize).offset((input.page - 1) * input.pageSize),
          totalQuery,
          dbInstance.select({
            all: sql<number>`COUNT(*)`,
            tutors: sql<number>`SUM(${usersTable.userType} = 'tutor')`,
            learners: sql<number>`SUM(${usersTable.userType} = 'learner')`,
            marketers: sql<number>`SUM(${usersTable.loginMethod} = 'marketer')`,
            admins: sql<number>`SUM(${usersTable.role} = 'admin')`,
            banned: sql<number>`SUM(${usersTable.role} = 'banned')`,
          }).from(usersTable),
        ]);
        const rawCounts = countRows[0] || {} as any;
        return {
          users: pageUsers,
          total: Number(totalRows[0]?.value || 0),
          page: input.page,
          pageSize: input.pageSize,
          counts: {
            all: Number(rawCounts.all || 0), tutors: Number(rawCounts.tutors || 0),
            learners: Number(rawCounts.learners || 0), marketers: Number(rawCounts.marketers || 0),
            admins: Number(rawCounts.admins || 0), banned: Number(rawCounts.banned || 0),
          },
        };
      }),

    getSessions: adminProcedure
      .query(async () => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return [];
        const [sessions, payments] = await Promise.all([
          dbInstance.select().from(sessionsTable).orderBy(desc(sessionsTable.createdAt)).limit(200),
          dbInstance.select().from(paymentsTable),
        ]);
        const enriched = await Promise.all(sessions.map(async (s: any) => {
          const payment = payments.find((p: any) => p.sessionId === s.id);
          const tutorEarns = ((Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20")).toFixed(2);
          const learnerPaid = payment ? parseFloat(payment.amount || "0").toFixed(2) : (parseFloat(tutorEarns) * 1.20).toFixed(2);
          const platformFee = (parseFloat(learnerPaid) - parseFloat(tutorEarns)).toFixed(2);
          let bidCount = 0;
          if (s.status === "open") {
            const bids = await db.getSessionBids(s.id);
            bidCount = bids.length;
          }
          return { ...s, bidCount, learnerPaid, tutorEarns, platformFee };
        }));
        return enriched;
      }),

    cancelSession: adminProcedure
      .input(z.object({ sessionId: z.number() }))
      .mutation(async ({ input }) => {
        await db.updateSession(input.sessionId, { status: "cancelled" });
        return { success: true };
      }),

    getStats: adminProcedure
      .query(async () => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return { totalUsers:0, totalTutors:0, totalLearners:0, totalSessions:0, completedSessions:0, pendingVerifications:0, totalRevenue:0, totalPayouts:0 };
        const { tutorProfiles } = await import("../drizzle/schema");
        const [allUsers, allSessions, allTranslationTasks, pendingDocs, allPayments, allPayouts, allTutorProfiles, successfulRegCheckouts, campaignConversions] = await Promise.all([
          dbInstance.select().from(usersTable),
          dbInstance.select().from(sessionsTable),
          dbInstance.select().from(translationTaskAssignments),
          db.getPendingVerificationDocuments(),
          dbInstance.select().from(paymentsTable),
          dbInstance.select().from(payoutsTable),
          dbInstance.select().from(tutorProfiles),
          dbInstance.select({ userId: intasendCheckouts.userId, amountUSD: intasendCheckouts.amountUSD, updatedAt: intasendCheckouts.updatedAt }).from(intasendCheckouts).where(and(eq(intasendCheckouts.purpose, "tutor_registration"), eq(intasendCheckouts.status, "succeeded"))),
          dbInstance.select({ userId: emailSequenceLogs.userId }).from(emailSequenceLogs).where(and(eq(emailSequenceLogs.sequenceType, "tutor_activation"), sql`${emailSequenceLogs.convertedAt} IS NOT NULL`)),
        ]);
        const paidTutorIds = new Set<number>([
          ...allTutorProfiles.filter((profile: any) => profile.registrationFeePaid).map((profile: any) => profile.userId),
          ...successfulRegCheckouts.map(row => row.userId),
          ...campaignConversions.map(row => row.userId),
        ]);
        const paidCheckoutsByUser = new Map<number, number>();
        for (const checkout of successfulRegCheckouts) {
          if (!paidCheckoutsByUser.has(checkout.userId) && Number(checkout.amountUSD) > 0) paidCheckoutsByUser.set(checkout.userId, Number(checkout.amountUSD));
        }
        const tutorCountryByUser = new Map(allTutorProfiles.map((profile: any) => [profile.userId, profile.countryOfOrigin]));
        const regFeeRevenue = Array.from(paidTutorIds).reduce((sum, userId) => sum + (paidCheckoutsByUser.get(userId) || getProActivationFeeUsd(tutorCountryByUser.get(userId))), 0);
        const completedSessions = allSessions.filter((s:any) => s.status === "completed");
        const completedTranslationTasks = allTranslationTasks.filter((task:any) => task.status === "completed");
        const completedSessionIds = new Set(completedSessions.map((s:any) => s.id));
        // Use actual payment records for revenue (what learners paid, fee-inclusive)
        const completedPayments = allPayments.filter((p:any) => completedSessionIds.has(p.sessionId) && p.status === "succeeded");
        const grossRevenue = completedPayments.reduce((sum:number, p:any) => sum + parseFloat(p.amount||"0"), 0);
        const sessionTutorEarnings = completedSessions.reduce((sum:number, s:any) => sum + (Number(s.durationMinutes)/60)*parseFloat(s.agreedRate||"20"), 0);
        const translationPlatformFees = completedTranslationTasks.reduce((sum:number, task:any) => sum + parseFloat(task.platformFee || "0"), 0);
        const translationNetRewards = completedTranslationTasks.reduce((sum:number, task:any) => sum + parseFloat(task.netReward || task.reward || "0"), 0);
        const tutorEarnings = sessionTutorEarnings + translationNetRewards;
        // Translation rewards are already recorded as expenses and have no
        // learner payment, so they must not reduce lesson platform fees twice.
        const platformFees = grossRevenue - sessionTutorEarnings + translationPlatformFees;
        const totalPayouts = allPayouts.filter((p:any) => p.status === "paid").reduce((sum:number, p:any) => sum + parseFloat(p.amount||0), 0);
        return {
          totalUsers: allUsers.length,
          totalTutors: allUsers.filter((u:any) => u.userType === "tutor").length,
          totalLearners: allUsers.filter((u:any) => u.userType === "learner").length,
          totalSessions: allSessions.length + allTranslationTasks.length,
          completedSessions: completedSessions.length + completedTranslationTasks.length,
          completedTranslationTasks: completedTranslationTasks.length,
          pendingVerifications: pendingDocs.length,
          totalRevenue: grossRevenue.toFixed(2),
          tutorEarnings: tutorEarnings.toFixed(2),
          platformFees: platformFees.toFixed(2),
          totalPayouts: totalPayouts.toFixed(2),
          regFeesPaid: paidTutorIds.size,
          regFeeRevenue: regFeeRevenue.toFixed(2),
          awaitingPayment: allSessions.filter((s:any) => s.status === "awaiting_payment").length,
          awaitingAcceptance: allSessions.filter((s:any) => s.status === "pending").length,
          openForBids: allSessions.filter((s:any) => s.status === "open").length,
          confirmedSessions: allSessions.filter((s:any) => s.status === "confirmed").length,
        };
      }),

    getPayouts: adminProcedure
      .query(async () => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return [];
        return await dbInstance.select().from(payoutsTable).orderBy(desc(payoutsTable.createdAt)).limit(100);
      }),

    updatePayoutStatus: adminProcedure
      .input(z.object({ payoutId: z.number(), status: z.enum(["pending", "in_transit", "paid", "failed"]) }))
      .mutation(async ({ input }) => {
        const updateData: any = { status: input.status };
        if (input.status === "paid") updateData.paidDate = new Date();
        await db.updatePayout(input.payoutId, updateData);
        return { success: true };
      }),

    getRegistrationFees: adminProcedure
      .query(async () => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return [];
        const [profiles, successfulCheckouts, conversions] = await Promise.all([
          dbInstance.select().from(tutorProfiles).orderBy(desc(tutorProfiles.updatedAt)),
          dbInstance.select().from(intasendCheckouts).where(and(eq(intasendCheckouts.purpose, "tutor_registration"), eq(intasendCheckouts.status, "succeeded"))).orderBy(desc(intasendCheckouts.updatedAt)),
          dbInstance.select().from(emailSequenceLogs).where(and(eq(emailSequenceLogs.sequenceType, "tutor_activation"), sql`${emailSequenceLogs.convertedAt} IS NOT NULL`)).orderBy(desc(emailSequenceLogs.convertedAt)),
        ]);
        const checkoutByUser = new Map<number, any>(); successfulCheckouts.forEach(row => { if (!checkoutByUser.has(row.userId)) checkoutByUser.set(row.userId, row); });
        const campaignUserIds = new Set(conversions.map(row => row.userId));
        const paidProfiles = profiles.filter((profile: any) => profile.registrationFeePaid || checkoutByUser.has(profile.userId) || campaignUserIds.has(profile.userId));
        const enriched = await Promise.all(paidProfiles.map(async (p: any) => {
          const user = await db.getUserById(p.userId);
          const verification = await db.getTutorVerification(p.userId);
          const documents = (await db.getVerificationDocuments(p.userId)).sort((a: any, b: any) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
          const latestRejected = documents.find((document: any) => document.status === "rejected" && document.rejectionReason);
          const isResubmitted = documents.some((document: any) => document.status === "pending" && String(document.fileKey || "").includes(":resubmitted:"));
          const checkout = checkoutByUser.get(p.userId);
          return {
            ...p,
            activationFeeUsd: Number(checkout?.amountUSD) || getProActivationFeeUsd(p.countryOfOrigin),
            activationFeeKes: Number(checkout?.amount) || getProActivationFeeKes(p.countryOfOrigin),
            registrationFeeRef: p.registrationFeeRef || checkout?.reference || (campaignUserIds.has(p.userId) ? "CAMPAIGN-ACTIVATION" : null),
            paymentSource: checkout ? (checkout.signature === "pesapal" ? "PesaPal" : "IntaSend") : campaignUserIds.has(p.userId) ? "Campaign" : "M-Pesa / confirmed",
            paidAt: checkout?.updatedAt || p.updatedAt,
            userName: user?.name || "—",
            userEmail: user?.email || "—",
            verificationStatus: isResubmitted ? "resubmitted" : (verification?.overallStatus || "pending"),
            nationalIdStatus: verification?.nationalIdStatus || "pending",
            selfieStatus: verification?.selfieStatus || "pending",
            profileApprovalStatus: verification?.profileApprovalStatus || "pending",
            rejectionReason: verification?.rejectionReason || latestRejected?.rejectionReason || null,
            documents: documents || [],
          };
        }));
        return enriched.sort((a: any, b: any) => new Date(b.paidAt || b.updatedAt).getTime() - new Date(a.paidAt || a.updatedAt).getTime());
      }),

    getReviews: adminProcedure
      .query(async () => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return [];
        const { reviews } = await import("../drizzle/schema");
        return await dbInstance.select().from(reviews).orderBy(desc(reviews.createdAt)).limit(100);
      }),

    banUser: adminProcedure
      .input(z.object({ userId: z.number(), banned: z.boolean() }))
      .mutation(async ({ input }) => {
        await db.updateUser(input.userId, { role: input.banned ? "banned" : "user" });
        return { success: true };
      }),

    deleteReview: adminProcedure
      .input(z.object({ reviewId: z.number() }))
      .mutation(async ({ input }) => {
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { reviews } = await import("../drizzle/schema");
        await dbInstance.delete(reviews).where(eq(reviews.id, input.reviewId));
        return { success: true };
      }),

    promoteToAdmin: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input }) => {
        await db.updateUser(input.userId, { role: "admin" });
        return { success: true };
      }),

    demoteFromAdmin: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input }) => {
        await db.updateUser(input.userId, { role: "user" });
        return { success: true };
      }),

    setMarketer: adminProcedure
      .input(z.object({ userId: z.number(), marketer: z.boolean() }))
      .mutation(async ({ input }) => {
        const user = await db.getUserById(input.userId);
        if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
        if (input.marketer && !user.email) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "This account has no email address" });
        }
        let referralCode = user.referralCode;
        if (input.marketer && !referralCode) {
          const prefix = (user.name || "MARKETER").split(" ")[0].replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 8) || "MARKETER";
          referralCode = `${prefix}-${randomBytes(2).toString("hex").toUpperCase()}`;
        }
        await db.updateUser(input.userId, {
          loginMethod: input.marketer ? "marketer" : "email",
          ...(referralCode ? { referralCode } : {}),
        });
        const emailSent = input.marketer
          ? await email.sendMarketerPromotionEmail(user.email!, user.name || "Marketer", referralCode!)
          : null;
        return { success: true, emailSent };
      }),

    getMarketerDashboard: adminProcedure
      .input(z.object({ userId: z.number().int().positive() }))
      .query(async ({ input }) => {
        const database = await db.getDb();
        if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [user] = await database.select({ loginMethod: usersTable.loginMethod, walletBalance: usersTable.walletBalance }).from(usersTable).where(eq(usersTable.id, input.userId)).limit(1);
        if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
        const [overrides] = await database.select().from(marketerDashboardOverrides).where(eq(marketerDashboardOverrides.userId, input.userId)).limit(1);
        return { isMarketer: user.loginMethod === "marketer", walletBalance: overrides?.walletBalance ?? user.walletBalance, overrides: overrides || null };
      }),

    updateMarketerDashboard: adminProcedure
      .input(z.object({
        userId: z.number().int().positive(), totalEarned: z.number().min(0).max(100000000),
        sessionsDone: z.number().int().min(0).max(10000000), activeJobs: z.number().int().min(0).max(1000000),
        needsResponse: z.number().int().min(0).max(1000000), totalHours: z.number().min(0).max(100000000),
        pendingPayouts: z.number().min(0).max(100000000), walletBalance: z.number().min(0).max(100000000),
      }))
      .mutation(async ({ input, ctx }) => {
        const database = await db.getDb();
        if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const [user] = await database.select().from(usersTable).where(eq(usersTable.id, input.userId)).limit(1);
        if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
        if (user.loginMethod !== "marketer") throw new TRPCError({ code: "BAD_REQUEST", message: "Dashboard figures can only be edited for marketer accounts." });
        await database.insert(marketerDashboardOverrides).values({
            userId: input.userId, totalEarned: String(input.totalEarned), sessionsDone: input.sessionsDone,
            activeJobs: input.activeJobs, needsResponse: input.needsResponse, totalHours: String(input.totalHours),
            pendingPayouts: String(input.pendingPayouts), walletBalance: String(input.walletBalance), updatedBy: ctx.user.id,
          }).onDuplicateKeyUpdate({ set: {
            totalEarned: String(input.totalEarned), sessionsDone: input.sessionsDone, activeJobs: input.activeJobs,
            needsResponse: input.needsResponse, totalHours: String(input.totalHours), pendingPayouts: String(input.pendingPayouts),
            walletBalance: String(input.walletBalance), updatedBy: ctx.user.id, updatedAt: new Date(),
          } });
        return { success: true };
      }),

    updateUser: adminProcedure
      .input(z.object({ userId: z.number(), name: z.string().optional(), email: z.string().email().optional() }))
      .mutation(async ({ input }) => {
        const { userId, ...data } = input;
        await db.updateUser(userId, data);
        return { success: true };
      }),

    deleteUser: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        if (input.userId === ctx.user.id) throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot delete your own account" });
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { tutorProfiles, learnerProfiles, tutorVerifications, learnerVerifications, verificationDocuments, notifications } = await import("../drizzle/schema");
        await dbInstance.delete(verificationDocuments).where(eq((verificationDocuments as any).userId, input.userId));
        await dbInstance.delete(tutorVerifications).where(eq((tutorVerifications as any).userId, input.userId));
        await dbInstance.delete(learnerVerifications).where(eq((learnerVerifications as any).userId, input.userId));
        await dbInstance.delete(tutorProfiles).where(eq(tutorProfiles.userId, input.userId));
        await dbInstance.delete(learnerProfiles).where(eq((learnerProfiles as any).userId, input.userId));
        await dbInstance.delete(notifications).where(eq((notifications as any).userId, input.userId));
        await dbInstance.delete(usersTable).where(eq(usersTable.id, input.userId));
        return { success: true };
      }),

    // ── Financial Analytics ──────────────────────────────────────────────────
    getFinancialSummary: adminProcedure
      .input(z.object({ period: z.enum(["day", "week", "month", "year", "5years"]) }))
      .query(async ({ input }) => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return null;
        const { tutorProfiles } = await import("../drizzle/schema");
        const { getExchangeRates, toUSD } = await import("./_core/currency");
        const rates = await getExchangeRates();

        const now = new Date();
        const DAY = 86400000;
        const periodMs = input.period === "day" ? DAY : input.period === "week" ? 7*DAY : input.period === "month" ? 30*DAY : input.period === "year" ? 365*DAY : 5*365*DAY;
        const currentStart = new Date(now.getTime() - periodMs);
        const previousStart = new Date(currentStart.getTime() - periodMs);

        const toDateStr = (d: Date) => d.toISOString().slice(0, 10);

        const [allPayments, allPayouts, allExpenses, allRegProfiles] = await Promise.all([
          dbInstance.select().from(paymentsTable).where(gte(paymentsTable.createdAt, previousStart)),
          dbInstance.select().from(payoutsTable).where(gte(payoutsTable.createdAt, previousStart)),
          db.getExpensesInRange(toDateStr(previousStart), toDateStr(now)),
          dbInstance.select().from(tutorProfiles).where(and(eq((tutorProfiles as any).registrationFeePaid, true), gte(tutorProfiles.createdAt, previousStart))),
        ]);

        const inRange = (items: any[], dateField: string, from: Date, to: Date) =>
          items.filter(i => { const d = new Date(i[dateField]); return d >= from && d <= to; });
        const sum = (items: any[], field = "amount") =>
          items.reduce((s: number, i: any) => s + parseFloat(i[field] || "0"), 0);
        // Sum expenses converting each to USD first
        const sumExpensesUSD = (exps: any[]) =>
          exps.reduce((s: number, e: any) => s + toUSD(parseFloat(e.amount || "0"), e.currency || "USD", rates), 0);
        const growth = (curr: number, prev: number) =>
          prev === 0 ? (curr > 0 ? 100 : 0) : parseFloat(((curr - prev) / prev * 100).toFixed(1));

        const calc = (from: Date, to: Date) => {
          const payments = inRange(allPayments, "createdAt", from, to).filter((p: any) => p.status === "succeeded");
          const payouts  = inRange(allPayouts,  "createdAt", from, to).filter((p: any) => p.status === "paid");
          const exps     = allExpenses.filter((e: any) => e.date >= toDateStr(from) && e.date <= toDateStr(to));
          const regs     = inRange(allRegProfiles, "createdAt", from, to);
          const revenue  = sum(payments);
          const payoutsT = sum(payouts);
          const expensesT = sumExpensesUSD(exps); // converted to USD
          const regFeesT = regs.length;
          const profit   = revenue + regFeesT - payoutsT - expensesT;
          return { revenue, payouts: payoutsT, expenses: expensesT, regFees: regFeesT, profit, rawPayments: payments, rawPayouts: payouts, rawExps: exps };
        };

        const curr = calc(currentStart, now);
        const prev = calc(previousStart, currentStart);

        // Build time-series chart buckets
        type Bucket = { label: string; from: Date; to: Date };
        const buckets: Bucket[] = [];
        if (input.period === "day") {
          for (let h = 0; h < 24; h++) {
            const from = new Date(currentStart); from.setMinutes(0,0,0); from.setHours(h);
            const to = new Date(from); to.setMinutes(59,59,999);
            buckets.push({ label: `${String(h).padStart(2,"0")}:00`, from, to });
          }
        } else if (input.period === "week") {
          const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
          for (let d = 0; d < 7; d++) {
            const from = new Date(currentStart.getTime() + d * DAY); from.setHours(0,0,0,0);
            const to = new Date(from); to.setHours(23,59,59,999);
            buckets.push({ label: days[from.getDay()], from, to });
          }
        } else if (input.period === "month") {
          for (let d = 0; d < 30; d++) {
            const from = new Date(currentStart.getTime() + d * DAY); from.setHours(0,0,0,0);
            const to = new Date(from); to.setHours(23,59,59,999);
            buckets.push({ label: `${from.getMonth()+1}/${from.getDate()}`, from, to });
          }
        } else if (input.period === "year") {
          for (let m = 11; m >= 0; m--) {
            const ref = new Date(now.getFullYear(), now.getMonth() - m, 1);
            const from = new Date(ref.getFullYear(), ref.getMonth(), 1);
            const to = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59);
            const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
            buckets.push({ label: months[ref.getMonth()], from, to });
          }
        } else {
          for (let y = 4; y >= 0; y--) {
            const year = now.getFullYear() - y;
            buckets.push({ label: String(year), from: new Date(year, 0, 1), to: new Date(year, 11, 31, 23, 59, 59) });
          }
        }

        const chartData = buckets.map(b => {
          const bPay = inRange(curr.rawPayments, "createdAt", b.from, b.to);
          const bOut = inRange(curr.rawPayouts, "createdAt", b.from, b.to);
          const bExp = curr.rawExps.filter((e: any) => e.date >= toDateStr(b.from) && e.date <= toDateStr(b.to));
          const rev = sum(bPay);
          const exp = sum(bOut) + sumExpensesUSD(bExp); // payouts already USD; expenses converted
          return { label: b.label, revenue: parseFloat(rev.toFixed(2)), expenses: parseFloat(exp.toFixed(2)), profit: parseFloat((rev - exp).toFixed(2)) };
        });

        // Category breakdown — convert each expense to USD
        const catMap: Record<string, number> = {};
        for (const e of curr.rawExps) {
          const usd = toUSD(parseFloat((e as any).amount || "0"), (e as any).currency || "USD", rates);
          catMap[(e as any).category] = (catMap[(e as any).category] || 0) + usd;
        }
        const expenseByCategory = Object.entries(catMap)
          .map(([category, amount]) => ({ category, amount: parseFloat(amount.toFixed(2)) }))
          .sort((a, b) => b.amount - a.amount);

        return {
          current:  { revenue: parseFloat(curr.revenue.toFixed(2)), payouts: parseFloat(curr.payouts.toFixed(2)), expenses: parseFloat(curr.expenses.toFixed(2)), regFees: curr.regFees, profit: parseFloat(curr.profit.toFixed(2)) },
          previous: { revenue: parseFloat(prev.revenue.toFixed(2)), payouts: parseFloat(prev.payouts.toFixed(2)), expenses: parseFloat(prev.expenses.toFixed(2)), regFees: prev.regFees, profit: parseFloat(prev.profit.toFixed(2)) },
          growth:   { revenue: growth(curr.revenue, prev.revenue), payouts: growth(curr.payouts, prev.payouts), expenses: growth(curr.expenses, prev.expenses), profit: growth(curr.profit, prev.profit) },
          chartData,
          expenseByCategory,
        };
      }),

    listExpenses: adminProcedure
      .query(async () => await db.listExpenses()),

    addExpense: adminProcedure
      .input(z.object({ category: z.string().min(1).max(100), description: z.string().min(1).max(500), amount: z.number().positive(), currency: z.string().default("USD"), date: z.string() }))
      .mutation(async ({ input, ctx }) => {
        await db.createExpense({ ...input, amount: input.amount.toFixed(2), createdBy: ctx.user.id });
        return { success: true };
      }),

    deleteExpense: adminProcedure
      .input(z.object({ expenseId: z.number() }))
      .mutation(async ({ input }) => {
        await db.deleteExpense(input.expenseId);
        return { success: true };
      }),

    getCampaignAnalytics: adminProcedure
      .query(async () => {
        const stats = await db.getCampaignStats();
        return stats;
      }),

    getViolations: adminProcedure
      .query(async () => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return [];
        const { sessionViolations } = await import("../drizzle/schema");
        const violations = await dbInstance.select().from(sessionViolations).orderBy(desc(sessionViolations.createdAt)).limit(200);
        const enriched = await Promise.all(violations.map(async (v: any) => {
          const reporter = await db.getUserById(v.reportedBy);
          const reported = await db.getUserById(v.reportedUserId);
          return { ...v, reporterName: reporter?.name || "—", reporterEmail: reporter?.email || "—", reportedName: reported?.name || "—", reportedEmail: reported?.email || "—" };
        }));
        return enriched;
      }),

    updateViolationStatus: adminProcedure
      .input(z.object({ violationId: z.number(), status: z.enum(["reviewed", "banned", "dismissed"]) }))
      .mutation(async ({ input }) => {
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { sessionViolations } = await import("../drizzle/schema");
        const [violation] = await dbInstance.select().from(sessionViolations).where(eq(sessionViolations.id, input.violationId)).limit(1);
        if (!violation) throw new TRPCError({ code: "NOT_FOUND" });
        await dbInstance.update(sessionViolations).set({ status: input.status as any, reviewedAt: new Date() }).where(eq(sessionViolations.id, input.violationId));
        if (input.status === "banned") {
          await db.updateUser((violation as any).reportedUserId, { role: "banned" });
          const bannedUser = await db.getUserById((violation as any).reportedUserId);
          if (bannedUser?.email) {
            email.sendPolicyViolationEmail(bannedUser.email, bannedUser.name || "User", (violation as any).violationType, (violation as any).sessionId, false).catch(() => {});
          }
        }
        return { success: true };
      }),

    disconnectSession: adminProcedure
      .input(z.object({ sessionId: z.number(), reason: z.string().optional() }))
      .mutation(async ({ input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });
        const roomName = `lm-session-${input.sessionId}`;
        await daily.deleteRoom(roomName).catch(() => {});
        await db.updateSession(input.sessionId, {
          status: "cancelled",
          cancellationReason: input.reason || "Disconnected by admin for policy violation",
          cancelledAt: new Date(),
        });
        // Email both participants
        const tutor   = await db.getUserById(session.tutorId);
        const learner = await db.getUserById(session.learnerId);
        const reason  = input.reason || "policy_violation";
        if (tutor?.email)   email.sendPolicyViolationEmail(tutor.email, tutor.name || "Tutor", reason, input.sessionId, false).catch(() => {});
        if (learner?.email) email.sendPolicyViolationEmail(learner.email, learner.name || "Learner", reason, input.sessionId, false).catch(() => {});
        return { success: true };
      }),

    resetUserPassword: adminProcedure
      .input(z.object({ userId: z.number(), newPassword: z.string().min(6) }))
      .mutation(async ({ input }) => {
        await db.updateUser(input.userId, { passwordHash: hashPasswordSecure(input.newPassword) });
        return { success: true };
      }),
  }),

  // ── IntaSend Payments ──────────────────────────────────────────
  intasendPayment: router({
    initializePaystack: protectedProcedure
      .input(z.object({ sessionId: z.number(), description: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user.email) throw new TRPCError({ code: "BAD_REQUEST", message: "Email required for payment" });
        const session = await db.getSession(input.sessionId);
        if (!session || session.learnerId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN", message: "This session does not belong to you" });
        if (session.status !== "awaiting_payment") throw new TRPCError({ code: "BAD_REQUEST", message: "This session is not awaiting payment" });
        const payment = await db.getPaymentBySessionId(input.sessionId);
        if (!payment) throw new TRPCError({ code: "NOT_FOUND", message: "Payment record not found" });
        const amountUSD = Number(payment.amount);
        const kesAmount = Math.round(amountUSD * 130);
        const reference = pesapal.generateReference("LMPS");
        const siteUrl = process.env.SITE_URL || "https://linguamarket.org";
        try {
          const result = await paystack.initializeCheckout({
            reference, email: ctx.user.email, amountMinor: kesAmount * 100, currency: "KES",
            description: input.description || "LinguaMarket language session",
            callbackUrl: `${siteUrl}/learner/dashboard?provider=paystack&session_pay_ref=${encodeURIComponent(reference)}&session_pay_sid=${input.sessionId}`,
            metadata: { userId: ctx.user.id, sessionId: input.sessionId, purpose: "session_payment" },
          });
          await db.createIntasendCheckout({ reference, checkoutId: result.reference, signature: "paystack", purpose: "session_payment", userId: ctx.user.id, sessionId: input.sessionId, amount: String(kesAmount), currency: "KES", amountUSD: amountUSD.toFixed(2) });
          return { authorizationUrl: result.url, reference };
        } catch (error: any) {
          await db.createIntasendCheckout({ reference, checkoutId: reference, signature: "paystack", purpose: "session_payment", userId: ctx.user.id, sessionId: input.sessionId, amount: String(kesAmount), currency: "KES", amountUSD: amountUSD.toFixed(2), status: "failed" }).catch(() => {});
          await notifyPaymentGatewayFailure({ gateway: "Paystack", purpose: `Learner session #${input.sessionId}`, reference, userId: ctx.user.id, userEmail: ctx.user.email, userName: ctx.user.name, error: error?.message });
          throw new TRPCError({ code: "BAD_GATEWAY", message: error?.message || "Paystack is temporarily unavailable" });
        }
      }),
    initializePesapal: protectedProcedure
      .input(z.object({ sessionId: z.number(), description: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user.email) throw new TRPCError({ code: "BAD_REQUEST", message: "Email required for payment" });
        const session = await db.getSession(input.sessionId);
        if (!session || session.learnerId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN", message: "This session does not belong to you" });
        if (session.status !== "awaiting_payment") throw new TRPCError({ code: "BAD_REQUEST", message: "This session is not awaiting payment" });
        const payment = await db.getPaymentBySessionId(input.sessionId);
        if (!payment) throw new TRPCError({ code: "NOT_FOUND", message: "Payment record not found" });
        const amountUSD = parseFloat(payment.amount);
        const kesAmount = Math.round(amountUSD * 130);
        const reference = pesapal.generateReference("LM");
        const siteUrl = process.env.SITE_URL || "https://linguamarket.org";
        try {
          const result = await pesapal.initializeCheckout({
            reference, email: ctx.user.email, amount: kesAmount, currency: "KES",
            description: input.description || "LinguaMarket language session",
            callbackUrl: `${siteUrl}/learner/dashboard?session_pay_ref=${reference}&session_pay_sid=${input.sessionId}&provider=pesapal`,
            cancellationUrl: `${siteUrl}/learner/dashboard`, firstName: ctx.user.name || undefined,
          });
          await db.createIntasendCheckout({
            reference, checkoutId: result.trackingId, signature: "pesapal",
            purpose: "session_payment", userId: ctx.user.id, sessionId: input.sessionId,
            amount: String(kesAmount), currency: "KES", amountUSD: amountUSD.toFixed(2),
          });
          return { authorizationUrl: result.url, reference };
        } catch (error: any) {
          await db.createIntasendCheckout({ reference, checkoutId: `failed-${reference}`, signature: "pesapal", purpose: "session_payment", userId: ctx.user.id, sessionId: input.sessionId, amount: String(kesAmount), currency: "KES", amountUSD: amountUSD.toFixed(2), status: "failed" }).catch(() => {});
          await notifyPaymentGatewayFailure({ gateway: "PesaPal", purpose: `Learner session #${input.sessionId}`, reference, userId: ctx.user.id, userEmail: ctx.user.email, userName: ctx.user.name, error: error?.message });
          throw new TRPCError({ code: "BAD_GATEWAY", message: error?.message || "PesaPal is temporarily unavailable" });
        }
      }),
    initialize: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        amount: z.number(),
        description: z.string().optional(),
      }))
      .mutation(async () => {
        throw new TRPCError({ code: "FORBIDDEN", message: "IntaSend checkout is unavailable. Please use PesaPal." });
      }),

    verify: protectedProcedure
      .input(z.object({ reference: z.string(), sessionId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const checkout = await db.getIntasendCheckoutByReference(input.reference);
        if (!checkout || checkout.userId !== ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Payment session not found" });
        }
        if (checkout.purpose !== "session_payment" || checkout.sessionId !== input.sessionId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Payment does not match this session" });
        }
        const ownedSession = await db.getSession(input.sessionId);
        if (!ownedSession || ownedSession.learnerId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
        const existingPayment = await db.getPaymentBySessionId(input.sessionId);
        if (checkout.status === "succeeded" && existingPayment?.status === "succeeded") {
          return { success: true, reference: input.reference, alreadyProcessed: true };
        }
        if (ownedSession.status !== "awaiting_payment") throw new TRPCError({ code: "BAD_REQUEST", message: "This session is not awaiting payment" });
        const status = checkout.signature === "paystack"
          ? await paystack.verifyTransaction(checkout.reference, { amountMinor: Math.round(Number(checkout.amount) * 100), currency: checkout.currency }).then(result => ({ success: true, paid: result.paid }))
          : checkout.signature === "pesapal"
          ? await pesapal.getTransactionStatus(checkout.checkoutId).then(result => {
              validatePesapalResult(result, checkout);
              return { success: true, paid: result.paid };
            })
          : await intasend.checkCheckoutStatus(checkout.checkoutId, checkout.signature);
        if (!status.success || !status.paid) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Payment not confirmed" });
        }
        const dbInstance = await db.getDb();
        if (dbInstance) {
          if (!existingPayment) throw new TRPCError({ code: "NOT_FOUND", message: "Payment record not found" });
          const won = await dbInstance.transaction(async tx => {
            const claim = await tx.update(intasendCheckouts).set({ status: "succeeded" }).where(and(eq(intasendCheckouts.id, checkout.id), eq(intasendCheckouts.status, "pending")));
            const affected = Number((claim as any)?.[0]?.affectedRows ?? (claim as any)?.affectedRows ?? 0);
            if (checkout.status !== "succeeded" && affected !== 1) return false;
            const paymentUpdate = await tx.update(paymentsTable).set({ status: "succeeded", intasendReference: input.reference, paymentMethod: checkout.signature === "paystack" ? "paystack" : checkout.signature === "pesapal" ? "pesapal" : "intasend" } as any).where(and(eq(paymentsTable.id, existingPayment.id), eq(paymentsTable.status, "pending")));
            const sessionUpdate = await tx.update(sessionsTable).set({ status: "pending" }).where(and(eq(sessionsTable.id, input.sessionId), eq(sessionsTable.status, "awaiting_payment")));
            const paymentAffected = Number((paymentUpdate as any)?.[0]?.affectedRows ?? (paymentUpdate as any)?.affectedRows ?? 0);
            const sessionAffected = Number((sessionUpdate as any)?.[0]?.affectedRows ?? (sessionUpdate as any)?.affectedRows ?? 0);
            if (paymentAffected !== 1 || sessionAffected !== 1) throw new Error("Payment finalization state changed concurrently");
            return true;
          });
          if (!won) {
            const finalized = await db.getPaymentBySessionId(input.sessionId);
            if (finalized?.status === "succeeded") return { success: true, reference: input.reference, alreadyProcessed: true };
            throw new TRPCError({ code: "CONFLICT", message: "Payment is currently being processed" });
          }

          // Credit referrer if this is the referred user's first completed session
          const [userRow] = await dbInstance.select().from(usersTable).where(eq(usersTable.id, ctx.user.id)).limit(1);
          if (userRow?.referredBy) {
            const [ref] = await dbInstance.select().from(referralsTable)
              .where(eq(referralsTable.referredId, ctx.user.id)).limit(1);
            if (ref && ref.status === "pending") {
              await dbInstance.update(referralsTable)
                .set({ status: "credited", creditedAt: new Date() })
                .where(eq(referralsTable.id, ref.id));
              await dbInstance.update(usersTable)
                .set({ walletBalance: sql`walletBalance + 5.00` })
                .where(eq(usersTable.id, userRow.referredBy));
              await dbInstance.insert(walletTxTable).values({
                userId: userRow.referredBy,
                type: "referral_bonus",
                amount: "5.00",
                description: `Referral bonus — ${ctx.user.name || "new user"} completed first session`,
                relatedId: ref.id,
              });
            }
          }

          // Notify tutor (in-app + email)
          const session = await db.getSession(input.sessionId);
          if (session) {
            await db.createNotification({
              userId: session.tutorId,
              type: "booking_confirmation",
              title: "New Session Booking",
              message: `${ctx.user.name || "A learner"} booked a ${session.durationMinutes}-min session. Please accept or decline.`,
              relatedEntityId: input.sessionId,
              relatedEntityType: "session",
            });
            const tutor = await db.getUserById(session.tutorId);
            if (tutor?.email) {
              await email.sendSessionRequestEmail(tutor.email, tutor.name!, {
                sessionId: input.sessionId,
                date: new Date(session.startTime).toLocaleString(),
                duration: session.durationMinutes,
                learnerName: ctx.user.name!,
              });
            }
          }
        }
        return { success: true, reference: input.reference };
      }),
  }),

  // ── Referral System ────────────────────────────────────────────
  referral: router({
    getMyInfo: protectedProcedure.query(async ({ ctx }) => {
      const dbInstance = await db.getDb();
      if (!dbInstance) return { referralCode: null, walletBalance: "0.00", referrals: [], transactions: [] };

      let [userRow] = await dbInstance.select().from(usersTable).where(eq(usersTable.id, ctx.user.id)).limit(1);

      // Backfill referral code if missing — generate from name
      if (!(userRow as any)?.referralCode) {
        const { randomBytes } = await import("crypto");
        const nameSlug = (ctx.user.name || "USER").split(" ")[0].replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 8);
        const code = `${nameSlug}-${randomBytes(2).toString("hex").toUpperCase()}`;
        await dbInstance.update(usersTable).set({ referralCode: code } as any).where(eq(usersTable.id, ctx.user.id));
        [userRow] = await dbInstance.select().from(usersTable).where(eq(usersTable.id, ctx.user.id)).limit(1);
      }

      const myReferrals = await dbInstance.select().from(referralsTable)
        .where(eq(referralsTable.referrerId, ctx.user.id))
        .orderBy(desc(referralsTable.createdAt));
      const transactions = await dbInstance.select().from(walletTxTable)
        .where(eq(walletTxTable.userId, ctx.user.id))
        .orderBy(desc(walletTxTable.createdAt)).limit(20);

      // Enrich referrals with referred user name
      const enriched = await Promise.all(myReferrals.map(async (r) => {
        const referred = await db.getUserById(r.referredId);
        return { ...r, referredName: referred?.name || "User" };
      }));

      const creditedCount = myReferrals.filter(r => r.status === "credited").length;

      // Calculate total lifetime withdrawn
      const totalWithdrawn = transactions
        .filter(t => t.type === "withdrawal")
        .reduce((sum, t) => sum + Math.abs(parseFloat(t.amount as string || "0")), 0);

      // Milestone caps: referrals needed → max lifetime withdrawal
      // Milestone 1: 2 referrals → up to $100
      // Milestone 2: 5 referrals → up to $300
      // Milestone 3: 5 referrals + verified → up to $500
      const isVerified = false; // will extend later via verification table
      let milestoneLevel = 0;
      let withdrawalCap = 0;
      if (creditedCount >= 5 && isVerified) { milestoneLevel = 3; withdrawalCap = 500; }
      else if (creditedCount >= 5)           { milestoneLevel = 2; withdrawalCap = 300; }
      else if (creditedCount >= 2)           { milestoneLevel = 1; withdrawalCap = 100; }

      return {
        referralCode: (userRow as any)?.referralCode || null,
        walletBalance: (userRow as any)?.walletBalance || "0.00",
        referrals: enriched,
        transactions,
        creditedCount,
        pendingCount: myReferrals.filter(r => r.status === "pending").length,
        milestoneLevel,
        withdrawalCap,
        totalWithdrawn: parseFloat(totalWithdrawn.toFixed(2)),
        remainingCap: Math.max(0, withdrawalCap - totalWithdrawn),
        isMarketer: (userRow as any)?.loginMethod === "marketer",
      };
    }),

    requestWithdrawal: protectedProcedure
      .input(z.object({ amount: z.number().min(1), phone: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

        const [userRow] = await dbInstance.select().from(usersTable).where(eq(usersTable.id, ctx.user.id)).limit(1);
        if (userRow?.userType !== "tutor") throw new TRPCError({ code: "FORBIDDEN", message: "Only tutors can request payouts." });
        if (!passesPayoutAccountGate(userRow.accountTier, input.amount)) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Basic accounts can withdraw by upgrading to Pro or by requesting a minimum payout of $50." });
        const balance = parseFloat((userRow as any)?.walletBalance || "0");
        if (balance < input.amount) throw new TRPCError({ code: "BAD_REQUEST", message: "Insufficient wallet balance" });

        // Check milestone eligibility
        const myReferrals = await dbInstance.select().from(referralsTable)
          .where(eq(referralsTable.referrerId, ctx.user.id));
        const creditedCount = myReferrals.filter(r => r.status === "credited").length;

        if (creditedCount < 2) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "You need at least 2 credited referrals before you can withdraw. Share your referral link to unlock withdrawals." });
        }

        // Calculate total withdrawn so far
        const allTx = await dbInstance.select().from(walletTxTable)
          .where(eq(walletTxTable.userId, ctx.user.id));
        const totalWithdrawn = allTx
          .filter(t => t.type === "withdrawal")
          .reduce((sum, t) => sum + Math.abs(parseFloat(t.amount as string || "0")), 0);

        // Determine cap
        const isVerified = false;
        let withdrawalCap = 0;
        if (creditedCount >= 5 && isVerified) withdrawalCap = 500;
        else if (creditedCount >= 5)           withdrawalCap = 300;
        else if (creditedCount >= 2)           withdrawalCap = 100;

        const remainingCap = withdrawalCap - totalWithdrawn;
        if (input.amount > remainingCap) {
          const nextMilestone = creditedCount >= 5
            ? "get verified to unlock $500"
            : creditedCount >= 2
            ? `refer ${5 - creditedCount} more people to unlock $300`
            : "";
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `You can only withdraw $${remainingCap.toFixed(2)} more at your current milestone. ${nextMilestone}`,
          });
        }

        // Record withdrawal (payout method TBD — currently logs it as pending)
        const debit = await dbInstance.update(usersTable)
          .set({ walletBalance: sql`walletBalance - ${input.amount}` })
          .where(and(eq(usersTable.id, ctx.user.id), sql`walletBalance >= ${input.amount}`));
        const debitedRows = Number((debit as any)?.[0]?.affectedRows ?? (debit as any)?.affectedRows ?? 0);
        if (debitedRows !== 1) throw new TRPCError({ code: "CONFLICT", message: "Wallet balance changed; please try again" });
        await dbInstance.insert(walletTxTable).values({
          userId: ctx.user.id,
          type: "withdrawal",
          amount: String(-input.amount),
          description: `Withdrawal request — $${input.amount} to ${input.phone}`,
        });

        return { success: true, amount: input.amount };
      }),
  }),

  // ── Wallet (Learner top-up) ─────────────────────────────────────
  wallet: router({
    getBalance: protectedProcedure.query(async ({ ctx }) => {
      const dbInstance = await db.getDb();
      if (!dbInstance) return { balance: "0.00", transactions: [] };
      const [userRow] = await dbInstance.select().from(usersTable).where(eq(usersTable.id, ctx.user.id)).limit(1);
      const [displayOverride] = userRow?.loginMethod === "marketer"
        ? await dbInstance.select({ walletBalance: marketerDashboardOverrides.walletBalance }).from(marketerDashboardOverrides).where(eq(marketerDashboardOverrides.userId, ctx.user.id)).limit(1)
        : [];
      const transactions = await dbInstance.select().from(walletTxTable)
        .where(eq(walletTxTable.userId, ctx.user.id))
        .orderBy(desc(walletTxTable.createdAt)).limit(30);
      return { balance: displayOverride?.walletBalance ?? (userRow as any)?.walletBalance ?? "0.00", transactions };
    }),

    initializeTopUp: protectedProcedure
      .input(z.object({ amountUSD: z.number().min(1).max(500) }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user.email) throw new TRPCError({ code: "BAD_REQUEST", message: "Email required for payment" });
        const reference = pesapal.generateReference("TOPUP");
        const siteUrl = process.env.SITE_URL || "https://linguamarket.org";
        const kesAmount = Math.round(input.amountUSD * 130);
        try {
          const result = await pesapal.initializeCheckout({
            reference, email: ctx.user.email, amount: kesAmount, currency: "KES",
            description: "LinguaMarket wallet top-up",
            callbackUrl: `${siteUrl}/learner/dashboard?wallet_ref=${reference}&provider=pesapal`,
            cancellationUrl: `${siteUrl}/learner/dashboard`, firstName: ctx.user.name || undefined,
          });
          await db.createIntasendCheckout({
            reference, checkoutId: result.trackingId, signature: "pesapal",
            purpose: "wallet_topup", userId: ctx.user.id,
            amount: String(kesAmount), currency: "KES", amountUSD: String(input.amountUSD),
          });
          return { reference, authorizationUrl: result.url };
        } catch (error: any) {
          await db.createIntasendCheckout({ reference, checkoutId: `failed-${reference}`, signature: "pesapal", purpose: "wallet_topup", userId: ctx.user.id, amount: String(kesAmount), currency: "KES", amountUSD: String(input.amountUSD), status: "failed" }).catch(() => {});
          await notifyPaymentGatewayFailure({ gateway: "PesaPal", purpose: "Learner wallet top-up", reference, userId: ctx.user.id, userEmail: ctx.user.email, userName: ctx.user.name, error: error?.message });
          throw new TRPCError({ code: "BAD_GATEWAY", message: error?.message || "PesaPal is temporarily unavailable" });
        }
      }),

    initializeTopUpPaystack: protectedProcedure
      .input(z.object({ amountUSD: z.number().min(1).max(500) }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user.email) throw new TRPCError({ code: "BAD_REQUEST", message: "Email required for payment" });
        const reference = pesapal.generateReference("TOPUPPS");
        const siteUrl = process.env.SITE_URL || "https://linguamarket.org";
        const kesAmount = Math.round(input.amountUSD * 130);
        try {
          const result = await paystack.initializeCheckout({
            reference, email: ctx.user.email, amountMinor: kesAmount * 100, currency: "KES",
            description: "LinguaMarket wallet top-up",
            callbackUrl: `${siteUrl}/learner/dashboard?provider=paystack&wallet_ref=${encodeURIComponent(reference)}`,
            metadata: { userId: ctx.user.id, purpose: "wallet_topup" },
          });
          await db.createIntasendCheckout({ reference, checkoutId: result.reference, signature: "paystack", purpose: "wallet_topup", userId: ctx.user.id, amount: String(kesAmount), currency: "KES", amountUSD: String(input.amountUSD) });
          return { reference, authorizationUrl: result.url };
        } catch (error: any) {
          await db.createIntasendCheckout({ reference, checkoutId: reference, signature: "paystack", purpose: "wallet_topup", userId: ctx.user.id, amount: String(kesAmount), currency: "KES", amountUSD: String(input.amountUSD), status: "failed" }).catch(() => {});
          await notifyPaymentGatewayFailure({ gateway: "Paystack", purpose: "Learner wallet top-up", reference, userId: ctx.user.id, userEmail: ctx.user.email, userName: ctx.user.name, error: error?.message });
          throw new TRPCError({ code: "BAD_GATEWAY", message: error?.message || "Paystack is temporarily unavailable" });
        }
      }),

    verifyTopUp: protectedProcedure
      .input(z.object({ reference: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const checkout = await db.getIntasendCheckoutByReference(input.reference);
        if (!checkout || checkout.userId !== ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Payment session not found" });
        }
        if (checkout.status === "succeeded") {
          const database = await db.getDb();
          const [currentUser] = database ? await database.select().from(usersTable).where(eq(usersTable.id, ctx.user.id)).limit(1) : [];
          return { success: true, newBalance: (currentUser as any)?.walletBalance || "0.00" };
        }
        const status = checkout.signature === "paystack"
          ? await paystack.verifyTransaction(checkout.reference, { amountMinor: Math.round(Number(checkout.amount) * 100), currency: checkout.currency }).then(result => ({ success: true, paid: result.paid }))
          : checkout.signature === "pesapal"
          ? await pesapal.getTransactionStatus(checkout.checkoutId).then(result => ({ success: true, paid: result.paid }))
          : await intasend.checkCheckoutStatus(checkout.checkoutId, checkout.signature);
        if (!status.success || !status.paid) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Payment not confirmed by PesaPal" });
        }
        const claimed = await db.markIntasendCheckoutSucceeded(checkout.id);
        if (!claimed) throw new TRPCError({ code: "CONFLICT", message: "This payment has already been credited" });

        // Credit the amount that was actually quoted at initiate time — never trust client input for the credit amount
        const amountUSD = parseFloat(checkout.amountUSD || "0");
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        await dbInstance.update(usersTable)
          .set({ walletBalance: sql`walletBalance + ${amountUSD}` })
          .where(eq(usersTable.id, ctx.user.id));
        await dbInstance.insert(walletTxTable).values({
          userId: ctx.user.id,
          type: "topup",
          amount: String(amountUSD),
          description: `Wallet top-up — $${amountUSD} via ${checkout.signature === "paystack" ? "Paystack" : "PesaPal"} (ref: ${input.reference})`,
        });
        // Get new balance and notify
        const [userRow] = await dbInstance.select().from(usersTable).where(eq(usersTable.id, ctx.user.id)).limit(1);
        const newBalance = (userRow as any)?.walletBalance || "0.00";
        if (ctx.user.email) {
          await email.sendWalletTopUpEmail(ctx.user.email, ctx.user.name || "Learner", `$${amountUSD}`, `$${parseFloat(newBalance).toFixed(2)}`).catch(() => {});
        }
        return { success: true, newBalance };
      }),
  }),

  learningAssistant: router({
    settings: protectedProcedure.query(async ({ ctx }) => {
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [row] = await database.select().from(aiUserSettings).where(eq(aiUserSettings.userId, ctx.user.id)).limit(1);
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const [{ count }] = await database.select({ count: sql<number>`count(*)` }).from(aiUsageLogs).where(and(eq(aiUsageLogs.userId, ctx.user.id), gte(aiUsageLogs.createdAt, start)));
      return { consent: row?.consent ?? false, privacyMode: row?.privacyMode ?? true, dailyLimit: row?.dailyLimit ?? 20, locale: row?.locale ?? "en", usedToday: Number(count) };
    }),
    updateSettings: protectedProcedure.input(z.object({ consent: z.boolean(), privacyMode: z.boolean(), locale: z.string().min(2).max(20) })).mutation(async ({ ctx, input }) => {
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await database.insert(aiUserSettings).values({ userId: ctx.user.id, ...input, consentAt: input.consent ? new Date() : null }).onDuplicateKeyUpdate({ set: { ...input, consentAt: input.consent ? new Date() : null } });
      return { success: true };
    }),
    deleteMyAIData: protectedProcedure.mutation(async ({ ctx }) => {
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await database.delete(aiLearningArtifacts).where(eq(aiLearningArtifacts.userId, ctx.user.id));
      await database.delete(aiUsageLogs).where(eq(aiUsageLogs.userId, ctx.user.id));
      return { success: true };
    }),
    listMine: protectedProcedure.query(async ({ ctx }) => {
      const dbInstance = await db.getDb();
      if (!dbInstance) return [];
      const rows = await dbInstance.select().from(aiLearningArtifacts)
        .where(eq(aiLearningArtifacts.userId, ctx.user.id))
        .orderBy(desc(aiLearningArtifacts.createdAt)).limit(30);
      return rows.map(row => ({ ...row, input: JSON.parse(row.inputJson), output: JSON.parse(row.outputJson) }));
    }),

    createPlacement: protectedProcedure
      .input(z.object({
        language: z.string().trim().min(2).max(100),
        selfLevel: z.enum(["complete_beginner", "beginner", "intermediate", "advanced"]),
        goal: z.string().trim().min(5).max(500),
        weeklyHours: z.number().int().min(1).max(30),
        responses: z.array(z.object({ prompt: z.string().max(300), answer: z.string().max(1000) })).min(3).max(10),
      }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.userType !== "learner") throw new TRPCError({ code: "FORBIDDEN", message: "Placement assessment is for learner accounts" });
        const output = await structuredAI(ctx.user.id, "placement", "You are LinguaMarket's language placement specialist. Assess conservatively using CEFR. Never claim a formal certification. Give practical, encouraging recommendations. Return only schema-valid JSON.", input, "placement_result", {
            type: "object", additionalProperties: false,
            properties: {
              cefrLevel: { type: "string", enum: ["Pre-A1", "A1", "A2", "B1", "B2", "C1", "C2"] },
              summary: { type: "string" }, strengths: { type: "array", items: { type: "string" } },
              focusAreas: { type: "array", items: { type: "string" } },
              fourWeekPlan: { type: "array", items: { type: "object", additionalProperties: false, properties: { week: { type: "integer" }, focus: { type: "string" }, activities: { type: "array", items: { type: "string" } } }, required: ["week", "focus", "activities"] } },
              practice: { type: "array", items: { type: "object", additionalProperties: false, properties: { title: { type: "string" }, instruction: { type: "string" }, minutes: { type: "integer" } }, required: ["title", "instruction", "minutes"] } },
            }, required: ["cefrLevel", "summary", "strengths", "focusAreas", "fourWeekPlan", "practice"],
          });
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
        await dbInstance.insert(aiLearningArtifacts).values({ userId: ctx.user.id, artifactType: "placement_assessment", title: `${input.language} placement — ${output.cefrLevel}`, language: input.language, inputJson: JSON.stringify(input), outputJson: JSON.stringify(output) });
        return output;
      }),

    createTeachingMaterial: protectedProcedure
      .input(z.object({
        kind: z.enum(["lesson_plan", "homework"]), language: z.string().trim().min(2).max(100),
        level: z.string().trim().min(1).max(40), topic: z.string().trim().min(3).max(200),
        objective: z.string().trim().min(5).max(500), durationMinutes: z.number().int().min(15).max(180),
        learnerContext: z.string().trim().max(1000).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.userType !== "tutor") throw new TRPCError({ code: "FORBIDDEN", message: "Teaching-material generation is for tutor accounts" });
        const output = await structuredAI(ctx.user.id, "teaching_material", "You are LinguaMarket's teaching assistant. Produce safe, inclusive, age-neutral language-learning material. Do not include copyrighted passages. Return only schema-valid JSON.", input, "teaching_material", {
            type: "object", additionalProperties: false,
            properties: {
              title: { type: "string" }, objective: { type: "string" },
              sections: { type: "array", items: { type: "object", additionalProperties: false, properties: { name: { type: "string" }, minutes: { type: "integer" }, instructions: { type: "array", items: { type: "string" } } }, required: ["name", "minutes", "instructions"] } },
              vocabulary: { type: "array", items: { type: "object", additionalProperties: false, properties: { term: { type: "string" }, meaning: { type: "string" }, example: { type: "string" } }, required: ["term", "meaning", "example"] } },
              exercises: { type: "array", items: { type: "object", additionalProperties: false, properties: { question: { type: "string" }, answerGuide: { type: "string" } }, required: ["question", "answerGuide"] } },
              tutorNotes: { type: "array", items: { type: "string" } },
            }, required: ["title", "objective", "sections", "vocabulary", "exercises", "tutorNotes"],
          });
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
        await dbInstance.insert(aiLearningArtifacts).values({ userId: ctx.user.id, artifactType: input.kind, title: output.title || input.topic, language: input.language, inputJson: JSON.stringify(input), outputJson: JSON.stringify(output) });
        return output;
      }),

    createSessionSummary: protectedProcedure.input(z.object({ sessionId: z.number(), notes: z.string().trim().min(20).max(8000), language: z.string().trim().min(2).max(100) })).mutation(async ({ ctx, input }) => {
      const session = await db.getSession(input.sessionId);
      if (!session || session.tutorId !== ctx.user.id || session.status !== "completed") throw new TRPCError({ code: "FORBIDDEN", message: "Only the tutor can summarize a completed session" });
      const output = await structuredAI(ctx.user.id, "session_summary", "Create an accurate post-session language-learning summary from tutor notes. Do not invent facts. Return JSON only.", input, "session_summary", { type: "object", additionalProperties: false, properties: { summary: { type: "string" }, strengths: { type: "array", items: { type: "string" } }, improvements: { type: "array", items: { type: "string" } }, vocabulary: { type: "array", items: { type: "object", additionalProperties: false, properties: { term: { type: "string" }, meaning: { type: "string" }, example: { type: "string" } }, required: ["term", "meaning", "example"] } }, corrections: { type: "array", items: { type: "string" } }, nextPractice: { type: "array", items: { type: "string" } }, nextObjective: { type: "string" } }, required: ["summary", "strengths", "improvements", "vocabulary", "corrections", "nextPractice", "nextObjective"] });
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await database.insert(sessionSummaries).values({ sessionId: input.sessionId, tutorId: ctx.user.id, learnerId: session.learnerId, notes: input.notes, summaryJson: JSON.stringify(output), status: "draft" }).onDuplicateKeyUpdate({ set: { notes: input.notes, summaryJson: JSON.stringify(output), status: "draft" } });
      return output;
    }),

    publishSessionSummary: protectedProcedure.input(z.object({ sessionId: z.number() })).mutation(async ({ ctx, input }) => {
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const changed = await database.update(sessionSummaries).set({ status: "published" }).where(and(eq(sessionSummaries.sessionId, input.sessionId), eq(sessionSummaries.tutorId, ctx.user.id)));
      if (Number((changed as any)?.[0]?.affectedRows ?? 0) !== 1) throw new TRPCError({ code: "FORBIDDEN" });
      return { success: true };
    }),

    getSessionSummary: protectedProcedure.input(z.object({ sessionId: z.number() })).query(async ({ ctx, input }) => {
      const session = await db.getSession(input.sessionId); if (!session || !canAccessSession(ctx.user, session)) throw new TRPCError({ code: "FORBIDDEN" });
      const database = await db.getDb(); if (!database) return null;
      const [row] = await database.select().from(sessionSummaries).where(eq(sessionSummaries.sessionId, input.sessionId)).limit(1);
      if (!row || (ctx.user.id === row.learnerId && row.status !== "published")) return null;
      return { ...row, summary: JSON.parse(row.summaryJson) };
    }),

    pronunciationFeedback: protectedProcedure.input(z.object({ language: z.string().min(2).max(100), targetText: z.string().min(2).max(1000), transcript: z.string().min(1).max(2000) })).mutation(async ({ ctx, input }) => {
      const output = await structuredAI(ctx.user.id, "pronunciation", "Compare target text with a speech-recognition transcript. Explain likely pronunciation issues cautiously; transcript errors are possible. Give short actionable drills. JSON only.", input, "pronunciation_feedback", { type: "object", additionalProperties: false, properties: { score: { type: "integer", minimum: 0, maximum: 100 }, feedback: { type: "string" }, matchedWords: { type: "array", items: { type: "string" } }, practiceWords: { type: "array", items: { type: "string" } }, drills: { type: "array", items: { type: "string" } } }, required: ["score", "feedback", "matchedWords", "practiceWords", "drills"] });
      const database = await db.getDb(); if (database) await database.insert(aiLearningArtifacts).values({ userId: ctx.user.id, artifactType: "pronunciation", title: `${input.language} pronunciation practice`, language: input.language, inputJson: JSON.stringify(input), outputJson: JSON.stringify(output) });
      return output;
    }),
    pronunciationAudio: protectedProcedure.input(z.object({ language: z.string().min(2).max(100), targetText: z.string().min(2).max(1000), audioBase64: z.string().min(100).max(12_000_000), mimeType: z.enum(["audio/webm", "audio/mp4", "audio/mpeg", "audio/wav", "audio/ogg"]) })).mutation(async ({ ctx, input }) => {
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [settings] = await database.select().from(aiUserSettings).where(eq(aiUserSettings.userId, ctx.user.id)).limit(1);
      if (!settings?.consent) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Enable AI and accept the privacy notice first." });
      const start = new Date(); start.setHours(0, 0, 0, 0); const [{ count }] = await database.select({ count: sql<number>`count(*)` }).from(aiUsageLogs).where(and(eq(aiUsageLogs.userId, ctx.user.id), gte(aiUsageLogs.createdAt, start)));
      if (Number(count) >= settings.dailyLimit) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Daily AI limit reached." });
      const schema = { type: "object", additionalProperties: false, properties: { transcript: { type: "string" }, score: { type: "integer", minimum: 0, maximum: 100 }, feedback: { type: "string" }, matchedWords: { type: "array", items: { type: "string" } }, practiceWords: { type: "array", items: { type: "string" } }, drills: { type: "array", items: { type: "string" } }, audioQuality: { type: "string" } }, required: ["transcript", "score", "feedback", "matchedWords", "practiceWords", "drills", "audioQuality"] };
      try { const output = await invokeGeminiAudio(`Analyze this real pronunciation recording in ${input.language}. Target sentence: ${input.targetText}. Transcribe it, compare pronunciation cautiously, consider clarity/rhythm/pacing, and provide actionable drills. Do not infer identity.`, input.audioBase64, input.mimeType, schema); await database.insert(aiUsageLogs).values({ userId: ctx.user.id, feature: "pronunciation_audio", success: true }); await database.insert(aiLearningArtifacts).values({ userId: ctx.user.id, artifactType: "pronunciation", title: `${input.language} audio pronunciation`, language: input.language, inputJson: JSON.stringify({ targetText: input.targetText, mimeType: input.mimeType }), outputJson: JSON.stringify(output) }); return output; } catch (error) { await database.insert(aiUsageLogs).values({ userId: ctx.user.id, feature: "pronunciation_audio", success: false }).catch(() => {}); throw error; }
    }),

    translateProfile: protectedProcedure.input(z.object({ targetLanguage: z.string().min(2).max(100) })).mutation(async ({ ctx, input }) => {
      if (ctx.user.userType !== "tutor") throw new TRPCError({ code: "FORBIDDEN" });
      const profile = await db.getTutorProfile(ctx.user.id); if (!profile) throw new TRPCError({ code: "NOT_FOUND" });
      const output = await structuredAI(ctx.user.id, "profile_translation", "Translate this tutor profile faithfully. Preserve names, qualifications, language names, and factual meaning. JSON only.", { targetLanguage: input.targetLanguage, bio: profile.bio, qualification: profile.qualification }, "profile_translation", { type: "object", additionalProperties: false, properties: { bio: { type: "string" }, qualification: { type: "string" } }, required: ["bio", "qualification"] });
      const database = await db.getDb(); if (database) await database.insert(aiLearningArtifacts).values({ userId: ctx.user.id, artifactType: "profile_translation", title: `Profile translation — ${input.targetLanguage}`, language: input.targetLanguage, inputJson: JSON.stringify({ profile }), outputJson: JSON.stringify(output) });
      return output;
    }),
    updateArtifact: protectedProcedure.input(z.object({ id: z.number(), title: z.string().min(1).max(200), output: z.record(z.string(), z.unknown()) })).mutation(async ({ ctx, input }) => {
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const changed = await database.update(aiLearningArtifacts).set({ title: input.title, outputJson: JSON.stringify(input.output) }).where(and(eq(aiLearningArtifacts.id, input.id), eq(aiLearningArtifacts.userId, ctx.user.id)));
      if (Number((changed as any)?.[0]?.affectedRows ?? 0) !== 1) throw new TRPCError({ code: "NOT_FOUND" }); return { success: true };
    }),
    dailyPractice: protectedProcedure.input(z.object({ language: z.string().min(2).max(100), minutes: z.number().int().min(5).max(60) })).mutation(async ({ ctx, input }) => {
      const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const history = await database.select().from(aiLearningArtifacts).where(eq(aiLearningArtifacts.userId, ctx.user.id)).orderBy(desc(aiLearningArtifacts.createdAt)).limit(5);
      const output = await structuredAI(ctx.user.id, "daily_practice", "Create a fresh adaptive daily language practice from prior progress. Include achievable activities and answers. JSON only.", { ...input, recentProgress: history.map(x => ({ type: x.artifactType, output: JSON.parse(x.outputJson) })) }, "daily_practice", { type: "object", additionalProperties: false, properties: { title: { type: "string" }, focus: { type: "string" }, activities: { type: "array", items: { type: "object", additionalProperties: false, properties: { task: { type: "string" }, minutes: { type: "integer" }, answerGuide: { type: "string" } }, required: ["task", "minutes", "answerGuide"] } }, reviewTip: { type: "string" } }, required: ["title", "focus", "activities", "reviewTip"] });
      await database.insert(aiLearningArtifacts).values({ userId: ctx.user.id, artifactType: "daily_practice", title: output.title, language: input.language, inputJson: JSON.stringify(input), outputJson: JSON.stringify(output) }); return output;
    }),
    matchTutors: protectedProcedure.input(z.object({ language: z.string().min(2).max(100), goal: z.string().min(3).max(500), availability: z.string().max(300) })).mutation(async ({ ctx, input }) => {
      if (ctx.user.userType !== "learner") throw new TRPCError({ code: "FORBIDDEN" }); const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const candidates = await database.select({ userId: tutorProfiles.userId, bio: tutorProfiles.bio, languages: tutorProfiles.languages, rate: tutorProfiles.hourlyRate, experience: tutorProfiles.yearsOfExperience }).from(tutorProfiles).where(eq(tutorProfiles.isVerified, true)).limit(30);
      const output = await structuredAI(ctx.user.id, "tutor_match", "Rank suitable verified tutors using only supplied public profile data. Explain fit and uncertainty. JSON only.", { request: input, candidates }, "tutor_match", { type: "object", additionalProperties: false, properties: { matches: { type: "array", items: { type: "object", additionalProperties: false, properties: { userId: { type: "integer" }, score: { type: "integer" }, reason: { type: "string" } }, required: ["userId", "score", "reason"] } } }, required: ["matches"] });
      await database.insert(aiLearningArtifacts).values({ userId: ctx.user.id, artifactType: "tutor_match", title: `${input.language} tutor matches`, language: input.language, inputJson: JSON.stringify(input), outputJson: JSON.stringify(output) }); return output;
    }),
    sessionCopilot: protectedProcedure.input(z.object({ sessionId: z.number(), objective: z.string().min(3).max(1000) })).mutation(async ({ ctx, input }) => {
      const session = await db.getSession(input.sessionId); if (!session || !canAccessSession(ctx.user, session)) throw new TRPCError({ code: "FORBIDDEN" });
      const output = await structuredAI(ctx.user.id, "session_copilot", "Provide a live-session support checklist. Support the tutor; never impersonate them or make decisions. JSON only.", { session: { id: session.id, status: session.status }, objective: input.objective, role: ctx.user.userType }, "session_copilot", { type: "object", additionalProperties: false, properties: { opening: { type: "array", items: { type: "string" } }, prompts: { type: "array", items: { type: "string" } }, corrections: { type: "array", items: { type: "string" } }, wrapUp: { type: "array", items: { type: "string" } } }, required: ["opening", "prompts", "corrections", "wrapUp"] }); return output;
    }),
    support: protectedProcedure.input(z.object({ question: z.string().min(3).max(1500), locale: z.string().min(2).max(20) })).mutation(async ({ ctx, input }) => structuredAI(ctx.user.id, "support", "You are LinguaMarket support. Give concise navigation and troubleshooting help. Never claim an account/payment action occurred; escalate billing, safety, identity and legal issues to human support. JSON only.", input, "support", { type: "object", additionalProperties: false, properties: { answer: { type: "string" }, steps: { type: "array", items: { type: "string" } }, needsHuman: { type: "boolean" }, category: { type: "string" } }, required: ["answer", "steps", "needsHuman", "category"] })),
    localize: protectedProcedure.input(z.object({ locale: z.string().min(2).max(20), texts: z.array(z.string().max(500)).min(1).max(30) })).mutation(async ({ ctx, input }) => structuredAI(ctx.user.id, "localization", "Translate interface text naturally and consistently. Preserve placeholders, URLs, product name LinguaMarket, and return the same number/order of strings. JSON only.", input, "localization", { type: "object", additionalProperties: false, properties: { translations: { type: "array", items: { type: "string" } } }, required: ["translations"] })),
    homework: router({
      list: protectedProcedure.query(async ({ ctx }) => { const database = await db.getDb(); if (!database) return []; const rows = await database.select().from(homeworkAssignments).where(ctx.user.userType === "tutor" ? eq(homeworkAssignments.tutorId, ctx.user.id) : eq(homeworkAssignments.learnerId, ctx.user.id)).orderBy(desc(homeworkAssignments.createdAt)); return rows.map(x => ({ ...x, instructions: JSON.parse(x.instructionsJson), feedback: x.feedbackJson ? JSON.parse(x.feedbackJson) : null })); }),
      assign: protectedProcedure.input(z.object({ sessionId: z.number(), title: z.string().min(2).max(200), instructions: z.record(z.string(), z.unknown()), dueAt: z.coerce.date().optional() })).mutation(async ({ ctx, input }) => { const session = await db.getSession(input.sessionId); if (!session || session.tutorId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" }); const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" }); await database.insert(homeworkAssignments).values({ ...input, tutorId: ctx.user.id, learnerId: session.learnerId, instructionsJson: JSON.stringify(input.instructions) }); return { success: true }; }),
      submit: protectedProcedure.input(z.object({ id: z.number(), submission: z.string().min(1).max(12000) })).mutation(async ({ ctx, input }) => { const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" }); await database.update(homeworkAssignments).set({ submissionText: input.submission, status: "submitted" }).where(and(eq(homeworkAssignments.id, input.id), eq(homeworkAssignments.learnerId, ctx.user.id))); return { success: true }; }),
      review: protectedProcedure.input(z.object({ id: z.number() })).mutation(async ({ ctx, input }) => { const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" }); const [item] = await database.select().from(homeworkAssignments).where(and(eq(homeworkAssignments.id, input.id), eq(homeworkAssignments.tutorId, ctx.user.id))).limit(1); if (!item?.submissionText) throw new TRPCError({ code: "BAD_REQUEST" }); const feedback = await structuredAI(ctx.user.id, "homework_review", "Draft constructive homework feedback for tutor review. Do not publish automatically. JSON only.", { instructions: JSON.parse(item.instructionsJson), submission: item.submissionText }, "homework_review", { type: "object", additionalProperties: false, properties: { strengths: { type: "array", items: { type: "string" } }, corrections: { type: "array", items: { type: "string" } }, feedback: { type: "string" } }, required: ["strengths", "corrections", "feedback"] }); await database.update(homeworkAssignments).set({ feedbackJson: JSON.stringify(feedback), status: "reviewed" }).where(eq(homeworkAssignments.id, item.id)); return feedback; }),
    }),
  }),

  messaging: router({
    list: protectedProcedure.input(z.object({ sessionId: z.number() })).query(async ({ ctx, input }) => { const session = await db.getSession(input.sessionId); if (!session || !canAccessSession(ctx.user, session)) throw new TRPCError({ code: "FORBIDDEN" }); const database = await db.getDb(); if (!database) return []; return database.select().from(directMessages).where(eq(directMessages.sessionId, input.sessionId)).orderBy(directMessages.createdAt); }),
    send: protectedProcedure.input(z.object({ sessionId: z.number(), message: z.string().trim().min(1).max(3000) })).mutation(async ({ ctx, input }) => { const session = await db.getSession(input.sessionId); if (!session || !canAccessSession(ctx.user, session)) throw new TRPCError({ code: "FORBIDDEN" }); const recipientId = ctx.user.id === session.tutorId ? session.learnerId : session.tutorId; if (recipientId === ctx.user.id) throw new TRPCError({ code: "BAD_REQUEST" }); const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" }); const [result] = await database.insert(directMessages).values({ sessionId: input.sessionId, senderId: ctx.user.id, recipientId, message: input.message }); return { success: true, id: Number((result as any)?.insertId || 0) }; }),
    translate: protectedProcedure.input(z.object({ messageId: z.number(), targetLanguage: z.string().min(2).max(100) })).mutation(async ({ ctx, input }) => { const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" }); const [message] = await database.select().from(directMessages).where(eq(directMessages.id, input.messageId)).limit(1); if (!message) throw new TRPCError({ code: "NOT_FOUND" }); const session = await db.getSession(message.sessionId); if (!session || !canAccessSession(ctx.user, session)) throw new TRPCError({ code: "FORBIDDEN" }); const output = await structuredAI(ctx.user.id, "message_translation", "Translate the message faithfully without adding content. JSON only.", { text: message.message, targetLanguage: input.targetLanguage }, "message_translation", { type: "object", additionalProperties: false, properties: { translation: { type: "string" } }, required: ["translation"] }); await database.update(directMessages).set({ translation: output.translation, translationLanguage: input.targetLanguage }).where(eq(directMessages.id, message.id)); return output; }),
  }),

  moderationAI: router({
    reviewViolation: adminProcedure.input(z.object({ violationId: z.number() })).mutation(async ({ ctx, input }) => { const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" }); const { sessionViolations } = await import("../drizzle/schema"); const [violation] = await database.select().from(sessionViolations).where(eq(sessionViolations.id, input.violationId)).limit(1); if (!violation) throw new TRPCError({ code: "NOT_FOUND" }); const messages = await database.select().from(directMessages).where(eq(directMessages.sessionId, violation.sessionId)).orderBy(directMessages.createdAt); const output = await structuredAI(ctx.user.id, "moderation_review", "Assist a human marketplace moderator. Analyze only supplied evidence, flag uncertainty, never make the final decision. JSON only.", { violation, messages: messages.map(m => ({ senderId: m.senderId, message: m.message })) }, "moderation_review", { type: "object", additionalProperties: false, properties: { risk: { type: "string", enum: ["low", "medium", "high"] }, confidence: { type: "integer", minimum: 0, maximum: 100 }, policySignals: { type: "array", items: { type: "string" } }, evidence: { type: "array", items: { type: "string" } }, recommendation: { type: "string" }, humanChecks: { type: "array", items: { type: "string" } } }, required: ["risk", "confidence", "policySignals", "evidence", "recommendation", "humanChecks"] }); await database.insert(aiLearningArtifacts).values({ userId: ctx.user.id, artifactType: "moderation_review", title: `Violation #${input.violationId} review`, language: "n/a", inputJson: JSON.stringify({ violationId: input.violationId }), outputJson: JSON.stringify(output) }); return output; }),
    fraudScan: adminProcedure.input(z.object({ userId: z.number() })).mutation(async ({ ctx, input }) => { const database = await db.getDb(); if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" }); const [user] = await database.select({ id: usersTable.id, createdAt: usersTable.createdAt, role: usersTable.role, userType: usersTable.userType }).from(usersTable).where(eq(usersTable.id, input.userId)).limit(1); if (!user) throw new TRPCError({ code: "NOT_FOUND" }); const payments = await database.select().from(paymentsTable).where(or(eq(paymentsTable.tutorId, input.userId), eq(paymentsTable.learnerId, input.userId))).limit(50); const wallet = await database.select().from(walletTxTable).where(eq(walletTxTable.userId, input.userId)).limit(50); const output = await structuredAI(ctx.user.id, "fraud_review", "Assist a human fraud analyst using supplied transaction metadata. Never accuse, block, or alter accounts. Explain uncertainty and required human checks. JSON only.", { user, payments, wallet }, "fraud_review", { type: "object", additionalProperties: false, properties: { risk: { type: "string", enum: ["low", "medium", "high"] }, score: { type: "integer" }, signals: { type: "array", items: { type: "string" } }, recommendedChecks: { type: "array", items: { type: "string" } }, explanation: { type: "string" } }, required: ["risk", "score", "signals", "recommendedChecks", "explanation"] }); await database.insert(aiLearningArtifacts).values({ userId: ctx.user.id, artifactType: "fraud_review", title: `Fraud review — user #${input.userId}`, language: "n/a", inputJson: JSON.stringify({ userId: input.userId }), outputJson: JSON.stringify(output) }); return output; }),
  }),
});

export type AppRouter = typeof appRouter;
