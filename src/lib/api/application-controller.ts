import { RabotkaBaseController } from "./base-controller";
import type { JobOfferStatus } from "./job-offer-controller";
import type { EmploymentTypeValue } from "@/lib/employment-type";

export type ApplicationStatus =
  | "PENDING"
  | "VIEWED"
  | "WAITING_PAYMENT"
  | "ACCEPTED"
  | "REJECTED"
  | "CANCELLED"
  | "STARTED"
  | "END";

export type ContactUnlockStatus =
  | "PENDING_BOTH"
  | "PENDING_EMPLOYER"
  | "PENDING_WORKER"
  | "UNLOCKED"
  | "EXPIRED"
  | "CONVERTED_TO_CREDIT";

export type ApplicationDetailApplication = {
  id: string;
  status: ApplicationStatus;
  createdAt: string;
  cancelledAt: string | null;
  /** Free-text motive the worker gave when withdrawing. Often absent. */
  cancellationReason: string | null;
  worker: {
    id: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    reliabilityScore: number | null;
    description: string | null;
    /** The worker's public LinkedIn profile, sent with every application. */
    linkedinUrl: string | null;
  };
  jobOffer: {
    id: string;
    title: string;
    /** Null for a CDI, CDD or stage — only a mission has a closing date. */
    scheduledAt: string | null;
    /** What to show in place of that date when there is none. */
    employmentType: EmploymentTypeValue;
    /** Null when the employer named no price — rendered as «À négocier». */
    amount: number | null;
    currency?: string;
    /** Null for a remote job — read through jobLocationLabel, not directly. */
    address: string | null;
    isRemote: boolean;
    city: string | null;
    countryName: string | null;
    status: JobOfferStatus;
  };
};

export type ApplicationUnlock = {
  attemptId: string;
  status: ContactUnlockStatus;
  employerFee: number;
  walletBalance: number;
  expiresAt: string;
  employerPaid: boolean;
  workerPaid: boolean;
};

/**
 * What accepting *would* cost, quoted before the acceptance is committed. Only
 * present while `unlock` is null — once the attempt exists, `unlock` carries the
 * real amount and this is null.
 */
export type ApplicationQuote = {
  employerFee: number;
  walletBalance: number;
};

export type ApplicationDetail = {
  application: ApplicationDetailApplication;
  unlock: ApplicationUnlock | null;
  quote: ApplicationQuote | null;
  workerSlug: string | null;
};

// Raw backend shapes (ApplicationWithOffer + unlock/contact) — snake_case.
type BackendApplication = {
  id: string;
  status: ApplicationStatus;
  created_at: string;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  worker?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string | null;
    reliability_score?: number | null;
    description?: string | null;
    linkedin_url?: string | null;
  };
  job_offer?: {
    id: string;
    title: string;
    scheduled_at: string | null;
    employment_type: EmploymentTypeValue;
    amount: number | null;
    currency?: string;
    address: string | null;
    is_remote: boolean;
    city: string | null;
    country_name: string | null;
    status: JobOfferStatus;
  };
};

type BackendDetail = {
  application: BackendApplication;
  unlock: {
    attemptId: string;
    status: ContactUnlockStatus;
    employerFee: number;
    walletBalance: number;
    expiresAt: string;
    employerPaid: boolean;
    workerPaid: boolean;
  } | null;
  quote?: { employerFee: number; walletBalance: number } | null;
  workerSlug?: string | null;
};

function mapApplication(a: BackendApplication): ApplicationDetailApplication {
  return {
    id: a.id,
    status: a.status,
    createdAt: a.created_at,
    cancelledAt: a.cancelled_at ?? null,
    cancellationReason: a.cancellation_reason ?? null,
    worker: {
      id: a.worker?.id ?? "",
      firstName: a.worker?.first_name ?? "",
      lastName: a.worker?.last_name ?? "",
      avatarUrl: a.worker?.avatar_url ?? null,
      reliabilityScore: a.worker?.reliability_score ?? null,
      description: a.worker?.description ?? null,
      linkedinUrl: a.worker?.linkedin_url ?? null,
    },
    jobOffer: {
      id: a.job_offer?.id ?? "",
      title: a.job_offer?.title ?? "",
      // null, not "" / 0: the display helpers distinguish "absent" from a real
      // value, and «0 FCFA» for an open price is what this used to produce.
      scheduledAt: a.job_offer?.scheduled_at ?? null,
      employmentType: a.job_offer?.employment_type ?? "MISSION",
      amount: a.job_offer?.amount ?? null,
      currency: a.job_offer?.currency ?? "XAF",
      address: a.job_offer?.address ?? null,
      isRemote: a.job_offer?.is_remote ?? false,
      city: a.job_offer?.city ?? null,
      countryName: a.job_offer?.country_name ?? null,
      status: (a.job_offer?.status ?? "ACTIVE") as JobOfferStatus,
    },
  };
}

function mapDetail(d: BackendDetail): ApplicationDetail {
  return {
    application: mapApplication(d.application),
    unlock: d.unlock,
    quote: d.quote ?? null,
    workerSlug: d.workerSlug ?? null,
  };
}

class ApplicationController extends RabotkaBaseController {
  async getApplication(id: string): Promise<ApplicationDetail> {
    try {
      const res = await this.get<BackendDetail>(`/profile/applications/${id}`);
      return mapDetail(res);
    } catch (error) {
      this.handleError(error);
    }
  }

  async acceptApplication(id: string): Promise<ApplicationDetail> {
    try {
      const res = await this.post<BackendDetail>(
        `/profile/applications/${id}/accept`,
      );
      return mapDetail(res);
    } catch (error) {
      this.handleError(error);
    }
  }

  async rejectApplication(
    id: string,
    reason?: string,
  ): Promise<{ application: ApplicationDetailApplication }> {
    try {
      const res = await this.post<{ application: BackendApplication }>(
        `/profile/applications/${id}/reject`,
        reason ? { reason } : {},
      );
      return { application: mapApplication(res.application) };
    } catch (error) {
      this.handleError(error);
    }
  }

  async payUnlockWallet(id: string): Promise<ApplicationDetail> {
    try {
      const res = await this.post<BackendDetail>(
        `/profile/applications/${id}/unlock/pay-wallet`,
      );
      return mapDetail(res);
    } catch (error) {
      this.handleError(error);
    }
  }

  async payUnlockMobile(id: string): Promise<{ token: string }> {
    try {
      return await this.post<{ token: string }>(
        `/profile/applications/${id}/unlock/pay-mobile`,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  // Employer rates the worker (1–5, optional note). Does NOT complete the
  // mission — only the worker can confirm that, and this 400s until they have.
  async rateWorker(
    id: string,
    payload: { score: number; note?: string },
  ): Promise<void> {
    try {
      await this.post<{ success: boolean }>(
        `/profile/applications/${id}/rate`,
        payload,
      );
    } catch (error) {
      this.handleError(error);
    }
  }
}

export const {
  getApplication,
  acceptApplication,
  rejectApplication,
  payUnlockWallet,
  payUnlockMobile,
  rateWorker,
} = new ApplicationController();
