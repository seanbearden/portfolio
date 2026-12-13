import { describe, expect, it } from "vitest";
import { CHAPTERS, CUES, TRANSCRIPT, clock, parseSrt, transcriptByChapter } from "./film";

describe("pool stroke film data", () => {
  it("parses every subtitle cue in order", () => {
    expect(CUES.length).toBe(156);
    expect(CUES[0]).toEqual({ start: 5.05, text: "This is your stroke, measured." });
    for (let i = 1; i < CUES.length; i++) expect(CUES[i].start).toBeGreaterThan(CUES[i - 1].start);
  });

  it("joins multi-line cues and rejects malformed blocks", () => {
    expect(parseSrt("1\n00:00:01,000 --> 00:00:02,000\nA hundred\nand eighty.")).toEqual([{ start: 1, text: "A hundred and eighty." }]);
    expect(() => parseSrt("1\nnot a time\ntext")).toThrow();
  });

  it("puts every cue in exactly one chapter, none empty", () => {
    expect(TRANSCRIPT.map((t) => t.chapter.title)).toEqual(CHAPTERS.map((c) => c.title));
    for (const t of TRANSCRIPT) expect(t.text.length).toBeGreaterThan(50);
    const words = (s: string) => s.split(" ").length;
    expect(TRANSCRIPT.reduce((n, t) => n + words(t.text), 0)).toBe(words(CUES.map((c) => c.text).join(" ").replace(/\s+/g, " ")));
  });

  it("chapter boundaries fall on the film's own section openers", () => {
    const opener = (i: number) => transcriptByChapter(CUES)[i].text.slice(0, 40);
    expect(opener(1)).toMatch(/^First, what you do correctly/);
    expect(opener(2)).toMatch(/^Now what to improve/);
    expect(opener(3)).toMatch(/^Two days later, the camera/);
    expect(opener(4)).toMatch(/^One cue for each spot/);
  });

  it("formats clock times", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(523)).toBe("8:43");
  });
});
