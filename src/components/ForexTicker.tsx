"use client";

import { useState, useEffect } from "react";
import Link from "@/components/EligibleLink";

// Inline fallback rates (approx mid-market, USD base) shown for a few ms
// until /api/exchange-rates returns. Avoids bundling the full scraped JSON.
const staticRates: Record<string, number> = {
  EUR: 0.86, GBP: 0.74, JPY: 159.78, INR: 94.23, CAD: 1.37, AUD: 1.4,
  CHF: 0.79, PKR: 278.84, PHP: 60.68, NGN: 1352.25, MXN: 17.42, BRL: 5.03,
};

const forexPairs = [
  { from: "EUR", to: "USD", flag: "\u{1F1EA}\u{1F1FA}" },
  { from: "GBP", to: "USD", flag: "\u{1F1EC}\u{1F1E7}" },
  { from: "USD", to: "JPY", flag: "\u{1F1EF}\u{1F1F5}" },
  { from: "USD", to: "INR", flag: "\u{1F1EE}\u{1F1F3}" },
  { from: "USD", to: "CAD", flag: "\u{1F1E8}\u{1F1E6}" },
  { from: "AUD", to: "USD", flag: "\u{1F1E6}\u{1F1FA}" },
  { from: "USD", to: "CHF", flag: "\u{1F1E8}\u{1F1ED}" },
  { from: "USD", to: "PKR", flag: "\u{1F1F5}\u{1F1F0}" },
  { from: "USD", to: "PHP", flag: "\u{1F1F5}\u{1F1ED}" },
  { from: "USD", to: "NGN", flag: "\u{1F1F3}\u{1F1EC}" },
  { from: "USD", to: "MXN", flag: "\u{1F1F2}\u{1F1FD}" },
  { from: "USD", to: "BRL", flag: "\u{1F1E7}\u{1F1F7}" },
];

function formatRate(rate: number): string {
  if (rate >= 100) return rate.toFixed(2);
  if (rate >= 10) return rate.toFixed(3);
  return rate.toFixed(4);
}

function calcRate(from: string, to: string, rates: Record<string, number>): string {
  if (from === "USD") {
    const r = rates[to];
    if (!r) return "\u2014";
    return formatRate(r);
  }
  const fromRate = rates[from];
  if (!fromRate) return "\u2014";
  return formatRate(1 / fromRate);
}

export default function ForexTicker() {
  const [liveRates, setLiveRates] = useState<Record<string, number>>(staticRates);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchLiveRates() {
      try {
        const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal: controller.signal });
        if (!res.ok) return;
        const data = await res.json();
        if (data.rates) setLiveRates(data.rates as Record<string, number>);
      } catch {
        // Keep current rates on failure or abort
      }
    }

    fetchLiveRates();
    const interval = setInterval(fetchLiveRates, 300_000); // 5 min — rates don't change fast enough to justify 60s
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, []);

  const items = forexPairs.map((pair) => ({
    ...pair,
    rate: calcRate(pair.from, pair.to, liveRates),
  }));

  // Duplicate for seamless loop
  const doubled = [...items, ...items];

  return (
    // A landmark, so its links are not content outside every region (axe
    // "region"). Not "live": the rates are a daily reference feed.
    <div
      data-forex-ticker=""
      role="region"
      aria-label="Exchange rate ticker"
      className="fixed left-0 right-0 z-50 overflow-hidden border-t border-[var(--color-ticker-border)]"
      style={{
        bottom: 0,
        /* 100px overshoot below viewport covers iOS address bar resize gap */
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 100px)",
        marginBottom: "-100px",
        background: "var(--color-ticker-bg)",
        /* Force GPU layer — prevents iOS reflow flicker */
        transform: "translate3d(0,0,0)",
        contain: "layout style paint",
      }}
    >
      <div className="flex animate-ticker whitespace-nowrap py-1.5 sm:py-2 gap-8 w-max">
        {doubled.map((pair, i) => (
          <Link
            key={`${pair.from}${pair.to}-${i}`}
            href="/exchange-rates"
            className="flex items-center gap-2 hover:opacity-80 transition-opacity shrink-0"
          >
            <span className="text-2sm">{pair.flag}</span>
            <span className="text-xs font-medium text-white/90">
              {pair.from}/{pair.to}
            </span>
            <span className="text-xs text-sky-300 font-mono">
              {pair.rate}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
