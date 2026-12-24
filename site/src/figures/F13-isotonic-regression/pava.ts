/** Pool-adjacent-violators for a non-increasing fit, recorded one merge at a time. */
export interface Block { start: number; end: number; mean: number } // indices inclusive

export interface Step {
  blocks: Block[];
  /** Index in `blocks` of the block just formed; null at the start. */
  merged: number | null;
  /** Index of the first block in the next pair out of order (it and the one after it); null when done. */
  next: number | null;
}

const firstViolation = (blocks: Block[]): number | null => {
  for (let i = 0; i + 1 < blocks.length; i++) if (blocks[i + 1].mean > blocks[i].mean) return i;
  return null;
};

export function pavaSteps(values: number[]): Step[] {
  let blocks: Block[] = values.map((v, i) => ({ start: i, end: i, mean: v }));
  const steps: Step[] = [{ blocks, merged: null, next: firstViolation(blocks) }];
  for (let at = steps[0].next; at !== null; at = steps[steps.length - 1].next) {
    const a = blocks[at], b = blocks[at + 1];
    const na = a.end - a.start + 1, nb = b.end - b.start + 1;
    const pooled: Block = { start: a.start, end: b.end, mean: (a.mean * na + b.mean * nb) / (na + nb) };
    blocks = [...blocks.slice(0, at), pooled, ...blocks.slice(at + 2)];
    steps.push({ blocks, merged: at, next: firstViolation(blocks) });
  }
  return steps;
}

/** Fitted value at every index. */
export const fitted = (blocks: Block[]): number[] => blocks.flatMap((b) => Array<number>(b.end - b.start + 1).fill(b.mean));

export interface Car { miles: number; price: number }

export const money = (thousands: number) => `$${(thousands * 1000).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

export function describeStep(steps: Step[], k: number, cars: Car[]): string {
  const s = steps[k];
  const n = s.blocks.length;
  const span = (b: Block) => (b.start === b.end ? `${cars[b.start].miles}k miles` : `${cars[b.start].miles}k to ${cars[b.end].miles}k miles`);
  const did = s.merged === null
    ? `Start: ${n} cars, each its own block.`
    : `Merge ${k} of ${steps.length - 1}: the cars at ${span(s.blocks[s.merged])} now share one price, ${money(s.blocks[s.merged].mean)}.`;
  const then = s.next === null
    ? `No pair is out of order, so the ${n} blocks left are the least-squares fit that never rises with mileage.`
    : `Next: the block at ${span(s.blocks[s.next + 1])} is priced above the one before it.`;
  return `${did} ${then}`;
}
