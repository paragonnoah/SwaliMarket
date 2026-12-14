import { describe, expect, it } from "vitest";
import { calculateSessionPayment, extractInsertId, isWithinTutorAvailability, validateBookingStart, validatePesapalResult } from "./sessionBooking";
import { shuffleCopy } from "../client/src/lib/shuffle";

describe("session booking safeguards", () => {
  it("extracts the MySQL insertId from Drizzle's result tuple", () => {
    expect(extractInsertId([{ insertId: 417 }, []])).toBe(417);
  });

  it("never substitutes another session when insertId is absent", () => {
    expect(() => extractInsertId([{}, []])).toThrow("valid session ID");
    expect(() => extractInsertId({ insertId: 0 })).toThrow("valid session ID");
  });

  it("calculates the persisted payment from server-owned rate and duration", () => {
    expect(calculateSessionPayment(90, 20)).toEqual({
      tutorAmount: 30,
      platformFee: 6,
      learnerTotal: 36,
    });
  });

  it("rejects past and unreasonably distant booking dates", () => {
    const now = new Date("2026-09-14T12:00:00Z");
    expect(() => validateBookingStart(new Date("2026-09-14T11:00:00Z"), now)).toThrow("future");
    expect(() => validateBookingStart(new Date("2028-01-01T00:00:00Z"), now)).toThrow("one year");
    expect(() => validateBookingStart(new Date("2026-09-15T12:00:00Z"), now)).not.toThrow();
  });

  it("requires the entire session to fit inside one active availability slot", () => {
    const monday = new Date("2026-09-14T06:00:00Z"); // 09:00 in Nairobi
    const slots = [{ dayOfWeek: 1, startTime: "08:00", endTime: "10:00", isActive: true }];
    expect(isWithinTutorAvailability(monday, new Date("2026-09-14T07:00:00Z"), slots, "Africa/Nairobi")).toBe(true);
    expect(isWithinTutorAvailability(new Date("2026-09-14T04:59:00Z"), monday, slots, "Africa/Nairobi")).toBe(false);
    expect(isWithinTutorAvailability(monday, new Date("2026-09-14T07:01:00Z"), slots, "Africa/Nairobi")).toBe(false);
    expect(isWithinTutorAvailability(monday, new Date("2026-09-14T06:30:00Z"), [{ ...slots[0], isActive: false }], "Africa/Nairobi")).toBe(false);
  });

  it("rejects sessions that cross into another local calendar day", () => {
    const slots = [{ dayOfWeek: 1, startTime: "00:00", endTime: "23:59", isActive: true }];
    expect(isWithinTutorAvailability(new Date("2026-09-14T20:30:00Z"), new Date("2026-09-14T21:30:00Z"), slots, "Africa/Nairobi")).toBe(false);
  });

  it("uses the tutor timezone and handles a daylight-saving transition", () => {
    const sundaySlot = [{ dayOfWeek: 0, startTime: "01:00", endTime: "04:00", isActive: true }];
    // New York jumps from 01:59 to 03:00 on this date. Both instants remain in the slot.
    expect(isWithinTutorAvailability(new Date("2026-03-08T06:30:00Z"), new Date("2026-03-08T07:30:00Z"), sundaySlot, "America/New_York")).toBe(true);
    // The same instants are Sunday morning in Nairobi, outside the 01:00-04:00 slot.
    expect(isWithinTutorAvailability(new Date("2026-03-08T06:30:00Z"), new Date("2026-03-08T07:30:00Z"), sundaySlot, "Africa/Nairobi")).toBe(false);
  });

  it("safely falls back to UTC for an invalid saved timezone", () => {
    const sundaySlot = [{ dayOfWeek: 0, startTime: "06:00", endTime: "08:00", isActive: true }];
    expect(isWithinTutorAvailability(new Date("2026-03-08T06:30:00Z"), new Date("2026-03-08T07:30:00Z"), sundaySlot, "Not/A_Zone")).toBe(true);
  });

  it("binds PesaPal confirmation to the expected reference, amount, and currency", () => {
    const checkout = { reference: "LM-123", amount: "3900.00", currency: "KES" };
    expect(() => validatePesapalResult({ merchantReference: "LM-123", amount: 3900, currency: "KES" }, checkout)).not.toThrow();
    expect(() => validatePesapalResult({ merchantReference: "OTHER", amount: 3900, currency: "KES" }, checkout)).toThrow("reference");
    expect(() => validatePesapalResult({ merchantReference: "LM-123", amount: 39, currency: "KES" }, checkout)).toThrow("amount");
    expect(() => validatePesapalResult({ merchantReference: "LM-123", amount: 3900, currency: "USD" }, checkout)).toThrow("currency");
  });
});

describe("tutor list shuffle", () => {
  it("uses Fisher-Yates without mutating query data", () => {
    const source = [1, 2, 3, 4];
    const shuffled = shuffleCopy(source, () => 0);
    expect(source).toEqual([1, 2, 3, 4]);
    expect(shuffled).toEqual([2, 3, 4, 1]);
  });
});
