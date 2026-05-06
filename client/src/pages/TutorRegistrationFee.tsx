import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { useLocation } from "wouter";
import { CheckCircle, Loader2, ArrowRight, Phone, AlertCircle } from "lucide-react";

type PayMethod = "stk" | "paybill";
type Step = "choose" | "stk_enter" | "stk_waiting" | "paybill_instructions" | "confirm" | "done";

const PAYBILL_BUSINESS = "522533";   // Safaricom M-Pesa Pay Bill
const PAYBILL_ACCOUNT  = "SWALI100"; // Account number / reference

export default function TutorRegistrationFee() {
  const { user } = useAuth({ redirectOnUnauthenticated: true });
  const [, navigate] = useLocation();

  const [step, setStep]           = useState<Step>("choose");
  const [method, setMethod]       = useState<PayMethod>("stk");
  const [phone, setPhone]         = useState("");
  const [confCode, setConfCode]   = useState("");
  const [error, setError]         = useState("");

  const getStatusQuery        = trpc.registrationFee.getStatus.useQuery();
  const stkMutation           = trpc.registrationFee.initiateStkPush.useMutation();
  const confirmMutation       = trpc.registrationFee.confirmPayment.useMutation();

  const alreadyPaid = getStatusQuery.data?.paid;

  /* ── handlers ─────────────────────────────────────────────── */

  const handleStkSend = async () => {
    setError("");
    try {
      await stkMutation.mutateAsync({ phone });
      setStep("stk_waiting");
    } catch {
      setError("Could not send STK push. Check the number and try again.");
    }
  };

  const handleConfirm = async () => {
    setError("");
    if (confCode.trim().length < 6) {
      setError("Enter the M-Pesa confirmation code from your SMS (e.g. RBK4HX1234).");
      return;
    }
    try {
      await confirmMutation.mutateAsync({ confirmationCode: confCode, method });
      setStep("done");
      getStatusQuery.refetch();
    } catch {
      setError("Could not confirm payment. Please try again.");
    }
  };

  /* ── already paid → go straight to verification ───────────── */
  if (alreadyPaid) {
    return (
      <Screen>
        <GreenCircle><CheckCircle className="w-10 h-10 text-green-400" /></GreenCircle>
        <h1 className="text-white text-2xl font-bold mb-2">Registration Fee Paid</h1>
        <p className="text-white/40 text-sm mb-8">
          KSh 100 confirmed · Ref: <span className="text-white/60 font-mono">{getStatusQuery.data?.ref}</span>
        </p>
        <Btn onClick={() => navigate("/tutor/verification")}>
          Continue to Verification <ArrowRight className="w-4 h-4 ml-2" />
        </Btn>
      </Screen>
    );
  }

  /* ── done just now ─────────────────────────────────────────── */
  if (step === "done") {
    return (
      <Screen>
        <GreenCircle><CheckCircle className="w-10 h-10 text-green-400" /></GreenCircle>
        <h1 className="text-white text-2xl font-bold mb-2">Payment Confirmed!</h1>
        <p className="text-white/40 text-sm mb-1">Registration fee of KSh 100 received.</p>
        <p className="text-white/30 text-xs mb-8">
          M-Pesa Ref: <span className="text-white/50 font-mono">{confCode.toUpperCase()}</span>
        </p>
        <Btn onClick={() => navigate("/tutor/verification")}>
          Proceed to Verification <ArrowRight className="w-4 h-4 ml-2" />
        </Btn>
      </Screen>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "linear-gradient(135deg, #0a0f1e 0%, #0d1b2a 100%)", fontFamily: "'DM Sans', sans-serif" }}>
      <div className="w-full max-w-md">

        {/* Header badge */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-5" style={{ background: "rgba(34,197,94,0.12)", color: "#4ade80", border: "1px solid rgba(34,197,94,0.25)" }}>
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block animate-pulse" />
            One-time Registration
          </div>
          <h1 className="text-white text-3xl font-bold leading-tight">
            Pay Registration Fee
          </h1>
          <p className="text-white/40 text-sm mt-3 max-w-xs mx-auto">
            A one-time fee of <span className="text-white font-semibold">KSh 100</span> is required to activate your tutor account on SwaliMarket.
          </p>
        </div>

        {/* Card */}
        <div className="rounded-3xl overflow-hidden" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)" }}>

          {/* Amount banner */}
          <div className="px-6 pt-6 pb-5 text-center" style={{ background: "linear-gradient(135deg, rgba(34,197,94,0.15), rgba(16,185,129,0.06))", borderBottom: "1px solid rgba(34,197,94,0.15)" }}>
            <p className="text-white/50 text-xs uppercase tracking-widest mb-1">Amount Due</p>
            <p className="text-5xl font-black text-white">KSh 100</p>
            <p className="text-white/30 text-xs mt-1">One-time · Non-refundable</p>
          </div>

          <div className="p-6">

            {/* ── STEP: choose method ──────────────────────────────── */}
            {step === "choose" && (
              <div className="space-y-3">
                <p className="text-white/50 text-xs font-semibold uppercase tracking-wider mb-4">Choose Payment Method</p>

                <button
                  onClick={() => { setMethod("stk"); setStep("stk_enter"); }}
                  className="w-full flex items-center gap-4 p-4 rounded-2xl text-left transition-all hover:scale-[1.01]"
                  style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}
                >
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center text-lg font-black flex-shrink-0" style={{ background: "rgba(34,197,94,0.2)", color: "#4ade80" }}>
                    M
                  </div>
                  <div>
                    <p className="text-white font-semibold text-sm">M-Pesa STK Push</p>
                    <p className="text-white/40 text-xs mt-0.5">We send a payment prompt to your phone</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-white/20 ml-auto flex-shrink-0" />
                </button>

                <button
                  onClick={() => { setMethod("paybill"); setStep("paybill_instructions"); }}
                  className="w-full flex items-center gap-4 p-4 rounded-2xl text-left transition-all hover:scale-[1.01]"
                  style={{ background: "rgba(59,130,246,0.06)", border: "1px solid rgba(59,130,246,0.18)" }}
                >
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(59,130,246,0.15)", color: "#60a5fa" }}>
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-white font-semibold text-sm">Pay via Paybill</p>
                    <p className="text-white/40 text-xs mt-0.5">Use M-Pesa menu to pay Business No.</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-white/20 ml-auto flex-shrink-0" />
                </button>
              </div>
            )}

            {/* ── STEP: STK enter phone ────────────────────────────── */}
            {step === "stk_enter" && (
              <div className="space-y-5">
                <div>
                  <p className="text-white font-semibold mb-1">Your Safaricom Number</p>
                  <p className="text-white/40 text-xs mb-4">We'll send a payment prompt to this number</p>
                  <div className="flex items-center gap-2">
                    <div className="px-3 py-3 rounded-xl text-sm font-mono font-semibold flex-shrink-0" style={{ background: "rgba(34,197,94,0.12)", color: "#4ade80", border: "1px solid rgba(34,197,94,0.25)" }}>
                      +254
                    </div>
                    <input
                      type="tel"
                      placeholder="7XX XXX XXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 9))}
                      className="flex-1 px-4 py-3 rounded-xl text-white text-sm placeholder-white/20 focus:outline-none focus:ring-1 focus:ring-green-500 font-mono"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
                    />
                  </div>
                </div>

                {error && <ErrorMsg>{error}</ErrorMsg>}

                <Btn
                  onClick={handleStkSend}
                  disabled={phone.length < 9 || stkMutation.isPending}
                  green
                >
                  {stkMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending...</> : "Send STK Push  →"}
                </Btn>
                <BackBtn onClick={() => { setStep("choose"); setError(""); }} />
              </div>
            )}

            {/* ── STEP: STK waiting / enter code ──────────────────── */}
            {step === "stk_waiting" && (
              <div className="space-y-5">
                <div className="rounded-2xl p-4 flex items-start gap-3" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
                  <span className="mt-0.5 text-lg">📱</span>
                  <div>
                    <p className="text-green-400 text-sm font-semibold">STK Push Sent!</p>
                    <p className="text-white/50 text-xs mt-1">
                      Check your phone (+254{phone}) and enter your <strong className="text-white/70">M-Pesa PIN</strong> to pay <strong className="text-white/70">KSh 100</strong>.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="text-white/50 text-xs block mb-2 font-medium">
                    Paste M-Pesa Confirmation Code from SMS
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. RBK4HX1234"
                    value={confCode}
                    onChange={(e) => setConfCode(e.target.value.toUpperCase())}
                    className="w-full px-4 py-3 rounded-xl text-white text-sm placeholder-white/20 focus:outline-none focus:ring-1 focus:ring-green-500 font-mono tracking-widest"
                    style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
                  />
                  <p className="text-white/20 text-xs mt-1.5">Found in the M-Pesa SMS you receive after payment</p>
                </div>

                {error && <ErrorMsg>{error}</ErrorMsg>}

                <Btn onClick={handleConfirm} disabled={confirmMutation.isPending} green>
                  {confirmMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Confirming...</> : "Confirm Payment  →"}
                </Btn>
                <BackBtn onClick={() => { setStep("stk_enter"); setError(""); }} />
              </div>
            )}

            {/* ── STEP: Paybill instructions ───────────────────────── */}
            {step === "paybill_instructions" && (
              <div className="space-y-5">
                <p className="text-white/50 text-xs font-semibold uppercase tracking-wider">Paybill Steps</p>

                <div className="space-y-2">
                  {[
                    { n: "1", text: "Open M-Pesa on your phone" },
                    { n: "2", text: <>Select <strong className="text-white/70">Lipa na M-Pesa</strong></> },
                    { n: "3", text: <>Select <strong className="text-white/70">Pay Bill</strong></> },
                    { n: "4", text: <>Enter Business No: <span className="text-green-400 font-mono font-bold">{PAYBILL_BUSINESS}</span></> },
                    { n: "5", text: <>Account No: <span className="text-white font-mono font-bold">{PAYBILL_ACCOUNT}</span></> },
                    { n: "6", text: <>Amount: <span className="text-white font-bold">KSh 100</span></> },
                    { n: "7", text: "Enter your M-Pesa PIN and confirm" },
                  ].map(({ n, text }) => (
                    <div key={n} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)" }}>
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: "rgba(34,197,94,0.2)", color: "#4ade80" }}>{n}</span>
                      <p className="text-white/60 text-sm">{text}</p>
                    </div>
                  ))}
                </div>

                {/* Paybill summary card */}
                <div className="rounded-2xl p-4 text-center" style={{ background: "rgba(34,197,94,0.07)", border: "1px dashed rgba(34,197,94,0.3)" }}>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-white/30 text-xs mb-1">Business No.</p>
                      <p className="text-white font-mono font-bold text-lg">{PAYBILL_BUSINESS}</p>
                    </div>
                    <div>
                      <p className="text-white/30 text-xs mb-1">Account No.</p>
                      <p className="text-green-400 font-mono font-bold text-lg">{PAYBILL_ACCOUNT}</p>
                    </div>
                  </div>
                  <p className="text-white/20 text-xs mt-3">Amount: KSh 100</p>
                </div>

                <Btn onClick={() => setStep("confirm")}>
                  I've Paid — Enter Confirmation Code →
                </Btn>
                <BackBtn onClick={() => { setStep("choose"); setError(""); }} />
              </div>
            )}

            {/* ── STEP: Paste confirmation code (Paybill path) ─────── */}
            {step === "confirm" && (
              <div className="space-y-5">
                <div>
                  <p className="text-white font-semibold mb-1">Enter M-Pesa Confirmation Code</p>
                  <p className="text-white/40 text-xs mb-4">
                    Check your M-Pesa SMS for a code like <span className="font-mono text-white/60">RBK4HX1234</span>
                  </p>
                  <input
                    type="text"
                    placeholder="e.g. RBK4HX1234"
                    value={confCode}
                    onChange={(e) => setConfCode(e.target.value.toUpperCase())}
                    className="w-full px-4 py-3 rounded-xl text-white text-sm placeholder-white/20 focus:outline-none focus:ring-1 focus:ring-green-500 font-mono tracking-widest"
                    style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
                  />
                </div>

                {error && <ErrorMsg>{error}</ErrorMsg>}

                <Btn onClick={handleConfirm} disabled={confirmMutation.isPending} green>
                  {confirmMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Verifying...</> : "Verify & Continue  →"}
                </Btn>
                <BackBtn onClick={() => { setStep("paybill_instructions"); setError(""); }} />
              </div>
            )}

          </div>
        </div>

        <p className="text-center text-white/20 text-xs mt-5">
          Payments are processed via Safaricom M-Pesa · Support: help@swalimarket.co.ke
        </p>
      </div>
    </div>
  );
}

/* ── tiny shared components ────────────────────────────────── */

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center"
      style={{ background: "linear-gradient(135deg, #0a0f1e 0%, #0d1b2a 100%)", fontFamily: "'DM Sans', sans-serif" }}>
      {children}
    </div>
  );
}

function GreenCircle({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
      style={{ background: "rgba(34,197,94,0.15)", border: "2px solid rgba(34,197,94,0.35)" }}>
      {children}
    </div>
  );
}

function Btn({ children, onClick, disabled, green }: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  green?: boolean;
}) {
  return (
    <Button
      onClick={onClick}
      disabled={disabled}
      className="w-full py-3 font-semibold text-sm flex items-center justify-center"
      style={green
        ? { background: "linear-gradient(135deg, #22c55e, #16a34a)", color: "white", border: "none" }
        : { background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none" }}
    >
      {children}
    </Button>
  );
}

function BackBtn({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full text-center text-white/30 hover:text-white/50 text-xs transition-colors py-1">
      ← Go back
    </button>
  );
}

function ErrorMsg({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 p-3 rounded-xl text-sm"
      style={{ background: "rgba(239,68,68,0.08)", color: "#f87171", border: "1px solid rgba(239,68,68,0.2)" }}>
      <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
      {children}
    </div>
  );
}
