/**
 * F23 groups the ledger's free-text skills into a few families. Every skill
 * on a public claim must map to one, or the build fails, so a new skill in the
 * ledger forces a decision here instead of silently vanishing from the figure.
 */
export const FAMILIES = [
  { key: "agents", label: "AI-native engineering and agents" },
  { key: "decision", label: "Decision science and forecasting" },
  { key: "lending", label: "Lending and credit policy" },
  { key: "data", label: "Data engineering and cloud" },
  { key: "leadership", label: "Leadership and product" },
  { key: "ml", label: "Machine learning" },
  { key: "physics", label: "Physics and dynamical systems" },
  { key: "teaching", label: "Teaching and communication" },
] as const;

export type FamilyKey = (typeof FAMILIES)[number]["key"];

export const SKILL_FAMILY: Record<string, FamilyKey> = {
  "AI adoption": "agents",
  "AI agents": "agents",
  "AI coding agents": "agents",
  "Claude Code": "agents",
  "GAIA Scrum": "agents",
  LangGraph: "agents",
  RAG: "agents",
  "agent orchestration": "agents",
  "agent tooling": "agents",
  guardrails: "agents",
  "process design": "agents",
  Scrum: "leadership",

  "decision science": "decision",
  "ROI modeling": "decision",
  "bid modeling": "decision",
  "budget modeling": "decision",
  "capacity planning": "decision",
  "causal reasoning": "decision",
  "cohort analysis": "decision",
  "experiment design": "decision",
  "financial modeling": "decision",
  forecasting: "decision",
  "KPI design": "decision",
  "unit economics": "decision",
  optimization: "decision",

  underwriting: "lending",
  "credit policy": "lending",
  "adverse-action reasons": "lending",
  "decision trees": "lending",
  "information security": "lending",
  "data governance": "lending",

  BigQuery: "data",
  "CI/CD": "data",
  "Cloud Run": "data",
  "GitHub Actions": "data",
  Go: "data",
  "Google Cloud": "data",
  Python: "data",
  Terraform: "data",
  dashboards: "data",
  "data engineering": "data",
  "data modeling": "data",
  "open source": "data",
  "workflow automation": "data",
  "system migration": "data",

  "executive communication": "leadership",
  "product ownership": "leadership",
  "technical leadership": "leadership",

  Kaggle: "ml",
  "machine learning": "ml",
  "computer vision": "ml",
  "video analysis": "ml",
  "signal processing": "ml",
  "restricted Boltzmann machines": "ml",

  "Boolean satisfiability": "physics",
  "MAX-2-SAT": "physics",
  QUBO: "physics",
  Mathematica: "physics",
  "dynamical systems": "physics",
  "non-equilibrium dynamics": "physics",
  "nonlinear dynamics": "physics",
  "numerical simulation": "physics",
  physics: "physics",
  research: "physics",
  "scientific computing": "physics",
  simulation: "physics",
  "statistical physics": "physics",
  "stochastic processes": "physics",
  topology: "physics",

  mathematics: "teaching",
  teaching: "teaching",
  "technical writing": "teaching",
};
