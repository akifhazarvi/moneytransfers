"use client";

import { useState } from "react";
import { trackWrappedShare } from "@/lib/analytics";

/**
 * One button per Wrapped finding: the phone's share sheet where there is one,
 * else the finding's sentence and its link copied to the clipboard. `text` is
 * the quotable headline (src/lib/wrapped.ts), so what is shared is the same
 * sentence the page prints, with a link back to the card it came from.
 */
export default function WrappedShare({
  anchor,
  text,
  label = "Share",
  mode = "share",
}: {
  anchor: string;
  text: string;
  label?: string;
  /** "copy" copies the sentence alone (the headlines list) and never opens a sheet. */
  mode?: "share" | "copy";
}) {
  const [done, setDone] = useState(false);

  async function onClick() {
    const url = `${window.location.origin}${window.location.pathname}#${anchor}`;
    try {
      if (mode === "share" && typeof navigator.share === "function") {
        await navigator.share({ text, url });
        trackWrappedShare(anchor, "share");
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      trackWrappedShare(anchor, "copy");
      setDone(true);
      window.setTimeout(() => setDone(false), 2000);
    } catch {
      // Share sheet dismissed, or clipboard refused: nothing to report.
    }
  }

  return (
    <button type="button" onClick={onClick} className="wr-share" aria-live="polite">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {mode === "copy" ? (
          <>
            <rect x="9" y="9" width="12" height="12" rx="2" />
            <path d="M5 15V5a2 2 0 0 1 2-2h10" />
          </>
        ) : (
          <>
            <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
            <path d="M16 6l-4-4-4 4" />
            <path d="M12 2v14" />
          </>
        )}
      </svg>
      <span>{done ? "Copied" : label}</span>
    </button>
  );
}
