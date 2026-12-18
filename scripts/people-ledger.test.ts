// What the people ledger writes for each kind of hit (src/lib/people-ledger.ts),
// against a stubbed Upstash REST endpoint. Run: npx tsx --test scripts/people-ledger.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
// The ledger reads its env per call, so the stub below is in place in time.
import { ledgerRedirect, ledgerPageView, ledgerCompared, ledgerReviewEngaged, ledgerLoaded } from "../src/lib/people-ledger";

process.env.KV_REST_API_URL = "https://ledger.test";
process.env.KV_REST_API_TOKEN = "t";

type Cmd = (string | number)[];
let sent: Cmd[][] = [];
let reply: (cmds: Cmd[]) => unknown[] = (cmds) => cmds.map(() => 5);
globalThis.fetch = (async (_url: string, init: { body: string }) => {
  const cmds = JSON.parse(init.body) as Cmd[];
  sent.push(cmds);
  return new Response(JSON.stringify(reply(cmds).map((result) => ({ result }))));
}) as typeof fetch;


const base: Parameters<typeof ledgerRedirect>[0] = { provider: "wise", country: "us", person: "p1", isBot: false, onSiteClick: false, continued: false, pressed: false, externalReview: false, forwarded: false, untracked: false };
const fields = () => sent.flat().filter((c) => c[0] === "HINCRBY").map((c) => c[2]);
const steps = () => sent.flat().filter((c) => c[0] === "PFADD").map((c) => String(c[1]).split(":").pop());
const run = async (over: Partial<typeof base>) => {
  sent = [];
  await ledgerRedirect({ ...base, ...over });
  return { fields: fields(), steps: steps() };
};

test("an on-site click on TapTap forwards from our pages: a click and a person reached", async () => {
  assert.deepEqual(await run({ provider: "taptap-send", onSiteClick: true, forwarded: true }), { fields: ["US:click:taptap-send", "US:fwd:site:taptap-send"], steps: ["clicked", "reached"] });
});

test("an on-site click on Wise goes to the review page: a click, nothing forwarded yet", async () => {
  assert.deepEqual(await run({ onSiteClick: true }), { fields: ["US:click:wise"], steps: ["clicked"] });
});

test("a pressed Continue after an on-site click is a forward from our pages", async () => {
  assert.deepEqual(await run({ continued: true, pressed: true, forwarded: true }), { fields: ["US:fwd:site:wise"], steps: ["reached"] });
});

test("a pressed Continue on a review page reached from elsewhere is counted apart", async () => {
  assert.deepEqual(await run({ continued: true, pressed: true, externalReview: true, forwarded: true }), { fields: ["US:fwd:pressed:wise"], steps: ["reached"] });
});

test("a /go link opened outside our pages and forwarded at once: a person from outside who reached the provider", async () => {
  assert.deepEqual(await run({ provider: "taptap-send", forwarded: true, origin: "chatgpt.com" }), { fields: ["US:fwd:direct:taptap-send:chatgpt.com"], steps: ["outside", "reached"] });
});

test("a /go link opened outside our pages that goes to the review page first is held, and still a person", async () => {
  assert.deepEqual(await run({}), { fields: ["US:held:wise:none"], steps: ["outside"] });
});

test("a direct sponsor's Continue without the pressed mark forwards, counted as a Continue link, not our pages", async () => {
  assert.deepEqual(await run({ provider: "western-union", continued: true, forwarded: true }), { fields: ["US:fwd:direct:western-union:continue_link"], steps: ["reached"] });
});

test("a Continue without the pressed mark goes to the plain site", async () => {
  assert.deepEqual(await run({ continued: true, forwarded: true, untracked: true }), { fields: ["US:fwd:plain:wise"], steps: [] });
});

test("a self-identifying crawler user agent is not counted", async () => {
  sent = [];
  await ledgerRedirect({ ...base, isBot: true, onSiteClick: true, forwarded: true });
  assert.equal(sent.length, 0);
});

test("an unknown slug or country is bucketed, never stored raw", async () => {
  assert.deepEqual((await run({ provider: "Evil Slug!", country: undefined, onSiteClick: true })).fields, ["XX:click:other"]);
});

test("page views and comparisons count the person for the day", async () => {
  sent = [];
  await ledgerPageView("GB", true, "p2", "www.Bing.com");
  await ledgerPageView("GB", true, "p2");
  await ledgerPageView("GB", false, "p2");
  await ledgerCompared("GB", "p2");
  assert.deepEqual(fields(), ["GB:land", "GB:src:bing.com", "GB:land", "GB:src:direct", "GB:view", "GB:compared"]);
  assert.deepEqual(steps(), ["visit", "visit", "visit", "compared"]);
});

test("a page load counts the person before any scroll or tap; a landing load keeps its source", async () => {
  sent = [];
  await ledgerLoaded("IN", true, "p3", "utm_chatgpt.com");
  await ledgerLoaded("IN", false, "p3");
  await ledgerLoaded(null, true, "p4");
  assert.deepEqual(fields(), ["IN:load", "IN:lsrc:utm_chatgpt.com", "IN:load", "XX:load", "XX:lsrc:direct"]);
  assert.deepEqual(steps(), ["loaded", "loaded", "loaded"]);
});

test("a source label never carries a colon or runs long", async () => {
  assert.deepEqual((await run({ origin: "sponsor_western-union:bar:us" })).fields, ["US:held:wise:sponsor_western-union_bar_us"]);
  assert.equal(String((await run({ origin: "x".repeat(200) })).fields[0]).length, "US:held:wise:".length + 60);
});

test("a review page engaged by someone from elsewhere", async () => {
  sent = [];
  await ledgerReviewEngaged("IN", "remitly", "ext");
  assert.deepEqual(fields(), ["IN:review:ext:remitly"]);
});

test("keys get an expiry only when they are new", async () => {
  reply = (cmds) => cmds.map((c) => (c[0] === "EXPIRE" ? 1 : 5));
  sent = [];
  await ledgerPageView("US", false, "p3");
  assert.equal(sent.length, 1, "no EXPIRE round-trip for an existing key");
  reply = (cmds) => cmds.map(() => 1);
  sent = [];
  await ledgerPageView("US", false, "p3");
  assert.deepEqual(sent[1].map((c) => c[0]), ["EXPIRE", "EXPIRE"]);
  reply = (cmds) => cmds.map(() => 5);
});

test("a store failure never throws", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error("down"); }) as typeof fetch;
  await ledgerRedirect({ ...base, onSiteClick: true });
  globalThis.fetch = real;
});
