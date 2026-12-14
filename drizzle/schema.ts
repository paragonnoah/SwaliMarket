import { decimal, int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, index } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin", "banned"]).default("user").notNull(),
  /** User type: tutor (Kenyan) or learner (American) */
  userType: mysqlEnum("userType", ["tutor", "learner"]),
  accountTier: mysqlEnum("accountTier", ["basic", "pro"]).default("pro").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  /** Personal info collected during onboarding */
  firstName: varchar("firstName", { length: 100 }),
  lastName: varchar("lastName", { length: 100 }),
  phoneNumber: varchar("phoneNumber", { length: 30 }),
  dateOfBirth: varchar("dateOfBirth", { length: 20 }),
  gender: mysqlEnum("gender", ["male", "female", "other", "prefer_not_to_say"]),
  nationalIdNumber: varchar("nationalIdNumber", { length: 60 }),
  onboardingComplete: boolean("onboardingComplete").default(false).notNull(),
  /** Local auth — hashed password (null for OAuth users) */
  passwordHash: varchar("passwordHash", { length: 255 }),
  /** Referral system */
  referralCode: varchar("referralCode", { length: 12 }).unique(),
  referredBy: int("referredBy"),
  walletBalance: decimal("walletBalance", { precision: 10, scale: 2 }).default("0.00").notNull(),
  weeklyJobsEmail: boolean("weeklyJobsEmail").default(true).notNull(),
  lastWeeklyJobsEmailAt: timestamp("lastWeeklyJobsEmailAt"),
  preferredLanguage: varchar("preferredLanguage", { length: 20 }).default("en").notNull(),
  preferredCurrency: varchar("preferredCurrency", { length: 3 }).default("USD").notNull(),
  preferredTimezone: varchar("preferredTimezone", { length: 80 }).default("UTC").notNull(),
  termsAcceptedAt: timestamp("termsAcceptedAt"),
  privacyAcceptedAt: timestamp("privacyAcceptedAt"),
  termsVersion: varchar("termsVersion", { length: 20 }),
  privacyVersion: varchar("privacyVersion", { length: 20 }),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const basicEmailCampaignRecipients = mysqlTable("basicEmailCampaignRecipients", {
  id: int("id").autoincrement().primaryKey(),
  campaignKey: varchar("campaignKey", { length: 100 }).notNull(),
  userId: int("userId").notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  batchNumber: int("batchNumber").notNull(),
  scheduledAt: timestamp("scheduledAt").notNull(),
  status: mysqlEnum("status", ["pending", "sending", "sent", "failed"]).default("pending").notNull(),
  attempts: int("attempts").default(0).notNull(),
  lastError: text("lastError"),
  sentAt: timestamp("sentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  campaignIdx: index("basicCampaign_campaign_idx").on(table.campaignKey),
  dueIdx: index("basicCampaign_due_idx").on(table.status, table.scheduledAt),
}));

export const teachingOpportunities = mysqlTable("teachingOpportunities", {
  id: int("id").autoincrement().primaryKey(), title: varchar("title", { length: 200 }).notNull(),
  opportunityType: mysqlEnum("opportunityType", ["teaching", "translation"]).default("teaching").notNull(),
  language: varchar("language", { length: 100 }).notNull(), learnerCountry: varchar("learnerCountry", { length: 100 }).notNull(),
  sourceText: varchar("sourceText", { length: 200 }), targetLanguage: varchar("targetLanguage", { length: 100 }),
  learnerProfile: varchar("learnerProfile", { length: 240 }).notNull(), goal: varchar("goal", { length: 240 }).notNull(),
  level: varchar("level", { length: 60 }).notNull(), hourlyRate: decimal("hourlyRate", { precision: 10, scale: 2 }).default("20.00").notNull(),
  rateUnit: mysqlEnum("rateUnit", ["hour", "task"]).default("hour").notNull(),
  status: mysqlEnum("status", ["open", "matched", "closed"]).default("open").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ statusIdx: index("teachingOpportunities_status_idx").on(table.status), languageIdx: index("teachingOpportunities_language_idx").on(table.language) }));

export const opportunityApplications = mysqlTable("opportunityApplications", {
  id: int("id").autoincrement().primaryKey(), opportunityId: int("opportunityId").notNull(), tutorId: int("tutorId").notNull(),
  status: mysqlEnum("status", ["queued", "matched", "withdrawn"]).default("queued").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ opportunityIdx: index("opportunityApplications_opportunity_idx").on(table.opportunityId), tutorIdx: index("opportunityApplications_tutor_idx").on(table.tutorId) }));

export const translationTaskAssignments = mysqlTable("translationTaskAssignments", {
  id: int("id").autoincrement().primaryKey(),
  opportunityId: int("opportunityId").notNull(),
  tutorId: int("tutorId").notNull(),
  sourceText: varchar("sourceText", { length: 200 }).notNull(),
  sourceLanguage: varchar("sourceLanguage", { length: 100 }).default("English").notNull(),
  targetLanguage: varchar("targetLanguage", { length: 100 }).notNull(),
  reward: decimal("reward", { precision: 10, scale: 2 }).notNull(),
  platformFee: decimal("platformFee", { precision: 10, scale: 2 }),
  netReward: decimal("netReward", { precision: 10, scale: 2 }),
  origin: mysqlEnum("origin", ["system", "learner"]).default("system").notNull(),
  status: mysqlEnum("status", ["claimed", "submitted", "completed"]).default("claimed").notNull(),
  submittedText: text("submittedText"),
  claimedAt: timestamp("claimedAt").defaultNow().notNull(),
  submittedAt: timestamp("submittedAt"),
  completedAt: timestamp("completedAt"),
  cooldownEmailSentAt: timestamp("cooldownEmailSentAt"),
}, table => ({
  opportunityIdx: index("translationTasks_opportunity_idx").on(table.opportunityId),
  tutorIdx: index("translationTasks_tutor_idx").on(table.tutorId),
}));

export const marketerDashboardOverrides = mysqlTable("marketerDashboardOverrides", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  totalEarned: decimal("totalEarned", { precision: 12, scale: 2 }),
  sessionsDone: int("sessionsDone"),
  activeJobs: int("activeJobs"),
  needsResponse: int("needsResponse"),
  totalHours: decimal("totalHours", { precision: 10, scale: 1 }),
  pendingPayouts: decimal("pendingPayouts", { precision: 12, scale: 2 }),
  walletBalance: decimal("walletBalance", { precision: 12, scale: 2 }),
  updatedBy: int("updatedBy"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ userIdx: index("marketerDashboardOverrides_user_idx").on(table.userId) }));

/**
 * Tutor profiles - extended information for tutors
 */
export const tutorProfiles = mysqlTable("tutorProfiles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  bio: text("bio"),
  languages: text("languages"), // JSON array of languages
  yearsOfExperience: int("yearsOfExperience"),
  hourlyRate: decimal("hourlyRate", { precision: 10, scale: 2 }).default("20.00").notNull(),
  isVerified: boolean("isVerified").default(false).notNull(),
  verificationBadge: boolean("verificationBadge").default(false).notNull(),
  /** KSh 100 registration fee paid via M-Pesa */
  registrationFeePaid: boolean("registrationFeePaid").default(false).notNull(),
  registrationFeeRef: varchar("registrationFeeRef", { length: 50 }),
  mpesaPhone: varchar("mpesaPhone", { length: 20 }),
  mpesaCheckoutRequestId: varchar("mpesaCheckoutRequestId", { length: 100 }),
  countryOfOrigin: varchar("countryOfOrigin", { length: 100 }),
  city: varchar("city", { length: 100 }),
  qualification: varchar("qualification", { length: 200 }),
  teachingCertificate: boolean("teachingCertificate").default(false).notNull(),
  avatarUrl: varchar("avatarUrl", { length: 500 }),
  cvUrl: varchar("cvUrl", { length: 500 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("tutorProfiles_userId_idx").on(table.userId),
}));

export type TutorProfile = typeof tutorProfiles.$inferSelect;
export type InsertTutorProfile = typeof tutorProfiles.$inferInsert;

/**
 * Learner profiles - extended information for learners
 */
export const learnerProfiles = mysqlTable("learnerProfiles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  bio: text("bio"),
  proficiencyLevel: mysqlEnum("proficiencyLevel", ["beginner", "intermediate", "advanced"]).default("beginner"),
  learningGoals: text("learningGoals"), // JSON array of goals
  countryOfOrigin: varchar("countryOfOrigin", { length: 100 }),
  city: varchar("city", { length: 100 }),
  targetLanguage: varchar("targetLanguage", { length: 100 }),
  currentLevel: mysqlEnum("currentLevel", ["complete_beginner","beginner","intermediate","advanced","native"]).default("complete_beginner"),
  learningPurpose: varchar("learningPurpose", { length: 200 }),
  isVerified: boolean("isVerified").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("learnerProfiles_userId_idx").on(table.userId),
}));

export type LearnerProfile = typeof learnerProfiles.$inferSelect;
export type InsertLearnerProfile = typeof learnerProfiles.$inferInsert;

// ── AI Learning Assistant artifacts ─────────────────────────
export const aiLearningArtifacts = mysqlTable("aiLearningArtifacts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  artifactType: mysqlEnum("artifactType", ["placement_assessment", "lesson_plan", "homework", "session_summary", "pronunciation", "profile_translation", "moderation_review", "daily_practice", "tutor_match", "session_copilot", "support", "fraud_review", "localization"]).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  language: varchar("language", { length: 100 }).notNull(),
  inputJson: text("inputJson").notNull(),
  outputJson: text("outputJson").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("aiLearningArtifacts_userId_idx").on(table.userId),
  typeIdx: index("aiLearningArtifacts_type_idx").on(table.artifactType),
}));

export type AiLearningArtifact = typeof aiLearningArtifacts.$inferSelect;

export const aiUserSettings = mysqlTable("aiUserSettings", {
  id: int("id").autoincrement().primaryKey(), userId: int("userId").notNull().unique(),
  consent: boolean("consent").default(false).notNull(), privacyMode: boolean("privacyMode").default(true).notNull(),
  dailyLimit: int("dailyLimit").default(20).notNull(), locale: varchar("locale", { length: 20 }).default("en").notNull(),
  consentAt: timestamp("consentAt"), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ userIdx: index("aiUserSettings_userId_idx").on(table.userId) }));

export const aiUsageLogs = mysqlTable("aiUsageLogs", {
  id: int("id").autoincrement().primaryKey(), userId: int("userId").notNull(), feature: varchar("feature", { length: 60 }).notNull(),
  success: boolean("success").default(true).notNull(), createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ userIdx: index("aiUsageLogs_userId_idx").on(table.userId), createdIdx: index("aiUsageLogs_createdAt_idx").on(table.createdAt) }));

export const homeworkAssignments = mysqlTable("homeworkAssignments", {
  id: int("id").autoincrement().primaryKey(), sessionId: int("sessionId").notNull(), tutorId: int("tutorId").notNull(), learnerId: int("learnerId").notNull(),
  title: varchar("title", { length: 200 }).notNull(), instructionsJson: text("instructionsJson").notNull(), submissionText: text("submissionText"), feedbackJson: text("feedbackJson"),
  status: mysqlEnum("status", ["assigned", "submitted", "reviewed"]).default("assigned").notNull(), dueAt: timestamp("dueAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ tutorIdx: index("homeworkAssignments_tutorId_idx").on(table.tutorId), learnerIdx: index("homeworkAssignments_learnerId_idx").on(table.learnerId) }));

export const directMessages = mysqlTable("directMessages", {
  id: int("id").autoincrement().primaryKey(), sessionId: int("sessionId").notNull(),
  senderId: int("senderId").notNull(), recipientId: int("recipientId").notNull(),
  message: text("message").notNull(), translation: text("translation"), translationLanguage: varchar("translationLanguage", { length: 100 }),
  moderationJson: text("moderationJson"), isRead: boolean("isRead").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ sessionIdx: index("directMessages_sessionId_idx").on(table.sessionId), recipientIdx: index("directMessages_recipientId_idx").on(table.recipientId) }));

export const sessionSummaries = mysqlTable("sessionSummaries", {
  id: int("id").autoincrement().primaryKey(), sessionId: int("sessionId").notNull().unique(), tutorId: int("tutorId").notNull(), learnerId: int("learnerId").notNull(),
  notes: text("notes").notNull(), summaryJson: text("summaryJson").notNull(), status: mysqlEnum("status", ["draft", "published"]).default("draft").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ tutorIdx: index("sessionSummaries_tutorId_idx").on(table.tutorId), learnerIdx: index("sessionSummaries_learnerId_idx").on(table.learnerId) }));

/**
 * Verification documents - stores file references for verification
 */
export const verificationDocuments = mysqlTable("verificationDocuments", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  documentType: mysqlEnum("documentType", [
    "national_id", // For tutors
    "selfie", // For tutors
    "government_id", // For learners
  ]).notNull(),
  fileUrl: text("fileUrl").notNull(),
  fileKey: text("fileKey").notNull(), // S3 key for storage reference
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  rejectionReason: text("rejectionReason"),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  reviewedAt: timestamp("reviewedAt"),
  reviewedBy: int("reviewedBy"), // Admin user ID
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("verificationDocuments_userId_idx").on(table.userId),
  statusIdx: index("verificationDocuments_status_idx").on(table.status),
}));

export type VerificationDocument = typeof verificationDocuments.$inferSelect;
export type InsertVerificationDocument = typeof verificationDocuments.$inferInsert;

/**
 * Tutor verification status - tracks overall verification progress
 */
export const tutorVerifications = mysqlTable("tutorVerifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  nationalIdStatus: mysqlEnum("nationalIdStatus", ["pending", "approved", "rejected"]).default("pending").notNull(),
  selfieStatus: mysqlEnum("selfieStatus", ["pending", "approved", "rejected"]).default("pending").notNull(),
  phoneVerificationStatus: mysqlEnum("phoneVerificationStatus", ["pending", "approved", "rejected"]).default("pending").notNull(),
  profileApprovalStatus: mysqlEnum("profileApprovalStatus", ["pending", "approved", "rejected"]).default("pending").notNull(),
  overallStatus: mysqlEnum("overallStatus", ["pending", "verified", "rejected"]).default("pending").notNull(),
  rejectionReason: text("rejectionReason"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("tutorVerifications_userId_idx").on(table.userId),
}));

export type TutorVerification = typeof tutorVerifications.$inferSelect;
export type InsertTutorVerification = typeof tutorVerifications.$inferInsert;

/**
 * Learner verification status - tracks overall verification progress
 */
export const learnerVerifications = mysqlTable("learnerVerifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  emailVerificationStatus: mysqlEnum("emailVerificationStatus", ["pending", "approved", "rejected"]).default("pending").notNull(),
  governmentIdStatus: mysqlEnum("governmentIdStatus", ["pending", "approved", "rejected"]).default("pending").notNull(),
  overallStatus: mysqlEnum("overallStatus", ["pending", "verified", "rejected"]).default("pending").notNull(),
  rejectionReason: text("rejectionReason"),
  emailVerificationToken: varchar("emailVerificationToken", { length: 64 }),
  emailVerificationExpires: timestamp("emailVerificationExpires"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("learnerVerifications_userId_idx").on(table.userId),
}));

export type LearnerVerification = typeof learnerVerifications.$inferSelect;
export type InsertLearnerVerification = typeof learnerVerifications.$inferInsert;

/**
 * Tutor availability - tracks available time slots for tutors
 */
export const tutorAvailability = mysqlTable("tutorAvailability", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  dayOfWeek: int("dayOfWeek").notNull(), // 0-6 (Sunday-Saturday)
  startTime: varchar("startTime", { length: 5 }).notNull(), // HH:MM format
  endTime: varchar("endTime", { length: 5 }).notNull(), // HH:MM format
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("tutorAvailability_userId_idx").on(table.userId),
}));

export type TutorAvailability = typeof tutorAvailability.$inferSelect;
export type InsertTutorAvailability = typeof tutorAvailability.$inferInsert;

/**
 * Sessions - represents a 1-on-1 Swahili learning session
 */
export const sessions = mysqlTable("sessions", {
  id: int("id").autoincrement().primaryKey(),
  tutorId: int("tutorId").notNull(),
  learnerId: int("learnerId").notNull(),
  startTime: timestamp("startTime").notNull(),
  endTime: timestamp("endTime").notNull(),
  durationMinutes: int("durationMinutes").notNull(),
  status: mysqlEnum("status", ["awaiting_payment", "pending", "open", "confirmed", "completed", "cancelled"]).default("awaiting_payment").notNull(),
  cancellationReason: text("cancellationReason"),
  cancelledBy: int("cancelledBy"),
  cancelledAt: timestamp("cancelledAt"),
  notes: text("notes"),
  meetingLink: varchar("meetingLink", { length: 500 }),
  agreedRate: decimal("agreedRate", { precision: 10, scale: 2 }).default("20.00").notNull(),
  acceptanceDeadline: timestamp("acceptanceDeadline"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  tutorIdIdx: index("sessions_tutorId_idx").on(table.tutorId),
  learnerIdIdx: index("sessions_learnerId_idx").on(table.learnerId),
  statusIdx: index("sessions_status_idx").on(table.status),
  startTimeIdx: index("sessions_startTime_idx").on(table.startTime),
}));

export type Session = typeof sessions.$inferSelect;
export type InsertSession = typeof sessions.$inferInsert;

/**
 * Payments - tracks payment transactions
 */
export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull(),
  learnerId: int("learnerId").notNull(),
  tutorId: int("tutorId").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(), // KSh 100/hr
  currency: varchar("currency", { length: 3 }).default("KES").notNull(),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 255 }),
  paypalOrderId: varchar("paypalOrderId", { length: 255 }),
  paypalCaptureId: varchar("paypalCaptureId", { length: 255 }),
  paystackReference: varchar("paystackReference", { length: 100 }),
  intasendReference: varchar("intasendReference", { length: 140 }),
  status: mysqlEnum("status", ["pending", "succeeded", "failed", "refunded"]).default("pending").notNull(),
  paymentMethod: varchar("paymentMethod", { length: 50 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  sessionIdIdx: index("payments_sessionId_idx").on(table.sessionId),
  learnerIdIdx: index("payments_learnerId_idx").on(table.learnerId),
  tutorIdIdx: index("payments_tutorId_idx").on(table.tutorId),
  statusIdx: index("payments_status_idx").on(table.status),
}));

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = typeof payments.$inferInsert;

/**
 * Payouts - tracks tutor payouts after session completion
 */
export const payouts = mysqlTable("payouts", {
  id: int("id").autoincrement().primaryKey(),
  tutorId: int("tutorId").notNull(),
  sessionId: int("sessionId"),
  paymentId: int("paymentId"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("KES").notNull(),
  stripePayoutId: varchar("stripePayoutId", { length: 255 }),
  mpesaPhone: varchar("mpesaPhone", { length: 20 }),
  mpesaRef: varchar("mpesaRef", { length: 100 }),
  payoutMethod: varchar("payoutMethod", { length: 30 }).default("mpesa").notNull(),
  payoutDetails: varchar("payoutDetails", { length: 500 }),
  status: mysqlEnum("status", ["pending", "in_transit", "paid", "failed"]).default("pending").notNull(),
  scheduledDate: timestamp("scheduledDate"),
  paidDate: timestamp("paidDate"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  tutorIdIdx: index("payouts_tutorId_idx").on(table.tutorId),
  sessionIdIdx: index("payouts_sessionId_idx").on(table.sessionId),
  statusIdx: index("payouts_status_idx").on(table.status),
}));

export type Payout = typeof payouts.$inferSelect;
export type InsertPayout = typeof payouts.$inferInsert;

/**
 * Notifications - in-app and email notifications
 */
export const notifications = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  type: mysqlEnum("type", [
    "booking_confirmation",
    "session_reminder",
    "verification_approved",
    "verification_rejected",
    "session_completed",
    "payout_processed",
    "payment",
    "review_request",
    "profile_view",
    "bid_received",
    "session_open",
  ]).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  relatedEntityId: int("relatedEntityId"), // Session ID, Payment ID, etc.
  relatedEntityType: varchar("relatedEntityType", { length: 50 }), // "session", "payment", "verification"
  isRead: boolean("isRead").default(false).notNull(),
  emailSent: boolean("emailSent").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("notifications_userId_idx").on(table.userId),
  isReadIdx: index("notifications_isRead_idx").on(table.isRead),
}));

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

/**
 * Stripe customer mapping - maps users to Stripe customer IDs
 */
export const stripeCustomers = mysqlTable("stripeCustomers", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  stripeCustomerId: varchar("stripeCustomerId", { length: 255 }).notNull().unique(),
  stripeConnectAccountId: varchar("stripeConnectAccountId", { length: 255 }), // For tutors (Connect)
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("stripeCustomers_userId_idx").on(table.userId),
}));

export type StripeCustomer = typeof stripeCustomers.$inferSelect;
export type InsertStripeCustomer = typeof stripeCustomers.$inferInsert;

// ── Reviews ───────────────────────────────────────────────────
export const reviews = mysqlTable("reviews", {
  id: int("id").primaryKey().autoincrement(),
  sessionId: int("sessionId").notNull(),
  tutorId: int("tutorId").notNull(),
  learnerId: int("learnerId").notNull(),
  rating: int("rating").notNull(), // 1-5
  comment: text("comment"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  tutorIdIdx: index("reviews_tutorId_idx").on(table.tutorId),
  learnerIdIdx: index("reviews_learnerId_idx").on(table.learnerId),
}));

export type Review = typeof reviews.$inferSelect;
export type InsertReview = typeof reviews.$inferInsert;

// ── Password Reset Tokens ─────────────────────────────────────
export const passwordResetTokens = mysqlTable("passwordResetTokens", {
  id: int("id").primaryKey().autoincrement(),
  userId: int("userId").notNull(),
  token: varchar("token", { length: 64 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

// ── Referrals ─────────────────────────────────────────────────
export const referrals = mysqlTable("referrals", {
  id: int("id").primaryKey().autoincrement(),
  referrerId: int("referrerId").notNull(),
  referredId: int("referredId").notNull(),
  bonusAmount: decimal("bonusAmount", { precision: 10, scale: 2 }).default("5.00").notNull(),
  status: mysqlEnum("status", ["pending", "credited"]).default("pending").notNull(),
  creditedAt: timestamp("creditedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  referrerIdx: index("referrals_referrerId_idx").on(table.referrerId),
  referredIdx: index("referrals_referredId_idx").on(table.referredId),
}));
export type Referral = typeof referrals.$inferSelect;

// ── Wallet Transactions ───────────────────────────────────────
export const walletTransactions = mysqlTable("walletTransactions", {
  id: int("id").primaryKey().autoincrement(),
  userId: int("userId").notNull(),
  type: mysqlEnum("type", ["referral_bonus", "earning", "withdrawal", "topup", "credit"]).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  description: varchar("description", { length: 255 }),
  relatedId: int("relatedId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("walletTransactions_userId_idx").on(table.userId),
}));
export type WalletTransaction = typeof walletTransactions.$inferSelect;

// ── Session Bids ──────────────────────────────────────────────
export const sessionBids = mysqlTable("sessionBids", {
  id: int("id").primaryKey().autoincrement(),
  sessionId: int("sessionId").notNull(),
  tutorId: int("tutorId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  sessionIdx: index("sessionBids_sessionId_idx").on(table.sessionId),
  tutorIdx: index("sessionBids_tutorId_idx").on(table.tutorId),
}));
export type SessionBid = typeof sessionBids.$inferSelect;

// ── Session Violations ────────────────────────────────────────
export const sessionViolations = mysqlTable("sessionViolations", {
  id: int("id").primaryKey().autoincrement(),
  sessionId: int("sessionId").notNull(),
  reportedBy: int("reportedBy").notNull(),       // userId who filed the report
  reportedUserId: int("reportedUserId").notNull(), // userId being reported
  violationType: mysqlEnum("violationType", ["contact_sharing", "outside_payment", "harassment", "recording", "other"]).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["pending", "reviewed", "banned", "dismissed"]).default("pending").notNull(),
  reviewedAt: timestamp("reviewedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  sessionIdx: index("violations_sessionId_idx").on(table.sessionId),
  reportedByIdx: index("violations_reportedBy_idx").on(table.reportedBy),
}));
export type SessionViolation = typeof sessionViolations.$inferSelect;

// ── Expenses ──────────────────────────────────────────────────
export const expenses = mysqlTable("expenses", {
  id: int("id").primaryKey().autoincrement(),
  category: varchar("category", { length: 100 }).notNull(),
  description: varchar("description", { length: 500 }).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 10 }).default("USD").notNull(),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  dateIdx: index("expenses_date_idx").on(table.date),
  createdByIdx: index("expenses_createdBy_idx").on(table.createdBy),
}));
export type Expense = typeof expenses.$inferSelect;

// ── Email Sequence Logs ─────────────────────────────────────────
export const emailSequenceLogs = mysqlTable("email_sequence_logs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  sequenceType: mysqlEnum("sequenceType", ["tutor_activation", "learner_booking"]).notNull(),
  emailNumber: int("emailNumber").notNull(),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
  clickToken: varchar("clickToken", { length: 64 }),
  redirectUrl: varchar("redirectUrl", { length: 255 }),
  clickedAt: timestamp("clickedAt"),
  convertedAt: timestamp("convertedAt"),
}, (table) => ({
  userIdIdx: index("esl_userId_idx").on(table.userId),
  tokenIdx: index("esl_token_idx").on(table.clickToken),
}));
export type EmailSequenceLog = typeof emailSequenceLogs.$inferSelect;

// ── IntaSend Checkouts ───────────────────────────────────────────
// Tracks every checkout session created via IntaSend's Checkout Link API.
// Stores the checkoutId + signature returned at creation time so we can
// re-verify payment status later without needing invoice_id (which IntaSend
// only assigns once the customer actually completes a payment method).
export const intasendCheckouts = mysqlTable("intasendCheckouts", {
  id: int("id").autoincrement().primaryKey(),
  reference: varchar("reference", { length: 140 }).notNull().unique(), // our api_ref
  checkoutId: varchar("checkoutId", { length: 100 }).notNull(),
  signature: text("signature").notNull(),
  purpose: mysqlEnum("purpose", ["tutor_registration", "session_payment", "wallet_topup"]).notNull(),
  userId: int("userId").notNull(),
  sessionId: int("sessionId"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(), // charged amount in `currency`
  currency: varchar("currency", { length: 3 }).default("KES").notNull(),
  amountUSD: decimal("amountUSD", { precision: 10, scale: 2 }), // USD-equivalent, set at initiate time
  status: mysqlEnum("status", ["pending", "succeeded", "failed"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  referenceIdx: index("intasendCheckouts_reference_idx").on(table.reference),
  userIdIdx: index("intasendCheckouts_userId_idx").on(table.userId),
}));
export type IntasendCheckout = typeof intasendCheckouts.$inferSelect;

export const paymentFailureNotifications = mysqlTable("paymentFailureNotifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  firstFailedReference: varchar("firstFailedReference", { length: 140 }).notNull(),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("paymentFailureNotifications_userId_idx").on(table.userId),
}));

export const paymentRecoveryNotifications = mysqlTable("paymentRecoveryNotifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  lastAttemptReference: varchar("lastAttemptReference", { length: 140 }).notNull(),
  purpose: mysqlEnum("purpose", ["tutor_registration", "session_payment", "wallet_topup"]).notNull(),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("paymentRecoveryNotifications_userId_idx").on(table.userId),
}));

// Private administrative company documents. `storageName` is random and the
// files live outside the public web root; access is mediated by authenticated
// or expiring-token endpoints.
export const companyDocuments = mysqlTable("companyDocuments", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 180 }).notNull(),
  originalName: varchar("originalName", { length: 255 }).notNull(),
  storageName: varchar("storageName", { length: 160 }).notNull().unique(),
  mimeType: varchar("mimeType", { length: 120 }).notNull(),
  sizeBytes: int("sizeBytes").notNull(),
  uploadedBy: int("uploadedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  uploadedByIdx: index("companyDocuments_uploadedBy_idx").on(table.uploadedBy),
  createdAtIdx: index("companyDocuments_createdAt_idx").on(table.createdAt),
}));

export const companyDocumentShares = mysqlTable("companyDocumentShares", {
  id: int("id").autoincrement().primaryKey(),
  documentId: int("documentId").notNull(),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
  createdBy: int("createdBy").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  revokedAt: timestamp("revokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  documentIdIdx: index("companyDocumentShares_documentId_idx").on(table.documentId),
  expiresAtIdx: index("companyDocumentShares_expiresAt_idx").on(table.expiresAt),
}));

export type CompanyDocument = typeof companyDocuments.$inferSelect;
export type CompanyDocumentShare = typeof companyDocumentShares.$inferSelect;
