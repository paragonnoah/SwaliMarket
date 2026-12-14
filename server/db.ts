import { eq, and, or, gte, lte, desc, asc, lt, sql, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { getProActivationFeeUsd } from "../shared/proPricing";
import {
  InsertUser,
  users, reviews, passwordResetTokens,
  tutorProfiles,
  learnerProfiles,
  tutorVerifications,
  learnerVerifications,
  verificationDocuments,
  tutorAvailability,
  sessions,
  payments,
  payouts,
  notifications,
  stripeCustomers,
  sessionBids,
  expenses,
  emailSequenceLogs,
  intasendCheckouts,
  referrals,
  walletTransactions,
  aiLearningArtifacts,
  teachingOpportunities,
  marketerDashboardOverrides,
  translationTaskAssignments,
  paymentFailureNotifications,
  paymentRecoveryNotifications,
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
      // Run lightweight column migrations — safe to re-run, catches duplicate-column error
      await runMigrations(_db);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

/**
 * Credit a marketer once at 20% of their referred tutor's actual activation fee.
 * The pending referral row is locked and marked credited in the same transaction,
 * making browser verification and payment webhooks safe to process concurrently.
 */
export async function creditMarketerActivationCommission(tutorUserId: number) {
  const db = await getDb();
  if (!db) return { credited: false, reason: "database_unavailable" as const };

  const result = await db.transaction(async tx => {
    const [activation] = await tx.select({ amountUSD: intasendCheckouts.amountUSD }).from(intasendCheckouts)
      .where(and(eq(intasendCheckouts.userId, tutorUserId), eq(intasendCheckouts.purpose, "tutor_registration"), eq(intasendCheckouts.status, "succeeded")))
      .orderBy(desc(intasendCheckouts.updatedAt)).limit(1);
    const [referral] = await tx.select().from(referrals)
      .where(and(eq(referrals.referredId, tutorUserId), eq(referrals.status, "pending")))
      .limit(1)
      .for("update");
    if (!referral) return { credited: false, reason: "no_pending_referral" as const };

    const [referrer] = await tx.select().from(users)
      .where(eq(users.id, referral.referrerId)).limit(1);
    if (!referrer || referrer.loginMethod !== "marketer") {
      return { credited: false, reason: "referrer_not_marketer" as const };
    }

    const [tutorProfile] = await tx.select({ countryOfOrigin: tutorProfiles.countryOfOrigin }).from(tutorProfiles)
      .where(eq(tutorProfiles.userId, tutorUserId)).limit(1);
    const activationFeeUsd = Number(activation?.amountUSD) || getProActivationFeeUsd(tutorProfile?.countryOfOrigin);
    const commission = (Math.round(activationFeeUsd * 20) / 100).toFixed(2);
    await tx.update(referrals).set({
      status: "credited",
      bonusAmount: commission,
      creditedAt: new Date(),
    }).where(eq(referrals.id, referral.id));
    await tx.update(users)
      .set({ walletBalance: sql`walletBalance + ${commission}` })
      .where(eq(users.id, referrer.id));
    await tx.insert(walletTransactions).values({
      userId: referrer.id,
      type: "referral_bonus",
      amount: commission,
      description: `Marketer commission — 20% of $${activationFeeUsd.toFixed(2)} activation fee`,
      relatedId: referral.id,
    });
    return {
      credited: true,
      marketerId: referrer.id,
      marketerEmail: referrer.email,
      marketerName: referrer.name || "Marketer",
      amount: commission,
    };
  });

  if (result.credited && result.marketerEmail) {
    const email = await import("./_core/email");
    await email.sendMarketerCommissionEmail(
      result.marketerEmail,
      result.marketerName,
      result.amount,
    );
  }
  return result;
}

async function runMigrations(db: ReturnType<typeof drizzle>) {
  const stmts: Array<[string, string, number[]]> = [
    // label, SQL, ignorable MySQL error codes
    ["sessions.agreedRate", "ALTER TABLE sessions ADD COLUMN agreedRate DECIMAL(10,2) NOT NULL DEFAULT 20.00", [1060]],
    ["users.referralCode",  "ALTER TABLE users ADD COLUMN referralCode varchar(12) UNIQUE", [1060]],
    ["users.referredBy",    "ALTER TABLE users ADD COLUMN referredBy int", [1060]],
    ["users.walletBalance", "ALTER TABLE users ADD COLUMN walletBalance DECIMAL(10,2) NOT NULL DEFAULT '0.00'", [1060]],
    ["users.weeklyJobsEmail", "ALTER TABLE users ADD COLUMN weeklyJobsEmail boolean NOT NULL DEFAULT true", [1060]],
    ["users.lastWeeklyJobsEmailAt", "ALTER TABLE users ADD COLUMN lastWeeklyJobsEmailAt timestamp NULL", [1060]],
    ["basic email campaign recipients table", `CREATE TABLE IF NOT EXISTS basicEmailCampaignRecipients (
      id int AUTO_INCREMENT PRIMARY KEY,
      campaignKey varchar(100) NOT NULL,
      userId int NOT NULL,
      email varchar(320) NOT NULL,
      name varchar(200) NOT NULL,
      batchNumber int NOT NULL,
      scheduledAt timestamp NOT NULL,
      status enum('pending','sending','sent','failed') NOT NULL DEFAULT 'pending',
      attempts int NOT NULL DEFAULT 0,
      lastError text NULL,
      sentAt timestamp NULL,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY basicCampaign_user_unique(campaignKey,userId),
      INDEX basicCampaign_campaign_idx(campaignKey),
      INDEX basicCampaign_due_idx(status,scheduledAt)
    )`, []],
    ["referrals table", `CREATE TABLE IF NOT EXISTS referrals (
      id int AUTO_INCREMENT PRIMARY KEY,
      referrerId int NOT NULL,
      referredId int NOT NULL,
      bonusAmount decimal(10,2) NOT NULL DEFAULT '5.00',
      status enum('pending','credited') NOT NULL DEFAULT 'pending',
      creditedAt timestamp NULL,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX referrals_referrerId_idx (referrerId),
      INDEX referrals_referredId_idx (referredId)
    )`, []],
    ["walletTransactions table", `CREATE TABLE IF NOT EXISTS walletTransactions (
      id int AUTO_INCREMENT PRIMARY KEY,
      userId int NOT NULL,
      type enum('referral_bonus','earning','withdrawal','topup','credit') NOT NULL,
      amount decimal(10,2) NOT NULL,
      description varchar(255),
      relatedId int,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX walletTransactions_userId_idx (userId)
    )`, []],
    ["sessions.meetingLink", "ALTER TABLE sessions ADD COLUMN meetingLink varchar(500)", [1060]],
    ["passwordResetTokens table", `CREATE TABLE IF NOT EXISTS passwordResetTokens (
      id int AUTO_INCREMENT PRIMARY KEY,
      userId int NOT NULL,
      token varchar(64) NOT NULL,
      expiresAt timestamp NOT NULL,
      usedAt timestamp NULL,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY passwordResetTokens_token_unique(token),
      INDEX passwordResetTokens_user_idx(userId),
      INDEX passwordResetTokens_expiry_idx(expiresAt)
    )`, []],
    ["payouts.payoutMethod", "ALTER TABLE payouts ADD COLUMN payoutMethod varchar(30) NOT NULL DEFAULT 'mpesa' AFTER mpesaRef", [1060]],
    ["payouts.payoutDetails", "ALTER TABLE payouts ADD COLUMN payoutDetails varchar(500) NULL AFTER payoutMethod", [1060]],
    ["sessions.acceptanceDeadline", "ALTER TABLE sessions ADD COLUMN acceptanceDeadline timestamp NULL", [1060]],
    ["sessions.status enum", `ALTER TABLE sessions MODIFY COLUMN status enum('awaiting_payment','pending','open','confirmed','completed','cancelled') NOT NULL DEFAULT 'awaiting_payment'`, []],
    ["notifications.type enum", `ALTER TABLE notifications MODIFY COLUMN type enum('booking_confirmation','session_reminder','verification_approved','verification_rejected','session_completed','payout_processed','payment','review_request','profile_view','bid_received','session_open') NOT NULL`, []],
    ["sessionBids table", `CREATE TABLE IF NOT EXISTS sessionBids (
      id int AUTO_INCREMENT PRIMARY KEY,
      sessionId int NOT NULL,
      tutorId int NOT NULL,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX sessionBids_sessionId_idx (sessionId),
      INDEX sessionBids_tutorId_idx (tutorId)
    )`, []],
    ["expenses table", `CREATE TABLE IF NOT EXISTS expenses (
      id int AUTO_INCREMENT PRIMARY KEY,
      category varchar(100) NOT NULL,
      description varchar(500) NOT NULL,
      amount decimal(10,2) NOT NULL,
      currency varchar(10) NOT NULL DEFAULT 'USD',
      date varchar(10) NOT NULL,
      createdBy int NOT NULL,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX expenses_date_idx (date),
      INDEX expenses_createdBy_idx (createdBy)
    )`, []],
    ["email_sequence_logs table", `CREATE TABLE IF NOT EXISTS email_sequence_logs (
      id int AUTO_INCREMENT PRIMARY KEY,
      userId int NOT NULL,
      sequenceType enum('tutor_activation','learner_booking') NOT NULL,
      emailNumber int NOT NULL,
      sentAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      clickToken varchar(64),
      redirectUrl varchar(255),
      clickedAt timestamp NULL,
      convertedAt timestamp NULL,
      INDEX esl_userId_idx (userId),
      INDEX esl_token_idx (clickToken)
    )`, []],
    ["aiLearningArtifacts table", `CREATE TABLE IF NOT EXISTS aiLearningArtifacts (
      id int AUTO_INCREMENT PRIMARY KEY,
      userId int NOT NULL,
      artifactType enum('placement_assessment','lesson_plan','homework') NOT NULL,
      title varchar(200) NOT NULL,
      language varchar(100) NOT NULL,
      inputJson text NOT NULL,
      outputJson text NOT NULL,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX aiLearningArtifacts_userId_idx (userId),
      INDEX aiLearningArtifacts_type_idx (artifactType)
    )`, []],
    ["aiLearningArtifacts artifact types", `ALTER TABLE aiLearningArtifacts MODIFY COLUMN artifactType enum('placement_assessment','lesson_plan','homework','session_summary','pronunciation','profile_translation','moderation_review','daily_practice','tutor_match','session_copilot','support','fraud_review','localization') NOT NULL`, []],
    ["user account tier", `ALTER TABLE users ADD COLUMN accountTier enum('basic','pro') NOT NULL DEFAULT 'pro' AFTER userType`, [1060]],
    ["user preferred language", `ALTER TABLE users ADD COLUMN preferredLanguage varchar(20) NOT NULL DEFAULT 'en' AFTER lastWeeklyJobsEmailAt`, [1060]],
    ["user preferred currency", `ALTER TABLE users ADD COLUMN preferredCurrency varchar(3) NOT NULL DEFAULT 'USD' AFTER preferredLanguage`, [1060]],
    ["user preferred timezone", `ALTER TABLE users ADD COLUMN preferredTimezone varchar(80) NOT NULL DEFAULT 'UTC' AFTER preferredCurrency`, [1060]],
    ["users.termsAcceptedAt", "ALTER TABLE users ADD COLUMN termsAcceptedAt timestamp NULL", [1060]],
    ["users.privacyAcceptedAt", "ALTER TABLE users ADD COLUMN privacyAcceptedAt timestamp NULL", [1060]],
    ["users.termsVersion", "ALTER TABLE users ADD COLUMN termsVersion varchar(20) NULL", [1060]],
    ["users.privacyVersion", "ALTER TABLE users ADD COLUMN privacyVersion varchar(20) NULL", [1060]],
    ["directMessages table", `CREATE TABLE IF NOT EXISTS directMessages (id int AUTO_INCREMENT PRIMARY KEY, sessionId int NOT NULL, senderId int NOT NULL, recipientId int NOT NULL, message text NOT NULL, translation text NULL, translationLanguage varchar(100) NULL, moderationJson text NULL, isRead boolean NOT NULL DEFAULT false, createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX directMessages_sessionId_idx(sessionId), INDEX directMessages_recipientId_idx(recipientId))`, []],
    ["sessionSummaries table", `CREATE TABLE IF NOT EXISTS sessionSummaries (id int AUTO_INCREMENT PRIMARY KEY, sessionId int NOT NULL UNIQUE, tutorId int NOT NULL, learnerId int NOT NULL, notes text NOT NULL, summaryJson text NOT NULL, status enum('draft','published') NOT NULL DEFAULT 'draft', createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, INDEX sessionSummaries_tutorId_idx(tutorId), INDEX sessionSummaries_learnerId_idx(learnerId))`, []],
    ["aiUserSettings table", `CREATE TABLE IF NOT EXISTS aiUserSettings (id int AUTO_INCREMENT PRIMARY KEY, userId int NOT NULL UNIQUE, consent boolean NOT NULL DEFAULT false, privacyMode boolean NOT NULL DEFAULT true, dailyLimit int NOT NULL DEFAULT 20, locale varchar(20) NOT NULL DEFAULT 'en', consentAt timestamp NULL, updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, INDEX aiUserSettings_userId_idx(userId))`, []],
    ["aiUsageLogs table", `CREATE TABLE IF NOT EXISTS aiUsageLogs (id int AUTO_INCREMENT PRIMARY KEY, userId int NOT NULL, feature varchar(60) NOT NULL, success boolean NOT NULL DEFAULT true, createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX aiUsageLogs_userId_idx(userId), INDEX aiUsageLogs_createdAt_idx(createdAt))`, []],
    ["homeworkAssignments table", `CREATE TABLE IF NOT EXISTS homeworkAssignments (id int AUTO_INCREMENT PRIMARY KEY, sessionId int NOT NULL, tutorId int NOT NULL, learnerId int NOT NULL, title varchar(200) NOT NULL, instructionsJson text NOT NULL, submissionText text NULL, feedbackJson text NULL, status enum('assigned','submitted','reviewed') NOT NULL DEFAULT 'assigned', dueAt timestamp NULL, createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, INDEX homeworkAssignments_tutorId_idx(tutorId), INDEX homeworkAssignments_learnerId_idx(learnerId))`, []],
    ["teachingOpportunities table", `CREATE TABLE IF NOT EXISTS teachingOpportunities (id int AUTO_INCREMENT PRIMARY KEY, title varchar(200) NOT NULL, language varchar(100) NOT NULL, learnerCountry varchar(100) NOT NULL, learnerProfile varchar(240) NOT NULL, goal varchar(240) NOT NULL, level varchar(60) NOT NULL, hourlyRate decimal(10,2) NOT NULL DEFAULT 20.00, status enum('open','matched','closed') NOT NULL DEFAULT 'open', createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, INDEX teachingOpportunities_status_idx(status), INDEX teachingOpportunities_language_idx(language))`, []],
    ["opportunity type", `ALTER TABLE teachingOpportunities ADD COLUMN opportunityType enum('teaching','translation') NOT NULL DEFAULT 'teaching' AFTER title`, [1060]],
    ["opportunity source text", `ALTER TABLE teachingOpportunities ADD COLUMN sourceText varchar(200) NULL AFTER learnerCountry`, [1060]],
    ["opportunity target language", `ALTER TABLE teachingOpportunities ADD COLUMN targetLanguage varchar(100) NULL AFTER sourceText`, [1060]],
    ["opportunity rate unit", `ALTER TABLE teachingOpportunities ADD COLUMN rateUnit enum('hour','task') NOT NULL DEFAULT 'hour' AFTER hourlyRate`, [1060]],
    ["translation micro-job reward range", `UPDATE teachingOpportunities SET hourlyRate = CASE MOD(id,4) WHEN 0 THEN 0.10 WHEN 1 THEN 0.11 WHEN 2 THEN 0.12 ELSE 0.13 END, rateUnit = 'task' WHERE opportunityType = 'translation'`, []],
    ["opportunityApplications table", `CREATE TABLE IF NOT EXISTS opportunityApplications (id int AUTO_INCREMENT PRIMARY KEY, opportunityId int NOT NULL, tutorId int NOT NULL, status enum('queued','matched','withdrawn') NOT NULL DEFAULT 'queued', createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, UNIQUE KEY opportunityApplications_unique(opportunityId,tutorId), INDEX opportunityApplications_opportunity_idx(opportunityId), INDEX opportunityApplications_tutor_idx(tutorId))`, []],
    ["translation task assignments table", `CREATE TABLE IF NOT EXISTS translationTaskAssignments (id int AUTO_INCREMENT PRIMARY KEY, opportunityId int NOT NULL, tutorId int NOT NULL, sourceText varchar(200) NOT NULL, sourceLanguage varchar(100) NOT NULL DEFAULT 'English', targetLanguage varchar(100) NOT NULL, reward decimal(10,2) NOT NULL, origin enum('system','learner') NOT NULL DEFAULT 'system', status enum('claimed','submitted','completed') NOT NULL DEFAULT 'claimed', submittedText text NULL, claimedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, submittedAt timestamp NULL, completedAt timestamp NULL, UNIQUE KEY translationTasks_unique(opportunityId,tutorId), INDEX translationTasks_opportunity_idx(opportunityId), INDEX translationTasks_tutor_idx(tutorId))`, []],
    ["translation task cooldown email", "ALTER TABLE translationTaskAssignments ADD COLUMN cooldownEmailSentAt timestamp NULL AFTER completedAt", [1060]],
    ["translation task platform fee", "ALTER TABLE translationTaskAssignments ADD COLUMN platformFee decimal(10,2) NULL AFTER reward", [1060]],
    ["translation task net reward", "ALTER TABLE translationTaskAssignments ADD COLUMN netReward decimal(10,2) NULL AFTER platformFee", [1060]],
    ["marketerDashboardOverrides table", `CREATE TABLE IF NOT EXISTS marketerDashboardOverrides (id int AUTO_INCREMENT PRIMARY KEY, userId int NOT NULL UNIQUE, totalEarned decimal(12,2) NULL, sessionsDone int NULL, activeJobs int NULL, needsResponse int NULL, totalHours decimal(10,1) NULL, pendingPayouts decimal(12,2) NULL, walletBalance decimal(12,2) NULL, updatedBy int NULL, updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, INDEX marketerDashboardOverrides_user_idx(userId))`, []],
    ["marketer dashboard display wallet", `ALTER TABLE marketerDashboardOverrides ADD COLUMN walletBalance decimal(12,2) NULL AFTER pendingPayouts`, [1060]],
    ["backfill historical IntaSend learner payments", `INSERT IGNORE INTO intasendCheckouts (reference,checkoutId,signature,purpose,userId,sessionId,amount,currency,amountUSD,status,createdAt,updatedAt)
      SELECT p.intasendReference, CONCAT('historical-payment-',p.id), 'intasend', 'session_payment', p.learnerId, p.sessionId,
        ROUND(p.amount * 130,2), 'KES', p.amount,
        CASE WHEN p.status='succeeded' THEN 'succeeded' WHEN p.status='failed' THEN 'failed' ELSE 'pending' END,
        p.createdAt, p.updatedAt
      FROM payments p
      WHERE p.intasendReference IS NOT NULL AND p.intasendReference <> ''`, []],
    ["backfill historical IntaSend tutor activations", `INSERT IGNORE INTO intasendCheckouts (reference,checkoutId,signature,purpose,userId,amount,currency,status,createdAt,updatedAt)
      SELECT tp.registrationFeeRef, CONCAT('historical-registration-',tp.id), 'intasend', 'tutor_registration', tp.userId,
        130.00, 'KES', 'succeeded', tp.createdAt, tp.updatedAt
      FROM tutorProfiles tp
      WHERE tp.registrationFeePaid=1 AND tp.registrationFeeRef LIKE 'REG-%'`, []],
    ["payment failure notification ledger", `CREATE TABLE IF NOT EXISTS paymentFailureNotifications (id int AUTO_INCREMENT PRIMARY KEY, userId int NOT NULL UNIQUE, firstFailedReference varchar(140) NOT NULL, sentAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX paymentFailureNotifications_userId_idx(userId))`, []],
    ["payment recovery notification ledger", `CREATE TABLE IF NOT EXISTS paymentRecoveryNotifications (id int AUTO_INCREMENT PRIMARY KEY, userId int NOT NULL UNIQUE, lastAttemptReference varchar(140) NOT NULL, purpose enum('tutor_registration','session_payment','wallet_topup') NOT NULL, sentAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX paymentRecoveryNotifications_userId_idx(userId))`, []],
    ["company documents table", `CREATE TABLE IF NOT EXISTS companyDocuments (
      id int AUTO_INCREMENT PRIMARY KEY,
      title varchar(180) NOT NULL,
      originalName varchar(255) NOT NULL,
      storageName varchar(160) NOT NULL UNIQUE,
      mimeType varchar(120) NOT NULL,
      sizeBytes int NOT NULL,
      uploadedBy int NOT NULL,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX companyDocuments_uploadedBy_idx(uploadedBy),
      INDEX companyDocuments_createdAt_idx(createdAt)
    )`, []],
    ["company document shares table", `CREATE TABLE IF NOT EXISTS companyDocumentShares (
      id int AUTO_INCREMENT PRIMARY KEY,
      documentId int NOT NULL,
      tokenHash varchar(64) NOT NULL UNIQUE,
      createdBy int NOT NULL,
      expiresAt timestamp NOT NULL,
      revokedAt timestamp NULL,
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX companyDocumentShares_documentId_idx(documentId),
      INDEX companyDocumentShares_expiresAt_idx(expiresAt)
    )`, []],
    ["seed teaching opportunities", `INSERT IGNORE INTO teachingOpportunities (id,title,language,learnerCountry,learnerProfile,goal,level,hourlyRate) VALUES
      (1,'Swahili for a Chinese professional in Nairobi','Swahili','China','Professional living in Nairobi, Kenya','Workplace and everyday conversation','Beginner',20),(2,'Kikuyu for an international researcher','Kikuyu','United Kingdom','Researcher based in Kiambu, Kenya','Community communication and cultural understanding','Beginner',22),(3,'Swahili conversation for an expatriate family','Swahili','United States','Family relocating to Nairobi, Kenya','Daily conversation and settling in','Complete beginner',20),(4,'Luo language and culture coaching','Luo','Germany','Development professional working in Kisumu, Kenya','Community conversation','Beginner',22),(5,'Luganda for an East Africa business traveller','Luganda','China','Business traveller working across East Africa','Business and travel conversation','Beginner',20),(6,'Kinyarwanda conversation coaching','Kinyarwanda','Canada','Professional relocating to Kigali','Everyday fluency','Intermediate',20),(7,'Somali for a humanitarian worker in Kenya','Somali','France','Humanitarian worker based in Garissa, Kenya','Field communication','Beginner',24),(8,'Kamba for community engagement','Kamba','Japan','Volunteer working in Machakos, Kenya','Local community conversation','Complete beginner',20),(9,'Maasai language and cultural orientation','Maasai','Australia','Conservation professional in Narok, Kenya','Community greetings and cultural fluency','Beginner',24),(10,'English coaching for a Swahili-speaking professional','English','Kenya','Professional preparing for international interviews','Interview and workplace English','Intermediate',20),(11,'Swahili pronunciation for a Korean student','Swahili','South Korea','University student studying in Kenya','Pronunciation and conversation','Beginner',20),(12,'Kikuyu heritage-language coaching','Kikuyu','United States','Diaspora learner reconnecting with family','Family conversation','Beginner',22),(13,'Amharic for an NGO professional','Amharic','Kenya','Regional NGO employee travelling to Ethiopia','Work and travel communication','Beginner',22),(14,'Arabic conversation for an East African trader','Arabic (Modern Standard)','Kenya','Small-business owner expanding into Gulf markets','Business conversation','Beginner',22),(15,'French for a Kenyan regional professional','French','Kenya','Professional working across Francophone Africa','Business communication','Intermediate',20),(16,'Swahili for a Japanese tourism professional','Swahili','Japan','Tourism professional based in Mombasa, Kenya','Hospitality and customer communication','Beginner',20),(17,'Tigrinya community-language support','Tigrinya','Kenya','Community services professional in Nairobi','Practical conversation','Beginner',22),(18,'Kalenjin heritage language lessons','Kalenjin','United Kingdom','Diaspora learner connecting with relatives','Family and cultural conversation','Complete beginner',22),(19,'Meru language coaching for field work','Meru','Netherlands','Agricultural researcher working in Meru, Kenya','Field communication','Beginner',22),(20,'Swahili for a Chinese engineering team','Swahili','China','Engineering team assigned to a Kenyan project','Safety, workplace and everyday language','Complete beginner',24)`, []],
  ];
  for (const [label, sql, ignoreErrors] of stmts) {
    try {
      await db.execute(sql as any);
      console.log(`[Migration] Applied: ${label}`);
    } catch (e: any) {
      // Drizzle may wrap MySQL errors; check both top-level and cause
      const errno = e?.errno ?? e?.cause?.errno ?? e?.original?.errno;
      if (!ignoreErrors.includes(errno)) console.warn(`[Migration] ${label}:`, e?.message?.split('\n')[0]);
    }
  }

  // Maintain a sizeable, varied opportunity pool. This is idempotent and only
  // fills the table when it contains fewer than 420 records.
  try {
    const [totalRow] = await db.select({ total: sql<number>`count(*)` }).from(teachingOpportunities);
    const total = Number(totalRow?.total || 0);
    if (total < 420) {
      const languages = ["Swahili", "English", "Kikuyu", "Luo", "Luganda", "Kinyarwanda", "Somali", "Kamba", "Maasai", "Kalenjin", "Meru", "Amharic", "Arabic", "French", "Tigrinya"];
      const countries = ["China", "Kenya", "United States", "United Kingdom", "Germany", "France", "Japan", "South Korea", "Canada", "Australia", "India", "Brazil", "Netherlands", "United Arab Emirates", "South Africa"];
      const audiences = ["professional in Nairobi", "international researcher", "university student", "expatriate family", "regional business traveller", "humanitarian worker", "tourism professional", "diaspora learner", "field researcher", "healthcare professional"];
      const goals = ["Workplace and everyday conversation", "Travel and cultural fluency", "Interview and professional communication", "Community engagement", "Pronunciation and confident conversation", "Family and heritage communication"];
      const levels = ["Complete beginner", "Beginner", "Intermediate", "Upper intermediate"];
      const rows = Array.from({ length: 420 - total }, (_, offset) => {
        const n = total + offset;
        const language = languages[n % languages.length];
        const country = countries[(n * 7) % countries.length];
        const audience = audiences[(n * 3) % audiences.length];
        return {
          title: `${language} coaching for a ${audience}`,
          language,
          learnerCountry: country,
          learnerProfile: `${audience.charAt(0).toUpperCase()}${audience.slice(1)} from ${country}`,
          goal: goals[(n * 5) % goals.length],
          level: levels[(n * 11) % levels.length],
          hourlyRate: String(18 + (n % 8)),
          status: "open" as const,
        };
      });
      for (let start = 0; start < rows.length; start += 100) {
        await db.insert(teachingOpportunities).values(rows.slice(start, start + 100));
      }
      console.log(`[Migration] Seeded ${rows.length} additional teaching opportunities.`);
    }
  } catch (e: any) {
    console.warn("[Migration] opportunity pool:", e?.message?.split("\n")[0]);
  }

  // Add translation micro-jobs while keeping the combined pool at 500 records.
  try {
    const [totalRow] = await db.select({ total: sql<number>`count(*)` }).from(teachingOpportunities);
    const total = Number(totalRow?.total || 0);
    if (total < 500) {
      const pairs = [
        ["cup", "Swahili", "kikombe"], ["water", "Swahili", "maji"], ["book", "Swahili", "kitabu"], ["friend", "Swahili", "rafiki"],
        ["house", "Kikuyu", "nyumba"], ["water", "Kikuyu", "maaĩ"], ["child", "Kikuyu", "mwana"], ["food", "Kikuyu", "irio"],
        ["hello", "Luo", "misawa"], ["water", "Luo", "pi"], ["home", "Luo", "dala"], ["child", "Luo", "nyathi"],
        ["thank you", "Luganda", "webale"], ["water", "Luganda", "amazzi"], ["food", "Luganda", "emmere"], ["friend", "Luganda", "mukwano"],
        ["hello", "Kinyarwanda", "muraho"], ["water", "Kinyarwanda", "amazi"], ["book", "Kinyarwanda", "igitabo"], ["child", "Kinyarwanda", "umwana"],
        ["thank you", "Somali", "mahadsanid"], ["water", "Somali", "biyo"], ["book", "Somali", "buug"], ["friend", "Somali", "saaxiib"],
        ["hello", "Amharic", "selam"], ["water", "Amharic", "wuha"], ["house", "Amharic", "bet"], ["friend", "Amharic", "gorebet"],
      ] as const;
      const countries = ["Kenya", "China", "United States", "United Kingdom", "Germany", "Canada", "Japan", "France"];
      const rows = Array.from({ length: 500 - total }, (_, offset) => {
        const [source, target, answer] = pairs[offset % pairs.length];
        const reward = ["0.10", "0.11", "0.12", "0.13"][offset % 4];
        return { title: `Translate “${source}” into ${target}`, opportunityType: "translation" as const, language: "English", learnerCountry: countries[offset % countries.length], sourceText: source, targetLanguage: target, learnerProfile: `Short ${target} vocabulary translation`, goal: `Translate “${source}” accurately (reference: ${answer})`, level: "Micro-task", hourlyRate: reward, rateUnit: "task" as const, status: "open" as const };
      });
      await db.insert(teachingOpportunities).values(rows);
      console.log(`[Migration] Seeded ${rows.length} translation micro-jobs.`);
    }
  } catch (e: any) {
    console.warn("[Migration] translation opportunity pool:", e?.message?.split("\n")[0]);
  }
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod", "passwordHash", "referralCode", "termsVersion", "privacyVersion"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      (values as any)[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if ((user as any).referredBy !== undefined) {
      (values as any).referredBy = (user as any).referredBy;
      updateSet.referredBy = (user as any).referredBy;
    }
    for (const field of ["termsAcceptedAt", "privacyAcceptedAt"] as const) {
      if (user[field] !== undefined) {
        values[field] = user[field];
        updateSet[field] = user[field];
      }
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserById(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function updateUser(userId: number, data: any) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set(data).where(eq(users.id, userId));
}

// Tutor Profile Queries
export async function getTutorProfile(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(tutorProfiles).where(eq(tutorProfiles.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createTutorProfile(userId: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.insert(tutorProfiles).values({ userId, ...data });
  return result;
}

export async function updateTutorProfile(userId: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.update(tutorProfiles).set(data).where(eq(tutorProfiles.userId, userId));
}

// Learner Profile Queries
export async function getLearnerProfile(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(learnerProfiles).where(eq(learnerProfiles.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createLearnerProfile(userId: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(learnerProfiles).values({ userId, ...data });
}

export async function updateLearnerProfile(userId: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.update(learnerProfiles).set(data).where(eq(learnerProfiles.userId, userId));
}

// Tutor Verification Queries
export async function getTutorVerification(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(tutorVerifications).where(eq(tutorVerifications.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createTutorVerification(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(tutorVerifications).values({ userId });
}

export async function updateTutorVerification(userId: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.update(tutorVerifications).set(data).where(eq(tutorVerifications.userId, userId));
}

// Learner Verification Queries
export async function getLearnerVerification(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(learnerVerifications).where(eq(learnerVerifications.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createLearnerVerification(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(learnerVerifications).values({ userId });
}

export async function updateLearnerVerification(userId: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.update(learnerVerifications).set(data).where(eq(learnerVerifications.userId, userId));
}

// Verification Document Queries
export async function createVerificationDocument(data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(verificationDocuments).values(data);
}

export async function getVerificationDocuments(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(verificationDocuments).where(eq(verificationDocuments.userId, userId));
}

export async function cleanupDuplicateVerificationDocuments() {
  const db = await getDb();
  if (!db) return { removed: 0, affectedUsers: 0, user371Removed: 0 };
  const [documents, userRows] = await Promise.all([
    db.select().from(verificationDocuments),
    db.select({ id: users.id, userType: users.userType }).from(users),
  ]);
  const userTypes = new Map(userRows.map(user => [user.id, user.userType]));
  const groups = new Map<string, typeof documents>();
  for (const document of documents) {
    const key = String(document.fileKey || "");
    const storedSlot = key.includes(":") ? key.split(":")[0] : document.documentType;
    const groupKey = `${document.userId}:${storedSlot}`;
    groups.set(groupKey, [...(groups.get(groupKey) || []), document]);
  }

  const removeIds: number[] = [];
  const affectedUsers = new Set<number>();
  const priority: Record<string, number> = { approved: 3, pending: 2, rejected: 1 };
  for (const group of Array.from(groups.values())) {
    const sample = group[0];
    const isLegacyLearnerId = userTypes.get(sample.userId) === "learner"
      && sample.documentType === "government_id"
      && group.every((document: any) => !String(document.fileKey || "").includes(":"));
    const keepCount = isLegacyLearnerId ? 2 : 1;
    if (group.length <= keepCount) continue;
    const ordered = [...group].sort((a, b) =>
      (priority[b.status] - priority[a.status])
      || (new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
      || (b.id - a.id)
    );
    for (const duplicate of ordered.slice(keepCount)) {
      removeIds.push(duplicate.id);
      affectedUsers.add(duplicate.userId);
    }
  }
  if (removeIds.length) {
    await db.delete(verificationDocuments).where(inArray(verificationDocuments.id, removeIds));
  }
  return {
    removed: removeIds.length,
    affectedUsers: affectedUsers.size,
    user371Removed: documents.filter(document => document.userId === 371 && removeIds.includes(document.id)).length,
  };
}

export async function getPendingVerificationDocuments() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(verificationDocuments).where(eq(verificationDocuments.status, 'pending'));
}

export async function getAllVerificationDocuments() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(verificationDocuments).orderBy(desc(verificationDocuments.uploadedAt));
}

export async function updateVerificationDocument(docId: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.update(verificationDocuments).set(data).where(eq(verificationDocuments.id, docId));
}

// Tutor Availability Queries
export async function getTutorAvailability(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(tutorAvailability).where(eq(tutorAvailability.userId, userId));
}

export async function createTutorAvailability(data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(tutorAvailability).values(data);
}

export async function updateTutorAvailability(id: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.update(tutorAvailability).set(data).where(eq(tutorAvailability.id, id));
}

// Session Queries
export async function createSession(data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(sessions).values(data);
}

export async function getSession(sessionId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(sessions).where(eq(sessions.id, sessionId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getTutorSessions(tutorId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(sessions).where(eq(sessions.tutorId, tutorId)).orderBy(desc(sessions.startTime));
}

export async function getLearnerSessions(learnerId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(sessions).where(eq(sessions.learnerId, learnerId)).orderBy(desc(sessions.startTime));
}

export async function getOpenSessions(tutorLanguages?: string[]) {
  const db = await getDb();
  if (!db) return [];

  // Lazily expire pending sessions past their acceptance deadline
  await db.update(sessions)
    .set({ status: "open" })
    .where(and(eq(sessions.status, "pending"), lt(sessions.acceptanceDeadline as any, new Date())));

  const rows = await db
    .select({
      id: sessions.id,
      learnerId: sessions.learnerId,
      tutorId: sessions.tutorId,
      startTime: sessions.startTime,
      endTime: sessions.endTime,
      durationMinutes: sessions.durationMinutes,
      status: sessions.status,
      notes: sessions.notes,
      agreedRate: sessions.agreedRate,
      createdAt: sessions.createdAt,
      learnerName: users.name,
      targetLanguage: learnerProfiles.targetLanguage,
    })
    .from(sessions)
    .leftJoin(users, eq(sessions.learnerId, users.id))
    .leftJoin(learnerProfiles, eq(sessions.learnerId, learnerProfiles.userId))
    .where(eq(sessions.status, "open"))
    .orderBy(asc(sessions.startTime))
    .limit(100);
  if (!tutorLanguages || tutorLanguages.length === 0) return rows;
  const langs = tutorLanguages.map(l => l.toLowerCase());
  return rows.filter(r => !r.targetLanguage || langs.includes(r.targetLanguage.toLowerCase()));
}

export async function getSessionBids(sessionId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select({ id: sessionBids.id, sessionId: sessionBids.sessionId, tutorId: sessionBids.tutorId, createdAt: sessionBids.createdAt, tutorName: users.name })
    .from(sessionBids)
    .leftJoin(users, eq(sessionBids.tutorId, users.id))
    .where(eq(sessionBids.sessionId, sessionId));
}

export async function createSessionBid(sessionId: number, tutorId: number) {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select().from(sessionBids).where(and(eq(sessionBids.sessionId, sessionId), eq(sessionBids.tutorId, tutorId))).limit(1);
  if (existing.length > 0) return;
  await db.insert(sessionBids).values({ sessionId, tutorId });
}

export async function getBidsForLearnerSessions(learnerId: number) {
  const db = await getDb();
  if (!db) return [];
  const learnerSessions = await db.select({ id: sessions.id }).from(sessions)
    .where(and(eq(sessions.learnerId, learnerId), eq(sessions.status, "open")));
  if (learnerSessions.length === 0) return [];
  const sessionIds = learnerSessions.map(s => s.id);
  const bids: any[] = [];
  for (const sid of sessionIds) {
    const b = await getSessionBids(sid);
    bids.push(...b);
  }
  return bids;
}

export async function hasProfileViewNotification(tutorId: number, learnerId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const cutoff = new Date(Date.now() - 30 * 60 * 1000);
  const rows = await db.select({ id: notifications.id }).from(notifications)
    .where(and(
      eq(notifications.userId, tutorId),
      eq(notifications.type, "profile_view"),
      eq(notifications.relatedEntityId, learnerId),
      gte(notifications.createdAt, cutoff),
    )).limit(1);
  return rows.length > 0;
}

export async function updateSession(sessionId: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.update(sessions).set(data).where(eq(sessions.id, sessionId));
}

// Payment Queries
export async function createPayment(data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(payments).values(data);
}

export async function getPayment(paymentId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getPaymentBySessionId(sessionId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(payments).where(eq(payments.sessionId, sessionId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function updatePayment(paymentId: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.update(payments).set(data).where(eq(payments.id, paymentId));
}

// IntaSend Checkout Queries
export async function createIntasendCheckout(data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(intasendCheckouts).values(data);
}

export async function getIntasendCheckoutByReference(reference: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(intasendCheckouts).where(eq(intasendCheckouts.reference, reference)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function markIntasendCheckoutSucceeded(id: number) {
  const db = await getDb();
  if (!db) return false;
  const result = await db.update(intasendCheckouts).set({ status: "succeeded" })
    .where(and(eq(intasendCheckouts.id, id), eq(intasendCheckouts.status, "pending")));
  return Number((result as any)?.[0]?.affectedRows ?? (result as any)?.affectedRows ?? 0) === 1;
}

// Payout Queries
export async function createPayout(data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(payouts).values(data);
}

export async function getTutorPayouts(tutorId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(payouts).where(eq(payouts.tutorId, tutorId)).orderBy(desc(payouts.createdAt));
}

export async function updatePayout(payoutId: number, data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.update(payouts).set(data).where(eq(payouts.id, payoutId));
}

// Notification Queries
export async function createNotification(data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(notifications).values(data);
}

export async function getUserNotifications(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));
}

export async function markNotificationAsRead(notificationId: number) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, notificationId));
}

// Stripe Customer Queries
export async function getStripeCustomer(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(stripeCustomers).where(eq(stripeCustomers.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createStripeCustomer(data: any) {
  const db = await getDb();
  if (!db) return undefined;
  return await db.insert(stripeCustomers).values(data);
}

// Tutors for browsing — only tutors who are currently eligible to accept bookings.
export async function getVerifiedTutors() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      id: tutorProfiles.id,
      userId: tutorProfiles.userId,
      bio: tutorProfiles.bio,
      languages: tutorProfiles.languages,
      yearsOfExperience: tutorProfiles.yearsOfExperience,
      hourlyRate: tutorProfiles.hourlyRate,
      isVerified: tutorProfiles.isVerified,
      qualification: tutorProfiles.qualification,
      avatarUrl: tutorProfiles.avatarUrl,
      createdAt: tutorProfiles.createdAt,
      name: users.name,
    })
    .from(tutorProfiles)
    .innerJoin(users, eq(tutorProfiles.userId, users.id))
    .innerJoin(tutorVerifications, eq(tutorProfiles.userId, tutorVerifications.userId))
    .where(and(
      eq(users.userType, "tutor"),
      or(eq(users.role, "user"), eq(users.role, "admin")),
      eq(users.accountTier, "pro"),
      eq(tutorProfiles.isVerified, true),
      eq(tutorVerifications.overallStatus, "verified"),
      or(eq(tutorProfiles.registrationFeePaid, true), eq(users.loginMethod, "marketer")),
    ));
  return rows;
}

// Earnings Summary for Tutor
export async function getTutorEarningsSummary(tutorId: number) {
  const db = await getDb();
  if (!db) return { totalEarned: 0, totalHours: 0, totalSessions: 0, pendingPayouts: 0 };
  
  const [completedSessions, completedTranslationTasks] = await Promise.all([
    db.select().from(sessions).where(
      and(eq(sessions.tutorId, tutorId), eq(sessions.status, 'completed'))
    ),
    db.select().from(translationTaskAssignments).where(
      and(eq(translationTaskAssignments.tutorId, tutorId), eq(translationTaskAssignments.status, "completed"))
    ),
  ]);
  
  const sessionEarnings = completedSessions.reduce((sum, session) =>
    sum + (Number(session.durationMinutes) / 60) * parseFloat((session as any).agreedRate || "20"), 0);
  const translationEarnings = completedTranslationTasks.reduce((sum, task) => sum + parseFloat(task.reward || "0"), 0);
  const totalEarned = sessionEarnings + translationEarnings;
  const totalHours = completedSessions.reduce((sum, session) => sum + (Number(session.durationMinutes) / 60), 0);
  
  const [user, override, tutorPayouts] = await Promise.all([
    db.select({ loginMethod: users.loginMethod, walletBalance: users.walletBalance }).from(users).where(eq(users.id, tutorId)).limit(1),
    db.select().from(marketerDashboardOverrides).where(eq(marketerDashboardOverrides.userId, tutorId)).limit(1),
    db.select().from(payouts).where(eq(payouts.tutorId, tutorId)),
  ]);
  const marketerOverride = user[0]?.loginMethod === "marketer" ? override[0] : undefined;
  const actualPendingPayouts = tutorPayouts.filter(payout => payout.status === "pending" || payout.status === "in_transit").reduce((sum, payout) => sum + parseFloat(payout.amount || "0"), 0);

  return {
    totalEarned: marketerOverride?.totalEarned ?? totalEarned.toFixed(2),
    totalHours: marketerOverride?.totalHours ?? totalHours.toFixed(1),
    totalSessions: marketerOverride?.sessionsDone ?? completedSessions.length + completedTranslationTasks.length,
    completedTranslationTasks: completedTranslationTasks.length,
    pendingPayouts: marketerOverride?.pendingPayouts ?? actualPendingPayouts.toFixed(2),
    walletBalance: marketerOverride?.walletBalance ?? user[0]?.walletBalance ?? "0.00",
    dashboardSessionsDone: marketerOverride?.sessionsDone ?? null,
    dashboardActiveJobs: marketerOverride?.activeJobs ?? null,
    dashboardNeedsResponse: marketerOverride?.needsResponse ?? null,
    dashboardTotalHours: marketerOverride?.totalHours ?? null,
    dashboardPendingPayouts: marketerOverride?.pendingPayouts ?? null,
  };
}

// ── Reviews ───────────────────────────────────────────────────
export async function createReview(data: any) {
  const db = await getDb();
  if (!db) return;
  await db.insert(reviews).values(data);
}

export async function getTutorReviews(tutorId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(reviews).where(eq(reviews.tutorId, tutorId)).orderBy(desc(reviews.createdAt));
}

export async function getSessionReview(sessionId: number) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(reviews).where(eq(reviews.sessionId, sessionId)).limit(1);
  return result[0] || null;
}

export async function getTutorAverageRating(tutorId: number) {
  const db = await getDb();
  if (!db) return { average: 0, count: 0 };
  const result = await db.select().from(reviews).where(eq(reviews.tutorId, tutorId));
  if (!result.length) return { average: 0, count: 0 };
  const avg = result.reduce((sum, r) => sum + r.rating, 0) / result.length;
  return { average: Math.round(avg * 10) / 10, count: result.length };
}

// ── Password Reset ─────────────────────────────────────────────
export async function createPasswordResetToken(userId: number, token: string) {
  const db = await getDb();
  if (!db) return;
  const expiresAt = new Date(Date.now() + 3600 * 1000); // 1 hour
  await db.insert(passwordResetTokens).values({ userId, token, expiresAt });
}

export async function getPasswordResetToken(token: string) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(passwordResetTokens)
    .where(eq(passwordResetTokens.token, token)).limit(1);
  return result[0] || null;
}

export async function getAllPayouts() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(payouts).orderBy(desc(payouts.createdAt)).limit(200);
}

export async function getAllReviews() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(reviews).orderBy(desc(reviews.createdAt)).limit(200);
}

export async function markPasswordResetTokenUsed(tokenId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(passwordResetTokens).set({ usedAt: new Date() })
    .where(eq(passwordResetTokens.id, tokenId));
}

// ── Expenses ──────────────────────────────────────────────────────────────────
export async function createExpense(data: { category: string; description: string; amount: string; currency: string; date: string; createdBy: number }) {
  const db = await getDb();
  if (!db) return;
  return await db.insert(expenses).values(data as any);
}

export async function listExpenses() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(expenses).orderBy(desc(expenses.date)).limit(500);
}

export async function deleteExpense(id: number) {
  const db = await getDb();
  if (!db) return;
  return await db.delete(expenses).where(eq(expenses.id, id));
}

export async function getExpensesInRange(fromDate: string, toDate: string) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(expenses)
    .where(and(gte(expenses.date, fromDate), lte(expenses.date, toDate)));
}

// ── Email Sequence Logs ───────────────────────────────────────────────────────
export async function logSequenceEmail(data: { userId: number; sequenceType: "tutor_activation" | "learner_booking"; emailNumber: number; clickToken: string; redirectUrl: string }) {
  const db = await getDb();
  if (!db) return;
  return await db.insert(emailSequenceLogs).values({ ...data, sentAt: new Date() });
}

export async function getSentSequenceEmails(userId: number, sequenceType: string) {
  const db = await getDb();
  if (!db) return [];
  return await db.select({ emailNumber: emailSequenceLogs.emailNumber })
    .from(emailSequenceLogs)
    .where(and(eq(emailSequenceLogs.userId, userId), eq(emailSequenceLogs.sequenceType, sequenceType as any)));
}

export async function recordSequenceClick(clickToken: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(emailSequenceLogs)
    .where(eq(emailSequenceLogs.clickToken, clickToken)).limit(1);
  if (!rows.length) return null;
  if (!rows[0].clickedAt) {
    await db.update(emailSequenceLogs).set({ clickedAt: new Date() })
      .where(eq(emailSequenceLogs.clickToken, clickToken));
  }
  return rows[0];
}

export async function recordSequenceConversions(userId: number, sequenceType: "tutor_activation" | "learner_booking") {
  const db = await getDb();
  if (!db) return;
  await db.update(emailSequenceLogs)
    .set({ convertedAt: new Date() })
    .where(and(
      eq(emailSequenceLogs.userId, userId),
      eq(emailSequenceLogs.sequenceType, sequenceType),
    ));
}

export async function getCampaignStats() {
  const db = await getDb();
  if (!db) return null;

  const [allLogs, allTutors, allLearners, allSessions, successfulActivations] = await Promise.all([
    db.select().from(emailSequenceLogs),
    db.select({ userId: tutorProfiles.userId, paid: tutorProfiles.registrationFeePaid, createdAt: tutorProfiles.createdAt, countryOfOrigin: tutorProfiles.countryOfOrigin }).from(tutorProfiles),
    db.select({ userId: learnerProfiles.userId, createdAt: learnerProfiles.createdAt }).from(learnerProfiles),
    db.select({ learnerId: sessions.learnerId }).from(sessions),
    db.select({ userId: intasendCheckouts.userId, amountUSD: intasendCheckouts.amountUSD }).from(intasendCheckouts).where(and(eq(intasendCheckouts.purpose, "tutor_registration"), eq(intasendCheckouts.status, "succeeded"))),
  ]);

  const learnersWithBooking = new Set(allSessions.map(s => s.learnerId));
  const activatedTutors = allTutors.filter(t => t.paid).length;
  const learnersBooked = allLearners.filter(l => learnersWithBooking.has(l.userId)).length;

  // Per-email stats
  const emailStats: Record<string, { sent: number; clicked: number; converted: number }> = {};
  for (const log of allLogs) {
    const key = `${log.sequenceType}_${log.emailNumber}`;
    if (!emailStats[key]) emailStats[key] = { sent: 0, clicked: 0, converted: 0 };
    emailStats[key].sent++;
    if (log.clickedAt) emailStats[key].clicked++;
    if (log.convertedAt) emailStats[key].converted++;
  }

  // Sequence conversions are counts; revenue is reported from actual payment rows.
  const convertedTutorIds = new Set(allLogs.filter(l => l.sequenceType === "tutor_activation" && l.convertedAt).map(l => l.userId));
  const activationAmounts = new Map<number, number>();
  for (const row of successfulActivations) if (!activationAmounts.has(row.userId) && Number(row.amountUSD) > 0) activationAmounts.set(row.userId, Number(row.amountUSD));
  const tutorRevenueFromCampaigns = allTutors.filter(tutor => convertedTutorIds.has(tutor.userId)).reduce((sum, tutor) => sum + (activationAmounts.get(tutor.userId) || getProActivationFeeUsd(tutor.countryOfOrigin)), 0);

  return {
    tutors: { total: allTutors.length, activated: activatedTutors, rate: allTutors.length ? ((activatedTutors / allTutors.length) * 100).toFixed(1) : "0" },
    learners: { total: allLearners.length, booked: learnersBooked, rate: allLearners.length ? ((learnersBooked / allLearners.length) * 100).toFixed(1) : "0" },
    emailStats,
    revenueFromCampaigns: tutorRevenueFromCampaigns.toFixed(2),
  };
}
