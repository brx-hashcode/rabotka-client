// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  createEndpoint,
  ENDPOINT,
  heardSpeech,
  resumeEndpoint,
  rmsLevel,
  stepEndpoint,
  voiceThreshold,
  type EndpointState,
  type EndpointVerdict,
} from "./answer-endpoint";

const NOISE = 0.005;
const VOICE = 0.1;
const TICK = 50;

/** Feeds `level` from `from` to `to` (ms after the start), every 50 ms. */
function feed(
  state: EndpointState,
  from: number,
  to: number,
  level: number,
): { state: EndpointState; verdicts: EndpointVerdict[]; at: number } {
  const verdicts: EndpointVerdict[] = [];
  let s = state;
  let at = from;
  for (let t = from; t < to; t += TICK) {
    const r = stepEndpoint(s, t, level);
    s = r.state;
    verdicts.push(r.verdict);
    at = t;
    if (r.verdict === "done" || r.verdict === "silent" || r.verdict === "max") break;
  }
  return { state: s, verdicts, at };
}

const last = (v: EndpointVerdict[]) => v[v.length - 1];

describe("voiceThreshold", () => {
  it("sits above the room's noise, within a floor and a ceiling", () => {
    expect(voiceThreshold(0)).toBe(ENDPOINT.floor);
    expect(voiceThreshold(0.02)).toBeCloseTo(0.02 * 2.5 + 0.008);
    expect(voiceThreshold(0.5)).toBe(ENDPOINT.ceiling);
  });
});

describe("stepEndpoint", () => {
  it("measures the room first", () => {
    const r = feed(createEndpoint(0), 0, 300, NOISE);
    expect(new Set(r.verdicts)).toEqual(new Set(["calibrating"]));
    const after = stepEndpoint(r.state, 300, NOISE);
    expect(after.state.threshold).toBe(voiceThreshold(NOISE));
    expect(after.verdict).toBe("waiting");
  });

  it("ends an answer after 2.5 s of silence once 2 s were said", () => {
    let r = feed(createEndpoint(0), 0, 500, NOISE);
    r = feed(r.state, 500, 3500, VOICE);
    expect(last(r.verdicts)).toBe("speaking");
    r = feed(r.state, 3500, 10_000, NOISE);
    expect(last(r.verdicts)).toBe("done");
    // ~2.5 s after the last voiced reading.
    expect(r.at - (r.state.lastVoiceAt as number)).toBeGreaterThanOrEqual(2500);
    expect(r.at - (r.state.lastVoiceAt as number)).toBeLessThan(2600);
  });

  it("takes a pause inside an answer as a pause", () => {
    let r = feed(createEndpoint(0), 0, 500, NOISE);
    r = feed(r.state, 500, 2000, VOICE);
    r = feed(r.state, 2000, 4000, NOISE);
    expect(last(r.verdicts)).toBe("pause");
    r = feed(r.state, 4000, 6000, VOICE);
    expect(last(r.verdicts)).toBe("speaking");
  });

  it("does not end after 2.5 s of silence when less than 2 s was said", () => {
    let r = feed(createEndpoint(0), 0, 500, NOISE);
    r = feed(r.state, 500, 1500, VOICE);
    r = feed(r.state, 1500, 5000, NOISE);
    expect(r.verdicts).not.toContain("done");
    expect(last(r.verdicts)).toBe("pause");
  });

  it("ends a short answer after a longer silence", () => {
    let r = feed(createEndpoint(0), 0, 500, NOISE);
    r = feed(r.state, 500, 1500, VOICE);
    r = feed(r.state, 1500, 20_000, NOISE);
    expect(last(r.verdicts)).toBe("done");
    expect(r.at - (r.state.lastVoiceAt as number)).toBeGreaterThanOrEqual(
      ENDPOINT.shortAnswerSilenceMs,
    );
  });

  it("says nothing was heard after 20 s", () => {
    const r = feed(createEndpoint(0), 0, 30_000, NOISE);
    expect(last(r.verdicts)).toBe("silent");
    expect(r.at).toBeGreaterThanOrEqual(20_000);
    expect(heardSpeech(r.state)).toBe(false);
  });

  it("takes a cough for nothing", () => {
    let r = feed(createEndpoint(0), 0, 500, NOISE);
    r = feed(r.state, 500, 650, VOICE);
    r = feed(r.state, 650, 30_000, NOISE);
    expect(last(r.verdicts)).toBe("silent");
  });

  it("stops at the 2-minute maximum while speaking", () => {
    let r = feed(createEndpoint(0), 0, 500, NOISE);
    r = feed(r.state, 500, 200_000, VOICE);
    expect(last(r.verdicts)).toBe("max");
    expect(r.at).toBe(ENDPOINT.maxMs);
  });

  it("still hears a voice when it starts during the measure", () => {
    // Speaking from the first instant: the ceiling keeps the threshold reachable.
    let r = feed(createEndpoint(0), 0, 300, 0.3);
    r = feed(r.state, 300, 3000, 0.3);
    expect(last(r.verdicts)).toBe("speaking");
  });

  it("counts a stalled tab as a short step", () => {
    let r = feed(createEndpoint(0), 0, 500, NOISE);
    r = feed(r.state, 500, 600, VOICE);
    const jump = stepEndpoint(r.state, 5000, VOICE);
    expect(jump.state.speechMs - r.state.speechMs).toBe(ENDPOINT.maxStepMs);
  });
});

describe("heardSpeech", () => {
  it("needs a little speech to send an answer", () => {
    const s = createEndpoint(0);
    expect(heardSpeech(s)).toBe(false);
    expect(heardSpeech({ ...s, speechMs: 300 })).toBe(true);
  });
});

describe("rmsLevel", () => {
  it("is 0 for silence and grows with the wave", () => {
    expect(rmsLevel([])).toBe(0);
    expect(rmsLevel([128, 128, 128])).toBe(0);
    expect(rmsLevel([0, 256, 0, 256])).toBeCloseTo(1);
    expect(rmsLevel([120, 136])).toBeCloseTo(8 / 128);
  });
});

describe("resumeEndpoint", () => {
  it("takes the pause as neither silence nor length", () => {
    // Spoke 3 s, then paused for a minute.
    let r = feed(createEndpoint(0), 0, 500, NOISE);
    r = feed(r.state, 500, 3500, VOICE);
    const back = resumeEndpoint(r.state, 60_000);
    // Without it, a minute of pause reads as the answer's end.
    expect(stepEndpoint(r.state, 63_600, NOISE).verdict).toBe("done");
    const after = stepEndpoint(back, 63_600, NOISE);
    expect(after.verdict).toBe("pause");
    expect(heardSpeech(after.state)).toBe(true);
  });

  it("keeps the 20 s with nothing said from counting the pause", () => {
    const r = feed(createEndpoint(0), 0, 5000, NOISE);
    const back = resumeEndpoint(r.state, 30_000);
    expect(stepEndpoint(back, 35_100, NOISE).verdict).toBe("waiting");
  });
});
