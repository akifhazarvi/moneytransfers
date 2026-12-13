/**
 * SendMoneyCompare Wrapped: the year in money transfers → src/data/research/wrapped-<year>.json
 *
 *   npx tsx scripts/build-wrapped.ts --year=2026 --to=2026-12-11 [--ga4=<saved GA4 pull>]
 *
 * Run by hand, once per edition (like build-monthly-report.ts). An edition is
 * frozen: the page reads only this file, so its figures do not move with each
 * scrape, and the window it covers is printed beside them.
 *
 * INPUTS — nothing is re-scraped or re-merged here, so no figure on the page
 * can disagree with the history the rest of the site reads:
 *   - history/corridors/{FROM}-{TO}.json: one row per day and provider for a
 *     100-unit send, after source tiering and the quote-integrity guards
 *     (aggregate-history.ts). So every provider figure is a 100-unit figure
 *     (rule 7: "a history figure is a $100 figure"), and the page says so.
 *   - history/midmarket-daily.json: USD-based mid-market closes. They start in
 *     2021, so currency figures cover the whole calendar year; provider figures
 *     start when the quote archive did (2026-03-13).
 *   - history/index.json: how many quotes each snapshot recorded.
 *   - the finished studies (weekend markup, delivery speed, first-transfer
 *     offers, reader savings), copied as they stand, so Wrapped repeats them
 *     rather than recomputing them a second way.
 *   - --ga4: a saved GA4 pull (see READERS below). Without it the previous
 *     edition's readers block is kept.
 *
 * WHO COUNTS (decided 2026-12-13, building the first edition):
 *   - Every provider that was trading counts on the days it quoted, hidden or
 *     not. Dropping a hidden provider before ranking hands its days to the
 *     runner-up: with Instarem filtered out, Paysend "led USD→INR on 213 days in
 *     a row", while Instarem paid more on 52 of the last 91 of them. Shares are
 *     therefore measured against the full field, and a hidden provider is never
 *     NAMED (build-corridor-leaders.ts takes the same line).
 *   - A provider's rows after it stopped trading are dropped (SUSPENDED): the
 *     Wise comparison and RemitRoutes feeds kept quoting Instarem after it shut
 *     every service on 2026-12-03.
 *   - Routes involving a PARALLEL_RATE_CURRENCIES currency are left out of the
 *     provider figures: the mid-market benchmark is unreliable there (USD→NGN
 *     reads as beating mid-market), and the quote guards are relaxed for them.
 *   - A row outside [−2%, 40%) of total cost is left out, as trueCostPct() does.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { providerKind } from "../src/lib/remittance-cost-index";
import { PARALLEL_RATE_CURRENCIES } from "../src/lib/quote-integrity";
import { getProviderName, HIDDEN_PROVIDER_SLUGS } from "../src/data/providers";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, "").split("=");
    return [k, v.join("=")];
  }),
);
const YEAR = Number(args.year ?? new Date().getUTCFullYear());
const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
/** The last day of the edition. Defaults to yesterday: today's collection is not finished. */
const TO = args.to ?? yesterday;
const FROM_RATES = `${YEAR}-01-01`;

const ROOT = join(__dirname, "..");
const HISTORY = join(ROOT, "src/data/scraped/history");
const OUT = join(ROOT, `src/data/research/wrapped-${YEAR}.json`);
const AMOUNT = 100;

/** Rows dated on or after this day are not a provider trading. */
const SUSPENDED: Record<string, string> = {
  instarem: "2026-12-03", // suspended every service; feeds kept quoting it
};
/** The archive is split here for "first half" vs "second half" of its year. */
const SPLIT = `${YEAR}-08-01`;
/** A route must have this many contested days to be ranked on spread or rotation. */
const MIN_ROUTE_DAYS = 60;
/** A streak survives at most this many calendar days between two contested
 *  days on its route: up to STREAK_MAX_GAP_DAYS − 1 days with no competing
 *  quote (uncollected, or one provider alone) do not break it. */
const STREAK_MAX_GAP_DAYS = 3;

const median = (xs: number[]): number => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const sig = (n: number, d = 5) => Number(n.toPrecision(d));
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const name = (slug: string) => getProviderName(slug);
const shown = (slug: string) => !HIDDEN_PROVIDER_SLUGS.has(slug);

// ── Mid-market closes ──────────────────────────────────────────────────────
type MidDay = { date: string; rates: Record<string, number> };
const midDays = (JSON.parse(readFileSync(join(HISTORY, "midmarket-daily.json"), "utf8")) as MidDay[])
  .map((d) => ({ date: d.date, rates: { ...d.rates, USD: 1 } as Record<string, number> }))
  .sort((a, b) => a.date.localeCompare(b.date));
const mid = new Map(midDays.map((d) => [d.date, d.rates]));

// ── 1. Every usable observation, by route ──────────────────────────────────
type Row = { receiveAmount: number };
type Day = { date: string; providers: Record<string, Row> };
type Obs = { date: string; slug: string; pct: number; receive: number };

const byRoute = new Map<string, Obs[]>();
const recordedDates = new Set<string>();
let routesTracked = 0;
const currenciesTracked = new Set<string>();
for (const file of readdirSync(join(HISTORY, "corridors")).filter((f) => f.endsWith(".json"))) {
  const route = file.replace(/\.json$/, "");
  const [from, to] = route.split("-");
  routesTracked++;
  currenciesTracked.add(from).add(to);
  const days = JSON.parse(readFileSync(join(HISTORY, "corridors", file), "utf8")) as Day[];
  for (const d of days) if (d.date <= TO) recordedDates.add(d.date);
  if (PARALLEL_RATE_CURRENCIES.has(from) || PARALLEL_RATE_CURRENCIES.has(to)) continue;
  const obs: Obs[] = [];
  for (const day of days) {
    if (day.date > TO) continue;
    const rates = mid.get(day.date);
    if (!rates?.[from] || !rates?.[to]) continue;
    const midRate = rates[to] / rates[from];
    for (const [slug, row] of Object.entries(day.providers)) {
      if (SUSPENDED[slug] && day.date >= SUSPENDED[slug]) continue;
      if (!(row.receiveAmount > 0)) continue;
      const pct = (1 - row.receiveAmount / (AMOUNT * midRate)) * 100;
      if (Number.isFinite(pct) && pct >= -2 && pct < 40) obs.push({ date: day.date, slug, pct, receive: row.receiveAmount });
    }
  }
  if (obs.length) byRoute.set(route, obs);
}
const dates = [...recordedDates].sort();
const quotesFrom = dates[0];

/** route → date → that day's rows, contested days (2+ providers) only. */
const contested = new Map<string, Map<string, Obs[]>>();
for (const [route, obs] of byRoute) {
  const m = new Map<string, Obs[]>();
  for (const o of obs) {
    if (!m.has(o.date)) m.set(o.date, []);
    m.get(o.date)!.push(o);
  }
  for (const [d, rows] of m) if (rows.length < 2) m.delete(d);
  if (m.size) contested.set(route, new Map([...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))));
}
const topOf = (rows: Obs[]) => rows.reduce((x, y) => (y.receive > x.receive ? y : x));

// ── 2. Who paid the most ───────────────────────────────────────────────────
// Share of contested route-days on which a provider's quote delivered the most.
const led = new Map<string, number>();
const ledHalf = [new Map<string, number>(), new Map<string, number>()];
const quotedDays = new Map<string, number>();
let routeDays = 0;
const halfDays = [0, 0];
for (const days of contested.values()) {
  for (const [d, rows] of days) {
    const h = d < SPLIT ? 0 : 1;
    const top = topOf(rows).slug;
    routeDays++;
    halfDays[h]++;
    led.set(top, (led.get(top) ?? 0) + 1);
    ledHalf[h].set(top, (ledHalf[h].get(top) ?? 0) + 1);
    for (const o of rows) quotedDays.set(o.slug, (quotedDays.get(o.slug) ?? 0) + 1);
  }
}
const share = (n: number | undefined, of: number | undefined) => r1(((n ?? 0) / Math.max(1, of ?? 0)) * 100);
const leaderRows = [...led.entries()]
  .sort((a, b) => b[1] - a[1])
  .map(([slug, n]) => ({
    slug,
    name: name(slug),
    sharePct: share(n, routeDays),
    /** Of the contested days this provider quoted, the share on which it paid the most. */
    winWhenQuotedPct: share(n, quotedDays.get(slug)),
    firstHalfPct: share(ledHalf[0].get(slug), halfDays[0]),
    secondHalfPct: share(ledHalf[1].get(slug), halfDays[1]),
    hidden: !shown(slug),
  }));
const ranked = leaderRows.filter((r) => !r.hidden).slice(0, 8);
const climber = [...leaderRows.filter((r) => !r.hidden)].sort(
  (a, b) => b.secondHalfPct - b.firstHalfPct - (a.secondHalfPct - a.firstHalfPct),
)[0];
const hiddenCounted = leaderRows.filter((r) => r.hidden && r.sharePct >= 0.1).map((r) => r.name);

// ── 3. Streaks: the most recorded days in a row at the top of one route ────
interface Streak { slug: string; name: string; route: string; from: string; to: string; days: number }
const streaks: Streak[] = [];
for (const [route, days] of contested) {
  let cur: Streak | null = null;
  let prevDate = "";
  for (const [d, rows] of days) {
    const top = topOf(rows).slug;
    if (cur && cur.slug === top && dayDiff(prevDate, d) <= STREAK_MAX_GAP_DAYS) {
      cur.days++;
      cur.to = d;
    } else {
      if (cur) streaks.push(cur);
      cur = { slug: top, name: name(top), route, from: d, to: d, days: 1 };
    }
    prevDate = d;
  }
  if (cur) streaks.push(cur);
}
// A streak still running on the last day of the edition is open-ended.
const topStreaks = streaks
  .filter((s) => shown(s.slug))
  .sort((a, b) => b.days - a.days)
  .slice(0, 3)
  .map((s) => ({ ...s, running: s.to === TO }));

// ── 4. The most contested route, and how often the top spot rotated ────────
interface RouteRace { route: string; days: number; leaders: number; changes: number; usualLeaderSharePct: number }
const races: RouteRace[] = [];
let rotatedDays = 0;
let rotationBase = 0;
for (const [route, days] of contested) {
  if (days.size < MIN_ROUTE_DAYS) continue;
  const tops = [...days.values()].map((rows) => topOf(rows).slug);
  const counts = new Map<string, number>();
  for (const t of tops) counts.set(t, (counts.get(t) ?? 0) + 1);
  const usual = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  rotatedDays += tops.length - usual[1];
  rotationBase += tops.length;
  races.push({
    route,
    days: tops.length,
    leaders: counts.size,
    changes: tops.filter((t, i) => i > 0 && t !== tops[i - 1]).length,
    usualLeaderSharePct: share(usual[1], tops.length),
  });
}
// The ribbon shows every day's leader. A hidden provider's days are shown
// under one unnamed entry ("a provider we no longer list"): leaving them out
// would hand them to the runner-up, naming them would put a provider we no
// longer list back on a page.
const UNLISTED = "_unlisted";
const race = races.filter((r) => r.days >= 120).sort((a, b) => b.leaders - a.leaders || b.changes - a.changes)[0];
const raceDays = contested.get(race.route)!;
const raceTops = [...raceDays.entries()].map(([d, rows]) => {
  const slug = topOf(rows).slug;
  return [d, shown(slug) ? slug : UNLISTED] as const;
});
const raceTally = new Map<string, number>();
for (const [, s] of raceTops) raceTally.set(s, (raceTally.get(s) ?? 0) + 1);
const raceLegend = [...raceTally.entries()]
  .sort((a, b) => b[1] - a[1])
  .map(([slug, n]) => ({ slug, name: slug === UNLISTED ? "A provider we no longer list" : name(slug), days: n }));
const legendIndex = new Map(raceLegend.map((l, i) => [l.slug, i]));
// One character per calendar day: the leader's legend index (base 36), or "."
// for a day with no contested quote (collection gaps are shown, not hidden).
const raceFrom = raceTops[0][0];
const raceTo = raceTops.at(-1)![0];
const topByDate = new Map(raceTops);
let ribbon = "";
for (let t = Date.parse(raceFrom); t <= Date.parse(raceTo); t += 86_400_000) {
  const s = topByDate.get(new Date(t).toISOString().slice(0, 10));
  ribbon += s === undefined ? "." : legendIndex.get(s)!.toString(36);
}
const mostChanges = [...races].sort((a, b) => b.changes - a.changes)[0];

// ── 5. Prices: did the same providers on the same routes charge differently? ─
// Pairs (route, provider) quoted on 10+ days in both months; a change of more
// than 0.05 points counts as rose/fell. Shown providers only.
const monthsOf = (route: string, slug: string) => {
  const m = new Map<string, number[]>();
  for (const o of byRoute.get(route)!) {
    if (o.slug !== slug) continue;
    const k = o.date.slice(0, 7);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(o.pct);
  }
  return m;
};
const PRICE_FROM = `${YEAR}-06`;
const PRICE_TO = `${YEAR}-11`;
const priceChanges: number[] = [];
for (const [route, obs] of byRoute) {
  for (const slug of new Set(obs.map((o) => o.slug))) {
    if (!shown(slug)) continue;
    const m = monthsOf(route, slug);
    const a = m.get(PRICE_FROM);
    const b = m.get(PRICE_TO);
    if ((a?.length ?? 0) >= 10 && (b?.length ?? 0) >= 10) priceChanges.push(median(b!) - median(a!));
  }
}

// ── 6. Banks against the top payout, same route and day ────────────────────
const bankShortfalls: number[] = [];
const spreads = new Map<string, number[]>();
for (const [route, days] of contested) {
  for (const rows of days.values()) {
    const top = topOf(rows);
    const banks = rows.filter((o) => providerKind(o.slug, name(o.slug)) === "bank");
    if (banks.length) bankShortfalls.push(median(banks.map((o) => ((top.receive - o.receive) / top.receive) * 100)));
    const worst = rows.reduce((x, y) => (y.receive < x.receive ? y : x));
    if (!spreads.has(route)) spreads.set(route, []);
    spreads.get(route)!.push(worst.pct - top.pct);
  }
}
const routeSpreads = [...spreads.entries()]
  .filter(([, g]) => g.length >= MIN_ROUTE_DAYS)
  .map(([route, g]) => ({ route, medianGapPct: median(g) }));
const widest = [...routeSpreads].sort((a, b) => b.medianGapPct - a.medianGapPct)[0];

// ── 7. Currencies over the calendar year ───────────────────────────────────
// Units of each currency one US dollar bought on the last close of the year
// before and on the edition's last day. A one-day move above JUMP_GUARD on the
// last day is treated as a bad close and the currency is left out (2026-12-12
// had COP 8% off its neighbours; the edition ends 12-11 for that reason).
const JUMP_GUARD = 0.04;
const PEGGED_VOL = 0.01; // annualised volatility under 1%: a peg, not a market
const openDay = [...midDays].reverse().find((d) => d.date < FROM_RATES)!;
const closeDay = [...midDays].reverse().find((d) => d.date <= TO)!;
const yearDays = midDays.filter((d) => d.date >= FROM_RATES && d.date <= TO);
const dayBefore = midDays[midDays.indexOf(closeDay) - 1];
interface CurrencyMove { code: string; perUsdOpen: number; perUsdClose: number; dollarBuysPct: number; rangePct: number; volPct: number }
const moves: CurrencyMove[] = [];
for (const code of Object.keys(closeDay.rates)) {
  if (code === "USD" || PARALLEL_RATE_CURRENCIES.has(code)) continue;
  const open = openDay.rates[code];
  const close = closeDay.rates[code];
  if (!open || !close) continue;
  if (Math.abs(close / dayBefore.rates[code] - 1) > JUMP_GUARD) {
    console.warn(`  ${code}: last close moved ${(100 * (close / dayBefore.rates[code] - 1)).toFixed(1)}% in a day — left out`);
    continue;
  }
  const series = yearDays.map((d) => d.rates[code]).filter((x) => x > 0);
  const logs = series.slice(1).map((x, i) => Math.log(x / series[i]));
  const vol = Math.sqrt(logs.reduce((s, x) => s + x * x, 0) / Math.max(1, logs.length)) * Math.sqrt(252);
  moves.push({
    code,
    perUsdOpen: sig(open),
    perUsdClose: sig(close),
    /** + = a dollar bought more of this currency at the close than at the open. */
    dollarBuysPct: r1((close / open - 1) * 100),
    rangePct: r1((Math.max(...series) / Math.min(...series) - 1) * 100),
    volPct: r1(vol * 100),
  });
}
// Where remittances go (World Bank's largest recipients, plus the routes our
// readers compare). Fixed here so a year's chart is the same set every edition.
// Egypt and Ghana are large recipients but PARALLEL_RATE_CURRENCIES: their
// official close is not what a sender gets, so they are not in the chart.
const DESTINATIONS = ["INR", "MXN", "PHP", "PKR", "BDT", "NPR", "LKR", "GTQ", "COP", "KES", "VND", "MAD", "IDR", "TRY"];
const destinations = DESTINATIONS.map((c) => moves.find((m) => m.code === c)).filter(Boolean) as CurrencyMove[];
const steadiest = [...destinations].filter((m) => m.volPct / 100 >= PEGGED_VOL).sort((a, b) => a.rangePct - b.rangePct)[0];
const wildest = [...destinations].sort((a, b) => b.rangePct - a.rangePct)[0];
const SENDERS = ["EUR", "GBP", "CAD", "AUD"];
const senders = SENDERS.map((code) => {
  const m = moves.find((x) => x.code === code)!;
  return { code, usdPer1000Open: Math.round(1000 / m.perUsdOpen), usdPer1000Close: Math.round(1000 / m.perUsdClose) };
});

// The best and worst day of the year to send, at mid-market, on the routes
// readers compared most. Nobody could have picked these days in advance; the
// page says so.
const RATE_ROUTES = ["USD-INR", "USD-PKR", "GBP-INR", "USD-PHP", "AED-INR", "USD-MXN"];
const bestDays = RATE_ROUTES.map((route) => {
  const [from, to] = route.split("-");
  const series = yearDays
    .map((d) => ({ date: d.date, rate: d.rates[to] / d.rates[from] }))
    .filter((p) => Number.isFinite(p.rate) && p.rate > 0);
  const best = series.reduce((x, y) => (y.rate > x.rate ? y : x));
  const worst = series.reduce((x, y) => (y.rate < x.rate ? y : x));
  return {
    route,
    from,
    to,
    open: { date: series[0].date, rate: sig(series[0].rate) },
    close: { date: series.at(-1)!.date, rate: sig(series.at(-1)!.rate) },
    best: { date: best.date, rate: sig(best.rate) },
    worst: { date: worst.date, rate: sig(worst.rate) },
    /** Recipient-currency difference on 1,000 units sent, best day vs worst, at mid-market. */
    per1000Swing: Math.round((best.rate - worst.rate) * 1000),
    swingPct: r1((best.rate / worst.rate - 1) * 100),
    // Every second day is enough for a sparkline and keeps the file small.
    series: series.filter((_, i) => i % 2 === 0 || i === series.length - 1).map((p) => sig(p.rate, 4)),
  };
});

// ── 8. The finished studies, as published ──────────────────────────────────
const readJson = <T>(p: string): T => JSON.parse(readFileSync(join(ROOT, p), "utf8")) as T;
const weekend = readJson<{ generatedAt: string; dataRange: { from: string; to: string }; weekdayMean: number; weekendMean: number; weekendDeltaPp: number }>(
  "src/data/scraped/weekend-markup.json",
);
const speed = readJson<{
  generatedAt: string;
  method: { amount: number | string; weekday: string };
  wise: { from: string; to: string; overall: { at1000: { withinMinutePct: number; withinDayPct: number } }; weekdays: { day: string; withinDayPct: number }[] };
}>("src/data/research/delivery-speed.json");
const offers = readJson<{
  generatedAt: string;
  window: { from: string; to: string };
  headline: { large: { offerSharePct: number; medianOfferPct: number; differentProviderPct: number; whenDifferent: { medianPaybackTransfers: number } }; small: { offerSharePct: number } };
}>("src/data/research/first-transfer-offers.json");
const savings = readJson<{ generatedAt: string; clicksMeta: { window: { from: string; to: string } }; totals: { medianVsBankPer1000: number } }>(
  "src/data/research/reader-savings.json",
);

// ── 9. READERS: what readers compared and chose (GA4) ──────────────────────
// Shares only — never the counts behind them (owner, 2026-10-03: small counts
// "make us sound stupid"). The pull: GA4 property 284608262, the edition's
// date range, China/Singapore/Hong Kong excluded (browser-spoofing bots), as
// JSON { window: {from,to}, routes: [[ "USD-INR", n ], …], providers: [[slug, n], …],
// countries: [[name, n], …] } with n = compare_search events, provider_clicked
// events and engaged sessions. The corridor and provider dimensions were
// registered on 2026-06-05, so the readers' window starts then. Rows past the
// fifteenth may be summed into one "_other" row (it only feeds the
// denominator); drop junk rows (a route from a currency to itself, "(not
// set)") before saving, since every row in the file counts towards 100%.
type Pull = { window: { from: string; to: string }; routes: [string, number][]; providers: [string, number][]; countries: [string, number][] };
type Readers = {
  window: { from: string; to: string };
  routes: { route: string; sharePct: number }[];
  providers: { slug: string; name: string; sharePct: number }[];
  countries: { name: string; sharePct: number }[];
};
let readers: Readers | null = null;
if (args.ga4) {
  const pull = JSON.parse(readFileSync(args.ga4, "utf8")) as Pull;
  const top = <T,>(rows: [string, number][], keep: (k: string) => boolean, map: (k: string, pct: number) => T, n = 5) => {
    const total = rows.reduce((s, [, v]) => s + v, 0);
    return rows
      .filter(([k]) => k !== "_other" && keep(k))
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([k, v]) => map(k, r1((v / total) * 100)));
  };
  readers = {
    window: pull.window,
    routes: top(pull.routes, (k) => /^[A-Z]{3}-[A-Z]{3}$/.test(k), (route, sharePct) => ({ route, sharePct })),
    providers: top(pull.providers, (k) => k !== "(not set)" && shown(k), (slug, sharePct) => ({ slug, name: name(slug), sharePct })),
    // Russia and Belarus are never shown (as the reader pulse lines); they stay in the denominator.
    countries: top(pull.countries, (k) => !["Russia", "Belarus"].includes(k), (n, sharePct) => ({ name: n, sharePct })),
  };
} else if (existsSync(OUT)) {
  readers = (JSON.parse(readFileSync(OUT, "utf8")) as { readers: Readers | null }).readers;
}

// ── 10. Scale ──────────────────────────────────────────────────────────────
const snapshots = (JSON.parse(readFileSync(join(HISTORY, "index.json"), "utf8")) as { snapshots: { timestamp: string; quotes: number }[] }).snapshots.filter(
  (s) => s.timestamp.slice(0, 10) <= TO,
);

const out = {
  year: YEAR,
  generatedAt: new Date().toISOString().slice(0, 10),
  window: {
    /** Provider figures: the quote archive. */
    quotesFrom,
    /** Currency figures: the calendar year, from the previous year's last close. */
    ratesFrom: FROM_RATES,
    ratesOpenClose: openDay.date,
    to: TO,
    split: SPLIT,
  },
  method: {
    amountUnits: AMOUNT,
    minRouteDays: MIN_ROUTE_DAYS,
    streakMaxGapDays: STREAK_MAX_GAP_DAYS,
    suspended: Object.entries(SUSPENDED).map(([slug, from]) => ({ name: name(slug), from })),
    /** Providers counted on the days they quoted but not named, because we no longer list them. */
    hiddenCounted,
  },
  scale: {
    quotesRecorded: snapshots.reduce((s, x) => s + x.quotes, 0),
    snapshots: snapshots.length,
    daysRecorded: dates.length,
    routesTracked,
    currencies: currenciesTracked.size,
    contestedRouteDays: routeDays,
    providersInHistory: new Set([...byRoute.values()].flatMap((o) => o.map((x) => x.slug))).size,
  },
  leaders: { ranked, climber },
  streaks: topStreaks,
  race: {
    ...race,
    from: raceFrom,
    to: raceTo,
    legend: raceLegend,
    ribbon,
  },
  mostChanges: { route: mostChanges.route, changes: mostChanges.changes, days: mostChanges.days },
  rotation: { routes: races.length, otherThanUsualPct: share(rotatedDays, rotationBase) },
  prices: {
    from: PRICE_FROM,
    to: PRICE_TO,
    pairs: priceChanges.length,
    medianChangePts: r2(median(priceChanges)),
    roseSharePct: share(priceChanges.filter((c) => c > 0.05).length, priceChanges.length),
    fellSharePct: share(priceChanges.filter((c) => c < -0.05).length, priceChanges.length),
  },
  banks: { medianShortfallPct: r2(median(bankShortfalls)), routeDays: bankShortfalls.length },
  spread: {
    routes: routeSpreads.length,
    medianGapPct: r1(median(routeSpreads.map((r) => r.medianGapPct))),
    widest: { route: widest.route, medianGapPct: r1(widest.medianGapPct) },
  },
  currencies: {
    open: openDay.date,
    close: closeDay.date,
    destinations,
    steadiest,
    wildest,
    senders,
  },
  bestDays,
  weekend: {
    from: weekend.dataRange.from,
    to: weekend.dataRange.to,
    weekdayMeanPct: weekend.weekdayMean,
    weekendMeanPct: weekend.weekendMean,
    deltaPts: weekend.weekendDeltaPp,
  },
  speed: {
    from: speed.wise.from,
    to: speed.wise.to,
    amount: speed.method.amount,
    weekdayBasis: speed.method.weekday,
    withinMinuteAt1000Pct: speed.wise.overall.at1000.withinMinutePct,
    withinDayAt1000Pct: speed.wise.overall.at1000.withinDayPct,
    days: speed.wise.weekdays.map((d) => ({ day: d.day, withinDayPct: d.withinDayPct })),
  },
  offers: {
    from: offers.window.from,
    to: offers.window.to,
    offerSharePct: offers.headline.large.offerSharePct,
    medianOfferPct: offers.headline.large.medianOfferPct,
    differentProviderPct: offers.headline.large.differentProviderPct,
    paybackTransfers: offers.headline.large.whenDifferent.medianPaybackTransfers,
  },
  savings: { window: savings.clicksMeta.window, medianVsBankPer1000: savings.totals.medianVsBankPer1000 },
  readers,
};

writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
console.log(`build:wrapped ${YEAR} — ${OUT.replace(ROOT + "/", "")}`);
console.log(`  window ${quotesFrom} → ${TO}; ${routeDays} contested route-days on ${contested.size} routes`);
console.log(`  ranked: ${ranked.slice(0, 5).map((r) => `${r.name} ${r.sharePct}%`).join(", ")}; climber ${climber.name} ${climber.firstHalfPct}→${climber.secondHalfPct}`);
console.log(`  counted, not named: ${hiddenCounted.join(", ") || "none"}`);
console.log(`  streaks: ${topStreaks.map((s) => `${s.name} ${s.route} ${s.days}d`).join("; ")}`);
console.log(`  race: ${race.route} ${race.leaders} leaders, ${race.changes} changes / ${race.days} days; rotation ${out.rotation.otherThanUsualPct}%`);
console.log(`  prices ${PRICE_FROM}→${PRICE_TO}: median ${out.prices.medianChangePts} pts over ${priceChanges.length} pairs; banks −${out.banks.medianShortfallPct}%`);
console.log(`  readers: ${readers ? readers.routes.map((r) => r.route).join(", ") : "none"}`);
