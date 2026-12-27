import { describe, expect, it } from "vitest";
import home from "../../../content/home.json";
import { decode, EMPLOYERS, markQuotedClaims, MIN_PAGE_TEXT, pagePassages, pagesWithoutPassage, provenance, routeOf } from "./guide-corpus";

const page = (main: string) =>
  `<html><head><title>Work | Sean Bearden, Ph.D.</title><meta name="description" content="Projects &amp; films."></head>` +
  `<body><nav><h2>Menu</h2></nav><main id="main">${main}</main></body></html>`;

describe("guide corpus", () => {
  it("decodes entities once, never twice", () => {
    expect(decode("a &amp; b &#39;c&#x27; &lt;d&gt; &quot;e&quot; &rarr;")).toBe("a & b 'c' <d> \"e\"");
    expect(decode("&amp;lt;script&amp;gt;")).toBe("&lt;script&gt;");
    expect(decode("&unknown; <b>x</b>")).toBe("&unknown; x");
  });

  it("maps dist files to routes", () => {
    expect(routeOf("/d", "/d/index.html")).toBe("/");
    expect(routeOf("/d", "/d/blog/some-post.html")).toBe("/blog/some-post");
  });

  it("reads title, description and headings inside main only", () => {
    const [p] = pagePassages(page("<h1>Work</h1><h2>Featured</h2>"), "/portfolio");
    expect(p).toMatchObject({ id: "page:/portfolio", title: "Work", url: "/portfolio", pages: ["/portfolio"] });
    expect(p.text).toBe("Projects & films. Sections: Work; Featured.");
  });

  it("reads a figure frame's summary and caption", () => {
    const html = page(
      `<figure id="F9" data-figure="F9"><header><h3><span>F9</span>Cohorts</h3></header><p class="sr-only">At 4 months it looks better.</p>` +
        `<figcaption><p>Judge rules late.</p></figcaption></figure>`,
    );
    const f = pagePassages(html, "/x")[1];
    expect(f).toMatchObject({ id: "figure:F9", title: "F9: Cohorts", url: "/x#F9", text: "At 4 months it looks better. Judge rules late." });
  });

  it("reads only the caption when the figure asks (a summary that quotes a deliberate mistake)", () => {
    const html = page(
      `<figure id="F6" data-figure="F6" data-guide="caption"><h3>F6 Replay</h3><p class="sr-only">claims 80%</p><figcaption>Real guards.</figcaption></figure>`,
    );
    expect(pagePassages(html, "/x")[1].text).toBe("Real guards.");
  });

  it("reads flow-engine figures", () => {
    const html = page(`<figure class="flow-figure" id="F1" data-figure="F1"><span class="flow-title" id="a-title">How work ships</span><p id="a-desc">Each dot is a PR&#x27;s path.</p></figure>`);
    expect(pagePassages(html, "/")[1]).toMatchObject({ id: "figure:F1", title: "F1: How work ships", text: "Each dot is a PR's path." });
  });
});

describe("visibility marks", () => {
  it("withholds a page that quotes a synthetic-only claim, and leaves the rest public", () => {
    const make = (id: string, kind: "claim" | "page", title: string, text: string, visibility: "public" | "synthetic-only") => ({ id, kind, title, text, url: "/x", pages: ["/x"], visibility });
    const passages = [
      make("claim:a", "claim", "Set the budget.", "Set the budget.", "synthetic-only"),
      make("claim:b", "claim", "Won a medal.", "Won a medal.", "public"),
      make("page:/quotes", "page", "Q", "About me. Set the budget. More.", "public"),
      make("page:/fine", "page", "F", "About me. Won a medal.", "public"),
    ];
    markQuotedClaims(passages);
    expect(passages.map((p) => p.visibility)).toEqual(["synthetic-only", "public", "synthetic-only", "public"]);
  });
});

describe("whose work a passage describes", () => {
  it("names Sean, and the employer where the claim comes from a job", () => {
    expect(provenance({ id: "claim:valmar-lead-forecast", kind: "claim", url: "/evidence#x" })).toBe("This is a claim about Sean Bearden's own work, at Valmar Holdings LLC.");
    expect(provenance({ id: "claim:pub-sat", kind: "claim", url: "/evidence#x" })).toBe("This is a claim about Sean Bearden's own work.");
    expect(provenance({ id: "page:/blog/a", kind: "page", url: "/blog/a" })).toContain("blog post by Sean Bearden on seanbearden.com");
    expect(provenance({ id: "page:/portfolio/publication-a", kind: "page", url: "/portfolio/publication-a" })).toContain("an author of this paper");
  });

  it("uses only employers /about already names", () => {
    const shown = home.experience.map((e) => e.company);
    for (const name of Object.values(EMPLOYERS)) expect(shown).toContain(name);
  });
});

describe("page passages for 'what is this?'", () => {
  it("keeps only title, description and headings when asked (the /evals page)", () => {
    const html = page(`<h1>Evals</h1><p>${"A question the Guide is graded on, quoted in full. ".repeat(2)}</p><figure data-figure="F26"><h3>F26 Results</h3></figure>`);
    const out = pagePassages(html, "/evals", { descriptionOnly: true });
    expect(out).toHaveLength(1);
    expect(out[0].text).toBe("Projects & films. Sections: Evals.");
  });

  it("names pages that have nothing to answer from, and skips redirect stubs and the 404", () => {
    const p = (url: string, text: string) => ({ id: `page:${url}`, kind: "page" as const, title: "", text, url, pages: [url], visibility: "public" as const });
    const passages = [p("/a", "x".repeat(MIN_PAGE_TEXT)), p("/b", "too short")];
    expect(pagesWithoutPassage(["/a", "/b", "/c", "/404", "/news/2019/old"], passages)).toEqual(["/b", "/c"]);
  });
});
