import { useEffect, useId, useRef, useState } from "react";
import { chipsFor, guidePage } from "./chips";
import { ask, GuideError, keepLateAnswer, loadState, runTools, saveState, warmUp, type GuideReply, type GuideState, type TraceStep, type Turn } from "./client";

/** Sent on window when an answer was filed after its panel closed, so that a reopened one shows it. */
const LATE_ANSWER = "guide:late-answer";

/**
 * The Guide panel. Opens only when the reader asks; answers cite the
 * evidence ledger or decline; each answer has a trace (F25) showing what was
 * retrieved, what the model drafted and what the checks decided.
 */
export function GuidePanel({ onClose, takeFocus = true }: { onClose: () => void; takeFocus?: boolean }) {
  const [state, setState] = useState<GuideState>(() => ({ ...loadState(), open: true }));
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  // The service names the model it is configured with, so this line stays true when the backend changes.
  const [model, setModel] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLOListElement>(null);
  // The question being answered; null once the reader clears it or closes the panel.
  const pending = useRef<Turn | null>(null);
  const id = useId();
  const page = guidePage(location.pathname);

  useEffect(() => saveState(state), [state]);
  useEffect(() => { if (takeFocus) input.current?.focus(); }, []);
  useEffect(() => {
    const late = () => setState((s) => ({ ...s, turns: loadState().turns }));
    addEventListener(LATE_ANSWER, late);
    return () => {
      removeEventListener(LATE_ANSWER, late);
      pending.current = null;
    };
  }, []);
  useEffect(() => {
    let live = true;
    void warmUp().then((m) => live && setModel(m));
    return () => { live = false; };
  }, []);
  useEffect(() => {
    log.current?.lastElementChild?.scrollIntoView?.({ block: "nearest" });
  }, [state.turns.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  function close() {
    saveState({ ...state, open: false });
    onClose();
  }

  function clear() {
    pending.current = null;
    setBusy(false);
    setState({ open: true, turns: [] });
  }

  async function submit(q: string) {
    const text = q.trim();
    if (!text || busy) return;
    const mine: Turn = { role: "visitor", text, page };
    pending.current = mine;
    setState((s) => ({ ...s, turns: [...s.turns, mine] }));
    setQuestion("");
    setBusy(true);
    let answer: Turn;
    let calls: GuideReply["tool_calls"] = [];
    try {
      const r = await ask(text, page, state.turns);
      calls = r.tool_calls;
      answer = { role: "guide", text: r.text, page, kind: r.kind, citations: r.citations, trace: r.trace, ms: r.ms };
    } catch (e) {
      const msg = e instanceof GuideError ? e.message : "The Guide is offline right now. Everything it knows is on the evidence page.";
      answer = { role: "guide", text: msg, page, kind: "error" };
    }
    if (pending.current !== mine) {
      // Cleared: nobody wants it. Closed: keep it for when the panel opens again, and don't move the page under the reader.
      if (keepLateAnswer(mine, answer)) dispatchEvent(new Event(LATE_ANSWER));
      return;
    }
    pending.current = null;
    if (calls.length) answer.tools = runTools(calls);
    setState((s) => ({ ...s, turns: [...s.turns, answer] }));
    setBusy(false);
    input.current?.focus();
  }

  const chips = state.turns.length === 0 ? chipsFor(page) : [];

  return (
    <section className="guide-panel" role="dialog" aria-modal="false" aria-labelledby={`${id}-h`}>
      <div className="guide-head">
        <div>
          <h2 id={`${id}-h`}>Guide</h2>
          <p>Answers from this site's evidence, with sources, or says it can't.</p>
        </div>
        <div className="guide-head-actions">
          {state.turns.length > 0 && (
            <button type="button" onClick={clear} className="guide-text-btn">Clear</button>
          )}
          <button type="button" onClick={close} className="guide-icon-btn" aria-label="Close the Guide">×</button>
        </div>
      </div>

      <ol className="guide-log" ref={log} aria-live="polite" aria-busy={busy}>
        {state.turns.map((t, i) => (
          <li key={i} className={`guide-turn guide-${t.role}${t.kind ? ` guide-${t.kind}` : ""}`}>
            <p>{t.text}</p>
            {t.page !== page && t.role === "visitor" && <p className="guide-where">asked on {t.page}</p>}
            {t.citations && t.citations.length > 0 && (
              <ul className="guide-cites" aria-label="Sources">
                {t.citations.map((c) => (
                  <li key={c.id}><a href={c.url} title={c.title}>{label(c.id)}</a></li>
                ))}
              </ul>
            )}
            {t.tools?.map((r, j) => (
              <p key={j} className={r.ok ? "guide-tool" : "guide-tool guide-tool-failed"}>{r.ok ? `On the figure: ${r.result}` : r.result}</p>
            ))}
            {t.trace && <Trace steps={t.trace} ms={t.ms} />}
          </li>
        ))}
        {busy && <li className="guide-turn guide-guide guide-pending">Checking the evidence…</li>}
      </ol>

      {chips.length > 0 && (
        <ul className="guide-chips" aria-label="Suggested questions">
          {chips.map((c) => (
            <li key={c}><button type="button" onClick={() => submit(c)}>{c}</button></li>
          ))}
        </ul>
      )}

      <form className="guide-form" onSubmit={(e) => { e.preventDefault(); submit(question); }}>
        <label htmlFor={`${id}-q`} className="sr-only">Ask about this site</label>
        <textarea
          id={`${id}-q`} ref={input} rows={2} maxLength={500} value={question} placeholder="Ask about Sean's work…"
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(question); } }}
        />
        <button type="submit" disabled={busy || !question.trim()}>Ask</button>
      </form>
      <p className="guide-foot">{model ?? "A language model"} drafts; code checks every citation and number before you see it. <a href="/evals">How it's tested</a></p>
    </section>
  );
}

function label(id: string): string {
  const [kind, rest] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)];
  if (kind === "figure") return rest;
  if (kind === "page") return rest === "/" ? "home" : rest.replace(/^\/(blog|portfolio)\//, "").replace(/^\//, "").replace(/-/g, " ").slice(0, 40);
  return rest.replace(/-/g, " ");
}

/** F25: the answer's trace, from the service, rendered plainly. */
function Trace({ steps, ms }: { steps: TraceStep[]; ms?: number }) {
  return (
    <details className="guide-trace">
      <summary>How this answer was made{ms != null ? ` · ${ms} ms` : ""}</summary>
      <ol>
        {steps.map((s, i) => (
          <li key={i}>
            <strong>{s.step}</strong> {describeStep(s)}
          </li>
        ))}
      </ol>
    </details>
  );
}

export function describeStep(s: TraceStep): string {
  if (s.step === "retrieve") {
    const hits = (s.hits as { id: string; score: number }[]) ?? [];
    const kept = (s.kept as string[]) ?? [];
    const pinned = (s.pinned as string[]) ?? [];
    const found = hits.length ? `found ${hits.map((h) => `${h.id} (${h.score})`).join(", ")}; kept ${kept.length}` : "";
    // A question about the page itself ("what is this?") has no words to rank, so the page's own passages are used.
    const here = pinned.length ? `the question is about this page, so used ${pinned.join(", ")}` : "";
    return [here, found].filter(Boolean).join("; ") || "found nothing above the score floor";
  }
  if (s.step === "draft") {
    const cites = (s.cites as string[]) ?? [];
    return `${String(s.model ?? "model")} drafted ${s.kind === "decline" ? "a decline" : `an answer citing ${cites.length ? cites.join(", ") : "nothing"}`}${s.output_tokens ? ` (${s.input_tokens} in, ${s.output_tokens} out tokens)` : ""}`;
  }
  if (s.step === "verify") {
    const checks = (s.checks as { check: string; ok: boolean; [k: string]: unknown }[]) ?? [];
    const failed = checks.filter((c) => !c.ok).map((c) => (c.error as string) ?? `${c.check} failed${c.unsourced ? `: ${(c.unsourced as string[]).join(", ")}` : ""}`);
    const why = s.declined_by ? ` (${String(s.declined_by).replace(/_/g, " ")})` : "";
    return `${s.outcome === "answer" ? "passed" : `declined${why}`}${failed.length ? `; ${failed.join("; ")}` : checks.length ? "; numbers and citations checked" : ""}`;
  }
  return "";
}
