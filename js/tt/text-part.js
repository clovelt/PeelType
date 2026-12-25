// text-part.js — a part made of text.
//
// A draw scene's part (js/world-doc.js: { id, components }) is text when it has a `ttText` component:
//   ttText: { text, size, font, weight, italic, color, align, width, leading, opacity, material }
// The part's place, turn and size are its `transform` (metres, y up, like every part); `ttText.size` is the
// height of one line's letters in metres while transform.scale is 1. The engine (js/body-host.js) leaves
// the component alone: it moves the part, and whoever draws the page reads the part's pose and lays the
// letters out with layoutText(). A part is picked, dragged and collides by its `box`, which boxFor() sizes
// to the laid-out text.
//
// Pure: no DOM. Measuring letters is the caller's (measurer() below makes one from a canvas context).

import { pickText } from '../world-doc.js';

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// the three faces every device has, and the one the page brings (EB Garamond: fonts/, declared by whoever links it)
export const FONTS = {
  sans: 'Arial, Helvetica, sans-serif',
  serif: "'EB Garamond', Georgia, 'Times New Roman', serif",
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
};
export const ALIGNS = ['left', 'center', 'right'];
export const TEXT_SIZE = 0.6;   // metres: a line of a new text is 6% of the page's side
export const NOMINAL = 100;     // the px size letters are measured and drawn at, before the part's own size

export function normalizeText(raw = {}) {
  const t = raw && typeof raw === 'object' ? raw : {};
  return {
    text: typeof t.text === 'string' || (t.text && typeof t.text === 'object') ? t.text : '',
    size: clamp(num(t.size, TEXT_SIZE), 0.02, 20),
    font: typeof t.font === 'string' && t.font ? t.font : 'sans',
    weight: clamp(Math.round(num(t.weight, 400) / 100) * 100, 100, 900),
    italic: t.italic === true,
    color: Array.isArray(t.color) && t.color.length >= 3 ? t.color.slice(0, 4).map((c, i) => clamp(num(c, i === 3 ? 1 : 0), 0, 1)) : null, // null: the page's ink
    align: ALIGNS.includes(t.align) ? t.align : 'center',
    width: Math.max(0, num(t.width, 0)), // metres a line may be before it wraps (0: only where the text says)
    leading: clamp(num(t.leading, 1.2), 0.6, 4),
    opacity: clamp(num(t.opacity, 1), 0, 1)
  };
}
export const fontFamily = t => FONTS[t.font] || t.font;
// the canvas font string of a text, at `px`
export const fontOf = (t, px = NOMINAL) => `${t.italic ? 'italic ' : ''}${t.weight} ${px}px ${fontFamily(t)}`;
// [r, g, b, a] (0..1) → a CSS colour
export const cssColor = c => `rgb(${Math.round(255 * c[0])},${Math.round(255 * c[1])},${Math.round(255 * c[2])})`;
export const hexColor = c => '#' + [0, 1, 2].map(i => Math.round(255 * clamp(num(c?.[i], 0), 0, 1)).toString(16).padStart(2, '0')).join('');
export function parseColor(hex, d = [0, 0, 0, 1]) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return d.slice();
  const h = m[1].length === 3 ? m[1].replace(/./g, c => c + c) : m[1];
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255, 1];
}

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
export const graphemes = s => (segmenter ? Array.from(segmenter.segment(s), x => x.segment) : Array.from(s));

// a measure for layoutText from a 2D context: (font, ch) → the letter's advance in ems. Kept per font.
export function measurer(ctx) {
  const fonts = new Map();
  return (font, ch) => {
    let m = fonts.get(font);
    if (!m) fonts.set(font, m = new Map());
    let w = m.get(ch);
    if (w === undefined) { ctx.font = font; w = ctx.measureText(ch).width / NOMINAL; m.set(ch, w); }
    return w;
  };
}

// The letters of a text, laid out: { glyphs: [{ ch, i, x, y, w, line }], width, height, lines } in metres, the
// block centred on (0, 0), y DOWN (a page's lines go down; the part's own frame has y up: flip when placing).
// x, y: the middle of each letter. i: its place in the text (graphemes). Spaces are kept (they are letters
// of the string: a rope of text needs them) but drawn by nobody.
// measure(font, ch) → advance in ems; lang picks { es, en } texts.
export function layoutText(textComp, measure, lang = 'es') {
  const t = normalizeText(textComp), font = fontOf(t), str = pickText(t.text, lang);
  const maxW = t.width > 0 ? t.width / t.size : Infinity;
  const lines = [];
  let line = { glyphs: [], w: 0 }, word = [], wordW = 0, gap = [], gapW = 0, i = 0;
  const endLine = () => { lines.push(line); line = { glyphs: [], w: 0 }; };
  const put = g => { g.x = line.w + g.w / 2; line.w += g.w; line.glyphs.push(g); };
  // a word goes on the line with the spaces before it; when it does not fit it starts the next line (the spaces stay behind)
  const flush = () => {
    if (!word.length) return;
    if (line.glyphs.length && line.w + gapW + wordW > maxW) { gap.forEach(put); gap = []; gapW = 0; endLine(); }
    gap.forEach(put); word.forEach(put);
    word = []; wordW = 0; gap = []; gapW = 0;
  };
  for (const ch of graphemes(str)) {
    const at = i++;
    if (ch === '\n') { flush(); gap.forEach(put); gap = []; gapW = 0; endLine(); continue; }
    const w = measure(font, ch), g = { ch, i: at, x: 0, y: 0, w, line: 0, space: ch === ' ' || ch === '\t' };
    if (g.space) { flush(); gap.push(g); gapW += w; } else { word.push(g); wordW += w; }
  }
  flush(); gap.forEach(put);
  lines.push(line);
  // a line is as wide as its letters without the spaces at its end; a space wrapped away sits at the end of its line
  let width = 0;
  for (const l of lines) {
    let end = l.glyphs.length;
    while (end > 0 && l.glyphs[end - 1].space) end--;
    l.ink = end ? l.glyphs[end - 1].x + l.glyphs[end - 1].w / 2 : 0;
    if (l.ink > width) width = l.ink;
  }
  const height = lines.length * t.leading, glyphs = [];
  lines.forEach((l, n) => {
    const x0 = t.align === 'left' ? -width / 2 : t.align === 'right' ? width / 2 - l.ink : -l.ink / 2;
    const y = (n + 0.5) * t.leading - height / 2;
    for (const g of l.glyphs) { g.x = (x0 + g.x) * t.size; g.y = y * t.size; g.w *= t.size; g.line = n; glyphs.push(g); }
  });
  return { glyphs, width: width * t.size, height: height * t.size, lines: lines.length, font, size: t.size };
}

// the `box` a text part is picked and collides by: as big as its text (never smaller than a letter)
export function boxFor(layout, old = null) {
  return { ...(old || {}), width: Math.max(layout.width, layout.size * 0.3), height: Math.max(layout.height, layout.size * 0.6), offset: { x: 0, y: 0 }, rotation: 0 };
}
// a text part's components with its box made to fit its text as it is now
export function fitBox(components, measure, lang = 'es') {
  return { ...components, box: boxFor(layoutText(components.ttText, measure, lang), components.box) };
}
