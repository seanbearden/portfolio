/**
 * F2 proof strip. Each number must be one of its claim's ledger figures, so
 * it carries a source and a check date; the build fails otherwise.
 * The plan's "4 products under GAIA Scrum" and "2 companies" wait for ledger
 * figures before they can appear here.
 */
export interface ProofItem {
  claim: string; // ledger claim id
  value: string; // exactly as in the claim's figures
  label: string; // short phrase under the number
}

export const PROOF: ProofItem[] = [
  { claim: "valmar-write-off-policy", value: "50%", label: "less collection effort, revenue held level" },
  { claim: "gastown-contributor", value: "125", label: "merged pull requests to Gas Town, an agent orchestration harness" },
  { claim: "pool-stroke-analysis", value: "180", label: "pool shots measured from slow-motion phone video" },
];
