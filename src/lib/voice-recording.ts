/** The longest answer recorded in the app, as the backend allows it. */
export const VOICE_MAX_SECONDS = 120;
/** The largest recording the backend accepts. */
export const VOICE_MAX_BYTES = 8 * 1024 * 1024;

/** `75` → `1:15`. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/** The file extension of a recording, from its type (Safari records mp4). */
export function voiceFileExtension(type: string): string {
  if (type.includes("mp4")) return "m4a";
  if (type.includes("ogg")) return "ogg";
  if (type.includes("mpeg")) return "mp3";
  if (type.includes("wav")) return "wav";
  if (type.includes("aac")) return "aac";
  return "webm";
}

/** Whole seconds between two times, within the longest recording. */
export function elapsedSeconds(
  began: number,
  now: number,
  max = VOICE_MAX_SECONDS,
): number {
  return Math.max(0, Math.min(max, Math.round((now - began) / 1000)));
}

/** `120` → « 2 minutes », for « 2 minutes au plus ». */
export function formatMinutes(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} secondes`;
  const m = Math.round(seconds / 60);
  return m === 1 ? "1 minute" : `${m} minutes`;
}
