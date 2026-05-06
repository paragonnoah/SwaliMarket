import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { useParams, useLocation } from "wouter";
import { CheckCircle, Star, Clock, Globe, ArrowLeft, BookOpen, Calendar } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MOCK_REVIEWS = [
  { name: "Sarah M.", rating: 5, text: "Excellent teacher! Very patient and knowledgeable.", date: "2 weeks ago" },
  { name: "James K.", rating: 5, text: "My Swahili improved dramatically after just 4 sessions.", date: "1 month ago" },
  { name: "Aisha R.", rating: 4, text: "Great sessions. Very structured and engaging approach.", date: "1 month ago" },
];

export default function TutorProfilePublic() {
  const { id } = useParams<{ id: string }>();
  const tutorId = parseInt(id || "0");
  const [, navigate] = useLocation();
  const { isAuthenticated } = useAuth();

  const getTutorQuery = trpc.tutors.getById.useQuery({ tutorId });
  const tutor = getTutorQuery.data as any;
  const profile = tutor?.profile;
  const availability = (tutor?.availability as any[]) || [];
  const activeAvailability = availability.filter((a: any) => a.isActive);

  let languages: string[] = [];
  try {
    languages = profile?.languages ? JSON.parse(profile.languages) : ["Swahili"];
  } catch {
    languages = ["Swahili"];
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
      {/* Header */}
      <div className="border-b border-white/10 px-6 py-4 flex items-center gap-4 sticky top-0 z-40 backdrop-blur-xl" style={{ background: "rgba(10,15,30,0.85)" }}>
        <button onClick={() => navigate("/tutors")} className="text-white/50 hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="text-white font-medium">Tutor Profile</span>
      </div>

      <div className="container max-w-4xl py-8 px-4">
        <div className="grid md:grid-cols-3 gap-6">
          {/* Left: Profile card */}
          <div className="md:col-span-1 space-y-4">
            {/* Main Card */}
            <div className="rounded-2xl p-6 text-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-3xl font-bold mx-auto mb-4" style={{ background: "linear-gradient(135deg, rgba(59,130,246,0.3), rgba(99,102,241,0.2))", color: "#60a5fa" }}>
                T
              </div>
              <h1 className="text-white font-bold text-xl">Tutor #{tutorId}</h1>
              <p className="text-white/40 text-sm mt-1">Native Swahili Speaker</p>

              <div className="flex items-center justify-center gap-1 mt-3">
                {[1,2,3,4,5].map((i) => (
                  <Star key={i} className="w-4 h-4" fill={i <= 5 ? "#f59e0b" : "transparent"} style={{ color: "#f59e0b" }} />
                ))}
                <span className="text-white/50 text-xs ml-1">(4.9)</span>
              </div>

              {profile?.isVerified && (
                <div className="flex items-center justify-center gap-1 mt-3 text-xs px-3 py-1.5 rounded-full mx-auto w-fit" style={{ background: "rgba(34,197,94,0.15)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)" }}>
                  <CheckCircle className="w-3 h-3" /> Verified Tutor
                </div>
              )}

              <div className="mt-4 pt-4 border-t border-white/10">
                <p className="text-white text-2xl font-bold">KSh 100</p>
                <p className="text-white/30 text-xs">per hour</p>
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

            {/* Book CTA */}
            <Button onClick={handleBook} className="w-full py-4 text-base font-semibold" style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none" }}>
              <Calendar className="mr-2 w-4 h-4" /> Book a Session
            </Button>
          </div>

          {/* Right: Details */}
          <div className="md:col-span-2 space-y-5">
            {/* Bio */}
            <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <h2 className="text-white font-semibold mb-3">About</h2>
              <p className="text-white/50 text-sm leading-relaxed">
                {profile?.bio || "Experienced Swahili tutor from Kenya with a passion for teaching. I specialize in conversational Swahili, grammar, and East African culture. My lessons are tailored to your learning style and goals — from beginner phrases to advanced fluency."}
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
                {["Conversational", "Grammar", "Culture", "Business Swahili"].map((tag) => (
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
                <p className="text-white/30 text-sm">Availability not set yet</p>
              ) : (
                <div className="space-y-2">
                  {activeAvailability.map((slot: any) => (
                    <div key={slot.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                      <span className="text-white/60 text-sm">{DAYS[slot.dayOfWeek]}</span>
                      <span className="text-white text-sm">{slot.startTime} – {slot.endTime}</span>
                    </div>
                  ))}
                </div>
              )}
              {activeAvailability.length === 0 && (
                <div className="space-y-2 mt-2">
                  {["Monday", "Wednesday", "Friday", "Saturday"].map((day) => (
                    <div key={day} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                      <span className="text-white/60 text-sm">{day}</span>
                      <span className="text-white text-sm">09:00 – 17:00</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Reviews */}
            <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-white font-semibold">Reviews</h2>
                <div className="flex items-center gap-1">
                  <Star className="w-4 h-4 fill-current" style={{ color: "#f59e0b" }} />
                  <span className="text-white font-bold text-sm">4.9</span>
                  <span className="text-white/30 text-sm">({MOCK_REVIEWS.length})</span>
                </div>
              </div>
              <div className="space-y-4">
                {MOCK_REVIEWS.map((review, idx) => (
                  <div key={idx} className="pb-4 border-b border-white/5 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "rgba(59,130,246,0.2)", color: "#60a5fa" }}>
                          {review.name.charAt(0)}
                        </div>
                        <span className="text-white text-sm font-medium">{review.name}</span>
                      </div>
                      <span className="text-white/25 text-xs">{review.date}</span>
                    </div>
                    <div className="flex gap-0.5 mb-1.5">
                      {[1,2,3,4,5].map((i) => (
                        <Star key={i} className="w-3 h-3" fill={i <= review.rating ? "#f59e0b" : "transparent"} style={{ color: "#f59e0b" }} />
                      ))}
                    </div>
                    <p className="text-white/50 text-sm">{review.text}</p>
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
