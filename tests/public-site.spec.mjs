import { test, expect, devices } from "@playwright/test";

const BASE = process.env.PLAYWRIGHT_TEST_BASE_URL || "https://www.obaiddoctrine.com";

const englishTests = [
  "emotional-intelligence",
  "communication-style",
  "self-awareness",
  "conflict-style",
  "motivation-goals",
  "decision-making-style",
  "relationship-communication",
  "resilience-adaptability",
  "stress-response",
  "personality-traits",
];

const authRoutes = [
  "/account/",
  "/account/login/",
  "/account/signup/",
  "/account/register/",
  "/account/forgot-password/",
  "/account/reset-password/",
  "/account/logout/",
  "/account/profile/",
  "/member/",
  "/member/dashboard/",
  "/ur/account/",
  "/ur/account/login/",
  "/ur/account/signup/",
  "/ur/account/register/",
  "/ur/account/forgot-password/",
  "/ur/account/reset-password/",
  "/ur/account/logout/",
  "/ur/account/profile/",
  "/ur/member/",
  "/ur/member/dashboard/",
];


async function dismissConsentBanner(page) {
  // The local Playwright server cannot exercise ConsentLayer's real consent UI:
  // the CMP injects a cross-origin/encapsulated overlay whose buttons are not
  // exposed to the local page's role/text locators. Hide only that third-party
  // overlay in this local functional suite so it cannot cover the test controls.
  // The separate production GA4 network-consent workflow remains responsible
  // for verifying real Accept/Reject behavior; this is not a consent test.
  const banner = page.locator("[data-consentlayer]").first();
  if (await banner.isVisible().catch(() => false)) {
    await banner.evaluate(el => el.style.setProperty("display", "none", "important"));
    await expect(banner).toBeHidden();
    return true;
  }
  return false;
}

async function assertPublicPage(page, path) {
  // Keep the local functional suite deterministic: do not load the external
  // ConsentLayer overlay on the local test server. Real production consent
  // acceptance/rejection and GA4 network blocking are tested in the dedicated
  // live-consent workflow, not by these UI interaction tests.
  if (!page.__odConsentLayerRouteInstalled) {
    await page.route("https://b.consentlayer.com/**", route => route.abort());
    page.__odConsentLayerRouteInstalled = true;
  }
  const errors = [];
  const failedStylesheets = [];
  const baseOrigin = new URL(BASE).origin;
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", response => {
    const resourceUrl = new URL(response.url());
    if (resourceUrl.origin === baseOrigin && /\\.css$/i.test(resourceUrl.pathname) && response.status() >= 400) {
      failedStylesheets.push(`${response.status()} ${response.url()}`);
    }
  });
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response, `No response for ${path}`).not.toBeNull();
  expect(response.status(), `HTTP status for ${path}`).toBe(200);
  expect(failedStylesheets, `Failed local stylesheets on ${path}`).toEqual([]);

  const forbiddenLinks = await page.locator('a[href*="/account/"], a[href*="/member/"]').evaluateAll(
    els => els.map(e => e.getAttribute("href"))
  );
  expect(forbiddenLinks, `Auth/member links on ${path}`).toEqual([]);

  const forbiddenScripts = await page.locator("script[src]").evaluateAll(els =>
    els.map(e => e.getAttribute("src")).filter(src =>
      /(^|\/)(account|member)\/|firebase/i.test(src || "")
    )
  );
  expect(forbiddenScripts, `Auth scripts on ${path}`).toEqual([]);

  expect(errors, `Uncaught page errors on ${path}`).toEqual([]);
}

test.describe("Public website smoke coverage", () => {
  test("English homepage is public and account-free", async ({ page }) => {
    await assertPublicPage(page, "/");
    await expect(page.locator("h1")).toContainText("Understand the Mind.");
    await expect(page.locator(".hero-copy > .eyebrow")).toContainText("BETTER MIND • BETTER CHARACTER • BETTER LIFE");
    await expect(page.locator('a[href="/mind-tests/"]:visible').first()).toBeVisible();
  });

  test("homepage desktop-to-mobile visual viewport matrix", async ({ page }, testInfo) => {
    const viewports = [
      { width: 1920, height: 1080, label: "1920x1080" },
      { width: 1600, height: 900, label: "1600x900" },
      { width: 1440, height: 900, label: "1440x900" },
      { width: 1366, height: 768, label: "1366x768" },
      { width: 1024, height: 768, label: "1024x768" },
      { width: 768, height: 1024, label: "768x1024" },
      { width: 390, height: 844, label: "390x844" },
      { width: 360, height: 800, label: "360x800" },
    ];
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await expect(page.locator(".hero h1")).toBeVisible();
      const layout = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        hero: document.querySelector(".hero").getBoundingClientRect().width,
        heading: document.querySelector(".hero h1").getBoundingClientRect().width,
        navVisible: getComputedStyle(document.querySelector(".site-header > .nav")).display !== "none",
        mobileVisible: getComputedStyle(document.querySelector(".site-header > .mobile")).display !== "none",
      }));
      expect(layout.document, "No horizontal overflow at " + viewport.label).toBeLessThanOrEqual(layout.viewport);
      expect(layout.hero).toBeGreaterThan(0);
      if (viewport.width >= 1366) {
        expect(layout.navVisible, "Desktop navigation visible at " + viewport.label).toBeTruthy();
        expect(layout.mobileVisible, "Mobile menu hidden at " + viewport.label).toBeFalsy();
      } else {
        expect(layout.mobileVisible, "Mobile navigation available at " + viewport.label).toBeTruthy();
      }
      await testInfo.attach("homepage-" + viewport.label + ".png", {
        body: await page.screenshot({ animations: "disabled" }),
        contentType: "image/png",
      });
    }
    for (const viewport of [{ width: 1440, height: 900, label: "desktop" }, { width: 390, height: 844, label: "mobile" }]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/ur/", { waitUntil: "domcontentloaded" });
      const rtl = await page.evaluate(() => ({
        direction: getComputedStyle(document.body).direction,
        document: document.documentElement.scrollWidth,
        viewport: document.documentElement.clientWidth,
      }));
      expect(rtl.direction).toBe("rtl");
      expect(rtl.document, "No Urdu horizontal overflow at " + viewport.label).toBeLessThanOrEqual(rtl.viewport);
      await testInfo.attach("urdu-homepage-" + viewport.label + ".png", {
        body: await page.screenshot({ animations: "disabled" }),
        contentType: "image/png",
      });
    }
  });

  test("GA4 loader and inline config are blocked until statistics consent on representative pages", async ({ page }) => {
    for (const path of ["/", "/ur/mind-tests/emotional-intelligence/", "/articles/attachment-in-relationships/"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const analytics = await page.evaluate(() => {
        const loader = document.querySelector('script[src*="googletagmanager.com/gtag/js"]');
        const configs = [...document.querySelectorAll('script[type="text/plain"][data-cl-category="statistics"]')]
          .filter(script => script.textContent.includes("gtag('config', 'G-L4T240RQDK')"));
        return {
          loaderType: loader?.getAttribute("type") || null,
          loaderCategory: loader?.getAttribute("data-cl-category") || null,
          configCount: configs.length,
          configType: configs[0]?.getAttribute("type") || null,
          configCategory: configs[0]?.getAttribute("data-cl-category") || null,
        };
      });
      expect(analytics.loaderType, "GA4 loader must be inert on " + path).toBe("text/plain");
      expect(analytics.loaderCategory).toBe("statistics");
      expect(analytics.configCount).toBe(1);
      expect(analytics.configType).toBe("text/plain");
      expect(analytics.configCategory).toBe("statistics");
    }
  });

  test("English and Urdu homepage heroes use the teal brand system and correct direction", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const item of [{ path: "/", direction: "ltr" }, { path: "/ur/", direction: "rtl" }]) {
      await page.goto(item.path, { waitUntil: "domcontentloaded" });
      const palette = await page.evaluate(() => ({
        direction: getComputedStyle(document.body).direction,
        heading: getComputedStyle(document.querySelector(".hero h1")).color,
        accent: getComputedStyle(document.querySelector(".hero h1 .accent")).backgroundColor,
        primary: getComputedStyle(document.querySelector(".hero .primary")).backgroundColor,
        primaryText: getComputedStyle(document.querySelector(".hero .primary")).color,
        ghost: getComputedStyle(document.querySelector(".hero .ghost")).backgroundColor,
        ghostText: getComputedStyle(document.querySelector(".hero .ghost")).color,
        mapPosition: document.querySelector(".hero-map") ? getComputedStyle(document.querySelector(".hero-map")).position : "absent",
        mapStroke: document.querySelector(".hero-map .map-line") ? getComputedStyle(document.querySelector(".hero-map .map-line")).stroke : "absent",
      }));
      expect(palette.direction).toBe(item.direction);
      expect(palette.heading).toBe("rgb(18, 59, 58)");
      expect(palette.accent).not.toBe("rgb(232, 117, 42)");
      expect(palette.primary).not.toBe("rgb(232, 117, 42)");
      expect(palette.primaryText).not.toBe("rgb(23, 23, 23)");
      expect(palette.ghost).toBe("rgb(255, 255, 255)");
      expect(palette.ghostText).not.toBe("rgb(23, 23, 23)");
      if (item.path === "/ur/") {
        expect(palette.mapPosition).toBe("absolute");
        expect(palette.mapStroke).not.toBe("rgb(186, 81, 10)");
      } else {
        expect(palette.mapPosition).toBe("absent");
      }
      if (item.path === "/") {
        const criticalCss = await page.locator("#od-critical-css").textContent();
        expect(criticalCss).not.toContain("#E8752A");
        expect(criticalCss).not.toContain("#31543A");
      }
    }
  });

  test("English and Urdu homepage mobile heroes hide decorative maps without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ["/", "/ur/"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const layout = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
        mapDisplay: document.querySelector(".hero-map") ? getComputedStyle(document.querySelector(".hero-map")).display : "absent",
      }));
      expect(["none", "absent"]).toContain(layout.mapDisplay);
      expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewport);
    }
  });

  test("featured homepage Mind Test cards meet WCAG AA contrast in default, hover and focus states", async ({ page }) => {
    await assertPublicPage(page, "/");
    const cards = page.locator(".home-page .mind-feature .test-card");
    await expect(cards).toHaveCount(5);

    const inspect = async card => card.evaluate(el => {
      const rgb = value => {
        const m = value.match(/[0-9.]+/g);
        return m ? m.slice(0, 3).map(Number) : null;
      };
      const luminance = color => {
        const channels = rgb(color);
        if (!channels) return null;
        const linear = channels.map(v => {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
      };
      const ratio = (foreground, background) => {
        const a = luminance(foreground), b = luminance(background);
        return a === null || b === null ? null : (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      };
      const style = getComputedStyle(el);
      const title = el.querySelector("strong");
      const description = el.querySelector(":scope > span:last-child");
      const badge = el.querySelector(".test-no");
      return {
        background: style.backgroundColor,
        cardText: style.color,
        titleColor: title ? getComputedStyle(title).color : null,
        descriptionColor: description ? getComputedStyle(description).color : null,
        badgeColor: badge ? getComputedStyle(badge).color : null,
        badgeBackground: badge ? getComputedStyle(badge).backgroundColor : null,
        ratios: {
          card: ratio(style.color, style.backgroundColor),
          title: title ? ratio(getComputedStyle(title).color, style.backgroundColor) : null,
          description: description ? ratio(getComputedStyle(description).color, style.backgroundColor) : null,
          badge: badge ? ratio(getComputedStyle(badge).color, getComputedStyle(badge).backgroundColor) : null,
        },
      };
    });

    for (const card of await cards.all()) {
      const colors = await inspect(card);
      expect(colors.background).toBe("rgb(255, 255, 255)");
      expect(colors.cardText).toBe("rgb(18, 59, 58)");
      expect(colors.titleColor).toBe("rgb(18, 59, 58)");
      expect(colors.descriptionColor).not.toBe("rgb(98, 86, 78)");
      expect(colors.badgeBackground).not.toBe("rgb(232, 117, 42)");
      for (const [element, contrast] of Object.entries(colors.ratios)) {
        expect(contrast, `${element} contrast ratio: ${contrast}`).not.toBeNull();
        expect(contrast, `${element} must meet WCAG 2.2 AA`).toBeGreaterThanOrEqual(4.5);
      }

      await card.hover();
      const hovered = await inspect(card);
      expect(hovered.background).toBe("rgb(255, 255, 255)");
      expect(hovered.ratios.description).toBeGreaterThanOrEqual(4.5);

      await card.focus();
      const focus = await card.evaluate(el => ({
        visible: getComputedStyle(el).outlineStyle !== "none" && parseFloat(getComputedStyle(el).outlineWidth) >= 3,
        color: getComputedStyle(el).outlineColor,
      }));
      expect(focus.visible, "keyboard focus outline must be visible").toBeTruthy();
    }
  });

  test("featured homepage Mind Test cards remain readable on mobile", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    try {
      const page = await context.newPage();
      await assertPublicPage(page, "/");
      const cards = page.locator(".home-page .mind-feature .test-card");
      await expect(cards).toHaveCount(5);
      for (const card of await cards.all()) {
        await expect(card).toBeVisible();
        const result = await card.evaluate(el => {
          const style = getComputedStyle(el);
          const title = el.querySelector("strong");
          const description = el.querySelector(":scope > span:last-child");
          return {
            background: style.backgroundColor,
            title: title ? getComputedStyle(title).color : null,
            description: description ? getComputedStyle(description).color : null,
            width: el.getBoundingClientRect().width,
          };
        });
        expect(result.background).toBe("rgb(255, 255, 255)");
        expect(result.title).toBe("rgb(18, 59, 58)");
        expect(result.description).not.toBe("rgb(98, 86, 78)");
        expect(result.width).toBeGreaterThan(0);
      }
    } finally {
      await context.close();
    }
  });

  test("Urdu homepage is public and account-free", async ({ page }) => {
    await assertPublicPage(page, "/ur/");
    await expect(page.locator("html")).toHaveAttribute("lang", "ur");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  });

  test("English and Urdu language switchers work", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.locator('a[href="/ur/"]').first().click();
    await expect(page).toHaveURL(/\/ur\/$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

    await page.goto("/ur/", { waitUntil: "domcontentloaded" });
    await page.locator('a[href="/"]').first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("mobile navigation uses the teal palette and correct Urdu RTL direction", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const item of [{ path: "/", direction: "ltr" }, { path: "/ur/", direction: "rtl" }]) {
      await page.goto(item.path, { waitUntil: "domcontentloaded" });
      const toggle = page.locator(".od-side-menu-toggle");
      await expect(toggle).toBeVisible();
      await toggle.click();
      const panel = page.locator(".od-side-menu");
      await expect(panel).toBeVisible();
      await expect(panel).toHaveAttribute("dir", item.direction);
      const appearance = await panel.evaluate(el => ({
        direction: getComputedStyle(el).direction,
        background: getComputedStyle(el).backgroundColor,
      }));
      expect(appearance.direction).toBe(item.direction);
      expect(appearance.background).toBe("rgb(240, 252, 251)");
    }
  });

  test("public sitemap and robots are reachable", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).not.toContain("/account/");
    expect(await sitemap.text()).not.toContain("/member/");

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain("Sitemap:");
  });

  test("manifest and service worker are reachable and carry the teal brand theme", async ({ request }) => {
    const manifestResponse = await request.get("/manifest.json");
    expect(manifestResponse.status()).toBe(200);
    const manifest = await manifestResponse.json();
    expect(manifest.theme_color).toBe("#0F766E");
    expect(manifest.background_color).toBe("#F4FBFA");
    expect((await request.get("/sw.js")).status()).toBe(200);
  });
});

test.describe("Negative authentication/member routes", () => {
  for (const path of authRoutes) {
    test(`removed route returns 404: ${path}`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
    });
  }
});

test.describe("Mind Tests", () => {
  const cases = [
    ...englishTests.map(slug => ({ lang: "en", path: `/mind-tests/${slug}/` })),
    ...englishTests.map(slug => ({ lang: "ur", path: `/ur/mind-tests/${slug}/` })),
  ];

  test("individual Mind Test title sits close to the sticky header on desktop in English and Urdu", async ({ page }) => {
    for (const path of ["/mind-tests/self-awareness/", "/ur/mind-tests/self-awareness/"]) {
      await assertPublicPage(page, path);
      const measured = await page.evaluate(() => {
        const header = document.querySelector(".site-header");
        const hero = document.querySelector("body:has(#test) .page-hero");
        const title = hero?.querySelector("h1");
        if (!header || !hero || !title) return null;
        const headerRect = header.getBoundingClientRect();
        const heroRect = hero.getBoundingClientRect();
        const titleRect = title.getBoundingClientRect();
        return {
          headerBottom: headerRect.bottom,
          heroTop: heroRect.top,
          titleTop: titleRect.top,
          gapFromHeader: titleRect.top - headerRect.bottom,
          gapInsideHero: titleRect.top - heroRect.top,
          paddingTop: getComputedStyle(hero).paddingTop,
          paddingBottom: getComputedStyle(hero).paddingBottom,
        };
      });
      expect(measured, `header/hero/title geometry missing for ${path}`).not.toBeNull();
      expect(measured.gapFromHeader, `unexpected title gap for ${path}: ${JSON.stringify(measured)}`).toBeGreaterThanOrEqual(0);
      expect(measured.gapFromHeader, `excessive blank space for ${path}: ${JSON.stringify(measured)}`).toBeLessThanOrEqual(60);
      expect(measured.gapInsideHero, `hero top gap exceeds compact spacing for ${path}`).toBeLessThanOrEqual(40);
      expect(measured.paddingTop).toBe("12px");
      expect(measured.paddingBottom).toBe("30px");
    }
  });

  for (const item of cases) {
    test(`${item.lang} Mind Test works without an account: ${item.path}`, async ({ page }) => {
      // Prevent a saved completed run from another restored session from hiding #test.
      await page.addInitScript(() => {
        for (const key of Object.keys(sessionStorage)) {
          if (key.startsWith("od-test-state-v2:")) sessionStorage.removeItem(key);
        }
      });
      await assertPublicPage(page, item.path);
      await dismissConsentBanner(page);
      const options = page.locator(".od-test-option:not(.od-locked)");
      await expect(options.first()).toBeVisible();

      for (let i = 0; i < 10; i++) {
        await expect(options.first()).toBeVisible();
        await expect(options.first()).toBeEnabled({ timeout: 3000 });
        // Center the target so the sticky site header cannot intercept the click.
        await options.first().evaluate(el => el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" }));
        await options.first().click();

        if (i < 9) {
          // The test engine advances asynchronously; wait for the next question
          // instead of racing the 180 ms transition.
          await expect(page.locator(".od-test-progress span").first()).toContainText(String(i + 2));
        } else {
          await expect(page.locator("#result")).toBeVisible();
        }
      }

      await expect(page.locator("#result")).toBeVisible();
      await expect(page.locator("#result .btn.primary")).toBeVisible();

      await page.locator("#result .btn.primary").click();
      await expect(page.locator("#test")).toBeVisible();
      await expect(page.locator(".od-test-option").first()).toBeVisible();
    });
  }
});

test.describe("Mind Tests mobile viewport", () => {
  test("individual Mind Test title sits close to the sticky header on mobile in English and Urdu", async ({ browser }) => {
    const context = await browser.newContext({ ...devices["Pixel 5"], viewport: { width: 390, height: 844 } });
    try {
      const page = await context.newPage();
      for (const path of ["/mind-tests/self-awareness/", "/ur/mind-tests/self-awareness/"]) {
        await assertPublicPage(page, path);
        const measured = await page.evaluate(() => {
          const header = document.querySelector(".site-header");
          const hero = document.querySelector("body:has(#test) .page-hero");
          const title = hero?.querySelector("h1");
          const badge = hero?.querySelector(".sa-badge");
          const icon = hero?.querySelector(".sa-icon");
          if (!header || !hero || !title || !badge || !icon) return null;
          const headerRect = header.getBoundingClientRect();
          const heroRect = hero.getBoundingClientRect();
          const titleRect = title.getBoundingClientRect();
          const badgeRect = badge.getBoundingClientRect();
          const iconRect = icon.getBoundingClientRect();
          return {
            headerBottom: headerRect.bottom,
            heroTop: heroRect.top,
            iconTop: iconRect.top,
            titleTop: titleRect.top,
            gapFromHeader: titleRect.top - headerRect.bottom,
            gapAfterBadge: titleRect.top - badgeRect.bottom,
            iconTopOffset: iconRect.top - heroRect.top,
            paddingTop: getComputedStyle(hero).paddingTop,
            paddingBottom: getComputedStyle(hero).paddingBottom,
          };
        });
        expect(measured, `header/hero/title geometry missing for ${path}`).not.toBeNull();
        expect(measured.gapFromHeader, `unexpected title gap for ${path}: ${JSON.stringify(measured)}`).toBeGreaterThanOrEqual(0);
        expect(measured.gapFromHeader, `excessive mobile blank space for ${path}: ${JSON.stringify(measured)}`).toBeLessThanOrEqual(45);
        expect(measured.iconTopOffset, `hero top padding exceeds compact spacing for ${path}: ${JSON.stringify(measured)}`).toBeLessThanOrEqual(10);
        expect(measured.gapAfterBadge, `title is too far below the badge for ${path}: ${JSON.stringify(measured)}`).toBeGreaterThanOrEqual(0);
        expect(measured.gapAfterBadge, `title is too far below the badge for ${path}: ${JSON.stringify(measured)}`).toBeLessThanOrEqual(16);
        expect(measured.paddingTop).toBe("8px");
        expect(measured.paddingBottom).toBe("22px");
      }
    } finally {
      await context.close();
    }
  });

  test("English Mind Test remains usable on mobile", async ({ browser }) => {
    const context = await browser.newContext({ ...devices["Pixel 5"] });
    try {
      const page = await context.newPage();
      await assertPublicPage(page, "/mind-tests/emotional-intelligence/");
      await dismissConsentBanner(page);
      await expect(page.locator(".od-test-option").first()).toBeVisible();
      for (let i = 0; i < 10; i++) {
        const option = page.locator(".od-test-option:not(.od-locked)").first();
        await expect(option).toBeVisible();
        await expect(option).toBeEnabled({ timeout: 3000 });
        // Center the target so the sticky site header cannot intercept the click.
        await option.evaluate(el => el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" }));
        await option.click();

        if (i < 9) {
          // Wait for the delayed question transition before selecting again.
          await expect(page.locator(".od-test-progress span").first()).toContainText(String(i + 2));
        } else {
          await expect(page.locator("#result")).toBeVisible();
        }
      }
      await expect(page.locator("#result")).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test("Urdu Mind Test remains usable on mobile", async ({ browser }) => {
    const context = await browser.newContext({ ...devices["Pixel 5"] });
    try {
      const page = await context.newPage();
      await assertPublicPage(page, "/ur/mind-tests/emotional-intelligence/");
      await dismissConsentBanner(page);
      await expect(page.locator(".od-test-option").first()).toBeVisible();
      for (let i = 0; i < 10; i++) {
        const option = page.locator(".od-test-option:not(.od-locked)").first();
        await expect(option).toBeVisible();
        await expect(option).toBeEnabled({ timeout: 3000 });
        // Center the target so the sticky site header cannot intercept the click.
        await option.evaluate(el => el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" }));
        await option.click();

        if (i < 9) {
          // Wait for the delayed question transition before selecting again.
          await expect(page.locator(".od-test-progress span").first()).toContainText(String(i + 2));
        } else {
          await expect(page.locator("#result")).toBeVisible();
        }
      }
      await expect(page.locator("#result")).toBeVisible();
    } finally {
      await context.close();
    }
  });


  test("homepage remains mobile-stacked when a phone browser requests desktop layout", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 980, height: 844 },
      screen: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    });
    try {
      const page = await context.newPage();
      await assertPublicPage(page, "/");
      const layout = await page.evaluate(() => {
        const hero = document.querySelector(".hero-grid");
        const featured = document.querySelector(".featured-panel");
        const header = document.querySelector(".site-header");
        return {
          heroColumns: getComputedStyle(hero).gridTemplateColumns,
          featuredColumns: getComputedStyle(featured).gridTemplateColumns,
          navDisplay: getComputedStyle(header.querySelector(".nav")).display,
          mobileDisplay: getComputedStyle(header.querySelector(".mobile")).display,
          heroWidth: hero.getBoundingClientRect().width,
          viewportWidth: document.documentElement.clientWidth,
        };
      });
      expect(layout.heroColumns.trim().split(/\s+/)).toHaveLength(1);
      expect(layout.featuredColumns.trim().split(/\s+/)).toHaveLength(1);
      expect(layout.navDisplay).toBe("none");
      expect(layout.mobileDisplay).not.toBe("none");
      expect(layout.heroWidth).toBeLessThanOrEqual(layout.viewportWidth);
    } finally {
      await context.close();
    }
  });


  test("target behaviour article remains readable across mobile and desktop widths", async ({ page }) => {
    const viewports = [
      { width: 360, height: 800 },
      { width: 390, height: 844 },
      { width: 430, height: 932 },
      { width: 1366, height: 768 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ];
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await assertPublicPage(page, "/articles/why-people-behave-differently/");
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toContainText("Why Do People Behave Differently in the Same Situation?");
      await expect(page.locator(".od-behaviour-article .framework-factor")).toHaveCount(4);
      await expect(page.locator(".od-behaviour-article .faq details")).toHaveCount(8);

      const layout = await page.evaluate(() => {
        const article = document.querySelector(".od-behaviour-article");
        const tableWrap = document.querySelector(".od-behaviour-article .table-wrap");
        return {
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
          articleWidth: article.getBoundingClientRect().width,
          frameworkColumns: getComputedStyle(document.querySelector(".framework-grid")).gridTemplateColumns.trim().split(/\\s+/).length,
          tableOverflow: getComputedStyle(tableWrap).overflowX,
          tableClientWidth: tableWrap.clientWidth,
          tableScrollWidth: tableWrap.scrollWidth,
        };
      });
      expect(layout.document, "No horizontal page overflow at " + viewport.width + "px").toBeLessThanOrEqual(layout.viewport);
      expect(layout.articleWidth).toBeLessThanOrEqual(layout.viewport);
      expect(layout.tableOverflow).toBe("auto");
      if (viewport.width <= 640) {
        expect(layout.frameworkColumns).toBe(1);
        expect(layout.tableScrollWidth).toBeGreaterThan(layout.tableClientWidth);
      } else {
        expect(layout.frameworkColumns).toBe(2);
      }
    }

    const firstFaq = page.locator(".od-behaviour-article .faq details").first();
    await firstFaq.locator("summary").click();
    await expect(firstFaq).toHaveAttribute("open", "");
  });

});
