/**
 * Cash-pickup prices: what a recipient collects in cash at an agent, for the
 * same total outlay as the ranked bank-deposit row.
 *
 * Western Union only, from its own price catalog (scripts/scrape-western-union.ts,
 * from 2026-12-18), for US and Canadian senders. A labelled extra price, never a
 * row in a ranking: a cash payout and a bank deposit are different products, so
 * comparing one provider's cash price with everyone else's bank deposits would
 * rank unlike things. The file is not named *-quotes.json, so history and
 * leaders never read it either.
 *
 * Shown only at an amount the catalog priced (fees are tiered, so a price is
 * never scaled to another amount), only while it is as fresh as the ranked rows
 * (collectedTooOld), and never for a hidden provider.
 */
import cashRows from "@/data/scraped/western-union-cash-pickup.json";
import { HIDDEN_PROVIDER_SLUGS } from "@/data/providers";
import { collectedTooOld } from "@/lib/unified-quotes";

export interface CashPrice {
  fundIn: string;
  paymentMethod: string;
  fee: number;
  exchangeRate: number;
  /** For a total outlay of sendAmount: (sendAmount − fee) × rate. */
  receiveAmount: number;
}

export interface CashPickup {
  providerSlug: string;
  sendCurrency: string;
  receiveCurrency: string;
  receiveCountry: string;
  sendAmount: number;
  /** Paid from a bank account (US ACH; Canada Interac e-Transfer or online banking). */
  bank: CashPrice | null;
  /** Paid by debit card. */
  card: CashPrice | null;
  dateCollected: string;
}

const ROWS = cashRows as unknown as CashPickup[];

export function cashPickupFor(slug: string, from: string, to: string, amount: number): CashPickup | null {
  if (HIDDEN_PROVIDER_SLUGS.has(slug)) return null;
  const row = ROWS.find(
    (r) => r.providerSlug === slug && r.sendCurrency === from && r.receiveCurrency === to && r.sendAmount === amount,
  );
  if (!row || (!row.bank && !row.card) || collectedTooOld(row.dateCollected)) return null;
  return row;
}

/** Two cash prices closer than this (share of payout) are printed as one. */
const SAME_PRICE = 0.0005;

const money = (symbol: string, n: number) =>
  `${symbol}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * One line for a comparison row: "Cash pickup: ₹91,341.20 paid from a bank
 * account · ₹90,510.36 by debit card". Payouts are for the row's own outlay,
 * fees included, as every figure in the row is.
 */
export function cashPickupLine(cp: CashPickup, receiveSymbol: string): string {
  const { bank, card } = cp;
  if (bank && card && Math.abs(bank.receiveAmount - card.receiveAmount) <= bank.receiveAmount * SAME_PRICE) {
    return `Cash pickup: ${money(receiveSymbol, bank.receiveAmount)} (bank account or debit card)`;
  }
  const parts = [
    bank ? `${money(receiveSymbol, bank.receiveAmount)} paid from a bank account` : null,
    card ? `${money(receiveSymbol, card.receiveAmount)} by debit card` : null,
  ].filter(Boolean);
  return `Cash pickup: ${parts.join(" · ")}`;
}
