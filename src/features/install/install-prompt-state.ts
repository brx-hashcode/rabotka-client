import { readDismissed } from "@/lib/dismissal";
import { installPlatform, isStandalone, wasInstalled, type InstallPlatform } from "@/lib/install-app";

export const INSTALL_PROMPT_KEY = "rabotka.installPrompt.dismissedAt";
/** Once the page is ready: time to see it before the panel covers it. */
export const INSTALL_PROMPT_DELAY_MS = 5_000;

/**
 * The public pages it may open on: the landing, the offers and one offer.
 * Not the application form, nor the legal and developer pages.
 */
export function isInstallPage(pathname: string): boolean {
  return pathname === "/" || /^\/job-board(\/[^/]+\/[^/]+)?\/?$/.test(pathname);
}

/** The phone to explain it for, or null when there is nothing to offer. */
export function installOffer(): InstallPlatform | null {
  if (isStandalone() || wasInstalled() || readDismissed(INSTALL_PROMPT_KEY)) return null;
  return installPlatform(navigator.userAgent);
}

/** Another window is open (terms, sign-in, filters): this one keeps quiet. */
export function anotherWindowOpen(): boolean {
  return document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
}
