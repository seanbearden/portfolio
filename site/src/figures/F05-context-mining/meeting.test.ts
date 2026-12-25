import { describe, expect, it } from "vitest";
import { frameAt } from "@/components/flow/frame";
import { schedule } from "@/components/flow/schedule";
import { counts, meetingLayout, meetingSpec, MEETING } from "./meeting";

describe("F5 context mining", () => {
  const spec = meetingSpec();
  it("lands every statement, and only confirmed ones are filed", () => {
    const sched = schedule(spec);
    const c = counts();
    for (const w of [340, 800]) {
      const { tally } = frameAt(sched, meetingLayout(spec, w, 460), sched.end);
      expect(tally.restAt.get("out")).toBe(c.talk + c.rejected);
      expect(tally.restAt.get("queue")).toBe(c.question);
      expect(tally.restAt.get("record")).toBe(c.decision);
      expect(tally.restAt.get("backlog")).toBe(c.task);
    }
    for (const it of spec.items) if (["record", "backlog", "queue"].includes(it.route.at(-1)!)) expect(it.route).toContain("lead");
  });
  it("keeps every node and label inside the stage, and nodes apart", () => {
    for (const w of [300, 340, 560, 800]) {
      const lay = meetingLayout(spec, w, 460);
      const pts = [...lay.pos.values()];
      for (const p of pts) { expect(p.x).toBeGreaterThanOrEqual(lay.nodeRadius); expect(p.x).toBeLessThanOrEqual(w - lay.nodeRadius); }
      pts.forEach((a, i) => pts.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * lay.nodeRadius)));
    }
  });
  it("includes one statement the AI got wrong and a person caught", () => expect(MEETING.filter((m) => m.rejected)).toHaveLength(1));
});
