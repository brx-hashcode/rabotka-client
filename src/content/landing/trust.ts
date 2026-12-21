import { UserCheck, Lock, Users } from "lucide-react";
import type { Feature } from '@/types';

export const trustContent = {
  title: 'Vous savez à qui vous avez affaire',
  description: 'Chaque profil est vérifié, puis noté après chaque mission. La confiance se gagne, et elle se voit.',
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
      description: "Missions terminées, notes de 1 à 5 étoiles, annulations tardives pénalisées : le score montre un vrai historique.",
    },
  ] as Feature[],
} as const;
