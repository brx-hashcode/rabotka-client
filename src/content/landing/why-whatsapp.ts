import { Smartphone, MessageCircle, Users } from "lucide-react";
import type { Benefit } from "@/types";

export const whyWhatsAppContent = {
  badge: "Pourquoi WhatsApp",
  title: "Vous l'avez déjà dans votre téléphone",
  description:
    "Les offres et les réponses à vos candidatures arrivent dans vos messages.",
  benefits: [
    {
      icon: MessageCircle,
      title: "Une conversation comme les autres",
      description: "Vous écrivez à Rabotka comme à un proche.",
    },
    {
      icon: Smartphone,
      title: "Un téléphone avec WhatsApp suffit",
      description: "Android ou iPhone, récent ou non.",
    },
    {
      icon: Users,
      title: "Pour tous les âges",
      description: "Si vous savez envoyer un message, vous savez utiliser Rabotka.",
    },
  ] as Benefit[],
} as const;
