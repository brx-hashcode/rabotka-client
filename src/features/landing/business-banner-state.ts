import { useCallback, useState } from "react";

/** Where the dismissal is kept, per browser. */
export const BUSINESS_BANNER_KEY = "rabotka.businessBanner.dismissedAt";
/** Hidden this long after « × », then offered again. */
export const BUSINESS_BANNER_HIDDEN_MS = 30 * 24 * 60 * 60 * 1000;

/** Whether a dismissal stored at `storedAt` (ms, as a string) still holds at `now`. */
export function isBannerDismissed(storedAt: string | null, now: number): boolean {
  if (!storedAt) return false;
  const at = Number(storedAt);
  if (!Number.isFinite(at) || at <= 0) return false;
  return now - at < BUSINESS_BANNER_HIDDEN_MS;
}

function readDismissed(): boolean {
  try {
    return isBannerDismissed(globalThis.localStorage?.getItem(BUSINESS_BANNER_KEY) ?? null, Date.now());
  } catch {
    // Storage refused (private mode): shown, and « × » hides it for the visit.
    return false;
  }
}

/** The bar's visibility, read before the first render so a dismissed bar never flashes. */
export function useBusinessBanner(): { shown: boolean; dismiss: () => void } {
  const [dismissed, setDismissed] = useState(readDismissed);
  const dismiss = useCallback(() => {
    try {
      globalThis.localStorage?.setItem(BUSINESS_BANNER_KEY, String(Date.now()));
    } catch {
      // Not kept: hidden for this visit only.
    }
    setDismissed(true);
  }, []);
  return { shown: !dismissed, dismiss };
}
