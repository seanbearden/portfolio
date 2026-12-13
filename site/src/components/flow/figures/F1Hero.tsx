import { useMemo, type Ref } from "react";
import historyJson from "../../../../../content/data/repo-history.json";
import { FlowFigure, type FlowHandle } from "../FlowFigure";
import { F1_COLUMNS, F1_TOTALS, f1NowLabel, f1Spec, f1Stats, type RepoHistory } from "./f1";

const history = historyJson as RepoHistory;

export interface F1HeroProps {
  theme?: "auto" | "light" | "dark";
  autoplay?: boolean;
  ref?: Ref<FlowHandle>;
}

/**
 * The home page hero: this repo's real pull requests flowing through the GAIA
 * Scrum gates. A self-contained island: in the Astro rebuild it mounts with
 * `<F1Hero client:visible />` and needs no props.
 */
export function F1Hero({ theme = "auto", autoplay = true, ref }: F1HeroProps) {
  const spec = useMemo(() => f1Spec(history), []);
  const s = useMemo(() => f1Stats(history), []);
  const summary =
    `Each dot is one of the ${s.total} pull requests opened on this site's repository, ${s.span}. ` +
    `Agents implement, CI guardrails send failing changes back, and Sean merges by hand before anything is released.`;
  return (
    <FlowFigure
      figureId="F1"
      ref={ref}
      spec={spec}
      title="How work ships here"
      subtitle={`F1, this repo's pull requests, ${s.span}`}
      summary={summary}
      totals={F1_TOTALS}
      columns={F1_COLUMNS}
      nowLabel={f1NowLabel}
      theme={theme}
      autoplay={autoplay}
      caption={
        <p>
          Implemented by Claude Code {s.implementers.claude}, Jules {s.implementers.jules}, Dependabot {s.implementers.dependabot},
          {" "}no agent trace {s.implementers.unattributed}. Sean merged {s.mergedBySean} of them himself. Click a dot to see which PR it is.
          {" "}Data: GitHub pull requests and Actions runs, snapshot {s.generated}; release PRs ({s.releasePrsExcluded}) are left out.
        </p>
      }
    />
  );
}
