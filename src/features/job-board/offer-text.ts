import { formatMoney } from "@/lib/money";
import { EMPLOYMENT_TYPE_LABELS, type EmploymentTypeValue } from "@/lib/employment-type";
import type {
  BoardOfferSummary,
  BoardQuestion,
  PaymentFlow,
} from "@/lib/api/job-board-controller";

/*
 * What the job board shows of an offer, in words. Ported from
 * rabotka-business (`features/careers/description.ts`, `offer-facts.ts`,
 * `features/offers/job-title.ts`, `apply-page.tsx`): an offer reads the same
 * here as on the business's own careers page. Change both together.
 */

export type DescriptionBlock =
  | { kind: "heading"; text: string }
  | { kind: "subheading"; text: string }
  | { kind: "text"; text: string }
  | { kind: "list"; items: { label: string | null; text: string }[] };

/** « Qui sommes-nous », « Vos missions »: a short line with no sentence ending. */
const HEADING_MAX = 60;
/** « Expérience : », « Compétences : »: a short label for the lines under it. */
const SUBHEADING = /^(.{1,40}?)\s*:$/;

const BULLET = /^\s*[-•*–]\s+/;

/**
 * An offer's description is plain text, usually a paragraph then « - Label :
 * détail » lines (the AI draft writes it so): lines become readable blocks.
 */
export function parseDescription(description: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  for (const raw of description.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (BULLET.test(raw)) {
      const item = line.replace(BULLET, "");
      const colon = item.indexOf(" : ");
      const labelled = colon > 0 && colon <= 40;
      const entry = labelled
        ? { label: item.slice(0, colon), text: item.slice(colon + 3) }
        : { label: null, text: item };
      const last = blocks.at(-1);
      if (last?.kind === "list") last.items.push(entry);
      else blocks.push({ kind: "list", items: [entry] });
    } else {
      const sub = SUBHEADING.exec(line);
      if (sub?.[1]) blocks.push({ kind: "subheading", text: sub[1] });
      else if (line.length <= HEADING_MAX && !/[.!?;,:…]$/.test(line)) blocks.push({ kind: "heading", text: line });
      else blocks.push({ kind: "text", text: line });
    }
  }
  return blocks;
}

/**
 * « (H/F) » after a French job title, as French-language job ads have it.
 * Added where the offer is shown, never stored; left as it is when the title
 * already says so, and never on an English title.
 */
export function titleWithGender(title: string, language: "fr" | "en" = "fr"): string {
  const t = title.trim();
  if (language !== "fr" || !t || saysBoth(t)) return t;
  return `${t} (H/F)`;
}

function saysBoth(title: string): boolean {
  if (/(^|[\s(])[HF]\s*\/\s*[FH]\b/i.test(title)) return true;
  if (/\b(hommes?|femmes?)\b/i.test(title)) return true;
  if (/\(\s*[a-zèé]{1,4}\s*\)|·/i.test(title)) return true;
  // « Serveur ou serveuse », « Caissier/Caissière »: the same word twice.
  const pair = /(\p{L}{4,})\s*(?:ou|\/|or)\s*(\p{L}{4,})/iu.exec(title);
  return (
    !!pair &&
    pair[1].slice(0, 4).toLowerCase() === pair[2].slice(0, 4).toLowerCase()
  );
}

const PAY_SUFFIX: Record<PaymentFlow, string> = {
  TASK: "la tâche",
  HOURLY: "/ heure",
  DAILY: "/ jour",
  MONTHLY: "/ mois",
  YEARLY: "/ an",
};

/**
 * The pay as the business set it (« 350 000 FCFA / mois »), in the offer's own
 * currency; null when it shows none. Formatted only: the backend's figure.
 */
export function offerPay(
  o: Pick<BoardOfferSummary, "amount" | "currency" | "paymentFlow">,
): string | null {
  if (o.amount == null || o.amount <= 0) return null;
  const amount = formatMoney(o.amount, o.currency || "XAF");
  return o.paymentFlow ? `${amount} ${PAY_SUFFIX[o.paymentFlow]}` : amount;
}

/** « Douala », « Télétravail », « Douala · Télétravail possible ». */
export function offerPlace(
  o: Pick<BoardOfferSummary, "city" | "countryName" | "isRemote">,
): string {
  const where = o.city ?? o.countryName ?? "";
  if (!o.isRemote) return where;
  return where ? `${where} · Télétravail possible` : "Télétravail";
}

/** « Clôture dans 3 jours » from this many days left. */
export const CLOSING_SOON_DAYS = 7;

/** What a card says beside its facts: new, closing soon, several posts. */
export function offerBadges(
  o: Pick<BoardOfferSummary, "isNew" | "closesInDays" | "quantity">,
): string[] {
  const badges: string[] = [];
  if (o.isNew) badges.push("Nouveau");
  if (o.closesInDays != null && o.closesInDays <= CLOSING_SOON_DAYS) {
    badges.push(
      o.closesInDays <= 0
        ? "Clôture aujourd'hui"
        : `Clôture dans ${o.closesInDays} jour${o.closesInDays > 1 ? "s" : ""}`,
    );
  }
  if (o.quantity != null && o.quantity > 1) badges.push(`${o.quantity} postes`);
  return badges;
}

/** The share of an answer that was pasted, 0 to 100. */
export function pastedShare(pasted: number, value: string): number {
  return value.length === 0
    ? 0
    : Math.min(100, Math.round((100 * pasted) / value.length));
}

/**
 * The answers as the server takes them: a « Fichier » or « Réponse vocale »
 * answer is `file:<i>`, its file the i-th of `answerFiles`, sent in the same
 * request. Empty answers are left out.
 */
export function answersWithFiles(
  questions: BoardQuestion[],
  answers: Record<string, string>,
  files: Record<string, File>,
  pasted?: Record<string, number>,
): {
  answers: { questionId: string; value: string; typing?: { pasted: number } }[];
  answerFiles: File[];
} {
  const answerFiles: File[] = [];
  const list = questions.flatMap((q) => {
    if (q.kind === "FILE" || q.kind === "VOICE") {
      const file = files[q.id];
      if (!file) return [];
      answerFiles.push(file);
      return [{ questionId: q.id, value: `file:${answerFiles.length - 1}` }];
    }
    const value = answers[q.id]?.trim();
    if (!value) return [];
    const typing =
      pasted && (q.kind === "SHORT_TEXT" || q.kind === "LONG_TEXT")
        ? { pasted: pastedShare(pasted[q.id] ?? 0, value) }
        : undefined;
    return [{ questionId: q.id, value, ...(typing && { typing }) }];
  });
  return { answers: list, answerFiles };
}

type Store = Pick<Storage, "getItem" | "setItem">;

const sentKey = (slug: string, reference: string) =>
  `job-board-sent:${slug}:${reference}`;

/** The tab's storage, or null where the browser refuses it (private mode). */
export function tabStorage(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * « Candidature envoyée », remembered in this tab only: a refresh or « back »
 * shows it again, a link passed on never does.
 */
export function wasSentHere(
  store: Store | null,
  slug: string,
  reference: string,
): boolean {
  try {
    return store?.getItem(sentKey(slug, reference)) === "1";
  } catch {
    return false;
  }
}

export function markSentHere(
  store: Store | null,
  slug: string,
  reference: string,
): void {
  try {
    store?.setItem(sentKey(slug, reference), "1");
  } catch {
    // Full or refused: the confirmation still shows until the page is left.
  }
}

/**
 * The contract as a visitor reads it: « CDI », « CDD », then « Consultant »,
 * « Intérim »… The app's labels are capitals on purpose (they match the
 * admin); on a public page a word in capitals reads as shouting.
 */
export function contractLabel(type: EmploymentTypeValue | string): string {
  const label = EMPLOYMENT_TYPE_LABELS[type as EmploymentTypeValue] ?? type;
  if (type === "CDI" || type === "CDD") return label;
  return label.charAt(0) + label.slice(1).toLowerCase();
}
