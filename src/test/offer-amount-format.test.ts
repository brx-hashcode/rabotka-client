// @vitest-environment node
import { describe, expect, it } from "vitest";
import { formatOfferAmount, NEGOTIABLE_AMOUNT } from "@/lib/utils";

const norm = (s: string) => s.replace(/\s/g, " ");

describe("formatOfferAmount", () => {
  it("renders CFA pay as FCFA, and treats a missing currency as XAF", () => {
    expect(norm(formatOfferAmount(15000, "XAF"))).toBe("15 000 FCFA");
    expect(norm(formatOfferAmount(15000, "XOF"))).toBe("15 000 FCFA");
    expect(norm(formatOfferAmount(15000))).toBe("15 000 FCFA");
    expect(norm(formatOfferAmount(15000, undefined))).toBe("15 000 FCFA");
  });

  it("renders other currencies with their symbol", () => {
    expect(norm(formatOfferAmount(50, "USD"))).toBe("50 $");
    expect(norm(formatOfferAmount(1.5, "USD"))).toBe("1,50 $");
  });

  it("keeps «À négocier» for an open price in any currency", () => {
    expect(formatOfferAmount(null, "USD")).toBe(NEGOTIABLE_AMOUNT);
    expect(formatOfferAmount(0, "XAF")).toBe(NEGOTIABLE_AMOUNT);
  });
});
