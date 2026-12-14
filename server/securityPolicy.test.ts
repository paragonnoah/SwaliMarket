import { describe, expect, it } from "vitest";
import { canAccessSession, canCompleteSession, canReviewSession, passesPayoutAccountGate } from "./securityPolicy";

const session = { tutorId: 10, learnerId: 20, status: "confirmed" };

describe("critical authorization policies", () => {
  it("does not expose sessions to unrelated users", () => {
    expect(canAccessSession({ id: 30, role: "user" }, session)).toBe(false);
    expect(canAccessSession({ id: 30, role: "admin" }, session)).toBe(true);
  });

  it("only allows the learner to review the actual tutor after completion", () => {
    expect(canReviewSession(20, 10, { ...session, status: "completed" })).toBe(true);
    expect(canReviewSession(30, 10, { ...session, status: "completed" })).toBe(false);
    expect(canReviewSession(20, 99, { ...session, status: "completed" })).toBe(false);
    expect(canReviewSession(20, 10, session)).toBe(false);
  });

  it("only allows the assigned tutor to complete a confirmed, ended session", () => {
    expect(canCompleteSession(10, session, 2_000, new Date(1_000))).toBe(true);
    expect(canCompleteSession(20, session, 2_000, new Date(1_000))).toBe(false);
    expect(canCompleteSession(10, session, 500, new Date(1_000))).toBe(false);
    expect(canCompleteSession(10, { ...session, status: "completed" }, 2_000, new Date(1_000))).toBe(false);
  });

  it("allows payout eligibility through Pro status or the Basic $50 minimum", () => {
    expect(passesPayoutAccountGate("pro", 1)).toBe(true);
    expect(passesPayoutAccountGate("basic", 49.99)).toBe(false);
    expect(passesPayoutAccountGate("basic", 50)).toBe(true);
    expect(passesPayoutAccountGate("basic", 100)).toBe(true);
  });
});
