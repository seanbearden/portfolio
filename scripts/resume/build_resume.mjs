// Builds the downloadable resume PDF from content/home.json, so the PDF and the
// About page always tell the same story.
//
//   node scripts/resume/build_resume.mjs        (from the repo root)
//
// Output: frontend/public/resume/Sean_Bearden_Resume.pdf (served at /resume/...).
// Needs Playwright with Chromium (`npm i -g playwright && npx playwright install chromium`).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const home = JSON.parse(fs.readFileSync(path.join(root, "content/home.json"), "utf8"));
const out = path.join(root, "frontend/public/resume/Sean_Bearden_Resume.pdf");

// Resume-only copy. Everything else comes from home.json.
const SUMMARY =
  "Theoretical physicist turned data science leader. Since 2020 I have led data science in consumer lending and " +
  "debt-portfolio businesses: underwriting, forecasting, portfolio analytics, and the data platforms and AI agents " +
  "behind daily operations. I set technical roadmaps with executives, run delivery with Scrum, and build production " +
  "systems on Google Cloud. I designed GAIA Scrum, an AI-native agile framework for directing software teams and AI coding agents.";
const HEADLINE =
  "Director of Data Science & Strategy · Lending, underwriting and portfolio analytics · AI-native engineering · Ph.D., Theoretical Physics";
const UPDATED = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const experience = home.experience
  .map(
    (e) => `
  <div class="job">
    <div class="row"><span><b>${esc(e.role)}</b>, ${esc(e.company)}</span><span class="when">${esc(e.period)}</span></div>
    <ul>${e.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
  </div>`,
  )
  .join("");

const skills = Object.entries(home.skills)
  .map(([k, v]) => `<li><b>${esc(k)}:</b> ${v.map(esc).join(", ")}</li>`)
  .join("");

const education = home.education
  .map((e) => `<li><b>${esc(e.degree)}</b>, ${esc(e.school)}, ${esc(e.year)}</li>`)
  .join("");

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Sean Bearden, Ph.D. — Resume</title>
<style>
  @page { size: Letter; margin: 0.55in 0.6in; }
  body { font: 10pt/1.38 "Helvetica Neue", Helvetica, Arial, sans-serif; color: #1c1c1c; margin: 0; }
  h1 { font-size: 20pt; margin: 0; letter-spacing: .2px; }
  .headline { color: #444; margin: 2px 0 4px; }
  .contact { font-size: 9pt; color: #444; }
  .contact a { color: inherit; text-decoration: none; }
  h2 { font-size: 10.5pt; text-transform: uppercase; letter-spacing: 1px; color: #7a4a1e;
       border-bottom: 1px solid #d9c8b4; padding-bottom: 2px; margin: 14px 0 6px; }
  p { margin: 0; }
  .job { margin-bottom: 7px; break-inside: avoid; }
  .row { display: flex; justify-content: space-between; gap: 12px; }
  .when { color: #555; white-space: nowrap; }
  ul { margin: 2px 0 0; padding-left: 16px; }
  li { margin: 1px 0; }
  .skills li, .edu li { list-style: none; margin-left: -16px; }
  .foot { margin-top: 10px; font-size: 8pt; color: #777; }
</style></head><body>
  <h1>Sean R.B. Bearden, Ph.D.</h1>
  <div class="headline">${esc(HEADLINE)}</div>
  <div class="contact">San Diego, CA (remote) · ${esc(home.hero.email)} ·
    <a href="${esc(home.social.linkedin)}">linkedin.com/in/sean-bearden</a> ·
    <a href="${esc(home.social.github)}">github.com/seanbearden</a> ·
    <a href="https://seanbearden.com">seanbearden.com</a></div>
  <h2>Summary</h2><p>${esc(SUMMARY)}</p>
  <h2>Experience</h2>${experience}
  <h2>Skills</h2><ul class="skills">${skills}</ul>
  <h2>Education</h2><ul class="edu">${education}</ul>
  <h2>Awards</h2><p>${home.awards.map(esc).join(" · ")}</p>
  <div class="foot">Updated ${esc(UPDATED)} · Current version at seanbearden.com/about</div>
</body></html>`;

fs.mkdirSync(path.dirname(out), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html, { waitUntil: "load" });
await page.pdf({ path: out, format: "Letter", printBackground: true, preferCSSPageSize: true });
await browser.close();
console.log(`wrote ${path.relative(root, out)}`);
