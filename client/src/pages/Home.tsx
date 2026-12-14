import { useState, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import SEO from "@/components/SEO";
import { ArrowRight, CheckCircle, Globe, Users, BookOpen, Award, Star, DollarSign, Shield, Clock, LogOut } from "lucide-react";
import { useLocation } from "wouter";

function useIsMobile() {
  const [m, setM] = useState(typeof window !== "undefined" && window.innerWidth < 768);
  useEffect(() => {
    const h = () => setM(window.innerWidth < 768);
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  }, []);
  return m;
}

export default function Home() {
  const { user, isAuthenticated, logout } = useAuth();
  const [, navigate] = useLocation();
  const isMobile = useIsMobile();

  if (isAuthenticated && user?.userType) {
    navigate(user.userType === "tutor" ? "/tutor/dashboard" : "/learner/dashboard");
    return null;
  }

  return (
    <div className="min-h-screen" style={{ background: "#f8f9fc", fontFamily: "'DM Sans', sans-serif" }}>
      <SEO
        title="Learn Any Language Online | 1-on-1 Tutors"
        description="Book 1-on-1 sessions with verified native speakers of Spanish, French, Mandarin, Arabic, Swahili, Hindi, Japanese, Portuguese and 100+ languages. Tutors earn $20/hr."
        canonical="https://linguamarket.org/"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "EducationalOrganization",
          name: "LinguaMarket",
          url: "https://linguamarket.org/",
          logo: "https://linguamarket.org/logo-horizontal.svg",
          description: "Online marketplace connecting language learners with verified tutors worldwide.",
          email: "support@linguamarket.org",
        }}
      />

      {/* ── NAV ── */}
      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="container flex items-center justify-between h-16 max-w-6xl mx-auto px-6">
          <img src="/logo-horizontal.svg" alt="LinguaMarket" style={{ height: 40 }} />
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {isAuthenticated ? (
              <>
                {!isMobile && <span style={{ fontSize: 13, color: "#6b7280" }}>Hi, {user?.name?.split(" ")[0] || "there"}</span>}
                {user?.userType && (
                  <button
                    onClick={() => navigate(user.userType === "tutor" ? "/tutor/dashboard" : "/learner/dashboard")}
                    style={{ fontSize: 13, fontWeight: 600, color: "white", padding: "7px 14px", borderRadius: 8, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}
                  >
                    Dashboard
                  </button>
                )}
                {!user?.userType && (
                  <button
                    onClick={() => navigate("/role-selection")}
                    style={{ fontSize: 13, fontWeight: 600, color: "white", padding: "7px 14px", borderRadius: 8, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}
                  >
                    {isMobile ? "Setup" : "Complete Setup"}
                  </button>
                )}
                <button
                  onClick={logout}
                  style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: "#9ca3af", background: "none", border: "none", cursor: "pointer", padding: "6px 8px", borderRadius: 6 }}
                >
                  <LogOut style={{ width: 16, height: 16 }} />
                  {!isMobile && "Sign Out"}
                </button>
              </>
            ) : (
              <>
                {!isMobile && <a href="/login" style={{ fontSize: 13, color: "#6b7280", textDecoration: "none" }}>Sign In</a>}
                <a href="/login" style={{ fontSize: 13, fontWeight: 600, color: "white", padding: "7px 16px", borderRadius: 8, textDecoration: "none", background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
                  Get Started
                </a>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section style={{ maxWidth: 1152, margin: "0 auto", padding: isMobile ? "44px 20px 36px" : "80px 24px 64px" }}>
        <div>

          {/* ── LEFT ── */}
          <div style={{ textAlign: isMobile ? "center" : "left" }}>

            {/* Badge */}
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 13px", borderRadius: 999, fontSize: 11, fontWeight: 600, color: "#4338ca", background: "#eef2ff", border: "1px solid #c7d2fe", marginBottom: 20 }}>
              <Star style={{ width: 11, height: 11 }} /> Trusted by 10,000+ learners & tutors
            </div>

            {/* H1 */}
            <h1 style={{ fontSize: isMobile ? 36 : 54, fontWeight: 800, color: "#0f172a", lineHeight: 1.1, letterSpacing: "-0.02em", marginBottom: 16 }}>
              Learn Any Language.<br />
              <span style={{ background: "linear-gradient(135deg, #6366f1 0%, #a855f7 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                Teach. Earn. Grow.
              </span>
            </h1>

            {/* Subtitle */}
            <p style={{ fontSize: isMobile ? 15 : 16, color: "#64748b", lineHeight: 1.7, marginBottom: 20, maxWidth: 400, margin: isMobile ? "0 auto 20px" : "0 0 20px" }}>
              1-on-1 sessions with verified native speakers.<br />
              100+ languages · Flexible hours · From $20/hr
            </p>

            {/* Language pills — above CTA buttons */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 22, justifyContent: isMobile ? "center" : "flex-start" }}>
              {[
                { code: "es", name: "Spanish" }, { code: "fr", name: "French" },
                { code: "cn", name: "Mandarin" }, { code: "sa", name: "Arabic" },
                { code: "jp", name: "Japanese" }, { code: "in", name: "Hindi" },
                { code: "pt", name: "Portuguese" }, { code: "kr", name: "Korean" },
                { code: "de", name: "German" }, { code: "ke", name: "Swahili" },
                { code: "ng", name: "Yoruba" }, { code: "it", name: "Italian" },
                { code: "ru", name: "Russian" },
              ].map(l => (
                <span key={l.name} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "white", border: "1px solid #e2e8f0", color: "#475569", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
                  <img src={`https://flagcdn.com/20x15/${l.code}.png`} alt="" style={{ width: 16, height: 11, borderRadius: 2, objectFit: "cover", flexShrink: 0 }} />
                  {l.name}
                </span>
              ))}
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "white", border: "1px solid #e2e8f0", color: "#475569", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
                <Globe style={{ width: 12, height: 12, color: "#6366f1" }} /> 100+ more
              </span>
            </div>

            {/* CTA buttons */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 36, justifyContent: isMobile ? "center" : "flex-start" }}>
              <a href="/login" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "13px 22px", borderRadius: 12, fontWeight: 600, fontSize: 14, color: "white", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", textDecoration: "none", boxShadow: "0 6px 20px rgba(99,102,241,0.35)" }}>
                <BookOpen style={{ width: 16, height: 16 }} /> Start Learning
              </a>
              <a href="/login" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "13px 22px", borderRadius: 12, fontWeight: 600, fontSize: 14, color: "white", background: "linear-gradient(135deg, #16a34a, #15803d)", textDecoration: "none", boxShadow: "0 6px 20px rgba(22,163,74,0.28)" }}>
                <Award style={{ width: 16, height: 16 }} /> Teach &amp; Earn $20/hr
              </a>
            </div>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4,1fr)", gap: isMobile ? "14px 10px" : "8px 20px", borderTop: "1px solid #e2e8f0", paddingTop: 24 }}>
              {[
                { value: "$20/hr", label: "Tutor rate" },
                { value: "100+",  label: "Languages"  },
                { value: "Regional", label: "Pro activation fee"},
                { value: "100%",  label: "ID verified" },
              ].map(s => (
                <div key={s.label} style={{ textAlign: isMobile ? "center" : "left" }}>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "#0f172a" }}>{s.value}</div>
                  <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 3, fontWeight: 500 }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </section>

      {/* ── TWO CTA CARDS ── */}
      <section className="container max-w-6xl mx-auto px-6 pb-16">
        <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          {/* LEARNER CARD */}
          <div className="rounded-2xl p-8 text-left bg-white border border-gray-100 shadow-sm hover:shadow-md transition-all">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-5" style={{ background: "#e0e7ff" }}>
              <BookOpen className="w-6 h-6" style={{ color: "#6366f1" }} />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">I want to Learn</h2>
            <p className="text-gray-500 text-sm mb-5">Access native speakers in 100+ languages — Spanish, French, Mandarin, Arabic, Swahili, Japanese and many more. Pay securely via PesaPal.</p>
            <ul className="space-y-2 text-sm text-gray-500 mb-6">
              {["Browse verified native speakers", "Any language in the world", "Book sessions in minutes", "Secure PesaPal payments"].map(t => (
                <li key={t} className="flex items-center gap-2"><CheckCircle className="w-4 h-4 flex-shrink-0" style={{ color: "#6366f1" }} />{t}</li>
              ))}
            </ul>
            <a href="/login" className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-semibold text-sm text-white transition hover:opacity-90" style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              Start Learning <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          {/* TUTOR CARD */}
          <div className="rounded-2xl p-8 text-left bg-white border border-gray-100 shadow-sm hover:shadow-md transition-all">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-5" style={{ background: "#dcfce7" }}>
              <Award className="w-6 h-6" style={{ color: "#16a34a" }} />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">I want to Teach</h2>
            <p className="text-gray-500 text-sm mb-5">Share your language skills and earn <strong className="text-gray-800">$20/hr</strong>. Earnings go to your wallet. One-time Pro activation fee varies by registration country.</p>
            <ul className="space-y-2 text-sm text-gray-500 mb-6">
              {["Earn $20 per hour guaranteed", "Set your own schedule", "Earnings paid to your wallet", "Country-based one-time Pro activation fee"].map(t => (
                <li key={t} className="flex items-center gap-2"><CheckCircle className="w-4 h-4 flex-shrink-0" style={{ color: "#16a34a" }} />{t}</li>
              ))}
            </ul>
            <a href="/login" className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-semibold text-sm text-white transition hover:opacity-90" style={{ background: "linear-gradient(135deg, #16a34a, #15803d)" }}>
              Start Teaching <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section id="how-it-works" className="py-20 bg-white border-y border-gray-100">
        <div className="container max-w-6xl mx-auto px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">How It Works</h2>
            <p className="text-gray-500 max-w-xl mx-auto">Simple steps to get started — whether you're learning or teaching</p>
          </div>

          <div className="grid md:grid-cols-2 gap-12">
            {/* FOR LEARNERS */}
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#e0e7ff" }}>
                  <BookOpen className="w-4 h-4" style={{ color: "#6366f1" }} />
                </div>
                <h3 className="text-lg font-bold text-gray-900">For Learners</h3>
              </div>
              <div className="space-y-4">
                {[
                  { n: "1", title: "Create account & complete profile", desc: "Sign up, add your personal info, choose your country and target language" },
                  { n: "2", title: "Verify your identity", desc: "Upload a government ID so tutors know you're genuine" },
                  { n: "3", title: "Browse & book tutors", desc: "Filter by Spanish, French, Mandarin, Arabic, Swahili or any language. Browse native speakers and book a slot." },
                  { n: "4", title: "Pay & learn", desc: "Pay securely via PesaPal. Join your session via Zoom or Google Meet." },
                ].map(s => (
                  <div key={s.n} className="flex gap-4 p-4 rounded-xl bg-gray-50">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 text-white" style={{ background: "#6366f1" }}>{s.n}</div>
                    <div>
                      <p className="text-sm font-semibold text-gray-800">{s.title}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* FOR TUTORS */}
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#dcfce7" }}>
                  <Award className="w-4 h-4" style={{ color: "#16a34a" }} />
                </div>
                <h3 className="text-lg font-bold text-gray-900">For Tutors</h3>
              </div>
              <div className="space-y-4">
                {[
                  { n: "1", title: "Create account & complete profile", desc: "Sign up, add personal info, set your languages and teaching qualifications" },
              { n: "2", title: "Pay your Pro activation fee", desc: "One-time fee based on your registration country, paid securely via PesaPal" },
                  { n: "3", title: "Verify your identity", desc: "Upload National ID/Passport + selfie. Review might take up to 72 hours" },
                  { n: "4", title: "Go live & earn $20/hr", desc: "Set availability, accept bookings, earn $20/hr credited to your wallet" },
                ].map(s => (
                  <div key={s.n} className="flex gap-4 p-4 rounded-xl bg-gray-50">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 text-white" style={{ background: "#16a34a" }}>{s.n}</div>
                    <div>
                      <p className="text-sm font-semibold text-gray-800">{s.title}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section className="py-20 container max-w-6xl mx-auto px-6">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold text-gray-900 mb-3">Why LinguaMarket</h2>
          <p className="text-gray-500 max-w-xl mx-auto">Built for safety, quality, and real earnings</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: Shield, color: "#6366f1", bg: "#e0e7ff", title: "Verified on both sides", desc: "Every tutor and learner submits government ID. Admin reviews all documents before anyone can book or teach." },
            { icon: DollarSign, color: "#16a34a", bg: "#dcfce7", title: "Tutors earn $20/hr", desc: "Fixed $20/hr rate credited to your earnings wallet after each session. Withdraw on your own schedule." },
            { icon: Globe, color: "#0ea5e9", bg: "#e0f2fe", title: "Any language in the world", desc: "Spanish, French, Mandarin, Arabic, Japanese, Hindi, Portuguese, Korean — plus Swahili, Yoruba and 90+ more. Tutors teach what they speak." },
            { icon: CheckCircle, color: "#f59e0b", bg: "#fef3c7", title: "Transparent fees", desc: "One-time Pro activation fee based on your registration country. Learners pay per session via PesaPal. No hidden charges, ever." },
            { icon: Clock, color: "#8b5cf6", bg: "#ede9fe", title: "Flexible scheduling", desc: "Tutors set their own weekly availability. Learners book any open slot. Sessions in any timezone." },
            { icon: Users, color: "#ec4899", bg: "#fce7f3", title: "Dedicated support", desc: "Admin dashboard monitors every verification, session, and payment. Issues resolved within hours." },
          ].map(f => (
            <div key={f.title} className="p-6 rounded-2xl bg-white border border-gray-100 shadow-sm">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ background: f.bg }}>
                <f.icon className="w-5 h-5" style={{ color: f.color }} />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">{f.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── VERIFICATION SECTION ── */}
      <section className="py-16 bg-gray-900">
        <div className="container max-w-4xl mx-auto px-6 text-center">
          <Shield className="w-10 h-10 text-indigo-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-3">Identity Verified Platform</h2>
          <p className="text-gray-400 mb-8 max-w-2xl mx-auto">
            Every user — tutor or learner — goes through identity verification before participating.
            Tutors submit National ID or Passport + selfie. Learners submit government-issued ID.
            Our admin team reviews all documents manually. This might take up to 72 hours.
          </p>
          <div className="grid md:grid-cols-3 gap-4 text-left">
            {[
              { step: "Submit", desc: "Upload your government ID document securely" },
              { step: "Review", desc: "Admin manually verifies your identity; this might take up to 72 hours" },
              { step: "Verified", desc: "Badge appears on your profile — you can now book or teach" },
            ].map(v => (
              <div key={v.step} className="p-4 rounded-xl" style={{ background: "rgba(255,255,255,0.06)" }}>
                <p className="text-white font-semibold text-sm mb-1">{v.step}</p>
                <p className="text-gray-400 text-xs">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section className="py-20 container max-w-4xl mx-auto px-6 text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-4">Ready to get started?</h2>
        <p className="text-gray-500 mb-8">Join thousands already learning and earning on LinguaMarket</p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <a href="/login" className="flex items-center justify-center gap-2 px-8 py-3 rounded-xl font-semibold text-sm text-white transition hover:opacity-90" style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <BookOpen className="w-4 h-4" /> Start Learning
          </a>
          <a href="/login" className="flex items-center justify-center gap-2 px-8 py-3 rounded-xl font-semibold text-sm text-white transition hover:opacity-90" style={{ background: "linear-gradient(135deg, #16a34a, #15803d)" }}>
            <Award className="w-4 h-4" /> Start Teaching — Earn $20/hr
          </a>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="bg-gray-900 border-t border-gray-800 py-12">
        <div className="container max-w-6xl mx-auto px-6">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <img src="/favicon.svg" alt="LinguaMarket" style={{ width: 24, height: 24, borderRadius: 5 }} />
                <span className="text-white font-bold">LinguaMarket</span>
              </div>
              <p className="text-gray-400 text-xs leading-relaxed">Connecting learners with expert language tutors worldwide.</p>
            </div>
            <div>
              <h4 className="text-white text-sm font-semibold mb-3">For Learners</h4>
              <ul className="space-y-2 text-xs text-gray-400">
                <li><a href="/tutors" className="hover:text-white transition">Browse Tutors</a></li>
                <li><a href="/learn/english" className="hover:text-white transition">Learn English</a></li>
                <li><a href="/learn/spanish" className="hover:text-white transition">Learn Spanish</a></li>
                <li><a href="/learn/swahili" className="hover:text-white transition">Learn Swahili</a></li>
                <li><a href="#how-it-works" className="hover:text-white transition">How It Works</a></li>
                <li><a href="/login" className="hover:text-white transition">Sign Up</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white text-sm font-semibold mb-3">For Tutors</h4>
              <ul className="space-y-2 text-xs text-gray-400">
                <li><a href="/login" className="hover:text-white transition">Become a Tutor</a></li>
                <li><a href="/support" className="hover:text-white transition">Earn $20/hr</a></li>
                <li><a href="/support" className="hover:text-white transition">Refer & Earn</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white text-sm font-semibold mb-3">Company</h4>
              <ul className="space-y-2 text-xs text-gray-400">
                <li><a href="/support" className="hover:text-white transition">Help & Support</a></li>
                <li><a href="/privacy" className="hover:text-white transition">Privacy Policy</a></li>
                <li><a href="/terms" className="hover:text-white transition">Terms of Service</a></li>
                <li><a href="mailto:support@linguamarket.org" className="hover:text-white transition">support@linguamarket.org</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 pt-6 text-center text-xs text-gray-500">
            © 2026 LinguaMarket. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
