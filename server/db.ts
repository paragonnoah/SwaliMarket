import { eq, and, or, gte, lte, desc, asc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser,
  users,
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
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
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

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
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

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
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

export async function getPendingVerificationDocuments() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(verificationDocuments).where(eq(verificationDocuments.status, 'pending'));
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

// Verified Tutors Query (for browsing)
export async function getVerifiedTutors() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(tutorProfiles).where(eq(tutorProfiles.isVerified, true)).orderBy(asc(tutorProfiles.createdAt));
}

// Earnings Summary for Tutor
export async function getTutorEarningsSummary(tutorId: number) {
  const db = await getDb();
  if (!db) return { totalEarned: 0, totalHours: 0, totalSessions: 0, pendingPayouts: 0 };
  
  const completedSessions = await db.select().from(sessions).where(
    and(eq(sessions.tutorId, tutorId), eq(sessions.status, 'completed'))
  );
  
  const totalHours = completedSessions.reduce((sum, session) => sum + (session.durationMinutes / 60), 0);
  const totalEarned = totalHours * 100; // KSh 100/hr fixed rate
  
  return {
    totalEarned: totalEarned.toFixed(0),
    totalHours: totalHours.toFixed(1),
    totalSessions: completedSessions.length,
    pendingPayouts: (totalEarned * 0.3).toFixed(0), // simplified pending calculation
  };
}
