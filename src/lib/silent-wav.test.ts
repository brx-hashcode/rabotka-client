// @vitest-environment node
import { describe, expect, it } from "vitest";

import { silentWav } from "./silent-wav";

describe("silentWav", () => {
  it("is a well-formed, silent PCM WAV", () => {
    const bytes = silentWav(100);
    const view = new DataView(bytes.buffer);
    const text = (at: number, n: number) =>
      String.fromCharCode(...bytes.slice(at, at + n));
    expect(bytes.length).toBe(144);
    expect(text(0, 4)).toBe("RIFF");
    expect(view.getUint32(4, true)).toBe(136);
    expect(text(8, 4)).toBe("WAVE");
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(8000);
    expect(text(36, 4)).toBe("data");
    expect(view.getUint32(40, true)).toBe(100);
    expect(bytes.slice(44).every((b) => b === 128)).toBe(true);
  });
});
