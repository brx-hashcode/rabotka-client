import { useQuery } from "@tanstack/react-query";
import { getMeRaw } from "@/lib/api/profile-controller";
import { isUnauthorized } from "@/lib/api/errors";

/**
 * The signed-in profile — and, because nothing else answers the question, the
 * app's session check.
 *
 * `getMeRaw` rather than `getMe` so the 401 survives: the global default is
 * `retry: false`, which used to make *any* failure look like a logout. Most of
 * this app runs inside WhatsApp's WebView on a mobile connection, where a single
 * dropped request is routine — and it was bouncing people to /login.
 *
 * A genuine 401 still resolves immediately, with no retries and no delay, so
 * signed-out visitors reach the login form as fast as they did before.
 */
/** The signed-in profile's query, shared with the boot's early request. */
export const PROFILE_ME_KEY = ["profile", "me"] as const;

export function useProfileMe() {
  return useQuery({
    queryKey: PROFILE_ME_KEY,
    queryFn: getMeRaw,
    retry: (failureCount, error) =>
      !isUnauthorized(error) && failureCount < 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 4000),
    // Fresher than the app's 5-minute default, and re-read when the person
    // comes back to the app: the verification status changes on someone
    // else's action (an admin approves or refuses), and the gates, the
    // notices and the profile all read it from here. A refusal read on
    // WhatsApp must not meet « En attente » back in the app.
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });
}
