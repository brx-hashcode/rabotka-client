import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { BriefcaseBusiness, HardHat, ImagePlus, ShieldCheck } from "lucide-react";

import { Seo } from "@/hooks/use-seo";
import { useProfileMe } from "@/hooks/use-profile-me";
import { useSwitchAccount } from "@/hooks/use-switch-account";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DEFAULT_MAX_UPLOAD_BYTES } from "@/hooks/use-file-upload";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { CategoryMultiSelect } from "@/components/common/category-multi-select";
import { ScreenHeader } from "@/features/employer";
import { getCategories, type JobCategory } from "@/lib/api/job-category-controller";
import {
  addAccount,
  updateLinkedAccountAvatar,
  type AccountType,
} from "@/lib/api/profile-controller";
import { profileTypeContent } from "@/content/onboarding";

const MAX_CATEGORIES = 5;

/** The new account's photo, as chosen on the form (nothing copied unseen). */
type Photo =
  | { kind: "same" }
  | { kind: "none" }
  | { kind: "new"; file: File; preview: string };

const PHOTO_TYPES = ["image/png", "image/jpeg", "image/jpg"];

const COPY: Record<
  AccountType,
  { title: string; lead: string; description: string; placeholder: string }
> = {
  EMPLOYER: {
    title: "Ajouter un compte employeur",
    lead: "Publiez des offres et recrutez des travailleurs, sans quitter votre compte travailleur.",
    description: "Ce que vous proposez (facultatif)",
    placeholder: "Par exemple : je cherche de l'aide pour des travaux à la maison.",
  },
  WORKER: {
    title: "Ajouter un compte travailleur",
    lead: "Postulez à des missions, sans quitter votre compte employeur.",
    description: "Votre métier en quelques mots (facultatif)",
    placeholder: "Par exemple : électricien, cinq ans d'expérience.",
  },
};

/**
 * The person's second account on the same WhatsApp number: the other type.
 * Names, number, e-mail and identity documents are the current account's
 * (the e-mail is the person's: changing it on one changes both), so only
 * what differs is asked: its domains, a description, and its photo (the
 * current one, another, or none — chosen here, never copied unseen). On
 * success the app switches to it.
 */
export default function AddAccount() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { toast } = useToast();
  const { data: profile, isLoading } = useProfileMe();
  const switchAccount = useSwitchAccount();
  const [description, setDescription] = useState("");
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [categories, setCategories] = useState<JobCategory[]>([]);
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  // The current photo by default when there is one; nothing otherwise.
  const chosenPhoto: Photo = photo ?? (profile?.avatarUrl ? { kind: "same" } : { kind: "none" });

  useEffect(
    () => () => {
      if (photo?.kind === "new") URL.revokeObjectURL(photo.preview);
    },
    [photo],
  );

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type) || file.size > DEFAULT_MAX_UPLOAD_BYTES) {
      toast({
        variant: "destructive",
        description: "Choisissez une photo JPG ou PNG de 5 Mo au plus.",
      });
      return;
    }
    setPhoto({ kind: "new", file, preview: URL.createObjectURL(file) });
  };

  const type = (profile?.canAddAccountType ??
    (params.get("type") === "WORKER" ? "WORKER" : "EMPLOYER")) as AccountType;
  const copy = COPY[type];

  // Both types, as at sign-up: a worker's domains are what it does, an
  // employer's what it hires for — they decide the profiles it is shown.
  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  // Nothing to add here (both accounts exist, a business, or blocked): back.
  // Not once this page created it: the switch to it is under way and takes
  // the app to the new account's home.
  useEffect(() => {
    if (saving) return;
    if (profile && !profile.canAddAccountType) navigate("/profile", { replace: true });
  }, [profile, navigate, saving]);

  const submit = async () => {
    setSaving(true);
    try {
      const created = await addAccount({
        profileType: type,
        description: description.trim() || undefined,
        categoryIds,
        avatar: chosenPhoto.kind === "same" ? "SAME" : "NONE",
      });
      if (chosenPhoto.kind === "new") {
        // The account exists either way: a photo that did not go through is
        // added from its profile, not a reason to stay here.
        await updateLinkedAccountAvatar(created.id, chosenPhoto.file).catch(() =>
          toast({
            description:
              "Le compte est créé, mais la photo n'a pas pu être envoyée. Ajoutez-la depuis son profil.",
          }),
        );
      }
      switchAccount.mutate(created.id);
    } catch (err) {
      setSaving(false);
      toast({
        variant: "destructive",
        description:
          err instanceof Error && err.message
            ? err.message
            : "Le compte n'a pas pu être créé. Réessayez.",
      });
    }
  };

  const Icon = type === "WORKER" ? HardHat : BriefcaseBusiness;
  const domains = profileTypeContent.categories;
  const verified = profile?.verificationStatus === "VERIFIED";

  return (
    <div className="flex min-h-full flex-col">
      <ScreenHeader title={copy.title} onBack={() => navigate("/profile")} />
      <Seo title={`${copy.title} — Rabotka`} noIndex />

      <main className="space-y-5 px-4 pb-8 pt-2">
        {isLoading || !profile ? (
          <div className="space-y-4">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
        ) : (
          <>
            <section className="flex items-start gap-3 rounded-xl bg-card p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-lime text-lime-foreground">
                <Icon className="size-5" />
              </span>
              <p className="text-sm text-foreground">{copy.lead}</p>
            </section>

            <section className="flex items-start gap-2.5 rounded-xl bg-card p-4 text-sm">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-whatsapp" aria-hidden />
              <p className="text-muted-foreground">
                Même numéro WhatsApp, même nom, même e-mail et mêmes pièces
                d'identité : rien à renvoyer.{" "}
                {verified
                  ? "Votre identité est déjà vérifiée, le compte est prêt tout de suite."
                  : profile?.canWork
                    ? "Le compte est prêt tout de suite ; vérifiez votre identité pour obtenir le badge « vérifié »."
                    : "Il sera prêt dès que votre identité sera vérifiée."}{" "}
                Vous passez d'un compte à l'autre depuis votre profil.
              </p>
            </section>

            <section className="space-y-2">
              <span className="block px-1 text-sm font-medium">Photo du compte</span>
              <div className="flex items-center gap-4 rounded-xl bg-card p-4">
                <Avatar className="size-16 shrink-0">
                  {chosenPhoto.kind !== "none" && (
                    <AvatarImage
                      src={chosenPhoto.kind === "new" ? chosenPhoto.preview : (profile.avatarUrl ?? undefined)}
                      alt=""
                      className="object-cover"
                    />
                  )}
                  <AvatarFallback className="bg-lime text-lg font-semibold text-lime-foreground">
                    {`${profile.firstName?.[0] ?? ""}${profile.lastName?.[0] ?? ""}`.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {chosenPhoto.kind === "same"
                      ? `La même photo que votre compte ${profile.profileType === "WORKER" ? "travailleur" : "employeur"}.`
                      : chosenPhoto.kind === "new"
                        ? "Une photo à part pour ce compte."
                        : "Sans photo pour l'instant : vous pourrez en ajouter une depuis son profil."}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="rounded-full"
                      onClick={() => photoInput.current?.click()}
                    >
                      <ImagePlus className="mr-1.5 size-4" />
                      {chosenPhoto.kind === "new"
                        ? "Changer"
                        : profile.avatarUrl
                          ? "Choisir une autre photo"
                          : "Choisir une photo"}
                    </Button>
                    {chosenPhoto.kind !== "none" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="rounded-full"
                        onClick={() => setPhoto({ kind: "none" })}
                      >
                        Sans photo
                      </Button>
                    )}
                    {chosenPhoto.kind !== "same" && profile.avatarUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="rounded-full"
                        onClick={() => setPhoto({ kind: "same" })}
                      >
                        Reprendre ma photo
                      </Button>
                    )}
                  </div>
                </div>
                <input
                  ref={photoInput}
                  type="file"
                  accept={PHOTO_TYPES.join(",")}
                  className="sr-only"
                  aria-label="Choisir une photo pour ce compte"
                  onChange={(e) => {
                    pickPhoto(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
            </section>

            <section className="space-y-2">
              <div className="flex items-baseline justify-between gap-2 px-1">
                <span className="text-sm font-medium">{domains.label}</span>
                <span className="text-xs text-muted-foreground">
                  {categoryIds.length}/{MAX_CATEGORIES} — {domains.hint}
                </span>
              </div>
              <p className="px-1 text-xs text-muted-foreground">
                {type === "EMPLOYER" ? domains.context.employer : domains.context.worker}
              </p>
              <CategoryMultiSelect
                options={categories}
                value={categoryIds}
                onChange={setCategoryIds}
                max={MAX_CATEGORIES}
                placeholder={domains.placeholder}
                addLabel={domains.addLabel}
              />
            </section>

            <section className="space-y-2">
              <label htmlFor="account-description" className="block px-1 text-sm font-medium">
                {copy.description}
              </label>
              <Textarea
                id="account-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={2000}
                rows={4}
                placeholder={copy.placeholder}
              />
            </section>

            <Button
              type="button"
              className="h-12 w-full rounded-full"
              // At least one domain, as at sign-up: without one, nothing can
              // be matched to the new account.
              disabled={saving || switchAccount.isPending || categoryIds.length === 0}
              onClick={() => void submit()}
            >
              {saving || switchAccount.isPending ? "Création…" : "Créer le compte"}
            </Button>
          </>
        )}
      </main>
    </div>
  );
}
