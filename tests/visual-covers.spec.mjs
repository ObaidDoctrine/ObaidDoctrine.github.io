import { test, expect } from "@playwright/test";

const BASE = process.env.PLAYWRIGHT_TEST_BASE_URL || "https://www.obaiddoctrine.com";

const visualRoutes = [
  "/psychology/", "/human-behaviour/", "/relationships/", "/marriage-family/",
  "/self-improvement/", "/society-life/", "/research-insights/",
  "/ur/psychology/", "/ur/human-behaviour/", "/ur/relationships/", "/ur/marriage-family/",
  "/ur/self-improvement/", "/ur/society-life/", "/ur/research-insights/",
  "/learning-lab.html", "/learning-lab/",
  "/mind-tests/communication-style/", "/mind-tests/conflict-style/",
  "/mind-tests/decision-making-style/", "/mind-tests/emotional-intelligence/",
  "/mind-tests/motivation-goals/", "/mind-tests/personality-traits/",
  "/mind-tests/relationship-communication/", "/mind-tests/resilience-adaptability/",
  "/mind-tests/self-awareness/", "/mind-tests/stress-response/",
  "/ur/mind-tests/communication-style/", "/ur/mind-tests/conflict-style/",
  "/ur/mind-tests/decision-making-style/", "/ur/mind-tests/emotional-intelligence/",
  "/ur/mind-tests/motivation-goals/", "/ur/mind-tests/personality-traits/",
  "/ur/mind-tests/relationship-communication/", "/ur/mind-tests/resilience-adaptability/",
  "/ur/mind-tests/self-awareness/", "/ur/mind-tests/stress-response/",
];

test("all category, Learning Lab and Mind Test visual covers load accessibly", async ({ page }) => {
  test.setTimeout(180_000);
  await page.route("https://b.consentlayer.com/**", route => route.abort());
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  for (const path of visualRoutes) {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(response?.status(), `HTTP response for ${path}`).toBe(200);
    const image = page.locator("main .od-visual-figure img").first();
    await expect(image, `visual cover visible on ${path}`).toBeVisible();
    const details = await image.evaluate(async img => {
      if (typeof img.decode === "function") await img.decode();
      return {
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        alt: img.alt,
        src: img.getAttribute("src"),
        loading: img.loading,
      };
    });
    expect(details.complete, `image completed on ${path}`).toBe(true);
    expect(details.naturalWidth, `image has intrinsic width on ${path}`).toBeGreaterThan(0);
    expect(details.naturalHeight, `image has intrinsic height on ${path}`).toBeGreaterThan(0);
    expect(details.alt.trim(), `descriptive alt text on ${path}`).not.toBe("");
    expect(details.loading, `above-the-fold cover loads eagerly on ${path}`).toBe("eager");
    expect(details.src, `local visual asset on ${path}`).toMatch(/^\/assets\//);
    if (path.startsWith("/ur/")) {
      expect(details.alt, `Urdu-only alternative text on ${path}`).not.toMatch(/[A-Za-z]/);
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    }
  }
  expect(pageErrors, "no uncaught page errors across visual routes").toEqual([]);
});

test("visual covers remain within common phone viewport widths", async ({ page }) => {
  await page.route("https://b.consentlayer.com/**", route => route.abort());
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    "/psychology/", "/ur/psychology/",
    "/mind-tests/emotional-intelligence/", "/ur/mind-tests/emotional-intelligence/",
    "/learning-lab.html",
  ]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const image = page.locator("main .od-visual-figure img").first();
    await expect(image, `mobile cover visible on ${path}`).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      image: document.querySelector(".od-visual-figure").getBoundingClientRect().right,
    }));
    expect(dimensions.document, `no horizontal overflow on ${path}`).toBeLessThanOrEqual(dimensions.viewport + 1);
    expect(dimensions.image, `cover stays within viewport on ${path}`).toBeLessThanOrEqual(dimensions.viewport + 1);
  }
});
