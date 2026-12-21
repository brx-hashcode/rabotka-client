import { useEffect, useState, type FormEvent } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { Briefcase, Loader2, Search, SlidersHorizontal, X } from "lucide-react";

import { Seo } from "@/hooks/use-seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { EMPLOYMENT_TYPE_VALUES } from "@/lib/employment-type";
import { jobBoardApi, type BoardFilters as Filters } from "@/lib/api/job-board-controller";
import { BoardCard } from "@/features/job-board/components/offer-parts";
import { BoardFilters, type BoardChoice } from "@/features/job-board/components/board-filters";
import { contractLabel } from "@/features/job-board/offer-text";

const SKELETONS = ["a", "b", "c", "d"];

/**
 * « Offres d'emploi »: the open offers of the businesses that recruit with
 * Rabotka, for anyone, with no account. The filters sit in a sidebar on a
 * wide screen and in a drawer on a phone; each offer opens its page, where
 * the visitor applies with a CV, as on the business's careers page.
 */
export default function JobBoard() {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [city, setCity] = useQueryState("city", parseAsString.withDefault(""));
  const [category, setCategory] = useQueryState("category", parseAsString.withDefault(""));
  const [contract, setContract] = useQueryState("contract", parseAsStringLiteral(EMPLOYMENT_TYPE_VALUES));
  const [drawer, setDrawer] = useState(false);
  // Typed here, searched on « Rechercher » (or after a pause): not a request per key.
  const [typed, setTyped] = useState(q);
  useEffect(() => setTyped(q), [q]);
  useEffect(() => {
    const next = typed.trim();
    if (next === q) return;
    const timer = setTimeout(() => void setQ(next || null), 500);
    return () => clearTimeout(timer);
  }, [typed, q, setQ]);

  const filters: Filters = {
    q: q || undefined,
    city: city || undefined,
    category: category || undefined,
    contract: contract ?? undefined,
  };
  const board = useInfiniteQuery({
    queryKey: ["job-board", filters],
    queryFn: ({ pageParam }) => jobBoardApi.list(filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 60_000,
  });
  const offers = board.data?.pages.flatMap((p) => p.items) ?? [];
  // Counted over the whole board, whatever the filters: the first page carries them.
  const facets = board.data?.pages[0]?.facets;
  const choice: BoardChoice = { city, category, contract: contract ?? "" };
  const chosen = [city, category, contract].filter(Boolean).length;
  const filtered = !!q || chosen > 0;
  const total = facets?.contracts.reduce((n, c) => n + c.count, 0);
  // The métiers with the most offers (the backend sends them most first).
  // « Autre » says nothing about a métier: not a shortcut.
  const popular = (facets?.categories ?? []).filter((c) => c.slug !== "autre").slice(0, 4);

  function choose(next: Partial<BoardChoice>) {
    if (next.city !== undefined) void setCity(next.city || null);
    if (next.category !== undefined) void setCategory(next.category || null);
    if (next.contract !== undefined) void setContract(next.contract || null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void setQ(typed.trim() || null);
  }

  function clearSearch() {
    setTyped("");
    void setQ(null);
  }

  function clearAll() {
    clearSearch();
    choose({ city: "", category: "", contract: "" });
  }

  // What is filtered on, each removable on its own.
  const chips = [
    q && { key: "q", label: `« ${q} »`, clear: clearSearch },
    city && { key: "city", label: city, clear: () => choose({ city: "" }) },
    contract && { key: "contract", label: contractLabel(contract), clear: () => choose({ contract: "" }) },
    category && {
      key: "category",
      label: facets?.categories.find((c) => c.slug === category)?.name ?? category,
      clear: () => choose({ category: "" }),
    },
  ].filter((c): c is { key: string; label: string; clear: () => void } => !!c);

  let count = "";
  if (filtered) {
    const s = offers.length > 1 ? "s" : "";
    count = `${offers.length}${board.hasNextPage ? "+" : ""} offre${s} trouvée${s}`;
  } else if (total !== undefined) {
    count = `${total} offre${total > 1 ? "s" : ""}`;
  }

  return (
    <div className="section-container pb-16 pt-24 lg:pt-28">
      <Seo
        title="Offres d'emploi – Rabotka"
        description="Les offres d'emploi des entreprises qui recrutent avec Rabotka. Postulez directement avec votre CV, sans créer de compte."
        canonical="/job-board"
      />
      {/* The search first: what most visitors came to do. */}
      <header className="relative overflow-hidden rounded-[2rem] bg-lime px-5 py-8 text-lime-foreground sm:px-10 sm:py-12">
        <div className="max-w-3xl space-y-3">
          <h1 className="text-3xl leading-tight sm:text-5xl">Offres d'emploi</h1>
          <p className="max-w-xl text-base text-lime-foreground/80 sm:text-lg">
            Les offres des entreprises qui recrutent avec Rabotka. Postulez directement avec votre CV, sans créer de
            compte.
          </p>
        </div>
        <form onSubmit={submit} role="search" className="mt-6 flex max-w-3xl gap-2 sm:mt-8">
          <div className="relative min-w-0 flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Métier, poste…"
              aria-label="Rechercher une offre"
              maxLength={80}
              className="h-14 rounded-2xl border-0 bg-card pl-12 text-base text-foreground ring-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lime-foreground/30 focus-visible:ring-offset-0"
            />
          </div>
          {/* Phones search as they type (and with the keyboard's key): the
              field's own magnifier is enough there. */}
          <Button
            type="submit"
            className="hidden h-14 rounded-2xl bg-foreground px-7 text-background hover:bg-foreground/90 sm:inline-flex"
          >
            Rechercher
          </Button>
        </form>
        {total !== undefined && total > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <p className="w-full font-medium text-lime-foreground/80 sm:w-auto">
              {total} offre{total > 1 ? "s" : ""} ouverte{total > 1 ? "s" : ""} en ce moment
              <span className="hidden sm:inline">{popular.length > 0 ? " · Métiers les plus demandés :" : ""}</span>
            </p>
            {popular.length > 0 && (
              <p className="w-full pt-1 font-medium text-lime-foreground/80 sm:hidden">Métiers les plus demandés :</p>
            )}
            {/* A shortcut into the list, already filtered. */}
            {popular.map((c) => (
              <button
                key={c.slug}
                type="button"
                aria-pressed={category === c.slug}
                onClick={() => choose({ category: category === c.slug ? "" : c.slug })}
                className={
                  category === c.slug
                    ? "rounded-full bg-lime-foreground px-3 py-1 font-medium text-lime"
                    : "rounded-full bg-card/70 px-3 py-1 font-medium text-lime-foreground transition-colors hover:bg-card"
                }
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className="mt-8 lg:mt-10 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        {/* Wide screens: the filters beside the list, in sight while it scrolls. */}
        <aside aria-label="Filtres" className="hidden rounded-3xl bg-card p-5 lg:sticky lg:top-28 lg:block">
          <div className="flex items-center justify-between pb-5">
            <h2 className="flex items-center gap-2 font-sans text-base font-semibold">
              <SlidersHorizontal className="size-4" />
              Filtres
            </h2>
            {chosen > 0 && (
              <button
                type="button"
                onClick={() => choose({ city: "", category: "", contract: "" })}
                className="text-sm font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
              >
                Effacer
              </button>
            )}
          </div>
          <BoardFilters facets={facets} value={choice} onChange={choose} />
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0" aria-live="polite">
              <p className="font-sans text-lg font-semibold">{board.isLoading ? "Chargement…" : count}</p>
              <p className="text-sm text-muted-foreground">Les plus récentes d'abord</p>
            </div>
            {/* Phones and tablets: the same filters, in a drawer. */}
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDrawer(true)}
              className="h-11 shrink-0 rounded-full bg-card px-4 lg:hidden"
            >
              <SlidersHorizontal className="size-4" />
              Filtres
              {chosen > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-lime text-xs font-semibold text-lime-foreground">
                  {chosen}
                </span>
              )}
            </Button>
          </div>

          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {chips.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={c.clear}
                  aria-label={`Retirer le filtre ${c.label}`}
                  className="inline-flex items-center gap-1 rounded-full bg-lime px-3 py-1 text-sm font-medium text-lime-foreground transition hover:brightness-95"
                >
                  {c.label}
                  <X className="size-3.5" />
                </button>
              ))}
              {chips.length > 1 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-sm font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  Tout effacer
                </button>
              )}
            </div>
          )}

          <section aria-busy={board.isLoading} className="space-y-3">
            {board.isLoading ? (
              SKELETONS.map((k) => <Skeleton key={k} className="h-36 w-full rounded-3xl" />)
            ) : board.isError ? (
              <div className="space-y-3 rounded-3xl bg-card p-6 text-center">
                <p className="font-medium">Les offres n'ont pas pu être chargées.</p>
                <Button variant="secondary" onClick={() => void board.refetch()}>
                  Réessayer
                </Button>
              </div>
            ) : offers.length === 0 ? (
              <div className="space-y-3 rounded-3xl bg-card p-10 text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-lime/60 text-lime-foreground">
                  <Briefcase className="size-5" />
                </span>
                {filtered ? (
                  <>
                    <p className="font-medium">Aucune offre ne correspond à votre recherche.</p>
                    <Button variant="secondary" onClick={clearAll}>
                      <X className="size-4" />
                      Effacer les filtres
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="font-medium">Aucune offre pour le moment.</p>
                    <p className="text-sm text-muted-foreground">
                      Revenez bientôt : de nouvelles offres sont publiées chaque semaine.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <>
                {offers.map((o) => (
                  <BoardCard key={`${o.company.slug}/${o.reference}`} offer={o} />
                ))}
                {board.hasNextPage && (
                  <div className="flex justify-center pt-2">
                    <Button
                      variant="secondary"
                      onClick={() => void board.fetchNextPage()}
                      disabled={board.isFetchingNextPage}
                      className="rounded-full bg-card px-6"
                    >
                      {board.isFetchingNextPage && <Loader2 className="size-4 animate-spin" />}
                      Voir plus d'offres
                    </Button>
                  </div>
                )}
              </>
            )}
          </section>

          <p className="pt-6 text-center text-sm text-muted-foreground">
            Vous recrutez ? Publiez vos offres sur{" "}
            <a href="https://business.rabotka.work" className="font-medium text-foreground underline underline-offset-2">
              business.rabotka.work
            </a>
            .
          </p>
        </div>
      </div>

      <Drawer open={drawer} onOpenChange={setDrawer}>
        <DrawerContent className="max-h-[88vh]">
          <DrawerHeader className="flex items-center justify-between px-6 pb-0 text-left">
            <DrawerTitle>Filtres</DrawerTitle>
            {chosen > 0 && (
              <button
                type="button"
                onClick={() => choose({ city: "", category: "", contract: "" })}
                className="text-sm font-medium text-muted-foreground underline underline-offset-2"
              >
                Effacer
              </button>
            )}
          </DrawerHeader>
          <BoardFilters facets={facets} value={choice} onChange={choose} className="overflow-y-auto px-4 py-4" />
          <div className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">
            <Button
              onClick={() => setDrawer(false)}
              className="h-12 w-full rounded-full bg-whatsapp text-white hover:bg-whatsapp-dark"
            >
              Voir les offres
            </Button>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
