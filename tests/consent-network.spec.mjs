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

function nodeText(node) {
  let value = node.nodeValue || "";
  for (const child of node.children || []) value += " " + nodeText(child);
  for (const child of node.shadowRoots || []) value += " " + nodeText(child);
  return value;
}

function findConsentButton(node, expected) {
  if (node.nodeName === "BUTTON") {
    const attrs = node.attributes || [];
    const attrText = [];
    for (let i = 0; i < attrs.length; i += 2) attrText.push(attrs[i + 1]);
    const text = (nodeText(node) + " " + attrText.join(" ")).toLowerCase();
    if (text.includes(expected.toLowerCase())) return node;
  }
  for (const child of node.children || []) {
    const found = findConsentButton(child, expected);
    if (found) return found;
  }
  for (const child of node.shadowRoots || []) {
    const found = findConsentButton(child, expected);
    if (found) return found;
  }
  return null;
}

// ConsentLayer uses a closed shadow root. Chromium's CDP DOM inspection with
// pierce:true can locate its actual labelled button without guessing screen
// coordinates. Click the resolved backend node, then verify the banner closes.
async function chooseConsent(page, choice) {
  const host = page.locator("[data-consentlayer]").first();
  await expect(host).toBeVisible({ timeout: 20000 });
  const expected = choice === "accept" ? "Accept optional cookies" : "Reject optional cookies";
  const session = await page.context().newCDPSession(page);
  try {
    let button = null;
    await expect.poll(async () => {
      const { root } = await session.send("DOM.getDocument", { depth: -1, pierce: true });
      button = findConsentButton(root, expected);
      return Boolean(button?.backendNodeId);
    }, { timeout: 10000, message: "Could not locate ConsentLayer button: " + expected }).toBeTruthy();

    const { object } = await session.send("DOM.resolveNode", {
      backendNodeId: button.backendNodeId
    });
    await session.send("Runtime.callFunctionOn", {
      objectId: object.objectId,
      functionDeclaration: "function () { this.click(); }",
      returnByValue: true
    });
  } finally {
    await session.detach();
  }
  await expect.poll(
    async () => {
      const current = await host.boundingBox().catch(() => null);
      return !current || current.height < 20;
    },
    { timeout: 10000, message: "ConsentLayer banner should close after " + choice }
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
