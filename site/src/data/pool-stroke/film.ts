/**
 * The pool stroke film: listing facts, chapters and the transcript, parsed
 * at build time from the film's own subtitle file (subtitles.srt, copied
 * unchanged from the public cut). Source: Sean's YouTube listing, Dec 2026.
 */
import srt from "./subtitles.srt?raw";

export const FILM = {
  title: "Pool Stroke Analysis from Slow-Motion Phone Video: 180 Shots Measured",
  youtubeId: "iRpJBmJluD4",
  url: "https://www.youtube.com/watch?v=iRpJBmJluD4",
  repo: "https://github.com/seanbearden/billiards-ai-coach",
  duration: "9 min 23 s",
  sessions: [
    { date: "28 November 2026", what: "Dr. Dave's stroke procedure: 90 shots at 240 fps from four camera positions" },
    { date: "30 November 2026", what: "Stop and draw drills: 90 shots in 4K at 120 fps" },
  ],
} as const;

export interface Chapter {
  start: number; // seconds
  title: string;
}

export const CHAPTERS: Chapter[] = [
  { start: 0, title: "Introduction" },
  { start: 83, title: "What you do correctly" },
  { start: 199, title: "What to improve" },
  { start: 367, title: "Inside the drills" },
  { start: 523, title: "What to do next" },
];

export interface Cue {
  start: number; // seconds
  text: string;
}

const TIME = /^(\d\d):(\d\d):(\d\d)[,.](\d{3})\s*-->/;

/** Parses SRT into cues; joins a cue's lines with a space. Throws on a malformed block. */
export function parseSrt(src: string): Cue[] {
  return src
    .replace(/\r/g, "")
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n");
      const m = lines[1]?.match(TIME);
      if (!/^\d+$/.test(lines[0] ?? "") || !m) throw new Error(`Malformed SRT block: ${block.slice(0, 60)}`);
      const start = +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000;
      return { start, text: lines.slice(2).join(" ").trim() };
    });
}

/**
 * Groups cues into one block of prose per chapter. Subtitle cues split
 * sentences for timing ("Of Dr." / "Dave's ..."), so text is joined first.
 */
export function transcriptByChapter(cues: Cue[], chapters = CHAPTERS): { chapter: Chapter; text: string }[] {
  return chapters.map((chapter, i) => {
    const end = chapters[i + 1]?.start ?? Infinity;
    const text = cues
      .filter((c) => c.start >= chapter.start && c.start < end)
      .map((c) => c.text)
      .join(" ")
      .replace(/\s+/g, " ");
    return { chapter, text };
  });
}

export function clock(s: number): string {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

export const CUES = parseSrt(srt);
export const TRANSCRIPT = transcriptByChapter(CUES);
