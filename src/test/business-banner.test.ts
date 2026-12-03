// @vitest-environment node
import { describe, expect, it } from "vitest";
import { BUSINESS_BANNER_HIDDEN_MS, isBannerDismissed } from "@/features/landing/business-banner-state";
import { businessBannerContent } from "@/content/landing/business-banner";

describe("the Rabotka Business bar on the landing", () => {
  const now = Date.UTC(2026, 11, 3);

  it("shows until « × », then hides for thirty days", () => {
    expect(isBannerDismissed(null, now)).toBe(false);
    expect(isBannerDismissed(String(now - 1000), now)).toBe(true);
    expect(isBannerDismissed(String(now - BUSINESS_BANNER_HIDDEN_MS + 1), now)).toBe(true);
    expect(isBannerDismissed(String(now - BUSINESS_BANNER_HIDDEN_MS), now)).toBe(false);
  });

  it("shows when what was stored is not a time", () => {
    expect(isBannerDismissed("", now)).toBe(false);
    expect(isBannerDismissed("yes", now)).toBe(false);
    expect(isBannerDismissed("-5", now)).toBe(false);
  });

  it("goes to the business portal", () => {
    expect(new URL(businessBannerContent.href).host).toBe("business.rabotka.work");
  });
});
