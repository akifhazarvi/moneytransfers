#!/usr/bin/env tsx
/**
 * build-corridor-leaders.ts
 *
 * WHY THIS EXISTS
 * The site computes, per corridor, the one number no competitor can copy —
 * "X delivered the most on N of the last 91 days on USD->INR" — and then
 * publishes it only on corridor pages, which Google last crawled in March 2026.
 * Meanwhile /guides/*, the one family Google still crawls weekly, carries 60
 * hand-written claims that CONTRADICT that record ("Wise almost always delivers
 * the most rupees").
 *
 * (The example here used to be "Ria won 73 of 91" on USD->INR. That record was
 * an artifact: Ria's stored receive amounts were priced at its first-transfer
 * promo rate, and history ranked by receive amount. Corrected 2026-09-27 in
 * aggregate-history.ts; the leader is only as good as the rows beneath it.)
 *
 * This emits a compact per-pair leader record so {{CORRIDOR_LEADER:USD:INR}} can
 * state the measured finding in a guide instead of an author's recollection.
 * Same argument as {{LEADS:wise}}, which exists because guides carried
 * unqualified "X is consistently cheapest" lines the consistency index
 * contradicted — this is that fix at corridor resolution.
 *
 * WHY A SEPARATE SMALL FILE
 * rate-insights.json is 25 MB and rate-history.ts imports it statically. Pulling
 * that into ratings-tokens.ts would drag it into every guide, business page and
 * build script that renders a token. build-consistency-index.ts already
 * established the pattern: read the big file here, ship a small one.
 *
 * Usage: npx tsx scripts/build-corridor-leaders.ts
 */
import { readFileSync, writeFileSync } from "fs";
import path from "path";
import { HIDDEN_PROVIDER_SLUGS } from "../src/data/providers";

const INSIGHTS = path.join("src/data/scraped/rate-insights.json");
const OUTPUT = path.join("src/data/scraped/corridor-leaders.json");

/** Below this the "usual leader" is a coin toss dressed as a finding. */
const MIN_CONTESTED_DAYS = 30;

type Leader = { providerSlug: string; providerName?: string; wins: number };
type Insight = {
  providerConsistency?: {
    windowDays: number;
    contestedDays: number;
    leaders: Leader[];
  };
};

const raw = JSON.parse(readFileSync(INSIGHTS, "utf8")) as Record<string, Insight>;
const out: Record<string, { name: string; slug: string; wins: number; contestedDays: number; windowDays: number }> = {};

let skippedThin = 0;
for (const [pair, insight] of Object.entries(raw)) {
  const pc = insight?.providerConsistency;
  if (!pc?.leaders?.length) continue;
  if (pc.contestedDays < MIN_CONTESTED_DAYS) { skippedThin++; continue; }
  // A hidden provider is never named as a route's leader (2026-12-13): Instarem,
  // suspended since 2026-12-03 and hidden everywhere, was still "InstaReM, which
  // led on 60 of the last 91 days" on USD→PHP in guides and corridor copy. The
  // next leader's count was measured with every provider present, so it stays
  // a true record ("led on N of the last 91 days"), only never a hidden name.
  const top = pc.leaders.find((l) => !HIDDEN_PROVIDER_SLUGS.has(l.providerSlug));
  if (!top || top.wins <= 0) continue;
  out[pair] = {
    name: String(top.providerName ?? top.providerSlug),
    slug: top.providerSlug,
    wins: top.wins,
    contestedDays: pc.contestedDays,
    windowDays: pc.windowDays,
  };
}

writeFileSync(OUTPUT, JSON.stringify(out, null, 0));
const bytes = readFileSync(OUTPUT).length;
console.log(
  `build:corridor-leaders — ${Object.keys(out).length} pairs with a usual leader ` +
  `(${skippedThin} skipped under ${MIN_CONTESTED_DAYS} contested days), ${(bytes / 1024).toFixed(0)} KB`,
);
