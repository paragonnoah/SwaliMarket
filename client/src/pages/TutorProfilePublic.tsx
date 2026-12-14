import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { useParams, useLocation } from "wouter";
import { CheckCircle, Star, Clock, Globe, ArrowLeft, BookOpen, Calendar, FileText, Download } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import LearnerNav from "@/components/LearnerNav";
import { useEffect } from "react";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];


export default function TutorProfilePublic() {
  const { id } = useParams<{ id: string }>();
  const tutorId = parseInt(id || "0");
  const [, navigate] = useLocation();
  const { isAuthenticated, user } = useAuth();

  const getTutorQuery = trpc.tutors.getById.useQuery({ tutorId });
  const reviewsQuery = trpc.reviews.getForTutor.useQuery({ tutorId });
  const trackViewMutation = trpc.tutors.trackView.useMutation();

  useEffect(() => {
    if (isAuthenticated && user?.id !== tutorId) {
      trackViewMutation.mutate({ tutorId });
    }
  }, [tutorId, isAuthenticated]);
  const reviewData = reviewsQuery.data as any;
  const realReviews = reviewData?.reviews || [];
  const avgRating = reviewData?.average || 0;
  const reviewCount = reviewData?.count || 0;
  const tutor = getTutorQuery.data as any;
  const profile = tutor?.profile;
  const tutorName = tutor?.name ?? null;
  const availability = (tutor?.availability as any[]) || [];
  const activeAvailability = availability.filter((a: any) => a.isActive);
  const tutorRate = parseFloat(profile?.hourlyRate || "20");
  const hourlyRate = parseFloat((tutorRate * 1.20).toFixed(2));
  const isLearner = user?.userType === "learner";

  let languages: string[] = [];
  try {
    languages = profile?.languages ? JSON.parse(profile.languages) : [];
  } catch {
    languages = [];
  }

  const handleBook = () => {
    if (!isAuthenticated) {
      navigate("/");
      return;
    }
    navigate(`/book-session/${tutorId}`);
  };

  if (getTutorQuery.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#0a0f1e" }}>
        <div className="w-6 h-6 rounded-full border-2 border-blue-400 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(135deg, #0a0f1e 0%, #0d1b2a 100%)", fontFamily: "'DM Sans', sans-serif" }}>
      <SEO
        title={tutorName ? `${tutorName} — Language Tutor` : "Language Tutor"}
        description={profile?.bio ? profile.bio.slice(0, 155) : `Book a 1-on-1 session with ${tutorName || "this tutor"} on LinguaMarket. Verified native speaker starting at $${hourlyRate.toFixed(0)}/hr.`}
        canonical={`https://linguamarket.org/tutor/${tutorId}`}
        type="profile"
        image={profile?.avatarUrl || "https://linguamarket.org/og-image.png"}
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "Person",
            name: tutorName || "Verified language tutor",
            description: profile?.bio || `Verified language tutor offering live 1-on-1 lessons on LinguaMarket.`,
            image: profile?.avatarUrl || undefined,
            url: `https://linguamarket.org/tutor/${tutorId}`,
            knowsLanguage: languages,
            hasOccupation: { "@type": "Occupation", name: "Online language tutor" },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: "https://linguamarket.org/" },
              { "@type": "ListItem", position: 2, name: "Language tutors", item: "https://linguamarket.org/tutors" },
              { "@type": "ListItem", position: 3, name: tutorName || "Tutor profile", item: `https://linguamarket.org/tutor/${tutorId}` },
            ],
          },
        ]}
      />
      <LearnerNav />
      {/* Back breadcrumb */}
      <div className="px-6 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <button onClick={() => navigate("/tutors")} className="flex items-center gap-1.5 text-sm transition-colors" style={{ color: "rgba(255,255,255,0.4)" }}>
          <ArrowLeft className="w-4 h-4" /> Back to tutors
        </button>
      </div>

      <div className="container max-w-4xl py-8 px-4">
        <div className="grid md:grid-cols-3 gap-6">
          {/* Left: Profile card */}
          <div className="md:col-span-1 space-y-4">
            {/* Main Card */}
            <div className="rounded-2xl p-6 text-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-3xl font-bold mx-auto mb-4" style={{ background: "linear-gradient(135deg, rgba(59,130,246,0.3), rgba(99,102,241,0.2))", color: "#60a5fa" }}>
                {tutorName?.charAt(0).toUpperCase() || "T"}
              </div>
              <h1 className="text-white font-bold text-xl">{tutorName || "Language Tutor"}</h1>
              <p className="text-white/40 text-sm mt-1">Verified Language Expert</p>

              <div className="flex items-center justify-center gap-1 mt-3">
                {[1,2,3,4,5].map((i) => (
                  <Star key={i} className="w-4 h-4" fill={i <= 5 ? "#f59e0b" : "transparent"} style={{ color: "#f59e0b" }} />
                ))}
                <span className="text-white/50 text-xs ml-1">({avgRating > 0 ? avgRating.toFixed(1) : "New"})</span>
              </div>

              {profile?.isVerified && (
                <div className="flex items-center justify-center gap-1 mt-3 text-xs px-3 py-1.5 rounded-full mx-auto w-fit" style={{ background: "rgba(34,197,94,0.15)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)" }}>
                  <CheckCircle className="w-3 h-3" /> Verified Tutor
                </div>
              )}

              <div className="mt-4 pt-4 border-t border-white/10">
                <p className="text-white text-2xl font-bold">${hourlyRate.toFixed(0)}/hr</p>
                <p className="text-white/30 text-xs">USD per hour</p>
              </div>
            </div>

            {/* Stats */}
            <div className="rounded-2xl p-5 space-y-3" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <div className="flex items-center justify-between text-sm">
                <span className="text-white/40 flex items-center gap-2"><BookOpen className="w-3.5 h-3.5" /> Experience</span>
                <span className="text-white">{profile?.yearsOfExperience || 0} years</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-white/40 flex items-center gap-2"><Globe className="w-3.5 h-3.5" /> Languages</span>
                <span className="text-white">{languages.slice(0, 2).join(", ")}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-white/40 flex items-center gap-2"><Clock className="w-3.5 h-3.5" /> Response</span>
                <span className="text-white">Within 1 hour</span>
              </div>
            </div>

            {/* Book CTA — only for learners */}
            {isLearner && (
              <Button onClick={handleBook} className="w-full py-4 text-base font-semibold" style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none" }}>
                <Calendar className="mr-2 w-4 h-4" /> Book a Session
              </Button>
            )}
            {user?.userType === "tutor" && (
              <Button onClick={() => navigate("/tutor/dashboard")} variant="outline" className="w-full py-4 text-base font-semibold text-white border-white/20 hover:bg-white/10">
                Go to Dashboard
              </Button>
            )}
            {!isAuthenticated && (
              <Button onClick={() => navigate("/")} className="w-full py-4 text-base font-semibold" style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none" }}>
                <Calendar className="mr-2 w-4 h-4" /> Sign in to Book
              </Button>
            )}
          </div>

          {/* Right: Details */}
          <div className="md:col-span-2 space-y-5">
            {/* Bio */}
            <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <h2 className="text-white font-semibold mb-3">About</h2>
              <p className="text-white/50 text-sm leading-relaxed">
                {profile?.bio || "Experienced language tutor with a passion for teaching. My lessons are tailored to your learning style and goals — from beginner phrases to advanced fluency."}
              </p>
            </div>

            {/* Languages / Specializations */}
            <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <h2 className="text-white font-semibold mb-3">Languages & Specializations</h2>
              <div className="flex flex-wrap gap-2">
                {languages.map((lang) => (
                  <Badge key={lang} className="text-xs rounded-lg" style={{ background: "rgba(59,130,246,0.15)", color: "#60a5fa", border: "1px solid rgba(59,130,246,0.25)" }}>
                    {lang}
                  </Badge>
                ))}
                {["Conversational", "Grammar", "Culture", "Business Language"].map((tag) => (
                  <Badge key={tag} className="text-xs rounded-lg" style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.1)" }}>
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Availability */}
            <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <h2 className="text-white font-semibold mb-4">Weekly Availability</h2>
              {activeAvailability.length === 0 ? (
                <p className="text-white/30 text-sm">This tutor hasn't set their availability yet. Book a session and they'll confirm a time.</p>
              ) : (
                <div className="space-y-1">
                  {activeAvailability
                    .slice()
                    .sort((a: any, b: any) => a.dayOfWeek - b.dayOfWeek)
                    .map((slot: any) => (
                      <div key={slot.id} className="flex items-center justify-between py-2.5 border-b border-white/5 last:border-0">
                        <span className="text-white/70 text-sm font-medium">{DAYS[slot.dayOfWeek]}</span>
                        <span className="text-white text-sm">{slot.startTime} – {slot.endTime}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* CV / Resume */}
            <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <h2 className="text-white font-semibold mb-3">CV / Resume</h2>
              {profile?.cvUrl ? (
                <a href={profile.cvUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-3 p-4 rounded-xl transition-colors"
                  style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", textDecoration: "none" }}
                  onMouseEnter={e => (e.currentTarget.style.background = "rgba(59,130,246,0.14)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "rgba(59,130,246,0.08)")}>
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "rgba(59,130,246,0.15)" }}>
                    <FileText className="w-4 h-4" style={{ color: "#60a5fa" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-semibold">View / Download CV</p>
                    <p className="text-white/35 text-xs mt-0.5 truncate">{profile.cvUrl.split("/").pop()?.replace(/^\d+_/, "")}</p>
                  </div>
                  <Download className="w-4 h-4 flex-shrink-0" style={{ color: "#60a5fa" }} />
                </a>
              ) : (
                <p className="text-white/30 text-sm">This tutor hasn't uploaded a CV yet.</p>
              )}
            </div>

            {/* Reviews */}
            <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-white font-semibold">Reviews</h2>
                <div className="flex items-center gap-1">
                  <Star className="w-4 h-4 fill-current" style={{ color: "#f59e0b" }} />
                  <span className="text-white font-bold text-sm">{avgRating > 0 ? avgRating.toFixed(1) : "New"}</span>
                  <span className="text-white/30 text-sm">({reviewCount})</span>
                </div>
              </div>
              <div className="space-y-4">
                {realReviews.length === 0 ? (<p className="text-white/30 text-sm">No reviews yet</p>) : realReviews.map((review: any, idx: number) => (
                  <div key={idx} className="pb-4 border-b border-white/5 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "rgba(59,130,246,0.2)", color: "#60a5fa" }}>
                          {review.name.charAt(0)}
                        </div>
                        <span className="text-white text-sm font-medium">{review.learnerId ? `Learner #${review.learnerId}` : "Learner"}</span>
                      </div>
                      <span className="text-white/25 text-xs">{new Date(review.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="flex gap-0.5 mb-1.5">
                      {[1,2,3,4,5].map((i) => (<Star key={i} className="w-3 h-3" fill={i <= (review.rating||0) ? "#f59e0b" : "transparent"} style={{ color: "#f59e0b" }} />))}
                    </div>
                    <p className="text-white/50 text-sm">{review.comment || "No comment left."}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
