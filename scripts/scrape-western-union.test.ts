/**
 * Western Union catalog parsing (scripts/scrape-western-union.ts): which
 * service and payment method each stored price comes from, the restatement to
 * a total outlay, and the promotion guard. Fixtures copy the shape and figures
 * of real replies (US→INR and CAD→PHP, 2026-12-17/18).
 *
 * Run: npx tsx scripts/scrape-western-union.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCatalog, pricingFlag, priceFrom, SENDERS, type WuGroup } from "./scrape-western-union";

const ctx = (send: number, recv: number, rate: number, flag = "S") =>
  `/WWEB/WUCOM/USA//IND//500/\\EBD/AC//WWEBAC500L0/WEBWEBUS6W-null/USININRAC5N2W:L0:L0/${send.toFixed(2)}/${recv.toFixed(2)}/${flag}/1.00000000/92.25630000/0.5/${rate}/////`;

const US = SENDERS.find((s) => s.cc === "US")!;
const CA = SENDERS.find((s) => s.cc === "CA")!;

const usInr1000: WuGroup[] = [
  {
    service: "000", service_name: "Money In Minutes", fund_out_mnem: "MM",
    pay_groups: [
      { fund_in: "CC", gross_fee: 35.99, fx_rate: 90.9647, pricing_context: ctx(1000, 90965, 90.9647) },
      { fund_in: "AC", gross_fee: 5.99, fx_rate: 90.9647, pricing_context: ctx(1000, 90965, 90.9647) },
      { fund_in: "DC", gross_fee: 5.99, fx_rate: 90.9647, pricing_context: ctx(1000, 90965, 90.9647) },
    ],
  },
  {
    service: "500", service_name: "Direct to Bank", fund_out_mnem: "DB",
    pay_groups: [
      { fund_in: "CC", gross_fee: 30, fx_rate: 90.9647, pricing_context: ctx(1000, 90965, 90.9647) },
      { fund_in: "AC", gross_fee: 0, fx_rate: 91.795, pricing_context: ctx(1000, 91795, 91.795) },
      { fund_in: "DC", gross_fee: 0, fx_rate: 90.9647, pricing_context: ctx(1000, 90965, 90.9647) },
    ],
  },
];

test("US bank deposit is service 500 paid from a bank account (AC), not by card", () => {
  const { bank } = parseCatalog(usInr1000, US, 1000);
  assert.deepEqual(bank, { fundIn: "AC", paymentMethod: "Bank account (ACH)", fee: 0, exchangeRate: 91.795, receiveAmount: 91795 });
});

test("cash pickup is service 000, bank-funded and debit-card prices, restated to a total outlay", () => {
  const { cash } = parseCatalog(usInr1000, US, 1000);
  assert.ok(cash);
  // (1000 − 5.99) × 90.9647: the fee comes out of the outlay, as in every row.
  assert.equal(cash.bank?.receiveAmount, Math.round((1000 - 5.99) * 90.9647 * 100) / 100);
  assert.equal(cash.bank?.fundIn, "AC");
  assert.equal(cash.card?.fundIn, "DC");
  assert.equal(cash.card?.paymentMethod, "Debit card");
});

test("Canada prefers Interac e-Transfer (IR), then online banking (PA)", () => {
  const groups: WuGroup[] = [
    {
      service: "500", fund_out_mnem: "DB",
      pay_groups: [
        { fund_in: "PA", gross_fee: 0.99, fx_rate: 43.77702, pricing_context: ctx(100, 4377, 43.77702) },
        { fund_in: "IR", gross_fee: 0, fx_rate: 43.7992418, pricing_context: ctx(100, 4380, 43.7992418) },
      ],
    },
  ];
  assert.equal(parseCatalog(groups, CA, 100).bank?.fundIn, "IR");
  const noInterac = [{ ...groups[0], pay_groups: groups[0].pay_groups!.filter((p) => p.fund_in !== "IR") }];
  assert.equal(parseCatalog(noInterac, CA, 100).bank?.fundIn, "PA");
});

test("a price with a flag other than S is skipped and counted, never stored", () => {
  const skipped: Record<string, number> = {};
  const promo: WuGroup[] = [{ service: "500", pay_groups: [{ fund_in: "AC", gross_fee: 0, fx_rate: 95, pricing_context: ctx(1000, 95000, 95, "P") }] }];
  assert.equal(parseCatalog(promo, US, 1000, skipped).bank, null);
  assert.deepEqual(skipped, { "flag P": 1 });
  assert.equal(pricingFlag(ctx(1000, 91795, 91.795)), "S");
  assert.equal(pricingFlag(undefined), null);
});

test("unusable prices are dropped: no rate, a fee as large as the send, no bank service", () => {
  assert.equal(priceFrom({ fund_in: "AC", gross_fee: 1, fx_rate: 0, pricing_context: ctx(100, 0, 0) }, 100, "x", {}), null);
  assert.equal(priceFrom({ fund_in: "AC", gross_fee: 100, fx_rate: 10, pricing_context: ctx(100, 1000, 10) }, 100, "x", {}), null);
  const cashOnly: WuGroup[] = [usInr1000[0]];
  const parsed = parseCatalog(cashOnly, US, 1000);
  assert.equal(parsed.bank, null);
  assert.ok(parsed.cash);
});
