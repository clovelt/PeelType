// One strand — two faces in profile, mouth to mouth across the page, sharing one strand of
// spaghetti that is a line of poetry (the user's sketch).
//
// The strand is a guitar string: grab it, pull it aside and let go, and it twangs. Every pluck
// brings the two faces a little closer (the strand sags as they do). When they are about an inch
// apart, a pull-cord falls from the sky: another line of text with a knob at its end. Pull it and
// the lights go out: everything turns black, and a sentence in white is left where the strand hung;
// it peels off the dark letter by letter.
//
// Everything is ink on the page, in the thick tapeworm scene's line style: straight strokes
// between uneven corners, black, the same weight. Letters are Verlet nodes with PeelType's letter
// physics; the whole drawing scales as one picture with the screen (box = min(VH, 0.8 W)).
//
// Config: pieceConfig.strand (schema: normalizeStrandConfig).
import { makeSfx } from './ingrown.js';
import { createTremble, gapeWeight } from './line-fx.js';
import { inkLine as inkLineFx, strokeInk, catmull } from './ink-line.js';
import { measureGlyphs, restsFor, makeString, stepString, drawString, nearestNode, stretchBeyond, arcBetween, asideOf, keepApart } from './letter-string.js';
import { createGlyphAtlas } from './glyph-atlas.js';
import { createLetterWorld } from './letter-world.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };
const pick = (raw, key, lang) => (lang === 'en' && raw?.[key + 'En'] !== undefined && String(raw[key + 'En']).trim() !== '' ? raw[key + 'En'] : raw?.[key]);
function rgbArr(hex) {
  const h = String(hex || '').trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return [74, 74, 74];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
const TICK = 120, DAMP = 0.97, K = 1.0;
const SLICE = 12; // ms of settling a frame while the loading screen is up
const graphemes = text => (typeof Intl !== 'undefined' && Intl.Segmenter
  ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(s => s.segment)
  : Array.from(text));

// The drawing, traced from the sketch (1070 × 930): x / 1070 and y / 930 of the drawing's box.
// Each face is one line, forehead to neck, split at the corner of the mouth (where the lips meet):
// the face line ends there (the upper lip), the chin line starts there (the lower lip). No ears.
const SK_W = 1070, SK_H = 930;
const FACE_L = [[101, 181], [131, 247], [154, 284], [187, 324], [226, 375], [272, 408], [286, 423], [287, 434], [284, 443], [245, 469], [237, 480], [231, 494], [231, 513], [238, 528], [245, 534], [266, 541], [272, 550], [271, 559], [258, 572], [254, 574], [246, 574]];
const CHIN_L = [[246, 574], [273, 581], [269, 582], [274, 585], [275, 601], [273, 608], [270, 612], [255, 619], [252, 630], [256, 643], [280, 668], [285, 679], [290, 703], [290, 718], [283, 751], [271, 767], [253, 776], [231, 780], [194, 779], [173, 783], [157, 793], [146, 811]];
const FACE_R = [[973, 191], [946, 252], [918, 300], [881, 345], [856, 381], [808, 416], [796, 431], [796, 440], [799, 448], [828, 469], [841, 486], [846, 499], [848, 511], [842, 532], [834, 540], [812, 549], [807, 557], [808, 563], [818, 574], [817, 577], [828, 576]];
const CHIN_R = [[828, 576], [817, 577], [811, 585], [805, 601], [808, 615], [824, 625], [827, 637], [824, 647], [803, 669], [794, 688], [790, 709], [790, 731], [796, 755], [807, 773], [824, 782], [847, 787], [879, 786], [904, 793], [916, 802], [924, 819]];
const EAR_L = null, EAR_R = null; // { c: [x, y], rx, ry, mark: [[x, y], …] } draws an ear (the Shape tool can keep one)
const FACE_STEP = 7; // corners closer together than the game line's 12, so the lips keep their curls
const MOUTH_L = [252, 576], MOUTH_R = [822, 576];
// the drawing as editable data (cfg.shape overrides any part; the Shape tool drags its points)
export const DEFAULT_STRAND_SHAPE = { faceL: FACE_L, chinL: CHIN_L, faceR: FACE_R, chinR: CHIN_R, earL: EAR_L, earR: EAR_R, mouthL: MOUTH_L, mouthR: MOUTH_R };
const ptsOk = v => Array.isArray(v) && v.length >= 2 && v.every(p => Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite));
const ptOk = v => Array.isArray(v) && v.length >= 2 && Number.isFinite(v[0]) && Number.isFinite(v[1]);
function normalizeShape(raw = {}) {
  const d = structuredClone(DEFAULT_STRAND_SHAPE), r = raw && typeof raw === 'object' ? raw : {};
  for (const k of ['faceL', 'chinL', 'faceR', 'chinR']) if (ptsOk(r[k])) d[k] = r[k].map(p => [+p[0], +p[1]]);
  for (const k of ['mouthL', 'mouthR']) if (ptOk(r[k])) d[k] = [+r[k][0], +r[k][1]];
  for (const k of ['earL', 'earR']) if (r[k] && ptOk(r[k].c) && d[k]) d[k] = { ...d[k], c: [+r[k].c[0], +r[k].c[1]], mark: ptsOk(r[k].mark) ? r[k].mark : d[k].mark.map((m, i) => [m[0] + r[k].c[0] - d[k].c[0], m[1] + r[k].c[1] - d[k].c[1]]) };
  return d;
}
const CORD_X = 505; // where the pull-cord hangs (sketch x)

// ── Config ────────────────────────────────────────────────────────────────────
export function normalizeStrandConfig(raw = {}, lang = 'es') {
  return {
    text: String(pick(raw, 'text', lang) ?? '').replace(/\s+/g, ' ').trim(),
    cordText: String(pick(raw, 'cordText', lang) ?? '').replace(/\s+/g, ' ').trim(),
    darkText: String(pick(raw, 'darkText', lang) ?? '').replace(/\s+/g, ' ').trim(), // in white once the lights are out; peelable
    fontSize: clamp(num(raw.fontSize, 13), 8, 48),
    fontFamily: String(raw.fontFamily ?? ''),
    bold: raw.bold !== false,
    lineWidth: clamp(num(raw.lineWidth, 2.2), 0.5, 12),   // px when the drawing is 900 px tall
    wave: clamp(num(raw.wave, 2.5), 0, 14),               // how uneven the ink lines are
    plucks: clamp(Math.round(num(raw.plucks, 6)), 1, 40), // plucks until the faces are close
    pluckAt: clamp(num(raw.pluckAt, 1), 0.2, 8),          // how far (letters) to pull the strand aside for a pluck
    closeGap: clamp(num(raw.closeGap, 96), 20, 600),      // mouth to mouth when they're close (px at a 900-px drawing; ~an inch)
    // they eat whatever hangs loose, so the strand stays tight: how low its middle hangs (px at a 900-px drawing)
    startSag: clamp(num(raw.startSag, 20), 0, 400),       // at the start
    endSag: clamp(num(raw.endSag, 2), 0, 400),            // when they're close
    pullAt: clamp(num(raw.pullAt, 1.4), 0.3, 10),         // how hard (letters of stretch) to pull the cord
    // line effects (js/line-fx.js): lips parting while they swallow; a tremble on each pluck (off by default)
    gape: clamp(num(raw.gape, 0.9), 0, 3),                // how far each lip opens while they eat (× letter size); at rest they hold the strand
    gapeWidth: clamp(num(raw.gapeWidth, 44), 2, 200),     // how far along the lips it reaches (px at a 900-px drawing)
    tremble: clamp(num(raw.tremble, 0), 0, 6),            // how strong the faces tremble on a pluck (0 = not at all)
    trembleSpeed: clamp(num(raw.trembleSpeed, 3), 0.2, 20),
    trembleTime: clamp(num(raw.trembleTime, 1.2), 0.1, 20),
    gravity: clamp(num(raw.gravity, 1), 0, 3),
    parallax: clamp(num(raw.parallax, 10), 0, 60),
    tilt: clamp(num(raw.tilt, 6), 0, 20),                 // degrees: how far each face tilts (around its mouth) towards the cursor
    dance: clamp(num(raw.dance, 0), 0, 60),               // px at a 900-px drawing: the faces drift against each other with the cursor's height (up: left face down, right face up)
    on: raw.on && typeof raw.on === 'object' ? raw.on : {}, // moment → actions (see emit below), like the events of text scenes
    shape: normalizeShape(raw.shape),
    sound: raw.sound === undefined ? true : Boolean(raw.sound)
  };
}

// ── Game ──────────────────────────────────────────────────────────────────────
export function createStrandGame(host, rawConfig, hooks = {}) {
  const lang = hooks.lang === 'en' ? 'en' : 'es';
  const onWorld = hooks.letters === 'new'; // the strand's, the cord's and the dark's letters in the shared letter world (?letters=old in the link: this file's own older loop)
  const cfg = normalizeStrandConfig(rawConfig || {}, lang);
  const fontFamily = cfg.fontFamily ? (/,|^(monospace|serif|sans-serif)$/.test(cfg.fontFamily) ? cfg.fontFamily : `"${cfg.fontFamily}", Georgia, serif`) : (hooks.fontFamily || "'EB Garamond', Georgia, serif");
  let INK_S = `rgb(${rgbArr(hooks.ink || '#4a4a4a').join(',')})`;
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d');

  let built = false, W = 1, H = 1, VH = 1, DPR = 1, F = 20, U = 1, alive = true, visible = true, raf = 0, last = performance.now(), acc = 0, sleepTicks = 0;
  const atlas = createGlyphAtlas(); // letters drawn once, then copied (fillText re-rasterised every turned letter every frame: 7.9 ms a frame pulling the strand, CPU 4x slower)
  let job = null, failed = false; // the strand still settling, over several frames, while the loading screen is up
  let strand = null, cord = null, ptr = null, dark = false, step = 0, offset = 0, offsetTarget = 0, gap0 = 0, gapClose = 0, cordT = -1;
  let ended = false, sw = 0, take = 0, gapeK = 0, solids = null; // how much each mouth has swallowed (px of strand); how open the lips are (0…1)
  const faceTremble = [createTremble(), createTremble()];
  let inkCache = null; // the faces' ink lines, recomputed only when the faces move
  const font = px => `${cfg.bold ? 'bold ' : ''}${Math.max(4, px).toFixed(1)}px ${fontFamily}`;
  const boxH = () => Math.min(VH, W * 0.8), boxW = () => boxH() / 0.8, boxTop = () => Math.max(0, (VH - boxH()) * 0.25);
  const toPx = ([x, y]) => ({ x: W / 2 + (x / SK_W - 0.5) * boxW(), y: boxTop() + (y / SK_H) * boxH() });

  const measure = (text, px) => measureGlyphs(g, text, font(px));
  // letters laid from A to B, link rest = their advances (a string of letters, js/letter-string.js)
  function chainOf(text, A, B) { const m = measure(text, F); return makeString(m.glyphs, restsFor(m.glyphs, K), A, B); }

  // A string as particles and links of the letter world, set to do what the loop of letter-string.js does: one step
  // a tick, the links solved `iters` times in order, no friction. The particles stand in for the string's nodes
  // (x, y, px, py, pin, held). Each string has its own world. apart: its letters keep that far from each other
  // (met in order, two almost in the same place left alone, as keepApart); without it they pass through one
  // another. heavy: extra weight on the last letter (the knob).
  function worldString(line, { gmul = 1, iters, apart = 0, heavy = 0 }) {
    const world = createLetterWorld({ gravity: 0.15 * cfg.gravity * U * gmul, damping: DAMP, substeps: 1, iterations: iters, maxSpeed: 40, sleep: false, inOrder: true, samePlace: 1e-6 });
    const last = line.nodes.length - 1;
    line.nodes = line.nodes.map((p, i) => world.add(p.x, p.y, { r: apart / 2, friction: 0, cat: apart ? 2 : 0, mask: apart ? 2 : 0, gravity: heavy && i === last ? heavy : 1, owner: apart ? line : null, idx: i }));
    line.rest.forEach((rest, i) => world.link(line.nodes[i], line.nodes[i + 1], { rest }));
    line.world = world;
  }
  // one tick of it; a pinned letter arrives where its pin is with no speed, as in the loop (it may be let go next)
  function stepWorld(line) {
    for (const p of line.nodes) if (p.pin) { p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; }
    line.world.step();
  }

  // the faces move toward each other: each by `offset` px (left one right, right one left)
  const SH = cfg.shape; // the drawing (editable with the Shape tool)
  const mouthL = () => { const p = toPx(SH.mouthL); return { x: p.x + offset, y: p.y }; };
  const mouthR = () => { const p = toPx(SH.mouthR); return { x: p.x - offset, y: p.y }; };

  function build() {
    built = false; job = null;
    endNight();
    dark = false; ended = false; step = 0; ptr = null; cord = null; cordT = -1; inkCache = null; sw = take = 0; gapeK = 0; solids = null;
    faceTremble.forEach(t => { t.set(0, 0); t.configure({ amplitude: F * 0.15 * cfg.tremble, speed: cfg.trembleSpeed, seconds: cfg.trembleTime }); });
    const a = toPx(SH.mouthL), b = toPx(SH.mouthR), d = Math.hypot(b.x - a.x, b.y - a.y);
    if (!cfg.text) { strand = null; offset = offsetTarget = 0; built = true; return; }
    const probe = measure(cfg.text, F);
    const L = probe.glyphs.reduce((s, gl, i, arr) => s + (i ? (arr[i - 1].w + gl.w) / 2 * K : 0), 0);
    // taut to start with: if the poem is shorter than the gap, the faces start that much closer
    gap0 = Math.min(d, L / 1.004);
    offset = offsetTarget = Math.max(0, (d - gap0) / 2);
    gapClose = Math.min(gap0, cfg.closeGap * U);
    strand = chainOf(cfg.text, mouthL(), mouthR());
    if (onWorld) { worldString(strand, { gmul: 0.4, iters: 40 }); strand.world.between = () => hitFaces(strand); }
    strand.nodes[0].pin = mouthL(); strand.nodes[strand.nodes.length - 1].pin = mouthR();
    // settle before it shows: in one piece, or a slice a frame behind the loading screen
    job = settleStart();
    if (!hooks.covered?.()) run();
  }
  function* settleStart() {
    function* settle(n) { sw = eaten(); swallowPins(); for (let k = 0; k < n; k++) { stepChain(strand, 0.4, 40, 0.97); yield; } }
    yield* settle(240);
    // the letters stretch a little under their weight: see how low it really hangs and take in the difference
    for (let round = 0; round < 3 && sw > 0; round++) {
      const a0 = mouthL(), b0 = mouthR(), want = cfg.startSag * U; let low = 0;
      for (const p of strand.nodes) if (!p.inside) { const t = clamp((p.x - a0.x) / ((b0.x - a0.x) || 1)); low = Math.max(low, p.y - lerp(a0.y, b0.y, t)); }
      if (low <= want + 1) break;
      take += 4 * (low * low - want * want) / (3 * Math.max(1, gap0));
      yield* settle(160);
    }
    built = true;
  }
  // as much of the settling as fits in `ms` (all of it without)
  function run(ms = Infinity) {
    const until = performance.now() + ms;
    while (!job.next().done) if (performance.now() >= until) return;
    job = null;
  }
  // how much of the strand is in each mouth: all it doesn't need to reach across the gap as it is now
  function eaten() {
    const a = mouthL(), b = mouthR(), gap = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    const t = gap0 > gapClose ? clamp((gap0 - gap) / (gap0 - gapClose)) : 1, s = lerp(cfg.startSag, cfg.endSag, t) * U;
    return clamp((strand.L - gap - 8 * s * s / (3 * gap)) / 2 + take * gap / gap0, 0, Math.max(0, strand.L / 2 - F));
  }
  function dropCord() {
    if (!cfg.cordText || cord) return;
    emit('close');
    const top = { x: toPx([CORD_X, 0]).x, y: -F * 0.5 };
    const c = chainOf(cfg.cordText, top, { x: top.x, y: top.y + 10 });
    if (onWorld) { worldString(c, { iters: 30, heavy: 4 }); c.world.between = () => hitFaces(c); }
    // it starts rolled up above the page and falls in
    c.nodes.forEach((p, i) => { p.x = p.px = top.x + Math.sin(i * 0.7) * F * 0.3; p.y = p.py = top.y - i * F * 0.3; });
    c.nodes[0].pin = { ...top }; c.top = top;
    cord = c; cordT = 0;
    sfx.burst(300, 0.25, 0.12, 0, 0.7); // the rustle of it dropping
  }

  // ── The heads turn a little around their mouths (which stay put, so the strand does too) ──
  // each face tilts towards the cursor (or the finger, while it's down), over a very slow small sway
  const rot = [0, 0]; let clock = 0, look = null;
  function turnHeads() {
    clock += 1 / TICK;
    const [l, r] = heads(), near = clamp((r.edge - l.edge - 2 * offset) / (220 * U)); // nose to nose they turn less
    const A = cfg.tilt * Math.PI / 180 * lerp(0.45, 1, near), still = editTool !== 'off';
    [mouthL(), mouthR()].forEach((m, i) => {
      const dir = i ? -1 : 1; let to = 0.2 * Math.sin(clock * 0.9 - i * 0.7);
      if (look) to += 0.8 * dir * Math.sin(Math.atan2(look.y - m.y, Math.max((look.x - m.x) * dir, boxW() * 0.15))); // up, down, or straight at it
      rot[i] += ((still ? 0 : A * to) - rot[i]) * 0.03;
    });
  }
  const onLook = e => { const b = cv.getBoundingClientRect(); look = { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const onLookEnd = e => { if (e.pointerType !== 'mouse') look = null; };
  if (cfg.tilt) { window.addEventListener('pointermove', onLook, { passive: true }); window.addEventListener('pointerup', onLookEnd); window.addEventListener('pointercancel', onLookEnd); }
  const turn = (x, y, m, a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - m.x, dy = y - m.y; return { x: m.x + dx * c - dy * s, y: m.y + dx * s + dy * c }; };

  // ── Physics ──
  // The heads are solid: letters rest on the lips, noses and chins instead of passing through them.
  // Each head is its drawn line closed off behind it, kept where it is with no offset.
  function heads() {
    if (solids) return solids;
    const head = (face, chin, back) => {
      const line = catmull(face.map(toPx), 5 * U).concat(catmull(chin.map(toPx), 5 * U));
      const far = back * 3 * W + W / 2, poly = [...line, { x: far, y: line[line.length - 1].y }, { x: far, y: line[0].y }];
      const my = toPx(back < 0 ? SH.mouthL : SH.mouthR).y, lips = line.filter(p => Math.abs(p.y - my) < 26 * U).map(p => p.x);
      return { line, poly, back, my, lip: back < 0 ? Math.max(...lips) : Math.min(...lips), edge: line.reduce((m, p) => back < 0 ? Math.max(m, p.x) : Math.min(m, p.x), back < 0 ? -Infinity : Infinity), y0: Math.min(...line.map(p => p.y)), y1: Math.max(...line.map(p => p.y)) };
    };
    return (solids = [head(SH.faceL, SH.chinL, -1), head(SH.faceR, SH.chinR, 1)]);
  }
  // where a letter at (x, y) ends up: itself, or the nearest place outside the heads
  function outside(x, y) {
    const R = F * 0.45 + cfg.lineWidth * U / 2;
    for (const h of heads()) {
      const dx = h.back < 0 ? offset : -offset, m = h.back < 0 ? mouthL() : mouthR();
      const a0 = rot[h.back < 0 ? 0 : 1], at = turn(x, y, m, -a0), X = at.x - dx, Y = at.y; // in the head's own place
      if (h.back < 0 ? X > h.edge + R : X < h.edge - R) continue;
      if (Y < h.y0 - R || Y > h.y1 + R) continue;
      const r = Math.min(R, Math.hypot(x - m.x, Y - m.y) * 0.45); // the corner of the mouth is narrower than a letter
      let bx = 0, by = 0, inside = false;
      for (let i = 0, j = h.poly.length - 1; i < h.poly.length; j = i++) {
        const a = h.poly[i], b = h.poly[j];
        if ((a.y > Y) !== (b.y > Y) && X < (b.x - a.x) * (Y - a.y) / (b.y - a.y) + a.x) inside = !inside;
      }
      // the nearest place on the face's line: inside at any distance, outside only one nearer than r counts, and a
      // piece of line wholly further off along x or y than the best so far (with room for rounding) can't be it
      let bd = inside ? Infinity : r;
      for (let i = 1; i < h.line.length; i++) {
        const a = h.line[i - 1], b = h.line[i], lim = bd + 1e-6;
        if ((a.x - X > lim && b.x - X > lim) || (X - a.x > lim && X - b.x > lim) || (a.y - Y > lim && b.y - Y > lim) || (Y - a.y > lim && Y - b.y > lim)) continue;
        const ex = b.x - a.x, ey = b.y - a.y, t = clamp(((X - a.x) * ex + (Y - a.y) * ey) / (ex * ex + ey * ey || 1));
        const qx = a.x + ex * t, qy = a.y + ey * t, d = Math.hypot(X - qx, Y - qy);
        if (d < bd) { bd = d; bx = qx; by = qy; }
      }
      if (!inside && bd >= r) continue;
      let nx = X - bx, ny = Y - by; const l = Math.hypot(nx, ny);
      if (l < 1e-3) { nx = -h.back; ny = 0; } else { nx /= l; ny /= l; if (inside) { nx = -nx; ny = -ny; } }
      ({ x, y } = turn(bx + nx * r + dx, by + ny * r, m, a0));
    }
    return { x, y };
  }
  // how visible a letter is: whole outside, fading as it goes in between the lips, gone deep in the mouth
  function seen(p) {
    const [l, r] = heads();
    const into = Math.abs(p.y - l.my) < 30 * U ? l.lip + offset - p.x : -1, intoR = Math.abs(p.y - r.my) < 30 * U ? p.x - (r.lip - offset) : -1;
    const d = Math.max(into, intoR); if (d <= 0) return 1;
    const deep = Math.max(F * 1.8, into > 0 ? l.lip + offset - mouthL().x : mouthR().x - r.lip + offset), t = clamp(d / deep);
    return 1 - t * t * (3 - 2 * t);
  }
  function hitFaces(c) {
    for (const p of c.nodes) {
      if (p.pin || p.held) continue;
      const q = outside(p.x, p.y), dx = q.x - p.x, dy = q.y - p.y;
      if (dx || dy) { p.x = q.x; p.y = q.y; p.px += dx; p.py += dy; } // pushed out, not thrown
    }
  }
  function stepChain(c, gmul, iters, damp, heavyEnd = 0) {
    if (c.world) { c.world.damping = damp; stepWorld(c); } // (gravity, passes and the knob's weight were set with the world)
    else stepString(c, { gravity: 0.15 * cfg.gravity * U * gmul, damp, iters, heavyEnd, collide: hitFaces });
    for (const p of c.nodes) { if (p.pin || p.held) continue; if (p.y > H - F * 0.4) { p.y = p.py = H - F * 0.4; } }
  }
  // how far the held point is from the straight line between the mouths (in letters)
  function aside() {
    if (!strand || !ptr || ptr.chain !== strand || !ptr.node.held) return 0;
    return asideOf(mouthL(), mouthR(), ptr.node.held, F);
  }
  function cordPull() {
    if (!cord || !ptr || ptr.chain !== cord || !ptr.node.held) return 0;
    return stretchBeyond(cord.top, ptr.node.held, arcBetween(cord, 0, cord.nodes.indexOf(ptr.node)), F);
  }
  // a moment of the game runs the actions set for it in cfg.on (sound, lightsOut, nextScene…, the
  // events system's actions); returns how many ran
  function emit(moment, p) {
    const list = [].concat(cfg.on?.[moment] || []).filter(a => a && a.type);
    for (const a of list) { try { hooks.runAction?.(a, p || { x: W / 2, y: H / 2 }); } catch (e) { console.warn('action failed', moment, e); } }
    return list.length;
  }
  function pluck() {
    emit('pluck');
    step = Math.min(cfg.plucks, step + 1);
    const gap = lerp(gap0, gapClose, step / cfg.plucks), d = (() => { const a = toPx(SH.mouthL), b = toPx(SH.mouthR); return Math.hypot(b.x - a.x, b.y - a.y); })();
    offsetTarget = Math.max(0, (d - gap) / 2);
    if (cfg.tremble > 0) { faceTremble[0].kick(SH.faceL.length - 1, 1); faceTremble[1].kick(SH.faceR.length - 1, 1); }
    twang(lerp(196, 294, step / cfg.plucks)); // higher as the strand gets shorter and tighter
  }
  function swallowPins() {
    const mL = mouthL(), mR = mouthR(), a = strand.arc, L = strand.L;
    strand.nodes.forEach((p, i) => { // inside a mouth: pinned on a line into the head, out of sight
      if (a[i] <= sw) { p.pin = { x: mL.x - (sw - a[i]), y: mL.y }; p.inside = true; }
      else if (L - a[i] <= sw) { p.pin = { x: mR.x + (sw - (L - a[i])), y: mR.y }; p.inside = true; }
      else if (p.inside) { p.pin = null; p.inside = false; }
    });
  }
  function tick() {
    if (night) { nightTick(); return; }
    if (dark) return;
    const before = offset;
    offset += (offsetTarget - offset) * 0.025; if (Math.abs(offsetTarget - offset) < 0.05) offset = offsetTarget;
    if (offset !== before) inkCache = null;
    if (cfg.tilt) turnHeads();
    // eating: the ends of the strand slide into the mouths as fast as they come closer; the lips part meanwhile
    if (strand) sw = eaten();
    const swallowing = Math.abs(offsetTarget - offset) > 0.5, gk = gapeK;
    gapeK += ((swallowing ? 1 : 0) - gapeK) * 0.08; if (gapeK < 0.002) gapeK = 0;
    if (Math.abs(gapeK - gk) > 0.0005 || faceTremble[0].level > 0 || faceTremble[1].level > 0) inkCache = null;
    faceTremble.forEach(t => t.tick());
    if (strand) {
      swallowPins();
      stepChain(strand, 0.4, 40, 0.985); // a string rings a little longer than loose letters
    }
    if (step >= cfg.plucks && !cord && Math.abs(offsetTarget - offset) < 1) dropCord();
    if (cord) {
      cordT += 1 / TICK;
      stepChain(cord, 1, 30, DAMP, 4);
      if (cordPull() > cfg.pullAt) lightsOut();
    }
  }
  // the cord pulled: its actions (cfg.on.cordPull, e.g. lightsOut) — or, with none set, the page goes black here
  function lightsOut() {
    if (ptr) { ptr.node.held = null; ptr = null; }
    sfx.burst(3200, 0.02, 0.5, 0, 3); sfx.beep(140, 70, 0.07, 'square', 0.12, 0.01); // the switch
    const acts = [].concat(cfg.on?.cordPull || []).filter(a => a && a.type);
    if (emit('cordPull')) ended = true; else dark = true;
    if (cfg.darkText && (dark || acts.some(a => a.type === 'lightsOut'))) startNight();
  }

  // ── In the dark: a sentence in white where the strand hung, stuck to the page until it's peeled ──
  // It has its own canvas, over the black page (finale-fx.js, z 25); the scene's canvas still takes the input.
  const PEEL_AT = 0.5; // letters of pull before the next letter comes off
  let night = null;    // { cv, g, lines: [string + from, home[]] }
  function startNight() {
    const c = document.createElement('canvas');
    c.className = 'strand-night';
    Object.assign(c.style, { position: 'fixed', zIndex: '26', pointerEvents: 'none' });
    document.body.appendChild(c);
    night = { cv: c, g: c.getContext('2d'), lines: [] }; danY = 0;
    layNight();
  }
  function endNight() { night?.cv.remove(); night = null; }
  // laid out in as many lines as it needs; after a resize what was peeled stays peeled
  function layNight(kx = 1, ky = 1) {
    const was = []; for (const s of night.lines) s.nodes.forEach((p, i) => { if (!p.pin) was[s.from + i] = p; });
    const all = measure(cfg.darkText, F).glyphs, spans = [];
    for (let from = 0; from < all.length;) {
      let w = 0, i = from, space = -1;
      for (; i < all.length; i++) { w += all[i].w; if (w > W * 0.86 && space > from) break; if (all[i].ch === ' ') space = i; }
      const more = i < all.length; spans.push([from, more ? space : i]); from = more ? space + 1 : i;
    }
    const my = toPx(SH.mouthL).y;
    night.lines = spans.map(([from, to], k) => {
      const glyphs = all.slice(from, to), rest = restsFor(glyphs, K), L = rest.reduce((a, b) => a + b, 0), y = my + (k - (spans.length - 1) / 2) * F * 1.9;
      const s = makeString(glyphs, rest, { x: W / 2 - L / 2, y }, { x: W / 2 + L / 2, y });
      if (onWorld) worldString(s, { iters: 30, apart: F * 0.6 });
      s.from = from; s.home = s.nodes.map(p => ({ x: p.x, y: p.y }));
      s.nodes.forEach((p, i) => { const o = was[from + i]; if (o) { p.x = p.px = o.x * kx; p.y = p.py = o.y * ky; } else p.pin = { ...s.home[i] }; });
      return s;
    });
  }
  function unstick(s, i) {
    s.nodes[i].pin = null;
    sfx.burst(2600 + Math.random() * 900, 0.02, 0.1, 0, 2); // a dry tick
    if (s.nodes.every(p => !p.pin)) sfx.burst(1500, 0.06, 0.13, 0, 1.2); // the last one: it lets go
  }
  function peel(s, p, at) {
    const h = s.nodes.indexOf(p), H0 = s.home[h], pull = PEEL_AT * F;
    if (p.pin) { // still stuck: it gives a little, then comes off
      const dx = at.x - ptr.from.x, dy = at.y - ptr.from.y;
      if (Math.hypot(dx, dy) <= pull) { p.pin = { x: H0.x + dx * 0.4, y: H0.y + dy * 0.4 }; return; }
      unstick(s, h);
    }
    p.held = at;
    for (const dir of [-1, 1]) { // the next stuck letter each way comes off once the loose ones can't reach the hand
      let j = h + dir; while (s.nodes[j] && !s.nodes[j].pin) j += dir;
      if (s.nodes[j] && Math.hypot(at.x - s.home[j].x, at.y - s.home[j].y) - arcBetween(s, h, j) > pull) unstick(s, j);
    }
  }
  function nightTick() {
    if (ptr) peel(ptr.chain, ptr.node, ptr.at);
    for (const s of night.lines) {
      if (s.nodes.every(p => p.pin)) { for (const p of s.nodes) { p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; } continue; }
      if (s.world) stepWorld(s);
      else {
        stepString(s, { gravity: 0.15 * cfg.gravity * U, damp: DAMP, iters: 30 });
        keepApart(s, F * 0.6);
      }
      const floor = H - F * 0.7, side = F * 0.5;
      for (const p of s.nodes) {
        if (p.pin || p.held) continue;
        if (p.y > floor) { p.y = p.py = floor; p.px = lerp(p.px, p.x, 0.3); } // the floor grips a little
        if (p.x < side) p.x = p.px = side; else if (p.x > W - side) p.x = p.px = W - side;
      }
    }
  }
  function nightNearest(x, y) {
    let best = null, bd = Math.max(F * 1.1, 16);
    for (const s of night.lines) s.nodes.forEach((p, i) => { if (s.glyphs[i].ch === ' ') return; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { chain: s, node: p }; } });
    return best;
  }
  function drawNight() {
    const c = night.cv, b = cv.getBoundingClientRect(), box = `${b.left},${b.top},${b.width},${b.height}`;
    if (night.box !== box) { night.box = box; Object.assign(c.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` }); }
    if (c.width !== cv.width || c.height !== cv.height) { c.width = cv.width; c.height = cv.height; }
    night.g.setTransform(1, 0, 0, 1, 0, 0); night.g.clearRect(0, 0, c.width, c.height);
    const f = font(F);
    for (const s of night.lines) drawString(night.g, s, { font: f, color: '#ffffff', dpr: DPR, shift: p => ({ x: PX(p.y), y: PY(p.y) }), glyph: (gl, sn) => atlas.draw(night.g, gl.ch, f, '#ffffff', DPR, Math.abs(sn) > 0.02) });
  }

  // the twang: a plucked string (Karplus-Strong), rendered once per pluck
  function twang(freq) {
    const ctx = sfx.ctx; if (!ctx || !sfx.master) return;
    const sr = ctx.sampleRate, n = Math.floor(sr * 1.6), N = Math.max(2, Math.round(sr / freq));
    const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
    for (let i = N; i < n; i++) d[i] = (d[i - N] + d[i - N + 1]) * 0.4975;
    const s = ctx.createBufferSource(), gn = ctx.createGain(); s.buffer = buf; gn.gain.value = 0.45;
    s.connect(gn); gn.connect(sfx.master); s.start();
  }

  // ── Ink: the thick scene's line style (straight strokes between uneven corners) ──
  // the game line style (js/ink-line.js)
  const inkLine = (P, seed, step = 12) => inkLineFx(P, { seed, step, wave: cfg.wave, u: U });
  function ellipsePts(c, rx, ry, dx) { const p = toPx(c), out = []; for (let k = 0; k <= 16; k++) { const a = TAU * k / 16; out.push({ x: p.x + dx + Math.cos(a) * rx / SK_W * boxW(), y: p.y + Math.sin(a) * ry / SK_H * boxH() }); } return out; }
  function faceInk() {
    if (inkCache) return inkCache;
    const sh = (P, dx) => P.map(q => { const p = toPx(q); return { x: p.x + dx, y: p.y }; });
    const tt = performance.now() / 1000, hold = Math.min(cfg.gape, 0.35), G = F * lerp(hold, cfg.gape, gapeK), R = Math.max(cfg.gapeWidth * U, F * 1.8);
    // lips: the upper one (end of the face line) lifts, the lower one (start of the chin line) drops
    const lips = (P, m, dir, tr, rootI) => P.map((p, i) => {
      let x = p.x, y = p.y + (G ? dir * G * gapeWeight(Math.hypot(p.x - m.x, p.y - m.y), R) : 0);
      if (tr.level > 0) { const o = tr.offset(i, i / Math.max(1, P.length - 1), tt); x += o * 0.6; y += o * 0.8 * dir; }
      return { x, y };
    });
    const mL = mouthL(), mR = mouthR();
    inkCache = [
      inkLine(lips(sh(SH.faceL, offset), mL, -1, faceTremble[0]), 11, FACE_STEP), inkLine(lips(sh(SH.chinL, offset), mL, 1, faceTremble[0]), 23, FACE_STEP),
      ...(SH.earL ? [inkLine(ellipsePts(SH.earL.c, SH.earL.rx, SH.earL.ry, offset), 37, 6), sh(SH.earL.mark, offset)] : []),
      inkLine(lips(sh(SH.faceR, -offset), mR, -1, faceTremble[1]), 41, FACE_STEP), inkLine(lips(sh(SH.chinR, -offset), mR, 1, faceTremble[1]), 53, FACE_STEP),
      ...(SH.earR ? [inkLine(ellipsePts(SH.earR.c, SH.earR.rx, SH.earR.ry, -offset), 67, 6), sh(SH.earR.mark, -offset)] : [])
    ];
    inkCache.forEach((P, i) => { P.right = i >= inkCache.length / 2; }); // the left head's lines come first
    return inkCache;
  }

  // ── Parallax (drawing only): nearer the top shifts more ──
  let parX = 0, parY = 0, parTX = 0, parTY = 0;
  const parK = y => 1 - 0.75 * clamp(y / Math.max(1, H));
  const PX = y => parX * parK(y), PY = y => parY * parK(y);
  // the dance: the cursor's height tilts the pair, the left face one way and the right face the other;
  // the strand between them follows (0 at the middle)
  let danY = 0, danT = 0;
  const DY = x => { // each head moves whole; between them it blends, and it fades out as they come together
    if (!danY) return 0;
    const [l, r] = heads(), a = l.edge + offset, b = r.edge - offset;
    return danY * clamp((b - a) / (220 * U)) * (1 - 2 * clamp((x - a) / Math.max(1, b - a)));
  };
  const SX = p => PX(p.y), SY = p => PY(p.y) + DY(p.x);
  const onParMove = e => {
    if (e.pointerType !== 'mouse') return;
    const a = cfg.parallax * U, my = e.clientY / Math.max(1, innerHeight) - 0.5;
    parTX = -(e.clientX / Math.max(1, innerWidth) - 0.5) * 2 * a; parTY = -my * 2 * a * 0.6;
    danT = -my * 2 * cfg.dance * U;
  };
  if (cfg.parallax || cfg.dance) window.addEventListener('pointermove', onParMove, { passive: true });

  // ── Draw ──
  const strokePath = P => strokeInk(g, P, p => ({ x: SX(p), y: SY(p) }));
  function drawLetters(c) {
    const f = font(F);
    drawString(g, c, { font: f, color: INK_S, dpr: DPR, shift: p => ({ x: SX(p), y: SY(p) }), 
      glyph: (gl, sn, p) => {
        const al = c === strand ? seen(p) : 1; if (al < 0.02) return;
        g.globalAlpha = al; atlas.draw(g, gl.ch, f, INK_S, DPR, Math.abs(sn) > 0.02); g.globalAlpha = 1;
      } });
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (night) { parX += (parTX - parX) * 0.06; parY += (parTY - parY) * 0.06; drawNight(); if (!dark) return; }
    if (dark) { g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); return; }
    g.clearRect(0, 0, cv.width, cv.height);
    const still = editTool !== 'off'; parX += ((still ? 0 : parTX) - parX) * 0.06; parY += ((still ? 0 : parTY) - parY) * 0.06; danY += ((still ? 0 : danT) - danY) * 0.05; if (Math.abs(danY) < 0.01) danY = 0; // the Shape tool holds the drawing still
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.strokeStyle = INK_S; g.fillStyle = INK_S; g.lineWidth = cfg.lineWidth * U; g.lineCap = 'round'; g.lineJoin = 'round';
    const pivot = [mouthL(), mouthR()];
    for (const P of faceInk()) { const i = P.right ? 1 : 0; strokePath(rot[i] ? P.map(p => turn(p.x, p.y, pivot[i], rot[i])) : P); }
    if (editTool === 'shape') drawHandles();
    if (strand) drawLetters(strand);
    if (cord) {
      drawLetters(cord);
      const e = cord.nodes[cord.nodes.length - 1], b = cord.nodes[cord.nodes.length - 2] || e;
      const dl = Math.hypot(e.x - b.x, e.y - b.y) || 1, r = F * 0.62;
      const kx = e.x + (e.x - b.x) / dl * (r + F * 0.45), ky = e.y + (e.y - b.y) / dl * (r + F * 0.45);
      g.beginPath(); g.moveTo(e.x + (e.x - b.x) / dl * F * 0.4 + SX(e), e.y + (e.y - b.y) / dl * F * 0.4 + SY(e)); g.lineTo(kx - (e.x - b.x) / dl * r + PX(ky), ky - (e.y - b.y) / dl * r + PY(ky) + DY(kx)); g.stroke(); // the knob's neck
      g.beginPath(); g.arc(kx + PX(ky), ky + PY(ky) + DY(kx), r, 0, TAU); g.stroke();                   // the knob
      cord.knob = { x: kx, y: ky, r };
    }
  }

  // ── Shape tool (editor): drag the faces' points, the mouths and the ears on the page ──
  let editTool = 'off', drag = null;
  const sideOf = k => (/L$/.test(k) ? offset : -offset);
  function handles() {
    const out = [];
    for (const k of ['faceL', 'chinL', 'faceR', 'chinR']) SH[k].forEach((q, i) => { const p = toPx(q); out.push({ k, i, x: p.x + sideOf(k), y: p.y }); });
    for (const k of ['mouthL', 'mouthR']) { const p = toPx(SH[k]); out.push({ k, x: p.x + sideOf(k), y: p.y, big: true }); }
    for (const k of ['earL', 'earR']) if (SH[k]) { const p = toPx(SH[k].c); out.push({ k, x: p.x + sideOf(k), y: p.y, big: true }); }
    return out;
  }
  const toSketch = (x, y, k) => [+(((x - sideOf(k)) - W / 2) / boxW() * SK_W + SK_W / 2).toFixed(1), +((y - boxTop()) / boxH() * SK_H).toFixed(1)];
  function drawHandles() {
    g.save(); g.lineWidth = 1.5; g.strokeStyle = '#1f6f52'; g.fillStyle = 'rgba(31,111,82,0.18)';
    for (const h of handles()) { g.beginPath(); g.arc(h.x + SX(h), h.y + SY(h), h.big ? 7 : 4, 0, TAU); g.fill(); g.stroke(); }
    g.restore();
  }
  function setEditTool(t) {
    editTool = t === 'shape' ? 'shape' : 'off'; drag = null;
    if (editTool === 'shape' && ptr) { ptr.node.held = null; ptr = null; }
    cv.style.cursor = '';
  }
  function moveHandle(h, x, y) {
    const q = toSketch(x, y, h.k);
    if (h.i !== undefined) SH[h.k][h.i] = q;
    else if (/^ear/.test(h.k)) { const e = SH[h.k], dx = q[0] - e.c[0], dy = q[1] - e.c[1]; e.c = q; e.mark = e.mark.map(m => [+(m[0] + dx).toFixed(1), +(m[1] + dy).toFixed(1)]); }
    else SH[h.k] = q;
    inkCache = null; solids = null;
  }
  function editDown(e, t) {
    let best = null, bd = 12;
    for (const h of handles()) { const d = Math.hypot(h.x - t.x, h.y - t.y); if (d < bd) { bd = d; best = h; } }
    e.stopPropagation(); e.preventDefault();
    if (!best) return;
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    drag = { id: e.pointerId, h: best, mouth: /^mouth/.test(best.k) };
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, lx = x - PX(y); return { x: lx, y: y - PY(y) - DY(lx) }; };
  function nearest(x, y) {
    if (night) return nightNearest(x, y);
    const hit = nearestNode([strand, cord], x, y, Math.max(F * 1.1, 16));
    let best = hit ? { chain: hit.string, node: hit.node } : null;
    if (cord?.knob && Math.hypot(cord.knob.x - x, cord.knob.y - y) < Math.max(cord.knob.r * 2.2, 22)) best = { chain: cord, node: cord.nodes[cord.nodes.length - 1] };
    return best;
  }
  cv.addEventListener('pointerdown', e => {
    if (alive && built && editTool === 'shape') { editDown(e, local(e)); return; }
    if (!alive || !built || ptr || ((dark || ended) && !night)) return;
    const t = local(e), hit = nearest(t.x, t.y);
    if (!hit) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    ptr = { id: e.pointerId, chain: hit.chain, node: hit.node, maxAside: 0, from: t, at: t }; if (!night) hit.node.held = outside(t.x, t.y);
  });
  cv.addEventListener('pointermove', e => {
    const t = local(e);
    if (editTool === 'shape') {
      if (drag && e.pointerId === drag.id) moveHandle(drag.h, t.x, t.y);
      const c = drag ? 'grabbing' : handles().some(h => Math.hypot(h.x - t.x, h.y - t.y) < 12) ? 'grab' : 'default';
      if (cv.style.cursor !== c) cv.style.cursor = c;
      return;
    }
    if (!ptr) { const c = built && (night || !dark) && nearest(t.x, t.y) ? 'grab' : ''; if (cv.style.cursor !== c) cv.style.cursor = c; return; }
    if (e.pointerId !== ptr.id) return;
    if (night) { ptr.at = t; return; }
    ptr.node.held = outside(t.x, t.y);
    ptr.maxAside = Math.max(ptr.maxAside, aside());
  });
  const release = e => {
    if (drag && (!e || e.pointerId === drag.id)) { // a point dropped: keep the new shape (a mouth moved → the strand is re-laid)
      const mouth = drag.mouth; drag = null; cv.style.cursor = 'default';
      hooks.onEdit?.({ shape: structuredClone(SH) });
      if (mouth) build();
      return;
    }
    if (!ptr || (e && e.pointerId !== ptr.id)) return;
    const plucked = ptr.chain === strand && Math.max(ptr.maxAside, aside()) > cfg.pluckAt;
    if (night && ptr.node.pin) ptr.node.pin = { ...ptr.chain.home[ptr.chain.nodes.indexOf(ptr.node)] }; // not pulled hard enough: back in its place
    ptr.node.held = null; ptr = null; cv.style.cursor = '';
    if (plucked) pluck();
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('contextmenu', e => e.preventDefault());

  // ── Size: one screen; everything scales with the drawing's box ──
  function resize() {
    const vh = Math.max(420, window.innerHeight);
    if (Math.abs(host.clientHeight - vh) > 1) host.style.height = `${vh}px`;
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    if (nw === W && nh === H && (built || job)) return built;
    const kx = nw / W, ky = nh / H;
    W = nw; H = nh; VH = Math.min(vh, H); DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    U = boxH() / 900;
    F = cfg.fontSize * Math.max(0.6, 1.15 * U);
    if (night && built) { if (ptr) { ptr.node.held = null; ptr = null; } solids = null; layNight(kx, ky); return true; } // the lights stay out
    build();
    return built;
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
    if (editTool !== 'off' && hooks.isEditor && !hooks.isEditor()) { setEditTool('off'); hooks.onToolOff?.(); } // the editor closed
    const was = job;
    try { if (!resize()) { if (job && job === was) run(SLICE); return; } } // (the frame that builds does no settling)
    catch (e) { job = null; failed = true; throw e; }
    acc += dt * TICK; let n = 0;
    while (acc >= 1 && n < 10) { acc -= 1; n++; tick(); }
    if (acc > 3) acc = 0;
    draw();
  }
  let io = null;
  try {
    io = new IntersectionObserver(es => { for (const en of es) { visible = en.isIntersecting; if (visible && !raf && alive) { last = performance.now(); frame(last); } } });
    io.observe(host);
  } catch (_) {}
  function destroy() { if (!alive) return; alive = false; endNight(); if (raf) cancelAnimationFrame(raf); io?.disconnect(); window.removeEventListener('pointermove', onParMove); window.removeEventListener('pointermove', onLook); window.removeEventListener('pointerup', onLookEnd); window.removeEventListener('pointercancel', onLookEnd); sfx.close(); cv.remove(); }
  raf = requestAnimationFrame(frame);

  setEditTool(hooks.editTool);
  return {
    destroy, setEditTool,
    // the loading screen waits for this
    settling: () => alive && visible && !built && !failed,
    setInk(ink) { INK_S = `rgb(${rgbArr(ink).join(',')})`; },
    get editTool() { return editTool; },
    restart: () => { built = false; resize(); hooks.onRestart?.(); },
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) frame(performance.now()); },
    debug: () => ({
      W, H, F, U, step, plucks: cfg.plucks, dark, dance: danY, rot: rot.map(a => a * 180 / Math.PI), offset, offsetTarget, gap0, gapClose, swallowed: sw, gapeK,
      gap: (() => { const a = mouthL(), b = mouthR(); return Math.hypot(b.x - a.x, b.y - a.y); })(),
      cord: cord ? { n: cord.nodes.length, top: cord.top, end: cord.nodes[cord.nodes.length - 1], knob: cord.knob } : null,
      strand: strand && built ? strand.nodes.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })) : [],
      night: night ? night.lines.map(s => ({ text: s.glyphs.map(q => q.ch).join(''), left: s.nodes.filter(p => p.pin).length, at: s.nodes.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })) })) : null,
      pull: cordPull(), aside: aside(), letters: strand?.world ? 'new' : 'old',
      // unrounded, for recorded comparisons
      at: strand && built ? strand.nodes.map(p => [p.x, p.y]) : [], cordAt: cord ? cord.nodes.map(p => [p.x, p.y]) : [], nightAt: night ? night.lines.map(s => s.nodes.map(p => [p.x, p.y])) : []
    })
  };
}
