import { Link, useParams } from "react-router";
import { ArrowLeft, ArrowRight, Briefcase, CalendarClock, Coins, MapPin, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Seo } from "@/hooks/use-seo";
import { Skeleton } from "@/components/ui/skeleton";
import type { CareersOffer } from "@/lib/api/job-board-controller";
import { CompanyLogo, DescriptionText } from "@/features/job-board/components/offer-parts";
import { boardOfferPath, careersOfferUrl } from "@/features/job-board/links";
import { contractLabel, offerPay, offerPlace, parseDescription, titleWithGender } from "@/features/job-board/offer-text";
import { useBoardOffer } from "@/features/job-board/use-board-offer";

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

/** The offer's essentials, labelled, so « À discuter » says what is to be discussed. */
function facts(o: CareersOffer) {
  const type = contractLabel(o.employmentType);
  return [
    { icon: MapPin, label: "Lieu", text: offerPlace(o) },
    {
      icon: Briefcase,
      label: "Contrat",
      text: o.quantity != null ? `${type} · ${o.quantity} poste${o.quantity > 1 ? "s" : ""}` : type,
    },
    { icon: Coins, label: "Rémunération", text: offerPay(o) ?? "À discuter" },
    ...(o.closesAt ? [{ icon: CalendarClock, label: "Candidatures", text: `Jusqu'au ${longDate(o.closesAt)}` }] : []),
  ].filter((r) => r.text);
}

/** The phone's own share sheet, or the link copied where there is none. */
async function share(title: string) {
  const url = window.location.href.split("?")[0] ?? window.location.href;
  try {
    if (navigator.share) {
      await navigator.share({ title, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast.success("Lien de l'offre copié.");
  } catch {
    // Share sheet closed: nothing to say.
  }
}

/** One offer of the job board, and « Postuler » (no account needed). */
export default function JobBoardOffer() {
  const { slug = "", reference = "" } = useParams();
  const query = useBoardOffer(slug, reference);
  const page = query.data;
  const o = page?.offer;

  if (query.isLoading) {
    return (
      <div className="section-container space-y-4 pb-16 pt-24 lg:pt-28">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }
  if (!page || !o) {
    return (
      <div className="section-container max-w-3xl pb-16 pt-24 lg:pt-28">
        <Seo title="Offre fermée – Rabotka" noIndex />
        <section className="space-y-3 rounded-3xl bg-card p-8 text-center">
          <h1 className="font-sans text-lg font-semibold">Cette offre n'est plus ouverte</h1>
          <p className="text-sm text-muted-foreground">Elle a peut-être été pourvue ou retirée.</p>
          <Link to="/job-board" className="inline-block text-sm font-medium underline underline-offset-2">
            Voir les autres offres
          </Link>
        </section>
      </div>
    );
  }

  const company = page.company;
  const title = titleWithGender(o.title, o.language);

  const applyPath = `${boardOfferPath(slug, reference)}/apply`;
  // The ad written in sections (« Qui sommes-nous », « Le poste »…) brings its own titles.
  const sectioned = parseDescription(o.description).some((b) => b.kind === "heading");

  return (
    <div className="section-container pb-16 pt-24 lg:pt-28">
      {/* The business's careers page holds the offer for search engines (and its
          JobPosting data): this copy points there rather than competing with it. */}
      <Seo
        title={`${title} – ${company.name} | Rabotka`}
        description={(o.summary ?? o.description).slice(0, 155)}
        canonical={careersOfferUrl(slug, reference)}
      />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-8">
        <article className="space-y-10 rounded-3xl bg-card p-5 sm:p-10">
          <header className="space-y-6">
            <div className="flex items-center gap-3">
              <Link
                to="/job-board"
                aria-label="Toutes les offres"
                title="Toutes les offres"
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted transition-colors hover:bg-muted/70"
              >
                <ArrowLeft className="size-5" />
              </Link>
              <span className="flex min-w-0 items-center gap-2.5">
                <CompanyLogo company={company} className="size-9 rounded-lg" />
                <span className="min-w-0 truncate text-sm">
                  <span className="font-semibold">{company.name}</span>
                  <span className="text-muted-foreground"> recrute</span>
                </span>
              </span>
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl leading-tight sm:text-4xl">{title}</h1>
              <p className="text-sm text-muted-foreground">
                Publiée le {longDate(o.publishedAt)}
                {o.categoryName ? ` · ${o.categoryName}` : ""}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
              {facts(o).map((r) => (
                <div key={r.label} className="space-y-2 rounded-2xl bg-muted/60 p-4">
                  <dt className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-lime text-lime-foreground">
                      <r.icon className="size-3.5" />
                    </span>
                    {r.label}
                  </dt>
                  <dd className="text-sm font-semibold leading-snug">{r.text}</dd>
                </div>
              ))}
            </dl>
          </header>

          <section className="space-y-3">
            {!sectioned && <h2 className="font-sans text-lg font-semibold">Le poste</h2>}
            <DescriptionText text={o.description} className="max-w-3xl text-[15px] text-foreground/85" />
          </section>

          {company.description && (
            <section className="space-y-3 rounded-2xl bg-muted/60 p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <CompanyLogo company={company} className="size-10 rounded-lg" />
                <h2 className="font-sans text-lg font-semibold">À propos de {company.name}</h2>
              </div>
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-foreground/80">{company.description}</p>
            </section>
          )}
        </article>

        {/* Wide screens: « Postuler » beside the offer, in sight while it is read. */}
        <aside aria-label="Postuler" className="hidden space-y-4 lg:sticky lg:top-28 lg:block">
          <div className="space-y-4 rounded-3xl bg-card p-5">
            <div className="flex items-center gap-3">
              <CompanyLogo company={company} className="size-11" />
              <div className="min-w-0">
                <p className="truncate text-sm text-muted-foreground">{company.name}</p>
                <p className="font-semibold leading-snug">{title}</p>
              </div>
            </div>
            {o.closesAt && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <CalendarClock className="size-4" />
                Candidatures jusqu'au {longDate(o.closesAt)}
              </p>
            )}
            <Link
              to={applyPath}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-whatsapp font-semibold text-primary-foreground transition hover:brightness-95"
            >
              Postuler à cette offre
              <ArrowRight className="size-5" />
            </Link>
            <button
              type="button"
              onClick={() => void share(title)}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-muted font-medium transition-colors hover:bg-muted/70"
            >
              <Share2 className="size-4" />
              Partager l'offre
            </button>
          </div>
          <div className="space-y-2 rounded-3xl bg-lime p-5 text-lime-foreground">
            <p className="font-semibold">Sans créer de compte</p>
            <p className="text-sm leading-relaxed text-lime-foreground/80">
              Vos coordonnées et votre CV suffisent pour postuler. Vous recevez un e-mail de confirmation.
            </p>
          </div>
        </aside>
      </div>

      {/* Phones and tablets: « Postuler » at the bottom of the screen while the
          offer is read, stopping at its end: never over the footer. */}
      <div className="sticky bottom-0 z-30 mt-4 bg-background/95 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur lg:hidden">
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Partager l'offre"
            title="Partager l'offre"
            onClick={() => void share(title)}
            className="flex size-14 shrink-0 items-center justify-center rounded-full bg-card transition-colors hover:bg-card/80"
          >
            <Share2 className="size-5" />
          </button>
          <Link
            to={applyPath}
            className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-whatsapp text-[17px] font-semibold text-primary-foreground transition hover:brightness-95"
          >
            Postuler à cette offre
            <ArrowRight className="size-5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
