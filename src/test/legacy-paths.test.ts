// @vitest-environment node
import { describe, expect, it } from "vitest";
import { englishAppUrl } from "@/lib/legacy-paths";

describe("englishAppUrl", () => {
  it("renames the French pages, keeping their ids", () => {
    expect(englishAppUrl("/candidatures", "")).toBe("/received-applications");
    expect(englishAppUrl("/candidatures/a1", "?offre=o1")).toBe("/received-applications/a1?offre=o1");
    expect(englishAppUrl("/candidatures/a1/paiement", "")).toBe("/received-applications/a1/payment");
    expect(englishAppUrl("/mes-candidatures", "")).toBe("/my-applications");
    expect(englishAppUrl("/applications/a1/paiement", "")).toBe("/applications/a1/payment");
    expect(englishAppUrl("/entretiens/i1", "")).toBe("/interviews/i1");
    expect(englishAppUrl("/entretiens/i1/visio", "")).toBe("/interviews/i1/video");
    expect(englishAppUrl("/offres/o1", "")).toBe("/offers/o1");
    expect(englishAppUrl("/favoris", "")).toBe("/saved-jobs");
    expect(englishAppUrl("/portefeuille", "")).toBe("/wallet");
    expect(englishAppUrl("/penalites/paiement", "")).toBe("/penalties/payment");
    expect(englishAppUrl("/recommandations/w1/contact", "")).toBe("/recommendations/w1/contact");
    expect(englishAppUrl("/recherche", "")).toBe("/search");
    expect(englishAppUrl("/recherche-offres", "")).toBe("/job-search");
    expect(englishAppUrl("/profile/ajouter-compte", "?type=WORKER")).toBe("/profile/add-account?type=WORKER");
    expect(englishAppUrl("/profils-contactes", "")).toBe("/contacted-profiles");
    expect(englishAppUrl("/reunion/Rabotka-abc", "?t=x")).toBe("/meeting/Rabotka-abc?t=x");
    expect(englishAppUrl("/discussions/c1", "")).toBe("/messages/c1");
    expect(englishAppUrl("/emplois", "")).toBe("/job-board");
  });

  it("renames the practice parameters", () => {
    expect(englishAppUrl("/entretiens/i1/entrainement", "?seance=s1")).toBe("/interviews/i1/practice?session=s1");
    expect(englishAppUrl("/entretiens/i1/entrainement", "?paye=1")).toBe("/interviews/i1/practice?paid=1");
  });

  it("is null for an address that is not a former French one", () => {
    for (const path of ["/nowhere", "/applications/a1", "/missions", "/profile", "/recherches", "/"]) {
      expect(englishAppUrl(path, "")).toBeNull();
    }
  });
});
