import { test, expect } from "@playwright/test";

const LATIN_WORD = /[A-Za-z]{2,}(?:['’-][A-Za-z]+)?/g;
const URDU_LETTER = /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FC]/g;
const APPROVED_LATIN_IN_URDU = new Set(["OBAID", "DOCTRINE"]);

test("site-wide rendered language purity (sitemap coverage)", async ({ page, request }) => {
  const sitemapResponse = await request.get("/sitemap.xml");
  expect(sitemapResponse.status()).toBe(200);
  const sitemap = await sitemapResponse.text();
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map(match => new URL(match[1]).pathname);

  const violations = [];
  for (const path of paths) {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    if (!response || response.status() !== 200) {
      violations.push({ path, issue: "page did not return HTTP 200" });
      continue;
    }
    const pageData = await page.locator("body").evaluate(body => {
      const copy = body.cloneNode(true);
      // Language names in the language picker identify the alternate version;
      // they are not body copy and are assessed separately as UI controls.
      copy.querySelectorAll(".lang").forEach(el => el.remove());
      return { text: copy.innerText, lang: document.documentElement.lang };
    });
    if ((pageData.lang || "").toLowerCase().startsWith("ur")) {
      const words = [...new Set((pageData.text.match(LATIN_WORD) || [])
        .filter(word => !APPROVED_LATIN_IN_URDU.has(word.toUpperCase())))];
      if (words.length) violations.push({ path, issue: "Latin words on Urdu page", words: words.slice(0, 40) });
    } else {
      const letters = [...new Set(pageData.text.match(URDU_LETTER) || [])];
      if (letters.length) violations.push({ path, issue: "Urdu-script letters on English page", letters });
    }
  }

  console.log("SITE_LANGUAGE_AUDIT_TOTAL_PAGES=" + paths.length);
  console.log("SITE_LANGUAGE_AUDIT_VIOLATIONS=" + JSON.stringify(violations));
  expect(violations, "Cross-language text must be removed from rendered pages").toEqual([]);
});
