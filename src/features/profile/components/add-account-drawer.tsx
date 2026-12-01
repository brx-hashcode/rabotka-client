import { useNavigate } from "react-router";
import { BriefcaseBusiness, HardHat, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import type { AccountType } from "@/lib/api/profile-controller";

const COPY: Record<AccountType, { title: string; lead: string }> = {
  EMPLOYER: {
    title: "Ajouter un compte Employeur",
    lead: "Publiez des offres et recrutez, avec le même numéro WhatsApp.",
  },
  WORKER: {
    title: "Ajouter un compte Travailleur",
    lead: "Postulez à des missions, avec le même numéro WhatsApp.",
  },
};

/**
 * The double tap on Profil when there is no other account yet: instead of
 * switching, it offers to add one. The form itself is « Ajouter un compte ».
 */
export function AddAccountDrawer({
  type,
  open,
  onOpenChange,
}: Readonly<{
  /** The type the person may add; nothing opens without one. */
  type: AccountType | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}>) {
  const navigate = useNavigate();
  if (!type) return null;
  const copy = COPY[type];
  const Icon = type === "WORKER" ? HardHat : BriefcaseBusiness;

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="items-center text-center">
          <span className="mx-auto mb-2 flex size-14 items-center justify-center rounded-2xl bg-lime text-lime-foreground">
            <Icon className="size-7" />
          </span>
          <DrawerTitle>{copy.title}</DrawerTitle>
          <DrawerDescription>{copy.lead}</DrawerDescription>
        </DrawerHeader>

        <p className="mx-6 flex items-start gap-2.5 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-whatsapp" aria-hidden />
          Même nom et mêmes pièces d'identité : rien à renvoyer. Vous choisissez
          sa photo, et passez d'un compte à l'autre d'un double appui sur Profil.
        </p>

        <DrawerFooter>
          <Button
            className="h-12 rounded-full"
            onClick={() => {
              onOpenChange(false);
              navigate(`/profile/ajouter-compte?type=${type}`);
            }}
          >
            {copy.title}
          </Button>
          <DrawerClose asChild>
            <Button variant="ghost" className="h-12 rounded-full">
              Plus tard
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
