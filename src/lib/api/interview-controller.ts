import { config } from "@/config";
import { BaseController } from "mvc-front-sdk";

export type InterviewMode = "IN_PERSON" | "PHONE" | "VIDEO";
export type InterviewStatus =
  | "PENDING"
  | "CONFIRMED"
  | "DECLINED"
  | "RESCHEDULE_REQUESTED"
  | "CANCELLED";
export type InterviewAnswer = "CONFIRMED" | "DECLINED" | "RESCHEDULE_REQUESTED";

/** An interview of one of the worker's applications (GET /profile/interviews/:id). */
export type WorkerInterview = {
  id: string;
  applicationId: string | null;
  businessName: string;
  businessLogoUrl: string | null;
  jobTitle: string;
  startsAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  /** The address, the call link, or the phone number, by mode. */
  location: string | null;
  message: string | null;
  status: InterviewStatus;
  responseNote: string | null;
  /** The times offered, when the business proposed several. */
  options: { id: string; startsAt: string }[];
  past: boolean;
};

export class InterviewController extends BaseController {
  constructor() {
    super(config.apiUrl);
  }

  async getInterview(id: string): Promise<WorkerInterview> {
    try {
      return await this.apiService.get<WorkerInterview>(
        `/profile/interviews/${encodeURIComponent(id)}`,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async getApplicationInterviews(applicationId: string): Promise<WorkerInterview[]> {
    try {
      return await this.apiService.get<WorkerInterview[]>(
        `/profile/interviews?applicationId=${encodeURIComponent(applicationId)}`,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async answerInterview(
    id: string,
    answer: InterviewAnswer,
    note?: string,
    slotId?: string,
  ): Promise<WorkerInterview> {
    try {
      return await this.apiService.post<WorkerInterview>(
        `/profile/interviews/${encodeURIComponent(id)}/answer`,
        { answer, ...(note ? { note } : {}), ...(slotId ? { slotId } : {}) },
      );
    } catch (error) {
      this.handleError(error);
    }
  }
}

export const { getInterview, getApplicationInterviews, answerInterview } =
  new InterviewController();
