import SEO from "@/components/SEO";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import CallRoom from "@/components/CallRoom";
import { ALL_LANGUAGES } from "@/lib/languages";
import { useState, useEffect, useRef } from "react";
import LearningAssistant from "@/components/LearningAssistant";
import HeaderPreferences from "@/components/HeaderPreferences";
import { useLocalization } from "@/contexts/LocalizationContext";

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" && window.innerWidth < 768);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return isMobile;
}
import { useLocation } from "wouter";
import {
  LayoutDashboard, BookOpen, Clock, Bell, LogOut, Search,
  CreditCard, CheckCircle, AlertCircle, Globe, Wallet,
  Settings, Home, Lock, Shield, Users, Upload, Camera,
  ArrowRight, Loader2, Plus, DollarSign, History,
  Star, ExternalLink, Copy, ChevronRight, Mail, FileText,
  TrendingUp, Target, Award, Flame, BookMarked, Brain,
} from "lucide-react";

type Section = "overview" | "sessions" | "languages" | "progress" | "ai" | "wallet" | "notifications" | "settings";

const clr = {
  bg: "#07111f",
  sidebar: "#080f1c",
  card: "rgba(255,255,255,0.035)",
  border: "rgba(255,255,255,0.07)",
  green: "#22c55e",
  blue: "#3b82f6",
  yellow: "#f59e0b",
  purple: "#8b5cf6",
  indigo: "#6366f1",
  red: "#ef4444",
  textMuted: "rgba(255,255,255,0.35)",
  textDim: "rgba(255,255,255,0.18)",
};

const NAV: { id: Section; label: string; icon: any }[] = [
  { id: "overview",       label: "Overview",        icon: LayoutDashboard },
  { id: "sessions",       label: "My Sessions",     icon: BookOpen },
  { id: "languages",      label: "My Languages",    icon: Globe },
  { id: "progress",       label: "Progress",        icon: TrendingUp },
  { id: "ai",             label: "AI Learning",     icon: Brain },
  { id: "wallet",         label: "Wallet",          icon: Wallet },
  { id: "notifications",  label: "Notifications",   icon: Bell },
  { id: "settings",       label: "Settings",        icon: Settings },
];

function KpiCard({ label, value, icon: Icon, color, sub }: any) {
  return (
    <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 16, padding: "20px 22px" }}>
      <SEO noindex />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
        <p style={{ color: clr.textMuted, fontSize: 12, fontWeight: 500 }}>{label}</p>
        <div style={{ width: 34, height: 34, borderRadius: 10, background: `${color}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon style={{ width: 16, height: 16, color }} />
        </div>
      </div>
      <p style={{ color: "white", fontSize: 26, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.02em" }}>{value ?? "—"}</p>
      {sub && <p style={{ color: clr.textDim, fontSize: 11, marginTop: 6 }}>{sub}</p>}
    </div>
  );
}

// ── OVERVIEW ─────────────────────────────────────────────────────────────────
function OverviewTab({ user, sessions, walletBalance, verification, navigate, setSection, isMobile }: any) {
  const upcoming = sessions.filter((s: any) => ["pending","confirmed"].includes(s.status));
  const openSessions = sessions.filter((s: any) => s.status === "open");
  const completed = sessions.filter((s: any) => s.status === "completed");
  const totalSpent = completed.reduce((sum: number, s: any) => sum + (Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20") * 1.20, 0);
  const emailVerified = verification?.emailVerificationStatus === "approved";
  const idStatus = verification?.governmentIdStatus;

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ color: "white", fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 4 }}>
          Welcome back, {user?.name?.split(" ")[0] || "Learner"} 👋
        </h2>
        <p style={{ color: clr.textMuted, fontSize: 13 }}>Track your learning journey and manage sessions</p>
      </div>

      {/* Verification alerts */}
      {(!emailVerified || idStatus !== "approved") && (
        <div style={{ background: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.2)", borderRadius: 14, padding: "16px 20px", marginBottom: 22 }}>
          <p style={{ color: "#fbbf24", fontWeight: 700, fontSize: 13, marginBottom: 10 }}>Complete Account Verification</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {!emailVerified && (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 20, height: 20, borderRadius: "50%", background: "rgba(234,179,8,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Mail style={{ width: 10, height: 10, color: "#fbbf24" }} />
                </div>
                <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 12 }}>Email not verified</span>
                <button onClick={() => setSection("settings")} style={{ marginLeft: "auto", padding: "4px 12px", borderRadius: 8, background: "rgba(234,179,8,0.15)", color: "#fbbf24", border: "none", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>Verify</button>
              </div>
            )}
            {idStatus !== "approved" && (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 20, height: 20, borderRadius: "50%", background: "rgba(234,179,8,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <FileText style={{ width: 10, height: 10, color: "#fbbf24" }} />
                </div>
                <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 12 }}>
                  ID {idStatus === "pending" ? "under review" : "not uploaded"}
                </span>
                <button onClick={() => setSection("settings")} style={{ marginLeft: "auto", padding: "4px 12px", borderRadius: 8, background: "rgba(234,179,8,0.15)", color: "#fbbf24", border: "none", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                  {idStatus === "pending" ? "View" : "Upload"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)", gap: 14, marginBottom: 28 }}>
        <KpiCard label="Wallet Balance" value={`$${parseFloat(walletBalance || "0").toFixed(2)}`} icon={Wallet} color={clr.blue} sub="Available to spend" />
        <KpiCard label="Sessions Booked" value={sessions.length} icon={BookOpen} color={clr.indigo} sub="All time" />
        <KpiCard label="Upcoming" value={upcoming.length} icon={Clock} color={clr.yellow} sub="Confirmed" />
        <KpiCard label="Total Spent" value={`$${totalSpent.toFixed(0)}`} icon={DollarSign} color={clr.purple} sub="Completed sessions" />
      </div>

      {/* Book session CTA */}
      <div style={{ background: "linear-gradient(135deg, rgba(59,130,246,0.12), rgba(99,102,241,0.06))", border: "1px solid rgba(59,130,246,0.25)", borderRadius: 16, padding: "20px 24px", marginBottom: 20, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between" }}
        onClick={() => navigate("/tutors")}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 46, height: 46, borderRadius: 13, background: "rgba(59,130,246,0.18)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Search style={{ width: 20, height: 20, color: "#60a5fa" }} />
          </div>
          <div>
            <p style={{ color: "white", fontWeight: 700, fontSize: 15 }}>Find a Language Tutor</p>
            <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 2 }}>Browse verified tutors and book your next language session</p>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 18px", borderRadius: 10, background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap" }}>
          Browse Tutors <ArrowRight style={{ width: 14, height: 14 }} />
        </div>
      </div>

      {/* Upcoming sessions preview */}
      {upcoming.length > 0 && (
        <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 16, padding: "20px 24px" }}>
          <p style={{ color: clr.textMuted, fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 14 }}>Upcoming Sessions</p>
          {upcoming.slice(0, 3).map((s: any) => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderBottom: `1px solid ${clr.border}` }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: "rgba(59,130,246,0.12)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <BookOpen style={{ width: 15, height: 15, color: clr.blue }} />
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ color: "white", fontWeight: 600, fontSize: 13 }}>Session #{s.id}</p>
                <p style={{ color: clr.textMuted, fontSize: 11, marginTop: 2 }}>
                  {s.startTime ? new Date(s.startTime).toLocaleString(document.documentElement.lang || "en-US", { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"} · {s.durationMinutes} min
                </p>
              </div>
              <span style={{ background: `${s.status === "confirmed" ? clr.green : clr.yellow}20`, color: s.status === "confirmed" ? clr.green : clr.yellow, border: `1px solid ${s.status === "confirmed" ? clr.green : clr.yellow}35`, borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 700 }}>
                {s.status}
              </span>
            </div>
          ))}
          {upcoming.length > 3 && (
            <button onClick={() => setSection("sessions")} style={{ marginTop: 10, width: "100%", padding: "9px", background: "none", border: `1px solid ${clr.border}`, borderRadius: 10, color: clr.textMuted, fontSize: 12, cursor: "pointer" }}>
              View all {upcoming.length} sessions →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── SESSIONS ─────────────────────────────────────────────────────────────────
function SessionsTab({ sessions, bids, selectBidderMutation, navigate }: any) {
  const [tab, setTab] = useState<"upcoming" | "open" | "history">("upcoming");
  const upcoming = sessions.filter((s: any) => ["pending","confirmed"].includes(s.status));
  const openSessions = sessions.filter((s: any) => s.status === "open");
  const past = sessions.filter((s: any) => ["completed","cancelled"].includes(s.status));

  const tabStyle = (t: string) => ({
    padding: "8px 20px", borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: "pointer", border: "none",
    background: tab === t ? "rgba(59,130,246,0.2)" : "transparent",
    color: tab === t ? "#93c5fd" : clr.textMuted,
  });

  const list = tab === "upcoming" ? upcoming : tab === "history" ? past : [];

  const statusColor = (status: string) => {
    if (status === "completed") return clr.green;
    if (status === "confirmed") return clr.blue;
    if (status === "cancelled") return clr.red;
    return clr.yellow;
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ color: "white", fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>My Sessions</h2>
        <p style={{ color: clr.textMuted, fontSize: 13, marginTop: 5 }}>Track your upcoming and past language sessions</p>
      </div>

      <div style={{ display: "flex", gap: 6, marginBottom: 22, background: "rgba(255,255,255,0.03)", borderRadius: 12, padding: 4, width: "fit-content", flexWrap: "wrap" }}>
        <button style={tabStyle("upcoming")} onClick={() => setTab("upcoming")}>
          Upcoming {upcoming.length > 0 && <span style={{ background: clr.blue, color: "white", borderRadius: 10, padding: "1px 7px", fontSize: 10, fontWeight: 800, marginLeft: 6 }}>{upcoming.length}</span>}
        </button>
        <button style={tabStyle("open")} onClick={() => setTab("open")}>
          Open Bids {openSessions.length > 0 && <span style={{ background: "#f59e0b", color: "white", borderRadius: 10, padding: "1px 7px", fontSize: 10, fontWeight: 800, marginLeft: 6 }}>{openSessions.length}</span>}
        </button>
        <button style={tabStyle("history")} onClick={() => setTab("history")}>History ({past.length})</button>
      </div>

      {tab === "open" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {openSessions.length === 0 ? (
            <div style={{ padding: "60px 20px", textAlign: "center", background: clr.card, border: `1px dashed ${clr.border}`, borderRadius: 16 }}>
              <p style={{ color: clr.textMuted, fontSize: 14 }}>No open sessions — when a tutor declines or the deadline passes, sessions appear here for bidding.</p>
            </div>
          ) : openSessions.map((s: any) => {
            const sessionBids = bids.filter((b: any) => b.sessionId === s.id);
            return (
              <div key={s.id} style={{ background: "rgba(245,158,11,0.05)", border: "1px solid rgba(245,158,11,0.25)", borderRadius: 16, padding: "20px 22px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                  <div>
                    <p style={{ color: "white", fontWeight: 700, fontSize: 14 }}>Session #{s.id} — Open for Bids</p>
                    <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 4, display: "flex", alignItems: "center", gap: 5 }}>
                      <Clock style={{ width: 12, height: 12 }} />
                      {s.startTime ? new Date(s.startTime).toLocaleString(document.documentElement.lang || "en-US", { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"} · {s.durationMinutes} min
                    </p>
                  </div>
                  <p style={{ color: "white", fontWeight: 800, fontSize: 18 }}>${((Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20") * 1.20).toFixed(0)}</p>
                </div>
                {sessionBids.length === 0 ? (
                  <p style={{ color: clr.textDim, fontSize: 12, fontStyle: "italic" }}>No bids yet — tutors matching your language will see this and can bid.</p>
                ) : (
                  <div>
                    <p style={{ color: clr.textMuted, fontSize: 12, marginBottom: 8, fontWeight: 600 }}>{sessionBids.length} tutor{sessionBids.length !== 1 ? "s" : ""} interested:</p>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {sessionBids.map((b: any) => (
                        <div key={b.id} style={{ borderRadius: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", overflow: "hidden" }}>
                          {/* Tutor header row */}
                          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                            <div style={{ width: 34, height: 34, borderRadius: 9, background: "rgba(99,102,241,0.18)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                              <span style={{ color: "#818cf8", fontWeight: 700, fontSize: 13 }}>{(b.tutorName || "T").charAt(0).toUpperCase()}</span>
                            </div>
                            <div style={{ flex: 1 }}>
                              <p style={{ color: "white", fontSize: 13, fontWeight: 700 }}>{b.tutorName || `Tutor #${b.tutorId}`}</p>
                              <p style={{ color: clr.textDim, fontSize: 11, marginTop: 1 }}>Bid placed {new Date(b.createdAt).toLocaleString(document.documentElement.lang || "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
                            </div>
                          </div>
                          {/* Actions */}
                          <div style={{ display: "flex", gap: 8, padding: "10px 14px" }}>
                            <a href={`/tutor/${b.tutorId}`} target="_blank" rel="noopener noreferrer"
                              style={{ flex: 1, padding: "8px", borderRadius: 8, background: "rgba(99,102,241,0.1)", color: "#a5b4fc", border: "1px solid rgba(99,102,241,0.25)", fontSize: 12, fontWeight: 600, cursor: "pointer", textAlign: "center", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
                              View Profile & CV
                            </a>
                            <button onClick={() => selectBidderMutation.mutate({ sessionId: s.id, tutorId: b.tutorId })} disabled={selectBidderMutation.isPending}
                              style={{ flex: 1, padding: "8px", borderRadius: 8, background: "rgba(34,197,94,0.15)", color: clr.green, border: "1px solid rgba(34,197,94,0.3)", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                              Select This Tutor
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab !== "open" && (list.length === 0 ? (
        <div style={{ padding: "60px 20px", textAlign: "center", background: clr.card, border: `1px dashed ${clr.border}`, borderRadius: 16 }}>
          <BookOpen style={{ width: 36, height: 36, color: "rgba(255,255,255,0.08)", margin: "0 auto 12px" }} />
          <p style={{ color: clr.textMuted, fontSize: 14, fontWeight: 600 }}>{tab === "upcoming" ? "No upcoming sessions" : "No past sessions"}</p>
          {tab === "upcoming" && (
            <button onClick={() => navigate("/tutors")} style={{ marginTop: 14, padding: "9px 20px", borderRadius: 10, background: "rgba(59,130,246,0.15)", color: clr.blue, border: `1px solid rgba(59,130,246,0.3)`, fontSize: 13, cursor: "pointer" }}>
              Book a Session
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {list.map((s: any) => (
            <div key={s.id} style={{ background: tab === "upcoming" ? "rgba(59,130,246,0.05)" : clr.card, border: `1px solid ${tab === "upcoming" ? "rgba(59,130,246,0.2)" : clr.border}`, borderRadius: 16, padding: "20px 22px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <p style={{ color: "white", fontWeight: 700, fontSize: 14 }}>Session #{s.id}</p>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, color: clr.textMuted, fontSize: 12, marginTop: 6 }}>
                    <Clock style={{ width: 12, height: 12 }} />
                    {s.startTime ? new Date(s.startTime).toLocaleString(document.documentElement.lang || "en-US", { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"} · {s.durationMinutes} min
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <p style={{ color: "white", fontWeight: 800, fontSize: 18 }}>${((Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20") * 1.20).toFixed(0)}</p>
                  <span style={{ background: `${statusColor(s.status)}20`, color: statusColor(s.status), border: `1px solid ${statusColor(s.status)}35`, borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 700 }}>
                    {s.status === "pending" ? "awaiting tutor" : s.status}
                  </span>
                </div>
              </div>
              {/* View tutor profile & CV */}
              {s.tutorId && (
                <div style={{ marginTop: 12 }}>
                  <a href={`/tutor/${s.tutorId}`} target="_blank" rel="noopener noreferrer"
                    style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 9, background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", color: "#a5b4fc", fontSize: 12, fontWeight: 600, textDecoration: "none", width: "fit-content" }}>
                    View Tutor Profile & CV
                  </a>
                </div>
              )}
              <div style={{ marginTop: 10 }}>
                <CallRoom sessionId={s.id} meetingLink={s.meetingLink || null} sessionStatus={s.status} />
              </div>
              {s.status === "completed" && (
                <button onClick={() => navigate(`/review/${s.id}/${s.tutorId}`)}
                  style={{ marginTop: 12, width: "100%", padding: "10px", borderRadius: 10, background: "rgba(99,102,241,0.1)", color: "#a5b4fc", border: "1px solid rgba(99,102,241,0.25)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                  ★ Leave a Review
                </button>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ── WALLET ────────────────────────────────────────────────────────────────────
function WalletTab({ walletBalance, transactions, user, refetch, isMobile }: any) {
  const [amount, setAmount] = useState(10);
  const [topping, setTopping] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [gateway, setGateway] = useState<"paystack" | "pesapal">("paystack");
  const initTopUpMut = trpc.wallet.initializeTopUp.useMutation();
  const initTopUpPaystackMut = trpc.wallet.initializeTopUpPaystack.useMutation();
  const gatewayAvailabilityQ = trpc.paymentGateways.availability.useQuery();
  const verifyTopUpMut = trpc.wallet.verifyTopUp.useMutation();

  const presets = [5, 10, 20, 50];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("wallet_ref");
    if (!ref) return;
    window.history.replaceState({}, "", "/learner/dashboard");
    setVerifying(true);
    verifyTopUpMut.mutateAsync({ reference: ref })
      .then(() => refetch())
      .catch((e: any) => setError("Verification failed. Contact support with ref: " + ref))
      .finally(() => setVerifying(false));
  }, []);

  const handleTopUp = async () => {
    setError(""); setTopping(true);
    try {
      const { authorizationUrl } = gateway === "paystack"
        ? await initTopUpPaystackMut.mutateAsync({ amountUSD: amount })
        : await initTopUpMut.mutateAsync({ amountUSD: amount });
      if (!authorizationUrl) throw new Error("No payment URL returned.");
      window.location.href = authorizationUrl;
    } catch (e: any) { setError(e?.message || "Failed to initialize payment."); setTopping(false); }
  };

  const balance = parseFloat(walletBalance || "0");

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ color: "white", fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>Wallet</h2>
        <p style={{ color: clr.textMuted, fontSize: 13, marginTop: 5 }}>Top up your wallet to book sessions instantly</p>
      </div>

      {verifying && (
        <div style={{ padding: "16px 20px", background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 14, marginBottom: 18, display: "flex", alignItems: "center", gap: 10 }}>
          <Loader2 style={{ width: 16, height: 16, color: clr.blue }} className="animate-spin" />
          <span style={{ color: "#93c5fd", fontSize: 14 }}>Verifying your payment and crediting wallet…</span>
        </div>
      )}
      {verifyTopUpMut.isSuccess && (
        <div style={{ padding: "14px 18px", background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)", borderRadius: 14, marginBottom: 18, display: "flex", alignItems: "center", gap: 10 }}>
          <CheckCircle style={{ width: 16, height: 16, color: clr.green }} />
          <span style={{ color: clr.green, fontSize: 14, fontWeight: 600 }}>Wallet topped up successfully!</span>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 18, marginBottom: 24 }}>
        {/* Balance card */}
        <div style={{ background: "linear-gradient(135deg, rgba(59,130,246,0.15), rgba(99,102,241,0.08))", border: "1px solid rgba(59,130,246,0.25)", borderRadius: 20, padding: "28px 28px" }}>
          <p style={{ color: clr.textMuted, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Available Balance</p>
          <p style={{ color: "white", fontSize: 48, fontWeight: 900, letterSpacing: "-0.04em", marginBottom: 4 }}>${balance.toFixed(2)}</p>
          <p style={{ color: "rgba(59,130,246,0.8)", fontSize: 13 }}>Use to book language sessions</p>
        </div>

        {/* Top-up card */}
        <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 20, padding: "24px 24px" }}>
          <p style={{ color: clr.textMuted, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 14 }}>Top Up Amount (USD)</p>
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            {presets.map(p => (
              <button key={p} onClick={() => setAmount(p)}
                style={{ padding: "7px 14px", borderRadius: 9, border: `1px solid ${amount === p ? "rgba(59,130,246,0.5)" : clr.border}`, background: amount === p ? "rgba(59,130,246,0.15)" : "rgba(255,255,255,0.04)", color: amount === p ? "#93c5fd" : clr.textMuted, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                ${p}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <span style={{ color: clr.textMuted, fontSize: 13 }}>Custom: $</span>
            <input type="number" min={1} max={500} value={amount} onChange={e => setAmount(Math.max(1, parseInt(e.target.value) || 1))}
              style={{ flex: 1, padding: "8px 10px", borderRadius: 9, background: "rgba(255,255,255,0.05)", border: `1px solid ${clr.border}`, color: "white", fontSize: 14, outline: "none" }} />
          </div>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Choose payment provider" style={{ marginBottom: 10 }}>
            {([...(gatewayAvailabilityQ.data?.paystack ? ["paystack" as const] : []), "pesapal" as const]).map(provider => (
              <button key={provider} type="button" onClick={() => setGateway(provider)} aria-pressed={gateway === provider}
                style={{ padding: "8px 10px", borderRadius: 9, border: `1px solid ${gateway === provider ? "rgba(99,102,241,.7)" : clr.border}`, background: gateway === provider ? "rgba(99,102,241,.15)" : "transparent", color: gateway === provider ? "#c7d2fe" : clr.textMuted, fontSize: 12, fontWeight: 700 }}>
                {provider === "paystack" ? "Paystack" : "PesaPal"}
              </button>
            ))}
          </div>
          {verifying ? (
            <div style={{ padding: "12px", borderRadius: 11, background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", textAlign: "center", color: "#93c5fd", fontSize: 13 }}>
              <Loader2 style={{ width: 14, height: 14, display: "inline-block", marginRight: 6 }} className="animate-spin" />Verifying…
            </div>
          ) : (
            <button onClick={handleTopUp} disabled={topping || initTopUpMut.isPending || initTopUpPaystackMut.isPending}
              style={{ width: "100%", padding: "12px", borderRadius: 11, background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none", fontSize: 14, fontWeight: 700, cursor: topping ? "not-allowed" : "pointer", opacity: topping ? 0.7 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
              {topping || initTopUpMut.isPending || initTopUpPaystackMut.isPending
                ? <><Loader2 style={{ width: 14, height: 14 }} className="animate-spin" /> Redirecting…</>
                : <><Plus style={{ width: 14, height: 14 }} /> Add ${amount} via {gateway === "paystack" ? "Paystack" : "PesaPal"}</>}
            </button>
          )}
          {error && <p style={{ color: clr.red, fontSize: 12, marginTop: 8 }}>{error}</p>}
          <p style={{ color: clr.textDim, fontSize: 10, marginTop: 10, textAlign: "center" }}>Cards · mobile money · bank transfer (options vary by country)</p>
        </div>
      </div>

      {/* Transaction history */}
      <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 16, padding: "22px 24px" }}>
        <p style={{ color: clr.textMuted, fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Transaction History</p>
        {transactions.length === 0 ? (
          <div style={{ padding: "40px 20px", textAlign: "center" }}>
            <History style={{ width: 32, height: 32, color: "rgba(255,255,255,0.08)", margin: "0 auto 10px" }} />
            <p style={{ color: clr.textMuted, fontSize: 13 }}>No transactions yet</p>
            <p style={{ color: clr.textDim, fontSize: 12, marginTop: 4 }}>Top up your wallet to get started</p>
          </div>
        ) : transactions.map((tx: any) => (
          <div key={tx.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0", borderBottom: `1px solid ${clr.border}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: tx.type === "topup" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {tx.type === "topup" ? <Plus style={{ width: 14, height: 14, color: clr.green }} /> : <DollarSign style={{ width: 14, height: 14, color: clr.red }} />}
              </div>
              <div>
                <p style={{ color: "white", fontWeight: 600, fontSize: 13 }}>{tx.type === "topup" ? "Wallet Top-Up" : "Session Payment"}</p>
                <p style={{ color: clr.textMuted, fontSize: 11, marginTop: 2 }}>{tx.createdAt ? new Date(tx.createdAt).toLocaleDateString(document.documentElement.lang || "en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}</p>
              </div>
            </div>
            <p style={{ color: tx.type === "topup" ? clr.green : clr.red, fontWeight: 700, fontSize: 14 }}>
              {tx.type === "topup" ? "+" : ""}${Math.abs(parseFloat(tx.amount || "0")).toFixed(2)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── NOTIFICATIONS ─────────────────────────────────────────────────────────────
function NotificationsTab({ notifications, markNotifMutation, refetch }: any) {
  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ color: "white", fontSize: 20, fontWeight: 800, margin: 0 }}>Notifications</h2>
        <p style={{ color: clr.textMuted, fontSize: 13, marginTop: 5 }}>{notifications.filter((n: any) => !n.isRead).length} unread</p>
      </div>
      {notifications.length === 0 ? (
        <div style={{ padding: "60px 20px", textAlign: "center", background: clr.card, border: `1px dashed ${clr.border}`, borderRadius: 16 }}>
          <Bell style={{ width: 32, height: 32, color: "rgba(255,255,255,0.08)", margin: "0 auto 10px" }} />
          <p style={{ color: clr.textMuted, fontSize: 13 }}>You're all caught up</p>
        </div>
      ) : notifications.map((n: any) => (
        <div key={n.id} onClick={() => { if (!n.isRead) { markNotifMutation.mutate({ notificationId: n.id }); refetch(); } }}
          style={{ padding: "16px 20px", borderRadius: 14, cursor: n.isRead ? "default" : "pointer", background: n.isRead ? clr.card : "rgba(59,130,246,0.06)", border: `1px solid ${n.isRead ? clr.border : "rgba(59,130,246,0.2)"}`, marginBottom: 10, display: "flex", gap: 14, alignItems: "flex-start" }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: n.isRead ? "rgba(255,255,255,0.04)" : "rgba(59,130,246,0.14)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Bell style={{ width: 15, height: 15, color: n.isRead ? clr.textMuted : clr.blue }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ color: "white", fontWeight: n.isRead ? 500 : 700, fontSize: 13 }}>{n.title}</p>
            <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 3 }}>{n.message}</p>
            <p style={{ color: clr.textDim, fontSize: 11, marginTop: 4 }}>{n.createdAt ? new Date(n.createdAt).toLocaleString() : ""}</p>
          </div>
          {!n.isRead && <div style={{ width: 8, height: 8, borderRadius: "50%", background: clr.blue, flexShrink: 0, marginTop: 4 }} />}
        </div>
      ))}
    </div>
  );
}

// ── SETTINGS ─────────────────────────────────────────────────────────────────
function SettingsTab({ user, verification, documents, navigate, logout, refetchVerif, refetchDocs }: any) {
  const [sendingVerif, setSendingVerif] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [uploadingFront, setUploadingFront] = useState(false);
  const [uploadingBack, setUploadingBack] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const frontRef = useRef<HTMLInputElement>(null);
  const backRef = useRef<HTMLInputElement>(null);

  const sendVerifMut = trpc.verification.sendEmailVerification.useMutation();
  const uploadDocMut = trpc.verification.uploadDocument.useMutation();

  const emailStatus = verification?.emailVerificationStatus;
  const idStatus = verification?.governmentIdStatus;

  const govDocs = (documents || []).filter((d: any) => d.documentType === "government_id");
  const frontDoc = govDocs[0];
  const backDoc = govDocs[1];

  const handleSendVerif = async () => {
    setSendingVerif(true);
    try {
      await sendVerifMut.mutateAsync();
      setEmailSent(true);
    } catch {}
    setSendingVerif(false);
  };

  const uploadFile = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const base64 = (e.target?.result as string).split(",")[1];
          const res = await fetch("/api/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: base64, filename: file.name, mimeType: file.type }),
          });
          const { fileUrl } = await res.json();
          resolve(fileUrl);
        } catch (err) { reject(err); }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleUploadId = async (file: File, side: "front" | "back") => {
    setUploadError("");
    if (side === "front") setUploadingFront(true); else setUploadingBack(true);
    try {
      const fileUrl = await uploadFile(file);
      await uploadDocMut.mutateAsync({ documentType: "government_id", fileUrl, fileKey: `id-${side}-${Date.now()}` });
      refetchDocs();
      refetchVerif();
    } catch (e: any) {
      setUploadError("Upload failed: " + (e?.message || "Try again"));
    } finally {
      if (side === "front") setUploadingFront(false); else setUploadingBack(false);
    }
  };

  const idStatusColor = idStatus === "approved" ? clr.green : idStatus === "pending" ? clr.yellow : clr.textMuted;
  const idStatusLabel = idStatus === "approved" ? "Approved ✓" : idStatus === "pending" ? "Under Review" : "Not Submitted";

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ color: "white", fontSize: 20, fontWeight: 800, margin: 0 }}>Settings</h2>
        <p style={{ color: clr.textMuted, fontSize: 13, marginTop: 5 }}>Account details, verification, and preferences</p>
      </div>

      {/* Account info */}
      <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 16, padding: "4px 22px", marginBottom: 18 }}>
        <p style={{ color: clr.textMuted, fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", paddingTop: 16 }}>Account</p>
        {[
          { label: "Full Name", value: user?.name || "—", icon: Users },
          { label: "Email Address", value: user?.email || "—", icon: Mail },
          { label: "Account Type", value: "Language Learner", icon: BookOpen },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 0", borderBottom: `1px solid ${clr.border}` }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: "rgba(255,255,255,0.04)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon style={{ width: 14, height: 14, color: clr.textMuted }} />
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ color: clr.textMuted, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</p>
              <p style={{ color: "white", fontSize: 13, marginTop: 2 }}>{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Email Verification */}
      <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 16, padding: "20px 22px", marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div>
            <p style={{ color: "white", fontWeight: 700, fontSize: 14 }}>Email Verification</p>
            <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 3 }}>Verify your email to activate your account</p>
          </div>
          <span style={{ padding: "4px 12px", borderRadius: 20, background: emailStatus === "approved" ? "rgba(34,197,94,0.12)" : "rgba(234,179,8,0.1)", color: emailStatus === "approved" ? clr.green : clr.yellow, fontSize: 11, fontWeight: 700 }}>
            {emailStatus === "approved" ? "✓ Verified" : "Not Verified"}
          </span>
        </div>
        {emailStatus !== "approved" && (
          <div>
            {emailSent ? (
              <div style={{ padding: "12px 16px", borderRadius: 10, background: "rgba(34,197,94,0.07)", border: "1px solid rgba(34,197,94,0.2)", color: clr.green, fontSize: 13 }}>
                ✓ Verification email sent to <strong>{user?.email}</strong>. Check your inbox and click the link.
              </div>
            ) : (
              <button onClick={handleSendVerif} disabled={sendingVerif}
                style={{ width: "100%", padding: "12px", borderRadius: 11, background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none", fontSize: 13, fontWeight: 700, cursor: sendingVerif ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
                {sendingVerif ? <><Loader2 style={{ width: 14, height: 14 }} className="animate-spin" /> Sending…</> : <><Mail style={{ width: 14, height: 14 }} /> Send Verification Email</>}
              </button>
            )}
          </div>
        )}
        {emailStatus === "approved" && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: clr.green, fontSize: 13 }}>
            <CheckCircle style={{ width: 14, height: 14 }} /> Your email address has been verified
          </div>
        )}
      </div>

      {/* ID Verification */}
      <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 16, padding: "20px 22px", marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <div>
            <p style={{ color: "white", fontWeight: 700, fontSize: 14 }}>Government ID</p>
            <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 3 }}>Upload front and back of your national ID or passport</p>
          </div>
          <span style={{ padding: "4px 12px", borderRadius: 20, background: `${idStatusColor}15`, color: idStatusColor, fontSize: 11, fontWeight: 700 }}>
            {idStatusLabel}
          </span>
        </div>

        {uploadError && <p style={{ color: clr.red, fontSize: 12, marginBottom: 12 }}>{uploadError}</p>}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          {/* Front */}
          <div style={{ border: `2px dashed ${frontDoc ? "rgba(34,197,94,0.4)" : clr.border}`, borderRadius: 14, padding: "20px 16px", textAlign: "center", background: frontDoc ? "rgba(34,197,94,0.04)" : "rgba(255,255,255,0.02)" }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: frontDoc ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px" }}>
              {frontDoc ? <CheckCircle style={{ width: 20, height: 20, color: clr.green }} /> : <FileText style={{ width: 20, height: 20, color: clr.textDim }} />}
            </div>
            <p style={{ color: frontDoc ? clr.green : "white", fontWeight: 700, fontSize: 13, marginBottom: 4 }}>ID Front</p>
            <p style={{ color: clr.textMuted, fontSize: 11, marginBottom: 12 }}>
              {frontDoc ? "Uploaded ✓" : "Front side of your ID"}
            </p>
            <input ref={frontRef} type="file" accept="image/*,.pdf" style={{ display: "none" }} onChange={e => { if (e.target.files?.[0]) handleUploadId(e.target.files[0], "front"); }} />
            <button onClick={() => frontRef.current?.click()} disabled={uploadingFront || idStatus === "approved"}
              style={{ padding: "8px 16px", borderRadius: 9, background: frontDoc ? "rgba(34,197,94,0.1)" : "rgba(59,130,246,0.15)", color: frontDoc ? clr.green : clr.blue, border: `1px solid ${frontDoc ? "rgba(34,197,94,0.3)" : "rgba(59,130,246,0.3)"}`, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
              {uploadingFront ? <Loader2 style={{ width: 12, height: 12, display: "inline-block" }} className="animate-spin" /> : frontDoc ? "Replace" : "Upload"}
            </button>
          </div>

          {/* Back */}
          <div style={{ border: `2px dashed ${backDoc ? "rgba(34,197,94,0.4)" : clr.border}`, borderRadius: 14, padding: "20px 16px", textAlign: "center", background: backDoc ? "rgba(34,197,94,0.04)" : "rgba(255,255,255,0.02)" }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: backDoc ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px" }}>
              {backDoc ? <CheckCircle style={{ width: 20, height: 20, color: clr.green }} /> : <FileText style={{ width: 20, height: 20, color: clr.textDim }} />}
            </div>
            <p style={{ color: backDoc ? clr.green : "white", fontWeight: 700, fontSize: 13, marginBottom: 4 }}>ID Back</p>
            <p style={{ color: clr.textMuted, fontSize: 11, marginBottom: 12 }}>
              {backDoc ? "Uploaded ✓" : "Back side of your ID"}
            </p>
            <input ref={backRef} type="file" accept="image/*,.pdf" style={{ display: "none" }} onChange={e => { if (e.target.files?.[0]) handleUploadId(e.target.files[0], "back"); }} />
            <button onClick={() => backRef.current?.click()} disabled={uploadingBack || idStatus === "approved"}
              style={{ padding: "8px 16px", borderRadius: 9, background: backDoc ? "rgba(34,197,94,0.1)" : "rgba(59,130,246,0.15)", color: backDoc ? clr.green : clr.blue, border: `1px solid ${backDoc ? "rgba(34,197,94,0.3)" : "rgba(59,130,246,0.3)"}`, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
              {uploadingBack ? <Loader2 style={{ width: 12, height: 12, display: "inline-block" }} className="animate-spin" /> : backDoc ? "Replace" : "Upload"}
            </button>
          </div>
        </div>

        {frontDoc && backDoc && idStatus === "pending" && (
          <div style={{ marginTop: 14, padding: "12px 16px", borderRadius: 10, background: "rgba(234,179,8,0.07)", border: "1px solid rgba(234,179,8,0.2)", color: clr.yellow, fontSize: 13 }}>
            Both documents uploaded — under admin review. You'll be notified once approved.
          </div>
        )}
        {idStatus === "approved" && (
          <div style={{ marginTop: 14, padding: "12px 16px", borderRadius: 10, background: "rgba(34,197,94,0.07)", border: "1px solid rgba(34,197,94,0.2)", color: clr.green, fontSize: 13 }}>
            <CheckCircle style={{ width: 14, height: 14, display: "inline-block", marginRight: 6 }} />
            Government ID verified and approved
          </div>
        )}
      </div>

      {/* Security */}
      <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 16, padding: "4px 22px", marginBottom: 28 }}>
        <p style={{ color: clr.textMuted, fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", paddingTop: 16 }}>Security & Help</p>
        {[
          { label: "Change Password", action: () => navigate("/forgot-password") },
          { label: "Privacy Policy", action: () => navigate("/privacy") },
          { label: "Terms of Service", action: () => navigate("/terms") },
          { label: "Live Support Chat", action: () => { const api = (window as any).Tawk_API; if (api?.maximize) api.maximize(); else if (api?.toggle) api.toggle(); else navigate("/support"); } },
          { label: "FAQ & Help Centre", action: () => navigate("/support") },
        ].map(({ label, action }) => (
          <div key={label} onClick={action} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 0", borderBottom: `1px solid ${clr.border}`, cursor: "pointer" }}>
            <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 13 }}>{label}</span>
            <ChevronRight style={{ width: 14, height: 14, color: clr.textDim }} />
          </div>
        ))}
      </div>

      {/* Sign Out */}
      <button onClick={logout}
        style={{ width: "100%", padding: "16px", borderRadius: 14, background: "rgba(239,68,68,0.08)", border: "2px solid rgba(239,68,68,0.3)", color: clr.red, fontSize: 15, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}
        onMouseEnter={e => (e.currentTarget.style.background = "rgba(239,68,68,0.14)")}
        onMouseLeave={e => (e.currentTarget.style.background = "rgba(239,68,68,0.08)")}>
        <LogOut style={{ width: 18, height: 18 }} /> Sign Out of Account
      </button>
    </div>
  );
}

// ── LANGUAGES ─────────────────────────────────────────────────────────────────

function LanguagesTab({ sessions, navigate, isMobile }: any) {
  const stored = (() => { try { return JSON.parse(localStorage.getItem("learner_target_langs") || "[]"); } catch { return []; } })();
  const [selectedLangs, setSelectedLangs] = useState<string[]>(stored);
  const [search, setSearch] = useState("");

  useEffect(() => {
    localStorage.setItem("learner_target_langs", JSON.stringify(selectedLangs));
  }, [selectedLangs]);

  const completedSessions = (sessions || []).filter((s: any) => s.status === "completed");
  const totalHours = completedSessions.reduce((sum: number, s: any) => sum + (Number(s.durationMinutes) || 0) / 60, 0);

  const getHoursForLang = (lang: string) => {
    const matching = completedSessions.filter((s: any) =>
      s.notes && s.notes.toLowerCase().includes(lang.toLowerCase())
    );
    return matching.reduce((sum: number, s: any) => sum + (Number(s.durationMinutes) || 0) / 60, 0);
  };

  const addLang = (lang: string) => {
    if (!selectedLangs.includes(lang)) setSelectedLangs([...selectedLangs, lang]);
    setSearch("");
  };

  const removeLang = (lang: string) => setSelectedLangs(selectedLangs.filter(l => l !== lang));

  const filteredLangs = ALL_LANGUAGES.filter(l =>
    !selectedLangs.includes(l) && l.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ color: "white", fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>My Languages</h2>
        <p style={{ color: clr.textMuted, fontSize: 13, marginTop: 5 }}>Track the languages you're learning</p>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(3, 1fr)", gap: 14, marginBottom: 24 }}>
        <KpiCard label="Languages Learning" value={selectedLangs.length} icon={Globe} color={clr.blue} sub="Target languages" />
        <KpiCard label="Completed Sessions" value={completedSessions.length} icon={BookMarked} color={clr.green} sub="All time" />
        <KpiCard label="Total Practice Hours" value={`${totalHours.toFixed(1)}h`} icon={Clock} color={clr.purple} sub="From completed sessions" />
      </div>

      {/* Current languages */}
      {selectedLangs.length === 0 ? (
        <div style={{ padding: "60px 20px", textAlign: "center", background: clr.card, border: `1px dashed ${clr.border}`, borderRadius: 16, marginBottom: 20 }}>
          <Globe style={{ width: 40, height: 40, color: "rgba(255,255,255,0.08)", margin: "0 auto 14px" }} />
          <p style={{ color: "white", fontSize: 16, fontWeight: 700, marginBottom: 6 }}>No languages added yet</p>
          <p style={{ color: clr.textMuted, fontSize: 13 }}>Search below to add the languages you're learning</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12, marginBottom: 20 }}>
          {selectedLangs.map(lang => {
            const hrs = getHoursForLang(lang);
            return (
              <div key={lang} style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 14, padding: "18px 18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(59,130,246,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Globe style={{ width: 16, height: 16, color: clr.blue }} />
                  </div>
                  <button onClick={() => removeLang(lang)}
                    style={{ width: 24, height: 24, borderRadius: "50%", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: clr.red, fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1 }}>
                    ×
                  </button>
                </div>
                <p style={{ color: "white", fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{lang}</p>
                <p style={{ color: clr.textMuted, fontSize: 12, marginBottom: 12 }}>
                  {hrs > 0 ? `${hrs.toFixed(1)} hrs practice` : "0 hrs practice"}
                </p>
                <button onClick={() => navigate("/tutors")}
                  style={{ width: "100%", padding: "7px 12px", borderRadius: 9, background: "rgba(59,130,246,0.1)", color: "#93c5fd", border: "1px solid rgba(59,130,246,0.25)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                  Find tutors →
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Add language search */}
      <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 16, padding: "20px 22px" }}>
        <p style={{ color: clr.textMuted, fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 14 }}>Add a Language</p>
        <div style={{ position: "relative", marginBottom: 12 }}>
          <Search style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", width: 15, height: 15, color: clr.textMuted, pointerEvents: "none" }} />
          <input type="text" placeholder="Search languages…" value={search} onChange={e => setSearch(e.target.value)}
            style={{ width: "100%", padding: "10px 12px 10px 36px", borderRadius: 10, background: "rgba(255,255,255,0.04)", border: `1px solid ${clr.border}`, color: "white", fontSize: 13, outline: "none", boxSizing: "border-box" }} />
        </div>
        {search && (
          <div style={{ background: "#0d1b2a", border: `1px solid ${clr.border}`, borderRadius: 10, maxHeight: 200, overflowY: "auto" }}>
            {filteredLangs.length === 0 ? (
              <p style={{ padding: "12px 16px", color: clr.textMuted, fontSize: 13 }}>No matching languages</p>
            ) : filteredLangs.slice(0, 20).map(lang => (
              <button key={lang} onClick={() => addLang(lang)}
                style={{ display: "block", width: "100%", textAlign: "left", padding: "10px 16px", background: "transparent", border: "none", color: "rgba(255,255,255,0.75)", fontSize: 13, cursor: "pointer" }}>
                {lang}
              </button>
            ))}
          </div>
        )}
        <button onClick={() => navigate("/tutors")}
          style={{ marginTop: 16, width: "100%", padding: "11px", borderRadius: 10, background: "rgba(59,130,246,0.08)", color: clr.blue, border: "1px solid rgba(59,130,246,0.2)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
          Explore More Languages →
        </button>
      </div>
    </div>
  );
}

// ── PROGRESS ──────────────────────────────────────────────────────────────────

function ProgressTab({ sessions, user, isMobile }: any) {
  const completed = (sessions || []).filter((s: any) => s.status === "completed");
  const totalHours = completed.reduce((sum: number, s: any) => sum + (Number(s.durationMinutes) || 0) / 60, 0);
  const totalSpent = completed.reduce((sum: number, s: any) => sum + (Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20") * 1.20, 0);

  // Calculate streak
  const streak = (() => {
    if (completed.length === 0) return 0;
    const dates = completed
      .map((s: any) => s.startTime ? new Date(s.startTime).toDateString() : null)
      .filter(Boolean)
      .map((d: string) => new Date(d).getTime());
    const uniqueDates = Array.from(new Set<number>(dates)).sort((a, b) => b - a);
    let count = 0;
    let prev = Date.now();
    for (const d of uniqueDates) {
      const diff = (prev - d) / (1000 * 60 * 60 * 24);
      if (diff <= 2) { count++; prev = d; } else break;
    }
    return count;
  })();

  const badges = [
    { id: "first", label: "First Session", desc: "Completed your first session", icon: Star, unlocked: completed.length >= 1, color: clr.yellow },
    { id: "five", label: "5 Hours Learned", desc: "Accumulated 5 hours of practice", icon: Award, unlocked: totalHours >= 5, color: clr.blue },
    { id: "ten", label: "10 Sessions", desc: "Completed 10 sessions", icon: Target, unlocked: completed.length >= 10, color: clr.green },
    { id: "streak", label: "On a Streak", desc: "3+ consecutive days of learning", icon: Flame, unlocked: streak >= 3, color: "#f97316" },
  ];

  const last5 = [...completed].sort((a: any, b: any) => new Date(b.startTime || 0).getTime() - new Date(a.startTime || 0).getTime()).slice(0, 5);

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ color: "white", fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>Learning Progress</h2>
        <p style={{ color: clr.textMuted, fontSize: 13, marginTop: 5 }}>Your journey so far</p>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)", gap: 14, marginBottom: 24 }}>
        <KpiCard label="Sessions Done" value={completed.length} icon={CheckCircle} color={clr.green} sub="Completed" />
        <KpiCard label="Total Hours" value={`${totalHours.toFixed(1)}h`} icon={Clock} color={clr.blue} sub="Practice time" />
        <KpiCard label="Total Invested" value={`$${totalSpent.toFixed(0)}`} icon={DollarSign} color={clr.purple} sub="In your learning" />
        <KpiCard label="Day Streak" value={streak} icon={Flame} color="#f97316" sub="Consecutive days" />
      </div>

      {/* Achievements */}
      <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 16, padding: "20px 22px", marginBottom: 20 }}>
        <p style={{ color: clr.textMuted, fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Achievements</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
          {badges.map(b => {
            const Icon = b.icon;
            return (
              <div key={b.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 12, background: b.unlocked ? `${b.color}10` : "rgba(255,255,255,0.02)", border: `1px solid ${b.unlocked ? `${b.color}30` : clr.border}`, opacity: b.unlocked ? 1 : 0.5 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: b.unlocked ? `${b.color}18` : "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Icon style={{ width: 17, height: 17, color: b.unlocked ? b.color : clr.textDim }} />
                </div>
                <div>
                  <p style={{ color: b.unlocked ? "white" : clr.textMuted, fontWeight: 700, fontSize: 13 }}>{b.label}</p>
                  <p style={{ color: clr.textMuted, fontSize: 11, marginTop: 2 }}>{b.desc}</p>
                  {b.unlocked && <span style={{ fontSize: 10, color: b.color, fontWeight: 700 }}>Unlocked ✓</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent session timeline */}
      <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 16, padding: "20px 22px" }}>
        <p style={{ color: clr.textMuted, fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>Recent Completed Sessions</p>
        {last5.length === 0 ? (
          <div style={{ padding: "32px 20px", textAlign: "center" }}>
            <TrendingUp style={{ width: 32, height: 32, color: "rgba(255,255,255,0.08)", margin: "0 auto 10px" }} />
            <p style={{ color: clr.textMuted, fontSize: 13 }}>No completed sessions yet</p>
          </div>
        ) : (
          <div style={{ position: "relative" }}>
            <div style={{ position: "absolute", left: 17, top: 0, bottom: 0, width: 2, background: clr.border }} />
            {last5.map((s: any, i: number) => (
              <div key={s.id} style={{ display: "flex", alignItems: "flex-start", gap: 16, paddingBottom: i < last5.length - 1 ? 20 : 0, position: "relative" }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "rgba(34,197,94,0.12)", border: `2px solid ${clr.green}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, zIndex: 1 }}>
                  <CheckCircle style={{ width: 14, height: 14, color: clr.green }} />
                </div>
                <div style={{ flex: 1, paddingTop: 6 }}>
                  <p style={{ color: "white", fontWeight: 600, fontSize: 13 }}>Session #{s.id}</p>
                  <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 3 }}>
                    {s.startTime ? new Date(s.startTime).toLocaleString(document.documentElement.lang || "en-US", { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}
                    {" · "}{s.durationMinutes} min · ${((Number(s.durationMinutes) / 60) * parseFloat(s.agreedRate || "20") * 1.20).toFixed(0)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── MAIN ─────────────────────────────────────────────────────────────────────
export default function LearnerDashboard() {
  const { formatMoney } = useLocalization();
  const { user, logout } = useAuth({ redirectOnUnauthenticated: true });
  const [, navigate] = useLocation();
  const [section, setSection] = useState<Section>("overview");
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sessionsQ         = trpc.sessions.getLearnerSessions.useQuery();
  const bidsQ             = trpc.sessions.getBids.useQuery();
  const notifsQ           = trpc.notifications.getAll.useQuery();
  const profileQ          = trpc.user.getLearnerProfile.useQuery();
  const walletQ           = trpc.wallet.getBalance.useQuery();
  const docsQ             = trpc.verification.getDocuments.useQuery();
  const markNotifMut      = trpc.notifications.markAsRead.useMutation();
  const verifySessionPayMut = trpc.intasendPayment.verify.useMutation();
  const selectBidderMut   = trpc.sessions.selectBidder.useMutation({ onSuccess: () => { sessionsQ.refetch(); bidsQ.refetch(); } });

  // Handle return from IntaSend redirect-based session payment
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("session_pay_ref");
    const sid = params.get("session_pay_sid");
    if (!ref || !sid) return;
    window.history.replaceState({}, "", "/learner/dashboard");
    verifySessionPayMut.mutateAsync({ reference: ref, sessionId: parseInt(sid, 10) })
      .then(() => { sessionsQ.refetch(); setSection("sessions"); })
      .catch(() => {});
  }, []);

  const sessions      = ((sessionsQ.data as any[]) || []).filter((s: any) => s.status !== "awaiting_payment");
  const bids          = (bidsQ.data as any[]) || [];
  const notifications = (notifsQ.data as any[]) || [];
  const profile       = profileQ.data?.profile as any;
  const verification  = profileQ.data?.verification as any;
  const walletBalance = (walletQ.data as any)?.balance || "0.00";
  const transactions  = (walletQ.data as any)?.transactions || [];
  const documents     = (docsQ.data as any[]) || [];

  const unread = notifications.filter((n: any) => !n.isRead).length;
  const isEmailVerified = verification?.emailVerificationStatus === "approved";
  const isIdVerified = verification?.governmentIdStatus === "approved";
  const isFullyVerified = verification?.overallStatus === "verified";

  if (!user) return null;

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: clr.bg, fontFamily: "'DM Sans', sans-serif", color: "white" }}>
      {/* Mobile backdrop */}
      {isMobile && sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 199, backdropFilter: "blur(2px)" }} />
      )}
      {/* Sidebar */}
      <aside style={{ width: 240, flexShrink: 0, background: clr.sidebar, borderRight: `1px solid ${clr.border}`, display: "flex", flexDirection: "column", position: isMobile ? "fixed" : "sticky", top: 0, left: isMobile ? (sidebarOpen ? 0 : -260) : 0, height: "100vh", overflowY: "auto", zIndex: isMobile ? 200 : 10, transition: "left 0.25s ease" }}>
        {/* Logo + Home */}
        <div style={{ padding: "18px 16px 14px", borderBottom: `1px solid ${clr.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <button onClick={() => setSection("overview")} style={{ display: "flex", alignItems: "center", gap: 9, background: "none", border: "none", cursor: "pointer", padding: 0 }}>
            <img src="/favicon.svg" alt="LinguaMarket" style={{ width: 32, height: 32, borderRadius: 8, flexShrink: 0 }} />
            <div style={{ textAlign: "left" }}>
              <p style={{ fontWeight: 800, fontSize: 13, color: "white", lineHeight: 1 }}>LinguaMarket</p>
              <p style={{ color: clr.textDim, fontSize: 10, marginTop: 2 }}>Learner Portal</p>
            </div>
          </button>
          <button onClick={() => setSection("overview")} title="Dashboard Home"
            style={{ width: 30, height: 30, borderRadius: 8, background: "rgba(255,255,255,0.05)", border: `1px solid ${clr.border}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", textDecoration: "none" }}>
            <Home style={{ width: 13, height: 13, color: clr.textMuted }} />
          </button>
        </div>

        {/* Profile snapshot */}
        <div style={{ padding: "14px 16px", borderBottom: `1px solid ${clr.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <div style={{ width: 42, height: 42, borderRadius: "50%", background: "linear-gradient(135deg, rgba(59,130,246,0.3), rgba(99,102,241,0.2))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 800, color: "#60a5fa", border: "2px solid rgba(59,130,246,0.25)", flexShrink: 0 }}>
              {user.name?.charAt(0)?.toUpperCase() || "L"}
            </div>
            <div style={{ minWidth: 0 }}>
              <p style={{ color: "white", fontWeight: 700, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.name}</p>
              <p style={{ color: clr.textDim, fontSize: 10, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.email}</p>
            </div>
          </div>
          {/* Wallet balance pill */}
          <div style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 20, background: "rgba(59,130,246,0.1)", color: "#93c5fd", fontSize: 11, fontWeight: 700, border: "1px solid rgba(59,130,246,0.2)" }}>
            <Wallet style={{ width: 9, height: 9 }} /> {formatMoney(walletBalance)} wallet
          </div>
          {isFullyVerified && (
            <div style={{ marginTop: 6, display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 20, background: "rgba(34,197,94,0.1)", color: clr.green, fontSize: 10, fontWeight: 700 }}>
              <CheckCircle style={{ width: 9, height: 9 }} /> Verified
            </div>
          )}
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "8px 8px" }}>
          {NAV.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            const badge = id === "notifications" && unread > 0 ? unread : null;
            return (
              <button key={id} onClick={() => { setSection(id); if (isMobile) setSidebarOpen(false); }}
                style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 9, marginBottom: 1, cursor: "pointer", border: active ? "1px solid rgba(59,130,246,0.35)" : "1px solid transparent", background: active ? "rgba(59,130,246,0.22)" : "transparent", color: active ? "white" : "rgba(255,255,255,0.72)" }}>
                <Icon style={{ width: 15, height: 15, color: active ? "#60a5fa" : "rgba(255,255,255,0.55)", flexShrink: 0 }} />
                <span style={{ fontSize: 13, fontWeight: active ? 700 : 400, flex: 1, textAlign: "left" }}>{label}</span>
                {badge && <span style={{ background: clr.red, color: "white", borderRadius: 10, padding: "1px 6px", fontSize: 10, fontWeight: 800 }}>{badge}</span>}
              </button>
            );
          })}
        </nav>

        {/* Sign out */}
        <div style={{ padding: "10px 10px 14px", borderTop: `1px solid ${clr.border}` }}>
          <button onClick={logout}
            style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 12px", borderRadius: 10, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: clr.red, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            onMouseEnter={e => (e.currentTarget.style.background = "rgba(239,68,68,0.18)")}
            onMouseLeave={e => (e.currentTarget.style.background = "rgba(239,68,68,0.1)")}>
            <LogOut style={{ width: 13, height: 13 }} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main style={{ flex: 1, overflowY: "auto" }}>
        {/* Top bar */}
        <div style={{ position: "sticky", top: 0, zIndex: 30, padding: isMobile ? "10px 14px" : "13px 30px", borderBottom: `1px solid ${clr.border}`, background: "rgba(7,17,31,0.92)", backdropFilter: "blur(16px)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {isMobile && (
              <button onClick={() => setSidebarOpen(s => !s)} style={{ width: 36, height: 36, borderRadius: 9, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, cursor: "pointer", flexShrink: 0 }}>
                <span style={{ width: 16, height: 2, background: "white", borderRadius: 2, display: "block" }} />
                <span style={{ width: 16, height: 2, background: "white", borderRadius: 2, display: "block" }} />
                <span style={{ width: 16, height: 2, background: "white", borderRadius: 2, display: "block" }} />
              </button>
            )}
            {!isMobile && (
              <>
                <button onClick={() => setSection("overview")}
                  style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 8, background: "rgba(255,255,255,0.04)", border: `1px solid ${clr.border}`, color: clr.textMuted, fontSize: 12, cursor: "pointer" }}>
                  <Home style={{ width: 12, height: 12 }} /> Dashboard
                </button>
                <div style={{ width: 1, height: 18, background: clr.border }} />
              </>
            )}
            <p style={{ color: "white", fontWeight: 700, fontSize: 14 }}>{NAV.find(n => n.id === section)?.label || "Dashboard"}</p>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <HeaderPreferences compact={isMobile} />
            {!isMobile && (
              <button onClick={() => setSection("wallet")}
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 13px", borderRadius: 9, background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", color: "#93c5fd", fontSize: 12, cursor: "pointer" }}>
                <Wallet style={{ width: 12, height: 12 }} /> {formatMoney(walletBalance)}
              </button>
            )}
            <button onClick={() => setSection("notifications")}
              style={{ position: "relative", background: unread > 0 ? "rgba(59,130,246,0.08)" : "rgba(255,255,255,0.04)", border: `1px solid ${unread > 0 ? "rgba(59,130,246,0.2)" : clr.border}`, borderRadius: 9, padding: "7px 9px", cursor: "pointer", color: unread > 0 ? clr.blue : clr.textMuted }}>
              <Bell style={{ width: 14, height: 14 }} />
              {unread > 0 && <span style={{ position: "absolute", top: -4, right: -4, width: 15, height: 15, background: clr.red, borderRadius: "50%", fontSize: 9, fontWeight: 800, color: "white", display: "flex", alignItems: "center", justifyContent: "center" }}>{unread}</span>}
            </button>
            {!isMobile && (
              <button onClick={() => setSection("settings")}
                style={{ display: "flex", alignItems: "center", gap: 7, padding: "6px 13px", borderRadius: 9, background: "rgba(255,255,255,0.04)", border: `1px solid ${clr.border}`, color: clr.textMuted, fontSize: 12, cursor: "pointer" }}>
                <div style={{ width: 20, height: 20, borderRadius: "50%", background: "rgba(59,130,246,0.3)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 800, color: "#60a5fa" }}>
                  {user.name?.charAt(0)?.toUpperCase() || "L"}
                </div>
                Settings
              </button>
            )}
            {isMobile && (
              <button onClick={logout} style={{ display: "flex", alignItems: "center", gap: 5, padding: "7px 11px", borderRadius: 9, background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "rgba(239,68,68,0.8)", fontSize: 11, cursor: "pointer" }}>
                <LogOut style={{ width: 13, height: 13 }} /> Out
              </button>
            )}
          </div>
        </div>

        <div style={{ padding: isMobile ? "16px 14px" : "30px 34px", maxWidth: 1080, margin: "0 auto" }}>
          {section === "overview"      && <OverviewTab user={user} sessions={sessions} walletBalance={walletBalance} verification={verification} navigate={navigate} setSection={setSection} isMobile={isMobile} />}
          {section === "sessions"      && <SessionsTab sessions={sessions} bids={bids} selectBidderMutation={selectBidderMut} navigate={navigate} />}
          {section === "languages"     && <LanguagesTab sessions={sessions} navigate={navigate} isMobile={isMobile} />}
          {section === "progress"      && <ProgressTab sessions={sessions} user={user} isMobile={isMobile} />}
          {section === "ai"            && <LearningAssistant role="learner" defaultLanguage={profile?.targetLanguage || ""} sessions={sessions} />}
          {section === "wallet"        && <WalletTab walletBalance={walletBalance} transactions={transactions} user={user} refetch={() => { walletQ.refetch(); }} isMobile={isMobile} />}
          {section === "notifications" && <NotificationsTab notifications={notifications} markNotifMutation={markNotifMut} refetch={notifsQ.refetch} />}
          {section === "settings"      && <SettingsTab user={user} verification={verification} documents={documents} navigate={navigate} logout={logout} refetchVerif={profileQ.refetch} refetchDocs={docsQ.refetch} />}
        </div>
      </main>
    </div>
  );
}
