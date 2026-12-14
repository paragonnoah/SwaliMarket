import { describe, expect, it } from "vitest";
import { translateFormText } from "../client/src/contexts/LocalizationContext";

describe("localized form text", () => {
  it("translates search placeholders without waiting for the AI service", () => {
    expect(translateFormText("Search jobs, languages, countries, or words…", "sw")).toBe("Tafuta kazi, lugha, nchi au maneno…");
    expect(translateFormText("Search languages…", "hi")).toBe("भाषाएँ खोजें…");
  });

  it("keeps the requested language name inside dynamic translation prompts", () => {
    expect(translateFormText("Type the Kalenjin translation", "sw")).toBe("Andika tafsiri ya Kalenjin");
    expect(translateFormText("Enter the Luo translation", "zh-CN")).toBe("输入Luo翻译");
  });
});
