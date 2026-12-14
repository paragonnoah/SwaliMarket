export type SessionAccessRecord = {
  tutorId: number;
  learnerId: number;
  status: string;
};

export function canAccessSession(user: { id: number; role?: string | null }, session: SessionAccessRecord) {
  return user.role === "admin" || user.id === session.tutorId || user.id === session.learnerId;
}

export function canReviewSession(userId: number, tutorId: number, session: SessionAccessRecord) {
  return session.status === "completed" && session.learnerId === userId && session.tutorId === tutorId;
}

export function canCompleteSession(userId: number, session: SessionAccessRecord, now = Date.now(), endTime?: Date | string) {
  return session.tutorId === userId
    && session.status === "confirmed"
    && (!endTime || new Date(endTime).getTime() <= now);
}

export function passesPayoutAccountGate(accountTier: string | null | undefined, amount: number) {
  return accountTier === "pro" || amount >= 50;
}
