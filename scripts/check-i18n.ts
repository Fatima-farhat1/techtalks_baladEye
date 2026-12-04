/**
 * Checks the Arabic translation of the screens in scope (public, auth, resident, admin; not the
 * municipality screens, which teammate D is building).
 *
 *   npx tsx scripts/check-i18n.ts            every English string the code translates has a
 *                                            hand-written entry in src/lib/i18n/dictionary.ts
 *   npx tsx scripts/check-i18n.ts --unwrapped  visible text that is not passed through t()/<T> yet
 *
 * Exits with 1 when something is missing. Strings the code translates:
 * - t("...") and <T>...</T>
 * - UI-text properties in object literals (label, title, body, ...): navigation, FAQ and similar
 *   lists that the screens pass through t() when they render them.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { AR } from "../src/lib/i18n/dictionary";

const ROOT = path.resolve(__dirname, "..");

const SCOPE = [
  "src/app/(public)",
  "src/app/(auth)",
  "src/app/(resident)",
  "src/app/admin",
  "src/app/page.tsx",
  "src/app/not-found.tsx",
  "src/components/auth",
  "src/components/explore",
  "src/components/home",
  "src/components/info",
  "src/components/layout",
  "src/components/maps",
  "src/components/reports",
  "src/components/ui",
  "src/features/admin/components",
  "src/features/reports/components",
];
const OUT_OF_SCOPE = [/components[\\/]layout[\\/]MunicipalityShell\.tsx$/, /components[\\/]municipality[\\/]/];

/**
 * Files whose string literals reach the screens through t() or <T> at render time: status and
 * category names, form and server error messages, timeline labels, municipality and city names.
 */
const MESSAGE_SOURCES = [
  "src/lib/constants.ts",
  "src/lib/navigation.ts",
  "src/features/reports/constants.ts",
  "src/lib/validation",
  "src/server/validation",
  "src/server/serializers",
  "src/server/domain/municipalities.ts",
  "src/server/domain/geo.ts",
  "src/server/domain/rating-eligibility.ts",
  "src/features/admin/types.ts",
];
/** Server files whose HttpError messages are shown to people. */
const ERROR_SOURCES = ["src/server", "src/app/api", "src/features/admin"];

/** Object properties whose string values are screen text. */
const TEXT_PROPS = new Set([
  "label", "title", "heading", "body", "question", "answer", "description", "text", "hint",
  "placeholder", "cta", "lead", "subtitle", "empty", "help", "caption", "summary", "q", "a", "group",
  "message", "error", "reason", "comment", "note",
]);
/** JSX attributes whose string values are screen text. */
const TEXT_ATTRS = new Set(["placeholder", "aria-label", "title", "label", "alt", "hint", "description", "emptyText", "heading", "subtitle", "confirmLabel", "cancelLabel"]);

/** Shared components that translate these string props themselves (they render them with t() or <T>). */
const TRANSLATING: Record<string, string[]> = {
  InfoPage: ["title", "intro"],
  InfoSection: ["title"],
  PageHeading: ["title", "description"],
  EmptyState: ["title", "description", "text"],
  ErrorMessage: ["title", "message"],
  Notice: ["title", "message"],
  LoadingState: ["label"],
  Spinner: ["label"],
  Trans: ["text"],
  BackButton: ["label"],
  RejectionNote: ["title"],
  ReportDetails: ["backLabel"],
};

/** Not words: numbers, symbols, ids, CSS, paths, brand. */
function isText(s: string) {
  const v = s.trim();
  if (!/[A-Za-z]{2}/.test(v)) return false;
  if (/^(BaladEye|OK|PNG|JPG|BE-\d+)$/.test(v)) return false;
  if (/^[A-Z]{3,}$/.test(v)) return !/^(PNG|JPE?G|GPS|EXIF)$/.test(v);
  if (/^[\w./:-]+$/.test(v) && !/^[A-Z][a-z]+$/.test(v) && !/\s/.test(v)) return /^[A-Z][a-z]/.test(v);
  if (/^(https?:|\/|#|mailto:)/.test(v)) return false;
  return true;
}

function files(entry: string): string[] {
  const full = path.join(ROOT, entry);
  try {
    if (statSync(full).isFile()) return [full];
  } catch {
    return [];
  }
  return readdirSync(full, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => path.join(full, f));
}

const inScope = [...new Set(SCOPE.flatMap(files))].filter((f) => !OUT_OF_SCOPE.some((re) => re.test(f)));

const isT = (node: ts.Node) =>
  ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "t";

/** Is this node inside a t(...) call or a <T> element? */
function wrapped(node: ts.Node) {
  for (let p = node.parent; p; p = p.parent) {
    if (isT(p)) return true;
    if (ts.isJsxElement(p) && p.openingElement.tagName.getText() === "T") return true;
    if (ts.isJsxAttribute(p) || ts.isPropertyAssignment(p)) return false;
  }
  return false;
}

/** A string literal that is rendered as a JSX child, through ?:, && or ?? only. */
function inJsxChild(node: ts.Node) {
  let p = node.parent;
  while (p && (ts.isConditionalExpression(p) || ts.isParenthesizedExpression(p) || (ts.isBinaryExpression(p) && p.left !== node))) {
    if (ts.isConditionalExpression(p) && p.condition === node) return false;
    node = p;
    p = p.parent;
  }
  return !!p && ts.isJsxExpression(p) && !!p.parent && (ts.isJsxElement(p.parent) || ts.isJsxFragment(p.parent));
}

interface Hit { file: string; line: number; text: string }
const translated: Hit[] = [];
const unwrapped: Hit[] = [];

for (const file of inScope) {
  const code = readFileSync(file, "utf8");
  const lines = code.split("\n");
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const hit = (node: ts.Node, text: string): Hit => ({
    file: path.relative(ROOT, file),
    line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1,
    text: text.replace(/\s+/g, " ").trim(),
  });

  const visit = (node: ts.Node): void => {
    // t("literal")
    if (isT(node)) {
      const arg = (node as ts.CallExpression).arguments[0];
      if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))) translated.push(hit(arg, arg.text));
    }
    // <T>literal</T>
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === "T") {
      const text = node.children
        .map((c) => (ts.isJsxText(c) ? c.text : ts.isJsxExpression(c) && c.expression && ts.isStringLiteral(c.expression) ? c.expression.text : ""))
        .join("");
      if (text.trim()) translated.push(hit(node, text));
    }
    // { label: "..." } in data lists
    if (ts.isPropertyAssignment(node) && TEXT_PROPS.has(node.name.getText().replace(/["']/g, ""))) {
      const v = node.initializer;
      if ((ts.isStringLiteral(v) || ts.isNoSubstitutionTemplateLiteral(v)) && looksLikeText(v.text)) translated.push(hit(v, v.text));
    }
    // A line after an "i18n-ignore" comment is skipped (say why in the comment).
    const lineNo = source.getLineAndCharacterOfPosition(node.getStart()).line;
    if (lineNo > 0 && /i18n-ignore/.test(lines[lineNo - 1])) return;
    // Visible JSX text
    if (ts.isJsxText(node) && isText(node.text) && !wrapped(node)) unwrapped.push(hit(node, node.text));
    // {busy ? "Saving..." : "Save"} and {error && "Something went wrong"} among JSX children
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && isText(node.text) && inJsxChild(node) && !wrapped(node)) {
      unwrapped.push(hit(node, node.text));
    }
    // Props of components that translate them: <PageHeading title="..."> and <Trans text="...">
    // <Trans text={n === 1 ? "{n} flag" : "{n} flags"} />: both branches are keys.
    if (ts.isJsxAttribute(node) && node.initializer && ts.isJsxExpression(node.initializer)) {
      const element = node.parent.parent as ts.JsxOpeningLikeElement;
      const e = node.initializer.expression;
      if (e && ts.isConditionalExpression(e) && TRANSLATING[element.tagName.getText()]?.includes(node.name.getText())) {
        for (const b of [e.whenTrue, e.whenFalse]) if (ts.isStringLiteral(b)) translated.push(hit(b, b.text));
      }
    }
    if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer)) {
      const element = node.parent.parent as ts.JsxOpeningLikeElement;
      if (TRANSLATING[element.tagName.getText()]?.includes(node.name.getText()) && isText(node.initializer.text)) {
        translated.push(hit(node.initializer, node.initializer.text));
        return ts.forEachChild(node, visit);
      }
    }
    // Text attributes: placeholder="..." aria-label="..."
    if (ts.isJsxAttribute(node) && TEXT_ATTRS.has(node.name.getText()) && node.initializer) {
      const init = node.initializer;
      const lit = ts.isStringLiteral(init)
        ? init
        : ts.isJsxExpression(init) && init.expression && ts.isStringLiteral(init.expression)
          ? init.expression
          : null;
      if (lit && isText(lit.text)) unwrapped.push(hit(lit, lit.text));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

/** Class names, ids and paths look like words to isText; real text has a capital or ends a sentence. */
function looksLikeText(v: string) {
  return isText(v) && !/(^|\s)(bg|text|px|py|rounded|inline-flex|flex|gap|hover:|disabled:)[-\w:[]/.test(v) && !(/^[a-z0-9\-:[\]/.%()#_ ]+$/.test(v) && /[-:]/.test(v)) && !/[{}]|\$\{/.test(v.replace(/\{\w+\}/g, ""));
}

function sourceFile(file: string) {
  const code = readFileSync(file, "utf8");
  return ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

// Data lists in the screens: ["Total reports", n] and ["Snap a photo", "Take a clear picture..."].
for (const file of inScope) {
  const source = sourceFile(file);
  const visit = (node: ts.Node): void => {
    if (ts.isArrayLiteralExpression(node)) {
      for (const el of node.elements) {
        if ((ts.isStringLiteral(el) || ts.isNoSubstitutionTemplateLiteral(el)) && looksLikeText(el.text) && /\s|^[A-Z]/.test(el.text)) {
          translated.push({ file: path.relative(ROOT, file), line: source.getLineAndCharacterOfPosition(el.getStart()).line + 1, text: el.text });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

// Message sources: every text-like string literal.
for (const file of MESSAGE_SOURCES.flatMap(files)) {
  const source = sourceFile(file);
  const visit = (node: ts.Node): void => {
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && looksLikeText(node.text) && /\s|^[A-Z][a-z]/.test(node.text) && !ts.isImportDeclaration(node.parent) && !ts.isExportDeclaration(node.parent)) {
      translated.push({ file: path.relative(ROOT, file), line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1, text: node.text });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

// new HttpError(400, "...") messages.
for (const file of ERROR_SOURCES.flatMap(files).filter((f) => !OUT_OF_SCOPE.some((re) => re.test(f)))) {
  const source = sourceFile(file);
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText() === "HttpError") {
      const message = node.arguments?.[1];
      if (message && ts.isStringLiteral(message)) {
        translated.push({ file: path.relative(ROOT, file), line: source.getLineAndCharacterOfPosition(message.getStart()).line + 1, text: message.text });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

const report = (title: string, hits: Hit[]) => {
  console.log(`${title}: ${hits.length}`);
  for (const h of hits) console.log(`  ${h.file}:${h.line}  ${JSON.stringify(h.text)}`);
};

if (process.argv.includes("--unwrapped")) {
  report("Visible text not passed through t() or <T>", unwrapped);
  process.exit(unwrapped.length ? 1 : 0);
}

const missing = translated.filter((h) => !AR[h.text]);
const unique = [...new Map(missing.map((h) => [h.text, h])).values()];
report("English strings without an Arabic entry", unique);
process.exit(unique.length ? 1 : 0);
