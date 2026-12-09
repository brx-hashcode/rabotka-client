import type {
  PracticeDebrief,
  PracticeSession,
  PracticeState,
} from "@/lib/api/interview-practice-controller";

/** The page of the practice, for links and the pay page's way back. */
export const practicePath = (interviewId: string) =>
  `/entretiens/${interviewId}/entrainement`;

/** One session of the practice: its questions, or its debrief once done. */
export const practiceSessionPath = (interviewId: string, practiceId: string) =>
  `${practicePath(interviewId)}?seance=${encodeURIComponent(practiceId)}`;

/** What the worker can do now, as one action. */
export type PracticeAction =
  | { kind: "start" }
  | { kind: "resume"; practiceId: string }
  | { kind: "pay" }
  | { kind: "wait"; nextAt: string | null }
  | { kind: "closed" };

export function practiceAction(state: PracticeState): PracticeAction {
  switch (state.block) {
    case "CLOSED":
      return { kind: "closed" };
    case "IN_PROGRESS":
      return state.inProgressId
        ? { kind: "resume", practiceId: state.inProgressId }
        : { kind: "start" };
    case "DAILY_CAP":
      return { kind: "wait", nextAt: state.nextAt };
    case "PAY":
      return state.price ? { kind: "pay" } : { kind: "start" };
    default:
      return state.canStart ? { kind: "start" } : { kind: "closed" };
  }
}

/** The card shows when a session can be had, or past ones can be read. */
export function showPracticeCard(state: PracticeState | undefined): boolean {
  return !!state && (state.open || state.sessions.length > 0);
}

/** The line under the start button: what this session costs, in words. */
export function allowanceHint(state: PracticeState): string | null {
  if (!state.canStart) return null;
  if (state.left === null) {
    return "Séances gratuites, 3 par jour au plus.";
  }
  if (state.used === 0) return "Votre première séance est offerte.";
  if (state.left === 1) return "Il vous reste 1 séance.";
  if (state.left > 1) return `Il vous reste ${state.left} séances.`;
  return null;
}

const time = (d: Date) =>
  d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** « aujourd'hui à 14:30 », « demain à 09:05 », or « le 12 décembre à … ». */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (sameDay(d, now)) return `aujourd'hui à ${time(d)}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay(d, tomorrow)) return `demain à ${time(d)}`;
  const day = d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  return `le ${day} à ${time(d)}`;
}

/** A past session in the list: « 8 déc. à 14:30 ». */
export function formatSessionDate(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return `${day} à ${time(d)}`;
}

/** Where a session stands, as the page shows it. */
export type SessionStep =
  | { kind: "question"; index: number }
  | { kind: "debrief" };

export function sessionStep(session: PracticeSession): SessionStep {
  if (session.status === "DONE" || session.answered >= session.questions.length) {
    return { kind: "debrief" };
  }
  return { kind: "question", index: session.answered };
}

/** While the debrief is being written, the page asks again every few seconds. */
export function debriefPending(session: PracticeSession | undefined): boolean {
  return !!session && session.status === "DONE" && session.debriefStatus === "WRITING";
}

/** The voice used when the question has no recorded one. */
export function speechLang(language: PracticeSession["language"]): string {
  return language === "en" ? "en-GB" : "fr-FR";
}

/** A word for the score, never a judgement of the person. */
export function scoreWord(score: number): string {
  if (score >= 80) return "Très bonne préparation";
  if (score >= 60) return "Bonne préparation";
  if (score >= 40) return "Préparation à renforcer";
  return "Préparation à reprendre";
}

/**
 * What the device voice says when the bilan has no recorded voice: the
 * coach's spoken version, or the mark and the tips, worded as the backend
 * words them (practice-prompts `spokenDebrief`).
 */
export function debriefSpeech(
  debrief: PracticeDebrief,
  language: PracticeSession["language"],
): string {
  const spoken = debrief.spoken?.trim();
  if (spoken) return spoken;
  const fr = language === "fr";
  const ordinals = fr
    ? ["Premier conseil", "Deuxième conseil", "Troisième conseil"]
    : ["First tip", "Second tip", "Third tip"];
  const tips = debrief.tips.map(
    (tip, i) => `${ordinals[i] ?? ordinals[2]}${fr ? " : " : ": "}${tip}`,
  );
  return [
    fr
      ? `Votre note est de ${debrief.score} sur 100.`
      : `Your mark is ${debrief.score} out of 100.`,
    ...tips,
  ].join(" ");
}
