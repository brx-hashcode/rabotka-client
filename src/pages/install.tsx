import { useSyncExternalStore } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { INSTALL_TITLE, installIntro } from "@/features/install/install-copy";
import { InstallSteps } from "@/features/install/install-steps";
import { Seo } from "@/hooks/use-seo";
import { installPlatform, isStandalone, subscribeInstall, wasInstalled } from "@/lib/install-app";

const installed = () => isStandalone() || wasInstalled();

/** Where the WhatsApp message sent after sign-up leads: the steps, straight away. */
export default function Install() {
  const done = useSyncExternalStore(subscribeInstall, installed, () => false);
  const platform = installPlatform(navigator.userAgent);

  let title = INSTALL_TITLE;
  let intro = "Ouvrez cette page sur votre téléphone pour voir les étapes : www.rabotka.work/install";
  if (done) {
    title = "Rabotka est installé";
    intro = "Ouvrez Rabotka depuis l'écran d'accueil de votre téléphone.";
  } else if (platform) {
    intro = installIntro(platform);
  }

  return (
    <div className="mx-auto w-full max-w-md px-6 pb-16 pt-28">
      <Seo
        title="Installer Rabotka sur votre téléphone"
        description="Les étapes pour installer Rabotka sur un iPhone ou un téléphone Android."
        canonical="/install"
      />
      <div className="flex flex-col items-center text-center">
        <img src="/icon-192.png" alt="" className="size-20 rounded-3xl" />
        <h1 className="mt-5 text-2xl font-semibold leading-tight">{title}</h1>
        <p className="mb-8 mt-3 text-muted-foreground">{intro}</p>
      </div>
      {done ? (
        <Button asChild size="lg" className="w-full rounded-full">
          <Link to="/home">Ouvrir Rabotka</Link>
        </Button>
      ) : (
        platform && <InstallSteps platform={platform} />
      )}
    </div>
  );
}
