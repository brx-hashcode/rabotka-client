/**
 * When a spoken answer is over, from the microphone's level alone: the
 * practice listens hands-free, so it has to tell the end of an answer from a
 * pause in it, and an answer from a quiet room.
 *
 * Feed it the level (RMS of the waveform, 0 to 1) a few times a second:
 * - the first ~300 ms measure the room's own noise, and the voice threshold
 *   is set above it (within a floor and a ceiling, so a silent room or
 *   someone who starts at once still gets a sensible one);
 * - once the person has spoken ~2 s in all, ~2.5 s of silence ends the
 *   answer (`done`); a shorter answer ends after a longer silence;
 * - nothing heard for ~20 s: `silent`, and nothing is sent;
 * - 2 minutes: `max`, the answer as it is.
 *
 * Pure: no clock, no audio. The caller passes the time.
 */

export const ENDPOINT = {
  calibrationMs: 300,
  /** Silence that ends an answer once it is long enough. */
  silenceMs: 2500,
  /** Speech needed before `silenceMs` can end it. */
  minSpeechMs: 2000,
  /** Silence that ends a short answer (« Oui, tout à fait. »). */
  shortAnswerSilenceMs: 6000,
  /** Speech that counts as having said something. */
  heardMs: 300,
  /** Nothing heard this long: `silent`. */
  noSpeechMs: 20_000,
  maxMs: 120_000,
  /** The voice threshold: the room's noise times this, plus `margin`… */
  noiseFactor: 2.5,
  margin: 0.008,
  /** …never below `floor` nor above `ceiling`. */
  floor: 0.015,
  ceiling: 0.12,
  /** A gap between two readings longer than this counts as this (a stalled tab). */
  maxStepMs: 200,
} as const;

export type EndpointConfig = { -readonly [K in keyof typeof ENDPOINT]: number };

export type EndpointState = {
  startedAt: number;
  lastAt: number | null;
  noiseSum: number;
  noiseCount: number;
  threshold: number | null;
  speechMs: number;
  lastVoiceAt: number | null;
};

export type EndpointVerdict =
  /** Measuring the room. */
  | "calibrating"
  /** Listening, nothing said yet. */
  | "waiting"
  /** The person is speaking. */
  | "speaking"
  /** A pause in the answer. */
  | "pause"
  /** The answer is over. */
  | "done"
  /** Nothing was said: do not send. */
  | "silent"
  /** The longest answer allowed. */
  | "max";

export function createEndpoint(now: number): EndpointState {
  return {
    startedAt: now,
    lastAt: null,
    noiseSum: 0,
    noiseCount: 0,
    threshold: null,
    speechMs: 0,
    lastVoiceAt: null,
  };
}

/** The voice threshold for a room whose noise is `noise`. */
export function voiceThreshold(noise: number, config: EndpointConfig = ENDPOINT): number {
  return Math.min(
    config.ceiling,
    Math.max(config.floor, noise * config.noiseFactor + config.margin),
  );
}

/** Whether the person said something: an answer worth sending. */
export function heardSpeech(
  state: EndpointState,
  config: EndpointConfig = ENDPOINT,
): boolean {
  return state.speechMs >= config.heardMs;
}

/** The next state and what it means, for one reading of the level. */
export function stepEndpoint(
  state: EndpointState,
  now: number,
  level: number,
  config: EndpointConfig = ENDPOINT,
): { state: EndpointState; verdict: EndpointVerdict } {
  const elapsed = now - state.startedAt;
  const dt =
    state.lastAt === null ? 0 : Math.max(0, Math.min(config.maxStepMs, now - state.lastAt));
  let next: EndpointState = { ...state, lastAt: now };

  if (elapsed >= config.maxMs) return { state: next, verdict: "max" };

  if (next.threshold === null) {
    if (elapsed < config.calibrationMs) {
      next.noiseSum += level;
      next.noiseCount += 1;
      return { state: next, verdict: "calibrating" };
    }
    const noise = next.noiseCount > 0 ? next.noiseSum / next.noiseCount : 0;
    next = { ...next, threshold: voiceThreshold(noise, config) };
  }

  const voiced = level >= (next.threshold as number);
  if (voiced) {
    next.speechMs += dt;
    next.lastVoiceAt = now;
  }

  const heard = heardSpeech(next, config);
  if (heard && next.lastVoiceAt !== null) {
    const quiet = now - next.lastVoiceAt;
    if (next.speechMs >= config.minSpeechMs && quiet >= config.silenceMs) {
      return { state: next, verdict: "done" };
    }
    if (quiet >= config.shortAnswerSilenceMs) return { state: next, verdict: "done" };
  }
  if (!heard && elapsed >= config.noSpeechMs) return { state: next, verdict: "silent" };

  return { state: next, verdict: voiced ? "speaking" : heard ? "pause" : "waiting" };
}

/** The RMS level of a time-domain reading (bytes centred on 128), 0 to 1. */
export function rmsLevel(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = ((samples[i] ?? 128) - 128) / 128;
    sum += x * x;
  }
  return Math.sqrt(sum / samples.length);
}

/**
 * The same answer after a pause of `pausedMs`: its clock moved on by the
 * pause, so the pause counts neither as silence (which would end it) nor
 * towards its length. What was heard stays heard.
 */
export function resumeEndpoint(state: EndpointState, pausedMs: number): EndpointState {
  const shift = (t: number | null) => (t === null ? null : t + pausedMs);
  return {
    ...state,
    startedAt: state.startedAt + pausedMs,
    lastAt: shift(state.lastAt),
    lastVoiceAt: shift(state.lastVoiceAt),
  };
}
