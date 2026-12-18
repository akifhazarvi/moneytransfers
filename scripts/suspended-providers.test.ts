import assert from "node:assert/strict";
import test from "node:test";
import { quotedWhileSuspended, suspendedProvidersNamedIn } from "../src/data/suspended-providers";

// Run: npx tsx --test scripts/suspended-providers.test.ts

test("rows a feed priced while Instarem was suspended are not quotes; its earlier days are", () => {
  assert.equal(quotedWhileSuspended("instarem", "2026-12-02"), false);
  assert.equal(quotedWhileSuspended("instarem", "2026-12-02T23:59:00.000Z"), false);
  assert.equal(quotedWhileSuspended("instarem", "2026-12-03"), true);
  assert.equal(quotedWhileSuspended("instarem", "2026-12-09T06:14:00.000Z"), true);
  assert.equal(quotedWhileSuspended("wise", "2026-12-09"), false);
  assert.equal(quotedWhileSuspended(undefined, "2026-12-09"), false);
  assert.equal(quotedWhileSuspended("instarem", undefined), false);
});

test("a guide that names a suspended provider gets the note", () => {
  assert.deepEqual(suspendedProvidersNamedIn("<p>InstaReM charges no fee</p>").map((p) => p.slug), ["instarem"]);
  assert.deepEqual(suspendedProvidersNamedIn("<p>Western Union and Wise</p>"), []);
});
