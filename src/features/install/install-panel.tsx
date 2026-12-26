import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerTitle } from "@/components/ui/drawer";
import { saveDismissed } from "@/lib/dismissal";
import { subscribeInstall, wasInstalled, type InstallPlatform } from "@/lib/install-app";
import { INSTALL_PROMPT_KEY } from "./install-prompt-state";
import { INSTALL_TITLE, installIntro } from "./install-copy";
import { InstallSteps } from "./install-steps";

/** « Installez Rabotka », over the page being read. The same steps have their own page: /install. */
export default function InstallPanel({
  platform,
  className,
}: Readonly<{ platform: InstallPlatform; className?: string }>) {
  const [open, setOpen] = useState(true);

  function close() {
    saveDismissed(INSTALL_PROMPT_KEY);
    setOpen(false);
  }

  // Installed from the browser's own menu, following the steps.
  useEffect(() => subscribeInstall(() => { if (wasInstalled()) setOpen(false); }), []);

  return (
    <Drawer open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DrawerContent className={className}>
        <DrawerClose className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-full bg-secondary text-foreground">
          <X className="size-5" aria-hidden />
          <span className="sr-only">Fermer</span>
        </DrawerClose>
        <div className="flex flex-col items-center px-6 pt-5 text-center">
          <img src="/icon-192.png" alt="" className="size-16 rounded-2xl" />
          <DrawerTitle className="mt-4 text-xl leading-tight">{INSTALL_TITLE}</DrawerTitle>
          <DrawerDescription className="mt-2">{installIntro(platform)}</DrawerDescription>
        </div>
        <DrawerFooter className="pt-6">
          <InstallSteps platform={platform} onAsked={close} />
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
