import { UserCheck, Lock, Users } from "lucide-react";
import type { Feature } from '@/types';

export const trustContent = {
  title: 'Vous savez à qui vous avez affaire',
  description: 'Chaque profil est vérifié, puis noté après chaque mission.',
  features: [
    {
      icon: UserCheck,
      title: "Identité vérifiée",
      description: "Pièce d'identité et selfie contrôlés par notre équipe.",
    },
    {
      icon: Lock,
      title: "Badge visible",
      description: "Le badge de vérification s'affiche sur le profil, avant tout contact.",
    },
    {
      icon: Users,
      title: "Score de fiabilité",
      description: "Il tient compte des missions terminées, des notes reçues et des annulations tardives.",
    },
  ] as Feature[],
} as const;
