import { describe, expect, it } from "vitest";
import { conditions, drawFarm, flattened, H, mix, W, type Frame } from "./draw";
import { MOMENT_IDS, MOMENTS, ROLES, describeMoment, momentOf, stateFor, sunMoment } from "./moments";

const frame = (f: Partial<Frame>): Frame => ({ scene: "sun", sun: 0.5, weather: 1, visit: 0, t: 1, ...f });

/** A canvas context that only records where it was asked to paint. */
function recorder() {
  const rects: { x: number; y: number; w: number; h: number; color: string }[] = [];
  const ctx = {
    fillStyle: "", globalAlpha: 1, imageSmoothingEnabled: true,
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    fillRect(x: number, y: number, w: number, h: number) { rects.push({ x, y, w, h, color: String(ctx.fillStyle) }); },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rects };
}

describe("F31 the farm", () => {
  it("goes from pale to healthy to scorched as the Sun comes closer", () => {
    expect([0, 29, 30, 50, 70, 71, 100].map(sunMoment)).toEqual(["sun-far", "sun-far", "sun-right", "sun-right", "sun-right", "sun-close", "sun-close"]);
  });

  it("shows the picture the words describe at every slider position", () => {
    for (let sun = 0; sun <= 100; sun++) {
      const q = conditions(frame({ sun: sun / 100 }));
      expect(q.pale > 0 && q.scorch > 0).toBe(false);
      if (sunMoment(sun) === "sun-close") expect(q.scorch).toBeGreaterThan(0.2);
      if (sun === 50) expect([q.pale, q.scorch]).toEqual([0, 0]);
    }
  });

  it("keeps Sean's two analogies in his terms", () => {
    expect(MOMENTS["sun-close"].farm).toMatch(/scorches the farm/);
    // Framework 5.7: closeness is agreed work changing before it is done, not contact with the team.
    expect(MOMENTS["sun-close"].team).toMatch(/Agreed work keeps changing .* the team slows down/);
    expect(MOMENTS.alien.farm).toMatch(/comes down from the Sun .* crop circle/);
    expect(MOMENTS.alien.team).toMatch(/I didn't build this, and it makes no sense to me/);
  });

  it("can put every moment on screen", () => {
    for (const id of MOMENT_IDS) {
      expect(momentOf(stateFor(id)).id).toBe(id);
      expect(describeMoment(id)).toContain(MOMENTS[id].title);
    }
    expect(() => describeMoment("tornado" as never)).toThrow();
  });

  it("names the six roles", () => {
    expect(ROLES.map((r) => r.id)).toEqual(["sun", "seedkeeper", "scientist", "stewards", "farmers", "weatherkeeper"]);
  });

  it("finishes the crop circle before the alien leaves", () => {
    expect(flattened(0.3)).toBe(0);
    expect(flattened(0.755)).toBe(1);
    expect(flattened(1)).toBe(1);
  });

  it("draws every moment, and every role's arrow, with valid colors", () => {
    for (const id of MOMENT_IDS) {
      const s = stateFor(id);
      for (const r of ROLES) {
        const { ctx, rects } = recorder();
        drawFarm(ctx, frame({ scene: s.scene, sun: s.sun / 100, weather: s.weather, visit: 0.755, point: r.id }));
        expect(rects.length).toBeGreaterThan(1000);
        // one assertion per frame: a frame is thousands of rectangles, and an expect() each is slow
        const bad = rects.filter((q) => !Number.isFinite(q.x + q.y + q.w + q.h) || !/^(#[0-9a-f]{6}|rgba\([\d.,]+\))$/.test(q.color));
        expect(bad).toEqual([]);
        expect(ctx.globalAlpha).toBe(1);
      }
    }
    expect([W, H]).toEqual([368, 236]);
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
});
