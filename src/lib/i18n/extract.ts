import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

// The catalog: every piece of interface text the app's own code can show, collected from the
// source. Only these strings are ever machine-translated, so the translation endpoint can't be
// used to translate anything else, and people's own words (listings, chat) stay as written.

/** Where interface text lives. Tests, fixtures, scripts and server internals don't show text. */
const ROOTS = ["src/app", "src/components", "src/lib", "src/server/actions", "src/modules"];
const SKIP = /(\.test\.|\.integration\.test\.|[\\/]infrastructure[\\/]|[\\/]fixtures[\\/]|[\\/]lib[\\/]i18n[\\/])/;

/** Attributes people see or hear. */
const TEXT_ATTRIBUTES = new Set(["placeholder", "aria-label", "title", "alt", "label", "hint", "aria-valuetext"]);

const ENTITIES: Record<string, string> = { "&apos;": "'", "&quot;": '"', "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&middot;": "·", "&rarr;": "→", "&larr;": "←", "&hellip;": "…", "&mdash;": "—", "&ndash;": "–", "&times;": "×" };

/** How text is compared: whitespace collapsed and trimmed, as it reaches the screen. */
export const normalizeText = (s: string) => s.replace(/\s+/g, " ").trim();

const decode = (s: string) => s.replace(/&[a-z]+;/g, (e) => ENTITIES[e] ?? e);

/** Styling classes that are plain words, so a class list made of them isn't mistaken for text. */
const UTILITIES = new Set(
  "flex grid block inline hidden contents relative absolute fixed sticky static glass grow shrink truncate italic underline uppercase lowercase capitalize rounded border shadow transition antialiased container isolate invisible visible ring outline peer group skeleton sr-only".split(" "),
);

/** Tailwind class lists, ids, paths and codes, not words for people. */
function looksLikeText(s: string) {
  const t = normalizeText(s);
  if (t.length < 2 || t.length > 400 || !/\p{L}{2}/u.test(t)) return false;
  if (/^(https?:|\/|#|\.|@|data:|mailto:)/.test(t) || /[{}<>`=]|=>|\$\{/.test(t)) return false;
  const tokens = t.split(" ");
  if (tokens.length === 1) {
    // A single word: a label like "Packing", not an identifier like "awaiting_shipment" or "usdc-base".
    return /^\p{Lu}[\p{Ll}'’]+[.!?…]?$/u.test(t) || /^\p{Lu}\p{Ll}+ ?·/u.test(t);
  }
  const classLike = tokens.filter((x) => (/^[!a-z0-9:\-[\]/.%#_()&>~*,']+$/.test(x) && /[-:[\]/]/.test(x)) || UTILITIES.has(x)).length;
  if (classLike / tokens.length >= 0.5) return false;
  // Mostly real words.
  return tokens.filter((x) => /^[\p{L}'’]+[.,!?:;…)]*$/u.test(x)).length >= Math.ceil(tokens.length / 2);
}

function files(dir: string): string[] {
  let out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out = out.concat(files(path));
    else if (/\.(tsx?|mts)$/.test(name) && !SKIP.test(path)) out.push(path);
  }
  return out;
}

function collect(source: ts.SourceFile, into: Set<string>) {
  const add = (s: string) => {
    const t = normalizeText(decode(s));
    if (t.length >= 2 && /\p{L}/u.test(t)) into.add(t);
  };
  const inJsxChildren = (n: ts.Node) => ts.isJsxExpression(n.parent) && (ts.isJsxElement(n.parent.parent) || ts.isJsxFragment(n.parent.parent));
  const visit = (n: ts.Node) => {
    if (ts.isJsxText(n)) {
      // Words on screen, not a path or a symbol written out (/s/, ×).
      const t = normalizeText(n.text);
      if (/\p{L}{2}/u.test(t) && !/^(\/|https?:)/.test(t)) add(n.text);
    } else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const parent = n.parent;
      if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent) || ts.isLiteralTypeNode(parent) || ts.isPropertyAssignment(parent) && parent.name === n) {
        // Module paths, type unions and object keys.
      } else if (ts.isJsxAttribute(parent)) {
        if (TEXT_ATTRIBUTES.has(parent.name.getText(source)) && looksLikeText(n.text)) add(n.text);
      } else if (inJsxChildren(n) || looksLikeText(n.text)) {
        add(n.text);
      }
    } else if (ts.isTemplateExpression(n)) {
      for (const part of [n.head.text, ...n.templateSpans.map((s) => s.literal.text)]) if (looksLikeText(part)) add(part);
    }
    ts.forEachChild(n, visit);
  };
  visit(source);
}

/** The catalog as it stands in the source, with a version that changes when it does. */
export function extractCatalog(root = process.cwd()) {
  const strings = new Set<string>();
  for (const dir of ROOTS) {
    for (const path of files(join(root, dir))) {
      const text = readFileSync(path, "utf8");
      collect(ts.createSourceFile(relative(root, path), text, ts.ScriptTarget.Latest, true, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS), strings);
    }
  }
  const sorted = [...strings].sort();
  return { version: createHash("sha256").update(sorted.join("\n")).digest("hex").slice(0, 12), strings: sorted };
}
