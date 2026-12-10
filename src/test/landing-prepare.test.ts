import { describe, expect, it } from "vitest";

import { faqContent } from "@/content/landing/faq";
import { prepareContent } from "@/content/landing/prepare";

describe("the landing's candidate section", () => {
  it("names no price: the practice's is said where it is bought", () => {
    const text = JSON.stringify([
      prepareContent.title,
      prepareContent.description,
      ...prepareContent.features.map((f) => [f.title, f.description]),
      faqContent.items.find((i) => i.question.includes("entretien")),
    ]);
    expect(text).not.toMatch(/\d\s?(FCFA|XAF|\$|€|USD)|(FCFA|XAF|\$|€|USD)\s?\d/);
  });

  it("has four things to show, each with its words", () => {
    expect(prepareContent.features).toHaveLength(4);
    for (const f of prepareContent.features) {
      expect(f.title).toBeTruthy();
      expect(f.description.length).toBeGreaterThan(20);
    }
  });
});
