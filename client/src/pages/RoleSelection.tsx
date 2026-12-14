import SEO from "@/components/SEO";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { ALL_LANGUAGES } from "@/lib/languages";
import { TRANSLATION_WORDS } from "@shared/translationWords";
import { useLocalization } from "@/contexts/LocalizationContext";
import { useLocation } from "wouter";
import { useState } from "react";
import {
  Award, BookOpen, ArrowRight, Loader2, Globe, MapPin,
  ChevronDown, User, Phone, Calendar, CreditCard, GraduationCap, Target, Search
} from "lucide-react";

const COUNTRIES = [
  "Afghanistan","Albania","Algeria","Angola","Argentina","Australia","Austria",
  "Bangladesh","Belgium","Bolivia","Brazil","Cambodia","Cameroon","Canada","Chile",
  "China","Colombia","Congo","Croatia","Czech Republic","Denmark","Ecuador","Egypt",
  "Ethiopia","Finland","France","Germany","Ghana","Greece","Guatemala","Haiti",
  "Honduras","Hungary","India","Indonesia","Iran","Iraq","Ireland","Israel","Italy",
  "Jamaica","Japan","Jordan","Kazakhstan","Kenya","Kuwait","Lebanon","Libya",
  "Malaysia","Mexico","Morocco","Mozambique","Myanmar","Nepal","Netherlands",
  "New Zealand","Nicaragua","Nigeria","Norway","Pakistan","Panama","Paraguay","Peru",
  "Philippines","Poland","Portugal","Romania","Russia","Rwanda","Saudi Arabia",
  "Senegal","Serbia","Singapore","Somalia","South Africa","South Korea","Spain",
  "Sri Lanka","Sudan","Sweden","Switzerland","Syria","Tanzania","Thailand","Tunisia",
  "Turkey","Uganda","Ukraine","United Arab Emirates","United Kingdom","United States",
  "Uruguay","Venezuela","Vietnam","Yemen","Zambia","Zimbabwe","America",
];

const PURPOSES = [
  "Travel & tourism","Business & work","Study & education",
  "Family & relationships","Culture & interest","Immigration",
  "Academic research","Just for fun",
];

const QUALIFICATIONS = [
  "Native speaker","University degree in Language","Teaching certificate (TEFL/CELTA/etc.)",
  "Self-taught + years of experience","Professional interpreter","Other",
];

type Step = "role" | "opportunities" | "personal" | "location" | "language";

type SampleOpportunity = { id: number; type: "teaching" | "translation"; language: string; targetLanguage?: string; sourceText?: string; country: string; goal: string; level: string; duration: number; budget: number };
const SAMPLE_GOALS = ["Conversation practice", "Business communication", "Exam preparation", "Travel confidence", "Grammar coaching", "Pronunciation practice", "Interview preparation", "Academic writing", "Beginner foundations", "Fluency coaching"];
const SAMPLE_LEVELS = ["Complete beginner", "Beginner", "Intermediate", "Upper intermediate", "Advanced"];

function createSampleOpportunities(): SampleOpportunity[] {
  const otherLanguages = ALL_LANGUAGES.filter(language => language !== "Swahili" && language !== "English");
  const totalOpportunities = 500;
  const jobs: SampleOpportunity[] = Array.from({ length: totalOpportunities }, (_, id) => ({
    id: id + 1,
    type: "teaching" as const,
    language: id < 25 ? "Swahili" : id < 75 ? "English" : otherLanguages[((id - 75) * 17 + Math.floor(Math.random() * otherLanguages.length)) % otherLanguages.length],
    country: COUNTRIES[(id * 13 + Math.floor(Math.random() * COUNTRIES.length)) % COUNTRIES.length],
    goal: SAMPLE_GOALS[(id + Math.floor(Math.random() * SAMPLE_GOALS.length)) % SAMPLE_GOALS.length],
    level: SAMPLE_LEVELS[(id * 3 + Math.floor(Math.random() * SAMPLE_LEVELS.length)) % SAMPLE_LEVELS.length],
    duration: [30, 45, 60, 90][Math.floor(Math.random() * 4)],
    budget: [10, 12, 15, 18, 20, 25, 30, 35][Math.floor(Math.random() * 8)],
  }));
  const translationLanguages = ["Swahili", "Kikuyu", "Luo", "Luganda", "Kinyarwanda", "Somali", "Kamba", "Maasai", "Kalenjin", "Meru", "Amharic", "Tigrinya", "Arabic", "French", "English"] as const;
  for (let id = 75; id < jobs.length; id += 4) {
    const targetLanguage = translationLanguages[(id * 7) % translationLanguages.length];
    const sourceText = TRANSLATION_WORDS[(id * 37 + Math.floor(Math.random() * TRANSLATION_WORDS.length)) % TRANSLATION_WORDS.length];
    jobs[id] = { id: id + 1, type: "translation", language: "English", targetLanguage, sourceText, country: COUNTRIES[(id * 7) % COUNTRIES.length], goal: `Provide an accurate natural translation for “${sourceText}”`, level: "Micro-task", duration: 1, budget: [0.1, 0.11, 0.12, 0.13][id % 4] };
  }
  for (let i = jobs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [jobs[i], jobs[j]] = [jobs[j], jobs[i]]; }
  const firstProIndex = jobs.findIndex(job => job.type === "teaching");
  const firstPro = jobs.splice(firstProIndex, 1)[0];
  const firstBasicIndex = jobs.findIndex(job => job.type === "translation");
  const firstBasic = jobs.splice(firstBasicIndex, 1)[0];
  return [firstPro, firstBasic, ...jobs];
}

interface FormData {
  firstName: string; lastName: string; phone: string;
  dob: string; gender: string; nationalId: string;
  country: string; city: string;
  targetLanguage: string; taughtLanguages: string[];
  currentLevel: string; learningPurpose: string;
  qualification: string; yearsExp: string; teachingCert: boolean;
}

const STEPS: Step[] = ["role", "personal", "location", "language"];

const stepLabel: Record<Step, string> = {
  role: "Role", opportunities: "Opportunities", personal: "Personal info",
  location: "Location", language: "Language",
};

export default function RoleSelection() {
  const { setCurrency } = useLocalization();
  const { user, refresh: refreshAuth } = useAuth();
  const [, navigate] = useLocation();
  const [step, setStep] = useState<Step>("role");
  const [role, setRole] = useState<"tutor" | "learner" | null>(null);
  const [accountTier, setAccountTier] = useState<"basic" | "pro">("pro");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [countrySearch, setCountrySearch] = useState("");
  const [showCountryList, setShowCountryList] = useState(false);
  const [langSearch, setLangSearch] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [sampleJobs] = useState<SampleOpportunity[]>(createSampleOpportunities);
  const [jobSearch, setJobSearch] = useState("");
  const [visibleJobs, setVisibleJobs] = useState(24);

  const [form, setForm] = useState<FormData>({
    firstName: "", lastName: "", phone: "", dob: "", gender: "",
    nationalId: "", country: "", city: "",
    targetLanguage: "", taughtLanguages: [], currentLevel: "",
    learningPurpose: "", qualification: "", yearsExp: "", teachingCert: false,
  });

  const setUserTypeMutation      = trpc.user.setUserType.useMutation();
  const updatePersonalInfoMutation = trpc.user.updatePersonalInfo.useMutation();
  const updateTutorProfileMutation = trpc.user.updateTutorProfile.useMutation();
  const updateLearnerProfileMutation = trpc.user.updateLearnerProfile.useMutation();

  const set = (k: keyof FormData, v: any) => {
    setForm(f => ({ ...f, [k]: v }));
    setErrors(e => ({ ...e, [k]: undefined }));
  };

  const filteredCountries = COUNTRIES.filter(c =>
    c.toLowerCase().includes(countrySearch.toLowerCase())
  );
  const matchingJobs = sampleJobs.filter(job => `${job.type} ${job.language} ${job.targetLanguage || ""} ${job.sourceText || ""} ${job.country} ${job.goal} ${job.level}`.toLowerCase().includes(jobSearch.trim().toLowerCase()));

  const validatePersonal = () => {
    const e: typeof errors = {};
    if (!form.firstName.trim()) e.firstName = "Required";
    if (!form.lastName.trim()) e.lastName = "Required";
    if (!form.phone.trim()) e.phone = "Required";
    if (!form.dob) e.dob = "Required";
    if (!form.gender) e.gender = "Required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateLocation = () => {
    const e: typeof errors = {};
    if (!form.country) e.country = "Select your country";
    if (!form.city.trim()) e.city = "Required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateLanguage = () => {
    const e: typeof errors = {};
    if (role === "learner" && !form.targetLanguage) e.targetLanguage = "Select a language";
    if (role === "tutor" && form.taughtLanguages.length === 0) e.taughtLanguages = "Select at least one";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const goNext = () => {
    const idx = STEPS.indexOf(step);
    if (step === "personal" && !validatePersonal()) return;
    if (step === "location" && !validateLocation()) return;
    if (step === "language" && !validateLanguage()) return;
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1]);
  };

  const handleFinish = async () => {
    if (!validateLanguage() || !role) return;
    setSaving(true);
    setSaveError("");
    try {
      await setUserTypeMutation.mutateAsync({ userType: role, ...(role === "tutor" ? { accountTier } : {}) });

      await updatePersonalInfoMutation.mutateAsync({
        firstName: form.firstName,
        lastName: form.lastName,
        phoneNumber: form.phone,
        dateOfBirth: form.dob,
        gender: form.gender as any,
        nationalIdNumber: form.nationalId || undefined,
        onboardingComplete: true,
      });
      const suggestedCurrency: Record<string,string> = { Kenya:"KES", Uganda:"UGX", Tanzania:"TZS", Rwanda:"RWF", Burundi:"BIF", Nigeria:"NGN", Ghana:"GHS", Zambia:"ZMW", Zimbabwe:"ZWL", India:"INR", China:"CNY", "United Arab Emirates":"AED", "United Kingdom":"GBP", "United States":"USD", Canada:"CAD", Australia:"AUD", Japan:"JPY", Germany:"EUR", France:"EUR" };
      if (suggestedCurrency[form.country]) setCurrency(suggestedCurrency[form.country]);

      if (role === "tutor") {
        await updateTutorProfileMutation.mutateAsync({
          countryOfOrigin: form.country,
          city: form.city,
          languages: form.taughtLanguages,
          yearsOfExperience: parseInt(form.yearsExp) || 0,
          qualification: form.qualification,
          teachingCertificate: form.teachingCert,
        });
        await refreshAuth();
        navigate(accountTier === "basic" ? "/tutor/dashboard?section=jobs" : "/tutor/registration-fee");
      } else {
        await updateLearnerProfileMutation.mutateAsync({
          countryOfOrigin: form.country,
          city: form.city,
          targetLanguage: form.targetLanguage,
          currentLevel: form.currentLevel as any || "complete_beginner",
          learningPurpose: form.learningPurpose,
        });
        navigate("/learner/verification");
      }
    } catch (err: any) {
      console.error(err);
      setSaveError(err?.message || "Something went wrong. Please try again.");
      setSaving(false);
    }
  };

  if (!user) return null;

  const currentIdx = STEPS.indexOf(step);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4"
      style={{ background: "#f8f9fc", fontFamily: "'DM Sans', sans-serif" }}>
      <SEO noindex />
      <div className={`w-full ${step === "opportunities" ? "max-w-6xl" : "max-w-lg"}`}>

        {/* Logo */}
        <div className="flex items-center justify-center mb-8">
          <img src="/logo-horizontal.svg" alt="LinguaMarket" style={{ height: 40 }} />
        </div>

        {/* Progress */}
        {step !== "role" && step !== "opportunities" && (
          <div className="flex items-center justify-center gap-1 mb-8">
            {STEPS.filter(s => s !== "role").map((s, i) => {
              const realIdx = STEPS.indexOf(s);
              const done = currentIdx > realIdx;
              const active = currentIdx === realIdx;
              return (
                <div key={s} className="flex items-center gap-1">
                  <div className="flex items-center gap-1.5">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all" style={{
                      background: done ? "#16a34a" : active ? "#6366f1" : "#e5e7eb",
                      color: done || active ? "white" : "#9ca3af",
                    }}>
                      {done ? "✓" : i + 1}
                    </div>
                    <span className="text-xs font-medium hidden sm:block" style={{ color: active ? "#6366f1" : done ? "#16a34a" : "#9ca3af" }}>
                      {stepLabel[s]}
                    </span>
                  </div>
                  {i < 2 && <div className="w-8 h-px mx-1" style={{ background: done ? "#16a34a" : "#e5e7eb" }} />}
                </div>
              );
            })}
          </div>
        )}

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">

          {/* ── STEP: ROLE ── */}
          {step === "role" && (
            <div className="p-8">
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Welcome! Choose your role</h1>
              <p className="text-gray-500 text-sm mb-7">You can always create a second account for the other role later.</p>
              <div className="space-y-4">
                <button onClick={() => { setRole("learner"); setStep("personal"); }}
                  className="w-full flex items-center gap-3 p-4 rounded-xl text-left transition-all"
                  style={{ border: "2px solid #e5e7eb", background: "white", color: "inherit" }}>
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "#e0e7ff" }}>
                    <BookOpen className="w-5 h-5" style={{ color: "#6366f1" }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p style={{ fontWeight: 700, color: "#111827", fontSize: 15 }}>I want to Learn</p>
                    <p style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>Browse tutors · Pay via PesaPal · Any level</p>
                  </div>
                  <ArrowRight className="w-4 h-4 flex-shrink-0" style={{ color: "#d1d5db" }} />
                </button>

                <button onClick={() => { setRole("tutor"); setStep("opportunities"); }}
                  className="w-full flex items-center gap-3 p-4 rounded-xl text-left transition-all"
                  style={{ border: "2px solid #e5e7eb", background: "white", color: "inherit" }}>
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "#dcfce7" }}>
                    <Award className="w-5 h-5" style={{ color: "#16a34a" }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p style={{ fontWeight: 700, color: "#111827", fontSize: 15 }}>I want to Teach</p>
                    <p style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>Earn an average of $20/hr by teaching what you speak</p>
                  </div>
                  <ArrowRight className="w-4 h-4 flex-shrink-0" style={{ color: "#d1d5db" }} />
                </button>
              </div>
            </div>
          )}

          {/* ── STEP: SAMPLE TUTOR OPPORTUNITIES ── */}
          {step === "opportunities" && (
            <div className="p-5 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Learners are looking for tutors worldwide</h1>
                  <p className="text-gray-500 text-sm max-w-2xl">Live jobs become available after registration and verification.</p>
                </div>
                <button onClick={() => { setAccountTier("basic"); setStep("personal"); }} className="px-5 py-3 rounded-xl text-white font-bold whitespace-nowrap" style={{ background: "linear-gradient(135deg,#16a34a,#22c55e)" }}>Continue with Basic <ArrowRight className="inline w-4 h-4 ml-1" /></button>
              </div>
              <div className="relative mb-5"><Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" /><input value={jobSearch} onChange={e => { setJobSearch(e.target.value); setVisibleJobs(24); }} placeholder="Search teaching and translation jobs…" className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200" /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {matchingJobs.slice(0, visibleJobs).map(job => <div key={job.id} className="rounded-xl border border-gray-200 p-4 hover:shadow-md transition bg-white">
                  <div className="flex justify-between items-start gap-3 mb-3"><div><span className="inline-block text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-md mb-2" style={{ background: job.type === "translation" ? "#ede9fe" : "#dbeafe", color: job.type === "translation" ? "#7c3aed" : "#2563eb" }}>{job.type === "translation" ? "Basic · Translation" : "Pro · Teaching"}</span><p className="font-bold text-gray-900">{job.type === "translation" ? `Translate “${job.sourceText}” into ${job.targetLanguage}` : `${job.language} tutor wanted`}</p><p className="text-xs text-gray-500 flex items-center gap-1 mt-1"><MapPin className="w-3 h-3" /> Client in {job.country}</p></div><span className="text-xs font-bold px-2 py-1 rounded-lg whitespace-nowrap" style={{ background: "#dcfce7", color: "#15803d" }}>${job.type === "translation" ? job.budget.toFixed(2) : job.budget}/{job.type === "translation" ? "task" : "hr"}</span></div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 mb-4"><span>{job.level}</span><span>{job.type === "translation" ? "Single-word task" : `${job.duration}-minute lesson`}</span><span className="col-span-2">Goal: {job.goal}</span></div>
                  <button onClick={() => { setAccountTier("basic"); setStep("personal"); }} className="w-full py-2.5 rounded-lg font-semibold text-sm border border-indigo-200 text-indigo-600 hover:bg-indigo-50">{job.type === "translation" ? "Apply to translate — Basic" : "Teach this learner — Pro"} <ArrowRight className="inline w-3.5 h-3.5 ml-1" /></button>
                </div>)}
              </div>
              {matchingJobs.length === 0 && <p className="text-center text-gray-400 py-12">No sample opportunities match that search.</p>}
              {visibleJobs < matchingJobs.length && <button onClick={() => setVisibleJobs(count => Math.min(count + 24, matchingJobs.length))} className="block mx-auto mt-6 px-6 py-3 rounded-xl border border-gray-200 text-gray-700 font-semibold">Show more opportunities ({matchingJobs.length - visibleJobs} remaining)</button>}
              <div className="flex justify-between items-center mt-7 pt-5 border-t border-gray-100"><BackBtn onClick={() => setStep("role")} /><button onClick={() => { setAccountTier("basic"); setStep("personal"); }} className="px-5 py-3 rounded-xl text-white font-bold" style={{ background: "#6366f1" }}>Start Basic registration</button></div>
            </div>
          )}

          {/* ── STEP: PERSONAL INFO ── */}
          {step === "personal" && (
            <div className="p-8">
              <h2 className="text-xl font-bold text-gray-900 mb-1">Personal information</h2>
              <p className="text-gray-400 text-sm mb-7">This is used for identity verification. All data is kept private.</p>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="First name" icon={<User className="w-4 h-4" />} error={errors.firstName}>
                    <input type="text" placeholder="John" value={form.firstName} onChange={e => set("firstName", e.target.value)}
                      className={inputCls(!!errors.firstName)} />
                  </Field>
                  <Field label="Last name" error={errors.lastName}>
                    <input type="text" placeholder="Doe" value={form.lastName} onChange={e => set("lastName", e.target.value)}
                      className={inputCls(!!errors.lastName)} />
                  </Field>
                </div>
                <Field label="Phone number" icon={<Phone className="w-4 h-4" />} error={errors.phone}>
                  <input type="tel" placeholder="+254 700 000 000" value={form.phone} onChange={e => set("phone", e.target.value)}
                    className={inputCls(!!errors.phone)} />
                </Field>
                <Field label="Date of birth" icon={<Calendar className="w-4 h-4" />} error={errors.dob}>
                  <input type="date" value={form.dob} onChange={e => set("dob", e.target.value)}
                    className={inputCls(!!errors.dob)} style={{ colorScheme: "light" }} />
                </Field>
                <Field label="Gender" error={errors.gender}>
                  <select value={form.gender} onChange={e => set("gender", e.target.value)} className={inputCls(!!errors.gender)}>
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                    <option value="prefer_not_to_say">Prefer not to say</option>
                  </select>
                </Field>
                <Field label="National ID / Passport number" icon={<CreditCard className="w-4 h-4" />} optional>
                  <input type="text" placeholder="e.g. 12345678" value={form.nationalId} onChange={e => set("nationalId", e.target.value)}
                    className={inputCls(false)} />
                </Field>
              </div>
              <div className="flex gap-3 mt-7">
                <BackBtn onClick={() => setStep(role === "tutor" ? "opportunities" : "role")} />
                <NextBtn onClick={goNext} />
              </div>
            </div>
          )}

          {/* ── STEP: LOCATION ── */}
          {step === "location" && (
            <div className="p-8">
              <h2 className="text-xl font-bold text-gray-900 mb-1">Your location</h2>
              <p className="text-gray-400 text-sm mb-7">Helps us match you with nearby tutors and calculate session times correctly.</p>
              <div className="space-y-4">
                {/* Country picker */}
                <Field label="Country" icon={<MapPin className="w-4 h-4" />} error={errors.country}>
                  <div className="relative">
                    <button type="button" onClick={() => setShowCountryList(!showCountryList)}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm text-left ${inputCls(!!errors.country)}`}>
                      <span className={form.country ? "text-gray-800" : "text-gray-400"}>{form.country || "Select your country"}</span>
                      <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showCountryList ? "rotate-180" : ""}`} />
                    </button>
                    {showCountryList && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden">
                        <div className="p-2 border-b border-gray-100">
                          <input autoFocus type="text" placeholder="Search..." value={countrySearch}
                            onChange={e => setCountrySearch(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-100 focus:outline-none focus:ring-1 focus:ring-indigo-300" />
                        </div>
                        <div className="overflow-y-auto max-h-52">
                          {filteredCountries.map(c => (
                            <button key={c} type="button"
                              onClick={() => { set("country", c); setShowCountryList(false); setCountrySearch(""); }}
                              className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 transition"
                              style={{ color: form.country === c ? "#6366f1" : "#374151", fontWeight: form.country === c ? 600 : 400 }}>
                              {c}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </Field>

                <Field label="City / Town" error={errors.city}>
                  <input type="text" placeholder="e.g. Your city" value={form.city} onChange={e => set("city", e.target.value)}
                    className={inputCls(!!errors.city)} />
                </Field>
              </div>
              <div className="flex gap-3 mt-7">
                <BackBtn onClick={() => setStep("personal")} />
                <NextBtn onClick={goNext} />
              </div>
            </div>
          )}

          {/* ── STEP: LANGUAGE (tutor) ── */}
          {step === "language" && role === "tutor" && (
            <div className="p-8">
              <h2 className="text-xl font-bold text-gray-900 mb-1">Teaching details</h2>
              <p className="text-gray-400 text-sm mb-6">Tell us about your language expertise.</p>
              <div className="space-y-5">
                <Field label="Languages you teach" error={errors.taughtLanguages as string}>
                  {form.taughtLanguages.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {form.taughtLanguages.map(lang => (
                        <span key={lang} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium" style={{ background: "#e0e7ff", color: "#6366f1", border: "1px solid #6366f1" }}>
                          {lang}
                          <button type="button" onClick={() => set("taughtLanguages", form.taughtLanguages.filter(l => l !== lang))} className="ml-0.5 hover:opacity-70 font-bold leading-none">×</button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                    <input type="text" placeholder="Search languages to add..." value={langSearch} onChange={e => setLangSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200" />
                  </div>
                  {langSearch && (
                    <div className="mt-1 rounded-xl overflow-hidden border border-gray-200 max-h-40 overflow-y-auto bg-white shadow-md">
                      {ALL_LANGUAGES.filter(l => l.toLowerCase().includes(langSearch.toLowerCase()) && !form.taughtLanguages.includes(l)).slice(0, 12).map(lang => (
                        <button key={lang} type="button" onClick={() => { set("taughtLanguages", [...form.taughtLanguages, lang]); setLangSearch(""); }}
                          className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-indigo-50 transition-colors" style={{ borderBottom: "1px solid #f3f4f6" }}>
                          {lang}
                        </button>
                      ))}
                      {ALL_LANGUAGES.filter(l => l.toLowerCase().includes(langSearch.toLowerCase()) && !form.taughtLanguages.includes(l)).length === 0 && (
                        <p className="px-4 py-3 text-sm text-gray-400">No languages found</p>
                      )}
                    </div>
                  )}
                </Field>

                <Field label="Years of teaching experience" icon={<GraduationCap className="w-4 h-4" />}>
                  <select value={form.yearsExp} onChange={e => set("yearsExp", e.target.value)} className={inputCls(false)}>
                    <option value="">Select</option>
                    {["Less than 1","1–2","3–5","6–10","10+"].map(y => <option key={y} value={y}>{y} years</option>)}
                  </select>
                </Field>

                <Field label="Highest relevant qualification">
                  <select value={form.qualification} onChange={e => set("qualification", e.target.value)} className={inputCls(false)}>
                    <option value="">Select qualification</option>
                    {QUALIFICATIONS.map(q => <option key={q} value={q}>{q}</option>)}
                  </select>
                </Field>

                <div className="flex items-center gap-3 p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <input type="checkbox" id="cert" checked={form.teachingCert} onChange={e => set("teachingCert", e.target.checked)}
                    className="w-4 h-4 rounded accent-indigo-600" />
                  <label htmlFor="cert" className="text-sm text-gray-700 cursor-pointer">
                    I hold a teaching certificate (TEFL, CELTA, or equivalent)
                  </label>
                </div>
              </div>
              {saveError && (
                <div className="mt-4 px-4 py-3 rounded-xl text-sm text-red-600 bg-red-50 border border-red-200">
                  {saveError}
                </div>
              )}
              <div className="flex gap-3 mt-4">
                <BackBtn onClick={() => setStep("location")} />
                <button onClick={handleFinish} disabled={saving}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white transition hover:opacity-90"
                  style={{ background: "linear-gradient(135deg, #16a34a, #15803d)" }}>
                  {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : <>Finish Setup <ArrowRight className="w-4 h-4" /></>}
                </button>
              </div>
            </div>
          )}

          {/* ── STEP: LANGUAGE (learner) ── */}
          {step === "language" && role === "learner" && (
            <div className="p-8">
              <h2 className="text-xl font-bold text-gray-900 mb-1">Learning preferences</h2>
              <p className="text-gray-400 text-sm mb-6">Help us find the right tutor for you.</p>
              <div className="space-y-5">
                <Field label="Language you want to learn" error={errors.targetLanguage}>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                    <input type="text" placeholder={form.targetLanguage || "Search a language..."} value={langSearch}
                      onChange={e => { setLangSearch(e.target.value); if (e.target.value) set("targetLanguage", ""); }}
                      onFocus={() => setLangSearch(form.targetLanguage || "")}
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-indigo-200"
                      style={{ background: form.targetLanguage && !langSearch ? "#e0e7ff" : "#f9fafb", borderColor: form.targetLanguage && !langSearch ? "#6366f1" : "#e5e7eb", color: form.targetLanguage && !langSearch ? "#6366f1" : "#374151" }} />
                  </div>
                  {langSearch && (
                    <div className="mt-1 rounded-xl overflow-hidden border border-gray-200 max-h-40 overflow-y-auto bg-white shadow-md">
                      {ALL_LANGUAGES.filter(l => l.toLowerCase().includes(langSearch.toLowerCase())).slice(0, 12).map(lang => (
                        <button key={lang} type="button" onClick={() => { set("targetLanguage", lang); setLangSearch(""); }}
                          className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-indigo-50 transition-colors" style={{ borderBottom: "1px solid #f3f4f6" }}>
                          {lang}
                        </button>
                      ))}
                    </div>
                  )}
                </Field>

                <Field label="Current level">
                  <select value={form.currentLevel} onChange={e => set("currentLevel", e.target.value)} className={inputCls(false)}>
                    <option value="">Select your level</option>
                    <option value="complete_beginner">Complete beginner</option>
                    <option value="beginner">Beginner (A1–A2)</option>
                    <option value="intermediate">Intermediate (B1–B2)</option>
                    <option value="advanced">Advanced (C1–C2)</option>
                    <option value="native">Near native</option>
                  </select>
                </Field>

                <Field label="Why do you want to learn?" icon={<Target className="w-4 h-4" />}>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {PURPOSES.map(p => (
                      <button key={p} type="button" onClick={() => set("learningPurpose", p)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium border transition-all"
                        style={{
                          background: form.learningPurpose === p ? "#e0e7ff" : "white",
                          color: form.learningPurpose === p ? "#6366f1" : "#6b7280",
                          border: `1px solid ${form.learningPurpose === p ? "#6366f1" : "#e5e7eb"}`,
                        }}>
                        {p}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
              {saveError && (
                <div className="mt-4 px-4 py-3 rounded-xl text-sm text-red-600 bg-red-50 border border-red-200">
                  {saveError}
                </div>
              )}
              <div className="flex gap-3 mt-4">
                <BackBtn onClick={() => setStep("location")} />
                <button onClick={handleFinish} disabled={saving}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white transition hover:opacity-90"
                  style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
                  {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : <>Complete Setup <ArrowRight className="w-4 h-4" /></>}
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-gray-400 text-xs mt-5">
          Your information is encrypted and never shared with third parties
        </p>
      </div>
    </div>
  );
}

/* ── helpers ── */
const inputCls = (err: boolean) =>
  `w-full px-4 py-3 rounded-xl text-sm border focus:outline-none focus:ring-2 transition-all ${
    err ? "border-red-300 focus:ring-red-200 bg-red-50" : "border-gray-200 focus:ring-indigo-200 bg-gray-50"
  } text-gray-800`;

function Field({ label, icon, children, error, optional }: {
  label: string; icon?: React.ReactNode; children: React.ReactNode;
  error?: string; optional?: boolean;
}) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 mb-1.5">
        {icon && <span className="text-gray-400">{icon}</span>}
        {label}
        {optional && <span className="text-gray-400 font-normal">(optional)</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}

function BackBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="px-5 py-3 rounded-xl text-sm font-medium text-gray-500 hover:text-gray-700 border border-gray-200 hover:border-gray-300 transition">
      ← Back
    </button>
  );
}

function NextBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white transition hover:opacity-90"
      style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
      Continue <ArrowRight className="w-4 h-4" />
    </button>
  );
}
