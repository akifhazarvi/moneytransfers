"use client";

import { useState } from "react";
import Link from "@/components/EligibleLink";

export interface MeasuredRankingRow {
  href: string;
  name: string;
  regulators: string;
  medianPct: number;
  led: string;
  leadPct: number | null;
}

/** Rows always visible; the rest sit behind the toggle. */
const TOP_ROWS = 5;

/**
 * The /companies measured-ranking table with the long tail collapsed: the top
 * five providers show by default, the rest expand on click. Every row is in
 * the server-rendered HTML regardless of state — collapsed rows are hidden
 * with CSS, not conditionally rendered — so the hub's child links stay in the
 * document for crawlers and the link checks.
 */
export default function MeasuredRankingTable({ rows }: { rows: MeasuredRankingRow[] }) {
  const [expanded, setExpanded] = useState(false);
  const collapsible = rows.length > TOP_ROWS;

  return (
    <>
      <div className="overflow-x-auto rounded-xl border border-[var(--color-outline)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[var(--color-surface-dim)] text-left text-[var(--color-on-surface-variant)]">
              <th scope="col" className="px-4 py-2.5 font-medium">Provider</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Regulated by</th>
              <th scope="col" className="px-4 py-2.5 font-medium text-right">Median rate margin</th>
              <th scope="col" className="px-4 py-2.5 font-medium text-right">Margin on $1,000</th>
              <th scope="col" className="px-4 py-2.5 font-medium text-right">Routes it pays most on</th>
            </tr>
          </thead>
          <tbody id="companies-measured-rows">
            {rows.map((row, i) => (
              <tr
                key={row.href}
                className={`border-t border-[var(--color-outline)]${!expanded && i >= TOP_ROWS ? " hidden" : ""}`}
              >
                <th scope="row" className="px-4 py-2.5 text-left font-normal">
                  <Link href={row.href} hub="/companies" className="text-[var(--color-primary)] hover:underline">{row.name}</Link>
                </th>
                <td className="px-4 py-2.5 text-[var(--color-on-surface-variant)]">{row.regulators}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{`${row.medianPct.toFixed(2)}%`}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{`$${(row.medianPct * 10).toFixed(2)}`}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {row.leadPct === null ? row.led : `${row.led} (${row.leadPct.toFixed(1)}%)`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {collapsible && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls="companies-measured-rows"
            onClick={() => setExpanded((v) => !v)}
            className="w-full border-t border-[var(--color-outline)] bg-[var(--color-surface-dim)] px-4 py-2.5 text-sm font-medium text-[var(--color-primary)] hover:underline"
          >
            {expanded
              ? "Show top 5 only ▲"
              : `Show all ${rows.length} providers ▼`}
          </button>
        )}
      </div>
    </>
  );
}
