/**
 * Builds src/data/payout-gaps.json: for every currency pair in the quote
 * history, the median day's gap between the provider that delivered the most
 * and the one that delivered the least, at the 100-unit send the history keeps
 * (src/data/scraped/history/corridors/{FROM}-{TO}.json, written by
 * aggregate-history.ts with the same tiers, integrity and staleness guards as
 * the live comparison).
 *
 * Why: two guides (best-exchange-rate-money-transfer-2027, 2026-11-29, and
 * how-much-money-will-my-family-receive, 2026-12-09) hand-typed this measure —
 * "the best-versus-worst gap runs about 8–9%, so on a $1,000 transfer that's
 * roughly $80–$90". The 8–9% was the $100 gap; on $1,000 a fixed fee weighs a
 * tenth as much, and the live $1,000 gap on the same five routes was 4.6–5.5%
 * on 2026-12-13. Read through {{PAYOUT_GAP:FROM:TO}} the figure says which
 * amount it is and moves with the data (CLAUDE.md rule 7).
 *
 *   {{PAYOUT_GAP:USD:INR}}         "7.8%"  — median day, most vs least delivered
 *   {{PAYOUT_GAP_DAYS:USD:INR}}    "254"   — days with 3+ providers compared
 *   {{PAYOUT_GAP_PERIOD:USD:INR}}  "13 March – 12 December 2026"
 *
 * A day counts when 3+ providers quoted the route (fewer is not a comparison,
 * rule 6); hidden providers are left out as they are everywhere else. Runs in
 * prebuild; it changes no quote, rank or page.
 *
 *   npx tsx scripts/build-payout-gaps.ts
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HIDDEN_PROVIDER_SLUGS } from "../src/data/providers";

const SEND_AMOUNT = 100; // the only amount history/corridors keeps
const MIN_PROVIDERS = 3;
const MIN_DAYS = 30;
const DIR = join(process.cwd(), "src/data/scraped/history/corridors");
const OUT = join(process.cwd(), "src/data/payout-gaps.json");

interface Day {
  date: string;
  providers: Record<string, { rate?: number; receiveAmount?: number }>;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const pairs: Record<string, { gapPct: number; days: number; from: string; to: string }> = {};
for (const file of readdirSync(DIR).filter((f) => /^[A-Z]{3}-[A-Z]{3}\.json$/.test(f)).sort()) {
  const days = JSON.parse(readFileSync(join(DIR, file), "utf8")) as Day[];
  const gaps: number[] = [];
  const dates: string[] = [];
  for (const day of days) {
    const paid = Object.entries(day.providers ?? {})
      .filter(([slug, p]) => !HIDDEN_PROVIDER_SLUGS.has(slug) && (p.rate ?? 0) > 0 && (p.receiveAmount ?? 0) > 0)
      .map(([, p]) => p.receiveAmount as number);
    if (paid.length < MIN_PROVIDERS) continue;
    const most = Math.max(...paid);
    const least = Math.min(...paid);
    gaps.push(((most - least) / least) * 100);
    dates.push(day.date);
  }
  if (gaps.length < MIN_DAYS) continue;
  dates.sort();
  pairs[file.slice(0, 7).replace("-", "_")] = {
    gapPct: Math.round(median(gaps) * 10) / 10,
    days: gaps.length,
    from: dates[0],
    to: dates[dates.length - 1],
  };
}

writeFileSync(
  OUT,
  JSON.stringify({ sendAmount: SEND_AMOUNT, minProviders: MIN_PROVIDERS, minDays: MIN_DAYS, pairs }, null, 1) + "\n",
);
console.log(`payout-gaps: ${Object.keys(pairs).length} pairs with ${MIN_DAYS}+ compared days → src/data/payout-gaps.json`);
