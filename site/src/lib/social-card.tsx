// The 1200x630 preview cards for links shared on LinkedIn, X, Slack or iMessage,
// drawn at build time by the endpoints under src/pages/og/. satori lays the card
// out and turns its text into paths, so sharp needs no system fonts (the Docker
// build image has none).
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ReactNode } from "react";
import satori from "satori";
import sharp, { type Sharp } from "sharp";
import { home } from "./content";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const NAME = "Sean Bearden, Ph.D.";

// The dark theme's tokens (src/styles/global.css), on a stronger purple: at thumbnail
// size the page background reads as black.
const COLOR = {
  background: "oklch(0.23 0.075 300)",
  foreground: "oklch(0.96 0.01 300)",
  muted: "oklch(0.76 0.03 300)",
  gold: "oklch(0.84 0.15 85)",
};

// The build always runs from site/ (astro.config.mjs reads ../content the same way).
const fromSite = (p: string) => readFile(path.join(process.cwd(), p));
const font = (family: string, weight: number) =>
  fromSite(`node_modules/@fontsource/${family}/files/${family}-latin-${weight}-normal.woff2`);

async function loadAssets() {
  const [heading, body, photo] = await Promise.all([
    font("fraunces", 600),
    font("geist", 400),
    fromSite("public/images/sean_hero.webp"),
  ]);
  const dataUri = async (img: Sharp) => `data:image/jpeg;base64,${(await img.jpeg({ quality: 90 }).toBuffer()).toString("base64")}`;
  return {
    fonts: [
      { name: "Fraunces", data: heading, weight: 600 as const, style: "normal" as const },
      { name: "Geist", data: body, weight: 400 as const, style: "normal" as const },
    ],
    photo: await dataUri(sharp(photo)),
    // The face, for the small round portrait.
    portrait: await dataUri(sharp(photo).extract({ left: 204, top: 70, width: 400, height: 400 }).resize(152)),
  };
}
let assets: ReturnType<typeof loadAssets> | undefined;
const getAssets = () => (assets ??= loadAssets());

/** Long titles get smaller type, so each stays within three lines. */
export function titleSize(title: string): number {
  if (title.length <= 30) return 92;
  if (title.length <= 60) return 74;
  if (title.length <= 90) return 62;
  return 54;
}

async function toPng(card: ReactNode): Promise<Uint8Array<ArrayBuffer>> {
  const { fonts } = await getAssets();
  const svg = await satori(card, {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    fonts,
    // Without this, a character the Latin fonts lack would ship as an empty box.
    loadAdditionalAsset: async (_code, segment) => {
      throw new Error(`social card: the card fonts have no glyph for "${segment}"`);
    },
    // Fail the build rather than ship a card with its text cut off.
    onNodeDetected: ({ left, top, width, height, textContent }) => {
      if (left < 0 || top < 0 || left + width > CARD_WIDTH + 1 || top + height > CARD_HEIGHT + 1) {
        throw new Error(`social card: content runs off the card${textContent ? `: "${textContent}"` : ""}`);
      }
    },
  });
  return new Uint8Array(await sharp(Buffer.from(svg)).png({ palette: true, quality: 90 }).toBuffer());
}

const frame = {
  width: "100%",
  height: "100%",
  display: "flex",
  boxSizing: "border-box",
  backgroundColor: COLOR.background,
  color: COLOR.foreground,
  fontFamily: "Geist",
} as const;

/** One post or project: what it is, its title, and who wrote it. */
export async function pageCard({ label, title, subtitle }: { label: string; title: string; subtitle?: string }) {
  const { portrait } = await getAssets();
  return toPng(
    <div style={{ ...frame, flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", borderLeft: `16px solid ${COLOR.gold}` }}>
      <div style={{ display: "flex", fontSize: 30, color: COLOR.gold }}>{label}</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Fraunces", fontWeight: 600, fontSize: titleSize(title), lineHeight: 1.12, letterSpacing: "-0.01em", textWrap: "balance" }}>
          {title}
        </div>
        {subtitle && <div style={{ display: "flex", marginTop: 24, fontSize: 36, color: COLOR.muted }}>{subtitle}</div>}
      </div>
      <div style={{ display: "flex", alignItems: "center", fontSize: 30 }}>
        <img src={portrait} width={76} height={76} style={{ borderRadius: 38, marginRight: 22 }} />
        <div style={{ display: "flex" }}>{NAME}</div>
        <div style={{ display: "flex", marginLeft: "auto", color: COLOR.muted }}>seanbearden.com</div>
      </div>
    </div>,
  );
}

/** Every page without a card of its own, the home page included. */
export async function defaultCard() {
  const { photo } = await getAssets();
  return toPng(
    <div style={frame}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", boxSizing: "border-box", width: 730, padding: "0 40px 0 72px", borderLeft: `16px solid ${COLOR.gold}` }}>
        <div style={{ display: "flex", fontFamily: "Fraunces", fontWeight: 600, fontSize: 78, lineHeight: 1.08, letterSpacing: "-0.01em" }}>{NAME}</div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 32, lineHeight: 1.35 }}>{home.hero.headline}</div>
        <div style={{ display: "flex", marginTop: 44, fontSize: 30, color: COLOR.gold }}>seanbearden.com</div>
      </div>
      <img src={photo} width={470} height={630} style={{ objectFit: "cover" }} />
    </div>,
  );
}

export const pngResponse = (png: Uint8Array<ArrayBuffer>) => new Response(png, { headers: { "Content-Type": "image/png" } });
