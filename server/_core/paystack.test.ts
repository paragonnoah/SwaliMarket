import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "crypto";
import { initializeCheckout, isValidWebhookSignature, verifyTransaction } from "./paystack";

const originalSecret = process.env.PAYSTACK_SECRET_KEY;
const originalWebhook = process.env.PAYSTACK_WEBHOOK_SECRET;
const originalEnabled = process.env.PAYSTACK_ENABLED;

afterEach(() => {
  if (originalSecret === undefined) delete process.env.PAYSTACK_SECRET_KEY;
  else process.env.PAYSTACK_SECRET_KEY = originalSecret;
  if (originalWebhook === undefined) delete process.env.PAYSTACK_WEBHOOK_SECRET;
  else process.env.PAYSTACK_WEBHOOK_SECRET = originalWebhook;
  if (originalEnabled === undefined) delete process.env.PAYSTACK_ENABLED;
  else process.env.PAYSTACK_ENABLED = originalEnabled;
});

describe("Paystack webhook signature verification", () => {
  it("accepts current timestamped signing-secret signatures and enforces freshness", () => {
    process.env.PAYSTACK_WEBHOOK_SECRET = "whsec_test_secret";
    const body = Buffer.from('{"event":"charge.success"}');
    const now = 1_800_000_000;
    const digest = createHmac("sha512", process.env.PAYSTACK_WEBHOOK_SECRET).update(`${now}.`).update(body).digest("hex");
    const header = `t=${now},v1=whk_test:${digest}`;
    expect(isValidWebhookSignature(body, { paystackSignature: header }, now)).toBe(true);
    expect(isValidWebhookSignature(body, { paystackSignature: header }, now + 301)).toBe(false);
    expect(isValidWebhookSignature(Buffer.from("tampered"), { paystackSignature: header }, now)).toBe(false);
  });

  it("accepts the legacy HMAC signature only with the API secret key", () => {
    delete process.env.PAYSTACK_WEBHOOK_SECRET;
    process.env.PAYSTACK_SECRET_KEY = "sk_test_secret";
    process.env.PAYSTACK_ENABLED = "true";
    const body = Buffer.from('{"event":"charge.success"}');
    const digest = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY).update(body).digest("hex");
    expect(isValidWebhookSignature(body, { legacySignature: digest })).toBe(true);
    expect(isValidWebhookSignature(body, { legacySignature: "bad" })).toBe(false);
  });

  it("initializes hosted checkout in KES cents and verifies amount and currency", async () => {
    process.env.PAYSTACK_SECRET_KEY = "sk_test_secret";
    process.env.PAYSTACK_ENABLED = "true";
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: true, data: { authorization_url: "https://checkout.paystack.com/test", reference: "LM-REF" } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: true, data: { reference: "LM-REF", status: "success", amount: 13000, currency: "KES" } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: true, data: { reference: "LM-REF", status: "success", amount: 12999, currency: "KES" } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const checkout = await initializeCheckout({ reference: "LM-REF", email: "qa@example.com", amountMinor: 13000, currency: "KES", callbackUrl: "https://linguamarket.org/return", description: "Activation" });
    expect(checkout).toEqual({ url: "https://checkout.paystack.com/test", reference: "LM-REF" });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({ amount: 13000, currency: "KES", reference: "LM-REF" });
    expect((await verifyTransaction("LM-REF", { amountMinor: 13000, currency: "KES" })).paid).toBe(true);
    expect((await verifyTransaction("LM-REF", { amountMinor: 13000, currency: "KES" })).paid).toBe(false);
    vi.unstubAllGlobals();
  });
});
