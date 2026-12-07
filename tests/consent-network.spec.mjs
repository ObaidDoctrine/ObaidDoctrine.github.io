import { test, expect } from "@playwright/test";

const GA_ID = "G-L4T240RQDK";
const GA_REQUEST = /googletagmanager\.com\/gtag\/js\?id=G-L4T240RQDK|(?:google-analytics|analytics)\.com\/g\/collect/i;

async function findConsentButton(page, name, timeout = 15000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    for (const frame of page.frames()) {
      const button = frame.getByRole("button", { name });
      if (await button.isVisible().catch(() => false)) return button;
    }
    await page.waitForTimeout(200);
  }
  throw new Error("Consent button not found in the page or its frames: " + name);
}

async function openFreshPage(browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const requests = [];
  page.on("request", request => {
    if (GA_REQUEST.test(request.url())) requests.push(request.url());
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const rejectButton = await findConsentButton(
    page,
    /Reject optional cookies|اختیاری کوکیز مسترد کریں/i
  );
  return { context, page, requests, rejectButton };
}

test.describe("Live consent-first GA4 network control", () => {
  test("rejecting optional cookies keeps GA4 requests blocked", async ({ browser }) => {
    const { context, page, requests, rejectButton } = await openFreshPage(browser);
    try {
      await page.waitForTimeout(1500);
      expect(requests, "GA4 must not load before a consent choice").toEqual([]);
      await rejectButton.click();
      await page.waitForTimeout(2500);
      expect(requests, "GA4 must remain blocked after rejection").toEqual([]);
    } finally {
      await context.close();
    }
  });

  test("accepting optional cookies enables GA4", async ({ browser }) => {
    const { context, page, requests } = await openFreshPage(browser);
    try {
      const acceptButton = await findConsentButton(page, /Accept optional cookies|اختیاری کوکیز قبول کریں/i);
      await acceptButton.click();
      await expect.poll(
        () => requests.some(url => url.includes("googletagmanager.com/gtag/js?id=" + GA_ID)),
        { timeout: 15000, message: "GA4 loader should be requested only after consent" }
      ).toBeTruthy();
    } finally {
      await context.close();
    }
  });
});
