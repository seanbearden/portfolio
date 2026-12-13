import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { buildLedger, LEDGER_DIR } from "../lib/ledger/index";
import { loadLedger, validateLedger } from "../lib/ledger/validate";
import { HOME_HIDDEN_CLAIMS } from "../data/home-hidden";

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return htmlFiles(p);
    return /\.(html|xml|txt|json)$/.test(n) ? [p] : [];
  });
}

/** Text of private claims found in the built files, as "file: claim-id". */
export function findPrivateLeaks(distDir: string, ledgerDir = LEDGER_DIR): string[] {
  const { claims } = buildLedger(loadLedger(ledgerDir));
  const secrets = [...claims.values()].filter((c) => c.visibility === "private");
  const leaks: string[] = [];
  for (const f of htmlFiles(distDir)) {
    const text = readFileSync(f, "utf8");
    for (const c of secrets) {
      // The id or a distinctive 40-character slice of the sentence.
      const probe = c.claim.slice(0, 40);
      if (text.includes(`#${c.id}`) || text.includes(`"${c.id}"`) || text.includes(probe))
        leaks.push(`${path.relative(distDir, f)}: ${c.id}`);
    }
    if (text.includes("{claim:")) leaks.push(`${path.relative(distDir, f)}: unresolved {claim:...} marker`);
  }
  return leaks;
}

/** Claims kept off the home page that the built home page still shows, by id. */
export function findHomeHidden(homeHtml: string, ledgerDir = LEDGER_DIR, hidden = HOME_HIDDEN_CLAIMS): string[] {
  const { claims } = buildLedger(loadLedger(ledgerDir));
  return hidden.filter((id) => {
    const c = claims.get(id);
    return homeHtml.includes(`#${id}`) || (c !== undefined && homeHtml.includes(c.claim.slice(0, 40)));
  });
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
