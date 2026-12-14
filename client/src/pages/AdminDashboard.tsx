import SEO from "@/components/SEO";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useState, useEffect, useMemo } from "react";

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" && window.innerWidth < 768);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return isMobile;
}
import { toast } from "sonner";
import {
  Shield, LogOut, Users, BarChart3, CreditCard, Star, FileText,
  CheckCircle, XCircle, Clock, DollarSign, Globe, Phone, Ban,
  AlertCircle, Eye, Search, Trash2, Calendar, Activity,
  Award, BookOpen, RefreshCw, TrendingUp, FolderOpen, Upload, Download, Share2, Printer, Link2,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts";

type Section = "overview" | "users" | "sessions" | "payouts" | "verifications" | "reviews" | "regfees" | "violations" | "finance" | "campaigns" | "companydocs";

// ── style helpers ─────────────────────────────────────────────────────────────
const STATUS: Record<string, { bg: string; color: string }> = {
  awaiting_payment: { bg: "rgba(239,68,68,0.12)",   color: "#f87171" },
  pending:          { bg: "rgba(234,179,8,0.15)",   color: "#eab308" },
  open:             { bg: "rgba(168,85,247,0.15)",  color: "#c084fc" },
  confirmed:        { bg: "rgba(59,130,246,0.15)",  color: "#60a5fa" },
  completed:        { bg: "rgba(34,197,94,0.15)",   color: "#22c55e" },
  cancelled:        { bg: "rgba(239,68,68,0.15)",   color: "#ef4444" },
  paid:       { bg: "rgba(34,197,94,0.15)",   color: "#22c55e" },
  failed:     { bg: "rgba(239,68,68,0.15)",   color: "#ef4444" },
  in_transit: { bg: "rgba(59,130,246,0.15)",  color: "#60a5fa" },
  approved:   { bg: "rgba(34,197,94,0.15)",   color: "#22c55e" },
  rejected:   { bg: "rgba(239,68,68,0.15)",   color: "#ef4444" },
  resubmitted:{ bg: "rgba(59,130,246,0.15)",  color: "#60a5fa" },
  verified:   { bg: "rgba(34,197,94,0.15)",   color: "#22c55e" },
  user:       { bg: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" },
  admin:      { bg: "rgba(139,92,246,0.15)",  color: "#a78bfa" },
  banned:     { bg: "rgba(239,68,68,0.12)",   color: "#ef4444" },
  tutor:      { bg: "rgba(34,197,94,0.12)",   color: "#22c55e" },
  learner:    { bg: "rgba(59,130,246,0.12)",  color: "#60a5fa" },
  marketer:   { bg: "rgba(236,72,153,0.15)",  color: "#f472b6" },
  unassigned: { bg: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.3)" },
};

const fmt = (d: string | Date) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const fmtDt = (d: string | Date) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

// ── tiny shared components ────────────────────────────────────────────────────
function Chip({ value }: { value: string }) {
  const s = STATUS[value] ?? STATUS.unassigned;
  return (
    <span style={{ background: s.bg, color: s.color, padding: "3px 9px", borderRadius: 6, fontSize: 11, fontWeight: 600, textTransform: "capitalize", whiteSpace: "nowrap" }}>
      {value.replace(/_/g, " ")}
    </span>
  );
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, overflow: "hidden", ...style }}>
      <SEO noindex />
      {children}
    </div>
  );
}

function CardHeader({ title, icon: Icon }: { title: string; icon: any }) {
  return (
    <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", gap: 8 }}>
      <Icon style={{ width: 14, height: 14, color: "rgba(255,255,255,0.25)" }} />
      <p style={{ color: "white", fontWeight: 600, fontSize: 13 }}>{title}</p>
    </div>
  );
}

function TRow({ children, last }: { children: React.ReactNode; last?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 18px", borderBottom: last ? "none" : "1px solid rgba(255,255,255,0.04)" }}>
      {children}
    </div>
  );
}

function THead({ cols }: { cols: string[] }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 18px", borderBottom: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.02)" }}>
      {cols.map(c => (
        <p key={c} style={{ flex: 1, color: "rgba(255,255,255,0.22)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>{c}</p>
      ))}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div style={{ padding: "56px 20px", textAlign: "center" }}><p style={{ color: "rgba(255,255,255,0.15)", fontSize: 13 }}>{text}</p></div>;
}

function IBtn({ icon: Icon, color, title, onClick, disabled }: any) {
  return (
    <button title={title} onClick={onClick} disabled={disabled} style={{ width: 29, height: 29, borderRadius: 7, border: "none", cursor: disabled ? "not-allowed" : "pointer", background: `${color}22`, color, display: "flex", alignItems: "center", justifyContent: "center", opacity: disabled ? 0.5 : 1, flexShrink: 0 }}>
      <Icon style={{ width: 13, height: 13 }} />
    </button>
  );
}

function SearchInput({ value, onChange, placeholder }: any) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 10, marginBottom: 14 }}>
      <Search style={{ width: 14, height: 14, color: "rgba(255,255,255,0.22)", flexShrink: 0 }} />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        style={{ background: "none", border: "none", outline: "none", color: "white", fontSize: 13, flex: 1 }} />
      {value && <button onClick={() => onChange("")} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer", fontSize: 18, lineHeight: 1 }}>×</button>}
    </div>
  );
}

function Pill({ label, active, onClick }: any) {
  return (
    <button onClick={onClick} style={{ padding: "5px 13px", borderRadius: 20, fontSize: 12, fontWeight: 500, cursor: "pointer", border: `1px solid ${active ? "rgba(99,102,241,0.45)" : "rgba(255,255,255,0.07)"}`, background: active ? "rgba(99,102,241,0.18)" : "rgba(255,255,255,0.03)", color: active ? "#818cf8" : "rgba(255,255,255,0.35)", transition: "all 0.15s" }}>
      {label}
    </button>
  );
}

function SectionTitle({ title, sub, count }: { title: string; sub: string; count?: number }) {
  return (
    <div style={{ marginBottom: 22 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <h2 style={{ color: "white", fontSize: 20, fontWeight: 700, margin: 0 }}>{title}</h2>
        {count !== undefined && <span style={{ background: "rgba(99,102,241,0.18)", color: "#818cf8", borderRadius: 20, padding: "2px 10px", fontSize: 12, fontWeight: 600 }}>{count}</span>}
      </div>
      <p style={{ color: "rgba(255,255,255,0.28)", fontSize: 12, marginTop: 3 }}>{sub}</p>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, sub }: any) {
  return (
    <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: "18px 18px 14px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
        <p style={{ color: "rgba(255,255,255,0.32)", fontSize: 11, fontWeight: 500 }}>{label}</p>
        <div style={{ width: 30, height: 30, borderRadius: 9, background: `${color}20`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon style={{ width: 14, height: 14, color }} />
        </div>
      </div>
      <p style={{ color: "white", fontSize: 24, fontWeight: 700, lineHeight: 1 }}>{value ?? "—"}</p>
      {sub && <p style={{ color: "rgba(255,255,255,0.18)", fontSize: 11, marginTop: 5 }}>{sub}</p>}
    </div>
  );
}

// ── chart tooltip ────────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label, prefix = "", suffix = "" }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#111827", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, padding: "10px 14px", fontSize: 12 }}>
      {label && <p style={{ color: "rgba(255,255,255,0.4)", marginBottom: 6 }}>{label}</p>}
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color || "white", fontWeight: 600 }}>{p.name}: {prefix}{p.value}{suffix}</p>
      ))}
    </div>
  );
}

// ── SECTIONS ──────────────────────────────────────────────────────────────────

function OverviewSection({ stats, sessions, users, payouts, isMobile }: any) {
  const recent = sessions.slice(0, 6);
  const newUsers = [...users].reverse().slice(0, 5);
  const pendingPay = payouts.filter((p: any) => p.status !== "paid" && p.status !== "failed");

  // ── chart data derived from real data ─────────────────────────────────────
  // Sessions over the last 8 weeks bucketed by week
  const sessionsByWeek = useMemo(() => {
    const map: Record<string, { sessions: number; revenue: number }> = {};
    const now = Date.now();
    for (let i = 7; i >= 0; i--) {
      const d = new Date(now - i * 7 * 24 * 3600 * 1000);
      const key = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      map[key] = { sessions: 0, revenue: 0 };
    }
    sessions.forEach((s: any) => {
      if (!s.startTime) return;
      const d = new Date(s.startTime);
      const msAgo = now - d.getTime();
      if (msAgo > 8 * 7 * 24 * 3600 * 1000) return;
      const key = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      if (map[key]) {
        map[key].sessions += 1;
        map[key].revenue += (s.durationMinutes / 60) * parseFloat(s.agreedRate || "20");
      }
    });
    return Object.entries(map).map(([week, v]) => ({ week, ...v }));
  }, [sessions]);

  // User growth over last 8 weeks
  const usersByWeek = useMemo(() => {
    const map: Record<string, { tutors: number; learners: number }> = {};
    const now = Date.now();
    for (let i = 7; i >= 0; i--) {
      const d = new Date(now - i * 7 * 24 * 3600 * 1000);
      const key = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      map[key] = { tutors: 0, learners: 0 };
    }
    users.forEach((u: any) => {
      if (!u.createdAt) return;
      const d = new Date(u.createdAt);
      const msAgo = now - d.getTime();
      if (msAgo > 8 * 7 * 24 * 3600 * 1000) return;
      const key = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      if (map[key]) {
        if (u.userType === "tutor") map[key].tutors += 1;
        else if (u.userType === "learner") map[key].learners += 1;
      }
    });
    return Object.entries(map).map(([week, v]) => ({ week, ...v }));
  }, [users]);

  // Session status pie
  const sessionStatusData = useMemo(() => {
    const counts: Record<string, number> = { awaiting_payment: 0, pending: 0, open: 0, confirmed: 0, completed: 0, cancelled: 0 };
    sessions.forEach((s: any) => { if (s.status in counts) counts[s.status]++; });
    return [
      { name: "Awaiting Payment", value: counts.awaiting_payment, color: "#f87171" },
      { name: "Pending",          value: counts.pending,          color: "#f59e0b" },
      { name: "Open for Bids",    value: counts.open,             color: "#c084fc" },
      { name: "Confirmed",        value: counts.confirmed,        color: "#3b82f6" },
      { name: "Completed",        value: counts.completed,        color: "#22c55e" },
      { name: "Cancelled",        value: counts.cancelled,        color: "#ef4444" },
    ].filter(d => d.value > 0);
  }, [sessions]);

  // User type pie
  const userTypePie = useMemo(() => [
    { name: "Tutors",    value: users.filter((u: any) => u.userType === "tutor").length,    color: "#8b5cf6" },
    { name: "Learners",  value: users.filter((u: any) => u.userType === "learner").length,  color: "#22c55e" },
    { name: "Unassigned",value: users.filter((u: any) => !u.userType).length,               color: "rgba(255,255,255,0.15)" },
  ].filter(d => d.value > 0), [users]);

  // Payout status bar
  const payoutStatusData = useMemo(() => {
    const paid      = payouts.filter((p: any) => p.status === "paid").reduce((s: number, p: any) => s + parseFloat(p.amount || 0), 0);
    const pending_p = payouts.filter((p: any) => p.status === "in_transit" || p.status === "pending").reduce((s: number, p: any) => s + parseFloat(p.amount || 0), 0);
    const failed    = payouts.filter((p: any) => p.status === "failed").reduce((s: number, p: any) => s + parseFloat(p.amount || 0), 0);
    return [
      { name: "Paid",    value: parseFloat(paid.toFixed(2)),      fill: "#22c55e" },
      { name: "Pending", value: parseFloat(pending_p.toFixed(2)), fill: "#f59e0b" },
      { name: "Failed",  value: parseFloat(failed.toFixed(2)),    fill: "#ef4444" },
    ];
  }, [payouts]);

  const chartStyle = { background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: "20px 22px" };
  const chartTitle = (t: string) => (
    <p style={{ color: "white", fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{t}</p>
  );
  const chartSub = (s: string) => (
    <p style={{ color: "rgba(255,255,255,0.22)", fontSize: 11, marginBottom: 18 }}>{s}</p>
  );

  return (
    <div>
      {/* KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4,1fr)", gap: 12, marginBottom: 20 }}>
        <StatCard label="Total Users"         value={stats?.totalUsers}             icon={Users}       color="#3b82f6" />
        <StatCard label="Tutors"              value={stats?.totalTutors}            icon={Award}       color="#8b5cf6" />
        <StatCard label="Learners"            value={stats?.totalLearners}          icon={BookOpen}    color="#22c55e" />
        <StatCard label="Sessions"            value={stats?.totalSessions}          icon={Calendar}    color="#f59e0b" />
        <StatCard label="Awaiting Payment"    value={stats?.awaitingPayment ?? 0}   icon={Clock}       color="#f87171" sub="unpaid sessions" />
        <StatCard label="Awaiting Tutor"      value={stats?.awaitingAcceptance ?? 0} icon={Clock}      color="#eab308" sub="tutor to accept" />
        <StatCard label="Open for Bids"       value={stats?.openForBids ?? 0}       icon={Activity}    color="#c084fc" sub="deadline expired" />
        <StatCard label="Confirmed"           value={stats?.confirmedSessions ?? 0} icon={CheckCircle} color="#3b82f6" sub="sessions" />
        <StatCard label="Completed Work"      value={stats?.completedSessions}      icon={CheckCircle} color="#10b981" sub={`${stats?.completedTranslationTasks || 0} translation tasks`} />
        <StatCard label="Pending Verif."      value={stats?.pendingVerifications}   icon={Clock}       color="#ef4444" />
        <StatCard label="Gross Revenue"       value={`$${stats?.totalRevenue ?? "0.00"}`}    icon={DollarSign} color="#06b6d4" sub="Total learner payments" />
        <StatCard label="Tutor Earnings"      value={`$${stats?.tutorEarnings ?? "0.00"}`}   icon={Award}      color="#22c55e" sub="Paid to tutors" />
        <StatCard label="Platform Fees"       value={`$${stats?.platformFees ?? "0.00"}`}    icon={TrendingUp} color="#f59e0b" sub="Our 20% commission" />
        <StatCard label="Payouts Sent"        value={`$${stats?.totalPayouts ?? "0.00"}`}    icon={CreditCard} color="#ec4899" sub="USD paid out" />
        <StatCard label="Reg. Fees Paid"      value={stats?.regFeesPaid ?? 0}               icon={TrendingUp} color="#8b5cf6" sub={`$${stats?.regFeeRevenue ?? "0.00"} collected`} />
      </div>

      {pendingPay.length > 0 && (
        <div style={{ padding: "13px 18px", background: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.22)", borderRadius: 12, marginBottom: 20, display: "flex", alignItems: "center", gap: 10 }}>
          <AlertCircle style={{ width: 15, height: 15, color: "#eab308", flexShrink: 0 }} />
          <p style={{ color: "#eab308", fontSize: 13 }}><strong>{pendingPay.length}</strong> payout{pendingPay.length !== 1 ? "s" : ""} awaiting processing — go to Payouts to review</p>
        </div>
      )}

      {/* Row 1: Session trend + Revenue area */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 16, marginBottom: 16 }}>
        <div style={chartStyle}>
          {chartTitle("Sessions This Period")}
          {chartSub("Weekly session volume over the last 8 weeks")}
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={sessionsByWeek} barSize={12}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="week" tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="sessions" name="Sessions" fill="#3b82f6" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div style={chartStyle}>
          {chartTitle("Revenue Trend")}
          {chartSub("Weekly USD revenue from sessions")}
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={sessionsByWeek}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#06b6d4" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="week" tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip prefix="$" />} />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#06b6d4" strokeWidth={2} fill="url(#revGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Row 2: User growth line + two pies */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "2fr 1fr 1fr", gap: 16, marginBottom: 16 }}>
        <div style={chartStyle}>
          {chartTitle("User Growth")}
          {chartSub("New tutors and learners registered weekly")}
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={usersByWeek}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="week" tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }} />
              <Line type="monotone" dataKey="tutors"   name="Tutors"   stroke="#8b5cf6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="learners" name="Learners" stroke="#22c55e" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div style={{ ...chartStyle, display: "flex", flexDirection: "column", alignItems: "center" }}>
          {chartTitle("Session Status")}
          {chartSub("Distribution of all sessions")}
          {sessionStatusData.length === 0 ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <p style={{ color: "rgba(255,255,255,0.15)", fontSize: 12 }}>No sessions yet</p>
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={sessionStatusData} cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={3} dataKey="value">
                    {sessionStatusData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: "flex", flexDirection: "column", gap: 5, width: "100%", marginTop: 8 }}>
                {sessionStatusData.map((d, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: d.color, flexShrink: 0 }} />
                    <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 11, flex: 1 }}>{d.name}</p>
                    <p style={{ color: "white", fontSize: 12, fontWeight: 700 }}>{d.value}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div style={{ ...chartStyle, display: "flex", flexDirection: "column", alignItems: "center" }}>
          {chartTitle("User Breakdown")}
          {chartSub("Tutors vs learners ratio")}
          {userTypePie.length === 0 ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <p style={{ color: "rgba(255,255,255,0.15)", fontSize: 12 }}>No users yet</p>
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={userTypePie} cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={3} dataKey="value">
                    {userTypePie.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: "flex", flexDirection: "column", gap: 5, width: "100%", marginTop: 8 }}>
                {userTypePie.map((d, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: d.color, flexShrink: 0 }} />
                    <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 11, flex: 1 }}>{d.name}</p>
                    <p style={{ color: "white", fontSize: 12, fontWeight: 700 }}>{d.value}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Row 3: Payout bar + recent tables */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1.4fr", gap: 16, marginBottom: 16 }}>
        <div style={chartStyle}>
          {chartTitle("Payout Summary")}
          {chartSub("Total USD value by payout status")}
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={payoutStatusData} layout="vertical" barSize={18} margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
              <XAxis type="number" tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} />
              <YAxis type="category" dataKey="name" tick={{ fill: "rgba(255,255,255,0.35)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip prefix="$" />} />
              <Bar dataKey="value" name="Amount" radius={[0,4,4,0]}>
                {payoutStatusData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 16 }}>
          <Card>
            <CardHeader title="Recent Sessions" icon={Activity} />
            {recent.length === 0 ? <Empty text="No sessions yet" /> : recent.map((s: any, i: number) => (
              <TRow key={s.id} last={i === recent.length - 1}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ color: "white", fontSize: 12, fontWeight: 500 }}>#{s.id}</p>
                  <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 10, marginTop: 1 }}>{s.durationMinutes}min · ${((s.durationMinutes / 60) * parseFloat(s.agreedRate || "20")).toFixed(0)}</p>
                </div>
                <Chip value={s.status} />
              </TRow>
            ))}
          </Card>

          <Card>
            <CardHeader title="New Users" icon={Users} />
            {newUsers.length === 0 ? <Empty text="No users yet" /> : newUsers.map((u: any, i: number) => (
              <TRow key={u.id} last={i === newUsers.length - 1}>
                <div style={{ width: 30, height: 30, borderRadius: 8, flexShrink: 0, background: u.userType === "tutor" ? "rgba(34,197,94,0.13)" : "rgba(99,102,241,0.13)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ color: u.userType === "tutor" ? "#22c55e" : "#818cf8", fontWeight: 700, fontSize: 12 }}>{u.name?.charAt(0)?.toUpperCase() || "?"}</span>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ color: "white", fontSize: 12, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.name || "Unnamed"}</p>
                  <Chip value={u.userType || "unassigned"} />
                </div>
              </TRow>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}

function UserEditModal({ user, onClose, updateUserMut, resetPwMut, updateMarketerDashboardMut }: any) {
  const [name, setName] = useState(user.name || "");
  const [email, setEmail] = useState(user.email || "");
  const [newPw, setNewPw] = useState("");
  const [tab, setTab] = useState<"info" | "metrics" | "documents" | "password">(user.openMetrics ? "metrics" : "info");
  const documentsQ = trpc.verification.getUserDocuments.useQuery({ userId: user.id });
  const documents = (documentsQ.data as any[]) || [];
  const isMarketer = user.loginMethod === "marketer";
  const metricsQ = trpc.admin.getMarketerDashboard.useQuery({ userId: user.id }, { enabled: isMarketer });
  const [metrics, setMetrics] = useState({ totalEarned: "0", sessionsDone: "0", activeJobs: "0", needsResponse: "0", totalHours: "0", pendingPayouts: "0", walletBalance: "0" });
  useEffect(() => {
    if (!metricsQ.data) return;
    const value: any = metricsQ.data.overrides || {};
    setMetrics({
      totalEarned: String(value.totalEarned ?? 0), sessionsDone: String(value.sessionsDone ?? 0), activeJobs: String(value.activeJobs ?? 0),
      needsResponse: String(value.needsResponse ?? 0), totalHours: String(value.totalHours ?? 0), pendingPayouts: String(value.pendingPayouts ?? 0),
      walletBalance: String(metricsQ.data.walletBalance ?? 0),
    });
  }, [metricsQ.data]);

  const S: React.CSSProperties = { width: "100%", padding: "10px 12px", borderRadius: 9, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "white", fontSize: 13, outline: "none", boxSizing: "border-box" as const };
  const LB: React.CSSProperties = { color: "rgba(255,255,255,0.4)", fontSize: 11, fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "0.05em", display: "block", marginBottom: 6 };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 999, display: "flex", alignItems: "flex-end", justifyContent: "center", padding: "0" }} onClick={onClose}>
      <div style={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "18px 18px 0 0", padding: 24, width: "100%", maxWidth: 480 }} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <div>
            <p style={{ color: "white", fontWeight: 700, fontSize: 15, margin: 0 }}>Edit User #{user.id}</p>
            <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, margin: "4px 0 0" }}>{user.email}</p>
          </div>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "6px 10px", color: "rgba(255,255,255,0.4)", cursor: "pointer", fontSize: 13 }}>✕</button>
        </div>

        <div style={{ display: "flex", gap: 6, marginBottom: 20 }}>
          {(["info", ...(isMarketer ? ["metrics" as const] : []), "documents", "password"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              style={{ padding: "7px 16px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", background: tab === t ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.04)", border: `1px solid ${tab === t ? "rgba(99,102,241,0.4)" : "rgba(255,255,255,0.08)"}`, color: tab === t ? "#a78bfa" : "rgba(255,255,255,0.4)", textTransform: "capitalize" }}>
              {t === "info" ? "Profile" : t === "metrics" ? "Dashboard" : t === "documents" ? `Documents (${documents.length})` : "Reset Password"}
            </button>
          ))}
        </div>

        {tab === "info" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div><label style={LB}>Name</label><input style={S} value={name} onChange={e => setName(e.target.value)} /></div>
            <div><label style={LB}>Email</label><input style={S} type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
            <button onClick={() => { updateUserMut.mutate({ userId: user.id, name, email }); onClose(); }}
              style={{ padding: "11px", borderRadius: 10, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", color: "white", fontWeight: 700, fontSize: 13, border: "none", cursor: "pointer" }}>
              Save Changes
            </button>
          </div>
        )}

        {tab === "password" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div><label style={LB}>New Password (min 6 chars)</label><input style={S} type="password" placeholder="••••••••" value={newPw} onChange={e => setNewPw(e.target.value)} /></div>
            <button onClick={() => { if (newPw.length < 6) return; resetPwMut.mutate({ userId: user.id, newPassword: newPw }); onClose(); }}
              style={{ padding: "11px", borderRadius: 10, background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
              Reset Password
            </button>
          </div>
        )}

        {tab === "metrics" && isMarketer && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, maxHeight: 430, overflowY: "auto" }}>
            {([
              ["totalEarned", "Total earned ($)"], ["sessionsDone", "Sessions done"], ["activeJobs", "Active jobs"],
              ["needsResponse", "Needs response"], ["totalHours", "Total hours"], ["pendingPayouts", "Pending payout ($)"],
              ["walletBalance", "Available wallet ($)"],
            ] as const).map(([key, label]) => <div key={key} style={key === "walletBalance" ? { gridColumn: "1 / -1" } : undefined}><label style={LB}>{label}</label><input style={S} type="number" min="0" step={key.includes("Earned") || key.includes("Payout") || key === "walletBalance" ? "0.01" : key === "totalHours" ? "0.1" : "1"} value={metrics[key]} onChange={e => setMetrics(current => ({ ...current, [key]: e.target.value }))} /></div>)}
            <div style={{ gridColumn: "1 / -1", padding: 10, borderRadius: 9, color: "#fbbf24", background: "rgba(245,158,11,.08)", border: "1px solid rgba(245,158,11,.2)", fontSize: 11 }}>Display-only figures for this marketer. They do not alter real sessions, wallet ledger, withdrawals, payouts, commissions, finance reports, or admin calculations.</div>
            <button disabled={metricsQ.isLoading || updateMarketerDashboardMut.isPending} onClick={() => updateMarketerDashboardMut.mutate({ userId: user.id, ...Object.fromEntries(Object.entries(metrics).map(([key, value]) => [key, Number(value || 0)])) }, { onSuccess: () => { metricsQ.refetch(); onClose(); } })} style={{ gridColumn: "1 / -1", padding: 11, borderRadius: 10, background: "linear-gradient(135deg,#ec4899,#8b5cf6)", color: "white", fontWeight: 700, fontSize: 13, border: "none", cursor: "pointer" }}>Save Marketer Dashboard</button>
          </div>
        )}

        {tab === "documents" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 390, overflowY: "auto" }}>
            {documentsQ.isLoading ? (
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13 }}>Loading documents…</p>
            ) : documents.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center", borderRadius: 10, background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.35)", fontSize: 13 }}>No documents uploaded</div>
            ) : documents.map((document: any) => {
              const slot = String(document.fileKey || "").includes(":") ? String(document.fileKey).split(":")[0] : document.documentType;
              return (
                <div key={document.id} style={{ padding: 13, borderRadius: 10, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", gap: 12 }}>
                  <FileText style={{ width: 20, height: 20, color: "#818cf8", flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ color: "white", fontSize: 12, fontWeight: 700, textTransform: "capitalize" }}>{slot.replace(/_/g, " ")}</p>
                    <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 10, marginTop: 3 }}>{document.uploadedAt ? fmtDt(document.uploadedAt) : "Upload date unavailable"}</p>
                    {document.rejectionReason && <p style={{ color: "#f87171", fontSize: 10, marginTop: 3 }}>{document.rejectionReason}</p>}
                  </div>
                  <Chip value={document.status} />
                  <a href={document.fileUrl} target="_blank" rel="noreferrer" style={{ padding: "7px 10px", borderRadius: 7, background: "rgba(99,102,241,0.15)", color: "#a5b4fc", textDecoration: "none", fontSize: 11, fontWeight: 700 }}>View</a>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function UsersSection({ approveTutorMut, approveLearnerMut, rejectTutorMut, banUserMut, promoteAdminMut, demoteAdminMut, setMarketerMut, deleteUserMut, updateUserMut, resetPwMut, updateMarketerDashboardMut }: any) {
  const isMobile = useIsMobile();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [editUser, setEditUser] = useState<any>(null);
  useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const usersPageQ = trpc.admin.getUsersPage.useQuery({ page, pageSize: 50, search: debouncedSearch, filter: typeFilter as any });
  const users = (usersPageQ.data?.users as any[]) || [];
  const total = usersPageQ.data?.total || 0;
  const counts = usersPageQ.data?.counts || { all: 0, tutors: 0, learners: 0, marketers: 0, admins: 0, banned: 0 };
  const totalPages = Math.max(1, Math.ceil(total / 50));
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [page, totalPages]);
  const setFilter = (value: string) => { setTypeFilter(value); setPage(1); };

  const UserActions = ({ u }: { u: any }) => (
    <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
      {u.userType === "tutor" && <IBtn icon={CheckCircle} color="#22c55e" title="Approve Tutor" onClick={() => approveTutorMut.mutate({ userId: u.id })} />}
      {u.userType === "learner" && <IBtn icon={CheckCircle} color="#60a5fa" title="Approve Learner" onClick={() => approveLearnerMut.mutate({ userId: u.id })} />}
      {u.userType === "tutor" && <IBtn icon={XCircle} color="#ef4444" title="Reject Tutor" onClick={() => rejectTutorMut.mutate({ userId: u.id, reason: "Requirements not met" })} />}
      <IBtn icon={Eye} color="#6366f1" title="Edit User" onClick={() => setEditUser(u)} />
      {u.loginMethod === "marketer" && <button onClick={() => setEditUser({ ...u, openMetrics: true })} title="Edit marketer dashboard figures" style={{ padding: "6px 10px", borderRadius: 7, border: "1px solid rgba(236,72,153,.35)", background: "rgba(236,72,153,.14)", color: "#f9a8d4", fontSize: 10, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap" }}>Edit figures</button>}
      <IBtn icon={TrendingUp} color={u.loginMethod === "marketer" ? "#22c55e" : "#f472b6"}
        title={u.loginMethod === "marketer" ? "Remove Marketer" : "Promote to Marketer"}
        onClick={() => setMarketerMut.mutate({ userId: u.id, marketer: u.loginMethod !== "marketer" })} />
      <IBtn icon={Ban} color={u.role === "banned" ? "#22c55e" : "#f59e0b"} title={u.role === "banned" ? "Unban" : "Ban"} onClick={() => banUserMut.mutate({ userId: u.id, banned: u.role !== "banned" })} />
      {u.role !== "admin"
        ? <IBtn icon={Award} color="#a78bfa" title="Promote to Admin" onClick={() => { if (window.confirm(`Promote ${u.name || u.email} to admin?`)) promoteAdminMut.mutate({ userId: u.id }); }} />
        : <IBtn icon={Shield} color="#f59e0b" title="Demote from Admin" onClick={() => { if (window.confirm(`Remove admin from ${u.name || u.email}?`)) demoteAdminMut.mutate({ userId: u.id }); }} />
      }
      <IBtn icon={Trash2} color="#ef4444" title="Delete User" onClick={() => { if (window.confirm(`Permanently delete ${u.name || u.email}? This cannot be undone.`)) deleteUserMut.mutate({ userId: u.id }); }} />
    </div>
  );

  return (
    <div>
      {editUser && <UserEditModal user={editUser} onClose={() => setEditUser(null)} updateUserMut={updateUserMut} resetPwMut={resetPwMut} updateMarketerDashboardMut={updateMarketerDashboardMut} />}
      <SectionTitle title="Users" sub="50 per page — search covers every account" count={counts.all} />
      <SearchInput value={search} onChange={setSearch} placeholder="Search by name, email or ID…" />
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <Pill label={`All (${counts.all})`} active={typeFilter === ""} onClick={() => setFilter("")} />
        <Pill label={`Tutors (${counts.tutors})`} active={typeFilter === "tutor"} onClick={() => setFilter("tutor")} />
        <Pill label={`Learners (${counts.learners})`} active={typeFilter === "learner"} onClick={() => setFilter("learner")} />
        <Pill label={`Marketers (${counts.marketers})`} active={typeFilter === "marketer"} onClick={() => setFilter("marketer")} />
        <Pill label={`Admins (${counts.admins})`} active={typeFilter === "admin"} onClick={() => setFilter("admin")} />
        <Pill label={`Banned (${counts.banned})`} active={typeFilter === "banned"} onClick={() => setFilter("banned")} />
      </div>
      <Card>
        {!isMobile && <THead cols={["User", "Email", "Type", "Role", "Joined", "Actions"]} />}
        {usersPageQ.isLoading ? <Empty text="Loading users…" /> : users.length === 0 ? <Empty text="No users match" /> : users.map((u: any, i: number) => (
          isMobile ? (
            <div key={u.id} style={{ padding: "14px", borderBottom: i < users.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <div style={{ width: 36, height: 36, borderRadius: 9, flexShrink: 0, background: u.role === "admin" ? "rgba(139,92,246,0.2)" : u.userType === "tutor" ? "rgba(34,197,94,0.12)" : u.userType === "learner" ? "rgba(59,130,246,0.12)" : "rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ color: u.role === "admin" ? "#a78bfa" : u.userType === "tutor" ? "#22c55e" : u.userType === "learner" ? "#60a5fa" : "rgba(255,255,255,0.3)", fontWeight: 700, fontSize: 13 }}>{u.name?.charAt(0)?.toUpperCase() || "?"}</span>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ color: "white", fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.name || "Unnamed"} <span style={{ color: "rgba(255,255,255,0.28)", fontWeight: 400, fontSize: 11 }}>#{u.id}</span></p>
                  <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email}</p>
                </div>
                <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
                  <Chip value={u.userType || "unassigned"} />
                  <Chip value={u.role} />
                  {u.loginMethod === "marketer" && <Chip value="marketer" />}
                </div>
              </div>
              <UserActions u={u} />
            </div>
          ) : (
            <TRow key={u.id} last={i === users.length - 1}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 2, minWidth: 0 }}>
                <div style={{ width: 36, height: 36, borderRadius: 9, flexShrink: 0, background: u.role === "admin" ? "rgba(139,92,246,0.2)" : u.userType === "tutor" ? "rgba(34,197,94,0.12)" : u.userType === "learner" ? "rgba(59,130,246,0.12)" : "rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ color: u.role === "admin" ? "#a78bfa" : u.userType === "tutor" ? "#22c55e" : u.userType === "learner" ? "#60a5fa" : "rgba(255,255,255,0.3)", fontWeight: 700, fontSize: 13 }}>{u.name?.charAt(0)?.toUpperCase() || "?"}</span>
                </div>
                <div style={{ minWidth: 0 }}>
                  <p style={{ color: "white", fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.name || "Unnamed"}</p>
                  <p style={{ color: "rgba(255,255,255,0.28)", fontSize: 11 }}>ID #{u.id}</p>
                </div>
              </div>
              <div style={{ flex: 2, minWidth: 0 }}>
                <p style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email}</p>
                {u.phoneNumber && <p style={{ color: "rgba(255,255,255,0.28)", fontSize: 11, marginTop: 2 }}>{u.phoneNumber}</p>}
              </div>
              <div style={{ flex: 1 }}><Chip value={u.userType || "unassigned"} /></div>
              <div style={{ flex: 1 }}><Chip value={u.role} /></div>
              <p style={{ flex: 1, color: "rgba(255,255,255,0.28)", fontSize: 12 }}>{u.createdAt ? fmt(u.createdAt) : "—"}</p>
              <UserActions u={u} />
            </TRow>
          )
        ))}
      </Card>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 14, flexWrap: "wrap" }}>
        <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 12 }}>
          {total ? `Showing ${(page - 1) * 50 + 1}–${Math.min(page * 50, total)} of ${total}` : "No users"}
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button disabled={page <= 1 || usersPageQ.isFetching} onClick={() => setPage(p => Math.max(1, p - 1))}
            style={{ padding: "8px 13px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: page <= 1 ? "rgba(255,255,255,0.2)" : "white", cursor: page <= 1 ? "not-allowed" : "pointer" }}>Previous</button>
          <span style={{ color: "rgba(255,255,255,0.55)", fontSize: 12 }}>Page {page} of {totalPages}</span>
          <button disabled={page >= totalPages || usersPageQ.isFetching} onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            style={{ padding: "8px 13px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: page >= totalPages ? "rgba(255,255,255,0.2)" : "white", cursor: page >= totalPages ? "not-allowed" : "pointer" }}>Next</button>
        </div>
      </div>
    </div>
  );
}

function SessionsSection({ sessions, cancelSessionMut, isMobile }: any) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filtered = sessions.filter((s: any) => {
    const matchQ = !search || String(s.id).includes(search) || String(s.tutorId).includes(search) || String(s.learnerId).includes(search);
    const matchS = !statusFilter || s.status === statusFilter;
    return matchQ && matchS;
  });

  const counts = ["awaiting_payment", "pending", "open", "confirmed", "completed", "cancelled"].reduce((a: any, st) => {
    a[st] = sessions.filter((s: any) => s.status === st).length; return a;
  }, {});
  const colors: Record<string, string> = { awaiting_payment: "#f87171", pending: "#f59e0b", open: "#c084fc", confirmed: "#3b82f6", completed: "#22c55e", cancelled: "#ef4444" };

  // Duration distribution
  const durationData = useMemo(() => {
    const buckets: Record<string, number> = { "≤30m": 0, "60m": 0, "90m": 0, "2h+": 0 };
    sessions.forEach((s: any) => {
      const m = s.durationMinutes || 0;
      if (m <= 30) buckets["≤30m"]++;
      else if (m <= 60) buckets["60m"]++;
      else if (m <= 90) buckets["90m"]++;
      else buckets["2h+"]++;
    });
    return Object.entries(buckets).map(([name, value]) => ({ name, value }));
  }, [sessions]);

  return (
    <div>
      <SectionTitle title="Sessions" sub="All learning sessions across the platform" count={sessions.length} />
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(6,1fr)", gap: 10, marginBottom: 18 }}>
        {Object.entries(counts).map(([st, n]: any) => (
          <button key={st} onClick={() => setStatusFilter(statusFilter === st ? "" : st)}
            style={{ padding: "14px", borderRadius: 12, cursor: "pointer", textAlign: "center", background: statusFilter === st ? `${colors[st]}18` : "rgba(255,255,255,0.02)", border: `1px solid ${statusFilter === st ? colors[st] + "55" : colors[st] + "20"}`, transition: "all 0.15s" }}>
            <p style={{ color: colors[st], fontSize: 22, fontWeight: 700 }}>{n}</p>
            <p style={{ color: "rgba(255,255,255,0.32)", fontSize: 11, marginTop: 3, textTransform: "capitalize" }}>{st.replace(/_/g, " ")}</p>
          </button>
        ))}
      </div>

      {/* Duration distribution mini-chart */}
      <div style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: "18px 22px", marginBottom: 18 }}>
        <p style={{ color: "white", fontWeight: 700, fontSize: 13, marginBottom: 3 }}>Session Duration Breakdown</p>
        <p style={{ color: "rgba(255,255,255,0.22)", fontSize: 11, marginBottom: 16 }}>Distribution of sessions by length</p>
        <ResponsiveContainer width="100%" height={120}>
          <BarChart data={durationData} barSize={36}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="name" tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(255,255,255,0.25)", fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="value" name="Sessions" fill="#6366f1" radius={[4,4,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <SearchInput value={search} onChange={setSearch} placeholder="Search session ID, tutor ID or learner ID…" />
      <Card>
        {!isMobile && <THead cols={["#", "Tutor → Learner", "Date", "Paid / Earns", "Status", "Extra", "Act"]} />}
        {filtered.length === 0 ? <Empty text="No sessions found" /> : filtered.map((s: any, i: number) => (
          isMobile ? (
            <div key={s.id} style={{ padding: "13px 14px", borderBottom: i < filtered.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, fontFamily: "monospace" }}>#{s.id}</p>
                  <Chip value={s.status} />
                </div>
                {s.status !== "cancelled" && s.status !== "completed" && (
                  <IBtn icon={XCircle} color="#ef4444" title="Cancel session" onClick={() => cancelSessionMut.mutate({ sessionId: s.id })} disabled={cancelSessionMut.isPending} />
                )}
              </div>
              <p style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, marginBottom: 2 }}>T#{s.tutorId} → L#{s.learnerId} · {s.durationMinutes}min</p>
              <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 11, marginBottom: 4 }}>{s.startTime ? fmtDt(s.startTime) : "—"}</p>
              <div style={{ display: "flex", gap: 10 }}>
                <p style={{ color: "white", fontWeight: 700, fontSize: 13 }}>${s.learnerPaid ?? ((s.durationMinutes / 60) * parseFloat(s.agreedRate || "20") * 1.20).toFixed(2)}</p>
                <p style={{ color: "#22c55e", fontSize: 12 }}>Tutor: ${s.tutorEarns ?? ((s.durationMinutes / 60) * parseFloat(s.agreedRate || "20")).toFixed(2)}</p>
              </div>
            </div>
          ) : (
            <TRow key={s.id} last={i === filtered.length - 1}>
              <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 12, fontFamily: "monospace", flex: 0.4 }}>#{s.id}</p>
              <div style={{ flex: 2, minWidth: 0 }}>
                <p style={{ color: "rgba(255,255,255,0.55)", fontSize: 12 }}>T#{s.tutorId} → L#{s.learnerId}</p>
                <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 10, marginTop: 1 }}>{s.durationMinutes}min · {s.startTime ? fmtDt(s.startTime) : "—"}</p>
              </div>
              <div style={{ flex: 1.2 }}>
                <p style={{ color: "white", fontSize: 13, fontWeight: 700 }}>${s.learnerPaid ?? ((s.durationMinutes / 60) * parseFloat(s.agreedRate || "20") * 1.20).toFixed(2)}</p>
                <p style={{ color: "#22c55e", fontSize: 10, marginTop: 1 }}>Tutor: ${s.tutorEarns ?? ((s.durationMinutes / 60) * parseFloat(s.agreedRate || "20")).toFixed(2)}</p>
                {s.platformFee && <p style={{ color: "#f59e0b", fontSize: 10 }}>Fee: ${s.platformFee}</p>}
              </div>
              <div style={{ flex: 0.9 }}><Chip value={s.status} /></div>
              <div style={{ flex: 1.2 }}>
                {s.status === "pending" && s.acceptanceDeadline && (
                  <p style={{ color: "#eab308", fontSize: 10 }}>⏱ {fmtDt(s.acceptanceDeadline)}</p>
                )}
                {s.status === "open" && (
                  <p style={{ color: "#c084fc", fontSize: 10 }}>🔖 {s.bidCount ?? 0} bid{s.bidCount !== 1 ? "s" : ""}</p>
                )}
              </div>
              <div style={{ flex: 0.5 }}>
                {s.status !== "cancelled" && s.status !== "completed" && (
                  <IBtn icon={XCircle} color="#ef4444" title="Cancel session"
                    onClick={() => cancelSessionMut.mutate({ sessionId: s.id })}
                    disabled={cancelSessionMut.isPending} />
                )}
              </div>
            </TRow>
          )
        ))}
      </Card>
    </div>
  );
}

function PayoutsSection({ payouts, updatePayoutMut }: any) {
  const isMobile = useIsMobile();
  const pending = payouts.filter((p: any) => p.status !== "paid" && p.status !== "failed");

  const PayoutActions = ({ p }: { p: any }) => (
    <div style={{ display: "flex", gap: 6 }}>
      {p.status !== "paid" ? (
        <>
          <button onClick={() => updatePayoutMut.mutate({ payoutId: p.id, status: "paid" })} disabled={updatePayoutMut.isPending}
            style={{ padding: "5px 11px", borderRadius: 7, background: "rgba(34,197,94,0.15)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
            ✓ Paid
          </button>
          <button onClick={() => updatePayoutMut.mutate({ payoutId: p.id, status: "failed" })} disabled={updatePayoutMut.isPending}
            style={{ padding: "5px 11px", borderRadius: 7, background: "rgba(239,68,68,0.1)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.2)", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
            ✗ Failed
          </button>
        </>
      ) : (
        <p style={{ color: "rgba(255,255,255,0.2)", fontSize: 11 }}>Paid {p.paidDate ? fmt(p.paidDate) : ""}</p>
      )}
    </div>
  );

  return (
    <div>
      <SectionTitle title="Payouts" sub="Tutor withdrawal requests" count={payouts.length} />
      {pending.length > 0 && (
        <div style={{ padding: "13px 18px", background: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.22)", borderRadius: 12, marginBottom: 18, display: "flex", gap: 10, alignItems: "center" }}>
          <AlertCircle style={{ width: 15, height: 15, color: "#eab308", flexShrink: 0 }} />
          <p style={{ color: "#eab308", fontSize: 13 }}><strong>{pending.length}</strong> payout{pending.length !== 1 ? "s" : ""} pending — verify transfer then mark as paid</p>
        </div>
      )}
      <Card>
        {!isMobile && <THead cols={["ID", "Tutor", "Phone", "Ref", "Amount", "Status", "Requested", "Actions"]} />}
        {payouts.length === 0 ? <Empty text="No payout requests yet" /> : payouts.map((p: any, i: number) => (
          isMobile ? (
            <div key={p.id} style={{ padding: "14px", borderBottom: i < payouts.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <p style={{ color: "white", fontWeight: 700, fontSize: 16 }}>${p.amount}</p>
                  <Chip value={p.status} />
                </div>
                <p style={{ color: "rgba(255,255,255,0.28)", fontSize: 11 }}>{fmt(p.createdAt)}</p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 12 }}>Tutor #{p.tutorId}</p>
                {p.mpesaPhone && <><span style={{ color: "rgba(255,255,255,0.2)", fontSize: 12 }}>·</span><Phone style={{ width: 10, height: 10, color: "rgba(255,255,255,0.3)" }} /><p style={{ color: "rgba(255,255,255,0.45)", fontSize: 12 }}>{p.mpesaPhone}</p></>}
              </div>
              {p.mpesaRef && <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, fontFamily: "monospace", marginBottom: 8 }}>Ref: {p.mpesaRef}</p>}
              <PayoutActions p={p} />
            </div>
          ) : (
            <TRow key={p.id} last={i === payouts.length - 1}>
              <p style={{ color: "rgba(255,255,255,0.28)", fontSize: 11, fontFamily: "monospace", flex: 0.3 }}>#{p.id}</p>
              <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 12, flex: 0.6 }}>Tutor #{p.tutorId}</p>
              <div style={{ display: "flex", alignItems: "center", gap: 4, flex: 1.1 }}>
                <Phone style={{ width: 11, height: 11, color: "rgba(255,255,255,0.22)" }} />
                <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 12 }}>{p.mpesaPhone || "—"}</p>
              </div>
              <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 11, fontFamily: "monospace", flex: 1.1 }}>{p.mpesaRef || "pending"}</p>
              <div style={{ flex: 0.9 }}>
                <p style={{ color: "white", fontWeight: 700, fontSize: 14 }}>${p.amount}</p>
                <p style={{ color: "rgba(255,255,255,0.22)", fontSize: 11 }}>USD</p>
              </div>
              <div style={{ flex: 0.7 }}><Chip value={p.status} /></div>
              <p style={{ color: "rgba(255,255,255,0.28)", fontSize: 11, flex: 0.9 }}>{fmt(p.createdAt)}</p>
              <div style={{ flex: 1 }}><PayoutActions p={p} /></div>
            </TRow>
          )
        ))}
      </Card>
    </div>
  );
}

function VerificationsSection({ pending, approveDocMut, rejectDocMut, approveTutorMut, approveLearnerMut, rejectTutorMut }: any) {
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [groupReasons, setGroupReasons] = useState<Record<number, string>>({});
  const [showReject, setShowReject] = useState<Record<number, boolean>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Group docs by userId so front+back appear together
  const grouped = useMemo(() => {
    const map: Record<number, any[]> = {};
    pending.filter((doc: any) => doc.status === "pending").forEach((doc: any) => {
      if (!map[doc.userId]) map[doc.userId] = [];
      map[doc.userId].push(doc);
    });
    return Object.entries(map).map(([userId, rawDocs]) => {
      const docs = [...rawDocs].sort((a: any, b: any) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
      return ({
      userId: Number(userId),
      docs,
      userName: docs[0]?.userName || "Unnamed user",
      userEmail: docs[0]?.userEmail || "",
      userType: docs[0]?.userType || "unassigned",
      groupStatus: docs.some((document: any) => document.displayStatus === "resubmitted") ? "resubmitted"
        : docs.some((document: any) => document.status === "pending") ? "pending"
        : docs.some((document: any) => document.status === "rejected") ? "rejected" : "approved",
      latestAt: docs[0]?.uploadedAt || docs[0]?.createdAt,
    }); }).sort((a, b) => new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime());
  }, [pending]);
  const filteredGroups = useMemo(() => {
    const query = search.trim().toLowerCase();
    return grouped.filter((group: any) => (statusFilter === "all" || group.docs.some((document: any) => (document.displayStatus || document.status) === statusFilter)) && (!query || (
      group.userName.toLowerCase().includes(query)
      || group.userEmail.toLowerCase().includes(query)
      || String(group.userId).includes(query)
      || group.userType.toLowerCase().includes(query)
      || group.docs.some((document: any) => String(document.documentType).replace(/_/g, " ").includes(query))
    ))).map((group: any) => ({
      ...group,
      visibleDocs: statusFilter === "all"
        ? group.docs
        : group.docs.filter((document: any) => (document.displayStatus || document.status) === statusFilter),
      visibleStatus: statusFilter === "all" ? group.groupStatus : statusFilter,
    }));
  }, [grouped, search, statusFilter]);

  const docTypeLabel: Record<string, string> = {
    government_id: "Government ID",
    national_id: "National ID Card",
    passport: "Passport",
    selfie: "Selfie / Photo",
    drivers_license: "Driver's License",
    residence_permit: "Residence Permit",
  };

  return (
    <div>
      <SectionTitle title="Verifications" sub="Review submitted identity documents" count={grouped.length} />
      <SearchInput value={search} onChange={setSearch} placeholder="Search by name, email, user ID or document type…" />
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        {(["all", "pending", "resubmitted"] as const).map(status => {
          const count = status === "all" ? grouped.length : grouped.filter((group: any) => group.docs.some((document: any) => (document.displayStatus || document.status) === status)).length;
          return <Pill key={status} label={`${status.charAt(0).toUpperCase() + status.slice(1)} (${count})`} active={statusFilter === status} onClick={() => setStatusFilter(status)} />;
        })}
      </div>
      {filteredGroups.length === 0 ? (
        <Card>
          <div style={{ padding: "60px 20px", textAlign: "center" }}>
            <CheckCircle style={{ width: 38, height: 38, color: "rgba(34,197,94,0.25)", margin: "0 auto 12px" }} />
            <p style={{ color: "rgba(255,255,255,0.18)", fontSize: 13 }}>{search ? "No verifications match your search" : "All clear — no pending verifications"}</p>
          </div>
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {filteredGroups.map(({ userId, docs, visibleDocs, userName, userEmail, userType, visibleStatus }: any) => (
            <Card key={userId}>
              <div style={{ padding: "18px 20px" }}>
                {/* user header */}
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, paddingBottom: 14, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  <div style={{ width: 36, height: 36, borderRadius: 9, background: "rgba(99,102,241,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span style={{ color: "#818cf8", fontWeight: 700, fontSize: 14 }}>{userName.charAt(0).toUpperCase()}</span>
                  </div>
                  <div>
                    <p style={{ color: "white", fontWeight: 600, fontSize: 14 }}>{userName} <span style={{ color: "rgba(255,255,255,0.28)", fontWeight: 400 }}>#{userId}</span></p>
                    <p style={{ color: "rgba(255,255,255,0.38)", fontSize: 12, marginTop: 2 }}>{userEmail || "No email"}</p>
                    <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 11, marginTop: 2 }}>{docs.length} document{docs.length !== 1 ? "s" : ""} submitted · {fmtDt(docs[0]?.uploadedAt || docs[0]?.createdAt)}</p>
                  </div>
                  <Chip value={userType} />
                  <Chip value={visibleStatus} />
                </div>

                {/* document cards — front + back side by side */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12, marginBottom: 16 }}>
                  {visibleDocs.map((doc: any, idx: number) => (
                    <div key={doc.id} style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: "14px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                        <div>
                          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                            {docTypeLabel[doc.documentType] || doc.documentType?.replace(/_/g, " ")} — {idx === 0 ? "Front / Page 1" : "Back / Page 2"}
                          </p>
                        </div>
                        <Chip value={doc.displayStatus || doc.status} />
                        {showReject[doc.id] && (
                          <textarea placeholder="Rejection reason…" value={reasons[doc.id] || ""} onChange={e => setReasons(p => ({ ...p, [doc.id]: e.target.value }))} rows={2}
                            style={{ width: "100%", marginTop: 8, padding: "8px 10px", borderRadius: 8, background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.2)", color: "white", fontSize: 12, resize: "none", outline: "none", boxSizing: "border-box" }} />
                        )}
                      </div>
                      <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" style={{ display: "block", marginBottom: 10, textDecoration: "none" }}>
                        <img src={doc.fileUrl} alt={`${docTypeLabel[doc.documentType] || "Verification document"} uploaded by ${userName}`} loading="lazy" style={{ width: "100%", height: 210, objectFit: "contain", background: "#050810", borderRadius: 9, border: "1px solid rgba(59,130,246,0.2)" }} />
                        <p style={{ color: "#60a5fa", fontSize: 11, textAlign: "center", marginTop: 5 }}>Tap photo to open full size</p>
                      </a>
                      {doc.rejectionReason && <div style={{ padding: "8px 10px", borderRadius: 8, background: "rgba(239,68,68,.08)", border: "1px solid rgba(239,68,68,.2)", color: "#f87171", fontSize: 11, marginBottom: 10 }}><strong>Rejection reason:</strong> {doc.rejectionReason}</div>}
                      {(doc.status === "pending") && <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => approveDocMut.mutate({ documentId: doc.id })} disabled={approveDocMut.isPending}
                          style={{ flex: 1, padding: "8px", borderRadius: 8, background: "rgba(34,197,94,0.12)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.25)", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>
                          ✓ Approve
                        </button>
                        {showReject[doc.id] ? (
                          <button disabled={(reasons[doc.id] || "").trim().length < 5} onClick={() => rejectDocMut.mutate({ documentId: doc.id, reason: reasons[doc.id].trim() })}
                            style={{ flex: 1, padding: "8px", borderRadius: 8, background: "rgba(239,68,68,0.15)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>
                            Confirm Reject
                          </button>
                        ) : (
                          <button onClick={() => setShowReject(p => ({ ...p, [doc.id]: true }))}
                            style={{ flex: 1, padding: "8px", borderRadius: 8, background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.35)", border: "1px solid rgba(255,255,255,0.07)", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>
                            ✗ Reject
                          </button>
                        )}
                      </div>}
                    </div>
                  ))}
                </div>

                {/* account decision */}
                <div style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.05)", flexWrap: "wrap" }}>
                  <p style={{ color: "rgba(255,255,255,0.2)", fontSize: 11, marginRight: "auto" }}>Final account decision for {userName}:</p>
                  <button onClick={() => approveTutorMut.mutate({ userId })} style={{ padding: "7px 14px", borderRadius: 8, background: "rgba(34,197,94,0.12)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.25)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>✓ Approve as Tutor</button>
                  <button onClick={() => approveLearnerMut.mutate({ userId })} style={{ padding: "7px 14px", borderRadius: 8, background: "rgba(59,130,246,0.12)", color: "#60a5fa", border: "1px solid rgba(59,130,246,0.25)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>✓ Approve as Learner</button>
                  <textarea value={groupReasons[userId] || ""} onChange={e => setGroupReasons(previous => ({ ...previous, [userId]: e.target.value }))} placeholder="Mandatory reason for rejecting the account" rows={2} style={{ width: "100%", padding: "9px", borderRadius: 8, background: "rgba(239,68,68,.06)", border: "1px solid rgba(239,68,68,.2)", color: "white" }} />
                  <button disabled={(groupReasons[userId] || "").trim().length < 5} onClick={() => rejectTutorMut.mutate({ userId, reason: groupReasons[userId].trim() })} style={{ padding: "7px 14px", borderRadius: 8, background: "rgba(239,68,68,0.08)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.2)", fontSize: 12, fontWeight: 600, cursor: "pointer", opacity: (groupReasons[userId] || "").trim().length < 5 ? .45 : 1 }}>✗ Reject All</button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ReviewsSection({ reviews, deleteReviewMut }: any) {
  const isMobile = useIsMobile();
  const [confirm, setConfirm] = useState<number | null>(null);
  const avg = reviews.length ? reviews.reduce((s: number, r: any) => s + r.rating, 0) / reviews.length : 0;

  return (
    <div>
      <SectionTitle title="Reviews" sub="User ratings and session feedback" count={reviews.length} />

      {reviews.length > 0 && (
        <Card style={{ marginBottom: 16 }}>
          <div style={{ padding: "18px 20px" }}>
            <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 14 }}>Rating Distribution</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {[5, 4, 3, 2, 1].map(r => {
                const n = reviews.filter((rv: any) => rv.rating === r).length;
                const pct = reviews.length ? (n / reviews.length) * 100 : 0;
                return (
                  <div key={r} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 12, width: 22, textAlign: "right" }}>{r}★</p>
                    <div style={{ flex: 1, height: 6, borderRadius: 4, background: "rgba(255,255,255,0.05)", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${pct}%`, background: "#f59e0b", borderRadius: 4 }} />
                    </div>
                    <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 12, width: 22 }}>{n}</p>
                  </div>
                );
              })}
            </div>
            <p style={{ color: "rgba(255,255,255,0.2)", fontSize: 12, marginTop: 12 }}>
              Average: <span style={{ color: "white", fontWeight: 700 }}>{avg.toFixed(1)}</span> across {reviews.length} review{reviews.length !== 1 ? "s" : ""}
            </p>
          </div>
        </Card>
      )}

      <Card>
        {!isMobile && <THead cols={["Rating", "Tutor → Learner", "Comment", "Date", "Del"]} />}
        {reviews.length === 0 ? <Empty text="No reviews yet" /> : reviews.map((r: any, i: number) => (
          isMobile ? (
            <div key={r.id} style={{ padding: "12px 14px", borderBottom: i < reviews.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", gap: 2 }}>
                    {[1, 2, 3, 4, 5].map(s => <Star key={s} style={{ width: 12, height: 12, color: "#f59e0b" }} fill={s <= r.rating ? "#f59e0b" : "transparent"} />)}
                  </div>
                  <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 11 }}>{fmt(r.createdAt)}</p>
                </div>
                <IBtn icon={Trash2} color="#ef4444" title="Delete review" onClick={() => setConfirm(r.id)} />
              </div>
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, marginBottom: 4 }}>Tutor #{r.tutorId} → Learner #{r.learnerId}</p>
              <p style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {r.comment || <span style={{ color: "rgba(255,255,255,0.18)", fontStyle: "italic" }}>No comment</span>}
              </p>
            </div>
          ) : (
            <TRow key={r.id} last={i === reviews.length - 1}>
              <div style={{ display: "flex", gap: 2, flex: 0.7 }}>
                {[1, 2, 3, 4, 5].map(s => <Star key={s} style={{ width: 12, height: 12, color: "#f59e0b" }} fill={s <= r.rating ? "#f59e0b" : "transparent"} />)}
              </div>
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 12, flex: 1.2 }}>Tutor #{r.tutorId} → Learner #{r.learnerId}</p>
              <p style={{ color: "rgba(255,255,255,0.55)", fontSize: 13, flex: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {r.comment || <span style={{ color: "rgba(255,255,255,0.18)", fontStyle: "italic" }}>No comment</span>}
              </p>
              <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 11, flex: 0.8 }}>{fmt(r.createdAt)}</p>
              <div style={{ flex: 0.3 }}>
                <IBtn icon={Trash2} color="#ef4444" title="Delete review" onClick={() => setConfirm(r.id)} />
              </div>
            </TRow>
          )
        ))}
      </Card>

      {confirm !== null && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.72)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, backdropFilter: "blur(4px)" }}>
          <div style={{ background: "#111827", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, padding: "28px", width: 360, textAlign: "center" }}>
            <div style={{ width: 48, height: 48, borderRadius: "50%", background: "rgba(239,68,68,0.14)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
              <Trash2 style={{ width: 21, height: 21, color: "#ef4444" }} />
            </div>
            <p style={{ color: "white", fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Delete this review?</p>
            <p style={{ color: "rgba(255,255,255,0.38)", fontSize: 13, marginBottom: 24 }}>This cannot be undone.</p>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setConfirm(null)} style={{ flex: 1, padding: "11px", borderRadius: 10, background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.55)", border: "none", fontWeight: 600, cursor: "pointer", fontSize: 13 }}>Cancel</button>
              <button onClick={() => deleteReviewMut.mutate({ reviewId: confirm })} disabled={deleteReviewMut.isPending}
                style={{ flex: 1, padding: "11px", borderRadius: 10, background: "rgba(239,68,68,0.18)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.35)", fontWeight: 600, cursor: "pointer", fontSize: 13, opacity: deleteReviewMut.isPending ? 0.6 : 1 }}>
                {deleteReviewMut.isPending ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── VIOLATIONS SECTION ────────────────────────────────────────────────────────
function ViolationsSection({ violations, updateViolationMut, disconnectMut }: any) {
  const isMobile = useIsMobile();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [aiResult, setAiResult] = useState<any>(null);
  const aiReview = trpc.moderationAI.reviewViolation.useMutation({ onSuccess: setAiResult });

  const VTYPE: Record<string, string> = {
    contact_sharing: "Contact Sharing", outside_payment: "Outside Payment",
    harassment: "Harassment", recording: "Unauthorised Recording", other: "Other",
  };
  const VCOL: Record<string, string> = { pending: "#f59e0b", reviewed: "#60a5fa", banned: "#ef4444", dismissed: "rgba(255,255,255,0.3)" };
  const VBG:  Record<string, string> = { pending: "rgba(245,158,11,0.12)", reviewed: "rgba(59,130,246,0.12)", banned: "rgba(239,68,68,0.12)", dismissed: "rgba(255,255,255,0.04)" };

  const filtered = violations.filter((v: any) => {
    const q = search.toLowerCase();
    const matchQ = !search || v.reporterName?.toLowerCase().includes(q) || v.reportedName?.toLowerCase().includes(q) || String(v.sessionId).includes(q);
    const matchS = statusFilter === "all" || v.status === statusFilter;
    return matchQ && matchS;
  });

  const pendingCount  = violations.filter((v: any) => v.status === "pending").length;
  const bannedCount   = violations.filter((v: any) => v.status === "banned").length;

  return (
    <div>
      <SectionTitle title="Policy Violations" sub="Reported session violations — review, ban, or dismiss" count={violations.length} />

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(3,1fr)", gap: 12, marginBottom: 22 }}>
        <StatCard label="Total Reports" value={violations.length} icon={AlertCircle} color="#ef4444" sub="all time" />
        <StatCard label="Pending Review" value={pendingCount} icon={Clock} color="#f59e0b" sub="needs action" />
        <StatCard label="Bans Issued" value={bannedCount} icon={Ban} color="#ef4444" sub="users banned" />
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        {[["all", "All"], ["pending", "Pending"], ["reviewed", "Reviewed"], ["banned", "Banned"], ["dismissed", "Dismissed"]].map(([val, label]) => (
          <Pill key={val} label={`${label} (${val === "all" ? violations.length : violations.filter((v: any) => v.status === val).length})`} active={statusFilter === val} onClick={() => setStatusFilter(val)} />
        ))}
      </div>

      <SearchInput value={search} onChange={setSearch} placeholder="Search by name or session ID…" />
      {aiResult && <div style={{ marginBottom: 14, padding: 14, borderRadius: 10, background: "rgba(99,102,241,.12)", border: "1px solid rgba(99,102,241,.3)" }}><strong style={{ color: "#a5b4fc" }}>AI triage: {aiResult.risk} risk · {aiResult.confidence}% confidence</strong><p style={{ color: "rgba(255,255,255,.65)", margin: "6px 0" }}>{aiResult.recommendation}</p><p style={{ color: "rgba(255,255,255,.4)", fontSize: 11 }}>Human review is required. AI cannot ban or dismiss users.</p></div>}
      <Card>
        {!isMobile && <THead cols={["Session", "Reporter", "Reported User", "Type", "Date", "Status", "Actions"]} />}
        {filtered.length === 0 ? <Empty text="No violations match" /> : filtered.map((v: any, i: number) => (
          isMobile ? (
            <div key={v.id} style={{ padding: "14px", borderBottom: i < filtered.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
              <button onClick={() => aiReview.mutate({ violationId: v.id })} disabled={aiReview.isPending} style={{ float: "right", padding: "5px 8px", borderRadius: 6, background: "rgba(99,102,241,.15)", color: "#a5b4fc", border: 0 }}>Analyze with AI</button>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ background: "rgba(239,68,68,0.1)", color: "#f87171", padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600 }}>
                    {VTYPE[v.violationType] || v.violationType}
                  </span>
                  <span style={{ background: VBG[v.status] || VBG.pending, color: VCOL[v.status] || VCOL.pending, padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700, textTransform: "capitalize" }}>{v.status}</span>
                </div>
                <p style={{ color: "rgba(255,255,255,0.28)", fontSize: 11 }}>{fmt(v.createdAt)}</p>
              </div>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, marginBottom: 1 }}>Reporter: {v.reporterName}</p>
              <p style={{ color: "#f87171", fontSize: 12, marginBottom: 8 }}>Reported: {v.reportedName}</p>
              {v.description && <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, marginBottom: 8 }}>{v.description}</p>}
              {v.status === "pending" && (
                <div style={{ display: "flex", gap: 5 }}>
                  <IBtn icon={Ban} color="#ef4444" title="Ban reported user" onClick={() => { if (window.confirm(`Ban ${v.reportedName}?`)) updateViolationMut.mutate({ violationId: v.id, status: "banned" }); }} />
                  <IBtn icon={Eye} color="#60a5fa" title="Mark reviewed" onClick={() => updateViolationMut.mutate({ violationId: v.id, status: "reviewed" })} />
                  <IBtn icon={XCircle} color="rgba(255,255,255,0.3)" title="Dismiss" onClick={() => updateViolationMut.mutate({ violationId: v.id, status: "dismissed" })} />
                </div>
              )}
            </div>
          ) : (
            <TRow key={v.id} last={i === filtered.length - 1}>
              <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 12, fontFamily: "monospace", flex: 0.5 }}>#{v.sessionId}</p>
              <div style={{ flex: 1.5, minWidth: 0 }}>
                <p style={{ color: "white", fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.reporterName}</p>
                <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 10 }}>{v.reporterEmail}</p>
              </div>
              <div style={{ flex: 1.5, minWidth: 0 }}>
                <p style={{ color: "#f87171", fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.reportedName}</p>
                <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 10 }}>{v.reportedEmail}</p>
              </div>
              <div style={{ flex: 1.5 }}>
                <span style={{ background: "rgba(239,68,68,0.1)", color: "#f87171", padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600 }}>
                  {VTYPE[v.violationType] || v.violationType}
                </span>
                {v.description && <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 10, marginTop: 3 }}>{v.description}</p>}
              </div>
              <p style={{ flex: 0.8, color: "rgba(255,255,255,0.3)", fontSize: 11 }}>{fmt(v.createdAt)}</p>
              <div style={{ flex: 0.8 }}>
                <span style={{ background: VBG[v.status] || VBG.pending, color: VCOL[v.status] || VCOL.pending, padding: "3px 9px", borderRadius: 6, fontSize: 11, fontWeight: 700, textTransform: "capitalize" }}>{v.status}</span>
              </div>
              <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
                <button onClick={() => aiReview.mutate({ violationId: v.id })} disabled={aiReview.isPending} style={{ padding: "5px 8px", borderRadius: 6, background: "rgba(99,102,241,.15)", color: "#a5b4fc", border: 0, cursor: "pointer" }}>AI</button>
                {v.status === "pending" && (
                  <>
                    <IBtn icon={Ban} color="#ef4444" title="Ban reported user" onClick={() => { if (window.confirm(`Ban ${v.reportedName}?`)) updateViolationMut.mutate({ violationId: v.id, status: "banned" }); }} />
                    <IBtn icon={Eye} color="#60a5fa" title="Mark reviewed" onClick={() => updateViolationMut.mutate({ violationId: v.id, status: "reviewed" })} />
                    <IBtn icon={XCircle} color="rgba(255,255,255,0.3)" title="Dismiss" onClick={() => updateViolationMut.mutate({ violationId: v.id, status: "dismissed" })} />
                  </>
                )}
              </div>
            </TRow>
          )
        ))}
      </Card>
    </div>
  );
}

// ── REGISTRATION FEES SECTION ─────────────────────────────────────────────────
function VerificationDocsModal({ fee, onClose, approveTutorMut, rejectTutorMut }: any) {
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [reminderSent, setReminderSent] = useState(false);
  const sendReminderMut = trpc.verification.sendVerificationReminder.useMutation({
    onSuccess: () => { setReminderSent(true); toast.success("Reminder email sent!"); },
    onError: () => toast.error("Failed to send reminder"),
  });
  const docs: any[] = fee.documents || [];
  const nationalId = docs.find((d: any) => d.documentType === "national_id");
  const nationalIdBack = docs.find((d: any) => d.documentType === "government_id");
  const selfie = docs.find((d: any) => d.documentType === "selfie");

  const verifColor: Record<string, string> = {
    verified: "#22c55e", pending: "#f59e0b", rejected: "#ef4444",
  };
  const verifBg: Record<string, string> = {
    verified: "rgba(34,197,94,0.1)", pending: "rgba(245,158,11,0.1)", rejected: "rgba(239,68,68,0.1)",
  };
  const status = fee.verificationStatus || "pending";

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, overflowY: "auto" }} onClick={onClose}>
      <div style={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 20, padding: 28, width: "100%", maxWidth: 600, maxHeight: "90vh", overflowY: "auto" }} onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 22 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: "rgba(99,102,241,0.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, color: "#818cf8" }}>
                {(fee.userName || "?").charAt(0).toUpperCase()}
              </div>
              <div>
                <p style={{ color: "white", fontWeight: 700, fontSize: 15, margin: 0 }}>{fee.userName}</p>
                <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 12, margin: "3px 0 0" }}>{fee.userEmail}</p>
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ background: verifBg[status] || verifBg.pending, color: verifColor[status] || verifColor.pending, padding: "4px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700, textTransform: "capitalize" }}>
              {status === "verified" ? "✓ Verified" : status === "rejected" ? "✗ Rejected" : "⏳ Pending"}
            </span>
            <button onClick={onClose} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "6px 10px", color: "rgba(255,255,255,0.4)", cursor: "pointer" }}>✕</button>
          </div>
        </div>

        {/* Doc status summary */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px,1fr))", gap: 10, marginBottom: 22 }}>
          {[
            { label: "National ID", status: fee.nationalIdStatus || "pending" },
            { label: "Selfie", status: fee.selfieStatus || "pending" },
            { label: "Profile Approval", status: fee.profileApprovalStatus || "pending" },
          ].map(({ label, status: s }) => (
            <div key={label} style={{ background: verifBg[s] || verifBg.pending, border: `1px solid ${verifColor[s] || verifColor.pending}30`, borderRadius: 10, padding: "10px 12px", textAlign: "center" }}>
              <p style={{ color: verifColor[s] || verifColor.pending, fontWeight: 700, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em" }}>{s}</p>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 11, marginTop: 2 }}>{label}</p>
            </div>
          ))}
        </div>

        {/* Documents */}
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 12 }}>Uploaded Documents</p>

        {docs.length === 0 ? (
          <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24, textAlign: "center", marginBottom: 20 }}>
            <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 13, marginBottom: 14 }}>No documents uploaded yet</p>
            {reminderSent ? (
              <span style={{ background: "rgba(34,197,94,0.12)", color: "#22c55e", padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 700 }}>✓ Reminder sent</span>
            ) : (
              <button onClick={() => sendReminderMut.mutate({ userId: fee.userId })} disabled={sendReminderMut.isPending}
                style={{ padding: "8px 18px", borderRadius: 9, background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.3)", color: "#fbbf24", fontSize: 12, fontWeight: 700, cursor: "pointer", opacity: sendReminderMut.isPending ? 0.6 : 1 }}>
                {sendReminderMut.isPending ? "Sending…" : "📧 Send Upload Reminder"}
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px,1fr))", gap: 14, marginBottom: 22 }}>
            {[{ doc: nationalId, label: "National ID — Front" }, { doc: nationalIdBack, label: "National ID — Back" }, { doc: selfie, label: "Selfie" }].map(({ doc, label }) => (
              <div key={label} style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, overflow: "hidden" }}>
                <div style={{ padding: "10px 12px", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 12, fontWeight: 600 }}>{label}</p>
                  {doc && <span style={{ background: verifBg[doc.status] || verifBg.pending, color: verifColor[doc.status] || verifColor.pending, padding: "2px 8px", borderRadius: 5, fontSize: 10, fontWeight: 700, textTransform: "capitalize" }}>{doc.status}</span>}
                </div>
                {doc?.fileUrl ? (
                  <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" style={{ display: "block" }}>
                    <img src={doc.fileUrl} alt={label} style={{ width: "100%", height: 160, objectFit: "cover", display: "block" }}
                      onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                    <div style={{ padding: "8px 12px", display: "flex", alignItems: "center", gap: 6 }}>
                      <Eye style={{ width: 12, height: 12, color: "#6366f1" }} />
                      <p style={{ color: "#6366f1", fontSize: 11 }}>Open full size →</p>
                    </div>
                  </a>
                ) : (
                  <div style={{ height: 120, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <p style={{ color: "rgba(255,255,255,0.2)", fontSize: 12 }}>Not uploaded</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {fee.rejectionReason && (
          <div style={{ background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 10, padding: "10px 14px", marginBottom: 18 }}>
            <p style={{ color: "#f87171", fontSize: 12 }}><strong>Rejection reason:</strong> {fee.rejectionReason}</p>
          </div>
        )}

        {/* Action buttons */}
        {status !== "verified" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <button
              onClick={() => { approveTutorMut.mutate({ userId: fee.userId }); onClose(); }}
              style={{ width: "100%", padding: "13px", borderRadius: 11, background: "linear-gradient(135deg,#16a34a,#15803d)", color: "white", fontWeight: 700, fontSize: 14, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
              <CheckCircle style={{ width: 16, height: 16 }} /> Approve & Verify Tutor
            </button>

            {!showRejectInput ? (
              <button onClick={() => setShowRejectInput(true)}
                style={{ width: "100%", padding: "12px", borderRadius: 11, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171", fontWeight: 700, fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <XCircle style={{ width: 16, height: 16 }} /> Reject
              </button>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <textarea
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                  placeholder="Reason for rejection (e.g. ID photo is blurry, selfie doesn't match ID)…"
                  rows={3}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 10, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(239,68,68,0.3)", color: "white", fontSize: 13, resize: "none", outline: "none", boxSizing: "border-box" }}
                />
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => setShowRejectInput(false)}
                    style={{ flex: 1, padding: "10px", borderRadius: 9, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)", fontSize: 13, cursor: "pointer" }}>
                    Cancel
                  </button>
                  <button disabled={rejectReason.trim().length < 5} onClick={() => { rejectTutorMut.mutate({ userId: fee.userId, reason: rejectReason.trim() }); onClose(); }}
                    style={{ flex: 2, padding: "10px", borderRadius: 9, background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
                    Confirm Rejection
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {status === "verified" && (
          <div style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.2)", borderRadius: 11, padding: "14px", textAlign: "center" }}>
            <p style={{ color: "#22c55e", fontWeight: 700, fontSize: 13 }}>✓ This tutor is fully verified</p>
          </div>
        )}
      </div>
    </div>
  );
}

function RegistrationFeesSection({ regFees, isMobile, approveTutorMut, rejectTutorMut }: any) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewFee, setViewFee] = useState<any>(null);

  const filtered = regFees.filter((f: any) => {
    const matchQ = !search || f.userName?.toLowerCase().includes(search.toLowerCase()) ||
      f.userEmail?.toLowerCase().includes(search.toLowerCase()) ||
      f.registrationFeeRef?.toLowerCase().includes(search.toLowerCase());
    const matchS = statusFilter === "all" || f.verificationStatus === statusFilter;
    return matchQ && matchS;
  });

  const feeUsd = (fee: any) => Number(fee.activationFeeUsd) || 1;
  const feeKes = (fee: any) => Number(fee.activationFeeKes) || Math.round(feeUsd(fee) * 130);
  const totalUSD = regFees.reduce((sum: number, fee: any) => sum + feeUsd(fee), 0);
  const totalKES = regFees.reduce((sum: number, fee: any) => sum + feeKes(fee), 0);
  const verifiedCount = regFees.filter((f: any) => f.verificationStatus === "verified").length;
  const pendingCount = regFees.filter((f: any) => f.verificationStatus === "pending" || f.verificationStatus === "resubmitted" || !f.verificationStatus).length;
  const rejectedCount = regFees.filter((f: any) => f.verificationStatus === "rejected").length;

  const verifColor: Record<string, string> = { verified: "#22c55e", pending: "#f59e0b", resubmitted: "#60a5fa", rejected: "#ef4444" };
  const verifBg: Record<string, string> = { verified: "rgba(34,197,94,0.12)", pending: "rgba(245,158,11,0.12)", resubmitted: "rgba(59,130,246,.12)", rejected: "rgba(239,68,68,0.12)" };

  return (
    <div>
      {viewFee && <VerificationDocsModal fee={viewFee} onClose={() => setViewFee(null)} approveTutorMut={approveTutorMut} rejectTutorMut={rejectTutorMut} />}

      <SectionTitle title="Registration Fees" sub="Tutors who paid their country-based Pro activation fee — verify or reject their documents here" count={regFees.length} />

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(5,1fr)", gap: 12, marginBottom: 22 }}>
        <StatCard label="Total Paid" value={regFees.length} icon={Users} color="#8b5cf6" sub="tutors" />
        <StatCard label="Revenue (USD)" value={`$${totalUSD.toFixed(2)}`} icon={DollarSign} color="#22c55e" sub="actual activation fees" />
        <StatCard label="Revenue (KES)" value={`KES ${totalKES.toLocaleString()}`} icon={CreditCard} color="#3b82f6" sub="actual KES amounts" />
        <StatCard label="Verified" value={verifiedCount} icon={CheckCircle} color="#22c55e" sub="approved tutors" />
        <StatCard label="Pending Review" value={pendingCount} icon={Clock} color="#f59e0b" sub="awaiting action" />
      </div>

      {/* Filter pills */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        {[["all", "All", regFees.length], ["pending", "Pending", regFees.filter((f: any) => f.verificationStatus === "pending").length], ["resubmitted", "Resubmitted", regFees.filter((f: any) => f.verificationStatus === "resubmitted").length], ["verified", "Verified", verifiedCount], ["rejected", "Rejected", rejectedCount]].map(([val, label, count]) => (
          <Pill key={val as string} label={`${label} (${count})`} active={statusFilter === val} onClick={() => setStatusFilter(val as string)} />
        ))}
      </div>

      <Card>
        <CardHeader title="Payment Records" icon={CreditCard} />
        <div style={{ padding: "12px 14px" }}>
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name, email or reference…" />
        </div>
        {!isMobile && <THead cols={["#", "Tutor", "Email", "Reference", "Amount", "Date", "Verification", "Action"]} />}
        {filtered.length === 0 ? (
          <Empty text="No records match" />
        ) : filtered.map((f: any, i: number) => {
          const vs = f.verificationStatus || "pending";
          return isMobile ? (
            <div key={f.id} style={{ padding: "13px 14px", borderBottom: i < filtered.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 30, height: 30, borderRadius: "50%", background: "linear-gradient(135deg,rgba(99,102,241,0.3),rgba(139,92,246,0.15))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "#818cf8", flexShrink: 0 }}>
                    {(f.userName || "?").charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p style={{ color: "white", fontWeight: 600, fontSize: 13 }}>{f.userName || "—"}</p>
                    <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 160 }}>{f.userEmail || "—"}</p>
                  </div>
                </div>
                <span style={{ background: verifBg[vs] || verifBg.pending, color: verifColor[vs] || verifColor.pending, padding: "3px 9px", borderRadius: 7, fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>
                  {vs === "verified" ? "✓ Verified" : vs === "rejected" ? "✗ Rejected" : vs === "resubmitted" ? "↻ Resubmitted" : "⏳ Pending"}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  {f.registrationFeeRef && <p style={{ color: "#a5b4fc", fontSize: 11, fontFamily: "monospace", marginBottom: 6 }}>{f.registrationFeeRef}</p>}
                  <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 11 }}>{f.paidAt ? fmtDt(f.paidAt) : f.updatedAt ? fmtDt(f.updatedAt) : "—"} · {f.paymentSource || "confirmed"}</p>
                </div>
                <button onClick={() => setViewFee(f)}
                  style={{ display: "flex", alignItems: "center", gap: 5, padding: "7px 14px", borderRadius: 8, background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.25)", color: "#818cf8", fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
                  <Eye style={{ width: 12, height: 12 }} /> View Docs
                </button>
              </div>
            </div>
          ) : (
            <TRow key={f.id} last={i === filtered.length - 1}>
              <p style={{ color: "rgba(255,255,255,0.2)", fontSize: 11, width: 22, flexShrink: 0 }}>{i + 1}</p>
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,rgba(99,102,241,0.3),rgba(139,92,246,0.15))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "#818cf8", flexShrink: 0 }}>
                {(f.userName || "?").charAt(0).toUpperCase()}
              </div>
              <div style={{ flex: 1.5, minWidth: 0 }}>
                <p style={{ color: "white", fontWeight: 600, fontSize: 13 }}>{f.userName || "—"}</p>
              </div>
              <div style={{ flex: 2, minWidth: 0 }}>
                <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.userEmail || "—"}</p>
              </div>
              <div style={{ flex: 1.8, minWidth: 0 }}>
                {f.registrationFeeRef ? (
                  <span style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)", color: "#a5b4fc", padding: "3px 8px", borderRadius: 6, fontSize: 10, fontWeight: 600, fontFamily: "monospace" }}>
                    {f.registrationFeeRef}
                  </span>
                ) : <span style={{ color: "rgba(255,255,255,0.2)", fontSize: 12 }}>—</span>}
              </div>
              <div style={{ flex: 0.8 }}>
                <p style={{ color: "#22c55e", fontWeight: 700, fontSize: 13 }}>${feeUsd(f).toFixed(2)}</p>
                <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 10 }}>KES {feeKes(f).toLocaleString()}</p>
              </div>
              <div style={{ flex: 1.2 }}>
                <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 12 }}>{f.paidAt ? fmtDt(f.paidAt) : f.updatedAt ? fmtDt(f.updatedAt) : "—"}</p>
                <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 10 }}>{f.paymentSource || "confirmed"}</p>
              </div>
              <div style={{ flex: 1 }}>
                <span style={{ background: verifBg[vs] || verifBg.pending, color: verifColor[vs] || verifColor.pending, padding: "3px 10px", borderRadius: 7, fontSize: 11, fontWeight: 700, textTransform: "capitalize", whiteSpace: "nowrap" }}>
                  {vs === "verified" ? "✓ Verified" : vs === "rejected" ? "✗ Rejected" : vs === "resubmitted" ? "↻ Resubmitted" : "⏳ Pending"}
                </span>
              </div>
              <button onClick={() => setViewFee(f)}
                style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 8, background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.25)", color: "#818cf8", fontSize: 12, fontWeight: 600, cursor: "pointer", flexShrink: 0, whiteSpace: "nowrap" }}>
                <Eye style={{ width: 12, height: 12 }} /> View Docs
              </button>
            </TRow>
          );
        })}
        {filtered.length > 0 && (
          <div style={{ padding: "12px 18px", borderTop: "1px solid rgba(255,255,255,0.05)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 11 }}>Showing {filtered.length} of {regFees.length} records</p>
            <p style={{ color: "#22c55e", fontWeight: 700, fontSize: 13 }}>Total: ${filtered.reduce((sum: number, fee: any) => sum + feeUsd(fee), 0).toFixed(2)} · KES {filtered.reduce((sum: number, fee: any) => sum + feeKes(fee), 0).toLocaleString()}</p>
          </div>
        )}
      </Card>
    </div>
  );
}

// ── SIDEBAR ───────────────────────────────────────────────────────────────────
// ── FINANCIAL ANALYTICS SECTION ──────────────────────────────────────────────
type FinPeriod = "day" | "week" | "month" | "year" | "5years";
const EXPENSE_CATEGORIES = ["Marketing", "Advertising", "Fuel", "Merchandise", "Software", "Hardware", "Office", "Salaries", "Taxes", "Legal", "Other"];
const PIE_COLORS = ["#6366f1","#22c55e","#f59e0b","#3b82f6","#ec4899","#8b5cf6","#14b8a6","#f97316","#ef4444","#84cc16","#06b6d4"];

function GrowthBadge({ value }: { value: number }) {
  const positive = value >= 0;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 3, padding: "2px 8px", borderRadius: 8, fontSize: 11, fontWeight: 700, background: positive ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)", color: positive ? "#22c55e" : "#ef4444" }}>
      {positive ? "▲" : "▼"} {Math.abs(value)}%
    </span>
  );
}

function CampaignsSection() {
  const isMobile = useIsMobile();
  const { data: stats, isLoading } = trpc.admin.getCampaignAnalytics.useQuery();

  const emailLabels: Record<string, string> = {
    tutor_activation_1: "Tutor Email 1 — Day 3",
    tutor_activation_2: "Tutor Email 2 — Day 10",
    tutor_activation_3: "Tutor Email 3 — Day 30",
    learner_booking_1: "Learner Email 1 — Day 3",
    learner_booking_2: "Learner Email 2 — Day 10",
    learner_booking_3: "Learner Email 3 — Day 30",
  };
  const sequenceColor: Record<string, string> = {
    tutor_activation_1: "#8b5cf6",
    tutor_activation_2: "#7c3aed",
    tutor_activation_3: "#6d28d9",
    learner_booking_1: "#0ea5e9",
    learner_booking_2: "#0284c7",
    learner_booking_3: "#0369a1",
  };

  const emailRows = Object.entries(emailLabels).map(([key]) => {
    const s = stats?.emailStats?.[key] || { sent: 0, clicked: 0, converted: 0 };
    const ctr = s.sent > 0 ? ((s.clicked / s.sent) * 100).toFixed(1) : "0";
    const cvr = s.sent > 0 ? ((s.converted / s.sent) * 100).toFixed(1) : "0";
    return { key, ...s, ctr, cvr };
  });

  const tutorRevenue = Number(stats?.revenueFromCampaigns || 0);

  if (isLoading) return <div style={{ color: "rgba(255,255,255,0.4)", padding: 40, textAlign: "center" }}>Loading…</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

      {/* Funnel Cards */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(3, 1fr)", gap: 14 }}>
        {/* Tutor Funnel */}
        {[
          { label: "Tutor Registrations", value: stats?.tutors?.total ?? 0, color: "#8b5cf6", sub: "total tutors signed up" },
          { label: "Tutor Activations", value: stats?.tutors?.activated ?? 0, color: "#22c55e", sub: "paid registration fee" },
          { label: "Tutor Activation Rate", value: `${stats?.tutors?.rate ?? "0"}%`, color: "#f59e0b", sub: "of registered tutors" },
        ].map(({ label, value, color, sub }) => (
          <div key={label} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: "18px 20px" }}>
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>{label}</p>
            <p style={{ color, fontSize: 28, fontWeight: 800, margin: "6px 0 4px" }}>{value}</p>
            <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 11 }}>{sub}</p>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(3, 1fr)", gap: 14 }}>
        {/* Learner Funnel */}
        {[
          { label: "Learner Registrations", value: stats?.learners?.total ?? 0, color: "#3b82f6", sub: "total learners signed up" },
          { label: "Learners Booked", value: stats?.learners?.booked ?? 0, color: "#22c55e", sub: "booked at least 1 lesson" },
          { label: "Learner Booking Rate", value: `${stats?.learners?.rate ?? "0"}%`, color: "#f59e0b", sub: "of registered learners" },
        ].map(({ label, value, color, sub }) => (
          <div key={label} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: "18px 20px" }}>
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>{label}</p>
            <p style={{ color, fontSize: 28, fontWeight: 800, margin: "6px 0 4px" }}>{value}</p>
            <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 11 }}>{sub}</p>
          </div>
        ))}
      </div>

      {/* Revenue card */}
      <div style={{ background: "rgba(34,197,94,0.07)", border: "1px solid rgba(34,197,94,0.2)", borderRadius: 14, padding: "18px 24px", display: "flex", alignItems: isMobile ? "flex-start" : "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>Revenue from Campaigns</p>
          <p style={{ color: "#22c55e", fontSize: 32, fontWeight: 800, margin: "6px 0 4px" }}>${tutorRevenue.toFixed(2)}</p>
          <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 12 }}>{stats?.revenueFromCampaigns ?? 0} tutor activations generated by email sequences</p>
        </div>
        <TrendingUp style={{ width: 48, height: 48, color: "rgba(34,197,94,0.3)" }} />
      </div>

      {/* Email Performance Table */}
      <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <p style={{ color: "white", fontWeight: 700, fontSize: 14 }}>Email Sequence Performance</p>
          <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 12, marginTop: 3 }}>Click-through and conversion rates for each automated email</p>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                {["Email", "Sequence", "Sent", "Clicked", "CTR", "Converted", "Conv. Rate", "Open Rate"].map(h => (
                  <th key={h} style={{ padding: "10px 16px", textAlign: "left", color: "rgba(255,255,255,0.35)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5, whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {emailRows.map(row => (
                <tr key={row.key} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                  <td style={{ padding: "12px 16px", whiteSpace: "nowrap" }}>
                    <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: sequenceColor[row.key], marginRight: 8 }} />
                    <span style={{ color: "white", fontSize: 13 }}>{emailLabels[row.key]}</span>
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ background: row.key.startsWith("tutor") ? "rgba(139,92,246,0.12)" : "rgba(59,130,246,0.12)", color: row.key.startsWith("tutor") ? "#a78bfa" : "#60a5fa", padding: "3px 9px", borderRadius: 6, fontSize: 11, fontWeight: 600 }}>
                      {row.key.startsWith("tutor") ? "Tutor Activation" : "Learner Booking"}
                    </span>
                  </td>
                  <td style={{ padding: "12px 16px", color: "rgba(255,255,255,0.7)", fontSize: 13 }}>{row.sent}</td>
                  <td style={{ padding: "12px 16px", color: "rgba(255,255,255,0.7)", fontSize: 13 }}>{row.clicked}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ color: parseFloat(row.ctr) > 20 ? "#22c55e" : parseFloat(row.ctr) > 10 ? "#f59e0b" : "rgba(255,255,255,0.4)", fontWeight: 600, fontSize: 13 }}>{row.ctr}%</span>
                  </td>
                  <td style={{ padding: "12px 16px", color: "rgba(255,255,255,0.7)", fontSize: 13 }}>{row.converted}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ color: parseFloat(row.cvr) > 15 ? "#22c55e" : parseFloat(row.cvr) > 5 ? "#f59e0b" : "rgba(255,255,255,0.4)", fontWeight: 600, fontSize: 13 }}>{row.cvr}%</span>
                  </td>
                  <td style={{ padding: "12px 16px", color: "rgba(255,255,255,0.2)", fontSize: 12 }}>N/A</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sequence descriptions */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 16 }}>
        {[
          { title: "Tutor Activation Sequence", color: "#8b5cf6", emails: [
            { day: "Day 3", subject: "Your Students Are Waiting" },
            { day: "Day 10", subject: "Don't Miss Out on New Students" },
            { day: "Day 30", subject: "Final Reminder: Activate and Verify Your Tutor Account" },
          ]},
          { title: "Learner First-Booking Sequence", color: "#3b82f6", emails: [
            { day: "Day 3", subject: "Ready to Start Learning?" },
            { day: "Day 10", subject: "Find the Right Tutor for Your Learning Style" },
            { day: "Day 30", subject: "Your First Language Lesson Is Waiting" },
          ]},
        ].map(seq => (
          <div key={seq.title} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: "18px 20px" }}>
            <p style={{ color: seq.color, fontWeight: 700, fontSize: 13, marginBottom: 14 }}>{seq.title}</p>
            {seq.emails.map((e, i) => (
              <div key={i} style={{ display: "flex", gap: 12, marginBottom: i < 2 ? 12 : 0, alignItems: "flex-start" }}>
                <span style={{ background: `${seq.color}22`, color: seq.color, padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0 }}>{e.day}</span>
                <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 13 }}>{e.subject}</p>
              </div>
            ))}
          </div>
        ))}
      </div>

    </div>
  );
}

function FinancialSection() {
  const isMobile = useIsMobile();
  const [period, setPeriod] = useState<FinPeriod>("month");
  const [paymentPeriod, setPaymentPeriod] = useState<"day" | "week" | "month">("week");
  const [expCat, setExpCat] = useState("Marketing");
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expCurrency, setExpCurrency] = useState("USD");
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0,10));

  const summaryQ  = trpc.admin.getFinancialSummary.useQuery({ period });
  const paymentStatsQ = trpc.admin.getPaymentStats.useQuery({ period: paymentPeriod }, { refetchInterval: 30_000, refetchOnWindowFocus: true });
  const expensesQ = trpc.admin.listExpenses.useQuery();
  const addExpMut = trpc.admin.addExpense.useMutation({ onSuccess: () => { expensesQ.refetch(); summaryQ.refetch(); setExpDesc(""); setExpAmount(""); toast.success("Expense added"); } });
  const delExpMut = trpc.admin.deleteExpense.useMutation({ onSuccess: () => { expensesQ.refetch(); summaryQ.refetch(); toast.success("Expense deleted"); } });

  const s = summaryQ.data;
  const expenses = (expensesQ.data as any[]) || [];

  const PERIODS: { id: FinPeriod; label: string }[] = [
    { id: "day", label: "Today" }, { id: "week", label: "7 Days" }, { id: "month", label: "30 Days" },
    { id: "year", label: "1 Year" }, { id: "5years", label: "5 Years" },
  ];

  const kpis = s ? [
    { label: "Gross Revenue", value: `$${s.current.revenue.toFixed(2)}`, growth: s.growth.revenue, color: "#22c55e" },
    { label: "Tutor Payouts", value: `$${s.current.payouts.toFixed(2)}`, growth: s.growth.payouts, color: "#f59e0b", invertGrowth: true },
    { label: "Reg. Fees", value: `$${s.current.regFees.toFixed(2)}`, growth: 0, color: "#6366f1" },
    { label: "Expenses", value: `$${s.current.expenses.toFixed(2)}`, growth: s.growth.expenses, color: "#ef4444", invertGrowth: true },
    { label: "Net Profit", value: `$${s.current.profit.toFixed(2)}`, growth: s.growth.profit, color: s.current.profit >= 0 ? "#22c55e" : "#ef4444" },
  ] : [];

  const handleAddExpense = () => {
    const amt = parseFloat(expAmount);
    if (!expDesc || isNaN(amt) || amt <= 0) { toast.error("Fill all fields correctly"); return; }
    addExpMut.mutate({ category: expCat, description: expDesc, amount: amt, currency: expCurrency, date: expDate });
  };

  return (
    <div>
      <SEO noindex />
      <SectionTitle title="Financial Analytics" sub="Revenue, expenses, profit — with period-over-period growth" />

      <div style={{ background: "rgba(255,255,255,.03)", border: "1px solid rgba(255,255,255,.08)", borderRadius: 16, padding: isMobile ? 16 : 22, marginBottom: 28 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
          <div><h3 style={{ color: "white", fontSize: 17, fontWeight: 800 }}>Payment Gateway Health</h3><p style={{ color: "rgba(255,255,255,.38)", fontSize: 12, marginTop: 4 }}>Initiation, conversion, failures, pending and abandoned checkouts</p></div>
          <div style={{ display: "flex", gap: 6 }}>{([['day','Daily'],['week','Weekly'],['month','Monthly']] as const).map(([id,label]) => <button key={id} onClick={() => setPaymentPeriod(id)} style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${paymentPeriod === id ? '#6366f1' : 'rgba(255,255,255,.1)'}`, background: paymentPeriod === id ? 'rgba(99,102,241,.18)' : 'transparent', color: paymentPeriod === id ? '#a5b4fc' : 'rgba(255,255,255,.45)', fontSize: 11, fontWeight: 700 }}>{label}</button>)}</div>
        </div>
        {paymentStatsQ.isLoading ? <p style={{ color: "rgba(255,255,255,.35)" }}>Loading payment statistics…</p> : paymentStatsQ.data && <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(125px,1fr))", gap: 10, marginBottom: 18 }}>
            {[
              ["Initiated", paymentStatsQ.data.initiated, "#818cf8"], ["Successful", paymentStatsQ.data.succeeded, "#22c55e"], ["Conversion", `${paymentStatsQ.data.conversionRate}%`, "#06b6d4"], ["Failed", paymentStatsQ.data.failed, "#ef4444"], ["Pending", paymentStatsQ.data.pending, "#f59e0b"], ["Cancelled / abandoned", paymentStatsQ.data.cancelledOrAbandoned, "#f97316"], ["Pro payments", paymentStatsQ.data.proActivations, "#a78bfa"], ["Learner payments", paymentStatsQ.data.learnerPayments, "#3b82f6"], ["Successful volume", `KSh ${Number(paymentStatsQ.data.successfulVolumeKES).toLocaleString()}`, "#22c55e"]
            ].map(([label,value,color]) => <div key={String(label)} style={{ padding: 13, borderRadius: 11, background: "rgba(255,255,255,.025)", border: "1px solid rgba(255,255,255,.06)" }}><p style={{ color: "rgba(255,255,255,.38)", fontSize: 10, textTransform: "uppercase", fontWeight: 700 }}>{label}</p><p style={{ color: String(color), fontSize: 20, fontWeight: 850, marginTop: 6 }}>{value}</p></div>)}
          </div>
          <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}><thead><tr>{["Gateway","Initiated","Successful","Failed","Pending","Abandoned"].map(label => <th key={label} style={{ color: "rgba(255,255,255,.35)", fontSize: 10, textAlign: "left", padding: "9px 10px", borderBottom: "1px solid rgba(255,255,255,.07)", textTransform: "uppercase" }}>{label}</th>)}</tr></thead><tbody>{paymentStatsQ.data.gateways.map((gateway: any) => <tr key={gateway.gateway}><td style={{ color: "white", fontWeight: 700, padding: 10 }}>{gateway.gateway}</td>{[gateway.initiated,gateway.succeeded,gateway.failed,gateway.pending,gateway.abandoned].map((value,index) => <td key={index} style={{ color: index === 1 ? '#4ade80' : index === 2 ? '#f87171' : 'rgba(255,255,255,.62)', padding: 10 }}>{value}</td>)}</tr>)}</tbody></table></div>
        </>}
      </div>

      {/* Period selector */}
      <div style={{ display: "flex", gap: 8, marginBottom: 28, flexWrap: "wrap" }}>
        {PERIODS.map(p => (
          <button key={p.id} onClick={() => setPeriod(p.id)}
            style={{ padding: "7px 18px", borderRadius: 10, border: `1px solid ${period === p.id ? "#6366f1" : "rgba(255,255,255,0.1)"}`, background: period === p.id ? "rgba(99,102,241,0.15)" : "rgba(255,255,255,0.04)", color: period === p.id ? "#818cf8" : "rgba(255,255,255,0.5)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            {p.label}
          </button>
        ))}
      </div>

      {/* KPI Cards */}
      {summaryQ.isLoading ? (
        <div style={{ textAlign: "center", padding: 40, color: "rgba(255,255,255,0.3)" }}>Loading analytics…</div>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 14, marginBottom: 28 }}>
            {kpis.map(k => (
              <div key={k.label} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: "18px 20px" }}>
                <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 10 }}>{k.label}</p>
                <p style={{ color: "white", fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 8 }}>{k.value}</p>
                <GrowthBadge value={k.invertGrowth ? -k.growth : k.growth} />
                <span style={{ color: "rgba(255,255,255,0.25)", fontSize: 10, marginLeft: 6 }}>vs prev period</span>
              </div>
            ))}
          </div>

          {/* Revenue / Expenses / Profit Chart */}
          <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: 24, marginBottom: 24 }}>
            <p style={{ color: "white", fontSize: 14, fontWeight: 700, marginBottom: 20 }}>Revenue vs Expenses vs Profit</p>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={s?.chartData || []} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22c55e" stopOpacity={0.3}/><stop offset="95%" stopColor="#22c55e" stopOpacity={0}/></linearGradient>
                  <linearGradient id="exp" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/><stop offset="95%" stopColor="#ef4444" stopOpacity={0}/></linearGradient>
                  <linearGradient id="prof" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/><stop offset="95%" stopColor="#6366f1" stopOpacity={0}/></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="label" tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} />
                <Tooltip contentStyle={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, color: "white", fontSize: 12 }} formatter={(v: any) => [`$${v}`, undefined]} />
                <Legend wrapperStyle={{ color: "rgba(255,255,255,0.5)", fontSize: 11 }} />
                <Area type="monotone" dataKey="revenue" stroke="#22c55e" fill="url(#rev)" strokeWidth={2} name="Revenue" />
                <Area type="monotone" dataKey="expenses" stroke="#ef4444" fill="url(#exp)" strokeWidth={2} name="Expenses" />
                <Area type="monotone" dataKey="profit" stroke="#6366f1" fill="url(#prof)" strokeWidth={2} name="Profit" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Expense breakdown by category */}
          {s && s.expenseByCategory.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 16, marginBottom: 24 }}>
              <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: 24 }}>
                <p style={{ color: "white", fontSize: 14, fontWeight: 700, marginBottom: 20 }}>Expenses by Category</p>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={s.expenseByCategory} dataKey="amount" nameKey="category" cx="50%" cy="50%" outerRadius={75} label={({ category, percent }) => `${category} ${(percent*100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                      {s.expenseByCategory.map((_: any, i: number) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, color: "white", fontSize: 12 }} formatter={(v: any) => [`$${Number(v).toFixed(2)}`, undefined]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: 24 }}>
                <p style={{ color: "white", fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Category Breakdown</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {s.expenseByCategory.map((e: any, i: number) => (
                    <div key={e.category} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ width: 10, height: 10, borderRadius: "50%", background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 13 }}>{e.category}</span>
                      </div>
                      <span style={{ color: "white", fontSize: 13, fontWeight: 700 }}>${e.amount.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add Expense Form */}
      <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: 24, marginBottom: 24 }}>
        <p style={{ color: "white", fontSize: 14, fontWeight: 700, marginBottom: 18 }}>Log an Expense</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12, marginBottom: 14 }}>
          <div>
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, marginBottom: 5 }}>Category</p>
            <select value={expCat} onChange={e => setExpCat(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "white", fontSize: 13 }}>
              {EXPENSE_CATEGORIES.map(c => <option key={c} value={c} style={{ background: "#0d1117" }}>{c}</option>)}
            </select>
          </div>
          <div style={{ gridColumn: "span 2" }}>
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, marginBottom: 5 }}>Description</p>
            <input value={expDesc} onChange={e => setExpDesc(e.target.value)} placeholder="e.g. Facebook Ads – June"
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "white", fontSize: 13, boxSizing: "border-box" }} />
          </div>
          <div>
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, marginBottom: 5 }}>Amount</p>
            <input type="number" value={expAmount} onChange={e => setExpAmount(e.target.value)} placeholder="0.00" min="0.01" step="0.01"
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "white", fontSize: 13, boxSizing: "border-box" }} />
          </div>
          <div>
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, marginBottom: 5 }}>Currency</p>
            <select value={expCurrency} onChange={e => setExpCurrency(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "white", fontSize: 13 }}>
              {["USD","KES","EUR","GBP","NGN","GHS","TZS","UGX"].map(c => <option key={c} value={c} style={{ background: "#0d1117" }}>{c}</option>)}
            </select>
          </div>
          <div>
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, marginBottom: 5 }}>Date</p>
            <input type="date" value={expDate} onChange={e => setExpDate(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "white", fontSize: 13, boxSizing: "border-box" }} />
          </div>
        </div>
        <button onClick={handleAddExpense} disabled={addExpMut.isPending}
          style={{ padding: "10px 24px", borderRadius: 10, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", color: "white", border: "none", fontSize: 13, fontWeight: 700, cursor: "pointer", opacity: addExpMut.isPending ? 0.7 : 1 }}>
          {addExpMut.isPending ? "Adding…" : "+ Add Expense"}
        </button>
      </div>

      {/* Expenses Table */}
      <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <p style={{ color: "white", fontSize: 14, fontWeight: 700 }}>All Expenses</p>
          <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 12 }}>{expenses.length} records</p>
        </div>
        {expenses.length === 0 ? (
          <div style={{ padding: 40, textAlign: "center", color: "rgba(255,255,255,0.2)", fontSize: 13 }}>No expenses logged yet</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "rgba(255,255,255,0.02)" }}>
                  {["Date","Category","Description","Amount","Currency",""].map(h => (
                    <th key={h} style={{ padding: "10px 16px", textAlign: "left", color: "rgba(255,255,255,0.3)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {expenses.map((e: any) => (
                  <tr key={e.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                    <td style={{ padding: "10px 16px", color: "rgba(255,255,255,0.5)", fontSize: 12 }}>{e.date}</td>
                    <td style={{ padding: "10px 16px" }}><span style={{ background: "rgba(99,102,241,0.12)", color: "#818cf8", padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600 }}>{e.category}</span></td>
                    <td style={{ padding: "10px 16px", color: "rgba(255,255,255,0.7)", fontSize: 13, maxWidth: 240 }}>{e.description}</td>
                    <td style={{ padding: "10px 16px", color: "white", fontSize: 13, fontWeight: 700 }}>{e.currency} {parseFloat(e.amount).toFixed(2)}</td>
                    <td style={{ padding: "10px 16px", color: "rgba(255,255,255,0.4)", fontSize: 12 }}>{e.currency}</td>
                    <td style={{ padding: "10px 16px" }}>
                      <button onClick={() => { if (window.confirm("Delete this expense?")) delExpMut.mutate({ expenseId: e.id }); }}
                        style={{ padding: "4px 10px", borderRadius: 7, background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#f87171", fontSize: 11, cursor: "pointer" }}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const docActionStyle: React.CSSProperties = { padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,.1)", background: "rgba(255,255,255,.05)", color: "rgba(255,255,255,.75)", fontSize: 11, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 5 };

function CompanyDocumentsSection({ isMobile }: { isMobile: boolean }) {
  const utils = trpc.useUtils();
  const documentsQuery = trpc.admin.getCompanyDocuments.useQuery();
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const createShare = trpc.admin.createCompanyDocumentShare.useMutation({
    onSuccess: async data => {
      const absoluteUrl = new URL(data.url, window.location.origin).toString();
      const copied = await navigator.clipboard.writeText(absoluteUrl).then(() => true).catch(() => false);
      if (!copied) window.prompt("Copy this secure link (expires in 24 hours):", absoluteUrl);
      toast.success(copied ? "Secure share link copied. It expires in 24 hours." : "Secure share link created.");
      utils.admin.getCompanyDocuments.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const revokeShare = trpc.admin.revokeCompanyDocumentShare.useMutation({
    onSuccess: () => { toast.success("Share link revoked"); utils.admin.getCompanyDocuments.invalidate(); },
    onError: error => toast.error(error.message),
  });
  const upload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file || !title.trim()) { toast.error("Add a document title and choose a file"); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error("File too large (max 10 MB)"); return; }
    setUploading(true);
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read the file"));
        reader.readAsDataURL(file);
      });
      const response = await fetch("/api/admin/company-documents", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), filename: file.name, mimeType: file.type, data }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload failed");
      setTitle(""); setFile(null);
      const input = document.getElementById("company-document-file") as HTMLInputElement | null;
      if (input) input.value = "";
      await documentsQuery.refetch();
      toast.success("Company document uploaded securely");
    } catch (error: any) { toast.error(error?.message || "Upload failed"); }
    finally { setUploading(false); }
  };
  const documents = (documentsQuery.data as any[]) || [];
  return <div>
    <SectionTitle title="Company Documents" sub="Private files with controlled download, printing, and expiring sharing" count={documents.length} />
    <Card style={{ marginBottom: 18, padding: isMobile ? 16 : 20 }}>
      <form onSubmit={upload} style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(180px,1fr) minmax(220px,1.5fr) auto", gap: 12, alignItems: "end" }}>
        <label style={{ display: "grid", gap: 6, color: "rgba(255,255,255,.65)", fontSize: 12 }}>Document title
          <input value={title} maxLength={180} onChange={event => setTitle(event.target.value)} placeholder="e.g. Company registration certificate" style={{ padding: "11px 12px", borderRadius: 9, border: "1px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.05)", color: "white", minWidth: 0 }} />
        </label>
        <label style={{ display: "grid", gap: 6, color: "rgba(255,255,255,.65)", fontSize: 12 }}>File · PDF, DOC, DOCX, JPEG, PNG or WebP · max 10 MB
          <input id="company-document-file" type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" onChange={event => setFile(event.target.files?.[0] || null)} style={{ padding: "9px", borderRadius: 9, border: "1px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.05)", color: "rgba(255,255,255,.72)", minWidth: 0 }} />
          <span style={{ color: "rgba(255,255,255,.35)", fontSize: 10 }}>DOC and DOCX files are download-only. PDF and images can also be previewed and printed.</span>
        </label>
        <button disabled={uploading} style={{ padding: "11px 18px", border: 0, borderRadius: 9, background: uploading ? "#374151" : "linear-gradient(135deg,#6366f1,#8b5cf6)", color: "white", fontWeight: 700, cursor: uploading ? "wait" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}><Upload style={{ width: 15 }} />{uploading ? "Uploading…" : "Upload"}</button>
      </form>
    </Card>
    {documentsQuery.isLoading ? <Card style={{ padding: 28, color: "rgba(255,255,255,.45)" }}>Loading documents…</Card> : documents.length === 0 ? <Card style={{ padding: 34, textAlign: "center", color: "rgba(255,255,255,.4)" }}><FolderOpen style={{ width: 34, height: 34, margin: "0 auto 10px", color: "#818cf8" }} />No company documents uploaded yet.</Card> :
      <div style={{ display: "grid", gap: 10 }}>{documents.map(document => {
        const fileUrl = `/api/admin/company-documents/${document.id}/file`;
        return <Card key={document.id} style={{ padding: 16 }}>
          <div style={{ display: "flex", flexDirection: isMobile ? "column" : "row", alignItems: isMobile ? "stretch" : "center", gap: 14 }}>
            <div style={{ width: 42, height: 42, borderRadius: 10, background: "rgba(99,102,241,.14)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><FileText style={{ color: "#818cf8", width: 20 }} /></div>
            <div style={{ flex: 1, minWidth: 0 }}><p style={{ color: "white", fontWeight: 700, fontSize: 14 }}>{document.title}</p><p style={{ color: "rgba(255,255,255,.36)", fontSize: 11, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis" }}>{document.originalName} · {(Number(document.sizeBytes) / 1024).toFixed(1)} KB · {fmtDt(document.createdAt)}</p>{document.activeShare && <p style={{ color: "#34d399", fontSize: 11, marginTop: 5 }}><Link2 style={{ width: 11, display: "inline", verticalAlign: "middle" }} /> Shared until {fmtDt(document.activeShare.expiresAt)}</p>}</div>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              {(document.mimeType === "application/pdf" || String(document.mimeType).startsWith("image/")) && <a href={fileUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}><button style={{ ...docActionStyle, color: "#a5b4fc", borderColor: "rgba(99,102,241,.3)" }}><Eye style={{ width: 14 }} /> View</button></a>}
              <a href={`${fileUrl}?download=1`} style={{ textDecoration: "none" }}><button style={docActionStyle}><Download style={{ width: 14 }} /> Download</button></a>
              {(document.mimeType === "application/pdf" || String(document.mimeType).startsWith("image/")) && <button onClick={() => { const popup = window.open(fileUrl, "_blank"); if (!popup) { toast.error("Allow pop-ups to print this document"); return; } popup.addEventListener("load", () => popup.print(), { once: true }); }} style={docActionStyle}><Printer style={{ width: 14 }} /> Print</button>}
              <button disabled={createShare.isPending} onClick={() => createShare.mutate({ documentId: document.id, expiresInHours: 24 })} style={docActionStyle}><Share2 style={{ width: 14 }} /> {document.activeShare ? "New link" : "Share"}</button>
              {document.activeShare && <button disabled={revokeShare.isPending} onClick={() => revokeShare.mutate({ shareId: document.activeShare.id })} style={{ ...docActionStyle, color: "#f87171", borderColor: "rgba(239,68,68,.25)" }}><XCircle style={{ width: 14 }} /> Revoke</button>}
            </div>
          </div>
        </Card>;
      })}</div>}
  </div>;
}

const NAV: { id: Section; label: string; icon: any }[] = [
  { id: "overview",      label: "Overview",      icon: BarChart3 },
  { id: "users",         label: "Users",         icon: Users },
  { id: "sessions",      label: "Sessions",      icon: Calendar },
  { id: "payouts",       label: "Payouts",       icon: CreditCard },
  { id: "regfees",       label: "Reg. Fees",     icon: DollarSign },
  { id: "finance",       label: "Finance",       icon: TrendingUp },
  { id: "campaigns",     label: "Campaigns",     icon: BookOpen },
  { id: "companydocs",   label: "Company Docs",  icon: FolderOpen },
  { id: "verifications", label: "Verifications", icon: Shield },
  { id: "reviews",       label: "Reviews",       icon: Star },
  { id: "violations",    label: "Violations",    icon: AlertCircle },
];

function Sidebar({ section, setSection, user, logout, pendingCount, isMobile, sidebarOpen, setSidebarOpen }: any) {
  return (
    <aside style={{ width: 220, flexShrink: 0, background: "rgba(255,255,255,0.025)", borderRight: "1px solid rgba(255,255,255,0.07)", display: "flex", flexDirection: "column", position: isMobile ? "fixed" : "sticky", top: 0, left: isMobile ? (sidebarOpen ? 0 : -240) : 0, height: "100vh", zIndex: isMobile ? 200 : 10, transition: "left 0.25s ease", overflowY: "auto" }}>
      {/* logo */}
      <div style={{ padding: "22px 20px 20px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <img src="/favicon.svg" alt="LinguaMarket" style={{ width: 34, height: 34, borderRadius: 9, flexShrink: 0 }} />
          <div>
            <p style={{ color: "white", fontSize: 13, fontWeight: 700, lineHeight: 1 }}>Admin Panel</p>
            <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 10, marginTop: 2 }}>LinguaMarket</p>
          </div>
        </div>
      </div>

      {/* nav */}
      <nav style={{ flex: 1, padding: "14px 10px", overflowY: "auto" }}>
        {NAV.map(({ id, label, icon: Icon }) => {
          const active = section === id;
          const badge = id === "verifications" && pendingCount > 0 ? pendingCount : null;
          return (
            <button key={id} onClick={() => { setSection(id); if (isMobile) setSidebarOpen(false); }}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 9, marginBottom: 2, cursor: "pointer", border: active ? "1px solid rgba(99,102,241,0.35)" : "1px solid transparent", background: active ? "rgba(99,102,241,0.22)" : "transparent", transition: "background 0.15s" }}>
              <Icon style={{ width: 15, height: 15, color: active ? "#818cf8" : "rgba(255,255,255,0.55)", flexShrink: 0 }} />
              <span style={{ color: active ? "white" : "rgba(255,255,255,0.72)", fontSize: 13, fontWeight: active ? 600 : 400, flex: 1, textAlign: "left" }}>{label}</span>
              {badge && <span style={{ background: "#ef4444", color: "white", borderRadius: 10, padding: "1px 7px", fontSize: 10, fontWeight: 700 }}>{badge}</span>}
            </button>
          );
        })}
      </nav>

      {/* quick links */}
      <div style={{ padding: "10px 10px 0", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <p style={{ color: "rgba(255,255,255,0.18)", fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", padding: "6px 4px 4px" }}>Quick Links</p>
        {[
          { label: "Platform Home", href: "/" },
          { label: "Tutor Dashboard", href: "/tutor/dashboard" },
          { label: "Learner Dashboard", href: "/learner/dashboard" },
        ].map(({ label, href }) => (
          <a key={href} href={href} target="_blank" rel="noopener noreferrer"
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 8px", borderRadius: 7, marginBottom: 1, color: "rgba(255,255,255,0.3)", fontSize: 11, textDecoration: "none", background: "transparent" }}
            onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
            {label}
            <Globe style={{ width: 10, height: 10 }} />
          </a>
        ))}
      </div>

      {/* user + logout */}
      <div style={{ padding: "12px 14px 16px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(139,92,246,0.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <span style={{ color: "#a78bfa", fontWeight: 700, fontSize: 13 }}>{user.name?.charAt(0)?.toUpperCase() || "A"}</span>
          </div>
          <div style={{ minWidth: 0 }}>
            <p style={{ color: "white", fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.name || "Admin"}</p>
            <p style={{ color: "rgba(139,92,246,0.6)", fontSize: 10, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Administrator</p>
          </div>
        </div>
        <button onClick={logout} style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 8, background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.2)", color: "#f87171", fontSize: 12, cursor: "pointer" }}
          onMouseEnter={e => (e.currentTarget.style.background = "rgba(239,68,68,0.14)")}
          onMouseLeave={e => (e.currentTarget.style.background = "rgba(239,68,68,0.07)")}>
          <LogOut style={{ width: 13, height: 13 }} /> Sign out
        </button>
      </div>
    </aside>
  );
}

// ── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const { user, logout } = useAuth({ redirectOnUnauthenticated: true });
  const [section, setSection] = useState<Section>("overview");
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const trpcUtils = trpc.useUtils();

  const statsQuery        = trpc.admin.getStats.useQuery(undefined, { refetchInterval: 30_000, refetchOnWindowFocus: true });
  const pendingVerifQuery = trpc.admin.getPendingVerifications.useQuery(undefined, { refetchInterval: 30_000, refetchOnWindowFocus: true });
  const usersQuery        = trpc.admin.getUsers.useQuery();
  const sessionsQuery     = trpc.admin.getSessions.useQuery();
  const payoutsQuery      = trpc.admin.getPayouts.useQuery();
  const reviewsQuery      = trpc.admin.getReviews.useQuery();
  const regFeesQuery      = trpc.admin.getRegistrationFees.useQuery(undefined, { refetchInterval: 30_000, refetchOnWindowFocus: true });
  const violationsQuery   = trpc.admin.getViolations.useQuery();
  const refreshUsers = () => { usersQuery.refetch(); trpcUtils.admin.getUsersPage.invalidate(); };

  const refetchAll = () => { statsQuery.refetch(); pendingVerifQuery.refetch(); usersQuery.refetch(); sessionsQuery.refetch(); payoutsQuery.refetch(); reviewsQuery.refetch(); regFeesQuery.refetch(); violationsQuery.refetch(); };

  const approveDocMut = trpc.verification.approveDocument.useMutation({
    onMutate: async ({ documentId }) => {
      await trpcUtils.admin.getPendingVerifications.cancel();
      const previous = trpcUtils.admin.getPendingVerifications.getData();
      trpcUtils.admin.getPendingVerifications.setData(undefined, (current: any) => (current || []).map((document: any) =>
        document.id === documentId ? { ...document, status: "approved", displayStatus: "approved", reviewedAt: new Date() } : document
      ));
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) trpcUtils.admin.getPendingVerifications.setData(undefined, context.previous as any);
      toast.error(error.message);
    },
    onSuccess: () => { statsQuery.refetch(); toast.success("Document approved"); },
    onSettled: () => trpcUtils.admin.getPendingVerifications.invalidate(),
  });
  const rejectDocMut = trpc.verification.rejectDocument.useMutation({
    onMutate: async ({ documentId, reason }) => {
      await trpcUtils.admin.getPendingVerifications.cancel();
      const previous = trpcUtils.admin.getPendingVerifications.getData();
      trpcUtils.admin.getPendingVerifications.setData(undefined, (current: any) => (current || []).map((document: any) =>
        document.id === documentId ? { ...document, status: "rejected", displayStatus: "rejected", rejectionReason: reason, reviewedAt: new Date() } : document
      ));
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) trpcUtils.admin.getPendingVerifications.setData(undefined, context.previous as any);
      toast.error(error.message);
    },
    onSuccess: () => toast.success("Document rejected"),
    onSettled: () => trpcUtils.admin.getPendingVerifications.invalidate(),
  });
  const approveTutorMut   = trpc.verification.approveTutor.useMutation({ onSuccess: () => { refreshUsers(); regFeesQuery.refetch(); pendingVerifQuery.refetch(); toast.success("Tutor approved — verification email sent"); } });
  const rejectTutorMut = trpc.verification.rejectTutor.useMutation({
    onMutate: async ({ userId, reason }) => {
      await trpcUtils.admin.getPendingVerifications.cancel();
      const previous = trpcUtils.admin.getPendingVerifications.getData();
      trpcUtils.admin.getPendingVerifications.setData(undefined, (current: any) => (current || []).map((document: any) =>
        document.userId === userId && document.status === "pending"
          ? { ...document, status: "rejected", displayStatus: "rejected", rejectionReason: reason, reviewedAt: new Date() }
          : document
      ));
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) trpcUtils.admin.getPendingVerifications.setData(undefined, context.previous as any);
      toast.error(error.message);
    },
    onSuccess: () => { refreshUsers(); toast.success("Account documents rejected"); },
    onSettled: () => trpcUtils.admin.getPendingVerifications.invalidate(),
  });
  const approveLearnerMut = trpc.verification.approveLearner.useMutation({ onSuccess: () => { refreshUsers(); pendingVerifQuery.refetch(); toast.success("Learner approved — verification email sent"); } });
  const updatePayoutMut   = trpc.admin.updatePayoutStatus.useMutation({ onSuccess: () => { payoutsQuery.refetch(); statsQuery.refetch(); toast.success("Payout updated"); } });
  const banUserMut        = trpc.admin.banUser.useMutation({ onSuccess: () => { refreshUsers(); toast.success("User updated"); } });
  const deleteReviewMut   = trpc.admin.deleteReview.useMutation({ onSuccess: () => { reviewsQuery.refetch(); toast.success("Review deleted"); } });
  const cancelSessionMut    = trpc.admin.cancelSession.useMutation({ onSuccess: () => { sessionsQuery.refetch(); statsQuery.refetch(); toast.success("Session cancelled"); } });
  const updateViolationMut  = trpc.admin.updateViolationStatus.useMutation({ onSuccess: () => { violationsQuery.refetch(); usersQuery.refetch(); toast.success("Violation updated"); } });
  const disconnectMut       = trpc.admin.disconnectSession.useMutation({ onSuccess: () => { sessionsQuery.refetch(); toast.success("Session disconnected"); } });
  const promoteAdminMut   = trpc.admin.promoteToAdmin.useMutation({ onSuccess: () => { refreshUsers(); toast.success("User promoted to admin"); } });
  const demoteAdminMut    = trpc.admin.demoteFromAdmin.useMutation({ onSuccess: () => { refreshUsers(); toast.success("Admin role removed"); } });
  const setMarketerMut    = trpc.admin.setMarketer.useMutation({
    onSuccess: data => {
      refreshUsers();
      if (data.emailSent === false) toast.warning("Marketer promoted, but the email could not be sent");
      else if (data.emailSent === true) toast.success("Marketer promoted and email sent");
      else toast.success("Marketer access removed");
    },
    onError: error => toast.error(error.message),
  });
  const deleteUserMut     = trpc.admin.deleteUser.useMutation({ onSuccess: () => { refreshUsers(); toast.success("User deleted"); } });
  const updateUserMut     = trpc.admin.updateUser.useMutation({ onSuccess: () => { refreshUsers(); toast.success("User updated"); } });
  const updateMarketerDashboardMut = trpc.admin.updateMarketerDashboard.useMutation({
    onSuccess: () => { refreshUsers(); toast.success("Marketer dashboard updated"); },
    onError: error => toast.error(error.message),
  });
  const resetPwMut        = trpc.admin.resetUserPassword.useMutation({ onSuccess: () => toast.success("Password reset successfully") });

  const stats    = statsQuery.data as any;
  const pending  = (pendingVerifQuery.data as any[]) || [];
  const pendingVerificationCount = new Set(pending.filter((document: any) => document.status === "pending").map((document: any) => document.userId)).size;
  const users    = (usersQuery.data    as any[]) || [];
  const sessions = (sessionsQuery.data as any[]) || [];
  const payouts  = (payoutsQuery.data  as any[]) || [];
  const reviews  = (reviewsQuery.data  as any[]) || [];
  const regFees    = (regFeesQuery.data    as any[]) || [];
  const violations = (violationsQuery.data as any[]) || [];

  if (!user) return null;

  if (user.role !== "admin") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#080c14" }}>
        <div style={{ textAlign: "center", padding: 40, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 20, maxWidth: 320 }}>
          <Shield style={{ width: 48, height: 48, color: "#ef4444", margin: "0 auto 16px" }} />
          <p style={{ color: "white", fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Admin Access Required</p>
          <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>Contact the platform owner to get admin access.</p>
        </div>
      </div>
    );
  }

  const SECTION_TITLES: Record<Section, string> = {
    overview:      "Overview",
    users:         "Users",
    sessions:      "Sessions",
    payouts:       "Payouts",
    regfees:       "Registration Fees",
    finance:       "Financial Analytics",
    campaigns:     "Email Campaigns",
    companydocs:   "Company Documents",
    verifications: "Verifications",
    reviews:       "Reviews",
    violations:    "Policy Violations",
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "linear-gradient(135deg,#06080f 0%,#0d1117 100%)", fontFamily: "'DM Sans',sans-serif" }}>
      {/* Mobile backdrop */}
      {isMobile && sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 199, backdropFilter: "blur(2px)" }} />
      )}
      <Sidebar section={section} setSection={setSection} user={user} logout={logout} pendingCount={pendingVerificationCount} isMobile={isMobile} sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      {/* Mobile bottom nav — quick access to 5 most common sections */}
      {isMobile && (
        <nav style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 100, background: "rgba(6,8,15,0.97)", borderTop: "1px solid rgba(255,255,255,0.08)", display: "flex", backdropFilter: "blur(12px)" }}>
          {[
            { id: "overview" as Section,      icon: BarChart3,    label: "Overview" },
            { id: "users" as Section,          icon: Users,        label: "Users" },
            { id: "sessions" as Section,       icon: Calendar,     label: "Sessions" },
            { id: "regfees" as Section,        icon: DollarSign,   label: "Fees" },
            { id: "verifications" as Section,  icon: Shield,       label: "Verify", badge: pendingVerificationCount },
          ].map(({ id, icon: Icon, label, badge }) => (
            <button key={id} onClick={() => setSection(id)}
              style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, padding: "10px 0 12px", background: "none", border: "none", cursor: "pointer", position: "relative" }}>
              <div style={{ position: "relative" }}>
                <Icon style={{ width: 20, height: 20, color: section === id ? "#818cf8" : "rgba(255,255,255,0.35)" }} />
                {badge ? <span style={{ position: "absolute", top: -4, right: -6, width: 14, height: 14, borderRadius: "50%", background: "#ef4444", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 8, color: "white", fontWeight: 700 }}>{badge > 9 ? "9+" : badge}</span> : null}
              </div>
              <span style={{ fontSize: 9, color: section === id ? "#818cf8" : "rgba(255,255,255,0.3)", fontWeight: section === id ? 700 : 400 }}>{label}</span>
              {section === id && <div style={{ position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)", width: 32, height: 2, borderRadius: "0 0 2px 2px", background: "#818cf8" }} />}
            </button>
          ))}
        </nav>
      )}

      <main style={{ flex: 1, overflowY: "auto", minWidth: 0 }}>
        {/* top bar */}
        <div style={{ position: "sticky", top: 0, zIndex: 30, padding: isMobile ? "10px 14px" : "16px 28px", borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(6,8,15,0.9)", backdropFilter: "blur(12px)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {isMobile && (
              <button onClick={() => setSidebarOpen(s => !s)} style={{ width: 36, height: 36, borderRadius: 9, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, cursor: "pointer", flexShrink: 0 }}>
                <span style={{ width: 16, height: 2, background: "white", borderRadius: 2, display: "block" }} />
                <span style={{ width: 16, height: 2, background: "white", borderRadius: 2, display: "block" }} />
                <span style={{ width: 16, height: 2, background: "white", borderRadius: 2, display: "block" }} />
              </button>
            )}
            <div>
              <p style={{ color: "white", fontWeight: 700, fontSize: 16 }}>{SECTION_TITLES[section]}</p>
              {!isMobile && <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 11, marginTop: 1 }}>LinguaMarket Admin · {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>}
            </div>
          </div>
          {!isMobile && (
            <button onClick={refetchAll} style={{ display: "flex", alignItems: "center", gap: 7, padding: "8px 14px", borderRadius: 9, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.45)", fontSize: 12, cursor: "pointer" }}>
              <RefreshCw style={{ width: 13, height: 13 }} /> Refresh
            </button>
          )}
        </div>

        {/* content */}
        <div style={{ padding: isMobile ? "16px 14px 80px" : "28px" }}>
          {section === "overview"      && <OverviewSection stats={stats} sessions={sessions} users={users} payouts={payouts} isMobile={isMobile} />}
          {section === "users"         && <UsersSection approveTutorMut={approveTutorMut} approveLearnerMut={approveLearnerMut} rejectTutorMut={rejectTutorMut} banUserMut={banUserMut} promoteAdminMut={promoteAdminMut} demoteAdminMut={demoteAdminMut} setMarketerMut={setMarketerMut} deleteUserMut={deleteUserMut} updateUserMut={updateUserMut} resetPwMut={resetPwMut} updateMarketerDashboardMut={updateMarketerDashboardMut} />}
          {section === "sessions"      && <SessionsSection sessions={sessions} cancelSessionMut={cancelSessionMut} isMobile={isMobile} />}
          {section === "payouts"       && <PayoutsSection payouts={payouts} updatePayoutMut={updatePayoutMut} />}
          {section === "regfees"       && <RegistrationFeesSection regFees={regFees} isMobile={isMobile} approveTutorMut={approveTutorMut} rejectTutorMut={rejectTutorMut} />}
          {section === "verifications" && <VerificationsSection pending={pending} approveDocMut={approveDocMut} rejectDocMut={rejectDocMut} approveTutorMut={approveTutorMut} approveLearnerMut={approveLearnerMut} rejectTutorMut={rejectTutorMut} />}
          {section === "reviews"       && <ReviewsSection reviews={reviews} deleteReviewMut={deleteReviewMut} />}
          {section === "violations"    && <ViolationsSection violations={violations} updateViolationMut={updateViolationMut} disconnectMut={disconnectMut} />}
          {section === "finance"       && <FinancialSection />}
          {section === "campaigns"     && <CampaignsSection />}
          {section === "companydocs"   && <CompanyDocumentsSection isMobile={isMobile} />}
        </div>
      </main>
    </div>
  );
}
