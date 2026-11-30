import { chromium, devices } from "@playwright/test";
import fs from "node:fs";

const BASE = process.env.DIAGNOSTIC_BASE_URL || "https://www.obaiddoctrine.com";
const ROUTES = [
  "/",
  "/articles/what-is-learning-in-psychology/",
  "/mind-tests/self-awareness/",
];
const TARGETS = [
  { name: "desktop", context: { viewport: { width: 1365, height: 900 }, deviceScaleFactor: 1 } },
  { name: "mobile", context: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
];

function selectorFor(node) {
  if (!node || node.nodeType !== Node.ELEMENT_NODE) return null;
  const parts = [];
  let el = node;
  while (el && el.nodeType === Node.ELEMENT_NODE && parts.length < 4) {
    let part = el.tagName.toLowerCase();
    if (el.id) {
      part += "#" + el.id;
      parts.unshift(part);
      break;
    }
    if (typeof el.className === "string" && el.className.trim()) {
      part += "." + el.className.trim().split(/\s+/).slice(0, 3).join(".");
    }
    parts.unshift(part);
    el = el.parentElement;
  }
  return parts.join(" > ");
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl: BASE,
    method: "Chromium PerformanceObserver layout-shift attribution; excludes hadRecentInput shifts from CLS sum",
    results: [],
  };

  try {
    for (const target of TARGETS) {
      const context = await browser.newContext(target.context);
      for (const route of ROUTES) {
        const page = await context.newPage();
        await page.addInitScript(() => {
          window.__odLayoutShifts = [];
          try {
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                window.__odLayoutShifts.push({
                  value: entry.value,
                  hadRecentInput: entry.hadRecentInput,
                  startTime: entry.startTime,
                  sources: (entry.sources || []).map((source) => ({
                    node: source.node ? {
                      selector: (() => {
                        const node = source.node;
                        const bits = [];
                        let el = node;
                        while (el && el.nodeType === 1 && bits.length < 4) {
                          let bit = el.tagName.toLowerCase();
                          if (el.id) { bit += "#" + el.id; bits.unshift(bit); break; }
                          if (typeof el.className === "string" && el.className.trim()) {
                            bit += "." + el.className.trim().split(/\s+/).slice(0, 3).join(".");
                          }
                          bits.unshift(bit);
                          el = el.parentElement;
                        }
                        return bits.join(" > ");
                      })(),
                      tag: source.node.tagName,
                      id: source.node.id || "",
                      className: typeof source.node.className === "string" ? source.node.className : "",
                    } : null,
                    previousRect: source.previousRect ? {
                      x: source.previousRect.x, y: source.previousRect.y,
                      width: source.previousRect.width, height: source.previousRect.height,
                    } : null,
                    currentRect: source.currentRect ? {
                      x: source.currentRect.x, y: source.currentRect.y,
                      width: source.currentRect.width, height: source.currentRect.height,
                    } : null,
                  })),
                });
              }
            }).observe({ type: "layout-shift", buffered: true });
          } catch (error) {
            window.__odLayoutShiftObserverError = String(error);
          }
        });

        let navigationError = null;
        try {
          const response = await page.goto(new URL(route, BASE).href, {
            waitUntil: "load",
            timeout: 45000,
          });
          await page.evaluate(async () => {
            await Promise.race([
              document.fonts.ready,
              new Promise(resolve => setTimeout(resolve, 5000)),
            ]);
            await Promise.all([...document.images].map(img => {
              if (img.complete) return Promise.resolve();
              return new Promise(resolve => {
                img.addEventListener("load", resolve, { once: true });
                img.addEventListener("error", resolve, { once: true });
                setTimeout(resolve, 5000);
              });
            }));
          });
          await page.waitForTimeout(2500);

          const measured = await page.evaluate(() => {
            const entries = window.__odLayoutShifts || [];
            return {
              title: document.title,
              status: document.readyState,
              viewport: { width: innerWidth, height: innerHeight },
              documentSize: {
                width: document.documentElement.scrollWidth,
                height: document.documentElement.scrollHeight,
              },
              fontStatus: document.fonts ? document.fonts.status : "unsupported",
              interAvailable: document.fonts ? document.fonts.check("16px Inter") : null,
              stylesheetLinks: [...document.querySelectorAll('link[rel="stylesheet"]')].map(link => ({
                href: link.href,
                sheetLoaded: !!link.sheet,
              })),
              images: [...document.images].map(img => ({
                src: img.currentSrc || img.src,
                complete: img.complete,
                naturalWidth: img.naturalWidth,
                naturalHeight: img.naturalHeight,
                width: img.getBoundingClientRect().width,
                height: img.getBoundingClientRect().height,
              })),
              cls: entries.filter(e => !e.hadRecentInput).reduce((sum, e) => sum + e.value, 0),
              layoutShiftCount: entries.length,
              shifts: entries,
              observerError: window.__odLayoutShiftObserverError || null,
              header: (() => {
                const el = document.querySelector(".site-header");
                if (!el) return null;
                const rect = el.getBoundingClientRect();
                const style = getComputedStyle(el);
                return { top: rect.top, height: rect.height, position: style.position, display: style.display, minHeight: style.minHeight };
              })(),
              hero: (() => {
                const el = document.querySelector(".hero, .page-hero");
                if (!el) return null;
                const rect = el.getBoundingClientRect();
                const style = getComputedStyle(el);
                return { top: rect.top, height: rect.height, paddingTop: style.paddingTop, paddingBottom: style.paddingBottom };
              })(),
            };
          });

          report.results.push({
            device: target.name,
            route,
            httpStatus: response ? response.status() : null,
            ...measured,
          });
          // Desktop A/B control: repeat the learning article without the legacy navigation script.
          // This is read-only and isolates whether late navigation initialization contributes to CLS.
          if (target.name === "desktop" && route === "/articles/what-is-learning-in-psychology/") {
            const control = await context.newPage();
            await control.addInitScript(() => {
              window.__odLayoutShifts = [];
              try {
                new PerformanceObserver((list) => {
                  for (const entry of list.getEntries()) {
                    window.__odLayoutShifts.push({
                      value: entry.value,
                      hadRecentInput: entry.hadRecentInput,
                      startTime: entry.startTime,
                      sources: (entry.sources || []).map(source => ({
                        node: source.node ? {
                          selector: source.node.tagName.toLowerCase() + (source.node.className && typeof source.node.className === "string" ? "." + source.node.className.trim().split(/\\s+/).join(".") : ""),
                          tag: source.node.tagName,
                          className: typeof source.node.className === "string" ? source.node.className : ""
                        } : null,
                        previousRect: source.previousRect ? {x:source.previousRect.x,y:source.previousRect.y,width:source.previousRect.width,height:source.previousRect.height} : null,
                        currentRect: source.currentRect ? {x:source.currentRect.x,y:source.currentRect.y,width:source.currentRect.width,height:source.currentRect.height} : null
                      }))
                    });
                  }
                }).observe({type:"layout-shift",buffered:true});
              } catch (error) { window.__odLayoutShiftObserverError = String(error); }
            });
            await control.route("**/mobile-navigation.js*", routeRequest => routeRequest.abort());
            let controlStatus = null;
            try {
              const controlResponse = await control.goto(new URL(route, BASE).href, {waitUntil:"load",timeout:45000});
              controlStatus = controlResponse ? controlResponse.status() : null;
              await control.evaluate(async () => {
                await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,5000))]);
                await Promise.all([...document.images].map(img => img.complete ? Promise.resolve() : new Promise(resolve => {
                  img.addEventListener("load",resolve,{once:true}); img.addEventListener("error",resolve,{once:true}); setTimeout(resolve,5000);
                })));
              });
              await control.waitForTimeout(2500);
              const controlMeasured = await control.evaluate(() => {
                const entries = window.__odLayoutShifts || [];
                const header = document.querySelector(".site-header");
                const rect = header ? header.getBoundingClientRect() : null;
                return {
                  title:document.title,
                  viewport:{width:innerWidth,height:innerHeight},
                  cls:entries.filter(e=>!e.hadRecentInput).reduce((sum,e)=>sum+e.value,0),
                  layoutShiftCount:entries.length,
                  shifts:entries,
                  header:header && rect ? {top:rect.top,height:rect.height,display:getComputedStyle(header).display,minHeight:getComputedStyle(header).minHeight}:null,
                  navigationScriptBlocked:true
                };
              });
              report.results.push({device:"desktop-control",route,httpStatus:controlStatus,...controlMeasured});
            } finally { await control.close(); }
          }
        } catch (error) {
          navigationError = String(error);
          report.results.push({ device: target.name, route, navigationError });
        } finally {
          await page.close();
        }
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }

  fs.mkdirSync("cls-diagnostic-results", { recursive: true });
  fs.writeFileSync("cls-diagnostic-results/report.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (report.results.some(result => result.navigationError || result.httpStatus !== 200)) {
    process.exitCode = 1;
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
