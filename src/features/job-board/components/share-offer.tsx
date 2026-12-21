import { useState } from "react";
import { Copy, Facebook, Linkedin, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { cn } from "@/lib/utils";

/** The offer's address, without the query (filters, utm) it was opened with. */
function offerUrl(): string {
  return window.location.href.split(/[?#]/)[0] ?? window.location.href;
}

/**
 * Copy without the Clipboard API too: it only exists on https, and not in
 * every in-app browser (WhatsApp, Facebook) where these links get opened.
 */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Refused: try the old way.
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

/**
 * « Partager l'offre ». The phone's own share sheet when there is one; when
 * there is none (plain http, in-app browsers, most desktops) or it fails, a
 * panel with WhatsApp first, since that is where these offers travel.
 */
export function ShareOfferButton({
  title,
  company,
  className,
  children,
}: Readonly<{ title: string; company: string; className?: string; children?: React.ReactNode }>) {
  const [open, setOpen] = useState(false);
  const message = `${title} chez ${company}. Postulez en ligne, sans créer de compte :`;

  async function onClick() {
    const url = offerUrl();
    if (typeof navigator.share === "function" && window.isSecureContext) {
      try {
        await navigator.share({ title, text: message, url });
        return;
      } catch (error) {
        // Closed by the person: nothing to do. Any other failure: the panel.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setOpen(true);
  }

  async function copy() {
    const ok = await copyText(offerUrl());
    if (ok) {
      toast.success("Lien de l'offre copié.");
      setOpen(false);
    } else {
      toast.error("Copie impossible. Copiez l'adresse de la page.");
    }
  }

  const url = encodeURIComponent(offerUrl());
  const targets = [
    {
      label: "WhatsApp",
      icon: <WhatsAppIcon className="size-5" />,
      href: `https://wa.me/?text=${encodeURIComponent(`${message} ${offerUrl()}`)}`,
      tone: "bg-whatsapp text-white",
    },
    {
      label: "Facebook",
      icon: <Facebook className="size-5" />,
      href: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      tone: "bg-muted text-foreground",
    },
    {
      label: "LinkedIn",
      icon: <Linkedin className="size-5" />,
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      tone: "bg-muted text-foreground",
    },
  ];

  return (
    <>
      <button type="button" onClick={() => void onClick()} className={className} aria-label="Partager l'offre">
        {children ?? <Share2 className="size-5" />}
      </button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="theme-classic mx-auto max-w-lg">
          <DrawerHeader className="px-6 text-left">
            <DrawerTitle>Partager l'offre</DrawerTitle>
            <DrawerDescription className="line-clamp-2">{title}</DrawerDescription>
          </DrawerHeader>
          <div className="space-y-2 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {targets.map((t) => (
              <a
                key={t.label}
                href={t.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex h-14 items-center gap-3 rounded-2xl bg-card px-4 font-semibold transition-colors hover:bg-muted/60"
              >
                <span className={cn("flex size-9 items-center justify-center rounded-full", t.tone)}>{t.icon}</span>
                {t.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => void copy()}
              className="flex h-14 w-full items-center gap-3 rounded-2xl bg-card px-4 font-semibold transition-colors hover:bg-muted/60"
            >
              <span className="flex size-9 items-center justify-center rounded-full bg-muted">
                <Copy className="size-5" />
              </span>
              Copier le lien
            </button>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
