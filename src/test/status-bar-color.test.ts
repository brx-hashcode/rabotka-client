import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { STATUS_BAR } from "@/hooks/use-status-bar-color";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const css = read("src/styles/index.css");
const html = read("index.html");

/** `--name` (« 216 33% 96% ») as hex, from the first rule opening with `selector`. */
function token(selector: string, name: string): string {
  const block = css.slice(css.indexOf(`${selector} {`));
  const [, h, s, l] = new RegExp(`--${name}:\\s*([\\d.]+)\\s+([\\d.]+)%\\s+([\\d.]+)%`).exec(block)!.map(Number);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

describe("status bar colour", () => {
  // The brand's lime hex and its rounded HSL token are two levels apart: a
  // difference nobody sees. Anything more is a bar that no longer matches.
  it.each([
    ["page", token(":root", "background")],
    ["lime", token(":root", "lime")],
    ["site", token(".theme-classic", "background")],
    ["chat", token(":root", "chat-wallpaper")],
  ] as const)("%s is the colour at the top of its pages", (name, expected) => {
    const levels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
    const want = levels(expected);
    for (const [i, level] of levels(STATUS_BAR[name]).entries()) {
      expect(Math.abs(level - want[i])).toBeLessThanOrEqual(2);
    }
  });

  it("is the page's grey from the first paint, and lime on home", () => {
    expect(html).toContain(`<meta name="theme-color" content="${STATUS_BAR.page}" />`);
    expect(html).toContain(
      `html, body, #status-bar { background-color: var(--status-bar, ${STATUS_BAR.page}); }`,
    );
    expect(html).toContain('<div id="status-bar" aria-hidden="true"></div>');
    expect(html).toContain(`setProperty("--status-bar", "${STATUS_BAR.lime}")`);
    const manifest = JSON.parse(read("public/manifest.webmanifest")) as Record<string, string>;
    expect(manifest.theme_color).toBe(STATUS_BAR.page);
    expect(manifest.background_color).toBe(STATUS_BAR.page);
  });

  it("leaves the bar to iOS, in its light look", () => {
    expect(html).toContain('name="apple-mobile-web-app-status-bar-style" content="default"');
    expect(html).toContain('<meta name="color-scheme" content="light" />');
  });
});
