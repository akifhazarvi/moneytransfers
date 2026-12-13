import { Source_Serif_4 } from "next/font/google";

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-source-serif",
  weight: ["400", "700"],
  // The review prose starts below the first screen, so a preload of both
  // faces was reported "preloaded but not used" (UI audit 2026-12-13).
  preload: false,
});

export default function CompaniesLayout({ children }: { children: React.ReactNode }) {
  return <div className={sourceSerif.variable}>{children}</div>;
}
