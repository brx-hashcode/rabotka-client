import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getLocalPrices } from "@/lib/api/payment-controller";
import { formatMoney } from "@/lib/money";
import { useProfileMe } from "./use-profile-me";

/**
 * Rabotka's prices (set in XAF) as the signed-in profile sees and pays them:
 * in its country's currency (dollars in the DRC), FCFA in the CFA zone. The
 * backend converts and rounds them exactly as checkout charges; nothing is
 * computed here. Pass every XAF price the screen shows.
 */
export function useDisplayCurrency(xafs: readonly number[]): {
  /** The currency those prices are in; null until the backend answers. */
  currency: string | null;
  /** A price from `xafs`, said in that currency; « … » until it is known. */
  price: (xaf: number) => string;
} {
  const me = useProfileMe();
  // Without a country, "XX": the backend answers FCFA prices as set.
  const country = me.data?.countryCode || "XX";
  const amounts = [
    ...new Set(xafs.filter((x) => Number.isFinite(x) && x >= 0)),
  ].sort((a, b) => a - b);
  const local = useQuery({
    queryKey: ["local-prices", country, amounts],
    queryFn: () => getLocalPrices(country, amounts),
    enabled: !me.isPending && amounts.length > 0,
    staleTime: 30 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
  const byXaf = new Map(local.data?.prices.map((p) => [p.xaf, p.amount]));
  return {
    currency: local.data?.currency ?? null,
    price: (xaf) => {
      const amount = byXaf.get(xaf);
      return amount === undefined || !local.data
        ? "…"
        : formatMoney(amount, local.data.currency);
    },
  };
}

export { formatMoney };
