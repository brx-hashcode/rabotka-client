import { useEffect, useRef } from "react";
import { useLocation } from "react-router";
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { switchProfile } from "@/lib/api/auth-controller";
import { disablePush } from "@/lib/push";
import {
  announceAccountSwitch,
  enterAccount,
  listenForAccountSwitch,
  remountAccountScope,
  type ReadAhead,
} from "@/lib/account-switch";
import { loadHomeFeed } from "@/features/home/home-data";
import { Home, Profile } from "@/app/routes/landing-routes";

/**
 * Where the other account opens: its profile when the switch is made from
 * the profile (as on Instagram, the person stays where they were — both
 * accounts have one), its home from anywhere else.
 */
type Landing = "/home" | "/profile";
const landingFrom = (pathname: string): Landing =>
  pathname === "/profile" ? "/profile" : "/home";

/** The landing screen's code: loaded on demand, so fetched while the switch runs. */
const loadLandingCode = (landing: Landing) =>
  (landing === "/profile" ? Profile : Home).preload();

/**
 * The new account's home feed, when nothing of it is kept: fetched before the
 * home is shown, so it opens filled rather than on skeletons.
 */
const readHome: ReadAhead = async (type, cached) => {
  const [key, data] = await loadHomeFeed(type);
  return cached(key) ? [] : [[key, data]];
};

/** The account switched to, as the profile in hand lists it (when it does). */
function linkedAccount(queryClient: QueryClient, profileId: string) {
  const me = queryClient.getQueryData<{
    linkedAccounts?: { id: string; profileType: "WORKER" | "EMPLOYER" }[];
  }>(["profile", "me"]);
  return me?.linkedAccounts?.find((a) => a.id === profileId);
}
import { useToast } from "@/hooks/use-toast";

/**
 * Switches to the person's other account on the same number (worker ⇄
 * employer), without reloading the page and with one wait only — the button
 * tapped spins while the session moves, the landing screen's code (and the
 * home's feed) are read ahead, and the account being left keeps its data for
 * the way back. Then the app cross-fades to the new account — on its profile
 * when the switch was made from the profile, else on its home — already
 * filled (see lib/account-switch). Other open tabs follow the same way.
 */
export function useSwitchAccount() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const from = useRef(pathname);
  from.current = pathname;
  return useMutation({
    mutationKey: ["switch-account"],
    mutationFn: async (profileId: string) => {
      const landing = landingFrom(from.current);
      const landingCode = loadLandingCode(landing).catch(() => undefined);
      const target = linkedAccount(queryClient, profileId);
      await disablePush().catch(() => undefined);
      // Nothing of the old session may land after it ended: a request still
      // in flight would come back « signed out » and log the person out.
      await queryClient.cancelQueries();
      await switchProfile(profileId);
      try {
        const me = await enterAccount(
          queryClient,
          landing === "/home" ? readHome : undefined,
          target,
        );
        await landingCode;
        return { profileId: me.id, landing };
      } catch {
        // The session already moved but the new profile could not be read:
        // the reload is the safe way to land on it.
        window.location.assign("/home");
        return new Promise<never>(() => undefined);
      }
    },
    onSuccess: ({ profileId, landing }) => {
      announceAccountSwitch(profileId);
      remountAccountScope(landing);
    },
    onError: () => {
      toast({
        variant: "destructive",
        description: "Impossible de changer de compte. Réessayez.",
      });
    },
  });
}

/**
 * Follows a switch made in another tab of this browser: the session cookie is
 * shared, so this tab is now on the other account too. Mounted once, at the
 * top of the app.
 */
export function useFollowAccountSwitch() {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const from = useRef(pathname);
  from.current = pathname;
  useEffect(
    () =>
      listenForAccountSwitch(() => {
        const landing = landingFrom(from.current);
        Promise.all([
          enterAccount(queryClient, landing === "/home" ? readHome : undefined),
          loadLandingCode(landing),
        ])
          .then(() => remountAccountScope(landing))
          .catch(() => window.location.assign("/home"));
      }),
    [queryClient],
  );
}
