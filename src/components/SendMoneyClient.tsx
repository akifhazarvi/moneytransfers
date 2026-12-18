"use client";

import { useState, useMemo, useRef, useEffect, useCallback, useLayoutEffect } from "react";
import { rankQuotes, tiedAboveLargerPayout } from "@/lib/rank-quotes";
import { createPortal } from "react-dom";
import Link from "@/components/EligibleLink";
import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { trackCompareSearch, trackCompareEdited, trackQuotesViewed, trackFilterApplied, trackSortChanged, trackCompareSelected, trackCurrencySwapped, trackProviderClicked } from "@/lib/analytics";
import Container from "@/components/Container";
import ProviderCard from "@/components/ProviderCard";
import ProviderListCollapse from "@/components/ProviderListCollapse";
import { collapsedProviders } from "@/lib/comparison-cap";
import PartnerFeatureBlock from "@/components/PartnerFeatureBlock";
import SponsorCard from "@/components/SponsorCard";
import { qualifyingSponsorRow, routeSponsorship } from "@/data/sponsorships";
import AffiliateDisclosure from "@/components/AffiliateDisclosure";
import CurrencyPicker from "@/components/CurrencyPicker";
import CryptoRailSectionClient from "@/components/CryptoRailSectionClient";
import { currencies, providers, getProviderName, type TransferQuote } from "@/data/providers";
import { FEE_NOT_PUBLISHED } from "@/lib/unranked-quotes";
import { fetchQuotes } from "@/lib/fetch-quotes";
import { APPLY_SEARCH_EVENT, rememberSearch, type SearchPick } from "@/lib/last-search";
import type { RateInsight, ProviderInsight } from "@/lib/rate-history-types";
import { sendCurrencies } from "@/data/transfer-currencies";
import { promos } from "@/data/promos";
import { useExchangeRates } from "@/lib/useExchangeRates";
import { getGoUrl } from "@/lib/affiliate";
import RatingBadge from "@/components/RatingBadge";
import { providerLogo } from "@/lib/provider-logo";
import { SPEED_NOT_PUBLISHED } from "@/lib/delivery-labels";

type SortBy = "receiveAmount" | "fee" | "rating" | "deals";
type SpeedFilter = "" | "instant" | "same-day" | "1-2-days" | "3-plus-days";
type FeeFilter = "" | "free" | "under-5" | "under-10";
type RatingFilter = "" | "excellent" | "good" | "any";
type ReferralFilter = "" | "has-referral" | "has-signup" | "has-promo";

function FilterDropdown({
  label,
  active,
  children,
}: {
  label: string;
  active: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; maxHeight?: number }>({ top: 0, left: 0 });
  const openedAt = useRef(0);
  const lastTop = useRef(0);

  // Fixed positioning avoids the filter row's overflow clipping, so the menu
  // must keep itself on screen: on a 390px phone five menus opened past the
  // right edge and the 867px Provider list had options no one could reach
  // (UI audit 2026-12-13). Clamp it sideways, cap its height to the room
  // below the button, and open upwards when there is more room above.
  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    openedAt.current = rect.top;
    lastTop.current = rect.top;
    const menu = dropdownRef.current;
    const viewport = document.documentElement.clientWidth;
    const width = menu?.offsetWidth ?? 200;
    const left = Math.max(8, Math.min(rect.left, viewport - width - 8));
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const height = menu?.scrollHeight ?? 0;
    if (height > below && above > below) {
      const maxHeight = Math.min(height, above);
      setCoords({ top: rect.top - 4 - maxHeight, left, maxHeight });
    } else {
      setCoords({ top: rect.bottom + 4, left, maxHeight: Math.max(below, 160) });
    }
  }, [open]);

  // Close on outside click, on Escape, and when the page scrolls (a fixed
  // menu otherwise stays put while its button scrolls away).
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      if (btnRef.current?.contains(target)) return;
      if (dropdownRef.current?.contains(target)) return;
      setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(false);
      btnRef.current?.focus();
    }
    // Page scroll only (no capture: tapping a half-visible chip scrolls the
    // filter row sideways, and a captured listener closed the menu as it
    // opened). A small scroll — a tap that nudges the page — carries the menu
    // with its button; once the button has moved away, the menu closes.
    function handleScroll() {
      const top = btnRef.current?.getBoundingClientRect().top;
      if (top === undefined) return;
      if (Math.abs(top - openedAt.current) > 48) {
        setOpen(false);
        return;
      }
      const moved = top - lastTop.current;
      lastTop.current = top;
      setCoords((c) => ({ ...c, top: c.top + moved }));
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [open]);

  return (
    <div className="shrink-0">
      <button
        ref={btnRef}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`flex items-center gap-1 h-8 px-3 rounded-full text-2sm font-medium transition-colors whitespace-nowrap ${
          active
            ? "bg-[var(--color-primary-surface)] text-[var(--color-primary)] border border-[var(--color-primary)]"
            : "border border-[var(--color-outline)] text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)]"
        }`}
      >
        {label}
        <svg className={`w-3.5 h-3.5 opacity-70 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && createPortal(
        <div
          ref={dropdownRef}
          role="listbox"
          style={{ position: "fixed", top: coords.top, left: coords.left, maxHeight: coords.maxHeight }}
          className="bg-[var(--color-surface)] border border-[var(--color-outline)] rounded-xl shadow-lg z-[9999] min-w-[200px] max-w-[calc(100vw-16px)] overflow-y-auto overscroll-contain py-1"
        >
          {children(() => setOpen(false))}
        </div>,
        document.body
      )}
    </div>
  );
}

function DropdownOption({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      role="option"
      aria-selected={selected}
      onClick={onClick}
      className={`w-full text-left px-4 py-2.5 text-2sm transition-colors flex items-center justify-between ${
        selected
          ? "bg-[var(--color-primary-surface)] text-[var(--color-primary)] font-medium"
          : "text-[var(--color-on-surface)] hover:bg-[var(--color-surface-dim)]"
      }`}
    >
      {label}
      {selected && (
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
      )}
    </button>
  );
}

const allPaymentMethods = [
  "Bank Transfer",
  "Debit Card",
  "Credit Card",
  "Apple Pay",
  "Google Pay",
  "Cash",
];

function SendMoneyContent() {
  // Server and first client render both use the defaults; the URL is read
  // after mount. useSearchParams() here made the statically prerendered page
  // bail out to client rendering up to the Suspense boundary, so the server
  // sent only "Loading..." and the widget pushed the rest of /send-money down
  // when it mounted (CLS 0.39 on mobile Lighthouse).
  const [fromCurrency, setFromCurrency] = useState("USD");
  const [toCurrency, setToCurrency] = useState("INR");
  const [amountStr, setAmountStr] = useState("1000");
  const amount = Number(amountStr) || 0;
  // A cleared field restores the last amount the reader priced. It used to
  // fall back to 1, re-pricing the whole list at $1 without saying so (UI
  // audit 2026-12-13).
  const lastValidAmount = useRef("1000");
  // Out of edit the field reads like the payouts beside it ("1,000", not
  // "1000"); once the reader types it holds the digits they typed. It switches
  // on the first keystroke, not on focus: swapping "1,000" for "1000" on focus
  // made React rewrite the value under a selection, so whoever had the amount
  // selected (Tab, a browser agent's fill(), which selects after focusing)
  // typed after it and "500" priced 1,000,500 (SEO audit 2026-12-18, AG-01).
  const [amountEditing, setAmountEditing] = useState(false);
  const amountDisplay = amountEditing || !/^\d+(?:\.\d+)?$/.test(amountStr)
    ? amountStr
    : amountStr.replace(/^\d+/, (whole) => Number(whole).toLocaleString("en-US"));
  useEffect(() => {
    if (Number(amountStr) > 0) lastValidAmount.current = amountStr;
  }, [amountStr]);
  // The visitor chose this comparison — through the URL (every widget routes
  // here with its pair) or the form — rather than seeing the geo default.
  // Only a chosen one is remembered for the welcome-back offer.
  const chosen = useRef(false);
  const [routeReady, setRouteReady] = useState(false);

  // Fragment state keeps every comparison on one canonical document. Legacy
  // query links still work; neither form creates a server-rendered route page.
  useEffect(() => {
    const applyUrl = (url: URL) => {
      const query = url.searchParams;
      const fragment = new URLSearchParams(url.hash.slice(1));
      const params = ["from", "to", "amount"].some((key) => fragment.has(key)) ? fragment : query;
      const hasSelection = ["from", "to", "amount"].some((key) => params.has(key));
      const readCookie = (name: string) => (document.cookie.match(`(?:^|; )${name}=([^;]*)`) || [])[1];
      const from = (hasSelection ? params.get("from") : readCookie("geo-currency"))?.toUpperCase();
      const to = (hasSelection ? params.get("to") : readCookie("geo-default-to"))?.toUpperCase();
      const amount = Number(hasSelection ? params.get("amount") : readCookie("geo-default-amount"));
      chosen.current = hasSelection;
      setFromCurrency(sendCurrencies.some((c) => c.code === from) ? from! : "USD");
      setToCurrency(currencies.some((c) => c.code === to) ? to! : "INR");
      setAmountStr(Number.isFinite(amount) && amount >= 1 && amount <= 1_000_000 ? String(amount) : "1000");
      setRouteReady(true);
    };
    const onLocation = () => applyUrl(new URL(window.location.href));
    onLocation();
    window.addEventListener("hashchange", onLocation);
    window.addEventListener("popstate", onLocation);
    return () => {
      window.removeEventListener("hashchange", onLocation);
      window.removeEventListener("popstate", onLocation);
    };
  }, []);

  const [sortBy, setSortBy] = useState<SortBy>("receiveAmount");
  const { rates, isLive } = useExchangeRates();

  // Compare
  const t = useTranslations("sendMoneyClient");

  const [compareList, setCompareList] = useState<string[]>([]);
  const toggleCompare = useCallback((slug: string) => {
    setCompareList((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : prev.length < 2 ? [...prev, slug] : prev
    );
  }, []);

  // The pair is logged (and the panel scrolled to) when the visitor completes
  // it, not again on every currency change while two are ticked: with the
  // currencies in the deps, each change re-fired compare_selected and pulled
  // the page down to the panel. The ref keeps the corridor current without
  // making it a trigger.
  const compareCorridor = useRef(`${fromCurrency}-${toCurrency}`);
  useEffect(() => {
    compareCorridor.current = `${fromCurrency}-${toCurrency}`;
  }, [fromCurrency, toCurrency]);
  useEffect(() => {
    if (compareList.length === 2) {
      trackCompareSelected(compareList[0], compareList[1], compareCorridor.current);
      setTimeout(() => {
        document.getElementById("compare-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, [compareList]);

  // Filters
  const [speedFilter, setSpeedFilter] = useState<SpeedFilter>("");
  const [feeFilter, setFeeFilter] = useState<FeeFilter>("");
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [referralFilter, setReferralFilter] = useState<ReferralFilter>("");
  const [selectedProviders, setSelectedProviders] = useState<string[]>([]);

  // Quotes are fetched from /api/quotes rather than computed via
  // generateQuotes() in the browser — importing generateQuotes statically
  // bundles the full scraped-quote dataset (~5 MB) into this page's JS. The
  // live mid-market rates are forwarded so the server applies them, preserving
  // the live-rate accuracy this page had. `quotesLoading` drives the skeleton.
  const [quotes, setQuotes] = useState<TransferQuote[]>([]);
  const [quotesLoading, setQuotesLoading] = useState(true);

  useEffect(() => {
    if (!routeReady) return;
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) setQuotesLoading(true); });
    fetchQuotes(amount, fromCurrency, toCurrency, controller.signal, rates, { rateOnly: true }).then(
      (q) => {
        if (controller.signal.aborted) return;
        setQuotes(q);
        setQuotesLoading(false);
      }
    );
    return () => controller.abort();
  }, [amount, fromCurrency, toCurrency, rates, routeReady]);

  // Remember a chosen comparison once its quotes are in. The top quote is kept
  // too: it is priced at the live rate, as the welcome-back offer prices its
  // own, so a later visit can say how the payout moved.
  useEffect(() => {
    const top = quotes[0];
    if (quotesLoading || !chosen.current || !top) return;
    if (top.sendCurrency !== fromCurrency || top.receiveCurrency !== toCurrency || top.sendAmount !== amount) return;
    rememberSearch({
      from: fromCurrency,
      to: toCurrency,
      amount,
      kind: "search",
      top: top.isIndicative ? undefined : { provider: top.providerSlug, receive: top.receiveAmount },
    });
  }, [quotes, quotesLoading, fromCurrency, toCurrency, amount]);

  // The welcome-back offer, taken on this page, fills in the form in place.
  useEffect(() => {
    const onApply = (event: Event) => {
      const pick = (event as CustomEvent<SearchPick>).detail;
      if (!pick) return;
      chosen.current = true;
      setFromCurrency(pick.from);
      setToCurrency(pick.to);
      setAmountStr(String(pick.amount));
      requestAnimationFrame(() => {
        document.getElementById("comparison-results")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
      });
    };
    window.addEventListener(APPLY_SEARCH_EVENT, onApply);
    return () => window.removeEventListener(APPLY_SEARCH_EVENT, onApply);
  }, []);

  // ── Historical rate insights ──────────────────────────────────
  // Fetched per-corridor from /api/rate-insight instead of statically importing
  // the full multi-megabyte rate-insights dataset into this client bundle.
  const [insight, setInsight] = useState<RateInsight | null>(null);
  const [providerInsights, setProviderInsights] = useState<Record<string, ProviderInsight>>({});
  useEffect(() => {
    if (!routeReady) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) { setInsight(null); setProviderInsights({}); }
    });
    fetch(`/api/rate-insight?from=${fromCurrency}&to=${toCurrency}`)
      .then((r) => (r.ok ? r.json() : { insight: null, providerInsights: {} }))
      .then((data) => {
        if (cancelled) return;
        setInsight(data.insight ?? null);
        setProviderInsights(data.providerInsights ?? {});
      })
      .catch(() => {
        if (!cancelled) { setInsight(null); setProviderInsights({}); }
      });
    return () => { cancelled = true; };
  }, [fromCurrency, toCurrency, routeReady]);

  // A comparison changed on this page: the pair or amount moved after the
  // first prices showed (the form, a swap, the welcome-back offer, a new hash).
  // Debounced, so typing "1500" is one comparison, not four.
  const shownComparison = useRef("");
  useEffect(() => {
    if (!routeReady || quotesLoading || !quotes.length) return;
    const shown = `${fromCurrency}-${toCurrency}-${amount}`;
    if (!shownComparison.current) {
      shownComparison.current = shown;
      return;
    }
    if (shown === shownComparison.current) return;
    const timer = setTimeout(() => {
      shownComparison.current = shown;
      trackCompareEdited(fromCurrency, toCurrency, amount);
    }, 1500);
    return () => clearTimeout(timer);
  }, [routeReady, quotesLoading, quotes, fromCurrency, toCurrency, amount]);

  // Track corridor selection & quotes viewed
  const prevCorridor = useRef("");
  useEffect(() => {
    const corridor = `${fromCurrency}-${toCurrency}`;
    if (corridor === prevCorridor.current || !quotes.length) return;
    prevCorridor.current = corridor;
    trackQuotesViewed(fromCurrency, toCurrency, quotes.length, amount);
  }, [fromCurrency, toCurrency, amount, quotes]);

  // When we hold no quote at the requested size, offer the largest step below it
  // that we do cover. Every corridor in the dataset returns real quotes at 10,000
  // and below, so these are safe to suggest without another round-trip; above it
  // coverage drops to ~43% of corridors as provider caps bite.
  const fallbackAmount = useMemo(() => {
    const covered = [10_000, 5_000, 1_000, 500];
    return covered.find((c) => c < amount) ?? null;
  }, [amount]);

  const filteredQuotes = useMemo(() => {
    let result = [...quotes];

    // Speed filter
    if (speedFilter) {
      result = result.filter((q) => {
        const s = q.transferSpeed.toLowerCase();
        // No published time: matches no specific speed band (as the old
        // invented "1-3 business days" fallback did not).
        if (q.transferSpeed === SPEED_NOT_PUBLISHED) return speedFilter === "3-plus-days";
        switch (speedFilter) {
          case "instant": return s.includes("instant") || s.includes("minute");
          case "same-day": return s.includes("instant") || s.includes("minute") || s.includes("same");
          case "1-2-days": return !s.includes("3") && !s.includes("4") && !s.includes("5");
          case "3-plus-days": return true;
          default: return true;
        }
      });
    }

    // Fee filter
    if (feeFilter) {
      result = result.filter((q) => {
        switch (feeFilter) {
          // A rate-only row's fee is unknown, not 0: no fee filter matches it.
          case "free": return q.fee === 0 && !q.feeUnknown;
          case "under-5": return q.fee < 5 && !q.feeUnknown;
          case "under-10": return q.fee < 10 && !q.feeUnknown;
          default: return true;
        }
      });
    }

    // Rating filter
    if (ratingFilter) {
      result = result.filter((q) => {
        switch (ratingFilter) {
          case "excellent": return q.rating >= 4.5;
          case "good": return q.rating >= 4.0;
          case "any": return true;
          default: return true;
        }
      });
    }

    // Payment method filter
    if (paymentMethod) {
      result = result.filter((q) => {
        const provider = providers.find((p) => p.slug === q.providerSlug);
        return provider?.paymentMethods.includes(paymentMethod);
      });
    }

    // Referral / promo filter
    if (referralFilter) {
      result = result.filter((q) => {
        const promo = promos.find((p) => p.providerSlug === q.providerSlug);
        if (!promo) return false;
        switch (referralFilter) {
          case "has-referral": return !!promo.referralProgram;
          case "has-signup": return !!promo.signUpOffer;
          case "has-promo": return !!promo.referralProgram || !!promo.signUpOffer || !!promo.promoCode;
          default: return true;
        }
      });
    }

    // Provider filter
    if (selectedProviders.length > 0) {
      result = result.filter((q) => selectedProviders.includes(q.providerSlug));
    }

    // Sort
    const sorted = [...result];
    // An unknown fee (rate-only row) is not a low one: it sorts last.
    if (sortBy === "fee") sorted.sort((a, b) => Number(!!a.feeUnknown) - Number(!!b.feeUnknown) || a.fee - b.fee);
    else if (sortBy === "rating") sorted.sort((a, b) => b.rating - a.rating);
    else if (sortBy === "deals") {
      sorted.sort((a, b) => {
        const pa = promos.find((p) => p.providerSlug === a.providerSlug);
        const pb = promos.find((p) => p.providerSlug === b.providerSlug);
        const scoreA = (pa?.referralProgram ? 2 : 0) + (pa?.signUpOffer ? 2 : 0) + (pa?.promoCode ? 1 : 0) + (pa?.loyaltyProgram ? 1 : 0);
        const scoreB = (pb?.referralProgram ? 2 : 0) + (pb?.signUpOffer ? 2 : 0) + (pb?.promoCode ? 1 : 0) + (pb?.loyaltyProgram ? 1 : 0);
        return scoreB - scoreA || b.receiveAmount - a.receiveAmount;
      });
    }
    // "Best value" is the default and the one users actually see, so it must
    // apply the SAME rule the server used. Sorting by raw receiveAmount here is
    // what put MoneyGram back above a higher-rated provider it beat by 0.03%.
    else return rankQuotes(sorted);

    return sorted;
  }, [quotes, speedFilter, feeFilter, ratingFilter, paymentMethod, referralFilter, selectedProviders, sortBy]);
  // Rows behind "Show N more providers" for the list as filtered and sorted.
  const collapsedRows = useMemo(() => collapsedProviders(filteredQuotes.map((q) => q.providerSlug)), [filteredQuotes]);

  const sendCurrency = currencies.find((c) => c.code === fromCurrency);
  const receiveCurrency = currencies.find((c) => c.code === toCurrency);

  // Mid-market rate from live/static rates (USD-based cross rate)
  const midMarketRate = useMemo(() => {
    if (fromCurrency === "USD") return rates[toCurrency] ?? null;
    if (toCurrency === "USD") return rates[fromCurrency] ? 1 / rates[fromCurrency] : null;
    const fromUsd = rates[fromCurrency];
    const toUsd = rates[toCurrency];
    if (!fromUsd || !toUsd) return null;
    return toUsd / fromUsd;
  }, [rates, fromCurrency, toCurrency]);
  // The ranked row only: an indicative estimate (pinned at mid-market, "not
  // ranked") put a payout no real quote reached in the Sponsored card,
  // 178,004 vs the best row's 177,258 on GBP→PKR (SEO audit 2026-12-18).
  const partnerQuote = quotes.find(q => q.providerSlug === "taptap-send" && !q.isIndicative && q.sendCurrency === fromCurrency && q.receiveCurrency === toCurrency && q.sendAmount === amount);
  // A running sponsorship's card (src/data/sponsorships.ts), priced from the
  // sponsor's own row in these results; no priced row, no card.
  const sponsor = routeSponsorship(fromCurrency, toCurrency);
  const sponsorQuote = sponsor ? qualifyingSponsorRow(quotes.filter(q => q.sendCurrency === fromCurrency && q.receiveCurrency === toCurrency && q.sendAmount === amount), sponsor.provider) : undefined;
  const sponsorRank = sponsor ? filteredQuotes.findIndex(q => q.providerSlug === sponsor.provider) : -1;
  // One sponsor per page: the sponsor's card takes TapTap's slot after row 1
  // (after row 3 where the sponsor IS row 2, so the card never touches its own
  // row); none where the sponsor is first, and then TapTap's card shows.
  const sponsorSlot = !sponsorQuote || sponsorRank === 0 ? -1 : Math.min(sponsorRank === 1 ? 2 : 0, filteredQuotes.length - 1);
  const sponsorShown = !!sponsor && sponsorSlot >= 0;

  const activeFilterCount = [speedFilter, feeFilter, ratingFilter, paymentMethod, referralFilter].filter(Boolean).length + (selectedProviders.length > 0 ? 1 : 0);

  const clearFilters = useCallback(() => {
    setSpeedFilter("");
    setFeeFilter("");
    setRatingFilter("");
    setPaymentMethod("");
    setReferralFilter("");
    setSelectedProviders([]);
  }, []);

  function swap() {
    chosen.current = true;
    trackCurrencySwapped(toCurrency, fromCurrency);
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  }

  const toggleProvider = useCallback((slug: string) => {
    setSelectedProviders((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  }, []);

  return (
    <Container>
      <form className="conversion-search" data-smc-corridor={`${fromCurrency}-${toCurrency}`} onSubmit={(event) => {
        event.preventDefault();
        chosen.current = true;
        trackCompareSearch(fromCurrency, toCurrency, amount);
        document.getElementById("comparison-results")?.focus({ preventScroll: true });
        document.getElementById("comparison-results")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
      }}>
        <div className="conversion-search-field">
          <label htmlFor="transfer-amount">You send</label>
          <div className="conversion-amount"><span aria-hidden="true">{sendCurrency?.symbol}</span><input id="transfer-amount" type="text" inputMode="decimal" value={amountDisplay} required pattern="[0-9,]*[.]?[0-9]+" onChange={event => { const typed = event.target.value.replace(/,/g, ""); if (/^\d*\.?\d*$/.test(typed)) { chosen.current = true; setAmountEditing(true); setAmountStr(typed); } }} onBlur={() => { setAmountEditing(false); if (!amountStr || Number(amountStr) <= 0) setAmountStr(lastValidAmount.current); }} /></div>
        </div>
        <div className="conversion-search-field"><span className="conversion-field-label">From currency</span><CurrencyPicker label="From currency" value={fromCurrency} onChange={(code) => { chosen.current = true; setFromCurrency(code); }} currencyList={sendCurrencies} size="large" /></div>
        <button type="button" className="conversion-swap" onClick={swap} aria-label="Swap currencies">⇄</button>
        <div className="conversion-search-field"><span className="conversion-field-label">To currency</span><CurrencyPicker label="To currency" value={toCurrency} onChange={(code) => { chosen.current = true; setToCurrency(code); }} size="large" /></div>
        <button type="submit" className="conversion-button conversion-button--accent">Compare transfers <span aria-hidden="true">→</span></button>
      </form>
      <p className="conversion-search-note">Free to compare · Rates and fees together · <Link href="/how-we-review">How we compare</Link></p>

      {/* Filter + sort pills — single horizontal scroll row, Google Flights-style */}
      <div className="flex items-center gap-1.5 sm:gap-2 mb-4 sm:mb-5 overflow-x-auto -mx-4 px-4 sm:-mx-6 sm:px-6 scrollbar-hide" style={{ WebkitOverflowScrolling: "touch" }}>
        {/* All filters / clear */}
        <button
          onClick={clearFilters}
          className={`flex items-center gap-1.5 h-8 px-3 text-2sm font-medium rounded-full transition-colors shrink-0 ${
            activeFilterCount > 0
              ? "bg-[var(--color-primary-surface)] text-[var(--color-primary)]"
              : "text-[var(--color-primary)] hover:bg-[var(--color-primary-surface)]"
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
          {activeFilterCount > 0 ? `${t("clearFilters")} (${activeFilterCount})` : t("allFilters")}
        </button>

        {/* Speed */}
        <FilterDropdown label={speedFilter ? `${t("speed")}: ${speedFilter.replace(/-/g, " ")}` : t("speed")} active={!!speedFilter}>
          {(close) => (
            <>
              <DropdownOption label="Any speed" selected={speedFilter === ""} onClick={() => { setSpeedFilter(""); close(); }} />
              <DropdownOption label="Instant / Minutes" selected={speedFilter === "instant"} onClick={() => { setSpeedFilter("instant"); trackFilterApplied("speed", "instant"); close(); }} />
              <DropdownOption label="Same day" selected={speedFilter === "same-day"} onClick={() => { setSpeedFilter("same-day"); trackFilterApplied("speed", "same-day"); close(); }} />
              <DropdownOption label="1-2 business days" selected={speedFilter === "1-2-days"} onClick={() => { setSpeedFilter("1-2-days"); trackFilterApplied("speed", "1-2-days"); close(); }} />
              <DropdownOption label="3+ days" selected={speedFilter === "3-plus-days"} onClick={() => { setSpeedFilter("3-plus-days"); trackFilterApplied("speed", "3-plus-days"); close(); }} />
            </>
          )}
        </FilterDropdown>

        {/* Fee */}
        <FilterDropdown label={feeFilter ? `${t("fee")}: ${feeFilter === "free" ? "Free" : feeFilter === "under-5" ? "Under $5" : "Under $10"}` : t("fee")} active={!!feeFilter}>
          {(close) => (
            <>
              <DropdownOption label="Any fee" selected={feeFilter === ""} onClick={() => { setFeeFilter(""); close(); }} />
              <DropdownOption label="Free (no fee)" selected={feeFilter === "free"} onClick={() => { setFeeFilter("free"); trackFilterApplied("fee", "free"); close(); }} />
              <DropdownOption label="Under $5" selected={feeFilter === "under-5"} onClick={() => { setFeeFilter("under-5"); trackFilterApplied("fee", "under-5"); close(); }} />
              <DropdownOption label="Under $10" selected={feeFilter === "under-10"} onClick={() => { setFeeFilter("under-10"); trackFilterApplied("fee", "under-10"); close(); }} />
            </>
          )}
        </FilterDropdown>

        {/* Rating */}
        <FilterDropdown label={ratingFilter ? `${t("rating")}: ${ratingFilter.charAt(0).toUpperCase() + ratingFilter.slice(1)}` : t("rating")} active={!!ratingFilter}>
          {(close) => (
            <>
              <DropdownOption label="Any rating" selected={ratingFilter === ""} onClick={() => { setRatingFilter(""); close(); }} />
              <DropdownOption label="Excellent (4.5+)" selected={ratingFilter === "excellent"} onClick={() => { setRatingFilter("excellent"); trackFilterApplied("rating", "excellent"); close(); }} />
              <DropdownOption label="Good (4.0+)" selected={ratingFilter === "good"} onClick={() => { setRatingFilter("good"); trackFilterApplied("rating", "good"); close(); }} />
            </>
          )}
        </FilterDropdown>

        {/* Payment */}
        <FilterDropdown label={paymentMethod || t("payment")} active={!!paymentMethod}>
          {(close) => (
            <>
              <DropdownOption label="Any method" selected={paymentMethod === ""} onClick={() => { setPaymentMethod(""); close(); }} />
              {allPaymentMethods.map((method) => (
                <DropdownOption
                  key={method}
                  label={method}
                  selected={paymentMethod === method}
                  onClick={() => { setPaymentMethod(method); close(); }}
                />
              ))}
            </>
          )}
        </FilterDropdown>

        {/* Referral / Promo */}
        <FilterDropdown
          label={referralFilter ? `${t("deals")}: ${referralFilter === "has-referral" ? "Refer a friend" : referralFilter === "has-signup" ? "Sign-up bonus" : "Any deal"}` : t("deals")}
          active={!!referralFilter}
        >
          {(close) => (
            <>
              <DropdownOption label="Any" selected={referralFilter === ""} onClick={() => { setReferralFilter(""); close(); }} />
              <DropdownOption label="Refer-a-friend bonus" selected={referralFilter === "has-referral"} onClick={() => { setReferralFilter("has-referral"); trackFilterApplied("deals", "has-referral"); close(); }} />
              <DropdownOption label="Sign-up bonus" selected={referralFilter === "has-signup"} onClick={() => { setReferralFilter("has-signup"); trackFilterApplied("deals", "has-signup"); close(); }} />
              <DropdownOption label="Any deal or promo" selected={referralFilter === "has-promo"} onClick={() => { setReferralFilter("has-promo"); trackFilterApplied("deals", "has-promo"); close(); }} />
            </>
          )}
        </FilterDropdown>

        {/* Provider */}
        <FilterDropdown label={selectedProviders.length > 0 ? `${t("provider")} (${selectedProviders.length})` : t("provider")} active={selectedProviders.length > 0}>
          {() => (
            <>
              <button
                onClick={() => setSelectedProviders([])}
                className={`w-full text-left px-4 py-2.5 text-2sm transition-colors ${
                  selectedProviders.length === 0
                    ? "bg-[var(--color-primary-surface)] text-[var(--color-primary)] font-medium"
                    : "text-[var(--color-on-surface)] hover:bg-[var(--color-surface-dim)]"
                }`}
              >
                All providers
              </button>
              {[...new Set(quotes.map((q) => q.providerSlug))].sort().map((slug) => {
                const p = providers.find((pr) => pr.slug === slug);
                const name = p?.name || getProviderName(slug);
                const logo = providerLogo(slug, p?.logo);
                return (
                  <button
                    key={slug}
                    onClick={() => toggleProvider(slug)}
                    className={`w-full text-left px-4 py-2.5 text-2sm transition-colors flex items-center gap-2 ${
                      selectedProviders.includes(slug)
                        ? "bg-[var(--color-primary-surface)] text-[var(--color-primary)] font-medium"
                        : "text-[var(--color-on-surface)] hover:bg-[var(--color-surface-dim)]"
                    }`}
                  >
                    <div className="w-5 h-5 rounded-full overflow-hidden shrink-0 bg-white flex items-center justify-center text-2xs font-medium text-[var(--color-on-surface-variant)]">
                      <img
                        src={logo}
                        alt={`${name} logo`}
                        width={20}
                        height={20}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-contain p-1"
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.style.display = "none";
                          target.parentElement!.textContent = name.charAt(0).toUpperCase();
                        }}
                      />
                    </div>
                    {name}
                    {selectedProviders.includes(slug) && (
                      <svg className="w-4 h-4 ml-auto" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </>
          )}
        </FilterDropdown>

        {/* Sort — as a filter chip on mobile, integrated into the row */}
        <FilterDropdown
          label={sortBy === "receiveAmount" ? t("bestValue") : sortBy === "fee" ? t("lowestFees") : sortBy === "deals" ? t("bestDeals") : t("topRated")}
          active={sortBy !== "receiveAmount"}
        >
          {(close) => (
            <>
              <DropdownOption label={t("bestValue")} selected={sortBy === "receiveAmount"} onClick={() => { setSortBy("receiveAmount"); trackSortChanged("receiveAmount"); close(); }} />
              <DropdownOption label={t("lowestFees")} selected={sortBy === "fee"} onClick={() => { setSortBy("fee"); trackSortChanged("fee"); close(); }} />
              <DropdownOption label={t("bestDeals")} selected={sortBy === "deals"} onClick={() => { setSortBy("deals"); trackSortChanged("deals"); close(); }} />
              <DropdownOption label={t("topRated")} selected={sortBy === "rating"} onClick={() => { setSortBy("rating"); trackSortChanged("rating"); close(); }} />
            </>
          )}
        </FilterDropdown>
      </div>

      {/* Results header — minimal, Google Flights "About these results" style */}
      <div id="comparison-results" tabIndex={-1} className="flex items-center justify-between mb-2 scroll-mt-24" aria-live="polite">
        <div className="flex items-center gap-2">
          {/* No count until quotes arrive: the server render said "0 providers". */}
          {!quotesLoading && (
            <span className="text-xs text-[var(--color-on-surface-variant)]">
              {filteredQuotes.length} providers
            </span>
          )}
          {isLive && (
            <span className="inline-flex items-center gap-1 text-2xs text-[var(--color-success)] font-medium">
              <span className="w-1 h-1 rounded-full bg-[var(--color-success)] animate-pulse" />
              Live
            </span>
          )}
        </div>
        <span className="text-xs text-[var(--color-on-surface-variant)]">
          {sendCurrency?.symbol}{amount.toLocaleString()} {fromCurrency} → {toCurrency}
        </span>
      </div>

      {/* Results list */}
      <div className="mb-12">
        {quotesLoading ? (
          // Skeleton while /api/quotes resolves — avoids flashing the
          // "no providers match" empty state before the first fetch returns.
          <div className="rounded-xl sm:border sm:border-[var(--color-outline)] sm:shadow-[var(--shadow-sm)] bg-[var(--color-surface)] divide-y divide-[var(--color-outline)]">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 sm:px-6 py-5">
                <div className="w-10 h-10 rounded-full bg-[var(--color-surface-dim)] animate-pulse shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-32 rounded bg-[var(--color-surface-dim)] animate-pulse" />
                  <div className="h-3 w-24 rounded bg-[var(--color-surface-dim)] animate-pulse" />
                </div>
                <div className="h-9 w-24 rounded-full bg-[var(--color-surface-dim)] animate-pulse shrink-0" />
              </div>
            ))}
          </div>
        ) : filteredQuotes.length > 0 ? (
          // Top 10 (+ TapTap) shown, the rest one tap away — owner decision
          // 2026-10-17, src/lib/comparison-cap.ts. Keyed on the search so a
          // new corridor or amount starts collapsed again.
          <ProviderListCollapse
            key={`${fromCurrency}-${toCurrency}-${amount}-${sortBy}`}
            hiddenCount={collapsedRows.size}
            placement="send_money"
            corridor={`${fromCurrency}-${toCurrency}`}
            className="conversion-results"
            buttonClassName="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--color-outline)] bg-[var(--color-surface)] py-3 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
          >
            {(() => {
              // A rate-only row's amount is before any fee: never the yardstick.
              const priced = filteredQuotes.filter((q) => !q.feeUnknown);
              const worstReceive = priced[priced.length - 1]?.receiveAmount ?? 0;
              // Only meaningful under the default "Best value" order, which is
              // the one rankQuotes produces. An explicit sort (rate, fee, speed)
              // legitimately puts smaller payouts higher and needs no excuse.
              const tiedMarks = sortBy === "receiveAmount" ? tiedAboveLargerPayout(filteredQuotes) : new Set<string>();
              return filteredQuotes.map((quote, index) => (
                <Fragment key={quote.providerSlug}>
                <ProviderCard
                  quote={quote}
                  sendCurrencySymbol={sendCurrency?.symbol || "$"}
                  receiveCurrencySymbol={receiveCurrency?.symbol || ""}
                  rank={index + 1}
                  isBestValue={sortBy === "receiveAmount" && index === 0}
                  compact={index > 0}
                  compareSelected={compareList.includes(quote.providerSlug)}
                  onCompareToggle={toggleCompare}
                  compareDisabled={compareList.length >= 2}
                  midMarketRate={midMarketRate ?? undefined}
                  extraReceiveVsWorst={index === 0 && priced.length >= 2 && !quote.feeUnknown ? quote.receiveAmount - worstReceive : undefined}
                  providerInsight={providerInsights[quote.providerSlug] ?? null}
                  sparklineData={insight?.sparklines[quote.providerSlug]}
                  tiedAhead={tiedMarks.has(quote.providerSlug)}
                  badge={insight?.providerBadges.find((b) => b.providerSlug === quote.providerSlug)}
                  collapsed={collapsedRows.has(quote.providerSlug)}
                />
                {/* The ranked result answers the search first; a clearly labelled
                    partner placement follows it without changing the ranking. */}
                {index === 0 && partnerQuote && quote.providerSlug !== "taptap-send" && !sponsorShown && (
                  <PartnerFeatureBlock
                    source="taptap_spotlight:send-money"
                    variant="card"
                    quote={{ fromCurrency, toCurrency, sendAmount: amount, receiveAmount: partnerQuote.receiveAmount, exchangeRate: partnerQuote.exchangeRate, fee: partnerQuote.fee }}
                  />
                )}
                {sponsor && sponsorQuote && sponsorShown && index === sponsorSlot && (
                  <SponsorCard
                    sponsorship={sponsor}
                    surface="send-money"
                    route={{ from: fromCurrency, to: toCurrency, amount }}
                    quote={{ fromCurrency, toCurrency, sendAmount: amount, receiveAmount: sponsorQuote.receiveAmount, exchangeRate: sponsorQuote.exchangeRate, fee: sponsorQuote.fee }}
                  />
                )}
                </Fragment>
              ));
            })()}
          </ProviderListCollapse>
        ) : quotes.length === 0 ? (
          // NO DATA for this corridor+amount — a different failure from "your
          // filters excluded everything", and the two must not share a message.
          // Telling someone to clear filters when we simply hold no quote at
          // this size sends them to fix something that was never the problem.
          // Above ~10,000 most providers hit their transfer cap and thin
          // corridors run out of scraped data, so this is reachable in normal
          // use — deliberately saying so beats estimating a number.
          <div className="py-16 text-center bg-[var(--color-surface)] rounded-xl border border-[var(--color-outline)] shadow-[var(--shadow-sm)]">
            <svg className="w-12 h-12 text-[var(--color-outline)] mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {/* At 1,000 units or less the amount is not the problem: every
                scraper prices 100 and 1,000, so no quote there means no
                provider serves the route (INR → USD after a swap read "No
                live quotes for this amount", UI audit 2026-12-13). */}
            <p className="text-base text-[var(--color-on-surface)] mb-2">
              {amount <= 1000 ? t("noQuotesForRoute", { route: `${fromCurrency} → ${toCurrency}` }) : t("noQuotesForAmount")}
            </p>
            <p className="text-2sm text-[var(--color-on-surface-variant)] mb-4 max-w-md mx-auto">
              {amount <= 1000
                ? t("noQuotesForRouteHelp")
                : t("noQuotesForAmountHelp", {
                    amount: `${sendCurrency?.symbol || ""}${amount.toLocaleString()}`,
                  })}
            </p>
            {fallbackAmount !== null && amount > 1000 && (
              <button
                onClick={() => { chosen.current = true; setAmountStr(String(fallbackAmount)); }}
                className="text-2sm text-[var(--color-primary)] font-medium hover:underline"
              >
                {t("tryLowerAmount", {
                  amount: `${sendCurrency?.symbol || ""}${fallbackAmount.toLocaleString()}`,
                })}
              </button>
            )}
          </div>
        ) : (
          <div className="py-16 text-center bg-[var(--color-surface)] rounded-xl border border-[var(--color-outline)] shadow-[var(--shadow-sm)]">
            <svg className="w-12 h-12 text-[var(--color-outline)] mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <p className="text-base text-[var(--color-on-surface)] mb-2">{t("noProvidersMatch")}</p>
            <p className="text-2sm text-[var(--color-on-surface-variant)] mb-4">Try adjusting your filters to see more results.</p>
            <button
              onClick={clearFilters}
              className="text-2sm text-[var(--color-primary)] font-medium hover:underline"
            >
              {t("clearAllFilters")}
            </button>
          </div>
        )}
      </div>

      <div data-pwa-install-slot="comparison-end" className="min-h-px" />

      {/* Crypto / stablecoin rails for this corridor — self-hides when the
          corridor has no crypto data (e.g. USD→GBP), so it only appears on
          routes where a stablecoin rail is genuinely a cheaper option (USD→INR,
          →NGN, →PHP …). Kept in the client so the corridor tracks the live
          from/to selection without forcing the /send-money page dynamic. */}
      {routeReady && <CryptoRailSectionClient from={fromCurrency} to={toCurrency} amount={amount || 1000} />}

      {/* Compare side-by-side panel */}
      {compareList.length === 2 && (() => {
        const quoteA = filteredQuotes.find((q) => q.providerSlug === compareList[0]) || quotes.find((q) => q.providerSlug === compareList[0]);
        const quoteB = filteredQuotes.find((q) => q.providerSlug === compareList[1]) || quotes.find((q) => q.providerSlug === compareList[1]);
        if (!quoteA || !quoteB) return null;
        const provA = providers.find((p) => p.slug === quoteA.providerSlug);
        const provB = providers.find((p) => p.slug === quoteB.providerSlug);
        const nameA = provA?.name || getProviderName(quoteA.providerSlug);
        const nameB = provB?.name || getProviderName(quoteB.providerSlug);
        const logoA = providerLogo(quoteA.providerSlug, provA?.logo);
        const logoB = providerLogo(quoteB.providerSlug, provB?.logo);

        const rows: { label: string; a: string; b: string; winner?: "a" | "b" | "tie" }[] = [
          {
            label: "Recipient gets",
            a: `${receiveCurrency?.symbol}${quoteA.receiveAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            b: `${receiveCurrency?.symbol}${quoteB.receiveAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            // A rate-only amount is before any fee: not comparable, no winner.
            winner: quoteA.feeUnknown || quoteB.feeUnknown ? undefined : quoteA.receiveAmount > quoteB.receiveAmount ? "a" : quoteA.receiveAmount < quoteB.receiveAmount ? "b" : "tie",
          },
          {
            label: "Exchange rate",
            a: quoteA.exchangeRate.toFixed(4),
            b: quoteB.exchangeRate.toFixed(4),
            winner: quoteA.exchangeRate > quoteB.exchangeRate ? "a" : quoteA.exchangeRate < quoteB.exchangeRate ? "b" : "tie",
          },
          {
            label: "Transfer fee",
            a: quoteA.feeUnknown ? FEE_NOT_PUBLISHED : quoteA.fee === 0 ? "Free" : `${sendCurrency?.symbol}${quoteA.fee.toFixed(2)}`,
            b: quoteB.feeUnknown ? FEE_NOT_PUBLISHED : quoteB.fee === 0 ? "Free" : `${sendCurrency?.symbol}${quoteB.fee.toFixed(2)}`,
            winner: quoteA.feeUnknown || quoteB.feeUnknown ? undefined : quoteA.fee < quoteB.fee ? "a" : quoteA.fee > quoteB.fee ? "b" : "tie",
          },
          {
            label: "Speed",
            a: quoteA.transferSpeed,
            b: quoteB.transferSpeed,
          },
          {
            label: "Rating",
            a: `${quoteA.rating.toFixed(1)} ${quoteA.ratingLabel}`,
            b: `${quoteB.rating.toFixed(1)} ${quoteB.ratingLabel}`,
            winner: quoteA.rating > quoteB.rating ? "a" : quoteA.rating < quoteB.rating ? "b" : "tie",
          },
          {
            label: "Countries",
            a: provA ? `${provA.supportedCountries}+` : "—",
            b: provB ? `${provB.supportedCountries}+` : "—",
          },
          {
            label: "Payment methods",
            a: provA?.paymentMethods.join(", ") || "—",
            b: provB?.paymentMethods.join(", ") || "—",
          },
        ];

        return (
          <div id="compare-panel" className="mb-12 scroll-mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-h4 font-normal text-[var(--color-on-surface)]">
                {nameA} vs {nameB}
              </h2>
              <button
                onClick={() => setCompareList([])}
                className="min-h-11 shrink-0 text-2sm text-[var(--color-on-surface-variant)] hover:text-[var(--color-on-surface)] transition-colors"
              >
                Clear comparison
              </button>
            </div>

            <div className="border border-[var(--color-outline)] rounded-2xl overflow-hidden bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
              {/* Provider headers */}
              <div className="grid grid-cols-[1fr_1fr] border-b border-[var(--color-outline)]">
                {[{ quote: quoteA, name: nameA, logo: logoA, prov: provA }, { quote: quoteB, name: nameB, logo: logoB, prov: provB }].map(({ quote: q, name, logo, prov }, i) => (
                  <div key={q.providerSlug} className={`px-5 py-5 flex flex-col items-center gap-3 ${i === 0 ? "border-r border-[var(--color-outline)]" : ""}`}>
                    <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[var(--color-surface-dim)] flex items-center justify-center text-lg font-medium text-[var(--color-on-surface-variant)] border border-[var(--color-outline)]/50">
                      <img
                        src={logo}
                        alt={`${name} logo`}
                        width={56}
                        height={56}
                        loading="lazy"
                        className="w-full h-full object-contain p-1"
                        onError={(e) => { e.currentTarget.style.display = "none"; e.currentTarget.parentElement!.textContent = name.charAt(0); }}
                      />
                    </div>
                    <div className="text-center">
                      <p className="text-base font-medium text-[var(--color-on-surface)]">{name}</p>
                      <div className="mt-1">
                        <RatingBadge rating={q.rating} label={q.ratingLabel} size="sm" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Comparison rows */}
              {rows.map((row) => (
                <div key={row.label} className="grid grid-cols-[1fr_1fr] border-b border-[var(--color-outline)] last:border-b-0">
                  {[{ val: row.a, isWinner: row.winner === "a" }, { val: row.b, isWinner: row.winner === "b" }].map(({ val, isWinner }, i) => (
                    <div key={i} className={`px-5 py-3.5 ${i === 0 ? "border-r border-[var(--color-outline)]" : ""}`}>
                      {i === 0 && (
                        <p className="text-2xs text-[var(--color-on-surface-variant)] uppercase tracking-wider font-medium mb-1">{row.label}</p>
                      )}
                      {i === 1 && (
                        <p className="text-2xs text-[var(--color-on-surface-variant)] uppercase tracking-wider font-medium mb-1 lg:hidden">{row.label}</p>
                      )}
                      <p className={`text-sm tabular-nums ${isWinner ? "text-[var(--color-success-dark)] font-semibold" : "text-[var(--color-on-surface)]"}`}>
                        {val}
                        {isWinner && row.winner !== "tie" && (
                          <svg className="w-4 h-4 inline ml-1.5 -mt-0.5 text-[var(--color-success-dark)]" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                          </svg>
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              ))}

              {/* CTA buttons */}
              <div className="grid grid-cols-[1fr_1fr] bg-[var(--color-surface-dim)]">
                {[{ q: quoteA, name: nameA }, { q: quoteB, name: nameB }].map(({ q, name }, i) => (
                  <div key={q.providerSlug} className={`px-5 py-4 flex justify-center ${i === 0 ? "border-r border-[var(--color-outline)]" : ""}`}>
                    <a
                      href={getGoUrl(q.providerSlug, { sourceCurrency: fromCurrency, targetCurrency: toCurrency, sourceAmount: amount, clickref: "comparison" })}
                      target="_blank"
                      rel="nofollow sponsored noopener noreferrer"
                      data-pc="1"
                      onClick={() => trackProviderClicked(q.providerSlug, `${fromCurrency}-${toCurrency}`, 0, "comparison")}
                      className="inline-flex items-center gap-2 h-10 px-6 text-2sm font-semibold rounded-full bg-[var(--color-cta)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-hover)] shadow-sm hover:shadow transition-all"
                    >
                      Visit {name}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Sticky compare bar */}
      {compareList.length > 0 && compareList.length < 2 && (
        <div className="pwa-lift fixed bottom-0 left-0 right-0 z-50 bg-[var(--color-surface)] border-t border-[var(--color-outline)] shadow-[0_-4px_16px_rgba(32,33,36,0.12)]">
          <div className="max-w-[1120px] mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full overflow-hidden bg-white border border-[var(--color-outline)]/50">
                <img
                  src={providerLogo(compareList[0], providers.find((p) => p.slug === compareList[0])?.logo)}
                  alt={`${getProviderName(compareList[0])} logo`}
                  width={32}
                  height={32}
                  className="w-full h-full object-contain p-1"
                />
              </div>
              <span className="text-sm font-medium text-[var(--color-on-surface)]">
                {getProviderName(compareList[0])}
              </span>
              <span className="text-2sm text-[var(--color-on-surface-variant)]">
                — {t("selectProviders")}
              </span>
            </div>
            <button
              onClick={() => setCompareList([])}
              className="text-2sm text-[var(--color-on-surface-variant)] hover:text-[var(--color-on-surface)] transition-colors"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      )}

      {/* Ranked surfaces carry the disclosure; this one did not. /compare,
          /compare/[slug], /send-money/[corridor], /guides/[slug], /banks and
          /travel all render <AffiliateDisclosure /> beside their table, and
          this page — the one where most /go clicks start — was the only
          ranked list relying on the partner spotlight's own footnote for it.
          That made the disclosure conditional on a block we now suppress when
          the partner ranks first, i.e. absent exactly where a paid partner
          sits at the top of the order. It belongs on the page regardless, and
          sits below the results so it never comes between a reader and a Send
          button. */}
      <div className="mt-2 mb-6">
        <AffiliateDisclosure />
      </div>
    </Container>
  );
}

/**
 * No Suspense boundary: nothing here suspends since the URL moved to an effect,
 * and the boundary's "Loading..." fallback was what the static HTML showed in
 * the form's place — the widget itself streamed in a hidden div at the end of
 * the document (round-3 brief §4.4). Rendered inline, the form is in the HTML.
 */
export default function SendMoneyClient() {
  return <SendMoneyContent />;
}
