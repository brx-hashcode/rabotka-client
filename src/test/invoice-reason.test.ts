// @vitest-environment node
import { describe, expect, it } from "vitest";
import { invoiceReasonLabel } from "@/content/profile/invoices";

describe("invoiceReasonLabel", () => {
  it.each([
    ["INTERVIEW_PRACTICE", "Entraînement à l'entretien"],
    ["WALLET_TOP_UP", "Recharge du portefeuille"],
    ["CONTACT_UNLOCK", "Accès au contact"],
  ])("%s", (reason, label) => {
    expect(invoiceReasonLabel(reason)).toBe(label);
  });

  it("never shows the code of a reason it does not know", () => {
    expect(invoiceReasonLabel("SOMETHING_NEW")).toBe("Paiement");
  });
});
