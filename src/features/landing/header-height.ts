/** The fixed header's real height (taller with the business bar above it): where an anchor should land below it. */
export function headerHeight(): number {
  return document.querySelector("header")?.offsetHeight ?? 80;
}
