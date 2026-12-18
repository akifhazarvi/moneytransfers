"use client";

import { useSyncExternalStore } from "react";
import { FEE_FREE_ATTR } from "@/lib/fee-free-mark";

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: [FEE_FREE_ATTR] });
  return () => observer.disconnect();
}

/**
 * True while the page shows `provider`'s quote with no transfer fee (an
 * element carries feeFreeMark()). Re-read whenever the page changes, so it
 * follows /send-money as results load and the reader changes the route.
 */
export function useFeeFreeOnPage(provider: string | undefined): boolean {
  return useSyncExternalStore(
    subscribe,
    () => !!provider && document.querySelector(`[${FEE_FREE_ATTR}="${CSS.escape(provider)}"]`) !== null,
    () => false,
  );
}
