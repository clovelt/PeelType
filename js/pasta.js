// Spaghetti — a kitchen in ink where everything you handle is text, and everything is physical.
//
// A faucet over a pot, a knob under it, a packet of spaghetti on the right, a plate on the left
// (the user's sketch). Nothing has to happen in any order. Built from two general modules:
//  · js/letter-world.js — every loose thing is particles and links in one physics world:
//    the packet is a stiff mesh whose top, bottom and ends are solid (its contents can't pass them,
//    and push it); the easy-rip strip is part of that mesh, held to both sides by seams that tear
//    when stretched, so pulling its tab tears the packet open and the end comes off on its own;
//    the spaghetti are rods of letters held straight by long links (the same object inside the
//    packet and out), which go soft as they cook; water letters are particles too.
//  · js/text-water.js — the pot's water is a height field (shallow-water "virtual pipes"): poured
//    letters add volume where they land, waves slosh and bounce, it spills over the rim when full,
//    things falling in splash it, a finger stirs it; its surface is a line of text. Boiling sends
//    bubbles: rings of letters that spread out of one point, spin as they rise, fold back and pop.
//
// Every material (spaghetti, packet, rip strip, water, faucet, knob) has its own grab range, mass,
// weight, stiffness, friction… (cfg.materials, PASTA_MATERIALS). Everything scales as one picture
// with the screen; portrait screens get a stacked layout (pot above; plate and packet below).
//
// Config: pieceConfig.pasta (schema: normalizePastaConfig). One full-bleed canvas, own rAF loop,
// sleeps while off-screen.
import { makeSfx } from './ingrown.js';
import { createLetterWorld, STATIC } from './letter-world.js';
import { createTextWater } from './text-water.js';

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
const TICK = 120;
// collision categories (bits) in the letter world
const LETTER = 2, BODY = 4, DROP = 8, SHELL = 16;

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

// Materials. Every field is optional in the config; the editor lists them all.
//  grab: reach of a touch (letters) · mass: how hard it is to push · weight: × gravity ·
//  stiffness 0..1 · cooked: spaghetti stiffness once cooked · bend: packet's resistance to bending ·
//  tear: how much pull a seam of the rip strip holds (× the packet's weight) · friction 0..1 ·
//  buoyancy: how much the water holds it up (1 = floats as if weightless) · flow: how fast water spreads
export const PASTA_MATERIALS = {
  spaghetti: { grab: 1.6, mass: 1, weight: 1, stiffness: 1, cooked: 0.03, friction: 0.45, buoyancy: 0.7 },
  packet: { grab: 1.1, mass: 2.5, weight: 1, stiffness: 1, bend: 0.5, friction: 0.7, buoyancy: 0.9 },
  strip: { grab: 1.4, mass: 0.25, weight: 0.6, stiffness: 0.6, tear: 0.12, friction: 0.5 },
  water: { grab: 2.5, weight: 1, friction: 0.2, flow: 0.2 },
  faucet: { grab: 1.2 },
  knob: { grab: 1.2 }
};
export const PASTA_MATERIAL_FIELDS = {
  grab: [0.2, 6, 0.1, 'How far from it a touch still grabs it (letters).'],
  mass: [0.05, 20, 0.05, 'How hard it is to push around (other things move instead).'],
  weight: [0, 4, 0.05, 'How heavy it falls (× gravity).'],
  stiffness: [0, 1, 0.01, 'How stiff it is, 0–1 (spaghetti: raw).'],
  cooked: [0, 1, 0.01, 'How stiff the spaghetti are once cooked, 0–1.'],
  bend: [0, 1, 0.01, 'How much it resists bending, 0–1.'],
  tear: [0.005, 2, 0.005, 'How much pull a seam holds before it tears (× the whole packet\'s weight).'],
  friction: [0, 1, 0.01, 'How much it grips what it touches, 0–1.'],
  buoyancy: [0, 1.5, 0.05, 'How much the water holds it up (1 = weightless in water).'],
  flow: [0.02, 0.5, 0.01, 'How fast the water levels out and how quick its waves are.']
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
    for (const [f, def] of Object.entries(d)) { const [lo, hi] = PASTA_MATERIAL_FIELDS[f]; o[f] = clamp(num(r[f], def), lo, hi); }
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
    flow: clamp(num(raw.flow, 1), 0.2, 4),            // how fast the faucet runs
    fillLetters: clamp(Math.round(num(raw.fillLetters, 150)), 10, 2000), // letters of water to fill the pot to fullAt
    fullAt: clamp(num(raw.fullAt, 0.74), 0.1, 0.95),
    drips: clamp(Math.round(num(raw.drips, 4)), 0, 20), // drops the faucet lets go after it is closed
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
  // portrait: pot on top, the plate on a counter under it, the packet (centred) on one more below
  tall: { span: [560, 125, 1330, 1600], counters: [848, 1268, 1560], knob: [767, 930, 38], plate: [945, 1218, 190, 36], packet: [945, 1560, 430, 98, 'centre'] }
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
  let wallR = 1, world = null, water = null, pot = null, plate = null, knob = null, faucet = null;
  let open = 0, openMax = 0, heat = 0, temp = 0, knobStep = 0, adv = 9, vLetter = 1;
  let waterIdx = 0, lastDrop = null, drip = { n: 0, t: 0, gap: 0.3 }, spill = { '-1': 0, 1: 0 }, bubbleIdx = 0, bubbleWords = [], bubbleAcc = 0;
  let surfGlyphs = [], packet = null, strip = null, strands = [], ptr = null, hoverAt = null;
  const P = (x, y) => ({ x: ox + x * k, y: oy + y * k });
  const waterGlyphs = () => graphemes(cfg.waterText);

  function measure(text) { g.font = font(F); return graphemes(text).map(ch => ({ ch, w: g.measureText(ch).width })); }
  const fillTo = (text, n) => { const gl = graphemes(text); if (!gl.length) return []; const out = []; for (let i = 0; i < n; i++) out.push(gl[i % gl.length]); return out; };

  // ── The pot ──
  function potGeom() {
    const p = POT.map(([x, y]) => P(x, y));
    const wl = [p[1], p[2]], wr = [p[4], p[3]], bot = [p[2], p[3]];
    const xAt = (s, y) => lerp(s[0].x, s[1].x, clamp((y - s[0].y) / Math.max(1e-6, s[1].y - s[0].y)));
    const pt = {
      pts: p, top: Math.min(p[1].y, p[4].y),
      left: y => xAt(wl, y), right: y => xAt(wr, y),
      bottom: x => lerp(bot[0].y, bot[1].y, clamp((x - bot[0].x) / Math.max(1e-6, bot[1].x - bot[0].x)))
    };
    pt.depth = (bot[0].y + bot[1].y) / 2 - pt.top;
    return pt;
  }
  const inPot = (x, y) => y > pot.top && y < pot.bottom(x) && x > pot.left(y) && x < pot.right(y);
  let waterVol = 0;
  const wet = (x, y) => water && waterVol > 1 && inPot(x, y) && y > water.surfaceY(x);
  const boil = () => (water && water.level() > pot.depth * 0.08 ? clamp((temp - cfg.boilAt) / Math.max(0.05, 1 - cfg.boilAt)) : 0);
  const boiling = () => water && water.level() > pot.depth * 0.08 && temp >= cfg.boilAt;

  // ── Build everything ──
  function build() {
    ptr = null; open = 0; openMax = 0; heat = 0; temp = 0; knobStep = 0; lastDrop = null; drip = { n: 0, t: 0, gap: 0.3 }; spill = { '-1': 0, 1: 0 }; bubbleAcc = 0;
    adv = measure('o')[0]?.w || F * 0.6;
    pot = potGeom();
    const phone = W < 760 || matchMedia?.('(pointer: coarse)')?.matches;
    world = createLetterWorld({ gravity: 0.15 * cfg.gravity * k, damping: 0.97, substeps: phone ? 6 : 8, bounds: { x0: 0, x1: W, y1: H } });
    const lw = wallR = cfg.lineWidth * k / 2 + 0.5;
    for (let i = 0; i < pot.pts.length - 1; i++) world.seg(pot.pts[i], pot.pts[i + 1], lw);
    for (const y of L.counters) world.floor(P(0, y).y);
    { const [cx, cy, rx, ry] = L.plate, c = P(cx, cy); plate = { x: c.x, y: c.y, rx: rx * k, ry: ry * k }; world.floor(plate.y + plate.ry * 0.15, plate.x - plate.rx * 0.9, plate.x + plate.rx * 0.9); }
    { const [x, y, r] = L.knob, c = P(x, y), longest = Math.max(1, ...cfg.knobTexts.map(t => graphemes(t).length));
      knob = { x: c.x, y: c.y, R: Math.max(r * k, F * 1.6, longest * adv * 1.05 / (2 * Math.PI)), ang: 0 };
      const n = Math.floor(2 * Math.PI * knob.R / (adv * 1.02));
      knob.steps = cfg.knobTexts.map(t => { const gl = graphemes(t); return fillTo(t, gl.length * Math.max(1, Math.floor(n / Math.max(1, gl.length)))); }); }
    faucet = { hub: P(...FAUCET.hub), spout: P(...FAUCET.spout), hw: 40 * k, hh: 10 * k };
    // the water
    const midY = pot.top + pot.depth * 0.5;
    water = createTextWater({ x0: pot.left(midY), x1: pot.right(midY), cols: 40, spread: 5, bottomAt: pot.bottom, rimY: pot.top, flow: MAT.water.flow });
    vLetter = cfg.fullAt * pot.depth * (water.dx * water.N) / cfg.fillLetters;
    { const width = water.dx * water.N - F; let gl = measure(cfg.surfaceText), tot = gl.reduce((a, o) => a + o.w, 0); while (tot > width && gl.length > 1) tot -= gl.pop().w; surfGlyphs = gl; }
    bubbleWords = cfg.bubbleText.split(/\s+/).filter(Boolean); if (!bubbleWords.length) bubbleWords = ['o'];
    buildPacket();
    world.medium = medium;
    world.onBreak = l => { if (l.tag === 'seam') { sfx.burst(2000 + Math.random() * 2000, 0.05, 0.25, 0, 2); if (packet.seams.every(s => s.broken)) sfx.burst(1500, 0.25, 0.3, 0, 0.8); } };
    for (let i = 0; i < 60; i++) world.step(); // settle before it shows
    built = true;
  }

  // ── The packet: a stiff mesh; its top, bottom and ends are solid. The easy-rip strip is the
  // column of letters between its end and the rest, held to both by seams that tear. ──
  function buildPacket() {
    const pairs = cfg.raw.map((r, i) => [r, cfg.cooked[i % Math.max(1, cfg.cooked.length)] || r]);
    const meas = pairs.map(([r, c]) => {
      const a = graphemes(r), b = graphemes(c), n = Math.max(a.length, b.length);
      while (a.length < n) a.push(' '); while (b.length < n) b.push(' ');
      g.font = font(F);
      const w = a.map((ch, i) => Math.max(g.measureText(ch).width, g.measureText(b[i]).width, F * 0.3));
      const rest = []; for (let i = 0; i < n - 1; i++) rest.push((w[i] + w[i + 1]) / 2 * 0.95);
      return { raw: a, cooked: b, rest, len: rest.reduce((x, y) => x + y, 0) };
    });
    const S = Math.max(1, meas.length), maxLen = Math.max(F * 4, ...meas.map(m => m.len));
    const [px0, pyb, pl, ph] = L.packet, M = MAT.packet; // [x, bottom y, length, height, align?]
    const gap = F * 1.0, PH = Math.max(ph * k, S * F + 0.2 * F);
    const ripU = Math.max(pl * k * 0.105, F * 1.6);
    const PL = Math.max(pl * k, ripU + gap / 2 + F * 0.8 + maxLen + F * 1.2);
    const z = Math.min(PL * 0.07, PH * 0.3);
    // packet[0] is its left end (or its centre with 'centre'); always fully on screen, zigzags included
    const base = P(px0, pyb), x0 = clamp(L.packet[4] === 'centre' ? base.x - PL / 2 : base.x, F * 0.5 + z, W - F * 0.5 - PL - z), y0 = base.y - PH - F * 0.12;
    const at = (u, v) => ({ x: x0 + u, y: y0 + v });
    const pk = { PL, PH, z, ripU, gap, rows: 4, cols: [], seams: [], links: [], window: null };
    const node = (u, v, idx) => { const q = at(u, v); return world.add(q.x, q.y, { r: F * 0.12, mass: M.mass, gravity: M.weight, friction: M.friction, cat: BODY, mask: STATIC, owner: pk, idx, data: { buoy: M.buoyancy } }); };
    const vs = [0, PH / 3, PH * 2 / 3, PH];
    const leftU = [0, ripU - gap / 2];
    const nr = Math.max(4, Math.round((PL - (ripU + gap / 2)) / (F * 1.3)));
    const rightU = Array.from({ length: nr + 1 }, (_, j) => lerp(ripU + gap / 2, PL, j / nr));
    const mkCols = (us, side) => us.map((u, j) => ({ u, side, nodes: vs.map((v, r) => node(u, v, j)) }));
    const left = mkCols(leftU, 'L'), right = mkCols(rightU, 'R');
    pk.left = left; pk.right = right;
    for (const p of [...left, ...right].flatMap(c => c.nodes)) p.grab = M.grab * F;
    const edge = { cat: SHELL, r: F * 0.05, owner: pk };
    const lk = (a, b, o = {}) => { const l = world.link(a, b, { k: M.stiffness, ...o }); pk.links.push(l); return l; };
    const mesh = (cols, endEdgeAt) => {
      for (let j = 0; j < cols.length; j++) for (let r = 0; r < 4; r++) {
        const a = cols[j].nodes[r];
        if (r < 3) lk(a, cols[j].nodes[r + 1], j === endEdgeAt ? { edge, tag: 'zig' } : {});
        if (r < 2) lk(a, cols[j].nodes[r + 2]);
        if (j < cols.length - 1) {
          lk(a, cols[j + 1].nodes[r], r === 0 || r === 3 ? { edge, tag: 'outline' } : {});
          if (r < 3) { lk(a, cols[j + 1].nodes[r + 1]); lk(cols[j].nodes[r + 1], cols[j + 1].nodes[r]); }
        }
        if (j < cols.length - 2) lk(a, cols[j + 2].nodes[r], { k: M.bend });
      }
    };
    mesh(left, 0); mesh(right, right.length - 1);
    // the window: two of the columns, drawn as lines
    const wa = right.reduce((b, c) => (Math.abs(c.u - PL * 0.267) < Math.abs(b.u - PL * 0.267) ? c : b), right[1]);
    const wb = right.reduce((b, c) => (Math.abs(c.u - PL * 0.733) < Math.abs(b.u - PL * 0.733) ? c : b), right[right.length - 2]);
    pk.window = [wa, wb];
    // the strip: a column of letters across the packet, sticking out above and below
    const M2 = MAT.strip, vA = -0.38 * PH, vB = 1.23 * PH, len = vB - vA;
    let gl = measure(cfg.stripText); const sadv = gl.reduce((a, o) => a + o.w, 0) / Math.max(1, gl.length);
    const nMax = Math.max(4, Math.floor(len / (sadv * 0.98))); if (gl.length > nMax) gl = gl.slice(0, nMax);
    const n = gl.length, step = Math.min(len / n, sadv * 1.4), sv0 = vA + (len - step * (n - 1)) / 2;
    const st = { glyphs: gl, nodes: [], owner: null };
    st.owner = st;
    gl.forEach((o, i) => { const q = at(ripU, sv0 + i * step); st.nodes.push(world.add(q.x, q.y, { r: F * 0.3, mass: M2.mass, gravity: M2.weight, friction: M2.friction, cat: LETTER, mask: STATIC | LETTER, owner: st, idx: i, data: { buoy: 0.85 } })); });
    st.nodes.forEach(p => { p.grab = M2.grab * F; });
    for (let i = 0; i < n - 1; i++) world.link(st.nodes[i], st.nodes[i + 1], { k: 1 });
    for (let i = 0; i < n - 2; i++) world.link(st.nodes[i], st.nodes[i + 2], { k: M2.stiffness });
    // seams: the strip's letter nearest each row of the mesh is that row's joint, held to both sides
    const joint = vs.map(v => st.nodes.reduce((b, p) => (Math.abs(p.y - at(0, v).y) < Math.abs(b.y - at(0, v).y) ? p : b), st.nodes[0]));
    const nodesN = (left.length + right.length) * 4, tear = M2.tear * nodesN * M.mass * world.gravity * M.weight, Lc = left[left.length - 1], Rc = right[0], Lc2 = left[left.length - 2], Rc2 = right[1];
    const seam = (a, b, o = {}) => { const l = world.link(a, b, { k: M.stiffness, breakAt: tear, tag: 'seam', ...o }); pk.seams.push(l); pk.links.push(l); return l; };
    for (let r = 0; r < 4; r++) {
      const s = joint[r], outline = r === 0 || r === 3 ? { edge, draw: true } : {};
      const a = seam(Lc.nodes[r], s, outline), b = seam(s, Rc.nodes[r], outline);
      if (outline.draw) { a.tag2 = 'outline'; b.tag2 = 'outline'; }
      if (r < 3) { seam(Lc.nodes[r], joint[r + 1]); seam(Lc.nodes[r + 1], s); seam(Rc.nodes[r], joint[r + 1]); seam(Rc.nodes[r + 1], s); }
      seam(Lc2.nodes[r], s, { k: M.bend }); seam(s, Rc2.nodes[r], { k: M.bend });
    }
    st.joint = joint; strip = st; packet = pk;
    // the spaghetti: one rod of letters per row, inside, from just past the strip
    strands = meas.map((m, i) => {
      const v = 0.6 * F + i * F, s0 = ripU + gap / 2 + F * 0.8, s = { ...m, cook: 0, nodes: [], soft: [], arc: [0] };
      let u = s0; m.raw.forEach((_, j) => {
        const q = at(u, v);
        const p = world.add(q.x, q.y, { r: F * 0.42, mass: MAT.spaghetti.mass, gravity: MAT.spaghetti.weight, friction: MAT.spaghetti.friction, cat: LETTER, mask: STATIC | LETTER | SHELL | DROP, owner: s, idx: j, data: { buoy: MAT.spaghetti.buoyancy } });
        p.grab = MAT.spaghetti.grab * F; s.nodes.push(p);
        if (j < m.rest.length) { u += m.rest[j]; s.arc.push(s.arc[j] + m.rest[j]); }
      });
      // straight as a rod: links to the next letter and to letters further along (they soften as it cooks)
      for (let j = 0; j < s.nodes.length - 1; j++) world.link(s.nodes[j], s.nodes[j + 1], { k: 1 });
      for (const d of [2, 4, 8, 16]) for (let j = 0; j + d < s.nodes.length; j++) {
        const l = world.link(s.nodes[j], s.nodes[j + d], { k: MAT.spaghetti.stiffness, rest: s.arc[j + d] - s.arc[j] }); l.d = d; s.soft.push(l);
      }
      let th = 0.2 + Math.random() * 0.7; s.thr = m.raw.map(ch => { if (ch === ' ') th = 0.2 + Math.random() * 0.7; return th; }); // its words change one by one
      return s;
    });
  }
  // the packet's pieces as polygons (for what shows through it): the part right of the strip, and its end
  function piecePolys() {
    const pk = packet, out = [];
    const ring = (cols, preTop, postBot) => {
      const top = cols.map(c => c.nodes[0]), bot = cols.map(c => c.nodes[3]).reverse(), e = cols[cols.length - 1], s = cols[0];
      return [...(preTop ? [preTop] : []), ...top, e.nodes[1], e.nodes[2], ...bot, ...(postBot ? [postBot] : []), s.nodes[2], s.nodes[1]];
    };
    const intact = (a, b) => pk.seams.some(l => !l.broken && ((l.a === a && l.b === b) || (l.a === b && l.b === a)));
    const jt = strip.joint[0], jb = strip.joint[3];
    out.push(ring(pk.right, intact(jt, pk.right[0].nodes[0]) ? jt : null, intact(jb, pk.right[0].nodes[3]) ? jb : null));
    out.push(ring(pk.left));
    return out;
  }
  const windowQuad = () => { const [a, b] = packet.window; return [a.nodes[0], b.nodes[0], b.nodes[3], a.nodes[3]]; };
  function inside(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; }
  const hidden = (x, y, polys = piecePolys()) => polys.some(pg => inside(pg, x, y)) && !inside(windowQuad(), x, y);

  // ── Water acts on what is in it ──
  function medium(p) {
    if (p.owner === 'drop' || !wet(p.x, p.y)) return null;
    const b = boil(), buoy = p.data?.buoy ?? 0.5;
    let fx = 0, fy = 0;
    if (b > 0) { fx += (Math.random() - 0.5) * 0.12 * b * k; fy += (Math.random() - 0.6) * 0.12 * b * k; }
    for (const u of water.bubbles) { const r = water.bubbleR(u) + p.r, dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy); if (d < r && d > 1e-3) { fx += dx / d * 0.08 * k; fy += dy / d * 0.08 * k - 0.04 * k; } }
    return { drag: 0.94, gravity: 1 - buoy, fx, fy };
  }

  // ── Drops (the water's letters) ──
  function addDrop(x, y, vx, vy, ch, pinned = false) {
    const M = MAT.water;
    const p = world.add(x, y, { r: F * 0.28, mass: 0.2, gravity: M.weight, friction: M.friction, cat: DROP, mask: STATIC | LETTER | SHELL, owner: 'drop', data: { ch, age: 0, still: 0, ang: Math.PI * 1.5, form: pinned ? 0 : 1 } });
    world.setVel(p, vx, vy);
    if (pinned) p.pin = { x, y };
    return p;
  }
  const nextWaterCh = () => { const gl = waterGlyphs(); return gl.length ? gl[waterIdx++ % gl.length] : 'o'; };

  // ── Tick ──
  function tick() {
    tickNo++; waterVol = water.volume();
    const dt = 1 / TICK, b = boil();
    temp += (heat - temp) * Math.min(1, dt * 3 / cfg.heatTime);
    // the faucet: a stream while open; when it closes, a few drops form and let go
    if (open > 0.03) {
      openMax = Math.max(openMax, open); drip.n = 0;
      const v0 = (0.5 + 2.2 * open) * k * cfg.flow;
      if (!lastDrop || lastDrop.dead || Math.hypot(lastDrop.x - faucet.spout.x, lastDrop.y - faucet.spout.y) >= adv) lastDrop = addDrop(faucet.spout.x + (Math.random() - 0.5) * 0.15 * F * open, faucet.spout.y, (Math.random() - 0.5) * 0.08 * k * open, v0, nextWaterCh());
    } else {
      if (openMax > 0.03) { drip = { n: Math.round(cfg.drips * (0.4 + 0.6 * openMax)), t: 0.15, gap: 0.3 }; openMax = 0; lastDrop = null; }
      if (drip.n > 0 && (drip.t -= dt) <= 0) { drip.n--; drip.t = drip.gap; drip.gap *= 1.6; addDrop(faucet.spout.x, faucet.spout.y + F * 0.1, 0, 0, nextWaterCh(), true); }
    }
    for (const p of world.particles) if (p.owner === 'drop' && p.pin) { p.data.form += dt / 0.45; if (p.data.form >= 1) { p.data.form = 1; p.pin = null; } }
    // the knob's heat makes bubbles: rings of letters that spread out, spin, rise and pop
    if (water.level() > pot.depth * 0.08 && temp > cfg.boilAt * 0.75) {
      bubbleAcc += dt * (temp < cfg.boilAt ? 0.6 : 1.2 + 4 * b);
      while (bubbleAcc >= 1) {
        bubbleAcc -= 1; if (water.bubbles.length >= 10) continue;
        const word = bubbleWords[bubbleIdx++ % bubbleWords.length], gl = measure(word), tot = gl.reduce((a, o) => a + o.w, 0);
        const R = Math.max(F * 0.85, tot / (2 * Math.PI) * 1.35), x = lerp(water.xs[1], water.xs[water.N - 2], Math.random());
        if (pot.bottom(x) - water.surfaceY(x) > R * 3) water.bubble(x, pot.bottom(x) - R * 1.2, R, gl, (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 4));
      }
    }
    // a popping bubble heaves the surface up where it breaks
    water.stepBubbles(dt, (0.35 + 0.45 * b) * k, u => { water.dip(u.x, -u.R * 1.5); sfx.beep(500 + Math.random() * 500, 260, 0.06, 'sine', 0.05); });
    if (b > 0 && Math.random() < 0.3 * b) water.push(lerp(water.xs[0], water.xs[water.N - 1], Math.random()), (Math.random() - 0.5) * 3 * b * k);
    // the world
    const before = new Map();
    for (const p of world.particles) before.set(p, wet(p.x, p.y));
    world.step();
    // things meet the water: drops join it, everything else splashes it and drags it along
    const gone = [], pour = [];
    for (const p of world.particles) {
      const isWet = wet(p.x, p.y), v = world.vel(p), vx = v.x, vy = v.y;
      if (p.owner === 'drop') {
        p.data.age += dt;
        if (Math.hypot(vx, vy) > 0.4) p.data.ang = Math.atan2(vy, vx) + Math.PI;
        // a drop joins the water as soon as it touches it (or the floor of an empty pot)
        const inside = p.y > pot.top && p.x > pot.left(p.y) && p.x < pot.right(p.y);
        const meets = inside && p.y + p.r * 1.5 + wallR > Math.min(pot.bottom(p.x), waterVol > 1 ? water.surfaceY(p.x) : Infinity);
        if (!p.pin && (isWet || meets)) { pour.push([p.x, vx, vy]); gone.push(p); continue; }
        p.data.still = Math.hypot(vx, vy) < 0.3 ? p.data.still + dt : 0;
        if (p.data.still > 0.4 || p.data.age > 12 || p.y > H + F) { p.data.fade = (p.data.fade || 0) + dt / 0.5; if (p.data.fade >= 1) gone.push(p); }
        continue;
      }
      if (!p.held && p.w > 0 && before.get(p) !== isWet) { water.dip(p.x, vy * 0.2 * p.r / F); water.push(p.x, vx * 0.04); }
      else if (isWet && (Math.abs(vx) > 0.3 || p.held)) water.push(p.x, vx * 0.01);
    }
    // poured after the loop, so one drop raising the surface can't drown the next one up the stream
    for (const [x, vx, vy] of pour) { water.add(x, vLetter); water.dip(x, clamp(vy, 0, 12 * k) * 0.25); water.push(x, vx * 0.05); }
    if (gone.length) { const s = new Set(gone); world.remove(p => s.has(p)); }
    // water rising past the rim spills over it as drops
    const spilled = water.step(); waterVol = water.volume();
    for (const s of spilled) {
      spill[s.side] += s.vol;
      while (spill[s.side] >= vLetter) {
        spill[s.side] -= vLetter;
        // it runs over the lip and falls off its outer end, down the outside of the pot
        const lip = s.side < 0 ? pot.pts[0] : pot.pts[pot.pts.length - 1];
        addDrop(lip.x + s.side * F * 0.45, lip.y + F * 0.1, s.side * (0.3 + Math.random() * 0.5) * k, 0.2 * k, nextWaterCh());
      }
    }
    // cooking: in boiling water a strand goes soft (its long links let go) and its words change
    if (boiling()) for (const s of strands) {
      let n = 0; for (const p of s.nodes) if (wet(p.x, p.y)) n++;
      if (n) s.cook = Math.min(1, s.cook + dt / cfg.cookTime * (n / s.nodes.length) * (0.4 + 0.6 * b));
    }
    for (const s of strands) { const soft = smooth(0.1, 0.75, s.cook), kk = lerp(MAT.spaghetti.stiffness, MAT.spaghetti.cooked, soft); for (const l of s.soft) l.k = l.d === 2 ? Math.max(kk, MAT.spaghetti.cooked) : kk; }
    sfx.loop(sfx.slide, open > 0.03 ? 0.04 + 0.08 * open : 0);
  }

  // ── Draw ──
  function poly(pts, close = false) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); if (close) g.closePath(); g.stroke(); }
  function letter(ch, x, y, ang, scale = 1) {
    if (ch === ' ' || scale <= 0.01) return;
    const c = Math.cos(ang) * scale, s = Math.sin(ang) * scale;
    g.setTransform(DPR * c, DPR * s, -DPR * s, DPR * c, DPR * (x + parX), DPR * (y + parY)); g.fillText(ch, 0, 0);
  }
  const chainAng = (ns, i) => { const a = ns[Math.max(0, i - 1)], b = ns[Math.min(ns.length - 1, i + 1)]; return Math.atan2(b.y - a.y, b.x - a.x); };
  function zig(a, b, side) { // an end of the packet: a zigzag between two of its nodes, pointing out
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = dy / d * side, ny = -dx / d * side, z = packet.z;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo((a.x + b.x) / 2 + nx * z, (a.y + b.y) / 2 + ny * z); g.lineTo(b.x, b.y); g.stroke();
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    if (cfg.parallax) { parX += (parTX - parX) * 0.06; parY += (parTY - parY) * 0.06; }
    const base = () => g.setTransform(DPR, 0, 0, DPR, DPR * parX, DPR * parY);
    base();
    g.strokeStyle = INK_S; g.fillStyle = INK_S; g.lineWidth = cfg.lineWidth * k; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.ellipse(plate.x, plate.y, plate.rx, plate.ry, 0, 0, Math.PI * 2); g.stroke();
    poly(pot.pts);
    { const hx = FAUCET.hub[0], sq = 1 - 0.8 * open;
      const pts = [...FAUCET.pre, ...FAUCET.handle.map(([x, y]) => (y < 163.5 && (x < 965 || x > 993) ? [hx + (x - hx) * sq, y] : [x, y])), ...FAUCET.post];
      poly(pts.map(([x, y]) => P(x, y))); }
    // the packet's lines: its top and bottom, the zigzag ends, the window (torn seams draw nothing)
    for (const l of packet.links) {
      if (l.broken) continue;
      if (l.tag === 'outline' || l.tag2 === 'outline') poly([l.a, l.b]);
      else if (l.tag === 'zig') zig(l.a, l.b, packet.left.some(c => c.nodes.includes(l.a)) ? -1 : 1);
    }
    for (const c of packet.window) poly([c.nodes[0], c.nodes[3]]);
    g.font = font(F); g.textAlign = 'center'; g.textBaseline = 'middle';
    // the knob
    { const steps = knob.steps, ns = steps.length, t = heat * (ns - 1), b0 = Math.min(ns - 1, Math.floor(t)), fr = t - b0;
      const ring = (st, from, to) => { const m = st.length; for (let i = 0; i < m; i++) { const q = i / m; if (q < from || q >= to) continue; const a = knob.ang + q * Math.PI * 2 - Math.PI / 2; letter(st[i], knob.x + Math.cos(a) * knob.R, knob.y + Math.sin(a) * knob.R, a + Math.PI / 2); } };
      if (b0 + 1 < ns && fr > 0) { ring(steps[b0 + 1], 0, fr); ring(steps[b0], fr, 1); } else ring(steps[b0], 0, 1); }
    // the water's surface: its text rides the waves; where it is only a film, it fades
    if (water.volume() > 1) {
      const n = surfGlyphs.length, x0 = water.xs[0] - water.dx * 0.5 + F * 0.5, x1 = water.xs[water.N - 1] + water.dx * 0.5 - F * 0.5;
      for (let i = 0; i < n; i++) {
        const x = lerp(x0, x1, n > 1 ? i / (n - 1) : 0.5), y = water.surfaceY(x), depth = pot.bottom(x) - y;
        g.globalAlpha = clamp(depth / (F * 0.6));
        const s = (water.surfaceY(x + F * 0.4) - water.surfaceY(x - F * 0.4)) / (F * 0.8);
        letter(surfGlyphs[i].ch, x, y - F * 0.15, Math.atan(s));
      }
      g.globalAlpha = 1;
    }
    for (const u of water.bubbles) { const r = water.bubbleR(u), m = u.glyphs.length; for (let i = 0; i < m; i++) { const a = u.rot + i / m * Math.PI * 2; letter(u.glyphs[i].ch, u.x + Math.cos(a) * r, u.y + Math.sin(a) * r, a + Math.PI / 2); } }
    // drops
    for (const p of world.particles) if (p.owner === 'drop') { g.globalAlpha = 1 - (p.data.fade || 0); letter(p.data.ch, p.x, p.y, p.data.ang, p.data.form); }
    g.globalAlpha = 1;
    // the spaghetti: inside the packet they only show through its window
    const polys = piecePolys(), wq = windowQuad();
    g.save(); base();
    g.beginPath(); g.rect(-W, -H, W * 3, H * 3);
    for (const pg of [...polys, wq]) { pg.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); }
    g.clip('evenodd');
    for (const s of strands) s.nodes.forEach((p, j) => letter(s.cook >= s.thr[j] ? s.cooked[j] : s.raw[j], p.x, p.y, chainAng(s.nodes, j)));
    g.restore();
    strip.nodes.forEach((p, i) => letter(strip.glyphs[i].ch, p.x, p.y, chainAng(strip.nodes, i)));
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left - parX, y: e.clientY - r.top - parY }; };
  function hitTest(x, y) {
    const polys = piecePolys();
    const hit = world.nearest(x, y, p => !(p.owner && p.owner.thr && hidden(p.x, p.y, polys)));
    if (hit) return { kind: 'particle', p: hit.p };
    if (Math.hypot(x - knob.x, y - knob.y) < knob.R + MAT.knob.grab * F) return { kind: 'knob' };
    { const rx = faucet.hw + MAT.faucet.grab * F * 0.6, ry = faucet.hh + MAT.faucet.grab * F * 0.6; if (Math.abs(x - faucet.hub.x) < rx && Math.abs(y - faucet.hub.y) < ry) return { kind: 'faucet' }; }
    if (nearWater(x, y)) return { kind: 'water' };
    return null;
  }
  const nearWater = (x, y) => { const R = MAT.water.grab * F; if (inPot(x, y) && y > water.surfaceY(x) - R) return true; return world.particles.some(p => p.owner === 'drop' && Math.hypot(p.x - x, p.y - y) < R); };
  // a finger (or the cursor) through the water: drops get swept along, the surface is pushed and dented
  function stir(x, y, vx, vy) {
    const R = MAT.water.grab * F;
    for (const p of world.particles) {
      if (p.owner !== 'drop' || p.pin) continue;
      const d = Math.hypot(p.x - x, p.y - y); if (d > R) continue;
      const f = 1 - d / R; world.kick(p, vx * 0.5 * f, vy * 0.5 * f);
    }
    if (x > water.xs[0] - water.dx && x < water.xs[water.N - 1] + water.dx && y > water.surfaceY(x) - R * 0.4 && y < pot.bottom(x)) {
      water.push(x, clamp(vx, -3 * F, 3 * F) * 0.05);
      if (vy > 0 && Math.abs(y - water.surfaceY(x)) < R * 0.5) water.dip(x, Math.min(vy, F) * 0.3);
    }
  }
  cv.addEventListener('pointerdown', e => {
    if (!alive || ptr || !built) return;
    const t = local(e), hit = hitTest(t.x, t.y);
    if (!hit) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    ptr = { id: e.pointerId, ...hit, sx: t.x, sy: t.y, lx: t.x, ly: t.y };
    if (hit.kind === 'particle') { hit.p.held = { x: t.x, y: t.y }; if (hit.p.owner === packet) sfx.burst(400, 0.05, 0.12, 0, 0.7); }
    if (hit.kind === 'knob') ptr.a0 = Math.atan2(t.y - knob.y, t.x - knob.x);
    if (hit.kind === 'faucet') ptr.open0 = open;
  });
  cv.addEventListener('pointermove', e => {
    const t = local(e);
    if (!ptr) {
      if (built && e.pointerType === 'mouse') { if (hoverAt) stir(t.x, t.y, t.x - hoverAt.x, t.y - hoverAt.y); hoverAt = t; }
      const c = built && hitTest(t.x, t.y) ? 'grab' : ''; if (cv.style.cursor !== c) cv.style.cursor = c; return;
    }
    if (e.pointerId !== ptr.id) return;
    const vx = t.x - ptr.lx, vy = t.y - ptr.ly; ptr.lx = t.x; ptr.ly = t.y;
    if (ptr.kind === 'particle') ptr.p.held = { x: t.x, y: t.y };
    if (ptr.kind === 'water') stir(t.x, t.y, vx, vy);
    if (ptr.kind === 'knob') {
      const a = Math.atan2(t.y - knob.y, t.x - knob.x); let da = a - ptr.a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; ptr.a0 = a;
      heat = clamp(heat + da / (Math.PI * 1.5)); knob.ang = heat * Math.PI * 1.5;
      const st = Math.floor(heat * 12 + 0.0001); if (st !== knobStep) { knobStep = st; sfx.burst(3400, 0.02, 0.18, 0, 3); }
    }
    if (ptr.kind === 'faucet') open = clamp(ptr.open0 + (t.x - ptr.sx - (t.y - ptr.sy) * 0.5) / (faucet.hw * 2.5));
  });
  const release = e => {
    if (!ptr || (e && e.pointerId !== ptr.id)) return;
    if (ptr.p) ptr.p.held = null;
    ptr = null; cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('pointerleave', () => { hoverAt = null; });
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
    debug: () => {
      if (!built) return null;
      const polys = piecePolys();
      return {
        W, H, k, F, layout: L === LAYOUTS.tall ? 'tall' : 'wide', open, heat, temp, level: water.level() / pot.depth, volume: water.volume(), boiling: boiling(),
        bubbles: water.bubbles.length, drops: world.particles.filter(p => p.owner === 'drop').length, particles: world.particles.length, links: world.links.length,
        seams: packet.seams.filter(l => !l.broken).length + '/' + packet.seams.length,
        faucet: xy(faucet.hub), knob: { ...xy(knob), R: knob.R }, plate: xy(plate),
        pot: { x: Math.round((water.xs[0] + water.xs[water.N - 1]) / 2), top: Math.round(pot.top), bottom: Math.round(pot.bottom(water.xs[0])) },
        surfaceY: Math.round(water.surfaceY((water.xs[0] + water.xs[water.N - 1]) / 2)),
        surface: water.xs.filter((_, i) => i % 4 === 0).map(x => Math.round(water.surfaceY(x))),
        packet: { right: xy(packet.right[Math.floor(packet.right.length / 2)].nodes[1]), end: xy(packet.left[0].nodes[1]) },
        strip: strip.nodes.map(xy),
        strands: strands.map(s => ({ cook: s.cook, hidden: s.nodes.filter(p => hidden(p.x, p.y, polys)).length, n: s.nodes.length, wet: s.nodes.filter(p => wet(p.x, p.y)).length, nodes: s.nodes.map(xy) }))
      };
    }
  };
}
