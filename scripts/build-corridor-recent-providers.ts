/**
 * Builds src/data/corridor-recent-providers.json: for every currency pair, the
 * most providers that quoted it with a FRESH quote in any one snapshot of the
 * last WINDOW_DAYS days (src/data/scraped/history/quotes-*.json.gz, the raw
 * snapshot of every live quote file, written each scrape run).
 *
 * Why (owner decision 2026-12-07, Bing readout): a corridor page's tier — and so
 * whether it renders, whether it is indexed and whether it is in the sitemap —
 * counted only the providers in the current snapshot. When one scraper failed
 * (TapTap's partner API from 2026-11-18, Instarem's maintenance from 12-03), its
 * routes fell below the threshold and 27 pages answered 404 overnight, to come
 * back when the scraper recovered. Bing drops a page that 404s, and the churn
 * costs trust. corridor-tiers.ts takes the larger of the current count and this
 * one, so a page survives a dip of up to WINDOW_DAYS days and still goes away
 * when a route genuinely loses its providers.
 *
 * A row counts only while it is fresh: collected at most STALE_HOURS before the
 * snapshot that holds it, the same 72 hours unified-quotes.ts uses before it
 * stops ranking a row. Snapshots copy a dead scraper's file run after run, and
 * history/corridors/*.json keeps those copies (TapTap's 2026-11-18 rows sit on
 * every day to 12-07), so that series cannot tell a quoting provider from a
 * stopped one — this reads the snapshots and each row's own date instead. It
 * reads every amount, not only the 100-unit row the history keeps, so routes
 * where few providers quote 100 units (INR, OFX, SkyRemit) are not undercounted.
 *
 * The window ends at the newest snapshot, not at the wall clock, so the same
 * data always gives the same file. Runs in prebuild, before
 * build-corridor-uniqueness.ts and build-corridor-render-manifest.ts, which read
 * the tiers. It decides which pages exist; it changes no quote, rank or figure.
 *
 *   npx tsx scripts/build-corridor-recent-providers.ts
 */
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HIDDEN_PROVIDER_SLUGS } from "../src/data/providers";
import { readSnapshot, snapshotStamp } from "./lib/history-snapshots";

const WINDOW_DAYS = 14;
const STALE_HOURS = 72;
const HISTORY = join(process.cwd(), "src/data/scraped/history");
const OUT = join(process.cwd(), "src/data/corridor-recent-providers.json");

// The same provider under another source's spelling, so it is not counted
// twice. The duplicates from SLUG_ALIASES in scripts/aggregate-history.ts and
// src/lib/unified-quotes.ts (both private copies) that can meet on one route.
const SAME_PROVIDER: Record<string, string> = {
  "world-remit": "worldremit",
  western_union: "western-union",
  westernunion: "western-union",
  "xe-money-transfer": "xe",
  "xe-money-transfer-fx": "xe",
  "revolut-money-transfer": "revolut",
  taptapsend: "taptap-send",
  "tap-tap-send": "taptap-send",
  "ria-money-transfer": "ria",
  "ria-financial": "ria",
  money_gram: "moneygram",
  "money-gram": "moneygram",
  "currency-fair": "currencyfair",
  "send-wave": "sendwave",
  pandaremit: "panda-remit",
};

type Row = { providerSlug?: string; sendCurrency?: string; receiveCurrency?: string; receiveAmount?: number; dateCollected?: string };

const snapshots = readdirSync(HISTORY)
  .map((file) => ({ file, stamp: snapshotStamp(file) }))
  .filter((s): s is { file: string; stamp: string } => Boolean(s.stamp))
  .map((s) => ({ ...s, at: Date.parse(`${s.stamp.slice(0, 10)}T${s.stamp.slice(11).replace("-", ":")}:00Z`) }))
  .filter((s) => Number.isFinite(s.at))
  .sort((a, b) => a.at - b.at);
if (snapshots.length === 0) throw new Error(`no quote snapshots in ${HISTORY}`);

const newest = snapshots[snapshots.length - 1].at;
const windowStart = newest - WINDOW_DAYS * 24 * 3600_000;
const inWindow = snapshots.filter((s) => s.at > windowStart);

const most: Record<string, number> = {};
for (const snap of inWindow) {
  const byPair = new Map<string, Set<string>>();
  for (const r of readSnapshot<Row[]>(HISTORY, snap.file)) {
    if (!r.providerSlug || !r.sendCurrency || !r.receiveCurrency || !((r.receiveAmount ?? 0) > 0)) continue;
    const collected = r.dateCollected ? Date.parse(r.dateCollected) : NaN;
    if (!Number.isFinite(collected) || snap.at - collected > STALE_HOURS * 3600_000) continue;
    const slug = SAME_PROVIDER[r.providerSlug] ?? r.providerSlug;
    if (HIDDEN_PROVIDER_SLUGS.has(slug)) continue;
    const pair = `${r.sendCurrency}_${r.receiveCurrency}`;
    let set = byPair.get(pair);
    if (!set) byPair.set(pair, (set = new Set()));
    set.add(slug);
  }
  for (const [pair, set] of byPair) if (set.size > (most[pair] ?? 0)) most[pair] = set.size;
}

const pairs = Object.fromEntries(Object.entries(most).sort(([a], [b]) => a.localeCompare(b)));
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
writeFileSync(
  OUT,
  JSON.stringify({ windowDays: WINDOW_DAYS, staleHours: STALE_HOURS, from: day(inWindow[0].at), through: day(newest), snapshots: inWindow.length, pairs }, null, 2) + "\n",
);
console.log(`corridor-recent-providers.json: ${Object.keys(pairs).length} pairs from ${inWindow.length} snapshots, ${day(inWindow[0].at)} – ${day(newest)} (written)`);
