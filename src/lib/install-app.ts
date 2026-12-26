import { isInAppBrowser } from "./in-app-browser";

type Listener = () => void;

/** How Rabotka gets onto this phone's home screen. */
export type InstallPlatform =
  | "ios-safari"
  | "ios-other"
  | "ios-in-app"
  | "android"
  | "android-in-app";

export function isIos(): boolean {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac with touch.
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

/** Opened from the home screen, not in a browser. */
export function isStandalone(): boolean {
  return (
    globalThis.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Null on a computer or an iPad: the steps are a phone's. Inside another app
 * nothing can be installed, whether that app says its name (isInAppBrowser)
 * or not: Android's embedded browser adds « wv », and iPhone's leaves out the
 * « Safari/ » that every real browser there sends.
 */
export function installPlatform(ua: string): InstallPlatform | null {
  if (/Android/.test(ua)) {
    return isInAppBrowser(ua) || /;\s*wv\)/.test(ua) ? "android-in-app" : "android";
  }
  if (/iPhone|iPod/.test(ua)) {
    if (isInAppBrowser(ua) || !ua.includes("Safari/")) return "ios-in-app";
    return /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\//.test(ua) ? "ios-other" : "ios-safari";
  }
  return null;
}

/* ── The phone's own install window (Android) ─────────────────────────── */

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const INSTALLED_KEY = "rabotka.installed";
let installEvent: BeforeInstallPromptEvent | null = null;
const listeners = new Set<Listener>();

function setInstallEvent(event: BeforeInstallPromptEvent | null) {
  installEvent = event;
  listeners.forEach((l) => l());
}

/**
 * Captured as early as possible: Chrome fires it once, near page load, and a
 * listener added later by a component would miss it.
 */
export function captureInstallPrompt(): void {
  globalThis.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    // Chrome only offers it while the app is not installed.
    try {
      localStorage.removeItem(INSTALLED_KEY);
    } catch {
      // Nothing was kept either.
    }
    setInstallEvent(e as BeforeInstallPromptEvent);
  });
  globalThis.addEventListener("appinstalled", () => {
    try {
      localStorage.setItem(INSTALLED_KEY, "1");
    } catch {
      // Not kept: the panel may be offered again.
    }
    setInstallEvent(null);
  });
}

/** Installed from this browser, which stays usable next to the app. */
export function wasInstalled(): boolean {
  try {
    return localStorage.getItem(INSTALLED_KEY) === "1";
  } catch {
    return false;
  }
}

export function canInstall(): boolean {
  return installEvent !== null;
}

export function subscribeInstall(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Opens the phone's install window. Works once per event, and from a tap only. */
export async function promptInstall(): Promise<boolean> {
  const event = installEvent;
  if (!event) return false;
  setInstallEvent(null);
  await event.prompt();
  return (await event.userChoice).outcome === "accepted";
}
