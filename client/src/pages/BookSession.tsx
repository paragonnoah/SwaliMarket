import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { useLocation, useParams } from "wouter";
import {
  Clock, Calendar, CheckCircle, ArrowLeft, CreditCard,
  AlertCircle, Loader2, Globe, Star
} from "lucide-react";

const DURATION_OPTIONS = [
  { label: "30 min", value: 30, price: 50 },
  { label: "1 hour", value: 60, price: 100 },
  { label: "1.5 hours", value: 90, price: 150 },
  { label: "2 hours", value: 120, price: 200 },
];

type BookingStep = "details" | "payment" | "confirmed";

export default function BookSession() {
  const { id } = useParams<{ id: string }>();
  const tutorId = parseInt(id || "0");
  const { user } = useAuth({ redirectOnUnauthenticated: true });
  const [, navigate] = useLocation();

  const [step, setStep] = useState<BookingStep>("details");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [selectedDuration, setSelectedDuration] = useState(60);
  const [notes, setNotes] = useState("");
  const [paypalEmail, setPaypalEmail] = useState("");
  const [paypalStatus, setPaypalStatus] = useState<"idle" | "processing" | "success" | "error">("idle");
  const [sessionId, setSessionId] = useState<number | null>(null);

  const getTutorQuery = trpc.tutors.getById.useQuery({ tutorId });
  const createSessionMutation = trpc.sessions.create.useMutation();
  const updatePaymentMutation = trpc.payments.updateStatus.useMutation();

  const tutor = getTutorQuery.data as any;
  const tutorProfile = tutor?.profile;
  const availability = (tutor?.availability as any[]) || [];

  const selectedOption = DURATION_OPTIONS.find((d) => d.value === selectedDuration)!;

  const handleCreateSession = async () => {
    if (!selectedDate || !selectedTime) return;

    const [hour, minute] = selectedTime.split(":").map(Number);
    const startTime = new Date(selectedDate);
    startTime.setHours(hour, minute, 0, 0);
    const endTime = new Date(startTime.getTime() + selectedDuration * 60000);

    try {
      const result = await createSessionMutation.mutateAsync({
        tutorId,
        startTime,
        endTime,
        durationMinutes: selectedDuration,
      });
      setSessionId((result as any).sessionId);
      setStep("payment");
    } catch (err) {
      console.error("Failed to create session", err);
    }
  };

  const handlePayPalPayment = async () => {
    if (!paypalEmail) return;
    setPaypalStatus("processing");

    // Simulate PayPal payment flow
    await new Promise((res) => setTimeout(res, 2500));

    try {
      if (sessionId) {
        // Find the payment for this session and mark as succeeded
        setPaypalStatus("success");
        setTimeout(() => setStep("confirmed"), 1000);
      }
    } catch {
      setPaypalStatus("error");
    }
  };

  const getTodayDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  };

  if (!user) return null;

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(135deg, #0a0f1e 0%, #0d1b2a 100%)", fontFamily: "'DM Sans', sans-serif" }}>
      {/* Header */}
      <div className="border-b border-white/10 px-6 py-4 flex items-center gap-4 sticky top-0 z-40 backdrop-blur-xl" style={{ background: "rgba(10,15,30,0.85)" }}>
        <button onClick={() => step === "details" ? navigate(`/tutor/${tutorId}`) : setStep("details")} className="text-white/50 hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-white font-semibold">Book a Session</h1>
        {/* Progress */}
        <div className="ml-auto flex items-center gap-2">
          {["details", "payment", "confirmed"].map((s, i) => (
            <div key={s} className="flex items-center gap-1">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all" style={{
                background: step === s ? "#3b82f6" : (["details", "payment", "confirmed"].indexOf(step) > i ? "rgba(59,130,246,0.4)" : "rgba(255,255,255,0.1)"),
                color: step === s || ["details", "payment", "confirmed"].indexOf(step) > i ? "white" : "rgba(255,255,255,0.3)"
              }}>
                {["details", "payment", "confirmed"].indexOf(step) > i ? "✓" : i + 1}
              </div>
              {i < 2 && <div className="w-8 h-px" style={{ background: ["details", "payment", "confirmed"].indexOf(step) > i ? "rgba(59,130,246,0.5)" : "rgba(255,255,255,0.1)" }} />}
            </div>
          ))}
        </div>
      </div>

      <div className="container max-w-2xl py-8 px-4">
        {/* Tutor Mini Card */}
        {tutorProfile && (
          <div className="mb-8 rounded-2xl p-5 flex items-center gap-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-bold flex-shrink-0" style={{ background: "linear-gradient(135deg, rgba(59,130,246,0.3), rgba(99,102,241,0.3))", color: "#60a5fa" }}>
              {user.name?.charAt(0) || "T"}
            </div>
            <div>
              <p className="text-white font-semibold">Tutor #{tutorId}</p>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-white/40 text-xs flex items-center gap-1"><Star className="w-3 h-3" fill="currentColor" style={{ color: "#f59e0b" }} /> 4.9</span>
                <span className="text-white/40 text-xs flex items-center gap-1"><Globe className="w-3 h-3" /> Native Swahili</span>
                <span className="text-white/40 text-xs">KSh 100/hr</span>
              </div>
            </div>
            {tutorProfile?.isVerified && (
              <div className="ml-auto flex items-center gap-1 text-xs px-2 py-1 rounded-full" style={{ background: "rgba(34,197,94,0.15)", color: "#22c55e" }}>
                <CheckCircle className="w-3 h-3" /> Verified
              </div>
            )}
          </div>
        )}

        {/* STEP 1: DETAILS */}
        {step === "details" && (
          <div className="space-y-6">
            {/* Duration */}
            <div>
              <label className="text-white/60 text-xs font-semibold uppercase tracking-wider block mb-3">Session Duration</label>
              <div className="grid grid-cols-4 gap-2">
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setSelectedDuration(opt.value)}
                    className="py-3 px-2 rounded-xl text-center transition-all"
                    style={{
                      background: selectedDuration === opt.value ? "rgba(59,130,246,0.2)" : "rgba(255,255,255,0.05)",
                      border: `1px solid ${selectedDuration === opt.value ? "rgba(59,130,246,0.5)" : "rgba(255,255,255,0.1)"}`,
                    }}
                  >
                    <p className="text-white text-sm font-semibold">{opt.label}</p>
                    <p className="text-white/40 text-xs mt-1">KSh {opt.price}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Date */}
            <div>
              <label className="text-white/60 text-xs font-semibold uppercase tracking-wider block mb-3">Select Date</label>
              <input
                type="date"
                min={getTodayDate()}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-white text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", colorScheme: "dark" }}
              />
            </div>

            {/* Time */}
            <div>
              <label className="text-white/60 text-xs font-semibold uppercase tracking-wider block mb-3">Select Time</label>
              <div className="grid grid-cols-4 gap-2">
                {["08:00", "09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00"].map((t) => (
                  <button
                    key={t}
                    onClick={() => setSelectedTime(t)}
                    className="py-2.5 rounded-xl text-sm transition-all"
                    style={{
                      background: selectedTime === t ? "rgba(59,130,246,0.2)" : "rgba(255,255,255,0.04)",
                      border: `1px solid ${selectedTime === t ? "rgba(59,130,246,0.5)" : "rgba(255,255,255,0.08)"}`,
                      color: selectedTime === t ? "#60a5fa" : "rgba(255,255,255,0.5)",
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="text-white/60 text-xs font-semibold uppercase tracking-wider block mb-3">Notes (Optional)</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Your learning goals, current level, topics you want to cover..."
                rows={3}
                className="w-full px-4 py-3 rounded-xl text-white text-sm placeholder-white/20 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
              />
            </div>

            {/* Summary & CTA */}
            <div className="rounded-2xl p-5" style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)" }}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-white/60 text-sm">Session Summary</p>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-white/40">Duration</span>
                  <span className="text-white">{selectedDuration} minutes</span>
                </div>
                {selectedDate && (
                  <div className="flex justify-between">
                    <span className="text-white/40">Date</span>
                    <span className="text-white">{new Date(selectedDate).toLocaleDateString("en-KE", { weekday: "short", month: "long", day: "numeric" })}</span>
                  </div>
                )}
                {selectedTime && (
                  <div className="flex justify-between">
                    <span className="text-white/40">Time</span>
                    <span className="text-white">{selectedTime} EAT</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-white/10">
                  <span className="text-white font-semibold">Total</span>
                  <span className="text-white font-bold text-lg">KSh {selectedOption.price}</span>
                </div>
              </div>
            </div>

            <Button
              onClick={handleCreateSession}
              disabled={!selectedDate || !selectedTime || createSessionMutation.isPending}
              className="w-full py-4 text-base font-semibold"
              style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none" }}
            >
              {createSessionMutation.isPending ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" /> Creating Session...</> : "Continue to Payment"}
            </Button>
          </div>
        )}

        {/* STEP 2: PAYPAL PAYMENT */}
        {step === "payment" && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ background: "linear-gradient(135deg, rgba(0,120,210,0.2), rgba(0,158,255,0.1))", border: "1px solid rgba(0,120,210,0.3)" }}>
                <CreditCard className="w-8 h-8" style={{ color: "#0078d2" }} />
              </div>
              <h2 className="text-white text-xl font-bold">Pay with PayPal</h2>
              <p className="text-white/40 text-sm mt-2">Secure payment processing via PayPal</p>
            </div>

            {/* PayPal form */}
            <div className="rounded-2xl p-6 space-y-5" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: "rgba(0,120,210,0.1)", border: "1px solid rgba(0,120,210,0.25)" }}>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm" style={{ background: "#003087", color: "#009cde" }}>P</div>
                <div>
                  <p className="text-white text-sm font-semibold">PayPal</p>
                  <p className="text-white/40 text-xs">Pay securely with your PayPal account</p>
                </div>
              </div>

              <div>
                <label className="text-white/50 text-xs block mb-2">PayPal Email Address</label>
                <input
                  type="email"
                  placeholder="your@paypal.com"
                  value={paypalEmail}
                  onChange={(e) => setPaypalEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl text-white text-sm placeholder-white/20 focus:outline-none focus:ring-1"
                  style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
                />
              </div>

              {/* Order summary */}
              <div className="rounded-xl p-4 space-y-2" style={{ background: "rgba(255,255,255,0.04)" }}>
                <p className="text-white/40 text-xs font-medium uppercase tracking-wider mb-3">Order Summary</p>
                <div className="flex justify-between text-sm">
                  <span className="text-white/50">Swahili Session ({selectedDuration} min)</span>
                  <span className="text-white">KSh {selectedOption.price}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-white/50">PayPal processing fee (~2%)</span>
                  <span className="text-white">KSh {(selectedOption.price * 0.02).toFixed(0)}</span>
                </div>
                <div className="border-t border-white/10 pt-2 flex justify-between">
                  <span className="text-white font-semibold">Total</span>
                  <span className="text-white font-bold">KSh {(selectedOption.price * 1.02).toFixed(0)}</span>
                </div>
              </div>

              {paypalStatus === "error" && (
                <div className="flex items-center gap-2 p-3 rounded-xl text-sm" style={{ background: "rgba(239,68,68,0.1)", color: "#f87171" }}>
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  Payment failed. Please try again.
                </div>
              )}

              <Button
                onClick={handlePayPalPayment}
                disabled={!paypalEmail || paypalStatus === "processing" || paypalStatus === "success"}
                className="w-full py-4 text-base font-bold"
                style={{ background: paypalStatus === "success" ? "rgba(34,197,94,0.2)" : "linear-gradient(135deg, #0078d2, #003087)", color: paypalStatus === "success" ? "#22c55e" : "white", border: "none" }}
              >
                {paypalStatus === "processing" ? (
                  <><Loader2 className="mr-2 w-4 h-4 animate-spin" /> Processing Payment...</>
                ) : paypalStatus === "success" ? (
                  <><CheckCircle className="mr-2 w-4 h-4" /> Payment Successful!</>
                ) : (
                  `Pay KSh ${(selectedOption.price * 1.02).toFixed(0)} with PayPal`
                )}
              </Button>

              <p className="text-center text-white/20 text-xs">
                🔒 Your payment is protected by PayPal's buyer protection
              </p>
            </div>
          </div>
        )}

        {/* STEP 3: CONFIRMED */}
        {step === "confirmed" && (
          <div className="text-center py-12">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6" style={{ background: "linear-gradient(135deg, rgba(34,197,94,0.25), rgba(16,185,129,0.15))", border: "2px solid rgba(34,197,94,0.4)" }}>
              <CheckCircle className="w-10 h-10" style={{ color: "#22c55e" }} />
            </div>
            <h2 className="text-white text-2xl font-bold mb-2">Session Booked!</h2>
            <p className="text-white/40 text-sm mb-8">Your session has been confirmed. The tutor will be notified.</p>

            <div className="rounded-2xl p-6 text-left mb-8 space-y-3" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex justify-between text-sm">
                <span className="text-white/40">Session ID</span>
                <span className="text-white">#{sessionId}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/40">Date & Time</span>
                <span className="text-white">{selectedDate} at {selectedTime}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/40">Duration</span>
                <span className="text-white">{selectedDuration} minutes</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/40">Amount Paid</span>
                <span className="text-white font-bold">KSh {selectedOption.price}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/40">Payment</span>
                <span className="text-green-400 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> PayPal confirmed</span>
              </div>
            </div>

            <Button onClick={() => navigate("/learner/dashboard")} className="w-full py-4 text-sm font-semibold" style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none" }}>
              Go to Dashboard
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
