/**
 * Quiet chips: two or three questions the Guide can answer on each page,
 * shown only before the first question. Each one is in the eval set
 * (guide/evals/cases.yaml) or close to a case there, so a chip never leads
 * to a decline.
 */
const CHIPS: [RegExp, string[]][] = [
  [/^\/$/, ["How does work ship on this site?", "What does the Scientist do on a GAIA Scrum team?", "How many Gas Town pull requests were merged?"]],
  [/^\/gaia-scrum$/, ["What does the Scientist do on a GAIA Scrum team?", "What happens when someone is blocked on a decision?", "Can an AI agent merge or deploy code?"]],
  [/^\/about$/, ["Where did Sean do his PhD, and on what?", "What fellowships has he held?"]],
  [/^\/portfolio\/pool-stroke-analysis$/, ["How many shots were measured?", "How confident is the tip height finding?"]],
  [/^\/portfolio/, ["What does Sean build with AI agents?", "How was the pool stroke film made?"]],
  [/^\/figures$/, ["Why does the rule change look better at four months?", "Can an AI agent merge or deploy code?", "What happens at the retrospective?"]],
  [/^\/evidence$/, ["What has Sean contributed to open-source agent tools?", "What did the write-off strategy change?"]],
  [/^\/publications$/, ["Which journal published the memcomputing SAT paper?", "What was his PhD about?"]],
  [/^\/blog/, ["What led to his first Kaggle gold medal?", "What does Sean work on now?"]],
];

export function chipsFor(path: string): string[] {
  return CHIPS.find(([re]) => re.test(path))?.[1] ?? ["What does Sean work on now?", "How can I get in touch?"];
}

/** The page as the Guide service sees it. A Fit Brief's address is private, so it never leaves the browser this way. */
export function guidePage(pathname: string): string {
  return pathname.startsWith("/fit/") ? "/fit" : pathname.replace(/\.html$/, "") || "/";
}
