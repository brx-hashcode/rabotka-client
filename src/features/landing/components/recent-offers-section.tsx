import { Link } from "react-router";
import { ArrowRight, Briefcase, MapPin } from "lucide-react";

import { CompanyLogo } from "@/features/job-board/components/offer-parts";
import { boardOfferPath } from "@/features/job-board/links";
import { contractLabel, offerPlace, titleWithGender } from "@/features/job-board/offer-text";
import { useBoardPreview } from "@/features/job-board/use-board-preview";

/**
 * « Offres d'emploi récentes »: the job board's newest offers, on the home
 * page, for the visitor looking for a job in a company rather than a mission.
 * Applying needs no account. Not shown while the board is empty.
 */
export function RecentOffersSection() {
  const { offers, total } = useBoardPreview();
  if (offers.length === 0) return null;

  return (
    <section id="offres" aria-labelledby="recent-offers-title" className="py-16 lg:py-24">
      <div className="section-container space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <h2 id="recent-offers-title" className="font-display text-3xl font-bold sm:text-4xl">
              Offres d'emploi récentes
            </h2>
            <p className="text-lg text-muted-foreground">
              Des entreprises recrutent avec Rabotka. Postulez en ligne avec votre CV, sans créer de compte.
            </p>
          </div>
          <Link
            to="/job-board"
            className="inline-flex items-center gap-2 font-semibold text-whatsapp-dark underline-offset-4 hover:underline"
          >
            Voir les {total} offres
            <ArrowRight className="size-4" />
          </Link>
        </div>

        <ul className="grid gap-4 md:grid-cols-3">
          {offers.map((o) => {
            const place = offerPlace(o);
            return (
              <li key={`${o.company.slug}/${o.reference}`}>
                <Link
                  to={boardOfferPath(o.company.slug, o.reference)}
                  className="flex h-full flex-col gap-4 rounded-3xl bg-card p-5 transition-colors hover:bg-card/70"
                >
                  <div className="flex items-center gap-3">
                    <CompanyLogo company={o.company} className="size-11" />
                    <span className="truncate text-sm font-medium text-muted-foreground">{o.company.name}</span>
                  </div>
                  <p className="font-sans text-lg font-semibold leading-snug">{titleWithGender(o.title, o.language)}</p>
                  <ul className="mt-auto flex flex-wrap gap-1.5 text-xs font-medium">
                    {place && (
                      <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-foreground/80">
                        <MapPin className="size-3.5" />
                        {place}
                      </li>
                    )}
                    <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-foreground/80">
                      <Briefcase className="size-3.5" />
                      {contractLabel(o.employmentType)}
                    </li>
                  </ul>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
