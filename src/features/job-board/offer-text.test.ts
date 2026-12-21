// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { BoardQuestion } from "@/lib/api/job-board-controller";
import {
  answersWithFiles,
  contractLabel,
  markSentHere,
  offerBadges,
  offerPay,
  offerPlace,
  parseDescription,
  titleWithGender,
  wasSentHere,
} from "./offer-text";

describe("parseDescription", () => {
  it("turns « - Label : détail » lines into a list", () => {
    expect(parseDescription("Le poste.\n- Lieu : Douala\n- Rigueur\n\nFin.")).toEqual([
      { kind: "text", text: "Le poste." },
      {
        kind: "list",
        items: [
          { label: "Lieu", text: "Douala" },
          { label: null, text: "Rigueur" },
        ],
      },
      { kind: "text", text: "Fin." },
    ]);
  });
});

describe("titleWithGender", () => {
  it("adds (H/F) to a French title only", () => {
    expect(titleWithGender("Comptable")).toBe("Comptable (H/F)");
    expect(titleWithGender("Accountant", "en")).toBe("Accountant");
    expect(titleWithGender("Comptable H/F")).toBe("Comptable H/F");
    expect(titleWithGender("Serveur ou serveuse")).toBe("Serveur ou serveuse");
  });
});

describe("offerPay and offerPlace", () => {
  it("formats the backend's figure in its own currency", () => {
    expect(offerPay({ amount: 350000, currency: "XAF", paymentFlow: "MONTHLY" })?.replace(/\s/g, " ")).toBe(
      "350 000 FCFA / mois",
    );
    expect(offerPay({ amount: null, currency: "XAF", paymentFlow: null })).toBeNull();
  });

  it("says where, and remote work", () => {
    expect(offerPlace({ city: "Douala", countryName: "Cameroun", isRemote: false })).toBe("Douala");
    expect(offerPlace({ city: null, countryName: null, isRemote: true })).toBe("Télétravail");
  });
});

describe("offerBadges", () => {
  it("says new, closing soon and several posts", () => {
    expect(offerBadges({ isNew: true, closesInDays: 3, quantity: 2 })).toEqual([
      "Nouveau",
      "Clôture dans 3 jours",
      "2 postes",
    ]);
    expect(offerBadges({ isNew: false, closesInDays: 30, quantity: 1 })).toEqual([]);
  });
});

describe("answersWithFiles", () => {
  const q = (id: string, kind: BoardQuestion["kind"]): BoardQuestion => ({
    id,
    kind,
    label: id,
    options: [],
    required: false,
  });

  it("sends files as file:<i> and leaves empty answers out", () => {
    const cv = new File(["a"], "diplome.pdf");
    const voice = new File(["b"], "reponse-vocale.webm");
    const out = answersWithFiles(
      [q("a", "SHORT_TEXT"), q("b", "FILE"), q("c", "VOICE"), q("d", "YES_NO")],
      { a: " Oui, 5 ans ", d: "" },
      { b: cv, c: voice },
      { a: 4 },
    );
    expect(out.answers).toEqual([
      { questionId: "a", value: "Oui, 5 ans", typing: { pasted: 40 } },
      { questionId: "b", value: "file:0" },
      { questionId: "c", value: "file:1" },
    ]);
    expect(out.answerFiles).toEqual([cv, voice]);
  });
});

describe("sent here", () => {
  it("remembers an application in this tab's store", () => {
    const map = new Map<string, string>();
    const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
    expect(wasSentHere(store, "kamoa", "RBT-1")).toBe(false);
    markSentHere(store, "kamoa", "RBT-1");
    expect(wasSentHere(store, "kamoa", "RBT-1")).toBe(true);
    expect(wasSentHere(null, "kamoa", "RBT-1")).toBe(false);
  });
});

describe("contractLabel", () => {
  it("keeps the acronyms and writes the words in lower case", () => {
    expect(contractLabel("CDI")).toBe("CDI");
    expect(contractLabel("CDD")).toBe("CDD");
    expect(contractLabel("CONSULTANT")).toBe("Consultant");
    expect(contractLabel("INTERIM")).toBe("Intérim");
  });
});

describe("parseDescription sections", () => {
  it("finds the ad's section titles and its « Label : » sub-titles", () => {
    const text = [
      "Qui sommes-nous",
      "ZuaFood, association, Congo-Kinshasa (RDC).",
      "",
      "Profil recherché",
      "Expérience :",
      "- Expérience de SAGE : obligatoire",
      "Pour postuler",
      "Postulez directement en ligne sur Rabotka.",
    ].join("\n");
    expect(parseDescription(text).map((b) => b.kind)).toEqual([
      "heading",
      "text",
      "heading",
      "subheading",
      "list",
      "heading",
      "text",
    ]);
    expect(parseDescription("Expérience :")[0]).toEqual({ kind: "subheading", text: "Expérience" });
  });
});
