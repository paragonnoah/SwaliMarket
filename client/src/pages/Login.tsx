import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import SEO from "@/components/SEO";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { PRIVACY_POLICY_VERSION, TERMS_VERSION } from "@shared/legalVersions";

type Mode = "login" | "register";

function friendlyAuthError(message: string): string {
  try {
    const issues = JSON.parse(message);
    if (Array.isArray(issues) && issues[0]?.message) {
      const field = issues[0]?.path?.[0];
      if (field === "email") return "Enter a valid email address, for example you@example.com.";
      if (field === "password") return "Password must be at least 6 characters.";
      if (field === "name") return "Enter your full name.";
      return String(issues[0].message);
    }
  } catch { /* The server returned a normal user-facing message. */ }
  return message || "Something went wrong. Please try again.";
}

function getDashboard(userType?: string | null, role?: string | null): string {
  if (role === "admin") return "/admin";
  if (userType === "tutor") return "/tutor/dashboard";
  if (userType === "learner") return "/learner/dashboard";
  return "/role-selection";
}

export default function Login() {
  const [, navigate] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");

  // Already logged in → go straight to dashboard
  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getDashboard(user.userType, (user as any).role));
    }
  }, [isAuthenticated, user]);

  const utils = trpc.useUtils();

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: async (data) => {
      await utils.auth.me.invalidate();
      navigate(getDashboard((data.user as any).userType, (data.user as any).role));
    },
    onError: (e) => setError(friendlyAuthError(e.message)),
  });

  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: async (data) => {
      await utils.auth.me.invalidate();
      // New registrations always go to role selection (no userType yet)
      navigate("/role-selection");
    },
    onError: (e) => setError(friendlyAuthError(e.message)),
  });

  const handleSubmit = () => {
    setError("");
    const normalizedEmail = email.trim().toLowerCase();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail);
    if (mode === "login") {
      if (!email || !password) { setError("Enter your email and password"); return; }
      if (!validEmail) { setError("Enter a valid email address, for example you@example.com."); return; }
      loginMutation.mutate({ email: normalizedEmail, password });
    } else {
      if (!name || !email || !password || !confirmPassword) { setError("All fields are required"); return; }
      if (!validEmail) { setError("Enter a valid email address, for example you@example.com."); return; }
      if (password.length < 6) { setError("Password must be at least 6 characters"); return; }
      if (password !== confirmPassword) { setError("Passwords do not match"); return; }
      if (!acceptTerms || !acceptPrivacy) { setError("Please accept the Terms and Conditions and Privacy Policy to create an account."); return; }
      const referralCode = new URLSearchParams(window.location.search).get("ref") || undefined;
      registerMutation.mutate({ email: normalizedEmail, password, name: name.trim(), acceptTerms, acceptPrivacy, referralCode });
    }
  };

  const loading = loginMutation.isPending || registerMutation.isPending;

  return (
    <div className="min-h-screen flex items-center justify-center p-4"
      style={{ background: "#f8f9fc", fontFamily: "'DM Sans', sans-serif" }}>
      <SEO title="Sign In or Register" description="Sign in to LinguaMarket or create a free account to start learning or teaching languages online." canonical="https://linguamarket.org/login" />
      <div className="w-full max-w-md">

        {/* Logo */}
        <div className="flex items-center justify-center mb-8">
          <img src="/logo-horizontal.svg" alt="LinguaMarket" style={{ height: 44 }} />
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="text-gray-400 text-sm mb-7">
            {mode === "login" ? "Sign in to continue to LinguaMarket" : "Start learning or teaching today"}
          </p>

          {/* Tab toggle */}
          <div className="flex rounded-xl p-1 mb-6" style={{ background: "#f3f4f6" }}>
            {(["login", "register"] as Mode[]).map(m => (
              <button key={m} onClick={() => { setMode(m); setError(""); if (m === "register") { setAcceptTerms(false); setAcceptPrivacy(false); } }}
                className="flex-1 py-2 text-sm font-semibold rounded-lg transition-all"
                style={{
                  background: mode === m ? "white" : "transparent",
                  color: mode === m ? "#6366f1" : "#9ca3af",
                  boxShadow: mode === m ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
                }}>
                {m === "login" ? "Sign In" : "Register"}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1.5">Full name</label>
                <input type="text" placeholder="John Doe" value={name}
                  onChange={e => setName(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleSubmit()}
                  className="w-full px-4 py-3 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 transition" />
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1.5">Email address</label>
              <input type="email" placeholder="you@example.com" value={email}
                onChange={e => { setEmail(e.target.value); if (error) setError(""); }}
                autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false}
                aria-invalid={Boolean(error && error.toLowerCase().includes("email"))}
                onKeyDown={e => e.key === "Enter" && handleSubmit()}
                className="w-full px-4 py-3 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 transition" />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1.5">Password</label>
              <div className="relative">
                <input type={showPw ? "text" : "password"} placeholder={mode === "register" ? "At least 6 characters" : "Your password"}
                  value={password} onChange={e => setPassword(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleSubmit()}
                  className="w-full px-4 py-3 pr-11 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 transition" />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1.5">Confirm password</label>
                <div className="relative">
                  <input type={showPw ? "text" : "password"} placeholder="Enter your password again"
                    value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleSubmit()}
                    className="w-full px-4 py-3 pr-11 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 transition" />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    aria-label={showPw ? "Hide passwords" : "Show passwords"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === "register" && (
              <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
                <label className="flex items-start gap-3 cursor-pointer leading-5">
                  <input type="checkbox" checked={acceptTerms} onChange={e => setAcceptTerms(e.target.checked)} className="mt-1 h-4 w-4 accent-indigo-600" />
                  <span>I have read and agree to the <a href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">Terms and Conditions</a> (version {TERMS_VERSION}).</span>
                </label>
                <label className="flex items-start gap-3 cursor-pointer leading-5">
                  <input type="checkbox" checked={acceptPrivacy} onChange={e => setAcceptPrivacy(e.target.checked)} className="mt-1 h-4 w-4 accent-indigo-600" />
                  <span>I have read and acknowledge the <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">Privacy Policy</a> (version {PRIVACY_POLICY_VERSION}).</span>
                </label>
              </div>
            )}

            {error && (
              <div className="px-4 py-3 rounded-xl text-sm text-red-600 bg-red-50 border border-red-100">
                {error}
              </div>
            )}

            <button onClick={handleSubmit} disabled={loading}
              className="w-full py-3 rounded-xl font-semibold text-sm text-white transition hover:opacity-90 flex items-center justify-center gap-2 mt-2"
              style={{ background: loading ? "#a5b4fc" : "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </div>

          <div className="text-center mt-4">
            <a href="/forgot-password" className="text-xs text-indigo-400 hover:text-indigo-600 transition">Forgot your password?</a>
          </div>
          <p className="text-center text-xs text-gray-400 mt-3">
            {mode === "login" ? "Don't have an account? " : "Already have an account? "}
            <button onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}
              className="text-indigo-500 font-semibold hover:text-indigo-700">
              {mode === "login" ? "Register" : "Sign In"}
            </button>
          </p>
        </div>

        {mode === "login" && <p className="text-center text-xs text-gray-400 mt-4">By signing in, you confirm that you have an account governed by our <a href="/terms" className="underline">Terms and Conditions</a> and <a href="/privacy" className="underline">Privacy Policy</a>.</p>}
      </div>
    </div>
  );
}
