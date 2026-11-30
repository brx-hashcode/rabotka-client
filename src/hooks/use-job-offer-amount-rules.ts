import { useQuery } from "@tanstack/react-query";
import { getJobOfferAmountRules } from "@/lib/api/job-offer-controller";

/**
 * The currency the employer's next offer is published in, and its pay bounds
 * already converted into it by the backend. Never blocks the form: the server
 * re-validates, so `data` is simply undefined until it arrives.
 */
export function useJobOfferAmountRules() {
  return useQuery({
    queryKey: ["job-offers", "amount-rules"],
    queryFn: getJobOfferAmountRules,
    staleTime: 30 * 60 * 1000,
  });
}
