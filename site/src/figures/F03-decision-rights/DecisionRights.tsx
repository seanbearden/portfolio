import { useEffect, useState } from "react";
import { registerFigureTool } from "@/lib/figure-tools";
import { ACTIONS, KIND_LABEL, MATRIX, ROLES, describeRole, type Kind, type RoleId } from "./rights";
import "./f03.css";

const MARK: Record<Kind, string> = { acts: "Does", assists: "Advises", signs: "Signs", none: "", locked: "Locked" };

/**
 * F3: decision-rights matrix. A real table; pick a role (or ask the Guide to)
 * to light its row and read it as a sentence.
 */
export function DecisionRights() {
  const [role, setRole] = useState<RoleId | null>(null);

  useEffect(
    () =>
      registerFigureTool({
        figure: "F3",
        name: "highlight_role",
        description: "Highlight one role's row in the F3 decision-rights matrix and describe what that role may do.",
        parameters: { role: { type: "string", description: "Role to highlight", enum: ROLES.map((r) => r.id) } },
        run: ({ role }) => {
          setRole(role as RoleId);
          return describeRole(role as RoleId);
        },
      }),
    [],
  );

  return (
    <div className="f03">
      <div className="f03-roles" role="group" aria-label="Highlight a role">
        {ROLES.map((r) => (
          <button key={r.id} type="button" aria-pressed={role === r.id} onClick={() => setRole(role === r.id ? null : r.id)}>
            {r.label}
          </button>
        ))}
      </div>
      <p className="f03-hint">Scroll the table sideways for merge, deploy and delete.</p>
      <div className="f03-scroll" role="region" aria-label="Decision rights table" tabIndex={0}>
        <table>
          <caption className="sr-only">Decision rights by role and action</caption>
          <thead>
            <tr>
              <th scope="col">Role</th>
              {ACTIONS.map((a) => (
                <th key={a.id} scope="col" className={a.irreversible ? "f03-irrev" : undefined}>
                  {a.label}
                  {a.irreversible && <span className="f03-irrev-tag">cannot be undone</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLES.map((r) => (
              <tr key={r.id} className={role === null ? undefined : role === r.id ? "f03-on" : "f03-off"}>
                <th scope="row">{r.label}</th>
                {ACTIONS.map((a) => {
                  const c = MATRIX[r.id][a.id];
                  return (
                    <td key={a.id} className={`f03-${c.kind}`} title={c.note || undefined}>
                      {c.kind !== "none" && <span aria-hidden="true" className="f03-mark">{MARK[c.kind]}</span>}
                      <span className="sr-only">{KIND_LABEL[c.kind]}{c.note ? `. ${c.note}` : ""}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="f03-legend" aria-hidden="true">
        {(["acts", "assists", "signs", "locked"] as Kind[]).map((k) => (
          <li key={k} className={`f03-${k}`}><span className="f03-mark">{MARK[k]}</span> {KIND_LABEL[k]}</li>
        ))}
      </ul>
      <p className="f03-readout" aria-live="polite">
        {role ? describeRole(role) : "Pick a role to read its row. Every action that cannot be undone needs a named human, and no agent may take it."}
      </p>
      {role && (
        <ul className="f03-notes">
          {ACTIONS.filter((a) => MATRIX[role][a.id].note).map((a) => (
            <li key={a.id}><strong>{a.label}.</strong> {MATRIX[role][a.id].note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
