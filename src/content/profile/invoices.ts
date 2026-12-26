import type { InvoiceReason } from "@/lib/api/profile-controller";

export const invoicesContent = {
  button: "Mes factures",
  sheet: {
    title: "Mes factures",
    description: "Consultez et téléchargez vos factures de paiement",
  },
  empty: "Vous n'avez aucune facture pour le moment.",
  download: "Télécharger",
} as const;

const REASON_LABELS: Record<InvoiceReason, string> = {
  CONTACT_UNLOCK: "Accès au contact",
  PENALTY: "Pénalité",
  WALLET_TOP_UP: "Recharge du portefeuille",
  BUSINESS_SUBSCRIPTION: "Abonnement Rabotka Business",
  BUSINESS_CREDIT_PACK: "Pack Rabotka Business",
  INTERVIEW_PRACTICE: "Entraînement à l'entretien",
  OTHER: "Autre",
};

/** What was paid for, in words. A reason newer than this app is « Paiement », never its code. */
export function invoiceReasonLabel(reason: string): string {
  return (REASON_LABELS as Record<string, string>)[reason] ?? "Paiement";
}
