import { test, expect } from "@playwright/test";

const GA_ID = "G-L4T240RQDK";

function isGARequest(rawUrl) {
  const url = new URL(rawUrl);
  const isLoader = url.hostname.endsWith("googletagmanager.com")
    && url.pathname === "/gtag/js"
    && url.searchParams.get("id") === GA_ID;
  const isCollection = (url.hostname.endsWith("google-analytics.com")
    || url.hostname.endsWith("analytics.google.com"))
    && url.pathname.includes("/g/collect");
  return isLoader || isCollection;
}

// ConsentLayer renders its banner inside a closed shadow root. Playwright's
// role/text locators cannot pierce that closed root, so target the visible
// action by its stable wide-bar layout coordinates and verify the banner
// collapses. Keep the live network assertions as the actual consent proof.
async function chooseConsent(page, choice) {
  const host = page.locator("[data-consentlayer]").first();
  await expect(host).toBeVisible({ timeout: 20000 });
  const box = await host.boundingBox();
  const viewport = page.viewportSize();
  if (!box || !viewport || box.height < 20) {
    throw new Error("ConsentLayer banner host is not visible or has no measurable size.");
  }

  const xRatio = choice === "accept" ? 0.925 : 0.775;
  await page.mouse.click(viewport.width * xRatio, box.y + box.height / 2);
  await expect.poll(
    async () => {
      const current = await host.boundingBox().catch(() => null);
      return !current || current.height < box.height * 0.5;
    },
    { timeout: 5000, message: "ConsentLayer banner should collapse after " + choice }
  ).toBeTruthy();
}

async function openFreshPage(browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const requests = [];
  page.on("request", request => {
    if (isGARequest(request.url())) requests.push(request.url());
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-consentlayer]").first()).toBeVisible({ timeout: 20000 });
  return { context, page, requests };
}

test.describe("Live consent-first GA4 network control", () => {
  test("rejecting optional cookies keeps GA4 requests blocked", async ({ browser }) => {
    const { context, page, requests } = await openFreshPage(browser);
    try {
      await page.waitForTimeout(1500);
      expect(requests, "GA4 must not load before a consent choice").toEqual([]);
      await chooseConsent(page, "reject");
      await page.waitForTimeout(2500);
      expect(requests, "GA4 must remain blocked after rejection").toEqual([]);
    } finally {
      await context.close();
    }
  });

  test("accepting optional cookies enables GA4", async ({ browser }) => {
    const { context, page, requests } = await openFreshPage(browser);
    try {
      await chooseConsent(page, "accept");
      await expect.poll(
        () => requests.some(url => url.includes("googletagmanager.com/gtag/js?id=" + GA_ID)),
        { timeout: 15000, message: "GA4 loader should be requested only after consent" }
      ).toBeTruthy();
    } finally {
      await context.close();
    }
  });
});
