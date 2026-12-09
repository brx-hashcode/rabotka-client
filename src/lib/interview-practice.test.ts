// @vitest-environment node
import { describe, expect, it } from "vitest";

import type {
  PracticeSession,
  PracticeState,
} from "@/lib/api/interview-practice-controller";
import {
  allowanceHint,
  debriefPending,
  debriefSpeech,
  formatWhen,
  practiceAction,
  practicePath,
  practiceSessionPath,
  sessionStep,
  showPracticeCard,
  speechLang,
} from "./interview-practice";

const state = (over: Partial<PracticeState> = {}): PracticeState => ({
  open: true,
  used: 0,
  bought: 0,
  left: 1,
  canStart: true,
  block: null,
  nextAt: null,
  language: "fr",
  questions: 5,
  maxSeconds: 120,
  price: { amount: 500, currency: "XAF", label: "500 FCFA" },
  wallet: { enough: true },
  inProgressId: null,
  sessions: [],
  ...over,
});

const session = (over: Partial<PracticeSession> = {}): PracticeSession => ({
  id: "s1",
  status: "IN_PROGRESS",
  language: "fr",
  createdAt: "2026-12-08T10:00:00.000Z",
  finishedAt: null,
  questions: [0, 1, 2, 3, 4].map((index) => ({
    index,
    text: `Question ${index}`,
    answer: null,
  })),
  answered: 0,
  debrief: null,
  debriefStatus: null,
  ...over,
});

describe("practiceAction", () => {
  it("starts when nothing blocks", () => {
    expect(practiceAction(state())).toEqual({ kind: "start" });
  });

  it("resumes the session under way", () => {
    expect(
      practiceAction(
        state({ canStart: false, block: "IN_PROGRESS", inProgressId: "p1" }),
      ),
    ).toEqual({ kind: "resume", practiceId: "p1" });
  });

  it("asks to pay, with a price only", () => {
    expect(practiceAction(state({ canStart: false, block: "PAY", left: 0 }))).toEqual({
      kind: "pay",
    });
    expect(
      practiceAction(state({ canStart: false, block: "PAY", price: null })),
    ).toEqual({ kind: "start" });
  });

  it("waits for the daily cap, and says until when", () => {
    expect(
      practiceAction(
        state({ canStart: false, block: "DAILY_CAP", nextAt: "2026-12-09T10:00:00Z" }),
      ),
    ).toEqual({ kind: "wait", nextAt: "2026-12-09T10:00:00Z" });
  });

  it("offers nothing once closed", () => {
    expect(practiceAction(state({ open: false, canStart: false, block: "CLOSED" }))).toEqual({
      kind: "closed",
    });
  });
});

describe("showPracticeCard", () => {
  it("hides the card when closed with no past session", () => {
    expect(showPracticeCard(undefined)).toBe(false);
    expect(showPracticeCard(state({ open: false, block: "CLOSED" }))).toBe(false);
  });

  it("shows it while open, or closed with debriefs to read", () => {
    expect(showPracticeCard(state())).toBe(true);
    expect(
      showPracticeCard(
        state({
          open: false,
          block: "CLOSED",
          sessions: [{ id: "a", createdAt: "x", status: "DONE", score: 70 }],
        }),
      ),
    ).toBe(true);
  });
});

describe("allowanceHint", () => {
  it("says the first session is free", () => {
    expect(allowanceHint(state())).toBe("Votre première séance est offerte.");
  });

  it("says sessions are free where there is no price", () => {
    expect(allowanceHint(state({ left: null, price: null, used: 4 }))).toBe(
      "Séances gratuites, 3 par jour au plus.",
    );
  });

  it("counts the sessions left", () => {
    expect(allowanceHint(state({ used: 1, left: 1 }))).toBe("Il vous reste 1 séance.");
    expect(allowanceHint(state({ used: 1, left: 2 }))).toBe("Il vous reste 2 séances.");
  });

  it("says nothing when no session can start", () => {
    expect(allowanceHint(state({ canStart: false, block: "PAY", left: 0 }))).toBeNull();
  });
});

describe("formatWhen", () => {
  const now = new Date(2026, 11, 8, 9, 0);

  it("says today, tomorrow, or the date", () => {
    expect(formatWhen(new Date(2026, 11, 8, 14, 30).toISOString(), now)).toBe(
      "aujourd'hui à 14:30",
    );
    expect(formatWhen(new Date(2026, 11, 9, 9, 5).toISOString(), now)).toBe(
      "demain à 09:05",
    );
    expect(formatWhen(new Date(2026, 11, 12, 18, 0).toISOString(), now)).toBe(
      "le 12 décembre à 18:00",
    );
  });

  it("crosses a month end", () => {
    const end = new Date(2026, 11, 31, 22, 0);
    expect(formatWhen(new Date(2027, 0, 1, 8, 0).toISOString(), end)).toBe(
      "demain à 08:00",
    );
  });
});

describe("sessionStep", () => {
  it("resumes at the first unanswered question", () => {
    expect(sessionStep(session())).toEqual({ kind: "question", index: 0 });
    expect(sessionStep(session({ answered: 3 }))).toEqual({ kind: "question", index: 3 });
  });

  it("shows the debrief once done", () => {
    expect(sessionStep(session({ status: "DONE", answered: 5 }))).toEqual({
      kind: "debrief",
    });
    expect(sessionStep(session({ answered: 5 }))).toEqual({ kind: "debrief" });
  });
});

describe("debriefPending", () => {
  it("asks again only while the debrief is being written", () => {
    expect(debriefPending(undefined)).toBe(false);
    expect(debriefPending(session())).toBe(false);
    expect(debriefPending(session({ status: "DONE", debriefStatus: "WRITING" }))).toBe(true);
    expect(debriefPending(session({ status: "DONE", debriefStatus: "DONE" }))).toBe(false);
    expect(debriefPending(session({ status: "DONE", debriefStatus: "FAILED" }))).toBe(false);
  });
});

describe("paths and voice", () => {
  it("builds the practice links", () => {
    expect(practicePath("i1")).toBe("/entretiens/i1/entrainement");
    expect(practiceSessionPath("i1", "s 1")).toBe("/entretiens/i1/entrainement?seance=s%201");
  });

  it("picks the device voice by language", () => {
    expect(speechLang("fr")).toBe("fr-FR");
    expect(speechLang("en")).toBe("en-GB");
  });
});

describe("debriefSpeech", () => {
  const debrief = {
    score: 72,
    answers: [],
    tips: ["Soyez concret.", "Parlez plus lentement.", "Préparez une question."],
  };

  it("says the coach's spoken bilan when there is one", () => {
    expect(debriefSpeech({ ...debrief, spoken: "  Bravo, 72 sur 100. " }, "fr")).toBe(
      "Bravo, 72 sur 100.",
    );
  });

  it("says the mark and the tips otherwise, as the backend does", () => {
    expect(debriefSpeech(debrief, "fr")).toBe(
      "Votre note est de 72 sur 100. Premier conseil : Soyez concret. Deuxième conseil : Parlez plus lentement. Troisième conseil : Préparez une question.",
    );
    expect(debriefSpeech({ ...debrief, spoken: " ", tips: ["Be specific."] }, "en")).toBe(
      "Your mark is 72 out of 100. First tip: Be specific.",
    );
  });
});
