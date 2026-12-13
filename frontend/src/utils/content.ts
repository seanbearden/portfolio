import type { BlogPost, PortfolioProject, Publication, HomeData } from "@/types/content";
import type { EvalResult } from "@/types/evals";
import { parseFrontmatter } from "./parseFrontmatter.ts";


function getString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function getOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function getStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }
  return [];
}

const ASSETS_BASE = import.meta.env.VITE_ASSETS_BASE_URL ?? "";

export function assetUrl(filename: string): string {
  if (!filename) return "";
  if (filename.startsWith("http")) return filename;
  // Leading slash: an image served from the site itself (frontend/public/).
  if (filename.startsWith("/")) return filename;
  return `${ASSETS_BASE}/images/${filename}`;
}

/** Current resume PDF, built from content/home.json by scripts/resume/build_resume.mjs and served from frontend/public. */
export const RESUME_URL = "/resume/Sean_Bearden_Resume.pdf";

export function pdfUrl(filename: string): string {
  return `${ASSETS_BASE}/pdfs/${filename}`;
}

const YT_PATTERNS = [
  /youtu\.be\/([\w-]{11})/, // https://youtu.be/wvPlTin-Nto
  /youtube\.com\/watch\?v=([\w-]{11})/, // https://www.youtube.com/watch?v=wvPlTin-Nto
  /youtube\.com\/embed\/([\w-]{11})/, // https://www.youtube.com/embed/wvPlTin-Nto
];

export function extractYouTubeId(url: string | undefined): string | null {
  if (!url) return null;
  for (const re of YT_PATTERNS) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}

export function youtubeThumbnail(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
}

// --- Blog posts ---

const blogModules = import.meta.glob<string>("../../../content/blog/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
});

export function parseAndSortBlogPosts(modules: Record<string, string>): BlogPost[] {
  const posts: BlogPost[] = [];
  for (const [, raw] of Object.entries(modules)) {
    const { meta, body } = parseFrontmatter(raw);
    posts.push({
      title: getString(meta.title),
      date: getString(meta.date),
      slug: getString(meta.slug),
      oldUrl: getOptionalString(meta.oldUrl),
      categories: getStringArray(meta.categories),
      tags: getStringArray(meta.tags),
      image: getOptionalString(meta.image),
      body,
    });
  }

  posts.sort((a, b) => b.date.localeCompare(a.date));
  return posts;
}

let _blogPosts: BlogPost[] | null = null;

export function getBlogPosts(): BlogPost[] {
  if (_blogPosts) return _blogPosts;
  const posts = parseAndSortBlogPosts(blogModules);
  _blogPosts = posts;
  return posts;
}

export function getBlogPost(slug: string): BlogPost | undefined {
  return getBlogPosts().find((p) => p.slug === slug);
}

// --- Portfolio projects ---

const portfolioModules = import.meta.glob<string>("../../../content/portfolio/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
});

export function parseAndSortProjects(modules: Record<string, string>): PortfolioProject[] {
  const projects: PortfolioProject[] = [];
  for (const [, raw] of Object.entries(modules)) {
    const { meta, body } = parseFrontmatter(raw);
    projects.push({
      title: getString(meta.title),
      subtitle: getOptionalString(meta.subtitle),
      slug: getString(meta.slug),
      order: Number(meta.order) || 0,
      skills: getStringArray(meta.skills),
      link: getOptionalString(meta.link),
      cta: getOptionalString(meta.cta),
      image: getOptionalString(meta.image),
      body,
    });
  }

  projects.sort((a, b) => a.order - b.order);
  return projects;
}

let _projects: PortfolioProject[] | null = null;

export function getProjects(): PortfolioProject[] {
  if (_projects) return _projects;
  const projects = parseAndSortProjects(portfolioModules);
  _projects = projects;
  return projects;
}

// --- Publications ---

import publicationsJson from "../../../content/publications.json";

export function getPublications(): Publication[] {
  return publicationsJson as Publication[];
}

// --- Home data ---

import homeJson from "../../../content/home.json";

export function getHomeData(): HomeData {
  return homeJson as HomeData;
}

// --- Eval results ---

export function getEvalResultsUrl(): string {
  return `${ASSETS_BASE}/scores/latest.json`;
}

export function getEvalHistoryUrl(): string {
  return `${ASSETS_BASE}/scores/history.json`;
}

export async function fetchLatestEval(): Promise<EvalResult | null> {
  try {
    const res = await fetch(getEvalResultsUrl());
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.error("Failed to fetch latest eval:", e);
    return null;
  }
}

export async function fetchEvalHistory(): Promise<EvalResult[]> {
  try {
    const res = await fetch(getEvalHistoryUrl());
    if (!res.ok) return [];
    return await res.json();
  } catch (e) {
    console.error("Failed to fetch eval history:", e);
    return [];
  }
}
