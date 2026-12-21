import { Wifi, Globe, MousePointerClick } from "lucide-react";
import type { Feature } from "@/types";

export const accessibilityContent = {
  badge: "Pensé pour ici",
  title: "Même avec peu de réseau",
  description:
    "Rabotka fonctionne par messages, depuis votre téléphone. Pas besoin d'ordinateur ni de bonne connexion.",
  features: [
    {
      icon: Wifi,
      title: "Peu de données",
      description: "Des messages légers, même avec une connexion lente.",
    },
    {
      icon: MousePointerClick,
      title: "Aucun formulaire compliqué",
      description: "L'assistant vous guide, une question à la fois.",
    },
    {
      // Was « Adapté aux langues locales / Communiquez dans votre langue ».
      // No local language exists anywhere in the product: the application is in
      // French and the assistant answers in French or English. A promise the
      // product cannot keep costs more than the one it replaces.
      icon: Globe,
      title: "En français et en anglais",
      description: "L'assistant vous répond dans la langue que vous écrivez",
    },
  ] as Feature[],
} as const;
