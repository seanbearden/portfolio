import { useEffect, useState } from "react";
import { fetchBrief, NoBrief, slugOf, timeline, VERDICTS, type Brief, type Verdict } from "./brief";
import "./fit.css";

const STRENGTH = { production: "Production", "shipped-demo": "Public artifact", studied: "Studied" } as const;

type State = { kind: "loading" } | { kind: "missing" } | { kind: "error" } | { kind: "ready"; brief: Brief };

/** Fetches the brief at this address and shows it. All text is rendered by React, so none of it is parsed as HTML. */
export function FitBrief({ path = location.pathname }: { path?: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  useEffect(() => {
    const slug = slugOf(path);
    let gone = false;
    const set = (s: State) => { if (!gone) setState(s); };
    if (!slug) set({ kind: "missing" });
    else fetchBrief(slug).then((brief) => set({ kind: "ready", brief }), (e: unknown) => set({ kind: e instanceof NoBrief ? "missing" : "error" }));
    return () => { gone = true; };
  }, [path]);
  useEffect(() => {
    if (state.kind === "ready") document.title = `Sean Bearden, Ph.D.: ${state.brief.role}, ${state.brief.org}`;
  }, [state]);

  if (state.kind === "loading") return <p role="status" className="text-muted-foreground">Loading the brief.</p>;
  if (state.kind !== "ready") {
    return (
      <div role="status">
        <h1 className="text-3xl font-bold tracking-tight">{state.kind === "missing" ? "There is no brief at this address" : "The brief could not be loaded"}</h1>
        <p className="mt-4 text-muted-foreground">
          {state.kind === "missing" ? "It may have expired, or the link may be incomplete. " : "Reload the page in a minute. "}
          You can reach Sean through the <a className="underline hover:text-primary" href="/contact">contact page</a>.
        </p>
      </div>
    );
  }
  return <BriefView brief={state.brief} />;
}

export function BriefView({ brief, now = new Date() }: { brief: Brief; now?: Date }) {
  const { bars, years } = timeline(brief.evidence, now);
  const counts = (Object.keys(VERDICTS) as Verdict[]).map((v) => ({ v, n: brief.rows.filter((r) => r.verdict === v).length }));
  const date = new Date(`${brief.published_on}T00:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  return (
    <article>
      <p className="text-sm text-muted-foreground">Fit brief for {brief.org}</p>
      <h1 className="mt-1 text-4xl font-bold tracking-tight">{brief.role}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Sean Bearden, Ph.D. · seanbearden.com · {date}
      </p>
      <div className="mt-6 space-y-3 text-lg leading-relaxed">{brief.read.map((s) => <p key={s}>{s}</p>)}</div>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        AI drafted this brief and Sean approved it. Each verdict has to cite dated entries in his{" "}
        <a className="underline hover:text-primary" href="/evidence">evidence ledger</a>, and a requirement the ledger says nothing about is marked that way.
      </p>
      <button type="button" onClick={() => window.print()} className="fit-screen mt-4 min-h-11 rounded-md border border-border px-4 text-sm hover:border-primary">
        Print or save as PDF
      </button>

      <section className="mt-12" aria-labelledby="fit-coverage">
        <h2 id="fit-coverage" className="text-2xl font-semibold">Requirement by requirement</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {counts.map(({ v, n }) => (
            <div key={v} className="rounded-lg border border-border p-3">
              <dt className="font-medium"><VerdictName v={v} />: {n}</dt>
              <dd className="mt-1 text-muted-foreground">{VERDICTS[v].means}</dd>
            </div>
          ))}
        </dl>
        <ol className="mt-6 divide-y divide-border border-y border-border">
          {brief.rows.map((r) => (
            <li key={r.id} className="fit-item grid gap-3 py-5 sm:grid-cols-[2fr_3fr] sm:gap-8">
              <div>
                <h3 className="font-semibold">{r.label}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{r.requirement}{!r.must_have && " (Nice to have.)"}</p>
              </div>
              <div>
                <p className="font-medium"><VerdictName v={r.verdict} /></p>
                {r.note && <p className="mt-1 leading-relaxed">{r.note}</p>}
                <Cites ids={r.cites} evidence={brief.evidence} />
              </div>
            </li>
          ))}
        </ol>
      </section>

      {brief.case_against.length > 0 && (
        <section className="mt-12" aria-labelledby="fit-against">
          <h2 id="fit-against" className="text-2xl font-semibold">The case against</h2>
          <ol className="mt-4 space-y-5">
            {brief.case_against.map((d) => (
              <li key={d.doubt} className="fit-item">
                <h3 className="font-semibold">{d.doubt}</h3>
                <p className="mt-1 leading-relaxed">{d.answer || "The record does not answer this."}</p>
                <Cites ids={d.cites} evidence={brief.evidence} />
              </li>
            ))}
          </ol>
        </section>
      )}

      {brief.how_to_verify.length > 0 && (
        <section className="mt-12" aria-labelledby="fit-verify">
          <h2 id="fit-verify" className="text-2xl font-semibold">How to verify this</h2>
          <p className="mt-2 text-muted-foreground">Questions for an interview, each aimed at a claim above.</p>
          <ul className="mt-4 space-y-3">
            {brief.how_to_verify.map((c) => (
              <li key={c.question} className="fit-item"><span className="text-sm text-muted-foreground">{c.about}</span><br />{c.question}</li>
            ))}
          </ul>
        </section>
      )}

      {bars.length > 0 && (
        <section className="fit-screen mt-12" aria-labelledby="fit-time">
          <h2 id="fit-time" className="text-2xl font-semibold">When the cited work happened</h2>
          <ol className="mt-4 space-y-4">
            {bars.map((b) => (
              <li key={b.id} className="fit-item">
                <p className="text-sm leading-snug">{b.claim} <span className="whitespace-nowrap text-muted-foreground">{b.period}</span></p>
                <div className="fit-track mt-1.5" aria-hidden="true"><div className="fit-bar" style={{ left: `${b.left}%`, width: `${b.width}%` }} /></div>
              </li>
            ))}
          </ol>
          <div className="fit-years mt-1" aria-hidden="true">{years.map((y) => <span key={y.year} style={{ left: `${y.left}%` }}>{y.year}</span>)}</div>
        </section>
      )}
    </article>
  );
}

function VerdictName({ v }: { v: Verdict }) {
  return <span className={`fit-${v}`}><span className="fit-mark" aria-hidden="true" />{VERDICTS[v].label}</span>;
}

function Cites({ ids, evidence }: { ids: string[]; evidence: Brief["evidence"] }) {
  if (!ids.length) return null;
  return (
    <ul className="mt-3 space-y-2 border-l-2 border-border pl-3 text-sm text-muted-foreground">
      {ids.map((id) => {
        const e = evidence[id];
        return (
          <li key={id}>
            <a className="underline decoration-border underline-offset-2 hover:text-primary" href={`/evidence#${id}`}>{e.claim}</a>{" "}
            {e.period} · {STRENGTH[e.strength]}{e.synthetic_only && " · described as a general method"}
          </li>
        );
      })}
    </ul>
  );
}
