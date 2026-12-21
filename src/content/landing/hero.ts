import { MessageCircle } from "lucide-react";
import type { HeroContent } from "@/types";

export const heroContent: HeroContent = {
  badge: {
    icon: MessageCircle,
    text: "Plateforme de missions via WhatsApp",
  },
  title: {
    main: "Une mission, ou la bonne personne.",
    highlight: "Sur WhatsApp.",
    rest: "",
  },
  description:
    "Écrivez à Rabotka sur WhatsApp : vous voyez les missions qui vous correspondent, ou des profils vérifiés pour votre besoin. Rien à installer.",
  cta: {
    primary: "Trouver une mission",
    secondary: "Trouver quelqu'un",
  },
  stats: [
    {
      label: "Inscription gratuite",
      value: "",
    },
    {
      label: "Rien à installer",
      value: "",
    },
    {
      label: "Profils vérifiés et notés",
      value: "",
    },
  ],
  // Names the assistant, and says something it actually says.
  //
  // This used to read « J'ai trouvé 3 missions près de chez vous » — a
  // behaviour VoVa does not have: it explains and it looks things up, while
  // browsing happens in the application. Copy that promises more than the
  // product delivers is the first thing a new user discovers is untrue.
  floatingCard: {
    title: "Rabotka",
    subtitle:
      "Bonjour ! Je suis VoVa AI, l'assistant de Rabotka. Vous cherchez une mission, ou quelqu'un pour en réaliser une ?",
    icon: MessageCircle,
  },
  imageAlt: "Une femme sourit en lisant un message sur son téléphone",
} as const;
