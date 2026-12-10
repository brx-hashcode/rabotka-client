import { config } from "@/config";
import { RabotkaBaseController } from "./base-controller";

/**
 * « Test pratique » a business sent this worker. The signed link is the key
 * (no account needed), the same public routes as a careers-page candidate's.
 */
export type TestQuestion =
  | { kind: "CHOICE"; label: string; options: string[] }
  | { kind: "YES_NO" | "NUMBER"; label: string };

export type PracticalTestView = {
  /** TODO: not started; STARTED; DONE: handed in; CLOSED: lapsed or the application ended. */
  state: "TODO" | "STARTED" | "DONE" | "CLOSED";
  business: { name: string; logoUrl: string | null };
  jobTitle: string;
  questionCount: number;
  timeLimitMinutes: number | null;
  expiresAt: string;
  deadlineAt: string | null;
  /** Only once started, never the right answers. */
  questions: TestQuestion[] | null;
  /** One per question: the option index, "yes"/"no", or the number typed. */
  answers: (string | null)[] | null;
  /** Times they left the screen; at `leaveLimit` the test ends. */
  leftCount: number;
  leaveLimit: number;
  /** Why it ended, once DONE. */
  endedBy: "SUBMITTED" | "TIME_UP" | "LEFT_PAGE" | null;
};

const path = (token: string) => `/public/careers/status/${encodeURIComponent(token)}/test`;

export const practicalTestKey = (token: string) => ["practical-test", token];

class PracticalTestController extends RabotkaBaseController {
  async take(token: string): Promise<PracticalTestView> {
    try {
      return await this.get<PracticalTestView>(path(token));
    } catch (error) {
      this.handleError(error);
    }
  }

  async start(token: string): Promise<PracticalTestView> {
    try {
      return await this.post<PracticalTestView>(`${path(token)}/start`, {});
    } catch (error) {
      this.handleError(error);
    }
  }

  async save(token: string, answers: string[]): Promise<{ savedAt: string }> {
    try {
      return await this.put<{ savedAt: string }>(`${path(token)}/answers`, { answers });
    } catch (error) {
      this.handleError(error);
    }
  }

  async submit(token: string, answers: string[]): Promise<PracticalTestView> {
    try {
      return await this.post<PracticalTestView>(`${path(token)}/submit`, { answers });
    } catch (error) {
      this.handleError(error);
    }
  }
}

const controller = new PracticalTestController();

export const getPracticalTest = controller.take.bind(controller);
export const startPracticalTest = controller.start.bind(controller);
export const savePracticalTest = controller.save.bind(controller);
export const submitPracticalTest = controller.submit.bind(controller);

/**
 * The worker left the screen: sent as it hides, with `keepalive` so it still
 * arrives when WhatsApp's browser is closed or the page reloads. The answers
 * ride along.
 */
export async function leavePracticalTest(token: string, answers: string[]): Promise<PracticalTestView> {
  const res = await fetch(`${config.apiUrl}${path(token)}/left`, {
    method: "POST",
    keepalive: true,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers }),
  });
  if (!res.ok) throw new Error(`left: ${res.status}`);
  return (await res.json()) as PracticalTestView;
}
