import { describe, expect, it } from "vitest";
import { getProActivationFeeKes, getProActivationFeeUsd, getProPricingRegion } from "./proPricing";

describe("Pro activation pricing by registration country", () => {
  it.each([["Kenya", 1], ["South Africa", 1], ["United States", 10], ["Canada", 10], ["United Kingdom", 10], ["France", 10], ["Australia", 10], ["Brazil", 2], ["India", 2], ["China", 2]])("charges $%s country at expected fee %s", (country, fee) => {
    expect(getProActivationFeeUsd(country as string)).toBe(fee);
  });
  it("provides the expected region and KES checkout equivalent", () => {
    expect(getProPricingRegion("Brazil")).toBe("South America");
    expect(getProActivationFeeKes("United States")).toBe(1300);
    expect(getProActivationFeeKes("India")).toBe(260);
  });
  it("preserves the historical Africa rate when an old profile has no country", () => {
    expect(getProActivationFeeUsd()).toBe(1);
  });
});
