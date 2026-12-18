"use client";

import Image from "next/image";
import Link from "@/components/EligibleLink";
import { ArrowRight, Sparkles } from "lucide-react";
import CircleFlag from "@/components/CircleFlag";
import LiveTimestamp from "@/components/LiveTimestamp";
import { getGoUrl } from "@/lib/affiliate";
import { getProviderName, providers, type TransferQuote } from "@/data/providers";
import { trackProviderClicked } from "@/lib/analytics";
import { providerLogo } from "@/lib/provider-logo";
import SponsorCard from "@/components/SponsorCard";
import { sponsorOffer, type Sponsorship } from "@/data/sponsorships";

interface Props {
  headingFrom: string;
  headingTo: string;
  fromCurrency: string;
  toCurrency: string;
  fromCurrencyCode: string;
  toCurrencyCode: string;
  sampleAmount: number;
  sendSymbol: string;
  receiveSymbol: string;
  midRate: number;
  best: TransferQuote | undefined;
  worst: TransferQuote | undefined;
  quotes: TransferQuote[];
  dataUpdatedISO?: string;
  /** When the mid-market rate was collected — shown when no measured quote dates the page. */
  midRateISO?: string;
  isCountryPage?: boolean;
  headingPrefix: string;
  headingSuffix?: string | null;
  corridorSlug: string;
  /** The page's sponsor (decided by the page, src/data/sponsorships.ts), when one runs here. */
  sponsor?: Sponsorship;
}

/** A meta-line item with its "|" separator drawn in its left margin (see the meta line). */
const metaItem =
  "relative ml-7 before:absolute before:inset-y-0 before:-left-3.5 before:my-auto before:h-3.5 before:w-px before:bg-white/25";

function formatReceive(n: number, symbol: string): string {
  return `${symbol}${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function formatSavings(n: number, symbol: string): string {
  // Whole units, never rounded up: "₹4,100 more" sat beside the quick answer's
  // ₹4,080.33 for the same gap (UI audit 2026-12-13).
  return `${symbol}${Math.floor(n).toLocaleString("en-US")}`;
}

/**
 * Premium corridor hero. Replaces the old "big title + wall of editorial" opening
 * with a single typographic moment: best provider, savings, primary CTA.
 *
 * Design brief: Wise × Apple Card — one primary action, restrained chrome, numbers
 * treated like editorial objects (not table cells). Everything that isn't the
 * answer is demoted to secondary type.
 */
export default function CorridorHero({
  headingFrom,
  headingTo,
  fromCurrency,
  toCurrency,
  fromCurrencyCode,
  toCurrencyCode,
  sampleAmount,
  sendSymbol,
  receiveSymbol,
  midRate,
  best,
  worst,
  quotes,
  dataUpdatedISO,
  midRateISO,
  isCountryPage,
  headingPrefix,
  headingSuffix,
  corridorSlug,
  sponsor,
}: Props) {
  const bestName = best ? getProviderName(best.providerSlug) : null;
  // The page's sponsor strip under the top-ranked card, priced from the
  // sponsor's own row in `quotes`. Not where the sponsor is that card, nor on
  // hubs (they pass no quotes).
  const sponsorRow = sponsor && best?.providerSlug !== sponsor.provider ? quotes.find((q) => q.providerSlug === sponsor.provider) : undefined;
  const bestProvider = best ? providers.find((p) => p.slug === best.providerSlug) : null;
  const bestLogo = best ? providerLogo(best.providerSlug, bestProvider?.logo) : null;
  const savings = best && worst ? best.receiveAmount - worst.receiveAmount : 0;
  const showSavings = savings >= 5;
  const markup = best && midRate > 0 ? ((midRate - best.exchangeRate) / midRate) * 100 : 0;
  const markupPct = Math.max(0, markup);

  return (
    <section data-corridor-hero="" className="bg-[var(--color-surface-dim)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-10 sm:pb-14">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-[var(--color-on-surface-muted)] mb-4">
          <Link href="/" className="hover:text-[var(--color-on-surface)] transition-colors">Home</Link>
          <span>/</span>
          <Link href="/send-money" className="hover:text-[var(--color-on-surface)] transition-colors">Send Money</Link>
          <span>/</span>
          <span className="text-[var(--color-on-surface-variant)]">
            {isCountryPage ? `to ${headingTo}` : `${headingFrom} to ${headingTo}`}
          </span>
        </nav>

        {/* Soft navy gradient hero panel */}
        <div className="ws-hero px-6 sm:px-10 py-10 sm:py-14">
          {/* Title row */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8 lg:gap-12">
            <div className="max-w-2xl">
              <h1 className="text-4xl sm:text-5xl lg:text-[60px] font-bold text-white leading-[1.04] tracking-tight">
                {isCountryPage ? `${headingPrefix} ${headingTo}` : `${headingPrefix} ${headingFrom} to ${headingTo}`}
                {/* The suffix span is display:block, so the joiner is invisible —
                    but without it the heading's text is "PakistanCompare SAR →
                    PKR rates" for crawlers, screen readers and copy-paste
                    (rule 10). */}
                {headingSuffix && <span className="sr-only">: </span>}
                {/* "Compare USD → INR rates": no-break spaces around the arrow
                    keep the pair on one line ("Compare USD →" / "INR …"). */}
                {headingSuffix && (
                  <span className="block text-white/55 text-2xl sm:text-3xl lg:text-4xl font-medium mt-2">
                    {headingSuffix.replace(/ → /g, "\u00a0→\u00a0")}
                  </span>
                )}
              </h1>

              {/* Meta line — on the gradient. Each "|" belongs to the item
                  after it, drawn in that item's left margin; the row is pulled
                  left by one margin inside a clipping box, so the bar of
                  whichever item opens a line falls outside it. No line ends
                  with "USD → INR |" or starts with "| Edited by". The box is
                  padded by 4px (and pulled back by as much) so the live dot's
                  ping and focus rings at its edges still show. */}
              <div className="mt-5 -mx-1 -mb-1 overflow-hidden p-1">
                <div className="-ml-7 flex flex-wrap items-center gap-y-2 text-sm text-white/70">
                  <span className="ml-7 inline-flex items-center gap-x-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <CircleFlag code={fromCurrencyCode} size={20} priority={true} />
                      <span className="font-medium tabular-nums text-white/90">{fromCurrency}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-white/50" strokeWidth={2} />
                    <span className="inline-flex items-center gap-1.5">
                      <CircleFlag code={toCurrencyCode} size={20} priority={true} />
                      <span className="font-medium tabular-nums text-white/90">{toCurrency}</span>
                    </span>
                  </span>
                  {/* A page priced only by an indicative estimate (computed from
                      the mid-market rate, no collected quote) or by no quote at
                      all printed "Pricing date unavailable" while the rate it
                      shows has a known collection time (round-3 QA item 7:
                      czech-republic-to-germany, switzerland-to-egypt,
                      send-money-to-algeria). Say which date it is instead. */}
                  {(dataUpdatedISO || (midRateISO && midRate > 0)) && (
                    <span className={`${metaItem} inline-flex items-center gap-2`}>
                      <span className="relative flex h-1.5 w-1.5 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--color-success)] opacity-60" />
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[var(--color-success)]" />
                      </span>
                      {dataUpdatedISO ? (
                        <LiveTimestamp iso={dataUpdatedISO} prefix="Pricing observed" className="tabular-nums" />
                      ) : (
                        <LiveTimestamp iso={midRateISO!} prefix="Mid-market rate collected" className="tabular-nums" />
                      )}
                    </span>
                  )}
                  {midRate > 0 && (
                    <span className={`${metaItem} hidden sm:inline`}>
                      Mid-market <span className="font-medium text-white/90 tabular-nums">{midRate.toFixed(4)}</span>
                    </span>
                  )}
                  {/* Named editor — content brief §10-A step 6 ("a visible
                      last-updated date and author") and §5.4. The pricing stamp
                      beside it already carries the date; what was missing was
                      anyone standing behind the ranking. */}
                  <span className={`${metaItem} hidden sm:inline`}>
                    Edited by{" "}
                    <Link href="/about/ahsan-mukhtar" className="text-white/90 underline underline-offset-2 hover:text-white">
                      Ahsan Mukhtar
                    </Link>
                  </span>
                </div>
              </div>
            </div>

          {/* Best-provider card — the hero element */}
          {best && bestName && (
            <div className="lg:min-w-[380px] lg:max-w-[420px] w-full">
              <div className="ws-card p-5 sm:p-6 relative overflow-hidden">
                {/* Accent hairline — premium touch */}
                <div className="absolute inset-x-0 top-0 h-1 bg-[var(--color-success)]" />

                <div className="flex items-center justify-between mb-5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-success-dark)] uppercase tracking-wider">
                    <Sparkles className="w-3 h-3" strokeWidth={2.25} />
                    Top-ranked estimate
                  </span>
                  {quotes.length > 1 && (
                    <span className="text-[11px] text-[var(--color-on-surface-muted)] tabular-nums">
                      of {quotes.length} providers
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 mb-6">
                  {bestLogo && (
                    <div className="w-12 h-12 rounded-2xl overflow-hidden bg-[var(--color-surface-dim)] border border-[var(--color-outline)]/60 flex items-center justify-center shrink-0 relative">
                      <Image src={bestLogo} alt={`${bestName} logo`} width={48} height={48} className="w-full h-full object-contain p-1" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-lg font-semibold text-[var(--color-on-surface)] truncate tracking-[-0.01em]">
                      {bestName}
                    </p>
                    <p className="text-xs text-[var(--color-on-surface-muted)] tabular-nums">
                      Rate {best.exchangeRate.toFixed(4)} · Fee {best.fee === 0 ? "free" : `${sendSymbol}${best.fee.toFixed(2)}`}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-5">
                  <div>
                    <p className="text-[11px] font-medium text-[var(--color-on-surface-muted)] uppercase tracking-wider">You send</p>
                    <p className="text-xl font-semibold text-[var(--color-on-surface)] tabular-nums mt-1">
                      {sendSymbol}{sampleAmount.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[var(--color-on-surface-muted)] uppercase tracking-wider">Estimated receipt</p>
                    <p className="text-2xl font-bold text-[var(--color-success-dark)] tabular-nums mt-1 leading-none">
                      {formatReceive(best.receiveAmount, receiveSymbol)}
                    </p>
                  </div>
                </div>

                {showSavings && (
                  <div className="bg-[var(--color-success-surface)] border border-[var(--color-success-surface-dim)] rounded-xl px-3.5 py-2.5 mb-4">
                    <p className="text-xs text-[var(--color-success-dark)]">
                      <span className="font-semibold tabular-nums">{formatSavings(savings, receiveSymbol)} more</span>
                      <span className="text-[var(--color-on-surface-variant)]"> than the lowest estimate</span>
                      {markupPct > 0.05 && (
                        <span className="text-[var(--color-on-surface-variant)]"> · {markupPct.toFixed(2)}% markup vs mid-market</span>
                      )}
                    </p>
                  </div>
                )}

                <a
                  href={getGoUrl(best.providerSlug, { sourceCurrency: fromCurrency, targetCurrency: toCurrency, sourceAmount: sampleAmount, clickref: "corridor_hero" })}
                  target="_blank"
                  rel="nofollow sponsored noopener noreferrer"
                  data-pc="1"
                  onClick={() => trackProviderClicked(best.providerSlug, `${fromCurrency}-${toCurrency}`, 1, "corridor_hero")}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-success-fill)] py-3 text-sm font-semibold text-white shadow-[var(--shadow-success)] hover:bg-[var(--color-success-fill-hover)] hover:shadow-[var(--shadow-success-lg)] active:scale-[0.99] transition-all"
                >
                  Send with {bestName}
                </a>
                <p className="text-[11px] text-center text-[var(--color-on-surface-muted)] mt-2.5">
                  Affiliate link · No extra cost to you
                </p>
              </div>
              {/* Its space is held in the server HTML (.sponsor-strip-slot), so the
                  strip mounting after hydration does not push the page down. */}
              {sponsor && sponsorRow && (
                <div className={sponsorOffer(sponsor, fromCurrency, null, sponsorRow.feeUnknown ? undefined : sponsorRow.fee) ? "sponsor-strip-slot has-offer" : "sponsor-strip-slot"}>
                <SponsorCard
                  sponsorship={sponsor}
                  surface="corridor-hero"
                  variant="strip"
                  route={{ from: fromCurrency, to: toCurrency, amount: sponsorRow.sendAmount }}
                  quote={{ fromCurrency, toCurrency, sendAmount: sponsorRow.sendAmount, receiveAmount: sponsorRow.receiveAmount, exchangeRate: sponsorRow.exchangeRate, fee: sponsorRow.fee, feeUnknown: sponsorRow.feeUnknown }}
                />
                </div>
              )}
            </div>
          )}
          </div>
        </div>
      </div>
    </section>
  );
}
