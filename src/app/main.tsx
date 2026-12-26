import { createRoot } from "react-dom/client";
import App from "./app";
import "@/styles/index.css";
import { registerAppShellWhenIdle } from "@/lib/app-shell";
import { captureInstallPrompt } from "@/lib/install-app";
import { persistQueryCache, restoreQueryCache } from "@/lib/offline-cache";
import { initConnectivity } from "@/lib/connectivity";
import { queryClient } from "./providers";
import { preloadForPath } from "./routes/landing-routes";
import { PROFILE_ME_KEY } from "@/hooks/use-profile-me";
import { getMeRaw } from "@/lib/api/profile-controller";
import { homeFeedQuery } from "@/features/home/home-data";

// Offline means paused requests and the stored data, not errors — see
// lib/connectivity.
initConnectivity();

// Before render: Chrome's install event fires once, early.
captureInstallPrompt();

// The offline copy of the app, once the page has loaded and gone idle — not
// competing with it. Production only; see lib/app-shell.
registerAppShellWhenIdle();

/*
 * Started now, in parallel, rather than one after the other once the app has
 * rendered: the code of the page being opened, and — on a signed-in screen —
 * the profile the sign-in check asks for (it finds this request under way).
 * Not with a WhatsApp link's `?s=` code: the session does not exist until
 * SessionLinkProvider has exchanged it, and an early « signed out » would
 * clear the offline copy.
 */
preloadForPath(location.pathname);
if (
  globalThis.rabotkaIsSignedInPath?.(location.pathname) &&
  !new URLSearchParams(location.search).has("s")
) {
  const me = queryClient.fetchQuery({ queryKey: PROFILE_ME_KEY, queryFn: getMeRaw });
  // On the home, its feed as soon as the profile says which one (worker's
  // offers or employer's workers) — not once the home has rendered.
  if (location.pathname === "/home") {
    void me
      .then(({ profileType }) => {
        if (profileType !== "WORKER" && profileType !== "EMPLOYER") return;
        return queryClient.prefetchQuery(homeFeedQuery(profileType));
      })
      .catch(() => undefined);
  } else {
    void me.catch(() => undefined);
  }
}

/**
 * The stored data first, so screens open on it rather than a loader — online
 * or not. Capped: a slow IndexedDB must never be what keeps the app from
 * starting.
 */
const RESTORE_CEILING_MS = 400;

void Promise.race([
  restoreQueryCache(queryClient),
  new Promise((resolve) => setTimeout(resolve, RESTORE_CEILING_MS)),
]).finally(() => {
  persistQueryCache(queryClient);
  createRoot(document.getElementById("root")!).render(<App />);
  hideSplash();
});

function hideSplash() {
  const splash = document.getElementById("app-loading");
  if (splash) {
    splash.classList.add("is-hiding");
    splash.addEventListener("transitionend", () => splash.remove(), {
      once: true,
    });
  }
}
