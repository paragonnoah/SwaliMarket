import { createHmac, timingSafeEqual } from "crypto";

const API_BASE = "https://api.paystack.co";

function getSecretKey() {
  return process.env.PAYSTACK_SECRET_KEY || "";
}

export function isConfigured() {
  return process.env.PAYSTACK_ENABLED === "true" && Boolean(getSecretKey());
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const secret = getSecretKey();
  if (!isConfigured() || !secret) throw new Error("Paystack is not enabled. Configure rotated credentials and set PAYSTACK_ENABLED=true in the server environment.");
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secret}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  const payload = await response.json() as any;
  if (!response.ok || payload?.status !== true) {
    throw new Error(payload?.message || `Paystack request failed (${response.status})`);
  }
  return payload.data as T;
}

export async function initializeCheckout(params: {
  reference: string;
  email: string;
  amountMinor: number;
  currency: string;
  callbackUrl: string;
  description: string;
  metadata?: Record<string, string | number>;
}) {
  const data = await request<{ authorization_url: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: params.email,
      amount: params.amountMinor,
      currency: params.currency,
      reference: params.reference,
      callback_url: params.callbackUrl,
      metadata: { ...params.metadata, description: params.description },
    }),
  });
  if (!data.authorization_url || data.reference !== params.reference) {
    throw new Error("Paystack did not return a valid checkout URL and reference");
  }
  return { url: data.authorization_url, reference: data.reference };
}

export async function verifyTransaction(reference: string, expected?: { amountMinor: number; currency: string }) {
  const data = await request<{
    reference: string;
    status: string;
    amount: number;
    currency: string;
    gateway_response?: string;
  }>(`/transaction/verify/${encodeURIComponent(reference)}`);
  const amountMatches = !expected || Number(data.amount) === expected.amountMinor;
  const currencyMatches = !expected || String(data.currency).toUpperCase() === expected.currency.toUpperCase();
  return {
    paid: data.status === "success" && data.reference === reference && amountMatches && currencyMatches,
    status: data.status,
    amountMinor: Number(data.amount),
    currency: String(data.currency || "").toUpperCase(),
    reference: data.reference,
  };
}

function constantTimeHexEqual(expectedHex: string, providedHex: string) {
  if (!/^[0-9a-f]{128}$/i.test(expectedHex) || !/^[0-9a-f]{128}$/i.test(providedHex)) return false;
  return timingSafeEqual(Buffer.from(expectedHex, "hex"), Buffer.from(providedHex, "hex"));
}

/** Validate current timestamped Paystack-Signature and legacy x-paystack-signature. */
export function isValidWebhookSignature(rawBody: Buffer, headers: {
  paystackSignature?: string;
  legacySignature?: string;
}, nowSeconds = Math.floor(Date.now() / 1000)) {
  const webhookSecret = process.env.PAYSTACK_WEBHOOK_SECRET || "";
  const secretKey = getSecretKey();
  const timestamped = headers.paystackSignature;
  if (webhookSecret && timestamped) {
    let timestamp: number | undefined;
    const signatures: string[] = [];
    for (const part of timestamped.split(",")) {
      const separator = part.indexOf("=");
      if (separator < 0) continue;
      const key = part.slice(0, separator).trim();
      const value = part.slice(separator + 1).trim();
      if (key === "t") {
        if (timestamp !== undefined || !/^\d+$/.test(value)) return false;
        timestamp = Number(value);
      } else if (key === "v1") {
        const colon = value.indexOf(":");
        if (colon >= 0) signatures.push(value.slice(colon + 1));
      }
    }
    if (timestamp === undefined || Math.abs(nowSeconds - timestamp) > 300 || signatures.length === 0) return false;
    const expected = createHmac("sha512", webhookSecret).update(`${timestamp}.`).update(rawBody).digest("hex");
    return signatures.some(signature => constantTimeHexEqual(expected, signature));
  }

  // Paystack's legacy header is HMAC-SHA512(raw body, secret API key).
  if (!secretKey || !headers.legacySignature) return false;
  const expected = createHmac("sha512", secretKey).update(rawBody).digest("hex");
  return constantTimeHexEqual(expected, headers.legacySignature);
}
