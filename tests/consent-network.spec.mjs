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

// ConsentLayer renders its controls inside a closed shadow root. The flattened
// CDP document exposes those nodes as a flat list, not nested children.
async function findConsentButton(session, expected) {
  const { nodes } = await session.send("DOM.getFlattenedDocument", {
    depth: -1,
    pierce: true
  });
  const byId = new Map(nodes.map(node => [node.nodeId, node]));
  for (const button of nodes) {
    if (button.nodeName !== "BUTTON") continue;
    const attrs = button.attributes || [];
    const ownText = attrs.join(" ").toLowerCase();
    let descendantText = "";
    for (const node of nodes) {
      let parentId = node.parentId;
      while (parentId) {
        if (parentId === button.nodeId) {
          descendantText += " " + (node.nodeValue || "") + " " + (node.attributes || []).join(" ");
          break;
        }
        parentId = byId.get(parentId)?.parentId;
      }
    }
    if ((ownText + " " + descendantText).toLowerCase().includes(expected.toLowerCase())) {
      return button;
    }
  }
  return null;
}

async function chooseConsent(page, choice) {
  await expect(page.locator("[data-consentlayer]").first()).toBeVisible({ timeout: 20000 });
  const expected = choice === "accept" ? "Accept optional cookies" : "Reject optional cookies";
  const session = await page.context().newCDPSession(page);
  try {
    // The DOM domain must be enabled before requesting the flattened document.
    await session.send("DOM.enable");
    let button = null;
    await expect.poll(async () => {
      button = await findConsentButton(session, expected);
      return Boolean(button?.backendNodeId);
    }, { timeout: 10000, message: "Could not locate ConsentLayer button: " + expected }).toBeTruthy();

    const { object } = await session.send("DOM.resolveNode", {
      backendNodeId: button.backendNodeId
    });
    await session.send("Runtime.callFunctionOn", {
      objectId: object.objectId,
      functionDeclaration: "function () { this.click(); return true; }",
      returnByValue: true
    });
  } finally {
    await session.detach();
  }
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
