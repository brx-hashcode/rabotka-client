/**
 * The build's public settings. A plain check rather than a schema library:
 * this module is in the first download every visitor makes, and the
 * validation library it used to load cost more than the rest of it.
 */
function optional(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function optionalUrl(name: string, value: unknown): string | undefined {
  const url = optional(value);
  if (url === undefined) return undefined;
  try {
    new URL(url);
  } catch {
    throw new Error(`${name} must be a URL, got « ${url} »`);
  }
  return url;
}

export const env = {
  VITE_SITE_URL: optionalUrl("VITE_SITE_URL", import.meta.env.VITE_SITE_URL),
  VITE_GA_MEASUREMENT_ID: optional(import.meta.env.VITE_GA_MEASUREMENT_ID),
} as const;
