import { hash } from '../taglines/engine';
import type { CardData } from './cardData';

/** 4:5, the tallest shape that posts and message threads show without cropping. */
export const CARD_W = 1080;
export const CARD_H = 1350;

const M = 84;
const BLUE = '#1e90ff';
const WHITE = '#ffffff';
const SITE = 'scerva.github.io/enhinged';
/** Helvetica Neue where the device has it, as in the wordmark; the bundled Inter everywhere else. */
const FAMILY = '"Helvetica Neue", "Inter Variable", Arial, sans-serif';

type Ctx = CanvasRenderingContext2D;
type Box = { x: number; y: number; w: number; h: number };

const setFont = (ctx: Ctx, weight: number, size: number, tracking = 0) => {
  ctx.font = `${weight} ${size}px ${FAMILY}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${tracking * size}px`;
};

/** Greedy word wrap at the current font. */
export function wrap(measure: (s: string) => number, text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/ +/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

/** The narrowest wrap with the same number of lines, so no line is left with a single short word. */
export function balance(measure: (s: string) => number, text: string, max: number): string[] {
  const best = wrap(measure, text, max);
  let [lo, hi] = [max / 2, max];
  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) / 2;
    if (wrap(measure, text, mid).length > best.length) lo = mid;
    else hi = mid;
  }
  return wrap(measure, text, hi);
}

/** Load the faces the card uses; canvas text doesn't wait for web fonts by itself. */
export const loadCardFonts = () =>
  Promise.all([100, 400, 500, 900].map((w) => document.fonts.load(`${w} 40px "Inter Variable"`))).then(() => undefined);

export function drawCard(ctx: Ctx, { headline, stats, period }: CardData): void {
  const inner = CARD_W - M * 2;
  const taken: Box[] = [];
  const text = (s: string, x: number, y: number, size: number) => {
    ctx.fillText(s, x, y);
    taken.push({ x, y: y - size, w: ctx.measureText(s).width, h: size * 1.25 });
  };

  ctx.fillStyle = BLUE;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = WHITE;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Wordmark and period
  const top = M + 48;
  setFont(ctx, 100, 64, -0.01);
  const en = ctx.measureText('en').width;
  text('en', M, top, 64);
  setFont(ctx, 900, 64, -0.01);
  text('hinged', M + en, top, 64);
  setFont(ctx, 400, 32);
  text(period, CARD_W - M - ctx.measureText(period).width, top, 32);

  // Funnel counts and address, from the bottom up
  setFont(ctx, 400, 32);
  text(SITE, M, CARD_H - M, 32);
  let floor = CARD_H - M - 90;
  if (stats.length) {
    const widths = stats.map((s) => {
      setFont(ctx, 400, 34);
      const label = ctx.measureText(s.label).width;
      setFont(ctx, 900, 68, -0.02);
      return Math.max(label, ctx.measureText(s.value).width);
    });
    const gap = (inner - widths.reduce((a, b) => a + b, 0)) / Math.max(1, stats.length - 1);
    let x = M;
    stats.forEach((s, i) => {
      setFont(ctx, 400, 34);
      text(s.label, x, floor, 34);
      setFont(ctx, 900, 68, -0.02);
      text(s.value, x, floor - 48, 68);
      x += widths[i] + gap;
    });
    floor -= 190;
  }

  // Headline block: label, figure, line. Set the line first, since its height places the rest.
  const line = headline.text.replace(/(\d) (min|hours?|days?)\b/g, '$1\u00a0$2');
  let size = 60;
  let lines: string[];
  do {
    setFont(ctx, 500, size, -0.015);
    lines = balance((s) => ctx.measureText(s).width, line, inner);
    size -= 4;
  } while (lines.length > 4 && size > 40);
  size += 4;
  const lead = size * 1.24;
  let y = floor - lead * (lines.length - 1);
  lines.forEach((l, i) => text(l, M, y + lead * i, size));

  let fig = 340;
  setFont(ctx, 900, fig, -0.045);
  const w = ctx.measureText(headline.figure).width;
  if (w > inner) fig = Math.floor((fig * inner) / w);
  setFont(ctx, 900, fig, -0.045);
  // A $ or a comma hangs below the baseline and a $ rises above the digits, so go by the drawn shape.
  const ink = ctx.measureText(headline.figure);
  y -= size + 48 + ink.actualBoundingBoxDescent;
  text(headline.figure, M - fig * 0.03, y, fig * 0.8);
  y -= ink.actualBoundingBoxAscent + 40;
  setFont(ctx, 400, 40);
  text(headline.label, M, y, 40);

  // The upload screen's field of digits, wherever nothing else is printed
  setFont(ctx, 400, 30);
  const cols = 13;
  const step = inner / (cols - 1);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  const pad = 30;
  for (let row = 0; ; row++) {
    const cy = top + 96 + row * 72;
    if (cy > y - 40 - pad) break;
    for (let c = 0; c < cols; c++) {
      const cx = M + c * step;
      if (taken.some((b) => cx > b.x - pad && cx < b.x + b.w + pad && cy > b.y - pad && cy - 24 < b.y + b.h + pad)) continue;
      ctx.fillText(String(hash(`${c}:${row}:${headline.id}`) % 10), cx, cy);
    }
  }
  ctx.textAlign = 'left';
}
