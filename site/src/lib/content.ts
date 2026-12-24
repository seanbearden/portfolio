import { getCollection, type CollectionEntry } from "astro:content";
import homeJson from "../../../content/home.json";
import imageSizes from "../../../content/image-sizes.json";
import publicationsJson from "../../../content/publications.json";

export interface Experience { company: string; role: string; period: string; highlights: string[] }
export interface Education { degree: string; school: string; year: string }
// url is left out when the article is gone and no archived copy exists.
export interface PressItem { title: string; source: string; date: string; url?: string }
export interface Publication { title: string; journal: string; year: string; link: string; preprint?: string; type?: string }
export interface HomeData {
  hero: { name: string; headline: string; email: string; illustration?: string; illustrationAlt?: string };
  social: Record<string, string>;
  experience: Experience[];
  education: Education[];
  awards: string[];
  skills: Record<string, string[]>;
  about: string;
  bio: string[];
  interests: string[];
  press: PressItem[];
}

export const home = homeJson as HomeData;
export const publications = publicationsJson as Publication[];

const ASSETS_BASE: string =
  import.meta.env.PUBLIC_ASSETS_BASE_URL ?? "https://storage.googleapis.com/seanbearden-assets";

/** Images: absolute URLs and site paths pass through; bare names live in the GCS bucket. */
export function assetUrl(filename: string | undefined, base = ASSETS_BASE): string {
  if (!filename) return "";
  if (filename.startsWith("http") || filename.startsWith("/")) return filename;
  return `${base}/images/${filename}`;
}

/**
 * Pixel size of an image in the bucket, from content/image-sizes.json, so a page reserves its
 * space before it loads and never stretches it past its own size. Unknown images get no size.
 */
export function imageSize(filename: string | undefined): { width: number; height: number } | undefined {
  const s = filename ? (imageSizes as Record<string, number[]>)[filename] : undefined;
  return s && { width: s[0], height: s[1] };
}

export function pdfUrl(filename: string, base = ASSETS_BASE): string {
  return `${base}/pdfs/${filename}`;
}

const YT = [/youtu\.be\/([\w-]{11})/, /youtube\.com\/watch\?v=([\w-]{11})/, /youtube\.com\/embed\/([\w-]{11})/];

export function extractYouTubeId(url: string | undefined): string | null {
  if (!url) return null;
  for (const re of YT) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}

export function youtubeThumbnail(id: string): string {
  return `https://img.youtube.com/vi/${id}/maxresdefault.jpg`;
}

/** The public path of a page: "/about" for "/about.html", "/" for the home page (built as "/index.html"). */
export function routePath(pathname: string): string {
  return pathname.replace(/\.html$/, "").replace(/\/index$/, "/").replace(/(.)\/$/, "$1") || "/";
}

/** Plain-text summary of a Markdown body, for excerpts and meta descriptions. */
export function summarize(markdown: string, max = 160): string {
  const text = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#*_>`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 3).trimEnd()}...` : text;
}

export function formatDate(d: Date, month: "long" | "short" = "long"): string {
  return d.toLocaleDateString("en-US", { year: "numeric", month, day: "numeric", timeZone: "UTC" });
}

export async function blogPosts(): Promise<CollectionEntry<"blog">[]> {
  const posts = await getCollection("blog");
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export async function projects(): Promise<CollectionEntry<"portfolio">[]> {
  const all = await getCollection("portfolio");
  return all.sort((a, b) => a.data.order - b.data.order);
}

export function projectImage(p: CollectionEntry<"portfolio">): string | null {
  if (p.data.image) return assetUrl(p.data.image);
  const yt = extractYouTubeId(p.data.link);
  return yt ? youtubeThumbnail(yt) : null;
}

/**
 * The resume, built from home.json by scripts/resume/build_resume.mjs into
 * public/resume/. Rebuild it whenever home.json's experience changes.
 */
export const RESUME_URL = "/resume/Sean_Bearden_Resume.pdf";
