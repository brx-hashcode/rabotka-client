import { flushSync } from "react-dom";
import {
  hydrate,
  type DehydratedState,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

import { getMeRaw } from "@/lib/api/profile-controller";
import {
  forgetRestoredAt,
  loadAccountCache,
  saveAccountCache,
  saveQueryCacheNow,
} from "@/lib/offline-cache";
import { resetPushSync } from "@/lib/push";

/**
 * Worker ⇄ employer on the same number, without reloading the page.
 *
 * A reload used to do the job: everything of the previous account gone, the
 * new one started from nothing (splash, then a loader on every screen), and
 * switching back started from nothing again. Now the JavaScript stays, the
 * data of the account being left is kept (see offline-cache), and the app
 * is remounted on the other one — every screen, effect and socket starts
 * over as the new account, opening on its last data while it refreshes.
 */

// ── The app's account scope: bumped to remount everything under it ───────

/**
 * `epoch` keys the app: bumping it remounts everything. `landing` is where
 * the new account opens; until the router is there, nothing is mounted —
 * otherwise the screen the switch was made from (say « Ajouter un compte »)
 * would mount again as the new account before the navigation lands, and
 * act on it.
 */
type AccountScope = { epoch: number; landing: string | null };

let scope: AccountScope = { epoch: 0, landing: null };
const listeners = new Set<() => void>();

function publish(next: AccountScope): void {
  scope = next;
  for (const listener of listeners) listener();
}

export function subscribeAccountEpoch(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function accountScope(): AccountScope {
  return scope;
}

export function accountEpoch(): number {
  return scope.epoch;
}

/** Resolves the switch's transition once the new account's home is there. */
let arrived: (() => void) | null = null;
/** A transition never holds the screen longer than this, landed or not. */
const LANDING_CEILING_MS = 1500;

function prefersReducedMotion(): boolean {
  return (
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type WithViewTransition = Document & {
  startViewTransition?: (update: () => Promise<void>) => unknown;
};

/**
 * Remounts the app on the account now in the cache, opening on `landing` —
 * as a cross-fade, not a cut: the screen the switch was made from stays until
 * the new home has rendered, then fades into it (View Transitions; a short
 * fade-in where the browser has none; nothing under « reduce motion »).
 */
export function remountAccountScope(landing = "/home"): void {
  const swap = () =>
    new Promise<void>((resolve) => {
      const done = () => {
        arrived = null;
        resolve();
      };
      arrived = done;
      setTimeout(done, LANDING_CEILING_MS);
      flushSync(() => publish({ epoch: scope.epoch + 1, landing }));
    });

  const doc = typeof document === "undefined" ? null : (document as WithViewTransition);
  if (!doc || prefersReducedMotion()) {
    void swap();
  } else if (doc.startViewTransition) {
    doc.startViewTransition(swap);
  } else {
    void swap().then(() =>
      doc.getElementById("root")?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 220,
        easing: "ease-out",
      }),
    );
  }
}

/** The router reached the landing page: the app may follow the person again. */
export function landedOnAccount(): void {
  if (scope.landing) publish({ ...scope, landing: null });
  // Not requestAnimationFrame: the browser holds frames back while a view
  // transition waits for its update, so it would only fire at the ceiling.
  // The transition captures the new screen itself once released.
  const done = arrived;
  if (done) setTimeout(done, 0);
}

// ── The cache ────────────────────────────────────────────────────────────

type Me = { id: string; profileType: "WORKER" | "EMPLOYER" };

/** Data read ahead for the new account, as [queryKey, data]. */
export type ReadAhead = (
  type: Me["profileType"],
  cached: (key: QueryKey) => boolean,
) => Promise<readonly (readonly [QueryKey, unknown])[]>;

type Fresh = readonly (readonly [QueryKey, unknown])[];

/** How long a switch waits for what it reads ahead before showing anyway. */
export const READ_AHEAD_CEILING_MS = 1500;

function cachedIn(saved: DehydratedState | null) {
  return (key: QueryKey) =>
    !!saved?.queries.some((q) => JSON.stringify(q.queryKey) === JSON.stringify(key));
}

/**
 * Puts the account the session is now on into the query cache, in one step.
 *
 * Everything is read FIRST, outside the cache — the new profile, and what
 * `readAhead` fetches for its home when nothing of it is kept — so the screen
 * the switch was made from never redraws with the other account's data. When
 * the caller knows which account it switched to (`target`), the home is read
 * at the same time as the profile rather than after it. Then the account
 * being left is kept, the new one's last data comes back (shown at once,
 * re-read behind it) and the fresh reads go on top.
 *
 * Call after the server switched the session (or another tab did). Throws if
 * the new profile cannot be read; the caller then reloads the page.
 */
export async function enterAccount(
  client: QueryClient,
  readAhead?: ReadAhead,
  target?: Me,
): Promise<Me> {
  const ceiling = new Promise<Fresh>((resolve) =>
    setTimeout(() => resolve([]), READ_AHEAD_CEILING_MS),
  );
  const ahead = (type: Me["profileType"], saved: DehydratedState | null) =>
    readAhead ? readAhead(type, cachedIn(saved)).catch((): Fresh => []) : Promise.resolve<Fresh>([]);

  const early = target
    ? loadAccountCache(target.id).then((saved) => ({
        saved,
        fresh: ahead(target.profileType, saved),
      }))
    : null;
  const me = (await getMeRaw()) as Me;

  let saved: DehydratedState | null;
  let reading: Promise<Fresh>;
  if (early && target?.id === me.id) {
    ({ saved, fresh: reading } = await early);
  } else {
    saved = await loadAccountCache(me.id);
    reading = ahead(me.profileType, saved);
  }
  const fresh = await Promise.race([reading, ceiling]);

  await client.cancelQueries();
  saveAccountCache(client);
  client.clear();
  if (saved) hydrate(client, saved);
  client.setQueryData(["profile", "me"], me);
  for (const [key, data] of fresh) client.setQueryData(key, data);
  const justRead = [["profile", "me"], ...fresh.map(([key]) => key)].map((k) =>
    JSON.stringify(k),
  );
  // The kept data is shown at once and re-read as soon as a screen uses it;
  // what was just read is not asked for twice.
  void client.invalidateQueries({
    predicate: (q) => !justRead.includes(JSON.stringify(q.queryKey)),
    refetchType: "none",
  });
  // Stored now: a reload must open on this account, not the one just left.
  saveQueryCacheNow(client);

  resetPushSync();
  forgetRestoredAt();
  return me;
}

// ── Other tabs ───────────────────────────────────────────────────────────

/** This tab, so it ignores its own announcements. */
const TAB_ID =
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : String(Math.random());
const CHANNEL = "rabotka-account";

type SwitchMessage = { tab: string; profileId: string };

/** Tells this browser's other tabs that the session is on another account. */
export function announceAccountSwitch(profileId: string): void {
  try {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage({ tab: TAB_ID, profileId } satisfies SwitchMessage);
    channel.close();
  } catch {
    // No BroadcastChannel: other tabs catch up on their next request.
  }
}

/** Calls `onSwitch` when ANOTHER tab switched account. Returns the cleanup. */
export function listenForAccountSwitch(onSwitch: () => void): () => void {
  let channel: BroadcastChannel;
  try {
    channel = new BroadcastChannel(CHANNEL);
  } catch {
    return () => undefined;
  }
  channel.onmessage = (event: MessageEvent<SwitchMessage>) => {
    // A BroadcastChannel also reaches the other channels of the same tab:
    // the tab that switched must not follow itself (it used to load /home
    // a second time on top of its own switch).
    if (event.data?.tab !== TAB_ID) onSwitch();
  };
  return () => channel.close();
}
