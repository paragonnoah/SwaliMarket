export type Rates = Record<string, number>;

interface Cache { rates: Rates; fetchedAt: number; }
let _cache: Cache | null = null;
const TTL = 6 * 60 * 60 * 1000; // 6 hours

const FALLBACK: Rates = {
  USD: 1, KES: 130, EUR: 0.92, GBP: 0.79,
  NGN: 1600, TZS: 2700, UGX: 3750, ZAR: 18.5,
  CAD: 1.36, AUD: 1.54, INR: 83.5, ZMW: 27,
};

export async function getExchangeRates(): Promise<Rates> {
  if (_cache && Date.now() - _cache.fetchedAt < TTL) return _cache.rates;
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(8000) });
    const data = await res.json() as any;
    if (data?.rates && typeof data.rates === "object") {
      _cache = { rates: { ...data.rates, USD: 1 }, fetchedAt: Date.now() };
      console.error(`[Currency] Rates refreshed. USD/KES=${data.rates.KES?.toFixed(2)}`);
      return _cache.rates;
    }
  } catch (err: any) {
    console.error("[Currency] Rate fetch failed, using fallback:", err?.message);
  }
  return FALLBACK;
}

export function toUSD(amount: number, currency: string, rates: Rates): number {
  const c = (currency || "USD").toUpperCase();
  if (c === "USD") return amount;
  const rate = rates[c];
  if (!rate || rate === 0) return amount;
  return amount / rate;
}
