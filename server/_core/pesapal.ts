/** PesaPal API 3.0 hosted-checkout integration. */
const CONSUMER_KEY = process.env.PESAPAL_CONSUMER_KEY || "";
const CONSUMER_SECRET = process.env.PESAPAL_CONSUMER_SECRET || "";
const IPN_ID = process.env.PESAPAL_IPN_ID || "";
const SANDBOX = process.env.PESAPAL_ENV !== "live";
const BASE = SANDBOX
  ? "https://cybqa.pesapal.com/pesapalv3"
  : "https://pay.pesapal.com/v3";

function configured() {
  return Boolean(CONSUMER_KEY && CONSUMER_SECRET && IPN_ID);
}

async function token(): Promise<string> {
  if (!configured()) throw new Error("PesaPal is not configured yet. Add the merchant consumer key, secret, and IPN ID.");
  const response = await fetch(`${BASE}/api/Auth/RequestToken`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ consumer_key: CONSUMER_KEY, consumer_secret: CONSUMER_SECRET }),
  });
  const data = await response.json() as any;
  if (!response.ok || !data.token) throw new Error(data?.error?.message || data?.message || "PesaPal authentication failed");
  return data.token;
}

export async function checkGatewayHealth() {
  try {
    await token();
    return { available: true as const, environment: SANDBOX ? "sandbox" : "live" };
  } catch (error) {
    return { available: false as const, environment: SANDBOX ? "sandbox" : "live", error: error instanceof Error ? error.message : "PesaPal authentication failed" };
  }
}

export function generateReference(prefix = "LM") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export async function initializeCheckout(params: {
  reference: string; amount: number; currency: string; description: string;
  callbackUrl: string; cancellationUrl?: string; email: string; phone?: string;
  firstName?: string; lastName?: string;
}) {
  const accessToken = await token();
  const response = await fetch(`${BASE}/api/Transactions/SubmitOrderRequest`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({
      id: params.reference,
      currency: params.currency,
      amount: params.amount,
      description: params.description.slice(0, 100),
      callback_url: params.callbackUrl,
      cancellation_url: params.cancellationUrl,
      redirect_mode: "TOP_WINDOW",
      notification_id: IPN_ID,
      billing_address: {
        email_address: params.email,
        phone_number: params.phone || "",
        country_code: "KE",
        first_name: params.firstName || "LinguaMarket",
        middle_name: "",
        last_name: params.lastName || "Customer",
        line_1: "",
        line_2: "",
        city: "",
        state: "",
        postal_code: "",
        zip_code: "",
      },
    }),
  });
  const data = await response.json() as any;
  if (!response.ok || !data.redirect_url || !data.order_tracking_id) {
    throw new Error(data?.error?.message || data?.message || "PesaPal checkout initialization failed");
  }
  return { url: data.redirect_url as string, trackingId: data.order_tracking_id as string };
}

export async function getTransactionStatus(trackingId: string) {
  const accessToken = await token();
  const response = await fetch(`${BASE}/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(trackingId)}`, {
    headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
  });
  const data = await response.json() as any;
  if (!response.ok) throw new Error(data?.error?.message || data?.message || "Could not verify PesaPal payment");
  return {
    paid: Number(data.status_code) === 1 || String(data.payment_status_description).toUpperCase() === "COMPLETED",
    status: String(data.payment_status_description || "UNKNOWN"),
    amount: Number(data.amount),
    currency: data.currency,
    merchantReference: data.merchant_reference,
    confirmationCode: data.confirmation_code,
  };
}
