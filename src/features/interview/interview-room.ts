/**
 * Our interview rooms (backend: ROOM in interview-visio.service): `/video/`,
 * or `/visio/` in the interviews made before 2026-12-09.
 */
const ROOM = /\/vi(?:deo|sio)\/(Rabotka-[A-Za-z0-9]{6,32})\/?$/;

/**
 * The room of an interview held on our own visio, from its link
 * (…/video/Rabotka-xxxx), or null when the business gave another service's
 * link (Meet, Zoom…) — that one opens outside the app.
 */
export function interviewRoom(location: string | null | undefined): string | null {
  return location?.match(ROOM)?.[1] ?? null;
}
