// text-part.js — a part made of text.
//
// A draw scene's part (js/world-doc.js: { id, components }) is text when it has a `ttText` component:
//   ttText: { text, size, font, weight, italic, color, align, width, wrap, fill, leading, hang, opacity, glow, glowColor, glows, apart, cols, rows, outline, seen, art, first }
// The part's place, turn and size are its `transform` (metres, y up, like every part); `ttText.size` is the
// height of one line's letters in metres while transform.scale is 1. The engine (js/body-host.js) leaves
// the component alone: it moves the part, and whoever draws the page reads the part's pose and lays the
// letters out with layoutText(). A part is picked, dragged and collides by its `box`, which boxFor() sizes
// to the laid-out text.
//
// Pure: no DOM. Measuring letters is the caller's (measurer() below makes one from a canvas context).

import { pickText } from '../world-doc.js';
import { pictureOf, toneLook } from './char-art.js';

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// the three faces every device has, and the one the page brings (EB Garamond: fonts/, declared by whoever links it)
export const FONTS = {
  sans: 'Arial, Helvetica, sans-serif',
  serif: "'EB Garamond', Georgia, 'Times New Roman', serif",
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
};
export const ALIGNS = ['left', 'center', 'right'];
export const HANGS = ['middle', 'top', 'bottom']; // what of the text is at the part's own place: its middle, the top of its first line, the bottom of its last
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
    wrap: t.wrap !== false, // false: its lines end only where the text says, however long they get (it still has its line width, if it takes it whole)
    fill: t.fill === true, // it takes its whole line width, as a paragraph on a page does: its lines are set inside that (false: it is as wide as its longest line)
    leading: t.leading === 0 ? 0 : clamp(num(t.leading, 1.2), 0.6, 4), // lines apart, in letter sizes; 0: what the face itself says, as a web page spaces its lines
    hang: HANGS.includes(t.hang) ? t.hang : 'middle',
    opacity: clamp(num(t.opacity, 1), 0, 1),
    // a text in cells: so many letters a line, each in the middle of a cell of its own (0: a text as a page sets it),
    // and so many lines, the text said again until they are full (0: the text once). See setInCells().
    cols: cellCount(t.cols), rows: num(t.cols, 0) >= 1 ? clamp(Math.round(num(t.rows, 0)), 0, isArt(t.art) ? MAX_LINES : MAX_CELLS) : 0,
    // a text set inside an outline: its words fill a shape, line by line, from side to side of it (null: a text
    // as a page sets it). See setInOutline(). seen: the px a hundredth of a metre of it took on the screen when
    // it was set: its words are measured as a browser measures the words of a drawing shown at that size
    // (0: by their letters alone, the same on every screen)
    outline: outlineOf(t.outline), seen: Math.max(0, num(t.seen, 0)),
    // a picture drawn with letters in place of a text (js/tt/char-art.js): `cols` cells across, set as a page sets
    // a <pre>. With `rows` it shows only that many of its lines, the lowest of them its line `first` (its lines
    // are counted up from its ground line); without, all of it. See layoutArt().
    art: isArt(t.art) ? t.art : null, first: Math.round(num(t.first, 0)),
    glow: clamp(num(t.glow, 0), 0, 2), // metres of blur around every letter (0: none)
    glowColor: Array.isArray(t.glowColor) && t.glowColor.length >= 3 ? t.glowColor.slice(0, 4).map((c, i) => clamp(num(c, i === 3 ? 1 : 0), 0, 1)) : null, // null: the text's own colour
    glows: clamp(Math.round(num(t.glows, 1)), 1, 4), // how many times the glow is laid down, one on another (a web page's text may have several shadows)
    apart: t.apart === true // every letter on its own, as a row of boxes has them: never shaped by its neighbours
  };
}
const MAX_CELLS = 400, MAX_CORNERS = 2000, MAX_LINES = 100000;
const isArt = a => a !== null && typeof a === 'object' && Array.isArray(a.layers);
// an outline: { points: [[x, y]…], width, height } in hundredths of a metre (a px, when the text is seen at its
// own size), x to the right and y down from the corner of a frame `width` by `height`. The frame's middle is the
// part's own place.
function outlineOf(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.points)) return null;
  const points = o.points.filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).slice(0, MAX_CORNERS).map(q => [q[0], q[1]]);
  if (points.length < 3) return null;
  return { points, width: Math.max(1, num(o.width, Math.max(...points.map(q => q[0])))), height: Math.max(1, num(o.height, Math.max(...points.map(q => q[1])))) };
}
const cellCount = v => { const n = Math.round(num(v, 0)); return n < 1 ? 0 : clamp(n, 2, MAX_CELLS); };
export const fontFamily = t => FONTS[t.font] || t.font;
// the canvas font string of a text, at `px`
export const fontOf = (t, px = NOMINAL) => `${t.italic ? 'italic ' : ''}${t.weight} ${px}px ${fontFamily(t)}`;
// [r, g, b, a] (0..1) → a CSS colour
export const cssColor = c => `rgb(${Math.round(255 * c[0])},${Math.round(255 * c[1])},${Math.round(255 * c[2])})`;
// the same with its alpha, when it has one below 1
export const cssColorA = c => (num(c[3], 1) < 1 ? `rgba(${Math.round(255 * c[0])},${Math.round(255 * c[1])},${Math.round(255 * c[2])},${+num(c[3], 1).toFixed(3)})` : cssColor(c));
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
// It also knows what a page's own text knows, so a text is set the way a web page sets it:
//   measure.pair(font, a, b)  how much closer or further two letters sit than their widths say (kerning), in ems
//   measure.joins(font, chars) how long a word is, in ems, in a face that shapes it as a whole (null: its letters and pairs say it)
//   measure.metrics(font)     { up, down }: how far the face reaches above and below the line its letters stand
//                             on, in ems. A page puts that reach in the middle of the line, not the em square.
//   measure.face(font, px)    { line, up, down } in CSS px, asked of the page itself: the space between lines it
//                             gives that font at that size, and the reach it lays it out with there (a page takes
//                             them in whole pixels of its own). null where there is no page to ask.
//   measure.normal(font, px)  that space between lines, in ems
//   measure.grid()            how many of the page's own pixels a CSS px has: 1, or the screen's (see pageLine)
// (a measure without them, like the tests', sets letters by their widths alone, in the middle of the line)
export function measurer(ctx) {
  const fonts = new Map(), pairs = new Map(), reach = new Map(), faces = new Map();
  const widths = font => { let m = fonts.get(font); if (!m) fonts.set(font, m = new Map()); return m; };
  const measure = (font, ch) => {
    const m = widths(font);
    let w = m.get(ch);
    if (w === undefined) { ctx.font = font; w = ctx.measureText(ch).width / NOMINAL; m.set(ch, w); }
    return w;
  };
  const page = () => typeof document !== 'undefined' && document.body;
  const HIDDEN = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;margin:0;padding:0;border:0;line-height:normal';
  // a string's width as the page sets it, in ems (a canvas does not bring a letter and a space closer; a page does)
  let ruler = null, ruled = '';
  const wide = new Map();
  const rule = (font, s) => { // the ruler says `s` in that face, ten times the size, on the page
    ruler ||= document.createElement('span');
    if (ruled !== font) { ruler.style.cssText = HIDDEN; ruler.style.font = font.replace(NOMINAL + 'px', NOMINAL * 10 + 'px'); ruler.style.lineHeight = 'normal'; ruled = font; }
    ruler.textContent = s;
    if (!ruler.isConnected) document.body.appendChild(ruler);
  };
  const onPage = (font, s) => {
    const key = font + '\u0000' + s;
    let w = wide.get(key);
    if (w === undefined) {
      rule(font, s);
      w = ruler.getBoundingClientRect().width / (NOMINAL * 10);
      wide.set(key, w);
    }
    return w;
  };
  measure.pair = (font, a, b) => {
    let m = pairs.get(font); if (!m) pairs.set(font, m = new Map());
    const key = a + '\u0000' + b;
    let k = m.get(key);
    if (k === undefined) {
      if ((a === ' ' || b === ' ') && page()) { k = onPage(font, a + b) - onPage(font, a) - onPage(font, b); ruler.remove(); }
      else { const wa = measure(font, a), wb = measure(font, b); ctx.font = font; k = ctx.measureText(a + b).width / NOMINAL - wa - wb; }
      if (!(Math.abs(k) >= 1e-4)) k = 0;
      m.set(key, k);
    }
    return k;
  };
  // A face that joins its letters (a hand's writing), or that changes a letter by its neighbours, shapes a word as
  // a whole: its letters are not the ones it has when each stands alone, nor where their widths and their pairs
  // say. Such a word is known by its length, when that is not what its letters and pairs add up to; and, in a
  // face `measure.shapes(font)` says may do it (the stage: one a game's stylesheet brings), by where the page
  // itself starts each of its letters. For one: how long it is, in ems (it is then set and drawn as one piece,
  // as the page writes it); null for any other word.
  const joined = new Map();
  measure.joins = (font, chars) => {
    if (chars.length < 2) return null;
    const text = chars.join(''), key = font + '\u0000' + text;
    let whole = joined.get(key);
    if (whole === undefined) {
      const at = []; // where its letters start by their widths and pairs
      let sum = 0, prev = '';
      for (const ch of chars) { if (prev) sum += measure.pair(font, prev, ch); at.push(sum); sum += measure(font, ch); prev = ch; }
      whole = measure(font, text);
      let is = chars.length > 2 && Math.abs(whole - sum) >= 2e-3; // (two letters are a pair)
      if (!is && measure.shapes && measure.shapes(font) && page()) {
        rule(font, text);
        const node = ruler.firstChild, r = document.createRange(), x0 = ruler.getBoundingClientRect().left;
        for (let j = 0, i = 0; j < chars.length && !is; i += chars[j].length, j++) {
          r.setStart(node, i); r.setEnd(node, i + chars[j].length);
          if (Math.abs((r.getBoundingClientRect().left - x0) / (NOMINAL * 10) - at[j]) >= 2e-3) is = true;
        }
        ruler.remove();
      }
      if (!is) whole = null;
      joined.set(key, whole);
    }
    return whole;
  };
  measure.metrics = font => {
    let d = reach.get(font);
    if (d === undefined) {
      // (asked at ten times the size: a browser gives these two in whole px)
      ctx.font = font.replace(NOMINAL + 'px', NOMINAL * 10 + 'px');
      const m = ctx.measureText('x'), up = m.fontBoundingBoxAscent / (NOMINAL * 10), down = m.fontBoundingBoxDescent / (NOMINAL * 10);
      d = Number.isFinite(up) && Number.isFinite(down) && up + down > 0 ? { up, down } : { up: 0.8, down: 0.2 };
      reach.set(font, d);
    }
    return d;
  };
  // one line of that font at that size, laid out by the page: a mark with no size sits on the line the letters stand on
  let probe = null, mark = null, word = null;
  measure.face = (font, px) => {
    if (!page()) return null;
    const size = Math.max(1, Math.round(px * 100) / 100), key = font + '|' + size;
    let f = faces.get(key);
    if (f === undefined) {
      if (!probe) {
        probe = document.createElement('div'); mark = document.createElement('span'); word = document.createTextNode('x');
        mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
        probe.append(mark, word);
      }
      probe.style.cssText = HIDDEN; probe.style.font = font.replace(NOMINAL + 'px', size + 'px'); probe.style.lineHeight = 'normal';
      document.body.appendChild(probe);
      const range = document.createRange(); range.selectNodeContents(word);
      const box = probe.getBoundingClientRect(), text = range.getBoundingClientRect(), foot = mark.getBoundingClientRect().bottom;
      probe.remove();
      const up = foot - text.top, down = text.height - up;
      f = box.height > 0 && up > 0 && down >= 0 ? { line: box.height, up, down } : null;
      if (faces.size > 400) faces.clear();
      faces.set(key, f);
    }
    return f;
  };
  // A word's length as the page measures the words of a drawing (SVG) whose letters are `size` units tall while
  // a unit takes `seen` px of the screen: in units. A browser sets such letters at the size they are seen, cut
  // to a precision of its own, so what it tells is a little different at every scale. null: no page to ask.
  const SVG = 'http://www.w3.org/2000/svg', drawn = new Map();
  let board = null, ink = null, boardKey = '';
  measure.drawn = (font, s, size, seen) => {
    if (!page() || !(seen > 0) || typeof document.createElementNS !== 'function') return null;
    const key = font + '|' + size + '|' + seen;
    let m = drawn.get(key);
    if (!m) { if (drawn.size > 6) drawn.clear(); drawn.set(key, m = new Map()); }
    let w = m.get(s);
    if (w === undefined) {
      if (!board) {
        board = document.createElementNS(SVG, 'svg'); ink = document.createElementNS(SVG, 'text');
        const g = document.createElementNS(SVG, 'g'); g.appendChild(ink); board.appendChild(g);
        board.setAttribute('width', '10'); board.setAttribute('height', '10'); board.setAttribute('aria-hidden', 'true');
        board.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;overflow:hidden';
      }
      if (boardKey !== key) { ink.parentNode.setAttribute('transform', `scale(${seen})`); ink.style.font = font.replace(NOMINAL + 'px', size + 'px'); boardKey = key; }
      if (!board.isConnected) document.body.appendChild(board);
      ink.textContent = s;
      w = ink.getComputedTextLength();
      if (!Number.isFinite(w)) w = null;
      m.set(s, w);
    }
    return w;
  };
  measure.drawn.done = () => { if (board?.isConnected) board.remove(); };
  // A text's width as a page's own box of it has it at that size, in CSS px. null: no page to ask.
  const boxes = new Map();
  measure.box = (font, px, s) => {
    if (!page()) return null;
    const key = font + '|' + px + '|' + s;
    let w = boxes.get(key);
    if (w === undefined) {
      const el = document.createElement('span');
      el.style.cssText = HIDDEN; el.style.font = font.replace(NOMINAL + 'px', px + 'px'); el.style.lineHeight = 'normal';
      el.textContent = s;
      document.body.appendChild(el);
      w = el.getBoundingClientRect().width;
      el.remove();
      if (boxes.size > 600) boxes.clear();
      boxes.set(key, w);
    }
    return w;
  };
  // How far above the line its letters stand on a canvas has the "middle" of a font, in ems, at that size: where
  // a letter drawn by its middle (textBaseline 'middle') is held. Asked of the canvas itself, at the size it is used.
  const mids = new Map();
  measure.middle = (font, px) => {
    const size = Math.max(1, Math.round(px * 100) / 100), key = font + '|' + size;
    let m = mids.get(key);
    if (m === undefined) {
      const was = ctx.textBaseline;
      ctx.font = font.replace(NOMINAL + 'px', size + 'px');
      ctx.textBaseline = 'alphabetic'; const a = ctx.measureText('x').actualBoundingBoxAscent;
      ctx.textBaseline = 'middle'; const b = ctx.measureText('x').actualBoundingBoxAscent;
      ctx.textBaseline = was;
      m = Number.isFinite(a - b) ? (a - b) / size : null;
      if (mids.size > 400) mids.clear();
      mids.set(key, m);
    }
    return m;
  };
  measure.normal = (font, px) => { const f = measure.face(font, px); return f ? f.line / Math.max(1, Math.round(px * 100) / 100) : 1.2; };
  // A page lays itself out in pixels of its own, sixty-four parts to each. Where those are the screen's pixels
  // a length of 8.9 parts of a CSS px comes back as something that is not a whole number of them.
  let gridFor = 0, grid = 1;
  measure.grid = () => {
    const dpr = typeof window !== 'undefined' && window.devicePixelRatio || 1;
    if (dpr === gridFor || !page()) return grid;
    const el = document.createElement('div');
    el.style.cssText = HIDDEN + ';width:10px;height:' + 8.9 / 64 + 'px';
    document.body.appendChild(el);
    const parts = el.getBoundingClientRect().height * 64;
    el.remove();
    gridFor = dpr; grid = Math.abs(parts - Math.round(parts)) < 1e-3 ? 1 : dpr;
    return grid;
  };
  return measure;
}

// A text set in cells, the way a typewriter fills a sheet: `cols` letters a line, the words of the text one
// after another with a space between them, every line taken out to both sides with more spaces (one more in
// its first gaps when they do not come out even), a word as long as a line or longer cut with a hyphen. With
// `rows`, the text is said again and again until that many lines are full; without, it is said once, and its
// last line stays as it is written. → { cells: one letter a cell, line after line (a space where there is none), lines }
export function setInCells(str, cols, rows = 0) {
  const words = String(str).replace(/\s+/g, ' ').trim().split(' ').filter(w => w !== '').map(graphemes), lines = [];
  if (!words.length || cols < 2) return { cells: new Array(cols * Math.max(rows, 1)).fill(' '), lines: Math.max(rows, 1) };
  let wi = 0;
  while (rows ? lines.length < rows : wi < words.length && lines.length < MAX_CELLS) {
    const tokens = [];
    let used = 0;
    for (;;) {
      if (!rows && wi >= words.length) break;
      const at = wi % words.length, w = words[at];
      if (w.length >= cols) {
        if (tokens.length) break;
        tokens.push([...w.slice(0, cols - 1), '-']); used = cols;
        words[at] = w.slice(cols - 1); // (what is left of it starts the next line, and is all there is of it from now on)
        break;
      }
      const needed = used === 0 ? w.length : used + 1 + w.length;
      if (needed > cols) break;
      tokens.push(w); used = needed; wi++;
      if (used === cols) break;
    }
    lines.push({ tokens, used, last: !rows && wi >= words.length });
  }
  const cells = new Array(cols * lines.length).fill(' ');
  lines.forEach(({ tokens, used, last }, row) => {
    const gaps = tokens.length - 1, spare = last ? 0 : cols - used, base = gaps > 0 ? Math.floor(spare / gaps) + 1 : 0, extra = gaps > 0 ? spare % gaps : 0;
    let col = 0;
    tokens.forEach((w, ti) => { for (const ch of w) if (col < cols) cells[row * cols + col++] = ch; if (ti < gaps) col += base + (ti < extra ? 1 : 0); });
  });
  return { cells, lines: lines.length };
}

// Words set inside an outline, the way Gustavo's "Cuántos años. Cuántas cosas" fills its house with text, sum
// for sum. Lines go down the shape one `pitch` apart, the first one a pitch under its top. Where a line crosses
// the shape (asked 0.4 of a letter above the line the letters stand on) it gives stretches from one edge to the
// next; each, less 0.3 of a letter at both ends and if 3 letters wide or more, takes the words that fit, one
// space apart, and is then taken out to both ends with the room shared among its gaps. The last stretch stays
// as it is. Words that find no room are left out.
//   widths: how wide each word is; space: a space; points: the shape's corners; size: a letter's height; all in
//   the shape's own measure → [{ word, x, y, line }]: where each word starts and the line it stands on, in
//   hundredths (as a page writes a drawing's numbers), and which stretch it is on
export function setInOutline(widths, space, points, size, pitch) {
  const pad = size * 0.3, ys = points.map(q => q[1]), minY = Math.min(...ys), maxY = Math.max(...ys), out = [];
  let wi = 0, row = 0;
  for (let y = minY + pitch; y < maxY && wi < widths.length; y += pitch) {
    const edges = crossings(y - size * 0.4, points);
    if (edges.length < 2) continue;
    for (let ei = 0; ei + 1 < edges.length; ei += 2) {
      const lx = edges[ei] + pad, rx = edges[ei + 1] - pad;
      if (rx - lx < size * 3) continue;
      const first = wi;
      let lineW = 0;
      while (wi < widths.length) {
        const ww = widths[wi], needed = wi === first ? ww : ww + space;
        if (lineW + needed > rx - lx) break;
        lineW += needed; wi++;
      }
      if (wi === first) continue;
      const gaps = wi - first - 1;
      let textW = 0;
      for (let i = first; i < wi; i++) textW += widths[i];
      const last = wi >= widths.length || y + pitch >= maxY, extra = gaps > 0 && !last ? (rx - lx - textW - space * gaps) / gaps : 0;
      let cx = lx;
      for (let i = first; i < wi; i++) {
        out.push({ word: i, x: Number(cx.toFixed(2)), y: Number(y.toFixed(2)), line: row });
        cx += widths[i] + space + (i - first < gaps ? extra : 0);
      }
      row++;
    }
  }
  return out;
}
// where a level line at `y` crosses a shape's edges, from left to right
function crossings(y, pts) {
  const xs = [];
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi <= y && yj > y) || (yj <= y && yi > y)) xs.push(xi + (y - yi) / (yj - yi) * (xj - xi));
  }
  return xs.sort((a, b) => a - b);
}
// is a place inside a shape? (a line from it to the right crosses the shape's edges an odd number of times)
export function insideOutline(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// a shape with every corner drawn in by `margin` towards the middle of its corners
export function shrunkOutline(pts, margin) {
  const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
  return pts.map(([x, y]) => { const dx = x - cx, dy = y - cy, len = Math.sqrt(dx * dx + dy * dy) || 1; return [x - dx / len * margin, y - dy / len * margin]; });
}

// where a block so tall starts from the part's own place, by what of it hangs there
const topOf = (hang, height) => (hang === 'top' ? 0 : hang === 'bottom' ? -height : -height / 2);

// The letters of a text, laid out: { glyphs: [{ ch, i, x, y, w, line }], width, height, lines, leading, up, down }
// in metres, y DOWN (a page's lines go down; the part's own frame has y up: flip when placing), the block's
// middle on (0, 0) unless the text hangs from its top or bottom. x: the middle of each letter; y: the middle
// of its line. leading (ems): from one line to the next. up, down (ems): the face's reach above and below the
// line its letters stand on; footOf() says from them how far below a line's middle that line is, and
// pageLine() where a page puts it. i: a letter's place in the text (graphemes). Spaces
// are kept (they are letters of the string: a rope of text needs them) but drawn by nobody.
// A text in cells (ttText.cols): every cell is a letter, spaces too, in the order of the cells (i: its cell);
// each stands in the middle of its cell, `width` shared out among the cells of a line (a cell 0.6 of a letter's
// height wide when it has no width) and a line from the next as any text's. `cells`: how many a line (0: not in cells).
// A text in an outline (ttText.outline): its words where setInOutline() puts them, the frame of the outline as
// its block (its middle on the part's own place, whatever it hangs from), lines `leading` apart. `placed`: its
// letters stand exactly where they are told here, each word's first one where the word starts (whoever draws
// them asks no page where its lines go). `words`: [{ n, text, at, len, x, y, w, line }], every word that found
// room: its place among the text's words, among `glyphs` and how many of them it has, where it starts, the line
// it stands on and how wide it was measured (metres, y down). `shown` (a text with `seen`; 0 without): its
// letters are drawn at that share of its size, each word's first one starting, and its line lying, on a whole
// sixty-fourth of a pixel, as a browser draws the text of a drawing; whoever draws it puts each line on the row
// of pixels nearest to it. Its words stay where they were put when it was measured (`seen`), but its letters
// are drawn as the screen shows it now: `fit(now)` gives { xs, ys, shown, wide(k) } for the text seen at `now`
// px of the screen (its own pixels) a unit: where each letter is, the share of its size it is drawn at, and
// how long the k-th of `words` is told to be.
// measure(font, ch) → advance in ems; lang picks { es, en } texts.
export function layoutText(textComp, measure, lang = 'es') {
  const t = normalizeText(textComp), font = fontOf(t), str = pickText(t.text, lang);
  const leading = t.leading > 0 ? t.leading : measure.normal ? measure.normal(font, t.size * 100) : 1.2, face = measure.metrics ? measure.metrics(font) : { up: 0.5, down: 0.5 };
  if (t.art) return layoutArt(t, measure, font, leading, face);
  if (t.cols) {
    const set = setInCells(str, t.cols, t.rows), pitch = t.width > 0 ? t.width / t.cols : t.size * 0.6, width = pitch * t.cols, height = set.lines * leading * t.size;
    const top = topOf(t.hang, height);
    const glyphs = set.cells.map((ch, i) => { const col = i % t.cols, line = (i - col) / t.cols; return { ch, i, x: (col + 0.5) * pitch - width / 2, y: top + (line + 0.5) * leading * t.size, w: measure(font, ch) * t.size, k: 0, line, space: ch === ' ' }; });
    return { glyphs, width, height, cy: top + height / 2, lines: set.lines, leading, font, size: t.size, up: face.up, down: face.down, cells: t.cols };
  }
  const pair = measure.pair || null;
  if (t.outline) {
    const o = t.outline, U = Math.round(t.size * 100 * 64) / 64; // a letter's height in the outline's own measure
    // Seen at a size, a browser sets a drawing's letters at that size cut to hundredths of a px (of its own
    // pixels), tells a word's length in whole sixty-fourths of one, rounded up, and starts each word, and has
    // the line it stands on, on a sixty-fourth: what is over is cut off. `emAt`: what an em is then.
    const grid = t.seen > 0 && measure.grid ? measure.grid() : 1, seen = t.seen > 0 ? Math.fround(t.seen * grid) : 0;
    const emAt = now => (now > 0 ? Math.floor(Math.fround(Math.fround(Math.fround(U) * now) * 100)) / 100 / now : U);
    const cut = (v, now) => (now > 0 ? Math.trunc(Math.fround(Math.fround(v) * now) * 64) / 64 / now : v);
    const ems = chars => { let w = 0, prev = ''; for (const ch of chars) { w += measure(font, ch) + (pair && prev ? pair(font, prev, ch) : 0); prev = ch; } return w; };
    const told = (n, now) => (now > 0 ? Math.ceil(n * emAt(now) * now * 64 - 1e-6) / 64 / now : n * U);
    const ask = seen > 0 && measure.drawn ? measure.drawn : null;
    const wide = s => { const w = ask ? ask(font, s, U, t.seen) : null; return w !== null && w !== undefined ? w : told(ems(graphemes(s)), seen); };
    const words = [];
    let cur = null, at = 0;
    for (const ch of graphemes(str)) { const i = at++; if (/^\s+$/.test(ch)) { cur = null; continue; } if (!cur) words.push(cur = { chars: [], i, text: '' }); cur.chars.push(ch); cur.text += ch; }
    const widths = words.map(w => wide(w.text)), space = wide('a b') - wide('ab');
    if (ask) ask.done?.();
    const placed = setInOutline(widths, space, o.points, U, leading * U), foot = (face.up - face.down) / 2 * U, glyphs = [], set = [];
    const of = [], mid = []; // each letter: the word it is of (among those placed) and how far into it its middle is, in ems
    for (const q of placed) {
      const w = words[q.word], first = glyphs.length;
      let pen = 0, prev = '';
      for (let j = 0; j < w.chars.length; j++) {
        const ch = w.chars[j], a = measure(font, ch);
        if (pair && prev) pen += pair(font, prev, ch);
        glyphs.push({ ch, i: w.i + j, x: 0, y: 0, w: a * U / 100, k: 0, line: q.line, space: false });
        of.push(set.length); mid.push(pen + a / 2);
        pen += a; prev = ch;
      }
      set.push({ n: q.word, text: w.text, at: first, len: w.chars.length, x: (q.x - o.width / 2) / 100, y: (q.y - o.height / 2) / 100, w: widths[q.word] / 100, line: q.line, ems: pen });
    }
    // Where the letters are, the text seen at a size (`now`: px of the screen for one of the outline's units; 0: at
    // none). x: the middle of each letter, as wide as it is drawn; y: so far above its line that the line is
    // where the word's is. `wide(k)`: how long the page tells the k-th word to be at that size (metres).
    const fitted = now => {
      const em = emAt(now), xs = new Float64Array(glyphs.length), ys = new Float64Array(glyphs.length);
      let k = -1, x0 = 0, y0 = 0;
      for (let i = 0; i < glyphs.length; i++) {
        if (of[i] !== k) { k = of[i]; x0 = cut(placed[k].x, now) - o.width / 2; y0 = (cut(placed[k].y, now) - foot - o.height / 2) / 100; }
        xs[i] = (x0 + mid[i] * em) / 100; ys[i] = y0;
      }
      return { now, xs, ys, shown: now > 0 ? em / U : 0, wide: k => (now === seen ? set[k].w : told(set[k].ems, now) / 100) };
    };
    const first = fitted(seen);
    glyphs.forEach((g, i) => { g.x = first.xs[i]; g.y = first.ys[i]; });
    let last = first;
    const fit = seen > 0 ? now => (now === first.now || !(now > 0) ? first : now === last.now ? last : (last = fitted(now))) : null;
    return { glyphs, width: o.width / 100, height: o.height / 100, cy: 0, lines: placed.length ? placed[placed.length - 1].line + 1 : 0, leading, font, size: t.size, up: face.up, down: face.down, cells: 0, placed: true, words: set, shown: first.shown, fit };
  }
  const maxW = t.width > 0 && t.wrap ? t.width / t.size : Infinity, room = t.fill && t.width > 0 ? t.width / t.size : 0;
  const lines = [];
  let line = { glyphs: [], w: 0 }, word = [], wordW = 0, gap = [], gapW = 0, i = 0, prev = '';
  const endLine = () => { lines.push(line); line = { glyphs: [], w: 0 }; };
  const put = g => { g.x = line.w + g.k + g.w / 2; line.w += g.k + g.w; line.glyphs.push(g); };
  // a word goes on the line with the spaces before it; when it does not fit it starts the next line (the spaces stay behind)
  const flush = () => {
    if (!word.length) return;
    // (a word in a face that shapes it as a whole is one piece, written as the page writes it; not when the
    // text has every letter on its own, `apart`)
    const whole = !t.apart && measure.joins ? measure.joins(font, word.map(g => g.ch)) : null;
    if (whole !== null) { const g = word[0]; g.ch = word.map(q => q.ch).join(''); g.w = whole; word = [g]; wordW = g.w + g.k; }
    if (line.glyphs.length && line.w + gapW + wordW > maxW) { gap.forEach(put); gap = []; gapW = 0; endLine(); wordW -= word[0].k; word[0].k = 0; }
    gap.forEach(put); word.forEach(put);
    word = []; wordW = 0; gap = []; gapW = 0;
  };
  for (const ch of graphemes(str)) {
    const at = i++;
    if (ch === '\n') { flush(); gap.forEach(put); gap = []; gapW = 0; endLine(); prev = ''; continue; }
    // k: how much closer (or further) it sits to the letter before it than their widths say
    const w = measure(font, ch), k = pair && prev ? pair(font, prev, ch) : 0, g = { ch, i: at, x: 0, y: 0, w, k, line: 0, space: ch === ' ' || ch === '\t' };
    if (g.space) { flush(); gap.push(g); gapW += w + k; } else { word.push(g); wordW += w + k; }
    prev = ch;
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
  const height = lines.length * leading, glyphs = [];
  // where the block is from the part's own place (hang), and how far below a line's middle its letters go
  const top = topOf(t.hang, height);
  lines.forEach((l, n) => {
    const side = room || width, x0 = t.align === 'left' ? -side / 2 : t.align === 'right' ? side / 2 - l.ink : -l.ink / 2;
    const y = top + (n + 0.5) * leading;
    for (const g of l.glyphs) { g.x = (x0 + g.x) * t.size; g.y = y * t.size; g.w *= t.size; g.line = n; glyphs.push(g); }
  });
  // cy: the middle of the block, below the part's own place (y down like the letters)
  return { glyphs, width: (room || width) * t.size, height: height * t.size, cy: (top + height / 2) * t.size, lines: lines.length, leading, font, size: t.size, up: face.up, down: face.down, cells: 0 };
}
// A picture of letters (ttText.art), set as a page sets a <pre> whose lines are runs of letters, a run for each
// stretch of one tone. Seen at a size (`seen`: px of the screen for a hundredth of a metre), a browser gives each
// letter the width its face says at that size cut to hundredths of a px, in 65536ths of a px and no more; adds a
// run's letters up in single precision and takes the run to be that long in whole sixty-fourths of a px, rounded
// up; and has its lines a whole number of sixty-fourths apart. So a line with many runs is a hair longer than its
// letters, and where a letter stands depends on the tones before it. Without `seen` its letters are set by their
// widths alone.
// The layout has no letters of its own (`glyphs` is empty: whoever draws it asks `pre`):
//   pre: { cols, lines, first, low, all, px, cut, pitch, exact, top, share, look(tone) → { font, color }, tone(name) → its number, names,
//          set(over) → { width, rows: [{ chars, tones, base, xs, width }] } }
// px: the height of its letters in px; cut: the size they are drawn at; pitch: from one line to the next;
// top: where its first line starts under the part's own place (all in px, y down); share: cut / px.
// set(over): its lines as they are shown, from the top one down: the letter and the tone of each cell of a line
// from `base` on, and where each starts from the left of the line (xs, px). `over` lays other letters over the
// picture's own: { serial, rows: Map(line → [[column, letter, tone name]…]) } (a line so changed is set again:
// its runs are not the same); `serial` changes when it does.
const artSets = new WeakMap(); // a painted sheet → its lines as they were last set (a size, a font, a palette)
function layoutArt(t, measure, font, leading, face) {
  const cols = t.cols || 49, pic = pictureOf(t.art, cols);
  const lines = t.rows > 0 ? t.rows : pic.rows, first = t.rows > 0 ? t.first : pic.low;
  const exact = t.seen > 0, M = 100 * (exact ? t.seen : 1), px = t.size * M;
  // (a page sets its letters in pixels of its own: where those are the screen's (measure.grid), so many to a
  // CSS px. own: the letters' size in them; cutOwn: the size they are set at)
  const grid = exact && measure.grid ? measure.grid() : 1, own = Math.fround(Math.fround(px) * grid);
  const cutOwn = exact ? Math.floor(Math.fround(own * 100)) / 100 : px, cut = cutOwn / grid;
  // (a browser's line: the letters' size to the nearest 64th of a pixel of its own, times the leading taken as
  // so much per cent, in single precision, and what is left over a 64th dropped)
  const pitch = exact ? Math.trunc(Math.fround(Math.fround(Math.round(own * 64) / 64 * Math.fround(leading * 100)) / 100) * 64) / 64 / grid : px * leading;
  const looks = [], advs = new Map();
  const look = id => (looks[id] ||= (k => ({ color: k.color, font: k.weight && k.weight !== t.weight ? fontOf({ ...t, weight: k.weight }) : font }))(toneLook(t.art, pic.names[id])));
  const adv = (f, ch) => {
    let m = advs.get(f); if (!m) advs.set(f, m = new Map());
    let a = m.get(ch);
    if (a === undefined) { a = exact ? Math.fround(Math.trunc(measure(f, ch) * cutOwn * 65536 + 1e-4) / 65536) : measure(f, ch) * px; m.set(ch, a); } // (the page's own pixels)
    return a;
  };
  const setRow = (chars, tones, base) => {
    const xs = new Float64Array(cols);
    let x = 0, at = 0;
    while (at < cols) {
      const tone = tones[base + at], f = look(tone).font;
      let n = 1, sum = 0;
      while (at + n < cols && tones[base + at + n] === tone) n++;
      for (let i = 0; i < n; i++) { xs[at + i] = (x + sum) / grid; sum += adv(f, chars[base + at + i]); if (exact) sum = Math.fround(sum); }
      x += exact ? Math.ceil(sum * 64) / 64 : sum; at += n;
    }
    return { chars, tones, base, xs, width: x / grid };
  };
  const key = [cut, px, grid, font, t.art.palette || '', exact ? 1 : 0].join('|');
  let sets = artSets.get(pic);
  if (!sets || sets.key !== key) artSets.set(pic, sets = { key, rows: new Map(), chars: new Array(cols).fill(' '), tones: new Uint8Array(cols) });
  const rowOf = h => { let r = sets.rows.get(h); if (!r) { const at = pic.at(h); r = at < 0 ? setRow(sets.chars, sets.tones, 0) : setRow(pic.chars, pic.tones, at); sets.rows.set(h, r); } return r; };
  let last = null;
  const set = (over = null) => {
    const serial = over ? over.serial : -1;
    if (last && last.serial === serial) return last;
    const rows = new Array(lines);
    let width = 0;
    for (let n = 0; n < lines; n++) {
      const h = first + lines - 1 - n, patch = over?.rows?.get(h);
      let r = rowOf(h);
      if (patch?.length) {
        const chars = r.chars.slice(r.base, r.base + cols), tones = r.tones.slice(r.base, r.base + cols);
        for (const [x, ch, name] of patch) if (x >= 0 && x < cols) { chars[x] = ch; tones[x] = pic.tone(name); }
        r = setRow(chars, tones, 0);
      }
      rows[n] = r; if (r.width > width) width = r.width;
    }
    return (last = { serial, rows, width });
  };
  const height = lines * pitch / M, top = topOf(t.hang, height);
  return { glyphs: [], width: cols * adv(font, ' ') / grid / M, height, cy: top + height / 2, lines, leading: pitch / px, font, size: t.size, up: face.up, down: face.down, cells: 0,
    pre: { cols, lines, first, low: pic.low, all: pic.rows, px, cut, pitch, exact, top: top * M, share: cut / px, look, tone: pic.tone, names: pic.names, set } };
}
// How far below the middle of its line the line the letters stand on is, in ems, as the face has it.
export const footOf = layout => (layout.up - layout.down) / 2;
// Where a page puts the line the letters stand on (CSS px, down), for text that is upright and stays where it
// is. mid: the middle of the text's line; pitch: from one line to the next; face: { up, down }, the reach the
// page lays the font out with (measure.face); grid: the page's own pixels in a CSS px (measure.grid).
// A page gives the letters their reach, puts it in the middle of the line (half of what is left over above
// it, in whole pixels of its own, the odd one below), and starts it on a whole pixel, a half going down.
const HALF_UP = 0.5 + 1 / 128; // (and a hair more: what comes here is a sum, not exact)
export function pageLine(mid, pitch, face, grid = 1) {
  const over = Math.floor((pitch - face.up - face.down) * grid / 2 + 1e-6) / grid;
  return Math.floor((mid - pitch / 2 + over) * grid + HALF_UP) / grid + face.up;
}

// the `box` a text part is picked and collides by: as big as its text (never smaller than a letter)
export function boxFor(layout, old = null) {
  return { ...(old || {}), width: Math.max(layout.width, layout.size * 0.3), height: Math.max(layout.height, layout.size * 0.6), offset: { x: 0, y: -(layout.cy || 0) }, rotation: 0 }; // (the part's frame has y up)
}
// a text part's components with its box made to fit its text as it is now
export function fitBox(components, measure, lang = 'es') {
  return { ...components, box: boxFor(layoutText(components.ttText, measure, lang), components.box) };
}
