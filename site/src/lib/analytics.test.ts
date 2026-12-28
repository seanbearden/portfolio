import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** public/analytics.js as a visitor to `host` runs it. Returns the calls it queued for Google. */
function run(host: string, referrer = ""): unknown[][] {
  const window: { dataLayer?: ArrayLike<unknown>[] } = {};
  const document = { currentScript: { dataset: { id: "G-TEST00" } }, referrer, createElement: () => ({}), head: { appendChild() {} } };
  const code = fs.readFileSync(path.resolve(process.cwd(), "public/analytics.js"), "utf8");
  new Function("window", "document", "location", code)(window, document, { hostname: host, origin: `https://${host}` });
  return (window.dataLayer ?? []).map((a) => Array.from(a));
}

describe("analytics.js", () => {
  const regions = () => (run("seanbearden.com").find((c) => c[0] === "consent" && (c[2] as { region?: string[] }).region)![2] as { region: string[] }).region;

  it("sets no cookie in the parts of the EU that have a country code of their own", () => {
    // EU law applies in full in the outermost regions and Åland, but Google sees RE or GP there, not FR.
    expect(regions()).toEqual(expect.arrayContaining(["FR", "GP", "MQ", "GF", "RE", "YT", "MF", "FI", "AX"]));
  });

  it("names each region once, as two capital letters", () => {
    expect(new Set(regions()).size).toBe(regions().length);
    for (const r of regions()) expect(r).toMatch(/^[A-Z]{2}$/);
  });

  it("stays silent away from the real site", () => expect(run("beta.seanbearden.com")).toEqual([]));

  it("never sends a Fit Brief's address as the previous page", () => {
    const calls = run("seanbearden.com", "https://seanbearden.com/fit/some-private-address");
    expect(JSON.stringify(calls)).not.toContain("some-private-address");
  });
});
