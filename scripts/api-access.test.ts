/**
 * Who the Data API serves (src/lib/public-api.ts authorize(), api-keys.ts
 * checkKey()), against a stubbed key store: no network, nothing written.
 *
 *   npx tsx --test scripts/api-access.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";

// The key store is read from the environment when api-keys.ts loads.
process.env.KV_REST_API_URL = "https://store.invalid";
process.env.KV_REST_API_TOKEN = "test";

const KEY = "smc_AAAAAAAAAAAAAAAAAAAAAAAA";
let store: { found: boolean; used: number; record: string } | "slow" = { found: true, used: 1, record: "{}" };

globalThis.fetch = (async (_url: unknown, init?: { body?: string; signal?: AbortSignal }) => {
  const [[command]] = JSON.parse(init?.body ?? "[[]]") as string[][];
  if (command !== "EVAL") throw new Error(`unexpected store command ${command}`);
  if (store === "slow") throw new Error("timeout");
  const result = store.found ? [1, store.used, store.record] : [0, 0, ""];
  return new Response(JSON.stringify([{ result }]), { status: 200 });
}) as typeof fetch;

// Loaded after the environment and fetch stub above are in place.
import type * as PublicApi from "../src/lib/public-api";
let authorize: typeof PublicApi.authorize;
const FREE_DAILY_LIMIT = 100; // src/data/api-plans.ts; asserted below
test.before(async () => {
  ({ authorize } = await import("../src/lib/public-api"));
  const plans = await import("../src/data/api-plans");
  assert.equal(plans.FREE_DAILY_LIMIT, FREE_DAILY_LIMIT, "update this test's copy of the free limit");
});

const req = (query: string, headers: Record<string, string> = {}) =>
  new Request(`https://sendmoneycompare.com/api/v1/quotes?from=USD&to=INR&amount=1000${query}`, { headers: { "x-smc-test": "1", ...headers } });

test("a valid key under its limit is served, and only its answer is cacheable", async () => {
  store = { found: true, used: 3, record: JSON.stringify({ email: "a@b.io" }) };
  const d = await authorize(req(`&key=${KEY}`));
  assert.equal(d.refusal, null);
  assert.equal(d.shareable, true);
  assert.equal(d.access.key, "valid");
  assert.match(d.access.note, new RegExp(`${FREE_DAILY_LIMIT} requests a day`));
});

test("the free limit allows exactly FREE_DAILY_LIMIT a day, then 429 until midnight UTC", async () => {
  store = { found: true, used: FREE_DAILY_LIMIT, record: "{}" };
  assert.equal((await authorize(req(`&key=${KEY}`))).refusal, null);
  store = { found: true, used: FREE_DAILY_LIMIT + 1, record: "{}" };
  const d = await authorize(req(`&key=${KEY}`));
  assert.equal(d.refusal?.status, 429);
  assert.equal(d.shareable, false);
  assert.equal(d.refusal?.headers.get("cache-control"), "private, no-store");
  assert.ok(Number(d.refusal?.headers.get("retry-after")) > 0);
  assert.match((await d.refusal!.json()).error, /write to info@sendmoneycompare\.com/);
});

test("a key's own limit overrides the free one", async () => {
  store = { found: true, used: FREE_DAILY_LIMIT + 50, record: JSON.stringify({ email: "a@b.io", limit: 5000 }) };
  const d = await authorize(req(`&key=${KEY}`));
  assert.equal(d.refusal, null);
  assert.match(d.access.note, /5,000 requests a day/);
});

test("the e2e header never lifts a key's limit", async () => {
  store = { found: true, used: FREE_DAILY_LIMIT + 1, record: "{}" };
  assert.equal((await authorize(req(`&key=${KEY}`, { "x-smc-test": "1" }))).refusal?.status, 429);
});

test("an unknown key, or no key, is a 401 that says how to get one", async () => {
  store = { found: false, used: 0, record: "" };
  for (const query of [`&key=${KEY}`, "&key=not-a-key", ""]) {
    const d = await authorize(req(query));
    assert.equal(d.refusal?.status, 401, query);
    assert.equal(d.refusal?.headers.get("cache-control"), "private, no-store");
    assert.ok(d.refusal?.headers.get("www-authenticate"));
    assert.equal((await d.refusal!.json()).getKey, "https://sendmoneycompare.com/developers#key");
  }
});

test("a slow store serves a key-shaped key, uncached", async () => {
  store = "slow";
  const d = await authorize(req(`&key=${KEY}`));
  assert.equal(d.refusal, null);
  assert.equal(d.access.key, "unchecked");
  assert.equal(d.shareable, false);
});

test("the /developers demo is served keyless and uncached; the same headers elsewhere are not", async () => {
  const demo = { "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", referer: "https://sendmoneycompare.com/developers" };
  const d = await authorize(req("", demo));
  assert.equal(d.refusal, null);
  assert.equal(d.shareable, false);
  assert.equal(d.access.key, null);
  assert.equal((await authorize(req("", { ...demo, referer: "https://sendmoneycompare.com/" }))).refusal?.status, 401);
});

test("an AI assistant is keyless only where assistants are allowed (/api/ai)", async () => {
  const chatgpt = { "user-agent": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot" };
  const ai = await authorize(req("", chatgpt), { assistants: true });
  assert.equal(ai.refusal, null);
  assert.equal(ai.shareable, false);
  assert.equal((await authorize(req("", chatgpt))).refusal?.status, 401, "/api/v1 has no assistant exception");
  assert.equal((await authorize(req("", { "user-agent": "AfriConvert/1.0" }), { assistants: true })).refusal?.status, 401);
});
