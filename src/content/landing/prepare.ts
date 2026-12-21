import { ClipboardCheck, GraduationCap, Mic, Users } from "lucide-react";
import type { Feature } from "@/types";

/**
 * What Rabotka does for a candidate between applying and being hired. Only
 * what the app does today, and no prices: the interview practice is paid,
 * which the app says where it is bought, never here.
 */
export const prepareContent = {
  title: "Mettez toutes les chances de votre côté",
  description:
    "De la candidature à l'entretien, Rabotka vous aide à faire bonne impression.",
  features: [
    {
      icon: GraduationCap,
      title: "Entraînez-vous à l'entretien",
      description:
        "Répondez à voix haute à 5 questions sur le poste, puis lisez votre bilan : ce qui marche, ce qui peut mieux aller. Le recruteur ne le voit pas.",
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
        "Indiquez qui connaît votre travail : chacun reçoit un court questionnaire.",
    },
  ] as Feature[],
} as const;
