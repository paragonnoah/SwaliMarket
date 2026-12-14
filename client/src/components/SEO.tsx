import { useEffect } from "react";

interface SEOProps {
  title?: string;
  description?: string;
  canonical?: string;
  noindex?: boolean;
  image?: string;
  type?: "website" | "profile";
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

const SITE = "LinguaMarket";
const DEFAULT_DESC = "Book 1-on-1 sessions with verified native speakers of Spanish, French, Mandarin, Arabic, Swahili, Hindi, Japanese, Portuguese and 100+ languages. Tutors earn $20/hr.";

export default function SEO({ title, description, canonical, noindex = false, image = "https://linguamarket.org/og-image.png", type = "website", jsonLd }: SEOProps) {
  const fullTitle = title ? `${title} | ${SITE}` : `${SITE} — Learn Any Language Online`;
  const desc = description || DEFAULT_DESC;

  useEffect(() => {
    document.title = fullTitle;

    const setMeta = (selector: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement("meta");
        const attr = selector.includes("property=") ? "property" : "name";
        el.setAttribute(attr, selector.match(/["']([^"']+)["']/)?.[1] || "");
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };

    setMeta('meta[name="robots"]', noindex ? "noindex, nofollow" : "index, follow");
    setMeta('meta[name="description"]', desc);
    setMeta('meta[property="og:title"]', fullTitle);
    setMeta('meta[property="og:description"]', desc);
    setMeta('meta[property="og:type"]', type);
    setMeta('meta[property="og:image"]', image);
    setMeta('meta[name="twitter:title"]', fullTitle);
    setMeta('meta[name="twitter:description"]', desc);
    setMeta('meta[name="twitter:image"]', image);

    if (canonical) {
      setMeta('meta[property="og:url"]', canonical);
      let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "canonical";
        document.head.appendChild(link);
      }
      link.href = canonical;
    }

    document.querySelectorAll('script[data-page-json-ld="true"]').forEach(node => node.remove());
    if (jsonLd) {
      const values = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
      for (const value of values) {
        const script = document.createElement("script");
        script.type = "application/ld+json";
        script.dataset.pageJsonLd = "true";
        script.text = JSON.stringify(value).replace(/</g, "\\u003c");
        document.head.appendChild(script);
      }
    }
  }, [fullTitle, desc, canonical, noindex, image, type, jsonLd]);

  return null;
}
