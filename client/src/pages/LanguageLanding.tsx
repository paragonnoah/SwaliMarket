import SEO from "@/components/SEO";
import { findSeoLanguage, SEO_LANGUAGES } from "@shared/seoLanguages";
import { ArrowRight, CheckCircle, Globe, Shield, Video } from "lucide-react";
import { useParams } from "wouter";
import NotFound from "./NotFound";

export default function LanguageLanding() {
  const { slug = "" } = useParams<{ slug: string }>();
  const language = findSeoLanguage(slug);
  if (!language) return <NotFound />;

  const canonical = `https://linguamarket.org/learn/${language.slug}`;
  const title = `Learn ${language.name} Online with Verified Tutors`;
  const description = `Learn ${language.name} online in live 1-on-1 lessons with verified tutors. Choose your schedule, level and goals, then book securely on LinguaMarket.`;
  const tutorUrl = `/tutors?language=${encodeURIComponent(language.name)}`;
  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: `Online ${language.name} lessons`,
      description,
      provider: { "@type": "EducationalOrganization", name: "LinguaMarket", url: "https://linguamarket.org/" },
      areaServed: "Worldwide",
      serviceType: "Online language tutoring",
      url: canonical,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://linguamarket.org/" },
        { "@type": "ListItem", position: 2, name: "Language tutors", item: "https://linguamarket.org/tutors" },
        { "@type": "ListItem", position: 3, name: `Learn ${language.name}`, item: canonical },
      ],
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <SEO title={title} description={description} canonical={canonical} jsonLd={schemas} />
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <a href="/" aria-label="LinguaMarket home"><img src="/logo-horizontal.svg" alt="LinguaMarket" className="h-10" /></a>
          <a href="/tutors" className="text-sm font-semibold text-indigo-700">Browse all tutors</a>
        </div>
      </header>

      <section className="bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 px-5 py-20 text-white">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-4 text-sm font-bold uppercase tracking-widest text-indigo-300">Live online language lessons</p>
          <h1 className="text-4xl font-extrabold tracking-tight md:text-6xl">Learn {language.name} online with a verified tutor</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-300">Build real-world confidence through private lessons shaped around your level, schedule and goals.</p>
          <a href={tutorUrl} className="mt-8 inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-6 py-4 font-bold text-white shadow-lg hover:bg-indigo-400">Find {language.adjective} tutors <ArrowRight className="h-5 w-5" /></a>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-5 py-14 md:grid-cols-3">
        {[
          [Video, "Private live lessons", "Practise speaking directly with a tutor instead of relying only on recorded exercises."],
          [Shield, "Verified tutors", "Browse tutors whose identity and teaching account have been reviewed by LinguaMarket."],
          [Globe, "Learn from anywhere", "Choose an available time and join your lesson online from your preferred location."],
        ].map(([Icon, heading, copy]: any) => <article key={heading} className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"><Icon className="mb-4 h-7 w-7 text-indigo-600"/><h2 className="text-lg font-bold">{heading}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p></article>)}
      </section>

      <section className="mx-auto max-w-4xl px-5 pb-16">
        <div className="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200 md:p-12">
          <h2 className="text-3xl font-extrabold">What you can learn in {language.adjective} lessons</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {language.highlights.map(item => <li key={item} className="flex items-start gap-2 rounded-xl bg-indigo-50 p-4 font-medium text-indigo-950"><CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />{item}</li>)}
          </ul>
          <h2 className="mt-10 text-2xl font-bold">How online lessons work</h2>
          <ol className="mt-5 grid gap-4 text-slate-700 md:grid-cols-3">
            <li><strong className="block text-slate-950">1. Compare tutors</strong>Review languages, experience, rates and availability.</li>
            <li><strong className="block text-slate-950">2. Book securely</strong>Select a lesson time and complete payment through LinguaMarket.</li>
            <li><strong className="block text-slate-950">3. Start learning</strong>Meet online and work toward your personal language goals.</li>
          </ol>
        </div>
      </section>

      <section className="border-t bg-white px-5 py-12">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-xl font-bold">Explore other language lessons</h2>
          <nav aria-label="Other languages" className="mt-5 flex flex-wrap gap-3">
            {SEO_LANGUAGES.filter(item => item.slug !== language.slug).map(item => <a key={item.slug} href={`/learn/${item.slug}`} className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:border-indigo-400 hover:text-indigo-700">Learn {item.name}</a>)}
          </nav>
        </div>
      </section>
    </main>
  );
}
