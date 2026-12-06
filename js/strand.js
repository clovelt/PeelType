// One strand — two faces in profile, mouth to mouth across the page, sharing one strand of
// spaghetti that is a line of poetry (the user's sketch).
//
// The strand is a guitar string: grab it, pull it aside and let go, and it twangs. Every pluck
// brings the two faces a little closer (the strand sags as they do). When they are about an inch
// apart, a pull-cord falls from the sky: another line of text with a knob at its end. Pull it and
// the lights go out: everything turns black.
//
// Everything is ink on the page, in the thick tapeworm scene's line style: straight strokes
// between uneven corners, black, the same weight. Letters are Verlet nodes with PeelType's letter
// physics; the whole drawing scales as one picture with the screen (box = min(VH, 0.8 W)).
//
// Config: pieceConfig.strand (schema: normalizeStrandConfig).
import { makeSfx } from './ingrown.js';
import { createTremble, gapeWeight } from './line-fx.js';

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
const graphemes = text => (typeof Intl !== 'undefined' && Intl.Segmenter
  ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(s => s.segment)
  : Array.from(text));

// The drawing, traced from the sketch (1070 × 930): x / 1070 and y / 930 of the drawing's box.
const SK_W = 1070, SK_H = 930;
const FACE_L = [[158, 212], [185, 228], [200, 250], [206, 290], [200, 325], [185, 360], [170, 380], [140, 392], [125, 402], [140, 412], [150, 420], [185, 428], [196, 440], [192, 452], [165, 460], [145, 466], [138, 478], [148, 488], [160, 492]];
const CHIN_L = [[160, 503], [152, 508], [162, 513], [158, 519], [146, 523], [138, 530], [140, 542], [135, 560], [130, 575], [102, 578], [97, 590], [92, 620], [82, 660], [85, 690], [100, 715], [112, 740], [126, 762], [140, 800], [145, 830], [146, 858]];
const FACE_R = [[948, 165], [915, 190], [882, 215], [870, 235], [866, 268], [870, 290], [882, 305], [895, 320], [905, 340], [902, 358], [870, 370], [852, 380], [846, 400], [855, 410], [895, 412], [898, 422], [880, 440], [888, 447], [890, 451]];
const CHIN_R = [[892, 460], [902, 462], [910, 472], [912, 485], [905, 495], [898, 505], [895, 520], [905, 540], [915, 550], [940, 548], [960, 550], [975, 565], [985, 600], [988, 640], [980, 660], [965, 675], [955, 700], [952, 730], [953, 800], [955, 875]];
const EAR_L = { c: [68, 433], rx: 30, ry: 28, mark: [[86, 446], [90, 452]] };
const EAR_R = { c: [978, 398], rx: 26, ry: 22, mark: [[968, 386], [968, 397]] };
const MOUTH_L = [162, 497], MOUTH_R = [890, 455];
const CORD_X = 505; // where the pull-cord hangs (sketch x)

// ── Config ────────────────────────────────────────────────────────────────────
export function normalizeStrandConfig(raw = {}, lang = 'es') {
  return {
    text: String(pick(raw, 'text', lang) ?? '').replace(/\s+/g, ' ').trim(),
    cordText: String(pick(raw, 'cordText', lang) ?? '').replace(/\s+/g, ' ').trim(),
    fontSize: clamp(num(raw.fontSize, 13), 8, 48),
    fontFamily: String(raw.fontFamily ?? ''),
    bold: raw.bold !== false,
    lineWidth: clamp(num(raw.lineWidth, 2.2), 0.5, 12),   // px when the drawing is 900 px tall
    wave: clamp(num(raw.wave, 2.5), 0, 14),               // how uneven the ink lines are
    plucks: clamp(Math.round(num(raw.plucks, 6)), 1, 40), // plucks until the faces are close
    pluckAt: clamp(num(raw.pluckAt, 1), 0.2, 8),          // how far (letters) to pull the strand aside for a pluck
    closeGap: clamp(num(raw.closeGap, 96), 20, 600),      // mouth to mouth when they're close (px at a 900-px drawing; ~an inch)
    pullAt: clamp(num(raw.pullAt, 1.4), 0.3, 10),         // how hard (letters of stretch) to pull the cord
    swallow: clamp(num(raw.swallow, 0.3), 0, 0.9),        // how much of the strand they have swallowed by the end (both together)
    // line effects (js/line-fx.js): lips parting while they swallow; a tremble on each pluck (off by default)
    gape: clamp(num(raw.gape, 0.6), 0, 3),                // how far the lips part (× letter size)
    gapeWidth: clamp(num(raw.gapeWidth, 26), 2, 200),     // how far along the lips it reaches (px at a 900-px drawing)
    tremble: clamp(num(raw.tremble, 0), 0, 6),            // how strong the faces tremble on a pluck (0 = not at all)
    trembleSpeed: clamp(num(raw.trembleSpeed, 3), 0.2, 20),
    trembleTime: clamp(num(raw.trembleTime, 1.2), 0.1, 20),
    gravity: clamp(num(raw.gravity, 1), 0, 3),
    parallax: clamp(num(raw.parallax, 10), 0, 60),
    sound: raw.sound === undefined ? true : Boolean(raw.sound)
  };
}

// ── Game ──────────────────────────────────────────────────────────────────────
export function createStrandGame(host, rawConfig, hooks = {}) {
  const lang = hooks.lang === 'en' ? 'en' : 'es';
  const cfg = normalizeStrandConfig(rawConfig || {}, lang);
  const fontFamily = cfg.fontFamily ? (/,|^(monospace|serif|sans-serif)$/.test(cfg.fontFamily) ? cfg.fontFamily : `"${cfg.fontFamily}", Georgia, serif`) : (hooks.fontFamily || "'EB Garamond', Georgia, serif");
  const INK = rgbArr(hooks.ink || '#4a4a4a'), INK_S = `rgb(${INK.join(',')})`;
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d');

  let built = false, W = 1, H = 1, VH = 1, DPR = 1, F = 20, U = 1, alive = true, visible = true, raf = 0, last = performance.now(), acc = 0, sleepTicks = 0;
  let strand = null, cord = null, ptr = null, dark = false, step = 0, offset = 0, offsetTarget = 0, gap0 = 0, gapClose = 0, cordT = -1;
  let sw = 0, swTarget = 0, gapeK = 0; // how much each mouth has swallowed (px of strand); how open the lips are (0…1)
  const faceTremble = [createTremble(), createTremble()];
  let inkCache = null; // the faces' ink lines, recomputed only when the faces move
  const font = px => `${cfg.bold ? 'bold ' : ''}${Math.max(4, px).toFixed(1)}px ${fontFamily}`;
  const boxH = () => Math.min(VH, W * 0.8), boxW = () => boxH() / 0.8, boxTop = () => Math.max(0, (VH - boxH()) * 0.25);
  const toPx = ([x, y]) => ({ x: W / 2 + (x / SK_W - 0.5) * boxW(), y: boxTop() + (y / SK_H) * boxH() });

  function measure(text, px) {
    g.font = font(px);
    let s = 0;
    const out = graphemes(text).map(ch => { const w = g.measureText(ch).width; s += w; return { ch, w }; });
    return { glyphs: out, L: s };
  }
  const node = (x, y) => ({ x, y, px: x, py: y });
  function chainOf(text, A, B) { // letters laid from A to B, link rest = their advances
    const m = measure(text, F), rest = [];
    for (let i = 0; i < m.glyphs.length - 1; i++) rest.push((m.glyphs[i].w + m.glyphs[i + 1].w) / 2 * K);
    const L = rest.reduce((a, b) => a + b, 0), nodes = [];
    let d = 0;
    for (let i = 0; i < m.glyphs.length; i++) { const t = L ? d / L : 0; nodes.push(node(lerp(A.x, B.x, t), lerp(A.y, B.y, t))); if (i < rest.length) d += rest[i]; }
    const arc = [0]; for (let i = 0; i < rest.length; i++) arc.push(arc[i] + rest[i]);
    return { glyphs: m.glyphs, nodes, rest, L, arc };
  }

  // the faces move toward each other: each by `offset` px (left one right, right one left)
  const mouthL = () => { const p = toPx(MOUTH_L); return { x: p.x + offset, y: p.y }; };
  const mouthR = () => { const p = toPx(MOUTH_R); return { x: p.x - offset, y: p.y }; };

  function build() {
    dark = false; step = 0; ptr = null; cord = null; cordT = -1; inkCache = null; sw = swTarget = 0; gapeK = 0;
    faceTremble.forEach(t => { t.set(0, 0); t.configure({ amplitude: F * 0.15 * cfg.tremble, speed: cfg.trembleSpeed, seconds: cfg.trembleTime }); });
    const a = toPx(MOUTH_L), b = toPx(MOUTH_R), d = Math.hypot(b.x - a.x, b.y - a.y);
    if (!cfg.text) { strand = null; offset = offsetTarget = 0; return; }
    const probe = measure(cfg.text, F);
    const L = probe.glyphs.reduce((s, gl, i, arr) => s + (i ? (arr[i - 1].w + gl.w) / 2 * K : 0), 0);
    // taut to start with: if the poem is shorter than the gap, the faces start that much closer
    gap0 = Math.min(d, L / 1.004);
    offset = offsetTarget = Math.max(0, (d - gap0) / 2);
    gapClose = Math.min(gap0, cfg.closeGap * U);
    strand = chainOf(cfg.text, mouthL(), mouthR());
    strand.nodes[0].pin = mouthL(); strand.nodes[strand.nodes.length - 1].pin = mouthR();
    for (let k = 0; k < 240; k++) stepChain(strand, 0.4, 40, 0.97);
  }
  function dropCord() {
    if (!cfg.cordText || cord) return;
    const top = { x: toPx([CORD_X, 0]).x, y: -F * 0.5 };
    const c = chainOf(cfg.cordText, top, { x: top.x, y: top.y + 10 });
    // it starts rolled up above the page and falls in
    c.nodes.forEach((p, i) => { p.x = p.px = top.x + Math.sin(i * 0.7) * F * 0.3; p.y = p.py = top.y - i * F * 0.3; });
    c.nodes[0].pin = { ...top }; c.top = top;
    cord = c; cordT = 0;
    sfx.burst(300, 0.25, 0.12, 0, 0.7); // the rustle of it dropping
  }

  // ── Physics ──
  function link(a, b, rest) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, k = (d - rest) / d;
    const pa = a.pin || a.held, pb = b.pin || b.held;
    if (pa && pb) return;
    if (pa) { b.x -= dx * k; b.y -= dy * k; } else if (pb) { a.x += dx * k; a.y += dy * k; }
    else { a.x += dx * k * 0.5; a.y += dy * k * 0.5; b.x -= dx * k * 0.5; b.y -= dy * k * 0.5; }
  }
  function stepChain(c, gmul, iters, damp, heavyEnd = 0) {
    const gr = 0.15 * cfg.gravity * U * gmul, n = c.nodes.length;
    c.nodes.forEach((p, i) => {
      if (p.pin) { p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; return; }
      if (p.held) { p.px = p.x; p.py = p.y; p.x = p.held.x; p.y = p.held.y; return; }
      let vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp; const sp = Math.hypot(vx, vy);
      if (sp > 40) { vx *= 40 / sp; vy *= 40 / sp; }
      p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + gr * (heavyEnd && i === n - 1 ? heavyEnd : 1);
    });
    for (let it = 0; it < iters; it++) for (let i = 0; i < c.rest.length; i++) link(c.nodes[i], c.nodes[i + 1], c.rest[i]);
    for (const p of c.nodes) { if (p.pin || p.held) continue; if (p.y > H - F * 0.4) { p.y = p.py = H - F * 0.4; } }
  }
  // how far the held point is from the straight line between the mouths (in letters)
  function aside() {
    if (!strand || !ptr || ptr.chain !== strand || !ptr.node.held) return 0;
    const a = mouthL(), b = mouthR(), h = ptr.node.held, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    return Math.abs((h.x - a.x) * dy - (h.y - a.y) * dx) / l / F;
  }
  function cordPull() {
    if (!cord || !ptr || ptr.chain !== cord || !ptr.node.held) return 0;
    const j = cord.nodes.indexOf(ptr.node); let arc = 0; for (let i = 0; i < j; i++) arc += cord.rest[i];
    const h = ptr.node.held; return (Math.hypot(h.x - cord.top.x, h.y - cord.top.y) - arc) / F;
  }
  function pluck() {
    step = Math.min(cfg.plucks, step + 1);
    const gap = lerp(gap0, gapClose, step / cfg.plucks), d = (() => { const a = toPx(MOUTH_L), b = toPx(MOUTH_R); return Math.hypot(b.x - a.x, b.y - a.y); })();
    offsetTarget = Math.max(0, (d - gap) / 2);
    swTarget = cfg.swallow * (strand ? strand.L : 0) / 2 * step / cfg.plucks; // each takes a bit more of it
    if (cfg.tremble > 0) { faceTremble[0].kick(FACE_L.length - 1, 1); faceTremble[1].kick(FACE_R.length - 1, 1); }
    twang(lerp(196, 131, step / cfg.plucks)); // lower as the strand slackens
  }
  function tick() {
    if (dark) return;
    const before = offset;
    offset += (offsetTarget - offset) * 0.025; if (Math.abs(offsetTarget - offset) < 0.05) offset = offsetTarget;
    if (offset !== before) inkCache = null;
    // swallowing: the ends of the strand slide into the mouths, a letter at a time; the lips part meanwhile
    sw += (swTarget - sw) * 0.025; if (Math.abs(swTarget - sw) < 0.05) sw = swTarget;
    const swallowing = Math.abs(swTarget - sw) > 0.5, gk = gapeK;
    gapeK += ((swallowing ? 1 : 0) - gapeK) * 0.08; if (gapeK < 0.002) gapeK = 0;
    if (Math.abs(gapeK - gk) > 0.0005 || faceTremble[0].level > 0 || faceTremble[1].level > 0) inkCache = null;
    faceTremble.forEach(t => t.tick());
    if (strand) {
      const mL = mouthL(), mR = mouthR(), a = strand.arc, L = strand.L;
      strand.nodes.forEach((p, i) => { // inside a mouth: pinned on a line into the head, out of sight
        if (a[i] <= sw) { p.pin = { x: mL.x - (sw - a[i]), y: mL.y }; p.inside = true; }
        else if (L - a[i] <= sw) { p.pin = { x: mR.x + (sw - (L - a[i])), y: mR.y }; p.inside = true; }
        else if (p.inside) { p.pin = null; p.inside = false; }
      });
      stepChain(strand, 0.4, 40, 0.985); // a string rings a little longer than loose letters
    }
    if (step >= cfg.plucks && !cord && Math.abs(offsetTarget - offset) < 1) dropCord();
    if (cord) {
      cordT += 1 / TICK;
      stepChain(cord, 1, 30, DAMP, 4);
      if (cordPull() > cfg.pullAt) lightsOut();
    }
  }
  function lightsOut() {
    dark = true;
    if (ptr) { ptr.node.held = null; ptr = null; }
    sfx.burst(3200, 0.02, 0.5, 0, 3); sfx.beep(140, 70, 0.07, 'square', 0.12, 0.01); // the switch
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
  function catmull(P, spacing) {
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      const n = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / spacing));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push({ x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
                   y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3) });
      }
    }
    out.push(P[P.length - 1]);
    return out;
  }
  function inkLine(P, seed, step = 12) { // smooth the traced points, then corners every step–2·step px, nudged a little
    const pts = catmull(P, 4 * U); if (pts.length < 3) return pts;
    let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const amp = cfg.wave * 0.85 * 1.2 * U * (step / 20), out = [pts[0]];
    let acc = 0, next = (step + rnd() * step) * U;
    for (let i = 1; i < pts.length - 1; i++) {
      acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (acc >= next) {
        const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], nx = -(b.y - a.y), ny = b.x - a.x, l = Math.hypot(nx, ny) || 1;
        const o = amp * (rnd() * 2 - 1) * 0.8;
        out.push({ x: pts[i].x + nx / l * o, y: pts[i].y + ny / l * o });
        acc = 0; next = (step + rnd() * step) * U;
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  function ellipsePts(c, rx, ry, dx) { const p = toPx(c), out = []; for (let k = 0; k <= 16; k++) { const a = TAU * k / 16; out.push({ x: p.x + dx + Math.cos(a) * rx / SK_W * boxW(), y: p.y + Math.sin(a) * ry / SK_H * boxH() }); } return out; }
  function faceInk() {
    if (inkCache) return inkCache;
    const sh = (P, dx) => P.map(q => { const p = toPx(q); return { x: p.x + dx, y: p.y }; });
    const tt = performance.now() / 1000, G = cfg.gape * F * gapeK, R = cfg.gapeWidth * U;
    // lips: the upper one (end of the face line) lifts, the lower one (start of the chin line) drops
    const lips = (P, m, dir, tr, rootI) => P.map((p, i) => {
      let x = p.x, y = p.y + (G ? dir * G * gapeWeight(Math.hypot(p.x - m.x, p.y - m.y), R) : 0);
      if (tr.level > 0) { const o = tr.offset(i, i / Math.max(1, P.length - 1), tt); x += o * 0.6; y += o * 0.8 * dir; }
      return { x, y };
    });
    const mL = mouthL(), mR = mouthR();
    inkCache = [
      inkLine(lips(sh(FACE_L, offset), mL, -1, faceTremble[0]), 11), inkLine(lips(sh(CHIN_L, offset), mL, 1, faceTremble[0]), 23), inkLine(ellipsePts(EAR_L.c, EAR_L.rx, EAR_L.ry, offset), 37, 6), sh(EAR_L.mark, offset),
      inkLine(lips(sh(FACE_R, -offset), mR, -1, faceTremble[1]), 41), inkLine(lips(sh(CHIN_R, -offset), mR, 1, faceTremble[1]), 53), inkLine(ellipsePts(EAR_R.c, EAR_R.rx, EAR_R.ry, -offset), 67, 6), sh(EAR_R.mark, -offset)
    ];
    return inkCache;
  }

  // ── Parallax (drawing only): nearer the top shifts more ──
  let parX = 0, parY = 0, parTX = 0, parTY = 0;
  const parK = y => 1 - 0.75 * clamp(y / Math.max(1, H));
  const PX = y => parX * parK(y), PY = y => parY * parK(y);
  const onParMove = e => { if (e.pointerType !== 'mouse' || !cfg.parallax) return; const a = cfg.parallax * U; parTX = -(e.clientX / Math.max(1, innerWidth) - 0.5) * 2 * a; parTY = -(e.clientY / Math.max(1, innerHeight) - 0.5) * 2 * a * 0.6; };
  if (cfg.parallax) window.addEventListener('pointermove', onParMove, { passive: true });

  // ── Draw ──
  function strokePath(P) { if (P.length < 2) return; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p.x + PX(p.y), p.y + PY(p.y)) : g.moveTo(p.x + PX(p.y), p.y + PY(p.y)))); g.stroke(); }
  function drawLetters(c) {
    const ns = c.nodes, n = ns.length;
    g.font = font(F); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK_S;
    for (let i = 0; i < n; i++) {
      const gl = c.glyphs[i]; if (!gl || gl.ch === ' ') continue;
      if (c === strand && ns[i].inside && sw - Math.min(c.arc[i], c.L - c.arc[i]) > F * 0.35) continue; // swallowed
      const p = ns[i], a0 = ns[Math.max(0, i - 1)], a1 = ns[Math.min(n - 1, i + 1)];
      const ang = Math.atan2(a1.y - a0.y, a1.x - a0.x), co = Math.cos(ang), si = Math.sin(ang);
      g.setTransform(DPR * co, DPR * si, -DPR * si, DPR * co, DPR * (p.x + PX(p.y)), DPR * (p.y + PY(p.y))); g.fillText(gl.ch, 0, 0);
    }
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (dark) { g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); return; }
    g.clearRect(0, 0, cv.width, cv.height);
    parX += (parTX - parX) * 0.06; parY += (parTY - parY) * 0.06;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.strokeStyle = INK_S; g.fillStyle = INK_S; g.lineWidth = cfg.lineWidth * U; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const P of faceInk()) strokePath(P);
    if (strand) drawLetters(strand);
    if (cord) {
      drawLetters(cord);
      const e = cord.nodes[cord.nodes.length - 1], b = cord.nodes[cord.nodes.length - 2] || e;
      const dl = Math.hypot(e.x - b.x, e.y - b.y) || 1, r = F * 0.62;
      const kx = e.x + (e.x - b.x) / dl * (r + F * 0.45), ky = e.y + (e.y - b.y) / dl * (r + F * 0.45);
      g.beginPath(); g.moveTo(e.x + (e.x - b.x) / dl * F * 0.4 + PX(e.y), e.y + (e.y - b.y) / dl * F * 0.4 + PY(e.y)); g.lineTo(kx - (e.x - b.x) / dl * r + PX(ky), ky - (e.y - b.y) / dl * r + PY(ky)); g.stroke(); // the knob's neck
      g.beginPath(); g.arc(kx + PX(ky), ky + PY(ky), r, 0, TAU); g.stroke();                   // the knob
      cord.knob = { x: kx, y: ky, r };
    }
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return { x: x - PX(y), y: y - PY(y) }; };
  function nearest(x, y) {
    let best = null, bd = Math.max(F * 1.1, 16);
    const scan = c => c && c.nodes.forEach(p => { if (p.pin) return; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { chain: c, node: p }; } });
    scan(strand); scan(cord);
    if (cord?.knob && Math.hypot(cord.knob.x - x, cord.knob.y - y) < Math.max(cord.knob.r * 2.2, 22)) best = { chain: cord, node: cord.nodes[cord.nodes.length - 1] };
    return best;
  }
  cv.addEventListener('pointerdown', e => {
    if (!alive || ptr || dark) return;
    const t = local(e), hit = nearest(t.x, t.y);
    if (!hit) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    ptr = { id: e.pointerId, chain: hit.chain, node: hit.node, maxAside: 0 }; hit.node.held = { x: t.x, y: t.y };
  });
  cv.addEventListener('pointermove', e => {
    const t = local(e);
    if (!ptr) { const c = !dark && nearest(t.x, t.y) ? 'grab' : ''; if (cv.style.cursor !== c) cv.style.cursor = c; return; }
    if (e.pointerId !== ptr.id) return;
    ptr.node.held = { x: t.x, y: t.y };
    ptr.maxAside = Math.max(ptr.maxAside, aside());
  });
  const release = e => {
    if (!ptr || (e && e.pointerId !== ptr.id)) return;
    const plucked = ptr.chain === strand && Math.max(ptr.maxAside, aside()) > cfg.pluckAt;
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
    if (nw === W && nh === H && built) return true;
    W = nw; H = nh; VH = Math.min(vh, H); DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    U = boxH() / 900;
    F = cfg.fontSize * Math.max(0.6, 1.15 * U);
    build(); built = true;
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
    while (acc >= 1 && n < 10) { acc -= 1; n++; tick(); }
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

  return {
    destroy,
    restart: () => { built = false; resize(); },
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) frame(performance.now()); },
    debug: () => ({
      W, H, F, U, step, plucks: cfg.plucks, dark, offset, offsetTarget, gap0, gapClose, swallowed: sw, gapeK,
      gap: (() => { const a = mouthL(), b = mouthR(); return Math.hypot(b.x - a.x, b.y - a.y); })(),
      cord: cord ? { n: cord.nodes.length, top: cord.top, end: cord.nodes[cord.nodes.length - 1], knob: cord.knob } : null,
      strand: strand ? strand.nodes.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })) : [],
      pull: cordPull(), aside: aside()
    })
  };
}
