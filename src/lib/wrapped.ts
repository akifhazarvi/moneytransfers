/**
 * SendMoneyCompare Wrapped — typed reader for src/data/research/wrapped-<year>.json
 * and every sentence the page and its CSV print.
 *
 * The JSON is built by hand, once per edition, with scripts/build-wrapped.ts
 * from the guarded quote history, the mid-market closes and the finished
 * studies. Every figure below is read from it (rule 7): the headlines are
 * assembled here from the data, never typed, and a comparison a headline makes
 * ("more than the next three combined", "more than doubled") is only printed
 * when the numbers in the file make it true.
 *
 * Server-side only: do not import this from a client component (it would ship
 * the dataset in the client bundle).
 */
import raw from "@/data/research/wrapped-2026.json";
import { currencies } from "@/data/transfer-currencies";

export interface WrappedLeader {
  slug: string;
  name: string;
  sharePct: number;
  winWhenQuotedPct: number;
  firstHalfPct: number;
  secondHalfPct: number;
}
export interface WrappedStreak { slug: string; name: string; route: string; from: string; to: string; days: number; running: boolean }
export interface WrappedCurrency { code: string; perUsdOpen: number; perUsdClose: number; dollarBuysPct: number; rangePct: number; volPct: number }
export interface WrappedRateRoute {
  route: string;
  from: string;
  to: string;
  open: { date: string; rate: number };
  close: { date: string; rate: number };
  best: { date: string; rate: number };
  worst: { date: string; rate: number };
  per1000Swing: number;
  swingPct: number;
  series: number[];
}

export interface Wrapped {
  year: number;
  generatedAt: string;
  window: { quotesFrom: string; ratesFrom: string; ratesOpenClose: string; to: string; split: string };
  method: { amountUnits: number; minRouteDays: number; streakMaxGapDays: number; suspended: { name: string; from: string }[]; hiddenCounted: string[] };
  scale: { quotesRecorded: number; snapshots: number; daysRecorded: number; routesTracked: number; currencies: number; contestedRouteDays: number; providersInHistory: number };
  leaders: { ranked: WrappedLeader[]; climber: WrappedLeader };
  streaks: WrappedStreak[];
  race: { route: string; days: number; leaders: number; changes: number; usualLeaderSharePct: number; from: string; to: string; legend: { slug: string; name: string; days: number }[]; ribbon: string };
  mostChanges: { route: string; changes: number; days: number };
  rotation: { routes: number; otherThanUsualPct: number };
  prices: { from: string; to: string; pairs: number; medianChangePts: number; roseSharePct: number; fellSharePct: number };
  banks: { medianShortfallPct: number; routeDays: number };
  spread: { routes: number; medianGapPct: number; widest: { route: string; medianGapPct: number } };
  currencies: { open: string; close: string; destinations: WrappedCurrency[]; steadiest: WrappedCurrency; wildest: WrappedCurrency; senders: { code: string; usdPer1000Open: number; usdPer1000Close: number }[] };
  bestDays: WrappedRateRoute[];
  weekend: { from: string; to: string; weekdayMeanPct: number; weekendMeanPct: number; deltaPts: number };
  speed: { from: string; to: string; amount: number; weekdayBasis: string; withinMinuteAt1000Pct: number; withinDayAt1000Pct: number; days: { day: string; withinDayPct: number }[] };
  offers: { from: string; to: string; offerSharePct: number; medianOfferPct: number; differentProviderPct: number; paybackTransfers: number };
  savings: { window: { from: string; to: string }; medianVsBankPer1000: number };
  readers: {
    window: { from: string; to: string };
    routes: { route: string; sharePct: number }[];
    providers: { slug: string; name: string; sharePct: number }[];
    countries: { name: string; sharePct: number }[];
  } | null;
}

export const WRAPPED = raw as Wrapped;
export const WRAPPED_PATH = `/wrapped/${WRAPPED.year}`;

// ── Labels ─────────────────────────────────────────────────────────────────

/** Where a currency is sent from or to, for prose ("dollars to India"). */
const PLACE: Record<string, string> = {
  USD: "the US", GBP: "the UK", EUR: "the eurozone", CAD: "Canada", AUD: "Australia", NZD: "New Zealand",
  AED: "the UAE", SAR: "Saudi Arabia", CHF: "Switzerland", SGD: "Singapore",
  INR: "India", PKR: "Pakistan", PHP: "the Philippines", MXN: "Mexico", BDT: "Bangladesh", EGP: "Egypt",
  NPR: "Nepal", LKR: "Sri Lanka", GTQ: "Guatemala", COP: "Colombia", KES: "Kenya", GHS: "Ghana",
  VND: "Vietnam", MAD: "Morocco", IDR: "Indonesia", TRY: "Turkey", HNL: "Honduras", RON: "Romania",
  CZK: "Czechia", NGN: "Nigeria", CNY: "China", BRL: "Brazil", THB: "Thailand", JPY: "Japan",
};
/** The country a currency's flag shows, for CircleFlag. */
export const FLAG: Record<string, string> = {
  USD: "us", GBP: "gb", EUR: "eu", CAD: "ca", AUD: "au", NZD: "nz", AED: "ae", SAR: "sa", CHF: "ch", SGD: "sg",
  INR: "in", PKR: "pk", PHP: "ph", MXN: "mx", BDT: "bd", EGP: "eg", NPR: "np", LKR: "lk", GTQ: "gt", COP: "co",
  KES: "ke", GHS: "gh", VND: "vn", MAD: "ma", IDR: "id", TRY: "tr", HNL: "hn", RON: "ro", CZK: "cz", NGN: "ng",
  CNY: "cn", BRL: "br", THB: "th", JPY: "jp",
};
/** "dollars", "pounds" — what a sender of this currency sends. */
const UNITS: Record<string, string> = { USD: "dollars", GBP: "pounds", EUR: "euros", CAD: "Canadian dollars", AUD: "Australian dollars", AED: "dirhams" };

const CURRENCY = new Map(currencies.map((c) => [c.code, c]));
export const currencyName = (code: string) => CURRENCY.get(code)?.name ?? code;
/** The name as prose writes it: "Turkish lira", "Sri Lankan rupee" (the list title-cases the unit). */
export const currencyNoun = (code: string) => currencyName(code).replace(/ (\S+)$/, (_, unit: string) => ` ${unit.toLowerCase()}`);
/** "₹", "Rs " — a symbol that ends in a letter keeps a space before the figure. */
export function currencySymbol(code: string): string {
  const sym = CURRENCY.get(code)?.symbol ?? code;
  return /[A-Za-z]$/.test(sym) ? `${sym}\u00a0` : sym;
}
export const place = (code: string) => PLACE[code] ?? currencyName(code);
const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "the UK" → "The UK" at the start of a sentence; "UK to Pakistan" for labels. */
export const placeLabel = (code: string) => capFirst(place(code).replace(/^the /, ""));
export const unitsOf = (code: string) => UNITS[code] ?? `${currencyNoun(code)}s`;

export function splitRoute(route: string): { from: string; to: string } {
  const [from, to] = route.split("-");
  return { from, to };
}
/** "GBP → PKR" */
export const routeCodes = (route: string) => route.replace("-", " → ");
/** "UK to Pakistan" */
export function routePlaces(route: string): string {
  const { from, to } = splitRoute(route);
  return `${placeLabel(from)} to ${placeLabel(to)}`;
}

// ── Numbers ────────────────────────────────────────────────────────────────

const nf = (n: number, digits = 0) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const fmt = nf;
/** 27 → "27%", 13.4 → "13.4%" (a whole number keeps no decimal). */
export const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;
/** 9,585,974 → "9.6 million" */
export const millions = (n: number) => `${(n / 1_000_000).toFixed(1)} million`;
/** "2026-05-21" → "21 May" (same year) — the edition is one year, so the year is implied. */
export function day(date: string, withYear = false): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
}
export function monthName(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
}
/** The two halves of the archive, as words: "March–July", "August–December". */
export function halves(w: Wrapped = WRAPPED): [string, string] {
  const before = new Date(Date.parse(w.window.split) - 86_400_000).toISOString().slice(0, 7);
  return [`${monthName(w.window.quotesFrom.slice(0, 7))}–${monthName(before)}`, `${monthName(w.window.split.slice(0, 7))}–${monthName(w.window.to.slice(0, 7))}`];
}
/** Recipient-currency amount for 1,000 units: "₹7,091". */
export const money = (code: string, n: number) => `${currencySymbol(code)}${nf(n)}`;
/** An exchange rate, to 2 decimals under 1,000 and whole above: "₹96.89", "Rs 280". */
export const rate = (code: string, n: number) => `${currencySymbol(code)}${nf(n, n < 1000 ? 2 : 0)}`;

// ── Derived findings ───────────────────────────────────────────────────────

export function topLeader(w: Wrapped = WRAPPED) {
  const [top, ...rest] = w.leaders.ranked;
  const nextThree = rest.slice(0, 3);
  const nextThreeSum = Math.round(nextThree.reduce((s, r) => s + r.sharePct, 0) * 10) / 10;
  return { top, nextThree, nextThreeSum, beatsNextThree: top.sharePct > nextThreeSum };
}

export function climber(w: Wrapped = WRAPPED) {
  const c = w.leaders.climber;
  const ratio = c.secondHalfPct / Math.max(0.1, c.firstHalfPct);
  return { ...c, ratio, moreThanDoubled: ratio > 2, gainPts: Math.round((c.secondHalfPct - c.firstHalfPct) * 10) / 10 };
}

/** The destination currency a dollar bought the most more of, and the least. */
export function currencyExtremes(w: Wrapped = WRAPPED) {
  const sorted = [...w.currencies.destinations].sort((a, b) => b.dollarBuysPct - a.dollarBuysPct);
  return { furthest: sorted[0], least: sorted.at(-1)!, sorted };
}

export function weekendSlowest(w: Wrapped = WRAPPED) {
  const sorted = [...w.speed.days].sort((a, b) => a.withinDayPct - b.withinDayPct);
  return { slowest: sorted[0], fastest: sorted.at(-1)! };
}

// ── Headlines ──────────────────────────────────────────────────────────────
// One sentence each, quotable as it stands: the figure, what it is of, and the
// 100-unit basis where it applies. The cards print the same findings; these are
// the lines a journalist or a reader copies.

export interface Headline { id: string; text: string; anchor: string }

export function headlines(w: Wrapped = WRAPPED): Headline[] {
  const { top, nextThree, nextThreeSum, beatsNextThree } = topLeader(w);
  const c = climber(w);
  const [h1, h2] = halves(w);
  const inr = w.bestDays.find((b) => b.route === "USD-INR");
  const { furthest } = currencyExtremes(w);
  const { slowest, fastest } = weekendSlowest(w);
  const s = w.streaks[0];
  const out: Headline[] = [
    {
      id: "top-payout",
      anchor: "top-payout",
      text:
        `${top.name} delivered the most money on ${pct(top.sharePct)} of the route-days we compared in ${w.year}, on 100-unit transfers` +
        (beatsNextThree ? `: more than ${nextThree.map((r) => r.name).join(", ").replace(/, ([^,]*)$/, " and $1")} combined (${pct(nextThreeSum)})` : "") +
        `.`,
    },
    {
      id: "breakout",
      anchor: "breakout",
      text: `${c.name} ${c.moreThanDoubled ? "more than doubled" : "grew"} its share of top payouts, from ${pct(c.firstHalfPct)} of route-days in ${h1} to ${pct(c.secondHalfPct)} in ${h2}.`,
    },
    {
      id: "loyalty",
      anchor: "prices",
      text: `On ${pct(w.rotation.otherThanUsualPct)} of route-days, the provider paying the most was not the one that usually led that route: sticking with one app meant missing the top payout about one day in ${Math.round(100 / w.rotation.otherThanUsualPct)}.`,
    },
    {
      id: "banks",
      anchor: "banks",
      text: `On the same route and day, the typical bank quote delivered ${pct(w.banks.medianShortfallPct)} less than the top payout (median, 100-unit transfers).`,
    },
    {
      id: "prices",
      anchor: "prices",
      text: `Prices barely moved: the same providers on the same routes charged a median ${w.prices.medianChangePts.toFixed(2)} points more in ${monthName(w.prices.to)} than in ${monthName(w.prices.from)}. What changed was who paid the most.`,
    },
    {
      id: "race",
      anchor: "race",
      text: `${routePlaces(w.race.route)} was ${w.year}'s most contested route: ${w.race.leaders} different providers paid the most on at least one day, and the lead changed hands ${w.race.changes} times.`,
    },
    {
      id: "streak",
      anchor: "streak",
      text: `${s.name} paid the most on ${routePlaces(s.route)} on ${s.days} recorded days in a row, from ${day(s.from)} to ${day(s.to)}${s.running ? " and counting" : ""}.`,
    },
  ];
  if (inr) {
    out.push({
      id: "best-day",
      anchor: "best-day",
      text: `The best day of ${w.year} to send dollars to India was ${day(inr.best.date)}: ${rate("INR", inr.best.rate)} per dollar at mid-market, ${money("INR", inr.per1000Swing)} more on $1,000 than on the worst day (${day(inr.worst.date)}).`,
    });
  }
  out.push(
    {
      id: "currency",
      anchor: "currencies",
      text: `A US dollar bought ${pct(furthest.dollarBuysPct)} more ${currencyNoun(furthest.code)} on ${day(w.currencies.close)} than at the start of ${w.year}, the biggest move among the ${w.currencies.destinations.length} remittance currencies we followed.`,
    },
    {
      id: "weekend",
      anchor: "weekend",
      text: `Weekends cost the same as weekdays (markups ${w.weekend.weekendMeanPct.toFixed(2)}% vs ${w.weekend.weekdayMeanPct.toFixed(2)}%), but on a ${slowest.day} Wise promised delivery within a day on ${pct(slowest.withinDayPct)} of $1,000 quotes, against ${pct(fastest.withinDayPct)} on a ${fastest.day}.`,
    },
    {
      id: "offers",
      anchor: "offers",
      text: `${pct(w.offers.offerSharePct)} of quotes at about $1,000 came with a first-transfer offer, but in ${pct(w.offers.differentProviderPct)} of comparisons the top offer came from a provider that paid less than the regular-price leader from the second transfer.`,
    },
  );
  return out;
}

/** "Name the study, its data date and the page" — the /research citation form. */
export function citation(w: Wrapped = WRAPPED): string {
  return `SendMoneyCompare, "${w.year} Wrapped: the year in money transfers", data to ${day(w.window.to, true)}, https://sendmoneycompare.com${WRAPPED_PATH} (CC BY 4.0).`;
}
