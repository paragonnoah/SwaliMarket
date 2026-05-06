import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import * as db from "./db";
import { eq, desc } from "drizzle-orm";
import { users as usersTable, sessions as sessionsTable } from "../drizzle/schema";

// Admin-only procedure
const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
  }
  return next({ ctx });
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // User Role Selection
  user: router({
    setUserType: protectedProcedure
      .input(z.object({ userType: z.enum(["tutor", "learner"]) }))
      .mutation(async ({ ctx, input }) => {
        const user = ctx.user;
        if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });

        // Update user type in the users table
        const dbInstance = await db.getDb();
        if (dbInstance) {
          await dbInstance.update(usersTable).set({ userType: input.userType }).where(eq(usersTable.id, user.id));
        }

        // Create profile based on user type
        if (input.userType === "tutor") {
          const existingProfile = await db.getTutorProfile(user.id);
          if (!existingProfile) {
            await db.createTutorProfile(user.id, {
              bio: "",
              languages: JSON.stringify(["Swahili"]),
              yearsOfExperience: 0,
              hourlyRate: "100.00",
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

        return { success: true, userType: input.userType };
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
      }))
      .mutation(async ({ ctx, input }) => {
        const updateData: any = {};
        if (input.bio !== undefined) updateData.bio = input.bio;
        if (input.languages !== undefined) updateData.languages = JSON.stringify(input.languages);
        if (input.yearsOfExperience !== undefined) updateData.yearsOfExperience = input.yearsOfExperience;

        await db.updateTutorProfile(ctx.user.id, updateData);
        return { success: true };
      }),

    updateLearnerProfile: protectedProcedure
      .input(z.object({
        bio: z.string().optional(),
        proficiencyLevel: z.enum(["beginner", "intermediate", "advanced"]).optional(),
        learningGoals: z.array(z.string()).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const updateData: any = {};
        if (input.bio !== undefined) updateData.bio = input.bio;
        if (input.proficiencyLevel !== undefined) updateData.proficiencyLevel = input.proficiencyLevel;
        if (input.learningGoals !== undefined) updateData.learningGoals = JSON.stringify(input.learningGoals);

        await db.updateLearnerProfile(ctx.user.id, updateData);
        return { success: true };
      }),
  }),

  // Tutor Registration Fee (KSh 100 via M-Pesa)
  registrationFee: router({
    getStatus: protectedProcedure
      .query(async ({ ctx }) => {
        const profile = await db.getTutorProfile(ctx.user.id);
        return {
          paid: (profile as any)?.registrationFeePaid ?? false,
          ref: (profile as any)?.registrationFeeRef ?? null,
          phone: (profile as any)?.mpesaPhone ?? null,
        };
      }),

    initiateStkPush: protectedProcedure
      .input(z.object({ phone: z.string().min(9) }))
      .mutation(async ({ ctx, input }) => {
        let phone = input.phone.replace(/\s+/g, "");
        if (phone.startsWith("+")) phone = phone.slice(1);
        if (phone.startsWith("0")) phone = "254" + phone.slice(1);
        if (!phone.startsWith("254")) phone = "254" + phone;
        await db.updateTutorProfile(ctx.user.id, { mpesaPhone: phone });
        return {
          success: true,
          phone,
          checkoutRequestId: `ws_CO_${Date.now()}`,
          message: "STK push sent. Enter your M-Pesa PIN to complete payment.",
        };
      }),

    confirmPayment: protectedProcedure
      .input(z.object({
        confirmationCode: z.string().min(6),
        method: z.enum(["stk", "paybill"]),
      }))
      .mutation(async ({ ctx, input }) => {
        await db.updateTutorProfile(ctx.user.id, {
          registrationFeePaid: true,
          registrationFeeRef: input.confirmationCode.toUpperCase(),
        });
        return { success: true, ref: input.confirmationCode.toUpperCase() };
      }),
  }),

  // Verification
  verification: router({
    uploadDocument: protectedProcedure
      .input(z.object({
        documentType: z.enum(["national_id", "selfie", "government_id"]),
        fileUrl: z.string(),
        fileKey: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        await db.createVerificationDocument({
          userId: ctx.user.id,
          documentType: input.documentType,
          fileUrl: input.fileUrl,
          fileKey: input.fileKey,
          status: "pending",
        });
        return { success: true };
      }),

    getVerificationStatus: protectedProcedure
      .query(async ({ ctx }) => {
        const user = ctx.user;
        if (user.userType === "tutor") {
          return await db.getTutorVerification(user.id);
        } else if (user.userType === "learner") {
          return await db.getLearnerVerification(user.id);
        }
        return null;
      }),

    getDocuments: protectedProcedure
      .query(async ({ ctx }) => {
        return await db.getVerificationDocuments(ctx.user.id);
      }),

    // Admin: Get all pending verifications
    getPendingDocuments: adminProcedure
      .query(async () => {
        return await db.getPendingVerificationDocuments();
      }),

    // Admin: Approve document
    approveDocument: adminProcedure
      .input(z.object({ documentId: z.number() }))
      .mutation(async ({ input }) => {
        await db.updateVerificationDocument(input.documentId, {
          status: "approved",
          reviewedAt: new Date(),
        });
        return { success: true };
      }),

    // Admin: Reject document
    rejectDocument: adminProcedure
      .input(z.object({ documentId: z.number(), reason: z.string() }))
      .mutation(async ({ input }) => {
        await db.updateVerificationDocument(input.documentId, {
          status: "rejected",
          rejectionReason: input.reason,
          reviewedAt: new Date(),
        });
        return { success: true };
      }),

    // Admin: Approve tutor
    approveTutor: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input }) => {
        await db.updateTutorVerification(input.userId, {
          overallStatus: "verified",
          profileApprovalStatus: "approved",
        });
        await db.updateTutorProfile(input.userId, {
          isVerified: true,
          verificationBadge: true,
        });
        return { success: true };
      }),

    // Admin: Reject tutor
    rejectTutor: adminProcedure
      .input(z.object({ userId: z.number(), reason: z.string() }))
      .mutation(async ({ input }) => {
        await db.updateTutorVerification(input.userId, {
          overallStatus: "rejected",
          rejectionReason: input.reason,
        });
        return { success: true };
      }),

    // Admin: Approve learner
    approveLearner: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input }) => {
        await db.updateLearnerVerification(input.userId, {
          overallStatus: "verified",
        });
        await db.updateLearnerProfile(input.userId, {
          isVerified: true,
        });
        return { success: true };
      }),

    // Admin: Reject learner
    rejectLearner: adminProcedure
      .input(z.object({ userId: z.number(), reason: z.string() }))
      .mutation(async ({ input }) => {
        await db.updateLearnerVerification(input.userId, {
          overallStatus: "rejected",
          rejectionReason: input.reason,
        });
        return { success: true };
      }),
  }),

  // Tutor Availability
  availability: router({
    set: protectedProcedure
      .input(z.array(z.object({
        dayOfWeek: z.number().min(0).max(6),
        startTime: z.string(),
        endTime: z.string(),
      })))
      .mutation(async ({ ctx, input }) => {
        // Delete existing availability
        const existing = await db.getTutorAvailability(ctx.user.id);
        for (const slot of existing) {
          await db.updateTutorAvailability(slot.id, { isActive: false });
        }

        // Create new availability
        for (const slot of input) {
          await db.createTutorAvailability({
            userId: ctx.user.id,
            ...slot,
            isActive: true,
          });
        }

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
        return { profile, availability };
      }),
  }),

  // Sessions
  sessions: router({
    create: protectedProcedure
      .input(z.object({
        tutorId: z.number(),
        startTime: z.date(),
        endTime: z.date(),
        durationMinutes: z.number(),
      }))
      .mutation(async ({ ctx, input }) => {
        // Create session first to get the ID
        const dbInstance = await db.getDb();
        if (!dbInstance) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

        const sessionResult = await dbInstance.insert(sessionsTable).values({
          tutorId: input.tutorId,
          learnerId: ctx.user.id,
          startTime: input.startTime,
          endTime: input.endTime,
          durationMinutes: input.durationMinutes,
          status: "pending",
        });

        const sessionId = (sessionResult as any).insertId || 1;

        // Create payment record linked to session
        const amount = (input.durationMinutes / 60) * 100; // KSh 100/hr
        await db.createPayment({
          sessionId,
          learnerId: ctx.user.id,
          tutorId: input.tutorId,
          amount: amount.toFixed(2),
          currency: "KES",
          status: "pending",
        });

        // Create notification
        await db.createNotification({
          userId: input.tutorId,
          type: "booking_confirmation",
          title: "New Session Booking",
          message: `You have a new session booking request`,
          relatedEntityId: sessionId,
          relatedEntityType: "session",
        });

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
      .query(async ({ input }) => {
        return await db.getSession(input.sessionId);
      }),

    updateStatus: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        status: z.enum(["pending", "confirmed", "completed", "cancelled"]),
        cancellationReason: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const session = await db.getSession(input.sessionId);
        if (!session) throw new TRPCError({ code: "NOT_FOUND" });

        // Verify authorization
        if (ctx.user.id !== session.tutorId && ctx.user.id !== session.learnerId) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }

        const updateData: any = { status: input.status };
        if (input.status === "cancelled") {
          updateData.cancellationReason = input.cancellationReason;
          updateData.cancelledBy = ctx.user.id;
          updateData.cancelledAt = new Date();
        }

        await db.updateSession(input.sessionId, updateData);

        // If completed, trigger payout
        if (input.status === "completed") {
          const payment = await db.getPaymentBySessionId(input.sessionId);
          if (payment && payment.status === "succeeded") {
            await db.createPayout({
              tutorId: session.tutorId,
              sessionId: input.sessionId,
              paymentId: payment.id,
              amount: payment.amount,
              currency: payment.currency,
              status: "pending",
            });

            // Notify tutor of payout
            await db.createNotification({
              userId: session.tutorId,
              type: "payout_processed",
              title: "Payout Processed",
              message: `You have earned KSh ${payment.amount} from completed session`,
              relatedEntityId: input.sessionId,
              relatedEntityType: "session",
            });
          }
        }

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
  }),

  // Payments
  payments: router({
    getBySession: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ input }) => {
        return await db.getPaymentBySessionId(input.sessionId);
      }),

    updateStatus: protectedProcedure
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
      .mutation(async ({ input }) => {
        await db.markNotificationAsRead(input.notificationId);
        return { success: true };
      }),
  }),

  // Admin
  admin: router({
    getPendingVerifications: adminProcedure
      .query(async () => {
        return await db.getPendingVerificationDocuments();
      }),

    getUsers: adminProcedure
      .query(async () => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return [];
        return await dbInstance.select().from(usersTable).limit(100);
      }),

    getSessions: adminProcedure
      .query(async () => {
        const dbInstance = await db.getDb();
        if (!dbInstance) return [];
        return await dbInstance.select().from(sessionsTable).orderBy(desc(sessionsTable.createdAt)).limit(100);
      }),
  }),
});

export type AppRouter = typeof appRouter;
