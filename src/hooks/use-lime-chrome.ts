import { STATUS_BAR, useStatusBarColor } from "./use-status-bar-color";

/** Lime status bar while a lime header is at the top of the screen. */
export function useLimeChrome() {
  useStatusBarColor(STATUS_BAR.lime);
}
