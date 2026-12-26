/** Hidden this long after « × », then offered again. */
export const HIDDEN_MS = 30 * 24 * 60 * 60 * 1000;

/** Whether a dismissal stored at `storedAt` (ms, as a string) still holds at `now`. */
export function isDismissed(storedAt: string | null, now: number): boolean {
  if (!storedAt) return false;
  const at = Number(storedAt);
  if (!Number.isFinite(at) || at <= 0) return false;
  return now - at < HIDDEN_MS;
}

/** Storage refused (private mode): not dismissed, and « × » holds for the visit only. */
export function readDismissed(key: string): boolean {
  try {
    return isDismissed(globalThis.localStorage?.getItem(key) ?? null, Date.now());
  } catch {
    return false;
  }
}

export function saveDismissed(key: string): void {
  try {
    globalThis.localStorage?.setItem(key, String(Date.now()));
  } catch {
    // Not kept: hidden for this visit only.
  }
}
