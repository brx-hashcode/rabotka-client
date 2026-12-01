import { lazyWithPreload } from "@/lib/lazy-with-preload";

/**
 * The screens loaded ahead of their route: the ones a switch of account lands
 * on (the home, or the profile when the switch was made from it), and what
 * the most-opened pages need at boot (the signed-in frame, the landing page).
 * Lazy like every route, but preloadable, so their code is already on its way
 * — or there — when the route renders, and its loader never shows. Their own
 * module so the switch and the boot can reach them without the route table.
 */
export const Home = lazyWithPreload(() => import("@/pages/home"));
export const Profile = lazyWithPreload(() => import("@/pages/profile"));

/*
 * The signed-in frame — bottom bar, sockets (notifications, jobs, messages),
 * the account switcher's sheet — loaded with the first signed-in screen, in
 * parallel with its code and behind the same skeleton, rather than by every
 * visitor of the landing page.
 */
export const AppShell = lazyWithPreload(() =>
  import("@/features/navigation/layouts/app-shell").then((m) => ({ default: m.AppShell })),
);

export const LandingLayout = lazyWithPreload(() =>
  import("@/features/landing/layouts").then((m) => ({ default: m.LandingLayout })),
);
export const Index = lazyWithPreload(() => import("@/pages/Index"));

/**
 * Starts loading, at boot, the code of the page being opened — while the
 * stored data is restored, instead of after the first render discovers it.
 */
export function preloadForPath(pathname: string): void {
  const load = (...screens: { preload: () => Promise<void> }[]) => {
    for (const s of screens) void s.preload().catch(() => undefined);
  };
  if (pathname === "/") return load(LandingLayout, Index);
  if (!globalThis.window?.rabotkaIsSignedInPath?.(pathname)) return;
  load(AppShell);
  if (pathname === "/home") load(Home);
  else if (pathname === "/profile") load(Profile);
}
