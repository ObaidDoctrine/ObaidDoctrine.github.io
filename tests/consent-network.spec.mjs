import { test, expect } from "@playwright/test";

const GA_ID = "G-L4T240RQDK";
const GA_REQUEST = /googletagmanager\.com\/gtag\/js\?id=G-L4T240RQDK|(?:google-analytics|analytics)\.com\/g\/collect/i;

async function openFreshPage(browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const requests = [];
  page.on("request", request => {
    if (GA_REQUEST.test(request.url())) requests.push(request.url());
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: /Reject optional cookies/i })).toBeVisible();
  return { context, page, requests };
}

test.describe("Live consent-first GA4 network control", () => {
  test("rejecting optional cookies keeps GA4 requests blocked", async ({ browser }) => {
    const { context, page, requests } = await openFreshPage(browser);
    try {
      await page.waitForTimeout(1500);
      expect(requests, "GA4 must not load before a consent choice").toEqual([]);
      await page.getByRole("button", { name: /Reject optional cookies/i }).click();
      await page.waitForTimeout(2500);
      expect(requests, "GA4 must remain blocked after rejection").toEqual([]);
    } finally {
      await context.close();
    }
  });

  test("accepting optional cookies enables GA4", async ({ browser }) => {
    const { context, page, requests } = await openFreshPage(browser);
    try {
      await page.getByRole("button", { name: /Accept optional cookies/i }).click();
      await expect.poll(
        () => requests.some(url => url.includes("googletagmanager.com/gtag/js?id=" + GA_ID)),
        { timeout: 15000, message: "GA4 loader should be requested only after consent" }
      ).toBeTruthy();
    } finally {
      await context.close();
    }
  });
});
