// @vitest-environment node
import { describe, expect, it } from "vitest";
import { HIDDEN_MS, isDismissed } from "@/lib/dismissal";
import { businessBannerContent } from "@/content/landing/business-banner";

describe("the Rabotka Business bar on the landing", () => {
  const now = Date.UTC(2026, 11, 3);

  it("shows until « × », then hides for thirty days", () => {
    expect(isDismissed(null, now)).toBe(false);
    expect(isDismissed(String(now - 1000), now)).toBe(true);
    expect(isDismissed(String(now - HIDDEN_MS + 1), now)).toBe(true);
    expect(isDismissed(String(now - HIDDEN_MS), now)).toBe(false);
  });

  it("shows when what was stored is not a time", () => {
    expect(isDismissed("", now)).toBe(false);
    expect(isDismissed("yes", now)).toBe(false);
    expect(isDismissed("-5", now)).toBe(false);
  });

  it("goes to the business portal", () => {
    expect(new URL(businessBannerContent.href).host).toBe("business.rabotka.work");
  });
});
