import { ClipboardCheck, GraduationCap, Mic, Users } from "lucide-react";
import type { Feature } from "@/types";

/**
 * What Rabotka does for a candidate between applying and being hired. Only
 * what the app does today, and no prices: the interview practice is paid,
 * which the app says where it is bought, never here.
 */
export const prepareContent = {
  title: "Préparez votre candidature",
  description:
    "De la candidature à l'entretien, avec Rabotka.",
  features: [
    {
      icon: GraduationCap,
      title: "Entraînez-vous à l'entretien",
      description:
        "Répondez à voix haute à 5 questions sur le poste, puis lisez votre bilan et ses conseils.",
    },
    {
      icon: Mic,
      title: "Répondez à voix haute",
      description:
        "Pas à l'aise à l'écrit ? Quand l'offre le permet, enregistrez votre réponse (2 minutes au plus).",
    },
    {
      icon: ClipboardCheck,
      title: "Passez le test pratique",
      description:
        "Si le recruteur en envoie un, vous le faites dans l'application, d'une traite.",
    },
    {
      icon: Users,
      title: "Faites parler vos références",
      description:
        "Indiquez qui connaît votre travail. Chaque personne reçoit un questionnaire.",
    },
  ] as Feature[],
} as const;
