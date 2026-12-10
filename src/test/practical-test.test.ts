import { describe, expect, it } from "vitest";

import { isRabotkaToken, leaveWarning, remainingText, unanswered } from "@/lib/practical-test";

const ID = "77d927d4-a4dd-49a1-b4b6-233f67625163";

describe("a practical test link", () => {
  it("is taken when shaped as one", () => {
    expect(isRabotkaToken(`r.${ID}.46EbNmKZvH3xa_-B7`)).toBe(true);
  });

  it("is refused otherwise", () => {
    for (const token of ["", `${ID}.abc`, `r.${ID}`, `r.not-an-id.abc`, `r.${ID}.a/b`, `x.${ID}.abc`]) {
      expect(isRabotkaToken(token)).toBe(false);
    }
  });
});

describe("the test screen", () => {
  it("writes the time left, never below zero", () => {
    expect(remainingText(65_000)).toBe("1:05");
    expect(remainingText(3_725_000)).toBe("1:02:05");
    expect(remainingText(-5)).toBe("0:00");
  });

  it("counts the blank answers", () => {
    expect(unanswered(["1", " ", "", "yes"])).toBe(2);
  });

  it("warns once after the first departure, never at the limit", () => {
    expect(leaveWarning(1, 2, 0)).toBe(true);
    expect(leaveWarning(1, 2, 1)).toBe(false);
    expect(leaveWarning(2, 2, 1)).toBe(false);
  });
});
