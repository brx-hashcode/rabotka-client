import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  illustratedAvatarPreviewUrl,
  type IllustratedAvatar,
} from "@/lib/api/avatar-controller";
import {
  useIllustratedAvatarOptions,
  useSetIllustratedAvatar,
} from "@/hooks/use-update-avatar";

const FIRST_CHOICE: IllustratedAvatar = { hair: "short", skin: 2, background: 0 };

type Props = Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The avatar's stored URL, once it is the profile photo. */
  onSaved: (avatarUrl: string) => void;
}>;

/**
 * « Créer mon avatar »: a portrait built from a hair style, a skin tone and a
 * background, previewed live (drawn by the backend), then saved as the
 * profile photo — for someone who would rather not show their face.
 */
export function AvatarBuilderDrawer({ open, onOpenChange, onSaved }: Props) {
  const options = useIllustratedAvatarOptions(open);
  const save = useSetIllustratedAvatar();
  const [choice, setChoice] = useState<IllustratedAvatar>(FIRST_CHOICE);
  const pick = (patch: Partial<IllustratedAvatar>) =>
    setChoice((c) => ({ ...c, ...patch }));

  const handleSave = () =>
    save.mutate(choice, {
      onSuccess: ({ avatarUrl }) => {
        onSaved(avatarUrl);
        onOpenChange(false);
      },
    });

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <div className="mx-auto flex max-h-[90vh] w-full flex-col">
          <DrawerHeader className="text-center">
            <DrawerTitle>Créer mon avatar</DrawerTitle>
            <DrawerDescription>
              Il remplace votre photo de profil. Vous pourrez remettre une
              photo à tout moment.
            </DrawerDescription>
          </DrawerHeader>

          <div className="flex-1 space-y-5 overflow-y-auto px-6 pb-2">
            <img
              src={illustratedAvatarPreviewUrl(choice)}
              alt="Aperçu de votre avatar"
              className="mx-auto size-32 rounded-full bg-muted object-cover shadow-soft"
            />

            {options.isLoading || !options.data ? (
              <div className="space-y-3">
                <Skeleton className="h-9 w-full rounded-full" />
                <Skeleton className="h-9 w-full rounded-full" />
                <Skeleton className="h-9 w-full rounded-full" />
              </div>
            ) : (
              <>
                <Choice label="Coiffure">
                  <div className="flex flex-wrap gap-2">
                    {options.data.hairs.map((h) => (
                      <button
                        key={h.key}
                        type="button"
                        role="radio"
                        aria-checked={choice.hair === h.key}
                        onClick={() => pick({ hair: h.key })}
                        className={cn(
                          "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                          choice.hair === h.key
                            ? "bg-whatsapp text-white"
                            : "bg-secondary text-foreground hover:bg-muted",
                        )}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </Choice>

                <Choice label="Teint">
                  <Swatches
                    colors={options.data.skins}
                    value={choice.skin}
                    onChange={(skin) => pick({ skin })}
                    name="Teint"
                  />
                </Choice>

                <Choice label="Fond">
                  <Swatches
                    colors={options.data.backgrounds}
                    value={choice.background}
                    onChange={(background) => pick({ background })}
                    name="Fond"
                  />
                </Choice>
              </>
            )}

            {save.isError && (
              <p className="text-center text-sm text-destructive">
                {save.error instanceof Error && save.error.message
                  ? save.error.message
                  : "Impossible d’enregistrer l’avatar. Réessayez."}
              </p>
            )}
          </div>

          <DrawerFooter>
            <Button
              type="button"
              onClick={handleSave}
              disabled={save.isPending || !options.data}
            >
              {save.isPending && <Loader2 className="animate-spin" />}
              Utiliser cet avatar
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Annuler
            </Button>
          </DrawerFooter>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function Choice({
  label,
  children,
}: Readonly<{ label: string; children: React.ReactNode }>) {
  return (
    <div role="radiogroup" aria-label={label} className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function Swatches({
  colors,
  value,
  onChange,
  name,
}: Readonly<{
  colors: { index: number; color: string }[];
  value: number;
  onChange: (index: number) => void;
  name: string;
}>) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {colors.map((c) => {
        const selected = value === c.index;
        return (
          <button
            key={c.index}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${name} ${c.index + 1}`}
            onClick={() => onChange(c.index)}
            style={{ backgroundColor: c.color }}
            className={cn(
              "flex size-9 items-center justify-center rounded-full shadow-soft transition-transform active:scale-95 motion-reduce:active:scale-100",
              selected && "ring-2 ring-whatsapp ring-offset-2 ring-offset-background",
            )}
          >
            {selected && (
              <Check className="size-4 text-white drop-shadow" strokeWidth={3} />
            )}
          </button>
        );
      })}
    </div>
  );
}
