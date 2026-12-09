// @vitest-environment node
import { describe, expect, it } from "vitest";
import { interviewRoom } from "@/features/interview/interview-room";

describe("interviewRoom", () => {
  it("finds our room in the interview's link", () => {
    expect(
      interviewRoom("https://business-rabotka.hashcode.digital/visio/Rabotka-8kz26vfq"),
    ).toBe("Rabotka-8kz26vfq");
    expect(interviewRoom("https://business.rabotka.work/visio/Rabotka-abc123/")).toBe(
      "Rabotka-abc123",
    );
    expect(interviewRoom("https://business.rabotka.work/video/Rabotka-abc123")).toBe(
      "Rabotka-abc123",
    );
  });

  it("leaves another service's link to open outside the app", () => {
    expect(interviewRoom("https://meet.google.com/abc-defg-hij")).toBeNull();
    expect(interviewRoom("https://meet.jit.si/Rabotka-8kz26vfq")).toBeNull();
    expect(interviewRoom(null)).toBeNull();
  });
});
