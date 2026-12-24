/**
 * The farm's pixel art, drawn in code: original sprites, no image files.
 * Everything is a whole-pixel rectangle on a small canvas that CSS scales up.
 */
import type { RoleId } from "./moments";

export const W = 368;
export const H = 236;
const N = 12; // tiles per side
const HW = 12; // half a tile, across
const HH = 6; // half a tile, down
const CX = 184;
const TOP = 66;
const DEPTH = 16;

export interface Frame {
  scene: "sun" | "alien" | "weather";
  /** 0 far, 1 on top of the farm. */
  sun: number;
  /** 0 drought, 1 rain, 2 heavy rain, 3 flood. Fractions while it changes. */
  weather: number;
  /** 0 to 1 through the alien's visit. */
  visit: number;
  /** Seconds, for things that move on their own. */
  t: number;
  /** The role the reader picked, if any. */
  point?: RoleId;
}

type Ctx = CanvasRenderingContext2D;
type RGB = [number, number, number];
type Pt = [number, number];

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ramp = (v: number, from: number, to: number) => clamp((v - from) / (to - from));
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
export function mix(a: string, b: string, k: number): string {
  const [x, y, q] = [hex(a), hex(b), clamp(k)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * q).toString(16).padStart(2, "0")).join("");
}
/** A fixed scatter: same tile, same value, every frame. */
const noise = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const iso = (i: number, j: number): Pt => [CX + (i - j) * HW, TOP + (i + j) * HH];

function px(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

/** Fills a convex polygon without smoothing its edges. */
function poly(c: Ctx, pts: Pt[], color: string) {
  c.fillStyle = color;
  const ys = pts.map((p) => p[1]);
  for (let y = Math.round(Math.min(...ys)); y < Math.round(Math.max(...ys)); y++) {
    const at: number[] = [];
    pts.forEach((p, n) => {
      const q = pts[(n + 1) % pts.length];
      if (p[1] <= y + 0.5 !== q[1] <= y + 0.5) at.push(p[0] + ((y + 0.5 - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
    });
    if (at.length < 2) continue;
    const x0 = Math.round(Math.min(...at));
    c.fillRect(x0, y, Math.round(Math.max(...at)) - x0, 1);
  }
}

const up = (p: Pt, h: number): Pt => [p[0], p[1] - h];

function disc(c: Ctx, x: number, y: number, r: number, color: string, squash = 1) {
  c.fillStyle = color;
  const ry = r * squash;
  for (let dy = -Math.ceil(ry); dy <= ry; dy++) {
    const half = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)));
    c.fillRect(Math.round(x) - half, Math.round(y) + dy, half * 2, 1);
  }
}

const PAL: Record<string, string> = {
  k: "#2b1b2e", s: "#e0a878", d: "#8d5a3b", h: "#e6bd5f", H: "#b98a35", b: "#6b4428", g: "#4d7a46", G: "#365a35",
  w: "#f2efe6", W: "#c9c6d4", c: "#69d2d8", u: "#3e5a8a", r: "#b5433a", R: "#7f2c2c", y: "#ffd766", o: "#f0913a",
  m: "#8f8aa3", M: "#5d5872", a: "#8fd16a", A: "#4f9a4a", p: "#6d3fa0", v: "#b48ae0",
};

const SPRITES = {
  seedkeeper: ["...hhh...", "..hhhhh..", ".HHHHHHH.", "...sss...", "...sks...", "..ggggg..", ".sgbbbgs.", ".sgbbbgs.", "..gbbbg..", "..bbbbb..", "...b.b...", "...b.b...", "...k.k..."],
  scientist: ["...bbb...", "..bbbbb..", "..cckcc..", "...sss...", "...sss...", "..wwuww..", ".wwwuwww.", ".wwwuwww.", ".s.wuw.c.", "..wwuww..", "..Wu.uW..", "...u.u...", "...k.k..."],
  steward: ["...kkk...", "..kkkkk..", "...ddd...", "...ddd...", "..rrrrr..", ".rrRrRrr.", ".r.rrr.r.", ".y.uuu.y.", "...uuu...", "...u.u...", "...u.u...", "...k.k..."],
  steward2: ["...bbb...", "..bbbbb..", "..bsssb..", "...sss...", "..uuuuu..", ".uuuuuuu.", ".u.uuu.u.", ".y.bbb.y.", "...bbb...", "...b.b...", "...b.b...", "...k.k..."],
  beetle: ["..MMMMM..", ".MmmMmmM.", "MmmmMmmmM", "MmmmMmmcc", "kkkkkkkkk", ".k.k.k.k."],
  owl: ["....m....", "..mmmmm..", ".b.....b.", ".bbbbbbb.", ".byybyyb.", ".bykbykb.", ".bbbobbb.", ".bkkkkkb.", ".bkaakkb.", ".bbbbbbb.", "..o...o.."],
  alien: ["..aaaaa..", ".aaaaaaa.", ".akkakka.", ".akkakka.", "..aaaaa..", "...AaA...", "..wwrww..", ".awwrwwa.", ".a.wrw.a.", "...kkk...", "...k.k...", "...A.A..."],
};
type Sprite = keyof typeof SPRITES;

/** Draws a sprite standing on (x, y). */
function sprite(c: Ctx, name: Sprite, x: number, y: number, flip = false) {
  const rows = SPRITES[name];
  const x0 = Math.round(x) - 4;
  const y0 = Math.round(y) - rows.length;
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const ch = row[flip ? row.length - 1 - dx : dx];
      if (ch !== ".") px(c, x0 + dx, y0 + dy, 1, 1, PAL[ch]);
    }
  });
}

const shadow = (c: Ctx, x: number, y: number, r = 5) => disc(c, x, y, r, "rgba(30,15,35,0.28)", 0.4);

/** Where each role stands, in tiles. The Sun moves, so it is worked out per frame. */
const SPOTS = {
  seedkeeper: [2.6, 7.2],
  scientist: [2.7, 9.6],
  steward: [4.5, 6.6],
  steward2: [11.4, 5.6],
  tower: [1.4, 5.2],
} satisfies Record<string, Pt>;

const CORN = { i0: 5, i1: 11, j0: 5, j1: 11 };
const PUMPKINS = { i0: 5, i1: 11, j0: 1, j1: 4 };
const inField = (f: typeof CORN, i: number, j: number) => i >= f.i0 && i < f.i1 && j >= f.j0 && j < f.j1;
const CIRCLE: Pt = [8, 8];
const CIRCLE_R = 2.75;
/** How far above the field the saucer hovers: clear of the barn roof. */
const HOVER = 128;
/** Depth of the flood, in pixels. */
const FLOOD = 6;

export function sunAt(k: number): { x: number; y: number; r: number } {
  const e = clamp(k);
  return { x: 330 - 74 * e, y: 26 + 26 * e, r: 8 + 34 * e * e + 6 * e };
}

/** The look of the ground, crops and sky for one frame, 0 to 1 each. */
export function conditions(f: Frame) {
  const sun = f.scene === "sun" ? f.sun : 0.45;
  const w = f.scene === "weather" ? f.weather : 1;
  return {
    sun,
    scorch: ramp(sun, 0.62, 0.95),
    pale: ramp(sun, 0.38, 0.05),
    dry: f.scene === "weather" ? ramp(w, 0.8, 0) : 0,
    rain: f.scene === "weather" ? ramp(w, 0.1, 3) : 0,
    flood: f.scene === "weather" ? ramp(w, 2.2, 3) : 0,
  };
}
type Conditions = ReturnType<typeof conditions>;

function sky(c: Ctx, q: Conditions, f: Frame) {
  let hi = mix("#6fb7d6", "#4b4a78", q.pale);
  let lo = mix("#f4dcae", "#a58fb0", q.pale);
  hi = mix(hi, "#d9682f", q.scorch);
  lo = mix(lo, "#ffcf6b", q.scorch);
  hi = mix(hi, "#e0a45a", q.dry);
  lo = mix(lo, "#f7dc9a", q.dry);
  hi = mix(hi, "#39405f", q.rain);
  lo = mix(lo, "#8f98ad", q.rain);
  const bands = 14;
  const step = Math.ceil(H / bands);
  for (let b = 0; b < bands; b++) {
    px(c, 0, b * step, W, step, mix(hi, lo, b / (bands - 1)));
    if (b) for (let x = 0; x < W; x += 2) px(c, x, b * step - 1, 1, 1, mix(hi, lo, b / (bands - 1)));
  }
  // clouds drift behind the island; rain brings more and darker ones
  const tint = mix(mix("#fff6e6", "#c9b6cf", q.pale), "#59607c", q.rain);
  const clouds: [number, number, number][] = [[40, 34, 1], [150, 18, 0.8], [20, 150, 1.2], [330, 170, 1.3], [255, 206, 1], [90, 214, 0.9]];
  if (q.scorch < 0.5 && q.dry < 0.5) {
    clouds.forEach(([x, y, s], n) => {
      const cx = ((x + f.t * (1.5 + n * 0.3) + 40) % (W + 80)) - 40;
      disc(c, cx, y, 16 * s, tint, 0.3);
      disc(c, cx - 7 * s, y - 3 * s, 8 * s, tint, 0.6);
      disc(c, cx + 5 * s, y - 4 * s, 9 * s, tint, 0.6);
    });
  }
}

function sunDisc(c: Ctx, q: Conditions, t: number) {
  const { x, y, r } = sunAt(q.sun);
  const dim = Math.max(q.rain * 0.85, 0);
  c.globalAlpha = 1 - dim;
  disc(c, x, y, r * 1.55, `rgba(255,226,130,${0.16 + 0.12 * q.scorch})`);
  disc(c, x, y, r * 1.25, `rgba(255,220,110,${0.24 + 0.14 * q.scorch})`);
  const rays = 12;
  for (let n = 0; n < rays; n++) {
    const a = (n / rays) * Math.PI * 2 + t * 0.12;
    for (let d = r * 1.3; d < r * (1.65 + 0.15 * Math.sin(t * 2 + n)); d += 2) {
      px(c, x + Math.cos(a) * d - 1, y + Math.sin(a) * d - 1, 2, 2, mix("#ffd766", "#ff8a2a", q.scorch));
    }
  }
  disc(c, x, y, r, mix(mix("#ffd766", "#ff9a34", q.scorch), "#e3cfa4", q.pale));
  disc(c, x - r * 0.12, y - r * 0.12, r * 0.74, mix(mix("#ffeb9c", "#ffd05a", q.scorch), "#f0e2c0", q.pale));
  c.globalAlpha = 1;
}

/** Sunlight falling across the island. */
function beams(c: Ctx, q: Conditions) {
  const { x, y, r } = sunAt(q.sun);
  c.globalAlpha = (0.05 + 0.13 * q.sun) * (1 - q.rain);
  const targets = [[5, 11], [8, 11], [11, 9], [11, 5], [10, 1]] as Pt[];
  targets.forEach(([i, j]) => {
    const [tx, ty] = iso(i, j);
    poly(c, [[x - r * 0.3, y + r * 0.5], [x + r * 0.3, y + r * 0.5], [tx + 15, ty], [tx - 15, ty]], "#fff0a8");
  });
  c.globalAlpha = 1;
}

function ground(c: Ctx, q: Conditions, f: Frame) {
  const tint = (col: string) => mix(mix(mix(col, "#c9a063", Math.max(q.dry * 0.75, q.scorch * 0.7)), "#8d8f86", q.pale * 0.4), "#4a5568", q.rain * 0.3);
  // the island's two cut faces, in layers of soil
  const layers = ["#6b4428", "#54331f", "#45281c", "#33202a"].map((l) => mix(l, "#a57a4c", Math.max(q.dry, q.scorch) * 0.5));
  const [L, B, R] = [iso(0, N), iso(N, N), iso(N, 0)];
  layers.forEach((col, n) => {
    const [a, b] = [(n * DEPTH) / 4, ((n + 1) * DEPTH) / 4];
    poly(c, [up(L, -a), up(B, -a), up(B, -b), up(L, -b)], col);
    poly(c, [up(B, -a), up(R, -a), up(R, -b), up(B, -b)], mix(col, "#1d1220", 0.25));
  });
  for (let n = 0; n < 26; n++) {
    const side = n % 2 ? 1 : -1;
    const u = noise(n, 1) * N;
    const len = 3 + noise(n, 2) * 9 * Math.sin((Math.PI * u) / N);
    px(c, CX + side * (N - u) * HW, TOP + (N + u) * HH + DEPTH - 1, 2, len, "#33202a");
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const field = inField(CORN, i, j) || inField(PUMPKINS, i, j);
      let col = (i + j) % 2 ? "#86a94f" : "#7da048";
      if (i === 4) col = "#cfa873";
      if (field) col = (i + j) % 2 ? "#6f472b" : "#674127";
      if (j === 4 && i >= 4) col = q.dry > 0.6 ? "#8a6a48" : mix("#4aa9c4", "#6fd3da", 0.5 + 0.5 * Math.sin(f.t * 2 + i));
      const [x, y] = iso(i, j);
      const fill = j === 4 && i >= 4 ? col : tint(col);
      poly(c, [[x, y], [x + HW, y + HH], [x, y + 2 * HH], [x - HW, y + HH]], fill);
      const dark = mix(fill, "#2b1b2e", 0.22);
      if (field) for (let r = 0.25; r < 1; r += 0.5) for (let s = 0; s < 1; s += 0.17) { const p = iso(i + s, j + r); px(c, p[0], p[1], 2, 1, dark); }
      else if (noise(i, j) > 0.55) px(c, x - 3 + noise(j, i) * 6, y + 5, 2, 1, dark);
      // cracks open when the ground is dry
      if ((q.dry > 0.5 || q.scorch > 0.6) && noise(i * 3, j) > 0.35 && !(j === 4 && i >= 4)) {
        for (let s = 0; s < 6; s++) px(c, x - 6 + s * 2, y + 4 + Math.round(noise(i + s, j) * 4), 2, 1, "#5b3a26");
      }
    }
  }
}

function corn(c: Ctx, x: number, y: number, q: Conditions, seed: number, t: number) {
  const burnt = q.scorch > 0.15 + seed * 0.6;
  const wilt = burnt || q.dry > 0.3 + seed * 0.5;
  const h = Math.round((12 - 6 * q.pale - (wilt ? 4 : 0)) * (0.88 + seed * 0.2));
  const leaf = burnt ? mix("#7a5230", "#33241f", ramp(q.scorch, 0.6, 1)) : wilt ? "#b79a4c" : mix(mix("#4f8f3f", "#649f45", seed), "#b7c48f", q.pale);
  const lit = burnt ? "#8f6238" : wilt ? "#cdb265" : mix("#7cba52", "#cbd3a6", q.pale);
  const sway = Math.round(Math.sin(t * 1.4 + seed * 9) * 0.7);
  px(c, x, y - h, 1, h, leaf);
  px(c, x + 1, y - h + 1, 1, h - 1, lit);
  px(c, x - 2, y - Math.round(h * 0.55), 2, 1, lit);
  px(c, x + 2, y - Math.round(h * 0.4), 2, 1, leaf);
  px(c, x - 2 + sway, y - h, 2, 1, leaf);
  px(c, x + 1 + sway, y - h - 1, 2, 1, lit);
  if (!wilt && q.pale < 0.55) {
    px(c, x + 2, y - Math.round(h * 0.75), 2, 3, "#f4c63f");
    px(c, x + 3, y - Math.round(h * 0.75), 1, 2, "#ffe48a");
  }
}

function pumpkin(c: Ctx, x: number, y: number, q: Conditions, seed: number) {
  const burnt = q.scorch > 0.2 + seed * 0.6;
  const dull = burnt || q.dry > 0.5;
  px(c, x - 5, y - 1, 10, 1, burnt ? "#4a3226" : dull ? "#a18a4a" : mix("#4f8f3f", "#a9b58a", q.pale));
  const r = q.pale > 0.5 ? 2 : 3;
  const base = burnt ? "#5a3a2b" : dull ? "#b0763c" : mix(seed > 0.5 ? "#e8812f" : "#8a4fb0", "#c9b59a", q.pale * 0.7);
  disc(c, x, y - 3, r + 1, base, 0.8);
  px(c, x - 2, y - 5, 1, 4, mix(base, "#ffffff", 0.3));
  px(c, x + 1, y - 5, 1, 4, mix(base, "#2b1b2e", 0.3));
  px(c, x, y - r - 4, 1, 2, "#4d7a46");
}

/** How far round the field the alien has walked, 0 to 1. */
export const flattened = (visit: number) => ramp(visit, 0.36, 0.74);

function lodged(i: number, j: number, done: number): boolean {
  if (done <= 0) return false;
  const [di, dj] = [i - CIRCLE[0], j - CIRCLE[1]];
  const turn = (Math.atan2(dj, di) / (2 * Math.PI) + 1) % 1;
  return Math.hypot(di, dj) < CIRCLE_R && turn <= done;
}

/** Corn pressed flat, in rings laid alternate ways. */
function cropCircle(c: Ctx, done: number) {
  const [cx, cy] = iso(...CIRCLE);
  const reach = CIRCLE_R * HW * 1.42;
  for (let y = Math.round(cy - reach / 2); y <= cy + reach / 2; y++) {
    for (let x = Math.round(cx - reach); x <= cx + reach; x++) {
      const [a, b] = [(x - CX) / HW, (y - TOP) / HH];
      const [i, j] = [(a + b) / 2, (b - a) / 2];
      if (!lodged(i, j, done)) continue;
      const [di, dj] = [i - CIRCLE[0], j - CIRCLE[1]];
      const d = Math.hypot(di, dj);
      const turn = Math.atan2(dj, di);
      const ring = Math.floor(d / 0.55);
      const lay = Math.floor((turn * (3 + ring) * 2 + d * 3) * (ring % 2 ? 1 : -1)) % 2;
      const satellites = [0, 1, 2].some((n) => Math.hypot(di - 1.75 * Math.cos(n * 2.094), dj - 1.75 * Math.sin(n * 2.094)) < 0.42);
      const col = satellites || ring === 0 ? "#6f472b" : ring % 2 ? (lay ? "#efd98a" : "#dcc26c") : lay ? "#b3984a" : "#a28840";
      px(c, x, y, 1, 1, col);
    }
  }
}

function barn(c: Ctx) {
  const [a, b, d, e] = [iso(0.6, 3.4), iso(3.2, 3.4), iso(3.2, 1.2), iso(0.6, 1.2)];
  const wall = 17;
  poly(c, [a, b, up(b, wall), up(a, wall)], "#b5433a");
  poly(c, [b, d, up(d, wall), up(b, wall)], "#8f332f");
  for (let n = 1; n < 7; n++) px(c, a[0] + n * 4.6, a[1] - wall + n * 2.2 + 2, 1, wall - 2, "#9c3832");
  const ridge = (p: Pt, r: Pt): Pt => [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2 - wall - 13];
  const [r1, r2] = [ridge(a, e), ridge(b, d)];
  poly(c, [up(b, wall), up(d, wall), r2], "#8f332f");
  poly(c, [up(a, wall - 2), up(b, wall - 2), r2, r1], "#6d5a75");
  poly(c, [up(a, wall - 2), up(b, wall - 2), up(b, wall), up(a, wall)], "#f2efe6");
  const m: Pt = [(b[0] + d[0]) / 2, (b[1] + d[1]) / 2];
  poly(c, [[m[0] - 5, m[1] + 2], [m[0] + 5, m[1] - 3], [m[0] + 5, m[1] - 14], [m[0] - 5, m[1] - 9]], "#f2efe6");
  poly(c, [[m[0] - 4, m[1] + 1], [m[0] + 4, m[1] - 3], [m[0] + 4, m[1] - 12], [m[0] - 4, m[1] - 8]], "#5b2323");
}

const TOWER_H = 34;
function tower(c: Ctx, q: Conditions, f: Frame) {
  const [x, y] = iso(...SPOTS.tower);
  shadow(c, x, y, 9);
  for (let n = 0; n < TOWER_H; n++) {
    const spread = 8 - (n / TOWER_H) * 4;
    px(c, x - spread, y - n, 2, 1, "#6b4428");
    px(c, x + spread - 1, y - n, 2, 1, "#54331f");
    if (n % 11 < 1) px(c, x - spread, y - n, Math.round(spread * 2), 1, "#8a5c38");
  }
  px(c, x - 8, y - TOWER_H - 2, 17, 3, "#8a5c38");
  px(c, x - 8, y - TOWER_H + 1, 17, 1, "#54331f");
  sprite(c, "owl", x, y - TOWER_H - 2);
  const alarm = f.scene === "alien" ? f.visit > 0.2 : q.scorch > 0.4 || q.dry > 0.5 || q.rain > 0.5;
  if (alarm) {
    const on = Math.floor(f.t * 3) % 2 === 0;
    px(c, x + 8, y - TOWER_H - 13, 1, 11, "#54331f");
    px(c, x + 9, y - TOWER_H - 13, 6, 4, on ? "#ff5a47" : "#b5433a");
    px(c, x + 9, y - TOWER_H - 12 + (on ? 0 : 1), 6, 1, "#ffd766");
  }
}

function bench(c: Ctx) {
  const [x, y] = iso(1.7, 9.3);
  px(c, x - 9, y - 6, 1, 7, "#54331f");
  px(c, x + 8, y - 6, 1, 7, "#54331f");
  px(c, x - 10, y - 8, 20, 3, "#8a5c38");
  px(c, x - 7, y - 12, 3, 4, "#69d2d8");
  px(c, x - 6, y - 14, 1, 2, "#c9c6d4");
  px(c, x - 1, y - 11, 2, 3, "#ffd766");
  px(c, x + 3, y - 14, 6, 6, "#3e5a8a");
  px(c, x + 4, y - 13, 4, 1, "#c9e6f2");
  px(c, x + 4, y - 11, 3, 1, "#c9e6f2");
}

/** The shade cloth over the pumpkins: the Seedkeeper's filter. */
function canopy(c: Ctx, q: Conditions) {
  const lift = 25;
  const [a, b, d, e] = [iso(5, 4), iso(11, 4), iso(11, 1), iso(5, 1)];
  const post = "#6b4428";
  [a, b, d, e].forEach((p) => px(c, p[0], p[1] - lift, 1, lift, post));
  const strips = 12;
  for (let n = 0; n < strips; n++) {
    const [u, v] = [n / strips, (n + 1) / strips];
    if (q.scorch > 0.2 && noise(n, 7) < q.scorch * 0.85) continue; // burnt through
    const at = (k: number, p: Pt, r: Pt): Pt => [p[0] + (r[0] - p[0]) * k, p[1] + (r[1] - p[1]) * k - lift];
    c.globalAlpha = n % 2 ? 0.34 : 0.62;
    poly(c, [at(u, a, b), at(v, a, b), at(v, e, d), at(u, e, d)], mix("#f2efe6", "#7a4a2c", q.scorch));
  }
  c.globalAlpha = 1;
}

function smoke(c: Ctx, q: Conditions, t: number) {
  if (q.scorch < 0.35) return;
  for (let n = 0; n < 22 * q.scorch; n++) {
    const [x, y] = iso(5 + noise(n, 3) * 6, 1.4 + noise(n, 4) * 9.4);
    const flick = Math.floor(t * 6 + n) % 2;
    px(c, x - 1, y - 9 - flick, 3, 4 + flick, "#ff8a2a");
    px(c, x, y - 8, 1, 3, "#ffe27a");
    const rise = (t * 9 + n * 7) % 34;
    c.globalAlpha = 0.5 * (1 - rise / 34);
    disc(c, x + Math.sin(t + n) * 2, y - 14 - rise, 2 + rise / 12, "#5a4a52");
    c.globalAlpha = 1;
  }
}

/** The rain is bugs, so it falls as bugs. */
function rain(c: Ctx, q: Conditions, t: number) {
  if (q.rain <= 0) return;
  c.globalAlpha = 0.55;
  for (let n = 0; n < 150 * q.rain; n++) {
    const y = (noise(n, 5) * H + t * 130) % H;
    px(c, (noise(n, 6) * (W + 60) - y * 0.15 + W) % W, y, 1, 5, "#a9d4ec");
  }
  c.globalAlpha = 1;
  for (let n = 0; n < 4 + 44 * q.rain; n++) {
    const y = (noise(n, 8) * H + t * (34 + 20 * noise(n, 2))) % H;
    const x = 20 + noise(n, 9) * (W - 40) + Math.sin(t * 2 + n) * 2;
    const legs = Math.floor(t * 6 + n) % 2;
    px(c, x - 1, y, 4, 3, "#3b1f2b");
    px(c, x, y, 2, 2, n % 3 ? "#d8573f" : "#f0b13a");
    px(c, x - 2, y + legs, 1, 1, "#3b1f2b");
    px(c, x + 3, y + 1 - legs, 1, 1, "#3b1f2b");
  }
}

function water(c: Ctx, q: Conditions, t: number) {
  if (q.flood <= 0) return;
  const lift = FLOOD * q.flood;
  c.globalAlpha = 0.68 * q.flood;
  poly(c, [up(iso(0, 0), lift), up(iso(N, 0), lift), up(iso(N, N), lift), up(iso(0, N), lift)], "#3d7f9f");
  // the two sides of the water that face the reader
  const [L, B, R] = [iso(0, N), iso(N, N), iso(N, 0)];
  poly(c, [up(L, lift), up(B, lift), B, L], "#2f6785");
  poly(c, [up(B, lift), up(R, lift), R, B], "#275a77");
  c.globalAlpha = q.flood;
  for (let n = 0; n < 60; n++) {
    const p = iso(noise(n, 11) * N, noise(n, 12) * N);
    px(c, p[0] + Math.sin(t * 1.5 + n) * 3, p[1] - lift, 5, 1, "#8fcbdc");
  }
  c.globalAlpha = 1;
}

function saucer(c: Ctx, f: Frame, sun: { x: number; y: number }) {
  const v = f.visit;
  if (v <= 0.01 || v >= 0.99) return;
  const [hx, hy] = iso(...CIRCLE);
  const home: Pt = [hx, hy - HOVER];
  const near = v < 0.5 ? ramp(v, 0, 0.24) : 1 - ramp(v, 0.86, 1);
  const e = near * near * (3 - 2 * near);
  const x = sun.x + (home[0] - sun.x) * e;
  const y = sun.y + (home[1] - sun.y) * e + Math.sin(f.t * 2.4) * 1.5;
  const beam = v > 0.26 && v < 0.85;
  if (beam) {
    c.globalAlpha = 0.24 + 0.05 * Math.sin(f.t * 9);
    poly(c, [[x - 6, y + 4], [x + 6, y + 4], [hx + 26, hy + 2], [hx - 26, hy + 2]], "#c9ff9a");
    c.globalAlpha = 1;
  }
  const s = 0.45 + 0.55 * e;
  disc(c, x, y - 4 * s, 9 * s, "#a9ecef", 0.9);
  disc(c, x - 3 * s, y - 7 * s, 3 * s, "#e9ffff", 0.8);
  disc(c, x, y + 1, 21 * s, "#5d5872", 0.3);
  disc(c, x, y - 1, 21 * s, "#b9b4cc", 0.26);
  for (let n = -2; n <= 2; n++) px(c, x + n * 7 * s, y + 1, 2, 2, (Math.floor(f.t * 5) + n + 10) % 3 ? "#ffd766" : "#ff7a5a");
}

/** Where the alien stands: down the beam, once round the circle, back up. */
function alienAt(v: number): Pt | null {
  if (v < 0.28 || v > 0.85) return null;
  const [cx, cy] = iso(...CIRCLE);
  const start = iso(CIRCLE[0] + CIRCLE_R * 0.72, CIRCLE[1]);
  if (v < 0.36) return [cx + (start[0] - cx) * ramp(v, 0.28, 0.36), cy - HOVER + 8 + (start[1] - cy + HOVER - 8) * ramp(v, 0.28, 0.36)];
  if (v > 0.76) return [start[0] + (cx - start[0]) * ramp(v, 0.76, 0.84), start[1] - (start[1] - cy + HOVER - 8) * ramp(v, 0.76, 0.84)];
  const a = flattened(v) * Math.PI * 2;
  return iso(CIRCLE[0] + Math.cos(a) * CIRCLE_R * 0.72, CIRCLE[1] + Math.sin(a) * CIRCLE_R * 0.72);
}

function bubble(c: Ctx, x: number, y: number, mark: "!" | "?") {
  px(c, x - 4, y - 10, 9, 9, "#2b1b2e");
  px(c, x - 3, y - 9, 7, 7, "#fff6e6");
  px(c, x, y - 1, 1, 2, "#2b1b2e");
  if (mark === "!") { px(c, x, y - 8, 1, 3, "#b5433a"); px(c, x, y - 4, 1, 1, "#b5433a"); }
  else { px(c, x - 1, y - 8, 3, 1, "#6d3fa0"); px(c, x + 1, y - 7, 1, 1, "#6d3fa0"); px(c, x, y - 6, 1, 1, "#6d3fa0"); px(c, x, y - 4, 1, 1, "#6d3fa0"); }
}

function beetleAt(n: number, t: number, still: boolean): { p: Pt; flip: boolean } {
  const lane = [[5, 2.05], [5, 3.05], [5, 11.35]][n] as Pt;
  const phase = still ? 0.35 + n * 0.2 : (t * 0.07 + n * 0.37) % 2;
  const back = phase > 1;
  return { p: iso(lane[0] + (back ? 2 - phase : phase) * 5.6, lane[1]), flip: back };
}

export function drawFarm(c: Ctx, f: Frame) {
  const q = conditions(f);
  c.imageSmoothingEnabled = false;
  c.globalAlpha = 1;
  sky(c, q, f);
  sunDisc(c, q, f.t);
  ground(c, q, f);

  const done = f.scene === "alien" ? flattened(f.visit) : 0;
  if (done > 0) cropCircle(c, done);
  water(c, q, f.t);
  barn(c);
  tower(c, q, f);
  bench(c);

  // everything that stands on the ground, back to front
  const things: { y: number; draw: () => void }[] = [];
  const stand = (p: Pt, draw: () => void) => things.push({ y: p[1], draw });
  for (let i = CORN.i0; i < CORN.i1; i += 0.5) {
    for (let j = CORN.j0; j < CORN.j1; j += 0.5) {
      const [a, b] = [i + 0.25, j + 0.25];
      if (lodged(a, b, done)) continue;
      const p = iso(a, b);
      stand(p, () => corn(c, p[0], p[1], q, noise(i, j), f.t));
    }
  }
  for (let i = PUMPKINS.i0; i < PUMPKINS.i1; i++) {
    for (let j = PUMPKINS.j0; j < PUMPKINS.j1; j++) {
      const p = iso(i + 0.5, j + 0.5);
      stand(p, () => pumpkin(c, p[0], p[1] + 2, q, noise(i, j)));
    }
  }
  const stalled = q.scorch > 0.6 || q.flood > 0.5 || (f.scene === "alien" && f.visit > 0.2);
  for (let n = 0; n < 3; n++) {
    const { p, flip } = beetleAt(n, f.t, stalled);
    stand(p, () => { shadow(c, p[0], p[1]); sprite(c, "beetle", p[0], p[1], flip); });
  }
  const worried = q.scorch > 0.4 || q.rain > 0.6;
  const puzzled = (f.scene === "alien" && f.visit > 0.3) || q.pale > 0.5 || q.dry > 0.5;
  (["seedkeeper", "scientist", "steward", "steward2"] as const).forEach((who, n) => {
    const p = iso(...SPOTS[who]);
    const hop = worried && Math.floor(f.t * 4 + n) % 2 ? 1 : 0;
    stand(p, () => {
      shadow(c, p[0], p[1]);
      sprite(c, who, p[0], p[1] - hop, who === "steward2");
      if (worried || puzzled) bubble(c, p[0], p[1] - 14, worried ? "!" : "?");
    });
  });
  const visitor = f.scene === "alien" ? alienAt(f.visit) : null;
  if (visitor) stand([visitor[0], visitor[1] + 2], () => sprite(c, "alien", visitor[0], visitor[1]));
  things.sort((a, b) => a.y - b.y).forEach((o) => {
    if (!q.flood) return o.draw();
    // in a flood, what stands in the water shows only above it
    c.save();
    c.beginPath();
    c.rect(0, 0, W, Math.round(o.y - FLOOD * q.flood));
    c.clip();
    o.draw();
    c.restore();
  });

  canopy(c, q);
  beams(c, q);
  smoke(c, q, f.t);
  if (f.scene === "alien") saucer(c, f, sunAt(q.sun));
  rain(c, q, f.t);
  if (f.point) pointAt(c, f, q);
}

function pointAt(c: Ctx, f: Frame, q: Conditions) {
  const spots: Pt[] = {
    sun: [[sunAt(q.sun).x, sunAt(q.sun).y + sunAt(q.sun).r + 16]] as Pt[],
    seedkeeper: [up(iso(...SPOTS.seedkeeper), 15)],
    scientist: [up(iso(...SPOTS.scientist), 15)],
    stewards: [up(iso(...SPOTS.steward), 14), up(iso(...SPOTS.steward2), 14)],
    farmers: [0, 1, 2].map((n) => up(beetleAt(n, f.t, q.scorch > 0.6 || q.flood > 0.5 || (f.scene === "alien" && f.visit > 0.2)).p, 8)),
    weatherkeeper: [up(iso(...SPOTS.tower), TOWER_H + 14)],
  }[f.point!];
  const bob = Math.round(Math.sin(f.t * 5) * 1.5);
  for (const [x, y] of spots) {
    const flip = f.point === "sun"; // the Sun is above, so its arrow points up
    for (let n = 0; n < 6; n++) {
      const yy = flip ? y - 12 + n + bob : y - 2 - n - bob;
      px(c, x - n - 1, yy, n * 2 + 3, 1, "#2b1b2e");
      if (n) px(c, x - n, yy, n * 2 + 1, 1, "#ffd766");
    }
  }
}
