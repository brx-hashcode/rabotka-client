declare global {
  interface Window {
    /** Defined in index.html: the skeleton's one drawing. */
    rabotkaSkeleton?: (path: string, withNav: boolean) => string;
    /** Defined in index.html: whether a path is a signed-in screen. */
    rabotkaIsSignedInPath?: (path: string) => boolean;
    /** Defined in index.html: whether a path is a tab screen (bottom bar). */
    rabotkaIsTabPath?: (path: string) => boolean;
    /** Defined in index.html: runs once the first screen is up. */
    rabotkaAfterFirstScreen?: (run: () => void) => void;
  }
}

/**
 * The logo on the warm background, pulsing — the page's first paint on public
 * pages (index.html). Drawn again wherever a public page waits (its code, a
 * session check), so the logo stays until the page is there instead of
 * giving way to a spinner.
 */
export function LogoSplash() {
  return (
    <div className="logo-splash" role="status" aria-busy="true">
      <img className="logo-img" src="/splash-logo.png" alt="" width={64} height={64} />
      <span className="sr-only">Chargement…</span>
    </div>
  );
}

/**
 * The skeleton of a signed-in screen (Accueil, Profil, or a list), drawn by
 * `rabotkaSkeleton` in index.html — the same drawing as the first paint, so
 * the hand-over shows nothing. Static, trusted markup (no data in it).
 */
export function SkeletonScreen({
  path,
  withNav,
}: Readonly<{ path: string; withNav: boolean }>) {
  const html = globalThis.window?.rabotkaSkeleton?.(path, withNav) ?? "";
  return (
    <div className="sk" role="status" aria-busy="true">
      <span className="sr-only">Chargement…</span>
      <div className="contents" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

/**
 * What a wait before the router shows (the WhatsApp link exchange): the same
 * as the first paint for this page — its skeleton when it is a signed-in
 * screen, the logo otherwise.
 */
export function StartupScreen({ path }: Readonly<{ path: string }>) {
  const w = globalThis.window;
  if (w?.rabotkaIsSignedInPath?.(path)) {
    return <SkeletonScreen path={path} withNav={!!w.rabotkaIsTabPath?.(path)} />;
  }
  return <LogoSplash />;
}
