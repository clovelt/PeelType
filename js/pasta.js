// Spaghetti — a kitchen in ink where everything you handle is text.
//
// A faucet over a pot, a knob under it, a packet of spaghetti on the right, a plate on the left
// (as in the user's sketch). Nothing has to happen in any order:
//  · turn the faucet's handle (drag it sideways): water comes out as a stream of letters and fills
//    the pot; the water's surface is a line of text that rises with it;
//  · turn the knob (drag around it): its ring of text changes as it turns; the water warms up and,
//    hot enough, boils: bubbles of text rise and pop;
//  · the packet is a stiff body you can carry; pull its easy-rip strip (a column of text) and it
//    tears off, the end of the packet falls away and the packet is open;
//  · the spaghetti are rows of text inside the packet (seen through its window); pull them out from
//    the open end, drop them in the pot: in boiling water they go limp and their words change;
//  · carry them to the plate.
//
// Every material (spaghetti, packet, rip strip, faucet, knob) has its own grab range, weight,
// stiffness and friction (cfg.materials). Letters use PeelType's letter physics (120 Hz, gravity
// 0.15, damping 0.97). Everything scales as one picture with the screen; tall screens (phones)
// get a stacked layout: the pot above, the plate and the packet on a lower counter.
//
// Config: pieceConfig.pasta (schema: normalizePastaConfig). One full-bleed canvas, own rAF loop,
// sleeps while off-screen.
import { makeSfx } from './ingrown.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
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
const TICK = 120, DAMP = 0.97, ITER = 10;

// The texts, when the config has none (sized for the layout: spaghetti ≤ ~32 letters, the strip ~16,
// the surface ~50, a knob step ~14 repeated round the ring).
export const PASTA_TEXT = {
  es: {
    waterText: 'el agua cae y no pregunta por qué ',
    surfaceText: 'el agua se queda quieta hasta que ya no puede más',
    bubbleText: 'plop blub glub sube aire hola uf voy',
    knobTexts: ['apagado · ', 'fuego lento · ', 'fuego medio · ', 'fuego vivo · '],
    stripText: 'ábrase por aquí',
    raw: ['recto y seco como una regla', 'en esta casa nada se dobla', 'me guardé entero en un paquete', 'si me partes no me arreglas', 'un manojo de opiniones tiesas', 'consumir antes de un día mejor'],
    cooked: ['blando y tibio como un domingo', 'al final todo se dobla un poco', 'me solté de golpe en la olla', 'si me sostienes me quedo aquí', 'un enredo de dudas tiernas', 'consumir ya, mientras quema']
  },
  en: {
    waterText: 'water falls and never asks why ',
    surfaceText: 'the water keeps still until it cannot keep still',
    bubbleText: 'plop blub glub rise air out oof hiss',
    knobTexts: ['off · ', 'simmer · ', 'medium · ', 'full boil · '],
    stripText: 'tear here to open',
    raw: ['straight and dry as a ruler', 'nothing bends in this house', 'i kept myself in a packet', 'snap me and i stay snapped', 'a bundle of stiff opinions', 'best before a better day'],
    cooked: ['soft and warm as a sunday', 'everything bends in the end', 'i let myself go in the pot', 'hold me and i will hang on', 'a tangle of tender doubts', "best now, while it's hot"]
  }
};

// Materials: grab = how far from it a touch still grabs it (letters); weight = × gravity;
// stiffness 0..1 (spaghetti: raw, before cooking; packet: how little it bends; strip: how papery);
// friction 0..1 = how much it grips what it lands on.
export const PASTA_MATERIALS = {
  spaghetti: { grab: 1.6, weight: 1, stiffness: 0.92, friction: 0.5 },
  packet: { grab: 0.6, weight: 1.2, stiffness: 0.8, friction: 0.6 },
  strip: { grab: 1.2, weight: 0.6, stiffness: 0.25, friction: 0.5 },
  faucet: { grab: 1.2 },
  knob: { grab: 1.2 }
};

// ── Config ────────────────────────────────────────────────────────────────────
export function normalizePastaConfig(raw = {}, lang = 'es') {
  const D = PASTA_TEXT[lang === 'en' ? 'en' : 'es'];
  const str = (key, keepEnd = false) => { const v = pick(raw, key, lang); if (!hasText(v)) return D[key]; const s = String(v).replace(/\s+/g, ' '); return keepEnd ? s.replace(/^\s+/, '') : s.trim(); };
  const list = key => {
    let v = pick(raw, key, lang);
    if (typeof v === 'string') v = v.split('\n');
    if (!Array.isArray(v)) return D[key].slice();
    v = v.map(s => String(s ?? '').replace(/\s+/g, ' ').replace(/^\s+/, '')).filter(s => s.trim());
    return v.length ? v : D[key].slice();
  };
  const m = raw.materials || {}, mat = {};
  for (const [name, d] of Object.entries(PASTA_MATERIALS)) {
    const r = m[name] || {}, o = {};
    o.grab = clamp(num(r.grab, d.grab), 0.2, 6);
    if ('weight' in d) o.weight = clamp(num(r.weight, d.weight), 0, 4);
    if ('stiffness' in d) o.stiffness = clamp(num(r.stiffness, d.stiffness), 0, 1);
    if ('friction' in d) o.friction = clamp(num(r.friction, d.friction), 0, 1);
    mat[name] = o;
  }
  return {
    fontSize: clamp(num(raw.fontSize, 13), 6, 40),
    fontFamily: String(raw.fontFamily ?? ''),
    bold: Boolean(raw.bold),
    ink: String(raw.ink || ''),
    lineWidth: clamp(num(raw.lineWidth, 1.2), 0.3, 10), // px when the drawing is 900px tall
    parallax: clamp(num(raw.parallax, 0), 0, 60),
    waterText: str('waterText', true),
    surfaceText: str('surfaceText'),
    bubbleText: str('bubbleText'),
    knobTexts: list('knobTexts'),
    stripText: str('stripText'),
    raw: list('raw'),
    cooked: list('cooked'),
    flow: clamp(num(raw.flow, 1), 0.2, 4),            // how fast the water runs
    fillLetters: clamp(Math.round(num(raw.fillLetters, 150)), 10, 2000), // letters of water to fill the pot
    fullAt: clamp(num(raw.fullAt, 0.74), 0.1, 0.95),   // how full the pot gets (of its depth)
    heatTime: clamp(num(raw.heatTime, 5), 0.2, 60),   // seconds for the water to follow the knob
    boilAt: clamp(num(raw.boilAt, 0.5), 0.05, 1),     // knob position where it starts to boil
    cookTime: clamp(num(raw.cookTime, 12), 1, 120),   // seconds of full boil to cook a strand
    gravity: clamp(num(raw.gravity, 1), 0, 3),
    sound: raw.sound === undefined ? true : Boolean(raw.sound),
    materials: mat
  };
}

// The drawing, in the sketch's own pixels (2025 × 1073). 'wide' is the sketch; 'tall' stacks it
// for portrait screens: the pot on top, the plate and the packet on a lower counter.
const FAUCET = { // one stroke: pipe top, stem, the handle (a T), stem, spout, pipe bottom
  pre: [[1070, 183], [993, 183], [993, 163]],
  handle: [[993, 163], [1020, 163], [1020, 143], [940, 143], [940, 163], [965, 163]],
  post: [[965, 163], [965, 185], [895, 185], [888, 232], [893, 285], [945, 285], [945, 215], [1070, 215]],
  hub: [979, 153], spout: [919, 288]
};
const POT = [[592, 462], [640, 458], [660, 830], [1240, 840], [1247, 460], [1292, 460]];
const LAYOUTS = {
  wide: { span: [20, 125, 1790, 990], counters: [848], knob: [767, 930, 38], plate: [325, 795, 292, 52], packet: [1345, 848, 430, 98] },
  tall: { span: [560, 125, 1330, 1290], counters: [848, 1268], knob: [767, 930, 38], plate: [705, 1218, 140, 30], packet: [890, 1268, 430, 98] }
};

// ── Game ──────────────────────────────────────────────────────────────────────
export function createPastaGame(host, rawConfig, hooks = {}) {
  const lang = hooks.lang === 'en' ? 'en' : 'es';
  const cfg = normalizePastaConfig(rawConfig || {}, lang);
  const MAT = cfg.materials;
  const fontFamily = cfg.fontFamily ? (/,|^(monospace|serif|sans-serif)$/.test(cfg.fontFamily) ? cfg.fontFamily : `"${cfg.fontFamily}", Georgia, serif`) : (hooks.fontFamily || "'EB Garamond', Georgia, serif");
  const INK = rgbArr(cfg.ink || hooks.ink || '#4a4a4a'), INK_S = `rgb(${INK.join(',')})`;
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d');
  const font = px => `${cfg.bold ? 'bold ' : ''}${Math.max(4, px).toFixed(1)}px ${fontFamily}`;

  let W = 1, H = 1, VH = 1, DPR = 1, k = 1, F = 15, ox = 0, oy = 0, L = null, built = false;
  let alive = true, visible = true, raf = 0, last = performance.now(), acc = 0, sleepTicks = 0, tickNo = 0;
  let parX = 0, parY = 0, parTX = 0, parTY = 0;
  // scene
  let pot = null, floors = [], plate = null, knob = null, faucet = null;
  let open = 0, heat = 0, temp = 0, level = 0, knobStep = 0;
  let stream = [], lastDrop = null, waterIdx = 0, surf = null, bubbles = [], bubbleIdx = 0, bubbleWords = [], bubbleAcc = 0;
  let bodies = [], packet = null, endPiece = null, frame0 = null, opened = false, strip = null, strands = [];
  let ptr = null;
  const P = (x, y) => ({ x: ox + x * k, y: oy + y * k });
  const node = (x, y) => ({ x, y, px: x, py: y });

  function measure(text) {
    g.font = font(F);
    return graphemes(text).map(ch => ({ ch, w: g.measureText(ch).width }));
  }
  const fillTo = (text, n) => { const gl = graphemes(text); if (!gl.length) return []; const out = []; for (let i = 0; i < n; i++) out.push(gl[i % gl.length]); return out; };

  // ── The pot: interior, walls, the water's height ──
  function potGeom() {
    const p = POT.map(([x, y]) => P(x, y));
    const segs = []; for (let i = 0; i < p.length - 1; i++) segs.push([p[i], p[i + 1]]);
    const wl = [p[1], p[2]], wr = [p[4], p[3]], bot = [p[2], p[3]];
    const xAt = (s, y) => lerp(s[0].x, s[1].x, clamp((y - s[0].y) / Math.max(1e-6, s[1].y - s[0].y)));
    return {
      pts: p, segs, top: Math.min(p[1].y, p[4].y),
      left: y => xAt(wl, y), right: y => xAt(wr, y),
      bottom: x => lerp(bot[0].y, bot[1].y, clamp((x - bot[0].x) / Math.max(1e-6, bot[1].x - bot[0].x))),
      depth: () => (bot[0].y + bot[1].y) / 2 - Math.min(p[1].y, p[4].y)
    };
  }
  const inPot = (x, y) => pot && y > pot.top && y < pot.bottom(x) && x > pot.left(y) && x < pot.right(y);
  function waterY(x) { // the water's surface at x (the pot's bottom when it is empty)
    if (!surf || level < 0.01) return pot.bottom(x);
    const n = surf.nodes; if (!n.length) return pot.bottom(x);
    if (x <= n[0].x) return n[0].y;
    for (let i = 1; i < n.length; i++) if (n[i].x >= x) return lerp(n[i - 1].y, n[i].y, (x - n[i - 1].x) / Math.max(1e-6, n[i].x - n[i - 1].x));
    return n[n.length - 1].y;
  }
  const underwater = (x, y) => level > 0.01 && inPot(x, y) && y > waterY(x);
  const restLevelY = () => (pot.bottom(pot.left(pot.top + 1)) + pot.bottom(pot.right(pot.top + 1))) / 2 - level * pot.depth();

  // ── Bodies (the packet and its torn end): a small grid of Verlet nodes, links between every pair ──
  function makeBody(uA, uB, vA, vB, cols, rows, at, atPrev, stiff) {
    const b = { uA, uB, vA, vB, cols, rows, nodes: [], links: [] };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const u = lerp(uA, uB, c / (cols - 1)), v = lerp(vA, vB, r / (rows - 1)), p = at(u, v), q = atPrev ? atPrev(u, v) : p;
      b.nodes.push({ x: p.x, y: p.y, px: q.x, py: q.y, c, r });
    }
    for (let i = 0; i < b.nodes.length; i++) for (let j = i + 1; j < b.nodes.length; j++) {
      const a = b.nodes[i], o = b.nodes[j], near = Math.abs(a.c - o.c) <= 1 && Math.abs(a.r - o.r) <= 1;
      b.links.push([a, o, Math.hypot(o.x - a.x, o.y - a.y), near ? 1 : stiff]);
    }
    return b;
  }
  function cellW(b, u, v) { // the 4 nodes around (u, v) and their bilinear weights (extrapolates outside)
    const fc = (u - b.uA) / (b.uB - b.uA) * (b.cols - 1), fr = (v - b.vA) / (b.vB - b.vA) * (b.rows - 1);
    const c = clamp(Math.floor(fc), 0, b.cols - 2), r = clamp(Math.floor(fr), 0, b.rows - 2), tu = fc - c, tv = fr - r;
    const n = (cc, rr) => b.nodes[rr * b.cols + cc];
    return [[n(c, r), (1 - tu) * (1 - tv)], [n(c + 1, r), tu * (1 - tv)], [n(c, r + 1), (1 - tu) * tv], [n(c + 1, r + 1), tu * tv]];
  }
  function bmap(b, u, v, prev = false) {
    let x = 0, y = 0;
    for (const [p, w] of cellW(b, u, v)) { x += (prev ? p.px : p.x) * w; y += (prev ? p.py : p.y) * w; }
    return { x, y };
  }
  function frameOf(b) { // the body as a rigid frame (for what rides inside it)
    const n = (c, r) => b.nodes[r * b.cols + c], C = b.cols - 1, R = b.rows - 1;
    const p00 = n(0, 0), p10 = n(C, 0), p01 = n(0, R), p11 = n(C, R), du = b.uB - b.uA, dv = b.vB - b.vA;
    const ex = { x: ((p10.x - p00.x) + (p11.x - p01.x)) / 2 / du, y: ((p10.y - p00.y) + (p11.y - p01.y)) / 2 / du };
    const ey = { x: ((p01.x - p00.x) + (p11.x - p10.x)) / 2 / dv, y: ((p01.y - p00.y) + (p11.y - p10.y)) / 2 / dv };
    const cx = (p00.x + p10.x + p01.x + p11.x) / 4, cy = (p00.y + p10.y + p01.y + p11.y) / 4, cu = (b.uA + b.uB) / 2, cvv = (b.vA + b.vB) / 2;
    const det = ex.x * ey.y - ex.y * ey.x || 1e-6;
    return {
      toW: (u, v) => ({ x: cx + ex.x * (u - cu) + ey.x * (v - cvv), y: cy + ex.y * (u - cu) + ey.y * (v - cvv) }),
      toL: (x, y) => { const dx = x - cx, dy = y - cy; return { u: cu + (dx * ey.y - dy * ey.x) / det, v: cvv + (ex.x * dy - ex.y * dx) / det }; },
      ang: Math.atan2(ex.y, ex.x), cx, cy
    };
  }
  function pullBody(b, u, v, tx, ty, s) { // move the body's point (u, v) toward (tx, ty), by s
    const cw = cellW(b, u, v); let x = 0, y = 0, w2 = 0;
    for (const [p, w] of cw) { x += p.x * w; y += p.y * w; w2 += w * w; }
    const dx = (tx - x) * s, dy = (ty - y) * s;
    for (const [p, w] of cw) { p.x += dx * w / w2; p.y += dy * w / w2; }
  }

  // ── Build ──
  function build() {
    const lay = L;
    stream = []; lastDrop = null; bubbles = []; bubbleAcc = 0; ptr = null;
    open = 0; heat = 0; temp = 0; level = 0; knobStep = 0; opened = false; endPiece = null;
    pot = potGeom();
    floors = lay.counters.map(y => ({ y: P(0, y).y, x0: -1e9, x1: 1e9 }));
    { const [cx, cy, rx, ry] = lay.plate, c = P(cx, cy); plate = { x: c.x, y: c.y, rx: rx * k, ry: ry * k }; floors.push({ y: plate.y + plate.ry * 0.15, x0: plate.x - plate.rx * 0.9, x1: plate.x + plate.rx * 0.9 }); }
    { const [x, y, r] = lay.knob, c = P(x, y), adv = (measure('o')[0]?.w || F * 0.6), longest = Math.max(1, ...cfg.knobTexts.map(t => graphemes(t).length));
      // big enough for one whole step round the ring; each step repeats as many times as fit
      knob = { x: c.x, y: c.y, R: Math.max(r * k, F * 1.6, longest * adv * 1.05 / (2 * Math.PI)), adv, ang: 0 };
      const n = Math.floor(2 * Math.PI * knob.R / (adv * 1.02));
      knob.steps = cfg.knobTexts.map(t => { const gl = graphemes(t); const reps = Math.max(1, Math.floor(n / Math.max(1, gl.length))); return fillTo(t, gl.length * reps); }); }
    { const hub = P(...FAUCET.hub), sp = P(...FAUCET.spout); faucet = { hub, spout: sp, hw: 40 * k, hh: 10 * k }; }
    // the water's surface: as many letters as fit across the pot
    {
      const y = pot.top + pot.depth() * 0.5, width = pot.right(y) - pot.left(y) - F * 1.2;
      let gl = measure(cfg.surfaceText), tot = gl.reduce((a, o) => a + o.w, 0);
      while (tot > width && gl.length > 1) { tot -= gl.pop().w; }
      const sp = Math.min(1.8, width / Math.max(1, tot));
      let s = 0; const pos = gl.map(o => { const c = s + o.w * sp / 2; s += o.w * sp; return c; });
      surf = { glyphs: gl, off: pos.map(c => c - s / 2), nodes: gl.map(() => ({ x: 0, y: 0, vy: 0 })) };
      const y0 = restLevelY(); surf.nodes.forEach((n, i) => { n.x = (pot.left(y0) + pot.right(y0)) / 2 + surf.off[i]; n.y = y0; });
    }
    bubbleWords = cfg.bubbleText.split(/\s+/).filter(Boolean); if (!bubbleWords.length) bubbleWords = ['o'];
    // the spaghetti: one strand per row, raw text and cooked text on the same letters
    const pairs = cfg.raw.map((r, i) => [r, cfg.cooked[i % Math.max(1, cfg.cooked.length)] || r]);
    const meas = pairs.map(([r, c]) => {
      const a = graphemes(r), b = graphemes(c), n = Math.max(a.length, b.length);
      while (a.length < n) a.push(' '); while (b.length < n) b.push(' ');
      g.font = font(F);
      const w = a.map((ch, i) => Math.max(g.measureText(ch).width, g.measureText(b[i]).width, F * 0.3));
      const rest = []; for (let i = 0; i < n - 1; i++) rest.push((w[i] + w[i + 1]) / 2 * 0.95);
      return { raw: a, cooked: b, rest, len: rest.reduce((x, y) => x + y, 0) };
    });
    const rows = Math.max(1, meas.length), maxLen = Math.max(F * 4, ...meas.map(m => m.len));
    // the packet (local u along its length from its left end, v down from its top)
    const [px0, pyb, pl, ph] = lay.packet;
    const PL = Math.max(pl * k, (maxLen + F * 1.4) / 0.86), PH = Math.max(ph * k, rows * F * 1.0 + F * 0.6);
    const z = Math.min(PL * 0.07, PH * 0.3), ripU = Math.max(PL * 0.105, z + F * 0.5);
    const base = P(px0, pyb), right = W - F * 0.5;
    const x0 = Math.min(base.x, right - PL), y0 = base.y - PH;
    frame0 = { PL, PH, z, ripU, win: [PL * 0.267, PL * 0.733] };
    packet = makeBody(0, PL, 0, PH, 4, 2, (u, v) => ({ x: x0 + u, y: y0 + v }), null, MAT.packet.stiffness);
    packet.kind = 'packet'; bodies = [packet];
    // the easy-rip strip: a column of text across the packet, sticking out above and below
    {
      const vA = -0.38 * PH, vB = 1.23 * PH, len = vB - vA;
      let gl = measure(cfg.stripText); const adv = gl.reduce((a, o) => a + o.w, 0) / Math.max(1, gl.length);
      const nMax = Math.max(2, Math.floor(len / (adv * 0.98))); if (gl.length > nMax) gl = gl.slice(0, nMax);
      const n = gl.length, step = Math.min(len / n, adv * 1.4), v0 = vA + (len - step * (n - 1)) / 2;
      const f = frameOf(packet);
      strip = { glyphs: gl, step, nodes: gl.map((_, i) => { const v = v0 + i * step, w = f.toW(ripU, v), p = node(w.x, w.y); p.v = v; p.pinned = true; return p; }), free: false };
    }
    // strands, inside the packet, first letter at the rip
    {
      const f = frameOf(packet);
      strands = meas.map((m, i) => {
        const v = rows === 1 ? PH / 2 : lerp(PH * 0.5 / rows + F * 0.1, PH - PH * 0.5 / rows - F * 0.1, i / (rows - 1));
        let s = ripU + F * 0.5; const nodes = m.raw.map((_, j) => { const w = f.toW(s, v), p = node(w.x, w.y); p.inside = true; p.lu = s; p.v = v; if (j < m.rest.length) s += m.rest[j]; return p; });
        let th = 0.2 + Math.random() * 0.7; const thr = m.raw.map(ch => { if (ch === ' ') th = 0.2 + Math.random() * 0.7; return th; }); // word by word
        let acc0 = 0; const arc = [0]; for (const r of m.rest) arc.push(acc0 += r);
        return { ...m, nodes, thr, arc, cook: 0, v };
      });
    }
    built = true;
  }

  // ── Physics helpers ──
  function link(a, b, rest, stiff = 1) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, kk = (d - rest) / d * stiff;
    const wa = a.fix || a.held ? 0 : 1, wb = b.fix || b.held ? 0 : 1, s = wa + wb;
    if (!s) return;
    a.x += dx * kk * wa / s; a.y += dy * kk * wa / s; b.x -= dx * kk * wb / s; b.y -= dy * kk * wb / s;
  }
  function slide(p, nx, ny, fr) { // drop the velocity into a surface; keep (1 - fr) of the rest
    let vx = p.x - p.px, vy = p.y - p.py; const vn = vx * nx + vy * ny;
    if (vn < 0) { vx -= nx * vn; vy -= ny * vn; }
    vx *= 1 - fr * 0.5; vy *= 1 - fr * 0.5;
    p.px = p.x - vx; p.py = p.y - vy;
  }
  function hitSeg(p, A, B, r, fr) {
    const ex = B.x - A.x, ey = B.y - A.y, L2 = ex * ex + ey * ey || 1e-6, Ln = Math.sqrt(L2), nx = -ey / Ln, ny = ex / Ln;
    const t = clamp(((p.x - A.x) * ex + (p.y - A.y) * ey) / L2), tp = ((p.px - A.x) * ex + (p.py - A.y) * ey) / L2;
    const sN = (p.x - A.x) * nx + (p.y - A.y) * ny, sP = (p.px - A.x) * nx + (p.py - A.y) * ny;
    if (sN * sP < 0 && t > 0 && t < 1 && tp > -0.05 && tp < 1.05) { // went through: back to its side
      const side = Math.sign(sP); p.x += nx * (side * r - sN); p.y += ny * (side * r - sN);
      if (fr >= 0) slide(p, nx * side, ny * side, fr); return;
    }
    const cx = A.x + ex * t, cy = A.y + ey * t; let dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
    if (d >= r) return;
    if (d < 1e-6) { const side = Math.sign(sP) || 1; dx = nx * side; dy = ny * side; d = 1; }
    const kk = (r - d) / d; p.x += dx * kk; p.y += dy * kk;
    if (fr >= 0) slide(p, dx / d, dy / d, fr);
  }
  function collide(p, r, lift, fr, lifted = false) { // the pot's walls (not while carried: it is lifted over them), the counters, the plate, the screen's edges
    if (p.fix || p.held) return;
    if (!lifted) for (const [A, B] of pot.segs) hitSeg(p, A, B, r, fr);
    for (const f of floors) {
      const y = f.y - lift;
      if (p.x < f.x0 || p.x > f.x1 || p.y <= y || p.py > y + Math.max(2, r)) continue;
      p.y = y; if (fr >= 0) { p.py = y; p.px = p.x - (p.x - p.px) * (1 - fr); }
    }
    const yb = H - lift; if (p.y > yb) { p.y = yb; if (fr >= 0) { p.py = yb; p.px = p.x - (p.x - p.px) * (1 - fr); } }
    if (p.x < r) { p.x = r; if (fr >= 0) p.px = p.x; } else if (p.x > W - r) { p.x = W - r; if (fr >= 0) p.px = p.x; }
  }
  function integrate(p, grav, drag = DAMP) {
    let vx = (p.x - p.px) * drag, vy = (p.y - p.py) * drag; const sp = Math.hypot(vx, vy);
    if (sp > 40) { vx *= 40 / sp; vy *= 40 / sp; }
    p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + grav;
  }

  // ── Tick ──
  const boil = () => (level > 0.08 ? clamp((temp - cfg.boilAt) / Math.max(0.05, 1 - cfg.boilAt)) : 0);
  const boiling = () => level > 0.08 && temp >= cfg.boilAt;
  function tick() {
    tickNo++;
    const dt = 1 / TICK, gr = 0.15 * cfg.gravity * k, b = boil();
    temp += (heat - temp) * Math.min(1, dt * 3 / cfg.heatTime);
    // the faucet: a stream of letters, closer together the more it is open
    if (open > 0.03) {
      const v0 = (0.5 + 2.2 * open) * k * cfg.flow, adv = knob.adv;
      if (!lastDrop || Math.hypot(lastDrop.x - faucet.spout.x, lastDrop.y - faucet.spout.y) >= adv) {
        const gl = graphemes(cfg.waterText); const ch = gl[waterIdx++ % gl.length];
        const d = { x: faucet.spout.x + (Math.random() - 0.5) * 0.2 * F * open, y: faucet.spout.y, vx: (Math.random() - 0.5) * 0.12 * k * open, vy: v0, ch };
        stream.push(d); lastDrop = d;
      }
    } else lastDrop = null;
    for (let i = stream.length - 1; i >= 0; i--) {
      const d = stream[i]; d.vy += gr; d.x += d.vx; d.y += d.vy;
      const overPot = d.y > pot.top && d.x > pot.left(Math.min(d.y, pot.bottom(d.x))) && d.x < pot.right(Math.min(d.y, pot.bottom(d.x)));
      if (overPot && d.y >= waterY(d.x)) { // into the water (or onto the empty pot's bottom)
        stream.splice(i, 1); if (d === lastDrop) lastDrop = null;
        level = Math.min(cfg.fullAt, level + cfg.fullAt / cfg.fillLetters);
        splash(d.x, 0.5 * k * Math.min(2, d.vy / (4 * k)));
      } else if (d.y > H + F) { stream.splice(i, 1); if (d === lastDrop) lastDrop = null; }
    }
    // the surface
    if (level > 0.005) {
      const y0 = restLevelY(), cx = (pot.left(y0) + pot.right(y0)) / 2, A = F * (0.1 + 0.9 * b), lam = (pot.right(y0) - pot.left(y0)) * 0.7, t = tickNo / TICK;
      const n = surf.nodes;
      // forces first, then moves (updating in place feeds each node the next one's push: it blew up)
      const acc2 = n.map((p, i) => {
        p.x = cx + surf.off[i];
        const target = y0 + A * Math.sin(p.x / lam * Math.PI * 2 + t * (1 + 2.5 * b)) + A * 0.35 * Math.sin(p.x / lam * 9 - t * 3.1);
        const nb = (i > 0 ? n[i - 1].y : p.y) + (i < n.length - 1 ? n[i + 1].y : p.y) - 2 * p.y;
        return (target - p.y) * 0.02 + nb * 0.08;
      });
      n.forEach((p, i) => { p.vy = clamp((p.vy + acc2[i]) * 0.95, -F, F); p.y += p.vy; });
    }
    // bubbles
    if (level > 0.08 && temp > cfg.boilAt * 0.75) {
      bubbleAcc += dt * (temp < cfg.boilAt ? 0.6 : 1.2 + 4 * b);
      while (bubbleAcc >= 1) { bubbleAcc -= 1; if (bubbles.length < 10) spawnBubble(b); }
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const u = bubbles[i]; u.t += dt; u.rot += u.spin;
      u.x += Math.sin(u.t * 5 + u.ph) * 0.15 * k;
      u.x = clamp(u.x, pot.left(u.y) + u.r, pot.right(u.y) - u.r);
      if (!u.air) { u.y += u.vy; if (u.y < waterY(u.x) - u.r * 0.3) { u.air = true; u.life = 0.15 + Math.random() * 0.35; } }
      else { u.y += u.vy * 0.4; u.life -= dt; if (u.life <= 0) { bubbles.splice(i, 1); splash(u.x, -0.6 * k); sfx.beep(500 + Math.random() * 500, 260, 0.06, 'sine', 0.05); } }
    }
    // bodies
    for (const bd of bodies) for (const p of bd.nodes) integrate(p, gr * MAT.packet.weight, 0.985);
    // the strip and the spaghetti ride the packet where they are inside it
    const f = frameOf(packet);
    if (!strip.free) for (const p of strip.nodes) if (p.pinned) { const w = f.toW(frame0.ripU, p.v); p.px = p.x; p.py = p.y; p.x = w.x; p.y = w.y; p.fix = true; }
    for (const p of strip.nodes) if (!p.pinned && p.held) { p.fix = false; p.px = p.x; p.py = p.y; p.x = p.held.x; p.y = p.held.y; }
    for (const p of strip.nodes) if (!p.pinned && !p.held) { p.fix = false; integrate(p, gr * MAT.strip.weight * (underwater(p.x, p.y) ? 0.3 : 1), underwater(p.x, p.y) ? 0.9 : DAMP); }
    for (const s of strands) {
      s.held = s.nodes.some(p => p.held);
      const soft = smooth(0.1, 0.75, s.cook);
      for (const p of s.nodes) {
        if (p.inside) {
          if (!s.held) { const w = f.toW(p.lu, p.v); p.px = p.x; p.py = p.y; p.x = w.x; p.y = w.y; p.fix = true; }
          else { p.fix = false; p.px = p.x; p.py = p.y; }
          continue;
        }
        p.fix = false;
        if (p.held) { p.px = p.x; p.py = p.y; p.x = p.held.x; p.y = p.held.y; continue; }
        const wet = underwater(p.x, p.y);
        if (wet) {
          integrate(p, gr * MAT.spaghetti.weight * 0.3, 0.9);
          if (b > 0) { p.x += (Math.random() - 0.5) * 0.25 * b * k; p.y += (Math.random() - 0.6) * 0.25 * b * k; }
          if (!p.wet) splash(p.x, 0.25 * k);
        } else integrate(p, gr * MAT.spaghetti.weight * (1 + soft * 0.2));
        p.wet = wet;
      }
    }
    // constraints
    const rail = p => { const l = f.toL(p.x, p.y); let u = Math.min(frame0.PL - frame0.z - F * 0.3, l.u); if (!opened) u = Math.max(frame0.ripU + F * 0.3, u); p.lu = u; const w = f.toW(u, p.v); p.x = w.x; p.y = w.y; };
    const R = F * 0.28, stripHeld = strip.nodes.some(p => p.held);
    for (let it = 0; it < ITER; it++) {
      for (const bd of bodies) {
        for (const [a, o, rest, st] of bd.links) link(a, o, rest, st);
        if (ptr?.kind === 'body' && ptr.body === bd) pullBody(bd, ptr.u, ptr.v, ptr.tx, ptr.ty, 0.5);
      }
      for (let i = 0; i < strip.nodes.length - 1; i++) link(strip.nodes[i], strip.nodes[i + 1], strip.step);
      if (it % 2 === 0) for (let i = 0; i < strip.nodes.length - 2; i++) link(strip.nodes[i], strip.nodes[i + 2], strip.step * 2, MAT.strip.stiffness * 0.5);
      for (const s of strands) {
        const ns = s.nodes, soft = smooth(0.1, 0.75, s.cook), bend = lerp(MAT.spaghetti.stiffness * 0.6, 0.06, soft);
        for (let i = 0; i < ns.length - 1; i++) link(ns[i], ns[i + 1], s.rest[i]);
        for (let i = 0; i < ns.length - 2; i++) link(ns[i], ns[i + 2], s.rest[i] + s.rest[i + 1], bend);
        if (s.held) for (const p of ns) if (p.inside) { if (p.held) { p.x = p.held.x; p.y = p.held.y; } rail(p); }
      }
      if (it % 3 === 2) {
        for (const bd of bodies) for (const p of bd.nodes) collide(p, F * 0.12, 0, -1, ptr?.body === bd);
        for (const p of strip.nodes) collide(p, R, R, -1, stripHeld);
        for (const s of strands) for (const p of s.nodes) if (!p.inside) collide(p, R, R, -1, s.held);
      }
    }
    for (const s of strands) shapeMatch(s);
    for (const s of strands) for (let i = 0; i < s.nodes.length - 1; i++) link(s.nodes[i], s.nodes[i + 1], s.rest[i]);
    letterCollisions();
    for (const bd of bodies) for (const p of bd.nodes) collide(p, F * 0.12, 0, MAT.packet.friction, ptr?.body === bd);
    for (const p of strip.nodes) collide(p, R, R, MAT.strip.friction, stripHeld);
    for (const s of strands) for (const p of s.nodes) if (!p.inside) collide(p, R, R, MAT.spaghetti.friction, s.held);
    // the strip tears off letter by letter; when the last one lets go, so does the packet's end
    if (!strip.free) {
      // how hard it is pulled: from the hand to the next letter still stuck, beyond the strip's length between them (letters)
      const ns = strip.nodes, h = ns.findIndex(p => p.held);
      if (h >= 0) for (const dir of [-1, 1]) {
        let j = h + dir; while (j >= 0 && j < ns.length && !ns[j].pinned) j += dir;
        const p = ns[j]; if (!p) continue;
        const stretch = (Math.hypot(ns[h].x - p.x, ns[h].y - p.y) - Math.abs(j - h) * strip.step) / F;
        if (stretch > 0.3) pullBody(packet, frame0.ripU, p.v, ns[h].x, ns[h].y, 0.003 * stretch); // a tug on the packet
        if (stretch > 1.2) { p.pinned = false; p.fix = false; sfx.burst(2200 + Math.random() * 1800, 0.05, 0.22, 0, 2); }
      }
      if (ns.every(p => !p.pinned)) openPacket();
    }
    // spaghetti leave the packet by its open end
    if (opened) for (const s of strands) for (const p of s.nodes) if (p.inside && p.lu < packet.uA - F * 0.15) { p.inside = false; p.fix = false; }
    // cooking: in boiling water, a strand goes soft and its words change
    if (boiling()) for (const s of strands) {
      let wet = 0; for (const p of s.nodes) if (!p.inside && p.wet) wet++;
      if (wet) s.cook = Math.min(1, s.cook + dt / cfg.cookTime * (wet / s.nodes.length) * (0.4 + 0.6 * b));
    }
    // sound: the running water
    sfx.loop(sfx.slide, open > 0.03 ? 0.04 + 0.08 * open : 0);
  }
  function splash(x, imp) {
    if (!surf || level < 0.01) return;
    let bi = 0, bd = Infinity; surf.nodes.forEach((n, i) => { const d = Math.abs(n.x - x); if (d < bd) { bd = d; bi = i; } });
    if (surf.nodes[bi]) surf.nodes[bi].vy += imp;
  }
  function spawnBubble(b) {
    const word = bubbleWords[bubbleIdx++ % bubbleWords.length], gl = measure(word), tot = gl.reduce((a, o) => a + o.w, 0);
    const r = Math.max(F * 0.85, tot / (2 * Math.PI) * 1.35), yb = pot.top + pot.depth();
    const x = lerp(pot.left(yb) + r * 1.5, pot.right(yb) - r * 1.5, Math.random());
    bubbles.push({ x, y: pot.bottom(x) - r * 1.2, r, gl, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.02, vy: -(0.35 + 0.45 * Math.random()) * k * (1 + b), t: 0, ph: Math.random() * 6.28, air: false, life: 0 });
  }
  function shapeMatch(s) { // raw spaghetti are straight sticks; cooked ones are limp
    const a = MAT.spaghetti.stiffness * (1 - smooth(0.1, 0.75, s.cook));
    if (a < 0.01) return;
    const ns = s.nodes, n = ns.length; if (n < 3) return;
    let cx = 0, cy = 0; for (const p of ns) { cx += p.x; cy += p.y; } cx /= n; cy /= n;
    let sxx = 0, sxy = 0, syy = 0; for (const p of ns) { const dx = p.x - cx, dy = p.y - cy; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); let dx = Math.cos(th), dy = Math.sin(th);
    if ((ns[n - 1].x - ns[0].x) * dx + (ns[n - 1].y - ns[0].y) * dy < 0) { dx = -dx; dy = -dy; }
    // anchored where it is held, or where it still sits in the packet, else at its middle
    let h = ns.findIndex(p => p.held); if (h < 0) h = ns.findIndex(p => p.inside);
    let ax, ay, sh;
    if (h >= 0) { ax = ns[h].x; ay = ns[h].y; sh = s.arc[h]; } else { ax = cx; ay = cy; sh = s.arc.reduce((x, y) => x + y, 0) / n; }
    for (let i = 0; i < n; i++) {
      const p = ns[i]; if (p.fix || p.held || p.inside) continue;
      const gx = ax + dx * (s.arc[i] - sh), gy = ay + dy * (s.arc[i] - sh);
      p.x += (gx - p.x) * a; p.y += (gy - p.y) * a;
    }
  }
  function letterCollisions() { // loose letters keep their volume (a grid, so it stays cheap)
    const md = F * 0.58, md2 = md * md, cell = md, grid = new Map(), list = [];
    strands.forEach((s, si) => s.nodes.forEach((p, i) => { if (!p.inside) list.push([p, si, i]); }));
    strip.nodes.forEach((p, i) => { if (!p.pinned) list.push([p, -1, i]); });
    list.forEach((e, n) => { const key = ((e[0].x / cell) | 0) + ',' + ((e[0].y / cell) | 0); let a = grid.get(key); if (!a) grid.set(key, a = []); a.push(n); });
    list.forEach(([p, si, i], n) => {
      const gx = (p.x / cell) | 0, gy = (p.y / cell) | 0;
      for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iy = gy - 1; iy <= gy + 1; iy++) {
        const a = grid.get(ix + ',' + iy); if (!a) continue;
        for (const m of a) {
          if (m <= n) continue; // each pair once
          const [q, sj, j] = list[m];
          if (sj === si && Math.abs(j - i) < 2) continue; // neighbours on the same strand
          const dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy; if (d2 >= md2 || d2 < 1e-6) continue;
          const wa = p.held || p.fix ? 0 : 1, wb = q.held || q.fix ? 0 : 1; if (!wa && !wb) continue;
          const d = Math.sqrt(d2), kk = (md - d) / d / (wa + wb);
          p.x -= dx * kk * wa; p.y -= dy * kk * wa; q.x += dx * kk * wb; q.y += dy * kk * wb;
        }
      }
    });
  }
  function openPacket() { // the strip is off: the end of the packet comes away
    strip.free = true; opened = true;
    const old = packet, { PL, PH, ripU } = frame0;
    const at = (u, v) => bmap(old, u, v), atP = (u, v) => bmap(old, u, v, true);
    packet = makeBody(ripU, PL, 0, PH, 4, 2, at, atP, MAT.packet.stiffness); packet.kind = 'packet';
    endPiece = makeBody(0, ripU, 0, PH, 2, 2, at, atP, MAT.packet.stiffness); endPiece.kind = 'end';
    for (const p of endPiece.nodes) { p.px -= F * 0.15; } // it comes away a little
    bodies = [packet, endPiece];
    if (ptr?.kind === 'body') ptr = null;
    sfx.burst(1600, 0.25, 0.35, 0, 0.8);
  }

  // ── Draw ──
  function poly(pts, close = false) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); if (close) g.closePath(); g.stroke(); }
  function letter(ch, x, y, ang) {
    if (ch === ' ') return;
    const c = Math.cos(ang), s = Math.sin(ang);
    g.setTransform(DPR * c, DPR * s, -DPR * s, DPR * c, DPR * (x + parX), DPR * (y + parY)); g.fillText(ch, 0, 0);
  }
  const chainAng = (ns, i) => { const a = ns[Math.max(0, i - 1)], b = ns[Math.min(ns.length - 1, i + 1)]; return Math.atan2(b.y - a.y, b.x - a.x); };
  function packetOutline(b, part) { // in the packet's local units, mapped through the body
    const { PL, PH, z, ripU } = frame0, T = 3, out = [];
    const zig = (uIn, uOut, down) => { for (let j = 0; j <= 2 * T; j++) { const v = (down ? j : 2 * T - j) * PH / (2 * T); out.push([j % 2 ? uOut : uIn, v]); } };
    if (part === 'whole') { out.push([z, 0], [PL - z, 0]); zig(PL - z, PL, true); out.push([z, PH]); zig(z, 0, false); }
    else if (part === 'open') { out.push([ripU, 0], [PL - z, 0]); zig(PL - z, PL, true); out.push([ripU, PH]); }
    else { out.push([ripU, 0], [z, 0]); for (let j = 0; j <= 2 * T; j++) out.push([j % 2 ? 0 : z, j * PH / (2 * T)]); out.push([ripU, PH]); }
    return out.map(([u, v]) => bmap(b, u, v));
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    if (cfg.parallax) { parX += (parTX - parX) * 0.06; parY += (parTY - parY) * 0.06; }
    g.setTransform(DPR, 0, 0, DPR, DPR * parX, DPR * parY);
    g.strokeStyle = INK_S; g.fillStyle = INK_S; g.lineWidth = cfg.lineWidth * k; g.lineCap = 'round'; g.lineJoin = 'round';
    // plate, pot, faucet (its handle narrows as it turns)
    g.beginPath(); g.ellipse(plate.x, plate.y, plate.rx, plate.ry, 0, 0, Math.PI * 2); g.stroke();
    poly(pot.pts);
    {
      const hx = FAUCET.hub[0], sq = 1 - 0.8 * open;
      const pts = [...FAUCET.pre, ...FAUCET.handle.map(([x, y]) => (y < 163.5 && (x < 965 || x > 993) ? [hx + (x - hx) * sq, y] : [x, y])), ...FAUCET.post];
      poly(pts.map(([x, y]) => P(x, y)));
    }
    g.font = font(F); g.textAlign = 'center'; g.textBaseline = 'middle';
    // the knob: its ring of text turns with it, and changes word as it goes
    {
      const steps = knob.steps, ns = steps.length, t = heat * (ns - 1), base = Math.min(ns - 1, Math.floor(t)), fr = t - base;
      const ring = (st, from, to) => { const m = st.length; for (let i = 0; i < m; i++) { const q = i / m; if (q < from || q >= to) continue; const a = knob.ang + q * Math.PI * 2 - Math.PI / 2; letter(st[i], knob.x + Math.cos(a) * knob.R, knob.y + Math.sin(a) * knob.R, a + Math.PI / 2); } };
      if (base + 1 < ns && fr > 0) { ring(steps[base + 1], 0, fr); ring(steps[base], fr, 1); } else ring(steps[base], 0, 1);
    }
    // the water: its surface, the bubbles, the stream
    if (level > 0.005) {
      g.globalAlpha = clamp(level * 25);
      const n = surf.nodes; for (let i = 0; i < n.length; i++) letter(surf.glyphs[i].ch, n[i].x, n[i].y, Math.atan2(n[Math.min(n.length - 1, i + 1)].y - n[Math.max(0, i - 1)].y, n[Math.min(n.length - 1, i + 1)].x - n[Math.max(0, i - 1)].x));
      g.globalAlpha = 1;
    }
    for (const u of bubbles) {
      const m = u.gl.length; for (let i = 0; i < m; i++) { const a = u.rot + i / m * Math.PI * 2; letter(u.gl[i].ch, u.x + Math.cos(a) * u.r, u.y + Math.sin(a) * u.r, a + Math.PI / 2); }
    }
    for (const d of stream) letter(d.ch, d.x, d.y, Math.atan2(d.vy, d.vx) + Math.PI) // the first letter falls first: it reads upward;
    // the packet, its window, what's inside (seen through the window and the open end)
    g.setTransform(DPR, 0, 0, DPR, DPR * parX, DPR * parY);
    const outline = packetOutline(packet, opened ? 'open' : 'whole');
    poly(outline, !opened);
    for (const u of frame0.win) poly([bmap(packet, u, 0), bmap(packet, u, frame0.PH)]);
    if (endPiece) poly(packetOutline(endPiece, 'end'));
    {
      g.save();
      g.beginPath(); g.rect(-W, -H, W * 3, H * 3);
      outline.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
      const quad = (u0, u1) => { const a = [bmap(packet, u0, 0), bmap(packet, u1, 0), bmap(packet, u1, frame0.PH), bmap(packet, u0, frame0.PH)]; a.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); };
      quad(frame0.win[0], frame0.win[1]);
      if (opened) quad(packet.uA, packet.uA + F * 1.1);
      g.clip('evenodd');
      const ang = frameOf(packet).ang;
      for (const s of strands) s.nodes.forEach((p, j) => { if (p.inside) letter(s.cook >= s.thr[j] ? s.cooked[j] : s.raw[j], p.x, p.y, ang); });
      g.restore();
    }
    { const ang = frameOf(packet).ang; strip.nodes.forEach((p, i) => letter(strip.glyphs[i].ch, p.x, p.y, p.pinned ? ang + Math.PI / 2 : chainAng(strip.nodes, i))); }
    for (const s of strands) s.nodes.forEach((p, j) => { if (!p.inside) letter(s.cook >= s.thr[j] ? s.cooked[j] : s.raw[j], p.x, p.y, chainAng(s.nodes, j)); });
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left - parX, y: e.clientY - r.top - parY }; };
  function hitTest(x, y) {
    let best = null, bd = Infinity;
    const consider = (d, reach, hit) => { if (d < reach && d / reach < bd) { bd = d / reach; best = hit; } };
    // the strip, then spaghetti (loose, or inside an open packet where they show)
    strip.nodes.forEach(p => consider(Math.hypot(p.x - x, p.y - y), MAT.strip.grab * F, { kind: 'strip', node: p }));
    const f = frameOf(packet);
    for (const s of strands) for (const p of s.nodes) {
      if (p.inside) { if (!opened) continue; const l = f.toL(p.x, p.y); const shows = (l.u > frame0.win[0] && l.u < frame0.win[1]) || l.u < packet.uA + F * 1.2; if (!shows) continue; }
      consider(Math.hypot(p.x - x, p.y - y), MAT.spaghetti.grab * F, { kind: 'strand', node: p, strand: s });
    }
    if (best) return best;
    // the knob, the faucet's handle
    if (Math.hypot(x - knob.x, y - knob.y) < knob.R + MAT.knob.grab * F) return { kind: 'knob' };
    { const hx = faucet.hub.x, hy = faucet.hub.y, rx = faucet.hw + MAT.faucet.grab * F * 0.6, ry = faucet.hh + MAT.faucet.grab * F * 0.6; if (Math.abs(x - hx) < rx && Math.abs(y - hy) < ry) return { kind: 'faucet' }; }
    // the packet or its end (anywhere on it, or close)
    for (const bd2 of [endPiece, packet]) {
      if (!bd2) continue;
      const fr = frameOf(bd2), l = fr.toL(x, y), m = MAT.packet.grab * F;
      if (l.u > bd2.uA - m && l.u < bd2.uB + m && l.v > bd2.vA - m && l.v < bd2.vB + m) return { kind: 'body', body: bd2, u: clamp(l.u, bd2.uA, bd2.uB), v: clamp(l.v, bd2.vA, bd2.vB) };
    }
    return null;
  }
  cv.addEventListener('pointerdown', e => {
    if (!alive || ptr || !built) return;
    const t = local(e), hit = hitTest(t.x, t.y);
    if (!hit) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    ptr = { id: e.pointerId, ...hit, sx: t.x, sy: t.y, tx: t.x, ty: t.y };
    if (hit.kind === 'strip') { if (hit.node.pinned) { hit.node.pinned = false; hit.node.fix = false; sfx.burst(2600, 0.04, 0.2, 0, 2); } hit.node.held = { x: t.x, y: t.y }; }
    if (hit.kind === 'strand') hit.node.held = { x: t.x, y: t.y };
    if (hit.kind === 'knob') ptr.a0 = Math.atan2(t.y - knob.y, t.x - knob.x);
    if (hit.kind === 'faucet') ptr.open0 = open;
    if (hit.kind === 'body') sfx.burst(400, 0.05, 0.12, 0, 0.7); // a crinkle
  });
  cv.addEventListener('pointermove', e => {
    const t = local(e);
    if (!ptr) { const c = built && hitTest(t.x, t.y) ? 'grab' : ''; if (cv.style.cursor !== c) cv.style.cursor = c; return; }
    if (e.pointerId !== ptr.id) return;
    ptr.tx = t.x; ptr.ty = t.y;
    if (ptr.node) ptr.node.held = { x: t.x, y: t.y };
    if (ptr.kind === 'knob') {
      const a = Math.atan2(t.y - knob.y, t.x - knob.x); let da = a - ptr.a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; ptr.a0 = a;
      heat = clamp(heat + da / (Math.PI * 1.5)); knob.ang = heat * Math.PI * 1.5;
      const st = Math.floor(heat * 12 + 0.0001); if (st !== knobStep) { knobStep = st; sfx.burst(3400, 0.02, 0.18, 0, 3); }
    }
    if (ptr.kind === 'faucet') open = clamp(ptr.open0 + (t.x - ptr.sx - (t.y - ptr.sy) * 0.5) / (faucet.hw * 2.5));
  });
  const release = e => {
    if (!ptr || (e && e.pointerId !== ptr.id)) return;
    if (ptr.node) ptr.node.held = null;
    ptr = null; cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const onParMove = e => { if (e.pointerType !== 'mouse' || !cfg.parallax) return; const a = cfg.parallax * k; parTX = -(e.clientX / Math.max(1, innerWidth) - 0.5) * 2 * a; parTY = -(e.clientY / Math.max(1, innerHeight) - 0.5) * 2 * a * 0.6; };
  if (cfg.parallax) window.addEventListener('pointermove', onParMove, { passive: true });

  // ── Size: one screen; the drawing scales as one picture ──
  function resize() {
    const vh = Math.max(420, window.innerHeight);
    if (Math.abs(host.clientHeight - vh) > 1) host.style.height = `${vh}px`;
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    if (nw === W && nh === H && built) return true;
    W = nw; H = nh; VH = Math.min(vh, H); DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    L = W < VH * 0.85 ? LAYOUTS.tall : LAYOUTS.wide;
    const [x0, y0, x1, y1] = L.span;
    k = Math.min(W * 0.96 / (x1 - x0), VH * 0.94 / (y1 - y0));
    ox = (W - (x1 - x0) * k) / 2 - x0 * k; oy = (VH - (y1 - y0) * k) * 0.45 - y0 * k;
    F = cfg.fontSize * Math.max(0.75, 1.15 * k);
    build();
    return true;
  }
  function loop(now) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (!alive) return;
    if (!host.isConnected) { destroy(); return; }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    raf = requestAnimationFrame(loop);
    if (!visible) {
      if (++sleepTicks % 30 === 0) { const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; }
      if (!visible) { sfx.loop(sfx.slide, 0); return; }
    }
    if (!resize()) return;
    acc += dt * TICK; let n = 0;
    while (acc >= 1 && n < 10) { acc -= 1; n++; tick(); }
    if (acc > 3) acc = 0;
    draw();
  }
  let io = null;
  try {
    io = new IntersectionObserver(es => { for (const en of es) { visible = en.isIntersecting; if (visible && !raf && alive) { last = performance.now(); loop(last); } } });
    io.observe(host);
  } catch (_) {}
  function destroy() { if (!alive) return; alive = false; if (raf) cancelAnimationFrame(raf); io?.disconnect(); window.removeEventListener('pointermove', onParMove); sfx.close(); cv.remove(); }
  raf = requestAnimationFrame(loop);

  const xy = p => ({ x: Math.round(p.x), y: Math.round(p.y) });
  return {
    destroy,
    restart: () => { W = 0; resize(); },
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) loop(performance.now()); },
    debug: () => ({
      surf: surf && { n: surf.nodes.length, y: surf.nodes[0] && Math.round(surf.nodes[0].y) },
      W, H, k, F, layout: L === LAYOUTS.tall ? 'tall' : 'wide', open, heat, temp, level, boiling: built && boiling(), opened, bubbles: bubbles.length, stream: stream.length,
      faucet: faucet && xy(faucet.hub), knob: knob && { ...xy(knob), R: knob.R },
      pot: pot && { x: Math.round((pot.left(pot.top + 5) + pot.right(pot.top + 5)) / 2), top: Math.round(pot.top), bottom: Math.round(pot.bottom(pot.left(pot.top + 5))) },
      plate: plate && xy(plate),
      packet: packet && (() => { const f = frameOf(packet); return { x: Math.round(f.cx), y: Math.round(f.cy), ang: f.ang }; })(),
      endPiece: endPiece && (() => { const f = frameOf(endPiece); return { x: Math.round(f.cx), y: Math.round(f.cy) }; })(),
      strip: strip ? strip.nodes.map(p => ({ ...xy(p), pinned: Boolean(p.pinned) })) : [],
      strands: strands.map(s => ({ cook: s.cook, inside: s.nodes.filter(p => p.inside).length, n: s.nodes.length, wet: s.nodes.filter(p => p.wet).length, nodes: s.nodes.map(xy) }))
    })
  };
}
