import type { InstallPlatform } from "@/lib/install-app";

export const INSTALL_TITLE = "Installez Rabotka sur votre téléphone";

export function installIntro(platform: InstallPlatform): string {
  if (platform === "ios-in-app") return "Ouvrez d'abord Rabotka dans Safari. L'installation se fait de là.";
  if (platform === "android-in-app") return "Ouvrez d'abord Rabotka dans votre navigateur. L'installation se fait de là.";
  return "Retrouvez vos offres et vos messages depuis l'écran d'accueil, et recevez les notifications.";
}
