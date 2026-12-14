const mer = (h: number) => (h % 24 < 12 ? 'a.m.' : 'p.m.');
const twelve = (h: number) => (h % 12 === 0 ? 12 : h % 12);

/** 0 → "12 a.m.", 13 → "1 p.m." */
export function hourLabel(h: number): string {
  return `${twelve(h)} ${mer(h)}`;
}

/** A window of `len` hours starting at `start`: "6–9 a.m.", "11 a.m.–2 p.m.", "10 p.m.–1 a.m." */
export function windowLabel(start: number, len = 3): string {
  const s = ((start % 24) + 24) % 24;
  const e = (s + len) % 24;
  if (mer(s) === mer(e) && e > s) return `${twelve(s)}–${twelve(e)} ${mer(e)}`;
  return `${hourLabel(s)}–${hourLabel(e)}`;
}

/** The start hour of the circular `len`-hour window with the largest sum. Ties go to the earliest hour. */
export function peakWindow(hist: readonly number[], len = 3): { start: number; sum: number } {
  let best = { start: 0, sum: -Infinity };
  for (let s = 0; s < 24; s++) {
    let sum = 0;
    for (let k = 0; k < len; k++) sum += hist[(s + k) % 24];
    if (sum > best.sum + 1e-12) best = { start: s, sum };
  }
  return best;
}
