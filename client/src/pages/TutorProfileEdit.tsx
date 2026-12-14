import SEO from "@/components/SEO";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { ALL_LANGUAGES } from "@/lib/languages";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Loader2, CheckCircle, Search } from "lucide-react";

export default function TutorProfileEdit() {
  const { user } = useAuth({ redirectOnUnauthenticated: true });
  const [, navigate] = useLocation();
  const [saved, setSaved] = useState(false);
  const [bio, setBio] = useState("");
  const [languages, setLanguages] = useState<string[]>([]);
  const [yearsExp, setYearsExp] = useState("");
  const [qualification, setQualification] = useState("");
  const [hourlyRate, setHourlyRate] = useState("20");
  const [langSearch, setLangSearch] = useState("");

  const profileQuery = trpc.user.getTutorProfile.useQuery();
  const updateMutation = trpc.user.updateTutorProfile.useMutation({
    onSuccess: () => { setSaved(true); setTimeout(() => setSaved(false), 3000); },
  });

  useEffect(() => {
    const p = (profileQuery.data as any)?.profile;
    if (p) {
      setBio(p.bio || "");
      try { setLanguages(JSON.parse(p.languages || "[]")); } catch {}
      setYearsExp(String(p.yearsOfExperience || ""));
      setQualification(p.qualification || "");
      setHourlyRate(String(parseFloat(p.hourlyRate || "20")));
    }
  }, [profileQuery.data]);

  const toggleLang = (lang: string) =>
    setLanguages(prev => prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang]);

  const handleSave = () => {
    const rate = Math.max(20, parseFloat(hourlyRate) || 20);
    updateMutation.mutate({
      bio, languages,
      yearsOfExperience: parseInt(yearsExp) || 0,
      qualification,
      hourlyRate: rate.toFixed(2),
    });
  };

  return (
    <div className="min-h-screen" style={{ background: "#f8f9fc", fontFamily: "'DM Sans', sans-serif" }}>
      <SEO noindex />
      <div className="border-b bg-white border-gray-100 px-6 py-4 flex items-center gap-4">
        <button onClick={() => navigate("/tutor/dashboard")} className="text-gray-400 hover:text-gray-600">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-gray-900 font-semibold">Edit Profile</h1>
      </div>

      <div className="container max-w-2xl py-8 px-4 space-y-6">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-2">Bio</label>
            <textarea value={bio} onChange={e => setBio(e.target.value)} rows={4} placeholder="Tell learners about yourself, your teaching style, and your experience..."
              className="w-full px-4 py-3 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 resize-none" />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-2">Languages you teach</label>
            {/* Selected tags */}
            {languages.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {languages.map(lang => (
                  <span key={lang} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium" style={{ background: "#e0e7ff", color: "#6366f1", border: "1px solid #6366f1" }}>
                    {lang}
                    <button onClick={() => toggleLang(lang)} className="ml-0.5 hover:opacity-70 font-bold leading-none">×</button>
                  </span>
                ))}
              </div>
            )}
            {/* Search input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search and add languages..."
                value={langSearch}
                onChange={e => setLangSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2.5 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
            {langSearch && (
              <div className="mt-1 rounded-xl overflow-hidden border border-gray-200 max-h-44 overflow-y-auto bg-white shadow-lg">
                {ALL_LANGUAGES.filter(l => l.toLowerCase().includes(langSearch.toLowerCase()) && !languages.includes(l)).slice(0, 15).map(lang => (
                  <button key={lang} onClick={() => { toggleLang(lang); setLangSearch(""); }}
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-indigo-50 transition-colors"
                    style={{ borderBottom: "1px solid #f3f4f6" }}>
                    {lang}
                  </button>
                ))}
                {ALL_LANGUAGES.filter(l => l.toLowerCase().includes(langSearch.toLowerCase()) && !languages.includes(l)).length === 0 && (
                  <p className="px-4 py-3 text-sm text-gray-400">No languages found</p>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-2">Years of experience</label>
              <select value={yearsExp} onChange={e => setYearsExp(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none">
                <option value="">Select</option>
                {["1","2","3","4","5","6","7","8","9","10"].map(y => <option key={y} value={y}>{y} year{y !== "1" ? "s" : ""}</option>)}
                <option value="10">10+ years</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-2">Qualification</label>
              <input type="text" value={qualification} onChange={e => setQualification(e.target.value)}
                placeholder="e.g. TEFL Certificate"
                className="w-full px-4 py-3 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none" />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-2">Hourly Rate (USD — minimum $20)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">$</span>
              <input
                type="number"
                min={20}
                step={1}
                value={hourlyRate}
                onChange={e => setHourlyRate(e.target.value)}
                onBlur={() => {
                  const v = parseFloat(hourlyRate);
                  if (isNaN(v) || v < 20) setHourlyRate("20");
                }}
                className="w-full pl-8 pr-4 py-3 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
            <p className="text-xs text-gray-400 mt-1">Platform rate: $20/hr credited to your earnings wallet.</p>
          </div>

          <button onClick={handleSave} disabled={updateMutation.isPending}
            className="w-full py-3 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2 transition hover:opacity-90"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            {updateMutation.isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> :
             saved ? <><CheckCircle className="w-4 h-4" /> Saved!</> : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
