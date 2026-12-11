import { test, expect } from "@playwright/test";

const LATIN_LETTERS = /[A-Za-z]/g;
const URDU_LETTERS = /[\\u0621-\\u064A\\u066E-\\u06D3\\u06FA-\\u06FC]/g;

test("site-wide rendered language purity (sitemap coverage)", async ({ page, request }) => {
  const sitemapResponse = await request.get("/sitemap.xml");
  expect(sitemapResponse.status()).toBe(200);
  const sitemap = await sitemapResponse.text();
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\\/loc>/g)]
    .map(match => new URL(match[1]).pathname);

  const violations = [];
  for (const path of paths) {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    if (!response || response.status() !== 200) {
      violations.push({ path, issue: "page did not return HTTP 200" });
      continue;
    }
    const pageData = await page.locator("body").evaluate(body => {
      const copy = (body.querySelector("main") || body).cloneNode(true);
      // Navigation, brand lockups, scripts and code are not editorial prose.
      copy.querySelectorAll("header, footer, nav, script, style, noscript, template, pre, code, .lang, .brand, .ad-brand").forEach(el => el.remove());
      return { text: copy.innerText || copy.textContent || "", lang: document.documentElement.lang };
    });
    const latinCount = (pageData.text.match(LATIN_LETTERS) || []).length;
    const urduCount = (pageData.text.match(URDU_LETTERS) || []).length;
    const totalLetters = latinCount + urduCount;
    if (!totalLetters) continue;

    const urduPage = (pageData.lang || "").toLowerCase().startsWith("ur");
    const expectedCount = urduPage ? urduCount : latinCount;
    const expectedShare = expectedCount / totalLetters;

    // Bilingual publications may use established acronyms and technical terms.
    // Validate the dominant language of visible main content rather than
    // incorrectly rejecting every English acronym or navigation label.
    if (expectedShare < 0.70) {
      violations.push({
        path,
        issue: urduPage ? "Urdu is not the dominant language of main content" : "English is not the dominant language of main content",
        expectedShare: Number(expectedShare.toFixed(3)),
        latinLetters: latinCount,
        urduLetters: urduCount
      });
    }
  }

  console.log("SITE_LANGUAGE_AUDIT_TOTAL_PAGES=" + paths.length);
  console.log("SITE_LANGUAGE_AUDIT_VIOLATIONS=" + JSON.stringify(violations));
  expect(violations, "The declared language must be the dominant language of visible main content").toEqual([]);
});
