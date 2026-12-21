import { TrendingUp, Heart, Users } from "lucide-react";
import type { Impact } from "@/types";

export const impactContent = {
  badge: "Ce que ça change",
  title: "Du travail trouvé plus vite, près de chez soi",
  impacts: [
    {
      icon: TrendingUp,
      text: "Des revenus pour ceux qui savent faire",
    },
    {
      icon: Heart,
      text: "Moins de temps perdu à chercher",
    },
    {
      icon: Users,
      text: "Des familles et des quartiers qui en profitent",
    },
  ] as Impact[],
} as const;
