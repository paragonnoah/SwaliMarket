import SEO from "@/components/SEO";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import CallRoom from "@/components/CallRoom";
import { useState, useEffect, useRef, useMemo } from "react";
import LearningAssistant from "@/components/LearningAssistant";
import { toast } from "sonner";
import HeaderPreferences from "@/components/HeaderPreferences";
import { useLocalization } from "@/contexts/LocalizationContext";
import { startTranslationTask } from "@/lib/startTranslationTask";
import { getProActivationFeeUsd, getProPricingRegion } from "@shared/proPricing";

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" && window.innerWidth < 768
  );
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return isMobile;
}
import { useLocation } from "wouter";
import {
  LayoutDashboard,
  Wallet,
  Bell,
  LogOut,
  CheckCircle,
  XCircle,
  Clock,
  Globe,
  Upload,
  Search,
  Star,
  BookOpen,
  Edit3,
  Save,
  ExternalLink,
  Loader2,
  AlertCircle,
  Camera,
  FileText,
  Users,
  Copy,
  Gift,
  CreditCard,
  Briefcase,
  ArrowRight,
  DollarSign,
  TrendingUp,
  ChevronRight,
  Zap,
  Calendar,
  Settings,
  Home,
  Shield,
  Lock,
  HelpCircle,
  ChevronRight as CR,
  Brain,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

type Section =
  | "overview"
  | "jobs"
  | "profile"
  | "availability"
  | "ai"
  | "earnings"
  | "wallet"
  | "notifications"
  | "referrals"
  | "settings";

const clr = {
  bg: "#080d18",
  sidebar: "#0a0f1c",
  card: "rgba(255,255,255,0.035)",
  cardHover: "rgba(255,255,255,0.06)",
  border: "rgba(255,255,255,0.07)",
  border2: "rgba(255,255,255,0.12)",
  green: "#22c55e",
  blue: "#3b82f6",
  yellow: "#f59e0b",
  purple: "#8b5cf6",
  indigo: "#6366f1",
  red: "#ef4444",
  textMuted: "rgba(255,255,255,0.35)",
  textDim: "rgba(255,255,255,0.18)",
};

function Badge({
  children,
  color,
}: {
  children: React.ReactNode;
  color: string;
}) {
  return (
    <span
      style={{
        background: `${color}20`,
        color,
        border: `1px solid ${color}35`,
        borderRadius: 20,
        padding: "2px 10px",
        fontSize: 11,
        fontWeight: 700,
        whiteSpace: "nowrap",
        display: "inline-block",
      }}
    >
      {children}
    </span>
  );
}

function KpiCard({ label, value, icon: Icon, color, sub }: any) {
  return (
    <div
      style={{
        background: clr.card,
        border: `1px solid ${clr.border}`,
        borderRadius: 16,
        padding: "20px 22px",
      }}
    >
      <SEO noindex />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 14,
        }}
      >
        <p
          style={{
            color: clr.textMuted,
            fontSize: 12,
            fontWeight: 500,
            letterSpacing: "0.01em",
          }}
        >
          {label}
        </p>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            background: `${color}15`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon style={{ width: 16, height: 16, color }} />
        </div>
      </div>
      <p
        style={{
          color: "white",
          fontSize: 28,
          fontWeight: 800,
          lineHeight: 1,
          letterSpacing: "-0.02em",
        }}
      >
        {value ?? "—"}
      </p>
      {sub && (
        <p style={{ color: clr.textDim, fontSize: 11, marginTop: 6 }}>{sub}</p>
      )}
    </div>
  );
}

function SectionHeading({ title, sub }: { title: string; sub?: string }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <h2
        style={{
          color: "white",
          fontSize: 20,
          fontWeight: 800,
          margin: 0,
          letterSpacing: "-0.02em",
        }}
      >
        {title}
      </h2>
      {sub && (
        <p style={{ color: clr.textMuted, fontSize: 13, marginTop: 5 }}>
          {sub}
        </p>
      )}
    </div>
  );
}

// ── PAYWALL ────────────────────────────────────────────────────────────────────
function PaywallScreen({ user, initPesapalMutation, initPaystackMutation, refetch }: any) {
  const [paying, setPaying] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [, navigate] = useLocation();
  const { logout } = useAuth();
  const verifyMut = trpc.registrationFee.verifyIntasend.useMutation();
  const stkMut = trpc.registrationFee.initiateStkPush.useMutation();
  const registrationFeeQ = trpc.registrationFee.getStatus.useQuery();
  const gatewayAvailabilityQ = trpc.paymentGateways.availability.useQuery();
  const activationFeeUsd = registrationFeeQ.data?.activationFeeUsd ?? 1;
  const activationFeeRegion = getProPricingRegion(registrationFeeQ.data?.country);
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [mpesaMessage, setMpesaMessage] = useState("");
  const [gateway, setGateway] = useState<"paystack" | "pesapal">("paystack");

  // Auto-verify when IntaSend redirects back with ?ref=
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (!ref) return;
    window.history.replaceState({}, "", "/tutor/dashboard");
    setVerifying(true);
    verifyMut
      .mutateAsync({ reference: ref })
      .then(() => refetch())
      .catch((e: any) =>
        setError(
          "Verification failed. Contact support with ref: " +
            ref +
            " — " +
            (e?.message || "")
        )
      )
      .finally(() => setVerifying(false));
  }, []);

  const handlePay = async () => {
    setError("");
    setPaying(true);
    try {
      const { authorizationUrl } = gateway === "paystack"
        ? await initPaystackMutation.mutateAsync()
        : await initPesapalMutation.mutateAsync();
      if (!authorizationUrl)
        throw new Error("No payment URL returned. Please try again.");
      window.location.href = authorizationUrl;
    } catch (e: any) {
      setError(e?.message || "Failed to initialize payment.");
      setPaying(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #080d18 0%, #0d1528 100%)",
        display: "flex",
        flexDirection: "column",
        fontFamily: "'DM Sans', sans-serif",
      }}
    >
      {/* Top bar */}
      <div
        style={{
          padding: "16px 24px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <a
          href="/tutors"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            textDecoration: "none",
          }}
        >
          <img
            src="/favicon.svg"
            alt="LinguaMarket"
            style={{ width: 28, height: 28, borderRadius: 7 }}
          />
          <span style={{ color: "white", fontWeight: 800, fontSize: 14 }}>
            LinguaMarket
          </span>
        </a>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            onClick={logout}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "7px 14px",
              borderRadius: 9,
              background: "rgba(239,68,68,0.08)",
              border: "1px solid rgba(239,68,68,0.2)",
              color: "rgba(239,68,68,0.8)",
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            <LogOut style={{ width: 13, height: 13 }} /> Sign Out
          </button>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <div style={{ width: "100%", maxWidth: 460, textAlign: "center" }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              background: "rgba(99,102,241,0.12)",
              border: "1px solid rgba(99,102,241,0.25)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            <Shield style={{ width: 32, height: 32, color: "#818cf8" }} />
          </div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "5px 14px",
              borderRadius: 20,
              background: "rgba(99,102,241,0.1)",
              border: "1px solid rgba(99,102,241,0.25)",
              marginBottom: 16,
            }}
          >
            <Clock style={{ width: 11, height: 11, color: "#a78bfa" }} />
            <span style={{ color: "#a78bfa", fontSize: 11, fontWeight: 700 }}>
              One-time · Non-refundable
            </span>
          </div>
          <h1
            style={{
              color: "white",
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: "-0.02em",
              marginBottom: 10,
            }}
          >
            Document Review & Verification
          </h1>
          <p
            style={{
              color: clr.textMuted,
              fontSize: 14,
              lineHeight: 1.7,
              maxWidth: 380,
              margin: "0 auto 28px",
            }}
          >
            We manually review your documents. <strong style={{ color: "rgba(255,255,255,0.75)" }}>This might take up to 72 hours.</strong>{" "}
            Pay the {activationFeeRegion} Pro activation fee of ${activationFeeUsd.toFixed(activationFeeUsd % 1 ? 2 : 0)} to facilitate the review and verification of your
            tutor profile.
          </p>

          <div
            style={{
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 20,
              padding: "28px 32px",
              marginBottom: 20,
            }}
          >
            <p
              style={{
                color: clr.textMuted,
                fontSize: 11,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                marginBottom: 8,
              }}
            >
              Registration Fee
            </p>
            <p
              style={{
                color: "white",
                fontSize: 52,
                fontWeight: 900,
                letterSpacing: "-0.04em",
                marginBottom: 4,
              }}
            >
              ${activationFeeUsd.toFixed(activationFeeUsd % 1 ? 2 : 0)}
            </p>
            <p
              style={{
                color: "rgba(99,102,241,0.8)",
                fontSize: 13,
                marginBottom: 24,
              }}
            >
              Pay once — keep your account forever
            </p>

            {[
              {
                icon: Zap,
                text: "Instant account activation",
                color: clr.indigo,
              },
              {
                icon: Upload,
                text: "Upload your ID or passport and get verified within 48hrs",
                color: clr.yellow,
              },
              {
                icon: Shield,
                text: "Verified tutor badge on your profile",
                color: "#a78bfa",
              },
              {
                icon: DollarSign,
                text: "Earn an average of $20/hr and set your own hourly rate",
                color: clr.green,
              },
            ].map(({ icon: Icon, text, color }) => (
              <div
                key={text}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 10,
                  textAlign: "left",
                }}
              >
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    background: `${color}18`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Icon style={{ width: 13, height: 13, color }} />
                </div>
                <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 13 }}>
                  {text}
                </span>
              </div>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }} role="group" aria-label="Choose payment provider">
            {([...(gatewayAvailabilityQ.data?.paystack ? ["paystack" as const] : []), "pesapal" as const]).map(provider => <button key={provider} type="button" onClick={() => setGateway(provider)} aria-pressed={gateway === provider}
              style={{ padding: "9px 12px", borderRadius: 10, border: `1px solid ${gateway === provider ? "rgba(129,140,248,.8)" : "rgba(255,255,255,.12)"}`, background: gateway === provider ? "rgba(99,102,241,.14)" : "transparent", color: gateway === provider ? "#c7d2fe" : "rgba(255,255,255,.55)", fontWeight: 700 }}>
              {provider === "paystack" ? "Paystack" : "PesaPal"}
            </button>)}
          </div>
          {verifying ? (
            <div
              style={{
                padding: "20px",
                background: "rgba(99,102,241,0.08)",
                border: "1px solid rgba(99,102,241,0.2)",
                borderRadius: 14,
                marginBottom: 12,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
              }}
            >
              <Loader2
                style={{ width: 18, height: 18, color: "#818cf8" }}
                className="animate-spin"
              />
              <span style={{ color: "#a5b4fc", fontSize: 14, fontWeight: 600 }}>
                Verifying your payment…
              </span>
            </div>
          ) : (
            <button
              onClick={handlePay}
              disabled={paying || initPesapalMutation.isPending || initPaystackMutation.isPending}
              style={{
                width: "100%",
                padding: "16px",
                borderRadius: 14,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                color: "white",
                border: "none",
                fontSize: 15,
                fontWeight: 700,
                cursor: paying ? "not-allowed" : "pointer",
                opacity: paying ? 0.7 : 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                marginBottom: 12,
              }}
            >
              {paying || initPesapalMutation.isPending || initPaystackMutation.isPending ? (
                <>
                  <Loader2
                    style={{ width: 18, height: 18 }}
                    className="animate-spin"
                  />{" "}
                  Redirecting to {gateway === "paystack" ? "Paystack" : "PesaPal"}…
                </>
              ) : (
                <>
                  <CreditCard style={{ width: 18, height: 18 }} /> Pay ${activationFeeUsd.toFixed(activationFeeUsd % 1 ? 2 : 0)} with
                  {gateway === "paystack" ? "Paystack" : "PesaPal"}
                </>
              )}
            </button>
          )}
          {error && (
            <p style={{ color: clr.red, fontSize: 12, marginTop: 8 }}>
              {error}
            </p>
          )}
          {registrationFeeQ.data?.country === "Kenya" && <div style={{ marginTop: 16, padding: 16, borderRadius: 14, background: "rgba(34,197,94,.06)", border: "1px solid rgba(34,197,94,.18)", textAlign: "left" }}>
            <p style={{ color: "white", fontWeight: 700, fontSize: 13 }}>Or pay directly with M-Pesa</p>
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}><input value={mpesaPhone} onChange={event => setMpesaPhone(event.target.value)} placeholder="0712345678" style={{ flex: 1, minWidth: 180, padding: "11px 12px", borderRadius: 9, border: `1px solid ${clr.border}`, background: "rgba(255,255,255,.05)", color: "white" }} /><button onClick={async () => { setMpesaMessage(""); try { const result = await stkMut.mutateAsync({ phone: mpesaPhone }); setMpesaMessage(result.message); } catch (e: any) { setMpesaMessage(e.message || "M-Pesa request failed"); } }} disabled={mpesaPhone.length < 9 || stkMut.isPending} style={{ padding: "11px 15px", borderRadius: 9, border: 0, background: "#16a34a", color: "white", fontWeight: 700 }}>{stkMut.isPending ? "Sending…" : "Send STK Push"}</button></div>
            {mpesaMessage && <p style={{ color: clr.textMuted, fontSize: 11, marginTop: 9 }}>{mpesaMessage}</p>}
          </div>}
          <p style={{ color: clr.textDim, fontSize: 11, marginTop: 12 }}>
            Cards · mobile money · bank transfer (options vary by country)
          </p>
        </div>
      </div>
    </div>
  );
}

// ── OVERVIEW ─────────────────────────────────────────────────────────────────
function OverviewTab({
  stats,
  myJobs,
  openJobsCount,
  pendingCount,
  profile,
  user,
  accountTier,
  navigate,
  isMobile,
}: any) {
  const activeJobs = myJobs.filter((s: any) => s.status === "confirmed");
  const completedCount = myJobs.filter(
    (s: any) => s.status === "completed"
  ).length;
  const displayedSessionsDone =
    stats?.dashboardSessionsDone ?? stats?.totalSessions ?? completedCount;
  const displayedActiveJobs = stats?.dashboardActiveJobs ?? activeJobs.length;
  const displayedNeedsResponse = stats?.dashboardNeedsResponse ?? pendingCount;

  const earningsChart = useMemo(() => {
    const map: Record<string, number> = {};
    const now = Date.now();
    for (let i = 7; i >= 0; i--) {
      const d = new Date(now - i * 7 * 24 * 3600 * 1000);
      map[d.toLocaleDateString(document.documentElement.lang || "en-US", { month: "short", day: "numeric" })] =
        0;
    }
    myJobs
      .filter((s: any) => s.status === "completed")
      .forEach((s: any) => {
        if (!s.startTime) return;
        const d = new Date(s.startTime);
        const weekStart = new Date(d.getTime() - d.getDay() * 86400000);
        const key = weekStart.toLocaleDateString(document.documentElement.lang || "en-US", {
          month: "short",
          day: "numeric",
        });
        if (key in map)
          map[key] +=
            (Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20");
      });
    return Object.entries(map).map(([week, amt]) => ({
      week,
      amount: parseFloat(amt.toFixed(2)),
    }));
  }, [myJobs]);

  let tutorLangs: string[] = [];
  try {
    tutorLangs = JSON.parse(profile?.languages || "[]");
  } catch {}

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h2
          style={{
            color: "white",
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: "-0.02em",
            marginBottom: 4,
          }}
        >
          Welcome back, {user?.name?.split(" ")[0] || "Tutor"} 👋
        </h2>
        <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}><p style={{ color: clr.textMuted, fontSize: 13 }}>
          Here's your teaching activity at a glance
        </p><Badge color={accountTier === "basic" ? clr.purple : clr.blue}>{accountTier === "basic" ? "Basic account" : "Pro account"}</Badge></div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)",
          gap: 14,
          marginBottom: 28,
        }}
      >
        <KpiCard
          label="Total Earned"
          value={`$${Number(stats?.totalEarned || 0).toFixed(2)}`}
          icon={DollarSign}
          color={clr.green}
          sub="All time"
        />
        <KpiCard
          label="Sessions Done"
          value={displayedSessionsDone}
          icon={CheckCircle}
          color={clr.blue}
          sub="Completed"
        />
        <KpiCard
          label="Active Jobs"
          value={displayedActiveJobs}
          icon={Briefcase}
          color={clr.indigo}
          sub="Confirmed"
        />
        <KpiCard
          label="Needs Response"
          value={displayedNeedsResponse}
          icon={Bell}
          color={displayedNeedsResponse > 0 ? clr.red : clr.yellow}
          sub="Awaiting your accept/decline"
        />
      </div>

      {openJobsCount > 0 && (
        <div
          onClick={() => navigate("jobs")}
          style={{
            background:
              "linear-gradient(135deg, rgba(99,102,241,0.12), rgba(139,92,246,0.06))",
            border: "1px solid rgba(99,102,241,0.25)",
            borderRadius: 16,
            padding: "18px 22px",
            marginBottom: 24,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: "rgba(99,102,241,0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Briefcase style={{ width: 20, height: 20, color: "#818cf8" }} />
            </div>
            <div>
              <p style={{ color: "white", fontWeight: 700, fontSize: 15 }}>
                {openJobsCount} new job{openJobsCount !== 1 ? "s" : ""}{" "}
                available
              </p>
              <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 2 }}>
                Learners are waiting for a tutor — claim a session now
              </p>
            </div>
          </div>
          <ArrowRight style={{ width: 18, height: 18, color: "#818cf8" }} />
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "1fr 280px",
          gap: 18,
          marginBottom: 24,
        }}
      >
        <div
          style={{
            background: clr.card,
            border: `1px solid ${clr.border}`,
            borderRadius: 16,
            padding: "22px 24px",
          }}
        >
          <p
            style={{
              color: clr.textMuted,
              fontSize: 12,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              marginBottom: 16,
            }}
          >
            Weekly Earnings (8 weeks)
          </p>
          <ResponsiveContainer width="100%" height={160}>
            <AreaChart
              data={earningsChart}
              margin={{ top: 0, right: 0, bottom: 0, left: -20 }}
            >
              <defs>
                <linearGradient id="earn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(255,255,255,0.04)"
              />
              <XAxis
                dataKey="week"
                tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={v => `$${v}`}
              />
              <Tooltip
                contentStyle={{
                  background: "#0e1320",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 10,
                }}
                labelStyle={{ color: "white", fontSize: 12 }}
                itemStyle={{ color: "#818cf8" }}
                formatter={(v: any) => [`$${v}`, "Earned"]}
              />
              <Area
                type="monotone"
                dataKey="amount"
                stroke="#6366f1"
                strokeWidth={2}
                fill="url(#earn)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div
          style={{
            background: clr.card,
            border: `1px solid ${clr.border}`,
            borderRadius: 16,
            padding: "22px 24px",
          }}
        >
          <p
            style={{
              color: clr.textMuted,
              fontSize: 12,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              marginBottom: 14,
            }}
          >
            Your Specialties
          </p>
          {tutorLangs.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
              {tutorLangs.map((lang: string) => (
                <span
                  key={lang}
                  style={{
                    display: "inline-block",
                    padding: "4px 11px",
                    borderRadius: 20,
                    background: "rgba(99,102,241,0.15)",
                    color: "#a5b4fc",
                    border: "1px solid rgba(99,102,241,0.3)",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {lang}
                </span>
              ))}
            </div>
          ) : (
            <p style={{ color: clr.textDim, fontSize: 12 }}>
              No languages set yet
            </p>
          )}
          <button
            onClick={() => navigate("profile")}
            style={{
              marginTop: 18,
              width: "100%",
              padding: "10px",
              background: "none",
              border: `1px solid ${clr.border}`,
              borderRadius: 10,
              color: clr.textMuted,
              fontSize: 12,
              cursor: "pointer",
              textAlign: "center",
            }}
          >
            Edit Profile →
          </button>
        </div>
      </div>

      {activeJobs.length > 0 && (
        <div
          style={{
            background: clr.card,
            border: `1px solid ${clr.border}`,
            borderRadius: 16,
            padding: "22px 24px",
          }}
        >
          <p
            style={{
              color: clr.textMuted,
              fontSize: 12,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              marginBottom: 16,
            }}
          >
            Upcoming Sessions
          </p>
          {activeJobs.slice(0, 3).map((s: any) => (
            <div
              key={s.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "14px 0",
                borderBottom: `1px solid ${clr.border}`,
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  background: "rgba(59,130,246,0.12)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <BookOpen style={{ width: 16, height: 16, color: clr.blue }} />
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ color: "white", fontWeight: 600, fontSize: 13 }}>
                  Session #{s.id}
                </p>
                <p style={{ color: clr.textMuted, fontSize: 11, marginTop: 2 }}>
                  {s.startTime
                    ? new Date(s.startTime).toLocaleString(document.documentElement.lang || "en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "—"}{" "}
                  · {s.durationMinutes} min
                </p>
              </div>
              <Badge color={s.status === "confirmed" ? clr.green : clr.yellow}>
                {s.status}
              </Badge>
            </div>
          ))}
          {activeJobs.length > 3 && (
            <button
              onClick={() => navigate("jobs")}
              style={{
                marginTop: 12,
                width: "100%",
                padding: "10px",
                background: "none",
                border: `1px solid ${clr.border}`,
                borderRadius: 10,
                color: clr.textMuted,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              View all {activeJobs.length} active jobs →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── JOBS ─────────────────────────────────────────────────────────────────────
function JobsTab({
  myJobs,
  openJobs,
  opportunities,
  translationHistory,
  accountTier,
  verification,
  shuffleOpportunities,
  opportunitiesLoading,
  applyOpportunityMutation,
  withdrawOpportunityMutation,
  claimTranslationMutation,
  submitTranslationMutation,
  claimJobMutation,
  acceptMutation,
  declineMutation,
  bidMutation,
  markCompleteMutation,
  setMeetingLinkMutation,
  meetingLinks,
  setMeetingLinks,
  refetch,
}: any) {
  const { formatMoney, currency } = useLocalization();
  const activationFeeQuery = trpc.registrationFee.getStatus.useQuery();
  const pendingJobs = myJobs.filter((s: any) => s.status === "pending");
  const initialTab =
    pendingJobs.length > 0 || accountTier === "pro"
      ? "pending"
      : "opportunities";
  const [tab, setTab] = useState<
    "opportunities" | "pending" | "open" | "active" | "past"
  >(initialTab);
  const [translationAnswers, setTranslationAnswers] = useState<
    Record<number, string>
  >({});
  const [activeTranslation, setActiveTranslation] = useState<any>(null);
  const [cooldownMessage, setCooldownMessage] = useState("");
  const [jobSearch, setJobSearch] = useState("");

  useEffect(() => {
    if (accountTier === "basic" && pendingJobs.length === 0 && tab === "pending") {
      setTab("opportunities");
    }
  }, [accountTier]);

  useEffect(() => {
    const requestedId = new URLSearchParams(window.location.search).get(
      "opportunity"
    );
    if (accountTier !== "basic" || !requestedId || opportunities.length === 0)
      return;
    setTab("opportunities");
    window.setTimeout(
      () =>
        document
          .getElementById(`opportunity-${requestedId}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      100
    );
  }, [opportunities.length]);

  const active = myJobs.filter((s: any) => s.status === "confirmed");
  const past = myJobs.filter(
    (s: any) => s.status === "completed" || s.status === "cancelled"
  );
  const completedTranslationTasks = translationHistory || [];
  const normalizedJobSearch = jobSearch.trim().toLowerCase();
  const filteredOpportunities = opportunities.filter((job: any) => {
    if (!normalizedJobSearch) return true;
    return [job.title, job.language, job.targetLanguage, job.learnerCountry, job.goal, job.sourceText, job.learnerProfile, job.opportunityType]
      .filter(Boolean)
      .some(value => String(value).toLowerCase().includes(normalizedJobSearch));
  });

  const tabStyle = (t: string) => ({
    padding: "8px 20px",
    borderRadius: 10,
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    border: "none",
    background: tab === t ? "rgba(99,102,241,0.2)" : "transparent",
    color: tab === t ? "#a5b4fc" : clr.textMuted,
  });
  const handleTranslationError = (error: any) => {
    if (/19 hours|next task/i.test(error?.message || "")) {
      setActiveTranslation(null);
      setCooldownMessage(error.message);
    } else toast.error(error?.message || "Could not complete this task");
  };

  if (accountTier === "pro" && verification?.overallStatus !== "verified") {
    const status = verification?.overallStatus || "pending";
    const rejected = status === "rejected";
    return <div>
      <SectionHeading title="Session Jobs" sub="Your Pro teaching opportunities will unlock after document verification" />
      <div style={{ background: rejected ? "rgba(239,68,68,.08)" : "rgba(245,158,11,.08)", border: `1px solid ${rejected ? "rgba(239,68,68,.28)" : "rgba(245,158,11,.28)"}`, borderRadius: 16, padding: 22, display: "flex", gap: 14, alignItems: "flex-start" }}>
        {rejected ? <AlertCircle style={{ color: clr.red, width: 25, height: 25, flexShrink: 0 }} /> : <Clock style={{ color: clr.yellow, width: 25, height: 25, flexShrink: 0 }} />}
        <div><Badge color={rejected ? clr.red : clr.yellow}>{rejected ? "Action required" : "Verification pending"}</Badge><h3 style={{ color: "white", fontSize: 18, fontWeight: 800, marginTop: 11 }}>{rejected ? "Your documents need to be resubmitted" : "Please wait while we verify your documents"}</h3><p style={{ color: clr.textMuted, fontSize: 13, lineHeight: 1.7, marginTop: 8 }}>{rejected ? (verification?.rejectionReason || "Your submitted documents were not approved. Review the requirements and upload clear replacements.") : `Your $${Number(activationFeeQuery.data?.activationFeeUsd || 1).toFixed(0)} Pro activation payment is confirmed. Session Jobs will remain locked until an administrator approves your identity documents.`}</p><p style={{ color: "#c4b5fd", fontSize: 12, marginTop: 9 }}>Current status: {status === "pending" && verification?.rejectionReason ? "Resubmitted — under review" : status.replace(/_/g, " ")}</p><button onClick={() => window.location.href = "/tutor/verification"} style={{ marginTop: 16, padding: "10px 16px", border: 0, borderRadius: 10, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", color: "white", fontWeight: 800, cursor: "pointer" }}>{rejected ? "Review and resubmit documents" : "View verification status"}</button></div>
      </div>
    </div>;
  }

  return (
    <div>
      {cooldownMessage && (
        <div onClick={() => setCooldownMessage("")} style={{ position: "fixed", inset: 0, zIndex: 510, background: "rgba(2,6,23,.8)", backdropFilter: "blur(5px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
          <div onClick={event => event.stopPropagation()} style={{ width: "100%", maxWidth: 440, background: "#111827", border: "1px solid rgba(245,158,11,.35)", borderRadius: 18, padding: 25, textAlign: "center" }}>
            <Clock style={{ width: 38, height: 38, color: clr.yellow, margin: "0 auto 13px" }} />
            <h3 style={{ color: "white", fontSize: 20, fontWeight: 800 }}>Basic task limit reached</h3>
            <p style={{ color: clr.textMuted, fontSize: 13, lineHeight: 1.7, marginTop: 10 }}>{cooldownMessage}</p>
            <p style={{ color: "#c4b5fd", fontSize: 12, marginTop: 10 }}>Upgrade to Pro for access to real learner teaching jobs.</p>
            <div style={{ display: "flex", gap: 10, marginTop: 20 }}><button onClick={() => setCooldownMessage("")} style={{ flex: 1, padding: 11, borderRadius: 10, background: "transparent", border: `1px solid ${clr.border}`, color: clr.textMuted, fontWeight: 700 }}>Close</button><button onClick={() => window.location.href = "/tutor/registration-fee?upgrade=pro"} style={{ flex: 1, padding: 11, borderRadius: 10, border: 0, background: "linear-gradient(135deg,#f59e0b,#f97316)", color: "white", fontWeight: 800 }}>Go Pro</button></div>
          </div>
        </div>
      )}
      {activeTranslation && (
        <div onClick={() => setActiveTranslation(null)} style={{ position: "fixed", inset: 0, zIndex: 500, background: "rgba(2,6,23,.78)", backdropFilter: "blur(5px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
          <div onClick={event => event.stopPropagation()} style={{ width: "100%", maxWidth: 520, background: "#111827", border: "1px solid rgba(139,92,246,.35)", borderRadius: 18, padding: 24, boxShadow: "0 24px 70px rgba(0,0,0,.45)" }}>
            <Badge color={clr.purple}>Basic · Translation task</Badge>
            <h3 style={{ color: "white", fontSize: 21, fontWeight: 800, marginTop: 14 }}>Translate “<span data-no-translate>{activeTranslation.sourceText}</span>”</h3>
            <p style={{ color: clr.textMuted, fontSize: 13, marginTop: 7 }}>English → {activeTranslation.targetLanguage}</p>
            <p style={{ color: clr.green, fontSize: 17, fontWeight: 800, marginTop: 12 }}>{formatMoney(activeTranslation.hourlyRate)} upon completion</p>
            <textarea autoFocus value={translationAnswers[activeTranslation.taskId] || ""} onChange={event => setTranslationAnswers(value => ({ ...value, [activeTranslation.taskId]: event.target.value }))} placeholder={`Enter the ${activeTranslation.targetLanguage} translation`} style={{ width: "100%", minHeight: 120, boxSizing: "border-box", resize: "vertical", marginTop: 18, padding: 13, borderRadius: 11, border: `1px solid ${clr.border}`, background: "rgba(255,255,255,.05)", color: "white", fontSize: 14 }} />
            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button onClick={() => setActiveTranslation(null)} style={{ flex: 1, padding: 11, borderRadius: 10, border: `1px solid ${clr.border}`, background: "transparent", color: clr.textMuted, fontWeight: 700 }}>Finish later</button>
              <button onClick={() => submitTranslationMutation.mutate({ taskId: activeTranslation.taskId, translation: translationAnswers[activeTranslation.taskId] || "" }, { onSuccess: () => setActiveTranslation(null), onError: handleTranslationError })} disabled={!translationAnswers[activeTranslation.taskId]?.trim() || submitTranslationMutation.isPending} style={{ flex: 1, padding: 11, borderRadius: 10, border: 0, background: "linear-gradient(135deg,#22c55e,#16a34a)", color: "white", fontWeight: 800, opacity: !translationAnswers[activeTranslation.taskId]?.trim() ? .55 : 1 }}>Submit translation</button>
            </div>
          </div>
        </div>
      )}
      <SectionHeading
        title="Session Jobs"
        sub="Accept bookings, bid on open sessions, or manage your active sessions"
      />

      <div style={{ position: "relative", marginBottom: 18, maxWidth: 680 }}>
        <Search style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", width: 17, height: 17, color: clr.textMuted }} />
        <input
          type="search"
          value={jobSearch}
          onChange={event => setJobSearch(event.target.value)}
          placeholder="Search jobs, languages, countries, or words…"
          aria-label="Search session jobs"
          style={{ width: "100%", boxSizing: "border-box", padding: "12px 14px 12px 42px", borderRadius: 12, border: `1px solid ${clr.border}`, background: clr.card, color: "white", fontSize: 13, outline: "none" }}
        />
      </div>

      <div
        style={{
          display: "flex",
          gap: 6,
          marginBottom: 24,
          background: "rgba(255,255,255,0.03)",
          borderRadius: 12,
          padding: 4,
          width: "fit-content",
          flexWrap: "wrap",
        }}
      >
        {accountTier === "basic" && (
          <button
            style={tabStyle("opportunities")}
            onClick={() => setTab("opportunities")}
          >
            Language Opportunities ({opportunities.length})
          </button>
        )}
        <button style={tabStyle("pending")} onClick={() => setTab("pending")}>
          Needs Response{" "}
          {pendingJobs.length > 0 && (
            <span
              style={{
                background: "#ef4444",
                color: "white",
                borderRadius: 10,
                padding: "1px 7px",
                fontSize: 10,
                fontWeight: 800,
                marginLeft: 6,
              }}
            >
              {pendingJobs.length}
            </span>
          )}
        </button>
        <button style={tabStyle("open")} onClick={() => setTab("open")}>
          Open Bids{" "}
          {openJobs.length > 0 && (
            <span
              style={{
                background: clr.indigo,
                color: "white",
                borderRadius: 10,
                padding: "1px 7px",
                fontSize: 10,
                fontWeight: 800,
                marginLeft: 6,
              }}
            >
              {openJobs.length}
            </span>
          )}
        </button>
        <button style={tabStyle("active")} onClick={() => setTab("active")}>
          My Active ({active.length})
        </button>
        <button style={tabStyle("past")} onClick={() => setTab("past")}>
          History ({past.length + completedTranslationTasks.length})
        </button>
      </div>

      {accountTier === "basic" && tab === "opportunities" && (
        <div>
          <div
            style={{
              padding: "12px 14px",
              borderRadius: 12,
              background: "rgba(59,130,246,.08)",
              border: "1px solid rgba(59,130,246,.18)",
              color: "#93c5fd",
              fontSize: 12,
              marginBottom: 16,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <span>
              Apply to join a tutor queue. An application is not a confirmed
              booking; LinguaMarket will contact queued tutors when a compatible
              learner request becomes available.
            </span>
            <button
              onClick={shuffleOpportunities}
              disabled={opportunitiesLoading}
              style={{
                padding: "8px 13px",
                borderRadius: 9,
                border: "1px solid rgba(99,102,241,.4)",
                background: "rgba(99,102,241,.18)",
                color: "#c7d2fe",
                fontWeight: 700,
                cursor: opportunitiesLoading ? "wait" : "pointer",
              }}
            >
              {opportunitiesLoading ? "Shuffling…" : "Shuffle jobs"}
            </button>
          </div>
          {filteredOpportunities.length === 0 && (
            <div style={{ padding: "42px 20px", textAlign: "center", color: clr.textMuted, background: clr.card, border: `1px dashed ${clr.border}`, borderRadius: 14 }}>No opportunities match “{jobSearch}”.</div>
          )}
          {filteredOpportunities.map((job: any) => (
            <div
              id={`opportunity-${job.id}`}
              key={job.id}
              style={{
                background: clr.card,
                border: `1px solid ${job.applicationStatus === "queued" || job.task ? "rgba(34,197,94,.3)" : clr.border}`,
                borderRadius: 15,
                padding: "18px 20px",
                marginBottom: 12,
                scrollMarginTop: 24,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div style={{ marginBottom: 7 }}>
                    <Badge
                      color={
                        job.opportunityType === "translation"
                          ? clr.purple
                          : clr.blue
                      }
                    >
                      {job.opportunityType === "translation"
                        ? "Basic · Translation"
                        : "Pro · Teaching"}
                    </Badge>
                  </div>
                  <p style={{ color: "white", fontSize: 15, fontWeight: 750 }}>
                    {job.title}
                  </p>
                  <p
                    style={{ color: clr.textMuted, fontSize: 12, marginTop: 5 }}
                  >
                    {job.learnerProfile}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: 7,
                      flexWrap: "wrap",
                      marginTop: 10,
                    }}
                  >
                    <Badge color={clr.indigo}>
                      {job.opportunityType === "translation"
                        ? `${job.language} → ${job.targetLanguage}`
                        : job.language}
                    </Badge>
                    <Badge color={clr.blue}>{job.learnerCountry}</Badge>
                    <Badge color={clr.yellow}>{job.level}</Badge>
                  </div>
                  <p
                    style={{
                      color: "rgba(255,255,255,.55)",
                      fontSize: 12,
                      marginTop: 10,
                    }}
                  >
                    Goal: {job.goal}
                  </p>
                </div>
                <div style={{ textAlign: "right", minWidth: 180 }}>
                  <p
                    style={{ color: clr.green, fontSize: 20, fontWeight: 800 }}
                  >
                    {formatMoney(job.hourlyRate)}
                    /{job.opportunityType === "translation" ? "task" : "hr"}
                  </p>
                  {job.task?.status === "completed" ? (
                    <Badge color={clr.green}>Completed · Paid</Badge>
                  ) : job.task?.status === "submitted" ? (
                    <Badge color={clr.green}>Submitted</Badge>
                  ) : job.task?.status === "claimed" ? (
                    <div style={{ marginTop: 9 }}>
                      <input
                        value={translationAnswers[job.task.id] || ""}
                        onChange={e =>
                          setTranslationAnswers(v => ({
                            ...v,
                            [job.task.id]: e.target.value,
                          }))
                        }
                        placeholder={`Type the ${job.targetLanguage} translation`}
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "9px 10px",
                          borderRadius: 8,
                          border: `1px solid ${clr.border}`,
                          background: "rgba(255,255,255,.05)",
                          color: "white",
                          marginBottom: 7,
                        }}
                      />
                      <button
                        onClick={() =>
                          submitTranslationMutation.mutate({ taskId: job.task.id, translation: translationAnswers[job.task.id] || "" }, { onError: handleTranslationError })
                        }
                        disabled={
                          !translationAnswers[job.task.id]?.trim() ||
                          submitTranslationMutation.isPending
                        }
                        style={{
                          padding: "9px 14px",
                          borderRadius: 9,
                          background: "linear-gradient(135deg,#22c55e,#16a34a)",
                          color: "white",
                          border: 0,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Submit task
                      </button>
                    </div>
                  ) : job.applicationStatus === "queued" ? (
                    <>
                      <Badge color={clr.green}>Queued</Badge>
                      <button
                        onClick={() =>
                          withdrawOpportunityMutation.mutate({
                            opportunityId: job.id,
                          })
                        }
                        style={{
                          display: "block",
                          marginTop: 9,
                          background: "none",
                          border: 0,
                          color: clr.textMuted,
                          fontSize: 11,
                          cursor: "pointer",
                        }}
                      >
                        Withdraw
                      </button>
                    </>
                  ) : job.opportunityType === "translation" ? (
                    <button
                      onClick={async () => {
                        try {
                          await startTranslationTask({
                            job,
                            claim: claimTranslationMutation.mutateAsync,
                            open: setActiveTranslation,
                          });
                        } catch (error: any) {
                          if (/19 hours|next task/i.test(error.message || "")) setCooldownMessage(error.message);
                          else toast.error(error.message || "Could not start this task");
                        }
                      }}
                      disabled={claimTranslationMutation.isPending}
                      style={{
                        marginTop: 8,
                        padding: "9px 16px",
                        borderRadius: 9,
                        background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                        color: "white",
                        border: 0,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Start translation
                    </button>
                  ) : (
                    <button
                      onClick={() =>
                        (window.location.href =
                          "/tutor/registration-fee?upgrade=pro")
                      }
                      style={{
                        marginTop: 8,
                        padding: "9px 16px",
                        borderRadius: 9,
                        background: "linear-gradient(135deg,#f59e0b,#f97316)",
                        color: "white",
                        border: 0,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Start Pro
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "pending" && (
        <div>
          {pendingJobs.length === 0 ? (
            <div
              style={{
                padding: "60px 20px",
                textAlign: "center",
                background: clr.card,
                border: `1px dashed ${clr.border}`,
                borderRadius: 16,
              }}
            >
              <CheckCircle
                style={{
                  width: 36,
                  height: 36,
                  color: "rgba(255,255,255,0.08)",
                  margin: "0 auto 12px",
                }}
              />
              <p
                style={{ color: clr.textMuted, fontSize: 14, fontWeight: 600 }}
              >
                No pending bookings
              </p>
              <p style={{ color: clr.textDim, fontSize: 12, marginTop: 6 }}>
                When a learner books and pays for a session with you, it will
                appear here for your acceptance
              </p>
            </div>
          ) : (
            pendingJobs.map((s: any) => {
              const earning = (
                (Number(s.durationMinutes) / 60) *
                parseFloat(s.agreedRate || "20")
              ).toFixed(0);
              const deadline = s.acceptanceDeadline
                ? new Date(s.acceptanceDeadline)
                : null;
              const expired = deadline && deadline < new Date();
              return (
                <div
                  key={s.id}
                  style={{
                    background: "rgba(234,179,8,0.04)",
                    border: "1px solid rgba(234,179,8,0.25)",
                    borderRadius: 16,
                    padding: "20px 22px",
                    marginBottom: 12,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      marginBottom: 14,
                    }}
                  >
                    <div>
                      <p
                        style={{
                          color: "white",
                          fontWeight: 700,
                          fontSize: 14,
                          marginBottom: 3,
                        }}
                      >
                        Session #{s.id} — Payment Confirmed
                      </p>
                      <p
                        style={{
                          color: clr.textMuted,
                          fontSize: 12,
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        <Clock style={{ width: 12, height: 12 }} />
                        {s.startTime
                          ? new Date(s.startTime).toLocaleString(document.documentElement.lang || "en-US", {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}{" "}
                        · {s.durationMinutes} min
                      </p>
                      {deadline && (
                        <p
                          style={{
                            color: expired ? "#ef4444" : "#eab308",
                            fontSize: 11,
                            marginTop: 4,
                          }}
                        >
                          {expired
                            ? "Deadline passed — session may go to open bids"
                            : `Accept by: ${deadline.toLocaleString(document.documentElement.lang || "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`}
                        </p>
                      )}
                    </div>
                    <p
                      style={{
                        color: clr.green,
                        fontWeight: 800,
                        fontSize: 22,
                      }}
                    >
                      ${earning}
                    </p>
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 8,
                    }}
                  >
                    <button
                      onClick={() =>
                        acceptMutation.mutate(
                          { sessionId: s.id },
                          { onSuccess: () => refetch() }
                        )
                      }
                      disabled={acceptMutation.isPending}
                      style={{
                        padding: "11px",
                        borderRadius: 10,
                        background: "rgba(34,197,94,0.15)",
                        color: clr.green,
                        border: "1px solid rgba(34,197,94,0.3)",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      <CheckCircle style={{ width: 14, height: 14 }} /> Accept
                    </button>
                    <button
                      onClick={() =>
                        declineMutation.mutate(
                          { sessionId: s.id },
                          { onSuccess: () => refetch() }
                        )
                      }
                      disabled={declineMutation.isPending}
                      style={{
                        padding: "11px",
                        borderRadius: 10,
                        background: "rgba(239,68,68,0.1)",
                        color: clr.red,
                        border: "1px solid rgba(239,68,68,0.25)",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      <XCircle style={{ width: 14, height: 14 }} /> Decline
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "open" && (
        <div>
          {openJobs.length === 0 ? (
            <div
              style={{
                padding: "60px 20px",
                textAlign: "center",
                background: clr.card,
                border: `1px dashed ${clr.border}`,
                borderRadius: 16,
              }}
            >
              <Briefcase
                style={{
                  width: 36,
                  height: 36,
                  color: "rgba(255,255,255,0.08)",
                  margin: "0 auto 12px",
                }}
              />
              <p
                style={{ color: clr.textMuted, fontSize: 14, fontWeight: 600 }}
              >
                No open sessions right now
              </p>
              <p style={{ color: clr.textDim, fontSize: 12, marginTop: 6 }}>
                Sessions whose tutor declined or whose deadline expired appear
                here for bidding
              </p>
            </div>
          ) : (
            openJobs.map((s: any) => (
              <div
                key={s.id}
                style={{
                  background: "rgba(99,102,241,0.04)",
                  border: "1px solid rgba(99,102,241,0.15)",
                  borderRadius: 16,
                  padding: "20px 22px",
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 10,
                          background: "rgba(99,102,241,0.15)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Users
                          style={{ width: 16, height: 16, color: "#818cf8" }}
                        />
                      </div>
                      <div>
                        <p
                          style={{
                            color: "white",
                            fontWeight: 700,
                            fontSize: 14,
                          }}
                        >
                          {s.learnerName || "Learner"}
                        </p>
                        <p style={{ color: clr.textMuted, fontSize: 11 }}>
                          Session #{s.id}
                        </p>
                      </div>
                    </div>
                    {s.targetLanguage && (
                      <span
                        style={{
                          display: "inline-block",
                          padding: "3px 10px",
                          borderRadius: 20,
                          background: "rgba(99,102,241,0.18)",
                          color: "#a5b4fc",
                          border: "1px solid rgba(99,102,241,0.3)",
                          fontSize: 11,
                          fontWeight: 700,
                          marginBottom: 6,
                        }}
                      >
                        {s.targetLanguage}
                      </span>
                    )}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        color: clr.textMuted,
                        fontSize: 12,
                        marginTop: 4,
                      }}
                    >
                      <Clock style={{ width: 12, height: 12, flexShrink: 0 }} />
                      {s.startTime
                        ? new Date(s.startTime).toLocaleString(document.documentElement.lang || "en-US", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Flexible"}{" "}
                      · {s.durationMinutes} min
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p
                      style={{
                        color: "white",
                        fontWeight: 800,
                        fontSize: 22,
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {formatMoney((Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20"))}
                    </p>
                    <p
                      style={{
                        color: clr.textMuted,
                        fontSize: 11,
                        marginTop: 2,
                      }}
                    >
                      {currency} · {s.durationMinutes} min
                    </p>
                  </div>
                </div>
                <button
                  onClick={() =>
                    bidMutation.mutate(
                      { sessionId: s.id },
                      { onSuccess: () => refetch() }
                    )
                  }
                  disabled={bidMutation.isPending}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: 11,
                    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                    color: "white",
                    border: "none",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: bidMutation.isPending ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    opacity: bidMutation.isPending ? 0.7 : 1,
                  }}
                >
                  {bidMutation.isPending ? (
                    <Loader2
                      style={{ width: 14, height: 14 }}
                      className="animate-spin"
                    />
                  ) : (
                    <CheckCircle style={{ width: 14, height: 14 }} />
                  )}
                  Bid on This Session — {formatMoney((Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20"))}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "active" && (
        <div>
          {active.length === 0 ? (
            <div
              style={{
                padding: "60px 20px",
                textAlign: "center",
                background: clr.card,
                border: `1px dashed ${clr.border}`,
                borderRadius: 16,
              }}
            >
              <BookOpen
                style={{
                  width: 36,
                  height: 36,
                  color: "rgba(255,255,255,0.08)",
                  margin: "0 auto 12px",
                }}
              />
              <p
                style={{ color: clr.textMuted, fontSize: 14, fontWeight: 600 }}
              >
                No active sessions
              </p>
              <p style={{ color: clr.textDim, fontSize: 12, marginTop: 6 }}>
                Claim an open job to get started
              </p>
            </div>
          ) : (
            active.map((s: any) => (
              <div
                key={s.id}
                style={{
                  background: "rgba(34,197,94,0.04)",
                  border: "1px solid rgba(34,197,94,0.15)",
                  borderRadius: 16,
                  padding: "20px 22px",
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <p
                      style={{
                        color: "white",
                        fontWeight: 700,
                        fontSize: 14,
                        marginBottom: 4,
                      }}
                    >
                      Session #{s.id}
                    </p>
                    <p
                      style={{
                        color: clr.textMuted,
                        fontSize: 12,
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <Clock style={{ width: 12, height: 12 }} />
                      {s.startTime
                        ? new Date(s.startTime).toLocaleString(document.documentElement.lang || "en-US", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}{" "}
                      · {s.durationMinutes} min
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p
                      style={{ color: "white", fontWeight: 800, fontSize: 18 }}
                    >
                      {formatMoney((Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20"))}
                    </p>
                    <Badge color={clr.green}>confirmed</Badge>
                  </div>
                </div>

                <CallRoom
                  sessionId={s.id}
                  meetingLink={s.meetingLink || null}
                  sessionStatus={s.status}
                />

                <button
                  onClick={() =>
                    markCompleteMutation.mutate({ sessionId: s.id })
                  }
                  disabled={markCompleteMutation.isPending}
                  style={{
                    width: "100%",
                    padding: "11px",
                    borderRadius: 11,
                    background: "rgba(34,197,94,0.1)",
                    color: clr.green,
                    border: `1px solid rgba(34,197,94,0.2)`,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <CheckCircle style={{ width: 14, height: 14 }} /> Mark Session
                  as Complete
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "past" && (
        <div>
          {past.length === 0 && completedTranslationTasks.length === 0 ? (
            <div
              style={{
                padding: "60px 20px",
                textAlign: "center",
                background: clr.card,
                border: `1px dashed ${clr.border}`,
                borderRadius: 16,
              }}
            >
              <p style={{ color: clr.textMuted, fontSize: 13 }}>
                No past sessions yet
              </p>
            </div>
          ) : (<>
            {completedTranslationTasks.map((task: any) => <div key={`translation-${task.id}`} style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 14, padding: "16px 20px", marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><div><p style={{ color: "white", fontWeight: 600, fontSize: 13 }}>Translation task #{task.id}</p><p style={{ color: clr.textMuted, fontSize: 11, marginTop: 3 }}>“{task.sourceText}” · {task.sourceLanguage || "English"} → {task.targetLanguage}</p></div><div style={{ textAlign: "right" }}><p style={{ color: clr.green, fontWeight: 700, fontSize: 13 }}>+{formatMoney(task.netReward || task.reward)}</p>{task.platformFee && <p style={{ color: clr.textMuted, fontSize: 10 }}>20% fee: {formatMoney(task.platformFee)}</p>}<Badge color={clr.green}>completed</Badge></div></div>)}
            {past.map((s: any) => (
              <div
                key={s.id}
                style={{
                  background: clr.card,
                  border: `1px solid ${clr.border}`,
                  borderRadius: 14,
                  padding: "16px 20px",
                  marginBottom: 10,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <p style={{ color: "white", fontWeight: 600, fontSize: 13 }}>
                    Session #{s.id}
                  </p>
                  <p
                    style={{ color: clr.textMuted, fontSize: 11, marginTop: 3 }}
                  >
                    {s.startTime
                      ? new Date(s.startTime).toLocaleDateString(document.documentElement.lang || "en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "—"}{" "}
                    · {s.durationMinutes} min
                  </p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <p
                    style={{
                      color: s.status === "completed" ? clr.green : clr.red,
                      fontWeight: 700,
                      fontSize: 13,
                    }}
                  >
                    {s.status === "completed"
                      ? `+${formatMoney((Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20"))}`
                      : "Cancelled"}
                  </p>
                  <Badge color={s.status === "completed" ? clr.green : clr.red}>
                    {s.status}
                  </Badge>
                </div>
              </div>
            ))}</>
          )}
        </div>
      )}
    </div>
  );
}

// ── PROFILE ──────────────────────────────────────────────────────────────────
function ProfileTab({ profile, user, refetch, isMobile }: any) {
  const [bio, setBio] = useState("");
  const [yearsExp, setYearsExp] = useState("");
  const [qualification, setQualification] = useState("");
  const [hourlyRate, setHourlyRate] = useState("20");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [cvUrl, setCvUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [cvUploading, setCvUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const cvRef = useRef<HTMLInputElement>(null);

  let tutorLangs: string[] = [];
  try {
    tutorLangs = JSON.parse(profile?.languages || "[]");
  } catch {}

  const updateMutation = trpc.user.updateTutorProfile.useMutation({
    onSuccess: () => {
      setSaved(true);
      refetch();
      setTimeout(() => setSaved(false), 3000);
    },
    onError: e => setSaveError(e.message),
  });

  useEffect(() => {
    if (profile) {
      setBio(profile.bio || "");
      setYearsExp(String(profile.yearsOfExperience || ""));
      setQualification(profile.qualification || "");
      setHourlyRate(String(profile.hourlyRate || "20"));
      setAvatarUrl(profile.avatarUrl || null);
      setCvUrl(profile.cvUrl || null);
    }
  }, [profile]);

  const uploadFile = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async e => {
        try {
          const base64 = (e.target?.result as string).split(",")[1];
          const res = await fetch("/api/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              data: base64,
              filename: file.name,
              mimeType: file.type,
            }),
          });
          const { fileUrl } = await res.json();
          resolve(fileUrl);
        } catch (err) {
          reject(err);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAvatarUpload = async (file: File) => {
    setUploading(true);
    try {
      setAvatarUrl(await uploadFile(file));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = () => {
    setSaveError("");
    updateMutation.mutate({
      bio,
      languages: tutorLangs,
      yearsOfExperience: parseInt(yearsExp) || 0,
      qualification,
      hourlyRate: (parseFloat(hourlyRate) || 5).toFixed(2),
      avatarUrl: avatarUrl || undefined,
      cvUrl: cvUrl || undefined,
    });
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          marginBottom: 24,
        }}
      >
        <SectionHeading
          title="Your Profile"
          sub="How learners see you — keep it complete to get more jobs"
        />
        <div style={{ display: "flex", gap: 10 }}>
          <a
            href={`/tutor/${user?.id}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "9px 16px",
              borderRadius: 10,
              background: "rgba(255,255,255,0.04)",
              border: `1px solid ${clr.border}`,
              color: clr.textMuted,
              fontSize: 13,
              textDecoration: "none",
            }}
          >
            <ExternalLink style={{ width: 13, height: 13 }} /> Preview
          </a>
          <button
            onClick={handleSave}
            disabled={updateMutation.isPending}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "9px 20px",
              borderRadius: 10,
              background: saved
                ? "rgba(34,197,94,0.15)"
                : "linear-gradient(135deg, #6366f1, #8b5cf6)",
              color: saved ? clr.green : "white",
              border: saved ? `1px solid rgba(34,197,94,0.3)` : "none",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {updateMutation.isPending ? (
              <>
                <Loader2
                  style={{ width: 14, height: 14 }}
                  className="animate-spin"
                />{" "}
                Saving…
              </>
            ) : saved ? (
              <>
                <CheckCircle style={{ width: 14, height: 14 }} /> Saved!
              </>
            ) : (
              <>
                <Save style={{ width: 14, height: 14 }} /> Save Changes
              </>
            )}
          </button>
        </div>
      </div>
      {saveError && (
        <div
          style={{
            padding: "10px 16px",
            borderRadius: 10,
            background: "rgba(239,68,68,0.08)",
            border: "1px solid rgba(239,68,68,0.2)",
            color: clr.red,
            fontSize: 13,
            marginBottom: 18,
          }}
        >
          {saveError}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "260px 1fr",
          gap: 18,
        }}
      >
        {/* Left: avatar + specialties */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            style={{
              background: clr.card,
              border: `1px solid ${clr.border}`,
              borderRadius: 18,
              padding: "28px 20px",
              textAlign: "center",
            }}
          >
            <div
              style={{
                position: "relative",
                display: "inline-block",
                marginBottom: 16,
              }}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Profile photo"
                  style={{
                    width: 100,
                    height: 100,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "3px solid rgba(99,102,241,0.4)",
                    display: "block",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 100,
                    height: 100,
                    borderRadius: "50%",
                    background:
                      "linear-gradient(135deg, rgba(99,102,241,0.25), rgba(139,92,246,0.15))",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 38,
                    fontWeight: 800,
                    color: "#818cf8",
                    border: "3px solid rgba(99,102,241,0.2)",
                  }}
                >
                  {user?.name?.charAt(0)?.toUpperCase() || "T"}
                </div>
              )}
              <button
                onClick={() => fileRef.current?.click()}
                style={{
                  position: "absolute",
                  bottom: 4,
                  right: 4,
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                  border: "2px solid #080d18",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                {uploading ? (
                  <Loader2
                    style={{ width: 14, height: 14, color: "white" }}
                    className="animate-spin"
                  />
                ) : (
                  <Camera style={{ width: 14, height: 14, color: "white" }} />
                )}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={e => {
                  if (e.target.files?.[0])
                    handleAvatarUpload(e.target.files[0]);
                }}
              />
            </div>
            <p style={{ color: "white", fontWeight: 800, fontSize: 16 }}>
              {user?.name || "Your Name"}
            </p>
            <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 4 }}>
              Language Tutor · ${hourlyRate || profile?.hourlyRate || "20"}/hr
            </p>
            {profile?.isVerified && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  marginTop: 12,
                  padding: "4px 12px",
                  borderRadius: 20,
                  background: "rgba(34,197,94,0.12)",
                  color: clr.green,
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                <CheckCircle style={{ width: 11, height: 11 }} /> Verified
              </div>
            )}
            <p style={{ color: clr.textDim, fontSize: 11, marginTop: 14 }}>
              Click the camera icon to upload your photo
            </p>
          </div>

          {/* Specialty languages — read-only from signup */}
          <div
            style={{
              background: clr.card,
              border: `1px solid ${clr.border}`,
              borderRadius: 14,
              padding: "18px 20px",
            }}
          >
            <p
              style={{
                color: clr.textMuted,
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 10,
              }}
            >
              Specialty Languages
            </p>
            {tutorLangs.length > 0 ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {tutorLangs.map((lang: string) => (
                  <span
                    key={lang}
                    style={{
                      display: "inline-block",
                      padding: "4px 11px",
                      borderRadius: 20,
                      background: "rgba(99,102,241,0.15)",
                      color: "#a5b4fc",
                      border: "1px solid rgba(99,102,241,0.3)",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {lang}
                  </span>
                ))}
              </div>
            ) : (
              <p style={{ color: clr.textDim, fontSize: 12 }}>
                No languages set
              </p>
            )}
            <p style={{ color: clr.textDim, fontSize: 11, marginTop: 10 }}>
              Set during signup · Contact support to change
            </p>
          </div>

          <div
            style={{
              background:
                "linear-gradient(135deg, rgba(99,102,241,0.1), rgba(139,92,246,0.05))",
              border: "1px solid rgba(99,102,241,0.18)",
              borderRadius: 14,
              padding: "16px 18px",
            }}
          >
            <p
              style={{
                color: clr.textMuted,
                fontSize: 11,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 8,
              }}
            >
              Hourly Rate
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span
                style={{
                  color: "rgba(255,255,255,0.5)",
                  fontSize: 22,
                  fontWeight: 700,
                }}
              >
                $
              </span>
              <input
                type="number"
                min="5"
                step="1"
                value={hourlyRate}
                onChange={e => setHourlyRate(e.target.value)}
                style={{
                  width: "80px",
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(99,102,241,0.3)",
                  borderRadius: 8,
                  color: "white",
                  fontSize: 26,
                  fontWeight: 800,
                  padding: "4px 8px",
                  outline: "none",
                  textAlign: "center",
                }}
              />
              <span style={{ color: clr.textMuted, fontSize: 14 }}>/hr</span>
            </div>
            <p style={{ color: clr.textDim, fontSize: 11, marginTop: 6 }}>
              Set your own rate · min $5
            </p>
          </div>
        </div>

        {/* Right: form */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            style={{
              background: clr.card,
              border: `1px solid ${clr.border}`,
              borderRadius: 14,
              padding: "20px 22px",
            }}
          >
            <label
              style={{
                color: clr.textMuted,
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                display: "block",
                marginBottom: 10,
              }}
            >
              Bio
            </label>
            <textarea
              value={bio}
              onChange={e => setBio(e.target.value)}
              rows={5}
              placeholder="Describe your teaching style, background, languages you teach, and why learners love your sessions…"
              style={{
                width: "100%",
                padding: "12px 14px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.04)",
                border: `1px solid ${clr.border}`,
                color: "white",
                fontSize: 14,
                lineHeight: 1.6,
                resize: "vertical",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            <p style={{ color: clr.textDim, fontSize: 11, marginTop: 6 }}>
              {bio.length} chars · aim for 150–400
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
              gap: 14,
            }}
          >
            <div
              style={{
                background: clr.card,
                border: `1px solid ${clr.border}`,
                borderRadius: 14,
                padding: "18px 20px",
              }}
            >
              <label
                style={{
                  color: clr.textMuted,
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  display: "block",
                  marginBottom: 10,
                }}
              >
                Years of Experience
              </label>
              <select
                value={yearsExp}
                onChange={e => setYearsExp(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 10px",
                  borderRadius: 9,
                  background: "rgba(255,255,255,0.04)",
                  border: `1px solid ${clr.border}`,
                  color: "white",
                  fontSize: 14,
                  outline: "none",
                }}
              >
                <option value="">Select</option>
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(y => (
                  <option key={y} value={y}>
                    {y} yr{y !== "1" ? "s" : ""}
                  </option>
                ))}
                <option value="10">10+ years</option>
              </select>
            </div>
            <div
              style={{
                background: clr.card,
                border: `1px solid ${clr.border}`,
                borderRadius: 14,
                padding: "18px 20px",
              }}
            >
              <label
                style={{
                  color: clr.textMuted,
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  display: "block",
                  marginBottom: 10,
                }}
              >
                Qualification
              </label>
              <input
                type="text"
                value={qualification}
                onChange={e => setQualification(e.target.value)}
                placeholder="e.g. TEFL, BA Linguistics…"
                style={{
                  width: "100%",
                  padding: "9px 10px",
                  borderRadius: 9,
                  background: "rgba(255,255,255,0.04)",
                  border: `1px solid ${clr.border}`,
                  color: "white",
                  fontSize: 14,
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />
            </div>
          </div>

          <div
            style={{
              background: clr.card,
              border: `1px solid ${clr.border}`,
              borderRadius: 14,
              padding: "20px 22px",
            }}
          >
            <label
              style={{
                color: clr.textMuted,
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                display: "block",
                marginBottom: 4,
              }}
            >
              CV / Resume
            </label>
            <p style={{ color: clr.textDim, fontSize: 12, marginBottom: 14 }}>
              PDF or Word · Max 10MB
            </p>
            {cvUrl && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: "rgba(34,197,94,0.06)",
                  border: "1px solid rgba(34,197,94,0.18)",
                  marginBottom: 12,
                }}
              >
                <FileText
                  style={{
                    width: 16,
                    height: 16,
                    color: clr.green,
                    flexShrink: 0,
                  }}
                />
                <a
                  href={cvUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    color: clr.green,
                    fontSize: 12,
                    textDecoration: "underline",
                    flex: 1,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {cvUrl.split("/").pop()}
                </a>
                <button
                  onClick={() => setCvUrl(null)}
                  style={{
                    background: "none",
                    border: "none",
                    color: clr.textMuted,
                    cursor: "pointer",
                    fontSize: 18,
                    lineHeight: 1,
                  }}
                >
                  ×
                </button>
              </div>
            )}
            <input
              ref={cvRef}
              type="file"
              accept=".pdf,.doc,.docx"
              style={{ display: "none" }}
              onChange={e => {
                if (e.target.files?.[0]) {
                  setCvUploading(true);
                  uploadFile(e.target.files[0])
                    .then(setCvUrl)
                    .finally(() => setCvUploading(false));
                }
              }}
            />
            <button
              onClick={() => cvRef.current?.click()}
              disabled={cvUploading}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 16px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.04)",
                border: `1px dashed rgba(255,255,255,0.12)`,
                color: clr.textMuted,
                fontSize: 13,
                cursor: cvUploading ? "not-allowed" : "pointer",
                width: "100%",
                justifyContent: "center",
              }}
            >
              {cvUploading ? (
                <>
                  <Loader2
                    style={{ width: 13, height: 13 }}
                    className="animate-spin"
                  />{" "}
                  Uploading…
                </>
              ) : (
                <>
                  <Upload style={{ width: 13, height: 13 }} />{" "}
                  {cvUrl ? "Replace CV" : "Upload CV"}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── EARNINGS ─────────────────────────────────────────────────────────────────
function EarningsTab({ earnings, payouts, isMobile, refetch, accountTier, navigate, goToReferrals }: any) {
  const [payoutMethod, setPayoutMethod] = useState<"mpesa" | "paypal" | "bank">("mpesa");
  const [phone, setPhone] = useState("");
  const [paypalEmail, setPaypalEmail] = useState("");
  const [bankDetails, setBankDetails] = useState("");
  const [amount, setAmount] = useState("");
  const [reqStatus, setReqStatus] = useState<
    "idle" | "loading" | "done" | "error"
  >("idle");
  const [requestError, setRequestError] = useState("");
  const mpesaMut = trpc.mpesaPayouts.request.useMutation();

  const destinationReady = payoutMethod === "mpesa" ? Boolean(phone) : payoutMethod === "paypal" ? Boolean(paypalEmail) : bankDetails.trim().length >= 10;
  const handlePayout = async () => {
    if (!destinationReady || !amount) return;
    const requestedAmount = Number(amount);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      setRequestError("Enter a valid payout amount.");
      setReqStatus("error");
      return;
    }
    if (requestedAmount > balance) {
      setRequestError(`Insufficient wallet balance. Your available balance is $${balance.toFixed(2)}.`);
      setReqStatus("error");
      return;
    }
    setReqStatus("loading");
    setRequestError("");
    try {
      await mpesaMut.mutateAsync({ method: payoutMethod, phone: phone || undefined, paypalEmail: paypalEmail || undefined, bankDetails: bankDetails || undefined, amount: requestedAmount });
      setReqStatus("done");
      setPhone("");
      setPaypalEmail("");
      setBankDetails("");
      setAmount("");
      refetch?.();
    } catch (error: any) {
      setRequestError(error?.message || "Request failed. Please try again.");
      setReqStatus("error");
    }
  };

  const balance = parseFloat(
    earnings?.walletBalance || earnings?.totalEarned || "0"
  );

  return (
    <div>
      <SectionHeading
        title="Earnings & Payouts"
        sub="Your lifetime earnings and withdrawal history"
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(3, 1fr)",
          gap: 14,
          marginBottom: 28,
        }}
      >
        <KpiCard
          label="Total Earned"
          value={`$${Number(earnings?.totalEarned || 0).toFixed(2)}`}
          icon={DollarSign}
          color={clr.green}
        />
        <KpiCard
          label="Pending Payout"
          value={`$${Number(earnings?.pendingPayouts || 0).toFixed(2)}`}
          icon={Clock}
          color={clr.yellow}
        />
        <KpiCard
          label="Sessions Done"
          value={earnings?.totalSessions || 0}
          icon={CheckCircle}
          color={clr.blue}
        />
      </div>

      {/* Withdrawal form */}
      <div
        style={{
          background: clr.card,
          border: `1px solid ${clr.border}`,
          borderRadius: 16,
          padding: "22px 24px",
          marginBottom: 20,
        }}
      >
        <p
          style={{
            color: "white",
            fontWeight: 700,
            fontSize: 14,
            marginBottom: 4,
          }}
        >
          Request a payout
        </p>
        <p style={{ color: clr.textMuted, fontSize: 12, marginBottom: 18 }}>
          Choose M-Pesa, PayPal, or bank transfer. PayPal and bank requests are reviewed before processing.
        </p>
        <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
          {(["mpesa", "paypal", "bank"] as const).map(method => <button key={method} onClick={() => setPayoutMethod(method)} style={{ padding: "9px 15px", borderRadius: 9, border: `1px solid ${payoutMethod === method ? "rgba(99,102,241,.65)" : clr.border}`, background: payoutMethod === method ? "rgba(99,102,241,.2)" : "rgba(255,255,255,.03)", color: payoutMethod === method ? "#c7d2fe" : clr.textMuted, fontWeight: 700, textTransform: "capitalize" }}>{method === "mpesa" ? "M-Pesa" : method === "paypal" ? "PayPal" : "Bank transfer"}</button>)}
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            <p style={{ color: clr.textMuted, fontSize: 11, marginBottom: 6 }}>
              {payoutMethod === "mpesa" ? "M-Pesa Phone Number" : payoutMethod === "paypal" ? "PayPal Email Address" : "Bank Account Details"}
            </p>
            {payoutMethod === "bank" ? <textarea value={bankDetails} onChange={e => setBankDetails(e.target.value)} placeholder="Bank name, account holder, account number, branch and SWIFT/BIC" style={{ width: "100%", minHeight: 72, background: "rgba(255,255,255,0.06)", border: `1px solid ${clr.border2}`, borderRadius: 10, padding: "10px 14px", color: "white", fontSize: 13, outline: "none", boxSizing: "border-box", resize: "vertical" }} /> : <input
              value={payoutMethod === "mpesa" ? phone : paypalEmail}
              onChange={e => payoutMethod === "mpesa" ? setPhone(e.target.value) : setPaypalEmail(e.target.value)}
              placeholder={payoutMethod === "mpesa" ? "e.g. 0712345678" : "name@example.com"}
              type={payoutMethod === "paypal" ? "email" : "text"}
              style={{
                width: "100%",
                background: "rgba(255,255,255,0.06)",
                border: `1px solid ${clr.border2}`,
                borderRadius: 10,
                padding: "10px 14px",
                color: "white",
                fontSize: 13,
                outline: "none",
                boxSizing: "border-box",
              }}
            />}
          </div>
          <div>
            <p style={{ color: clr.textMuted, fontSize: 11, marginBottom: 6 }}>
              Amount (USD)
            </p>
            <input
              type="number"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder={`Max $${balance.toFixed(2)}`}
              min="1"
              max={balance}
              style={{
                width: "100%",
                background: "rgba(255,255,255,0.06)",
                border: `1px solid ${clr.border2}`,
                borderRadius: 10,
                padding: "10px 14px",
                color: "white",
                fontSize: 13,
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>
        </div>
        {reqStatus === "done" && (
          <p style={{ color: clr.green, fontSize: 12, marginBottom: 10 }}>
            ✓ Payout request submitted — admin will process it shortly.
          </p>
        )}
        {reqStatus === "error" && (
          <div style={{ color: clr.red, fontSize: 12, marginBottom: 10 }}>
            <p>{requestError}</p>
            {accountTier === "basic" && /upgrade|minimum payout|\$50/i.test(requestError) && <div style={{ marginTop: 10, display: "flex", gap: 9, alignItems: "center", flexWrap: "wrap" }}><button onClick={() => navigate("/tutor/registration-fee?upgrade=pro")} style={{ padding: "9px 14px", borderRadius: 9, border: "1px solid rgba(99,102,241,.45)", background: "rgba(99,102,241,.18)", color: "#c7d2fe", fontWeight: 800, cursor: "pointer" }}>Upgrade to Pro</button><span style={{ color: clr.textMuted }}>or enter an amount of at least $50</span></div>}
            {/referral/i.test(requestError) && <button onClick={goToReferrals} style={{ marginTop: 10, padding: "9px 14px", borderRadius: 9, border: "1px solid rgba(34,197,94,.4)", background: "rgba(34,197,94,.13)", color: "#86efac", fontWeight: 800, cursor: "pointer" }}>Go to Referrals</button>}
          </div>
        )}
        <button
          onClick={handlePayout}
          disabled={!destinationReady || !amount || reqStatus === "loading"}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 22px",
            borderRadius: 10,
            background:
              reqStatus === "loading"
                ? "rgba(34,197,94,0.1)"
                : "rgba(34,197,94,0.15)",
            border: "1px solid rgba(34,197,94,0.3)",
            color: clr.green,
            fontWeight: 700,
            fontSize: 13,
            cursor: !destinationReady || !amount ? "not-allowed" : "pointer",
            opacity: !destinationReady || !amount ? 0.5 : 1,
          }}
        >
          <DollarSign style={{ width: 14, height: 14 }} />
          {reqStatus === "loading" ? "Submitting…" : `Request ${payoutMethod === "mpesa" ? "M-Pesa" : payoutMethod === "paypal" ? "PayPal" : "Bank"} Payout`}
        </button>
      </div>

      <div
        style={{
          background: clr.card,
          border: `1px solid ${clr.border}`,
          borderRadius: 16,
          padding: "22px 24px",
        }}
      >
        <p
          style={{
            color: clr.textMuted,
            fontSize: 12,
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            marginBottom: 16,
          }}
        >
          Payout History
        </p>
        {payouts.length === 0 ? (
          <div style={{ padding: "40px 20px", textAlign: "center" }}>
            <Wallet
              style={{
                width: 32,
                height: 32,
                color: "rgba(255,255,255,0.08)",
                margin: "0 auto 10px",
              }}
            />
            <p style={{ color: clr.textMuted, fontSize: 13 }}>No payouts yet</p>
            <p style={{ color: clr.textDim, fontSize: 12, marginTop: 4 }}>
              Complete sessions to earn and unlock payouts
            </p>
          </div>
        ) : (
          payouts.map((p: any) => (
            <div
              key={p.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "14px 0",
                borderBottom: `1px solid ${clr.border}`,
              }}
            >
              <div>
                <p style={{ color: "white", fontWeight: 600, fontSize: 13 }}>
                  Payout #{p.id}
                </p>
                <p style={{ color: clr.textMuted, fontSize: 11, marginTop: 2 }}>
                  {p.payoutMethod === "paypal" ? "PayPal" : p.payoutMethod === "bank" ? "Bank transfer" : "M-Pesa"} · {p.payoutDetails || p.mpesaPhone || "—"} ·{" "}
                  {p.createdAt
                    ? new Date(p.createdAt).toLocaleDateString()
                    : "—"}
                </p>
              </div>
              <div style={{ textAlign: "right" }}>
                <p style={{ color: clr.green, fontWeight: 700, fontSize: 14 }}>
                  ${p.amount}
                </p>
                <Badge color={p.status === "paid" ? clr.green : clr.yellow}>
                  {p.status}
                </Badge>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ── WALLET ─────────────────────────────────────────────────────────────────────
const COUNTRY_TIMEZONES: Record<string, string> = {
  Kenya: "Africa/Nairobi", Uganda: "Africa/Kampala", Tanzania: "Africa/Dar_es_Salaam", Rwanda: "Africa/Kigali",
  Burundi: "Africa/Bujumbura", Ethiopia: "Africa/Addis_Ababa", Somalia: "Africa/Mogadishu", Ghana: "Africa/Accra",
  Nigeria: "Africa/Lagos", "South Africa": "Africa/Johannesburg", Egypt: "Africa/Cairo", India: "Asia/Kolkata",
  China: "Asia/Shanghai", Japan: "Asia/Tokyo", Germany: "Europe/Berlin", France: "Europe/Paris",
  "United Kingdom": "Europe/London", Canada: "America/Toronto", "United States": "America/New_York",
  America: "America/New_York", Brazil: "America/Sao_Paulo", Australia: "Australia/Sydney",
  "United Arab Emirates": "Asia/Dubai", "Saudi Arabia": "Asia/Riyadh",
};

function formatTransactionTime(value: unknown, country?: string) {
  if (!value) return "—";
  const raw = String(value);
  const normalized = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(raw) ? `${raw.replace(" ", "T")}Z` : raw;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "—";
  const timeZone = COUNTRY_TIMEZONES[country || ""] || Intl.DateTimeFormat().resolvedOptions().timeZone;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone }).format(date);
}

function WalletTab({ walletBalance, walletTxs, navigate, country }: any) {
  const balance = parseFloat(walletBalance || "0");
  return (
    <div>
      <SectionHeading
        title="Wallet"
        sub="Your earnings balance and transaction history"
      />
      {/* Balance card */}
      <div
        style={{
          borderRadius: 20,
          overflow: "hidden",
          marginBottom: 24,
          background:
            "linear-gradient(135deg, rgba(99,102,241,0.18), rgba(139,92,246,0.10))",
          border: "1px solid rgba(99,102,241,0.25)",
        }}
      >
        <div style={{ padding: "28px 28px 20px" }}>
          <p
            style={{
              color: "rgba(255,255,255,0.4)",
              fontSize: 11,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: 6,
            }}
          >
            Available Balance
          </p>
          <p
            style={{
              color: "white",
              fontSize: 44,
              fontWeight: 900,
              letterSpacing: "-0.03em",
              lineHeight: 1,
            }}
          >
            ${balance.toFixed(2)}
          </p>
          <p
            style={{
              color: "rgba(255,255,255,0.35)",
              fontSize: 12,
              marginTop: 8,
            }}
          >
            Earned from completed sessions
          </p>
        </div>
        <div style={{ padding: "14px 28px 20px", display: "flex", gap: 10 }}>
          <button
            onClick={() => navigate("referrals")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "10px 20px",
              borderRadius: 10,
              background: "rgba(34,197,94,0.15)",
              border: "1px solid rgba(34,197,94,0.3)",
              color: "#22c55e",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            <DollarSign style={{ width: 14, height: 14 }} /> Request Payout
          </button>
          <button
            onClick={() => navigate("earnings")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "10px 20px",
              borderRadius: 10,
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "rgba(255,255,255,0.5)",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            <TrendingUp style={{ width: 14, height: 14 }} /> Earnings Summary
          </button>
        </div>
      </div>
      {/* Transaction history */}
      <div
        style={{
          background: clr.card,
          border: `1px solid ${clr.border}`,
          borderRadius: 16,
          padding: "22px 24px",
        }}
      >
        <p
          style={{
            color: clr.textMuted,
            fontSize: 12,
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            marginBottom: 16,
          }}
        >
          Transaction History
        </p>
        {!walletTxs?.length ? (
          <div style={{ padding: "40px 20px", textAlign: "center" }}>
            <Wallet
              style={{
                width: 32,
                height: 32,
                color: "rgba(255,255,255,0.08)",
                margin: "0 auto 10px",
              }}
            />
            <p style={{ color: clr.textMuted, fontSize: 13 }}>
              No transactions yet
            </p>
            <p style={{ color: clr.textDim, fontSize: 12, marginTop: 4 }}>
              Complete sessions to start earning
            </p>
          </div>
        ) : (
          walletTxs.map((tx: any) => {
            const isCredit =
              tx.type === "earning" ||
              tx.type === "topup" ||
              tx.type === "referral_bonus" ||
              tx.type === "credit" ||
              parseFloat(tx.amount || "0") > 0;
            return (
              <div
                key={tx.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "14px 0",
                  borderBottom: `1px solid ${clr.border}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: isCredit
                        ? "rgba(34,197,94,0.1)"
                        : "rgba(239,68,68,0.1)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {isCredit ? (
                      <TrendingUp
                        style={{ width: 15, height: 15, color: clr.green }}
                      />
                    ) : (
                      <DollarSign
                        style={{ width: 15, height: 15, color: clr.red }}
                      />
                    )}
                  </div>
                  <div>
                    <p
                      style={{ color: "white", fontWeight: 600, fontSize: 13 }}
                    >
                      {tx.description ||
                        (tx.type === "earning"
                          ? "Session Earning"
                          : tx.type === "withdrawal"
                            ? "Payout Withdrawal"
                            : "Transaction")}
                    </p>
                    <p
                      style={{
                        color: clr.textMuted,
                        fontSize: 11,
                        marginTop: 2,
                      }}
                    >
                      {formatTransactionTime(tx.createdAt, country)}
                    </p>
                  </div>
                </div>
                <p
                  style={{
                    fontWeight: 800,
                    fontSize: 15,
                    color: isCredit ? clr.green : clr.red,
                  }}
                >
                  {isCredit ? "+" : "−"}$
                  {Math.abs(parseFloat(tx.amount || "0")).toFixed(2)}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ── NOTIFICATIONS ─────────────────────────────────────────────────────────────
function NotificationsTab({ notifications, loading, error, markNotifMutation, refetch }: any) {
  const items = Array.isArray(notifications) ? notifications : [];
  return (
    <div>
      <SectionHeading
        title="Notifications"
        sub={`${items.filter((n: any) => !n.isRead).length} unread`}
      />
      {loading ? <div style={{ padding: 40, textAlign: "center", color: clr.textMuted }}><Loader2 className="animate-spin" style={{ width: 24, height: 24, margin: "0 auto 10px" }} />Loading notifications…</div> : error ? <div style={{ padding: 24, borderRadius: 14, background: "rgba(239,68,68,.08)", border: "1px solid rgba(239,68,68,.2)", color: clr.red }}>Notifications could not be loaded. <button onClick={() => refetch()} style={{ marginLeft: 8, color: "white", background: "none", border: 0, textDecoration: "underline" }}>Retry</button></div> : items.length === 0 ? (
        <div
          style={{
            padding: "60px 20px",
            textAlign: "center",
            background: clr.card,
            border: `1px dashed ${clr.border}`,
            borderRadius: 16,
          }}
        >
          <Bell
            style={{
              width: 32,
              height: 32,
              color: "rgba(255,255,255,0.08)",
              margin: "0 auto 10px",
            }}
          />
          <p style={{ color: clr.textMuted, fontSize: 13 }}>
            You're all caught up
          </p>
        </div>
      ) : (
        items.map((n: any) => (
          <div
            key={n.id}
            onClick={() => {
              if (!n.isRead) {
                markNotifMutation.mutate({ notificationId: n.id });
                refetch();
              }
            }}
            style={{
              padding: "16px 20px",
              borderRadius: 14,
              cursor: n.isRead ? "default" : "pointer",
              background: n.isRead ? clr.card : "rgba(59,130,246,0.06)",
              border: `1px solid ${n.isRead ? clr.border : "rgba(59,130,246,0.2)"}`,
              marginBottom: 10,
              display: "flex",
              gap: 14,
              alignItems: "flex-start",
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: n.isRead
                  ? "rgba(255,255,255,0.04)"
                  : "rgba(59,130,246,0.14)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Bell
                style={{
                  width: 15,
                  height: 15,
                  color: n.isRead ? clr.textMuted : clr.blue,
                }}
              />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p
                style={{
                  color: "white",
                  fontWeight: n.isRead ? 500 : 700,
                  fontSize: 13,
                }}
              >
                {n.title}
              </p>
              <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 3 }}>
                {n.message}
              </p>
              <p style={{ color: clr.textDim, fontSize: 11, marginTop: 4 }}>
                {n.createdAt ? new Date(n.createdAt).toLocaleString() : ""}
              </p>
            </div>
            {!n.isRead && (
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: clr.blue,
                  flexShrink: 0,
                  marginTop: 4,
                }}
              />
            )}
          </div>
        ))
      )}
    </div>
  );
}

// ── REFERRALS ─────────────────────────────────────────────────────────────────
function ReferralTab({
  referralInfo,
  requestWithdrawalMutation,
  refetch,
}: any) {
  const [copied, setCopied] = useState(false);
  const referralLink = `https://linguamarket.org/login?ref=${referralInfo?.referralCode || ""}`;

  const copy = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const milestones = [
    {
      label: "Refer 2 people",
      requirement: 2,
      unlock: "$100",
      color: clr.blue,
    },
    {
      label: "Refer 5 people",
      requirement: 5,
      unlock: "$300",
      color: clr.indigo,
    },
    {
      label: "Refer 5 + verified",
      requirement: 5,
      unlock: "$500",
      color: clr.purple,
    },
  ];
  const refCount = referralInfo?.creditedCount || 0;
  const isMarketer = referralInfo?.isMarketer === true;

  return (
    <div>
      <SectionHeading
        title="Refer & Earn"
        sub={
          isMarketer
            ? "Earn 20% when a referred tutor pays the one-time activation fee"
            : "Refer people to LinguaMarket and unlock withdrawal milestones"
        }
      />

      <div
        style={{
          background:
            "linear-gradient(135deg, rgba(99,102,241,0.1), rgba(139,92,246,0.05))",
          border: "1px solid rgba(99,102,241,0.2)",
          borderRadius: 18,
          padding: "28px 28px",
          marginBottom: 24,
        }}
      >
        <p
          style={{
            color: clr.textMuted,
            fontSize: 12,
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            marginBottom: 8,
          }}
        >
          Your Referral Link
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <div
            style={{
              flex: 1,
              padding: "11px 14px",
              borderRadius: 10,
              background: "rgba(255,255,255,0.05)",
              border: `1px solid ${clr.border}`,
              color: "rgba(255,255,255,0.6)",
              fontSize: 13,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {referralLink}
          </div>
          <button
            onClick={copy}
            style={{
              padding: "11px 18px",
              borderRadius: 10,
              background: copied
                ? "rgba(34,197,94,0.15)"
                : "rgba(99,102,241,0.2)",
              color: copied ? clr.green : "#818cf8",
              border: `1px solid ${copied ? "rgba(34,197,94,0.3)" : "rgba(99,102,241,0.3)"}`,
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6,
              whiteSpace: "nowrap",
            }}
          >
            {copied ? (
              <>
                <CheckCircle style={{ width: 13, height: 13 }} /> Copied!
              </>
            ) : (
              <>
                <Copy style={{ width: 13, height: 13 }} /> Copy
              </>
            )}
          </button>
        </div>
        <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 12 }}>
          {isMarketer ? "Activated tutor referrals" : "You've referred"}{" "}
          <strong style={{ color: "white" }}>
            {refCount}
            {isMarketer ? "" : " people"}
          </strong>
          {isMarketer ? " · $0.20 commission each" : " so far"}
        </p>
      </div>

      {!isMarketer && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            marginBottom: 24,
          }}
        >
          {milestones.map((m, i) => {
            const done = refCount >= m.requirement;
            return (
              <div
                key={i}
                style={{
                  background: clr.card,
                  border: `1px solid ${done ? m.color + "30" : clr.border}`,
                  borderRadius: 14,
                  padding: "18px 22px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: done
                        ? `${m.color}20`
                        : "rgba(255,255,255,0.04)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {done ? (
                      <CheckCircle
                        style={{ width: 16, height: 16, color: m.color }}
                      />
                    ) : (
                      <Gift
                        style={{ width: 16, height: 16, color: clr.textDim }}
                      />
                    )}
                  </div>
                  <div>
                    <p
                      style={{
                        color: done ? "white" : clr.textMuted,
                        fontWeight: done ? 700 : 400,
                        fontSize: 13,
                      }}
                    >
                      {m.label}
                    </p>
                    <p
                      style={{ color: clr.textDim, fontSize: 11, marginTop: 2 }}
                    >
                      Unlock withdrawals up to {m.unlock}
                    </p>
                  </div>
                </div>
                <Badge color={done ? m.color : clr.textDim}>
                  {done ? "Unlocked" : `${refCount}/${m.requirement}`}
                </Badge>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── AVAILABILITY ─────────────────────────────────────────────────────────────
const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const TIMES: string[] = [];
for (let h = 0; h < 24; h++) {
  for (const m of ["00", "30"]) {
    const hh = h.toString().padStart(2, "0");
    TIMES.push(`${hh}:${m}`);
  }
}

function AvailabilityTab() {
  const availQ = trpc.availability.get.useQuery();
  const setAvail = trpc.availability.set.useMutation({
    onSuccess: () => {
      availQ.refetch();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });
  const [slots, setSlots] = useState<
    { dayOfWeek: number; startTime: string; endTime: string }[]
  >([]);
  const [saved, setSaved] = useState(false);
  const [initialized, setInitialized] = useState(false);

  // Load existing availability once
  if (availQ.data && !initialized) {
    const loaded = (availQ.data as any[])
      .filter((s: any) => s.isActive)
      .map((s: any) => ({
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
      }));
    if (loaded.length) setSlots(loaded);
    setInitialized(true);
  }

  const toggleDay = (day: number) => {
    if (slots.some(s => s.dayOfWeek === day)) {
      setSlots(slots.filter(s => s.dayOfWeek !== day));
    } else {
      setSlots([
        ...slots,
        { dayOfWeek: day, startTime: "09:00", endTime: "17:00" },
      ]);
    }
  };

  const updateSlot = (
    day: number,
    field: "startTime" | "endTime",
    value: string
  ) => {
    setSlots(
      slots.map(s => (s.dayOfWeek === day ? { ...s, [field]: value } : s))
    );
  };

  const handleSave = () => {
    setAvail.mutate(slots);
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2
          style={{ color: "white", fontSize: 20, fontWeight: 800, margin: 0 }}
        >
          My Availability
        </h2>
        <p style={{ color: clr.textMuted, fontSize: 13, marginTop: 6 }}>
          Set the days and hours when learners can book sessions with you. Your
          local timezone applies.
        </p>
      </div>

      <div
        style={{
          background: "rgba(255,255,255,0.03)",
          border: `1px solid ${clr.border}`,
          borderRadius: 16,
          overflow: "hidden",
          marginBottom: 20,
        }}
      >
        {DAYS.map((day, idx) => {
          const slot = slots.find(s => s.dayOfWeek === idx);
          const active = !!slot;
          return (
            <div
              key={day}
              style={{
                padding: "16px 20px",
                borderBottom: idx < 6 ? `1px solid ${clr.border}` : "none",
                display: "flex",
                alignItems: "center",
                gap: 16,
                flexWrap: "wrap",
              }}
            >
              {/* Day toggle */}
              <button
                onClick={() => toggleDay(idx)}
                style={{
                  width: 44,
                  height: 24,
                  borderRadius: 12,
                  background: active ? "#6366f1" : "rgba(255,255,255,0.08)",
                  border: "none",
                  cursor: "pointer",
                  position: "relative",
                  flexShrink: 0,
                  transition: "background 0.2s",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    top: 3,
                    left: active ? 23 : 3,
                    width: 18,
                    height: 18,
                    borderRadius: "50%",
                    background: "white",
                    transition: "left 0.2s",
                  }}
                />
              </button>
              <span
                style={{
                  color: active ? "white" : clr.textMuted,
                  fontWeight: active ? 700 : 400,
                  fontSize: 14,
                  width: 100,
                  flexShrink: 0,
                }}
              >
                {day}
              </span>

              {active ? (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <span style={{ color: clr.textDim, fontSize: 12 }}>
                      From
                    </span>
                    <select
                      value={slot!.startTime}
                      onChange={e =>
                        updateSlot(idx, "startTime", e.target.value)
                      }
                      style={{
                        padding: "6px 10px",
                        borderRadius: 8,
                        background: "rgba(99,102,241,0.12)",
                        border: "1px solid rgba(99,102,241,0.3)",
                        color: "#a5b4fc",
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      {TIMES.map(t => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <span style={{ color: clr.textDim, fontSize: 12 }}>To</span>
                    <select
                      value={slot!.endTime}
                      onChange={e => updateSlot(idx, "endTime", e.target.value)}
                      style={{
                        padding: "6px 10px",
                        borderRadius: 8,
                        background: "rgba(99,102,241,0.12)",
                        border: "1px solid rgba(99,102,241,0.3)",
                        color: "#a5b4fc",
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      {TIMES.filter(t => t > slot!.startTime).map(t => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <span style={{ color: clr.textDim, fontSize: 13 }}>
                  Unavailable
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <button
          onClick={handleSave}
          disabled={setAvail.isPending}
          style={{
            padding: "12px 32px",
            borderRadius: 11,
            background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
            color: "white",
            fontWeight: 700,
            fontSize: 14,
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {setAvail.isPending ? (
            <>
              <Loader2
                style={{ width: 15, height: 15 }}
                className="animate-spin"
              />{" "}
              Saving…
            </>
          ) : (
            "Save Availability"
          )}
        </button>
        {saved && (
          <span style={{ color: "#22c55e", fontWeight: 600, fontSize: 13 }}>
            ✓ Saved successfully
          </span>
        )}
      </div>

      {slots.length === 0 && (
        <div
          style={{
            marginTop: 16,
            padding: "12px 16px",
            background: "rgba(234,179,8,0.07)",
            border: "1px solid rgba(234,179,8,0.2)",
            borderRadius: 10,
          }}
        >
          <p style={{ color: "#f59e0b", fontSize: 13, margin: 0 }}>
            ⚠ No availability set — learners cannot book sessions with you
            until you add at least one day.
          </p>
        </div>
      )}
    </div>
  );
}

// ── SETTINGS ─────────────────────────────────────────────────────────────────
function SettingsTab({ user, profile, accountTier, logout, navigate }: any) {
  const settingsRow = (
    icon: any,
    label: string,
    value: string,
    action?: () => void,
    actionLabel?: string
  ) => {
    const Icon = icon;
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "16px 0",
          borderBottom: `1px solid ${clr.border}`,
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: "rgba(255,255,255,0.04)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Icon style={{ width: 15, height: 15, color: clr.textMuted }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p
            style={{
              color: clr.textMuted,
              fontSize: 11,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              marginBottom: 2,
            }}
          >
            {label}
          </p>
          <p
            style={{
              color: "white",
              fontSize: 13,
              fontWeight: 500,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {value}
          </p>
        </div>
        {action && (
          <button
            onClick={action}
            style={{
              padding: "7px 14px",
              borderRadius: 9,
              background: "rgba(99,102,241,0.1)",
              border: "1px solid rgba(99,102,241,0.2)",
              color: "#a5b4fc",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {actionLabel || "Change"}
          </button>
        )}
      </div>
    );
  };

  return (
    <div>
      <SectionHeading
        title="Settings"
        sub="Manage your account preferences and security"
      />

      {/* Account */}
      <div
        style={{
          background: clr.card,
          border: `1px solid ${clr.border}`,
          borderRadius: 16,
          padding: "4px 22px 4px",
          marginBottom: 18,
        }}
      >
        <p
          style={{
            color: clr.textMuted,
            fontSize: 10,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            paddingTop: 16,
            marginBottom: 0,
          }}
        >
          Account
        </p>
        {settingsRow(Users, "Full Name", user?.name || "—")}
        {settingsRow(Globe, "Email Address", user?.email || "—")}
        {settingsRow(Briefcase, "Account Type", `${accountTier === "basic" ? "Basic" : "Pro"} Tutor Account`)}
      </div>

      {/* Security */}
      <div
        style={{
          background: clr.card,
          border: `1px solid ${clr.border}`,
          borderRadius: 16,
          padding: "4px 22px 4px",
          marginBottom: 18,
        }}
      >
        <p
          style={{
            color: clr.textMuted,
            fontSize: 10,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            paddingTop: 16,
            marginBottom: 0,
          }}
        >
          Security
        </p>
        {settingsRow(
          Lock,
          "Password",
          "••••••••••",
          () => navigate("/forgot-password"),
          "Change"
        )}
        {settingsRow(
          Shield,
          "Verification Status",
          profile?.isVerified ? "Verified ✓" : "Not yet verified",
          () => navigate("/tutor/verification"),
          profile?.isVerified ? "View" : "Verify"
        )}
      </div>

      {/* Links */}
      <div
        style={{
          background: clr.card,
          border: `1px solid ${clr.border}`,
          borderRadius: 16,
          padding: "4px 22px 4px",
          marginBottom: 28,
        }}
      >
        <p
          style={{
            color: clr.textMuted,
            fontSize: 10,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            paddingTop: 16,
            marginBottom: 0,
          }}
        >
          Help & Legal
        </p>
        {/* Live Chat */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 0",
            borderBottom: `1px solid ${clr.border}`,
            cursor: "pointer",
          }}
          onClick={() => {
            const api = (window as any).Tawk_API;
            if (api?.maximize) api.maximize();
            else if (api?.toggle) api.toggle();
            else window.location.href = "/support";
          }}
        >
          <span style={{ color: "rgba(255,255,255,0.55)", fontSize: 13 }}>
            Live Support Chat
          </span>
          <span style={{ color: "#22c55e", fontSize: 11, fontWeight: 600 }}>
            ● Online
          </span>
        </div>
        {[
          { label: "FAQ & Help Centre", href: "/support" },
          { label: "Privacy Policy", href: "/privacy" },
          { label: "Terms of Service", href: "/terms" },
        ].map(({ label, href }) => (
          <div
            key={label}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "14px 0",
              borderBottom: `1px solid ${clr.border}`,
            }}
          >
            <span style={{ color: "rgba(255,255,255,0.55)", fontSize: 13 }}>
              {label}
            </span>
            <a
              href={href}
              style={{
                color: clr.textMuted,
                fontSize: 12,
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              Open <ExternalLink style={{ width: 11, height: 11 }} />
            </a>
          </div>
        ))}
      </div>

      {/* Sign Out */}
      <button
        onClick={logout}
        style={{
          width: "100%",
          padding: "16px",
          borderRadius: 14,
          background: "rgba(239,68,68,0.08)",
          border: "2px solid rgba(239,68,68,0.3)",
          color: clr.red,
          fontSize: 15,
          fontWeight: 700,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          transition: "background 0.2s",
        }}
        onMouseEnter={e =>
          (e.currentTarget.style.background = "rgba(239,68,68,0.14)")
        }
        onMouseLeave={e =>
          (e.currentTarget.style.background = "rgba(239,68,68,0.08)")
        }
      >
        <LogOut style={{ width: 18, height: 18 }} />
        Sign Out of Account
      </button>
    </div>
  );
}

// ── NAV ─────────────────────────────────────────────────────────────────────
const NAV: { id: Section; label: string; icon: any }[] = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard },
  { id: "jobs", label: "Session Jobs", icon: Briefcase },
  { id: "profile", label: "My Profile", icon: Edit3 },
  { id: "availability", label: "Availability", icon: Calendar },
  { id: "ai", label: "AI Teaching", icon: Brain },
  { id: "earnings", label: "Earnings", icon: TrendingUp },
  { id: "wallet", label: "Wallet", icon: Wallet },
  { id: "referrals", label: "Referrals", icon: Gift },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "settings", label: "Settings", icon: Settings },
];

// ── MAIN EXPORT ──────────────────────────────────────────────────────────────
export default function TutorDashboard() {
  const { locale, formatMoney } = useLocalization();
  const { user, logout } = useAuth({ redirectOnUnauthenticated: true });
  const [, navigate] = useLocation();
  const [section, setSection] = useState<Section>(() =>
    new URLSearchParams(window.location.search).get("section") === "jobs"
      ? "jobs"
      : "overview"
  );
  const [meetingLinks, setMeetingLinks] = useState<Record<number, string>>({});
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sessionsQ = trpc.sessions.getTutorSessions.useQuery();
  const openJobsQ = trpc.sessions.getOpenJobs.useQuery();
  const opportunitiesQ = trpc.opportunities.list.useQuery();
  const translationHistoryQ = trpc.opportunities.myTranslationHistory.useQuery();
  const earningsQ = trpc.earnings.getSummary.useQuery();
  const payoutsQ = trpc.earnings.getPayouts.useQuery();
  const notifsQ = trpc.notifications.getAll.useQuery();
  const profileQ = trpc.user.getTutorProfile.useQuery();
  const regFeeQ = trpc.registrationFee.getStatus.useQuery();
  const referralQ = trpc.referral.getMyInfo.useQuery();
  const walletQ = trpc.wallet.getBalance.useQuery();

  const claimJobMutation = trpc.sessions.claimJob.useMutation({
    onSuccess: () => {
      sessionsQ.refetch();
      openJobsQ.refetch();
    },
  });
  const acceptMutation = trpc.sessions.acceptBooking.useMutation({
    onSuccess: () => {
      sessionsQ.refetch();
      notifsQ.refetch();
    },
  });
  const declineMutation = trpc.sessions.declineBooking.useMutation({
    onSuccess: () => {
      sessionsQ.refetch();
      openJobsQ.refetch();
    },
  });
  const bidMutation = trpc.sessions.bid.useMutation({
    onSuccess: () => {
      openJobsQ.refetch();
    },
  });
  const markCompleteMutation = trpc.sessions.markComplete.useMutation({
    onSuccess: () => sessionsQ.refetch(),
  });
  const setMeetingLinkMutation = trpc.sessions.setMeetingLink.useMutation({
    onSuccess: () => sessionsQ.refetch(),
  });
  const markNotifMutation = trpc.notifications.markAsRead.useMutation();
  const initPesapalMutation =
    trpc.registrationFee.initializePesapal.useMutation();
  const initPaystackMutation =
    trpc.registrationFee.initializePaystack.useMutation();
  const requestWithdrawalMutation = trpc.referral.requestWithdrawal.useMutation(
    { onSuccess: () => referralQ.refetch() }
  );
  const applyOpportunityMutation = trpc.opportunities.applyToJob.useMutation({
    onSuccess: () => opportunitiesQ.refetch(),
    onError: (error: any) => {
      if (
        error?.data?.code === "PRECONDITION_FAILED" ||
        /registration fee/i.test(error?.message || "")
      ) {
        navigate("/tutor/registration-fee?upgrade=pro");
      } else if (/verification/i.test(error?.message || "")) {
        navigate("/tutor/verification");
      }
    },
  });
  const withdrawOpportunityMutation = trpc.opportunities.withdraw.useMutation({
    onSuccess: () => opportunitiesQ.refetch(),
  });
  const claimTranslationMutation =
    trpc.opportunities.claimTranslation.useMutation();
  const submitTranslationMutation =
    trpc.opportunities.submitTranslation.useMutation({
      onSuccess: (result: any) => {
        opportunitiesQ.refetch();
        translationHistoryQ.refetch();
        walletQ.refetch();
        earningsQ.refetch();
        notifsQ.refetch();
        toast.success(
          result.completed
            ? `$${Number(result.reward).toFixed(2)} added to your wallet`
            : "Translation submitted"
        );
      },
    });

  const myJobs = (sessionsQ.data as any[]) || [];
  const openJobs = (openJobsQ.data as any[]) || [];
  const opportunities = (opportunitiesQ.data as any[]) || [];
  const translationHistory = (translationHistoryQ.data as any[]) || [];
  const earnings = earningsQ.data as any;
  const payouts = (payoutsQ.data as any[]) || [];
  const notifications = Array.isArray(notifsQ.data) ? notifsQ.data : [];
  const profile = profileQ.data?.profile as any;
  const verification = profileQ.data?.verification as any;
  const regFee = regFeeQ.data as any;
  const walletBalance = (walletQ.data as any)?.balance || "0.00";
  const walletTxs = (walletQ.data as any)?.transactions || [];

  const unread = notifications.filter((n: any) => !n.isRead).length;
  const accountTier =
    regFee?.accountTier || (user as any)?.accountTier || "pro";
  const isBasic = accountTier === "basic";
  const isVerified = isBasic || verification?.overallStatus === "verified";

  if (!user) return null;

  if (regFeeQ.isFetched && !regFee?.paid && user.role !== "admin") {
    return (
      <PaywallScreen
        user={user}
        initPesapalMutation={initPesapalMutation}
        initPaystackMutation={initPaystackMutation}
        refetch={regFeeQ.refetch}
      />
    );
  }

  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        background: clr.bg,
        fontFamily: "'DM Sans', sans-serif",
        color: "white",
      }}
    >
      {/* ── Mobile backdrop ── */}
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            zIndex: 199,
            backdropFilter: "blur(2px)",
          }}
        />
      )}
      {/* ── Sidebar ── */}
      <aside
        style={{
          width: 240,
          flexShrink: 0,
          background: clr.sidebar,
          borderRight: `1px solid ${clr.border}`,
          display: "flex",
          flexDirection: "column",
          position: isMobile ? "fixed" : "sticky",
          top: 0,
          left: isMobile ? (sidebarOpen ? 0 : -260) : 0,
          height: "100vh",
          overflowY: "auto",
          zIndex: isMobile ? 200 : 10,
          transition: "left 0.25s ease",
        }}
      >
        {/* Logo + Home button */}
        <div
          style={{
            padding: "18px 16px 14px",
            borderBottom: `1px solid ${clr.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <button
            onClick={() => setSection("overview")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 0,
            }}
          >
            <img
              src="/favicon.svg"
              alt="LinguaMarket"
              style={{ width: 32, height: 32, borderRadius: 8, flexShrink: 0 }}
            />
            <div style={{ textAlign: "left" }}>
              <p
                style={{
                  fontWeight: 800,
                  fontSize: 13,
                  color: "white",
                  lineHeight: 1,
                }}
              >
                LinguaMarket
              </p>
              <p style={{ color: clr.textDim, fontSize: 10, marginTop: 2 }}>
                Tutor Portal
              </p>
            </div>
          </button>
          <button
            onClick={() => setSection("overview")}
            title="Dashboard Home"
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: "rgba(255,255,255,0.05)",
              border: `1px solid ${clr.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <Home style={{ width: 13, height: 13, color: clr.textMuted }} />
          </button>
        </div>

        {/* Profile snapshot */}
        <div
          style={{
            padding: "14px 16px",
            borderBottom: `1px solid ${clr.border}`,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginBottom: 10,
            }}
          >
            {profile?.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt="avatar"
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "2px solid rgba(99,102,241,0.3)",
                  flexShrink: 0,
                }}
              />
            ) : (
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  background:
                    "linear-gradient(135deg, rgba(99,102,241,0.25), rgba(139,92,246,0.12))",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 17,
                  fontWeight: 800,
                  color: "#818cf8",
                  border: "2px solid rgba(99,102,241,0.2)",
                  flexShrink: 0,
                }}
              >
                {user.name?.charAt(0)?.toUpperCase() || "T"}
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <p
                style={{
                  color: "white",
                  fontWeight: 700,
                  fontSize: 13,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {user.name || "Tutor"}
              </p>
              <p
                style={{
                  color: clr.textDim,
                  fontSize: 10,
                  marginTop: 2,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {user.email}
              </p>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "3px 10px",
                borderRadius: 20,
                background: isBasic
                  ? "rgba(139,92,246,.12)"
                  : "rgba(59,130,246,.12)",
                color: isBasic ? "#c4b5fd" : "#93c5fd",
                border: `1px solid ${isBasic ? "rgba(139,92,246,.25)" : "rgba(59,130,246,.25)"}`,
                fontSize: 10,
                fontWeight: 800,
              }}
            >
              {isBasic ? "BASIC ACCOUNT" : "PRO ACCOUNT"}
            </div>
            {isBasic ? (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "3px 10px",
                  borderRadius: 20,
                  background: "rgba(139,92,246,.1)",
                  color: "#c4b5fd",
                  fontSize: 10,
                  fontWeight: 700,
                }}
              >
                <CheckCircle style={{ width: 9, height: 9 }} /> No verification
                required
              </div>
            ) : isVerified ? (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "3px 10px",
                  borderRadius: 20,
                  background: "rgba(34,197,94,0.1)",
                  color: clr.green,
                  fontSize: 10,
                  fontWeight: 700,
                }}
              >
                <CheckCircle style={{ width: 9, height: 9 }} /> Verified
              </div>
            ) : (
              <button
                onClick={() => navigate("/tutor/verification")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "3px 10px",
                  borderRadius: 20,
                  background: "rgba(234,179,8,0.08)",
                  color: clr.yellow,
                  fontSize: 10,
                  fontWeight: 700,
                  cursor: "pointer",
                  border: "1px solid rgba(234,179,8,0.2)",
                }}
              >
                <AlertCircle style={{ width: 9, height: 9 }} /> Get Verified
              </button>
            )}
            <button
              onClick={() => setSection("wallet")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "3px 9px",
                borderRadius: 20,
                background: "rgba(99,102,241,0.1)",
                border: "1px solid rgba(99,102,241,0.2)",
                color: "#a5b4fc",
                fontSize: 10,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Wallet style={{ width: 9, height: 9 }} /> {formatMoney(walletBalance)}
            </button>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "8px 8px" }}>
          {NAV.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            const pendingJobsCount = myJobs.filter(
              (s: any) => s.status === "pending"
            ).length;
            const badge =
              id === "notifications" && unread > 0
                ? unread
                : id === "jobs" && pendingJobsCount + openJobs.length > 0
                  ? pendingJobsCount + openJobs.length
                  : null;
            return (
              <button
                key={id}
                onClick={() => {
                  setSection(id);
                  if (isMobile) setSidebarOpen(false);
                }}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  borderRadius: 9,
                  marginBottom: 1,
                  cursor: "pointer",
                  border: active
                    ? "1px solid rgba(99,102,241,0.35)"
                    : "1px solid transparent",
                  background: active ? "rgba(99,102,241,0.22)" : "transparent",
                  color: active ? "white" : "rgba(255,255,255,0.72)",
                }}
              >
                <Icon
                  style={{
                    width: 15,
                    height: 15,
                    color: active ? "#818cf8" : "rgba(255,255,255,0.55)",
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: active ? 700 : 400,
                    flex: 1,
                    textAlign: "left",
                  }}
                >
                  {label}
                </span>
                {badge && (
                  <span
                    style={{
                      background: id === "jobs" ? clr.indigo : clr.red,
                      color: "white",
                      borderRadius: 10,
                      padding: "1px 6px",
                      fontSize: 10,
                      fontWeight: 800,
                    }}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sign Out — prominent red */}
        <div
          style={{
            padding: "10px 10px 14px",
            borderTop: `1px solid ${clr.border}`,
          }}
        >
          <button
            onClick={logout}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "10px 12px",
              borderRadius: 10,
              background: "rgba(239,68,68,0.1)",
              border: "1px solid rgba(239,68,68,0.25)",
              color: clr.red,
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
            onMouseEnter={e =>
              (e.currentTarget.style.background = "rgba(239,68,68,0.18)")
            }
            onMouseLeave={e =>
              (e.currentTarget.style.background = "rgba(239,68,68,0.1)")
            }
          >
              <LogOut style={{ width: 13, height: 13 }} /> Sign Out
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main style={{ flex: 1, overflowY: "auto" }}>
        {/* Top bar */}
        <div
          style={{
            position: "sticky",
            top: 0,
            zIndex: 30,
            padding: isMobile ? "10px 14px" : "13px 30px",
            borderBottom: `1px solid ${clr.border}`,
            background: "rgba(8,13,24,0.92)",
            backdropFilter: "blur(16px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {isMobile && (
              <button
                onClick={() => setSidebarOpen(s => !s)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  background: "rgba(255,255,255,0.07)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    width: 16,
                    height: 2,
                    background: "white",
                    borderRadius: 2,
                    display: "block",
                  }}
                />
                <span
                  style={{
                    width: 16,
                    height: 2,
                    background: "white",
                    borderRadius: 2,
                    display: "block",
                  }}
                />
                <span
                  style={{
                    width: 16,
                    height: 2,
                    background: "white",
                    borderRadius: 2,
                    display: "block",
                  }}
                />
              </button>
            )}
            {!isMobile && (
              <>
                <button
                  onClick={() => setSection("overview")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    borderRadius: 8,
                    background: "rgba(255,255,255,0.04)",
                    border: `1px solid ${clr.border}`,
                    color: clr.textMuted,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  <Home style={{ width: 12, height: 12 }} /> Dashboard
                </button>
                <div style={{ width: 1, height: 18, background: clr.border }} />
              </>
            )}
            <div>
              <p style={{ color: "white", fontWeight: 700, fontSize: 14 }}>
                {NAV.find(n => n.id === section)?.label || "Dashboard"}
              </p>
              {!isMobile && (
                <p style={{ color: clr.textDim, fontSize: 11, marginTop: 1 }}>
                  {new Date().toLocaleDateString(locale, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
              )}
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <HeaderPreferences compact={isMobile} />
            <button
              onClick={() => setSection("notifications")}
              style={{
                position: "relative",
                background:
                  unread > 0
                    ? "rgba(59,130,246,0.08)"
                    : "rgba(255,255,255,0.04)",
                border: `1px solid ${unread > 0 ? "rgba(59,130,246,0.2)" : clr.border}`,
                borderRadius: 9,
                padding: "7px 9px",
                cursor: "pointer",
                color: unread > 0 ? clr.blue : clr.textMuted,
              }}
            >
              <Bell style={{ width: 14, height: 14 }} />
              {unread > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: -4,
                    right: -4,
                    width: 15,
                    height: 15,
                    background: clr.red,
                    borderRadius: "50%",
                    fontSize: 9,
                    fontWeight: 800,
                    color: "white",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {unread}
                </span>
              )}
            </button>
            {!isMobile && (
              <button
                onClick={() => setSection("profile")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "6px 13px",
                  borderRadius: 9,
                  background: "rgba(255,255,255,0.04)",
                  border: `1px solid ${clr.border}`,
                  color: clr.textMuted,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                {profile?.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt="me"
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: "50%",
                      background: "rgba(99,102,241,0.3)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 9,
                      fontWeight: 800,
                      color: "#818cf8",
                    }}
                  >
                    {user.name?.charAt(0)?.toUpperCase() || "T"}
                  </div>
                )}
                My Profile
              </button>
            )}
            {isMobile && (
              <button
                onClick={logout}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "7px 11px",
                  borderRadius: 9,
                  background: "rgba(239,68,68,0.08)",
                  border: "1px solid rgba(239,68,68,0.2)",
                  color: "rgba(239,68,68,0.8)",
                  fontSize: 11,
                  cursor: "pointer",
                }}
              >
                <LogOut style={{ width: 13, height: 13 }} /> Out
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            padding: isMobile ? "16px 14px" : "30px 34px",
            maxWidth: 1080,
            margin: "0 auto",
          }}
        >
          {section === "overview" && (
            <OverviewTab
              stats={earnings}
              myJobs={myJobs}
              openJobsCount={openJobs.length}
              pendingCount={
                myJobs.filter((s: any) => s.status === "pending").length
              }
              profile={profile}
              user={user}
              accountTier={accountTier}
              verification={verification}
              navigate={(s: Section) => setSection(s)}
              isMobile={isMobile}
            />
          )}
          {section === "jobs" && (
            <JobsTab
              myJobs={myJobs}
              openJobs={openJobs}
              opportunities={opportunities}
              translationHistory={translationHistory}
              accountTier={accountTier}
              shuffleOpportunities={() => opportunitiesQ.refetch()}
              opportunitiesLoading={opportunitiesQ.isFetching}
              applyOpportunityMutation={applyOpportunityMutation}
              withdrawOpportunityMutation={withdrawOpportunityMutation}
              claimTranslationMutation={claimTranslationMutation}
              submitTranslationMutation={submitTranslationMutation}
              claimJobMutation={claimJobMutation}
              acceptMutation={acceptMutation}
              declineMutation={declineMutation}
              bidMutation={bidMutation}
              markCompleteMutation={markCompleteMutation}
              setMeetingLinkMutation={setMeetingLinkMutation}
              meetingLinks={meetingLinks}
              setMeetingLinks={setMeetingLinks}
              refetch={() => {
                sessionsQ.refetch();
                openJobsQ.refetch();
                opportunitiesQ.refetch();
                translationHistoryQ.refetch();
              }}
            />
          )}
          {section === "profile" && (
            <ProfileTab
              profile={profile}
              user={user}
              refetch={profileQ.refetch}
              isMobile={isMobile}
            />
          )}
          {section === "availability" && <AvailabilityTab />}
          {section === "ai" && (
            <LearningAssistant role="tutor" sessions={myJobs} />
          )}
          {section === "earnings" && (
            <EarningsTab
              earnings={earnings}
              payouts={payouts}
              isMobile={isMobile}
              refetch={payoutsQ.refetch}
              accountTier={accountTier}
              navigate={(path: string) => navigate(path)}
              goToReferrals={() => setSection("referrals")}
            />
          )}
          {section === "wallet" && (
            <WalletTab
              walletBalance={walletBalance}
              walletTxs={walletTxs}
              country={profile?.countryOfOrigin}
              navigate={(s: Section) => setSection(s === "referrals" ? "earnings" : s)}
            />
          )}
          {section === "referrals" && (
            <ReferralTab
              referralInfo={referralQ.data}
              requestWithdrawalMutation={requestWithdrawalMutation}
              refetch={referralQ.refetch}
            />
          )}
          {section === "notifications" && (
            <NotificationsTab
              notifications={notifications}
              loading={notifsQ.isLoading}
              error={notifsQ.error}
              markNotifMutation={markNotifMutation}
              refetch={notifsQ.refetch}
            />
          )}
          {section === "settings" && (
            <SettingsTab
              user={user}
              profile={profile}
              accountTier={accountTier}
              logout={logout}
              navigate={navigate}
            />
          )}
        </div>
      </main>
    </div>
  );
}
