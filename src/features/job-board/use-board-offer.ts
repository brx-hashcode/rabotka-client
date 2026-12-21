import { useQuery } from "@tanstack/react-query";

import { jobBoardApi } from "@/lib/api/job-board-controller";

/** One offer and its company, shared by its page and its application form. */
export function useBoardOffer(slug: string, reference: string) {
  return useQuery({
    queryKey: ["job-board-offer", slug, reference],
    queryFn: () => jobBoardApi.offer(slug, reference),
    enabled: !!slug && !!reference,
    // A closed offer answers 404: say so at once, no retries.
    retry: false,
    staleTime: 60_000,
  });
}
