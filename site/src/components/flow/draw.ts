import type { Dot, Frame } from "./frame";
import { edgeCurve, type Layout } from "./layout";
import type { FlowColors, Schedule, Tone } from "./types";

export interface DrawState {
  pinned: number | null;
  spotlight: string | null;
  /** Wall-clock ms, for the spotlight pulse only (independent of the figure clock). */
  now: number;
}

const toneColor = (c: FlowColors, tone: Tone | undefined) =>
  tone === "accent" ? c.accent : tone === "hot" ? c.hot : tone === "ok" ? c.ok : c.mute;

/** Paints one frame. The canvas carries shapes only; every word lives in HTML. */
export function draw(ctx: CanvasRenderingContext2D, sched: Schedule, layout: Layout, frame: Frame, colors: FlowColors, state: DrawState): void {
  const { spec } = sched;
  ctx.clearRect(0, 0, layout.width, layout.height);
  ctx.lineCap = "round";

  // Edges: main track thick and quiet, rework dashed in the guardrail color, exits thin.
  for (const e of spec.edges) {
    const { a, c, b } = edgeCurve(e, layout);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(c.x, c.y, b.x, b.y);
    if (e.kind === "rework") {
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = colors.hot;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = e.width ?? 2;
    } else if (e.kind === "exit") {
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = colors.mute;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = e.width ?? 2;
    } else {
      ctx.setLineDash([]);
      ctx.strokeStyle = colors.line;
      ctx.globalAlpha = 1;
      ctx.lineWidth = e.width ?? (layout.vertical ? 8 : 10);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Nodes.
  const r = layout.nodeRadius;
  for (const n of spec.nodes) {
    const p = layout.pos.get(n.id)!;
    if (state.spotlight === n.id) {
      const k = (state.now / 700) % 1;
      ctx.strokeStyle = colors.accent;
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 2 + k * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = colors.surface;
    ctx.strokeStyle = toneColor(colors, n.tone);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, n.sink ? r * 0.8 : r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 2;
    if (n.icon === "lock") {
      ctx.fillStyle = colors.accent;
      ctx.strokeStyle = colors.accent;
      ctx.fillRect(p.x - 6, p.y - 2, 12, 9);
      ctx.beginPath();
      ctx.arc(p.x, p.y - 3, 4, Math.PI, 0);
      ctx.stroke();
    } else if (n.icon === "shield") {
      ctx.strokeStyle = colors.hot;
      ctx.beginPath();
      ctx.moveTo(p.x - 7, p.y - 7);
      ctx.lineTo(p.x + 7, p.y - 7);
      ctx.lineTo(p.x + 7, p.y);
      ctx.quadraticCurveTo(p.x, p.y + 9, p.x - 7, p.y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Items. State is told by shape as well as color: circle in flight, square shipped, hollow square closed.
  let pinnedDot: Dot | null = null;
  for (const d of frame.dots) {
    if (d.index === state.pinned) pinnedDot = d;
    if (d.state === "rework" && (d.reworkAge ?? 1e9) < 600) {
      ctx.fillStyle = colors.hot;
      ctx.globalAlpha = 0.25 * (1 - (d.reworkAge ?? 0) / 600);
      ctx.beginPath();
      ctx.arc(d.x, d.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    switch (d.state) {
      case "done": {
        const s = (layout.pile.values().next().value?.cell ?? 7) - 2;
        ctx.fillStyle = colors.ok;
        ctx.fillRect(d.x - s / 2, d.y - s / 2, s, s);
        break;
      }
      case "dropped": {
        const s = (layout.pile.values().next().value?.cell ?? 7) - 3;
        ctx.strokeStyle = colors.mute;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(d.x - s / 2, d.y - s / 2, s, s);
        break;
      }
      default: {
        ctx.fillStyle = d.state === "rework" ? colors.hot : colors.accent;
        ctx.beginPath();
        ctx.arc(d.x, d.y, layout.vertical ? 4.5 : 5, 0, Math.PI * 2);
        ctx.fill();
        if (d.item.flagged && d.state !== "rework") {
          ctx.strokeStyle = colors.hot;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(d.x, d.y, 7.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }
  if (pinnedDot) {
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pinnedDot.x, pinnedDot.y, 10, 0, Math.PI * 2);
    ctx.stroke();
  }
}
