import { test, expect } from "./fixtures";

/**
 * The public Data API (/api/v1, documented on /developers) is a contract with
 * whoever builds on it: add fields, never change or remove one. Asserted here
 * against each production deploy, like the extension's v1. Since 2026-12-13
 * every call needs a key (src/lib/api-keys.ts), except the live demo on
 * /developers, so the shape is asserted through the demo path: the headers a
 * browser sends for the demo's own fetch. With E2E_API_KEY set (a key issued
 * for CI, its own limit via `npm run api:limit`), the keyed path is asserted
 * too; without it that test is skipped.
 *
 * Nothing here writes: the waitlist is only sent an invalid email, so CI never
 * adds a row to the real list or issues a key, and every keyless request
 * carries TEST_HEADERS, so none of them is counted as usage. Rate limits are
 * not exercised here (a burst from the CI runner would spend its own minute
 * of quota and prove nothing new).
 */

const TEST_HEADERS = { "x-smc-test": "1" };
const DEMO_HEADERS = {
  ...TEST_HEADERS,
  "sec-fetch-site": "same-origin",
  "sec-fetch-mode": "cors",
  referer: "https://sendmoneycompare.com/developers",
};
const E2E_KEY = process.env.E2E_API_KEY || "";

// Runs in the desktop-chrome project only (playwright.config.ts).
test.describe("public Data API v1", () => {
  test("quotes: the comparison's rows as clean JSON (demo path)", async ({ request }) => {
    const res = await request.get("/api/v1/quotes?from=USD&to=INR&amount=1000", { headers: DEMO_HEADERS });
    expect(res.status()).toBe(200);
    expect(res.headers()["access-control-allow-origin"]).toBe("*");
    // A keyless answer is never cached: a cached copy would reach callers the function refuses.
    expect(res.headers()["cache-control"]).toMatch(/no-store/);
    const q = await res.json();
    expect(q.query).toEqual({ from: "USD", to: "INR", amount: 1000 });
    expect(q.midMarket.rate).toBeGreaterThan(0);
    expect(Date.parse(q.midMarket.asOf)).toBeGreaterThan(0);
    expect(typeof q.comparedProviders).toBe("number");
    expect(q.compareUrl).toMatch(/^https:\/\/sendmoneycompare\.com\/send-money#from=USD&to=INR/);
    expect(q.licence).toMatchObject({ name: "CC BY 4.0" });
    expect(q.docs).toBe("https://sendmoneycompare.com/developers");
    // Added 2026-12-07; the demo is told its own code needs a key.
    expect(q.access).toMatchObject({ key: null, getKey: "https://sendmoneycompare.com/developers#key" });
    expect(q.access.note).toMatch(/free key/i);
    expect(q.quotes.length).toBeGreaterThan(2);

    let expectedRank = 1;
    for (const row of q.quotes) {
      expect(typeof row.provider.slug).toBe("string");
      expect(typeof row.provider.name).toBe("string");
      expect(row.receiveAmount).toBeGreaterThan(0);
      expect(row.exchangeRate).toBeGreaterThan(0);
      expect(typeof row.fee).toBe("number");
      expect(typeof row.aboveLargerPayout).toBe("boolean");
      for (const key of ["markupPct", "speed", "note", "firstTransfer"]) expect(row, key).toHaveProperty(key);
      // Ranked rows are numbered 1..n in order; unranked rows carry null and a note.
      if (row.rank === null) expect(row.note).toBeTruthy();
      else expect(row.rank).toBe(expectedRank++);
      // Display-only fields stay out of the data API.
      for (const key of ["logo", "sendUrl", "offer", "collapsed"]) expect(row, key).not.toHaveProperty(key);
    }
    expect(expectedRank - 1).toBe(q.comparedProviders);
  });

  test("history: daily mid-market rates, oldest first (demo path)", async ({ request }) => {
    const res = await request.get("/api/v1/history?from=GBP&to=PKR", { headers: DEMO_HEADERS });
    expect(res.status()).toBe(200);
    const h = await res.json();
    expect(h.pair).toEqual({ from: "GBP", to: "PKR" });
    expect(h.points.length).toBeGreaterThan(30);
    for (let i = 1; i < h.points.length; i++) expect(h.points[i].date > h.points[i - 1].date).toBe(true);
    for (const p of h.points.slice(-5)) expect(p.rate).toBeGreaterThan(0);
    expect(h.access.key).toBeNull();
  });

  test("a call without a key is a 401 that says how to get one", async ({ request }) => {
    for (const path of ["/api/v1/quotes?from=USD&to=INR&amount=1000", "/api/v1/history?from=GBP&to=PKR"]) {
      // Script-like: no browser headers. And a typed URL in a browser: sec-fetch-site none.
      for (const headers of [TEST_HEADERS, { ...TEST_HEADERS, "sec-fetch-site": "none", "sec-fetch-mode": "navigate" }]) {
        const res = await request.get(path, { headers });
        expect(res.status(), path).toBe(401);
        expect(res.headers()["cache-control"], path).toMatch(/no-store/);
        expect(res.headers()["access-control-allow-origin"]).toBe("*");
        const body = await res.json();
        expect(body.getKey).toBe("https://sendmoneycompare.com/developers#key");
        expect(body.error).toMatch(/free API key is required/);
        expect(body).not.toHaveProperty("quotes");
      }
    }
  });

  test("a key we did not issue is a 401", async ({ request }) => {
    for (const key of ["smc_e2eNotARealKeyAAAAAAAAAA", "not-a-key"]) {
      const res = await request.get(`/api/v1/quotes?from=USD&to=INR&amount=1000&key=${key}`, { headers: TEST_HEADERS });
      if (res.status() === 200) {
        // Only while the key store is too slow to answer: served, uncached, and says so.
        expect((await res.json()).access.key, key).toBe("unchecked");
        expect(res.headers()["cache-control"]).toMatch(/no-store/);
        continue;
      }
      expect(res.status(), key).toBe(401);
      expect((await res.json()).error).toMatch(/do not recognise this key/);
    }
  });

  test("a valid key is served and cacheable", async ({ request }) => {
    test.skip(!E2E_KEY, "E2E_API_KEY not set");
    const res = await request.get(`/api/v1/quotes?from=USD&to=INR&amount=1000&key=${E2E_KEY}`);
    expect(res.status()).toBe(200);
    const q = await res.json();
    expect(["valid", "unchecked"]).toContain(q.access.key);
    if (q.access.key === "valid") {
      // Its URL carries the key, so the CDN may keep it (Vercel consumes s-maxage and forwards max-age).
      expect(res.headers()["cache-control"]).toMatch(/max-age=\d+/);
      expect(res.headers()["cache-control"]).not.toMatch(/no-store/);
    }
    expect(q.quotes.length).toBeGreaterThan(2);
  });

  test("bad input is a 400 that points at the docs", async ({ request }) => {
    for (const path of ["/api/v1/quotes?from=USD&to=USD", "/api/v1/quotes?from=USD&to=INR&amount=-5", "/api/v1/history?from=US&to=INR"]) {
      const res = await request.get(path, { headers: DEMO_HEADERS });
      expect(res.status(), path).toBe(400);
      expect((await res.json()).docs).toBe("https://sendmoneycompare.com/developers");
    }
  });

  test("/api/ai publishes no hand-typed figures and no guessed links", async ({ request }) => {
    const info = await (await request.get("/api/ai")).json();
    const facts: string[] = info.keyFacts;
    expect(facts.some((f) => /\$905 billion/.test(f))).toBe(true);
    expect(facts.some((f) => /\$860 billion|550,000|0% markup/.test(f))).toBe(false);
    for (const p of info.providers) {
      if (p.rating !== null) expect(p.ratingSource).toBe("Trustpilot");
      if (p.reviewUrl !== null) expect(p.reviewUrl).toMatch(/^https:\/\/sendmoneycompare\.com\/companies\/[a-z0-9-]+$/);
    }
    // Quotes: keyless for an AI assistant fetching for a person, never cached; a 401 for anyone else (2026-12-13).
    const assistant = { ...TEST_HEADERS, "user-agent": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot" };
    const res = await request.get("/api/ai?from=USD&to=INR&amount=1000", { headers: assistant });
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toMatch(/no-store/);
    const quotes = await res.json();
    expect(quotes.compareUrl).toMatch(/^https:\/\/sendmoneycompare\.com\/send-money#from=USD&to=INR/);
    for (const r of quotes.results) expect(typeof r.ranked).toBe("boolean");
    expect((await request.get("/api/ai?from=USD&to=INR&amount=abc", { headers: assistant })).status()).toBe(400);
    for (const ua of ["AfriConvert/1.0", "Python-urllib/3.12"]) {
      const refused = await request.get("/api/ai?from=USD&to=INR&amount=1000", { headers: { ...TEST_HEADERS, "user-agent": ua } });
      expect(refused.status(), ua).toBe(401);
      expect((await refused.json()).getKey).toBe("https://sendmoneycompare.com/developers#key");
    }
  });

  test("waitlist rejects an invalid email without storing anything", async ({ request }) => {
    const res = await request.post("/api/waitlist", { data: { email: "not-an-email", plan: "developer" } });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(/valid email/i);
  });
});

test.describe("/developers", () => {
  test("the live demo sends a real request and shows the answer", async ({ page }) => {
    // No header override here: the demo is served keyless only on the headers the
    // browser itself sends (Sec-Fetch-*, Referer), which an override could drop.
    // So this one request is counted as "demo" usage.
    await page.goto("/developers");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Money transfer prices");
    await page.selectOption("#pg-from", "GBP");
    await page.selectOption("#pg-to", "PKR");
    await page.fill("#pg-amount", "500");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.locator("#demo")).toContainText(/200 OK/);
    await expect(page.locator("#demo")).toContainText(/\d+ ms/);
    await expect(page.locator("#demo pre")).toContainText('"from": "GBP"');
    // The copyable request carries the key a reader's own code needs.
    await expect(page.locator("#demo")).toContainText("&key=YOUR_KEY");
  });

  test("the key form asks for a valid email before sending", async ({ page }) => {
    await page.goto("/developers#join-business");
    await expect(page.locator("#wl-plan")).toHaveValue("business");
    let posted = false;
    page.on("request", (r) => {
      if (r.url().includes("/api/waitlist")) posted = true;
    });
    await page.fill("#wl-email", "nope");
    await page.getByRole("button", { name: "Get my free key" }).click();
    await expect(page.locator("#key")).toContainText("Enter a valid email address.");
    expect(posted).toBe(false);
  });
});
