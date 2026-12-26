import type { EmploymentTypeValue } from "@/lib/employment-type";
import type { DocumentType } from "@/lib/kyc-document-types";
import { RabotkaBaseController } from "./base-controller";
import { config } from "@/config";

/** Where a person's identity verification stands. */
export type VerificationStatus =
  | "NOT_SUBMITTED"
  | "PENDING"
  | "VERIFIED"
  | "REJECTED";

/** A full set of identity documents, each pre-uploaded with `uploadMyKycFile`. */
export type SubmitKycPayload = {
  documentType: DocumentType;
  kycDocumentUrl: string;
  kycDocumentKey?: string;
  kycDocumentBackUrl?: string;
  kycDocumentBackKey?: string;
  kycSelfieUrl: string;
  kycSelfieKey?: string;
};

export type CreateProfilePayload = {
  /** From the phone verification (verifySignupOtp), for this `phone`. */
  signupToken: string;
  firstName: string;
  lastName: string;
  /**
   * Optional: most of the informal sector signs up with a phone and no email.
   * `phone` is the identity signup proves, and every notification goes there.
   * Omitted rather than sent empty — see the note in `use-onboarding-mutation`.
   */
  email?: string;
  phone: string;
  /**
   * Optional second number to be reached on, when the WhatsApp number is not
   * one the person answers calls on. Omitted when they gave only one.
   */
  directPhone?: string;
  countryCode: string;
  countryName: string;
  city: string;
  address: string;
  description: string;
  profileType: "WORKER" | "EMPLOYER" | "";
  categoryIds?: string[];
  // The identity documents: all of them, or none (« Plus tard »: the account
  // is created with nothing to review, and they are sent later through
  // `submitMyKyc`). The backend refuses half a set.
  documentType?: DocumentType;
  kycDocumentUrl?: string;
  // Omitted for a PASSPORT, which has no back to photograph. The backend
  // discards it if sent alongside one.
  kycDocumentBackUrl?: string;
  kycSelfieUrl?: string;
  // Storage keys returned alongside the urls above. Optional because the
  // backend still accepts profiles without them — a client that predates this
  // change keeps working, and its rows get picked up by the backfill.
  kycDocumentKey?: string;
  kycDocumentBackKey?: string;
  kycSelfieKey?: string;
  readAndApprovedPolicies: boolean;
  // Parrainage. Omitted entirely when the user answered "non" or left the field
  // empty — the backend treats an unknown code as no code, but sending a blank
  // one would still record a source we never actually observed.
  referralCode?: string;
  referralSource?: "LINK" | "MANUAL_CODE";
};

export type CreateProfileResponse = {
  message: string;
  creditedBalance: number;
};

export type ProfileMeResponse = {
  id: string;
  firstName: string;
  lastName: string;
  /** Null for the majority, who sign up with a phone and no email. */
  email: string | null;
  phone: string;
  /** Optional second number. Null for the majority who gave only one. */
  directPhone: string | null;
  address: string;
  countryCode: string | null;
  countryName: string | null;
  city: string | null;
  description: string;
  profileType: "WORKER" | "EMPLOYER";
  status: "PENDING_ACTIVATION" | "ACTIVE" | "SUSPENDED" | "BANNED";
  /**
   * NOT_SUBMITTED: signed up without identity documents (« Plus tard »);
   * nothing is under review until they are sent. PENDING: sent, waiting for a
   * reviewer.
   */
  verificationStatus: VerificationStatus;
  /**
   * May apply, publish and reach contacts: verified, or unverified while the
   * admin lets unverified profiles work. The backend decides; gate on this,
   * not on `verificationStatus`. Absent from an older API.
   */
  canWork?: boolean;
  /** The reviewer's words on a refusal; null otherwise. */
  rejectionReason?: string | null;
  reliabilityScore: number | null;
  whatsappConnected: boolean;
  avatarUrl: string | null;
  firstLogin: boolean;
  createdAt: string;
  jobOffersCount: number;
  applicationsCount: number;
  penaltiesCount: number;
  unpaidPenaltiesCount: number;
  walletBalance: number;
  categoryIds: string[];
  categoryNames: string[];
  /** Average of the ratings received; null before the first one. */
  ratingAvg?: number | null;
  ratingCount?: number;
  /** The public portfolio's slug (`/p/:slug`); null until one is minted. */
  portfolioSlug?: string | null;
  /**
   * The person's other account on the same WhatsApp number (at most one
   * worker and one employer): empty, or that one. Absent from an older API.
   */
  linkedAccounts?: LinkedAccount[];
  /** The account type the person may still add, or null. */
  canAddAccountType?: AccountType | null;
};

export type AccountType = "WORKER" | "EMPLOYER";

export type LinkedAccount = {
  id: string;
  profileType: AccountType;
  status: ProfileMeResponse["status"];
  verificationStatus: VerificationStatus;
  /** Each account keeps its own name and photo. */
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
};

export type AddAccountPayload = {
  profileType: AccountType;
  description?: string;
  categoryIds?: string[];
  /** The current photo (default) or none; a different one is uploaded after. */
  avatar?: "SAME" | "NONE";
};

export type UpdateProfilePayload = {
  firstName?: string;
  lastName?: string;
  description?: string;
  address?: string;
  countryCode?: string;
  countryName?: string;
  city?: string;
  categoryIds?: string[];
  /**
   * Optional second number. Send "" to clear it.
   *
   * Editable here, unlike the WhatsApp number: nothing authenticates against a
   * direct line, so it changes like an address does. Changing the WhatsApp
   * number goes through `requestPhoneChange` / `confirmPhoneChange` instead,
   * because it is the login identity.
   */
  directPhone?: string;
  /**
   * Optional, and editable here for the same reason `directPhone` is: nothing
   * authenticates against it. Email is optional at signup, so this is how
   * someone adds one later or drops one that has gone stale. Send "" to clear.
   */
  email?: string;
};

export type UpdateAvatarResponse = {
  avatarUrl: string;
};

export type ProfilePenaltyItem = {
  id: string;
  amount: number;
  reason: string | null;
  appliedAt: string;
  paidAt: string | null;
  applicationId: string;
  jobOfferTitle?: string;
};

export type PenaltiesDue = {
  count: number;
  totalAmount: number;
  walletBalance: number;
};

export type ProfileApplicationItem = {
  id: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED";
  createdAt: string;
  contractId: string | null;
  jobOffer: {
    id: string;
    title: string;
    /** Null for a CDI, CDD or stage — only a mission has a closing date. */
    scheduledAt: string | null;
    employmentType: EmploymentTypeValue;
    /** Null when the employer named no price — rendered as «À négocier». */
    amount: number | null;
    currency?: string;
    /** Null for a remote job — read through jobLocationLabel, not directly. */
    address: string | null;
    isRemote: boolean;
    city: string | null;
    countryName: string | null;
    status: string;
  };
};

export type ProfileApplicationsResponse = {
  data: ProfileApplicationItem[];
  total: number;
  page: number;
  limit: number;
};

/** What an invoice was paid for (backend enum InvoiceReason). */
export type InvoiceReason =
  | "CONTACT_UNLOCK"
  | "PENALTY"
  | "WALLET_TOP_UP"
  | "BUSINESS_SUBSCRIPTION"
  | "BUSINESS_CREDIT_PACK"
  | "INTERVIEW_PRACTICE"
  | "OTHER";

export type InvoiceItem = {
  id: string;
  /** The payment request it was issued for, when it came from one. */
  paymentRequestId: string | null;
  /** The price in XAF (the books). */
  amount: string;
  /** What the network was charged when not that price (USD in the DRC), else null. */
  chargedCurrency: string | null;
  chargedAmount: string | null;
  reason: InvoiceReason;
  status: "PENDING_DOWNLOAD" | "DOWNLOADED";
  createdAt: string;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
};

export type ContactedProfile = {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  description: string;
  address: string;
  categories: string[];
  reliabilityScore: number | null;
  ratingAvg: number | null;
  ratingCount: number;
  portfolioSlug: string | null;
  phone: string;
  /**
   * Null when the worker has no email — the phone is what the payment really
   * bought, and it is never null.
   */
  email: string | null;
  origin: "RECOMMENDATION" | "MISSION";
  unlockedAt: string;
  jobTitle: string | null;
};


export type SignupWho = {
  firstName?: string;
  lastName?: string;
  profileType?: "WORKER" | "EMPLOYER";
};

/** The sign-up screens the app reports reaching, past the number check. */
export type SignupProgressStage = "DOCUMENTS" | "CONFIRMATION";

class ProfileController extends RabotkaBaseController {
  /**
   * Pre-uploads a single KYC file (document or selfie) and returns its public
   * URL. Called per-file during onboarding step 3 so the final createProfile
   * request carries only URLs, not file bytes.
   */
  /**
   * The `key` is what makes the file readable later. KYC documents now live in
   * a private bucket and are served through signed urls that expire after an
   * hour, so the admin has to re-sign on every view — and signing needs the
   * object key. The endpoint used to return only `url`, which is why
   * `storage_key` was NULL on every KYC row ever written.
   */
  async uploadKycFile(
    file: File,
    signupToken: string,
  ): Promise<{ url: string; key: string }> {
    try {
      const formData = new FormData();
      formData.append("file", file);

      // The API refuses KYC uploads without the token from the phone
      // verification: the route is open to anyone, and files are 10 MB.
      return await this.post<{ url: string; key: string }>(
        "/profile/kyc-upload",
        formData as unknown as Record<string, unknown>,
        { "x-signup-token": signupToken },
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * Signup step 1: a WhatsApp code to the number being registered. The name
   * and type ride along so the team can reach someone who stops before the
   * end — the server keeps them on the sign-up attempt only.
   */
  async sendSignupOtp(
    phone: string,
    who: SignupWho = {},
  ): Promise<{ success: boolean }> {
    try {
      return await this.post<{ success: boolean }>("/auth/signup/send-otp", {
        phone,
        ...(who.firstName ? { firstName: who.firstName } : {}),
        ...(who.lastName ? { lastName: who.lastName } : {}),
        ...(who.profileType ? { profileType: who.profileType } : {}),
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * A later sign-up screen was reached, for the drop-off view in the admin.
   * Best-effort: it never throws, and a sign-up never waits on it.
   */
  async reportSignupProgress(
    stage: SignupProgressStage,
    signupToken: string,
    profileType?: "WORKER" | "EMPLOYER",
  ): Promise<void> {
    try {
      await this.post(
        "/auth/signup/progress",
        { stage, ...(profileType ? { profileType } : {}) },
        { "x-signup-token": signupToken },
      );
    } catch {
      /* drop-off tracking only */
    }
  }

  /** Signup step 2: the code checks out → the token uploads and creation need. */
  async verifySignupOtp(
    phone: string,
    code: string,
  ): Promise<{ signupToken: string; expiresIn: number }> {
    try {
      return await this.post<{ signupToken: string; expiresIn: number }>(
        "/auth/signup/verify-otp",
        { phone, code },
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async createProfile(
    data: CreateProfilePayload,
  ): Promise<CreateProfileResponse> {
    try {
      return await this.post<CreateProfileResponse>(
        "/profile",
        data as unknown as Record<string, unknown>,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async getMe(): Promise<ProfileMeResponse> {
    try {
      return await this.get<ProfileMeResponse>("/profile/me");
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * `getMe` with the failure left intact.
   *
   * This call doubles as the session check, and telling "signed out" apart from
   * "the network dropped" decides whether the app redirects to /login or simply
   * retries. `handleError` rethrows every ApiError as a bare `Error`, dropping
   * the status code, so skipping it is the only way to keep that distinction —
   * see `isUnauthorized` in ./errors. Success is byte-identical to `getMe`.
   */
  getMeRaw(): Promise<ProfileMeResponse> {
    return this.get<ProfileMeResponse>("/profile/me");
  }

  async getPenalties(): Promise<ProfilePenaltyItem[]> {
    try {
      return await this.get<ProfilePenaltyItem[]>("/profile/penalties");
    } catch (error) {
      this.handleError(error);
    }
  }

  // What the payment-method chooser needs: amount owed + wallet balance.
  async getPenaltiesDue(): Promise<PenaltiesDue> {
    try {
      return await this.get<PenaltiesDue>("/profile/penalties/due");
    } catch (error) {
      this.handleError(error);
    }
  }

  // Settles all unpaid penalties from the profile's wallet balance.
  async payPenaltiesWithWallet(): Promise<{
    paidCount: number;
    totalAmount: number;
    reference: string;
  }> {
    try {
      return await this.post<{
        paidCount: number;
        totalAmount: number;
        reference: string;
      }>("/profile/penalties/pay/wallet", {});
    } catch (error) {
      this.handleError(error);
    }
  }

  // Starts a Mobile Money payment for ALL unpaid penalties; returns the token
  // that drives the shared /pay/:token screen (same one used for top-ups).
  async payPenaltiesWithMobile(): Promise<{ token: string }> {
    try {
      return await this.post<{ token: string }>(
        "/profile/penalties/pay/link",
        {},
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async getApplications(
    page: number = 1,
    limit: number = 10,
  ): Promise<ProfileApplicationsResponse> {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    try {
      return await this.get<ProfileApplicationsResponse>(
        `/profile/applications?${params.toString()}`,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * Step 1 of changing the WhatsApp number: send a code to the NEW handset.
   *
   * Writes nothing yet. The number is the login identity, so it only moves once
   * the code comes back — a typo committed straight away would send every
   * future login link to a number the user does not own.
   */
  async requestPhoneChange(newPhone: string): Promise<{ success: boolean }> {
    try {
      return await this.post<{ success: boolean }>("/profile/phone-change/request", {
        newPhone,
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  /** Step 2: hand back the code and commit the switch. */
  async confirmPhoneChange(
    code: string,
  ): Promise<{ success: boolean; phone: string }> {
    try {
      return await this.post<{ success: boolean; phone: string }>(
        "/profile/phone-change/confirm",
        { code },
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async updateProfile(data: UpdateProfilePayload): Promise<ProfileMeResponse> {
    try {
      return await this.patch<ProfileMeResponse>(
        "/profile",
        data as Record<string, unknown>,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /** One identity document file, sent by a signed-in person (Vérification d'identité). */
  async uploadMyKycFile(file: File): Promise<{ url: string; key: string }> {
    try {
      const formData = new FormData();
      formData.append("file", file);
      return await this.post<{ url: string; key: string }>(
        "/profile/me/kyc-upload",
        formData as unknown as Record<string, unknown>,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * Sends the uploaded set for verification: after signing up without it, or
   * after a rejection. The profile becomes PENDING.
   */
  /**
   * Adds the other account type on the same number. Names, number, photo,
   * verification and identity documents are the current account's.
   */
  async addAccount(
    payload: AddAccountPayload,
  ): Promise<{ id: string; profileType: AccountType }> {
    try {
      return await this.post<{ id: string; profileType: AccountType }>(
        "/profile/me/accounts",
        payload as unknown as Record<string, unknown>,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async submitMyKyc(
    payload: SubmitKycPayload,
  ): Promise<{ verificationStatus: VerificationStatus }> {
    try {
      return await this.post<{ verificationStatus: VerificationStatus }>(
        "/profile/me/kyc",
        payload as unknown as Record<string, unknown>,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /** The photo of the person's other account, from the account in use. */
  async updateLinkedAccountAvatar(
    accountId: string,
    file: File,
  ): Promise<UpdateAvatarResponse> {
    try {
      const formData = new FormData();
      formData.append("avatar", file);
      return await this.post<UpdateAvatarResponse>(
        `/profile/me/accounts/${encodeURIComponent(accountId)}/avatar`,
        formData,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async updateAvatar(file: File): Promise<UpdateAvatarResponse> {
    try {
      const formData = new FormData();
      formData.append("avatar", file);

      return await this.post<UpdateAvatarResponse>("/profile/avatar", formData);
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * Absolute URL of the platform agreement PDF.
   *
   * These download endpoints return a URL rather than a Blob on purpose.
   * Android WebView — which is what WhatsApp's in-app browser uses — cannot
   * resolve `blob:` URLs for download at all: its DownloadManager only gets
   * the placeholder URL, never the bytes, so the save silently fails. Handing
   * the browser a real HTTP URL (ideally via a genuine <a href> click) is the
   * only thing that can work there.
   *
   * No auth plumbing is needed: the endpoint is a GET, the CSRF guard ignores
   * GET/HEAD/OPTIONS, and the session cookie is SameSite=None in production —
   * so it rides along on a plain top-level navigation.
   */
  agreementDownloadUrl(): string {
    return `${config.apiUrl}/profile/agreement/download`;
  }

  /** Absolute URL of the profile's resume/CV PDF. See agreementDownloadUrl(). */
  resumeDownloadUrl(): string {
    return `${config.apiUrl}/profile/resume/download`;
  }

  /** Absolute URL of a signed work contract PDF. See agreementDownloadUrl(). */
  contractDownloadUrl(contractId: string): string {
    return `${config.apiUrl}/contracts/${encodeURIComponent(contractId)}/download`;
  }

  async markFirstLoginDone(): Promise<{ success: boolean }> {
    try {
      return await this.patch<{ success: boolean }>(
        "/profile/me/first-login-done",
        {},
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async getInvoices(): Promise<InvoiceItem[]> {
    try {
      return await this.get<InvoiceItem[]>("/invoices");
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * Everyone this recruiter has paid to reach — with the phone and email the
   * payment bought, which otherwise only ever existed in a WhatsApp message.
   */
  async getContactedProfiles(): Promise<ContactedProfile[]> {
    try {
      return await this.get<ContactedProfile[]>("/profile/contacts");
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * Sends an invoice PDF to the owner's own WhatsApp. The backend picks the
   * number (the profile's), never the client.
   */
  async sendInvoiceToWhatsApp(invoiceId: string): Promise<{ sent: true }> {
    try {
      return await this.post<{ sent: true }>(
        `/invoices/${encodeURIComponent(invoiceId)}/send-whatsapp`,
        {},
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  /** Absolute URL of an invoice PDF. See agreementDownloadUrl(). */
  invoiceDownloadUrl(invoiceId: string): string {
    return `${config.apiUrl}/invoices/${encodeURIComponent(invoiceId)}/download`;
  }
}

export const {
  getMe,
  getMeRaw,
  getPenalties,
  getPenaltiesDue,
  payPenaltiesWithWallet,
  payPenaltiesWithMobile,
  updateAvatar,
  updateLinkedAccountAvatar,
  updateProfile,
  requestPhoneChange,
  confirmPhoneChange,
  createProfile,
  uploadKycFile,
  uploadMyKycFile,
  submitMyKyc,
  addAccount,
  sendSignupOtp,
  verifySignupOtp,
  reportSignupProgress,
  getApplications,
  agreementDownloadUrl,
  resumeDownloadUrl,
  contractDownloadUrl,
  getInvoices,
  getContactedProfiles,
  invoiceDownloadUrl,
  sendInvoiceToWhatsApp,
  markFirstLoginDone,
} = new ProfileController();
