/**
 * PayPal Orders API Integration
 * Docs: https://developer.paypal.com/docs/api/orders/v2/
 */

const PAYPAL_MODE   = process.env.PAYPAL_MODE || "sandbox";
const CLIENT_ID     = process.env.PAYPAL_CLIENT_ID || "";
const CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET || "";

const BASE_URL = PAYPAL_MODE === "live"
  ? "https://api-m.paypal.com"
  : "https://api-m.sandbox.paypal.com";

// ── OAuth Token ───────────────────────────────────────────────
let cachedToken: { token: string; expires: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expires) return cachedToken.token;

  if (!CLIENT_ID || !CLIENT_SECRET) {
    console.warn("[PayPal] No credentials — using simulation mode");
    return "sandbox_token";
  }

  const credentials = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64");
  const res = await fetch(`${BASE_URL}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) throw new Error(`PayPal auth failed: ${res.status}`);
  const data = await res.json() as any;

  cachedToken = {
    token: data.access_token,
    expires: Date.now() + (data.expires_in - 60) * 1000,
  };
  return cachedToken.token;
}

// ── Create Order ──────────────────────────────────────────────
export async function createPayPalOrder(params: {
  amount: number;   // USD
  currency?: string;
  description: string;
  sessionId: number;
}): Promise<{ success: boolean; orderId?: string; approveUrl?: string; error?: string }> {
  try {
    if (!CLIENT_ID) {
      // Simulate in dev
      const fakeOrderId = `FAKE_ORDER_${Date.now()}`;
      console.log(`[PayPal] SIMULATED order created: ${fakeOrderId} for $${params.amount}`);
      return {
        success: true,
        orderId: fakeOrderId,
        approveUrl: `http://localhost:3000/book-session/confirm?token=${fakeOrderId}`,
      };
    }

    const token = await getAccessToken();
    const currency = params.currency || "USD";

    const res = await fetch(`${BASE_URL}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "PayPal-Request-Id": `lm_${params.sessionId}_${Date.now()}`,
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{
          reference_id: `session_${params.sessionId}`,
          description: params.description,
          amount: {
            currency_code: currency,
            value: params.amount.toFixed(2),
          },
        }],
        application_context: {
          brand_name: "LinguaMarket",
          landing_page: "NO_PREFERENCE",
          user_action: "PAY_NOW",
          return_url: `${process.env.APP_URL || "http://localhost:3000"}/book-session/confirm`,
          cancel_url: `${process.env.APP_URL || "http://localhost:3000"}/book-session/cancel`,
        },
      }),
    });

    const data = await res.json() as any;

    if (res.ok && data.id) {
      const approveUrl = data.links?.find((l: any) => l.rel === "approve")?.href;
      return { success: true, orderId: data.id, approveUrl };
    }

    return { success: false, error: data.message || "Order creation failed" };
  } catch (err: any) {
    console.error("[PayPal] createOrder error:", err);
    return { success: false, error: err.message };
  }
}

// ── Capture Order (after user approves) ──────────────────────
export async function capturePayPalOrder(orderId: string): Promise<{
  success: boolean;
  captureId?: string;
  status?: string;
  amount?: string;
  error?: string;
}> {
  try {
    if (!CLIENT_ID || orderId.startsWith("FAKE_")) {
      console.log(`[PayPal] SIMULATED capture for order: ${orderId}`);
      return {
        success: true,
        captureId: `CAPTURE_${Date.now()}`,
        status: "COMPLETED",
        amount: "20.00",
      };
    }

    const token = await getAccessToken();

    const res = await fetch(`${BASE_URL}/v2/checkout/orders/${orderId}/capture`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    const data = await res.json() as any;

    if (res.ok && data.status === "COMPLETED") {
      const capture = data.purchase_units?.[0]?.payments?.captures?.[0];
      return {
        success: true,
        captureId: capture?.id,
        status: data.status,
        amount: capture?.amount?.value,
      };
    }

    return { success: false, error: data.message || `Status: ${data.status}` };
  } catch (err: any) {
    console.error("[PayPal] captureOrder error:", err);
    return { success: false, error: err.message };
  }
}

// ── Verify Order Status ───────────────────────────────────────
export async function getPayPalOrderStatus(orderId: string): Promise<{
  status: "CREATED" | "SAVED" | "APPROVED" | "COMPLETED" | "VOIDED" | "UNKNOWN";
}> {
  try {
    if (!CLIENT_ID || orderId.startsWith("FAKE_")) return { status: "COMPLETED" };

    const token = await getAccessToken();
    const res = await fetch(`${BASE_URL}/v2/checkout/orders/${orderId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json() as any;
    return { status: data.status || "UNKNOWN" };
  } catch {
    return { status: "UNKNOWN" };
  }
}
