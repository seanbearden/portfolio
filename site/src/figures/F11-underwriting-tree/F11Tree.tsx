import { useEffect, useMemo, useRef } from "react";
import { FlowFigure, type FlowHandle } from "@/components/flow/FlowFigure";
import { registerFigureTool } from "@/lib/figure-tools";
import raw from "../../../../content/data/synth/f11-applications.json";
import { ARCHETYPES, decide, f11Spec, F11_COLUMNS, F11_TOTALS, FULL_COST, STAGES, summarize, toItem, type Application } from "./tree";

const apps = (raw as { applications: Application[] }).applications;
const money = (n: number) => `$${n.toLocaleString("en-US")}`;

/**
 * F11: synthetic applications flow down a staged underwriting tree on the
 * flow engine. The Guide's trace_application tool sends one named profile
 * down the tree and returns its decision and reason.
 */
export function F11Tree() {
  const spec = useMemo(() => f11Spec(apps), []);
  const s = useMemo(() => summarize(apps), []);
  const ref = useRef<FlowHandle>(null);

  useEffect(
    () =>
      registerFigureTool({
        figure: "F11",
        name: "trace_application",
        description: "Send one synthetic applicant profile down the F11 underwriting tree and report the decision, the adverse-action reason and the data cost.",
        parameters: { profile: { type: "string", description: "Which synthetic profile", enum: Object.keys(ARCHETYPES) } },
        run: ({ profile }) => {
          const { label, app } = ARCHETYPES[profile as string];
          const run = { ...app, id: `${app.id}-${Date.now()}` };
          ref.current?.injectItem(toItem(run, label));
          const d = decide(app);
          return d.approved
            ? `${label}: approved after all ${d.stagesRun.length} stages, data cost $${d.cost}.`
            : `${label}: denied at ${STAGES.find((x) => x.id === d.stagesRun[d.stagesRun.length - 1])!.label.toLowerCase()} with the reason "${d.reason}", data cost $${d.cost}.`;
        },
      }),
    [],
  );

  const summary =
    `${s.n} synthetic applications through three stages. ${s.approved} approved; denied at stage 1: ${s.byStage[0]}, ` +
    `stage 2: ${s.byStage[1]}, stage 3: ${s.byStage[2]}. Data cost ${money(s.spent)} against ${money(s.everything)} if every applicant got every data product.`;

  return (
    <FlowFigure
      figureId="F11"
      ref={ref}
      spec={spec}
      title="Staged underwriting"
      subtitle={`F11, ${s.n} synthetic applications`}
      summary={summary}
      totals={F11_TOTALS}
      columns={F11_COLUMNS}
      nowLabel={(item) => `${item.label}: ${item.facts?.decision ?? ""}`}
      height={420}
      caption={
        <p>
          Cheap data first: a bureau report ($2) is bought only for applicants the free application data could not decide, and bank-account
          data ($5) only for those still standing. Spend here is {money(s.spent)} against {money(s.everything)} for pulling everything
          ({Math.round((1 - s.spent / s.everything) * 100)}% less), and every denial carries a specific adverse-action reason.
          Synthetic applicants, thresholds and prices; the full price per applicant is ${FULL_COST}. Click a dot for its path.
        </p>
      }
    />
  );
}
