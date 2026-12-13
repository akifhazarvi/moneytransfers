/**
 * GET /og/wrapped-2026.png: the share card for /wrapped/2026.
 *
 * A route handler, not an opengraph-image file in the page's segment: that
 * file is served under /en/… and answered with a 301 by the middleware (retired
 * locale prefix), so every social preview took a redirect. A path with a dot
 * skips the middleware, and /og/ is not disallowed in robots.txt.
 */
import { ImageResponse } from "next/og";
import raw from "@/data/research/wrapped-2026.json";

export const runtime = "edge";

const size = { width: 1200, height: 630 };

// The edition's own figures, read from the same JSON the page prints (rule 7).
// The raw file, not @/lib/wrapped: that reader pulls the currency list in too.
const W = raw as {
  year: number;
  scale: { quotesRecorded: number };
  leaders: { ranked: { name: string; sharePct: number }[]; climber: { name: string; firstHalfPct: number; secondHalfPct: number } };
  rotation: { otherThanUsualPct: number };
};
const top = W.leaders.ranked[0];
const c = W.leaders.climber;
const gain = Math.round((c.secondHalfPct - c.firstHalfPct) * 10) / 10;
const quotesM = (W.scale.quotesRecorded / 1_000_000).toFixed(1);

async function loadFont(family: string, weight = 400): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&display=swap`, { headers: { "User-Agent": "Mozilla/5.0" } }).then((r) => r.text());
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    return url ? await fetch(url).then((r) => r.arrayBuffer()) : null;
  } catch {
    return null; // the card still renders in the default face
  }
}

const TILES = [
  { n: `${top.sharePct}%`, l: `of route-days, ${top.name} paid the most`, bg: "#ff2e7e", ink: "#1c0611" },
  { n: `+${gain} pts`, l: `${c.name}, the breakout of the year`, bg: "#c8ff3d", ink: "#0f1405" },
  { n: `${W.rotation.otherThanUsualPct}%`, l: "of days the usual leader was beaten", bg: "#ffbe2e", ink: "#221300" },
];

export async function GET() {
  const [serif, inter, interBold] = await Promise.all([loadFont("Instrument+Serif", 400), loadFont("Inter", 500), loadFont("Inter", 800)]);
  const fonts = [
    serif && { name: "Serif", data: serif, weight: 400 as const, style: "normal" as const },
    inter && { name: "Inter", data: inter, weight: 500 as const, style: "normal" as const },
    interBold && { name: "Inter", data: interBold, weight: 800 as const, style: "normal" as const },
  ].filter(Boolean) as { name: string; data: ArrayBuffer; weight: 400 | 500 | 800; style: "normal" }[];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "radial-gradient(circle at 85% 10%, #5b2bff 0%, rgba(91,43,255,0) 45%), radial-gradient(circle at 10% 95%, #ff2e7e 0%, rgba(255,46,126,0) 40%), #0b0a10",
          padding: "54px 64px",
          fontFamily: "Inter",
          color: "#fff",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 22, letterSpacing: 3, fontWeight: 800, color: "rgba(255,255,255,0.8)" }}>SENDMONEYCOMPARE</div>
          <div style={{ display: "flex", fontSize: 22, color: "rgba(255,255,255,0.7)" }}>{`${quotesM} million quotes`}</div>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", gap: 26 }}>
          <div style={{ display: "flex", fontSize: 196, fontWeight: 800, letterSpacing: -10, lineHeight: 0.9, color: "#c8ff3d" }}>{String(W.year)}</div>
          <div style={{ display: "flex", flexDirection: "column", paddingBottom: 14 }}>
            <div style={{ display: "flex", fontSize: 104, fontFamily: "Serif", lineHeight: 0.9 }}>Wrapped</div>
            <div style={{ display: "flex", fontSize: 28, color: "rgba(255,255,255,0.78)", marginTop: 12 }}>The year in money transfers</div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 18 }}>
          {TILES.map((t) => (
            <div key={t.n} style={{ display: "flex", flexDirection: "column", flex: 1, background: t.bg, color: t.ink, borderRadius: 26, padding: "22px 26px" }}>
              <div style={{ display: "flex", fontSize: 56, fontWeight: 800, letterSpacing: -2, lineHeight: 1 }}>{t.n}</div>
              <div style={{ display: "flex", fontSize: 22, fontWeight: 500, marginTop: 10, lineHeight: 1.2 }}>{t.l}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
