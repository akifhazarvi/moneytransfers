import Link from "@/components/EligibleLink";
import { getGlobalBeatsMidMarket, cryptoRailCorridors, isBitcoinRail } from "@/lib/crypto-rails";
import { CASHOUT_COUNTRIES, cashoutSlugForCurrency } from "@/data/cashout-countries";

/**
 * "Crypto rails vs banks" section for the remittance cost index.
 *
 * A live league table of the corridors where a stablecoin/Bitcoin rail pays
 * more than the official mid-market rate, in parallel-market currencies only
 * (getGlobalBeatsMidMarket says why). Server-rendered (so Google/AI can read
 * it, unlike RemitRoutes' client-only version).
 */
export default function CryptoVsBankIndexSection() {
  // Parallel-market currencies only (getGlobalBeatsMidMarket). A country with a
  // taxed local premium (India) gets its own line in the footnote.
  const premiumCountries = CASHOUT_COUNTRIES.filter((c) => c.premiumNote);
  const beats = getGlobalBeatsMidMarket(1000, 12);
  if (beats.length === 0) return null;

  const totalCorridors = cryptoRailCorridors().length;

  return (
    <section className="py-14 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="max-w-3xl">
          <p className="text-sm font-bold uppercase tracking-widest text-[var(--color-primary)]">
            Crypto rails vs banks
          </p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-on-surface)] tracking-tight text-balance">
            Where the recipient earns a premium
          </h2>
          <p className="mt-3 max-w-[60ch] text-[var(--color-on-surface-variant)]">
            We price stablecoin and Bitcoin rails against banks and fintechs across{" "}
            <strong>{totalCorridors} corridors</strong>, collected every 6 hours. The corridors below pay into
            currencies with a parallel market, where the official mid-market rate is not the rate people actually
            trade at. There the cheapest crypto route <strong>pays more than the official rate</strong>: the
            recipient gets more local currency than a bank converting at that rate would give. This is the number
            traditional comparison sites can&apos;t show, because they don&apos;t measure crypto.
          </p>
        </div>

        <div className="mt-6 overflow-x-auto rounded-2xl ring-1 ring-[var(--color-outline)]/60 max-w-4xl">
          <table className="w-full text-sm min-w-[600px]">
            <thead>
              <tr className="bg-[var(--color-surface-dim)] text-left">
                <th className="px-4 py-3 font-semibold text-[var(--color-on-surface-variant)]">#</th>
                <th className="px-4 py-3 font-semibold text-[var(--color-on-surface-variant)]">Corridor</th>
                <th className="px-4 py-3 font-semibold text-[var(--color-on-surface-variant)]">Best crypto route</th>
                <th className="px-4 py-3 font-semibold text-[var(--color-on-surface-variant)] text-right">Recipient gains</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-outline)]/60">
              {beats.map((r, i) => {
                const cashoutSlug = cashoutSlugForCurrency(r.receiveCurrency);
                const label = `${r.sendCurrency} → ${r.receiveCurrency}`;
                return (
                  <tr key={`${r.sendCurrency}-${r.receiveCurrency}`} className={i === 0 ? "bg-[var(--color-success-surface)]/20" : ""}>
                    <td className="px-4 py-3 tabular-nums text-[var(--color-on-surface-muted)]">{i + 1}</td>
                    <td className="px-4 py-3 font-semibold text-[var(--color-on-surface)]">
                      {cashoutSlug ? (
                        <Link className="hover:text-[var(--color-primary)] transition-colors" href={`/cash-out/${cashoutSlug}`}>
                          {label}
                        </Link>
                      ) : (
                        label
                      )}
                      {isBitcoinRail(r) && (
                        <span className="ml-1.5 text-xs font-bold uppercase tracking-wide bg-[var(--color-warning-surface)] text-[var(--color-warning-dark)] px-1.5 py-0.5 rounded">BTC</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-on-surface-muted)] text-xs">
                      {r.offRamp} · {r.chainName} ({r.token})
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-[var(--color-success-dark)]">
                      +{Math.abs(r.feePercent).toFixed(2)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-xs text-[var(--color-on-surface-muted)] max-w-[60ch]">
          &quot;Recipient gains&quot; is how far the cheapest crypto rail beats the official mid-market rate, in percentage
          points, on a $1,000-equivalent transfer. Computed from live exchange order books and network fees. Crypto
          rails require exchange accounts and carry price/liquidity risk — see each{" "}
          <Link className="underline" href="/cash-out">cash-out guide</Link> for how it works. Not financial advice.
        </p>
        <p className="mt-2 text-xs text-[var(--color-on-surface-muted)] max-w-[60ch]">
          Only currencies with a parallel market are listed. Elsewhere a crypto price above the mid-market rate is
          not a rate we can confirm anyone is paid, so it is not counted as a gain.
          {premiumCountries.map((c) => (
            <span key={c.slug}>
              {" "}In {c.country} it is a local market price, taxed when the crypto is sold; the{" "}
              <Link className="underline" href={`/cash-out/${c.slug}`}>{c.country} cash-out guide</Link> explains it.
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
