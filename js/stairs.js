// Staircase — pictures hung on the wall of a staircase (the user's sketch).
//
// A staircase runs down the page: a handrail, four balusters, twelve steps. On the wall hang three
// pictures, each a few lines of poetry hanging side by side under a nail. Grab a line anywhere and
// pull: it peels off the wall letter by letter, like tape. The moment a whole line is off,
// something comes tumbling down the staircase: a suitcase, a box, a sack… and stays where it lands.
// The wall ends up bare (the nails stay) and the foot of the stairs full of baggage.
//
// Everything is ink on the page, in the game scenes' line style (straight strokes between uneven
// corners). The drawing is the sketch, measured (1150 × 1147): it scales as one picture with the
// screen and stands on the bottom edge, which is the floor. Letters and baggage live in one
// letter-world (js/letter-world.js): a line of poetry is a chain of letters, stuck to the wall
// until peeled; a piece of baggage is a rigid outline, the very line that is drawn; the steps are
// solid for both (letters and baggage pass through each other). Nothing is ever taken away: peeled
// lines and baggage pile up and can be picked up.
//
// Config: pieceConfig.stairs (schema: normalizeStairsConfig). createStairsSim is the scene without
// a page (no canvas, no sound), so it can be run and measured on its own.
import { makeSfx } from './ingrown.js';
import { createGlyphAtlas } from './glyph-atlas.js';
import { inkLine as inkLineFx } from './ink-line.js';
import { createLetterWorld, STATIC } from './letter-world.js';

// ?engine=new: the baggage is bodies of the body solver (js/scene-solids.js), loaded only then
let solidsModule = null;
export const loadStairsSolids = () => import('./scene-solids.js').then(m => (solidsModule = m));

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };
const hasText = v => v !== undefined && v !== null && String(v).trim() !== '';
const pick = (raw, key, lang) => (lang === 'en' && hasText(raw?.[key + 'En']) ? raw[key + 'En'] : raw?.[key]);
function rgbArr(hex) {
  const h = String(hex || '').trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return [74, 74, 74];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
const graphemes = text => (typeof Intl !== 'undefined' && Intl.Segmenter
  ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(s => s.segment)
  : Array.from(text));
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const TICK = 120, K = 1.0;       // letters sit one advance apart, on the wall and off it
const LETTER = 2, HARD = 32;     // collision categories in the letter world
// engine 'new': a body's exact faces grip more than the ring's corners did at the same number (pieces then
// stayed up the stairs, one on another): at half of it they come down as far as before
const BODY_GRIP = 0.5;
const LETTER_MASS = 0.25;        // a letter; a suitcase is 30
// baggage lying still (speeds in px a tick at a 900-px drawing): under REST_V for a quarter of a second
// it loses its speed fast (REST_DRAG); under FREEZE_V for a second it stops moving at all, until
// something that moves comes near or a hand takes it
const REST_V = 0.3, REST_WAKE = 0.6, REST_DRAG = 0.9, FREEZE_V = 0.12, FREEZE_T = 1;

// ── The drawing, measured from the sketch (1150 × 1147) ───────────────────────
export const STAIRS_SKETCH = [1150, 1147];
const SK_W = STAIRS_SKETCH[0], SK_H = STAIRS_SKETCH[1];
const USK = SK_H / 900;          // 1 px of a 900-px drawing, in sketch units
export const DEFAULT_STAIRS_SHAPE = {
  // the handrail, top left to bottom right
  rail: [[152, 73], [181, 97], [221, 121], [261, 143], [301, 169], [341, 198], [371, 214], [411, 232], [441, 246], [471, 269], [501, 282], [541, 293], [581, 317], [621, 335], [661, 351], [701, 374], [741, 409], [771, 431], [811, 459], [861, 491], [911, 524], [957, 553]],
  // the four balusters, handrail to step
  balusters: [[[205, 112], [216, 322]], [[374, 214], [375, 416]], [[582, 318], [595, 508]], [[774, 430], [786, 604]]],
  // the steps: the landing, twelve drops (two points round each corner), the last one hanging
  steps: [[124, 263], [158, 264], [166, 270], [167, 286], [173, 291], [212, 291], [219, 297], [220, 315], [227, 321], [258, 319], [267, 324], [270, 342], [277, 348], [313, 348], [319, 354], [320, 365], [327, 371], [362, 372], [372, 379], [376, 409], [383, 416], [436, 416], [443, 423], [446, 437], [453, 444], [484, 445], [490, 451], [493, 494], [500, 505], [516, 509], [592, 510], [599, 516], [601, 532], [608, 539], [658, 542], [665, 548], [666, 559], [673, 566], [706, 568], [714, 574], [718, 594], [726, 601], [778, 602], [783, 608], [784, 627], [792, 636], [846, 639], [857, 646], [860, 658], [859, 680]]
};
// The pictures: x, y = the nail; strands = each stroke of the sketch from the nail (top x, y → bottom
// x, y: where a line starts and which way it hangs; its text decides how long it is). One line of
// text per strand. The texts are lines of "Peel after reading" (Gustavo Chico).
export const DEFAULT_STAIRS_PAINTINGS = [
  { x: 265.5, y: 489.5, strands: [[-33, 12.5, -33, 98.5], [-11.6, 15.5, -5.7, 95.5], [12, 19.5, 17.1, 99.5], [34.9, 23.5, 45.9, 96.5]],
    text: 'ya no sois\npersonas.\nsois tajadas\nde recuerdos.', textEn: "you're no\nlonger people.\nyou're slices\nof memories." },
  { x: 561.5, y: 610.5, strands: [[-84, 18.5, -71.7, 102.5], [-55.8, 18.5, -48.4, 102.5], [-37, 20.5, -27.4, 99.5], [-10.6, 17.5, -9.7, 95.5], [17.5, 15.5, 23, 100.5], [42.3, 13.5, 48.6, 101.5], [72, 17.5, 80.3, 98.5]],
    text: 'esa frase\nestaba\npesando\nen el aire\ncomo si\nfuera\nplomo', textEn: 'that\nsentence\nhung in\nthe air\nas if it\nwere\nlead' },
  { x: 264.5, y: 786.5, strands: [[-69, 18.5, -62, 139.5], [-32.5, 15.5, -26.8, 136.5], [-2.9, 18.5, 6.4, 131.5], [23.9, 24.5, 34.8, 120.5], [60.5, 25.5, 66.3, 125.5]],
    text: 'nada nunca\nos podrá\nseparar,\naunque lo\nintentéis', textEn: 'nothing will\never be able\nto tear you\napart even\nif you try' }
];
const SPAWN_X = 165;             // where baggage comes in, above the top of the stairs (sketch x)

// ── The baggage: one closed ink line each (sketch px about its middle) ────────
const C = (x, y) => ({ x, y, c: 1 }); // a true corner: the ink line always turns here
const arc = (cx, cy, rx, ry, a0, a1, n) => { const out = []; for (let k = 1; k < n; k++) { const a = lerp(a0, a1, k / n); out.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry }); } return out; };
// (parts, for engine 'new': what each collides with, as boxes of the sketch px above. Each part is the hull
// of the ink line's corners inside its box; without it the whole piece is one hull. A collider cut out of
// the jagged line itself had seams that a step's corner caught on, and pieces stayed on the stairs.)
const THINGS = {
  suitcase: { mass: 30, parts: [[-52, -33, 52, 36], [-17, -44, 17, -26]], seed: 211, pts: () => [C(-46, -30), C(-13, -30), C(-13, -39), C(13, -39), C(13, -30), C(46, -30), C(46, 30), C(-46, 30)] },
  box: { mass: 14, seed: 223, pts: () => [C(-31, -28), C(31, -28), C(31, 28), C(-31, 28)] },
  sack: { mass: 18, parts: [[-40, -18, 40, 42], [-19, -42, 19, -11]], seed: 227, step: 8, pts: () => [C(-7, -24), C(-12, -35), C(12, -35), C(7, -24), { x: 17, y: -14 }, { x: 27, y: 2 }, { x: 32, y: 20 }, C(30, 36), C(-30, 36), { x: -32, y: 20 }, { x: -27, y: 2 }, { x: -17, y: -14 }] },
  briefcase: { mass: 12, parts: [[-44, -26, 44, 29], [-15, -35, 15, -19]], seed: 229, pts: () => [C(-38, -23), C(-11, -23), C(-11, -30), C(11, -30), C(11, -23), C(38, -23), C(38, 23), C(-38, 23)] },
  trunk: { mass: 55, seed: 233, pts: () => [C(-58, -20), ...arc(0, -20, 58, 17, Math.PI, TAU, 10), C(58, -20), C(58, 36), C(-58, 36)] },
  hatbox: { mass: 9, parts: [[-35, -28, 35, 36], [-14, -39, 14, -22]], seed: 239, step: 7, pts: () => [C(-11, -25.9), C(-11, -34), C(11, -34), C(11, -25.9), ...arc(0, 2, 30, 30, -1.196, Math.PI + 1.196, 22)] },
  backpack: { mass: 16, seed: 241, step: 9, pts: () => [C(-27, 34), { x: -27, y: -8 }, ...arc(0, -8, 27, 27, Math.PI, TAU, 9), { x: 27, y: -8 }, C(27, 34)] },
  duffel: { mass: 24, parts: [[-57, -25, 57, 26], [-13, -34, 13, -18]], seed: 251, step: 9, pts: () => [C(-10, -22), C(-10, -29), C(10, -29), C(10, -22), { x: 30, y: -22 }, ...arc(30, 0, 22, 22, -Math.PI / 2, Math.PI / 2, 7), { x: 30, y: 22 }, { x: -30, y: 22 }, ...arc(-30, 0, 22, 22, Math.PI / 2, Math.PI * 1.5, 7), { x: -30, y: -22 }] }
};
export const STAIRS_THINGS = Object.keys(THINGS);

// The game scenes' hand-drawn line through P (straight strokes between uneven corners every
// step–2·step, each nudged off the path), but points marked c (the corner of a step, of a
// suitcase) are always corners, so shapes keep their corners. The ends of an open line stay put.
export function inkPath(P, { seed = 1, step = 12, wave = 2.5, u = 1, closed = false } = {}) {
  const src = closed ? [...P, P[0]] : P, n = src.length;
  if (n < 2) return src.map(p => ({ x: p.x, y: p.y }));
  let s = seed % 2147483647 || 1; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const amp = wave * 0.85 * 1.2 * u * (step / 20) * 0.8, out = [];
  const forced = i => i === 0 || i === n - 1 || !!src[i].c;
  for (let i = 0; i < n - 1;) {
    let j = i + 1; while (!forced(j)) j++; // one run, between two true corners
    const cum = [0]; for (let k = i + 1; k <= j; k++) cum.push(cum[cum.length - 1] + Math.hypot(src[k].x - src[k - 1].x, src[k].y - src[k - 1].y));
    const L = cum[cum.length - 1];
    const at = d => { // the point and the normal, d along the run
      let k = 1; while (k < cum.length - 1 && cum[k] < d) k++;
      const a = src[i + k - 1], b = src[i + k], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, t = (d - cum[k - 1]) / Math.max(1e-9, cum[k] - cum[k - 1]);
      return { x: a.x + dx * t, y: a.y + dy * t, nx: -dy / l, ny: dx / l };
    };
    const q0 = at(0), o0 = !closed && i === 0 ? 0 : amp * (rnd() * 2 - 1) * 0.5;
    out.push({ x: q0.x + q0.nx * o0, y: q0.y + q0.ny * o0 });
    for (let d = (step + rnd() * step) * u; d < L - step * u * 0.45; d += (step + rnd() * step) * u) { const q = at(d), o = amp * (rnd() * 2 - 1); out.push({ x: q.x + q.nx * o, y: q.y + q.ny * o }); }
    i = j;
  }
  if (!closed) out.push({ x: src[n - 1].x, y: src[n - 1].y });
  return out;
}

// ── Config ────────────────────────────────────────────────────────────────────
const ptsOk = v => Array.isArray(v) && v.length >= 2 && v.every(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])));
const toPts = v => v.map(p => [Number(p[0]), Number(p[1])]);
function normalizeShape(raw) {
  const d = structuredClone(DEFAULT_STAIRS_SHAPE), r = raw && typeof raw === 'object' ? raw : {};
  if (ptsOk(r.rail)) d.rail = toPts(r.rail);
  if (ptsOk(r.steps)) d.steps = toPts(r.steps);
  if (Array.isArray(r.balusters) && r.balusters.every(ptsOk)) d.balusters = r.balusters.map(toPts);
  return d;
}
const linesOf = t => String(t ?? '').split(/\n+/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
function normalizePainting(raw = {}, lang = 'es') {
  const strands = (Array.isArray(raw.strands) ? raw.strands : []).filter(q => Array.isArray(q) && q.length >= 4 && q.slice(0, 4).every(v => Number.isFinite(Number(v)))).map(q => q.slice(0, 4).map(Number));
  return { x: clamp(num(raw.x, SK_W / 2), -200, SK_W + 200), y: clamp(num(raw.y, SK_H / 2), -200, SK_H + 200), lines: linesOf(pick(raw, 'text', lang)), strands };
}
export function normalizeStairsConfig(raw = {}, lang = 'es') {
  const things = (Array.isArray(raw.things) ? raw.things : String(raw.things ?? '').split(/[\s,]+/)).map(s => String(s).trim().toLowerCase()).filter(s => THINGS[s]);
  return {
    paintings: (Array.isArray(raw.paintings) ? raw.paintings : DEFAULT_STAIRS_PAINTINGS).map(p => normalizePainting(p, lang)),
    things: things.length ? things : STAIRS_THINGS.slice(),  // what falls, in this order, round and round
    fontSize: clamp(num(raw.fontSize, 12), 6, 48),
    fontFamily: String(raw.fontFamily ?? ''),
    bold: raw.bold === undefined || raw.bold === null ? null : Boolean(raw.bold), // null: the scene's text style
    lineWidth: clamp(num(raw.lineWidth, 2.2), 0.5, 12),    // px when the drawing is 900 px tall
    wave: clamp(num(raw.wave, 2.5), 0, 14),                // how uneven the ink lines are
    nailSize: clamp(num(raw.nailSize, 2.6), 0, 12),        // the nails' width (× the line width)
    peelAt: clamp(num(raw.peelAt, 0.5), 0.05, 8),          // how far (letters) past the loose part to pull before the next letter comes off
    peelSpeed: clamp(num(raw.peelSpeed, 30), 1, 120),      // letters a second, at most, however hard the pull
    thingSize: clamp(num(raw.thingSize, 1), 0.3, 3),       // × the size they have next to the sketch's steps
    thingWeight: clamp(num(raw.thingWeight, 1), 0.1, 10),  // × their weight (a suitcase 30, a letter 0.25)
    friction: clamp(num(raw.friction, 0.3), 0, 1.5),       // how much baggage grips the steps, the floor and each other
    thingDrag: clamp(num(raw.thingDrag, 0.998), 0.9, 1),    // how much of its speed baggage keeps each tick (air: 0.97 is the letters' own, and stops it on the steps)
    push: clamp(num(raw.push, 1.6), 0, 8),                 // sideways speed it comes in with (px a tick at a 900-px drawing)
    dropDelay: clamp(num(raw.dropDelay, 0.35), 0, 10),     // seconds between a line coming off and the baggage coming in
    hand: clamp(num(raw.hand, 90), 5, 1000),               // how much the hand can lift (the suitcase weighs 30, the trunk 55)
    gravity: clamp(num(raw.gravity, 1), 0, 3),
    parallax: clamp(num(raw.parallax, 10), 0, 60),
    seed: Math.round(clamp(num(raw.seed, 7), 1, 999999)),  // the same baggage comes in the same way every time
    on: raw.on && typeof raw.on === 'object' ? raw.on : {}, // moment → actions (see emit below), like the events of text scenes
    shape: normalizeShape(raw.shape),
    sound: raw.sound === undefined ? true : Boolean(raw.sound)
  };
}

// ── The scene itself (no page): the stairs, the lines on the wall, the baggage ─
//   dim: { W, H, ox, oy, s, U, F, phone }   (ox, oy, s: sketch → px; U: px of a 900-px drawing; F: letter size)
//   io:  { width(ch) → px, onPop(S, i, p), onPeel(S, p), onBare(), onThing(T), onThud(T, speed),
//          engine: 'new' → the baggage is one body each (await loadStairsSolids() first) }
export function createStairsSim(cfg, dim, io = {}) {
  const { W, H, ox, oy, s, U, F } = dim;
  const px = q => ({ x: ox + q.x * s, y: oy + q.y * s });
  const obj = ([x, y]) => ({ x, y });
  const rnd = mulberry(cfg.seed * 7919 + 13);
  const wallR = cfg.lineWidth * U / 2 + 0.5;
  const inPoly = (ps, x, y) => { let inside = false; for (let i = 0, j = ps.length - 1; i < ps.length; j = i++) { const a = ps[i], b = ps[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside; } return inside; };
  const floorY = H - F * 0.35;     // a letter lying on the floor shows whole (its middle is 0.3 letters above it)

  // the drawing's ink lines, made in sketch units (the same corners on every screen)
  const ink = {
    rail: inkLineFx(cfg.shape.rail.map(obj), { seed: 11, step: 12, wave: cfg.wave, u: USK }).map(px),
    balusters: cfg.shape.balusters.map((b, i) => inkLineFx(b.map(obj), { seed: 31 + i * 7, step: 16, wave: cfg.wave * 0.6, u: USK }).map(px)),
    steps: inkPath(cfg.shape.steps.map(([x, y]) => C(x, y)), { seed: 53, step: 12, wave: cfg.wave, u: USK }).map(px),
    nails: cfg.paintings.map(p => px(p))
  };

  const world = createLetterWorld({ gravity: 0.15 * cfg.gravity * U, damping: 0.97, substeps: dim.phone ? 8 : 10, maxSpeed: 16 * U, bounds: { x0: 0, x1: W, y1: floorY }, edgeFriction: true, sleepEps: 0.15 * U });
  // the steps are solid: segments for every letter and corner, and a fixed point at each of the
  // line's corners so the side of a suitcase can't sink over a step's edge
  const stairsOwner = { kind: 'stairs' };
  for (let i = 0; i < ink.steps.length - 1; i++) world.seg(ink.steps[i], ink.steps[i + 1], wallR);
  for (const q of ink.steps) world.add(q.x, q.y, { r: wallR, mass: 0, friction: cfg.friction, cat: 0, mask: HARD, owner: stairsOwner });

  // (engine 'new': 220 px a metre at a 900-px drawing, so that 9.81 m/s² is the old fall of 0.15 px a tick²)
  const solids = io.engine === 'new' ? solidsModule.createSceneSolids(world, { pxPerMetre: 0.15 * U * TICK * TICK / 9.81, dt: 1 / TICK, maxSpeed: 16 * U }) : null;

  // ── the pictures: each line a chain of letters, stuck to the wall (mass 0) until peeled ──
  const strands = [];
  cfg.paintings.forEach((P, pi) => {
    const nail = ink.nails[pi], n = P.lines.length, geo = [];
    for (let i = 0; i < n; i++) {
      let q = P.strands[i];
      if (!q) { // more lines than strokes: on to the right at the same spacing; no strokes at all: side by side under the nail
        const m = P.strands.length;
        if (m >= 2) { const a = P.strands[m - 2], b = P.strands[m - 1], dx = (b[0] - a[0]) * (i - m + 1); q = [b[0] + dx, b[1], b[2] + dx, b[3]]; }
        else if (m === 1) { const b = P.strands[0], dx = 25 * i; q = [b[0] + dx, b[1], b[2] + dx, b[3]]; }
        else { const x = (i - (n - 1) / 2) * 25; q = [x, 18, x, 100]; }
      }
      geo.push(q);
    }
    // where each hangs (px); neighbours at least 1.2 letters apart, the picture staying centred where it was
    const tops = geo.map(q => ({ x: nail.x + q[0] * s, y: nail.y + q[1] * s, dx: q[2] - q[0], dy: q[3] - q[1] }));
    const mean0 = tops.reduce((a, t) => a + t.x, 0) / Math.max(1, n);
    for (let i = 1; i < n; i++) { const need = F * 1.2 - (tops[i].x - tops[i - 1].x); if (need > 0 && need < F * 1.2) for (let j = i; j < n; j++) tops[j].x += need; }
    const drift = tops.reduce((a, t) => a + t.x, 0) / Math.max(1, n) - mean0; for (const t of tops) t.x -= drift;
    P.lines.forEach((line, si) => {
      const t = tops[si], l = Math.hypot(t.dx, t.dy) || 1, ux = t.dx / l, uy = t.dy / l;
      const glyphs = graphemes(line).map(ch => ({ ch, w: io.width ? io.width(ch) : F * 0.6 }));
      const S = { kind: 'strand', pi, si, text: line, glyphs, nodes: [], home: [], stuck: [], arc: [], left: glyphs.length, peeled: false, ang: Math.atan2(uy, ux) };
      let d = glyphs[0].w / 2;
      glyphs.forEach((gl, i) => {
        if (i) d += (glyphs[i - 1].w + gl.w) / 2 * K;
        const x = t.x + ux * d, y = t.y + uy * d;
        S.arc.push(d); S.home.push({ x, y }); S.stuck.push(true);
        S.nodes.push(world.add(x, y, { r: F * 0.3, mass: 0, friction: 0.5, cat: 0, mask: 0, owner: S, idx: i, hold: 0.9 }));
      });
      for (let i = 0; i < glyphs.length - 1; i++) world.link(S.nodes[i], S.nodes[i + 1], { k: 1, rest: S.arc[i + 1] - S.arc[i] });
      strands.push(S);
    });
  });

  let peeled = 0, dropped = 0, hand = null, lockTick = 0; const queue = [], things = [];
  // a letter comes off the wall: from now on it has weight and touches things
  function unstick(S, i, quiet = false) {
    if (!S.stuck[i]) return;
    S.stuck[i] = false; S.left--;
    // (letters and baggage don't touch: a line of letters wedged between two pieces kept all three moving for ever)
    const p = S.nodes[i]; p.w = 1 / LETTER_MASS; p.cat = LETTER; p.mask = STATIC | LETTER; p.px = p.x; p.py = p.y;
    world.wake();
    if (!quiet) io.onPop?.(S, i, p);
    if (!S.left && !S.peeled) { // the whole line is off: something is on its way down the stairs
      S.peeled = true; peeled++;
      if (!quiet) { queue.push({ t: cfg.dropDelay }); io.onPeel?.(S, p); if (peeled === strands.length) io.onBare?.(); }
    }
  }
  // peeling: the letter next to the loose part comes off once the hand is further from it than the
  // loose letters between them reach, by peelAt letters. One letter at a time (the one pulled
  // hardest of the two sides); true if one came off.
  function peelStep(S, h, T) {
    const n = S.nodes.length; let best = -1, bd = cfg.peelAt;
    for (const dir of [1, -1]) {
      let j = h + dir; while (j >= 0 && j < n && !S.stuck[j]) j += dir;
      if (j < 0 || j >= n) continue;
      const over = (Math.hypot(T.x - S.home[j].x, T.y - S.home[j].y) - Math.abs(S.arc[j] - S.arc[h])) / F;
      if (over > bd) { bd = over; best = j; }
    }
    if (best >= 0) unstick(S, best);
    return best >= 0;
  }

  // ── baggage: a rigid body whose corners are the corners of its ink line ──
  // where its corners are with its middle at (o.cx, o.cy), turned by o.ang
  function outline(name, o) {
    const def = THINGS[name] || THINGS.suitcase, k = s * cfg.thingSize * o.vary;
    const local = inkPath(def.pts(), { seed: def.seed + o.n * 101, step: def.step || 12, wave: cfg.wave, u: USK, closed: true });
    let gx = 0, gy = 0; for (const q of local) { gx += q.x; gy += q.y; } gx /= local.length; gy /= local.length;
    const c = Math.cos(o.ang || 0), sn = Math.sin(o.ang || 0);
    const pts = local.map(q => { const x = (q.x - gx) * k, y = (q.y - gy) * k; return { x: o.cx + x * c - y * sn, y: o.cy + x * sn + y * c }; });
    return { def, pts, at: local };
  }
  // engine 'new': the same piece as one body. Its corners (T.ps) and its pose (T.g, about the middle of its
  // corners, as the old one) are kept up to date so everything that reads them is the same for both.
  function addBody(name, o, { def, pts, at }) {
    const mass = def.mass * cfg.thingWeight * o.vary * o.vary, a0 = o.ang || 0;
    const collide = (def.parts || [[-1e3, -1e3, 1e3, 1e3]]).map(([x0, y0, x1, y1]) => solidsModule.hullOf(pts.filter((_, i) => at[i].x >= x0 && at[i].x <= x1 && at[i].y >= y0 && at[i].y <= y1)));
    const solid = solids.add({ outline: pts, collide, angle: a0, mass, friction: cfg.friction * BODY_GRIP, radius: wallR, drag: cfg.thingDrag, vx: o.vx || 0, vy: o.vy || 0, spin: o.spin || 0 });
    const T = { kind: 'thing', name, n: o.n, vary: o.vary, mass, solid, ps: solid.points, was: solid.points.map(p => ({ x: p.x, y: p.y })), g: { cx: 0, cy: 0, ang: 0 }, a0, vx: o.vx || 0, vy: o.vy || 0, lx: 0, ly: 0, quiet: 0, calm: 0, rest: false, still: 0, frozen: false, sp: 0, lock: 0, ghost: 0 };
    poseBody(T);
    T.R = Math.max(...T.ps.map(p => Math.hypot(p.x - T.g.cx, p.y - T.g.cy)));
    T.lx = T.g.cx; T.ly = T.g.cy;
    things.push(T); world.wake();
    return T;
  }
  function poseBody(T) {
    let x = 0, y = 0; for (const p of T.ps) { x += p.x; y += p.y; }
    T.g.cx = x / T.ps.length; T.g.cy = y / T.ps.length; T.g.ang = T.solid.angle - T.a0;
  }
  function addThing(name, o, shape = outline(name, o)) {
    if (solids) return addBody(name, o, shape);
    const { def, pts } = shape, mass = def.mass * cfg.thingWeight * o.vary * o.vary, m = mass / pts.length;
    const T = { kind: 'thing', name, n: o.n, vary: o.vary, mass, ps: [], g: null, vx: o.vx || 0, vy: o.vy || 0, lx: 0, ly: 0, quiet: 0, calm: 0, rest: false, still: 0, frozen: false, sp: 0, w0: 1 / m, a0: o.ang || 0, links: [], lock: 0, ghost: 0 }; // (a0: how it was turned when made; the group counts its turn from there)
    T.ps = pts.map(q => world.add(q.x, q.y, { r: wallR, mass: m, friction: cfg.friction, cat: 0, mask: STATIC | HARD, owner: T, hold: 0.95, drag: cfg.thingDrag }));
    for (let i = 0; i < T.ps.length; i++) T.links.push(world.link(T.ps[i], T.ps[(i + 1) % T.ps.length], { k: 1, edge: { cat: HARD, r: wallR, owner: T } }));
    T.g = world.group(T.ps, { k: 1 });
    T.R = Math.max(...T.g.r0.map(([x, y]) => Math.hypot(x, y)));
    // sent off, spinning about its middle
    for (const p of T.ps) world.setVel(p, (o.vx || 0) - (o.spin || 0) * (p.y - o.cy), (o.vy || 0) + (o.spin || 0) * (p.x - o.cx));
    T.lx = T.g.cx; T.ly = T.g.cy;
    things.push(T); world.wake();
    return T;
  }
  // Two pieces that hit each other hard enough can end up inside one another, and then they never
  // come apart (they thrash about as one). Looked for four times a second: a piece that has had a
  // corner inside another for two looks in a row stops touching other baggage (the lighter of the
  // two; it still stands on the stairs and the floor) and is eased away until it is clear of every
  // piece, then is solid again.
  const overlap = (A, B) => Math.hypot(A.g.cx - B.g.cx, A.g.cy - B.g.cy) < A.R + B.R && (A.ps.some(p => inPoly(B.ps, p.x, p.y)) || B.ps.some(p => inPoly(A.ps, p.x, p.y)));
  function setGhost(T, on) {
    T.ghost = on ? 1e-9 : 0; T.lock = 0;
    for (const p of T.ps) p.mask = on ? STATIC : STATIC | HARD;
    for (const l of T.links) if (l.edge) l.edge.cat = on ? 0 : HARD;
    if (on) thaw(T);
  }
  function checkLocks() {
    const n = things.length, hit = new Array(n).fill(null);
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (overlap(things[a], things[b])) { hit[a] = hit[a] || things[b]; hit[b] = hit[b] || things[a]; }
    for (let a = 0; a < n; a++) {
      const T = things[a], O = hit[a];
      if (T.ghost) {
        if (!O) { setGhost(T, false); continue; }
        if (T.ghost < 3 && !T.frozen && !(hand && hand.T === T)) { // eased away from the piece it is in, for three seconds at most
          const dx = T.g.cx - O.g.cx, dy = T.g.cy - O.g.cy - 0.3 * T.R, l = Math.hypot(dx, dy) || 1;
          for (const p of T.ps) world.kick(p, dx / l * 0.5 * U, dy / l * 0.5 * U);
        }
        T.ghost += 0.25;
      } else T.lock = O && !O.ghost ? T.lock + 1 : 0;
    }
    for (let a = 0; a < n; a++) {
      const T = things[a], O = hit[a];
      if (T.ghost || T.lock < 2 || !O || O.ghost || O.lock < 2) continue;
      setGhost((hand && hand.T === T) || T.mass > O.mass ? O : T, true);
    }
  }
  // a piece that lay still moves again
  function thaw(T) { if (!T.frozen) return; T.frozen = false; T.still = 0; if (solids) { T.solid.thaw(); return; } for (const p of T.ps) { p.w = T.w0; p.px = p.x; p.py = p.y; } world.wake(); }
  // the next thing comes in from above the page, over the top of the stairs
  function drop() {
    const name = cfg.things[dropped % cfg.things.length], n = dropped++, vary = 0.9 + rnd() * 0.22;
    const R = 75 * s * cfg.thingSize * vary; // clear of the page's top edge whatever it is
    const T = addThing(name, { n, vary, cx: ox + (SPAWN_X + (rnd() - 0.5) * 24) * s, cy: Math.min(0, oy) - R, ang: (rnd() - 0.5) * 0.9,
      vx: cfg.push * U * (0.85 + rnd() * 0.4), vy: 2 * U, spin: 0.012 + rnd() * 0.02 });
    io.onThing?.(T);
    return T;
  }

  // ── the hand ──
  const handF = () => cfg.hand * world.gravity;
  // what a touch at (x, y) takes: the nearest letter within reach, else the baggage it is on (the last to fall first)
  function hitTest(x, y, reach = Math.max(F * 1.1, 16)) {
    let best = null, bd = reach;
    // (a letter still on the wall counts as nearer than a loose one falling past it: the wall is what you came for)
    for (const S of strands) S.nodes.forEach((p, i) => { const d0 = Math.hypot(p.x - x, p.y - y), d = S.stuck[i] ? d0 * 0.6 : d0; if (d0 < reach && d < bd) { bd = d; best = { kind: 'letter', S, i, p }; } });
    if (best) return best;
    for (let k = things.length - 1; k >= 0; k--) {
      const T = things[k]; if (Math.hypot(T.g.cx - x, T.g.cy - y) > T.R + reach) continue;
      let near = null, nd = Infinity; for (const p of T.ps) { const d = Math.hypot(p.x - x, p.y - y); if (d < nd) { nd = d; near = p; } }
      if (inPoly(T.ps, x, y) || nd < reach * 0.75) return { kind: 'thing', T, p: near };
    }
    return null;
  }
  function grab(hit, x, y) {
    release();
    if (hit.kind === 'thing') thaw(hit.T);
    hand = { ...hit, ox: hit.kind === 'thing' ? hit.p.x - x : 0, oy: hit.kind === 'thing' ? hit.p.y - y : 0, x, y, wait: 1 / cfg.peelSpeed };
    if (hit.T?.solid) hand.local = hit.T.solid.toLocal(hit.p.x, hit.p.y); // the corner the hand has
    if (hit.kind === 'letter') unstick(hit.S, hit.i); // the letter under the finger lifts
    moveHand(x, y);
  }
  function moveHand(x, y) { if (!hand) return; hand.x = x; hand.y = y; if (hand.local) return; hand.p.held = { x: x + hand.ox, y: y + hand.oy, f: handF() }; }
  function release() { if (!hand) return; hand.p.held = null; hand = null; }

  function tick() {
    if (hand?.kind === 'letter' && hand.S.left) { hand.wait -= 1 / TICK; if (hand.wait <= 0 && peelStep(hand.S, hand.i, hand)) hand.wait = 1 / cfg.peelSpeed; }
    for (const q of queue) q.t -= 1 / TICK;
    while (queue.length && queue[0].t <= 0) { queue.shift(); drop(); }
    if (solids) {
      for (const T of things) for (let i = 0; i < T.ps.length; i++) { T.was[i].x = T.ps[i].x; T.was[i].y = T.ps[i].y; }
      if (hand?.local) solids.pull(hand.T.solid, hand.local, hand.x + hand.ox, hand.y + hand.oy, handF());
      solids.tick();
      for (const T of things) poseBody(T);
    } else world.step();
    // (bodies have exact contacts and don't end up inside each other: measured, no check for it)
    if (!solids && ++lockTick % 30 === 0 && things.length > 1) checkLocks();
    // a knock: its speed changed at once (it hit a step, the floor, another piece)
    for (const T of things) {
      const vx = T.g.cx - T.lx, vy = T.g.cy - T.ly, dv = Math.hypot(vx - T.vx, vy - T.vy);
      T.lx = T.g.cx; T.ly = T.g.cy; T.vx = vx; T.vy = vy;
      if (T.quiet > 0) T.quiet -= 1 / TICK;
      else if (dv > 0.55 * U && !(hand && hand.T === T)) { T.quiet = 0.07; io.onThud?.(T, dv / U); }
      // lying still: a piece that has barely moved for a quarter of a second stops for good (a pile
      // that loses nothing to the air hums for ever); it goes again as soon as something moves it
      if (T.frozen) continue;
      let sp = 0;
      if (solids) T.ps.forEach((p, i) => { sp = Math.max(sp, Math.abs(p.x - T.was[i].x) + Math.abs(p.y - T.was[i].y)); });
      else for (const p of T.ps) { const d = Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy); if (d > sp) sp = d; }
      T.sp = sp;
      const was = T.rest, held = hand && hand.T === T;
      if (T.rest ? sp > REST_WAKE * U || held : false) { T.rest = false; T.calm = 0; }
      else if (!T.rest) { T.calm = sp < REST_V * U && !held ? T.calm + 1 / TICK : 0; if (T.calm > 0.25) T.rest = true; }
      if (T.rest !== was && solids) T.solid.setDrag(T.rest ? REST_DRAG : cfg.thingDrag);
      else if (T.rest !== was) for (const p of T.ps) p.drag = T.rest ? REST_DRAG : cfg.thingDrag;
      T.still = T.rest && sp < FREEZE_V * U ? T.still + 1 / TICK : 0;
      if (T.still > FREEZE_T && solids) { T.frozen = true; T.solid.freeze(); }
      else if (T.still > FREEZE_T) { T.frozen = true; for (const p of T.ps) { p.w = 0; p.px = p.x; p.py = p.y; } }
    }
    // anything that moves (falling, in a hand, or creeping along under another) wakes the still pieces it comes near
    // (bodies: a frozen one is truly immovable, so the hand wakes the whole heap its piece is in, not only the
    // pieces next to it; else a woken neighbour pressed against a frozen one could never move to wake it)
    if (solids && hand?.T) {
      const heap = [hand.T];
      for (const M of heap) for (const T of things) if (!heap.includes(T) && Math.hypot(T.g.cx - M.g.cx, T.g.cy - M.g.cy) < T.R + M.R + 4 * U) { heap.push(T); thaw(T); }
    }
    for (const M of things) {
      if (M.frozen || (M.rest && M.sp < FREEZE_V * U && !(hand && hand.T === M))) continue;
      for (const T of things) if (T.frozen && Math.hypot(T.g.cx - M.g.cx, T.g.cy - M.g.cy) < T.R + M.R + 4 * U) thaw(T);
    }
  }

  // what a resize keeps: which letters are off the wall and where they lie, and every piece of
  // baggage, all in sketch units
  function snapshot() {
    const sk = p => [(p.x - ox) / s, (p.y - oy) / s];
    return {
      strands: strands.map(S => ({ text: S.text, stuck: S.stuck.slice(), at: S.nodes.map(sk) })),
      things: things.map(T => ({ name: T.name, n: T.n, vary: T.vary, at: sk({ x: T.g.cx, y: T.g.cy }), ang: T.a0 + T.g.ang })),
      dropped, queue: queue.map(q => q.t)
    };
  }
  function restore(snap) {
    if (!snap) return;
    (snap.strands || []).forEach((o, k) => {
      const S = strands[k]; if (!S || S.text !== o.text) return;
      o.stuck.forEach((st, i) => { if (!st && S.nodes[i]) { unstick(S, i, true); const q = px({ x: o.at[i][0], y: o.at[i][1] }), p = S.nodes[i]; p.x = p.px = clamp(q.x, p.r, W - p.r); p.y = p.py = Math.min(q.y, floorY - p.r); } });
    });
    // baggage goes back where it lay; a piece the new page has no room for (it lay beyond what is now a
    // wall) comes down again from above the page, one over the other (put on the wall they would all
    // sit inside each other)
    const late = [];
    for (const o of snap.things || []) {
      const q = px({ x: o.at[0], y: o.at[1] }), at = { n: o.n, vary: o.vary, cx: q.x, cy: Math.min(q.y, floorY), ang: o.ang }, shape = outline(o.name, at);
      if (shape.pts.some(p => p.x < -2 * U || p.x > W + 2 * U)) late.push({ o, x: q.x }); else addThing(o.name, at, shape);
    }
    let y = Math.min(0, oy);
    for (const { o, x } of late) { const R = 75 * s * cfg.thingSize * o.vary; y -= R; addThing(o.name, { n: o.n, vary: o.vary, cx: clamp(x, R, W - R), cy: y, ang: o.ang, vy: 2 * U }); y -= R; }
    dropped = snap.dropped || 0; for (const t of snap.queue || []) queue.push({ t });
  }

  return {
    world, ink, strands, things, queue, wallR, floorY, solids,
    get peeled() { return peeled; }, get dropped() { return dropped; }, get hand() { return hand; },
    tick, hitTest, grab, moveHand, release, unstick, drop, snapshot, restore
  };
}

// ── Game ──────────────────────────────────────────────────────────────────────
export function createStairsGame(host, rawConfig, hooks = {}) {
  const lang = hooks.lang === 'en' ? 'en' : 'es';
  const cfg = normalizeStairsConfig(rawConfig || {}, lang);
  const fontFamily = cfg.fontFamily ? (/,|^(monospace|serif|sans-serif)$/.test(cfg.fontFamily) ? cfg.fontFamily : `"${cfg.fontFamily}", Georgia, serif`) : (hooks.fontFamily || "'EB Garamond', Georgia, serif");
  const BOLD = cfg.bold ?? Boolean(hooks.bold); // the panel's own choice, else the scene's text style
  let INK = rgbArr(hooks.ink || '#4a4a4a'), INK_S = `rgb(${INK.join(',')})`;
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d');
  const atlas = createGlyphAtlas(); // letters drawn once, then copied (fillText every frame was the cost)
  const font = px => `${BOLD ? 'bold ' : ''}${Math.max(4, px).toFixed(1)}px ${fontFamily}`;

  let W = 1, H = 1, DPR = 1, U = 1, F = 12, ox = 0, oy = 0, s = 1, sim = null, ptr = null;
  let alive = true, visible = true, raf = 0, last = performance.now(), acc = 0, sleepTicks = 0;

  // a moment of the game runs the actions set for it in cfg.on (sound, shake, nextScene…, the events
  // system's actions); returns how many ran
  function emit(moment, p) {
    const list = [].concat(cfg.on?.[moment] || []).filter(a => a && a.type);
    for (const a of list) { try { hooks.runAction?.(a, p || { x: W / 2, y: H / 2 }); } catch (e) { console.warn('action failed', moment, e); } }
    return list.length;
  }
  const engine = hooks.engine === 'new' ? 'new' : 'old';
  const loading = () => engine === 'new' && !solidsModule; // the bodies' modules are still on their way
  if (loading()) loadStairsSolids().catch(e => console.warn('stairs: the bodies did not load', e));
  function build(snap = null) {
    if (ptr) { ptr = null; cv.style.cursor = ''; }
    g.font = font(F);
    const widths = new Map(), width = ch => { let w = widths.get(ch); if (w === undefined) { g.font = font(F); w = g.measureText(ch).width; widths.set(ch, w); } return w; };
    const phone = W < 760 || Boolean(globalThis.matchMedia?.('(pointer: coarse)')?.matches);
    sim = createStairsSim(cfg, { W, H, ox, oy, s, U, F, phone }, {
      width, engine,
      // a letter comes unstuck: a dry tick; the last of a line: it lets go
      onPop: () => sfx.burst(2300 + Math.random() * 1500, 0.014, 0.09, 0, 2.5),
      onPeel: (S, p) => { sfx.burst(1500, 0.06, 0.13, 0, 1.2); emit('peel', p); },
      onBare: () => emit('bare'),
      onThing: T => emit('thing', { x: T.g.cx, y: Math.max(0, T.g.cy) }),
      // a knock on a step: lower and longer the heavier the piece, louder the harder it lands
      onThud: (T, v) => { const k = clamp(v / 5), big = clamp(T.mass / 55); sfx.burst(lerp(420, 160, big), 0.05 + 0.05 * big, 0.42 * k, 0, 0.9); sfx.beep(lerp(150, 72, big), lerp(88, 44, big), 0.1, 'sine', 0.24 * k); }
    });
    sim.restore(snap);
  }

  // ── Parallax (drawing only): nearer the top shifts more ──
  let parX = 0, parY = 0, parTX = 0, parTY = 0;
  const parK = y => 1 - 0.75 * clamp(y / Math.max(1, H));
  const PX = y => parX * parK(y), PY = y => parY * parK(y);
  const onParMove = e => {
    if (e.pointerType !== 'mouse') return;
    const a = cfg.parallax * U;
    parTX = -(e.clientX / Math.max(1, innerWidth) - 0.5) * 2 * a; parTY = -(e.clientY / Math.max(1, innerHeight) - 0.5) * 2 * a * 0.6;
  };
  if (cfg.parallax) window.addEventListener('pointermove', onParMove, { passive: true });

  // ── Draw ──
  function strokePts(P, close = false) {
    g.beginPath();
    for (let i = 0; i < P.length; i++) { const p = P[i], x = p.x + PX(p.y), y = p.y + PY(p.y); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    if (close) g.closePath();
    g.stroke();
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    parX += (parTX - parX) * 0.06; parY += (parTY - parY) * 0.06;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.strokeStyle = INK_S; g.fillStyle = INK_S; g.lineWidth = cfg.lineWidth * U; g.lineCap = 'round'; g.lineJoin = 'round';
    // the staircase
    strokePts(sim.ink.rail); for (const b of sim.ink.balusters) strokePts(b); strokePts(sim.ink.steps);
    // the nails
    const nr = cfg.nailSize * cfg.lineWidth * U / 2;
    if (nr > 0) for (const q of sim.ink.nails) { g.beginPath(); g.arc(q.x + PX(q.y), q.y + PY(q.y), nr, 0, TAU); g.fill(); }
    // the baggage
    for (const T of sim.things) strokePts(T.ps, true);
    // the lines of poetry, each letter turned along its line
    const f = font(F);
    g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const S of sim.strands) {
      const ns = S.nodes, n = ns.length;
      for (let i = 0; i < n; i++) {
        const gl = S.glyphs[i]; if (gl.ch === ' ') continue;
        const p = ns[i], a0 = ns[Math.max(0, i - 1)], a1 = ns[Math.min(n - 1, i + 1)];
        const ang = n > 1 ? Math.atan2(a1.y - a0.y, a1.x - a0.x) : S.ang, c = Math.cos(ang), sn = Math.sin(ang);
        g.setTransform(DPR * c, DPR * sn, -DPR * sn, DPR * c, DPR * (p.x + PX(p.y)), DPR * (p.y + PY(p.y)));
        atlas.draw(g, gl.ch, f, INK_S, DPR, Math.abs(sn) > 0.02);
      }
    }
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return { x: x - PX(y), y: y - PY(y) }; };
  cv.addEventListener('pointerdown', e => {
    if (!alive || ptr || !sim) return;
    const t = local(e), hit = sim.hitTest(t.x, t.y);
    if (!hit) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    ptr = { id: e.pointerId, kind: hit.kind };
    sim.grab(hit, t.x, t.y);
    cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', e => {
    if (!sim) return;
    const t = local(e);
    if (!ptr) { const c = sim.hitTest(t.x, t.y) ? 'grab' : ''; if (cv.style.cursor !== c) cv.style.cursor = c; return; }
    if (e.pointerId !== ptr.id) return;
    sim.moveHand(t.x, t.y);
  });
  const release = e => {
    if (!ptr || (e && e.pointerId !== ptr.id)) return;
    sim?.release(); ptr = null; cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('contextmenu', e => e.preventDefault());

  // ── Size: one screen. The sketch fits the screen whole and stands on its bottom edge (the floor);
  // letters and lines scale with it. A resize keeps what has happened (lines off the wall, baggage). ──
  function resize(fresh = false) {
    const vh = Math.max(240, window.innerHeight); // (phones on their side are ~360–430 tall)
    if (Math.abs(host.clientHeight - vh) > 1) host.style.height = `${vh}px`;
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2 || loading()) return false;
    if (nw === W && nh === H && sim && !fresh) return true;
    const snap = sim && !fresh ? sim.snapshot() : null;
    W = nw; H = nh; DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const boxH = Math.min(H, W * SK_H / SK_W);
    s = boxH / SK_H; ox = (W - SK_W * s) / 2; oy = H - boxH;
    U = boxH / 900;
    F = cfg.fontSize * Math.max(0.6, 1.15 * U);
    build(snap);
    return true;
  }
  function frame(now) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (!alive) return;
    if (!host.isConnected) { destroy(); return; }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    raf = requestAnimationFrame(frame);
    if (!visible) {
      if (++sleepTicks % 30 === 0) { const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; }
      if (!visible) return;
    }
    if (!resize()) return;
    acc += dt * TICK; let n = 0;
    while (acc >= 1 && n < 10) { acc -= 1; n++; sim.tick(); }
    if (acc > 3) acc = 0;
    draw();
  }
  let io = null;
  try {
    io = new IntersectionObserver(es => { for (const en of es) { visible = en.isIntersecting; if (visible && !raf && alive) { last = performance.now(); frame(last); } } });
    io.observe(host);
  } catch (_) {}
  function destroy() { if (!alive) return; alive = false; if (raf) cancelAnimationFrame(raf); io?.disconnect(); window.removeEventListener('pointermove', onParMove); sfx.close(); cv.remove(); }
  raf = requestAnimationFrame(frame);

  const xy = p => ({ x: Math.round(p.x), y: Math.round(p.y) });
  return {
    destroy,
    restart: () => { resize(true); hooks.onRestart?.(); },
    // the scene's ink changed (a colour scheme): the same game goes on in the new colour
    setInk(ink) { INK = rgbArr(ink); INK_S = `rgb(${INK.join(',')})`; },
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) frame(performance.now()); },
    // plain numbers for tests
    debug: () => {
      if (!sim) return null;
      let vmax = 0, nan = 0; for (const p of sim.world.particles) { if (!Number.isFinite(p.x + p.y)) nan++; const v = sim.world.vel(p), sp = Math.hypot(v.x, v.y); if (sp > vmax) vmax = sp; }
      for (const b of sim.solids?.list || []) { if (!Number.isFinite(b.x + b.y + b.angle)) nan++; const v = b.velocity(), sp = Math.hypot(v.vx, v.vy); if (sp > vmax) vmax = sp; }
      return {
        W, H, F, U, box: { ox, oy, s }, lines: sim.strands.length, peeled: sim.peeled, dropped: sim.dropped, queued: sim.queue.length,
        asleep: sim.world.asleep(), particles: sim.world.particles.length, vmax, nan, ptr: ptr?.kind || null, par: { x: parX, y: parY },
        strands: sim.strands.map(S => ({ pi: S.pi, text: S.text, n: S.nodes.length, left: S.left, peeled: S.peeled, top: xy(S.nodes[0]), end: xy(S.nodes[S.nodes.length - 1]), home: xy(S.home[S.home.length - 1]) })),
        things: sim.things.map(T => ({ name: T.name, x: Math.round(T.g.cx), y: Math.round(T.g.cy), ang: +(T.a0 + T.g.ang).toFixed(2), mass: +T.mass.toFixed(1), R: Math.round(T.R), still: T.frozen, ghost: T.ghost > 0 })),
        nails: sim.ink.nails.map(xy), steps: [xy(sim.ink.steps[0]), xy(sim.ink.steps[sim.ink.steps.length - 1])], stepCorners: sim.ink.steps.length, floor: Math.round(sim.floorY)
      };
    }
  };
}
