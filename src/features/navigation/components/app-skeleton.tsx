import { useLocation } from "react-router";

import { SkeletonScreen } from "@/components/common/startup-screen";
import { EMPLOYER_TABS, WORKER_TABS } from "../config/tabs";

/** Every tab screen, worker's and employer's: they keep the bottom bar. */
const TAB_PATHS = new Set([...WORKER_TABS, ...EMPLOYER_TABS].map((t) => t.to));

/**
 * The shape of the signed-in screen being opened — Accueil's lime header and
 * tiles, Profil's identity card and rows, or a list — while it loads, instead
 * of a spinner. The same drawing as the page's first paint (index.html), so
 * nothing but the content arriving shows.
 */
export function AppSkeleton() {
  const { pathname } = useLocation();
  return <SkeletonScreen path={pathname} withNav={TAB_PATHS.has(pathname)} />;
}
