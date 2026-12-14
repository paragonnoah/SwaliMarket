/**
 * IntaSend Payment Integration
 * Docs: https://developers.intasend.com
 * Uses the Checkout Link API (hosted redirect page) — supports Card, M-Pesa,
 * Google Pay, Apple Pay and other channels IntaSend enables for the account.
 *
 * Auth model: checkout creation and status checks are both authenticated with
 * the PUBLIC key only (IntaSend's checkout/details endpoint accepts the
 * checkout's own `signature`, returned at creation time, as proof of
 * ownership — no secret key round-trip needed). The secret key is kept for
 * any future server-to-server calls (e.g. refunds) but isn't used below.
 */

const INTASEND_PUBLIC_KEY = process.env.INTASEND_PUBLIC_KEY || "";
const INTASEND_TEST_MODE = process.env.INTASEND_TEST_MODE === "true";
const BASE = INTASEND_TEST_MODE ? "https://sandbox.intasend.com" : "https://payment.intasend.com";

function headers() {
  return {
    "Content-Type": "application/json",
    INTASEND_PUBLIC_API_KEY: INTASEND_PUBLIC_KEY,
  };
}

// IntaSend api_ref: alphanumeric + "-_:" only, max 140 chars
export function generateReference(prefix = "LM"): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${Date.now()}-${rand}`;
}

export async function initializeCheckout(params: {
  email: string;
  amount: number;    // actual amount in `currency` — NOT cents/subunits
  reference: string; // becomes api_ref
  currency?: string; // KES, GHS, NGN, UGX, TZS, XAF, XOF — defaults KES
  redirectUrl?: string;
  phone?: string;
}): Promise<{
  success: boolean;
  url?: string;
  checkoutId?: string;
  signature?: string;
  error?: string;
}> {
  if (!INTASEND_PUBLIC_KEY) {
    console.warn("[IntaSend] No public key — running in simulation mode");
    return { success: true, url: "#", checkoutId: `sim_${Date.now()}`, signature: "sim" };
  }

  try {
    const res = await fetch(`${BASE}/api/v1/checkout/`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        public_key: INTASEND_PUBLIC_KEY,
        amount: params.amount,
        currency: params.currency || "KES",
        email: params.email,
        phone_number: params.phone,
        api_ref: params.reference,
        redirect_url: params.redirectUrl,
      }),
    });

    const data = await res.json() as any;

    if (res.ok && data.url && data.id) {
      return { success: true, url: data.url, checkoutId: data.id, signature: data.signature };
    }
    console.error("[IntaSend] Checkout init failed:", data);
    return { success: false, error: data?.detail || data?.message || "Checkout initialization failed" };
  } catch (err: any) {
    console.error("[IntaSend] Checkout init error:", err);
    return { success: false, error: err.message };
  }
}

export async function checkCheckoutStatus(checkoutId: string, signature: string): Promise<{
  success: boolean;
  paid?: boolean;
  amount?: number;
  currency?: string;
  apiRef?: string;
  state?: string;
  error?: string;
}> {
  if (!INTASEND_PUBLIC_KEY) {
    return { success: true, paid: true, amount: 0, currency: "KES" };
  }

  try {
    const res = await fetch(`${BASE}/api/v1/checkout/details/`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ checkout_id: checkoutId, signature }),
    });

    const data = await res.json() as any;

    if (res.ok) {
      return {
        success: true,
        paid: !!data.paid,
        amount: Number(data.amount),
        currency: data.currency,
        apiRef: data.api_ref,
        state: String(data.state || data.status || ""),
      };
    }
    console.error("[IntaSend] Status check failed:", data);
    return { success: false, error: data?.detail || "Status check failed" };
  } catch (err: any) {
    console.error("[IntaSend] Status check error:", err);
    return { success: false, error: err.message };
  }
}

// IntaSend webhooks include a "challenge" field set to whatever string you
// configured in the dashboard (Integrations → Webhooks) — comparing it here
// confirms the request actually came from IntaSend.
export function isValidWebhookChallenge(challenge: string | undefined): boolean {
  const expected = process.env.INTASEND_WEBHOOK_CHALLENGE || "";
  return !!expected && challenge === expected;
}
