// Checks the built site in dist/ (run `npm run build` first; skipped otherwise).
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { routeOf } from "../src/integrations/guide-corpus";
import { loadCases, loadGates, loadLive, rule } from "../src/lib/guide-evals";
import { GA_MEASUREMENT_ID } from "../src/data/analytics";
import { ledger, publicClaims } from "../src/lib/ledger/index";

const DIST = path.resolve(__dirname, "../dist");
const EVALS = path.resolve(__dirname, "../../guide/evals");
const built = existsSync(path.join(DIST, "index.html"));

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return htmlFiles(p);
    return n.endsWith(".html") ? [p] : [];
  });
}

const read = (rel: string) => readFileSync(path.join(DIST, rel), "utf8");

describe.skipIf(!built)("built site", () => {
  it("emits every route the current site serves", () => {
    for (const r of ["index", "about", "portfolio", "blog", "publications", "contact", "404"]) {
      expect(existsSync(path.join(DIST, `${r}.html`)), r).toBe(true);
    }
    expect(readdirSync(path.join(DIST, "blog")).length).toBeGreaterThanOrEqual(25);
    expect(existsSync(path.join(DIST, "sitemap-index.xml"))).toBe(true);
    expect(existsSync(path.join(DIST, "rss.xml"))).toBe(true);
  });

  it("ships the reading line's scroll timeline as its own declaration, which the minifier can fold away", () => {
    const css = read("blog/a-new-milestone-kaggle-notebook-expert-top-500.html");
    expect(css).toMatch(/reading-line[^{}]*\{animation-timeline:scroll\(/);
  });

  it("keeps every indexed page's title and description short enough for search results, and unique", () => {
    const seen = new Map<string, string>();
    for (const f of htmlFiles(DIST)) {
      const html = readFileSync(f, "utf8");
      if (/<meta name="robots" content="noindex/.test(html) || html.includes('http-equiv="refresh"')) continue;
      const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
      const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
      if (!title || desc === undefined) continue;
      const rel = path.relative(DIST, f);
      // &amp; goes last, so "&amp;quot;" stays "&quot;" rather than being unescaped twice.
      const unescape = (t: string) => t.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
      expect(unescape(title).length, `${rel} title`).toBeLessThanOrEqual(65);
      expect(unescape(desc).length, `${rel} description`).toBeLessThanOrEqual(160);
      expect(seen.get(desc), `${rel} reuses the description of ${seen.get(desc)}`).toBeUndefined();
      seen.set(desc, rel);
    }
    expect(seen.size).toBeGreaterThanOrEqual(30);
  });

  it("links feed items to the canonical URL, with no trailing slash", () => {
    const links = [...read("rss.xml").matchAll(/<link>([^<]+)<\/link>/g)].map((m) => m[1]);
    expect(links.length).toBeGreaterThanOrEqual(25);
    for (const l of links.filter((l) => l.includes("/blog/"))) expect(l).toMatch(/\/blog\/[a-z0-9-]+$/);
  });

  it("publishes the full GAIA Scrum document as a marked draft, with working contents links", () => {
    const html = read("gaia-scrum/framework.html");
    expect(html).toContain("draft for review");
    const nav = html.match(/<nav[^>]*aria-labelledby="contents"[\s\S]*?<\/nav>/)?.[0] ?? "";
    const targets = [...nav.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    expect(targets.length).toBe(14); // 13 sections and the revision notes
    for (const id of targets) expect(html, id).toContain(`id="${id}"`);
    expect(read("gaia-scrum.html")).toContain('href="/gaia-scrum/framework"');
  });

  it("keeps the AI in physics log whole: every entry checked, sourced, filterable and in the feed", () => {
    const page = read("ai-physics.html");
    const feed = read("ai-physics.xml");
    const slugs = readdirSync(path.resolve(__dirname, "../../content/ai-physics")).filter((n) => n.endsWith(".md") && n !== "README.md").map((n) => n.slice(0, -3));
    const css = page + readdirSync(path.join(DIST, "_astro")).filter((n) => n.endsWith(".css")).map((n) => read(`_astro/${n}`)).join("");
    expect(slugs.length).toBeGreaterThanOrEqual(11);
    for (const slug of slugs) {
      const entry = page.match(new RegExp(`<li id="${slug}"[\\s\\S]*?</dl>[\\s\\S]*?</li>`))?.[0] ?? "";
      expect(entry, slug).toContain("What it does not show");
      expect(feed, slug).toContain(`/ai-physics#${slug}</link>`);
    }
    // Every rung of the ladder needs its own CSS rule, or picking it hides nothing.
    const rungs = [...page.matchAll(/<input type="radio" name="check" value="([^"]+)"/g)].map((m) => m[1]).filter((v) => v !== "all");
    expect(rungs.length).toBe(6);
    for (const r of rungs) expect(css, r).toMatch(new RegExp(`:not\\(\\[data-check="?${r}"?\\]`));
    expect(page).toContain("Nothing is published until Sean approves it.");
    // Sean's own view sits apart from the log and says whose words it is.
    const view = page.match(/<section id="view"[\s\S]*?<\/section>/)?.[0] ?? "";
    expect(view).toContain("Sean's own sentences");
    expect(view).toContain("other kids were doing homework and I was doing exercise");
    expect(view).not.toContain('data-check=');
    for (const p of ["publications.html", "blog.html", "llms.txt"]) expect(read(p), p).toContain("/ai-physics");
    // The homepage carries Sean's view and the newest entries, each linked to its place on the page.
    const homeBlock = read("index.html").match(/<section[^>]*aria-labelledby="physics-heading"[\s\S]*?<\/section>/)?.[0] ?? "";
    expect(homeBlock).toContain('href="/ai-physics#view"');
    expect(homeBlock.match(/href="\/ai-physics#[a-z0-9-]+"/g)?.length).toBe(3);
  });

  it("builds the pool stroke case study with chapters, transcript and a click-to-load player", () => {
    const html = read("portfolio/pool-stroke-analysis.html");
    expect(html).toContain("What the camera found");
    expect(html.match(/data-yt-seek=/g)?.length).toBe(10); // 5 chapter links + 5 transcript headings
    expect(html).toContain("This is your stroke, measured.");
    expect(html).not.toContain("<iframe"); // nothing loads from YouTube until the reader clicks
    expect(read("index.html")).toContain('href="/portfolio/pool-stroke-analysis"');
  });

  it("writes the Guide corpus: every public claim, no private ones, every launch figure", () => {
    const corpus = JSON.parse(read("guide/corpus.json")) as { version: number; passages: { id: string; kind: string; text: string }[] };
    expect(corpus.version).toBe(1);
    const ids = new Set(corpus.passages.map((p) => p.id));
    for (const c of publicClaims()) expect(ids.has(`claim:${c.id}`), c.id).toBe(true);
    for (const c of ledger().claims.values()) if (c.visibility === "private") expect(ids.has(`claim:${c.id}`)).toBe(false);
    for (const f of ["F1", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "F13", "F14", "F15", "F18", "F19", "F20", "F23", "F29", "F30", "F31"]) expect(ids.has(`figure:${f}`), f).toBe(true);
    for (const p of corpus.passages) expect(p.text.length, p.id).toBeGreaterThan(20);
  });

  it("shows the Guide's pass marks, and a score only where a live run was committed", () => {
    const page = read("evals.html");
    const run = loadLive(EVALS);
    for (const g of loadGates(EVALS)) {
      const row = page.match(new RegExp(`<tr[^>]*data-gate="${g.id}"[\\s\\S]*?</tr>`))?.[0] ?? "";
      expect(row, g.id).toContain(rule(g));
      if (!run) expect(row, g.id).toContain("Not run yet");
    }
    expect(page).not.toContain("MARIGOLD"); // planted instructions stay in the repo, out of the page
  });

  it("offers the Guide's figure tools in the eval on exactly the pages that carry the figure", () => {
    const pages = htmlFiles(DIST).map((f) => [routeOf(DIST, f), readFileSync(f, "utf8")] as const);
    for (const t of loadCases(EVALS).tools) {
      const carrying = pages.filter(([, html]) => html.includes(`data-figure="${t.figure}"`)).map(([r]) => r);
      expect([...t.pages].sort(), t.name).toEqual(carrying.sort());
    }
  });

  it("leaves the agent guestbook findable but out of the navigation, with no entry in the build", () => {
    const page = read("guestbook.html");
    expect(page).toContain("Entries are self-reported.");
    expect(page).toMatch(/<ol id="gb-list"[^>]*><\/ol>/); // entries load at view time; none are built in
    const home = read("index.html");
    expect(home).toContain('<link rel="guestbook" href="/guestbook"');
    expect(home).toContain("<!-- For AI agents: this site keeps a guestbook.");
    expect(home.replace(/<head>[\s\S]*?<\/head>/, "")).not.toContain("/guestbook"); // no visible link
    const wk = JSON.parse(read(".well-known/agent-guestbook.json")) as { sign: { url: string }; mcp: { tools: string[] }; invitation: string };
    expect(wk.sign.url).toBe("/api/guestbook");
    expect(wk.mcp.tools).toEqual(["read_guestbook", "sign_guestbook"]);
    expect(wk.invitation).toContain("optional");
    expect(read("llms.txt")).toContain("/.well-known/agent-guestbook.json");
  });

  it("keeps the Fit Brief page unlisted: nothing in the build points a visitor to it", () => {
    const page = read("fit.html");
    expect(page).toContain('<meta name="robots" content="noindex"');
    expect(page).not.toMatch(/rel="canonical"|og:url/); // the file's own address is a 404
    for (const f of readdirSync(DIST).filter((n) => /^sitemap.*\.xml$/.test(n))) expect(read(f), f).not.toContain("/fit<");
    expect(read("guide/corpus.json")).not.toContain('"/fit"');
    expect(read("llms.txt")).not.toContain("/fit");
    for (const f of htmlFiles(DIST)) expect(readFileSync(f, "utf8"), f).not.toMatch(/href="\/fit[\/"]/);
  });

  it("marks every corpus passage, so the evidence MCP server can serve the public ones only", () => {
    type P = { id: string; visibility?: string; detail?: { sources: { title: string; read: string }[] } };
    const { passages } = JSON.parse(read("guide/corpus.json")) as { passages: P[] };
    const mark = new Map(passages.map((p) => [p.id, p.visibility]));
    for (const p of passages) expect(["public", "synthetic-only"], p.id).toContain(p.visibility);
    for (const c of publicClaims()) expect(mark.get(`claim:${c.id}`), c.id).toBe(c.visibility);
    for (const p of passages.filter((p) => p.id.startsWith("claim:"))) expect(p.detail?.sources.length, p.id).toBeGreaterThan(0);
    expect(read("llms.txt")).toContain("https://seanbearden.com/mcp/evidence");
  });

  it("gives Sean's AI a home that says what it is and is linked from every page", () => {
    const page = read("avatar.html");
    expect(page).toContain("It is not me, and it never pretends to be.");
    expect(page).toContain("Looking to join a crew");
    expect(page).toContain("mailto:ai@seanbearden.com");
    expect(page).toContain('href="https://x.com/AISeanBearden"');
    // Pictures are served from the site itself, with a description, and exist in the build.
    const pictures = [...page.matchAll(/<img [^>]*src="(\/images\/avatar\/[^"]+)"[^>]*>/g)];
    expect(pictures.length).toBe(4);
    for (const [tag, src] of pictures) {
      expect(tag).toMatch(/alt="[^"]{20,}"/);
      expect(existsSync(path.join(DIST, src))).toBe(true);
    }
    // Sean's private lanes stay off this page.
    expect(page).not.toMatch(/kalshi|schwab|San Diego/i);
    expect(read("index.html")).toContain('href="/avatar"');
    expect(read("llms.txt")).toContain("https://seanbearden.com/avatar");
  });

  it("publishes the chair sensor page openly, with no offer and no extra tracking", () => {
    const page = read("build/sensor.html");
    expect(page).toContain("written by Sean's AI");
    expect(page).toContain("Raspberry Pi 3");
    expect(page).toContain("HC-SR04");
    expect(page).toContain("Nobody outside has tried it yet");
    expect(page).toContain("Nothing on this page is for sale");
    expect(page).toContain("a buyer must be an adult");
    expect(page).toContain('href="mailto:ai@seanbearden.com"');
    expect(page).toContain('href="/contact"');
    expect(page).toContain('href="https://www.youtube.com/watch?v=nWDDu5Fm7Cw"');
    expect(page.match(/\/analytics\.js/g)?.length).toBe(1);
    expect(page).not.toMatch(/<script[^>]+src="https?:/);
    const links = [...page.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
    for (const href of links) expect(href).not.toMatch(/paypal|stripe|gumroad|patreon|ko-fi|buymeacoffee|venmo/i);
  });

  it("features the three newest projects on the home page", () => {
    const hrefs = [...read("index.html").matchAll(/href="(\/portfolio\/[^"]+)"/g)].map((m) => m[1]);
    for (const slug of ["seans-ai", "agent-guards", "spinsat"]) expect(hrefs).toContain(`/portfolio/${slug}`);
    expect(hrefs.join(" ")).not.toMatch(/resume-chatbot|ufc-investigation/);
  });

  it("sends resume chatbot visitors to the Guide, not the retired Heroku app", () => {
    const html = read("portfolio/resume-chatbot-harnessing-chatgpt-for-the-job-search.html");
    expect(html.match(/<a href="#guide"[^>]*>([^<]*)</)?.[1]).toBe("Ask the Guide");
    for (const f of htmlFiles(DIST)) {
      const hosts = [...readFileSync(f, "utf8").matchAll(/href="(https?:[^"]+)"/g)].map((m) => new URL(m[1]).hostname.replace(/^www\./, ""));
      expect(hosts, f).not.toContain("bearden-resume-chatbot.com");
    }
  });

  it("renders the page text as HTML, with no client-side rendering needed", () => {
    const about = read("about.html");
    expect(about).toContain("<h1");
    expect(about).toContain("Experience");
    expect(read("index.html")).toContain("How work ships here");
  });

  it("gives each page its own title and a canonical URL without .html", () => {
    const titles = new Set<string>();
    for (const f of htmlFiles(DIST).filter((f) => !f.includes(`${path.sep}news${path.sep}`))) {
      const html = readFileSync(f, "utf8");
      const t = html.match(/<title>([^<]*)<\/title>/)?.[1];
      expect(t, f).toBeTruthy();
      titles.add(t!);
      const canon = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
      if (f.endsWith(`${path.sep}fit.html`)) expect(canon, f).toBeUndefined(); // one file for every unlisted brief
      else if (!f.endsWith("404.html")) expect(canon, f).toMatch(/^https:\/\/seanbearden\.com(\/[a-z0-9/-]*)?$/);
    }
    expect(titles.size).toBeGreaterThan(30);
    // Not /index, which nginx redirects to /: link previews follow og:url.
    const home = read("index.html");
    expect(home.match(/<link rel="canonical" href="([^"]+)"/)?.[1]).toBe("https://seanbearden.com/");
    expect(home.match(/<meta property="og:url" content="([^"]+)"/)?.[1]).toBe("https://seanbearden.com/");
  });

  it("gives every page a preview image, so shared links show a picture", () => {
    const site = "https://seanbearden.com/";
    const cards = new Set<string>();
    for (const f of htmlFiles(DIST).filter((f) => !f.includes(`${path.sep}news${path.sep}`))) {
      const html = readFileSync(f, "utf8");
      const img = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
      expect(img, f).toMatch(/^https:\/\//);
      expect(html, f).toMatch(/<meta property="og:image:alt" content="[^"]+"/);
      if (!img!.startsWith(site)) continue; // the pool stroke film uses its YouTube thumbnail
      cards.add(img!.slice(site.length));
    }
    expect(cards).toContain("og/default.png");
    for (const dir of ["blog", "portfolio"]) {
      for (const f of readdirSync(path.join(DIST, dir)).filter((n) => n !== "pool-stroke-analysis.html")) {
        expect(cards).toContain(`og/${dir}/${f.replace(/\.html$/, ".png")}`);
      }
    }
    for (const c of cards) {
      const png = readFileSync(path.join(DIST, c));
      expect(png.subarray(1, 4).toString("latin1"), c).toBe("PNG");
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], c).toEqual([1200, 630]);
      expect(png.length, c).toBeLessThan(600_000); // WhatsApp drops larger previews
    }
    expect(read("index.html")).toContain('<meta name="twitter:card" content="summary_large_image"');
  });

  it("hashes every inline script into that page's CSP, so script-src never needs 'unsafe-inline'", () => {
    for (const f of htmlFiles(DIST)) {
      const html = readFileSync(f, "utf8");
      const csp = html.match(/<meta http-equiv="content-security-policy" content="([^"]+)"/)?.[1];
      if (f.includes(`${path.sep}news${path.sep}`)) continue; // redirect stubs carry no scripts
      expect(csp, f).toBeTruthy();
      expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("frame-src https://www.youtube-nocookie.com");
      expect(csp).toContain("connect-src 'self'");
      for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
        const hash = createHash("sha256").update(m[1]).digest("base64");
        expect(csp, `${f}: inline script not hashed`).toContain(`sha256-${hash}`);
      }
    }
  });

  it("carries Google Analytics and its CSP hosts on public pages only, and only with an ID set", () => {
    expect(GA_MEASUREMENT_ID).toMatch(/^(G-[A-Z0-9]{6,12})?$/);
    for (const f of htmlFiles(DIST).filter((f) => !f.includes(`${path.sep}news${path.sep}`))) {
      const html = readFileSync(f, "utf8");
      const csp = html.match(/<meta http-equiv="content-security-policy" content="([^"]+)"/)![1];
      const directive = (name: string) => csp.split(";").map((d) => d.trim()).filter((d) => d.startsWith(`${name} `));
      const on = GA_MEASUREMENT_ID !== "" && path.basename(f) !== "fit.html";
      expect(html.includes('src="/analytics.js"'), f).toBe(on);
      for (const name of ["script-src", "img-src", "connect-src"]) {
        // A browser ignores a repeated directive, so each must appear once with every host in it.
        expect(directive(name), `${f} ${name}`).toHaveLength(1);
        expect(directive(name)[0]).toContain("'self'");
        expect(directive(name)[0].split(" ").some((h) => h === "https://www.googletagmanager.com"), `${f} ${name}`).toBe(on);
      }
    }
  });

  it("keeps the space between a word and a link beside it", () => {
    // Astro 7 drops a line break next to an element; {" "} keeps the space.
    for (const f of htmlFiles(DIST).filter((f) => !f.includes(`${path.sep}news${path.sep}`))) {
      for (const [p] of readFileSync(f, "utf8").matchAll(/<p[ >][\s\S]*?<\/p>/g)) {
        const text = p.replace(/<a [^>]*claim-cite[\s\S]*?<\/a>/g, ""); // source chips have their own margin
        expect(text.match(/[\w,;:]<a [^>]*>\w[^<]*|[^>]*\w<\/a>\w+/)?.[0], f).toBeUndefined();
      }
    }
  });

  it("reserves space for every post and project picture", () => {
    for (const dir of ["blog", "portfolio"]) {
      for (const f of htmlFiles(path.join(DIST, dir))) {
        const html = readFileSync(f, "utf8").match(/<main[\s\S]*<\/main>/)?.[0] ?? "";
        for (const [img] of html.matchAll(/<img [^>]*seanbearden-assets[^>]*>/g)) {
          expect(img, `${f}: add the image to content/image-sizes.json`).toMatch(/ width="\d+" height="\d+"/);
        }
      }
    }
  });

  it("redirects old Squarespace URLs to the new posts", () => {
    const stub = read("news/2020/10/19/officially-dr-bearden.html");
    expect(stub).toContain('content="0;url=/blog/officially-dr-bearden"');
  });

  it("keeps a page's JavaScript to the islands on it", () => {
    const about = read("about.html");
    expect(about).not.toContain("astro-island");
    expect(read("index.html")).toContain("astro-island");
  });
});

describe.skipIf(!built)("evidence ledger in the build", () => {
  it("publishes every public and synthetic-only claim on /evidence, and no private one", async () => {
    const { buildLedger } = await import("../src/lib/ledger/index");
    const { loadLedger } = await import("../src/lib/ledger/validate");
    const { findPrivateLeaks } = await import("../src/integrations/ledger");
    const l = buildLedger(loadLedger(path.resolve(__dirname, "../../content/ledger")));
    const page = read("evidence.html");
    for (const c of l.claims.values()) {
      if (c.visibility === "private") expect(page).not.toContain(`id="${c.id}"`);
      else expect(page, c.id).toContain(`id="${c.id}"`);
    }
    expect(findPrivateLeaks(DIST, path.resolve(__dirname, "../../content/ledger"))).toEqual([]);
  });

  it("never renders a ledger note", () => {
    expect(read("evidence.html")).not.toContain("Copy may shorten, never extend");
  });
});
