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
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  /** User type: tutor (Kenyan) or learner (American) */
  userType: mysqlEnum("userType", ["tutor", "learner"]),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Tutor profiles - extended information for tutors
 */
export const tutorProfiles = mysqlTable("tutorProfiles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  bio: text("bio"),
  languages: text("languages"), // JSON array of languages
  yearsOfExperience: int("yearsOfExperience"),
  hourlyRate: decimal("hourlyRate", { precision: 10, scale: 2 }).default("100.00").notNull(),
  isVerified: boolean("isVerified").default(false).notNull(),
  verificationBadge: boolean("verificationBadge").default(false).notNull(),
  /** KSh 100 registration fee paid via M-Pesa */
  registrationFeePaid: boolean("registrationFeePaid").default(false).notNull(),
  registrationFeeRef: varchar("registrationFeeRef", { length: 50 }),
  mpesaPhone: varchar("mpesaPhone", { length: 20 }),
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
  isVerified: boolean("isVerified").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("learnerProfiles_userId_idx").on(table.userId),
}));

export type LearnerProfile = typeof learnerProfiles.$inferSelect;
export type InsertLearnerProfile = typeof learnerProfiles.$inferInsert;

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
  status: mysqlEnum("status", ["pending", "confirmed", "completed", "cancelled"]).default("pending").notNull(),
  cancellationReason: text("cancellationReason"),
  cancelledBy: int("cancelledBy"), // User ID of who cancelled
  cancelledAt: timestamp("cancelledAt"),
  notes: text("notes"),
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
  sessionId: int("sessionId").notNull(),
  paymentId: int("paymentId").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("KES").notNull(),
  stripePayoutId: varchar("stripePayoutId", { length: 255 }),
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
