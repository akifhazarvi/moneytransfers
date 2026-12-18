/**
 * The figures our press pitches quote (docs/outreach/press-pitches.md), read
 * from the same data the site prints. A pitch is a snapshot: rerun this the
 * day it goes out and replace every number and date in the pitch.
 *
 *   npx tsx scripts/report-pitch-figures.ts
 *   npx tsx scripts/report-pitch-figures.ts --from=GBP --to=EUR,INR,PLN,PHP --amounts=1000,100
 *   npx tsx scripts/report-pitch-figures.ts --spread=USD:INR,USD:MXN,GBP:INR
 *   npx tsx scripts/report-pitch-figures.ts --from=USD --to=MXN,INR,PHP --amounts=1000 \
 *     --banks=moneygram,remitly,western-union,wise,xoom   (any providers, not only banks)
 *
 * 1. Banks vs the top payout: for each route, generateQuotes() (ranked rows
 *    only: no indicative, rate-only, stale or above-market rows), the top
 *    payout, and how much less each listed bank delivers, valued at the
 *    mid-market rate in the sending currency. Bank rows come from Wise's
 *    comparison feed (source: wise-comparison-api): a pitch must say so.
 * 2. Site tokens, rendered by renderDataTokens(), so a pitch says what the
 *    site says: live $1,000 spread, $100 history payout gap, leader,
 *    rotation, tracked provider count.
 *
 * Reporting rules that apply to pitches as much as pages (CLAUDE.md rules 5
 * and 7): medians, never means; a history figure is a 100-unit figure; say
 * which provider count; "cheapest" only for a measured top payout.
 */
import { generateQuotes } from "../src/lib/quotes-engine";
import { getExchangeRate, getProviderName } from "../src/data/providers";
import { renderDataTokens } from "../src/lib/ratings-tokens";
import { COVERAGE } from "../src/lib/site-stats";

const arg = (name: string, fallback: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;

const FROM = arg("from", "GBP");
const TO = arg("to", "EUR,INR,PLN,PHP").split(",");
const AMOUNTS = arg("amounts", "1000,100").split(",").map(Number);
// UK high-street banks. RBS prices as NatWest (same group), so it is left out
// rather than counted twice.
const BANKS = arg("banks", "barclays,hsbc,lloyds,natwest,nationwide,santander").split(",");
const SPREAD = arg("spread", "USD:INR,USD:MXN,USD:PHP,GBP:INR,GBP:EUR").split(",");
// How many of the top payouts to list per route (the Reddit answer quotes 3).
const TOP = Number(arg("top", "3"));

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const money = (n: number) => n.toFixed(2);

console.log(`\n# Banks vs the top payout, ${FROM} → ${TO.join(", ")}`);
for (const amount of AMOUNTS) {
  const gaps: number[] = [];
  const perBank = new Map<string, number[]>();
  const dates = new Set<string>();
  console.log(`\n## ${FROM} ${amount}`);
  for (const to of TO) {
    const rows = generateQuotes(amount, FROM, to)
      .filter((q) => !q.isIndicative && !q.unranked)
      .sort((a, b) => b.receiveAmount - a.receiveAmount);
    if (rows.length < 3) {
      console.log(`${FROM}→${to}: ${rows.length} ranked quotes, too few to compare`);
      continue;
    }
    const mid = getExchangeRate(FROM, to) * amount;
    const costPct = (receive: number) => (1 - receive / mid) * 100;
    const top = rows[0];
    rows.forEach((q) => q.dateCollected && dates.add(q.dateCollected.slice(0, 10)));
    console.log(
      `${FROM}→${to}: ${rows.length} ranked; top payout ${getProviderName(top.providerSlug)} ` +
        `${money(top.receiveAmount)} ${to} (cost ${costPct(top.receiveAmount).toFixed(2)}% = ${FROM} ${money((costPct(top.receiveAmount) / 100) * amount)}); ` +
        `median cost of all ranked ${median(rows.map((q) => costPct(q.receiveAmount))).toFixed(2)}%`,
    );
    if (TOP > 0) {
      console.log(
        `   top ${TOP}: ` +
          rows
            .slice(0, TOP)
            .map((q) => `${getProviderName(q.providerSlug)} ${money(q.receiveAmount)} ${to} (fee ${money(q.fee)})`)
            .join(" | "),
      );
    }
    for (const q of rows.filter((r) => BANKS.includes(r.providerSlug))) {
      const gap = ((top.receiveAmount - q.receiveAmount) / mid) * amount;
      const cost = (costPct(q.receiveAmount) / 100) * amount;
      gaps.push(gap);
      perBank.set(q.providerSlug, [...(perBank.get(q.providerSlug) ?? []), gap]);
      console.log(
        `   ${getProviderName(q.providerSlug).padEnd(22)} fee ${money(q.fee)}  cost ${costPct(q.receiveAmount).toFixed(2)}% ` +
          `(${FROM} ${money(cost)}: fee ${money(q.fee)} + rate ${money(cost - q.fee)})  ${money(gap)} less than the top payout`,
      );
    }
  }
  if (gaps.length) {
    console.log(
      `→ ${gaps.length} quotes from the listed providers (--banks): ${FROM} ${money(Math.min(...gaps))}–${money(Math.max(...gaps))} less than the top payout, median ${money(median(gaps))}`,
    );
    for (const [slug, g] of perBank) {
      console.log(`   ${getProviderName(slug).padEnd(22)} ${money(Math.min(...g))}–${money(Math.max(...g))} (${g.length} routes)`);
    }
  }
  console.log(`   quotes collected: ${[...dates].sort().join(", ")}`);
}

console.log(`\n# Site figures (as the site prints them today)`);
console.log(`Tracked providers: ${COVERAGE.providers}`);
console.log(renderDataTokens(`Top leader: {{TOP_LEADER}}, leads {{TOP_LEADS}}`));
console.log(renderDataTokens(`Routes where today's top payout is not the usual one: {{ROTATION_RATE}}`));
for (const pair of SPREAD) {
  const [from, to] = pair.split(":");
  console.log(
    renderDataTokens(
      `${from}→${to}: live $1,000-size spread best vs worst {{SPREAD_PCT:${from}:${to}:1000}}; ` +
        `history (100 units, median day) best vs worst {{PAYOUT_GAP:${from}:${to}}} over {{PAYOUT_GAP_PERIOD:${from}:${to}}}`,
    ),
  );
}
