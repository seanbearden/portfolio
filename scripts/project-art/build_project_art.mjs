// Draws the pictures on the newest project cards, in the site's colors.
//
//   node scripts/project-art/build_project_art.mjs        (from the repo root, after npm ci in site/)
//
// Output: site/public/images/projects/*.webp, 1280x720. The SpinSAT picture is a real run of the
// lab's solver (F18): every line is one variable's voltage, from a random start to a solution.
// Needs Playwright with Chromium.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { plantedInstance, solve } from "../../site/src/figures/F18-memcomputing-sat/dmm.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { chromium } = createRequire(import.meta.url)("playwright");
const sharp = createRequire(path.join(root, "site/package.json"))("sharp");
const out = path.join(root, "site/public/images/projects");

const W = 1280, H = 720, SEED = 1;
const NIGHT = "#150d20", VIOLET = "#b79af0", GOLD = "#e9b949", PALE = "#efe9f7", DIM = "#8f82a6";

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs><radialGradient id="g" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#33204f"/><stop offset="1" stop-color="${NIGHT}"/></radialGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>${body}</svg>`;

// The face the AI shows on a phone or tablet.
const face = svg(`
  <g fill="#90cfff">
    <ellipse cx="490" cy="300" rx="84" ry="114"/><ellipse cx="790" cy="300" rx="84" ry="114"/>
    <path d="M534 496 Q640 476 746 496 Q640 628 534 496Z"/>
  </g>
  <g fill="#06121d"><circle cx="490" cy="300" r="38"/><circle cx="790" cy="300" r="38"/></g>`);

const t = (x, y, text, fill = PALE) => `<text x="${x}" y="${y}" fill="${fill}">${text}</text>`;
const guards = svg(`
  <g font-family="'DejaVu Sans Mono', 'Liberation Mono', monospace" font-size="66" xml:space="preserve">
    ${t(120, 160, "middleware=[", DIM)}
    ${t(200, 260, `HoldTools<tspan fill="${DIM}">(…),</tspan>`, VIOLET)}
    ${t(200, 360, `FenceTools<tspan fill="${DIM}">(),</tspan>`, VIOLET)}
    ${t(200, 460, `SpendCap<tspan fill="${DIM}">(…),</tspan>`, GOLD)}
    ${t(120, 560, "]", DIM)}
  </g>`);

function voltages() {
  const run = solve(plantedInstance(50, 215, SEED), SEED);
  if (!run.solved) throw new Error("the drawn run must end in a solution");
  const last = run.frames.length - 1;
  const x = (i) => ((i / last) * W).toFixed(1);
  const y = (v) => (H / 2 - v * 290).toFixed(1);
  return svg(run.frames[0].voltages.reduce((lines, _, n) => {
    const pts = run.frames.map((f, i) => `${x(i)},${y(f.voltages[n])}`).join(" ");
    const color = run.frames[last].voltages[n] > 0 ? GOLD : VIOLET;
    return `${lines}<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="3" stroke-opacity="0.6"/>`;
  }, ""));
}

fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
for (const [name, picture] of Object.entries({ "seans-ai": face, "agent-guards": guards, spinsat: voltages() })) {
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${picture}`);
  const file = path.join(out, `${name}.webp`);
  await sharp(await page.screenshot()).webp({ quality: 86 }).toFile(file);
  console.log(path.relative(root, file), fs.statSync(file).size, "bytes");
}
await browser.close();
