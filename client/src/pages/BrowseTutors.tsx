import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import SEO from "@/components/SEO";
import { CheckCircle, Star, Search, Clock, Users, FileText } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { BROWSE_FILTERS } from "@/lib/languages";
import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import LearnerNav from "@/components/LearnerNav";
import { shuffleCopy } from "@/lib/shuffle";
import { useMemo } from "react";

export default function BrowseTutors() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState(() => new URLSearchParams(window.location.search).get("language") || "All");

  const query = trpc.tutors.getVerified.useQuery(undefined, { refetchOnMount: "always" });
  const tutors = useMemo(() => shuffleCopy((query.data as any[]) || []), [query.data]);

  const filteredTutors = tutors.filter((tutor: any) => {
    let tutorLangs: string[] = [];
    try { tutorLangs = tutor.languages ? JSON.parse(tutor.languages) : []; } catch {}
    const lowerLangs = tutorLangs.map((l: string) => l.toLowerCase());

    const matchesSearch =
      !searchQuery ||
      tutor.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tutor.bio?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lowerLangs.some(l => l.includes(searchQuery.toLowerCase()));

    const matchesLang =
      selectedLanguage === "All" ||
      lowerLangs.some(l =>
        l === selectedLanguage.toLowerCase() ||
        l.includes(selectedLanguage.toLowerCase()) ||
        selectedLanguage.toLowerCase().includes(l)
      );

    return matchesSearch && matchesLang;
  });

  const isLearner = user?.userType === "learner";

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Find a Language Tutor — Spanish, French, Mandarin, Arabic & 100+ More"
        description="Browse verified native-speaker tutors for Spanish, French, Mandarin, Arabic, Japanese, Hindi, Swahili and 100+ world languages. Book a session from $20/hr."
        canonical="https://linguamarket.org/tutors"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Verified online language tutors",
          description: "Browse verified tutors for live online lessons in 100+ languages.",
          url: "https://linguamarket.org/tutors",
          isPartOf: { "@type": "WebSite", name: "LinguaMarket", url: "https://linguamarket.org/" },
        }}
      />
      <LearnerNav />
      {/* Hero */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 py-14 px-6 text-center">
        <h1 className="text-4xl font-extrabold text-white mb-3">Find Your Language Tutor</h1>
        <p className="text-white/50 text-lg mb-8 max-w-xl mx-auto">
          Book 1-on-1 sessions with native speakers. Pay securely via PesaPal.
        </p>
        <div className="max-w-xl mx-auto flex gap-2">
          <div className="flex-1 flex items-center gap-2 bg-white/8 border border-white/15 rounded-xl px-4">
            <Search className="w-4 h-4 text-white/40 flex-shrink-0" />
            <Input
              placeholder="Search by name or language…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="border-0 bg-transparent text-white placeholder-white/30 focus-visible:ring-0 flex-1"
            />
          </div>
          {searchQuery && (
            <Button variant="ghost" className="text-white/50 hover:text-white" onClick={() => setSearchQuery("")}>
              Clear
            </Button>
          )}
        </div>
      </div>

      <div className="container max-w-6xl py-8 px-4">
        {/* Language filter pills */}
        <div className="flex gap-2 mb-8 flex-wrap">
          {BROWSE_FILTERS.map((lang) => (
            <button
              key={lang}
              onClick={() => setSelectedLanguage(lang)}
              className="px-3 py-1.5 rounded-full text-sm font-medium border transition-all cursor-pointer"
              style={{
                background: selectedLanguage === lang ? "rgba(99,102,241,0.18)" : "transparent",
                borderColor: selectedLanguage === lang ? "rgba(99,102,241,0.5)" : "rgba(0,0,0,0.12)",
                color: selectedLanguage === lang ? "#6366f1" : "#64748b",
              }}
            >
              {lang}
            </button>
          ))}
        </div>

        {/* Loading skeleton */}
        {query.isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-2xl border border-border bg-card p-6 space-y-4 animate-pulse">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-muted rounded w-3/4" />
                    <div className="h-3 bg-muted rounded w-1/2" />
                  </div>
                </div>
                <div className="h-3 bg-muted rounded" />
                <div className="h-3 bg-muted rounded w-5/6" />
                <div className="h-10 bg-muted rounded-xl" />
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!query.isLoading && filteredTutors.length === 0 && (
          <div className="text-center py-20">
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mx-auto mb-5">
              <Users className="w-9 h-9 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-2">
              {searchQuery || selectedLanguage !== "All" ? "No tutors match your search" : "No tutors yet"}
            </h3>
            <p className="text-muted-foreground text-sm max-w-sm mx-auto">
              {searchQuery || selectedLanguage !== "All"
                ? "Try adjusting your filters or search terms."
                : "Tutors are still joining the platform. Check back soon!"}
            </p>
            {(searchQuery || selectedLanguage !== "All") && (
              <Button variant="outline" className="mt-5" onClick={() => { setSearchQuery(""); setSelectedLanguage("All"); }}>
                Clear Filters
              </Button>
            )}
          </div>
        )}

        {/* Tutor grid */}
        {!query.isLoading && filteredTutors.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTutors.map((tutor: any) => {
              let langs: string[] = [];
              try { langs = tutor.languages ? JSON.parse(tutor.languages) : []; } catch {}
              const rate = parseFloat((parseFloat(tutor.hourlyRate || "20") * 1.20).toFixed(2));

              return (
                <div key={tutor.id}
                  className="rounded-2xl border border-border bg-card overflow-hidden hover:shadow-xl transition-shadow duration-200 flex flex-col">
                  {/* Card top */}
                  <div className="p-6 flex-1">
                    {/* Avatar + name row */}
                    <div className="flex items-start gap-4 mb-5">
                      <div className="relative flex-shrink-0">
                        {tutor.avatarUrl ? (
                          <img src={tutor.avatarUrl} alt={tutor.name}
                            className="w-16 h-16 rounded-full object-cover border-2 border-border" />
                        ) : (
                          <div className="w-16 h-16 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center border-2 border-border">
                            <span className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-300">
                              {tutor.name?.charAt(0)?.toUpperCase() || "T"}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-base font-bold text-foreground truncate">{tutor.name || "Tutor"}</h3>
                        {tutor.yearsOfExperience > 0 && (
                          <p className="text-xs text-muted-foreground mt-0.5">{tutor.yearsOfExperience} yrs experience</p>
                        )}
                        {tutor.isVerified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-600 mt-1">
                            <CheckCircle className="w-3 h-3" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-500 mt-1">
                            <Clock className="w-3 h-3" /> Pending Review
                          </span>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xl font-extrabold text-foreground">${rate.toFixed(0)}</p>
                        <p className="text-xs text-muted-foreground">/hr</p>
                      </div>
                    </div>

                    {/* Bio */}
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-4 leading-relaxed">
                      {tutor.bio || "Experienced language tutor ready to help you reach fluency."}
                    </p>

                    {/* Languages */}
                    {langs.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {langs.slice(0, 4).map((lang: string) => (
                          <span key={lang} className="px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-900/25 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800">
                            {lang}
                          </span>
                        ))}
                        {langs.length > 4 && (
                          <span className="px-2 py-0.5 rounded-full text-xs text-muted-foreground bg-muted">+{langs.length - 4}</span>
                        )}
                      </div>
                    )}

                    {/* Stars row */}
                    <div className="flex items-center gap-1.5">
                      <div className="flex gap-0.5">
                        {[1,2,3,4,5].map(i => (
                          <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                      <span className="text-xs text-muted-foreground">New tutor</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="px-6 pb-5 pt-4 border-t border-border space-y-2">
                    {isLearner && tutor.isVerified && (
                      <Button className="w-full font-semibold" onClick={() => navigate(`/book-session/${tutor.userId}`)}>
                        Book Session — ${rate.toFixed(0)}/hr
                      </Button>
                    )}
                    {isLearner && !tutor.isVerified && (
                      <Button disabled className="w-full font-semibold opacity-50" title="Tutor verification pending">
                        Verification Pending
                      </Button>
                    )}
                    <Button variant="outline" className="w-full" onClick={() => navigate(`/tutor/${tutor.userId}`)}>
                      View Profile
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
