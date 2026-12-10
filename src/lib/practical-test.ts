/** `r.<application id>.<signature>`: a Rabotka application's link, for what a business asks (« Test pratique », « Références »). */
const TOKEN = /^r\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[A-Za-z0-9_-]+$/;

/** Whether a link is shaped as one (the server says whether it is one). */
export const isRabotkaToken = (token: string) => TOKEN.test(token);

/** The time left, as « 12:05 » or « 1:02:05 »; never below 0. */
export function remainingText(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** The last minute shows in a warning colour. */
export const LOW_TIME_MS = 60_000;

/** How many questions are still unanswered. */
export const unanswered = (answers: string[]) => answers.filter((a) => !a.trim()).length;

/**
 * The warning after leaving the screen: while they have left fewer times than
 * the limit and have not read it yet (`seen`: the count they last read).
 */
export function leaveWarning(leftCount: number, leaveLimit: number, seen: number): boolean {
  return leftCount > seen && leftCount < leaveLimit;
}
