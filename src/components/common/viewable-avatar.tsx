import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type Props = Readonly<{
  src: string | null | undefined;
  /** Full name: the photo's alt text and the caption under it. */
  name: string;
  initials: string;
  /** Size of the avatar in the page (« h-16 w-16 »). */
  className?: string;
  fallbackClassName?: string;
}>;

/**
 * An avatar that opens the photo full screen when tapped, as on Instagram or
 * LinkedIn: a large round photo on a dark backdrop, the name under it, and a
 * tap anywhere (or Échap) to close. Without a photo it is a plain avatar —
 * there is nothing more to see in larger initials.
 */
export function ViewableAvatar({
  src,
  name,
  initials,
  className,
  fallbackClassName,
}: Props) {
  const [open, setOpen] = useState(false);
  const avatar = (
    <Avatar className={cn("shrink-0", className)}>
      {src && <AvatarImage src={src} alt={name} className="object-cover" />}
      <AvatarFallback
        className={cn(
          "bg-muted font-semibold text-muted-foreground",
          fallbackClassName,
        )}
      >
        {initials}
      </AvatarFallback>
    </Avatar>
  );
  if (!src) return avatar;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={`Voir la photo de ${name}`}
          className="shrink-0 rounded-full transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-whatsapp/50 active:scale-95 motion-reduce:active:scale-100"
        >
          {avatar}
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          // A tap anywhere closes, the photo included: there is nothing to
          // do on this screen but look.
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 p-6 outline-none duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-90 data-[state=open]:zoom-in-90"
        >
          <DialogPrimitive.Title className="sr-only">
            Photo de {name}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Touchez l’écran pour fermer.
          </DialogPrimitive.Description>
          <img
            src={src}
            alt={name}
            className="aspect-square w-[min(80vw,22rem)] rounded-full object-cover shadow-2xl"
          />
          <p className="max-w-full truncate text-lg font-semibold text-white">
            {name}
          </p>
          <DialogPrimitive.Close
            className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex size-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <X className="size-5" />
            <span className="sr-only">Fermer</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
