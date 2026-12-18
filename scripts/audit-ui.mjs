import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

// Read-only browser audit. Never follows affiliate links or sends analytics.
const base = process.env.E2E_BASE_URL || "http://localhost:3213";
const output = process.env.UI_AUDIT_OUTPUT || "reports/ui-2026-12-13/browser";
const routes = process.env.UI_AUDIT_ROUTES?.split(",") || ["/", "/send-money", "/send-money/usa-to-pakistan", "/companies", "/companies/taptap-send", "/companies/wise", "/compare", "/guides", "/guides/cheapest-way-to-send-money-internationally", "/guides/best-day-to-send-money-abroad", "/exchange-rates", "/currency-converter", "/business", "/business/compare", "/tools", "/banks", "/travel", "/research", "/news", "/developers", "/about", "/contact", "/iban", "/swift-codes", "/methodology", "/exchange-rates/history", "/wrapped/2026", "/tools/fx-markup-checker", "/tools/us-remittance-tax", "/cash-out"];
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ reducedMotion: "reduce", serviceWorkers: "block" });
await context.route("**/*", route => {
  const url = new URL(route.request().url());
  if (url.origin !== new URL(base).origin || /^\/(go|out)\//.test(url.pathname) || /\/_vercel\/|\/api\/(activity|events)/.test(url.pathname)) return route.abort();
  return route.continue();
});
await context.addCookies([{ name: "smc_consent", value: "v2.denied.denied", url: base }]);
const results = [];
try {
  for (const path of routes) {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const response = await page.goto(base + path, { waitUntil: "networkidle", timeout: 120000 });
    // Local dev controls are not part of the shipped interface.
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    const layouts = [];
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ["light", "dark"]) {
        await page.evaluate(theme => document.documentElement.classList.toggle("dark", theme === "dark"), theme);
        await page.waitForTimeout(250);
        const layout = await page.evaluate(() => ({
          documentWidth: document.documentElement.scrollWidth,
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          overflowing: [...document.querySelectorAll("main *")].filter(el => {
            const rect = el.getBoundingClientRect();
            return rect.width && rect.right > innerWidth + 2 && getComputedStyle(el).position !== "absolute" && !el.closest(".overflow-x-auto, .editorial-table-scroll");
          }).slice(0, 8).map(el => `${el.tagName}.${el.className}`),
        }));
        layouts.push({ width, theme, ...layout });
        if ([390, 1440].includes(width)) {
          await page.screenshot({ fullPage: true, path: `${output}/${path.replaceAll("/", "_") || "home"}-${width}-${theme}.png` });
        }
      }
    }
    const content = await page.evaluate(() => {
      const links = [...document.querySelectorAll("a[href]")];
      const outbound = links.filter(a => /^\/(go|out)\//.test(a.getAttribute("href")));
      return {
        h1: [...document.querySelectorAll("h1")].map(el => el.textContent),
        emptyLinks: links.filter(a => !a.textContent.trim() && !a.getAttribute("aria-label") && !a.querySelector("img[alt], svg")).map(a => a.getAttribute("href")),
        brokenFragments: links.filter(a => a.getAttribute("href").startsWith("#") && a.hash.length > 1 && !document.getElementById(decodeURIComponent(a.hash.slice(1)))).map(a => a.getAttribute("href")),
        providerLinks: outbound.length,
        taptapLinks: outbound.filter(a => a.getAttribute("href").includes("/taptap-send")).length,
        unattributed: outbound.filter(a => !new URL(a.href).searchParams.get("src")).map(a => a.getAttribute("href")),
        undisclosed: outbound.filter(a => !a.rel.includes("sponsored") || !a.rel.includes("nofollow")).map(a => a.getAttribute("href")),
      };
    });
    results.push({ path, status: response.status(), errors, layouts, ...content });
    console.log(JSON.stringify(results.at(-1)));
    await page.close();
  }
} finally {
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
}
if (results.some(r => r.status !== 200 || r.errors.length || r.h1.length !== 1 || r.layouts.some(l => l.overflow) || r.emptyLinks.length || r.brokenFragments.length || r.undisclosed.length || r.unattributed.length)) process.exitCode = 1;
