import { describe, expect, it } from "vitest";
import { renderSeoHtml } from "./_core/seo";

const template = `<!doctype html><html><head>
<title>Default</title>
<meta name="description" content="default" />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="https://linguamarket.org/" />
<meta property="og:type" content="website" />
<meta property="og:url" content="https://linguamarket.org/" />
<meta property="og:title" content="Default" />
<meta property="og:description" content="default" />
<meta name="twitter:title" content="Default" />
<meta name="twitter:description" content="default" />
<!--SEO_PAGE_JSON_LD-->
</head><body></body></html>`;

describe("server-rendered SEO", () => {
  it("serves unique indexable metadata and schema for a language page", async () => {
    const html = await renderSeoHtml(template, "/learn/swahili");
    expect(html).toContain("Learn Swahili Online with Verified Tutors | LinguaMarket");
    expect(html).toContain('rel="canonical" href="https://linguamarket.org/learn/swahili"');
    expect(html).toContain('content="index, follow, max-image-preview:large');
    expect(html).toContain('"@type":"Service"');
  });

  it("prevents private and unknown routes from being indexed", async () => {
    const privateHtml = await renderSeoHtml(template, "/learner/dashboard");
    const unknownHtml = await renderSeoHtml(template, "/page-that-does-not-exist");
    expect(privateHtml).toContain('content="noindex, nofollow"');
    expect(unknownHtml).toContain('content="noindex, nofollow"');
  });

  it("keeps one canonical URL when query parameters are present upstream", async () => {
    const html = await renderSeoHtml(template, "/tutors");
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).toContain('href="https://linguamarket.org/tutors"');
  });
});
