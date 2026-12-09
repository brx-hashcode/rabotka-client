import { config } from "@/config";
import { RabotkaBaseController } from "./base-controller";

/** Why no new session can start, if none can. */
export type PracticeBlock = "CLOSED" | "IN_PROGRESS" | "DAILY_CAP" | "PAY";
export type PracticeLanguage = "fr" | "en";

export type PracticeSessionSummary = {
  id: string;
  createdAt: string;
  status: "IN_PROGRESS" | "DONE";
  score: number | null;
};

/** « S'entraîner à l'entretien » for one interview (GET …/practice). */
export type PracticeState = {
  open: boolean;
  used: number;
  bought: number;
  /** Sessions that can start without paying; null: no price, free. */
  left: number | null;
  canStart: boolean;
  block: PracticeBlock | null;
  /** When the daily cap lets the next session start. */
  nextAt: string | null;
  language: PracticeLanguage;
  questions: number;
  maxSeconds: number;
  /** `label` is formatted by the backend: shown as is. */
  price: { amount: number; currency: string; label: string } | null;
  wallet: { enough: boolean } | null;
  inProgressId: string | null;
  sessions: PracticeSessionSummary[];
};

export type PracticeDebrief = {
  score: number;
  answers: { good: string; improve: string }[];
  tips: string[];
  /** The coach's spoken version (70-110 words); older bilans have none. */
  spoken?: string;
};

/** One session as the worker sees it. */
/** An answer taken: the session as it now is, and what the recruiter says to it before the next question. */
export type PracticeAnswered = PracticeSession & {
  /** « Merci, c'est très clair. »; null: the answer was already taken (a retry). */
  reaction: string | null;
};

export type PracticeSession = {
  id: string;
  status: "IN_PROGRESS" | "DONE";
  language: PracticeLanguage;
  createdAt: string;
  finishedAt: string | null;
  questions: {
    index: number;
    text: string;
    answer: { transcript: string; seconds: number } | null;
  }[];
  answered: number;
  debrief: PracticeDebrief | null;
  debriefStatus: "WRITING" | "DONE" | "FAILED" | null;
};

/**
 * An API failure that keeps its HTTP status: the practice tells a refused
 * start (409) from a voice or transcription outage (503, worth retrying).
 * `status` is 0 when no response came back.
 */
export class PracticeRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "PracticeRequestError";
  }
}

function withStatus(error: unknown): never {
  if (error instanceof Error) {
    const status =
      "statusCode" in error && typeof error.statusCode === "number"
        ? error.statusCode
        : 0;
    throw new PracticeRequestError(error.message, status);
  }
  throw error;
}

const base = (id: string) => `/profile/interviews/${encodeURIComponent(id)}/practice`;

export class InterviewPracticeController extends RabotkaBaseController {
  async getPracticeState(interviewId: string): Promise<PracticeState> {
    try {
      return await this.get<PracticeState>(base(interviewId));
    } catch (error) {
      this.handleError(error);
    }
  }

  /** Starts a session, or resumes the one under way. Takes a few seconds. */
  async startPractice(interviewId: string): Promise<PracticeSession> {
    try {
      return await this.post<PracticeSession>(base(interviewId));
    } catch (error) {
      withStatus(error);
    }
  }

  async getPracticeSession(
    interviewId: string,
    practiceId: string,
  ): Promise<PracticeSession> {
    try {
      return await this.get<PracticeSession>(
        `${base(interviewId)}/${encodeURIComponent(practiceId)}`,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * A question said aloud, as an MP3; null when there is no voice for it
   * (the page then uses the device's own). The SDK only reads JSON, so the
   * same signed-in request is made here with the session cookie.
   */
  async getQuestionAudio(
    interviewId: string,
    practiceId: string,
    index: number,
  ): Promise<Blob | null> {
    const res = await fetch(
      `${config.apiUrl}${base(interviewId)}/${encodeURIComponent(practiceId)}/questions/${index}/audio`,
      { credentials: "include" },
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new PracticeRequestError("Voix indisponible", res.status);
    return res.blob();
  }

  /** The bilan said aloud, as an MP3; null when there is no voice for it. */
  async getDebriefAudio(interviewId: string, practiceId: string): Promise<Blob | null> {
    const res = await fetch(
      `${config.apiUrl}${base(interviewId)}/${encodeURIComponent(practiceId)}/debrief/audio`,
      { credentials: "include" },
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new PracticeRequestError("Voix indisponible", res.status);
    return res.blob();
  }

  /** What the recruiter says to an answer, as an MP3; null when there is no voice for it. */
  async getReactionAudio(
    interviewId: string,
    practiceId: string,
    index: number,
  ): Promise<Blob | null> {
    const res = await fetch(
      `${config.apiUrl}${base(interviewId)}/${encodeURIComponent(practiceId)}/answers/${index}/reaction/audio`,
      { credentials: "include" },
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new PracticeRequestError("Voix indisponible", res.status);
    return res.blob();
  }

  /** An answer: the recording, transcribed in the request. */
  async sendPracticeAnswer(
    interviewId: string,
    practiceId: string,
    index: number,
    file: File,
    seconds: number,
  ): Promise<PracticeAnswered> {
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("seconds", String(Math.max(0, Math.round(seconds))));
      return await this.post<PracticeAnswered>(
        `${base(interviewId)}/${encodeURIComponent(practiceId)}/answers/${index}`,
        form,
      );
    } catch (error) {
      withStatus(error);
    }
  }

  /** One more session, from the wallet: the new state. */
  async buyPracticeWithWallet(interviewId: string): Promise<PracticeState> {
    try {
      return await this.post<PracticeState>(`${base(interviewId)}/buy-with-wallet`);
    } catch (error) {
      this.handleError(error);
    }
  }

  /** One more session, by mobile money: the token of the pay page. */
  async buyPractice(interviewId: string): Promise<{ payToken: string }> {
    try {
      return await this.post<{ payToken: string }>(`${base(interviewId)}/buy`);
    } catch (error) {
      this.handleError(error);
    }
  }
}

export const {
  getPracticeState,
  startPractice,
  getPracticeSession,
  getQuestionAudio,
  getDebriefAudio,
  getReactionAudio,
  sendPracticeAnswer,
  buyPracticeWithWallet,
  buyPractice,
} = new InterviewPracticeController();
