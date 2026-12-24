import { Fragment, useEffect, useState } from "react";
import type { CSSProperties } from "react";
import type { HighlighterCore, ThemedToken } from "shiki/core";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

export type CodeLang =
  | "bash"
  | "http"
  | "java"
  | "javascript"
  | "json"
  | "php"
  | "python"
  | "text";

const THEME = "vitesse-light";

/**
 * One grammar per import, loaded the first time a block needs it: the PHP
 * grammar alone drags in HTML, CSS and SQL, and a reader who only opens the
 * OTP page in Node should not download it.
 */
const GRAMMARS: Record<Exclude<CodeLang, "text">, () => Promise<unknown>> = {
  bash: () => import("shiki/langs/bash.mjs"),
  http: () => import("shiki/langs/http.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  php: () => import("shiki/langs/php.mjs"),
  python: () => import("shiki/langs/python.mjs"),
};

let highlighter: Promise<HighlighterCore> | undefined;
const loaded = new Map<CodeLang, Promise<void>>();

/**
 * The JavaScript regex engine rather than Oniguruma: no WASM file to fetch,
 * and every grammar above tokenizes correctly with it.
 */
function getHighlighter(): Promise<HighlighterCore> {
  highlighter ??= Promise.all([
    import("shiki/core"),
    import("shiki/engine/javascript"),
  ]).then(([{ createHighlighterCore }, { createJavaScriptRegexEngine }]) =>
    createHighlighterCore({
      themes: [import("shiki/themes/vitesse-light.mjs")],
      langs: [],
      engine: createJavaScriptRegexEngine(),
    }),
  );
  return highlighter;
}

async function tokenize(
  code: string,
  lang: Exclude<CodeLang, "text">,
): Promise<ThemedToken[][]> {
  const core = await getHighlighter();
  let ready = loaded.get(lang);
  if (!ready) {
    ready = GRAMMARS[lang]().then((grammar) =>
      core.loadLanguage(grammar as Parameters<HighlighterCore["loadLanguage"]>[0]),
    );
    loaded.set(lang, ready);
  }
  await ready;
  return core.codeToTokens(code, { lang, theme: THEME }).tokens;
}

/**
 * Best guess from the first line, for the reference blocks that are not tagged:
 * a curl call, a JSON body, a raw HTTP exchange, or a JS comment header. URLs
 * and prose-like blocks stay plain.
 */
function guessLang(code: string): CodeLang {
  const start = code.trimStart();
  if (/^(curl|[a-z_]+=\$\()/.test(start)) return "bash";
  if (/^[[{]/.test(start)) return "json";
  if (/^(HTTP\/|(GET|POST|PUT|PATCH|DELETE) \S)/.test(start)) return "http";
  if (start.startsWith("//")) return "javascript";
  return "text";
}

// Bit flags of `ThemedToken.fontStyle`, as TextMate defines them.
const ITALIC = 1;
const BOLD = 2;
const UNDERLINE = 4;

function tokenStyle(token: ThemedToken): CSSProperties {
  const flags = token.fontStyle ?? 0;
  return {
    color: token.color,
    fontStyle: flags & ITALIC ? "italic" : undefined,
    fontWeight: flags & BOLD ? 600 : undefined,
    textDecoration: flags & UNDERLINE ? "underline" : undefined,
  };
}

/**
 * Tokens for `code`, or `null` until the grammar has loaded. The plain text is
 * shown meanwhile: same characters, same line breaks, so nothing moves when
 * the colours arrive.
 */
function useTokens(code: string, lang: CodeLang): ThemedToken[][] | null {
  const [result, setResult] = useState<{
    key: string;
    tokens: ThemedToken[][];
  } | null>(null);
  const key = `${lang}\u0000${code}`;

  useEffect(() => {
    if (lang === "text") return;
    let cancelled = false;
    tokenize(code, lang)
      .then((tokens) => {
        if (!cancelled) setResult({ key, tokens });
      })
      // A grammar that fails to load leaves the block readable, uncoloured.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [code, lang, key]);

  return result?.key === key ? result.tokens : null;
}

type HighlightedCodeProps = {
  readonly code: string;
  readonly lang?: CodeLang;
  readonly className?: string;
};

/**
 * A code block of the developer docs: syntax colours, a copy button, and
 * horizontal scrolling rather than wrapping (these are URLs, JSON and source,
 * where a break inserted for layout changes what the reader copies).
 */
export function HighlightedCode({
  code,
  lang = guessLang(code),
  className,
}: HighlightedCodeProps) {
  const tokens = useTokens(code, lang);

  return (
    <div className={cn("relative", className)}>
      {/* `pr-14` keeps the longest line from running under the button. */}
      <CopyButton value={code} />
      <pre className="bg-card shadow-soft overflow-x-auto rounded-lg p-4 pr-14 text-[12.5px] leading-[1.7] text-[#393a34]">
        <code className="font-mono">
          {tokens
            ? tokens.map((line, index) => (
                <Fragment key={index}>
                  {line.map((token, at) => (
                    <span key={at} style={tokenStyle(token)}>
                      {token.content}
                    </span>
                  ))}
                  {index < tokens.length - 1 && "\n"}
                </Fragment>
              ))
            : code}
        </code>
      </pre>
    </div>
  );
}
