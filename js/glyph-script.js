// Unknown scripts — procedural alphabets drawn as peelable lines. A block with `script`:
//
//   script: { font: 'scrawl' | … | 'random', seed: 0, size: 22, lineWidth: 2.2, wobble: 0.04, align: 'center' }
//
// shows its text as signs nobody can read. The text itself stays what it means (the block's
// normal text field). Each word is ONE continuous line (a lineart stroke), so it peels like any
// other drawing in the engine. Within a font a letter is always the same sign, so it can be learnt.
//
// A font = a family (how the pen moves: a handful of moves) + a seed (which letter gets which
// moves, plus slant and proportions). SCRIPT_FONTS is the pool; seed 0 is the font as bundled,
// any other seed deals the same family a new alphabet.
//
// Units: 1 = the script's x-height, y up, the word's line enters and leaves each sign at `join`.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d) => (v === '' || v == null || !Number.isFinite(Number(v)) ? d : Number(v));
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function shuffle(list, rnd) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const ring = (cx, cy, rx, ry, from, to, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const spiral = (cx, cy, r, turns, dir = 1, start = 0.5) => { // in to the centre and back out between its own turns
  const n = Math.round(turns * 14), inn = [], out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = (start + dir * turns * t) * Math.PI * 2, q = r * (1 - t * 0.8); inn.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); }
  for (let i = n; i >= 0; i--) { const t = i / n, a = (start + 0.5 + dir * turns * t) * Math.PI * 2, q = r * (1 - t * 0.8); out.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); }
  return [...inn, ...out];
};

// ── Families: each move is [width, points]; the pen starts at (0, join) and ends at (width, join) ──
const FAMILIES = {
  // the user's sketch: a hurried hand, long flat swashes, little hooks and valleys
  scrawl: { smooth: true, join: 0.42, slant: 0.32, link: 0.2, moves: [
    [1.55, [[0.4, 0.82], [0.95, 1.0], [1.25, 0.86], [0.95, 0.5], [0.72, 0.2], [1.05, 0.2]]],
    [0.95, [[0.16, 0.9], [0.22, 0.35], [0.3, 0.02], [0.62, 0.06], [0.86, 0.95], [0.84, 0.5]]],
    [0.85, [[0.3, 0.98], [0.42, 0.62], [0.2, 0.22], [0.5, 0.0]]],
    [0.75, [[0.28, 0.1], [0.5, 0.75], [0.52, 1.25], [0.42, 0.6], [0.5, 0.2]]],
    [1.1, [[0.35, 0.95], [0.62, 0.8], [0.3, 0.5], [0.66, 0.42], [0.36, 0.02], [0.8, 0.06]]],
    [1.25, [[0.3, 0.7], [0.55, 0.25], [0.85, 0.72], [1.05, 0.3]]]
  ] },
  loops: { smooth: true, join: 0.1, slant: 0.2, link: 0.3, moves: [
    [0.8, ring(0.4, 0.5, 0.3, 0.48, -0.2, 0.75)],
    [0.8, ring(0.4, 0.95, 0.22, 0.95, -0.2, 0.75)],
    [0.8, ring(0.4, -0.45, 0.24, 0.6, 0.2, -0.75)],
    [1.0, [...ring(0.42, 0.62, 0.4, 0.42, -0.2, -1.1, 18)]],
    [0.9, [[0.25, 0.9], [0.45, 1.0], [0.62, 0.9], [0.68, 0.3]]],
    [0.9, [...ring(0.5, 0.28, 0.2, 0.22, -0.25, 0.75), ...ring(0.5, 0.75, 0.16, 0.2, -0.25, 0.75)]]
  ] },
  runes: { smooth: false, join: 0, slant: 0, link: 0.32, moves: [
    [0.7, [[0, 1.2], [0.7, 0.6]]],
    [0.8, [[0.4, 1.2], [0.8, 0]]],
    [0.75, [[0, 1.2], [0.75, 1.2], [0.2, 0.6]]],
    [0.8, [[0.8, 1.2], [0, 1.2], [0.8, 0]]],
    [0.6, [[0, 0.7], [0.6, 1.2], [0.6, 0]]],
    [0.8, [[0.4, 0.6], [0, 1.2], [0.8, 1.2], [0.4, 0.6]]]
  ] },
  // hangs from its own top line
  hanging: { smooth: true, join: 1.1, slant: 0, link: 0.3, moves: [
    [0.7, [[0.35, 1.1], [0.36, 0.5], [0.34, 0], [0.36, 0.5], [0.36, 1.08]]],
    [0.9, [[0.3, 1.1], [0.3, 0.45], [0.55, 0.05], [0.8, 0.35], [0.72, 1.06]]],
    [0.9, [[0.6, 1.1], [0.62, 0.7], [0.2, 0.62], [0.16, 0.2], [0.6, 0.1], [0.66, 0.6], [0.66, 1.06]]],
    [0.85, [[0.3, 1.1], ...ring(0.44, 0.45, 0.26, 0.28, 0.35, 1.35), [0.38, 1.04]]],
    [0.9, [[0.5, 1.1], [0.52, 0.55], [0.2, 0.3], [0.46, -0.1], [0.78, 0.2], [0.56, 0.6], [0.56, 1.06]]],
    [0.8, [[0.4, 1.1], [0.24, 0.72], [0.56, 0.45], [0.24, 0.18], [0.5, -0.1], [0.66, 0.4], [0.6, 1.04]]]
  ] },
  meander: { smooth: false, join: 0, slant: 0, link: 0.26, moves: [
    [0.6, [[0, 1], [0.6, 1]]],
    [0.9, [[0, 1], [0.9, 1], [0.9, 0.35], [0.4, 0.35], [0.4, 0.68], [0.65, 0.68], [0.65, 0]]],
    [0.8, [[0, 0.5], [0.4, 0.5], [0.4, 1], [0.8, 1]]],
    [0.8, [[0, 1], [0.4, 1], [0.4, 0.5], [0.8, 0.5]]],
    [0.6, [[0, -0.55], [0.6, -0.55]]],
    [0.95, [[0.3, 0], [0.3, 0.65], [0, 0.65], [0, 1], [0.95, 1], [0.95, 0.65], [0.65, 0.65], [0.65, 0]]]
  ] },
  tremor: { smooth: false, join: 0.5, slant: 0.06, link: 0.3, moves: [
    [0.34, [[0.12, 1.3], [0.24, -0.1]]],
    [0.34, [[0.12, 0.8], [0.24, 0.2]]],
    [0.34, [[0.12, -0.5], [0.24, 0.75]]],
    [0.62, [[0.1, 0.85], [0.22, 0.1], [0.36, 1.25], [0.5, 0.1]]],
    [0.62, [[0.1, 0.15], [0.24, 0.95], [0.38, -0.4], [0.5, 0.8]]],
    [0.5, [[0.16, 0.5], [0.24, 1.0], [0.34, 0.5]]]
  ] },
  coils: { smooth: true, join: 0.45, slant: 0, link: 0.26, moves: [
    [1.05, spiral(0.52, 0.45, 0.52, 1, 1)],
    [1.05, spiral(0.52, 0.45, 0.52, 1, -1)],
    [0.75, ring(0.37, 0.45, 0.32, 0.36, 0.5, 1.5)],
    [0.8, [[0.2, 0.95], [0.4, 1.1], [0.6, 0.95]]],
    [0.8, [[0.2, -0.05], [0.4, -0.2], [0.6, -0.05]]],
    [0.95, [[0.2, 0.9], [0.42, 0.75], [0.5, 0.1], [0.72, 0.0]]]
  ] },
  // a wire with beads above, below and across it
  beads: { smooth: true, join: 0.4, slant: 0, link: 0.36, moves: [
    [0.5, ring(0.25, 0.68, 0.26, 0.28, -0.25, 0.75)],
    [0.5, ring(0.25, 0.12, 0.26, 0.28, 0.25, -0.75)],
    [0.7, ring(0.35, 0.4, 0.34, 0.36, 0.5, 1.5)],
    [0.6, [...ring(0.3, 0.6, 0.18, 0.2, -0.25, 0.25, 7), ...ring(0.3, 1.02, 0.18, 0.2, -0.25, 0.75), ...ring(0.3, 0.6, 0.18, 0.2, 0.25, 0.75, 7)]],
    [0.6, [...ring(0.3, 0.68, 0.24, 0.28, -0.25, 0.75), ...ring(0.3, 0.12, 0.24, 0.28, 0.25, -0.75)]],
    [0.6, [...ring(0.3, 0.2, 0.18, 0.2, 0.25, -0.25, 7), ...ring(0.3, -0.22, 0.18, 0.2, 0.25, -0.75), ...ring(0.3, 0.2, 0.18, 0.2, -0.25, -0.75, 7)]]
  ] },
  // stems with flags; the pen goes up and comes back down the same stem
  flags: { smooth: false, join: 0, slant: 0, link: 0.34, moves: [
    [0.44, [[0.02, 0], [0.02, 1.35], [0.44, 1.1], [0.02, 0.9], [0.02, 0]]],
    [0.44, [[0.02, 0], [0.02, 1.35], [0.02, 0.7], [0.46, 0.7], [0.02, 0.7], [0.02, 0]]],
    [0.6, [[0.3, 0], [0.3, 0.8], [0, 1.3], [0.3, 0.8], [0.6, 1.3], [0.3, 0.8], [0.3, 0]]],
    [0.6, [[0.3, 0], [0.3, 1.2], [0, 1.2], [0.6, 1.2], [0.3, 1.2], [0.3, 0]]],
    [0.5, [[0.25, 0], [0.25, -0.65], [0.55, -0.4], [0.25, -0.2], [0.25, 0]]],
    [0.6, [[0.3, 0], [0.3, 0.75], [0, 0.75], [0, 1.2], [0.6, 1.2], [0.6, 0.75], [0.3, 0.75], [0.3, 0]]]
  ] },
  // arches and cups
  arches: { smooth: true, join: 0, slant: 0.1, link: 0.3, moves: [
    [0.7, [[0.03, 0.6], [0.35, 1.0], [0.67, 0.6]]],
    [0.7, [[0.05, 0.9], [0.35, 1.7], [0.65, 0.9]]],
    [0.7, [[0.05, -0.4], [0.35, -0.7], [0.65, -0.4]]],
    [0.8, [[0.05, 0.6], [0.3, 1.0], [0.58, 0.6], [0.4, 0.3], [0.2, 0.55], [0.5, 0.95], [0.78, 0.5]]],
    [0.7, [[0.0, 0.8], [0.12, 1.1], [0.2, 0.7], [0.35, 0.35], [0.5, 0.7], [0.58, 1.1], [0.7, 0.8]]],
    [0.9, [[0.2, 0.55], [0.7, 0.9], [0.45, 1.2], [0.2, 0.9], [0.7, 0.55]]]
  ] },
  // folded paper: triangles that cross themselves
  shards: { smooth: false, join: 0.35, slant: 0.08, link: 0.3, moves: [
    [0.8, [[0.7, 1.0], [0.1, 1.0]]],
    [0.8, [[0.4, 1.15], [0.8, 0.0], [0.0, 0.0]]],
    [0.75, [[0.6, -0.3], [0.1, -0.3]]],
    [0.9, [[0.9, 0.95], [0.45, -0.1], [0.0, 0.95]]],
    [0.7, [[0.35, 0.95], [0.7, 0.35], [0.35, -0.25], [0.0, 0.35]]],
    [0.85, [[0.6, 1.2], [0.25, 0.75], [0.75, 0.55], [0.2, -0.1]]]
  ] },
  // thread knots: figure eights and pretzels
  knots: { smooth: true, join: 0.4, slant: 0, link: 0.22, moves: [
    [0.95, Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [0.48 - Math.cos(a) * 0.46, 0.4 + Math.sin(a * 2) * 0.4]; })],
    [0.7, Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [0.35 + Math.sin(a * 2) * 0.3, 0.4 + Math.sin(a) * 0.8]; })],
    [1.0, Array.from({ length: 31 }, (_, i) => { const a = i / 30 * Math.PI * 2; return [0.5 - Math.cos(a) * 0.36 + Math.cos(a * 2) * 0.24 - 0.24, 0.4 + Math.sin(a) * 0.36 + Math.sin(a * 2) * 0.36]; })],
    [0.8, [[0.6, 0.9], [0.4, 1.15], [0.2, 0.9]]],
    [0.8, [[0.6, -0.1], [0.4, -0.4], [0.2, -0.1]]],
    [0.9, [[0.3, 0.75], [0.6, 0.05]]]
  ] }
};

// the pool a sentence's font is picked from
export const SCRIPT_FONTS = [
  { id: 'scrawl', label: 'Scrawl' }, { id: 'loops', label: 'Loops' }, { id: 'runes', label: 'Runes' },
  { id: 'hanging', label: 'Hanging' }, { id: 'meander', label: 'Meander' }, { id: 'tremor', label: 'Tremor' },
  { id: 'coils', label: 'Coils' }, { id: 'beads', label: 'Beads' }, { id: 'flags', label: 'Flags' },
  { id: 'arches', label: 'Arches' }, { id: 'shards', label: 'Shards' }, { id: 'knots', label: 'Knots' }
];
// most used first (Spanish + English): these get the short signs
const LETTERS = [...'eaosnirtldcumphbgyvfqjzñxkw0123456789'];

export function normalizeScript(raw) {
  if (!raw) return null;
  const r = typeof raw === 'object' ? raw : {};
  return {
    font: r.font === 'random' || FAMILIES[r.font] ? r.font : 'scrawl',
    seed: Math.round(clamp(num(r.seed, 0), 0, 999999)),
    size: clamp(num(r.size, 22), 8, 120),
    lineWidth: clamp(num(r.lineWidth, 2.2), 0.5, 10),
    wobble: clamp(num(r.wobble, 0.04), 0, 0.3),
    align: r.align === 'left' ? 'left' : 'center'
  };
}

// 'random' is drawn once per page load and block, so a relayout keeps the same one
const drawn = new Map();
export function resolveFont(script, key = '') {
  if (script.font !== 'random') return { font: script.font, seed: script.seed };
  if (!drawn.has(key)) drawn.set(key, { font: SCRIPT_FONTS[Math.floor(Math.random() * SCRIPT_FONTS.length)].id, seed: 1 + Math.floor(Math.random() * 99999) });
  return drawn.get(key);
}

const alphabets = new Map();
export function makeAlphabet(fontId, seed = 0) {
  const key = `${fontId}|${seed}`;
  if (alphabets.has(key)) return alphabets.get(key);
  const fam = FAMILIES[fontId] || FAMILIES.scrawl, rnd = rng(hash(key));
  const n = fam.moves.length, one = [], two = [];
  for (let a = 0; a < n; a++) { one.push([a]); for (let b = 0; b < n; b++) two.push([a, b]); }
  const combos = [...shuffle(one, rnd), ...shuffle(two, rnd)]; // no two letters share one
  const vary = seed ? 1 : 0;
  const wide = 1 + vary * (rnd() - 0.5) * 0.4, tall = 1 + vary * (rnd() - 0.5) * 0.3, slant = fam.slant + vary * (rnd() - 0.5) * 0.3;
  const signs = {};
  LETTERS.forEach((ch, i) => {
    let x = 0; const pts = [];
    for (const m of combos[i]) {
      const [w, body] = fam.moves[m];
      if (!pts.length) pts.push([0, fam.join]);
      for (const [px, py] of body) pts.push([x + px, py]);
      x += w; pts.push([x, fam.join]);
    }
    signs[ch] = { w: x * wide, pts: pts.map(([px, py]) => [px * wide, fam.join + (py - fam.join) * tall]), moves: combos[i] };
  });
  const out = { signs, smooth: fam.smooth, join: fam.join, slant, link: fam.link * wide };
  alphabets.set(key, out);
  return out;
}

const PUNCT = { // small loose marks after (or before) a word, each its own line
  '.': [[0, 0.02], [0.16, 0]], ',': [[0.12, 0.12], [0, -0.22]], ';': [[0.14, 0.4], [0, -0.22]], ':': [[0, 0.5], [0.02, 0.1]],
  '!': [[0.06, 1.2], [0, 0.1]], '¡': [[0.06, 0.8], [0, -0.3]], '-': [[0, 0.4], [0.4, 0.42]], '…': [[0, 0], [0.7, 0.02]],
  '?': [[0, 0.95], [0.2, 1.2], [0.38, 0.9], [0.14, 0.45], [0.14, 0.05]], '¿': [[0.38, 0.0], [0.18, -0.25], [0, 0.05], [0.24, 0.5], [0.24, 0.9]]
};
const fold = ch => { const c = ch.toLowerCase(); return c === 'ñ' ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };

function smoothPath(p, step) { // Catmull-Rom (centripetal) through the points
  if (p.length < 3) return p;
  const out = [p[0]], d = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p[i + 1];
    const a = d(p0, p1), b = d(p1, p2), c = d(p2, p3), n = Math.max(2, Math.ceil(b * b / step));
    const tan = k => [
      b * ((p1[k] - p0[k]) / a - (p2[k] - p0[k]) / (a + b) + (p2[k] - p1[k]) / b),
      b * ((p2[k] - p1[k]) / b - (p3[k] - p1[k]) / (b + c) + (p3[k] - p2[k]) / c)
    ];
    const [mx1, mx2] = tan(0), [my1, my2] = tan(1);
    for (let j = 1; j <= n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = -2 * t3 + 3 * t2, h4 = t3 - t2;
      out.push([h1 * p1[0] + h2 * mx1 + h3 * p2[0] + h4 * mx2, h1 * p1[1] + h2 * my1 + h3 * p2[1] + h4 * my2]);
    }
  }
  return out;
}

// The scene's drawing scale (like the canvas games): 1 on a 900 px tall drawing, never under .6
export const scriptScale = () => (typeof window === 'undefined' ? 1 : Math.max(0.6, Math.min(window.innerHeight, window.innerWidth * 0.8) / 900));

// Lays the text out in at most maxW px → { width, height, lineWidth, spacing, lines: [[x, y] px…] },
// top-left at 0,0. The lines come in reading order, the same ones at any width.
export function layoutScript(text, rawScript, { maxW = 700, scale = 1, key = '' } = {}) {
  const script = normalizeScript(rawScript) || normalizeScript({});
  const { font, seed } = resolveFont(script, key);
  const abc = makeAlphabet(font, seed), X = script.size * scale;
  const words = [];
  for (const row of String(text || '').replace(/\[\/?[a-z][^\]]*\]/gi, '').split('\n')) {
    const list = row.trim().split(/\s+/).filter(Boolean);
    list.forEach((w, i) => words.push({ w, br: i === 0 && words.length > 0 }));
  }
  const drawnWords = words.map(({ w, br }, wi) => {
    const wob = rng(hash(`${w}|${wi}|${font}`)), lines = [];
    let x = 0, pts = [];
    const flush = () => { if (pts.length > 1) lines.push(abc.smooth ? smoothPath(pts, 0.1) : pts); pts = []; };
    for (const raw of w) {
      const sign = abc.signs[fold(raw)];
      if (sign) {
        if (pts.length) x += abc.link;
        // the hand is never quite the same twice: a slow drift along the sign (not per point, which frays curves)
        const f1 = wob() * 6.3, f2 = wob() * 6.3; let run = 0, was = sign.pts[0];
        for (const p of sign.pts) {
          run += Math.hypot(p[0] - was[0], p[1] - was[1]); was = p;
          pts.push([x + p[0] + Math.sin(run * 2.3 + f1) * script.wobble, p[1] + Math.sin(run * 1.9 + f2) * script.wobble]);
        }
        x += sign.w;
      } else if (PUNCT[raw]) {
        const had = pts.length > 0; flush();
        if (had || lines.length) x += 0.35;
        const m = PUNCT[raw]; lines.push(m.length > 2 ? smoothPath(m.map(([a, b]) => [a + x, b]), 0.1) : m.map(([a, b]) => [a + x, b]));
        x += Math.max(...m.map(q => q[0])) + 0.25;
      }
    }
    flush();
    return { br, w: x, lines: lines.map(l => l.map(([a, b]) => [a + b * abc.slant, b])) };
  }).filter(w => w.lines.length);

  const max = Math.max(4, maxW / X), GAP = 0.85, rows = [[]];
  let cx = 0;
  for (const w of drawnWords) {
    if (rows[rows.length - 1].length && (w.br || cx + GAP + w.w > max)) { rows.push([]); cx = 0; }
    const row = rows[rows.length - 1];
    w.x = row.length ? cx + GAP : 0; cx = w.x + w.w; row.push(w); row.width = cx;
  }
  const ROW = 3, UP = 2.1, DOWN = 0.95, fullW = max * X;
  const lines = [];
  rows.forEach((row, ri) => {
    // a single word wider than the page shrinks to fit rather than running off it
    const fit = Math.min(1, max / Math.max(0.01, row.width || 0)), off = script.align === 'left' ? 0 : (max - (row.width || 0) * fit) / 2;
    for (const w of row) for (const l of w.lines) lines.push(l.map(([a, b]) => [(off + (w.x + a) * fit) * X, (UP + ri * ROW - b * fit) * X]));
  });
  return { width: fullW, height: (UP + (rows.length - 1) * ROW + DOWN) * X, lineWidth: script.lineWidth * scale, spacing: clamp(X / 8, 1.8, 5), lines, font, seed };
}

export const scriptAttachment = () => ({ type: 'lineart', src: null, script: true, strokes: [], strokeResistance: 13, lineWidth: 1, gap: 0, opacity: 1, roughPreset: 'solid' });

// n points at equal distances along the line
function spread(pts, len, n) {
  const out = [pts[0]]; let i = 1, done = 0;
  for (let k = 1; k < n - 1; k++) {
    const at = len * k / (n - 1);
    let d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    while (done + d < at && i < pts.length - 1) { done += d; i++; d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }
    const f = d ? Math.min(1, (at - done) / d) : 0;
    out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// stroke definitions for main.js: one point per node, as fractions of the block's box.
// count: how many nodes each line already has (after a resize), else by its length
export function buildScriptStrokes(geom, ink, count = null) {
  return geom.lines.map((pts, li) => {
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const n = count?.[li] || clamp(Math.round(len / geom.spacing), 4, 600);
    return {
      pathPoints: spread(pts, len, n).map(([x, y]) => [x / geom.width, y / geom.height]),
      nodeCount: n, exactNodes: true,
      starterCount: 1, endStarterCount: 1, lineWidth: geom.lineWidth, color: ink, source: 'manual'
    };
  });
}

// ── Sentences ─────────────────────────────────────────────────────────────────
// Small grammar, the same sentence in both languages: [es, en, plural?]
const WHO = [['mi abuela', 'my grandmother'], ['el perro', 'the dog'], ['la vecina', 'the neighbor'], ['un fantasma', 'a ghost'], ['el cartero', 'the mailman'], ['la luna', 'the moon'], ['nadie', 'nobody'], ['mi sombra', 'my shadow'], ['el dentista', 'the dentist'], ['una paloma', 'a pigeon']];
const DOES = [['esconde', 'hides'], ['se come', 'eats'], ['vende', 'sells'], ['recuerda', 'remembers'], ['pierde', 'loses'], ['dibuja', 'draws'], ['quiere', 'wants'], ['rompe', 'breaks'], ['guarda', 'keeps'], ['roba', 'steals']];
const WHAT = [['una llave', 'a key'], ['tres huevos', 'three eggs'], ['mis zapatos', 'my shoes'], ['la sopa', 'the soup'], ['un secreto', 'a secret'], ['el paraguas', 'the umbrella'], ['tu nombre', 'your name'], ['una carta', 'a letter'], ['el queso', 'the cheese'], ['los domingos', 'the sundays']];
const WHERE = [['en la cocina', 'in the kitchen'], ['debajo de la cama', 'under the bed'], ['cada noche', 'every night'], ['sin hacer ruido', 'without a sound'], ['en el tejado', 'on the roof'], ['otra vez', 'again'], ['cerca del mar', 'near the sea'], ['por la ventana', 'through the window']];
export function generateSentence(seed = Math.floor(Math.random() * 1e9)) {
  const rnd = rng(seed), pick = list => list[Math.floor(rnd() * list.length)];
  const parts = [pick(WHO), pick(DOES), pick(WHAT)];
  if (rnd() < 0.6) parts.push(pick(WHERE));
  return { text: parts.map(p => p[0]).join(' '), textEn: parts.map(p => p[1]).join(' ') };
}
