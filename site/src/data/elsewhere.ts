/**
 * Writing published somewhere other than this site. Link only: the text stays
 * with its publisher. `claim` names the ledger entry the piece backs.
 */
export interface ElsewhereItem {
  title: string;
  publisher: string;
  date: string; // YYYY-MM-DD
  url: string;
  blurb: string;
  claim?: string;
}

export const GAIA_SCRUM_ARTICLE: ElsewhereItem = {
  title: "AI Made Our Team Faster. Aligning Our People Is What Made It Count.",
  publisher: "Bayview Solutions on LinkedIn",
  date: "2026-11-30",
  url: "https://www.linkedin.com/pulse/ai-made-our-team-faster-aligning-people-what-count-vlxre/",
  blurb:
    "How the development team at Bayview Solutions works with GAIA Scrum, the approach I created and brought to the team: AI prepares the daily meeting so decisions come first, answers are filed where the work is, and people are expected to say no to AI.",
  claim: "gaia-scrum-bayview-article",
};

export const ELSEWHERE: ElsewhereItem[] = [GAIA_SCRUM_ARTICLE];
