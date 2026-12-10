import { RabotkaBaseController } from "./base-controller";

/**
 * « Références » a business asked of this worker: they name the people, each
 * gets a short questionnaire by e-mail. The signed link is the key.
 */
export type RefereeState = "WAITING" | "DONE" | "CLOSED";

export type NamedReferee = { name: string; relationship: string; company: string | null; status: RefereeState };

export type WorkerReferences = {
  business: { name: string; logoUrl: string | null };
  jobTitle: string;
  asked: number;
  references: NamedReferee[];
  /** How many more they may name now; 0 once the application ended. */
  room: number;
  open: boolean;
};

export type RefereeInput = { name: string; email: string; relationship: string; company?: string | null };

const path = (token: string) => `/public/applications/${encodeURIComponent(token)}/references`;

export const workerReferencesKey = (token: string) => ["worker-references", token];

class ReferencesController extends RabotkaBaseController {
  async find(token: string): Promise<WorkerReferences> {
    try {
      return await this.get<WorkerReferences>(path(token));
    } catch (error) {
      this.handleError(error);
    }
  }

  async add(token: string, referees: RefereeInput[]): Promise<WorkerReferences> {
    try {
      return await this.post<WorkerReferences>(path(token), { referees });
    } catch (error) {
      this.handleError(error);
    }
  }
}

const controller = new ReferencesController();

export const getWorkerReferences = controller.find.bind(controller);
export const addWorkerReferences = controller.add.bind(controller);
