import { lazy } from "react";
import { Navigate, useLocation } from "react-router";

import { englishAppUrl } from "@/lib/legacy-paths";

// Lazy: its illustration's animation library (framer-motion) was the
// biggest single thing in the first download, for a page few ever see.
const NotFound = lazy(() => import("@/pages/not-found"));

/** An address from before 2026-12-09 goes to its English one; any other unknown one is « Page introuvable ». */
export function LegacyOrNotFound() {
  const { pathname, search, hash, state } = useLocation();
  const english = englishAppUrl(pathname, search);
  if (english) return <Navigate to={`${english}${hash}`} replace state={state} />;
  return <NotFound />;
}
