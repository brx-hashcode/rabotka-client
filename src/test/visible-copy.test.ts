import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Phrases that make the app sound machine-written or cheap. The same rules as
 * the emails: say what happens and what to do, then stop.
 */
const BANNED: [string, RegExp][] = [
  ["sans compte", /sans (créer (de|un) )?compte|aucun compte à créer|pas (besoin )?de compte/i],
  ["sans mot de passe", /(pas de|sans|aucun) mot de passe/i],
  ["rien à installer", /rien à installer|sans (application|télécharger)/i],
  ["quelques minutes", /quelques minutes suffisent|en quelques (minutes|étapes|messages)|prête? en \d+ minutes/i],
  ["avec succès", /avec succès/i],
  ["veuillez", /veuillez/i],
  ["n'hésitez pas", /n['’]hésitez pas/i],
  ["bonne nouvelle", /bonne nouvelle/i],
  ["débloquer", /débloqu|déverrouill/i],
  ["(e)", /[a-zé]\(e\)/i],
  ["KYC", /\bKYC\b/],
];

/** Written for developers or lawyers, or not shown to anyone. */
const SKIPPED = /content\/legal|developers-api|code-samples|\.test\.tsx?$|src\/test\//;

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return files(path);
    return /\.tsx?$/.test(e.name) && !SKIPPED.test(path) ? [path] : [];
  });
}

/** Every string and JSX text of a file, comments left out, on one line each. */
function texts(path: string): string[] {
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
      const text = node.text.replace(/&apos;/g, "'").replace(/\s+/g, " ").trim();
      // A sentence, not an identifier or a class name.
      if (/\s/.test(text)) found.push(text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe("visible copy", () => {
  it("says none of the banned phrases", () => {
    const html = readFileSync("index.html", "utf8").split("\n");
    const all = [...files("src").map((f) => [f, texts(f)] as const), ["index.html", html] as const];
    const found = all.flatMap(([file, lines]) =>
      lines.flatMap((line) => BANNED.filter(([, re]) => re.test(line)).map(([name]) => `${file}: « ${name} » in "${line}"`)),
    );
    expect(found).toEqual([]);
  }, 30_000);
});
