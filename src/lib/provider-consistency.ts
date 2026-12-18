/**
 * Provider Consistency — "who is *usually* cheapest here?"
 *
 * WHY THIS EXISTS
 * Every comparison site answers "who is cheapest right now". That number is a
 * snapshot, and on most corridors the leader rotates: a visitor who picks
 * today's winner has no idea whether they picked a habitual leader or a
 * one-day fluke. Answering "usually" needs months of *provider* rate history,
 * which is the asset this site has and a competitor would have to start
 * collecting today to match.
 *
 * It also guards against a real failure of the current UI. Sorting by today's
 * receive amount can hand the top slot to a provider that has led once in
 * ninety days, and nothing on the page says so.
 *
 * DESIGN CONSTRAINTS (shared with send-score.ts)
 * - A "win" only counts on a day where at least two providers quoted. Winning
 *   unopposed is not evidence, and counting it inflated exactly the kind of
 *   claim this codebase has spent its time removing.
 * - Providers below `MIN_OBSERVATIONS` are excluded from the ranking rather
 *   than shown with a percentage computed from a handful of days.
 * - The window and the observation count travel with the result, so copy can
 *   never present a 12-day sample as a 90-day one.
 */

/** One provider's quote on one day. */
export interface ProviderDay {
  date: string;
  providerSlug: string;
  receiveAmount: number;
}

export interface ProviderRecord {
  providerSlug: string;
  /** Resolved at build time — the UI receives slugs and cannot look them up. */
  providerName: string;
  /** Days this provider delivered the most, among contested days it quoted. */
  wins: number;
  /** Contested days this provider actually quoted on. */
  quotedDays: number;
  /** wins / quotedDays, as a percentage. */
  winRate: number;
  /** Mean finishing position among providers quoting that day (1 = best). */
  avgRank: number;
  /** Mean shortfall against the day's best, as a percentage. 0 for a leader. */
  avgShortfallPct: number;
  /**
   * Share of contested days this provider quoted at all.
   *
   * Separating this from `winRate` matters: on GBP->ZAR, Ria wins 86% of the
   * days it appears but only appears on 32% of them, while TapTap Send wins 62%
   * of a corridor it quotes every day. Ranking on wins alone names TapTap Send
   * and hides that Ria beats it whenever present — two genuinely different
   * propositions that a single "usually cheapest" label would flatten.
   */
  coverageRate: number;
}

export interface ProviderConsistency {
  /** Days spanned by the observations actually used. */
  windowDays: number;
  /** Contested days (2+ providers quoting) in the window. */
  contestedDays: number;
  /** Ranked by wins, then by lower average shortfall. */
  leaders: ProviderRecord[];
  /** Today's best provider, for the "is the usual leader also today's?" line. */
  todayBest: string | null;
  /** True when today's best is also the most frequent winner in the window. */
  todayBestIsUsualLeader: boolean;
  /** Ready-made sentence, built from the same numbers as the fields above. */
  summary: string;
}

/** Below this a win rate is noise dressed as a statistic. */
const MIN_OBSERVATIONS = 5;

/** How far back to look. */
const WINDOW_DAYS = 90;

function daysBetween(a: string, b: string): number {
  return Math.abs(Date.parse(b) - Date.parse(a)) / 86_400_000;
}

/**
 * Rank providers by how often they actually deliver the most on this corridor.
 * Returns null when there are too few contested days to say anything.
 */
export function computeProviderConsistency(
  observations: ProviderDay[],
  todayBest: string | null,
  /**
   * Slug -> display name. Injected rather than imported so this module stays
   * pure and testable; without it the summary reads "taptap-send delivered the
   * most", which is a slug leaking into prose.
   */
  displayName: (slug: string) => string = (s) => s,
): ProviderConsistency | null {
  if (observations.length === 0) return null;

  const latest = observations.reduce((m, o) => (o.date > m ? o.date : m), observations[0].date);

  // Group into days, keeping each provider's best figure for that day.
  const byDay = new Map<string, Map<string, number>>();
  for (const o of observations) {
    if (!Number.isFinite(o.receiveAmount) || o.receiveAmount <= 0) continue;
    if (daysBetween(o.date, latest) > WINDOW_DAYS) continue;
    let day = byDay.get(o.date);
    if (!day) byDay.set(o.date, (day = new Map()));
    const prev = day.get(o.providerSlug);
    if (prev === undefined || o.receiveAmount > prev) day.set(o.providerSlug, o.receiveAmount);
  }

  // Only contested days are evidence.
  const contested = [...byDay.entries()].filter(([, m]) => m.size >= 2);
  if (contested.length < MIN_OBSERVATIONS) return null;

  const wins = new Map<string, number>();
  const quoted = new Map<string, number>();
  const rankSum = new Map<string, number>();
  const shortfallSum = new Map<string, number>();

  for (const [, day] of contested) {
    const sorted = [...day.entries()].sort((a, b) => b[1] - a[1]);
    const best = sorted[0][1];
    sorted.forEach(([slug, amount], i) => {
      quoted.set(slug, (quoted.get(slug) ?? 0) + 1);
      rankSum.set(slug, (rankSum.get(slug) ?? 0) + i + 1);
      shortfallSum.set(slug, (shortfallSum.get(slug) ?? 0) + ((best - amount) / best) * 100);
      if (i === 0) wins.set(slug, (wins.get(slug) ?? 0) + 1);
    });
  }

  const leaders: ProviderRecord[] = [...quoted.entries()]
    .filter(([, n]) => n >= MIN_OBSERVATIONS)
    .map(([slug, quotedDays]) => ({
      providerSlug: slug,
      providerName: displayName(slug),
      wins: wins.get(slug) ?? 0,
      quotedDays,
      winRate: ((wins.get(slug) ?? 0) / quotedDays) * 100,
      avgRank: (rankSum.get(slug) ?? 0) / quotedDays,
      avgShortfallPct: (shortfallSum.get(slug) ?? 0) / quotedDays,
      coverageRate: (quotedDays / contested.length) * 100,
    }))
    .sort((a, b) => b.wins - a.wins || a.avgShortfallPct - b.avgShortfallPct);

  if (leaders.length === 0) return null;

  const dates = contested.map(([d]) => d).sort();
  // Inclusive span: 91 dated observations cover 91 days, not the 90 gaps
  // between them. Without the +1 the footnote read "91 days ... over 90 days".
  const windowDays = Math.max(1, Math.round(daysBetween(dates[0], dates[dates.length - 1])) + 1);
  const top = leaders[0];
  const todayBestIsUsualLeader = !!todayBest && top.providerSlug === todayBest;

  return {
    windowDays,
    contestedDays: contested.length,
    leaders,
    todayBest,
    todayBestIsUsualLeader,
    summary: consistencySummary(leaders, todayBest, displayName),
  };
}

/**
 * The "who is usually cheapest here" sentence, built from the same records as
 * the ranking so it cannot claim a leader the table disagrees with. Names the
 * runner-up when the lead is narrow, because "usually cheapest" reads very
 * differently at 62% than at 34%.
 *
 * Each share is printed against its own days (wins of the days that provider
 * quoted): "66% … close behind on 44%" put two denominators side by side.
 *
 * `todayBest` must come from the ranking the reader is looking at. The corridor
 * page ranks live quotes at its own amount; this history keeps the 100-unit
 * send (aggregate-history.ts). Fed the history's last day, the sentence on
 * /send-money/canada-to-nigeria said "today's best is LemFi" (a LemFi/TapTap
 * tie at C$100) while the list ranked Remitly first at C$500 (2026-12-18).
 *
 * The today clause stays as short as the one it replaced. Longer versions
 * ("… ranks first in today's comparison for 1,000 USD and delivered the most on
 * 0 of the 91 days it quoted", "(90%, on 100 USD sends). TapTap Send also ranks
 * first today at 1,000 USD") repeated 10–27-word runs across corridors and
 * raised up to 34 pages' shared text by more than 0.5 points (rule 3).
 */
export function consistencySummary(
  leaders: ProviderRecord[],
  todayBest: string | null,
  name: (slug: string) => string,
): string {
  const top = leaders[0];
  if (!top) return "";
  const head = `${name(top.providerSlug)} delivered the most on ${top.wins} of the last ${top.quotedDays} days it quoted here (${Math.round(top.winRate)}%)`;

  const second = leaders[1];
  const close = !!second && top.wins - second.wins <= Math.max(2, top.wins * 0.2);
  const rival = close
    ? `; ${name(second.providerSlug)} did on ${second.wins} of the ${second.quotedDays} days it quoted (${Math.round(second.winRate)}%)`
    : "";

  // A provider that quotes rarely but wins most times it does is a real
  // finding, and ranking by absolute wins buries it. Name it explicitly.
  const intermittent = leaders
    .slice(1)
    .find((l) => l.winRate > top.winRate + 10 && l.coverageRate < 60 && l.quotedDays >= MIN_OBSERVATIONS);
  const intermittentNote = intermittent
    ? ` ${name(intermittent.providerSlug)} quotes here less often (${Math.round(intermittent.coverageRate)}% of days) but wins ${Math.round(intermittent.winRate)}% of the days it does — worth checking when it appears.`
    : "";

  if (!todayBest) return `${head}${rival}.${intermittentNote}`;
  if (todayBest === top.providerSlug) return `${head}${rival}; ${name(todayBest)} is today's best too.${intermittentNote}`;
  return `${head}${rival}. Today's best is ${name(todayBest)}.${intermittentNote}`;
}

/**
 * The same record as a page prints it: "today" taken from the page's own
 * ranking, and only providers the page lists. The stored `summary` names the
 * history's last day and every provider in the record.
 *
 * `listed` drops a provider the site no longer lists (HIDDEN_PROVIDER_SLUGS)
 * from the sentence and the bars, the rule build-corridor-leaders.ts applies to
 * {{CORRIDOR_LEADER}} since 2026-12-13. Without it, 26 corridor pages opened
 * "Who is usually cheapest here" with "InstaReM delivered the most on 65 of the
 * last 82 days" (usa-to-india) two weeks after InstaReM suspended its service,
 * and 48 named it in the sentence or the bars (SBI, also hidden, on 2).
 * The other providers' counts were measured with every provider present, so
 * they stay a true record; a route whose listed leader never won a day prints
 * no sentence (null), as {{CORRIDOR_LEADER}} prints no leader.
 *
 * The bars (SendScoreCard, the first CONSISTENCY_BARS) keep the providers that
 * held those places, less the hidden one: nobody is moved up into them. Moving
 * the fifth up put a "cheapest on 0 of 91 days" row on the pages InstaReM
 * left, a row a dozen other pages print word for word (rule 3).
 */
export const CONSISTENCY_BARS = 4;

export function withTodayTop(
  pc: ProviderConsistency,
  todayBest: string | null,
  name: (slug: string) => string,
  listed: (slug: string) => boolean = () => true,
): ProviderConsistency | null {
  const leaders = pc.leaders.filter((l) => listed(l.providerSlug));
  if (leaders.length === 0 || leaders[0].wins <= 0) return null;
  const held = pc.leaders.slice(0, CONSISTENCY_BARS);
  const bars = leaders.filter((l) => held.includes(l));
  return {
    ...pc,
    leaders: bars.length > 0 ? bars : leaders.slice(0, 1),
    todayBest,
    todayBestIsUsualLeader: !!todayBest && leaders[0].providerSlug === todayBest,
    summary: consistencySummary(leaders, todayBest, name),
  };
}
