import { useLayoutEffect } from "react";

/**
 * The colours the status bar takes, as hex: the bar reads them where CSS
 * variables cannot reach. Each is the background at the top of its pages, and
 * status-bar-color.test.ts keeps them equal to the tokens in styles/index.css.
 */
export const STATUS_BAR = {
  /** `--background`: every screen that asks for nothing else. */
  page: "#F1F4F8",
  /** `--lime`: the home header, the business banner. */
  lime: "#CBFFA5",
  /** `--background` of `.theme-classic`: the public site. */
  site: "#FBFAF8",
  /** `--chat-wallpaper`: a conversation. */
  chat: "#F1ECE4",
} as const;

/**
 * Gives the phone's status bar the colour of the page under it, so the two
 * read as one surface. iPhone takes it from the page background, in Safari
 * and in the installed app; Android from theme-color.
 *
 * A layout effect, so it lands before the first paint of a client-side
 * navigation; a full load is covered earlier still by index.html. On the way
 * out the page's grey comes back — not "what was there", which on a full load
 * of /home is already lime.
 */
export function useStatusBarColor(color: string) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    root.style.backgroundColor = color;
    // The shells' strip under the bar: icons installed before 2026-12-26 still
    // draw the page behind the clock (black-translucent).
    root.style.setProperty("--status-bar", color);
    meta?.setAttribute("content", color);

    return () => {
      // index.html's own rule gives <html> the grey again.
      root.style.backgroundColor = "";
      root.style.removeProperty("--status-bar");
      meta?.setAttribute("content", STATUS_BAR.page);
    };
  }, [color]);
}
