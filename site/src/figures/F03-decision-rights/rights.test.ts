import { describe, expect, it } from "vitest";
import { ACTIONS, MATRIX, ROLES, describeRole, irreversibleGuarded } from "./rights";

describe("F3 decision rights", () => {
  it("fills every cell", () => {
    for (const r of ROLES) for (const a of ACTIONS) expect(MATRIX[r.id][a.id]).toBeDefined();
  });

  it("gives every non-empty cell a note", () => {
    for (const r of ROLES)
      for (const a of ACTIONS) {
        const c = MATRIX[r.id][a.id];
        if (c.kind !== "none") expect(c.note.length).toBeGreaterThan(0);
      }
  });

  it("only agents are locked", () => {
    for (const r of ROLES)
      for (const a of ACTIONS) if (r.id !== "agent") expect(MATRIX[r.id][a.id].kind).not.toBe("locked");
  });

  it("guards every irreversible action with a named human and no agent", () => {
    expect(irreversibleGuarded()).toBe(true);
  });

  it("describes a row in words", () => {
    expect(describeRole("agent")).toBe(
      "AI agent: does implement; prepares propose and review for others to decide; is locked out of merge, deploy and delete.",
    );
  });
});
