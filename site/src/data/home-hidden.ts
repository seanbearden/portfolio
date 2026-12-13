/**
 * Ledger claims Sean does not want on the home page. They stay in the ledger
 * and on other pages. The home page's figures (F2 proof strip, compact F23)
 * skip them, and the build fails if one renders there anyway.
 */
export const HOME_HIDDEN_CLAIMS: string[] = [
  "valmar-write-off-policy", // "50% less collection effort": Sean, Dec 13 2026
];
