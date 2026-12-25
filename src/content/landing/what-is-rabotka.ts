import { Bot, UserCheck, MessageSquare, Phone } from "lucide-react";
import type { Feature } from "@/types";

export const whatIsRabotkaContent = {
  badge: "Rabotka, c'est quoi ?",
  // "Assistant" belongs to VoVa now, not to the platform.
  //
  // This section called Rabotka "un assistant intelligent" while the section
  // below introduces VoVa AI as the assistant — two of them, a few hundred
  // pixels apart, for a reader meeting the product for the first time.
  title: "Le lien entre ceux qui cherchent du travail et ceux qui en proposent",
  description:
    "Dites ce que vous savez faire, ou ce dont vous avez besoin. Rabotka vous met en relation, sur WhatsApp.",
  features: [
    {
      icon: UserCheck,
      title: "Votre profil de travailleur",
      description: "Vos métiers, votre ville et vos avis, réunis sur un profil.",
    },
    {
      icon: Bot,
      title: "Des missions faites pour vous",
      description: "Rabotka vous propose les offres liées à vos métiers.",
    },
    {
      icon: MessageSquare,
      title: "Des profils vérifiés pour vous",
      description: "Recruteurs : recevez des profils vérifiés, avec leur note, dans WhatsApp.",
    },
    {
      icon: Phone,
      title: "Le contact direct",
      description:
        "Quand une candidature est acceptée, chacun obtient le contact de l'autre et vous vous organisez entre vous.",
    },
  ] as Feature[],
} as const;
