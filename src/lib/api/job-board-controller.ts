import { RabotkaBaseController } from "./base-controller";
import type { EmploymentTypeValue } from "@/lib/employment-type";

/*
 * « Offres d'emploi » (/job-board): the open offers of verified businesses,
 * for anyone, with no account. The list is `GET public/job-board`; an offer's
 * page and its application form use the careers endpoints the businesses'
 * own careers pages use (rabotka-business `careers-controller.ts`), so an
 * application from here reaches the business exactly like one from there.
 */

export type PaymentFlow = "TASK" | "HOURLY" | "DAILY" | "MONTHLY" | "YEARLY";

export type QuestionKind =
  | "YES_NO"
  | "CHOICE"
  | "SHORT_TEXT"
  | "LONG_TEXT"
  | "NUMBER"
  | "DATE"
  | "FILE"
  | "VOICE";

/** An offer as a card shows it. */
export type BoardOfferSummary = {
  reference: string;
  title: string;
  publishedAt: string;
  /** A few lines of its text. */
  summary: string | null;
  coverUrl: string | null;
  employmentType: EmploymentTypeValue;
  closesAt: string | null;
  isRemote: boolean;
  city: string | null;
  countryCode: string | null;
  countryName: string | null;
  /** Null: no number of posts set. */
  quantity: number | null;
  /** The pay, as the backend gives it; formatted here, never computed. */
  amount: number | null;
  currency: string;
  paymentFlow: PaymentFlow | null;
  category: { name: string; icon: string | null; slug: string } | null;
  /** Published within the last 7 days: « Nouveau ». */
  isNew: boolean;
  /** Days left to apply, rounded up; null: no closing date. */
  closesInDays: number | null;
};

export type BoardCompany = { slug: string; name: string; logoUrl: string | null };

export type BoardItem = BoardOfferSummary & {
  /** The offer's own language: « (H/F) » goes after a French title. */
  language?: "fr" | "en";
  company: BoardCompany;
};

export type BoardFacet<T = string> = { value: T; count: number };

export type BoardPage = {
  items: BoardItem[];
  /** Where the next page starts; null: this was the last. */
  nextCursor: string | null;
  /** What there is to filter on, over the whole board. */
  facets: {
    cities: BoardFacet[];
    contracts: BoardFacet<EmploymentTypeValue>[];
    categories: { slug: string; name: string; count: number }[];
  };
};

export type BoardFilters = {
  q?: string;
  city?: string;
  category?: string;
  contract?: EmploymentTypeValue;
};

export type BoardQuestion = {
  id: string;
  kind: QuestionKind;
  label: string;
  options: string[];
  required: boolean;
};

/** A business as its careers page shows it. */
export type CareersCompany = BoardCompany & {
  categoryLabel: string;
  city: string | null;
  website: string | null;
  description: string | null;
};

export type CareersOffer = BoardOfferSummary & {
  description: string;
  categoryName: string | null;
  questions: BoardQuestion[];
  /** The language the offer is written in. */
  language?: "fr" | "en";
  /** « Rédaction à vérifier »: the form says so, and notes which answers are pasted. */
  aiSignals?: boolean;
};

export type ApplyInput = {
  firstName: string;
  lastName: string;
  email: string;
  /** E.164. */
  phone: string;
  cv: File;
  /** The honeypot: only a bot fills it. */
  website: string;
  answers: { questionId: string; value: string; typing?: { pasted: number } }[];
  /** « Garder ma candidature pour d'autres postes »: an opt-in. */
  poolConsent: boolean;
  /** « Fichier » and « Réponse vocale » answers: an answer `file:<i>` is the i-th. */
  answerFiles: File[];
};

/** Where an application from the board comes from, for the business's sources. */
export const JOB_BOARD_SOURCE = "job-board";

class JobBoardController extends RabotkaBaseController {
  /** `limit`: how many per page, the server's own size when left out (a preview asks for a few). */
  list(filters: BoardFilters, cursor?: string | null, limit?: number): Promise<BoardPage> {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) qs.set(key, value);
    }
    if (cursor) qs.set("cursor", cursor);
    if (limit) qs.set("limit", String(limit));
    const query = qs.toString();
    return this.get(`/public/job-board${query ? `?${query}` : ""}`);
  }

  offer(
    slug: string,
    reference: string,
  ): Promise<{ company: CareersCompany; offer: CareersOffer }> {
    return this.get(
      `/public/careers/${encodeURIComponent(slug)}/offers/${encodeURIComponent(reference)}`,
    );
  }

  apply(
    slug: string,
    reference: string,
    { cv, answers, poolConsent, answerFiles, ...fields }: ApplyInput,
  ): Promise<{ sent: boolean }> {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    form.append("consent", "true");
    if (poolConsent) form.append("poolConsent", "true");
    form.append("source", JOB_BOARD_SOURCE);
    form.append("answers", JSON.stringify(answers));
    form.append("cv", cv);
    for (const file of answerFiles) form.append("answerFiles", file);
    return this.post(
      `/public/careers/${encodeURIComponent(slug)}/offers/${encodeURIComponent(reference)}/apply`,
      form,
    );
  }

  /** The countries Rabotka Business is open in: an applicant's number must be from one. */
  async applyCountries(): Promise<string[]> {
    const catalog = await this.get<{ countries?: { code: string }[] }>(
      "/public/business/catalog",
    );
    return (catalog.countries ?? []).map((c) => c.code).filter(Boolean);
  }
}

export const jobBoardApi = new JobBoardController();
