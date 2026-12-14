import SEO from "@/components/SEO";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import Money from "@/components/Money";
import { ALL_LANGUAGES } from "@/lib/languages";
import { useState } from "react";
import { useLocation, useParams } from "wouter";
import {
  Clock, Calendar, CheckCircle, ArrowLeft, CreditCard,
  AlertCircle, Loader2, Globe, Star, Search, Zap
} from "lucide-react";
import LearnerNav from "@/components/LearnerNav";

const PLATFORM_FEE = 0.20; // 20% platform fee on top of tutor rate

const DURATION_MINUTES = [
  { label: "30 min", value: 30, multiplier: 0.5 },
  { label: "1 hour", value: 60, multiplier: 1 },
  { label: "1.5 hours", value: 90, multiplier: 1.5 },
  { label: "2 hours", value: 120, multiplier: 2 },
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
  const [selectedDuration, setSelectedDuration] = useState<30 | 60 | 90 | 120>(60);
  const [acceptanceDeadlineMinutes, setAcceptanceDeadlineMinutes] = useState(120);
  const [notes, setNotes] = useState("");
  const [sessionLanguage, setSessionLanguage] = useState("");
  const [langSearch, setLangSearch] = useState("");
  const [payStatus, setPayStatus] = useState<"idle" | "processing" | "success" | "error">("idle");
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [paymentRef, setPaymentRef] = useState<string | null>(null);
  const [payError, setPayError] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [paymentGateway, setPaymentGateway] = useState<"paystack" | "pesapal">("paystack");

  const getTutorQuery = trpc.tutors.getById.useQuery({ tutorId });
  const createSessionMutation = trpc.sessions.create.useMutation();
  const initPesapalMutation = trpc.intasendPayment.initializePesapal.useMutation();
  const initPaystackMutation = trpc.intasendPayment.initializePaystack.useMutation();
  const gatewayAvailabilityQ = trpc.paymentGateways.availability.useQuery();
  const verifyIntasendMutation = trpc.intasendPayment.verify.useMutation();

  const tutor = getTutorQuery.data as any;
  const tutorProfile = tutor?.profile;
  const tutorAvailability: any[] = tutor?.availability || [];

  // Get available time slots for the selected date based on tutor's schedule
  const getAvailableSlots = () => {
    const ALL_SLOTS = ["07:00","08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00","19:00","20:00","21:00","22:00"];
    if (!selectedDate || tutorAvailability.length === 0) return ALL_SLOTS;
    const dow = new Date(selectedDate + "T12:00:00").getDay(); // day of week 0-6
    const daySlots = tutorAvailability.filter((a: any) => a.dayOfWeek === dow && a.isActive !== false);
    if (daySlots.length === 0) return []; // tutor unavailable this day
    return ALL_SLOTS.filter(t =>
      daySlots.some((a: any) => t >= a.startTime && t < a.endTime)
    );
  };

  const hourlyRate = parseFloat(tutorProfile?.hourlyRate || "20");
  const DURATION_OPTIONS = DURATION_MINUTES.map((d) => {
    const tutorPrice = parseFloat((hourlyRate * d.multiplier).toFixed(2));
    const fee = parseFloat((tutorPrice * PLATFORM_FEE).toFixed(2));
    const total = parseFloat((tutorPrice + fee).toFixed(2));
    return { ...d, tutorPrice, fee, total };
  });
  const selectedOption = DURATION_OPTIONS.find((d) => d.value === selectedDuration) ?? DURATION_OPTIONS[1];


  const handleCreateSession = async () => {
    if (!selectedDate || !selectedTime) return;
    const [hour, minute] = selectedTime.split(":").map(Number);
    const startTime = new Date(selectedDate);
    startTime.setHours(hour, minute, 0, 0);
    try {
      setBookingError("");
      const result = await createSessionMutation.mutateAsync({ tutorId, startTime, durationMinutes: selectedDuration, acceptanceDeadlineMinutes });
      setSessionId((result as any).sessionId);
      setStep("payment");
    } catch (err: any) {
      console.error("Failed to create session", err);
      setBookingError(err?.message || "Could not create this booking. Please choose another time and try again.");
    }
  };

  const handlePayment = async () => {
    if (!sessionId || !user?.email) return;
    setPayStatus("processing");
    setPayError("");
    try {
      const paymentInput = { sessionId, description: `LinguaMarket ${sessionLanguage || "language"} session — ${selectedDuration} min` };
      const result = paymentGateway === "paystack"
        ? await initPaystackMutation.mutateAsync(paymentInput)
        : await initPesapalMutation.mutateAsync(paymentInput);

      if (result.authorizationUrl && result.authorizationUrl !== "#") {
        window.location.href = result.authorizationUrl;
        return;
      }
      // Simulation mode (no IntaSend keys configured) — verify immediately
      await verifyIntasendMutation.mutateAsync({ reference: result.reference!, sessionId });
      setPaymentRef(result.reference || null);
      setPayStatus("success");
      setTimeout(() => setStep("confirmed"), 800);
    } catch (err: any) {
      setPayStatus("error");
      setPayError(err.message || "Payment failed");
    }
  };

  const getTodayDate = () => {
    const d = new Date(); d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  };

  if (!user) return null;

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(135deg, #0a0f1e 0%, #0d1b2a 100%)", fontFamily: "'DM Sans', sans-serif" }}>
      <SEO noindex />
      <LearnerNav />
      {/* Booking sub-header */}
      <div className="border-b border-white/10 px-6 py-3 flex items-center gap-4" style={{ background: "rgba(10,15,30,0.7)" }}>
        <button onClick={() => step === "details" ? navigate(`/tutor/${tutorId}`) : setStep("details")} className="text-white/50 hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h1 className="text-white font-semibold text-sm">Book a Session</h1>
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
        {/* STEP 1: DETAILS */}
        {step === "details" && (
          <div className="space-y-6">
            {/* Duration */}
            <div>
              <label className="text-white/60 text-xs font-semibold uppercase tracking-wider block mb-3">Session Duration</label>
              <div className="grid grid-cols-4 gap-2">
                {DURATION_OPTIONS.map((opt) => (
                  <button key={opt.value} onClick={() => setSelectedDuration(opt.value as 30 | 60 | 90 | 120)} className="py-3 px-2 rounded-xl text-center transition-all" style={{
                    background: selectedDuration === opt.value ? "rgba(59,130,246,0.2)" : "rgba(255,255,255,0.05)",
                    border: `1px solid ${selectedDuration === opt.value ? "rgba(59,130,246,0.5)" : "rgba(255,255,255,0.1)"}`,
                  }}>
                    <p className="text-white text-sm font-semibold">{opt.label}</p>
                    <p className="text-white/40 text-xs mt-1">${opt.total}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Date */}
            <div>
              <label className="text-white/60 text-xs font-semibold uppercase tracking-wider block mb-3">Select Date</label>
              <input type="date" min={getTodayDate()} value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-white text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", colorScheme: "dark" }} />
            </div>

            {/* Time */}
            <div>
              <label className="text-white/60 text-xs font-semibold uppercase tracking-wider block mb-3">
                Select Time
                {selectedDate && tutorAvailability.length > 0 && (
                  <span className="ml-2 text-white/30 normal-case font-normal">
                    — tutor's available hours
                  </span>
                )}
              </label>
              {(() => {
                const slots = getAvailableSlots();
                if (selectedDate && tutorAvailability.length > 0 && slots.length === 0) {
                  return (
                    <div className="p-4 rounded-xl text-sm text-center" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)", color: "#f59e0b" }}>
                      This tutor is not available on {new Date(selectedDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" })}. Please pick another date.
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-4 gap-2">
                    {slots.map((t) => (
                      <button key={t} onClick={() => setSelectedTime(t)} className="py-2.5 rounded-xl text-sm transition-all" style={{
                        background: selectedTime === t ? "rgba(59,130,246,0.2)" : "rgba(255,255,255,0.04)",
                        border: `1px solid ${selectedTime === t ? "rgba(59,130,246,0.5)" : "rgba(255,255,255,0.08)"}`,
                        color: selectedTime === t ? "#60a5fa" : "rgba(255,255,255,0.5)",
                      }}>{t}</button>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* Language */}
            <div>
              <label className="text-white/60 text-xs font-semibold uppercase tracking-wider block mb-3">Language to Learn</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 pointer-events-none" />
                <input type="text" placeholder="Search languages..."
                  value={sessionLanguage && !langSearch ? sessionLanguage : langSearch}
                  onChange={(e) => { setLangSearch(e.target.value); setSessionLanguage(""); }}
                  onFocus={() => setLangSearch(sessionLanguage || "")}
                  className="w-full pl-9 pr-4 py-3 rounded-xl text-white text-sm placeholder-white/25 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  style={{ background: "rgba(255,255,255,0.06)", border: `1px solid ${sessionLanguage && !langSearch ? "rgba(59,130,246,0.5)" : "rgba(255,255,255,0.1)"}` }} />
              </div>
              {langSearch && (
                <div className="mt-2 rounded-xl overflow-hidden max-h-48 overflow-y-auto" style={{ background: "rgba(15,23,42,0.98)", border: "1px solid rgba(255,255,255,0.12)" }}>
                  {ALL_LANGUAGES.filter(l => l.toLowerCase().includes(langSearch.toLowerCase())).slice(0, 20).map(lang => (
                    <button key={lang} onClick={() => { setSessionLanguage(lang); setLangSearch(""); }}
                      className="w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-blue-500/20"
                      style={{ color: "rgba(255,255,255,0.8)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>{lang}</button>
                  ))}
                </div>
              )}
              {sessionLanguage && !langSearch && <p className="mt-2 text-xs" style={{ color: "#60a5fa" }}>✓ {sessionLanguage} selected</p>}
            </div>

            {/* Notes */}
            <div>
              <label className="text-white/60 text-xs font-semibold uppercase tracking-wider block mb-3">Notes (Optional)</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Your learning goals, current level..." rows={3}
                className="w-full px-4 py-3 rounded-xl text-white text-sm placeholder-white/20 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }} />
            </div>

            {/* Acceptance Deadline */}
            <div>
              <label className="text-white/60 text-xs font-semibold uppercase tracking-wider block mb-3">Tutor Response Deadline</label>
              <p className="text-white/35 text-xs mb-3">How long the tutor has to accept or decline. If time runs out, other tutors can bid.</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "30 min", value: 30 },
                  { label: "1 hour", value: 60 },
                  { label: "2 hours", value: 120 },
                  { label: "4 hours", value: 240 },
                  { label: "12 hours", value: 720 },
                  { label: "24 hours", value: 1440 },
                ].map(opt => (
                  <button key={opt.value} onClick={() => setAcceptanceDeadlineMinutes(opt.value)}
                    className="py-2 px-3 rounded-xl text-sm font-medium transition-all"
                    style={{
                      background: acceptanceDeadlineMinutes === opt.value ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.05)",
                      border: `1px solid ${acceptanceDeadlineMinutes === opt.value ? "rgba(99,102,241,0.5)" : "rgba(255,255,255,0.1)"}`,
                      color: acceptanceDeadlineMinutes === opt.value ? "#818cf8" : "rgba(255,255,255,0.6)",
                    }}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Summary */}
            <div className="rounded-2xl p-5" style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)" }}>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-white/40">Duration</span><span className="text-white">{selectedDuration} minutes</span></div>
                {sessionLanguage && <div className="flex justify-between"><span className="text-white/40">Language</span><span className="text-white">{sessionLanguage}</span></div>}
                {selectedDate && <div className="flex justify-between"><span className="text-white/40">Date</span><span className="text-white">{new Date(selectedDate).toLocaleDateString("en-KE", { weekday: "short", month: "long", day: "numeric" })}</span></div>}
                {selectedTime && <div className="flex justify-between"><span className="text-white/40">Time</span><span className="text-white">{selectedTime} EAT</span></div>}
                <div className="flex justify-between pt-2 border-t border-white/10">
                  <span className="text-white font-semibold">Total</span>
                  <span className="text-white font-bold text-lg">${selectedOption.total}</span>
                </div>
              </div>
            </div>

            <Button onClick={handleCreateSession} disabled={!selectedDate || !selectedTime || !sessionLanguage || createSessionMutation.isPending}
              className="w-full py-4 text-base font-semibold" style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none" }}>
              {createSessionMutation.isPending ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" /> Creating Session...</> : "Continue to Payment"}
            </Button>
            {bookingError && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{bookingError}</div>}
          </div>
        )}

        {/* STEP 2: PAYMENT */}
        {step === "payment" && (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h2 className="text-white text-xl font-bold">Secure Payment</h2>
              <p className="text-white/40 text-sm mt-1">Pay securely with your selected provider — <Money amount={selectedOption.total} showBase /></p>
            </div>

            <div className="rounded-2xl p-6 space-y-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "rgba(0,200,120,0.08)", border: "1px solid rgba(0,200,120,0.2)" }}>
                <Zap className="w-4 h-4 flex-shrink-0" style={{ color: "#00c878" }} />
                <div>
                  <p className="text-white text-sm font-medium">Paystack or PesaPal</p>
                  <p className="text-white/40 text-xs">Available payment methods vary by country and provider.</p>
                </div>
              </div>

              <div className="rounded-xl p-4 space-y-2" style={{ background: "rgba(255,255,255,0.04)" }}>
                <div className="flex justify-between text-sm"><span className="text-white/50">Session ({selectedDuration} min)</span><Money amount={selectedOption.total} className="text-white" /></div>
                <div className="border-t border-white/10 pt-2 flex justify-between">
                  <span className="text-white font-semibold">Total</span>
                  <Money amount={selectedOption.total} showBase className="text-white font-bold" />
                </div>
              </div>

              {payError && (
                <div className="flex items-start gap-2 p-3 rounded-xl text-sm" style={{ background: "rgba(239,68,68,0.1)", color: "#f87171" }}>
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{payError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Choose payment provider">
                {([...(gatewayAvailabilityQ.data?.paystack ? ["paystack" as const] : []), "pesapal" as const]).map(provider => (
                  <button key={provider} type="button" onClick={() => setPaymentGateway(provider)} aria-pressed={paymentGateway === provider}
                    className="rounded-xl border px-3 py-2 text-sm font-semibold capitalize"
                    style={{ borderColor: paymentGateway === provider ? "#818cf8" : "rgba(255,255,255,.12)", background: paymentGateway === provider ? "rgba(99,102,241,.14)" : "transparent", color: paymentGateway === provider ? "#c7d2fe" : "rgba(255,255,255,.55)" }}>
                    {provider === "paystack" ? "Paystack" : "PesaPal"}
                  </button>
                ))}
              </div>

              <Button onClick={handlePayment} disabled={payStatus === "processing" || payStatus === "success"}
                className="w-full py-4 text-base font-bold" style={{
                  background: payStatus === "success" ? "rgba(34,197,94,0.2)" : "linear-gradient(135deg, #00c878, #00a563)",
                  color: payStatus === "success" ? "#22c55e" : "white", border: "none"
                }}>
                {payStatus === "processing" ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" /> Redirecting to payment...</>
                  : payStatus === "success" ? <><CheckCircle className="mr-2 w-4 h-4" /> Payment Confirmed!</>
                  : <>Pay <Money amount={selectedOption.total} /> with {paymentGateway === "paystack" ? "Paystack" : "PesaPal"}</>}
              </Button>
              <p className="text-center text-white/30 text-xs">Displayed conversion is an estimate. Your provider may use a slightly different settlement rate.</p>
              <p className="text-center text-white/20 text-xs">🔒 Secure hosted checkout</p>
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
              <div className="flex justify-between text-sm"><span className="text-white/40">Session ID</span><span className="text-white">#{sessionId}</span></div>
              <div className="flex justify-between text-sm"><span className="text-white/40">Date & Time</span><span className="text-white">{selectedDate} at {selectedTime}</span></div>
              <div className="flex justify-between text-sm"><span className="text-white/40">Duration</span><span className="text-white">{selectedDuration} minutes</span></div>
              {sessionLanguage && <div className="flex justify-between text-sm"><span className="text-white/40">Language</span><span className="text-white">{sessionLanguage}</span></div>}
              <div className="flex justify-between text-sm"><span className="text-white/40">Amount Paid</span><span className="text-white font-bold">${selectedOption.total}</span></div>
              <div className="flex justify-between text-sm"><span className="text-white/40">Payment</span><span className="text-green-400 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Payment confirmed</span></div>
              {paymentRef && <div className="flex justify-between text-sm"><span className="text-white/40">Reference</span><span className="text-white font-mono text-xs">{paymentRef}</span></div>}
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
