"use client";

import { useRef, useState } from "react";
import Link from "@/components/EligibleLink";
import { trackToolUsed, trackToolCTA } from "@/lib/analytics";

/**
 * SWIFT/BIC code checker (2026-12-07). Bing: "swift code checker" ~1,100
 * searches a week across its markets and "iban checker" ~9,700, and /swift-codes
 * only listed codes by country, so it never matched the first.
 *
 * Two steps. The structure (ISO 9362: 4-letter bank code, ISO 3166 country,
 * 2-character location, optional 3-character branch) is checked here, in the
 * browser. A well-formed code is then looked up in our own directory through
 * /api/swift-lookup, which reads the scraped file the country pages print. The
 * directory is not SWIFT's register: "not listed" is never "not a real code",
 * and the copy says so. No directory data is bundled into this component
 * (route-map bundle leak, 2026-09-18).
 */

export interface SwiftCheckerCountry {
  /** ISO 3166 alpha-2, letters 5–6 of the code */
  code: string;
  name: string;
  /** The country's SWIFT page, when it renders */
  pageHref: string | null;
}

/**
 * ISO 3166-1 alpha-2 codes in current use, plus XK (Kosovo), which SWIFT
 * assigns. Generated from ICU's region list minus its non-country and retired
 * codes (EU, UN, ZZ, AN, CS, SU, YU, …).
 */
const ISO_COUNTRIES = new Set(
  (
    "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
    "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
    "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
    "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT " +
    "MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
    "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG " +
    "UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW"
  ).split(" "),
);

interface Parts {
  bank: string;
  country: string;
  location: string;
  branch: string;
}

type Outcome =
  | { kind: "empty" }
  | { kind: "malformed" }
  | { kind: "wrong-length"; got: number }
  | { kind: "unknown-country"; code: string }
  | { kind: "valid"; code: string; parts: Parts };

interface Lookup {
  listed: "exact" | "bank" | "none";
  country: { name: string; slug: string } | null;
  bank: { name: string; city: string; branchCode: string | null; headOffice: boolean | null; address: string | null } | null;
  codesForBank: number;
}

function check(raw: string): Outcome {
  const code = raw.replace(/[\s-]/g, "").toUpperCase();
  if (!code) return { kind: "empty" };
  if (!/^[A-Z0-9]+$/.test(code)) return { kind: "malformed" };
  if (code.length !== 8 && code.length !== 11) return { kind: "wrong-length", got: code.length };
  if (!/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(code)) return { kind: "malformed" };
  const country = code.slice(4, 6);
  if (!ISO_COUNTRIES.has(country)) return { kind: "unknown-country", code: country };
  return {
    kind: "valid",
    code,
    parts: { bank: code.slice(0, 4), country, location: code.slice(6, 8), branch: code.length === 11 ? code.slice(8) : "" },
  };
}

/** City and address come from the registry in capitals; show them as names. */
function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s,.(/-])([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase());
}

export default function SwiftChecker({
  countries,
  source,
  placeholder,
}: {
  countries: SwiftCheckerCountry[];
  source: string;
  /** Example codes read from the directory by the page (rule 8: never typed) */
  placeholder: string;
}) {
  const [value, setValue] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [lookup, setLookup] = useState<{ code: string; result: Lookup | "loading" | "error" } | null>(null);
  const lastReported = useRef("");
  const outcome = check(value);
  const shown = submitted ? outcome : { kind: "empty" as const };
  const pageFor = (iso: string) => countries.find((c) => c.code === iso) ?? null;

  const report = () => {
    setSubmitted(true);
    if (outcome.kind === "empty") return;
    const key = outcome.kind === "valid" ? outcome.code : `${outcome.kind}:${value}`;
    if (lastReported.current === key) return;
    lastReported.current = key;
    if (outcome.kind !== "valid") {
      trackToolUsed("swift-checker", {
        outcome: outcome.kind,
        country: outcome.kind === "unknown-country" ? outcome.code : "",
        source,
      });
      return;
    }
    const code = outcome.code;
    setLookup({ code, result: "loading" });
    fetch(`/api/swift-lookup?code=${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Lookup>) : Promise.reject(new Error(String(r.status)))))
      .then((result) => {
        setLookup((cur) => (cur?.code === code ? { code, result } : cur));
        trackToolUsed("swift-checker", { outcome: `valid-${result.listed}`, country: outcome.parts.country, source });
      })
      .catch(() => {
        setLookup((cur) => (cur?.code === code ? { code, result: "error" } : cur));
        trackToolUsed("swift-checker", { outcome: "valid-lookup-failed", country: outcome.parts.country, source });
      });
  };

  const result = shown.kind === "valid" && lookup?.code === shown.code ? lookup.result : null;
  const page = shown.kind === "valid" ? pageFor(shown.parts.country) : null;

  return (
    <section
      id="swift-checker"
      aria-label="SWIFT code checker"
      className="bg-[var(--color-surface)] border border-[var(--color-outline)] rounded-2xl p-5 sm:p-6 shadow-sm scroll-mt-24 text-left"
    >
      <p className="text-base font-medium text-[var(--color-on-surface)]">SWIFT code checker</p>
      <p className="text-2sm text-[var(--color-on-surface-variant)] mt-1">
        Paste a SWIFT or BIC code from your payment details. We check its format against the ISO 9362 standard, then look
        for the bank in our directory.
      </p>
      <form
        className="mt-4 flex flex-col sm:flex-row gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          report();
        }}
      >
        <label htmlFor="swift-checker-input" className="sr-only">
          SWIFT or BIC code
        </label>
        <input
          id="swift-checker-input"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSubmitted(false);
          }}
          onBlur={() => value.trim() && report()}
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          placeholder={placeholder}
          className="flex-1 min-w-0 rounded-full border border-[var(--color-outline)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-mono text-[var(--color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
        />
        <button
          type="submit"
          className="min-h-12 rounded-full bg-[var(--color-cta)] px-5 py-2.5 text-sm font-medium text-[var(--color-cta-text)] hover:bg-[var(--color-cta-hover)]"
        >
          Check code
        </button>
      </form>

      <div aria-live="polite" className="mt-4 text-sm">
        {shown.kind === "malformed" && (
          <p className="text-[var(--color-danger)]">
            A SWIFT code is letters and digits only: six letters (bank, then country), two letters or digits for the
            location, and an optional three for the branch.
          </p>
        )}
        {shown.kind === "wrong-length" && (
          <p className="text-[var(--color-danger)]">
            SWIFT codes have 8 or 11 characters; this one has {shown.got}. Check for a missing or extra character.
          </p>
        )}
        {shown.kind === "unknown-country" && (
          <p className="text-[var(--color-danger)]">
            Letters 5 and 6 are the country, and “{shown.code}” is not an ISO country code. One of them is
            probably mistyped.
          </p>
        )}
        {shown.kind === "valid" && (
          <div className="space-y-2">
            <p className="text-[var(--color-success-dark)] font-medium">
              Valid SWIFT/BIC format ({shown.code.length} characters).
            </p>
            <p className="font-mono text-2sm text-[var(--color-on-surface)]">
              {`Bank ${shown.parts.bank} · Country ${shown.parts.country}${page ? ` (${page.name})` : ""} · Location ${shown.parts.location} · ${shown.parts.branch ? `Branch ${shown.parts.branch}` : "No branch suffix (primary office)"}`}
            </p>
            {result === "loading" && <p className="text-2sm text-[var(--color-on-surface-variant)]">Looking it up in our directory…</p>}
            {result === "error" && (
              <p className="text-2sm text-[var(--color-on-surface-variant)]">The directory lookup did not answer. The format check above still stands.</p>
            )}
            {result && typeof result === "object" && result.listed === "exact" && result.bank && (
              <p className="text-2sm text-[var(--color-on-surface)]">
                {`In our directory: ${result.bank.name}, ${titleCase(result.bank.city)}${result.bank.headOffice ? " (head office)" : ""}.`}
                {result.bank.address ? ` ${titleCase(result.bank.address)}.` : ""}
              </p>
            )}
            {result && typeof result === "object" && result.listed === "bank" && result.bank && (
              <p className="text-2sm text-[var(--color-on-surface)]">
                {`We list ${result.codesForBank === 1 ? "one code" : `${result.codesForBank} codes`} for ${result.bank.name}, but not this ${shown.parts.branch ? "branch" : "primary-office"} code. Confirm it with the recipient's bank.`}
              </p>
            )}
            {result && typeof result === "object" && result.listed === "none" && (
              <p className="text-2sm text-[var(--color-on-surface)]">
                {result.country
                  ? `This code is not in our ${result.country.name} directory. That does not make it wrong: confirm it with the recipient's bank.`
                  : "We do not keep a directory for this country, so we cannot name the bank. Confirm the code with the recipient's bank."}
              </p>
            )}
            <p className="text-2sm text-[var(--color-on-surface-variant)]">
              A well-formed code can still belong to a different bank, and a payment sent with it comes back less the
              banks’ charges. Match the bank name with the recipient before a large transfer.
            </p>
            {page?.pageHref && (
              <div className="pt-1">
                <Link
                  href={page.pageHref}
                  hub="/swift-codes"
                  onClick={() => trackToolCTA("swift-checker", { country: page.code, source })}
                  className="text-2sm font-medium text-[var(--color-primary)] hover:underline"
                  unlinked="hide"
                >
                  {`${page.name} SWIFT codes by bank →`}
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
