/**
 * Unit tests for the Data API's pieces that have no network: the waitlist's
 * validation (only the email may cost us a lead), the per-IP limiter, and who
 * is served without a key (the /developers demo, AI assistants on /api/ai).
 *
 *   npx tsx --test scripts/public-api.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { overRate, parseSignup } from "../src/lib/api-waitlist";
import { assistantSource, isDemoRequest, isKeyShaped, newApiKey, secondsUntilUtcMidnight } from "../src/lib/api-keys";
import { clientIp, createRateLimiter } from "../src/lib/rate-limit";

test("waitlist: only a valid email is required", () => {
  const r = parseSignup({ email: "  Person@Example.COM " });
  assert.equal(r.ok, true);
  if (r.ok !== true) return;
  assert.equal(r.entry.email, "person@example.com");
  assert.equal(r.entry.plan, "free"); // default since 2026-12-07 (free keys)
  assert.equal(r.entry.useCase, "");
  assert.equal(r.entry.suspect, "");
});

test("waitlist: an invalid email is the only rejection", () => {
  for (const email of ["", "nope", "a@b", "a b@c.com", 42, null]) {
    const r = parseSignup({ email });
    assert.equal(r.ok, false, String(email));
  }
});

test("waitlist: unknown plan or use case never loses the lead", () => {
  const r = parseSignup({ email: "x@y.io", plan: "platinum", useCase: "spying", company: "A".repeat(300), note: "B".repeat(900) });
  assert.equal(r.ok, true);
  if (r.ok !== true) return;
  assert.equal(r.entry.plan, "free");
  assert.equal(r.entry.useCase, "");
  assert.equal(r.entry.company.length, 100);
  assert.equal(r.entry.note.length, 500);
});

test("waitlist: a filled honeypot is kept as suspect, not rejected", () => {
  const r = parseSignup({ email: "bot@spam.io", website: "http://spam" });
  assert.equal(r.ok, true);
  if (r.ok === true) assert.equal(r.entry.suspect, "honeypot");
});

test("waitlist: the per-IP hourly count marks suspects only past 30", () => {
  assert.equal(overRate(30), false);
  assert.equal(overRate(31), true);
});

test("limiter: allows the budget, then 429s with a Retry-After, per key", () => {
  const check = createRateLimiter(3, 60_000);
  for (let i = 0; i < 3; i++) assert.equal(check("1.1.1.1").allowed, true);
  const blocked = check("1.1.1.1");
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1 && blocked.retryAfterSeconds <= 60);
  assert.equal(check("2.2.2.2").allowed, true, "another IP has its own count");
});

test("limiter: the window resets", async () => {
  const check = createRateLimiter(1, 50);
  assert.equal(check("k").allowed, true);
  assert.equal(check("k").allowed, false);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(check("k").allowed, true);
});

test("clientIp: x-real-ip, then the first x-forwarded-for hop", () => {
  assert.equal(clientIp(new Request("https://x", { headers: { "x-real-ip": "9.9.9.9", "x-forwarded-for": "1.1.1.1" } })), "9.9.9.9");
  assert.equal(clientIp(new Request("https://x", { headers: { "x-forwarded-for": "1.1.1.1, 10.0.0.1" } })), "1.1.1.1");
  assert.equal(clientIp(new Request("https://x")), "unknown");
});

const demoHeaders = (h: Record<string, string>) => new Headers(h);

test("keys: new keys are key-shaped and distinct", () => {
  const a = newApiKey();
  const b = newApiKey();
  assert.ok(isKeyShaped(a) && isKeyShaped(b));
  assert.notEqual(a, b);
  assert.equal(isKeyShaped("smc_short"), false);
});

test("demo: only the browser's own same-origin fetch from /developers", () => {
  const ok = { "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", referer: "https://sendmoneycompare.com/developers" };
  assert.equal(isDemoRequest(demoHeaders(ok)), true);
  assert.equal(isDemoRequest(demoHeaders({ ...ok, referer: "https://sendmoneycompare.com/developers/" })), true);
  // A script without the browser's headers, a typed URL, a link, another page, another site.
  assert.equal(isDemoRequest(demoHeaders({})), false);
  assert.equal(isDemoRequest(demoHeaders({ ...ok, "sec-fetch-site": "none" })), false);
  assert.equal(isDemoRequest(demoHeaders({ ...ok, "sec-fetch-mode": "navigate" })), false);
  assert.equal(isDemoRequest(demoHeaders({ ...ok, referer: "https://sendmoneycompare.com/send-money" })), false);
  assert.equal(isDemoRequest(demoHeaders({ ...ok, "sec-fetch-site": "cross-site" })), false);
  assert.equal(isDemoRequest(demoHeaders({ "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors" })), false);
});

test("assistants: a person's AI assistant is served keyless on /api/ai; apps and crawlers are not", () => {
  assert.equal(assistantSource("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot", null), "chatgpt");
  assert.equal(assistantSource("Mozilla/5.0 (compatible; Claude-User/1.0)", null), "claude");
  assert.equal(assistantSource("Perplexity-User/1.0", null), "perplexity");
  // Seen on /api/ai on 2026-12-12: apps using it as a free feed.
  for (const ua of ["AfriConvert/1.0", "remit-rates/1.0 (homelab rate tracker; Docker-prod-dmz)", "Python-urllib/3.12", "node", "", "Mozilla/5.0 (compatible; Google-Apps-Script; beanserver; +https://script.google.com; id: x)"]) {
    assert.equal(assistantSource(ua, null), null, ua);
  }
  // Training and index crawlers are not a person asking.
  assert.equal(assistantSource("Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)", null), null);
  assert.equal(assistantSource("Mozilla/5.0 (compatible; ClaudeBot/1.0)", null), null);
});

test("daily limit resets at midnight UTC", () => {
  assert.equal(secondsUntilUtcMidnight(new Date("2026-12-13T23:59:30Z")), 30);
  assert.equal(secondsUntilUtcMidnight(new Date("2026-12-13T00:00:00Z")), 86400);
});
