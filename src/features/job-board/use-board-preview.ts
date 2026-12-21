import { useQuery } from "@tanstack/react-query";

import { jobBoardApi } from "@/lib/api/job-board-controller";

const PREVIEW = 3;

/**
 * The job board as the home page shows it: its newest offers and how many
 * are open. One small request, shared by the hero's line and the « Offres
 * d'emploi récentes » section. Nothing is shown when it fails or is empty:
 * the home page never waits on the board.
 */
export function useBoardPreview() {
  const query = useQuery({
    queryKey: ["job-board-preview"],
    queryFn: () => jobBoardApi.list({}, null, PREVIEW),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const data = query.data;
  return {
    offers: data?.items ?? [],
    total: data ? data.facets.contracts.reduce((n, c) => n + c.count, 0) : 0,
  };
}
