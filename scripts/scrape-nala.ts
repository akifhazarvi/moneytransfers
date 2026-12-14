/**
 * NALA rate feed: NALA's own rates and the rates it reads from competitors.
 *
 * nala.com's "compare rates" widget (nala-calculator.vercel.app/bundle.js)
 * fetches one public, keyless endpoint:
 *
 *   GET https://partners-api.prod.nala-api.com/v1/fx/rates
 *   → { code: 200, data: [{ source_currency, destination_currency, rate,
 *        provider_name, created_at }], meta: { total } }
 *
 * Rows named "NALA" are NALA's own rates (USD/GBP/EUR → 14 African and Asian
 * currencies, 42 pairs on 2026-12-14). The others are NALA's readings of
 * competitors' websites (Western Union, Remitly, Sendwave, WorldRemit, TapTap
 * Send, Ria, Xoom, TransferGo), each stamped with the time NALA read it.
 *
 * RATES ONLY — NO FEE. The feed carries no fee and NALA publishes no fee
 * schedule: its help centre says "transfer fees may apply depending on your
 * destination country, payout method and amount", with an extra fee on some
 * corridors (Pakistan) and a service fee below £20/$20/€20
 * (help.nala.money/en/articles/6633372, checked 2026-12-14). A rate with an
 * unknown fee is not a price, so every row is written `feePublished: false`
 * and unified-quotes shows it labelled "rate only" and never ranks it
 * (CLAUDE.md failure mode 13: never price a missing fee at 0). The receive
 * amount stored is the amount × rate, before any fee. Once NALA's fees are
 * known (in-app check or a partner agreement), add them here and drop the flag
 * for NALA's own rows: they are first-party rates and would rank in tier 1.
 *
 * Competitor readings fill gaps only: unified-quotes lists an unranked row for
 * a provider only where it has no priced quote on that route, so a NALA reading
 * never replaces a quote we collected ourselves.
 *
 * Readings NALA took more than 72h before its freshest are not written: a
 * 2-week-old Ria reading (2026-11-30, seen 2026-12-14) is not a current rate,
 * and the merge layer's stale gate and the scrape-health dark-provider check
 * use the same 72h window.
 *
 * The file is nala-rates.json, NOT *-quotes.json, on purpose: the history
 * snapshot (aggregate-history.ts) and research scripts glob *-quotes.json and
 * would count a fee-less rate as a full payout in leaders and the consistency
 * index.
 *
 * New routes show in the comparison only: corridor pages are capped by
 * src/data/corridor-page-allowlist.ts (strict rule 13).
 */
import * as fs from "fs";
import * as path from "path";
import { sendAmountsFor } from "./lib/browser";
import { roundRate } from "./lib/scrape-budget";

const OUTPUT_DIR = path.join(__dirname, "..", "src", "data", "scraped");
const OUTPUT = path.join(OUTPUT_DIR, "nala-rates.json");
const ENDPOINT = "https://partners-api.prod.nala-api.com/v1/fx/rates";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MAX_BEHIND_MS = 72 * 3600_000;

/** NALA's provider_name → our slug. A name not listed is skipped with a WARN (a slug with no /go destination fails scrape health). */
const SLUGS: Record<string, string> = {
  nala: "nala",
  "western union": "western-union",
  remitly: "remitly",
  sendwave: "sendwave",
  worldremit: "worldremit",
  "taptap send": "taptap-send",
  ria: "ria",
  xoom: "xoom",
  transfergo: "transfergo",
};
const DISPLAY: Record<string, string> = {
  nala: "NALA",
  "western-union": "Western Union",
  remitly: "Remitly",
  sendwave: "Sendwave",
  worldremit: "WorldRemit",
  "taptap-send": "TapTap Send",
  ria: "Ria",
  xoom: "Xoom",
  transfergo: "TransferGo",
};

interface FeedRow {
  source_currency: string;
  destination_currency: string;
  rate: string;
  provider_name: string;
  created_at: string;
}

function isFeedRow(r: unknown): r is FeedRow {
  const o = r as Record<string, unknown>;
  return !!o && typeof o.source_currency === "string" && typeof o.destination_currency === "string" &&
    typeof o.rate === "string" && typeof o.provider_name === "string" && typeof o.created_at === "string";
}

function loadMidRates(): Record<string, number> {
  try {
    return JSON.parse(fs.readFileSync(path.join(OUTPUT_DIR, "xe-midmarket-rates.json"), "utf-8")).rates ?? {};
  } catch {
    return {};
  }
}

async function main() {
  const res = await fetch(ENDPOINT, {
    headers: { "User-Agent": UA, Accept: "application/json", Origin: "https://www.nala.com", Referer: "https://www.nala.com/" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`NALA rates: HTTP ${res.status}`);
  const body = (await res.json()) as { data?: unknown };
  if (!Array.isArray(body.data)) throw new Error("NALA rates: response has no data array");

  const feed = body.data.filter(isFeedRow);
  const freshest = Math.max(0, ...feed.map((r) => Date.parse(r.created_at)).filter(Number.isFinite));
  const mid = loadMidRates();
  const out: Record<string, unknown>[] = [];
  const skipped = { unknownProvider: new Set<string>(), old: 0, badRate: 0 };

  for (const r of feed) {
    const slug = SLUGS[r.provider_name.trim().toLowerCase()];
    if (!slug) {
      skipped.unknownProvider.add(r.provider_name);
      continue;
    }
    const at = Date.parse(r.created_at);
    if (!Number.isFinite(at) || freshest - at > MAX_BEHIND_MS) {
      skipped.old++;
      continue;
    }
    const rate = Number(r.rate);
    const from = r.source_currency.toUpperCase();
    const to = r.destination_currency.toUpperCase();
    if (!Number.isFinite(rate) || rate <= 0) {
      skipped.badRate++;
      continue;
    }
    const midMarketRate = mid[from] && mid[to] ? mid[to] / mid[from] : 0;
    const markup = midMarketRate > 0 ? Math.round(((midMarketRate - rate) / midMarketRate) * 10000) / 100 : 0;
    for (const amount of sendAmountsFor(from)) {
      out.push({
        provider: DISPLAY[slug],
        providerSlug: slug,
        providerType: "moneyTransferProvider",
        sendCurrency: from,
        receiveCurrency: to,
        sendAmount: amount,
        fee: 0,
        feePublished: false,
        exchangeRate: roundRate(rate),
        midMarketRate: midMarketRate ? roundRate(midMarketRate) : 0,
        markup,
        receiveAmount: Math.round(amount * rate * 100) / 100,
        paymentMethod: null,
        deliveryMethod: null,
        deliveryEstimate: null,
        // When NALA read the rate, not when we fetched the feed.
        dateCollected: new Date(at).toISOString(),
        source: slug === "nala" ? "nala-api" : "nala-comparison",
      });
    }
  }

  out.sort((a, b) =>
    String(a.providerSlug).localeCompare(String(b.providerSlug)) ||
    String(a.sendCurrency).localeCompare(String(b.sendCurrency)) ||
    String(a.receiveCurrency).localeCompare(String(b.receiveCurrency)) ||
    Number(a.sendAmount) - Number(b.sendAmount));

  if (skipped.unknownProvider.size) console.warn(`WARN unmapped NALA provider names (add to SLUGS): ${[...skipped.unknownProvider].join(", ")}`);
  if (skipped.old) console.log(`  skipped ${skipped.old} readings more than 72h behind the feed's freshest`);
  if (skipped.badRate) console.warn(`WARN ${skipped.badRate} rows with no usable rate`);

  // Zero rows means the feed broke, not that NALA stopped quoting: keep the
  // previous file (it ages out as stale, labelled) instead of wiping it.
  if (out.length === 0 && fs.existsSync(OUTPUT)) {
    console.error("\n✗ NALA: 0 rows — keeping the previous nala-rates.json");
    process.exitCode = 1;
    return;
  }
  fs.writeFileSync(OUTPUT, JSON.stringify(out, null, 2) + "\n");
  const own = out.filter((r) => r.providerSlug === "nala");
  const pairs = (rows: Record<string, unknown>[]) => new Set(rows.map((r) => `${r.sendCurrency}>${r.receiveCurrency}`)).size;
  console.log(`\nWrote ${OUTPUT}: ${out.length} rows — NALA ${pairs(own)} pairs, competitors ${pairs(out.filter((r) => r.providerSlug !== "nala"))} pairs (feed: ${feed.length} readings)`);
}

main().catch((err) => {
  console.error("NALA scraper failed:", err);
  process.exit(1);
});
