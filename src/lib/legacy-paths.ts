/**
 * The app's French addresses, before 2026-12-09, and their English ones.
 *
 * WhatsApp messages, e-mails, stored notifications and bookmarks still carry
 * `/candidatures/:id`, `/entretiens/:id/entrainement?seance=…`, `/portefeuille`…
 * None of them is a route any more: the catch-all route asks here before
 * showing « Page introuvable », and replaces the address with its English one.
 */

/** Whole paths, matched before the first segment alone. */
const NESTED: [RegExp, (...ids: string[]) => string][] = [
  [/^\/candidatures\/([^/]+)\/paiement$/, (id) => `/received-applications/${id}/payment`],
  [/^\/applications\/([^/]+)\/paiement$/, (id) => `/applications/${id}/payment`],
  [/^\/entretiens\/([^/]+)\/visio$/, (id) => `/interviews/${id}/video`],
  [/^\/entretiens\/([^/]+)\/entrainement$/, (id) => `/interviews/${id}/practice`],
  [/^\/penalites\/paiement$/, () => "/penalties/payment"],
  [/^\/profile\/ajouter-compte$/, () => "/profile/add-account"],
];

/** The first segment; the rest of the path is kept. */
const ROOTS: Record<string, string> = {
  candidatures: "received-applications",
  "mes-candidatures": "my-applications",
  entretiens: "interviews",
  offres: "offers",
  favoris: "saved-jobs",
  portefeuille: "wallet",
  recommandations: "recommendations",
  "recherche-offres": "job-search",
  recherche: "search",
  "profils-contactes": "contacted-profiles",
  reunion: "meeting",
  discussions: "messages",
  emplois: "job-board",
};

/** Parameter names. */
const PARAMS: Record<string, string> = { seance: "session", paye: "paid" };

function englishPath(pathname: string): string {
  for (const [pattern, to] of NESTED) {
    const match = pattern.exec(pathname);
    if (match) return to(...match.slice(1));
  }
  const [, root, ...rest] = pathname.split("/");
  const english = root === undefined ? undefined : ROOTS[root];
  return english ? ["", english, ...rest].join("/") : pathname;
}

/** The English address of a French one (path and query), or null when it is not one. */
export function englishAppUrl(pathname: string, search: string): string | null {
  const path = englishPath(pathname);
  const params = new URLSearchParams(search);
  const query = new URLSearchParams();
  let renamed = false;
  for (const [key, value] of params) {
    const name = PARAMS[key] ?? key;
    if (name !== key) renamed = true;
    query.append(name, value);
  }
  if (path === pathname && !renamed) return null;
  const q = query.toString();
  return q ? `${path}?${q}` : path;
}
