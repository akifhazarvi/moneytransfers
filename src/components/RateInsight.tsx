import { Award, TrendingUp, BarChart3, AlertTriangle, type LucideIcon } from "lucide-react";
import {
  type RateInsight,
  type ProviderBadge,
  type ProviderInsight,
  type SparklinePoint,
  rateLevelConfig,
} from "@/lib/rate-history-types";
import { providers } from "@/data/providers";

// ── Rate Insight Banner ────────────────────────────────────────
// Google Flights-style indicator showing whether rates are good right now

export function RateInsightBanner({
  insight,
  toCurrencySymbol,
  toCurrency,
}: {
  insight: RateInsight;
  toCurrencySymbol: string;
  toCurrency: string;
}) {
  const level = rateLevelConfig(insight.level);
  const filledDots = Math.round(insight.levelPct / 10);

  return (
    <div
      className="rounded-2xl border p-5 sm:p-6"
      style={{
        borderColor: level.bg,
        backgroundColor: level.bg,
      }}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        {/* Left: level indicator */}
        <div className="flex-1">
          <div className="mb-1 flex items-center gap-2">
            <span className="text-lg font-semibold" style={{ color: level.color }}>
              {level.icon}
            </span>
            <h3
              className="text-base font-semibold"
              style={{ color: level.color }}
            >
              Rates are {level.label.toLowerCase()} right now
            </h3>
          </div>

          {/* Dot meter */}
          <div className="mb-3 flex items-center gap-1">
            {Array.from({ length: 10 }, (_, i) => (
              <span
                key={i}
                className="inline-block h-2 w-2 rounded-full"
                style={{
                  backgroundColor: level.color,
                  opacity: i < filledDots ? 1 : 0.2,
                }}
              />
            ))}
            <span
              className="ml-2 text-2sm font-medium"
              style={{ color: level.color }}
            >
              {insight.levelPct}th percentile
            </span>
          </div>

          <p className="text-2sm text-[var(--color-on-surface-variant)]">
            Based on {insight.totalDays} days of data ({insight.dateRange.from} to{" "}
            {insight.dateRange.to})
          </p>
        </div>

        {/* Right: stats grid */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-2sm sm:text-sm">
          <StatRow
            label="Today's best (on 100)"
            value={`${toCurrencySymbol}${insight.today.bestReceiveAmount.toLocaleString()}`}
            sublabel={providerName(insight.today.bestProvider)}
            bold
          />
          <StatRow
            label={`${insight.totalDays}-day avg`}
            value={`1 ${insight.corridor.split("-")[0]} = ${insight.stats.avgRate.toFixed(2)} ${toCurrency}`}
          />
          <StatRow
            label="Best rate"
            value={`${insight.stats.bestRate.toFixed(2)}`}
            sublabel={`${insight.stats.bestRateDate} · ${providerName(insight.stats.bestRateProvider)}`}
          />
          <StatRow
            label="Worst rate"
            value={`${insight.stats.worstRate.toFixed(2)}`}
            sublabel={`${insight.stats.worstRateDate} · ${providerName(insight.stats.worstRateProvider)}`}
          />
        </div>
      </div>
    </div>
  );
}

function StatRow({
  label,
  value,
  sublabel,
  bold,
}: {
  label: string;
  value: string;
  sublabel?: string;
  bold?: boolean;
}) {
  return (
    <div>
      <div className="text-[var(--color-on-surface-muted)]">{label}</div>
      <div
        className={`text-[var(--color-on-surface)] ${bold ? "font-semibold" : "font-medium"}`}
      >
        {value}
      </div>
      {sublabel && (
        <div className="text-2xs text-[var(--color-on-surface-muted)]">
          {sublabel}
        </div>
      )}
    </div>
  );
}

// ── Provider Badge ─────────────────────────────────────────────
// Inline tag shown below provider name in quote results

const badgeStyles: Record<ProviderBadge["type"], { color: string; bg: string; Icon: LucideIcon }> = {
  "best-rate": { color: "var(--color-success)", bg: "var(--color-success-surface)", Icon: Award },
  "most-improved": { color: "var(--color-primary)", bg: "var(--color-primary-surface)", Icon: TrendingUp },
  "most-consistent": { color: "var(--color-on-surface-variant)", bg: "var(--color-surface-container)", Icon: BarChart3 },
  "worst-markup": { color: "var(--color-danger)", bg: "var(--color-danger-surface)", Icon: AlertTriangle },
};

export function ProviderBadgeTag({ badge }: { badge: ProviderBadge }) {
  const { Icon, color, bg } = badgeStyles[badge.type];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={{ color, backgroundColor: bg }}
      title={badge.detail}
    >
      <Icon className="w-3 h-3" strokeWidth={2.25} />
      {badge.label}
    </span>
  );
}

// ── Sparkline ──────────────────────────────────────────────────
// Tiny SVG line chart for inline rate trends

export function Sparkline({
  data,
  width = 80,
  height = 24,
  color = "var(--color-primary)",
}: {
  data: SparklinePoint[];
  width?: number;
  height?: number;
  color?: string;
}) {
  if (data.length < 2) return null;

  const rates = data.map((d) => d.rate);
  const min = Math.min(...rates);
  const max = Math.max(...rates);
  const range = max - min || 1;
  const padding = 2;
  const innerH = height - padding * 2;
  const stepX = (width - padding * 2) / (rates.length - 1);

  const points = rates
    .map((r, i) => {
      const x = padding + i * stepX;
      const y = padding + innerH - ((r - min) / range) * innerH;
      return `${x},${y}`;
    })
    .join(" ");

  // Trend: compare last to first
  const trend = rates[rates.length - 1] >= rates[0];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="inline-block align-middle"
      aria-label={`Rate trend: ${trend ? "up" : "down"}`}
    >
      <polyline
        points={points}
        fill="none"
        stroke={trend ? "var(--color-success)" : "var(--color-danger)"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Dot on the last point */}
      <circle
        cx={padding + (rates.length - 1) * stepX}
        cy={padding + innerH - ((rates[rates.length - 1] - min) / range) * innerH}
        r="2"
        fill={trend ? "var(--color-success)" : "var(--color-danger)"}
      />
    </svg>
  );
}

// ── Rate History Table ─────────────────────────────────────────
// Expandable section showing daily rates for SEO-rich content

export function RateHistorySection({
  insight,
  toCurrency,
  fromCurrency,
  maxDays,
}: {
  insight: RateInsight;
  toCurrency: string;
  fromCurrency: string;
  /**
   * Most recent days to print. Corridor pages pass 14: every corridor on the
   * same currency pair printed the identical full table (136 rows), as did
   * the pair's own /exchange-rates/history page, so two such pages were ~85%
   * the same text (history/eur-to-gbp vs send-money/france-to-uk, 2026-09-27).
   * The full table stays on the history page.
   */
  maxDays?: number;
}) {
  // Get top 5 providers by frequency in sparkline data. The mid-market line
  // (`__mid-market__`, the XE benchmark) is not a provider: it is shown as its
  // own reference column, never takes a provider's place and never wins the
  // day's ✓ — nobody is paid at it. Until 2026-12-18 it did all three, headed
  // "__mid Market__" (SEO audit). HistoricalRateChart treats it the same way.
  const mid = insight.sparklines[MID_MARKET];
  const providersByDataPoints = Object.entries(insight.sparklines)
    .filter(([slug]) => slug !== MID_MARKET)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 5);

  if (providersByDataPoints.length === 0) return null;
  // Dates come from the longest series shown, the benchmark included.
  const spine = mid && mid.length > (providersByDataPoints[0]?.[1].length ?? 0) ? mid : providersByDataPoints[0]?.[1];

  return (
    <section>
      <h2 className="mb-1 text-h4 font-bold text-[var(--color-on-surface)]">
        {fromCurrency} to {toCurrency} Exchange Rate History
      </h2>
      <p className="mb-4 text-2sm text-[var(--color-on-surface-variant)]">
        {/* Kept short: this caption sits under the same heading on every
            corridor and rate-history page. */}
        Per 100 {fromCurrency} sent, {maxDays && maxDays < insight.totalDays ? `last ${maxDays} of ${insight.totalDays} days` : `${insight.totalDays} days`}.
      </p>

      <div className="overflow-x-auto rounded-xl border border-[var(--color-outline)]">
        <table className="w-full text-2sm">
          <thead>
            <tr className="bg-[var(--color-surface-dim)]">
              <th className="px-3 py-2.5 text-left font-semibold text-[var(--color-on-surface-variant)]">
                Date
              </th>
              {mid && (
                <th className="px-3 py-2.5 text-right font-medium italic text-[var(--color-on-surface-muted)]">
                  Mid-market (XE)
                </th>
              )}
              {providersByDataPoints.map(([slug]) => (
                <th
                  key={slug}
                  className="px-3 py-2.5 text-right font-semibold text-[var(--color-on-surface-variant)]"
                >
                  {providerName(slug)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Show sparklines row */}
            <tr className="border-b border-[var(--color-outline)]">
              <td className="px-3 py-2 text-[var(--color-on-surface-muted)]">
                Trend
              </td>
              {mid && (
                <td className="px-3 py-2 text-right">
                  <Sparkline data={mid} width={72} height={20} />
                </td>
              )}
              {providersByDataPoints.map(([slug, data]) => (
                <td key={slug} className="px-3 py-2 text-right">
                  <Sparkline data={data} width={72} height={20} />
                </td>
              ))}
            </tr>
            {/* Data rows — most recent first */}
            {[...Array.from({ length: Math.min(insight.totalDays, maxDays ?? insight.totalDays) }, (_, i) => insight.totalDays - 1 - i)]
              .map((dayIdx) => {
                const sparkData = spine;
                if (!sparkData || dayIdx >= sparkData.length) return null;
                const date = sparkData[dayIdx]?.date;
                if (!date) return null;

                // Find best rate this day across shown providers
                let bestRate = 0;
                for (const [, data] of providersByDataPoints) {
                  const point = data.find((d) => d.date === date);
                  if (point && point.rate > bestRate) bestRate = point.rate;
                }

                return (
                  <tr
                    key={date}
                    className="border-b border-[var(--color-outline)] last:border-0"
                  >
                    <td className="px-3 py-2 font-medium text-[var(--color-on-surface)]">
                      {formatDate(date)}
                    </td>
                    {mid && (
                      <td className="px-3 py-2 text-right tabular-nums italic text-[var(--color-on-surface-muted)]">
                        {mid.find((d) => d.date === date)?.rate.toFixed(4) ?? "—"}
                      </td>
                    )}
                    {providersByDataPoints.map(([slug, data]) => {
                      const point = data.find((d) => d.date === date);
                      const isBest = point && point.rate === bestRate && bestRate > 0;
                      return (
                        <td
                          key={slug}
                          className={`px-3 py-2 text-right tabular-nums ${
                            isBest
                              ? "font-semibold text-[var(--color-success)]"
                              : "text-[var(--color-on-surface)]"
                          }`}
                        >
                          {point ? point.rate.toFixed(4) : "—"}
                          {isBest && (
                            <span className="ml-1 text-2xs text-[var(--color-success)]">
                              ✓
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
              .filter(Boolean)}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ── Per-Provider Inline Insight ─────────────────────────────────
// Compact row shown inside each provider's quote result

export function ProviderRateInsightLine({
  insight,
  sparklineData,
  toCurrency,
}: {
  insight: ProviderInsight;
  sparklineData: SparklinePoint[];
  toCurrency: string;
}) {
  // success-dark, not success: the best provider's row is
  // --color-success-surface-dim, where --color-success reads 4.26:1 (AA is 4.5).
  const trendColor =
    insight.trendDirection === "up"
      ? "var(--color-success-dark)"
      : insight.trendDirection === "down"
        ? "var(--color-danger)"
        : "var(--color-on-surface-muted)";
  const trendIcon =
    insight.trendDirection === "up" ? "↑" : insight.trendDirection === "down" ? "↓" : "→";
  const vsAvgColor =
    insight.currentVsAvg > 0.05
      ? "var(--color-success-dark)"
      : insight.currentVsAvg < -0.05
        ? "var(--color-danger)"
        : "var(--color-on-surface-muted)";

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-2xs text-[var(--color-on-surface-muted)]">
      {/* Trend */}
      <span style={{ color: trendColor }}>
        {trendIcon} {Math.abs(insight.trendPct).toFixed(1)}%
        <span className="text-[var(--color-on-surface-muted)]"> over {insight.daysTracked}d</span>
      </span>

      {/* Current vs avg */}
      <span>
        Avg: {insight.avgRate.toFixed(2)} {toCurrency}
        {Math.abs(insight.currentVsAvg) >= 0.05 && (
          <span style={{ color: vsAvgColor }}>
            {" "}({insight.currentVsAvg > 0 ? "+" : ""}{insight.currentVsAvg.toFixed(1)}% vs avg)
          </span>
        )}
      </span>

      {/* Range */}
      <span className="hidden sm:inline">
        Range: {insight.minRate.toFixed(2)}–{insight.maxRate.toFixed(2)}
      </span>
    </div>
  );
}

// ── Helpers ─────────────────────────────────────────────────────

/** The benchmark series build-rate-insights.ts adds beside the providers'. */
const MID_MARKET = "__mid-market__";

function providerName(slug: string): string {
  const p = providers.find((p) => p.slug === slug);
  return p?.name ?? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
