import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { buildLedger, LEDGER_DIR } from "../lib/ledger/index";
import { loadLedger, validateLedger } from "../lib/ledger/validate";
import { HOME_HIDDEN_CLAIMS } from "../data/home-hidden";

/** Everything in dist/ a reader can open as text. Images and PDFs are binary and are not searched. */
const TEXT_FILE = /\.(html|xml|txt|json|webmanifest|md|svg|css|js|mjs|map)$/i;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", lbrace: "{", lcub: "{", rbrace: "}", rcub: "}", colon: ":" };
const TAGS = /<!--[\s\S]*?-->|<\/?[a-z](?:[^<>"']|"[^"]*"|'[^']*')*>/gi;

const char = (code: number, was: string) => (code <= 0x10ffff ? String.fromCodePoint(code) : was);

/** One spelling for comparison: entities, JSON and URL escapes undone, quotes straight, space collapsed, lower case. */
function plain(s: string): string {
  return s
    .replace(/\\u([0-9a-f]{4})/gi, (m, hex) => char(parseInt(hex, 16), m))
    .replace(/\\(["'/])/g, "$1")
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (m, hex, dec, name) =>
      hex ? char(parseInt(hex, 16), m) : dec ? char(Number(dec), m) : (ENTITIES[name.toLowerCase()] ?? m),
    )
    .replace(/%(20|3a|7b|7d)/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/** The file as written, and again with markup removed, so tags cannot split what is searched for. */
const views = (text: string) => [plain(text), plain(stripTags(text.replace(/<br\s*\/?>/gi, " ")))];

/** Removes markup until none is left: one pass over `<<b>b>` would leave a new tag behind. The result is only searched, never served. */
function stripTags(text: string): string {
  let before: string;
  do {
    before = text;
    text = text.replace(TAGS, "");
  } while (text !== before);
  return text;
}

/** A claim id linked, prefixed or quoted. A longer id that starts the same way does not count. */
const namesId = (text: string, id: string) => new RegExp(`(?:#|claim:)${id}(?![a-z0-9_-])|(["'\`])${id}\\1`).test(text);

/** The id, or a distinctive 40-character slice of the sentence. */
const shows = (seen: string[], id: string, claim?: string) =>
  seen.some((t) => namesId(t, id) || (claim !== undefined && t.includes(plain(claim).slice(0, 40))));

/** `{claim:`, however spaced or capitalised. */
const MARKER = /\{\s*claim\s*:/;
/** Scripts hold objects like `{claim:e}`, so there only a whole marker with a hyphenated id counts. */
const SCRIPT_MARKER = /\{claim:[a-z0-9]+(?:-[a-z0-9]+)+\}/;

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return htmlFiles(p);
    return TEXT_FILE.test(n) ? [p] : [];
  });
}

/** Text of private claims found in the built files, as "file: claim-id". */
export function findPrivateLeaks(distDir: string, ledgerDir = LEDGER_DIR): string[] {
  const { claims } = buildLedger(loadLedger(ledgerDir));
  const secrets = [...claims.values()].filter((c) => c.visibility === "private");
  const leaks: string[] = [];
  for (const f of htmlFiles(distDir)) {
    const seen = views(readFileSync(f, "utf8"));
    for (const c of secrets) if (shows(seen, c.id, c.claim)) leaks.push(`${path.relative(distDir, f)}: ${c.id}`);
    const marker = /\.m?js$/i.test(f) ? SCRIPT_MARKER : MARKER;
    if (seen.some((t) => marker.test(t))) leaks.push(`${path.relative(distDir, f)}: unresolved {claim:...} marker`);
  }
  return leaks;
}

/** Claims kept off the home page that the built home page still shows, by id. */
export function findHomeHidden(homeHtml: string, ledgerDir = LEDGER_DIR, hidden = HOME_HIDDEN_CLAIMS): string[] {
  const { claims } = buildLedger(loadLedger(ledgerDir));
  const seen = views(homeHtml);
  return hidden.filter((id) => shows(seen, id, claims.get(id)?.claim));
}

/**
 * The evidence ledger's two build gates:
 * - before the build: the ledger validates (no unsourced number, no bad source);
 * - after the build: no private claim and no unresolved marker reached dist/.
 */
export function evidenceLedger(options: { dir?: string } = {}): AstroIntegration {
  const dir = options.dir ?? LEDGER_DIR;
  return {
    name: "evidence-ledger",
    hooks: {
      "astro:config:setup": ({ logger, command }) => {
        const today = new Date().toISOString().slice(0, 10);
        const { errors, warnings, claimCount } = validateLedger(loadLedger(dir), today);
        for (const w of warnings) logger.warn(w);
        if (errors.length === 0) {
          logger.info(`${claimCount} claims checked`);
          return;
        }
        const msg = `${errors.length} error(s) in ${claimCount} claims:\n  ${errors.join("\n  ")}`;
        if (command === "build") throw new Error(`[ledger] ${msg}`);
        logger.error(msg);
      },
      "astro:build:done": ({ dir: out, logger }) => {
        const leaks = findPrivateLeaks(fileURLToPath(out), dir);
        if (leaks.length) throw new Error(`[ledger] private or unresolved claims in the build:\n  ${leaks.join("\n  ")}`);
        const shown = findHomeHidden(readFileSync(path.join(fileURLToPath(out), "index.html"), "utf8"), dir);
        if (shown.length) throw new Error(`[ledger] the home page shows claims kept off it (src/data/home-hidden.ts): ${shown.join(", ")}`);
        logger.info("no private claims in the build");
      },
    },
  };
}
