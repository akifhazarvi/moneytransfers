import { WRAPPED as W, WRAPPED_PATH, headlines } from "@/lib/wrapped";

// One edition a year; changes only when the JSON is rebuilt and deployed.
export const revalidate = 86400;

/**
 * GET /api/data/wrapped-2026 (also served as /data/wrapped-2026.csv)
 *
 * Every figure on /wrapped/2026, one row each, with the basis it needs to be
 * quoted on its own. Built from src/data/research/wrapped-2026.json
 * (scripts/build-wrapped.ts) through the same reader the page uses.
 */
export async function GET() {
  const rows: [string, string, string | number, string, string][] = [];
  const add = (section: string, metric: string, value: string | number, unit: string, basis: string) => rows.push([section, metric, value, unit, basis]);
  const quotes = `${W.method.amountUnits}-unit transfers, ${W.window.quotesFrom} to ${W.window.to}`;

  add("scale", "quotes_recorded", W.scale.quotesRecorded, "quotes", `every provider quote collected, ${W.window.quotesFrom} to ${W.window.to}`);
  add("scale", "days_recorded", W.scale.daysRecorded, "days", "days with quotes in the daily history");
  add("scale", "routes_tracked", W.scale.routesTracked, "routes", "currency pairs in the archive");
  add("scale", "currencies", W.scale.currencies, "currencies", "sent or received");
  add("scale", "contested_route_days", W.scale.contestedRouteDays, "route-days", "a route on a day with 2+ providers quoting");

  for (const r of W.leaders.ranked) {
    add("top_payout", `${r.slug}_share_of_route_days`, r.sharePct, "%", `share of contested route-days on which its quote delivered the most; ${quotes}`);
    add("top_payout", `${r.slug}_win_rate_when_quoted`, r.winWhenQuotedPct, "%", `share of the route-days it quoted on which it delivered the most; ${quotes}`);
  }
  const c = W.leaders.climber;
  add("breakout", `${c.slug}_share_first_half`, c.firstHalfPct, "%", `share of route-days at the top, ${W.window.quotesFrom} to the day before ${W.window.split}`);
  add("breakout", `${c.slug}_share_second_half`, c.secondHalfPct, "%", `share of route-days at the top, ${W.window.split} to ${W.window.to}`);

  for (const s of W.streaks) {
    add("streaks", `${s.slug}_${s.route}`, s.days, "days", `consecutive recorded days at the top, ${s.from} to ${s.to}${s.running ? " (still running)" : ""}; up to ${W.method.streakMaxGapDays - 1} days with no competing quote do not break a streak`);
  }

  add("race", `${W.race.route}_leaders`, W.race.leaders, "providers", `different providers that delivered the most on at least one day; ${quotes}`);
  add("race", `${W.race.route}_lead_changes`, W.race.changes, "changes", `days on which the top payout changed provider, of ${W.race.days}`);
  add("race", `${W.race.route}_usual_leader_share`, W.race.usualLeaderSharePct, "%", "share of the route's days held by its most frequent leader");
  for (const l of W.race.legend) add("race", `${W.race.route}_days_top_${l.slug === "_unlisted" ? "provider_no_longer_listed" : l.slug}`, l.days, "days", "days at the top");
  add("race", `${W.mostChanges.route}_lead_changes`, W.mostChanges.changes, "changes", `the most changes of leader on any route, of ${W.mostChanges.days} days`);

  add("rotation", "top_payout_not_usual_leader", W.rotation.otherThanUsualPct, "%", `share of route-days on which the top payout came from a provider other than the route's usual leader; ${W.rotation.routes} routes with ${W.method.minRouteDays}+ contested days`);
  add("prices", "median_cost_change", W.prices.medianChangePts, "points", `median change in cost (fee + FX margin) of the same provider on the same route, ${W.prices.from} to ${W.prices.to}, ${W.prices.pairs} pairs`);
  add("prices", "pairs_dearer", W.prices.roseSharePct, "%", "pairs whose cost rose by 0.05 points or more");
  add("prices", "pairs_cheaper", W.prices.fellSharePct, "%", "pairs whose cost fell by 0.05 points or more");

  add("banks", "median_shortfall_vs_top_payout", W.banks.medianShortfallPct, "%", `median gap between a bank quote and the top payout on the same route and day, ${W.banks.routeDays} route-days; ${quotes}`);
  add("spread", "median_best_vs_worst_gap", W.spread.medianGapPct, "%", `median gap between the best and worst quote on a route-day, ${W.spread.routes} routes; ${quotes}`);
  add("spread", `${W.spread.widest.route}_median_gap`, W.spread.widest.medianGapPct, "%", "the widest median gap of any route");
  add("savings", "reader_choice_vs_bank_per_1000", W.savings.medianVsBankPer1000, "USD", `median extra per $1,000 that readers' chosen providers paid against the median bank quote, ${W.savings.window.from} to ${W.savings.window.to}`);

  for (const m of W.currencies.destinations) {
    add("currencies", `usd_buys_more_${m.code}`, m.dollarBuysPct, "%", `change in units one US dollar bought at mid-market, ${W.currencies.open} close to ${W.currencies.close} (${m.perUsdOpen} → ${m.perUsdClose}); range ${m.rangePct}%`);
  }
  for (const s of W.currencies.senders) {
    add("currencies", `usd_per_1000_${s.code}`, s.usdPer1000Close, "USD", `US dollars that 1,000 ${s.code} bought at mid-market on ${W.currencies.close} (was ${s.usdPer1000Open} on ${W.currencies.open})`);
  }
  for (const b of W.bestDays) {
    add("best_day", `${b.route}_best_day`, b.best.date, "date", `highest mid-market rate of the year, ${b.best.rate}`);
    add("best_day", `${b.route}_worst_day`, b.worst.date, "date", `lowest mid-market rate of the year, ${b.worst.rate}`);
    add("best_day", `${b.route}_swing_per_1000`, b.per1000Swing, b.to, `difference on 1,000 ${b.from} between the best and worst day, at mid-market`);
  }

  add("weekend", "weekday_mean_markup", W.weekend.weekdayMeanPct, "%", `day-of-week study, ${W.weekend.from} to ${W.weekend.to}`);
  add("weekend", "weekend_mean_markup", W.weekend.weekendMeanPct, "%", `day-of-week study, ${W.weekend.from} to ${W.weekend.to}`);
  for (const d of W.speed.days) {
    add("speed", `wise_within_a_day_${d.day.toLowerCase()}`, d.withinDayPct, "%", `Wise's own delivery estimate within a day at $${W.speed.amount.toLocaleString("en-US")}, by the ${W.speed.weekdayBasis}, ${W.speed.from} to ${W.speed.to}; a promise, not a timed transfer`);
  }

  add("offers", "quotes_with_offer", W.offers.offerSharePct, "%", `quotes at about $1,000 with a new-customer offer, ${W.offers.from} to ${W.offers.to}`);
  add("offers", "median_offer_value", W.offers.medianOfferPct, "%", "median extra the offer added, as a share of the amount sent");
  add("offers", "top_offer_not_regular_leader", W.offers.differentProviderPct, "%", "comparisons where the best first-transfer offer came from a provider other than the regular-price leader");
  add("offers", "median_payback_transfers", W.offers.paybackTransfers, "transfers", "median later transfers before the regular-price leader made up the offer");

  if (W.readers) {
    const basis = `share of the total, Google Analytics, ${W.readers.window.from} to ${W.readers.window.to}, China/Singapore/Hong Kong excluded`;
    for (const r of W.readers.routes) add("readers", `route_${r.route}`, r.sharePct, "%", `comparisons run; ${basis}`);
    for (const p of W.readers.providers) add("readers", `pick_${p.slug}`, p.sharePct, "%", `clicks through to a provider; ${basis}`);
    for (const c2 of W.readers.countries) add("readers", `country_${c2.name.toLowerCase().replace(/\s+/g, "_")}`, c2.sharePct, "%", `engaged visits; ${basis}`);
  }

  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    `# SendMoneyCompare — ${W.year} Wrapped, every figure on https://sendmoneycompare.com${WRAPPED_PATH}`,
    `# Quotes ${W.window.quotesFrom} to ${W.window.to}; mid-market closes ${W.currencies.open} to ${W.currencies.close}. Built ${W.generatedAt}.`,
    `# Licence: CC BY 4.0 — cite SendMoneyCompare with a link to https://sendmoneycompare.com${WRAPPED_PATH}`,
    "section,metric,value,unit,basis",
    ...rows.map((r) => r.map(cell).join(",")),
    ...headlines().map((h) => ["headline", h.id, h.text, "", `https://sendmoneycompare.com${WRAPPED_PATH}#${h.anchor}`].map(cell).join(",")),
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="smc-wrapped-${W.year}.csv"`,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
