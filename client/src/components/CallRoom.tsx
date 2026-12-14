import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Video, ShieldAlert, CheckCircle, Loader2, Phone, Flag } from "lucide-react";

const RULES = [
  "Do NOT share your phone number, email, or any personal contact details.",
  "Do NOT arrange payments or sessions outside LinguaMarket.",
  "Do NOT record the session without mutual consent.",
  "Be respectful — harassment or abuse leads to immediate account suspension.",
  "Sessions are monitored for policy compliance.",
];

interface Props {
  sessionId: number;
  meetingLink: string | null;
  sessionStatus: string;
}

export default function CallRoom({ sessionId, meetingLink, sessionStatus }: Props) {
  const [showRules, setShowRules] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [inCall, setInCall] = useState(false);
  const [callUrl, setCallUrl] = useState("");
  const [showReport, setShowReport] = useState(false);
  const [violationType, setViolationType] = useState("contact_sharing");
  const [violationDesc, setViolationDesc] = useState("");
  const [reported, setReported] = useState(false);

  const reportMut = trpc.sessions.reportViolation.useMutation({
    onSuccess: () => { setReported(true); setInCall(false); setCallUrl(""); },
    onError: (e) => alert("Report failed: " + e.message),
  });

  const tokenMut = trpc.sessions.getMeetingToken.useMutation({
    onSuccess: (data: any) => {
      setCallUrl(`${data.roomUrl}?t=${data.token}`);
      setInCall(true);
      setShowRules(false);
    },
    onError: (e) => alert("Could not join call: " + e.message),
  });

  if (reported) return (
    <div style={{ padding: "14px", borderRadius: 11, background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.2)", marginBottom: 12, textAlign: "center" }}>
      <p style={{ color: "#f87171", fontWeight: 700, fontSize: 13 }}>✓ Violation reported. Session ended & both parties notified.</p>
      <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 12, marginTop: 4 }}>Our team is reviewing the report.</p>
    </div>
  );

  if (sessionStatus !== "confirmed") return null;

  // Room still being prepared
  if (!meetingLink) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderRadius: 10, background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.2)", marginBottom: 12 }}>
        <Loader2 style={{ width: 13, height: 13, color: "#f59e0b", animation: "spin 1s linear infinite" }} />
        <p style={{ color: "#f59e0b", fontSize: 12 }}>Call room is being prepared…</p>
      </div>
    );
  }

  return (
    <>
      {/* Join Call button */}
      <button onClick={() => setShowRules(true)}
        style={{ width: "100%", padding: "13px", borderRadius: 11, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", color: "white", border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 12 }}>
        <Video style={{ width: 16, height: 16 }} /> Join LinguaMarket Call
      </button>

      {/* Pre-call Rules Modal */}
      {showRules && !inCall && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 20, padding: 28, width: "100%", maxWidth: 440 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: "rgba(239,68,68,0.1)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <ShieldAlert style={{ width: 22, height: 22, color: "#ef4444" }} />
              </div>
              <div>
                <p style={{ color: "white", fontWeight: 800, fontSize: 16, margin: 0 }}>Platform Rules</p>
                <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 12, margin: "3px 0 0" }}>Read before joining your session</p>
              </div>
            </div>

            <div style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.15)", borderRadius: 12, padding: "14px 16px", marginBottom: 20 }}>
              {RULES.map((rule, i) => (
                <div key={i} style={{ display: "flex", gap: 10, marginBottom: i < RULES.length - 1 ? 10 : 0 }}>
                  <span style={{ color: "#ef4444", fontWeight: 700, fontSize: 13, flexShrink: 0, marginTop: 1 }}>✕</span>
                  <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, lineHeight: 1.5, margin: 0 }}>{rule}</p>
                </div>
              ))}
            </div>

            <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 20, cursor: "pointer" }}>
              <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)}
                style={{ width: 16, height: 16, marginTop: 2, flexShrink: 0, accentColor: "#6366f1" }} />
              <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 13, lineHeight: 1.5 }}>
                I have read and agree to abide by LinguaMarket's session rules. Violations may result in account suspension.
              </span>
            </label>

            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => { setShowRules(false); setAgreed(false); }}
                style={{ flex: 1, padding: "12px", borderRadius: 10, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)", fontSize: 14, cursor: "pointer" }}>
                Cancel
              </button>
              <button onClick={() => tokenMut.mutate({ sessionId })} disabled={!agreed || tokenMut.isPending}
                style={{ flex: 2, padding: "12px", borderRadius: 10, background: agreed ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : "rgba(255,255,255,0.05)", color: agreed ? "white" : "rgba(255,255,255,0.25)", border: "none", fontSize: 14, fontWeight: 700, cursor: agreed ? "pointer" : "not-allowed", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                {tokenMut.isPending ? <><Loader2 style={{ width: 15, height: 15 }} className="animate-spin" /> Joining…</> : <><CheckCircle style={{ width: 15, height: 15 }} /> Join Call</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Violation Modal (inside call) */}
      {showReport && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.9)", zIndex: 1001, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: "#0d1117", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 18, padding: 28, width: "100%", maxWidth: 420 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(239,68,68,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Flag style={{ width: 20, height: 20, color: "#ef4444" }} />
              </div>
              <div>
                <p style={{ color: "white", fontWeight: 800, fontSize: 15, margin: 0 }}>Report Policy Violation</p>
                <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 12, margin: "2px 0 0" }}>This will immediately end the session for both parties</p>
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ color: "rgba(255,255,255,0.5)", fontSize: 11, fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "0.05em", display: "block", marginBottom: 8 }}>
                Violation Type
              </label>
              <select value={violationType} onChange={e => setViolationType(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", borderRadius: 9, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "white", fontSize: 13, outline: "none" }}>
                <option value="contact_sharing">Sharing personal contact info (phone/email/social)</option>
                <option value="outside_payment">Arranging payment outside LinguaMarket</option>
                <option value="harassment">Harassment or abusive behaviour</option>
                <option value="recording">Unauthorised recording</option>
                <option value="other">Other violation</option>
              </select>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ color: "rgba(255,255,255,0.5)", fontSize: 11, fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "0.05em", display: "block", marginBottom: 8 }}>
                Description (optional)
              </label>
              <textarea value={violationDesc} onChange={e => setViolationDesc(e.target.value)}
                placeholder="Briefly describe what happened…" rows={3}
                style={{ width: "100%", padding: "10px 12px", borderRadius: 9, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "white", fontSize: 13, resize: "none" as const, outline: "none", boxSizing: "border-box" as const }} />
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setShowReport(false)}
                style={{ flex: 1, padding: "11px", borderRadius: 9, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)", fontSize: 13, cursor: "pointer" }}>
                Cancel
              </button>
              <button onClick={() => reportMut.mutate({ sessionId, violationType: violationType as any, description: violationDesc })}
                disabled={reportMut.isPending}
                style={{ flex: 2, padding: "11px", borderRadius: 9, background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171", fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                {reportMut.isPending ? <Loader2 style={{ width: 14, height: 14 }} className="animate-spin" /> : <Flag style={{ width: 14, height: 14 }} />}
                Submit & End Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Embedded Call */}
      {inCall && callUrl && (
        <div style={{ position: "fixed", inset: 0, background: "#000", zIndex: 1000, display: "flex", flexDirection: "column" }}>
          {/* Top bar */}
          <div style={{ padding: "10px 16px", background: "rgba(0,0,0,0.9)", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <img src="/favicon.svg" alt="LinguaMarket" style={{ width: 24, height: 24, borderRadius: 6 }} />
              <span style={{ color: "white", fontWeight: 700, fontSize: 14 }}>LinguaMarket · Live Session</span>
              <span style={{ background: "rgba(34,197,94,0.15)", color: "#22c55e", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>● LIVE</span>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 8, padding: "4px 12px" }}>
                <p style={{ color: "#f87171", fontSize: 11, fontWeight: 600, margin: 0 }}>No contact sharing • Platform monitored</p>
              </div>
              <button onClick={() => setShowReport(true)}
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 9, background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)", color: "#f59e0b", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                <Flag style={{ width: 13, height: 13 }} /> Report
              </button>
              <button onClick={() => { setInCall(false); setCallUrl(""); setAgreed(false); }}
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 9, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                <Phone style={{ width: 14, height: 14 }} /> End Call
              </button>
            </div>
          </div>
          {/* Daily.co iframe */}
          <iframe
            src={callUrl}
            allow="camera; microphone; fullscreen; display-capture; autoplay"
            style={{ flex: 1, border: "none", width: "100%", height: "100%" }}
            title="LinguaMarket Session Call"
          />
        </div>
      )}
    </>
  );
}
