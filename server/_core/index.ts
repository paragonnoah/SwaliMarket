import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { writeFile, mkdir, access, unlink } from "fs/promises";
import { join, extname, basename } from "path";
import { randomBytes } from "crypto";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { authenticateRequest } from "./auth";
import { buildSitemapXml } from "./seo";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(self), microphone=(self), geolocation=()",
      "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; connect-src 'self' https: wss:; script-src 'self' 'unsafe-inline' https:; style-src 'self' 'unsafe-inline' https:; frame-src https:; font-src 'self' data: https:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      ...(process.env.NODE_ENV === "production" ? { "Strict-Transport-Security": "max-age=31536000; includeSubDomains" } : {}),
    });
    next();
  });
  const server = createServer(app);
  try {
    const { synchronizeAllVerificationStatuses } = await import("../routers");
    const verificationSync = await synchronizeAllVerificationStatuses();
    console.log(`[Documents] Synchronized verification status for ${verificationSync.synchronizedUsers} user(s)`);
  } catch (error) {
    console.error("[Documents] Startup synchronization failed; server will continue:", error);
  }
  const requestWindows = new Map<string, { count: number; resetAt: number }>();
  app.use((req, res, next) => {
    const sensitive = req.path === "/api/upload" || req.path === "/api/admin/company-documents" || /\/api\/trpc\/(auth\.(login|register)|passwordReset\.request)/.test(req.path);
    if (!sensitive) { next(); return; }
    const now = Date.now();
    const key = `${req.ip}:${req.path}`;
    const current = requestWindows.get(key);
    const entry = !current || current.resetAt <= now ? { count: 0, resetAt: now + 15 * 60_000 } : current;
    entry.count += 1;
    requestWindows.set(key, entry);
    const limit = req.path === "/api/upload" || req.path === "/api/admin/company-documents" ? 30 : 10;
    if (entry.count > limit) { res.status(429).json({ error: "Too many requests. Please try again later." }); return; }
    next();
  });
  // Reject abusive request rates before allocating memory for large bodies.
  app.use(express.json({ limit: "15mb", verify: (req, _res, buffer) => { (req as any).rawBody = Buffer.from(buffer); } }));
  app.use(express.urlencoded({ limit: "15mb", extended: true }));
  registerStorageProxy(app);
  // Authentication is handled by the tRPC auth router. The legacy REST auth
  // routes used weaker password hashing and are intentionally not registered.
  // Serve uploaded files
  // Uploads stored in /home/znaommtl/uploads/ — outside the app dir so deploys never delete them
  const secureUploads = join(process.cwd(), "..", "..", "uploads");
  const UPLOADS_DIR = await access(secureUploads).then(() => secureUploads).catch(() => join(process.cwd(), "uploads"));
  const { resolveCompanyDocumentsDir } = await import("../companyDocuments");
  const companyDocumentsDir = resolveCompanyDocumentsDir({
    COMPANY_DOCUMENTS_DIR: process.env.COMPANY_DOCUMENTS_DIR,
    HOME: process.env.HOME,
  }, process.env.NODE_ENV, process.cwd());
  app.get("/uploads/:filename", async (req, res) => {
    const user = await authenticateRequest(req);
    if (!user) { res.status(401).json({ error: "Authentication required" }); return; }
    const filename = basename(req.params.filename);
    if (filename !== req.params.filename) { res.status(400).json({ error: "Invalid filename" }); return; }
    let authorized = user.role === "admin" || filename.startsWith(`${user.id}_`);
    if (!authorized) {
      const { getDb } = await import("../db");
      const { verificationDocuments } = await import("../../drizzle/schema");
      const { and, eq } = await import("drizzle-orm");
      const database = await getDb();
      if (database) {
        const [document] = await database.select({ id: verificationDocuments.id }).from(verificationDocuments)
          .where(and(eq(verificationDocuments.userId, user.id), eq(verificationDocuments.fileUrl, `/uploads/${filename}`))).limit(1);
        authorized = Boolean(document);
      }
    }
    if (!authorized) { res.status(403).json({ error: "Access denied" }); return; }
    res.set("Cache-Control", "private, no-store");
    res.sendFile(join(UPLOADS_DIR, filename));
  });

  app.post("/api/admin/company-documents", async (req, res) => {
    try {
      const user = await authenticateRequest(req);
      if (!user) { res.status(401).json({ error: "Authentication required" }); return; }
      if (user.role !== "admin") { res.status(403).json({ error: "Admin access required" }); return; }
      const { validateCompanyDocumentUpload, safeCompanyDocumentName, parseCompanyDocumentUploadBody } = await import("../companyDocuments");
      const { title, filename, mimeType, data } = parseCompanyDocumentUploadBody(req.body);
      const { buffer, extension, mimeType: trustedMime } = validateCompanyDocumentUpload(data, filename, mimeType);
      const storageName = `${Date.now()}-${randomBytes(24).toString("hex")}${extension}`;
      await mkdir(companyDocumentsDir, { recursive: true, mode: 0o700 });
      const storagePath = join(companyDocumentsDir, storageName);
      await writeFile(storagePath, buffer, { mode: 0o600, flag: "wx" });
      try {
        const database = await (await import("../db")).getDb();
        if (!database) throw new Error("Database unavailable");
        const { companyDocuments } = await import("../../drizzle/schema");
        await database.insert(companyDocuments).values({
          title, originalName: safeCompanyDocumentName(filename), storageName,
          mimeType: trustedMime, sizeBytes: buffer.length, uploadedBy: user.id,
        });
      } catch (error) {
        await unlink(storagePath).catch(() => {});
        throw error;
      }
      res.status(201).json({ success: true });
    } catch (error: any) {
      const known = /Invalid upload request|Supported files|type and extension|contents do not match|too large/i.test(String(error?.message));
      if (!known) console.error("[CompanyDocuments] Upload failed:", error);
      res.status(known ? 400 : 500).json({ error: known ? error.message : "Upload failed" });
    }
  });

  app.get("/api/admin/company-documents/:id/file", async (req, res) => {
    const user = await authenticateRequest(req);
    if (!user) { res.status(401).json({ error: "Authentication required" }); return; }
    if (user.role !== "admin") { res.status(403).json({ error: "Admin access required" }); return; }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) { res.status(400).json({ error: "Invalid document" }); return; }
    const database = await (await import("../db")).getDb();
    const { companyDocuments } = await import("../../drizzle/schema");
    const { eq } = await import("drizzle-orm");
    const [document] = database ? await database.select().from(companyDocuments).where(eq(companyDocuments.id, id)).limit(1) : [];
    if (!document) { res.status(404).json({ error: "Document not found" }); return; }
    const { isInlineCompanyDocumentMime } = await import("../companyDocuments");
    const disposition = req.query.download === "1" || !isInlineCompanyDocumentMime(document.mimeType) ? "attachment" : "inline";
    res.set({
      "Content-Type": document.mimeType,
      "Content-Disposition": `${disposition}; filename="${document.originalName.replace(/[\r\n"\\]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    });
    res.sendFile(join(companyDocumentsDir, basename(document.storageName)));
  });

  app.get("/api/company-documents/shared/:token", async (req, res) => {
    const token = String(req.params.token || "");
    if (!/^[a-f0-9]{64}$/.test(token)) { res.status(404).json({ error: "Share link not found" }); return; }
    const database = await (await import("../db")).getDb();
    const { companyDocuments, companyDocumentShares } = await import("../../drizzle/schema");
    const { eq } = await import("drizzle-orm");
    const { hashCompanyDocumentShareToken, isCompanyDocumentShareActive } = await import("../companyDocuments");
    const [share] = database ? await database.select().from(companyDocumentShares)
      .where(eq(companyDocumentShares.tokenHash, hashCompanyDocumentShareToken(token))).limit(1) : [];
    if (!share || !isCompanyDocumentShareActive(share)) { res.status(404).json({ error: "Share link expired or revoked" }); return; }
    const [document] = await database!.select().from(companyDocuments).where(eq(companyDocuments.id, share.documentId)).limit(1);
    if (!document) { res.status(404).json({ error: "Document not found" }); return; }
    const { isInlineCompanyDocumentMime } = await import("../companyDocuments");
    res.set({
      "Content-Type": document.mimeType,
      "Content-Disposition": `${isInlineCompanyDocumentMime(document.mimeType) ? "inline" : "attachment"}; filename="${document.originalName.replace(/[\r\n"\\]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    });
    res.sendFile(join(companyDocumentsDir, basename(document.storageName)));
  });

  // Health check
  app.get("/api/health", (_req, res) => res.json({ status: "ok", ts: Date.now() }));
  app.get("/sitemap.xml", async (_req, res) => {
    res.set({ "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" });
    res.send(await buildSitemapXml());
  });

  // Retry-safe one-time notice for customers whose hosted checkout could not open.
  const paymentFailureNotices = await import("./paymentFailureNotices");
  setTimeout(() => paymentFailureNotices.sendHistoricalPaymentFailureNotices().catch(error => console.error("[PaymentFailureNotices]", error)), 15_000);
  setTimeout(() => paymentFailureNotices.sendPaymentRecoveryNotices().catch(error => console.error("[PaymentRecovery]", error)), 20_000);
  setInterval(() => paymentFailureNotices.sendPaymentRecoveryNotices().catch(error => console.error("[PaymentRecovery]", error)), 65 * 60_000);
  app.get("/api/internal/payment-failure-notice-status", async (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(await paymentFailureNotices.getPaymentFailureNoticeStatus());
  });

  // Persistent one-time Basic account campaign. The recipient snapshot is
  // frozen at initialization, and the database ledger prevents duplicate sends.
  const basicCampaign = await import("./basicAccountCampaign");
  await basicCampaign.initializeBasicAccountCampaign();
  setTimeout(() => basicCampaign.runBasicAccountCampaignWorker().catch(error => console.error("[BasicCampaign]", error)), 10_000);
  setInterval(() => basicCampaign.runBasicAccountCampaignWorker().catch(error => console.error("[BasicCampaign]", error)), 60_000);
  app.get("/api/internal/basic-campaign-schedule", async (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(await basicCampaign.getBasicAccountCampaignSchedule());
  });

  // One-time, retry-safe customer campaigns. Payment-restored reminders are
  // completed before the Customer Service Week appreciation campaign begins.
  const customerCampaigns = await import("./customerCampaigns");
  await customerCampaigns.initializeCustomerCampaigns();
  setTimeout(() => customerCampaigns.runCustomerCampaignWorker().catch(error => console.error("[CustomerCampaigns]", error)), 35_000);
  setInterval(() => customerCampaigns.runCustomerCampaignWorker().catch(error => console.error("[CustomerCampaigns]", error)), 60_000);
  app.get("/api/internal/customer-campaign-schedule", async (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(await customerCampaigns.getCustomerCampaignSchedule());
  });

  // File upload endpoint — saves to secure uploads directory (outside app folder)
  app.post("/api/upload", async (req, res) => {
    try {
      const user = await authenticateRequest(req);
      if (!user) { res.status(401).json({ error: "Authentication required" }); return; }
      const { data, filename, mimeType } = req.body as { data: string; filename: string; mimeType: string };
      if (!data || !filename) { res.status(400).json({ error: "Missing data or filename" }); return; }
      const { validateAndDecodeUpload } = await import("./uploadValidation");
      let buffer: Buffer;
      let extension: string;
      try {
        ({ buffer, extension } = validateAndDecodeUpload(data, mimeType));
      } catch (error: any) {
        res.status(400).json({ error: error?.message || "Invalid file" }); return;
      }
      // 10MB limit
      if (buffer.length > 10 * 1024 * 1024) { res.status(400).json({ error: "File too large (max 10MB)" }); return; }
      await mkdir(UPLOADS_DIR, { recursive: true });
      const safeStem = filename.replace(/\.[^.]*$/, "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) || "document";
      const safeName = `${user.id}_${Date.now()}_${safeStem}${extension}`;
      await writeFile(join(UPLOADS_DIR, safeName), buffer);
      res.json({ success: true, fileUrl: `/uploads/${safeName}`, fileKey: `uploads/${safeName}` });
    } catch (err) {
      console.error("[Upload] Error:", err);
      res.status(500).json({ error: "Upload failed" });
    }
  });

  // M-Pesa STK callback
  app.post("/api/mpesa/callback", async (req, res) => {
    try {
      const body = req.body?.Body?.stkCallback;
      if (!body) { res.json({ ResultCode: 0, ResultDesc: "Accepted" }); return; }
      const { CheckoutRequestID, ResultCode, CallbackMetadata } = body;
      if (ResultCode === 0) {
        const items = CallbackMetadata?.Item || [];
        const mpesaRef = items.find((i: any) => i.Name === "MpesaReceiptNumber")?.Value || "CONFIRMED";
        console.log(`[M-Pesa] Payment confirmed: ${CheckoutRequestID}, ref: ${mpesaRef}`);
        // Look up tutor by checkoutRequestId and mark registration fee as paid
        const { getDb } = await import("../db");
        const { tutorProfiles, users } = await import("../../drizzle/schema");
        const { and, eq } = await import("drizzle-orm");
        const dbInstance = await getDb();
        if (dbInstance) {
          const profiles = await dbInstance.select().from(tutorProfiles)
            .where(eq(tutorProfiles.mpesaCheckoutRequestId, CheckoutRequestID)).limit(1);
          if (profiles.length > 0) {
            await dbInstance.update(tutorProfiles)
              .set({ registrationFeePaid: true, registrationFeeRef: mpesaRef })
              .where(eq(tutorProfiles.mpesaCheckoutRequestId, CheckoutRequestID));
            await dbInstance.update(users).set({ accountTier: "pro" }).where(eq(users.id, profiles[0].userId));
            const { recordSequenceConversions, creditMarketerActivationCommission } = await import("../db");
            await creditMarketerActivationCommission(profiles[0].userId);
            recordSequenceConversions(profiles[0].userId, "tutor_activation").catch(() => {});
            console.log(`[M-Pesa] Marked registration fee paid for tutor userId=${profiles[0].userId}`);
          }
        }
      } else {
        console.log(`[M-Pesa] Payment failed: ${CheckoutRequestID}, code: ${ResultCode}`);
      }
    } catch (err) { console.error("[M-Pesa] Callback error:", err); }
    res.json({ ResultCode: 0, ResultDesc: "Accepted" });
  });

  // IntaSend webhook — backup confirmation when user's browser closes before returning
  // Set in IntaSend dashboard → Integrations → Webhooks → add endpoint:
  //   https://linguamarket.org/api/intasend/webhook
  // with the "challenge" value set to INTASEND_WEBHOOK_CHALLENGE (see .env)
  app.post("/api/intasend/webhook", async (req, res) => {
    try {
      const event = req.body;
      if (!event || !event.api_ref) { res.json({ received: true }); return; }

      const { isValidWebhookChallenge } = await import("./intasend");
      if (!isValidWebhookChallenge(event.challenge)) {
        console.warn("[IntaSend] Webhook challenge mismatch — rejecting");
        res.status(401).json({ received: false });
        return;
      }
      console.log(`[IntaSend] Webhook event: state=${event.state} api_ref=${event.api_ref}`);

      if (event.state === "COMPLETE") {
        const { getDb } = await import("../db");
        const { tutorProfiles, sessions: sessTable, payments: pmtTable, intasendCheckouts, users } = await import("../../drizzle/schema");
        const { and, eq } = await import("drizzle-orm");
        const dbInstance = await getDb();
        if (dbInstance) {
          const [checkout] = await dbInstance.select().from(intasendCheckouts)
            .where(eq(intasendCheckouts.reference, event.api_ref)).limit(1);

          if (checkout && checkout.status !== "succeeded") {
            if (checkout.purpose === "session_payment") {
              if (!checkout.sessionId) { res.status(400).json({ received: false }); return; }
              const [paidSession] = await dbInstance.select().from(sessTable)
                .where(eq(sessTable.id, checkout.sessionId)).limit(1);
              if (!paidSession || paidSession.learnerId !== checkout.userId) {
                console.error(`[IntaSend] Checkout/session ownership mismatch: ${checkout.reference}`);
                res.status(400).json({ received: false });
                return;
              }
            }
            const claimed = await dbInstance.update(intasendCheckouts)
              .set({ status: "succeeded" })
              .where(and(eq(intasendCheckouts.id, checkout.id), eq(intasendCheckouts.status, "pending")));
            const claimedRows = Number((claimed as any)?.[0]?.affectedRows ?? (claimed as any)?.affectedRows ?? 0);
            if (claimedRows !== 1) { res.json({ received: true }); return; }

            // Registration fee
            if (checkout.purpose === "tutor_registration") {
              await dbInstance.update(tutorProfiles)
                .set({ registrationFeePaid: true, registrationFeeRef: checkout.reference })
                .where(eq(tutorProfiles.userId, checkout.userId));
              await dbInstance.update(users).set({ accountTier: "pro" }).where(eq(users.id, checkout.userId));
              const { recordSequenceConversions, creditMarketerActivationCommission } = await import("../db");
              await creditMarketerActivationCommission(checkout.userId);
              recordSequenceConversions(checkout.userId, "tutor_activation").catch(() => {});
              console.log(`[IntaSend] Reg fee paid via webhook: userId=${checkout.userId}`);
            }

            // Session payment
            if (checkout.purpose === "session_payment" && checkout.sessionId) {
              const [paidSession] = await dbInstance.select().from(sessTable)
                .where(eq(sessTable.id, checkout.sessionId)).limit(1);
              const existing = await dbInstance.select().from(pmtTable)
                .where(eq(pmtTable.sessionId, checkout.sessionId)).limit(1);
              if (existing.length > 0) {
                await dbInstance.update(pmtTable)
                  .set({ status: "succeeded", intasendReference: checkout.reference, paymentMethod: "intasend" } as any)
                  .where(eq(pmtTable.id, existing[0].id));
              } else {
                await dbInstance.insert(pmtTable).values({
                  sessionId: checkout.sessionId,
                  learnerId: checkout.userId,
                  tutorId: paidSession.tutorId,
                  amount: checkout.amountUSD || "0",
                  currency: "USD",
                  intasendReference: checkout.reference,
                  status: "succeeded",
                  paymentMethod: "intasend",
                } as any);
              }
              await dbInstance.update(sessTable)
                .set({ status: "confirmed" })
                .where(eq(sessTable.id, checkout.sessionId));
              console.log(`[IntaSend] Session ${checkout.sessionId} confirmed via webhook`);
            }
          }
        }
      }
    } catch (err) { console.error("[IntaSend] Webhook error:", err); }
    res.json({ received: true });
  });

  // PesaPal API 3.0 IPN. PesaPal sends identifiers only; always fetch the
  // authoritative transaction status before granting access or confirming work.
  const handlePesapalIpn = async (req: express.Request, res: express.Response) => {
    const trackingId = String(req.body?.OrderTrackingId || req.query.OrderTrackingId || "");
    const reference = String(req.body?.OrderMerchantReference || req.query.OrderMerchantReference || "");
    const notificationType = String(req.body?.OrderNotificationType || req.query.OrderNotificationType || "IPNCHANGE");
    const reply = (status = 200) => res.status(status === 200 ? 200 : 500).json({ orderNotificationType: notificationType, orderTrackingId: trackingId, orderMerchantReference: reference, status });
    try {
      if (!trackingId || !reference) { reply(500); return; }
      const { getTransactionStatus } = await import("./pesapal");
      const verified = await getTransactionStatus(trackingId);
      if (!verified.paid || verified.merchantReference !== reference) { reply(200); return; }
      const { getDb, creditMarketerActivationCommission, recordSequenceConversions } = await import("../db");
      const { tutorProfiles, sessions: sessTable, payments: pmtTable, intasendCheckouts, users, walletTransactions } = await import("../../drizzle/schema");
      const { and, eq, sql } = await import("drizzle-orm");
      const database = await getDb();
      if (!database) { reply(500); return; }
      const [checkout] = await database.select().from(intasendCheckouts).where(eq(intasendCheckouts.reference, reference)).limit(1);
      if (!checkout || checkout.checkoutId !== trackingId || checkout.signature !== "pesapal") { reply(500); return; }
      const claimed = await database.update(intasendCheckouts).set({ status: "succeeded" })
        .where(and(eq(intasendCheckouts.id, checkout.id), eq(intasendCheckouts.status, "pending")));
      const claimedRows = Number((claimed as any)?.[0]?.affectedRows ?? (claimed as any)?.affectedRows ?? 0);
      if (claimedRows === 1 && checkout.purpose === "tutor_registration") {
        await database.update(tutorProfiles).set({ registrationFeePaid: true, registrationFeeRef: reference }).where(eq(tutorProfiles.userId, checkout.userId));
        await database.update(users).set({ accountTier: "pro" }).where(eq(users.id, checkout.userId));
        await creditMarketerActivationCommission(checkout.userId);
        recordSequenceConversions(checkout.userId, "tutor_activation").catch(() => {});
      }
      if (claimedRows === 1 && checkout.purpose === "session_payment" && checkout.sessionId) {
        const [paidSession] = await database.select().from(sessTable).where(and(eq(sessTable.id, checkout.sessionId), eq(sessTable.learnerId, checkout.userId))).limit(1);
        if (!paidSession) { reply(500); return; }
        const [existing] = await database.select().from(pmtTable).where(eq(pmtTable.sessionId, checkout.sessionId)).limit(1);
        if (existing) await database.update(pmtTable).set({ status: "succeeded", intasendReference: reference, paymentMethod: "pesapal" } as any).where(eq(pmtTable.id, existing.id));
        await database.update(sessTable).set({ status: "pending" }).where(eq(sessTable.id, checkout.sessionId));
      }
      if (claimedRows === 1 && checkout.purpose === "wallet_topup") {
        const amountUSD = Number(checkout.amountUSD || 0);
        if (amountUSD > 0) {
          await database.update(users).set({ walletBalance: sql`walletBalance + ${amountUSD}` }).where(eq(users.id, checkout.userId));
          await database.insert(walletTransactions).values({ userId: checkout.userId, type: "topup", amount: String(amountUSD), description: `Wallet top-up — $${amountUSD} via PesaPal (ref: ${reference})` });
        }
      }
      reply(200);
    } catch (error) {
      console.error("[PesaPal] IPN error:", error);
      reply(500);
    }
  };
  app.get("/api/pesapal/ipn", handlePesapalIpn);
  app.post("/api/pesapal/ipn", handlePesapalIpn);

  // Paystack webhooks are signature-checked against the original request bytes.
  app.post("/api/paystack/webhook", async (req, res) => {
    const rawBody = (req as any).rawBody as Buffer | undefined;
    const { isConfigured, isValidWebhookSignature, verifyTransaction } = await import("./paystack");
    if (!isConfigured()) { res.status(503).json({ received: false }); return; }
    if (!rawBody || !isValidWebhookSignature(rawBody, {
      paystackSignature: req.get("Paystack-Signature") || undefined,
      legacySignature: req.get("x-paystack-signature") || undefined,
    })) {
      res.status(401).json({ received: false });
      return;
    }
    const event = req.body;
    if (event?.event !== "charge.success") { res.status(200).json({ received: true }); return; }
    const reference = String(event?.data?.reference || "");
    if (!reference) { res.status(400).json({ received: false }); return; }
    try {
      const { getDb, creditMarketerActivationCommission, recordSequenceConversions } = await import("../db");
      const { tutorProfiles, sessions: sessTable, payments: pmtTable, intasendCheckouts, users, walletTransactions } = await import("../../drizzle/schema");
      const { and, eq, sql } = await import("drizzle-orm");
      const database = await getDb();
      if (!database) { res.status(503).json({ received: false }); return; }
      const [checkout] = await database.select().from(intasendCheckouts).where(eq(intasendCheckouts.reference, reference)).limit(1);
      if (!checkout || checkout.signature !== "paystack") { res.status(404).json({ received: false }); return; }
      const verified = await verifyTransaction(reference, { amountMinor: Math.round(Number(checkout.amount) * 100), currency: checkout.currency });
      if (!verified.paid) { res.status(400).json({ received: false }); return; }
      if (checkout.purpose === "session_payment" && checkout.sessionId) {
        const [session] = await database.select().from(sessTable).where(and(eq(sessTable.id, checkout.sessionId), eq(sessTable.learnerId, checkout.userId))).limit(1);
        const [payment] = await database.select().from(pmtTable).where(eq(pmtTable.sessionId, checkout.sessionId)).limit(1);
        if (!session || !payment) { res.status(500).json({ received: false }); return; }
      }
      if (checkout.purpose === "wallet_topup" && Number(checkout.amountUSD || 0) <= 0) { res.status(400).json({ received: false }); return; }
      const claimed = await database.update(intasendCheckouts).set({ status: "succeeded" })
        .where(and(eq(intasendCheckouts.id, checkout.id), eq(intasendCheckouts.status, "pending")));
      const claimedRows = Number((claimed as any)?.[0]?.affectedRows ?? (claimed as any)?.affectedRows ?? 0);
      if (!claimedRows) { res.status(200).json({ received: true, duplicate: true }); return; }
      if (checkout.purpose === "tutor_registration") {
        await database.update(tutorProfiles).set({ registrationFeePaid: true, registrationFeeRef: reference }).where(eq(tutorProfiles.userId, checkout.userId));
        await database.update(users).set({ accountTier: "pro" }).where(eq(users.id, checkout.userId));
        await creditMarketerActivationCommission(checkout.userId);
        recordSequenceConversions(checkout.userId, "tutor_activation").catch(() => {});
      } else if (checkout.purpose === "session_payment" && checkout.sessionId) {
        const [payment] = await database.select().from(pmtTable).where(eq(pmtTable.sessionId, checkout.sessionId)).limit(1);
        await database.update(pmtTable).set({ status: "succeeded", intasendReference: reference, paymentMethod: "paystack" } as any).where(eq(pmtTable.id, payment.id));
        await database.update(sessTable).set({ status: "pending" }).where(eq(sessTable.id, checkout.sessionId));
      } else if (checkout.purpose === "wallet_topup") {
        const amountUSD = Number(checkout.amountUSD || 0);
        if (amountUSD <= 0) { res.status(400).json({ received: false }); return; }
        await database.update(users).set({ walletBalance: sql`walletBalance + ${amountUSD}` }).where(eq(users.id, checkout.userId));
        await database.insert(walletTransactions).values({ userId: checkout.userId, type: "topup", amount: String(amountUSD), description: `Wallet top-up — $${amountUSD} via Paystack (ref: ${reference})` });
      }
      res.status(200).json({ received: true });
    } catch (error) {
      console.error("[Paystack] Webhook processing failed:", error);
      res.status(500).json({ received: false });
    }
  });

  // Click tracking redirect — records click and redirects to destination
  app.get("/go/:token", async (req, res) => {
    try {
      const { recordSequenceClick } = await import("../db");
      const row = await recordSequenceClick(req.params.token);
      const dest = row?.redirectUrl || "/";
      res.redirect(302, dest);
    } catch {
      res.redirect(302, "/");
    }
  });

  // Email runners fire every 6 hours. Do not run them on process startup: repeated
  // deploys/restarts must never create a burst that exceeds the host's hourly cap.
  const { runEmailSequences, runWeeklyJobsRoundup, verifyWeeklyJobsToken } = await import("./emailSequence");
  setInterval(() => {
    runEmailSequences();
    runWeeklyJobsRoundup();
  }, 6 * 60 * 60 * 1000);

  const runTranslationCooldownEmails = async () => {
    try {
      const { getDb } = await import("../db");
      const { translationTaskAssignments, users } = await import("../../drizzle/schema");
      const { and, eq, isNull, lte } = await import("drizzle-orm");
      const { sendTranslationAvailableEmail } = await import("./email");
      const database = await getDb();
      if (!database) return;
      const cutoff = new Date(Date.now() - 19 * 60 * 60 * 1000);
      const due = await database.select().from(translationTaskAssignments).where(and(eq(translationTaskAssignments.status, "completed"), lte(translationTaskAssignments.completedAt, cutoff), isNull(translationTaskAssignments.cooldownEmailSentAt))).limit(100);
      const emailedTutors = new Set<number>();
      for (const task of due) {
        if (emailedTutors.has(task.tutorId)) {
          await database.update(translationTaskAssignments).set({ cooldownEmailSentAt: new Date() }).where(eq(translationTaskAssignments.id, task.id));
          continue;
        }
        const [user] = await database.select().from(users).where(eq(users.id, task.tutorId)).limit(1);
        if (!user || user.accountTier !== "basic" || !user.email) {
          await database.update(translationTaskAssignments).set({ cooldownEmailSentAt: new Date() }).where(eq(translationTaskAssignments.id, task.id));
          continue;
        }
        const sent = await sendTranslationAvailableEmail(user.email, user.name || "Tutor");
        if (sent) {
          emailedTutors.add(task.tutorId);
          await database.update(translationTaskAssignments).set({ cooldownEmailSentAt: new Date() }).where(and(eq(translationTaskAssignments.tutorId, task.tutorId), eq(translationTaskAssignments.status, "completed"), lte(translationTaskAssignments.completedAt, cutoff), isNull(translationTaskAssignments.cooldownEmailSentAt)));
        }
      }
    } catch (error) { console.error("[TranslationCooldownEmail] Error:", error); }
  };
  setTimeout(runTranslationCooldownEmails, 60 * 1000);
  setInterval(runTranslationCooldownEmails, 15 * 60 * 1000);

  app.get("/jobs/unsubscribe/:token", async (req, res) => {
    const userId = verifyWeeklyJobsToken(req.params.token);
    if (!userId) { res.status(400).send("Invalid unsubscribe link."); return; }
    const { getDb } = await import("../db"); const { users } = await import("../../drizzle/schema"); const { eq } = await import("drizzle-orm");
    const database = await getDb(); if (!database) { res.status(503).send("Please try again later."); return; }
    await database.update(users).set({ weeklyJobsEmail: false }).where(eq(users.id, userId));
    res.type("html").send('<!doctype html><meta name="viewport" content="width=device-width"><body style="font-family:Arial;padding:40px;text-align:center"><img src="/logo-horizontal.svg" alt="LinguaMarket" style="height:48px"><h2>Weekly job emails stopped</h2><p>You can still view teaching opportunities from your dashboard.</p><a href="/">Return to LinguaMarket</a></body>');
  });

  // Session reminder cron — runs every 30 min
  setInterval(async () => {
    try {
      const { getDb } = await import("../db");
      const { sessions, users } = await import("../../drizzle/schema");
      const { sendSessionReminderEmail } = await import("./email");
      const { and, eq, gte, lte } = await import("drizzle-orm");
      const db2 = await getDb();
      if (!db2) return;
      const now = new Date();
      const in24h = new Date(now.getTime() + 24 * 3600 * 1000);
      const in25h = new Date(now.getTime() + 25 * 3600 * 1000);
      const in1h  = new Date(now.getTime() + 1 * 3600 * 1000);
      const in2h  = new Date(now.getTime() + 2 * 3600 * 1000);
      // 24h reminders
      const upcoming24 = await db2.select().from(sessions)
        .where(and(eq(sessions.status, "confirmed"), gte(sessions.startTime, in24h), lte(sessions.startTime, in25h)));
      for (const s of upcoming24) {
        const [tutor, learner] = await Promise.all([
          db2.select().from(users).where(eq(users.id, s.tutorId)).limit(1),
          db2.select().from(users).where(eq(users.id, s.learnerId)).limit(1),
        ]);
        for (const u of [...tutor, ...learner]) {
          if (u.email) await sendSessionReminderEmail(u.email, u.name!, {
            date: new Date(s.startTime).toLocaleString(),
            duration: s.durationMinutes,
            hoursUntil: 24,
          });
        }
      }
      // 1h reminders
      const upcoming1 = await db2.select().from(sessions)
        .where(and(eq(sessions.status, "confirmed"), gte(sessions.startTime, in1h), lte(sessions.startTime, in2h)));
      for (const s of upcoming1) {
        const [tutor, learner] = await Promise.all([
          db2.select().from(users).where(eq(users.id, s.tutorId)).limit(1),
          db2.select().from(users).where(eq(users.id, s.learnerId)).limit(1),
        ]);
        for (const u of [...tutor, ...learner]) {
          if (u.email) await sendSessionReminderEmail(u.email, u.name!, {
            date: new Date(s.startTime).toLocaleString(),
            duration: s.durationMinutes,
            hoursUntil: 1,
          });
        }
      }
    } catch (err) { console.error("[Reminders] Error:", err); }
  }, 30 * 60 * 1000);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
