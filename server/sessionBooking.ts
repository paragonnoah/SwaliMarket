export function extractInsertId(result: unknown): number {
  const candidate = Array.isArray(result) ? result[0] : result;
  const value = Number((candidate as { insertId?: unknown } | null)?.insertId);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error("Database did not return a valid session ID");
  }
  return value;
}

export function calculateSessionPayment(durationMinutes: number, hourlyRate: number) {
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0 ||
      !Number.isFinite(hourlyRate) || hourlyRate < 0) {
    throw new Error("Invalid session pricing inputs");
  }
  const tutorAmount = Number(((durationMinutes / 60) * hourlyRate).toFixed(2));
  const platformFee = Number((tutorAmount * 0.2).toFixed(2));
  return { tutorAmount, platformFee, learnerTotal: Number((tutorAmount + platformFee).toFixed(2)) };
}

export const BOOKING_DURATIONS = [30, 60, 90, 120] as const;

export function validateBookingStart(startTime: Date, now = new Date()) {
  const time = startTime.getTime();
  if (!Number.isFinite(time) || time < now.getTime() + 5 * 60_000) {
    throw new Error("Session must start in the future");
  }
  if (time > now.getTime() + 366 * 24 * 60 * 60_000) {
    throw new Error("Session cannot be booked more than one year ahead");
  }
}

type AvailabilitySlot = { dayOfWeek: number; startTime: string; endTime: string; isActive?: boolean | null };

function validTimeZone(timeZone: string | null | undefined) {
  const candidate = timeZone || "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(0);
    return candidate;
  } catch {
    return "UTC";
  }
}

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value || "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(value("weekday"));
  return {
    weekday,
    dateKey: `${value("year")}-${value("month")}-${value("day")}`,
    minutes: Number(value("hour")) * 60 + Number(value("minute")),
  };
}

/** Evaluates the instant range against recurring slots in the tutor's IANA timezone. */
export function isWithinTutorAvailability(startTime: Date, endTime: Date, slots: AvailabilitySlot[], preferredTimezone?: string | null) {
  if (endTime <= startTime) return false;
  const timeZone = validTimeZone(preferredTimezone);
  const start = zonedParts(startTime, timeZone);
  const end = zonedParts(endTime, timeZone);
  if (start.weekday < 0 || start.dateKey !== end.dateKey) return false;
  return slots.some(slot => {
    if (slot.isActive === false || slot.dayOfWeek !== start.weekday) return false;
    const [startHour, startMinute] = slot.startTime.split(":").map(Number);
    const [endHour, endMinute] = slot.endTime.split(":").map(Number);
    const slotStart = startHour * 60 + startMinute;
    const slotEnd = endHour * 60 + endMinute;
    return Number.isFinite(slotStart) && Number.isFinite(slotEnd) && start.minutes >= slotStart && end.minutes <= slotEnd;
  });
}

export function validatePesapalResult(
  result: { merchantReference?: unknown; amount?: unknown; currency?: unknown },
  checkout: { reference: string; amount: string | number; currency: string },
) {
  if (String(result.merchantReference || "") !== checkout.reference) throw new Error("Payment reference mismatch");
  if (String(result.currency || "").toUpperCase() !== checkout.currency.toUpperCase()) throw new Error("Payment currency mismatch");
  const actual = Number(result.amount);
  const expected = Number(checkout.amount);
  if (!Number.isFinite(actual) || !Number.isFinite(expected) || Math.abs(actual - expected) > 0.01) {
    throw new Error("Payment amount mismatch");
  }
}
