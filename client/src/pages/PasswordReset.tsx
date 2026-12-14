import SEO from "@/components/SEO";
import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, Loader2, CheckCircle, Eye, EyeOff } from "lucide-react";

// ── Forgot Password ──────────────────────────────────────────
export function ForgotPassword() {
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const mutation = trpc.passwordReset.request.useMutation({
    onSuccess: () => setSent(true),
    onError: (e) => setError(e.message),
  });

  return (
    <Page>
      <button onClick={() => navigate("/login")} className="flex items-center gap-2 text-sm text-gray-400 hover:text-gray-600 mb-8 transition">
        <ArrowLeft className="w-4 h-4" /> Back to Sign In
      </button>

      {sent ? (
        <div className="text-center">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "#dcfce7" }}>
            <CheckCircle className="w-8 h-8" style={{ color: "#16a34a" }} />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Check your email</h2>
          <p className="text-gray-500 text-sm">If an account exists for <strong>{email}</strong>, we've sent a password reset link. It expires in 1 hour.</p>
        </div>
      ) : (
        <>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Forgot password?</h1>
          <p className="text-gray-400 text-sm mb-7">Enter your email and we'll send a reset link</p>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1.5">Email address</label>
              <input type="email" placeholder="you@example.com" value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => e.key === "Enter" && mutation.mutate({ email })}
                className="w-full px-4 py-3 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition" />
            </div>
            {error && <div className="px-4 py-3 rounded-xl text-sm text-red-600 bg-red-50">{error}</div>}
            <button onClick={() => { setError(""); mutation.mutate({ email }); }}
              disabled={!email || mutation.isPending}
              className="w-full py-3 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Send Reset Link
            </button>
          </div>
        </>
      )}
    </Page>
  );
}

// ── Reset Password ────────────────────────────────────────────
export function ResetPassword() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const token = params.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const mutation = trpc.passwordReset.reset.useMutation({
    onSuccess: () => setDone(true),
    onError: (e) => setError(e.message),
  });

  const handleSubmit = () => {
    setError("");
    if (password !== confirm) { setError("Passwords don't match"); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters"); return; }
    mutation.mutate({ token, newPassword: password });
  };

  if (!token) return (
    <Page>
      <div className="text-center">
        <p className="text-red-500 font-semibold">Invalid reset link.</p>
        <button onClick={() => navigate("/forgot-password")} className="mt-4 text-indigo-500 text-sm">Request a new one →</button>
      </div>
    </Page>
  );

  return (
    <Page>
      {done ? (
        <div className="text-center">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "#dcfce7" }}>
            <CheckCircle className="w-8 h-8" style={{ color: "#16a34a" }} />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Password Updated!</h2>
          <p className="text-gray-500 text-sm mb-6">Your password has been changed successfully.</p>
          <button onClick={() => navigate("/login")}
            className="px-6 py-2.5 rounded-xl font-semibold text-sm text-white"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            Sign In →
          </button>
        </div>
      ) : (
        <>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Set new password</h1>
          <p className="text-gray-400 text-sm mb-7">Choose a strong password for your account</p>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1.5">New password</label>
              <div className="relative">
                <input type={showPw ? "text" : "password"} placeholder="At least 6 characters"
                  value={password} onChange={e => setPassword(e.target.value)}
                  className="w-full px-4 py-3 pr-11 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition" />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1.5">Confirm password</label>
              <input type="password" placeholder="Repeat password" value={confirm}
                onChange={e => setConfirm(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleSubmit()}
                className="w-full px-4 py-3 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition" />
            </div>
            {error && <div className="px-4 py-3 rounded-xl text-sm text-red-600 bg-red-50">{error}</div>}
            <button onClick={handleSubmit} disabled={mutation.isPending}
              className="w-full py-3 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Update Password
            </button>
          </div>
        </>
      )}
    </Page>
  );
}

// ── Shared layout ─────────────────────────────────────────────
function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4"
      style={{ background: "#f8f9fc", fontFamily: "'DM Sans', sans-serif" }}>
      <SEO noindex />
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center mb-8">
          <img src="/logo-horizontal.svg" alt="LinguaMarket" style={{ height: 44 }} />
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
