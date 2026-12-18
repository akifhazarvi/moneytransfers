import { getCryptoRails, type CryptoRail } from "@/lib/crypto-rails";
import { cashoutSlugForCurrency, getCashoutCountry } from "@/data/cashout-countries";
import { PARALLEL_RATE_CURRENCIES } from "@/lib/quote-integrity";

export interface CryptoRailSectionData {
  from: string;
  to: string;
  amount: number;
  rails: CryptoRail[];
  cashout: { slug: string; country: string } | null;
  /** Set where a price above mid-market is a taxed local premium (India), not a rebate. */
  premiumNote: string | null;
  /** Either currency has a parallel market: beating the official mid is real there (crypto-rail-label.ts). */
  parallelMarket: boolean;
}

// Import this lookup only on the server. Client views import its type only.
export function getCryptoRailSectionData(from: string, to: string, amount: number): CryptoRailSectionData {
  const slug = cashoutSlugForCurrency(to);
  const country = slug ? getCashoutCountry(slug) : undefined;
  return {
    from, to, amount,
    rails: getCryptoRails(from, to, amount).slice(0, 5),
    cashout: country ? { slug: country.slug, country: country.country } : null,
    // Its own words, not the cash-out page's premiumNote: the same sentence on
    // both raised /cash-out/india 2.8 and /send-money/send-money-to-india 1.4
    // points of shared text (rule 3, measured 2026-12-18).
    premiumNote: country?.premiumNote
      ? `Crypto trades at a premium on exchanges in ${country.country}, which is why these routes price above mid-market. The sale is taxed there, so read them as before-tax figures, not a better exchange rate.`
      : null,
    parallelMarket: PARALLEL_RATE_CURRENCIES.has(from) || PARALLEL_RATE_CURRENCIES.has(to),
  };
}
