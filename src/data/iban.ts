// Auto-generated from scraped data (npm run scrape && npm run generate-data)
// Source: https://www.iban.com/structure

export interface IbanStructure {
  country: string;
  code: string;
  sepa: boolean;
  length: number;
  accountCheck: boolean;
  branchCode: boolean;
  ibanExample: string;
}

import rawData from "./scraped/iban-structures.json";

// Normalised at read time: the source prints Yemen's code as "Ye" (the
// /iban table showed it, and the checker, keyed by code, called a valid YE
// IBAN an unknown country) and two names in registry form (UI audit
// 2026-12-13). The scraped file is rewritten by the scraper, so fix it here.
const DISPLAY_NAMES: Record<string, string> = {
  VA: "Vatican City",
  VG: "British Virgin Islands",
};

export const ibanStructures: IbanStructure[] = (rawData as IbanStructure[]).map((s) => {
  const code = s.code.toUpperCase();
  return { ...s, code, country: DISPLAY_NAMES[code] ?? s.country };
});

export function getIbanStructure(countryCode: string): IbanStructure | undefined {
  return ibanStructures.find(
    (s) => s.code.toUpperCase() === countryCode.toUpperCase()
  );
}

export function getSepaCountries(): IbanStructure[] {
  return ibanStructures.filter((s) => s.sepa);
}

export function getNonSepaCountries(): IbanStructure[] {
  return ibanStructures.filter((s) => !s.sepa);
}

/** Basic IBAN length validation for a given country */
export function validateIbanLength(iban: string): boolean {
  const code = iban.substring(0, 2).toUpperCase();
  const structure = getIbanStructure(code);
  if (!structure) return false;
  return iban.replace(/\s/g, "").length === structure.length;
}
