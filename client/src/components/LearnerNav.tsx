import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { LayoutDashboard, BookOpen, HelpCircle, Home, Menu, X, LogIn, LogOut } from "lucide-react";

const NAV_LINKS = [
  { href: "/tutors", label: "Browse Tutors", icon: BookOpen },
  { href: "/support", label: "Support", icon: HelpCircle },
];

export default function LearnerNav() {
  const [location, navigate] = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const isLearner = user?.userType === "learner";
  const isTutor = user?.userType === "tutor";

  return (
    <>
      <nav
        className="sticky top-0 z-50 backdrop-blur-xl border-b"
        style={{ background: "rgba(10,15,30,0.92)", borderColor: "rgba(255,255,255,0.08)" }}
      >
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          {/* Logo */}
          <button onClick={() => navigate("/")} className="flex-shrink-0">
            <img src="/logo-horizontal.svg" alt="LinguaMarket" style={{ height: 30, filter: "brightness(0) invert(1)" }} />
          </button>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(({ href, label, icon: Icon }) => (
              <button
                key={href}
                onClick={() => navigate(href)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                style={{
                  color: location === href ? "white" : "rgba(255,255,255,0.55)",
                  background: location === href ? "rgba(255,255,255,0.08)" : "transparent",
                }}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          {/* Right side */}
          <div className="hidden md:flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <span className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>
                  {user?.name?.split(" ")[0]}
                </span>
                {isLearner && (
                  <button
                    onClick={() => navigate("/learner/dashboard")}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90"
                    style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white" }}
                  >
                    <LayoutDashboard className="w-4 h-4" /> Dashboard
                  </button>
                )}
                {isTutor && (
                  <button
                    onClick={() => navigate("/tutor/dashboard")}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90"
                    style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white" }}
                  >
                    <LayoutDashboard className="w-4 h-4" /> Dashboard
                  </button>
                )}
                <button
                  onClick={logout}
                  className="flex items-center gap-1 text-sm px-2 py-2 rounded-lg transition-colors"
                  style={{ color: "rgba(255,255,255,0.35)" }}
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => navigate("/login")}
                  className="text-sm px-3 py-2 rounded-lg transition-colors"
                  style={{ color: "rgba(255,255,255,0.55)" }}
                >
                  Sign In
                </button>
                <button
                  onClick={() => navigate("/login")}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90"
                  style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white" }}
                >
                  <LogIn className="w-4 h-4" /> Get Started
                </button>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setOpen(o => !o)}
            className="md:hidden p-2 rounded-lg transition-colors"
            style={{ color: "rgba(255,255,255,0.7)" }}
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile dropdown */}
        {open && (
          <div
            className="md:hidden border-t pb-3"
            style={{ borderColor: "rgba(255,255,255,0.08)", background: "rgba(10,15,30,0.98)" }}
          >
            <div className="max-w-6xl mx-auto px-4 pt-3 space-y-1">
              <button
                onClick={() => { navigate("/"); setOpen(false); }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-colors text-left"
                style={{ color: "rgba(255,255,255,0.6)" }}
              >
                <Home className="w-4 h-4" /> Home
              </button>
              {NAV_LINKS.map(({ href, label, icon: Icon }) => (
                <button
                  key={href}
                  onClick={() => { navigate(href); setOpen(false); }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-colors text-left"
                  style={{
                    color: location === href ? "white" : "rgba(255,255,255,0.6)",
                    background: location === href ? "rgba(255,255,255,0.07)" : "transparent",
                  }}
                >
                  <Icon className="w-4 h-4" /> {label}
                </button>
              ))}

              <div className="border-t pt-3 mt-2" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                {isAuthenticated ? (
                  <>
                    <div className="px-3 pb-2 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
                      Signed in as {user?.name}
                    </div>
                    {isLearner && (
                      <button
                        onClick={() => { navigate("/learner/dashboard"); setOpen(false); }}
                        className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold mb-1 transition-opacity hover:opacity-90 text-left"
                        style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white" }}
                      >
                        <LayoutDashboard className="w-4 h-4" /> My Dashboard
                      </button>
                    )}
                    {isTutor && (
                      <button
                        onClick={() => { navigate("/tutor/dashboard"); setOpen(false); }}
                        className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold mb-1 transition-opacity hover:opacity-90 text-left"
                        style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white" }}
                      >
                        <LayoutDashboard className="w-4 h-4" /> My Dashboard
                      </button>
                    )}
                    <button
                      onClick={() => { logout(); setOpen(false); }}
                      className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-left"
                      style={{ color: "rgba(255,255,255,0.4)" }}
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => { navigate("/login"); setOpen(false); }}
                      className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium mb-1 text-left"
                      style={{ color: "rgba(255,255,255,0.6)" }}
                    >
                      <LogIn className="w-4 h-4" /> Sign In
                    </button>
                    <button
                      onClick={() => { navigate("/login"); setOpen(false); }}
                      className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold transition-opacity hover:opacity-90 text-left"
                      style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white" }}
                    >
                      <LogIn className="w-4 h-4" /> Get Started
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>
    </>
  );
}
