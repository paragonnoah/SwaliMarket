import { and, eq, isNull, like, sql } from "drizzle-orm";
import { getDb } from "../db";
import { intasendCheckouts, paymentFailureNotifications, paymentRecoveryNotifications, users } from "../../drizzle/schema";
import { sendPaymentGatewayCustomerFailureEmail, sendPaymentRecoveryEmail } from "./email";
import { checkGatewayHealth } from "./pesapal";

let running = false;
let recoveryRunning = false;

/** Sends one apology per customer for recorded checkout-opening failures. */
export async function sendHistoricalPaymentFailureNotices() {
  if (running) return { sent: 0, failed: 0 };
  running = true;
  try {
    const database = await getDb();
    if (!database) return { sent: 0, failed: 0 };
    const rows = await database.select({
      userId: users.id,
      email: users.email,
      name: users.name,
      reference: intasendCheckouts.reference,
    }).from(intasendCheckouts)
      .innerJoin(users, eq(users.id, intasendCheckouts.userId))
      .leftJoin(paymentFailureNotifications, eq(paymentFailureNotifications.userId, users.id))
      .where(and(
        eq(intasendCheckouts.status, "failed"),
        like(intasendCheckouts.checkoutId, "failed-%"),
        isNull(paymentFailureNotifications.id),
      ));

    const customers = new Map<number, typeof rows[number]>();
    for (const row of rows) if (row.email && !customers.has(row.userId)) customers.set(row.userId, row);

    let sent = 0;
    let failed = 0;
    for (const customer of Array.from(customers.values())) {
      try {
        const accepted = await sendPaymentGatewayCustomerFailureEmail(customer.email!, customer.name || "there");
        if (!accepted) { failed += 1; continue; }
        await database.insert(paymentFailureNotifications).values({
          userId: customer.userId,
          firstFailedReference: customer.reference,
        }).onDuplicateKeyUpdate({ set: { sentAt: new Date() } });
        sent += 1;
      } catch (error) {
        failed += 1;
        console.error(`[PaymentFailureNotices] Could not notify user ${customer.userId}:`, error);
      }
    }
    console.log(`[PaymentFailureNotices] Historical notices accepted: ${sent}; failed: ${failed}`);
    return { sent, failed };
  } finally {
    running = false;
  }
}

export async function getPaymentFailureNoticeStatus() {
  const database = await getDb();
  if (!database) return { notifiedCustomers: 0, remainingCustomers: 0 };
  const [notified] = await database.select({ count: sql<number>`count(*)` }).from(paymentFailureNotifications);
  const remaining = await database.select({ userId: users.id }).from(intasendCheckouts)
    .innerJoin(users, eq(users.id, intasendCheckouts.userId))
    .leftJoin(paymentFailureNotifications, eq(paymentFailureNotifications.userId, users.id))
    .where(and(eq(intasendCheckouts.status, "failed"), like(intasendCheckouts.checkoutId, "failed-%"), isNull(paymentFailureNotifications.id)));
  const [recoveryNotified] = await database.select({ count: sql<number>`count(*)` }).from(paymentRecoveryNotifications);
  const recoveryCandidates = await getRecoveryCandidates();
  return {
    notifiedCustomers: Number((notified as any)?.count || 0),
    remainingCustomers: new Set(remaining.map(row => row.userId)).size,
    recoveryNotifiedCustomers: Number((recoveryNotified as any)?.count || 0),
    recoveryRemainingCustomers: recoveryCandidates.length,
  };
}

async function getRecoveryCandidates() {
  const database = await getDb();
  if (!database) return [];
  const [attempts, notified] = await Promise.all([
    database.select({
      userId: users.id, email: users.email, name: users.name,
      reference: intasendCheckouts.reference, purpose: intasendCheckouts.purpose,
      status: intasendCheckouts.status, createdAt: intasendCheckouts.createdAt,
    }).from(intasendCheckouts).innerJoin(users, eq(users.id, intasendCheckouts.userId)),
    database.select({ userId: paymentRecoveryNotifications.userId }).from(paymentRecoveryNotifications),
  ]);
  const notifiedIds = new Set(notified.map(row => row.userId));
  const latest = new Map<number, typeof attempts[number]>();
  for (const attempt of attempts) {
    const current = latest.get(attempt.userId);
    if (!current || new Date(attempt.createdAt).getTime() > new Date(current.createdAt).getTime()) latest.set(attempt.userId, attempt);
  }
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  return Array.from(latest.values()).filter(attempt =>
    !notifiedIds.has(attempt.userId)
    && attempt.status !== "succeeded"
    && new Date(attempt.createdAt).getTime() <= cutoff
    && Boolean(attempt.email && attempt.email.includes("@"))
  ).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

/** Recovery marketing: one clear, useful follow-up per affected customer. */
export async function sendPaymentRecoveryNotices() {
  if (recoveryRunning) return { sent: 0, failed: 0, skipped: "already_running" };
  recoveryRunning = true;
  try {
    const health = await checkGatewayHealth();
    if (!health.available) return { sent: 0, failed: 0, skipped: "gateway_unavailable" };
    const database = await getDb();
    if (!database) return { sent: 0, failed: 0, skipped: "database_unavailable" };
    const [recentRun] = await database.select({ count: sql<number>`count(*)` })
      .from(paymentRecoveryNotifications)
      .where(sql`${paymentRecoveryNotifications.sentAt} >= DATE_SUB(NOW(), INTERVAL 65 MINUTE)`);
    if (Number(recentRun?.count || 0) > 0) return { sent: 0, failed: 0, skipped: "rate_limit_window" };
    const customers = (await getRecoveryCandidates()).slice(0, 150);
    let sent = 0;
    let failed = 0;
    for (const customer of customers) {
      try {
        const accepted = await sendPaymentRecoveryEmail(customer.email!, customer.name || "there", customer.purpose);
        if (!accepted) { failed += 1; continue; }
        await database.insert(paymentRecoveryNotifications).values({
          userId: customer.userId,
          lastAttemptReference: customer.reference,
          purpose: customer.purpose,
        });
        sent += 1;
      } catch (error) {
        failed += 1;
        console.error(`[PaymentRecovery] Could not notify user ${customer.userId}:`, error);
      }
    }
    console.log(`[PaymentRecovery] Accepted: ${sent}; failed: ${failed}`);
    return { sent, failed, skipped: null };
  } finally {
    recoveryRunning = false;
  }
}
