// Letter strings: text strung between pins, shared by the canvas scenes (the telephone line,
// One strand's strand and pull-cord, and any new scene that needs a string of letters).
//
// A string is { glyphs, nodes, rest, arc, L }: one Verlet node per letter, `rest[i]` the link
// between letter i and i+1 (their half advances × k), `arc[i]` the length of string before letter i,
// `L` its whole length. The scenes move them in the shared letter world (js/letter-world.js):
// fixed 120 Hz ticks, damping ~0.97, gravity 0.15 × scale.
//
// Grab and pull helpers (§3 of the plan): measured in letters (÷ letter size F), so the same
// setting feels the same on every screen.
//   stretchBeyond(anchor, held, arc, F) — how far the held point is past the string's length
//                                         from the anchor: "pulled hard enough" (rip, cord, whip)
//   asideOf(a, b, held, F)              — how far the held point is off the straight line a→b:
//                                         "pulled aside" for a pluck
//   nearestNode(strings, x, y, r)       — the closest free letter within r, for grabbing

const graphemes = text => (typeof Intl !== 'undefined' && Intl.Segmenter
  ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(s => s.segment)
  : Array.from(text));
const lerp = (a, b, t) => a + (b - a) * t;

// glyphs with their advance widths, measured with `font` (a canvas font string)
export function measureGlyphs(ctx, text, font) {
  ctx.font = font;
  let L = 0;
  const glyphs = graphemes(text).map(ch => { const w = ctx.measureText(ch).width; L += w; return { ch, w }; });
  return { glyphs, L };
}
export function restsFor(glyphs, k = 1) {
  const rest = [];
  for (let i = 0; i < glyphs.length - 1; i++) rest.push((glyphs[i].w + glyphs[i + 1].w) / 2 * k);
  return rest;
}
export const node = (x, y) => ({ x, y, px: x, py: y });

// a string of `glyphs` laid straight from `from` to `to` (spaced by their rests along that line)
export function makeString(glyphs, rest, from, to) {
  const arc = [0]; for (let i = 0; i < rest.length; i++) arc.push(arc[i] + rest[i]);
  const L = arc[arc.length - 1] || 0, nodes = [];
  for (let i = 0; i < glyphs.length; i++) { const t = L ? arc[i] / L : 0; nodes.push(node(lerp(from.x, to.x, t), lerp(from.y, to.y, t))); }
  return { glyphs, nodes, rest, arc, L };
}

// the letters drawn along the string, each turned to its neighbours. shift(p) → {x, y} offsets a
// letter (parallax); skip(i, p) leaves one out (off the page, swallowed…); glyph(gl, sin) draws it
// instead of fillText (e.g. from a glyph atlas)
export function drawString(g, s, { font, color, dpr = 1, shift = null, skip = null, glyph = null } = {}) {
  const ns = s.nodes, n = ns.length;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const gl = s.glyphs[i]; if (!gl || gl.ch === ' ') continue;
    const p = ns[i]; if (skip && skip(i, p)) continue;
    const a0 = ns[Math.max(0, i - 1)], a1 = ns[Math.min(n - 1, i + 1)];
    const ang = Math.atan2(a1.y - a0.y, a1.x - a0.x), c = Math.cos(ang), sn = Math.sin(ang);
    const o = shift ? shift(p) : null, x = p.x + (o ? o.x : 0), y = p.y + (o ? o.y : 0);
    g.setTransform(dpr * c, dpr * sn, -dpr * sn, dpr * c, dpr * x, dpr * y);
    if (glyph) glyph(gl, sn, p); else g.fillText(gl.ch, 0, 0);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ── Grab and pull ──
// the closest free (unpinned) letter of any of `strings` within r: { string, node, index } | null
export function nearestNode(strings, x, y, r) {
  let best = null, bd = r;
  for (const s of strings) {
    if (!s) continue;
    s.nodes.forEach((p, i) => { if (p.pin) return; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { string: s, node: p, index: i }; } });
  }
  return best;
}
// length of string between letters i and j
export function arcBetween(s, i, j) { return Math.abs(s.arc[j] - s.arc[i]); }
// how far (in letters) the held point is past the string's length from the anchor
export const stretchBeyond = (anchor, held, arc, F) => (Math.hypot(held.x - anchor.x, held.y - anchor.y) - arc) / F;
// how far (in letters) the held point is off the straight line a→b
export function asideOf(a, b, held, F) {
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  return Math.abs((held.x - a.x) * dy - (held.y - a.y) * dx) / l / F;
}
