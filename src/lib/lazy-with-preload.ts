import {
  createElement,
  lazy,
  type ComponentType,
  type FunctionComponent,
} from "react";

/**
 * `React.lazy`, plus a `preload()` after which the component renders at once.
 *
 * A plain lazy component suspends the first time it renders even when its
 * code is already loaded (it waits for its own promise), so the route's
 * Suspense loader flashes. Once preloaded, this one renders the component
 * directly. Used where a screen is known in advance — the home a switch of
 * account lands on.
 */
export function lazyWithPreload<P extends object>(
  factory: () => Promise<{ default: ComponentType<P> }>,
): FunctionComponent<P> & { preload: () => Promise<void> } {
  let loaded: ComponentType<P> | null = null;
  const Lazy = lazy(factory);
  const Preloadable = (props: P) =>
    createElement((loaded ?? Lazy) as ComponentType<P>, props);
  return Object.assign(Preloadable, {
    preload: () =>
      factory().then((module) => {
        loaded = module.default;
      }),
  });
}
