import test from "node:test";
import assert from "node:assert/strict";

process.env.KV_REST_API_URL = "https://kv.example";
process.env.KV_REST_API_TOKEN = "t";

test("every hit is one RPUSH; the day's first line also sets the 90-day expiry; a failure never throws", async () => {
  const { logClick, destinationHost } = await import("../src/lib/click-log");
  const sent: unknown[][][] = [];
  let length = 1;
  globalThis.fetch = (async (_url: string, init: { body: string }) => {
    const commands = JSON.parse(init.body) as unknown[][];
    sent.push(commands);
    return new Response(JSON.stringify(commands.map((c) => ({ result: c[0] === "RPUSH" ? length : 1 }))));
  }) as unknown as typeof fetch;

  const hit = { t: Date.UTC(2026, 11, 19, 3, 0), r: "go" as const, p: "western-union", id: "smc_abc_def", to: "partner" as const, host: "westernunionfinancial.sjv.io", from: "outside" as const, c: "VE", ua: "x".repeat(500) };
  await logClick(hit);
  assert.equal(sent.length, 2);
  assert.equal(sent[0][0][0], "RPUSH");
  assert.equal(sent[0][0][1], "clk:v1:2026-12-19");
  const line = JSON.parse(String(sent[0][0][2]));
  assert.equal(line.id, "smc_abc_def");
  assert.equal(line.to, "partner");
  assert.equal(line.ua.length, 200, "the user agent is cut to 200 characters");
  assert.deepEqual(sent[1][0], ["EXPIRE", "clk:v1:2026-12-19", 90 * 86400]);

  sent.length = 0;
  length = 7;
  await logClick(hit);
  assert.equal(sent.length, 1, "later lines of the day cost one command");

  globalThis.fetch = (async () => { throw new Error("down"); }) as unknown as typeof fetch;
  await logClick(hit);

  assert.equal(destinationHost("https://westernunionfinancial.sjv.io/c/8475418/3869907/51756?subId1=x"), "westernunionfinancial.sjv.io");
  assert.equal(destinationHost("/send-money"), undefined);
});
