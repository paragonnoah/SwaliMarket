import { z } from "zod";
import { notifyOwner } from "./notification";
import { adminProcedure, publicProcedure, router } from "./trpc";
import { getExchangeRates } from "./currency";
import { invokeLLM } from "./llm";

const uiTranslationCache = new Map<string, string>();
const UI_LOCALES = ["sw", "fr", "es", "de", "ar", "hi", "zh-CN"] as const;
const UI_GLOSSARY: Record<string,string> = {
  sw: "Wallet=Pochi; Payout=Malipo; Referral=Rufaa; Verification=Uthibitishaji; Session Job=Kazi ya Kipindi; Basic account=Akaunti ya Msingi; Pro account=Akaunti ya Pro; facilitation fee=ada ya uwezeshaji",
  hi: "Wallet=वॉलेट; Payout=भुगतान; Referral=रेफ़रल; Verification=सत्यापन; Session Job=सत्र कार्य; Basic account=बेसिक खाता; Pro account=प्रो खाता",
  "zh-CN": "Wallet=钱包; Payout=提现; Referral=推荐; Verification=验证; Session Job=课程工作; Basic account=基础账户; Pro account=专业账户",
};

export const systemRouter = router({
  currencyRates: publicProcedure.query(async () => ({
    base: "USD" as const,
    rates: await getExchangeRates(),
    fetchedAt: new Date().toISOString(),
  })),

  translateUi: publicProcedure.input(z.object({
    locale: z.enum(UI_LOCALES),
    texts: z.array(z.string().trim().min(1).max(350)).min(1).max(60),
  })).mutation(async ({ input }) => {
    const result: Record<string,string> = {};
    const missing = input.texts.filter(text => {
      const cached = uiTranslationCache.get(`${input.locale}:${text}`);
      if (cached) result[text] = cached;
      return !cached;
    });
    if (missing.length) {
      const protectedParts = missing.map(text => {
        const values: string[] = [];
        const masked = text.replace(/“[^”]*”|\"[^\"]*\"|'[^']*'/g, value => {
          values.push(value);
          return `[[PROTECTED_${values.length - 1}]]`;
        });
        return { masked, values };
      });
      const request = (model: string) => invokeLLM({
          model,
          messages: [
            { role: "system", content: `Translate LinguaMarket interface and job-listing text into locale ${input.locale}. Keep LinguaMarket, personal names, email addresses, URLs, IDs, currency codes, numeric amounts, and tokens like [[PROTECTED_0]] exactly unchanged. Translate every other human-readable word naturally. Use this approved terminology consistently: ${UI_GLOSSARY[input.locale] || "Keep Basic and Pro as product tier names"}. Return one translation for every input in the same order.` },
            { role: "user", content: JSON.stringify({ texts: protectedParts.map(item => item.masked) }) },
          ],
          maxTokens: 4096,
          responseFormat: { type: "json_schema", json_schema: { name: "ui_translations", strict: true, schema: { type: "object", additionalProperties: false, properties: { translations: { type: "array", items: { type: "string" } } }, required: ["translations"] } } },
        });
      let response;
      const models = ["gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-flash-latest"];
      for (let attempt = 0; attempt < models.length; attempt++) {
        try { response = await request(models[attempt]); break; }
        catch (error) {
          if (attempt === models.length - 1 || !String(error).match(/503|404/)) throw error;
          await new Promise(resolve => setTimeout(resolve, 750 * (attempt + 1)));
        }
      }
      if (!response) throw new Error("Translation service temporarily unavailable");
      const parsed = JSON.parse(String(response.choices[0]?.message.content || "{}"));
      const translations = Array.isArray(parsed.translations) ? parsed.translations : [];
      missing.forEach((text, index) => {
        let translated = typeof translations[index] === "string" ? translations[index] : text;
        protectedParts[index].values.forEach((value, protectedIndex) => {
          translated = translated.replace(`[[PROTECTED_${protectedIndex}]]`, value);
        });
        uiTranslationCache.set(`${input.locale}:${text}`, translated);
        result[text] = translated;
      });
      if (uiTranslationCache.size > 10000) uiTranslationCache.clear();
    }
    return { translations: input.texts.map(text => result[text] || text) };
  }),

  health: publicProcedure
    .input(
      z.object({
        timestamp: z.number().min(0, "timestamp cannot be negative"),
      })
    )
    .query(() => ({
      ok: true,
    })),

  notifyOwner: adminProcedure
    .input(
      z.object({
        title: z.string().min(1, "title is required"),
        content: z.string().min(1, "content is required"),
      })
    )
    .mutation(async ({ input }) => {
      const delivered = await notifyOwner(input);
      return {
        success: delivered,
      } as const;
    }),
});
