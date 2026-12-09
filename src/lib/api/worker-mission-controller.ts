import { RabotkaBaseController } from "./base-controller";
import { isNotFound } from "./errors";
import type { EmploymentTypeValue } from "@/lib/employment-type";
import type { JobOfferStatus } from "./job-offer-controller";

/**
 * The worker's own side of a contact unlock.
 *
 * Both parties pay separately and the contacts are only released once both
 * have — so `workerPaid` is the only thing that says whether *this* worker
 * still owes anything. The application stays WAITING_PAYMENT until the other
 * side pays too, which is not the same question.
 *
 * Declared here because it was referenced by three methods and defined
 * nowhere, leaving them all as `Cannot find name` errors — which is how the
 * mission screen came to offer "Payer ma part" to a worker who had paid.
 */
export type WorkerUnlockState = {
  attemptId: string;
  status: string;
  workerFee: number;
  walletBalance: number;
  expiresAt: string | null;
  employerPaid: boolean;
  workerPaid: boolean;
};

/** What withdrawing right now would cost. Fetched before the confirm dialog. */
export type CancellationPreview = {
  wouldPenalize: boolean;
  penaltyFcfa: number;
  thresholdHours: number;
  scoreDeduction: number;
  /**
   * Reliability points THIS cancellation costs: the late deduction if late,
   * plus the any-cancellation one if the mission was accepted. Absent from an
   * older API — fall back to `scoreDeduction` when late.
   */
  totalScoreDeduction?: number;
  /** Every cancellation lowers the compatibility with this employer. */
  affectsCompatibility?: boolean;
  /**
   * The repeated-cancellation rule. Optional: a server older than the rule
   * leaves them out, and then nothing about suspension is shown.
   */
  countsTowardSuspension?: boolean;
  cancellationsInWindow?: number;
  suspensionThreshold?: number;
  windowDays?: number;
  wouldSuspend?: boolean;
  /** Counted cancellations left after this one, or null when the rule is off. */
  remainingBeforeSuspension?: number | null;
};

/** What it actually cost. `penaltyAmount` is null when none was applied. */
export type CancelResult = {
  success: boolean;
  penaltyApplied: boolean;
  penaltyAmount: number | null;
  /** This cancellation suspended the account (repeated cancellations). */
  suspended?: boolean;
};

export type WorkerMissionApplicationStatus =
  | "ACCEPTED"
  | "STARTED"
  | "END"
  | (string & {});

export type WorkerMissionEmployer = {
  id: string;
  firstName: string;
  lastName: string;
  reliabilityScore: number | null;
  avatarUrl: string | null;
  ratingAvg: number | null;
  ratingCount: number;
};

export type WorkerMission = {
  applicationId: string;
  applicationStatus: WorkerMissionApplicationStatus;
  assignmentStatus: string | null;
  ratedEmployer: boolean;
  contractId: string | null;
  jobOffer: {
    id: string;
    title: string;
    description: string;
    scheduledAt: string | null;
    employmentType: EmploymentTypeValue;
    amount: number | null;
    currency?: string;
    /** Null for a remote job, and for offers predating the address field. */
    address: string | null;
    isRemote: boolean;
    city: string | null;
    countryName: string | null;
    /** The employer's free-text practical instructions. */
    note: string | null;
    status: JobOfferStatus;
  };
  employer: WorkerMissionEmployer;
  /**
   * Your own answers to the offer's questions, as the recruiter reads them.
   * Sent on the detail only.
   */
  answers?: { label: string; kind: string; value: string }[];
};

export type WorkerMissionsResponse = {
  items: WorkerMission[];
  total: number;
};

// Backend returns the mission shape in camelCase already (mapped server-side),
// so these are pass-through calls.
class WorkerMissionController extends RabotkaBaseController {
  async getWorkerMissions(params?: {
    page?: number;
    pageSize?: number;
  }): Promise<WorkerMissionsResponse> {
    const pageSize = params?.pageSize ?? 20;
    const page = params?.page && params.page > 0 ? params.page : 0;
    try {
      return await this.get<WorkerMissionsResponse>(
        `/profile/worker/missions?page=${page}&pageSize=${pageSize}`,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /** Null when it is gone: deleted, or its offer was archived by an admin. */
  async getWorkerMission(id: string): Promise<WorkerMission | null> {
    try {
      return await this.get<WorkerMission>(`/profile/worker/missions/${id}`);
    } catch (error) {
      if (isNotFound(error)) return null;
      this.handleError(error);
    }
  }

  // Worker marks their side done and rates the employer (1–5).
  async completeWorkerMission(
    id: string,
    payload: { score: number },
  ): Promise<void> {
    try {
      await this.post<{ success: boolean }>(
        `/profile/worker/missions/${id}/complete`,
        payload,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * Worker rates the employer (1–5) without confirming anything.
   *
   * For CDD/CDI/STAGE, where the worker never confirms: the employer closes the
   * offer by confirming the hire, and `/complete` refuses these types outright.
   * On a MISSION use `completeWorkerMission` — there, confirming is the point.
   */
  async rateWorkerMission(
    id: string,
    payload: { score: number },
  ): Promise<void> {
    try {
      await this.post<{ success: boolean }>(
        `/profile/worker/missions/${id}/rate`,
        payload,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * Whether cancelling right now would cost the worker a penalty. Called before
   * showing the confirm dialog so the cost is never a surprise.
   */
  async getCancellationPreview(id: string): Promise<CancellationPreview> {
    try {
      return await this.get<CancellationPreview>(
        `/profile/worker/missions/${id}/cancellation-preview`,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async getWorkerUnlock(id: string): Promise<{ unlock: WorkerUnlockState | null }> {
    try {
      return await this.get<{ unlock: WorkerUnlockState | null }>(
        `/profile/worker/missions/${id}/unlock`,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async payWorkerUnlockWallet(
    id: string,
  ): Promise<{ unlock: WorkerUnlockState | null }> {
    try {
      return await this.post<{ unlock: WorkerUnlockState | null }>(
        `/profile/worker/missions/${id}/unlock/pay-wallet`,
        {},
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async payWorkerUnlockMobile(id: string): Promise<{ token: string }> {
    try {
      return await this.post<{ token: string }>(
        `/profile/worker/missions/${id}/unlock/pay-mobile`,
        {},
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  // Worker withdraws their own application / mission.
  async cancelWorkerMission(
    id: string,
    payload?: { reason?: string },
  ): Promise<CancelResult> {
    try {
      return await this.post<CancelResult>(
        `/profile/worker/missions/${id}/cancel`,
        payload ?? {},
      );
    } catch (error) {
      this.handleError(error);
    }
  }
}

export const {
  getWorkerMissions,
  getWorkerMission,
  completeWorkerMission,
  rateWorkerMission,
  getCancellationPreview,
  cancelWorkerMission,
  getWorkerUnlock,
  payWorkerUnlockWallet,
  payWorkerUnlockMobile,
} = new WorkerMissionController();
