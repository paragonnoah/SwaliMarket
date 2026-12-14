/**
 * Safaricom M-Pesa Daraja API Integration
 * Docs: https://developer.safaricom.co.ke/docs
 */

const DARAJA_BASE = process.env.MPESA_ENV === "production"
  ? "https://api.safaricom.co.ke"
  : "https://sandbox.safaricom.co.ke";

const CONSUMER_KEY       = process.env.MPESA_CONSUMER_KEY       || "";
const CONSUMER_SECRET    = process.env.MPESA_CONSUMER_SECRET    || "";
// SHORTCODE = your Daraja Store Number (used for password generation + BusinessShortCode)
const SHORTCODE          = process.env.MPESA_SHORTCODE          || "174379"; // sandbox default
// TILL_NUMBER = Buy Goods Till 6281840 (goes in PartyB)
const TILL_NUMBER        = process.env.MPESA_TILL_NUMBER        || SHORTCODE;
// TRANSACTION_TYPE: "CustomerBuyGoodsOnline" for Till, "CustomerPayBillOnline" for Paybill
const TRANSACTION_TYPE   = process.env.MPESA_TRANSACTION_TYPE   || "CustomerBuyGoodsOnline";
const PASSKEY            = process.env.MPESA_PASSKEY            || "bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919";
const CALLBACK_URL       = process.env.MPESA_CALLBACK_URL       || "http://localhost:3000/api/mpesa/callback";

// ── OAuth Token ───────────────────────────────────────────────
async function getAccessToken(): Promise<string> {
  if (!CONSUMER_KEY || !CONSUMER_SECRET) {
    console.warn("[M-Pesa] No credentials set — using sandbox simulation");
    return "sandbox_token";
  }

  const credentials = Buffer.from(`${CONSUMER_KEY}:${CONSUMER_SECRET}`).toString("base64");
  const res = await fetch(`${DARAJA_BASE}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${credentials}` },
  });

  if (!res.ok) throw new Error(`M-Pesa auth failed: ${res.status}`);
  const data = await res.json() as any;
  return data.access_token;
}

// ── Generate password (base64 of shortcode + passkey + timestamp) ──
function generatePassword(timestamp: string): string {
  return Buffer.from(`${SHORTCODE}${PASSKEY}${timestamp}`).toString("base64");
}

function getTimestamp(): string {
  return new Date().toISOString().replace(/[-T:.Z]/g, "").slice(0, 14);
}

// ── STK Push (Customer payment prompt) ───────────────────────
export async function initiateStkPush(params: {
  phone: string;       // 254XXXXXXXXX format
  amount: number;      // in KES
  accountRef: string;  // e.g. "SWALI100" or session ID
  description: string;
}): Promise<{ success: boolean; checkoutRequestId?: string; error?: string }> {
  try {
    // In dev/sandbox with no credentials, simulate
    if (!CONSUMER_KEY) {
      console.log(`[M-Pesa] SIMULATED STK Push to ${params.phone} for KES ${params.amount}`);
      return {
        success: true,
        checkoutRequestId: `ws_CO_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      };
    }

    const token = await getAccessToken();
    const timestamp = getTimestamp();
    const password = generatePassword(timestamp);

    const body = {
      BusinessShortCode: SHORTCODE,   // Store Number for password + header
      Password: password,
      Timestamp: timestamp,
      TransactionType: TRANSACTION_TYPE, // CustomerBuyGoodsOnline for Till
      Amount: Math.ceil(params.amount),
      PartyA: params.phone,
      PartyB: TILL_NUMBER,            // Till number 6281840
      PhoneNumber: params.phone,
      CallBackURL: CALLBACK_URL,
      AccountReference: params.accountRef,
      TransactionDesc: params.description,
    };

    const res = await fetch(`${DARAJA_BASE}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json() as any;

    if (data.ResponseCode === "0") {
      return { success: true, checkoutRequestId: data.CheckoutRequestID };
    } else {
      return { success: false, error: data.errorMessage || data.ResponseDescription };
    }
  } catch (err: any) {
    console.error("[M-Pesa] STK Push error:", err);
    return { success: false, error: err.message };
  }
}

// ── STK Push Query (check payment status) ────────────────────
export async function queryStkPush(checkoutRequestId: string): Promise<{
  status: "pending" | "success" | "failed";
  resultCode?: string;
  resultDesc?: string;
}> {
  try {
    if (!CONSUMER_KEY) {
      return { status: "success" }; // Simulate in dev
    }

    const token = await getAccessToken();
    const timestamp = getTimestamp();
    const password = generatePassword(timestamp);

    const res = await fetch(`${DARAJA_BASE}/mpesa/stkpushquery/v1/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: SHORTCODE, // Store Number
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
    });

    const data = await res.json() as any;

    if (data.ResultCode === "0") return { status: "success" };
    if (data.ResultCode === "1032") return { status: "pending" }; // Cancelled by user
    return { status: "failed", resultCode: data.ResultCode, resultDesc: data.ResultDesc };
  } catch (err: any) {
    return { status: "failed", resultDesc: err.message };
  }
}

// ── B2C (Business to Customer — for payouts) ─────────────────
export async function sendB2CPayout(params: {
  phone: string;       // 254XXXXXXXXX
  amount: number;      // USD → converted to KES
  remarks: string;
  occasion?: string;
}): Promise<{ success: boolean; conversationId?: string; error?: string }> {
  try {
    if (!CONSUMER_KEY) {
      console.log(`[M-Pesa] SIMULATED B2C Payout to ${params.phone}: KES ${params.amount}`);
      return {
        success: true,
        conversationId: `B2C_${Date.now()}`,
      };
    }

    const token = await getAccessToken();

    const res = await fetch(`${DARAJA_BASE}/mpesa/b2c/v3/paymentrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        OriginatorConversationID: `lm_payout_${Date.now()}`,
        InitiatorName: process.env.MPESA_INITIATOR_NAME || "testapi",
        SecurityCredential: process.env.MPESA_SECURITY_CREDENTIAL || "",
        CommandID: "BusinessPayment",
        Amount: Math.ceil(params.amount),
        PartyA: SHORTCODE,
        PartyB: params.phone,
        Remarks: params.remarks,
        QueueTimeOutURL: `${CALLBACK_URL}/timeout`,
        ResultURL: `${CALLBACK_URL}/result`,
        Occasion: params.occasion || "",
      }),
    });

    const data = await res.json() as any;

    if (data.ResponseCode === "0") {
      return { success: true, conversationId: data.ConversationID };
    }
    return { success: false, error: data.errorMessage || data.ResponseDescription };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// ── Normalize phone number ────────────────────────────────────
export function normalizeMpesaPhone(phone: string): string {
  let p = phone.replace(/\s+/g, "").replace(/[-()]/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  if (p.startsWith("0")) p = "254" + p.slice(1);
  if (!p.startsWith("254")) p = "254" + p;
  return p;
}
