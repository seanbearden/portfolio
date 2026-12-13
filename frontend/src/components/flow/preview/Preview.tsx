/** Dev-only harness for the flow engine; see main.tsx. */
import { useRef, useState } from "react";
import historyJson from "../../../../../content/data/repo-history.json";
import type { FlowHandle } from "../FlowFigure";
import { F1Hero } from "../figures/F1Hero";
import type { RepoHistory } from "../figures/f1";

const history = historyJson as RepoHistory;
const params = new URLSearchParams(location.search);
const forced = params.get("theme");
const initial = forced === "light" || forced === "dark" ? forced : "auto";
// A real PR that CI sent back, for the "show me a guardrail catching a change" Guide answer.
const caught = [...history.pulls].reverse().find((p) => p.ci.failed > 0 && p.state === "merged");

export function Preview() {
  const fig = useRef<FlowHandle>(null);
  const [theme, setTheme] = useState<"auto" | "light" | "dark">(initial);
  const [said, setSaid] = useState("");
  const bg = theme === "dark" ? "#111317" : theme === "light" ? "#f4f5f7" : "Canvas";
  return (
    <main style={{ maxWidth: 1080, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif", background: bg, colorScheme: theme === "auto" ? "light dark" : theme }}>
      <p style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        Theme:
        {(["auto", "light", "dark"] as const).map((t) => (
          <button key={t} type="button" aria-pressed={theme === t} onClick={() => setTheme(t)}>
            {t}
          </button>
        ))}
        <span style={{ marginLeft: 16 }}>Guide tools:</span>
        <button type="button" onClick={() => caught && fig.current?.followItem(String(caught.number))}>
          follow_item(#{caught?.number})
        </button>
        <button type="button" onClick={() => fig.current?.highlightNode("approve")}>
          highlight_node(approve)
        </button>
        <button type="button" onClick={() => setSaid(fig.current?.explainItem("250") ?? "unknown id")}>
          explain_item(#250)
        </button>
      </p>
      {said && <p>{said}</p>}
      <F1Hero ref={fig} theme={theme} />
    </main>
  );
}
