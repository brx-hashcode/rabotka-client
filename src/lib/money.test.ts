// @vitest-environment node
import { describe, expect, it } from "vitest";

import { formatMoney } from "./money";


describe("money labels", () => {
  it("says FCFA for both CFA francs", () => {
    expect(formatMoney(1250, "XAF")).toBe(formatMoney(1250, "XOF"));
    expect(formatMoney(1250, "XAF")).toMatch(/^1\s250 FCFA$/);
  });

  it("says dollars with cents only when there are some", () => {
    expect(formatMoney(1.7, "USD")).toBe("1,70 $");
    expect(formatMoney(43, "USD")).toBe("43 $");
  });
});
