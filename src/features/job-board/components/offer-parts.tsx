import { Link } from "react-router";
import { ArrowUpRight, Briefcase, MapPin, Wallet } from "lucide-react";

import { cn } from "@/lib/utils";
import type { BoardCompany, BoardItem } from "@/lib/api/job-board-controller";
import { boardOfferPath } from "../links";
import { contractLabel, offerBadges, offerPay, offerPlace, parseDescription, titleWithGender } from "../offer-text";

/** The company's logo, or its initial on lime. */
export function CompanyLogo({
  company,
  className,
}: Readonly<{ company: Pick<BoardCompany, "name" | "logoUrl">; className?: string }>) {
  return company.logoUrl ? (
    <img
      src={company.logoUrl}
      alt=""
      loading="lazy"
      className={cn("size-12 shrink-0 rounded-xl bg-background object-contain", className)}
    />
  ) : (
    <span
      aria-hidden
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-xl bg-lime font-semibold text-lime-foreground",
        className,
      )}
    >
      {company.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

const DAY = 24 * 60 * 60 * 1000;

/** « Aujourd'hui », « Il y a 3 jours », then the date: how fresh the offer is. */
function publishedAgo(iso: string, now = Date.now()): string {
  const days = Math.floor((now - new Date(iso).getTime()) / DAY);
  if (days <= 0) return "Aujourd'hui";
  if (days === 1) return "Hier";
  if (days < 30) return `Il y a ${days} jours`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

/** One offer in the list: who, what, where, the contract, the pay when shown. */
export function BoardCard({ offer }: Readonly<{ offer: BoardItem }>) {
  const pay = offerPay(offer);
  const place = offerPlace(offer);
  const badges = offerBadges(offer);
  const title = titleWithGender(offer.title, offer.language);
  return (
    <Link
      to={boardOfferPath(offer.company.slug, offer.reference)}
      aria-label={`${title}, ${offer.company.name}`}
      className="group flex gap-4 rounded-3xl bg-card p-4 sm:gap-5 sm:p-6"
    >
      <CompanyLogo company={offer.company} className="size-12 sm:size-14" />
      <div className="min-w-0 flex-1 space-y-3">
        <div className="space-y-1">
          <h2 className="font-sans text-base font-semibold leading-snug text-foreground sm:text-lg">{title}</h2>
          <p className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
            <span className="truncate font-medium text-foreground/80">{offer.company.name}</span>
            <span aria-hidden>·</span>
            <time dateTime={offer.publishedAt} className="shrink-0">
              {publishedAgo(offer.publishedAt)}
            </time>
          </p>
        </div>
        <ul className="flex flex-wrap gap-1.5 text-xs font-medium sm:text-sm">
          {badges.map((b) => (
            <li key={b} className="rounded-full bg-lime px-2.5 py-1 text-lime-foreground">
              {b}
            </li>
          ))}
          {place && (
            <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-foreground/80">
              <MapPin className="size-3.5" />
              {place}
            </li>
          )}
          <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-foreground/80">
            <Briefcase className="size-3.5" />
            {contractLabel(offer.employmentType)}
          </li>
          {pay && (
            <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-foreground">
              <Wallet className="size-3.5" />
              {pay}
            </li>
          )}
        </ul>
        {offer.summary && (
          <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{offer.summary}</p>
        )}
      </div>
      {/* Wide screens: where the click leads, shown as the card is pointed at. */}
      <span
        aria-hidden
        className="hidden size-10 shrink-0 items-center justify-center self-center rounded-full bg-muted text-foreground transition-colors group-hover:bg-foreground group-hover:text-background sm:flex"
      >
        <ArrowUpRight className="size-5" />
      </span>
    </Link>
  );
}

/** Plain text as people type it, with its « - » lines shown as a list. */
export function DescriptionText({ text, className }: Readonly<{ text: string; className?: string }>) {
  return (
    <div className={cn("space-y-3 leading-relaxed", className)}>
      {parseDescription(text).map((block, i) =>
        block.kind === "heading" ? (
          <h3 key={i} className="pt-5 font-sans text-lg font-semibold text-foreground first:pt-0">
            {block.text}
          </h3>
        ) : block.kind === "subheading" ? (
          <p key={i} className="pt-1 font-semibold text-foreground">
            {block.text}
          </p>
        ) : block.kind === "text" ? (
          <p key={i} className="break-words">
            {block.text}
          </p>
        ) : (
          <ul key={i} className="space-y-2">
            {block.items.map((item, j) => (
              <li key={j} className="flex gap-3">
                <span aria-hidden className="mt-[0.65em] size-1.5 shrink-0 rounded-full bg-whatsapp-dark" />
                <span className="min-w-0 break-words">
                  {item.label && <strong className="font-semibold">{item.label} : </strong>}
                  {item.text}
                </span>
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
