import { UserPlus, ShieldCheck, Link, MessageCircle, Unlock } from "lucide-react";
import type { Step } from "@/types";

export const howItWorksContent = {
  worker: {
    subtitle: "Travailleurs",
    title: "Pour trouver une mission",
    steps: [
      {
        icon: UserPlus,
        title: "Créez votre profil",
        description: "Indiquez vos métiers et votre ville, puis envoyez une pièce d'identité.",
      },
      {
        icon: ShieldCheck,
        title: "Faites vérifier votre identité",
        description:
          "Notre équipe contrôle votre pièce et votre selfie. Les recruteurs savent à qui ils parlent.",
      },
      {
        icon: Link,
        title: "Ouvrez la conversation",
        description: "Vous recevez un message de Rabotka sur WhatsApp. Répondez « / » pour commencer.",
      },
      {
        icon: MessageCircle,
        title: "Postulez",
        description:
          "Parcourez les missions, recevez celles qui vous correspondent, ou retrouvez une offre avec sa référence.",
      },
      {
        icon: Unlock,
        title: "Obtenez le contact du recruteur",
        description:
          "Quand il accepte votre candidature, chacun obtient le contact de l'autre. Si le recruteur ne confirme pas, vous êtes remboursé.",
      },
    ] as Step[],
  },

  employer: {
    subtitle: "Recruteurs",
    title: "Pour trouver quelqu'un",
    steps: [
      {
        icon: UserPlus,
        title: "Créez votre profil",
        description: "Ce que vous cherchez, votre ville et une pièce d'identité.",
      },
      {
        icon: ShieldCheck,
        title: "Faites vérifier votre identité",
        description:
          "Les travailleurs acceptent plus volontiers une mission d'un recruteur vérifié.",
      },
      {
        icon: Link,
        title: "Ouvrez la conversation",
        description: "Vous recevez un message de Rabotka sur WhatsApp. Répondez « / » pour commencer.",
      },
      {
        icon: MessageCircle,
        title: "Publiez et choisissez",
        description:
          "Décrivez la mission, recevez les candidatures avec le score de chacun, acceptez la meilleure.",
      },
      {
        icon: Unlock,
        title: "Obtenez le contact",
        description:
          "Chacun obtient le contact de l'autre. Pour plusieurs postes sur une même offre, vous ne payez qu'une fois.",
      },
    ] as Step[],
  },
} as const;

type FlowContent = {
  title: string;
  steps: ReadonlyArray<{ title: string; description: string }>;
};

/**
 * Builds a schema.org HowTo object from a flow's on-page content so the
 * structured data can never drift from the steps shown to users.
 */
export function buildHowToSchema(flow: FlowContent, id: string) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    "@id": id,
    name: flow.title,
    step: flow.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.title,
      text: step.description,
    })),
  };
}

export const howToWorkerSchema = buildHowToSchema(
  howItWorksContent.worker,
  "https://rabotka.work/#how-to-worker",
);

export const howToEmployerSchema = buildHowToSchema(
  howItWorksContent.employer,
  "https://rabotka.work/#how-to-employer",
);
