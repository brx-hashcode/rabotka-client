import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, Compass, Copy, Download, EllipsisVertical, Share, SquarePlus, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/copy-text";
import { canInstall, promptInstall, subscribeInstall, type InstallPlatform } from "@/lib/install-app";

type Step = { icon: LucideIcon; text: ReactNode };

const ADD_TO_HOME: Step[] = [
  { icon: SquarePlus, text: <>Choisissez <b>Sur l'écran d'accueil</b></> },
  { icon: Check, text: <>Touchez <b>Ajouter</b></> },
];

const STEPS: Record<InstallPlatform, Step[]> = {
  "ios-safari": [
    { icon: Share, text: <>Touchez <b>Partager</b>. S'il n'est pas visible, touchez d'abord <b>•••</b></> },
    ...ADD_TO_HOME,
  ],
  "ios-other": [
    { icon: Share, text: <>Touchez <b>Partager</b>, à côté de l'adresse ou dans le menu</> },
    ...ADD_TO_HOME,
  ],
  android: [
    { icon: EllipsisVertical, text: <>Ouvrez le <b>menu</b> de votre navigateur</> },
    { icon: SquarePlus, text: <>Choisissez <b>Installer l'application</b> ou <b>Ajouter à l'écran d'accueil</b></> },
    { icon: Check, text: <>Confirmez</> },
  ],
  "ios-in-app": [
    { icon: Compass, text: <>Touchez la <b>boussole</b> ou le menu, puis <b>Ouvrir dans Safari</b></> },
    { icon: Copy, text: <>Ou copiez le lien et collez-le dans Safari</> },
  ],
  "android-in-app": [
    { icon: EllipsisVertical, text: <>Ouvrez le <b>menu</b>, puis <b>Ouvrir dans Chrome</b> ou <b>dans le navigateur</b></> },
    { icon: Copy, text: <>Ou copiez le lien et collez-le dans votre navigateur</> },
  ],
};

/**
 * The steps for the phone in hand, or its own install window where the browser
 * offers one. Inside WhatsApp or Facebook nothing can be installed, so they
 * say how to reach the browser first.
 */
export function InstallSteps({
  platform,
  onAsked,
}: Readonly<{ platform: InstallPlatform; /** The phone's install window was answered. */ onAsked?: () => void }>) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const installable = useSyncExternalStore(subscribeInstall, canInstall, () => false);
  const inApp = platform === "ios-in-app" || platform === "android-in-app";

  if (installable) {
    return (
      <Button size="lg" className="w-full rounded-full" onClick={() => void promptInstall().finally(onAsked)}>
        <Download className="size-5" aria-hidden />
        Installer
      </Button>
    );
  }
  return (
    <div className="space-y-6">
      <ol className="space-y-3">
        {STEPS[platform].map(({ icon: Icon, text }, i) => (
          <li key={i} className="flex items-center gap-3 text-left text-sm [&_b]:font-semibold">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-lime text-lime-foreground">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">{text}</span>
          </li>
        ))}
      </ol>
      {inApp && (
        <div className="space-y-2">
          {/* The install page, never the page being read: its address could hold a sign-in code. */}
          <Button
            size="lg"
            className="w-full rounded-full"
            onClick={() => void copyText(`${location.origin}/install`).then(setCopied)}
          >
            {copied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
            {copied ? "Lien copié" : "Copier le lien"}
          </Button>
          {copied === false && (
            <p className="text-center text-sm text-muted-foreground">
              Le lien n'a pas pu être copié. Tapez {location.host}/install dans votre navigateur.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
