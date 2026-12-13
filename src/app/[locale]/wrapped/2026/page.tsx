import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { setRequestLocale } from "next-intl/server";
import Link from "@/components/EligibleLink";
import CircleFlag from "@/components/CircleFlag";
import { PageByline } from "@/components/PageByline";
import WrappedShare from "@/components/wrapped/WrappedShare";
import { getAuthor } from "@/data/authors";
import { EDITORIAL_AUTHOR_SLUG, pageUpdated } from "@/lib/content-dates";
import { getAlternates } from "@/lib/i18n-metadata";
import { compareHashHref, setLinkSource } from "@/lib/link-eligibility";
import { providerLogo } from "@/lib/provider-logo";
import { companyPageRenders } from "@/lib/route-map";
import { rateHistoryHref } from "@/lib/route-map-rates";
import { corridorHref } from "@/lib/reader-savings";
import { robotsFor } from "@/lib/seo-indexing";
import { seoDescription } from "@/lib/seo-title";
import {
  WRAPPED as W,
  FLAG,
  citation,
  climber,
  currencyExtremes,
  currencyNoun,
  day,
  fmt,
  halves,
  headlines,
  millions,
  money,
  monthName,
  pct,
  place,
  placeLabel,
  rate,
  routeCodes,
  routePlaces,
  splitRoute,
  topLeader,
  unitsOf,
  weekendSlowest,
} from "@/lib/wrapped";
import "./wrapped.css";

// The literal, not WRAPPED_PATH: pageUpdated() takes only paths content-dates.ts lists.
const PATH = "/wrapped/2026" as const;
const URL = `https://sendmoneycompare.com${PATH}`;
// The byline's author, so the metadata, the JSON-LD and the visible byline agree.
const AUTHOR = getAuthor(EDITORIAL_AUTHOR_SLUG)!;
const AUTHOR_URL = `https://sendmoneycompare.com/about/${AUTHOR.slug}`;
const TITLE = `Money Transfer ${W.year} Wrapped: The Year in ${millions(W.scale.quotesRecorded).replace(" million", "M")} Quotes`;
const DESCRIPTION = seoDescription(
  `${W.year} in money transfers, from ${millions(W.scale.quotesRecorded)} quotes: who paid the most, the breakout provider, the best day to send, what banks cost and what readers compared.`,
);

// The share card, from its own route (src/app/og/wrapped-2026.png/route.tsx).
const OG_IMAGE = {
  url: "https://sendmoneycompare.com/og/wrapped-2026.png",
  width: 1200,
  height: 630,
  alt: `${W.year} Wrapped: ${topLeader().top.name} paid the most on ${pct(topLeader().top.sharePct)} of route-days; the year in money transfers from ${millions(W.scale.quotesRecorded)} quotes.`,
};

export function generateMetadata(): Metadata {
  const robots = robotsFor(PATH);
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: getAlternates(PATH, "en"),
    authors: [{ name: AUTHOR.name, url: AUTHOR_URL }],
    openGraph: {
      title: `${W.year} Wrapped: the year in money transfers`,
      description: DESCRIPTION,
      url: URL,
      type: "article",
      publishedTime: pageUpdated(PATH),
      modifiedTime: pageUpdated(PATH),
      images: [OG_IMAGE],
    },
    twitter: { card: "summary_large_image", title: `${W.year} Wrapped: the year in money transfers`, description: DESCRIPTION, images: [OG_IMAGE.url] },
    // Bing-only until a Google release batch lists it (rule 17). robotsFor()
    // returns undefined once a page is Google-eligible, and an undefined
    // `robots` drops the layout's meta entirely — so spread it conditionally.
    ...(robots && { robots }),
  };
}

// ── Pieces ─────────────────────────────────────────────────────────────────

const HEADS = headlines();
const head = (id: string) => HEADS.find((h) => h.id === id)!;

function Card({
  id,
  n,
  theme,
  kicker,
  title,
  share,
  children,
  solid,
}: {
  id: string;
  n: number;
  theme: string;
  kicker: string;
  title: ReactNode;
  /** The quotable sentence the Share button sends. */
  share: string;
  children: ReactNode;
  /** The theme's solid colour, for surfaces that sit on it (stat tiles). */
  solid: string;
}) {
  return (
    <section id={id} className="wr-card" data-theme={theme} aria-labelledby={`${id}-h`} style={{ "--bgsolid": solid } as CSSProperties}>
      <div className="wr-wrap">
        <div className="wr-card__head">
          <span className="wr-kicker">
            <span className="wr-kicker__n">{String(n).padStart(2, "0")}</span>
            {kicker}
          </span>
          <WrappedShare anchor={id} text={share} />
        </div>
        <h2 id={`${id}-h`} className="wr-title wr-reveal">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

function Logo({ slug, name }: { slug: string; name: string }) {
  return (
    <span className="wr-logo">
      <Image src={providerLogo(slug)} alt="" width={28} height={28} />
      <span className="sr-only">{name}</span>
    </span>
  );
}

function Flag({ code, size = 22 }: { code: string; size?: number }) {
  const c = FLAG[code];
  return c ? <CircleFlag code={c} size={size} /> : null;
}

function RouteName({ route }: { route: string }) {
  const { from, to } = splitRoute(route);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <Flag code={from} size={18} />
      <Flag code={to} size={18} />
      <span>{routeCodes(route)}</span>
    </span>
  );
}

/** Mid-market rate over the year, best and worst day marked. */
function Sparkline({ r }: { r: (typeof W.bestDays)[number] }) {
  const values = r.series;
  const lo = Math.min(...values, r.worst.rate);
  const hi = Math.max(...values, r.best.rate);
  const span = Math.max(1e-9, hi - lo);
  const totalDays = Math.max(1, (Date.parse(r.close.date) - Date.parse(r.open.date)) / 86_400_000);
  const x = (date: string) => ((Date.parse(date) - Date.parse(r.open.date)) / 86_400_000 / totalDays) * 200;
  const y = (v: number) => 56 - ((v - lo) / span) * 52;
  const step = 200 / Math.max(1, values.length - 1);
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 200 60" preserveAspectRatio="none" role="img" aria-label={`${routeCodes(r.route)} mid-market rate from ${day(r.open.date)} to ${day(r.close.date)}: highest ${r.best.rate} on ${day(r.best.date)}, lowest ${r.worst.rate} on ${day(r.worst.date)}`}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={x(r.best.date)} cy={y(r.best.rate)} r="3.6" fill="#fff" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <circle cx={x(r.worst.date)} cy={y(r.worst.rate)} r="3.6" fill="currentColor" />
    </svg>
  );
}

const RIBBON_COLOURS = ["#ffd23f", "#3ddc97", "#ff6b6b", "#4cc9f0", "#f72585", "#b5e48c", "#ff9f1c", "#cdb4db", "#ffffff", "#90e0ef", "#e9c46a"];
const UNLISTED_COLOUR = "#6e6886";
const ribbonColour = (i: number) => (W.race.legend[i]?.slug === "_unlisted" ? UNLISTED_COLOUR : RIBBON_COLOURS[i % RIBBON_COLOURS.length]);

function Ribbon() {
  const days = [...W.race.ribbon];
  return (
    <svg className="wr-ribbon" viewBox={`0 0 ${days.length} 10`} preserveAspectRatio="none" role="img" aria-label={`Who paid the most on ${routeCodes(W.race.route)} each day from ${day(W.race.from)} to ${day(W.race.to)}; the legend below lists every provider and its days at the top.`}>
      <rect width={days.length} height="10" fill="rgba(255,255,255,0.08)" />
      {days.map((ch, i) => (ch === "." ? null : <rect key={i} x={i} width="1.04" height="10" fill={ribbonColour(parseInt(ch, 36))} />))}
    </svg>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────

export default async function WrappedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  setLinkSource(PATH); // Bing-only pages may link each other (link-eligibility.ts)

  const { top, nextThree, nextThreeSum, beatsNextThree } = topLeader();
  const c = climber();
  const [h1, h2] = halves();
  const { furthest, least, sorted: fx } = currencyExtremes();
  const maxFx = Math.max(...fx.map((m) => Math.abs(m.dollarBuysPct)));
  const { slowest, fastest } = weekendSlowest();
  const streak = W.streaks[0];
  const runners = W.streaks.slice(1);
  const maxShare = W.leaders.ranked[0].sharePct;
  const raceHref = corridorHref(W.race.route);
  const raceFrom = splitRoute(W.race.route);
  const streakRoute = splitRoute(streak.route);
  const readers = W.readers;

  const chapters: [string, string][] = [
    ["numbers", "In numbers"],
    ["top-payout", "Top payout"],
    ["breakout", "Breakout"],
    ["streak", "Streak"],
    ["race", "Most contested"],
    ["prices", "Prices"],
    ["banks", "Banks"],
    ["currencies", "Currencies"],
    ["best-day", "Best day"],
    ["weekend", "Weekends"],
    ["offers", "Offers"],
    ...(readers ? ([["readers", "Readers"]] as [string, string][]) : []),
    ["moments", "Moments"],
    ["headlines", "Headlines"],
  ];

  const moments: { date: string; title: string; body: ReactNode }[] = [
    {
      date: `${W.year}-01-01`,
      title: "A 1% US tax on cash-funded remittances began",
      body: (
        <>
          Transfers paid for with cash, a money order or a cashier&rsquo;s check now carry a 1% federal excise tax.
          Paying from a bank account or a US card is exempt.{" "}
          <Link href="/guides/us-remittance-tax-2026">How the US remittance tax works</Link>
        </>
      ),
    },
    {
      date: W.window.quotesFrom,
      title: "Our quote archive started recording",
      body: (
        <>
          {`Every six hours since, we have saved what each provider would pay out, ${millions(W.scale.quotesRecorded)} quotes by ${day(W.window.to)}.`}{" "}
          <Link href="/methodology">How we collect quotes</Link>
        </>
      ),
    },
    ...W.bestDays
      .filter((b) => b.route === "USD-INR")
      .map((b) => ({
        date: b.best.date,
        title: `The rupee's weakest day: ${rate("INR", b.best.rate)} per dollar`,
        body: <>{`The best day of the year to send dollars to India, at mid-market. On $1,000 it was worth ${money("INR", b.per1000Swing)} more than the worst day, ${day(b.worst.date)}.`}</>,
      })),
    ...W.bestDays
      .filter((b) => b.route === "GBP-INR")
      .map((b) => ({
        date: b.worst.date,
        title: `The pound's weakest day against the rupee: ${rate("INR", b.worst.rate)}`,
        body: <>{`The worst day of the year to send pounds to India, at mid-market: £1,000 bought ${money("INR", b.per1000Swing)} less than on ${day(b.best.date)}, the year's best.`}</>,
      })),
    ...W.method.suspended.map((s) => ({
      date: s.from,
      title: `${s.name} suspended its service`,
      body: (
        <>
          {`It stopped every transfer after what it called irregular activity. Comparison feeds kept quoting it, so we stopped listing it; its quotes before ${day(s.from)} count in this edition, those after do not.`}{" "}
          <Link href="/news/instarem-suspended-taptap-send-outage-2026">Our report</Link>
        </>
      ),
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="wr">
      {/* ── Cover ── */}
      <header className="wr-cover">
        <div className="wr-blob wr-blob--a" aria-hidden="true" />
        <div className="wr-blob wr-blob--b" aria-hidden="true" />
        <div className="wr-blob wr-blob--c" aria-hidden="true" />
        <div className="wr-grain" aria-hidden="true" />
        <div className="wr-symbols" aria-hidden="true">
          {[
            ["$", "12%", "18%"],
            ["€", "78%", "14%"],
            ["£", "64%", "38%"],
            ["₹", "86%", "62%"],
            ["₱", "40%", "10%"],
            ["¥", "22%", "52%"],
            ["₦", "56%", "70%"],
          ].map(([s, left, top]) => (
            <span key={s} style={{ left, top }}>
              {s}
            </span>
          ))}
        </div>
        <div className="wr-wrap" style={{ width: "100%" }}>
          <p className="wr-eyebrow">SendMoneyCompare</p>
          <h1 className="wr-h1">
            <span className="wr-h1__year">{W.year}</span>
            <span className="wr-h1__word">Wrapped</span>
            <span className="wr-h1__sub">The year in money transfers</span>
          </h1>
          <p className="wr-cover__lede">
            {`Every six hours since ${day(W.window.quotesFrom)}, we recorded what money transfer providers and banks would actually deliver. ${millions(W.scale.quotesRecorded)} quotes later, here is who paid the most, who broke out, the best day to send, and what it all cost.`}
          </p>
          <div className="wr-cover__cta">
            <a href="#numbers" className="wr-btn wr-btn--light">
              Start the year
              <span aria-hidden="true">↓</span>
            </a>
            <a href="#headlines" className="wr-btn wr-btn--ghost">
              Skip to the headlines
            </a>
          </div>
        </div>
      </header>

      {/* ── Byline, basis, chapters ── */}
      <div className="wr-intro">
        <div className="wr-wrap">
          <div className="wr-intro__row">
            <PageByline authorSlug={EDITORIAL_AUTHOR_SLUG} updated={pageUpdated(PATH)} cadence={null} sourcesHref="#method" sourcesLabel="How we measured" />
            <p className="wr-intro__basis">
              {`Provider figures: ${day(W.window.quotesFrom, true)} to ${day(W.window.to, true)}, from our quote archive. Currency figures: the calendar year to ${day(W.window.to)}. Every figure is computed, none is typed by hand.`}
            </p>
          </div>
          <nav aria-label="Wrapped chapters">
            <ol className="wr-chips">
              {chapters.map(([id, label], i) => (
                <li key={id}>
                  <a className="wr-chip" href={`#${id}`}>
                    <b>{String(i + 1).padStart(2, "0")}</b>
                    {label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </div>

      {/* 01 — Numbers */}
      <Card id="numbers" n={1} theme="ink" solid="#0b0a10" kicker="The year in numbers" title={`${W.year}, by the numbers`} share={`${millions(W.scale.quotesRecorded)} money transfer quotes, ${W.scale.daysRecorded} days, ${fmt(W.scale.routesTracked)} routes: SendMoneyCompare's ${W.year} Wrapped.`}>
        <div className="wr-body">
          <span className="wr-giant wr-reveal">
            {(W.scale.quotesRecorded / 1_000_000).toFixed(1)}
            <small>M</small>
          </span>
          <p className="wr-lede" style={{ marginTop: 0 }}>
            <strong>quotes recorded.</strong>
            {` Each one is a provider's answer to "how much arrives if I send this?", saved every six hours across ${fmt(W.scale.snapshots)} collections.`}
          </p>
          <div className="wr-stats wr-reveal">
            {[
              [fmt(W.scale.daysRecorded), "days with quotes recorded"],
              [fmt(W.scale.routesTracked), "routes in the archive, from one currency to another"],
              [fmt(W.scale.currencies), "currencies sent or received"],
              [fmt(W.scale.contestedRouteDays), "route-days where two or more providers competed"],
              [fmt(W.scale.providersInHistory), "providers and banks in the daily 100-unit history"],
              [String(W.race.leaders), `different providers paid the most on a single route, ${routeCodes(W.race.route)}`],
            ].map(([n, l]) => (
              <div key={l} className="wr-stat">
                <span className="wr-stat__n">{n}</span>
                <span className="wr-stat__l">{l}</span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* 02 — Top payout */}
      <Card id="top-payout" n={2} theme="pink" solid="#ff2e7e" kicker="Top payout of the year" title={`${top.name} paid the most, more often than anyone`} share={head("top-payout").text}>
        <div className="wr-body wr-body--split">
          <div>
            <span className="wr-giant wr-reveal">
              {top.sharePct}
              <small>%</small>
            </span>
            <p className="wr-lede">
              {`of all the route-days we compared, ${top.name}'s quote delivered the most money.`}
              {beatsNextThree && ` That is more than ${nextThree.map((r) => r.name).join(", ").replace(/, ([^,]*)$/, " and $1")} combined (${pct(nextThreeSum)}).`}
              {` When it quoted a route, it was on top ${pct(top.winWhenQuotedPct)} of the time.`}
            </p>
          </div>
          <ol className="wr-bars" aria-label={`Share of route-days on which each provider paid the most, ${W.year}`}>
            {W.leaders.ranked.slice(0, 6).map((r, i) => {
              const w = Math.max(8, (r.sharePct / maxShare) * 100);
              return (
                <li key={r.slug} className="wr-bar wr-reveal">
                  <span className="wr-bar__rank">{i + 1}</span>
                  <span className="wr-bar__track" style={{ "--w": `${w}%` } as CSSProperties}>
                    <span className="wr-bar__fill" />
                    <span className={`wr-bar__label${w > 45 ? " wr-bar__label--on" : ""}`}>
                      <Logo slug={r.slug} name={r.name} />
                      <span className="wr-bar__name" aria-hidden="true">
                        {r.name}
                      </span>
                    </span>
                  </span>
                  <span className="wr-bar__value">{pct(r.sharePct)}</span>
                </li>
              );
            })}
          </ol>
        </div>
        <p className="wr-note">
          {`A route-day is one route (say, US dollars to Indian rupees) on one day with at least two providers quoting; the provider whose quote delivered the most on a 100-unit transfer takes it. ${W.method.hiddenCounted.length ? `${W.method.hiddenCounted.join(", ")}, which we no longer list, competed on the days it quoted and is not ranked, so no share above is inflated by leaving it out.` : ""}`}
        </p>
        <div className="wr-links">
          <Link href="/provider-consistency">Who leads each route now</Link>
          {companyPageRenders(top.slug) && <Link href={`/companies/${top.slug}`} unlinked="hide">{`${top.name} review`}</Link>}
        </div>
      </Card>

      {/* 03 — Breakout */}
      <Card id="breakout" n={3} theme="lime" solid="#c8ff3d" kicker="Breakout of the year" title={`${c.name} ${c.moreThanDoubled ? "more than doubled" : "grew"} its share of the top spot`} share={head("breakout").text}>
        <div className="wr-body wr-body--split">
          <div>
            <span className="wr-giant wr-reveal">
              {`+${c.gainPts}`}
              <small>pts</small>
            </span>
            <p className="wr-lede">
              {`${c.name} paid the most on ${pct(c.firstHalfPct)} of route-days in ${h1}, and on ${pct(c.secondHalfPct)} in ${h2}: the biggest climb of any provider we list. When it quoted, it topped the route ${pct(c.winWhenQuotedPct)} of the time.`}
            </p>
          </div>
          <div className="wr-halves" aria-label={`${c.name}: share of route-days at the top, ${h1} against ${h2}`} role="img">
            <div className="wr-half wr-half--before">
              <div className="wr-half__bar" style={{ "--h": `${(c.firstHalfPct / c.secondHalfPct) * 100}%` } as CSSProperties}>
                {pct(c.firstHalfPct)}
              </div>
              <span className="wr-half__label">{h1}</span>
            </div>
            <div className="wr-half">
              <div className="wr-half__bar" style={{ "--h": "100%" } as CSSProperties}>
                {pct(c.secondHalfPct)}
              </div>
              <span className="wr-half__label">{h2}</span>
            </div>
          </div>
        </div>
        <div className="wr-links">{companyPageRenders(c.slug) && <Link href={`/companies/${c.slug}`} unlinked="hide">{`${c.name} review`}</Link>}</div>
      </Card>

      {/* 04 — Streak */}
      <Card id="streak" n={4} theme="cobalt" solid="#1f3cf0" kicker="Longest winning streak" title={`${streak.name} topped ${placeLabel(streakRoute.from)} to ${placeLabel(streakRoute.to)} for ${streak.days} days straight`} share={head("streak").text}>
        <div className="wr-body wr-body--wide">
          <div>
            <span className="wr-giant wr-reveal">{streak.days}</span>
            <p className="wr-lede">
              {`recorded days in a row, ${day(streak.from)} to ${day(streak.to)}${streak.running ? " and still going" : ""}, on which ${streak.name} delivered the most for ${unitsOf(streakRoute.from)} sent to ${place(streakRoute.to)}.`}
            </p>
            <ol className="wr-runners" aria-label="The next-longest streaks">
              {runners.map((s) => (
                <li key={`${s.slug}-${s.route}`}>
                  <b>{s.days}</b>
                  {`${s.name} on ${routePlaces(s.route)}, ${day(s.from)} to ${day(s.to)}${s.running ? ", still running" : ""}`}
                </li>
              ))}
            </ol>
          </div>
          <div className="wr-dots" aria-hidden="true">
            {Array.from({ length: streak.days }, (_, i) => (
              <span key={i} className="wr-dot" />
            ))}
          </div>
        </div>
        <p className="wr-note">{`A streak counts the days the route had competing quotes and the same provider delivered the most. Up to ${W.method.streakMaxGapDays - 1} days with no competing quote do not break it; a longer break ends it, which is why a streak can begin on the day a second provider started quoting. 100-unit transfers.`}</p>
        <div className="wr-links">
          <Link href={compareHashHref(streakRoute.from, streakRoute.to, 1000)}>{`Compare ${routeCodes(streak.route)} today`}</Link>
        </div>
      </Card>

      {/* 05 — Most contested */}
      <Card id="race" n={5} theme="plum" solid="#1d0b3a" kicker="Most contested route" title={`${routePlaces(W.race.route)}: ${W.race.leaders} different leaders in one year`} share={head("race").text}>
        <div className="wr-body">
          <p className="wr-lede" style={{ marginTop: 0 }}>
            {`Each stripe is a day on ${routeCodes(W.race.route)}, coloured by the provider that paid the most. The lead changed hands ${W.race.changes} times in ${W.race.days} days, and even the usual leader held it on only ${pct(W.race.usualLeaderSharePct)} of them.`}
          </p>
          <div className="wr-reveal">
            <Ribbon />
            <div className="wr-ribbon__axis" aria-hidden="true">
              <span>{day(W.race.from)}</span>
              <span>{day(W.race.to)}</span>
            </div>
            <ul className="wr-legend" aria-label={`Days at the top on ${routeCodes(W.race.route)}`}>
              {W.race.legend.map((l, i) => (
                <li key={l.slug} style={{ "--c": ribbonColour(i) } as CSSProperties}>
                  <i />
                  {l.name}
                  <span>{`${l.days} ${l.days === 1 ? "day" : "days"}`}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="wr-note">
          {`Blank stripes are days we have no competing quotes for. The route with the most changes of leader was ${routePlaces(W.mostChanges.route)}: ${W.mostChanges.changes} in ${W.mostChanges.days} days.`}
        </p>
        <div className="wr-links">
          <Link href={raceHref ?? compareHashHref(raceFrom.from, raceFrom.to, 1000)} fallbackHref={compareHashHref(raceFrom.from, raceFrom.to, 1000)}>
            {`Who leads ${routeCodes(W.race.route)} today`}
          </Link>
        </div>
      </Card>

      {/* 06 — Prices vs leaderboard */}
      <Card id="prices" n={6} theme="cream" solid="#f6f1e6" kicker="The price of loyalty" title="Prices held still. The leaderboard didn't." share={head("prices").text}>
        <div className="wr-body wr-body--split">
          <div>
            <span className="wr-giant wr-reveal">
              {W.rotation.otherThanUsualPct}
              <small>%</small>
            </span>
            <p className="wr-lede">
              {`of route-days, the provider paying the most was not the one that usually led that route. Sticking with one app meant missing the top payout about one day in ${Math.round(100 / W.rotation.otherThanUsualPct)}.`}
            </p>
          </div>
          <div>
            <p className="wr-lede" style={{ marginTop: 0 }}>
              <strong>{`Prices themselves barely moved.`}</strong>
              {` Across ${fmt(W.prices.pairs)} provider-and-route pairs, the median cost changed by ${W.prices.medianChangePts.toFixed(2)} points between ${monthName(W.prices.from)} and ${monthName(W.prices.to)}.`}
            </p>
            <div style={{ marginTop: 22 }} className="wr-reveal">
              <div className="wr-split" role="img" aria-label={`${pct(W.prices.roseSharePct)} of pairs got dearer, ${pct(W.prices.fellSharePct)} got cheaper, the rest moved less than 0.05 points`}>
                <div className="wr-split__up" style={{ width: `${W.prices.roseSharePct}%` }}>
                  {pct(W.prices.roseSharePct)}
                </div>
                <div className="wr-split__flat" style={{ width: `${100 - W.prices.roseSharePct - W.prices.fellSharePct}%` }} />
                <div className="wr-split__down" style={{ width: `${W.prices.fellSharePct}%` }}>
                  {pct(W.prices.fellSharePct)}
                </div>
              </div>
              <div className="wr-split-key">
                <span>Got dearer</span>
                <span>Within 0.05 pts</span>
                <span>Got cheaper</span>
              </div>
            </div>
          </div>
        </div>
        <p className="wr-note">{`Cost is fee plus exchange-rate margin as a share of a 100-unit transfer, against the mid-market rate. Rotation counts the ${W.rotation.routes} routes with at least ${W.method.minRouteDays} contested days.`}</p>
        <div className="wr-links">
          <Link href="/provider-consistency">Provider Consistency Index</Link>
          <Link href="/remittance-cost-index">Monthly price report</Link>
        </div>
      </Card>

      {/* 07 — Banks */}
      <Card id="banks" n={7} theme="red" solid="#ef3b2d" kicker="The bank gap" title="Banks paid out less, on the same route, the same day" share={head("banks").text}>
        <div className="wr-body wr-body--split">
          <div>
            <span className="wr-giant wr-giant--md wr-reveal">
              {`−${W.banks.medianShortfallPct.toFixed(1)}`}
              <small>%</small>
            </span>
            <p className="wr-lede">{`is what the typical bank quote delivered against the top payout, compared on the same route and the same day (median of ${fmt(W.banks.routeDays)} route-days with a bank quoting).`}</p>
          </div>
          <div className="wr-stats wr-reveal" style={{ gridTemplateColumns: "1fr" }}>
            <div className="wr-stat">
              <span className="wr-stat__n">{pct(W.spread.medianGapPct)}</span>
              <span className="wr-stat__l">{`between the best and the worst quote on a typical route and day, ${W.spread.routes} routes`}</span>
            </div>
            <div className="wr-stat">
              <span className="wr-stat__n">{pct(W.spread.widest.medianGapPct)}</span>
              <span className="wr-stat__l">{`the widest typical gap, on ${routePlaces(W.spread.widest.route)}, where a flat bank fee meets a small transfer`}</span>
            </div>
            <div className="wr-stat">
              <span className="wr-stat__n">{`$${W.savings.medianVsBankPer1000.toFixed(2)}`}</span>
              <span className="wr-stat__l">{`more per $1,000 that readers' chosen providers paid than the median bank quote, ${monthName(W.savings.window.from.slice(0, 7))} ${W.year}`}</span>
            </div>
          </div>
        </div>
        <p className="wr-note">{`Banks and specialists are told apart by the comparison feeds' own labels, backed by a name check. 100-unit transfers, where a flat fee weighs most; the gap narrows as the amount grows.`}</p>
        <div className="wr-links">
          <Link href="/guides/bank-vs-app-transfer-cost-2026">Bank vs app costs, live</Link>
          <Link href="/transfer-cost-by-amount">How cost changes with the amount</Link>
          <Link href="/guides/how-much-can-you-save-comparing-money-transfers">The reader-savings study</Link>
        </div>
      </Card>

      {/* 08 — Currencies */}
      <Card id="currencies" n={8} theme="teal" solid="#072f2e" kicker="Currency of the year" title={`A dollar bought ${pct(furthest.dollarBuysPct)} more ${currencyNoun(furthest.code)}`} share={head("currency").text}>
        <div className="wr-body wr-body--wide">
          <div>
            <p className="wr-lede" style={{ marginTop: 0 }}>
              {`What one US dollar bought on ${day(W.currencies.close)} against the last close of ${W.year - 1}, at mid-market. A bar to the right means each dollar sent arrived as more of the local currency: the ${currencyNoun(furthest.code)} went from ${fmt(furthest.perUsdOpen, 2)} to ${fmt(furthest.perUsdClose, 2)} per dollar. The ${currencyNoun(least.code)} went the other way. More units are not more spending power where prices rise as fast as the currency falls.`}
            </p>
            <ul className="wr-senders" style={{ marginTop: 28 }} aria-label="What 1,000 units of each sending currency bought in US dollars">
              {W.currencies.senders.map((s) => (
                <li key={s.code}>
                  <Flag code={s.code} size={28} />
                  <span className="wr-senders__flow">
                    {`1,000 ${s.code}: `}
                    <s>{`$${fmt(s.usdPer1000Open)}`}</s>
                    {` → $${fmt(s.usdPer1000Close)}`}
                  </span>
                  <span className="wr-senders__l">{`in US dollars, ${day(W.currencies.open, true)} → ${day(W.currencies.close)}`}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="wr-reveal">
            <ul className="wr-fx" aria-label={`Change in what a US dollar bought, ${day(W.currencies.open, true)} to ${day(W.currencies.close, true)}`}>
              {fx.map((m) => (
                <li key={m.code}>
                  <span className="wr-fx__name">
                    <Flag code={m.code} size={20} />
                    {placeLabel(m.code)}
                  </span>
                  <span className="wr-fx__axis" aria-hidden="true">
                    <span className={`wr-fx__bar wr-fx__bar--${m.dollarBuysPct >= 0 ? "up" : "down"}`} style={{ "--w": Math.abs(m.dollarBuysPct) / maxFx } as CSSProperties} />
                  </span>
                  <span className="wr-fx__v">{`${m.dollarBuysPct > 0 ? "+" : ""}${m.dollarBuysPct.toFixed(1)}%`}</span>
                </li>
              ))}
            </ul>
            <div className="wr-fx-key" aria-hidden="true">
              <span>← a dollar bought less</span>
              <span>a dollar bought more →</span>
            </div>
          </div>
        </div>
        <p className="wr-note">
          {`Steadiest: the ${currencyNoun(W.currencies.steadiest.code)}, within ${pct(W.currencies.steadiest.rangePct)} all year. Wildest: the ${currencyNoun(W.currencies.wildest.code)}, a ${pct(W.currencies.wildest.rangePct)} range from its high to its low. Currencies whose official rate is not what senders get (Egypt, Ghana, Nigeria, Argentina and others with a parallel market) are left out.`}
        </p>
        <div className="wr-links">
          <Link href="/exchange-rates">Today&rsquo;s exchange rates</Link>
        </div>
      </Card>

      {/* 09 — Best day */}
      <Card id="best-day" n={9} theme="amber" solid="#ffbe2e" kicker="The best day to send" title="The day your money went furthest" share={(HEADS.find((h) => h.id === "best-day") ?? HEADS[0]).text}>
        <p className="wr-lede">
          {`On the routes readers compared most, the mid-market rate's best and worst day of ${W.year}. Nobody could have picked these days in advance; the provider you choose, you can.`}
        </p>
        <div className="wr-body">
          <div className="wr-spark-grid">
            {W.bestDays.map((r) => {
              const history = rateHistoryHref(`${r.from.toLowerCase()}-to-${r.to.toLowerCase()}`);
              return (
                <article key={r.route} className="wr-spark wr-reveal">
                  <div className="wr-spark__route">
                    <RouteName route={r.route} />
                    <small>{`${r.swingPct}% range`}</small>
                  </div>
                  <Sparkline r={r} />
                  <dl>
                    <div>
                      <dt>Best day</dt>
                      <dd>
                        {rate(r.to, r.best.rate)}
                        <span>{day(r.best.date)}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>Worst day</dt>
                      <dd>
                        {rate(r.to, r.worst.rate)}
                        <span>{day(r.worst.date)}</span>
                      </dd>
                    </div>
                    <div className="wr-spark__swing">
                      <dt>{`On 1,000 ${r.from}`}</dt>
                      <dd>
                        {`${money(r.to, r.per1000Swing)} apart`}
                        {history && (
                          <span>
                            <Link href={history} unlinked="hide">
                              Rate history
                            </Link>
                          </span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        </div>
        <p className="wr-note">{`Mid-market closes, ${day(W.currencies.open, true)} to ${day(W.window.to, true)}. A provider's rate sits below mid-market by its margin; the day-to-day shape is the same.`}</p>
        <div className="wr-links">
          <Link href="/guides/best-day-to-send-money-abroad">Is there a best day of the week?</Link>
        </div>
      </Card>

      {/* 10 — Weekends */}
      <Card id="weekend" n={10} theme="sky" solid="#cfe8ff" kicker="The weekend myth" title="Weekends cost the same. Delivery promises slowed." share={head("weekend").text}>
        <div className="wr-body wr-body--split">
          <div className="wr-vs wr-reveal">
            <div className="wr-vs__side">
              <div className="wr-vs__n">{`${W.weekend.weekdayMeanPct.toFixed(2)}%`}</div>
              <div className="wr-vs__l">average markup, weekdays</div>
            </div>
            <span className="wr-vs__eq" aria-hidden="true">
              ≈
            </span>
            <div className="wr-vs__side">
              <div className="wr-vs__n">{`${W.weekend.weekendMeanPct.toFixed(2)}%`}</div>
              <div className="wr-vs__l">average markup, weekends</div>
            </div>
          </div>
          <div>
            <p className="wr-lede" style={{ marginTop: 0 }}>
              {`The price is the same, but the money moves slower. On a ${slowest.day}, Wise's calculator promised delivery within a day on ${pct(slowest.withinDayPct)} of $1,000 quotes; on a ${fastest.day}, ${pct(fastest.withinDayPct)}.`}
            </p>
            <div className="wr-days" style={{ marginTop: 26 }} role="img" aria-label={`Share of Wise $1,000 quotes promising delivery within a day, by weekday: ${W.speed.days.map((d) => `${d.day} ${pct(d.withinDayPct)}`).join(", ")}`}>
              {W.speed.days.map((d) => (
                <div key={d.day} className={`wr-day${d.day === slowest.day ? " wr-day--hi" : ""}`}>
                  <div className="wr-day__bar" style={{ "--h": `${d.withinDayPct}%` } as CSSProperties}>
                    {Math.round(d.withinDayPct)}
                  </div>
                  <span className="wr-day__l">{d.day.slice(0, 3)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="wr-note">
          {`Markups: our day-of-week study, ${day(W.weekend.from, true)} to ${day(W.weekend.to, true)}, a difference of ${W.weekend.deltaPts.toFixed(3)} points. Speed: Wise's own delivery estimates at $1,000 from eight major sending currencies, ${day(W.speed.from)} to ${day(W.speed.to)}, by the ${W.speed.weekdayBasis}. An estimate is a promise, not a timed transfer.`}
        </p>
        <div className="wr-links">
          <Link href="/guides/best-day-to-send-money-abroad">The day-of-week study</Link>
          <Link href="/guides/fastest-way-to-send-money-internationally">Delivery speed, promised vs paid out</Link>
        </div>
      </Card>

      {/* 11 — Offers */}
      <Card id="offers" n={11} theme="gold" solid="#111008" kicker="First-transfer offers" title="The biggest welcome offer rarely came with the best regular price" share={head("offers").text}>
        <div className="wr-body wr-body--split">
          <div>
            <span className="wr-giant wr-reveal">
              {Math.round(W.offers.differentProviderPct)}
              <small>%</small>
            </span>
            <p className="wr-lede">{`of comparisons at about $1,000, the provider with the top first-transfer offer was not the one paying the most at regular prices. The head start was gone after a median ${W.offers.paybackTransfers} more transfers.`}</p>
          </div>
          <div className="wr-stats wr-reveal" style={{ gridTemplateColumns: "1fr" }}>
            <div className="wr-stat">
              <span className="wr-stat__n">{pct(W.offers.offerSharePct)}</span>
              <span className="wr-stat__l">of quotes at about $1,000 came with a new-customer offer</span>
            </div>
            <div className="wr-stat">
              <span className="wr-stat__n">{`${W.offers.medianOfferPct.toFixed(2)}%`}</span>
              <span className="wr-stat__l">median extra the offer added, as a share of the amount sent</span>
            </div>
          </div>
        </div>
        <p className="wr-note">{`New-customer offers as Monito's comparison pages displayed them beside each provider's standard price, archived daily, ${day(W.offers.from)} to ${day(W.offers.to)}.`}</p>
        <div className="wr-links">
          <Link href="/guides/are-money-transfer-promotions-worth-it">Are promotions worth it? The full study</Link>
        </div>
      </Card>

      {/* 12 — Readers */}
      {readers && (
        <Card id="readers" n={12} theme="violet" solid="#5b2bff" kicker="Readers' Wrapped" title="What you compared, and who you picked" share={`Most-compared money transfer route of ${W.year} on SendMoneyCompare: ${routeCodes(readers.routes[0].route)}.`}>
          <p className="wr-lede">{`Shares of what readers did on our comparison, ${day(readers.window.from)} to ${day(readers.window.to)}. A pick is a click through to a provider, not a completed transfer.`}</p>
          <div className="wr-body">
            <div className="wr-tops">
              <div className="wr-top wr-reveal">
                <h3>Top routes compared</h3>
                <ol>
                  {readers.routes.map((r, i) => {
                    const { from, to } = splitRoute(r.route);
                    return (
                      <li key={r.route}>
                        <b>{i + 1}</b>
                        <span style={{ display: "inline-flex", gap: 4 }}>
                          <Flag code={from} size={18} />
                          <Flag code={to} size={18} />
                        </span>
                        <span className="wr-top__name">
                          <Link href={compareHashHref(from, to, 1000)}>{routeCodes(r.route)}</Link>
                        </span>
                        <span>{pct(r.sharePct)}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>
              <div className="wr-top wr-reveal">
                <h3>Top picks</h3>
                <ol>
                  {readers.providers.map((p, i) => (
                    <li key={p.slug}>
                      <b>{i + 1}</b>
                      <Logo slug={p.slug} name={p.name} />
                      <span className="wr-top__name">{p.name}</span>
                      <span>{pct(p.sharePct)}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="wr-top wr-reveal">
                <h3>Where readers were</h3>
                <ol>
                  {readers.countries.map((c2, i) => (
                    <li key={c2.name}>
                      <b>{i + 1}</b>
                      <span aria-hidden="true" />
                      <span className="wr-top__name">{c2.name}</span>
                      <span>{pct(c2.sharePct)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
          <p className="wr-note">{`From our analytics, visitors in mainland China, Singapore and Hong Kong excluded (automated traffic). Routes: comparisons run; picks: clicks through to a provider; places: engaged visits. Providers we no longer list are left out of the picks but kept in the shares' totals.`}</p>
        </Card>
      )}

      {/* 13 — Moments */}
      <section id="moments" className="wr-card" data-theme="ink" aria-labelledby="moments-h" style={{ "--bgsolid": "#0b0a10" } as CSSProperties}>
        <div className="wr-wrap">
          <div className="wr-card__head">
            <span className="wr-kicker">
              <span className="wr-kicker__n">{String(readers ? 13 : 12).padStart(2, "0")}</span>
              Moments
            </span>
          </div>
          <h2 id="moments-h" className="wr-title wr-reveal">
            {`${W.year} in money transfers, as it happened`}
          </h2>
          <ol className="wr-moments" style={{ marginTop: 44 }}>
            {moments.map((m) => (
              <li key={`${m.date}-${m.title}`} className="wr-moment wr-reveal">
                <time dateTime={m.date}>{day(m.date)}</time>
                <h3>{m.title}</h3>
                <p>{m.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 14 — Headlines */}
      <section id="headlines" className="wr-press" aria-labelledby="headlines-h">
        <div className="wr-wrap">
          <span className="wr-kicker">
            <span className="wr-kicker__n">{String(readers ? 14 : 13).padStart(2, "0")}</span>
            For the press
          </span>
          <h2 id="headlines-h" className="wr-title">
            {`${HEADS.length} headlines from ${W.year}`}
          </h2>
          <p className="wr-lede">Each line stands on its own, with the basis it needs. Copy one, quote it, and link the card it came from.</p>
          <ol className="wr-heads">
            {HEADS.map((h) => (
              <li key={h.id} className="wr-head">
                <p>{h.text}</p>
                <div className="wr-head__act">
                  <WrappedShare anchor={h.anchor} text={h.text} label="Copy" mode="copy" />
                  <a className="wr-head__link" href={`#${h.anchor}`}>
                    See the data ↑
                  </a>
                </div>
              </li>
            ))}
          </ol>
          <div className="wr-cite">
            {"How to cite: "}
            <code>{citation()}</code>
            {" All figures are free to reuse under CC BY 4.0. "}
            <a href="/data/wrapped-2026.csv" style={{ color: "#fff", textDecoration: "underline" }}>
              Download every figure (CSV)
            </a>
          </div>
        </div>
      </section>

      {/* Method */}
      <section id="method" className="wr-method" aria-labelledby="method-h">
        <div className="wr-wrap">
          <h2 id="method-h">{`How ${W.year} Wrapped was measured`}</h2>
          <dl>
            <div>
              <dt>The quotes</dt>
              <dd>
                {`Every six hours our collector saves what each provider would deliver, from the providers' own calculators and APIs and from comparison feeds, ranked first-party first. The daily history keeps one 100-unit transfer per route, provider and day, after the same integrity checks the live comparison runs. Window: ${day(W.window.quotesFrom, true)} to ${day(W.window.to, true)}.`}{" "}
                <Link href="/methodology">Full methodology</Link>
              </dd>
            </div>
            <div>
              <dt>Who counts</dt>
              <dd>
                {`Every provider counts on the days it quoted. A provider we no longer list still competed, so it stays in the totals and is never named; ${W.method.suspended.map((s) => `${s.name}'s quotes from ${day(s.from)}, when it had suspended service,`).join(" ")} are left out. Routes involving a currency with a parallel market are left out, because the mid-market benchmark is unreliable there.`}
              </dd>
            </div>
            <div>
              <dt>Cost and the top payout</dt>
              <dd>{`Cost is the fee plus the exchange-rate margin, as the gap between what a mid-market transfer would deliver and what the provider delivers. The top payout on a route-day is the quote that delivers the most. Figures from the history are 100-unit figures, where a flat fee weighs more than it does on $1,000.`}</dd>
            </div>
            <div>
              <dt>Currencies</dt>
              <dd>{`Mid-market closes for the calendar year: ${day(W.currencies.open, true)} to ${day(W.currencies.close, true)}. A close that moves more than 4% in a day is treated as a data error and the currency left out.`}</dd>
            </div>
            <div>
              <dt>Studies repeated here</dt>
              <dd>
                {`Weekend markups, delivery speed, first-transfer offers and reader savings are taken as published in their own studies, each with its own window, printed beside the figure.`}{" "}
                <Link href="/research">All our research</Link>
              </dd>
            </div>
            <div>
              <dt>Readers</dt>
              <dd>{readers ? `Google Analytics, ${day(readers.window.from, true)} to ${day(readers.window.to, true)}, as shares only. Visitors in mainland China, Singapore and Hong Kong are excluded; in the EU, UK and Switzerland only visitors who allowed analytics are counted.` : "Not included in this edition."}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Closing CTA — the year's lesson, applied to today's quotes */}
      <section className="wr-end" aria-labelledby="end-h">
        <div className="wr-blob wr-blob--a" aria-hidden="true" />
        <div className="wr-blob wr-blob--c" aria-hidden="true" />
        <div className="wr-wrap">
          <h2 id="end-h">The top payout moves. Check it before you send.</h2>
          <p>{`On ${pct(W.rotation.otherThanUsualPct)} of route-days this year, the provider paying the most was not the usual one. Today's quotes take ten seconds to compare.`}</p>
          <div className="wr-cover__cta">
            <Link href="/send-money" className="wr-btn wr-btn--light">
              Compare today&rsquo;s quotes
            </Link>
            <Link href="/research" className="wr-btn wr-btn--ghost">
              More of our research
            </Link>
          </div>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Article",
                "@id": `${URL}#article`,
                headline: `${W.year} Wrapped: the year in money transfers`,
                description: DESCRIPTION,
                url: URL,
                datePublished: pageUpdated(PATH),
                dateModified: pageUpdated(PATH),
                author: { "@type": "Person", name: AUTHOR.name, url: AUTHOR_URL },
                publisher: { "@id": "https://sendmoneycompare.com/#organization" },
                isBasedOn: `${URL}#dataset`,
                license: "https://creativecommons.org/licenses/by/4.0/",
              },
              {
                "@type": "Dataset",
                "@id": `${URL}#dataset`,
                name: `SendMoneyCompare ${W.year} Wrapped figures`,
                description: `Year-in-review figures from ${W.scale.quotesRecorded} recorded money transfer quotes and mid-market closes: top payout shares, streaks, rotation, bank shortfall, currency moves, best days to send.`,
                temporalCoverage: `${W.window.ratesFrom}/${W.window.to}`,
                creator: { "@id": "https://sendmoneycompare.com/#organization" },
                license: "https://creativecommons.org/licenses/by/4.0/",
                distribution: { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: "https://sendmoneycompare.com/data/wrapped-2026.csv" },
              },
            ],
          }),
        }}
      />
    </div>
  );
}
