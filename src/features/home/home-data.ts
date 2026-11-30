import type { QueryKey } from "@tanstack/react-query";
import { restoredFeedSize } from "@/hooks/use-restored-feed-size";
import { getJobFeed } from "@/lib/api/job-feed-controller";
import { getWorkerFeed } from "@/lib/api/recommendation-controller";

/** The first page of either home feed. */
export const HOME_FEED_LIMIT = 10;

/** Where each home keeps its feed size across a detail round trip. */
export const HOME_FEED_SIZE_KEY = {
  WORKER: "feed:worker-home",
  EMPLOYER: "feed:employer-home",
} as const;

/**
 * The home's feed for an account type, read ahead: what a switch to the
 * person's other account fetches before showing its home, so it opens filled
 * instead of on skeletons. Same keys and sizes as `useJobFeed` and
 * `useWorkerFeed` on the home screens, or the screen would not find it.
 */
export async function loadHomeFeed(
  type: "WORKER" | "EMPLOYER",
): Promise<[QueryKey, unknown]> {
  const { queryKey, queryFn } = homeFeedQuery(type);
  return [queryKey, await queryFn()];
}

/**
 * The home feed's query for an account type — the key and the request the
 * home screen will make. The boot asks for it as soon as the profile is in,
 * rather than once the home has rendered.
 */
export function homeFeedQuery(type: "WORKER" | "EMPLOYER"): {
  queryKey: QueryKey;
  queryFn: () => Promise<unknown>;
} {
  const limit = restoredFeedSize(HOME_FEED_SIZE_KEY[type], HOME_FEED_LIMIT);
  return type === "EMPLOYER"
    ? { queryKey: ["worker-feed", limit], queryFn: () => getWorkerFeed(limit) }
    : {
        queryKey: ["job-feed", limit, null],
        queryFn: () => getJobFeed({ limit, categoryId: null }),
      };
}
