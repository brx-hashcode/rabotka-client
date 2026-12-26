import { useCallback, useState } from "react";

import { readDismissed, saveDismissed } from "@/lib/dismissal";

/** Where the dismissal is kept, per browser. */
export const BUSINESS_BANNER_KEY = "rabotka.businessBanner.dismissedAt";

/** The bar's visibility, read before the first render so a dismissed bar never flashes. */
export function useBusinessBanner(): { shown: boolean; dismiss: () => void } {
  const [dismissed, setDismissed] = useState(() => readDismissed(BUSINESS_BANNER_KEY));
  const dismiss = useCallback(() => {
    saveDismissed(BUSINESS_BANNER_KEY);
    setDismissed(true);
  }, []);
  return { shown: !dismissed, dismiss };
}
