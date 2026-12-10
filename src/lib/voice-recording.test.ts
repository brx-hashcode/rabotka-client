// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  elapsedSeconds,
  formatClock,
  formatMinutes,
  voiceFileExtension,
} from "./voice-recording";

describe("voice recording helpers", () => {
  it("reads a clock as m:ss", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(75)).toBe("1:15");
    expect(formatClock(120)).toBe("2:00");
    expect(formatClock(-3)).toBe("0:00");
    expect(formatClock(9.7)).toBe("0:09");
  });

  it("says the limit in words", () => {
    expect(formatMinutes(120)).toBe("2 minutes");
    expect(formatMinutes(60)).toBe("1 minute");
    expect(formatMinutes(45)).toBe("45 secondes");
  });

  it("names the file after what the browser recorded", () => {
    expect(voiceFileExtension("audio/webm;codecs=opus")).toBe("webm");
    expect(voiceFileExtension("audio/mp4")).toBe("m4a");
    expect(voiceFileExtension("audio/ogg;codecs=opus")).toBe("ogg");
    expect(voiceFileExtension("audio/mpeg")).toBe("mp3");
    expect(voiceFileExtension("")).toBe("webm");
  });

  it("counts whole seconds, never past the limit", () => {
    expect(elapsedSeconds(1000, 1000)).toBe(0);
    expect(elapsedSeconds(0, 12_400)).toBe(12);
    expect(elapsedSeconds(0, 500_000)).toBe(120);
    expect(elapsedSeconds(0, 500_000, 60)).toBe(60);
    expect(elapsedSeconds(5000, 0)).toBe(0);
  });
});
