import { useEffect, useMemo, useRef } from "react";
import { FlowFigure, type FlowHandle, type TotalDef } from "@/components/flow/FlowFigure";
import { registerFigureTool } from "@/lib/figure-tools";
import { counts, MEETING, meetingLayout, meetingSpec } from "./meeting";

const TOTALS: TotalDef[] = [
  { key: "record", label: "rulings recorded", tone: "ok", count: (t) => t.restAt.get("record") ?? 0 },
  { key: "backlog", label: "work items", tone: "ok", count: (t) => t.restAt.get("backlog") ?? 0 },
  { key: "queue", label: "questions to ask", tone: "accent", count: (t) => t.restAt.get("queue") ?? 0 },
  { key: "out", label: "left out", tone: "mute", count: (t) => t.restAt.get("out") ?? 0 },
];

/** F5: one invented meeting sorted into decisions, work and questions, with the Scientist checking each. */
export function ContextMining() {
  const spec = useMemo(() => meetingSpec(), []);
  const c = counts();
  const ref = useRef<FlowHandle>(null);
  useEffect(() => registerFigureTool({
    figure: "F5", name: "follow_statement",
    description: "Follow one statement from the F5 example meeting to where it was filed. Statement 8 is the joke the AI mistook for a decision.",
    parameters: { n: { type: "integer", description: "Statement number", minimum: 1, maximum: MEETING.length } },
    run: ({ n }) => {
      const m = MEETING[(n as number) - 1];
      ref.current?.followItem(String(n));
      return `"${m.text}" ${m.rejected ?? m.filed}.`;
    },
  }), []);
  return (
    <FlowFigure
      ref={ref}
      figureId="F5"
      spec={spec}
      layoutFn={meetingLayout}
      height={460}
      narrowHeight={560}
      title="From talk to record"
      subtitle="F5, one invented meeting"
      summary={`Context mining on one invented meeting of ${c.total} statements. AI drafts ${c.decision + c.rejected} decisions, ${c.task} pieces of work and ${c.question} open questions, and leaves out ${c.talk} lines of talk. The Scientist checks each draft against the recording before it is filed, and rejects one: a joke the AI took for a decision. Decisions become dated rulings in a shared record, work goes to the backlog, and questions are asked in a meeting.`}
      totals={TOTALS}
      columns={[{ key: "kind", label: "Sorted as" }, { key: "filed", label: "Where it went" }]}
      nowLabel={(i) => `"${i.label}"`}
      caption={
        <p>
          The AI sorts and drafts. Nothing counts until a person has checked it against the recording. Click a dot to read the statement.
          The meeting is made up, a stakeholder review of this website, and band widths follow the number of statements. The full process
          also pulls out documentation fixes and early warnings.
        </p>
      }
    />
  );
}
