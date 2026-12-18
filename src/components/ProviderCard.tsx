"use client";

import { useId, useState } from "react";
import { feeFreeMark } from "@/lib/fee-free-mark";
import Link from "@/components/EligibleLink";
import Image from "next/image";
import { ArrowRight, ChevronDown, Star } from "lucide-react";
import { providers, getProviderName, type TransferQuote } from "@/data/providers";
import { trackProviderExpanded } from "@/lib/analytics";
import { getGoUrl } from "@/lib/affiliate";
import type { ProviderInsight, ProviderBadge, SparklinePoint } from "@/lib/rate-history-types";
import { ProviderRateInsightLine } from "./RateInsight";
import { providerLogo } from "@/lib/provider-logo";
import { companyPageRenders } from "@/lib/company-route";
import ProviderLink from "@/components/ProviderLink";
import TiedNote from "@/components/TiedNote";
import SponsoredTag from "@/components/SponsoredTag";
import { FEE_NOT_PUBLISHED, unrankedLabel } from "@/lib/unranked-quotes";
import { cashPickupLine } from "@/lib/cash-pickup-line";

interface Props {
  quote: TransferQuote;
  sendCurrencySymbol: string;
  receiveCurrencySymbol: string;
  rank: number;
  compareSelected?: boolean;
  onCompareToggle?: (slug: string) => void;
  compareDisabled?: boolean;
  midMarketRate?: number;
  extraReceiveVsWorst?: number;
  providerInsight?: ProviderInsight | null;
  sparklineData?: SparklinePoint[];
  badge?: ProviderBadge;
  tiedAhead?: boolean;
  isBestValue?: boolean;
  /**
   * One-line row instead of the full card. Only the top result (and the
   * sponsored TapTap block above it) is shown expanded: twenty full cards made the
   * list a long scroll of repeated facts. The row keeps what decides a choice
   * — payout, fee, rate — and its own Send button: the click is the
   * conversion, so it is never moved behind the details toggle.
   */
  compact?: boolean;
  /** Starts hidden behind "Show N more providers" (src/lib/comparison-cap.ts); still rendered. */
  collapsed?: boolean;
}

export default function ProviderCard({ quote, sendCurrencySymbol, receiveCurrencySymbol, rank, compareSelected, onCompareToggle, compareDisabled, midMarketRate, providerInsight, sparklineData, tiedAhead, isBestValue = rank === 1, compact = false, collapsed = false }: Props) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const provider = providers.find(p => p.slug === quote.providerSlug);
  const name = provider?.name || getProviderName(quote.providerSlug);
  const fee = quote.feeUnknown ? FEE_NOT_PUBLISHED : quote.fee === 0 ? "No transfer fee" : `${sendCurrencySymbol}${quote.fee.toFixed(2)}`;
  const href = getGoUrl(quote.providerSlug, {
    sourceCurrency: quote.sendCurrency, targetCurrency: quote.receiveCurrency,
    sourceAmount: quote.sendAmount, clickref: "results",
  });
  const payout = `${receiveCurrencySymbol}${quote.receiveAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  // Cash collected at an agent: a labelled extra price, never ranked (src/lib/cash-pickup.ts).
  const cashLine = quote.cashPickup ? cashPickupLine(quote.cashPickup, receiveCurrencySymbol) : null;
  const toggle = () => { setExpanded(!expanded); if (!expanded) trackProviderExpanded(quote.providerSlug, rank, `${quote.sendCurrency}-${quote.receiveCurrency}`); };
  const details = expanded && (
    <div className="conversion-result-details" id={detailsId}>
      {tiedAhead && <TiedNote rating={quote.rating} />}
      {midMarketRate && <p>Mid-market reference: {midMarketRate.toFixed(4)} {quote.receiveCurrency} per {quote.sendCurrency}. The final rate and delivery time are confirmed by {name}.</p>}
      {provider?.paymentMethods.length ? <p><strong>Pay with:</strong> {provider.paymentMethods.join(" · ")}</p> : null}
      {quote.promoNote && <p>{quote.promoNote}</p>}
      {providerInsight && sparklineData && <ProviderRateInsightLine insight={providerInsight} sparklineData={sparklineData} toCurrency={quote.receiveCurrency} />}
      {companyPageRenders(quote.providerSlug) && <Link href={`/companies/${quote.providerSlug}`} unlinked="hide" className="conversion-text-link">Read our {name} review <ArrowRight size={14} aria-hidden="true" /></Link>}
    </div>
  );

  if (compact) {
    return (
      <article className="conversion-row" data-provider={quote.providerSlug} data-collapsed-row={collapsed ? "" : undefined} {...feeFreeMark(quote)}>
        <span className="conversion-row-rank" aria-label={quote.isIndicative ? "Not ranked" : `Rank ${rank}`}>{quote.isIndicative ? "–" : rank}</span>
        <div className="conversion-row-brand">
          <Image src={providerLogo(quote.providerSlug, provider?.logo)} alt="" width={32} height={32} className="conversion-logo" />
          <div>
            <p className="conversion-row-name">{name}<SponsoredTag provider={quote.providerSlug} from={quote.sendCurrency} to={quote.receiveCurrency} /></p>
            <p className="conversion-row-meta">
              {quote.ratingIsTrustpilot && quote.rating > 0 && <span className="conversion-row-tp" title="Trustpilot rating"><Star size={11} aria-hidden="true" />{quote.rating.toFixed(1)}<span className="sr-only"> on Trustpilot</span></span>}{" "}
              {/* Its own box: ellipsis applies to a block's text, not to a
                  flex container's bare text run ("Minutes to 3-5 d"). */}
              <span className="conversion-row-speed" title={quote.unranked || quote.isIndicative ? undefined : quote.transferSpeed}>
                {quote.unranked ? `${unrankedLabel(quote, "short")} · not ranked` : quote.isIndicative ? "Indicative" : quote.transferSpeed}
              </span>
            </p>
          </div>
        </div>
        <div className="conversion-row-payout">
          <strong>{payout}</strong>
          <span>{fee} · rate {quote.exchangeRate.toFixed(4)}</span>
        </div>
        <ProviderLink href={href} provider={quote.providerSlug} source="comparison_result" corridor={`${quote.sendCurrency}-${quote.receiveCurrency}`} rank={rank} className="conversion-button conversion-row-send" ariaLabel={quote.isIndicative ? `Quote from ${name}` : `Send with ${name}`}>
          {quote.isIndicative ? "Quote" : "Send"}
        </ProviderLink>
        <button type="button" className="conversion-row-toggle" aria-expanded={expanded} aria-controls={detailsId} aria-label={`${expanded ? "Hide" : "Show"} ${name} transfer details`} onClick={toggle}>
          <ChevronDown size={16} aria-hidden="true" style={{ transform: expanded ? "rotate(180deg)" : undefined }} />
        </button>
        {cashLine && <p className="conversion-row-cash" data-cash-pickup="">{cashLine}</p>}
        {expanded && onCompareToggle && (
          <label className="conversion-row-compare"><input type="checkbox" checked={!!compareSelected} disabled={compareDisabled && !compareSelected} onChange={() => onCompareToggle(quote.providerSlug)} />Compare side by side</label>
        )}
        {details}
      </article>
    );
  }

  return (
    <article className={`conversion-result${isBestValue ? " conversion-result--best" : ""}`} data-provider={quote.providerSlug} data-collapsed-row={collapsed ? "" : undefined} {...feeFreeMark(quote)}>
      <div className="conversion-result-brand">
        <Image src={providerLogo(quote.providerSlug, provider?.logo)} alt="" width={48} height={48} className="conversion-logo" />
        <div>
          <div className="conversion-result-name"><p>{name}</p>{isBestValue && <span className="conversion-tag">Best value</span>}<SponsoredTag provider={quote.providerSlug} from={quote.sendCurrency} to={quote.receiveCurrency} className="conversion-sponsored" /></div>
          <p className="conversion-result-rating">{quote.ratingIsTrustpilot && quote.rating > 0 && <><Star size={12} aria-hidden="true" />{quote.rating.toFixed(1)} <span>on Trustpilot</span></>}{quote.isIndicative && <span>Indicative quote</span>}</p>
        </div>
      </div>
      <div className="conversion-result-payout">
        <span>{quote.isIndicative ? "Indicative recipient amount" : "Recipient gets"}</span>
        <strong>{payout}</strong>
        <small>{quote.receiveCurrency} · after transfer fees</small>
        {cashLine && <small className="conversion-result-cash" data-cash-pickup="">{cashLine}</small>}
      </div>
      <dl className="conversion-result-facts">
        <div><dt>Transfer fee</dt><dd>{fee}</dd></div>
        <div><dt>Exchange rate</dt><dd>{quote.exchangeRate.toFixed(4)}</dd></div>
        <div><dt>Delivery estimate</dt><dd>{quote.transferSpeed}</dd></div>
      </dl>
      <div className="conversion-result-action">
        <ProviderLink href={href} provider={quote.providerSlug} source="comparison_result" corridor={`${quote.sendCurrency}-${quote.receiveCurrency}`} rank={rank} className={`conversion-button${isBestValue ? " conversion-button--accent" : ""}`}>
          {quote.isIndicative ? "Request a quote" : `Continue with ${name}`}
        </ProviderLink>
        <span>Complete your transfer with {name}</span>
      </div>
      <div className="conversion-result-footer">
        <button type="button" aria-expanded={expanded} aria-controls={detailsId} onClick={toggle}>
          {expanded ? "Less detail" : "Transfer details"}<ChevronDown size={14} aria-hidden="true" style={{ transform: expanded ? "rotate(180deg)" : undefined }} />
        </button>
        {onCompareToggle && <label><input type="checkbox" checked={!!compareSelected} disabled={compareDisabled && !compareSelected} onChange={() => onCompareToggle(quote.providerSlug)} />Compare side by side</label>}
      </div>
      {details}
    </article>
  );
}
