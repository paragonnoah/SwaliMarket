import { useState } from "react";
import { useLocation } from "wouter";
import SEO from "@/components/SEO";
import { ChevronDown, ChevronUp, Mail, MessageCircle, Globe, ArrowLeft, Search } from "lucide-react";

const FAQS = [
  {
    category: "Getting Started",
    items: [
      {
        q: "How do I sign up as a tutor?",
        a: "Click 'Get Started' → select 'I want to Teach' → fill in your profile. You'll pay a one-time Pro activation fee based on your registration country via PesaPal to activate your profile and become visible to learners.",
      },
      {
        q: "How do I sign up as a learner?",
        a: "Click 'Get Started' → select 'I want to Learn' → complete your profile. You can then browse verified tutors and book sessions immediately.",
      },
      {
        q: "Is LinguaMarket free to use?",
        a: "For learners, there are no signup fees — you only pay per session booked. Tutors pay a one-time Pro activation fee based on their registration country.",
      },
      {
        q: "What languages are available?",
        a: "We support 100+ languages including Swahili, Yoruba, Hausa, Zulu, Twi, Amharic, Kinyarwanda, Arabic, French, Mandarin, Somali, Wolof, Shona, and many more. Tutors teach what they natively speak.",
      },
    ],
  },
  {
    category: "Payments",
    items: [
      {
        q: "How do learners pay for sessions?",
        a: "Learners pay securely through PesaPal using supported card, mobile-money, or bank options. Payment is taken at the time of booking.",
      },
      {
        q: "How much does a session cost?",
        a: "Session prices depend on each tutor's hourly rate, which they set themselves. You can see the rate on every tutor's profile page before booking. Sessions can be 30 minutes, 1 hour, 1.5 hours, or 2 hours.",
      },
      {
        q: "How do tutors receive their earnings?",
        a: "Tutor earnings go into a wallet on their dashboard. Withdrawals are unlocked progressively through referral milestones — refer 2 people to unlock up to $100, refer 5 to unlock up to $300.",
      },
      {
        q: "What is the referral milestone system?",
        a: "To protect both tutors and the platform during early growth, withdrawals are unlocked in stages: refer 2 people → withdraw up to $100; refer 5 people → up to $300; refer 5 people + get verified → up to $500.",
      },
      {
        q: "Can I get a refund?",
        a: "Refunds are available if the tutor cancels or does not show up for a confirmed session. Please contact support within 24 hours of the scheduled session.",
      },
    ],
  },
  {
    category: "Sessions",
    items: [
      {
        q: "How do sessions work?",
        a: "After booking and payment, the tutor shares a meeting link (Google Meet, Zoom, etc.) in the dashboard. Sessions happen via video call at the scheduled time.",
      },
      {
        q: "What if my tutor doesn't show up?",
        a: "Contact us immediately via the live chat or email below. We will investigate and issue a full refund if the tutor failed to attend.",
      },
      {
        q: "Can I reschedule a session?",
        a: "Sessions can be cancelled up to 2 hours before the scheduled time. Contact support to reschedule — we'll work with your tutor to find a new slot.",
      },
      {
        q: "How do I leave a review?",
        a: "After a session is marked complete, you'll receive a prompt in your learner dashboard to leave a star rating and comment for your tutor.",
      },
    ],
  },
  {
    category: "Verification",
    items: [
      {
        q: "Why do tutors need to be verified?",
        a: "We verify tutors to ensure quality and trust. Tutors upload a national ID and selfie. The review might take up to 72 hours.",
      },
      {
        q: "Can I book an unverified tutor?",
        a: "No — only verified tutors appear as bookable on the platform. Tutors with 'Pending Review' status cannot accept bookings until approved.",
      },
      {
        q: "How long does verification take?",
        a: "Verification might take up to 72 hours. You'll receive a notification in your dashboard once your verification status is updated.",
      },
    ],
  },
  {
    category: "Technical",
    items: [
      {
        q: "I forgot my password — what do I do?",
        a: "Click 'Sign In' → 'Forgot password?' → enter your email. You'll receive a reset link valid for 1 hour.",
      },
      {
        q: "The site is not loading properly — what should I do?",
        a: "Try a hard refresh (Ctrl+Shift+R or Cmd+Shift+R). Clear your browser cache, or try a different browser. If the problem persists, contact support.",
      },
      {
        q: "My registration payment went through but my profile is still locked — what do I do?",
        a: "PesaPal payments usually reflect shortly after confirmation. Refresh your dashboard. If it is still locked after 5 minutes, contact support with your PesaPal reference number.",
      },
    ],
  },
];

export default function Support() {
  const [, navigate] = useLocation();
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");

  const toggle = (key: string) => setOpenItems(p => ({ ...p, [key]: !p[key] }));

  const filtered = FAQS.map(cat => ({
    ...cat,
    items: cat.items.filter(
      item =>
        !searchQuery ||
        item.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.a.toLowerCase().includes(searchQuery.toLowerCase())
    ),
  })).filter(cat => cat.items.length > 0);

  return (
    <div className="min-h-screen bg-white">
      <SEO
        title="Help & Support"
        description="Get help with LinguaMarket — FAQs, contact support, and answers about sessions, payments, and tutor registration."
        canonical="https://linguamarket.org/support"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.flatMap(category => category.items).map(item => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        }}
      />
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)" }} className="py-16 px-6 text-center">
        <button onClick={() => navigate("/")} className="flex items-center gap-2 text-white/50 hover:text-white text-sm mb-8 mx-auto transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to home
        </button>
        <h1 className="text-4xl font-extrabold text-white mb-3">Help & Support</h1>
        <p className="text-white/50 text-lg mb-8 max-w-xl mx-auto">
          Find answers to common questions, or chat with us live.
        </p>
        {/* Search */}
        <div className="max-w-lg mx-auto flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)" }}>
          <Search className="w-4 h-4 text-white/40 flex-shrink-0" />
          <input
            type="text"
            placeholder="Search questions…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="bg-transparent text-white placeholder-white/30 text-sm flex-1 outline-none"
          />
        </div>
      </div>

      <div className="container max-w-3xl mx-auto px-4 py-12">
        {/* Contact cards */}
        <div className="grid sm:grid-cols-2 gap-4 mb-12">
          <div className="rounded-2xl p-6 border border-indigo-100 bg-indigo-50 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center flex-shrink-0">
              <MessageCircle className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <p className="font-bold text-gray-900 mb-1">Live Chat</p>
              <p className="text-gray-500 text-sm mb-3">Chat with our support team in real-time. Usually replies in under 5 minutes.</p>
              <button
                onClick={() => { if ((window as any).Tawk_API) (window as any).Tawk_API.toggle(); }}
                className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 transition-colors"
              >
                Start chat →
              </button>
            </div>
          </div>
          <div className="rounded-2xl p-6 border border-gray-100 bg-gray-50 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0">
              <Mail className="w-5 h-5 text-gray-600" />
            </div>
            <div>
              <p className="font-bold text-gray-900 mb-1">Email Support</p>
              <p className="text-gray-500 text-sm mb-3">Send us an email — we respond within 24 hours on business days.</p>
              <a href="mailto:support@linguamarket.org" className="text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors">
                support@linguamarket.org →
              </a>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <h2 className="text-2xl font-extrabold text-gray-900 mb-8">Frequently Asked Questions</h2>

        {filtered.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            <p className="text-lg font-medium mb-2">No results found</p>
            <p className="text-sm">Try different keywords or <a href="mailto:support@linguamarket.org" className="text-indigo-500 underline">email us</a></p>
          </div>
        )}

        <div className="space-y-8">
          {filtered.map(cat => (
            <div key={cat.category}>
              <h3 className="text-xs font-bold uppercase tracking-widest text-indigo-500 mb-3">{cat.category}</h3>
              <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
                {cat.items.map((item, i) => {
                  const key = `${cat.category}-${i}`;
                  const open = !!openItems[key];
                  return (
                    <div key={key}>
                      <button
                        onClick={() => toggle(key)}
                        className="w-full text-left px-6 py-4 flex items-center justify-between gap-4 hover:bg-gray-50 transition-colors"
                      >
                        <span className="text-gray-900 font-medium text-sm">{item.q}</span>
                        {open
                          ? <ChevronUp className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          : <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />}
                      </button>
                      {open && (
                        <div className="px-6 pb-5 text-sm text-gray-500 leading-relaxed bg-gray-50/50">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom CTA */}
        <div className="mt-14 text-center rounded-2xl p-8" style={{ background: "linear-gradient(135deg, #f0f4ff, #faf5ff)" }}>
          <Globe className="w-8 h-8 text-indigo-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-gray-900 mb-2">Still need help?</h3>
          <p className="text-gray-500 text-sm mb-5">Our support team is online and ready to assist you.</p>
          <div className="flex gap-3 justify-center flex-wrap">
            <button
              onClick={() => { if ((window as any).Tawk_API) (window as any).Tawk_API.toggle(); }}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}
            >
              Open Live Chat
            </button>
            <a href="mailto:support@linguamarket.org"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 transition-colors">
              Email Us
            </a>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-gray-100 py-6 text-center text-xs text-gray-400">
        © 2026 LinguaMarket · <a href="/privacy" className="hover:text-gray-600">Privacy</a> · <a href="/terms" className="hover:text-gray-600">Terms</a>
      </div>
    </div>
  );
}
