/**
 * Cash-pickup prices as a comparison row prints them. Client-safe: no data
 * imports, so ProviderCard (a client component) can use it without pulling a
 * scraped dataset into its bundle. The prices come from src/lib/cash-pickup.ts
 * (server), through /api/quotes on /send-money.
 */
export interface CashPrice {
  fundIn: string;
  paymentMethod: string;
  fee: number;
  exchangeRate: number;
  /** For a total outlay of the row's send amount: (amount − fee) × rate. */
  receiveAmount: number;
}

export interface CashPickupPrices {
  /** Paid from a bank account (US ACH; Canada Interac e-Transfer or online banking). */
  bank: CashPrice | null;
  /** Paid by debit card. */
  card: CashPrice | null;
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
export function cashPickupLine(cp: CashPickupPrices, receiveSymbol: string): string {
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
