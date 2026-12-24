// Tapeworm — "take enough of something and the whole piece comes down".
//
// One ink line runs across the page and rises to a sharp crack. The tapeworm, a
// strand of text, starts hidden inside, above the crack (it can start empty).
// Short hairs grow from the line, each one a short word. Pluck a hair (grab it and
// pull it away from the line) and the tapeworm lurches further out: a share of its
// own text (all of it is out with two hairs still left), and, with addPlucked
// (default), first the plucked word itself, which joins it right at the crack. So what hangs in the
// end is the text remixed with everything you plucked, in your order. Pluck every
// hair and, after a moment to read it, it lets go and the line crumbles. With
// more tapeworms (config `then`: more texts), the plucks are split evenly between
// them: once one is all out it falls and the next one starts inside, and the
// line crumbles after the last.
//
// Everything is ink on the page and every letter is a node of a Verlet chain
// with PeelType's letter physics (120 Hz, gravity 0.15, damping 0.97, 1.2×
// spacing), reading along its strand. Fallen pieces can be picked up again.
//
// Config: pieceConfig.tapeworm (schema: normalizeTapewormConfig). The game owns
// one full-bleed canvas and its rAF loop, and sleeps while off-screen.
import { makeSfx } from './ingrown.js';
import { createTremble, gapeWeight } from './line-fx.js';
import { createGlyphAtlas } from './glyph-atlas.js';
import { createLetterWorld } from './letter-world.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fr = (a, b) => a + (b - a) * Math.random();
const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };
const pick = (raw, key, lang) => (lang === 'en' && raw?.[key + 'En'] !== undefined && String(raw[key + 'En']).trim() !== '' ? raw[key + 'En'] : raw?.[key]);
function rgbArr(hex) {
  const h = String(hex || '').trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return [74, 74, 74];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
const TICK = 120, DAMP = 0.97, ITER = 8, K = 1.2, ANGLE_EASE = 0.94;
const KW = 1.0; // the tapeworm itself hangs tighter, so it reads as one body
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

// a bat-wing line: up at both corners, down in two dips, up to a peak in the middle
export const DEFAULT_TAPEWORM_CURVE = [[0.13, 0.17], [0.18, 0.24], [0.24, 0.29], [0.32, 0.32], [0.4, 0.31], [0.46, 0.26], [0.5, 0.18], [0.54, 0.26], [0.6, 0.31], [0.68, 0.32], [0.76, 0.29], [0.82, 0.24], [0.87, 0.17]];

// ── Config ────────────────────────────────────────────────────────────────────
export function normalizeTapewormConfig(raw = {}, lang = 'es') {
  const curve = (Array.isArray(raw.curve) ? raw.curve : []).filter(p => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1])).map(p => [clamp(+p[0], -0.2, 1.2), clamp(+p[1], -0.2, 1.2)]);
  const opt = (v, a, b) => (v === undefined || v === null || v === '' ? null : clamp(num(v, 0), a, b));
  const normHairs = list => (Array.isArray(list) ? list : []).map(h => ({
    text: String(pick(h, 'text', lang) ?? '').replace(/\s+/g, ' ').trim(),
    at: clamp(num(h.at, 0.5), 0, 1),
    side: h.side === 'above' ? 'above' : 'below',
    lean: opt(h.lean, -80, 80),
    curl: opt(h.curl, -180, 180),
    angle: opt(h.angle, -360, 360), // a fixed direction on the page (degrees, -90 = straight up) instead of out of the line
    sink: clamp(num(h.sink, 0), -3, 3) // >0: part of the hair starts past the line (its word crosses it); <0: it sits a little away from the line, on the skin
  })); // empty ones are kept (and skipped when built) so indices match the editor's list
  const hairs = normHairs(raw.hairs), text = String(pick(raw, 'text', lang) ?? '').replace(/\s+/g, ' ').trim();
  // the tapeworms, one after another: this one, then each of `then`
  const stages = [{ text }, ...(Array.isArray(raw.then) ? raw.then : []).filter(t => t && typeof t === 'object').map(t => ({
    text: String(pick(t, 'text', lang) ?? '').replace(/\s+/g, ' ').trim()
  }))];
  return {
    stages,
    height: clamp(num(raw.height, 0), 0, 6000),
    text,
    fontSize: clamp(num(raw.fontSize, 20), 8, 48),
    hairScale: clamp(num(raw.hairScale, 0.85), 0.4, 1.5),
    fontFamily: String(raw.fontFamily ?? ''),
    bold: Boolean(raw.bold), // bold letters (worm and hairs)
    ink: String(raw.ink || ''),
    curve: curve.length >= 2 ? curve : DEFAULT_TAPEWORM_CURVE.map(p => p.slice()),
    pointy: raw.pointy !== false,
    wave: clamp(num(raw.wave, 3), 0, 14),
    lineWidth: clamp(num(raw.lineWidth, 1.8), 0.5, 12),
    // line effects (js/line-fx.js): the crack gaping while the tapeworm inches down, a cheek trembling on a pluck
    gape: clamp(num(raw.gape, 0.55), 0, 3),            // how far the crack's sides part (× letter size)
    gapeWidth: clamp(num(raw.gapeWidth, 9), 1, 60),    // how far along the line it reaches (line samples)
    tremble: clamp(num(raw.tremble, 1), 0, 6),         // how strong a cheek trembles
    trembleSpeed: clamp(num(raw.trembleSpeed, 3), 0.2, 20), // shivers per second
    trembleTime: clamp(num(raw.trembleTime, 1.9), 0.1, 20), // seconds until it calms down // the butt line's thickness, px when the drawing is 900px tall (it scales with the drawing, so it looks the same on every screen)
    anchor: raw.anchor === undefined || raw.anchor === null || raw.anchor === '' ? null : clamp(num(raw.anchor, 0.5), 0, 1),
    hairs,
    collapseAfter: raw.collapseAfter === undefined || raw.collapseAfter === null || raw.collapseAfter === '' ? null : Math.max(1, Math.round(num(raw.collapseAfter, 5))),
    outWithLeft: clamp(Math.round(num(raw.outWithLeft, 2)), 0, 50),
    faceLeft: Boolean(raw.faceLeft), // the tapeworm's letters face left and it reads bottom to top (its start comes out first)
    tracking: clamp(num(raw.tracking, 1), 0.6, 1.4), // letter spacing (×)
    addPlucked: raw.addPlucked !== false,
    fitHeight: raw.fitHeight !== false, // grow the area so the whole tapeworm hangs free (or stay one screen)
    hole: Boolean(raw.hole), holeWidth: clamp(num(raw.holeWidth, 0.34), 0.08, 0.9), // a hole in the floor under the crack // plucked words join the tapeworm (or only let more of it out)
    gravity: clamp(num(raw.gravity, 1), 0, 3),
    sound: raw.sound === undefined ? true : Boolean(raw.sound),
    // pull the tapeworm hard and let go: it whips the butt, a scream, a second of static, and the
    // poem starts over
    whipFail: Boolean(raw.whipFail),
    whipStatic: raw.whipStatic !== false, // after the whip: a second of static snow and the poem starts over (false: just the whip and the scream)
    hairUpright: Boolean(raw.hairUpright), // hairs written vertically: upright letters stacked along the hair
    parallax: clamp(num(raw.parallax, 0), 0, 60), // the scene shifts a little with the cursor (px at the top, when the drawing is 900px tall)
    whipSound: String(raw.whipSound ?? 'sounds/tapeworm-whip.mp3'), painSound: String(raw.painSound ?? 'sounds/tapeworm-pain.mp3'),
    on: raw.on && typeof raw.on === 'object' ? raw.on : {}, // moment → actions (see emit below), like the events of text scenes
    ...(raw.onCollapse ? { onCollapse: raw.onCollapse } : {})
  };
}

const graphemes = text => (typeof Intl !== 'undefined' && Intl.Segmenter
  ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(s => s.segment)
  : Array.from(text));

// ── Game ──────────────────────────────────────────────────────────────────────
export function createTapewormGame(host, rawConfig, hooks = {}) {
  const lang = hooks.lang === 'en' ? 'en' : 'es';
  const onWorld = hooks.letters === 'new'; // the tapeworm's, the hairs' and the loose pieces' letters in the shared letter world (?letters=old in the link: this file's own older loop)
  let cfg = normalizeTapewormConfig(rawConfig || {}, lang);
  // fontFamily: one family name, or a whole CSS stack (e.g. 'ui-monospace, Menlo, monospace')
  const fontFamily = cfg.fontFamily ? (/,|^(monospace|serif|sans-serif)$/.test(cfg.fontFamily) ? cfg.fontFamily : `"${cfg.fontFamily}", Georgia, serif`) : (hooks.fontFamily || "'EB Garamond', Georgia, serif");
  let INK, INK_S, HOLE, HOLE_INK; // inside the hole everything is inverted: white on black, or a colour scheme's paper on its ink
  function setInk(ink, paper) {
    INK = rgbArr((!paper && cfg.ink) || ink || '#4a4a4a'); INK_S = `rgb(${INK.join(',')})`;
    HOLE = paper || INK[0] + INK[1] + INK[2] < 51 ? INK_S : '#111'; HOLE_INK = paper || '#ffffff'; // near-black (as black as the ink, if that is darker)
  }
  setInk(hooks.ink, hooks.paper);
  const KWt = KW * cfg.tracking, Kt = K * cfg.tracking; // spacing along the tapeworm / the hairs
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d');

  let W = 1, H = 1, DPR = 1, S = 1, F = 20, alive = true, visible = true, raf = 0, last = performance.now(), sleepTicks = 0, acc = 0, tickNo = 0;
  let curvePts = [], curve = null, worm = null, hairs = [], strands = [], plucked = 0, collapsed = false, collapseT = 0, ptr = null, shake = 0;
  const lastStage = cfg.stages.length - 1, startStage = () => clamp(Math.round(hooks.startStage?.() || 0), 0, lastStage);
  let stage = startStage();
  let crackIdx = 0, curveN = [], gape = 0, lineMoved = false; // crack gape
  const cheeks = [createTremble(), createTremble()]; // the left and right cheek's tremble (js/line-fx.js)
  const ST = () => cfg.stages[stage];
  let editTool = 'off', editDrag = null, editSel = -1;
  const parts = [];
  let impact = 0, lastTap = 0;
  const font = px => `${cfg.bold ? 'bold ' : ''}${Math.max(4, px).toFixed(1)}px ${fontFamily}`;
  const atlas = createGlyphAtlas(); // letters drawn once, then copied (fillText every frame was the cost)

  function measure(text, px) {
    g.font = font(px);
    const track = px * 0.03; let s = 0;
    const out = graphemes(text).map(ch => { const w = g.measureText(ch).width + track; const o = { ch, w, sc: s + w / 2 }; s += w; return o; });
    return { glyphs: out, L: s };
  }

  // ── The line: control points smoothed (Catmull-Rom), then sampled every ~7px ──
  // The curve's y is measured against a box no taller than .8 × the width, so the line keeps the
  // proportions it was drawn with on tall phone screens (and sits a little lower there).
  // (The box is one screen tall even when the area is taller, so the tapeworm has room to hang.)
  let VH = 1;
  const boxH = () => Math.min(VH, W * 0.8), boxTop = () => Math.max(0, (VH - boxH()) * 0.25);
  // the drawing keeps its shape on every screen: as wide as the page when the page is narrow,
  // centred (and no wider than its height allows) on a wide one
  const boxW = () => boxH() / 0.8;
  const toPx = ([x, y]) => ({ x: W / 2 + (x - 0.5) * boxW(), y: boxTop() + y * boxH() });
  const fromPx = (x, y) => [+((x - W / 2) / boxW() + 0.5).toFixed(4), +((y - boxTop()) / boxH()).toFixed(4)];
  // The crack: a control point where the line comes to a sharp point instead of a curve. By
  // default the highest control point away from the ends; with an anchor set, the control
  // point nearest to it.
  function crackCtrl(P) {
    if (!cfg.pointy || P.length < 3) return -1;
    if (cfg.anchor !== null) {
      const smooth = sampleCurve(-1), q = smooth[clamp(Math.round(cfg.anchor * (smooth.length - 1)), 0, smooth.length - 1)];
      let bi = -1, bd = 30; P.forEach((p, i) => { const d = Math.hypot(p.x - q.x, p.y - q.y); if (i > 0 && i < P.length - 1 && d < bd) { bd = d; bi = i; } });
      return bi;
    }
    let bi = -1, by = Infinity;
    for (let i = 1; i < P.length - 1; i++) { const f = i / (P.length - 1); if (f >= 0.2 && f <= 0.8 && P[i].y < by) { by = P[i].y; bi = i; } }
    return bi;
  }
  let crackSample = -1;
  function sampleCurve(sharp) {
    const P = cfg.curve.map(toPx), out = [], top = sharp === undefined;
    if (sharp === undefined) { crackSample = -1; sharp = crackCtrl(P); }
    let sharpRaw = -1;
    for (let i = 0; i < P.length - 1; i++) {
      // at the sharp point the curve arrives and leaves along its neighbours (no rounding)
      const p0 = i === sharp ? P[i] : P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = i + 1 === sharp ? P[i + 1] : P[Math.min(P.length - 1, i + 2)];
      if (i === sharp) sharpRaw = out.length;
      const n = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 4));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push({
          x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
          y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
        });
      }
    }
    out.push({ ...P[P.length - 1] });
    // resample evenly, keeping the sharp point itself
    const step = 7 * boxH() / 900, res = [out[0]]; let carry = 0, sharpRes = -1; // same number of points on every screen
    for (let i = 1; i < out.length; i++) {
      const a = out[i - 1], b = out[i], d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 1e-6) continue;
      let t = step - carry;
      while (t <= d) { res.push({ x: a.x + (b.x - a.x) * t / d, y: a.y + (b.y - a.y) * t / d }); t += step; }
      carry = d - (t - step);
      if (i === sharpRaw) { if (carry > 2) res.push({ x: b.x, y: b.y }); else res[res.length - 1] = { x: b.x, y: b.y }; sharpRes = res.length - 1; carry = 0; }
    }
    if (Math.hypot(res[res.length - 1].x - out[out.length - 1].x, res[res.length - 1].y - out[out.length - 1].y) > 2) res.push(out[out.length - 1]);
    if (sharp !== -1) crackSample = sharpRes;
    return top ? wobble(res, sharpRes) : res;
  }
  // a slightly wobbly hand-drawn line: straight strokes between corners that sit unevenly apart
  // (~20-40px) and off the curve by uneven amounts, fading out at the crack and the ends. The
  // corners come from a fixed seed, so the line looks the same every time.
  function wobble(pts, crack) {
    // everything here scales with the drawing, so the line has the same corners on every screen
    const u = boxH() / 900, amp = cfg.wave * 0.85 * 1.2 * u; if (!amp || pts.length < 5) return pts;
    const n = pts.length, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const tot = s[n - 1], sc = crack >= 0 ? s[crack] : -1e9;
    let seed = 1234567; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const normalOf = i => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(n - 1, i + 2)]; const nx = -(b.y - a.y), ny = b.x - a.x, l = Math.hypot(nx, ny) || 1; return { x: nx / l, y: ny / l }; };
    // corners: both ends, the crack, and uneven steps in between
    const idx = [0]; let next = (22 + rnd() * 18) * u;
    for (let i = 1; i < n - 1; i++) {
      if (i === crack) { idx.push(i); next = s[i] + (22 + rnd() * 18) * u; continue; }
      if (s[i] >= next && Math.abs(s[i] - sc) > 12 * u && tot - s[i] > 12 * u) { idx.push(i); next = s[i] + (20 + rnd() * 20) * u; }
    }
    idx.push(n - 1);
    const knot = idx.map(i => {
      const taper = i === crack ? 0 : clamp(Math.min(Math.abs(s[i] - sc) / (45 * u), s[i] / (30 * u), (tot - s[i]) / (30 * u)));
      const o = amp * taper * (rnd() * 2 - 1) * (0.5 + 0.5 * rnd()) * 1.6, nv = normalOf(i);
      return { x: pts[i].x + nv.x * o, y: pts[i].y + nv.y * o };
    });
    // every sample sits on the straight stroke between its two corners
    const out = new Array(n); let k = 0;
    for (let i = 0; i < n; i++) {
      while (k < idx.length - 2 && i > idx[k + 1]) k++;
      const i0 = idx[k], i1 = idx[k + 1], t = s[i1] > s[i0] ? (s[i] - s[i0]) / (s[i1] - s[i0]) : 0;
      out[i] = { x: knot[k].x + (knot[k + 1].x - knot[k].x) * t, y: knot[k].y + (knot[k + 1].y - knot[k].y) * t };
    }
    return out;
  }
  const curveIndexAt = t => clamp(Math.round(t * (curvePts.length - 1)), 0, curvePts.length - 1);
  function normalAt(i, side) {
    const a = curvePts[Math.max(0, i - 6)], b = curvePts[Math.min(curvePts.length - 1, i + 6)]; // wide, so the wave doesn't turn hairs
    let nx = -(b.y - a.y), ny = b.x - a.x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if ((side === 'above') === (ny > 0)) { nx = -nx; ny = -ny; }
    return { x: nx, y: ny };
  }
  function anchorIndex() {
    if (crackSample >= 0) return crackSample;
    if (cfg.anchor !== null) return curveIndexAt(cfg.anchor);
    let best = Math.floor(curvePts.length / 2), by = Infinity; // the highest point away from the ends
    for (let i = Math.floor(curvePts.length * 0.2); i < curvePts.length * 0.8; i++) if (curvePts[i].y < by) { by = curvePts[i].y; best = i; }
    return best;
  }
  const node = (x, y) => ({ x, y, px: x, py: y });

  // ── Build ──
  function build() {
    curvePts = sampleCurve();
    strands = []; collapsed = false; collapseT = 0; ptr = null; parts.length = 0; plucked = 0;
    // the line, pinned in place until the collapse
    curve = { kind: 'curve', nodes: curvePts.map(p => ({ ...node(p.x, p.y), pin: { x: p.x, y: p.y } })), rest: [] };
    for (let i = 0; i < curve.nodes.length - 1; i++) curve.rest.push(Math.hypot(curvePts[i + 1].x - curvePts[i].x, curvePts[i + 1].y - curvePts[i].y));
    buildBody();
    crackIdx = anchorIndex(); gape = 0; lineMoved = false;
    cheeks.forEach(c => { c.set(0, 0); c.configure({ amplitude: F * 0.15 * cfg.tremble, speed: cfg.trembleSpeed, seconds: cfg.trembleTime }); });
    curveN = curvePts.map((_, i) => normalAt(i, 'below'));
    buildHole();
    buildWorm(); buildHairs();
  }
  // The current tapeworm, all of it inside.
  function buildWorm() {
    // the tapeworm: all of it inside, above the crack, along a straight path up. dOut[i] is how
    // much has to come out before letter i reaches the crack (the last letter comes out first).
    const ai = anchorIndex(), A = curvePts[ai];
    // src[i] is true for the tapeworm's own letters, false for what plucked hairs added.
    const wm = measure(cfg.faceLeft ? graphemes(ST().text).reverse().join('') : ST().text, F), n = wm.glyphs.length, lastSc = n ? wm.glyphs[n - 1].sc : 0;
    const dOut = wm.glyphs.map(gl => KWt * (lastSc - gl.sc));
    worm = { kind: 'worm', flip: cfg.faceLeft, glyphs: wm.glyphs, own: wm.glyphs.map(() => true), ownW: KWt * wm.L, anchorIdx: ai, nodes: [], rest: [], dOut, len: dOut[0] || 0, out: 0, target: 0, lurch: 0, lurchLen: 0, side: 1, pause: 0, doneT: 0 };
    wm.glyphs.forEach((gl, i) => worm.nodes.push(node(A.x, A.y - dOut[i] - F)));
    for (let i = 0; i < n - 1; i++) worm.rest.push(dOut[i] - dOut[i + 1]);
  }
  function buildHairs(grow = false) {
    // hairs, rooted on the line: the first letter starts right at it, the rest lean out from it
    // and curl a little (a constant bend along the hair). A hair whose middle points left is laid
    // out backwards so its word still reads left to right. off[i]: rest pose relative to the root.
    hairs = cfg.hairs.map((h, hi) => {
      if (!h.text) return null;
      const ri = curveIndexAt(h.at), nr = normalAt(ri, h.side), R = curvePts[ri];
      let hash = 0; for (const ch of h.text) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
      const lean = (h.lean ?? ((hash % 2 ? 1 : -1) * (hash % 7))) * Math.PI / 180; // nearly straight out from the line
      const bend = (h.curl ?? (((hash >> 3) % 2 ? 1 : -1) * (12 + (hash >> 5) % 19))) * Math.PI / 180;
      // upright letters stack a line apart; otherwise they sit along the hair a letter's width apart
      const hpx = F * cfg.hairScale, step = hpx * 0.92, n0 = graphemes(h.text).length;
      const th0 = h.angle !== null ? h.angle * Math.PI / 180 : Math.atan2(nr.y, nr.x) + lean, len0 = cfg.hairUpright ? step * n0 : Kt * measure(h.text, hpx).L;
      const flip = false; // every word starts at the skin and reads outwards (left-pointing ones end up upside down, like in the sketch)
      const m = measure(flip ? graphemes(h.text).reverse().join('') : h.text, F * cfg.hairScale);
      // straight out to where the word starts (past the line if sunk, out on the skin if negative),
      // then the word itself curls
      const c = bend / Math.max(1, len0), s0 = 1 - h.sink * len0, bx = Math.cos(th0) * s0, by = Math.sin(th0) * s0;
      const at = u => (Math.abs(c) < 1e-6 ? { x: bx + Math.cos(th0) * u, y: by + Math.sin(th0) * u }
        : { x: bx + (Math.sin(th0 + c * u) - Math.sin(th0)) / c, y: by + (Math.cos(th0) - Math.cos(th0 + c * u)) / c });
      const off = m.glyphs.map((gl, i) => at(cfg.hairUpright ? step * (i + 0.5) : Kt * gl.sc)), g0 = grow ? 0.02 : 1;
      const nodes = off.map(o => node(R.x + o.x * g0, R.y + o.y * g0));
      // upright letters read down or to the right: a hair that heads up or left shows its word
      // the other way round (it is still held at the root end)
      const dX = off[off.length - 1].x - off[0].x, dY = off[off.length - 1].y - off[0].y;
      const revUp = cfg.hairUpright && off.length > 1 && (dY < -Math.abs(dX) * 0.3 || (dX < 0 && Math.abs(dX) > Math.abs(dY)));
      const rest = []; for (let i = 0; i < off.length - 1; i++) rest.push(Math.hypot(off[i + 1].x - off[i].x, off[i + 1].y - off[i].y));
      return { kind: 'hair', upright: cfg.hairUpright, revUp, idx: hi, glyphs: revUp ? m.glyphs.slice().reverse() : m.glyphs, px: F * cfg.hairScale, nodes, rest, off, r0: Math.hypot(off[0].x, off[0].y), rootIdx: ri, flip, rooted: true, g: 0.3, grow: grow ? 0 : 1 };
    }).filter(Boolean);
  }

  // The body is everything above the line. bodyY[col] is the line's lowest y in each 4px column,
  // so a letter of the tapeworm that is out can be kept from swinging back up into it.
  let bodyY = [];
  function buildBody() {
    bodyY = new Array(Math.ceil(W / 4) + 2).fill(-Infinity);
    for (const p of curvePts) { const c = Math.floor(p.x / 4); if (c >= 0 && c < bodyY.length && p.y > bodyY[c]) bodyY[c] = p.y; }
  }
  const bodyAt = x => { const c = Math.floor(x / 4); return c >= 0 && c < bodyY.length ? bodyY[c] : -Infinity; };

  // ── Physics ──
  function link(a, b, rest) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, k = (d - rest) / d;
    const pa = a.pin || a.held, pb = b.pin || b.held;
    if (pa && pb) return;
    if (pa) { b.x -= dx * k; b.y -= dy * k; } else if (pb) { a.x += dx * k; a.y += dy * k; }
    else { a.x += dx * k * 0.5; a.y += dy * k * 0.5; b.x -= dx * k * 0.5; b.y -= dy * k * 0.5; }
  }
  // A strand (the tapeworm, a hair, a loose piece) as particles and links of the letter world, set to do what
  // integrate() and link() do here: one step a tick, the links solved ITER times in order, no friction. Its nodes
  // become the particles (the same objects: x, y, px, py, pin, held). Each strand has its own world, so they are
  // stepped one after another as before; it is made again if the strand gets other letters. Contacts between loose
  // pieces, the floor, the hole and the body stay in this file.
  function worldOf(c, gmul) {
    if (c.world && c.worldNodes === c.nodes) return c.world;
    const world = createLetterWorld({ gravity: 0.15 * cfg.gravity * gmul, damping: DAMP, substeps: 1, iterations: ITER, maxSpeed: 40, sleep: false, inOrder: true }); // (inOrder: no contacts here, so no grid is built)
    for (const p of c.nodes) { const q = world.add(p.x, p.y, { r: 0, friction: 0, mask: 0 }); world.particles[world.particles.length - 1] = Object.assign(p, { ...q, ...p }); }
    c.rest.forEach((rest, i) => world.link(c.nodes[i], c.nodes[i + 1], { rest }));
    c.worldNodes = c.nodes;
    return (c.world = world);
  }
  // one tick of it. moved(): the letters have just moved, the links are not solved yet. each(): before each pass.
  function stepWorld(c, gmul, moved, each) {
    const world = worldOf(c, gmul);
    for (const p of c.nodes) if (p.pin) { p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; }
    world.pass = (_, it) => {
      if (!it) { for (const p of c.nodes) if (p.held && !p.pin) { p.x = p.held.x; p.y = p.held.y; } moved?.(); } // (held: exactly at the hand)
      each?.();
    };
    world.step();
  }
  // The hole: a hand-drawn ellipse in the floor under the crack (straight strokes, fixed seed).
  // Its middle line is the floor; what passes over it falls in, and what is inside shows only
  // through the opening, fading into the dark, and is gone past its front lip.
  let hole = null;
  function buildHole() {
    if (!cfg.hole) { hole = null; return; }
    const rx = boxW() * cfg.holeWidth / 2, ry = Math.max(8, rx * 0.2), cx = curvePts[crackIdx]?.x ?? W / 2, cy = H - ry - 10 - H * 0.07; // a bit up from the bottom
    let seed = 7654321; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const poly = []; for (let k = 0; k < 16; k++) { const a = TAU * k / 16, j = 1 + (rnd() - 0.5) * 0.08; poly.push({ x: cx + Math.cos(a) * rx * j, y: cy + Math.sin(a) * ry * j }); }
    const m = Math.max(8, F * 0.8); // a letter in from the rim, so nothing pokes out past it
    hole = { cx, cy, rx, ry, poly, l: poly[8].x + m, r: poly[0].x - m }; // its real width at the floor line (vertices 0 and 8 sit on it)
  }
  const inHoleX = x => hole && x > hole.l && x < hole.r;
  const deep = p => hole && p.y > hole.cy && (p.inHole || inHoleX(p.x)); // fallen in: seen only through the opening
  const holePath = () => { g.beginPath(); hole.poly.forEach((q, k) => (k ? g.lineTo(q.x + PX(q.y), q.y + PY(q.y)) : g.moveTo(q.x + PX(q.y), q.y + PY(q.y)))); g.closePath(); };
  // Parallax (cfg.parallax): what is drawn shifts a little against the cursor, more the higher up
  // it is (the butt is nearer than the floor). Drawing only: the physics never moves.
  let parX = 0, parY = 0, parTX = 0, parTY = 0;
  const parK = y => 1 - 0.75 * clamp(y / Math.max(1, H));
  const PX = y => parX * parK(y), PY = y => parY * parK(y);
  const floorY = () => (hole ? hole.cy : H - 6 - F * 0.45);
  const nearHole = (p, m) => Math.abs(p.x - hole.cx) < hole.rx + m && Math.abs(p.y - hole.cy) < hole.ry + m; // its box, plus a letter
  function integrate(c, gmul) {
    const gr = 0.15 * cfg.gravity * gmul;
    let motion = 0;
    for (const p of c.nodes) {
      if (p.pin) { p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; continue; }
      if (p.held) { p.px = p.x; p.py = p.y; p.x = p.held.x; p.y = p.held.y; continue; }
      let vx = (p.x - p.px) * DAMP, vy = (p.y - p.py) * DAMP; const sp = Math.hypot(vx, vy);
      if (sp > 40) { vx *= 40 / sp; vy *= 40 / sp; }
      p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + gr; motion += sp;
    }
    return motion;
  }
  function bounds(c) {
    const fl = floorY();
    for (const p of c.nodes) {
      if (p.y <= fl) p.inHole = false; // above the floor (or pulled back out)
      if (p.pin || p.held) continue;
      if (p.y > fl) {
        if (p.inHole) { // it fell in: the hole's sides are walls
          if (p.x < hole.l) p.x = p.px = hole.l; else if (p.x > hole.r) p.x = p.px = hole.r;
        } else if (hole && inHoleX(p.x)) p.inHole = true; // over the hole: it falls in
        else { if (p.y - p.py > impact) impact = p.y - p.py; p.y = fl; p.py = fl; p.px = p.x - (p.x - p.px) * 0.5; } // the floor
      }
      if (p.x < 4) { p.x = 4; p.px = 4; } else if (p.x > W - 4) { p.x = W - 4; p.px = W - 4; }
    }
  }
  // letters of fallen pieces keep their volume; the grid is reused (no allocation per tick)
  const grid = new Map(); let gridT = -1;
  function buildGrid() {
    for (const b of grid.values()) b.length = 0;
    if (grid.size > 4000) grid.clear();
    const add = c => { c.nodes.forEach((p, i) => { p.c = c; p.i = i; const k = Math.floor(p.x / F) * 65536 + Math.floor(p.y / F); let b = grid.get(k); if (!b) grid.set(k, b = []); b.push(p); }); };
    for (const s of strands) add(s);
  }
  function collide(c) {
    if (gridT !== tickNo) { gridT = tickNo; buildGrid(); }
    const rr = F * 0.3;
    for (let i = 0; i < c.nodes.length; i++) {
      const p = c.nodes[i], cx = Math.floor(p.x / F), cy = Math.floor(p.y / F);
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const b = grid.get(gx * 65536 + gy); if (!b) continue;
        for (let m = 0; m < b.length; m++) {
          const q = b[m]; if (q === p || (q.c === c && Math.abs(q.i - i) < 2)) continue;
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), mm = rr * 2;
          if (d >= mm || d < 1e-4) continue;
          if (q.c !== c) { const iv = Math.abs(p.x - p.px - q.x + q.px) + Math.abs(p.y - p.py - q.y + q.py); if (iv > impact) impact = iv; q.c.still = 0; }
          const k = (mm - d) / d * 0.5;
          if (!p.held) { p.x -= dx * k; p.y -= dy * k; }
          if (!q.held) { q.x += dx * k; q.y += dy * k; }
        }
      }
    }
  }
  function tick() {
    tickNo++;
    // the line is still until it crumbles
    if (collapsed) { for (const p of curve.nodes) if (p.pin && p.dropAt !== undefined && collapseT >= p.dropAt) p.pin = null; }
    // a cheek that just lost a hair trembles (most around where the hair was; the crack and the
    // ends stay put). Its pins move, so the hairs on it tremble too.
    else {
      // the crack gapes a little while the tapeworm inches down, and closes again after
      gape += ((worm && worm.lurch > 0 ? 1 : 0) - gape) * 0.06; if (gape < 0.002) gape = 0;
      if (cheeks[0].level > 0 || cheeks[1].level > 0 || gape > 0 || lineMoved) {
        const n = curve.nodes.length, tt = tickNo / TICK;
        for (let i = 0; i < n; i++) {
          const p = curve.nodes[i], b = curvePts[i]; if (!p.pin || i === crackIdx) continue;
          const sd = i < crackIdx ? 0 : 1;
          let ox = 0, oy = 0;
          // a cheek that just lost a hair trembles (most around where it was; crack and ends stay put)
          const u = sd === 0 ? i / Math.max(1, crackIdx) : (n - 1 - i) / Math.max(1, n - 1 - crackIdx);
          const o = cheeks[sd].offset(i, u, tt);
          if (o) { const nv = curveN[i]; ox += nv.x * o; oy += nv.y * o; }
          if (gape > 0) { // the sides of the crack part (most right next to it)
            const g = F * cfg.gape * gape * gapeWeight(i - crackIdx, cfg.gapeWidth);
            ox += (sd === 0 ? -1 : 1) * g; oy += g * 0.25;
          }
          p.pin.x = p.x = p.px = b.x + ox; p.pin.y = p.y = p.py = b.y + oy;
        }
        lineMoved = cheeks[0].level > 0 || cheeks[1].level > 0 || gape > 0;
      }
      cheeks.forEach(c => c.tick());
    }
    // tapeworm: slides out through the crack towards how much the plucked hairs let out. What
    // is still inside runs straight up from the crack; the first letter stays caught at it.
    if (worm) {
      const A = curve.nodes[worm.anchorIdx], ex = A.x, ey = A.y + 1;
      // it comes out in lurches: a shove that eases in and out, a pause, another, until it has let
      // out what it owes. Each shove kicks the letter at the crack sideways, left and right in turn.
      if (worm.out < worm.target - 1e-6) {
        if (worm.pause > 0) worm.pause--;
        else {
          if (worm.lurch <= 0) {
            worm.lurch = worm.lurchLen = Math.min(worm.target - worm.out, fr(0.6, 1.5) * F); sfx.tap?.(0.025);
            worm.side = -worm.side;
            let c = 1; while (c < worm.nodes.length && worm.dOut[c] > worm.out) c++; // the letter at the crack
            const kick = F * 0.1 * clamp(worm.out / (F * 6), 0.15, 1); // gentle while little is out, or a short worm flips over
            for (let k = 0; k < 4 && c + k < worm.nodes.length; k++) { const p = worm.nodes[c + k]; if (!p.pin && !p.held) p.px -= worm.side * kick * (1 - k * 0.25); }
          }
          // when you pluck faster than it slides, it hurries (bigger shoves, shorter pauses) instead of lagging
          const prog = 1 - worm.lurch / Math.max(1e-6, worm.lurchLen), hurry = 1 + clamp((worm.target - worm.out) / (F * 10), 0, 1.5);
          const st = Math.min(worm.lurch, F * 0.085 * hurry * (0.3 + 0.7 * Math.sin(Math.PI * clamp(prog, 0.05, 0.95))));
          worm.out += st; worm.lurch -= st;
          if (worm.lurch <= 1e-6) { worm.lurch = 0; worm.pause = Math.round(fr(0.15, 0.4) * TICK / hurry); }
        }
      }
      const nn = worm.nodes.length;
      for (let i = 0; i < nn; i++) {
        const p = worm.nodes[i], d = worm.dOut[i];
        if (d > worm.out || i === 0) p.pin = { x: ex, y: ey - Math.max(0, d - worm.out) };
        else if (p.pin) { p.pin = null; p.px = p.x + fr(-0.4, 0.4); p.py = p.y - F * 0.13; } // just came out, still moving down (and a touch sideways, so it sways)
      }
      if (!onWorld) integrate(worm, 1);
      // it wriggles on its own: a wave running down what is out, more the more hairs have been
      // plucked. Touched or held, it is startled (agit): it squirms harder and faster, the more so
      // the faster it is dragged, and calms down over a couple of seconds.
      const held = worm.nodes.find(p => p.held);
      if (held) {
        const sp = worm.lastHeld ? Math.hypot(held.held.x - worm.lastHeld.x, held.held.y - worm.lastHeld.y) : 0;
        worm.agit = Math.min(1.6, Math.max(worm.agit || 0, 0.7) + sp * 0.01); worm.lastHeld = { x: held.held.x, y: held.held.y };
      } else { worm.lastHeld = null; worm.agit = (worm.agit || 0) * 0.996; }
      const ag = worm.agit || 0, m = clamp(plucked / collapseAfter());
      worm.ph = (worm.ph || 0) + (3.6 + 6 * ag) / TICK;
      const wriggle = () => {
        if (!(m > 0 || ag > 0.01)) return;
        const lam = F * (1.6 - 0.4 * Math.min(1, ag)), amp = F * 0.002 * ((0.15 + 0.85 * m) + 2.2 * ag);
        for (let i = 1; i < nn; i++) {
          const p = worm.nodes[i]; if (p.pin || p.held) continue;
          const u = worm.out - worm.dOut[i], taper = clamp(u / (F * 2.5));
          p.x += amp * taper * (Math.sin(worm.ph - u / lam) + 0.4 * Math.sin(worm.ph * 1.7 + u / (lam * 0.7) + 1.1));
        }
      };
      if (onWorld) stepWorld(worm, 1, wriggle);
      else {
        wriggle();
        for (let it = 0; it < ITER; it++) for (let i = 0; i < nn - 1; i++) link(worm.nodes[i], worm.nodes[i + 1], worm.rest[i]);
      }
      // what is out stays out: it can't swing back up into the body
      for (let i = 0; i < nn; i++) {
        const p = worm.nodes[i]; if (p.pin || p.held) continue;
        if (p.y < ey + 2) { p.y = ey + 2; if (p.py < p.y) p.py = p.y; } // nothing that is out goes back above the crack
        if (Math.abs(p.x - ex) < F * 0.6 && p.y < ey + F * 1.2) continue; // the letters passing through the crack
        const by = bodyAt(p.x) + F * 0.4; if (p.y < by) { p.y = by; if (p.py < by) p.py = by; }
      }
      bounds(worm);
      // all of it out and every hair plucked: a moment to read it, then it lets go (and the next
      // tapeworm starts, or, after the last one, everything comes down)
      if (!collapsed && worm.out >= worm.len - 0.01) {
        if (stage < lastStage) { if (plucked >= stageFull(stage) && ++worm.doneT > TICK * 1.2) nextWorm(); }
        else if (plucked >= collapseAfter() && ++worm.doneT > TICK * 3) collapse();
      }
    }
    // hairs: stiff while rooted (they stand out from the line), loose once plucked
    for (const h of hairs) {
      if (!h.rooted) continue;
      const R = curve.nodes[h.rootIdx], gr = h.grow < 1 ? (h.grow = Math.min(1, h.grow + 1 / (0.9 * TICK))) : 1;
      const ge = gr * gr * (3 - 2 * gr); // growing in, eased
      if (!onWorld) integrate(h, h.g);
      // its rest pose sways about the root: very slightly on its own, a quick wiggle when hovered
      const ht = tickNo / TICK, ph = h.idx * 1.7;
      h.hov = (h.hov || 0) * 0.993;
      const sway = 0.035 * Math.sin(ht * 1.3 + ph) + 0.07 * h.hov * Math.sin(ht * 4 + ph);
      const restAt = i => { // rest pose of letter i (swaying a little about the root)
        const a = sway * (0.35 + 0.65 * i / Math.max(1, h.nodes.length - 1)), ca = Math.cos(a), sa = Math.sin(a);
        return { x: R.x + (h.off[i].x * ca - h.off[i].y * sa) * ge, y: R.y + (h.off[i].x * sa + h.off[i].y * ca) * ge };
      };
      const springBack = () => {
        if (!h.nodes.some(p => p.held)) h.nodes.forEach((p, i) => { // spring back towards its rest pose
          const k = gr < 1 ? 0.3 : 0.06, q = restAt(i);
          p.x += (q.x - p.x) * k; p.y += (q.y - p.y) * k;
        });
      };
      // the hair is held in the skin by its first letter (the end nearest the line): that letter stays
      // put, and pulling the rest stretches the hair until it comes out
      const r0p = restAt(0);
      const holdRoot = () => {
        const p0 = h.nodes[0];
        if (!p0.held) { p0.x = r0p.x; p0.y = r0p.y; }
        else { p0.x = r0p.x + (p0.held.x - r0p.x) * 0.45; p0.y = r0p.y + (p0.held.y - r0p.y) * 0.45; } // held by its root letter: the skin gives a little
      };
      if (onWorld) {
        worldOf(h, h.g).links.forEach((l, i) => { l.rest = h.rest[i] * ge; });
        stepWorld(h, h.g, springBack, holdRoot);
      } else {
        springBack();
        for (let it = 0; it < ITER; it++) {
          holdRoot();
          for (let i = 0; i < h.nodes.length - 1; i++) link(h.nodes[i], h.nodes[i + 1], h.rest[i] * ge);
        }
      }
      // dragged far enough from where it rests, in any direction: it comes out. Held near its
      // root it comes out after a short tug; held by the far end, the hair bends first
      const held = h.nodes.findIndex(p => p.held);
      if (held >= 0 && gr >= 1) {
        const p = h.nodes[held], hp = p.held, rx = R.x + h.off[held].x, ry = R.y + h.off[held].y;
        if (Math.hypot(hp.x - rx, hp.y - ry) > F * (0.75 + 0.95 * held / Math.max(1, h.nodes.length - 1))) pluck(h);
      }
      if (!h.rooted) continue;
      bounds(h);
    }
    // the line once it has crumbled: pieces, and loose strands
    if (collapsed) {
      integrate(curve, 1);
      for (let it = 0; it < ITER; it++) for (let i = 0; i < curve.nodes.length - 1; i++) if (curve.rest[i] !== null) link(curve.nodes[i], curve.nodes[i + 1], curve.rest[i]);
      bounds(curve);
    }
    if (hole) strands = strands.filter(s => s.nodes.some(p => p.held || p.y < hole.cy + hole.ry * 3 + F * 4));
    for (const s of strands) {
      // loose letters ease back upright, like PeelType's peeled letters
      if (s.delay === undefined) for (let i = 0; i < s.nodes.length; i++) { const p = s.nodes[i]; if (p.a === undefined) p.a = alongAngle(s, i); else if (p.a) p.a = Math.abs(p.a) < 1e-3 ? 0 : wrapA(p.a) * ANGLE_EASE; }
      if (!s.nodes.some(p => p.held) && s.still > TICK) continue; // resting
      let m = 0;
      if (onWorld) {
        for (const p of s.nodes) if (!p.pin && !p.held) m += Math.hypot((p.x - p.px) * DAMP, (p.y - p.py) * DAMP); // how fast it was moving, as integrate() tells
        stepWorld(s, 1);
      } else {
        m = integrate(s, 1);
        for (let it = 0; it < ITER; it++) for (let i = 0; i < s.nodes.length - 1; i++) link(s.nodes[i], s.nodes[i + 1], s.rest[i]);
      }
      collide(s); bounds(s);
      s.still = !s.nodes.some(p => p.held) && m < 0.02 * s.nodes.length ? (s.still || 0) + 1 : 0;
    }
  }

  function puff(x, y, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = fr(20, 90) * S; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20 * S, life: fr(0.3, 0.6), max: 0.6, r: fr(0.6, 1.4) * S }); }
  }
  // A plucked hair's words join the tapeworm at the crack: just above what is already out,
  // so they are the next thing to come out. Nothing that is out moves.
  function addToWorm(text) {
    const w = worm, n0 = w.glyphs.length;
    let b = 0; if (w.out > 0) while (b < n0 && w.dOut[b] > w.out + 0.5) b++; else b = n0; // the first letter that is out
    while (b > 0 && b < n0 && w.glyphs[b - 1].ch !== ' ') b--; // never inside a word: before the one at the crack
    let t = text;
    if (b < n0 && w.glyphs[b].ch !== ' ') t += ' ';
    if (b > 0 && w.glyphs[b - 1].ch !== ' ') t = ' ' + t;
    const add = measure(cfg.faceLeft ? graphemes(t).reverse().join('') : t, F).glyphs, k = add.length;
    const glyphs = [...w.glyphs.slice(0, b), ...add, ...w.glyphs.slice(b)];
    const own = [...w.own.slice(0, b), ...add.map(() => false), ...w.own.slice(b)];
    const n = glyphs.length, rest = [], dOut = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) rest.push(KWt * (glyphs[i].w + glyphs[i + 1].w) / 2);
    for (let i = n - 2; i >= 0; i--) dOut[i] = dOut[i + 1] + rest[i];
    const A = curve.nodes[w.anchorIdx];
    const nodes = [...w.nodes.slice(0, b), ...add.map((_, j) => node(A.x, A.y - (dOut[b + j] - w.out))), ...w.nodes.slice(b)];
    Object.assign(w, { glyphs, own, nodes, rest, dOut, len: dOut[0] });
  }
  // How far out it should be: everything plucked, plus a share of its own text (all of it with
  // outWithLeft hairs still on the line). Its own letters still owed stay at the top, inside.
  // the plucks are split evenly between the tapeworms; the last one is all out with outWithLeft
  // hairs still on the line
  const stageStart = k => Math.round(collapseAfter() * k / cfg.stages.length);
  const stageFull = k => (k < lastStage ? stageStart(k + 1) : Math.max(stageStart(k) + 1, collapseAfter() - cfg.outWithLeft));
  function wormTarget() {
    const w = worm, frac = clamp((plucked - stageStart(stage)) / Math.max(1, stageFull(stage) - stageStart(stage)));
    const hide = w.ownW * (1 - frac);
    let acc = 0, h = 0;
    while (h < w.glyphs.length && acc < hide - 1e-6) { if (w.own[h]) acc += KWt * w.glyphs[h].w; h++; }
    const added = w.own.indexOf(false); if (added >= 0 && added < h) h = added; // what was plucked always comes out
    while (h > 0 && h < w.glyphs.length && w.glyphs[h - 1].ch !== ' ') h--; // stop between words
    // every pluck lets out at least one more word
    if (h > 0 && h < w.glyphs.length && w.dOut[h] <= w.out + 0.5) { h--; while (h > 0 && w.glyphs[h].ch === ' ') h--; while (h > 0 && w.glyphs[h - 1].ch !== ' ') h--; }
    return Math.max(w.out, h < w.glyphs.length ? w.dOut[h] : 0);
  }
  // a hair come loose: its letters go back to reading order (a backwards-laid hair is flipped round)
  function loosePiece(h) {
    const st = { kind: 'piece', upright: h.upright, glyphs: h.glyphs.slice(), px: h.px, nodes: h.nodes.slice(), rest: h.rest.slice(), still: 0 };
    if (h.flip || h.revUp) { // back in reading order from its first node
      st.nodes.reverse(); st.glyphs.reverse(); st.rest.reverse();
      st.nodes.forEach((p, i) => { p.a = alongAngle({ nodes: st.nodes }, i); }); // same look as it had on the line
    }
    return st;
  }
  function pluck(h) {
    h.rooted = false; hairs = hairs.filter(x => x !== h);
    // the dust comes off where the hair was attached: just behind its first letter (before
    // loosePiece, which may turn the nodes round)
    const n0 = h.nodes[0], n1 = h.nodes[1] || n0, dl = Math.hypot(n0.x - n1.x, n0.y - n1.y) || 1, back = h.px * 0.5;
    const A = { x: n0.x + (n0.x - n1.x) / dl * back, y: n0.y + (n0.y - n1.y) / dl * back };
    const st = loosePiece(h);
    strands.push(st);
    if (ptr && ptr.chain === h) ptr.chain = st;
    sfx.beep(1250 + Math.random() * 400, 820, 0.04, 'sine', 0.14); sfx.burst(2400, 0.03, 0.2, 0, 2);
    puff(A.x, A.y, 4);
    plucked++;
    emit('pluck', A); if (plucked === collapseAfter()) emit('lastPluck', A);
    cheeks[h.rootIdx < crackIdx ? 0 : 1].kick(h.rootIdx, 1, 1.4); // its cheek trembles
    if (worm) {
      if (cfg.addPlucked) addToWorm(cfg.hairs[h.idx]?.text || h.glyphs.map(q => q.ch).join('')); // its words join the tapeworm
      worm.target = wormTarget(); // and it comes further out
      if (!worm.lurch) worm.pause = Math.max(worm.pause, Math.round(0.18 * TICK));
    }
  }
  // it lets go once every hair is plucked (or after collapseAfter, if set)
  const collapseAfter = () => { const n = cfg.hairs.filter(h => h.text).length; return Math.max(1, Math.min(cfg.collapseAfter ?? n, n || 1)); };
  // a tapeworm that is not the last: it lets go and falls in one piece, and the next one starts
  // inside (the remaining plucks let it out)
  // the fallen tapeworm as a loose piece, its letters in reading order
  function wormPiece(w) {
    const st = { kind: 'piece', glyphs: w.glyphs.slice(), px: F, nodes: w.nodes.slice(), rest: w.rest.slice(), still: 0 };
    if (w.flip) { st.nodes.reverse(); st.glyphs.reverse(); st.rest.reverse(); st.nodes.forEach((p, i) => { p.a = alongAngle({ nodes: st.nodes }, i); }); }
    return st;
  }
  function nextWorm() {
    if (worm?.glyphs.length) strands.push(wormPiece(worm));
    strands.forEach(s => s.nodes.forEach(p => { p.pin = null; if (p.held && ptr?.node !== p) p.held = null; }));
    shake = 0.15; sfx.burst(220, 0.3, 0.2, 0, 0.6);
    stage++; buildWorm();
    worm.target = wormTarget(); worm.pause = Math.round(0.5 * TICK);
  }
  // a moment of the game runs the actions set for it in cfg.on (sound, lightsOut, nextScene…, the
  // events system's actions); returns how many ran
  function emit(moment, p) {
    const list = [].concat(cfg.on?.[moment] || []).filter(a => a && a.type);
    for (const a of list) { try { hooks.runAction?.(a, p || { x: W / 2, y: H / 2 }); } catch (e) { console.warn('action failed', moment, e); } }
    return list.length;
  }
  function collapse() {
    emit('collapse');
    const peak = worm ? worm.anchorIdx : anchorIndex();
    collapsed = true; collapseT = 0; shake = 0.45;
    sfx.burst(180, 0.5, 0.35, 0, 0.7); sfx.beep(120, 50, 0.6, 'sine', 0.2);
    // the tapeworm lets go and falls in one piece, so what you made can still be read
    if (worm) {
      if (worm.glyphs.length) strands.push(wormPiece(worm));
      strands.forEach(s => s.nodes.forEach(p => { p.pin = null; if (p.held && ptr?.node !== p) p.held = null; }));
      worm = null;
    }
    // the line crumbles from the peak outwards, in short pieces
    let segLeft = 0;
    curve.nodes.forEach((p, i) => {
      p.dropAt = 0.35 + Math.abs(i - peak) * 7 / 650 + Math.random() * 0.08;
      if (i < curve.nodes.length - 1 && --segLeft <= 0) { curve.rest[i] = null; segLeft = 5 + Math.floor(Math.random() * 12); } // break into pieces
    });
    // hairs still rooted fall with their bit of line
    for (const h of hairs) { const st = loosePiece(h); st.delay = curve.nodes[h.rootIdx].dropAt; h.nodes.forEach(p => { p.pin = { x: p.x, y: p.y }; }); strands.push(st); }
    hairs = [];
    fire(cfg.onCollapse);
  }
  function fire(actions) {
    const list = Array.isArray(actions) ? actions : actions?.type ? [actions] : [];
    for (const a of list) { try { hooks.runAction?.(a, { x: W / 2, y: H / 2 }); } catch (e) { console.warn('tapeworm action failed', e); } }
  }

  // ── Whip (cfg.whipFail): pulled hard and let go, the tapeworm whips the butt ──
  // How hard the held tapeworm is pulled: how far (in letters) the pointer is beyond the length
  // that hangs out between the crack and the held letter.
  const WHIP_PULL = 6, FAIL_SNOW_AT = 2.4, FAIL_SNOW_FOR = 1;
  let fail = null; // { t, snow, pain } while it plays out
  function wormPull() {
    if (!worm || !ptr || ptr.chain !== worm || !ptr.node.held) return 0;
    const j = worm.nodes.indexOf(ptr.node); if (j < 0) return 0;
    const A = curvePts[crackIdx], slack = Math.max(0, worm.out - worm.dOut[j]);
    return (Math.hypot(ptr.node.held.x - A.x, ptr.node.held.y - A.y) - slack) / F;
  }
  // its two sound files, decoded once audio is allowed (first touch)
  const samples = {}; let samplesAsked = false;
  function loadSamples() {
    if (samplesAsked || !cfg.whipFail || !sfx.ctx) return; samplesAsked = true;
    for (const [k, url] of [['whip', cfg.whipSound], ['pain', cfg.painSound]]) if (url)
      fetch(url).then(r => r.arrayBuffer()).then(b => sfx.ctx.decodeAudioData(b)).then(buf => { samples[k] = buf; }).catch(() => {});
  }
  function playSample(k, vol = 1, delay = 0) {
    const ctx = sfx.ctx, buf = samples[k]; if (!ctx || !buf || !sfx.master) return null;
    const s = ctx.createBufferSource(), gn = ctx.createGain(); s.buffer = buf; gn.gain.value = vol;
    s.connect(gn); gn.connect(sfx.master); s.start(ctx.currentTime + delay); return s;
  }
  function staticNoise(dur) { // TV static: plain white noise, on and off with no fade
    const ctx = sfx.ctx; if (!ctx || !sfx.noiseBuf || !sfx.master) return;
    const s = ctx.createBufferSource(), gn = ctx.createGain(); s.buffer = sfx.noiseBuf; s.loop = true; gn.gain.value = 0.1;
    s.connect(gn); gn.connect(sfx.master); s.start(); s.stop(ctx.currentTime + dur);
  }
  function whip() {
    emit('whip');
    fail = cfg.whipStatic ? { t: 0, snow: false, pain: null } : null; // without the static, nothing else follows
    // the tapeworm snaps back up at the butt
    const A = curvePts[crackIdx];
    for (const p of worm.nodes) if (!p.pin && !p.held) { const dx = A.x - p.x, dy = A.y - p.y; p.px = p.x - dx * 0.12; p.py = p.y - dy * 0.12; }
    // both cheeks smart
    const n = curve.nodes.length;
    cheeks[0].set(4, Math.round(crackIdx / 2)); cheeks[1].set(4, Math.round((crackIdx + n) / 2)); shake = 0.5;
    playSample('whip'); const pain = playSample('pain', 1, 0.08); if (fail) fail.pain = pain;
  }
  // then, abruptly, a second of static snow; the poem starts over underneath it
  function failTick(dt) {
    if (!fail) return;
    fail.t += dt;
    if (!fail.snow && fail.t >= FAIL_SNOW_AT) {
      fail.snow = true;
      try { fail.pain?.stop(); } catch (_) {}
      staticNoise(FAIL_SNOW_FOR);
      if (ptr) { ptr.node.held = null; ptr = null; }
      stage = startStage(); build();
    } else if (fail.snow && fail.t >= FAIL_SNOW_AT + FAIL_SNOW_FOR) fail = null;
  }
  let snow = null;
  function drawSnow() {
    const sw = Math.max(1, Math.ceil(W / 3)), sh = Math.max(1, Math.ceil(H / 3));
    if (!snow || snow.cv.width !== sw || snow.cv.height !== sh) {
      const c = document.createElement('canvas'); c.width = sw; c.height = sh;
      const x = c.getContext('2d'), img = x.createImageData(sw, sh);
      snow = { cv: c, x, img, px: new Uint32Array(img.data.buffer), n: 0 };
    }
    if (snow.n++ % 2 === 0) { // a new frame of snow every second frame, greys from 45 to 210 (not pure black and white)
      const px = snow.px; for (let i = 0; i < px.length; i++) { const v = 45 + ((Math.random() * 166) | 0); px[i] = 0xff000000 | (v << 16) | (v << 8) | v; }
      snow.x.putImageData(snow.img, 0, 0);
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false;
    g.drawImage(snow.cv, 0, 0, cv.width, cv.height);
    g.imageSmoothingEnabled = true; g.setTransform(DPR, 0, 0, DPR, DPR * shx, DPR * shy);
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return { x: x - PX(y), y: y - PY(y) }; };
  // the cursor, anywhere on the page, sets where the parallax heads (mouse only; no hover on touch)
  const onParMove = e => { if (e.pointerType !== 'mouse' || !cfg.parallax) return; const a = cfg.parallax * boxH() / 900; parTX = -(e.clientX / Math.max(1, innerWidth) - 0.5) * 2 * a; parTY = -(e.clientY / Math.max(1, innerHeight) - 0.5) * 2 * a * 0.6; };
  if (cfg.parallax) window.addEventListener('pointermove', onParMove, { passive: true });
  function nearest(x, y) {
    let best = null, bd = F * 0.9;
    const scan = (c, grabbable) => { if (!grabbable) return; c.nodes.forEach((p, i) => { if (c.kind === 'worm' && worm.dOut[i] > worm.out) return; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { chain: c, node: p }; } }); };
    hairs.forEach(h => scan(h, true)); strands.forEach(s => scan(s, true)); if (worm) scan(worm, true);
    return best;
  }
  cv.addEventListener('pointerdown', e => {
    if (!alive || ptr || fail) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); loadSamples(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    const t = local(e);
    if (editTool !== 'off') { editDown(e, t); return; }
    const hit = nearest(t.x, t.y);
    if (!hit) return;
    ptr = { id: e.pointerId, chain: hit.chain, node: hit.node };
    hit.node.held = { x: t.x, y: t.y };
    hit.chain.still = 0;
    if (hit.chain === worm) { worm.agit = Math.max(worm.agit || 0, 1); sfx.burst(420, 0.12, 0.08, 0, 0.6); } // startled
    sfx.burst(900, 0.03, 0.12);
  });
  cv.addEventListener('pointermove', e => {
    const t = local(e);
    if (editTool !== 'off') { editMove(e, t); return; }
    if (!ptr) {
      const hit = nearest(t.x, t.y), c = hit ? 'grab' : ''; if (cv.style.cursor !== c) cv.style.cursor = c;
      if (hit?.chain.kind === 'hair') hit.chain.hov = 1; // hovered hairs wiggle
      return;
    }
    if (e.pointerId !== ptr.id) return;
    ptr.node.held = { x: t.x, y: t.y };
  });
  const release = e => {
    if (editTool !== 'off') { editUp(e); return; }
    if (!ptr || (e && e.pointerId !== ptr.id)) return;
    const hard = cfg.whipFail && !collapsed && !fail && wormPull() > WHIP_PULL;
    ptr.node.held = null; ptr.chain.still = 0; ptr = null; cv.style.cursor = '';
    if (hard) whip();
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('contextmenu', e => e.preventDefault());

  // ── Editor tools: 'curve' drags the line's points (click the line to add one, double-click a point to remove it),
  //    'hairs' slides hairs along the line, 'anchor' sets where the tapeworm hangs ──
  const ctrlPts = () => cfg.curve.map(toPx);
  function projectOnCurve(x, y) { let bi = 0, bd = Infinity; curvePts.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; bi = i; } }); return { i: bi, t: bi / Math.max(1, curvePts.length - 1), d: bd }; }
  let lastDownAt = 0, lastDownIdx = -1;
  function editDown(e, t) {
    if (editTool === 'curve') {
      const pts = ctrlPts(); let pi = -1, bd = 12 * S;
      pts.forEach((p, i) => { const d = Math.hypot(p.x - t.x, p.y - t.y); if (d < bd) { bd = d; pi = i; } });
      const now = performance.now();
      if (pi >= 0 && pi === lastDownIdx && now - lastDownAt < 350 && cfg.curve.length > 2) { cfg.curve.splice(pi, 1); rebuildAndCommit({ curve: cfg.curve }); lastDownIdx = -1; return; }
      lastDownAt = now; lastDownIdx = pi;
      if (pi < 0) { // on the line: add a point there
        const pr = projectOnCurve(t.x, t.y); if (pr.d > 14 * S) return;
        const seg = Math.min(cfg.curve.length - 2, Math.floor(pr.t * (cfg.curve.length - 1)));
        cfg.curve.splice(seg + 1, 0, fromPx(t.x, t.y)); pi = seg + 1; rebuild();
      }
      editDrag = { id: e.pointerId, kind: 'curve', pi };
    } else if (editTool === 'hairs') {
      let hi = -1, bd = F;
      hairs.forEach(h => h.nodes.forEach(p => { const d = Math.hypot(p.x - t.x, p.y - t.y); if (d < bd) { bd = d; hi = h.idx; } }));
      editSel = hi; hooks.onEditSelect?.(hi);
      if (hi >= 0) editDrag = { id: e.pointerId, kind: 'hair', hi };
    } else if (editTool === 'anchor') {
      const pr = projectOnCurve(t.x, t.y); if (pr.d > 20 * S) return;
      cfg.anchor = +pr.t.toFixed(3); rebuildAndCommit({ anchor: cfg.anchor });
    }
  }
  function editMove(e, t) {
    if (!editDrag || e.pointerId !== editDrag.id) return;
    if (editDrag.kind === 'curve') { cfg.curve[editDrag.pi] = fromPx(t.x, t.y); rebuild(); }
    else { const pr = projectOnCurve(t.x, t.y); const h = cfg.hairs[editDrag.hi]; if (h) { h.at = +pr.t.toFixed(3); rebuild(); } }
  }
  function editUp(e) {
    if (!editDrag || (e && e.pointerId !== editDrag.id)) return;
    const d = editDrag; editDrag = null;
    if (d.kind === 'curve') hooks.onEdit?.({ curve: cfg.curve.map(p => p.slice()) });
    else hooks.onEdit?.({ hairAt: { idx: d.hi, at: cfg.hairs[d.hi]?.at } });
  }
  function rebuild() { build(); }
  function rebuildAndCommit(change) { build(); hooks.onEdit?.(change); }

  // ── Drawing ──
  function alongAngle(c, i) {
    const n = c.nodes.length, a0 = c.nodes[Math.max(0, i - 1)], a1 = c.nodes[Math.min(n - 1, i + 1)];
    return (n > 1 ? Math.atan2(a1.y - a0.y, a1.x - a0.x) : 0) + (c.flip ? Math.PI : 0);
  }
  // holePass: redraw, in white (the hole is drawn inverted), only what lies over the hole;
  // the caller has clipped to the hole. Otherwise: everything except what sank into the hole.
  function drawGlyphs(c, px, alphaOf, holePass = false) {
    const n = c.nodes.length;
    const letterFont = font(px), letterInk = holePass ? HOLE_INK : INK_S;
    // a loose piece lying back to front still reads left to right (its letters are upright)
    if (!holePass && c.kind === 'piece' && n > 1) {
      const dx = c.nodes[n - 1].x - c.nodes[0].x, span = c.span ??= c.rest.reduce((a, b) => a + b, 0);
      if (dx < -0.35 * span) c.rev = true; else if (dx > 0.35 * span) c.rev = false;
    }
    const put = (gl, p, ang, al) => { if (c.upright) ang = 0; g.globalAlpha = al; g.setTransform(DPR * Math.cos(ang), DPR * Math.sin(ang), -DPR * Math.sin(ang), DPR * Math.cos(ang), DPR * (p.x + shx + PX(p.y)), DPR * (p.y + shy + PY(p.y))); atlas.draw(g, gl.ch, letterFont, letterInk, DPR, Math.abs(Math.sin(ang)) > 0.02); };
    for (let i = 0; i < n; i++) {
      const gl = c.glyphs[c.rev ? n - 1 - i : i]; if (!gl || gl.ch === ' ') continue;
      const p = c.nodes[i];
      if (holePass ? !nearHole(p, px) : deep(p)) continue;
      let al = alphaOf ? alphaOf(i) : 1;
      if (holePass && deep(p)) al *= clamp(1 - (p.y - hole.cy) / (hole.ry * 1.3)); // sinking into the dark
      if (al <= 0.01) continue;
      put(gl, p, c.kind === 'piece' && p.a !== undefined ? p.a : alongAngle(c, i), al);
    }
    g.globalAlpha = 1; g.setTransform(DPR, 0, 0, DPR, DPR * shx, DPR * shy);
  }
  let shx = 0, shy = 0;
  function draw(now, dt) {
    shake = Math.max(0, shake - dt);
    shx = shake > 0 ? Math.sin(now * 0.09) * shake * 8 * S : 0; shy = shake > 0 ? Math.cos(now * 0.11) * shake * 6 * S : 0;
    if (cfg.parallax) { const on = editTool === 'off'; parX += ((on ? parTX : 0) - parX) * 0.06; parY += ((on ? parTY : 0) - parY) * 0.06; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(DPR, 0, 0, DPR, DPR * shx, DPR * shy);
    // the hole in the floor
    if (hole) { g.fillStyle = HOLE; holePath(); g.fill(); }
    // the line (bits of it that fell into the hole show only through the opening)
    g.strokeStyle = INK_S; g.lineWidth = cfg.lineWidth * boxH() / 900; g.lineCap = 'round'; g.lineJoin = 'round';
    const strokeLine = keep => {
      g.beginPath(); let on = false;
      curve.nodes.forEach((p, i) => { const ok = i > 0 && curve.rest[i - 1] !== null && keep(p) && keep(curve.nodes[i - 1]); if (ok) { const q = curve.nodes[i - 1]; if (!on) g.moveTo(q.x + PX(q.y), q.y + PY(q.y)); g.lineTo(p.x + PX(p.y), p.y + PY(p.y)); } on = ok; });
      g.stroke();
    };
    strokeLine(p => !deep(p));
    // tapeworm: only what has come out of the crack shows (drawn clipped to below the line)
    const wormAlpha = i => (worm.dOut[i] > worm.out + F ? 0 : 1);
    const clipBelowLine = () => {
      g.beginPath(); const c0 = curvePts[0], c1 = curvePts[curvePts.length - 1];
      g.moveTo(-50, H + 50); g.lineTo(-50, c0.y + PY(c0.y)); curvePts.forEach(p => g.lineTo(p.x + PX(p.y), p.y + PY(p.y))); g.lineTo(W + 50, c1.y + PY(c1.y)); g.lineTo(W + 50, H + 50); g.closePath();
      g.clip();
    };
    if (worm && worm.out > 0) { g.save(); clipBelowLine(); drawGlyphs(worm, F, wormAlpha); g.restore(); }
    for (const h of hairs) drawGlyphs(h, h.px);
    for (const s of strands) drawGlyphs(s, s.px);
    const dot = p => { g.globalAlpha = clamp(p.life / p.max * 1.5); g.beginPath(); g.arc(p.x + PX(p.y), p.y + PY(p.y), p.r, 0, 7); g.fill(); g.globalAlpha = 1; };
    g.fillStyle = INK_S;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += 260 * S * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      dot(p);
    }
    // the hole, inverted: whatever lies over it is drawn again in white, clipped to the opening,
    // so a letter on the rim is ink outside and white inside; what sank in fades into the dark
    if (hole) {
      g.save(); holePath(); g.clip();
      g.strokeStyle = HOLE_INK;
      strokeLine(p => !deep(p) && nearHole(p, 20));
      if (collapsed) { g.globalAlpha = 0.5; strokeLine(deep); g.globalAlpha = 1; }
      if (worm && worm.out > 0) { g.save(); clipBelowLine(); drawGlyphs(worm, F, wormAlpha, true); g.restore(); }
      for (const h of hairs) drawGlyphs(h, h.px, null, true);
      for (const s of strands) drawGlyphs(s, s.px, null, true);
      g.fillStyle = HOLE_INK; for (const p of parts) if (nearHole(p, 4)) dot(p);
      g.restore();
    }
    if (fail?.snow) drawSnow();
    if (editTool !== 'off') drawEdit();
  }
  function drawEdit() {
    g.lineWidth = 1;
    if (editTool === 'curve') ctrlPts().forEach(p => { g.fillStyle = '#fff'; g.strokeStyle = '#1f6f52'; g.beginPath(); g.arc(p.x, p.y, 5 * S, 0, 7); g.fill(); g.stroke(); });
    if (editTool === 'hairs') hairs.forEach(h => { const R = curvePts[h.rootIdx]; g.fillStyle = h.idx === editSel ? '#1f6f52' : '#4a4a4a'; g.beginPath(); g.arc(R.x, R.y, 4 * S, 0, 7); g.fill(); });
    if (worm) { const A = curvePts[worm.anchorIdx]; g.strokeStyle = '#1f6f52'; g.lineWidth = 1.5; g.beginPath(); g.arc(A.x, A.y, 8 * S, 0, 7); g.stroke(); }
  }

  // ── Loop ──
  // Area height: cfg.height, or (0) one screen, or taller if the whole tapeworm (its text plus
  // every hair's words) would not hang free below the crack.
  // The longest tapeworm in px at letter size f. resize() asks every frame and measuring all the text is not free,
  // so it is kept until something it is made of changes; while a font is loading it is measured every time.
  let fit = null, fontsLoaded = 0;
  const onFonts = () => { fontsLoaded++; };
  document.fonts?.addEventListener?.('loadingdone', onFonts);
  function longest(f) {
    const fonts = document.fonts, settled = fonts?.status !== 'loading';
    const from = [f, window.devicePixelRatio, fontsLoaded, fonts?.size, cfg.bold, cfg.addPlucked, cfg.stages.length];
    for (const st of cfg.stages) from.push(st.text);
    for (const h of cfg.hairs) from.push(h.text);
    if (settled && fit && fit.from.length === from.length && from.every((v, i) => v === fit.from[i])) return fit.len;
    let len = 0;
    for (const st of cfg.stages) { let l = measure(st.text, f).L; if (cfg.addPlucked) for (const h of cfg.hairs) if (h.text) l += measure(h.text + ' ', f).L; len = Math.max(len, l); }
    fit = settled ? { from, len } : null;
    return len;
  }
  function fitHeight(w, vh) {
    const bh = Math.min(vh, w * 0.8), f = cfg.fontSize * Math.max(0.6, 1.15 * bh / 900); // as in resize()
    const len = longest(f), top = Math.max(0, (vh - bh) * 0.25) + Math.max(...cfg.curve.map(p => p[1])) * bh;
    return Math.ceil(top + KWt * len + f * 3);
  }
  function resize() {
    const vh = Math.max(420, window.innerHeight), w0 = host.clientWidth;
    const want = cfg.height > 0 ? cfg.height : cfg.fitHeight ? Math.max(vh, w0 > 1 ? fitHeight(w0, vh) : vh) : vh;
    if (Math.abs(host.clientHeight - want) > 1) host.style.height = `${want}px`;
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    if (nw === W && nh === H && vh === VH && curve) return true;
    W = nw; H = nh; VH = Math.min(vh, H); DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    // everything scales with the drawing (letters, line, corners, dust), so it looks the same on
    // every screen; only on very small ones the letters stop shrinking, to stay readable
    const u = boxH() / 900;
    S = Math.max(0.6, 1.4 * u);
    F = cfg.fontSize * Math.max(0.6, 1.15 * u);
    build();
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
    if (editTool !== 'off' && hooks.isEditor && !hooks.isEditor()) { editTool = 'off'; editDrag = null; hooks.onEditToolOff?.(); }
    if (editTool === 'off') {
      if (collapsed) collapseT += dt;
      failTick(dt);
      // pieces that were waiting for their bit of line to drop
      for (const s of strands) if (s.delay !== undefined && collapseT >= s.delay) { s.nodes.forEach(p => { p.pin = null; }); s.delay = undefined; s.still = 0; }
      acc += dt * TICK; let n = 0;
      while (acc >= 1 && n < 10) { acc -= 1; n++; tick(); }
      if (acc > 3) acc = 0;
      if (impact > 2.2 && now - lastTap > 70) { lastTap = now; sfx.tap?.(Math.min(0.08, 0.012 + (impact - 2.2) * 0.009)); }
      impact = 0;
    }
    sfx.syncMute?.();
    draw(now, dt);
  }

  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(entries => {
      for (const en of entries) visible = en.isIntersecting;
      if (visible && !raf && alive) { last = performance.now(); raf = requestAnimationFrame(frame); }
    });
    io.observe(host);
  }
  raf = requestAnimationFrame(frame);
  function destroy() { if (!alive) return; alive = false; window.removeEventListener('pointermove', onParMove); document.fonts?.removeEventListener?.('loadingdone', onFonts); if (raf) cancelAnimationFrame(raf); io?.disconnect(); sfx.close(); cv.remove(); }

  return {
    destroy,
    restart: () => { stage = startStage(); build(); },
    setInk,
    setStage(k) { stage = clamp(Math.round(k) || 0, 0, lastStage); build(); },
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) frame(performance.now()); },
    setEditTool(tool) { editTool = ['curve', 'hairs', 'anchor'].includes(tool) ? tool : 'off'; editDrag = null; if (ptr) { ptr.node.held = null; ptr = null; } build(); },
    get editTool() { return editTool; },
    select(i) { editSel = i; },
    debug: () => ({ letters: onWorld ? 'new' : 'old',
      // unrounded, for recorded comparisons
      at: { worm: worm ? worm.nodes.map(p => [p.x, p.y]) : [], hairs: hairs.map(h => h.nodes.map(p => [p.x, p.y])), strands: strands.map(s => s.nodes.map(p => [p.x, p.y])), curve: curve ? curve.nodes.map(p => [p.x, p.y]) : [] },
      W, H, F, stage, plucked, fail: fail && { t: +fail.t.toFixed(2), snow: fail.snow }, samples: Object.keys(samples), pull: wormPull(), gape, trem: cheeks.map(c => c.level), crackIdx, lineDev: Math.max(...curve.nodes.map((p, i) => Math.hypot(p.x - curvePts[i].x, p.y - curvePts[i].y))), collapsed, collapseAfter: collapseAfter(), hairs: hairs.map(h => ({ text: h.glyphs.map(q => q.ch).join(''), root: curvePts[h.rootIdx], tip: h.nodes[h.nodes.length - 1], first: { x: h.nodes[0].x, y: h.nodes[0].y } })), worm: worm && { out: worm.out, len: worm.len, target: worm.target, text: worm.glyphs.map(q => q.ch).join(''), n: worm.glyphs.length, top: worm.nodes[0], bottom: worm.nodes[worm.nodes.length - 1] }, strands: strands.length, pieces: strands.map(s => s.glyphs.map(q => q.ch).join("") + " " + Math.round(s.nodes[0].x) + ">" + Math.round(s.nodes[s.nodes.length - 1].x)), curveN: curvePts.length })
  };
}
