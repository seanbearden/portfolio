/** Splits "$10,000" / "50%" / "125" into prefix, integer and suffix for the counter. */
export function parseFigure(value: string): { prefix: string; n: number; suffix: string; grouped: boolean } {
  const m = value.match(/^(\$?)(\d[\d,]*)(%?)$/);
  if (!m) throw new Error(`F2 can only count whole numbers, got "${value}"`);
  return { prefix: m[1], n: Number(m[2].replace(/,/g, "")), suffix: m[3], grouped: m[2].includes(",") };
}
