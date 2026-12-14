import SEO from "@/components/SEO";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import Money from "@/components/Money";
import { useState, useEffect } from "react";
import { getProActivationFeeUsd, getProPricingRegion } from "@shared/proPricing";
import { useLocation } from "wouter";
import { CheckCircle, Loader2, ArrowRight, AlertCircle, CreditCard, Shield, Zap, Clock, Upload, DollarSign } from "lucide-react";

export default function TutorRegistrationFee() {
  const { user } = useAuth({ redirectOnUnauthenticated: true });
  const [, navigate] = useLocation();
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [gateway, setGateway] = useState<"paystack" | "pesapal">("paystack");

  const getStatusQuery    = trpc.registrationFee.getStatus.useQuery();
  const initPesapalMut    = trpc.registrationFee.initializePesapal.useMutation();
  const initPaystackMut   = trpc.registrationFee.initializePaystack.useMutation();
  const verifyIntasendMut = trpc.registrationFee.verifyIntasend.useMutation();
  const gatewayAvailabilityQ = trpc.paymentGateways.availability.useQuery();

  const upgradingToPro = new URLSearchParams(window.location.search).get("upgrade") === "pro";
  const alreadyPaid = upgradingToPro ? getStatusQuery.data?.actualPaid : getStatusQuery.data?.paid;
  const activationFeeUsd = getStatusQuery.data?.activationFeeUsd ?? getProActivationFeeUsd(getStatusQuery.data?.country);
  const pricingRegion = getProPricingRegion(getStatusQuery.data?.country);

  // Auto-verify when IntaSend redirects back with ?ref=
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (!ref) return;
    window.history.replaceState({}, "", upgradingToPro ? "/tutor/registration-fee?upgrade=pro" : "/tutor/registration-fee");
    setVerifying(true);
    verifyIntasendMut.mutateAsync({ reference: ref })
      .then(() => getStatusQuery.refetch())
      .catch((e: any) => setError("Verification failed. Contact support with ref: " + ref))
      .finally(() => setVerifying(false));
  }, []);

  const handlePay = async () => {
    setError("");
    setPaying(true);
    try {
      const { authorizationUrl } = gateway === "paystack"
        ? await initPaystackMut.mutateAsync()
        : await initPesapalMut.mutateAsync();
      if (!authorizationUrl) throw new Error("No payment URL returned. Please try again.");
      window.location.href = authorizationUrl;
    } catch (e: any) {
      setError(e?.message || "Failed to initialize payment. Please try again.");
      setPaying(false);
    }
  };

  if (alreadyPaid || verifyIntasendMut.isSuccess) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center"
        style={{ background: "linear-gradient(135deg, #0a0f1e 0%, #0d1b2a 100%)", fontFamily: "'DM Sans', sans-serif" }}>
      <SEO noindex />
        <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
          style={{ background: "rgba(34,197,94,0.15)", border: "2px solid rgba(34,197,94,0.35)" }}>
          <CheckCircle className="w-10 h-10 text-green-400" />
        </div>
        <h1 className="text-white text-2xl font-bold mb-2">Registration Fee Paid!</h1>
        <p className="text-white/40 text-sm mb-8">Your account is now active. Complete verification to start teaching.</p>
        <Button onClick={() => navigate("/tutor/verification")}
          className="px-8 py-3 font-semibold text-sm flex items-center gap-2"
          style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", border: "none" }}>
          Continue to Verification <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "linear-gradient(135deg, #0a0f1e 0%, #0d1b2a 100%)", fontFamily: "'DM Sans', sans-serif" }}>
      <SEO noindex />
      <div className="w-full max-w-md">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-18 h-18 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ width: 72, height: 72, borderRadius: 20, background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.25)" }}>
            <Shield className="w-8 h-8" style={{ color: "#818cf8" }} />
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-4"
            style={{ background: "rgba(99,102,241,0.1)", color: "#a78bfa", border: "1px solid rgba(99,102,241,0.25)" }}>
            <Clock className="w-3 h-3" />
            One-time · Non-refundable
          </div>
          <h1 className="text-white text-3xl font-bold leading-tight">Document Review & Verification</h1>
          <p className="text-white/40 text-sm mt-3 max-w-xs mx-auto leading-relaxed">
            We manually review your documents. <span className="font-semibold" style={{ color: "rgba(255,255,255,0.75)" }}>This might take up to 72 hours.</span> Pay the one-time {pricingRegion} Pro activation fee to facilitate the review and verification of your tutor profile.
          </p>
        </div>

        {/* Card */}
        <div className="rounded-3xl overflow-hidden" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)" }}>

          {/* Amount banner */}
          <div className="px-6 pt-7 pb-6 text-center"
            style={{ background: "linear-gradient(135deg, rgba(99,102,241,0.15), rgba(139,92,246,0.08))", borderBottom: "1px solid rgba(99,102,241,0.15)" }}>
            <p className="text-white/40 text-xs uppercase tracking-widest mb-2">Registration Fee</p>
            <p className="text-6xl font-black text-white">${activationFeeUsd.toFixed(activationFeeUsd % 1 ? 2 : 0)}</p>
            <p className="text-indigo-300/60 text-xs mt-1">{pricingRegion} pricing · final amount shown securely at checkout</p>
            <p className="text-indigo-300/70 text-sm mt-2">Pay once — keep your account forever</p>
          </div>

          <div className="p-6 space-y-5">

            {/* What you get */}
            <div className="space-y-2">
              {[
                { icon: Zap, text: "Instant account activation", color: "#6366f1" },
                { icon: Upload, text: "Upload your ID or passport and get verified within 48hrs", color: "#f59e0b" },
                { icon: Shield, text: "Verified tutor badge on your profile", color: "#a78bfa" },
                { icon: DollarSign, text: "Earn an average of $20/hr and set your own hourly rate", color: "#22c55e" },
              ].map(({ icon: Icon, text, color }) => (
                <div key={text} className="flex items-center gap-3 text-sm text-left" style={{ color: "rgba(255,255,255,0.6)" }}>
                  <div className="flex-shrink-0 flex items-center justify-center rounded-lg" style={{ width: 28, height: 28, background: `${color}18` }}>
                    <Icon style={{ width: 13, height: 13, color }} />
                  </div>
                  {text}
                </div>
              ))}
            </div>

            {/* Pay button */}
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Choose payment provider">
              {([...(gatewayAvailabilityQ.data?.paystack ? ["paystack" as const] : []), "pesapal" as const]).map(provider => (
                <button key={provider} type="button" onClick={() => setGateway(provider)} aria-pressed={gateway === provider}
                  className="rounded-xl border px-3 py-2 text-sm font-semibold capitalize"
                  style={{ borderColor: gateway === provider ? "#818cf8" : "rgba(255,255,255,.12)", background: gateway === provider ? "rgba(99,102,241,.14)" : "transparent", color: gateway === provider ? "#c7d2fe" : "rgba(255,255,255,.55)" }}>
                  {provider === "paystack" ? "Paystack" : "PesaPal"}
                </button>
              ))}
            </div>
            {verifying ? (
              <div className="flex items-center justify-center gap-3 py-4 rounded-2xl"
                style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)" }}>
                <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
                <span className="text-indigo-300 font-semibold text-sm">Verifying your payment…</span>
              </div>
            ) : (
              <button
                onClick={handlePay}
                disabled={paying || initPesapalMut.isPending || initPaystackMut.isPending}
                className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl font-bold text-white transition-all hover:opacity-90 hover:scale-[1.01] disabled:opacity-60 disabled:cursor-not-allowed disabled:scale-100"
                style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", border: "none", fontSize: 16 }}
              >
                {(paying || initPesapalMut.isPending)
                  ? <><Loader2 className="w-5 h-5 animate-spin" /> Redirecting to {gateway === "paystack" ? "Paystack" : "PesaPal"}…</>
                  : <><CreditCard className="w-5 h-5" /> Pay <Money amount={activationFeeUsd} /> with {gateway === "paystack" ? "Paystack" : "PesaPal"}</>
                }
              </button>
            )}

            {error && (
              <div className="flex items-start gap-2 p-3 rounded-xl text-sm"
                style={{ background: "rgba(239,68,68,0.08)", color: "#f87171", border: "1px solid rgba(239,68,68,0.2)" }}>
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            {/* Accepted payments note */}
            <p className="text-center text-white/20 text-xs">
              Cards · mobile money · bank transfer (options vary by country)
            </p>
          </div>
        </div>

        <p className="text-center text-white/20 text-xs mt-5">
          Need help? <a href="/support" className="text-white/40 hover:text-white/60 underline">Contact support</a>
        </p>
      </div>
    </div>
  );
}
