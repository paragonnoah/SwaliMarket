import { and, eq, or } from "drizzle-orm";
import { SEO_LANGUAGES, findSeoLanguage } from "../../shared/seoLanguages";
import { getDb } from "../db";
import { tutorProfiles, tutorVerifications, users } from "../../drizzle/schema";

const ORIGIN = "https://linguamarket.org";
const DEFAULT_IMAGE = `${ORIGIN}/og-image.png`;

type SeoPage = {
  title: string;
  description: string;
  canonical: string;
  robots?: string;
  type?: "website" | "profile";
  schema?: Record<string, unknown> | Array<Record<string, unknown>>;
};

const staticPages: Record<string, SeoPage> = {
  "/": {
    title: "Learn Any Language Online with 1-on-1 Tutors | LinguaMarket",
    description: "Book live 1-on-1 language lessons with verified tutors in English, Spanish, French, Swahili, Mandarin, Arabic and 100+ languages.",
    canonical: `${ORIGIN}/`,
    schema: [
      { "@context": "https://schema.org", "@type": "EducationalOrganization", name: "LinguaMarket", url: `${ORIGIN}/`, logo: `${ORIGIN}/logo-horizontal.svg`, email: "support@linguamarket.org", description: "Online marketplace connecting language learners with verified tutors worldwide." },
      { "@context": "https://schema.org", "@type": "WebSite", name: "LinguaMarket", url: `${ORIGIN}/`, potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${ORIGIN}/tutors?language={search_term_string}` }, "query-input": "required name=search_term_string" } },
    ],
  },
  "/tutors": { title: "Find Verified Online Language Tutors | LinguaMarket", description: "Compare verified online tutors for English, Spanish, French, Mandarin, Arabic, Swahili and 100+ languages, then book a live lesson.", canonical: `${ORIGIN}/tutors`, schema: { "@context": "https://schema.org", "@type": "CollectionPage", name: "Verified online language tutors", url: `${ORIGIN}/tutors` } },
  "/support": { title: "Language Lessons Help & Payment Support | LinguaMarket", description: "Find answers about tutor registration, identity verification, online lessons, payments, cancellations and LinguaMarket account support.", canonical: `${ORIGIN}/support` },
  "/terms": { title: "Terms of Service | LinguaMarket", description: "Read the LinguaMarket terms covering language lessons, tutor and learner responsibilities, payments, cancellations and platform rules.", canonical: `${ORIGIN}/terms` },
  "/privacy": { title: "Privacy Policy | LinguaMarket", description: "Learn how LinguaMarket collects, uses and protects personal information for learners, tutors, verification and online payments.", canonical: `${ORIGIN}/privacy` },
};

const privatePrefixes = ["/admin", "/learner/", "/tutor/dashboard", "/tutor/edit-profile", "/tutor/verification", "/tutor/registration-fee", "/book-session/", "/review/", "/login", "/forgot-password", "/reset-password", "/verify-email", "/role-selection"];

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]!);
}

function safeJson(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

async function tutorPage(pathname: string): Promise<SeoPage | null> {
  const match = pathname.match(/^\/tutor\/(\d+)$/);
  if (!match) return null;
  const tutorId = Number(match[1]);
  const database = await getDb();
  if (!database) return null;
  const [row] = await database.select({ name: users.name, bio: tutorProfiles.bio, languages: tutorProfiles.languages, hourlyRate: tutorProfiles.hourlyRate })
    .from(tutorProfiles)
    .innerJoin(users, eq(users.id, tutorProfiles.userId))
    .innerJoin(tutorVerifications, eq(tutorVerifications.userId, users.id))
    .where(and(eq(users.id, tutorId), eq(users.userType, "tutor"), eq(users.accountTier, "pro"), eq(tutorProfiles.isVerified, true), eq(tutorVerifications.overallStatus, "verified"), or(eq(users.role, "user"), eq(users.role, "admin"))))
    .limit(1);
  if (!row) return null;
  let languages: string[] = [];
  try { languages = JSON.parse(row.languages || "[]"); } catch {}
  const specialty = languages.slice(0, 2).join(" & ") || "Language";
  const name = row.name || "Verified tutor";
  const canonical = `${ORIGIN}${pathname}`;
  const description = row.bio?.trim()
    ? row.bio.trim().replace(/\s+/g, " ").slice(0, 155)
    : `Book a live 1-on-1 ${specialty} lesson with ${name}, a verified tutor on LinguaMarket.`;
  return {
    title: `${name} - ${specialty} Tutor | LinguaMarket`, description, canonical, type: "profile",
    schema: {
      "@context": "https://schema.org", "@type": "Person", name, description,
      url: canonical, knowsLanguage: languages,
      hasOccupation: { "@type": "Occupation", name: "Online language tutor" },
    },
  };
}

async function resolvePage(pathname: string): Promise<SeoPage> {
  if (staticPages[pathname]) return staticPages[pathname];
  const languageMatch = pathname.match(/^\/learn\/([a-z-]+)$/);
  if (languageMatch) {
    const language = findSeoLanguage(languageMatch[1]);
    if (language) {
      const canonical = `${ORIGIN}/learn/${language.slug}`;
      const description = `Learn ${language.name} online in live 1-on-1 lessons with verified tutors. Choose your schedule, level and goals, then book securely.`;
      return { title: `Learn ${language.name} Online with Verified Tutors | LinguaMarket`, description, canonical, schema: { "@context": "https://schema.org", "@type": "Service", name: `Online ${language.name} lessons`, serviceType: "Online language tutoring", areaServed: "Worldwide", provider: { "@type": "EducationalOrganization", name: "LinguaMarket", url: `${ORIGIN}/` }, url: canonical } };
    }
  }
  const tutor = await tutorPage(pathname);
  if (tutor) return tutor;
  const isPrivate = privatePrefixes.some(prefix => pathname === prefix || pathname.startsWith(prefix));
  return { title: "LinguaMarket", description: "Learn and teach languages online with LinguaMarket.", canonical: `${ORIGIN}${pathname}`, robots: "noindex, nofollow" };
}

function replaceMeta(html: string, selector: RegExp, replacement: string) {
  return selector.test(html) ? html.replace(selector, replacement) : html.replace("</head>", `  ${replacement}\n</head>`);
}

export async function renderSeoHtml(template: string, pathname: string) {
  const page = await resolvePage(pathname);
  const title = `<title>${escapeHtml(page.title)}</title>`;
  let html = template.replace(/<title>[\s\S]*?<\/title>/i, title);
  const values: Array<[RegExp, string]> = [
    [/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${escapeHtml(page.description)}" />`],
    [/<meta\s+name=["']robots["'][^>]*>/i, `<meta name="robots" content="${page.robots || "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"}" />`],
    [/<link\s+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${escapeHtml(page.canonical)}" />`],
    [/<meta\s+property=["']og:type["'][^>]*>/i, `<meta property="og:type" content="${page.type || "website"}" />`],
    [/<meta\s+property=["']og:url["'][^>]*>/i, `<meta property="og:url" content="${escapeHtml(page.canonical)}" />`],
    [/<meta\s+property=["']og:title["'][^>]*>/i, `<meta property="og:title" content="${escapeHtml(page.title)}" />`],
    [/<meta\s+property=["']og:description["'][^>]*>/i, `<meta property="og:description" content="${escapeHtml(page.description)}" />`],
    [/<meta\s+name=["']twitter:title["'][^>]*>/i, `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`],
    [/<meta\s+name=["']twitter:description["'][^>]*>/i, `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`],
  ];
  for (const [pattern, replacement] of values) html = replaceMeta(html, pattern, replacement);
  const schemas = page.schema ? (Array.isArray(page.schema) ? page.schema : [page.schema]) : [];
  const schemaTags = schemas.map(schema => `<script type="application/ld+json">${safeJson(schema)}</script>`).join("\n    ");
  return html.replace("<!--SEO_PAGE_JSON_LD-->", schemaTags);
}

function xmlEscape(value: string) { return escapeHtml(value); }

export async function buildSitemapXml() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${ORIGIN}/`, freq: "weekly", priority: "1.0" },
    { loc: `${ORIGIN}/tutors`, freq: "daily", priority: "0.9" },
    { loc: `${ORIGIN}/support`, freq: "monthly", priority: "0.6" },
    { loc: `${ORIGIN}/terms`, freq: "yearly", priority: "0.3" },
    { loc: `${ORIGIN}/privacy`, freq: "yearly", priority: "0.3" },
    ...SEO_LANGUAGES.map(language => ({ loc: `${ORIGIN}/learn/${language.slug}`, freq: "weekly", priority: "0.8" })),
  ];
  const database = await getDb();
  if (database) {
    const tutors = await database.select({ id: users.id, updatedAt: tutorProfiles.updatedAt }).from(tutorProfiles)
      .innerJoin(users, eq(users.id, tutorProfiles.userId)).innerJoin(tutorVerifications, eq(tutorVerifications.userId, users.id))
      .where(and(eq(users.userType, "tutor"), eq(users.accountTier, "pro"), eq(tutorProfiles.isVerified, true), eq(tutorVerifications.overallStatus, "verified"), or(eq(users.role, "user"), eq(users.role, "admin"))));
    for (const tutor of tutors) urls.push({ loc: `${ORIGIN}/tutor/${tutor.id}`, freq: "weekly", priority: "0.7" });
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(url => `  <url><loc>${xmlEscape(url.loc)}</loc><lastmod>${today}</lastmod><changefreq>${url.freq}</changefreq><priority>${url.priority}</priority></url>`).join("\n")}\n</urlset>`;
}
