import { test, expect, trackedEventParams } from "./fixtures";

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "smc_consent", value: "v2.granted.denied", url: baseURL! }]);
  // Exercise on-page activation only; never send a paid click to a provider.
  await context.route(/\/(go|out)\//, route => route.abort());
  await context.route("**/api/click-token?**", route => route.fulfill({ json: { token: "audit-token" } }));
});

test("spotlight impressions wait for consent and count once after granting it", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "smc_consent", value: "v2.denied.denied", url: baseURL! }]);
  await page.goto("/guides");
  const actions = page.locator(".conversion-spotlight-actions").first();
  await actions.scrollIntoViewIfNeeded();
  await expect(actions).toBeVisible();
  await page.waitForTimeout(300);
  expect(await trackedEventParams(page, "provider_cross_sell_viewed")).toEqual([]);
  await page.evaluate(() => {
    document.cookie = "smc_consent=v2.granted.denied; Path=/";
    window.dispatchEvent(new Event("smc:consent-changed"));
  });
  await expect.poll(async () => (await trackedEventParams(page, "provider_cross_sell_viewed")).filter(p => p.placement === "spotlight").length).toBe(1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await actions.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  expect((await trackedEventParams(page, "provider_cross_sell_viewed")).filter(p => p.placement === "spotlight")).toHaveLength(1);
});

test("repeated and middle activations have fresh IDs and a single client event each", async ({ page }) => {
  await page.goto("/guides");
  const link = page.locator('.conversion-spotlight a[href*="/go/taptap-send"]').first();
  await expect(link).toBeVisible();
  await page.evaluate(() => {
    document.addEventListener("click", e => e.preventDefault());
    document.addEventListener("auxclick", e => e.preventDefault());
  });
  const ids = [];
  for (const button of [0, 0, 1]) {
    await link.dispatchEvent(button ? "auxclick" : "click", { button, bubbles: true, cancelable: true });
    ids.push(new URL((await link.getAttribute("href"))!, "https://example.test").searchParams.get("click_id"));
  }
  expect(ids.every(Boolean)).toBe(true);
  expect(new Set(ids).size).toBe(3);
  await expect.poll(async () => (await trackedEventParams(page, "provider_clicked")).length).toBe(3);
  await link.dispatchEvent("auxclick", { button: 2, bubbles: true, cancelable: true });
  expect(await trackedEventParams(page, "provider_clicked")).toHaveLength(3);
});

test("HTML article links receive exactly one event on middle-click", async ({ page }) => {
  await page.goto("/guides");
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.id = "audit-article-link";
    link.href = "/go/taptap-send?from=USD&to=PKR&src=guide:audit";
    link.textContent = "Check provider rates";
    document.body.append(link);
    document.addEventListener("auxclick", e => e.preventDefault());
  });
  await page.locator("#audit-article-link").dispatchEvent("auxclick", { button: 1, bubbles: true, cancelable: true });
  await expect.poll(() => trackedEventParams(page, "provider_clicked")).toEqual([
    expect.objectContaining({ provider: "taptap-send", corridor: "USD-PKR", cta_source: "guide:audit" }),
  ]);
});

test("reused provider URLs drop optional identifiers when analytics is declined", async ({ page }) => {
  await page.goto("/guides");
  const link = page.locator('.conversion-spotlight a[href*="/go/taptap-send"]').first();
  await expect(link).toBeVisible();
  const href = await link.evaluate(anchor => {
    anchor.setAttribute("href", anchor.getAttribute("href") + "&cid=old-client&ai_src=old-source&click_id=old-click");
    document.cookie = "smc_consent=v2.denied.denied; Path=/";
    document.addEventListener("click", e => e.preventDefault());
    anchor.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    return anchor.getAttribute("href")!;
  });
  const query = new URL(href, "https://example.test").searchParams;
  expect(query.has("cid")).toBe(false);
  expect(query.has("ai_src")).toBe(false);
  expect(query.get("click_id")).toMatch(/^smc_/);
  expect(await trackedEventParams(page, "provider_clicked")).toHaveLength(0);
});

test("partner exposure is attributed to the card actually visible", async ({ page }) => {
  await page.goto("/tools");
  const card = page.locator('[data-provider-cross-sell] [data-partner="taptap-send"]').first();
  await card.locator(".partner-actions").scrollIntoViewIfNeeded();
  const href = await card.locator("a[data-pc]").getAttribute("href");
  const source = new URL(href!, "https://example.test").searchParams.get("src");
  await expect.poll(async () => (await trackedEventParams(page, "provider_cross_sell_viewed")).filter(p => p.cta_source === source && p.providers === "taptap-send")).toEqual([
    expect.objectContaining({ providers: "taptap-send", cta_source: source }),
  ]);
});

test("review confirmations preserve the original click ID and signed token", async ({ page }) => {
  await page.goto("/guides");
  await expect(page.locator(".conversion-spotlight").first()).toBeVisible();
  const href = await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = "/go/wise?continue=1&click_id=smc_original&t=signed-original&src=results&cid=old-client&ai_src=old-source";
    link.setAttribute("data-pc", "1");
    document.body.append(link);
    document.cookie = "smc_consent=v2.denied.denied; Path=/";
    document.addEventListener("click", e => e.preventDefault());
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    return link.href;
  });
  const query = new URL(href).searchParams;
  expect(query.get("click_id")).toBe("smc_original");
  expect(query.get("t")).toBe("signed-original");
  expect(query.get("src")).toBe("results");
  expect(query.has("cid")).toBe(false);
  expect(query.has("ai_src")).toBe(false);
});
