import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { formatPeriod, ledger, publicClaims, sourceLabel, STRENGTH_LABEL, type Ledger } from "../lib/ledger/index";

/**
 * The Guide's corpus, written to dist/guide/corpus.json after the build and
 * read by the Guide service (guide/). Built from what the site actually
 * renders, so the Guide can only say what a reader could already find:
 * - every public ledger claim (synthetic-only claims say so);
 * - every page's title, description and headings;
 * - every figure's text summary (the same text screen readers get).
 * The evidence-ledger integration scans this file for private claims too.
 */
export interface CorpusPassage {
  id: string;
  kind: "claim" | "page" | "figure";
  title: string;
  text: string;
  url: string;
  pages: string[];
  /** The evidence MCP server (guide/guide_service/evidence_mcp.py) serves "public" passages only. */
  visibility: "public" | "synthetic-only";
  /** Claims only: what /evidence shows for the claim, as data. */
  detail?: ClaimDetail;
}

export interface ClaimDetail {
  period: string;
  strength: string;
  skills: string[];
  figures: { value: string; as_of: string }[];
  sources: { title: string; url?: string; read: string }[];
}

const BODY_CAP = 1500;

/** Claim ids start with the job they came from. The names are the ones /about shows (content/home.json). */
export const EMPLOYERS: Record<string, string> = { bayview: "Bayview Solutions", cashlane: "Cash Lane", valmar: "Valmar Holdings LLC" };

/**
 * Whose work a passage describes. On the page a reader sees Sean's name in the header and the title;
 * a passage is read alone, so without this line nothing in it supports "Sean did this".
 */
export function provenance(p: Pick<CorpusPassage, "id" | "kind" | "url">): string {
  if (p.kind === "claim") {
    const employer = EMPLOYERS[p.id.slice("claim:".length).split("-")[0]];
    return `This is a claim about Sean Bearden's own work${employer ? `, at ${employer}` : ""}.`;
  }
  const site = "seanbearden.com, the personal site of Sean Bearden, Ph.D.";
  if (p.kind === "figure") return `This figure is on ${site}`;
  if (p.url.startsWith("/blog/")) return `This is a blog post by Sean Bearden on ${site}`;
  if (p.url.startsWith("/portfolio/publication-")) return `Sean Bearden is an author of this paper. This page is on ${site}`;
  if (p.url.startsWith("/portfolio/")) return `This is a project by Sean Bearden on ${site}`;
  return `This page is on ${site}`;
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nearr: "", rarr: "", larr: "" };

/** Strips tags, then decodes entities in ONE pass, so "&amp;lt;" stays "&lt;" and is never unescaped twice. */
export const decode = (s: string) =>
  s.replace(/<[^>]+>/g, " ")
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (m, hex, dec, name) =>
      hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : (NAMED[name.toLowerCase()] ?? m),
    )
    .replace(/\s+/g, " ").trim();

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return htmlFiles(p);
    return n.endsWith(".html") ? [p] : [];
  });
}

/** "/about" for dist/about.html, "/" for dist/index.html. */
export function routeOf(distDir: string, file: string): string {
  const rel = path.relative(distDir, file).split(path.sep).join("/").replace(/\.html$/, "");
  return rel === "index" ? "/" : `/${rel}`;
}

export function claimPassages(l: Ledger): CorpusPassage[] {
  return publicClaims(l).map((c) => {
    const read = c.evidence.map((id) => l.sources.get(id)).filter((s) => s !== undefined);
    const sources = read.map((s) => sourceLabel(s).text);
    const figures = (c.figures ?? []).map((f) => `${f.value} (as of ${f.as_of})`);
    const text = [
      c.claim,
      c.visibility === "synthetic-only" ? "Shown on the site with synthetic data only; the method is real, the numbers are not company data." : "",
      `Period: ${formatPeriod(c.period)}.`,
      `Strength: ${STRENGTH_LABEL[c.strength]}.`,
      c.skills.length ? `Skills: ${c.skills.join(", ")}.` : "",
      figures.length ? `Figures: ${figures.join("; ")}.` : "",
      sources.length ? `Sources: ${sources.join("; ")}.` : "",
    ].filter(Boolean).join(" ");
    const detail: ClaimDetail = {
      period: formatPeriod(c.period),
      strength: STRENGTH_LABEL[c.strength],
      skills: c.skills,
      figures: (c.figures ?? []).map((f) => ({ value: f.value, as_of: f.as_of })),
      sources: read.map((s) => ({ title: sourceLabel(s).text, url: sourceLabel(s).href, read: s.retrieved })),
    };
    const visibility = c.visibility === "public" ? "public" : "synthetic-only";
    return { id: `claim:${c.id}`, kind: "claim", title: c.claim, text, url: `/evidence#${c.id}`, pages: ["/evidence"], visibility, detail };
  });
}

/** Page and figure passages from one built page. */
export function pagePassages(html: string, route: string, opts: { descriptionOnly?: boolean } = {}): CorpusPassage[] {
  const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? route).replace(/ \| Sean Bearden, Ph\.D\.$/, "");
  const description = decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "");
  const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? html;
  const headings = [...main.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/g)].map((m) => decode(m[1])).filter(Boolean);
  // Body paragraphs outside figures, capped: enough for retrieval and a short answer, not a copy of the site.
  const prose = main.replace(/<figure[\s\S]*?<\/figure>/g, " ").replace(/<(script|style|nav|details)[\s\S]*?<\/\1>/g, " ");
  let body = [...prose.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => decode(m[1])).filter((t) => t.length > 30).join(" ");
  if (body.length > BODY_CAP) body = `${body.slice(0, body.lastIndexOf(" ", BODY_CAP))} …`;
  const text = [description, headings.length ? `Sections: ${headings.join("; ")}.` : "", opts.descriptionOnly ? "" : body].filter(Boolean).join(" ");
  const out: CorpusPassage[] = [{ id: `page:${route}`, kind: "page", title, text, url: route, pages: [route], visibility: "public" }];
  if (opts.descriptionOnly) return out;
  for (const m of main.matchAll(/<figure([^>]*data-figure="(F\d+)"[^>]*)>([\s\S]*?)<\/figure>/g)) {
    const [, attrs, fid, body] = m;
    const captionOnly = attrs.includes('data-guide="caption"');
    // Figure frames carry an h3 and an sr-only summary; flow-engine figures a .flow-title and a -desc paragraph.
    const ftitle = decode(body.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] ?? body.match(/<span class="flow-title"[^>]*>([^<]*)/)?.[1] ?? fid).replace(new RegExp(`^${fid}\\s*`), "");
    const summary = decode(body.match(/<p class="sr-only">([\s\S]*?)<\/p>/)?.[1] ?? body.match(/<p id="[^"]*-desc">([\s\S]*?)<\/p>/)?.[1] ?? "");
    const caption = decode(body.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/)?.[1] ?? "");
    out.push({ id: `figure:${fid}`, kind: "figure", title: `${fid}: ${ftitle}`, text: [captionOnly || caption.startsWith(summary.slice(0, 60)) ? "" : summary, caption].filter(Boolean).join(" "), url: `${route}#${fid}`, pages: [route], visibility: "public" });
  }
  return out;
}

/** Old /news/ redirect stubs and the 404 page say nothing a reader could ask about; /fit is the unlisted Fit Brief shell. */
export const hasGuidePassage = (route: string) => !route.startsWith("/news/") && route !== "/404" && route !== "/fit";

export const MIN_PAGE_TEXT = 80;

/**
 * Pages a visitor could ask "what is this?" on with nothing for the Guide to answer from.
 * A page passage is its meta description, headings and opening prose; under MIN_PAGE_TEXT
 * characters means the page was added without a description.
 */
export function pagesWithoutPassage(routes: string[], passages: CorpusPassage[]): string[] {
  const text = new Map(passages.filter((p) => p.kind === "page").map((p) => [p.url, p.text]));
  return routes.filter((r) => hasGuidePassage(r) && (text.get(r)?.length ?? 0) < MIN_PAGE_TEXT).sort();
}

/** A page or figure that quotes a synthetic-only claim word for word takes that claim's mark. */
export function markQuotedClaims(passages: CorpusPassage[]): void {
  const withheld = passages.filter((p) => p.kind === "claim" && p.visibility !== "public");
  for (const p of passages) if (p.kind !== "claim" && withheld.some((c) => p.text.includes(c.title))) p.visibility = "synthetic-only";
}

/** Merges figure passages that appear on several pages (home and /figures). */
export function buildCorpus(distDir: string, l: Ledger = ledger()): { version: 1; passages: CorpusPassage[] } {
  const byId = new Map<string, CorpusPassage>();
  for (const f of htmlFiles(distDir)) {
    const route = routeOf(distDir, f);
    if (!hasGuidePassage(route)) continue;
    // /evals quotes the eval questions themselves; letting the Guide retrieve them would grade the test with its own
    // answer key. It still gets its title, description and headings, so "what is this?" has an answer there.
    for (const p of pagePassages(readFileSync(f, "utf8"), route, { descriptionOnly: route === "/evals" })) {
      const seen = byId.get(p.id);
      if (!seen) byId.set(p.id, p);
      else if (!seen.pages.includes(route)) {
        seen.pages.push(route);
        if (seen.url.startsWith("/figures") && route !== "/figures") seen.url = p.url; // prefer the figure's real home
      }
    }
  }
  const claims = claimPassages(l);
  // Which pages cite each claim, so a claim gets the page boost where it is shown.
  for (const f of htmlFiles(distDir)) {
    const route = routeOf(distDir, f);
    const html = readFileSync(f, "utf8");
    for (const c of claims) if (route !== "/evidence" && html.includes(`/evidence#${c.id.slice(6)}"`)) c.pages.push(route);
  }
  const passages = [...claims, ...[...byId.values()].sort((a, b) => a.id.localeCompare(b.id))];
  markQuotedClaims(passages);
  return { version: 1, passages };
}

export function guideCorpus(): AstroIntegration {
  return {
    name: "guide-corpus",
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const out = fileURLToPath(dir);
        const corpus = buildCorpus(out);
        const bare = pagesWithoutPassage(htmlFiles(out).map((f) => routeOf(out, f)), corpus.passages);
        if (bare.length) throw new Error(`guide-corpus: no usable page passage for ${bare.join(", ")}. Give each page a meta description (Base "description" prop) so the Guide can answer "what is this?" there.`);
        // After the check above, so the added line cannot make an empty page look described.
        for (const p of corpus.passages) p.text = `${p.text} ${provenance(p)}`;
        mkdirSync(path.join(out, "guide"), { recursive: true });
        writeFileSync(path.join(out, "guide", "corpus.json"), JSON.stringify(corpus, null, 1));
        logger.info(`${corpus.passages.length} passages written to guide/corpus.json`);
      },
    },
  };
}
