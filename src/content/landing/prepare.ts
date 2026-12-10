import { ClipboardCheck, GraduationCap, Mic, Users } from "lucide-react";
import type { Feature } from "@/types";

/**
 * What Rabotka does for a candidate between applying and being hired. Only
 * what the app does today, and no prices: the interview practice is paid,
 * which the app says where it is bought, never here.
 */
export const prepareContent = {
  title: "Préparez vos candidatures",
  description:
    "Rabotka vous aide à vous montrer sous votre meilleur jour, de la candidature à l'entretien.",
  features: [
    {
      icon: GraduationCap,
      title: "S'entraîner à l'entretien",
      description:
        "Invité à un entretien ? Répondez à voix haute à 5 questions préparées pour le poste, puis recevez un bilan : ce qui marche, ce que vous pouvez améliorer. Vous seul le voyez.",
    },
    {
      icon: Mic,
      title: "Répondre de vive voix",
      description:
        "Quand une offre le demande, enregistrez votre réponse en 2 minutes au plus, au lieu de l'écrire.",
    },
    {
      icon: ClipboardCheck,
      title: "Le test pratique",
      description:
        "Un recruteur peut vous envoyer un test : vous le passez dans l'application, sans quitter l'écran jusqu'à la fin.",
    },
    {
      icon: Users,
      title: "Vos références",
      description:
        "Un recruteur demande des références ? Indiquez les personnes qui connaissent votre travail : chacune reçoit un court questionnaire.",
    },
  ] as Feature[],
} as const;
