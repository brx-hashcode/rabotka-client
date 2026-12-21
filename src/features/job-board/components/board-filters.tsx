import { useState } from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import type { EmploymentTypeValue } from "@/lib/employment-type";
import { contractLabel } from "../offer-text";
import type { BoardPage } from "@/lib/api/job-board-controller";

/** Shown before « Voir tout »: the métiers list runs long once offers grow. */
const FIRST = 6;

export type BoardFacets = BoardPage["facets"];
export type BoardChoice = {
  city: string;
  category: string;
  contract: EmploymentTypeValue | "";
};

type Option = { value: string; label: string; count: number };

/**
 * One filter: its options with their count, one chosen at a time (the
 * board filters on one city, one métier, one contract). Choosing the chosen
 * one again lets it go.
 */
function FilterGroup({
  title,
  options,
  value,
  onChange,
}: Readonly<{ title: string; options: Option[]; value: string; onChange: (v: string) => void }>) {
  const [all, setAll] = useState(false);
  if (options.length === 0) return null;
  // The chosen one stays in sight even past the first few.
  const shown = all
    ? options
    : options.filter((o, i) => i < FIRST || o.value === value);
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</legend>
      <ul className="space-y-0.5">
        {shown.map((o) => {
          const on = o.value === value;
          return (
            <li key={o.value}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onChange(on ? "" : o.value)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors",
                  on ? "bg-lime font-medium text-lime-foreground" : "hover:bg-muted",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-full",
                    on ? "bg-lime-foreground text-lime" : "bg-foreground/10",
                  )}
                >
                  {on && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1 break-words leading-snug">{o.label}</span>
                <span
                  className={cn(
                    "min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums",
                    on ? "bg-lime-foreground/10" : "bg-muted text-muted-foreground",
                  )}
                >
                  {o.count}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {options.length > FIRST && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="px-3 text-sm font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
        >
          {all ? "Voir moins" : `Voir tout (${options.length})`}
        </button>
      )}
    </fieldset>
  );
}

/** Ville, contrat and métier, with how many offers each has on the whole board. */
export function BoardFilters({
  facets,
  value,
  onChange,
  className,
}: Readonly<{
  facets: BoardFacets | undefined;
  value: BoardChoice;
  onChange: (next: Partial<BoardChoice>) => void;
  className?: string;
}>) {
  if (!facets) {
    return (
      <div className={cn("space-y-3", className)} aria-hidden>
        {["a", "b", "c"].map((k) => (
          <div key={k} className="h-24 animate-pulse rounded-xl bg-muted/60" />
        ))}
      </div>
    );
  }
  return (
    <div className={cn("space-y-6", className)}>
      <FilterGroup
        title="Ville"
        options={facets.cities.map((c) => ({ value: c.value, label: c.value, count: c.count }))}
        value={value.city}
        onChange={(city) => onChange({ city })}
      />
      <FilterGroup
        title="Contrat"
        options={facets.contracts.map((c) => ({
          value: c.value,
          label: contractLabel(c.value),
          count: c.count,
        }))}
        value={value.contract}
        onChange={(contract) => onChange({ contract: contract as BoardChoice["contract"] })}
      />
      <FilterGroup
        title="Métier"
        options={facets.categories.map((c) => ({ value: c.slug, label: c.name, count: c.count }))}
        value={value.category}
        onChange={(category) => onChange({ category })}
      />
    </div>
  );
}
