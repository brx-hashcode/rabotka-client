import { lazy, Suspense, useEffect, useState } from "react";

import type { InstallPlatform } from "@/lib/install-app";
import { anotherWindowOpen, INSTALL_PROMPT_DELAY_MS, installOffer } from "./install-prompt-state";

const InstallPanel = lazy(() => import("./install-panel"));

/**
 * Offers to install Rabotka a few seconds after the page is ready. Only the
 * decision is here; the panel's code loads when it opens.
 */
export function InstallPrompt({ className }: Readonly<{ className?: string }>) {
  const [platform, setPlatform] = useState<InstallPlatform | null>(null);

  useEffect(() => {
    if (!installOffer()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let left = false;
    const wait = () => {
      if (left) return;
      timer = setTimeout(() => {
        // Asked again: it may have been closed or installed in another tab.
        if (!anotherWindowOpen()) setPlatform(installOffer());
      }, INSTALL_PROMPT_DELAY_MS);
    };
    if (globalThis.rabotkaAfterFirstScreen) globalThis.rabotkaAfterFirstScreen(wait);
    else wait();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, []);

  if (!platform) return null;
  return (
    <Suspense fallback={null}>
      <InstallPanel platform={platform} className={className} />
    </Suspense>
  );
}
