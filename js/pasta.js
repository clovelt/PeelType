// Spaghetti — a kitchen in ink where everything you handle is text, and everything is physical.
//
// A faucet over a pot, a knob under it, a packet of spaghetti on the right, a plate on the left
// (the user's sketch). Nothing has to happen in any order. Built from two general modules:
//  · js/letter-world.js — every loose thing is particles in one physics world:
//    the pot and the plate are rigid bodies (the pot very heavy: a hand drags it slowly);
//    the packet is a plastic film (a mesh of triangles that keep their area, so it bends and
//    sags but can't fold inside out) whose top, bottom and ends are solid; its easy-rip strip is
//    sewn to both halves by a seam at every letter, so pulling the tab unzips it letter by letter
//    and the end comes off as a cap over the spaghetti's tips;
//    raw spaghetti are rigid rods of letters (they never bend or wobble; knock one hard enough,
//    many clicks in a row, and it snaps in two); cooked they are a limp chain. Raw they are
//    see-through, cooking turns them opaque word by word as their words change.
//  · js/text-water.js — the pot's water is a height field in the pot's own frame: poured letters
//    add volume, it sloshes when the pot is shoved, leans and pours out over the low rim when it is
//    tilted, spills when full, can be stirred, and boils off slowly as rising letters of steam.
//    It only heats while the pot sits on the burner.
//
// Every material (spaghetti, packet, rip strip, water, pot, plate, faucet, knob) has its own grab
// range, mass, weight, stiffness, friction… (cfg.materials, js/materials.js). Everything scales as
// one picture with the screen; portrait screens stack it (pot on top, plate, then the packet).
//
// Config: pieceConfig.pasta (schema: normalizePastaConfig). One full-bleed canvas, own rAF loop,
// sleeps while off-screen.
//
// ?engine=new (a test switch, hooks.engine): the pot, the plate and the loose plain shells placed from the
// library are bodies of the body solver (js/scene-solids.js, loaded only then) instead of rings of particles
// held rigid by shape matching. They read the same to the rest of this file (.ps, .g) and are drawn by the
// same code. Everything made of letters, and shells held by joints, stay as they are.
import { createGlyphAtlas } from './glyph-atlas.js';
import { makeSfx } from './ingrown.js';
import { createLetterWorld, STATIC } from './letter-world.js';
import { createTextWater } from './text-water.js';
import { normalizeMaterials } from './materials.js';
import { pickLayout, stageFit, resolveWorld, runConnections, matApply, mergeWorld, validateWorld } from './world-doc.js';
import { pastaWorldDoc } from './pasta-world.js';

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
// engine 'new': the bodies' module, on its way or here
let solidsModule = null, solidsLoad = null;
const loadSolids = () => solidsLoad || (solidsLoad = import('./scene-solids.js').then(m => (solidsModule = m), e => { solidsLoad = null; throw e; }));
// collision categories (bits) in the letter world
const LETTER = 2, BODY = 4, DROP = 8, SHELL = 16, HARD = 32, STRIP = 64;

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

// ── Config ────────────────────────────────────────────────────────────────────
export function normalizePastaConfig(raw = {}, lang = 'es') {
  const strL = (key, l, keepEnd = false) => { const D = PASTA_TEXT[l]; const v = pick(raw, key, l); if (!hasText(v)) return D[key]; const s = String(v).replace(/\s+/g, ' '); return keepEnd ? s.replace(/^\s+/, '') : s.trim(); };
  const listL = (key, l) => {
    const D = PASTA_TEXT[l];
    let v = pick(raw, key, l);
    if (typeof v === 'string') v = v.split('\n');
    if (!Array.isArray(v)) return D[key].slice();
    v = v.map(s => String(s ?? '').replace(/\s+/g, ' ').replace(/^\s+/, '')).filter(s => s.trim());
    return v.length ? v : D[key].slice();
  };
  const L1 = lang === 'en' ? 'en' : 'es', str = (key, keepEnd) => strL(key, L1, keepEnd), list = key => listL(key, L1);
  // every text in both languages, for the prefab document (the scene picks its language when it resolves)
  const both = (f, key, keepEnd) => ({ es: f(key, 'es', keepEnd), en: f(key, 'en', keepEnd) });
  const texts = {
    waterText: both(strL, 'waterText', true), surfaceText: both(strL, 'surfaceText'), bubbleText: both(strL, 'bubbleText'),
    knobTexts: both(listL, 'knobTexts'), stripText: both(strL, 'stripText'), raw: both(listL, 'raw'), cooked: both(listL, 'cooked')
  };
  const mat = normalizeMaterials(raw.materials);
  return {
    fontSize: clamp(num(raw.fontSize, 13), 6, 40),
    fontFamily: String(raw.fontFamily ?? ''),
    bold: raw.bold === undefined ? null : Boolean(raw.bold), // null: the scene's text style decides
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
    fillLetters: clamp(Math.round(num(raw.fillLetters, 360)), 10, 2000), // letters of water to fill the pot to fullAt
    fullAt: clamp(num(raw.fullAt, 0.74), 0.1, 0.95),
    drips: clamp(Math.round(num(raw.drips, 4)), 0, 20), // drops the faucet lets go after it is closed
    heatTime: clamp(num(raw.heatTime, 11), 0.2, 60),   // seconds for the water to follow the knob
    boilAt: clamp(num(raw.boilAt, 0.5), 0.05, 1),     // knob position where it starts to boil
    cookTime: clamp(num(raw.cookTime, 12), 1, 120),   // seconds of full boil to cook a strand
    gravity: clamp(num(raw.gravity, 1), 0, 3),
    hand: clamp(num(raw.hand, 60), 5, 500),           // how much mass one hand can hold up
    knobClicks: clamp(Math.round(num(raw.knobClicks, 12)), 0, 48),
    // the boil
    boilOver: clamp(num(raw.boilOver, 0.5), 0.05, 2),  // how much harder full heat boils than "boils at"
    bubbleGrow: clamp(num(raw.bubbleGrow, 1.4), 0.1, 5),
    bubblePop: clamp(num(raw.bubblePop, 0.07), 0.01, 1),
    bubbleRise: clamp(num(raw.bubbleRise, 1), 0.1, 5),
    bubbleRate: clamp(num(raw.bubbleRate, 72), 0, 300), // bubbles a second at a full boil (as many as fit)
    bubbleRoom: clamp(num(raw.bubbleRoom, 2.4), 0.1, 8), // bubbles per letter of the pot's width at a full boil
    steam: clamp(num(raw.steam, 30), 0, 150),           // letters of steam a second at a full boil
    steamLife: clamp(num(raw.steamLife, 3), 0.5, 10),
    waves: clamp(num(raw.waves, 1), 0, 4),
    waveSpeed: clamp(num(raw.waveSpeed, 1), 0, 4),
    // the stream and the spill
    streamSpeed: clamp(num(raw.streamSpeed, 2), 0.3, 6), // a full-open stream's speed (× how fast the tap pours)
    spillSpeed: clamp(num(raw.spillSpeed, 1), 0.2, 5),
    sound: raw.sound === undefined ? true : Boolean(raw.sound),
    materials: mat,
    texts,
    // the editor's placement edits: a partial prefab document merged over pastaWorldDoc(cfg)
    world: raw.world && typeof raw.world === 'object' && !Array.isArray(raw.world) ? raw.world : null
  };
}

// The kitchen (where everything is on each screen, its shapes and texts) is a prefab document:
// js/pasta-world.js. This file builds the bodies and runs them.


// ── Game ──────────────────────────────────────────────────────────────────────
export function createPastaGame(host, rawConfig, hooks = {}) {
  let engine = hooks.engine === 'new' ? 'new' : 'old';
  // what the bodies are to letters and solid links: a bit of their mask (0 with the old engine: masks as ever)
  const SOLID = engine === 'new' ? 128 : 0;
  let solids = null, things = []; // engine 'new': the scene's bodies (js/scene-solids.js) and what they are
  if (engine === 'new') loadSolids().catch(e => { console.warn('pasta: the bodies did not load, old engine', e); engine = 'old'; });
  const lang = hooks.lang === 'en' ? 'en' : 'es';
  const cfg = normalizePastaConfig(rawConfig || {}, lang);
  const fontFamily = cfg.fontFamily ? (/,|^(monospace|serif|sans-serif)$/.test(cfg.fontFamily) ? cfg.fontFamily : `"${cfg.fontFamily}", Georgia, serif`) : (hooks.fontFamily || "'EB Garamond', Georgia, serif");
  const inkOf = (ink, paper) => `rgb(${rgbArr((!paper && cfg.ink) || ink || '#4a4a4a').join(',')})`; // a colour scheme (paper) wins over the scene's own ink
  let INK_S = inkOf(hooks.ink, hooks.paper);
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d');
  const atlas = createGlyphAtlas(); // letters drawn once, then copied (fillText every frame was the cost)
  let letterFont = '';
  const BOLD = cfg.bold ?? Boolean(hooks.bold); // the panel's own choice, else the scene's text style
  const font = px => `${BOLD ? 'bold ' : ''}${Math.max(4, px).toFixed(1)}px ${fontFamily}`;

  let W = 1, H = 1, VH = 1, DPR = 1, k = 1, F = 15, ox = 0, oy = 0, built = false;
  let alive = true, paused = false, visible = true, raf = 0, last = performance.now(), acc = 0, sleepTicks = 0, tickNo = 0;
  let parX = 0, parY = 0, parTX = 0, parTY = 0;
  // the prefab document (js/pasta-world.js): the stage, the stove (knob) and the hob (burner) so far
  let doc = null, forcedLayout = null, layoutName = 'wide', ents = new Map(), conns = [], burnerHeat = 0, liq = null, liqText = null, cookTime = 12, wMat = null, spMat = null; // materials: captured at build from each entity
  let wallR = 1, world = null, water = null, pot = null, plate = null, extras = { bodies: [], inks: [], dials: [] }, partInks = [], knob = null, faucet = null, burner = null;
  let open = 0, rate = 0, openMax = 0, heat = 0, temp = 0, knobStep = 0, adv = 9, vLetter = 1;
  let waterIdx = 0, lastDrop = null, drip = { n: 0, t: 0, gap: 0.3 }, spill = { '-1': 0, 1: 0 }, spillN = { '-1': 0, 1: 0 }, bubbleIdx = 0, bubbleWords = [], bubbleAcc = 0, rides = [], streamT = 0, steamAcc = 0;
  let surfGlyphs = [], surfS = null, packet = null, strip = null, strands = [], ptr = null, hoverAt = null;
  let dropSeq = 0, pending = [], steam = [], evapAcc = 0, potV = { x: 0, y: 0 }, potA = { x: 0, y: 0 }, contact = 0;
  const P = (x, y) => ({ x: ox + x * k, y: oy + y * k });
  const Pm = (m, x, y) => { const q = matApply(m, x, y); return P(q.x, q.y); }; // a point in an entity's frame → screen
  const waterGlyphs = () => graphemes(liqText.water);

  function measure(text) { g.font = font(F); return graphemes(text).map(ch => ({ ch, w: g.measureText(ch).width })); }
  const fillTo = (text, n) => { const gl = graphemes(text); if (!gl.length) return []; const out = []; for (let i = 0; i < n; i++) out.push(gl[i % gl.length]); return out; };
  // a hand: pulls toward the finger, never with more than cfg.hand × gravity of force (shared by what it
  // holds). It can hold up about that much mass: a packet of spaghetti weighs ~30, the empty pot 200.
  const handF = (n = 1, hand = 1) => cfg.hand * hand * world.gravity / n;

  // ── engine 'new': a solid thing as a body ──
  // `nodes` are the points the ring of particles would have (same places, so the same centre and frame):
  // o.ps follows the body as those particles would, o.g is its pose ({ cx, cy, ang }, as a group's), so
  // what reads the thing (the water, the burner, the drawing, the hit test) reads it as before.
  const wrapAng = a => Math.atan2(Math.sin(a), Math.cos(a));
  // a wall as a collider part: the line A → B, made thick by moving it (dx, dy)
  const slab = (A, B, dx, dy) => solidsModule.hullOf([A, B, { x: B.x + dx, y: B.y + dy }, { x: A.x + dx, y: A.y + dy }]);
  function solidBody(o, nodes, { outline = nodes, collide, mass, friction, fixed = false, ghost = false }) {
    const cx = nodes.reduce((t, q) => t + q.x, 0) / nodes.length, cy = nodes.reduce((t, q) => t + q.y, 0) / nodes.length;
    // (what was placed beyond the screen comes in, as the particles were clamped: a body's walls do not bring it back)
    const copy = P => P.map(q => ({ x: q.x, y: q.y }));
    outline = copy(outline); collide = collide.map(copy);
    let dx = 0, dy = 0;
    if (!fixed) {
      const xs = nodes.map(q => q.x), low = Math.max(...nodes.map(q => q.y)), lo = Math.min(...xs), hi = Math.max(...xs);
      dx = lo < wallR ? wallR - lo : hi > W - wallR ? W - wallR - hi : 0; dy = Math.min(0, H - wallR - low);
      if (dx || dy) for (const q of [nodes, outline, ...collide].flatMap(P => P)) { q.x += dx; q.y += dy; }
    }
    // (the same air drag as the particles had: the world's)
    const s = solids.add({ outline: outline.map(q => ({ x: q.x, y: q.y })), collide, mass, friction, radius: wallR, drag: world.damping, frozen: fixed, data: o.kind });
    if (ghost) s.setGhost(true);
    Object.assign(o, {
      solid: s, fixed, still: 0, from: null, moved: 0, g: { cx, cy, ang: 0, dx, dy }, at0: s.toLocal(cx, cy),
      parts: collide.map(P => P.map(q => s.toLocal(q.x, q.y))), loc: nodes.map(q => s.toLocal(q.x, q.y)),
      ps: nodes.map(q => ({ x: q.x, y: q.y, owner: o, solidOf: o, held: null }))
    });
    o.was = o.ps.map(q => ({ x: q.x, y: q.y }));
    things.push(o);
    return o;
  }
  function placeSolid(o) {
    const s = o.solid, c = s.toPage(o.at0.x, o.at0.y);
    o.g.cx = c.x; o.g.cy = c.y; o.g.ang = wrapAng(s.angle);
    o.loc.forEach((l, i) => { const q = s.toPage(l.x, l.y); o.ps[i].x = q.x; o.ps[i].y = q.y; });
  }
  // is (x, y) within R of what the body collides with?
  function nearSolid(o, x, y, R) {
    if (Math.hypot(x - o.solid.x, y - o.solid.y) > o.solid.R + R + F) return false;
    const l = o.solid.toLocal(x, y);
    return o.parts.some(P => inside(P, l.x, l.y) || P.some((a, i) => segDist(l.x, l.y, a, P[(i + 1) % P.length]) < R));
  }
  // A thing that has gone nowhere for half a second is frozen (it costs nothing and the world can rest); one
  // that slides or tips, however slowly, is not. (Under 0.3 px in that time counts as nowhere: a body standing
  // on a floor can creep about 0.003 px a tick.) A hand on any of them lets them all go (a frozen thing resting
  // on the one in the hand would pin it); so does a thing moving against it, a letter in the hand on it, or, for
  // a light thing, a letter landing on it (loose letters cannot shift the pot).
  function wakeThings() {
    const hand = Boolean(ptr?.p?.solidOf);
    for (const o of things) {
      if (!o.solid.frozen || o.fixed) continue;
      const s = o.solid;
      const by = hand || things.some(b => b !== o && !b.solid.frozen && b.moved > 0.04 && Math.hypot(b.solid.x - s.x, b.solid.y - s.y) < b.solid.R + s.R + F)
        || world.particles.some(q => {
          if (!(q.mask & SOLID) || (!q.held && (s.mass > 40 || Math.hypot(q.x - q.px, q.y - q.py) * world.substeps < 0.6))) return false;
          return nearSolid(o, q.x, q.y, q.r + wallR + 2);
        });
      if (by) { s.thaw(); o.still = 0; o.from = null; }
    }
  }
  // Letters squeezed between a body and the counter can tremble for ever and never pass for still tick by
  // tick: when for a whole second nothing has gone anywhere and nothing is at work, the kitchen rests.
  let calm = null, calmT = 0;
  function settleKitchen() {
    if (++calmT < TICK) return;
    calmT = 0;
    const ps = world.particles, was = calm;
    calm = [...ps.flatMap(p => [p.x, p.y]), ...things.flatMap(o => [o.solid.x, o.solid.y, o.solid.angle * o.solid.R])];
    if (!was || was.length !== calm.length || ptr?.p || ptr?.offs || rate > 0.03 || rides.length || pending.length || drip.n > 0 || boil() > 0 || ps.some(p => p.held || p.pin && p.w > 0)) return;
    if (calm.some((v, i) => Math.abs(v - was[i]) > 0.6)) return;
    for (const o of things) { o.solid.freeze(); o.moved = 0; }
    solids.settle();
  }
  function stepWorld() {
    if (!solids) { world.step(); return; }
    const held = ptr?.p?.solidOf;
    if (held && !held.fixed && ptr.p.held) solids.pull(held.solid, ptr.local, ptr.p.held.x, ptr.p.held.y, ptr.p.held.f, { straight: true });
    if (boil() > 0) solids.wake(); // boiling water pushes the letters in it about: they go on
    wakeThings();
    solids.tick();
    for (const o of things) {
      if (o.solid.frozen) { o.moved = 0; continue; }
      placeSolid(o);
      let d = 0; o.ps.forEach((q, i) => { d = Math.max(d, Math.abs(q.x - o.was[i].x) + Math.abs(q.y - o.was[i].y)); o.was[i].x = q.x; o.was[i].y = q.y; });
      o.moved = d;
      const strayed = !o.from || held || o.ps.some((q, i) => Math.abs(q.x - o.from[i].x) + Math.abs(q.y - o.from[i].y) > 0.3);
      if (strayed) { o.from = o.ps.map(q => ({ x: q.x, y: q.y })); o.still = 0; }
      else if (++o.still >= 60) { o.solid.freeze(); o.moved = 0; }
    }
    if (!solids.asleep()) settleKitchen();
  }

  // ── The pot: a heavy rigid body; its walls are solid both ways. Its shape (and the water) live
  // in its own frame: pot.left(y), pot.right(y), pot.bottom(x), pot.top are local. ──
  function buildPot() {
    const e = ents.get('hob/pot'), shape = shapeStroke(e, 'points', 'pot-shape', 6).points;
    const pts = shape.map(([x, y]) => { const q = matApply(e.m, x, y); return P(q.x, q.y); }), M = e.material, nodes = [], corner = [];
    const o = { kind: 'pot', mat: M };
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i], B = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) / (F * 2)));
      corner.push(nodes.length);
      for (let j = 0; j < n; j++) nodes.push({ x: lerp(A.x, B.x, j / n), y: lerp(A.y, B.y, j / n) });
    }
    corner.push(nodes.length); nodes.push(pts[pts.length - 1]);
    const frame = () => { // the six corners and the walls, in the pot's frame (o.g)
      const c = corner.map(i => world.toLocal(o.g, nodes[i].x, nodes[i].y));
      const xAt = (a, b, y) => lerp(a.x, b.x, clamp((y - a.y) / Math.max(1e-6, b.y - a.y)));
      Object.assign(o, {
        corner, c,
        top: Math.min(c[1].y, c[4].y),
        left: y => xAt(c[1], c[2], y), right: y => xAt(c[4], c[3], y),
        bottom: x => lerp(c[2].y, c[3].y, clamp((x - c[2].x) / Math.max(1e-6, c[3].x - c[2].x)))
      });
      o.depth = (c[2].y + c[3].y) / 2 - o.top;
      pot = o;
    };
    if (solids) {
      // the side walls are thick outward and the bottom thinly inward, so it stands where it is drawn: a
      // body's wall is not crossed back as a solid link is, so a letter must not get past its middle in one step
      const C = corner.map(i => nodes[i]), t = F * 0.6, tb = Math.max(1, wallR);
      const dx = C[3].x - C[2].x, dy = C[3].y - C[2].y, L = Math.hypot(dx, dy) || 1, ex = dx / L * t * 0.5, ey = dy / L * t * 0.5;
      solidBody(o, nodes, {
        mass: M.mass, friction: M.friction,
        collide: [slab(C[0], C[1], 0, tb), slab(C[1], C[2], -t, 0), slab({ x: C[2].x - ex, y: C[2].y - ey }, { x: C[3].x + ex, y: C[3].y + ey }, 0, -tb), slab(C[3], C[4], t, 0), slab(C[4], C[5], 0, tb)]
      });
      frame();
      return;
    }
    const ps = nodes.map(q => world.add(q.x, q.y, { r: wallR, mass: M.mass / nodes.length, friction: M.friction, cat: 0, mask: STATIC | HARD | SHELL, owner: o, hold: 0.95 }));
    for (let i = 0; i < ps.length - 1; i++) world.link(ps[i], ps[i + 1], { k: 1, edge: { cat: HARD, r: wallR, owner: o } });
    const grp = world.group(ps, { k: 1 });
    const c = corner.map(i => ({ x: grp.r0[i][0], y: grp.r0[i][1] })); // the six corners, local
    const xAt = (a, b, y) => lerp(a.x, b.x, clamp((y - a.y) / Math.max(1e-6, b.y - a.y)));
    Object.assign(o, {
      ps, g: grp, corner, c,
      top: Math.min(c[1].y, c[4].y),
      left: y => xAt(c[1], c[2], y), right: y => xAt(c[4], c[3], y),
      bottom: x => lerp(c[2].y, c[3].y, clamp((x - c[2].x) / Math.max(1e-6, c[3].x - c[2].x)))
    });
    o.depth = (c[2].y + c[3].y) / 2 - o.top;
    pot = o;
  }
  const toL = (x, y) => world.toLocal(pot.g, x, y);
  const toW = (x, y) => world.toWorld(pot.g, x, y);
  const inPotL = l => l.y > pot.top && l.y < pot.bottom(l.x) && l.x > pot.left(l.y) && l.x < pot.right(l.y);
  let waterVol = 0;
  const wet = (x, y) => { if (!water || waterVol <= 1) return false; const l = toL(x, y); return inPotL(l) && l.y > water.surfaceY(l.x); };
  // temp: 0 = cold from the tap, 1 = the boiling point; hotter than that it boils harder (up to 1 + boilOver)
  const boil = () => (water && water.level() > pot.depth * 0.08 ? clamp((temp - 1) / (liq.boilOver * 0.7)) : 0);
  const boiling = () => water && water.level() > pot.depth * 0.08 && temp >= 1;

  // ── The plate: a light rigid dish; things rest on its flat top ──
  // (engine 'new': one body, the flat top down to the two feet)
  function buildPlate(e) {
    const [ex, ey, erx, ery] = shapeStroke(e, 'ellipse', 'plate-shape').ellipse;
    const sx = e.m[1] === 0 ? Math.abs(e.m[0]) : Math.hypot(e.m[0], e.m[1]), sy = e.m[2] === 0 ? Math.abs(e.m[3]) : Math.hypot(e.m[2], e.m[3]);
    const c = Pm(e.m, ex, ey), RX = erx * sx * k, RY = ery * sy * k, M = e.material, o = { kind: 'plate', RX, RY, mat: M };
    const pts = [], nd = Math.max(2, Math.ceil(RX * 1.8 / (F * 2)));
    for (let j = 0; j <= nd; j++) pts.push({ x: c.x + lerp(-0.9, 0.9, j / nd) * RX, y: c.y + 0.15 * RY });
    const feet = [{ x: c.x - 0.55 * RX, y: c.y + RY - wallR }, { x: c.x + 0.55 * RX, y: c.y + RY - wallR }, { x: c.x - RX, y: c.y }, { x: c.x + RX, y: c.y }];
    const all = [...pts, ...feet], n = all.length;
    if (solids) {
      const dish = [pts[0], pts[nd], feet[1], feet[0]];
      const tip = (A, B) => slab(A, B, 0, Math.max(1, wallR));
      solidBody(o, all, { outline: dish, collide: [dish, tip(pts[0], feet[2]), tip(pts[nd], feet[3])], mass: M.mass, friction: M.friction });
      o.c = world.toLocal(o.g, c.x + o.g.dx, c.y + o.g.dy);
      return o;
    }
    const ps = all.map(q => world.add(q.x, q.y, { r: wallR, mass: M.mass / n, friction: M.friction, cat: 0, mask: STATIC | HARD | SHELL, owner: o, hold: 0.95 }));
    for (let j = 0; j < nd; j++) world.link(ps[j], ps[j + 1], { k: 1, edge: { cat: HARD, r: wallR, owner: o } });
    o.ps = ps; o.g = world.group(ps, { k: 1 });
    o.c = world.toLocal(o.g, c.x, c.y);
    return o;
  }
  const dishCentre = d => world.toWorld(d.g, d.c.x, d.c.y);
  // The stroke a body's physics is built from (its rigidShell's, else the first), with the built-in shape as
  // a fallback when the editor erased it; every other stroke of its drawing is extra ink (see addInk)
  // (the pot and its water need its six corners: rim, wall, base, base, wall, rim)
  function shapeStroke(e, kind, fallback, nPoints = 0) {
    const strokes = strokesOf(e), i = e.components.rigidShell?.stroke ?? 0, st = strokes[i];
    if (st?.[kind] && (!nPoints || st[kind].length === nPoints)) return { ...st, index: i };
    return { ...doc.assets[fallback].content.strokes[0], index: -1 };
  }
  // extra strokes drawn on a part: they ride its body (grp) if it has one, else stay where the entity is
  function addInk(e, used, grp = null) {
    const list = [];
    strokesOf(e).forEach((st, i) => {
      if (i === used) return;
      const loc = q => (grp ? world.toLocal(grp, q.x + (grp.dx || 0), q.y + (grp.dy || 0)) : q); // (dx, dy: a body moved in from beyond the screen)
      if (st.ellipse) { const [cx, cy, rx, ry] = st.ellipse, q = matScale(e.m); list.push({ ellipse: true, c: loc(Pm(e.m, cx, cy)), rx: Math.abs(rx * q.sx * k), ry: Math.abs(ry * q.sy * k), ang: q.ang - (grp ? grp.ang : 0) }); }
      else if (Array.isArray(st.points) && st.points.length > 1) list.push({ pts: st.points.map(p => loc(Array.isArray(p) ? Pm(e.m, p[0], p[1]) : Pm(e.m, p.x, p.y))), closed: !!st.closed });
    });
    if (list.length) partInks.push({ grp, list });
  }
  function drawPartInks() {
    for (const { grp, list } of partInks) for (const it of list) {
      const W = q => (grp ? world.toWorld(grp, q.x, q.y) : q);
      if (it.ellipse) { const c = W(it.c); g.beginPath(); g.ellipse(c.x, c.y, it.rx, it.ry, it.ang + (grp ? grp.ang : 0), 0, Math.PI * 2); g.stroke(); }
      else poly(it.pts.map(W), it.closed);
    }
  }
  const plateCentre = () => dishCentre(plate);

  // ── Objects the editor placed from the library (cfg.world): everything the kitchen doesn't build itself.
  // A copy of the plate is a real plate; any other drawn shape with a rigidShell and a material is a rigid
  // body you can grab; a drawing alone is ink; a dial (a copy of the knob) shows its ring. Built after the
  // kitchen, so with nothing placed the world is exactly the same. ──
  const OWN = new Set(['hob/pot', 'hob/water', 'hob/burner', 'faucet/tap', 'stove/knob', 'plate/dish', 'packet/film', 'packet/strip', 'packet/spaghetti']);
  const strokesOf = e => { const a = e.components.drawing && doc.assets?.[e.components.drawing.asset]; return a?.kind === 'drawing' && Array.isArray(a.content?.strokes) ? a.content.strokes : []; };
  const matScale = m => ({ sx: m[1] === 0 ? Math.abs(m[0]) : Math.hypot(m[0], m[1]), sy: m[2] === 0 ? Math.abs(m[3]) : Math.hypot(m[2], m[3]), ang: Math.atan2(m[1], m[0]) });
  // anchors: points (the body's own frame) that joints hold; each is a particle of the body that collides with nothing
  // loose: held by no joint and in no collision set (engine 'new' makes a body only of those)
  function buildShell(e, points, closed, anchors = [], owner = null, loose = false) {
    const pts = points.map(q => (Array.isArray(q) ? Pm(e.m, q[0], q[1]) : Pm(e.m, q.x, q.y))), M = e.material || {}, o = { kind: 'shell', mat: M, closed }, nodes = [];
    const fixed = e.components.rigidShell?.fixed === true, solid = e.components.rigidShell?.solid !== 'none'; // 'none': passes through every other body (it still rests on floors and the screen's edges)
    // its physics: its own points, long sides split every two letters (an edge searches its bounding box for
    // particles, so long edges cost a lot); past 40 nodes (the draw editor's drawings have up to hundreds of points) the
    // outline is resampled evenly to 40 instead. The drawing keeps every point and rides the body.
    const path = closed ? [...pts, pts[0]] : pts.slice();
    for (let i = 0; i < path.length - 1; i++) { const A = path[i], B = path[i + 1], n = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) / (F * 2))); for (let j = 0; j < n; j++) nodes.push({ x: lerp(A.x, B.x, j / n), y: lerp(A.y, B.y, j / n) }); }
    if (!closed) nodes.push(path[path.length - 1]);
    if (nodes.length > 40) {
      nodes.length = 0;
      const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
      const total = cum[cum.length - 1], count = 40, steps = closed ? count : count - 1;
      for (let j = 0, seg = 0; j < count; j++) {
        const d = total * j / steps; while (seg < path.length - 2 && cum[seg + 1] < d) seg++;
        const A = path[seg], B = path[seg + 1], f = (d - cum[seg]) / Math.max(1e-9, cum[seg + 1] - cum[seg]);
        nodes.push({ x: lerp(A.x, B.x, clamp(f)), y: lerp(A.y, B.y, clamp(f)) });
      }
    }
    if (nodes.length < 2) return null;
    if (solids && loose && solid) {
      // each side is a wall of its own, so it stays as hollow as the ring of particles was; a closed
      // shape's walls are thick inward (its outside stays where it is drawn)
      let turn = 0; const ring = closed ? [...nodes, nodes[0]] : nodes;
      for (let i = 0; i < ring.length - 1; i++) turn += ring[i].x * ring[i + 1].y - ring[i + 1].x * ring[i].y;
      const t = F * 0.4, collide = [];
      for (let i = 0; i < ring.length - 1; i++) {
        const A = ring[i], B = ring[i + 1], L = Math.hypot(B.x - A.x, B.y - A.y); if (L < 1e-3) continue;
        const nx = -(B.y - A.y) / L, ny = (B.x - A.x) / L;
        if (closed) collide.push(slab(A, B, nx * t * Math.sign(turn || 1), ny * t * Math.sign(turn || 1)));
        else collide.push(slab({ x: A.x - nx, y: A.y - ny }, { x: B.x - nx, y: B.y - ny }, nx * 2, ny * 2));
      }
      if (collide.length) {
        solidBody(o, nodes, { collide, mass: M.mass ?? 8, friction: M.friction ?? 0.4, fixed });
        o.outline = pts.map(q => world.toLocal(o.g, q.x + o.g.dx, q.y + o.g.dy));
        return o;
      }
    }
    const mass = fixed ? 0 : (M.mass ?? 8) / (nodes.length + anchors.length); // fixed: it never moves (mass 0 = static)
    // (parts held together by joints share one owner: they don't collide with each other, as in the draw editor's scenes)
    const own = owner || o;
    const ps = nodes.map(q => world.add(q.x, q.y, { r: wallR, mass, friction: M.friction ?? 0.4, cat: 0, mask: solid ? STATIC | HARD | SHELL | SOLID : STATIC, owner: own, hold: 0.95 }));
    const edge = solid ? { cat: HARD | SOLID, r: wallR, owner: own } : undefined;
    for (let i = 0; i < ps.length - 1; i++) world.link(ps[i], ps[i + 1], { k: 1, edge });
    if (closed) world.link(ps[ps.length - 1], ps[0], { k: 1, edge });
    o.anchors = anchors.map(a => { const q = Pm(e.m, a.x, a.y); return world.add(q.x, q.y, { r: 0.5, mass, cat: 0, mask: 0, owner: own, hold: 0.95 }); });
    o.ps = ps; o.g = world.group([...ps, ...o.anchors], { k: 1 });
    o.outline = pts.map(q => world.toLocal(o.g, q.x, q.y));
    return o;
  }
  // Joints (imported from the draw editor's scenes): a pinJoint holds two bodies together at a point (or one body to the
  // world: a static point); a bend keeps their angle within its range (w.angleLimit), with its softness.
  const jointK = soft => clamp(1 - (Number.isFinite(soft) ? soft : 0), 0.02, 1);
  function buildExtras(entities) {
    extras = { bodies: [], inks: [], dials: [], joints: 0 };
    const pathIn = (e, id) => (e.scenePath ? e.scenePath + '/' + id : id);
    const anchorsOf = new Map(), joints = [], bends = [], sets = [];
    for (const e of entities) {
      if (OWN.has(e.path)) continue;
      if (e.components.pinJoint) { const j = e.components.pinJoint, parts = (j.parts || []).map(pt => ({ ...pt, path: pt.body ? pathIn(e, pt.body) : null })); joints.push({ e, j, parts }); for (const pt of parts) if (pt.path) { if (!anchorsOf.has(pt.path)) anchorsOf.set(pt.path, []); pt.ai = anchorsOf.get(pt.path).push(pt.at || { x: 0, y: 0 }) - 1; } }
      if (e.components.bend) bends.push({ e, b: e.components.bend });
      if (Array.isArray(e.components.collisionGroup?.members)) sets.push(e.components.collisionGroup.members.map(id => pathIn(e, id)));
    }
    // Which parts don't collide (the draw editor's model): the members of a collision set (his "Set": objects that pass
    // through each other), and two parts pinned directly together (our outlines are thick, so pinned parts
    // overlap at their pin). With letter-world's owner.ignore each body keeps its own owner and those pairs
    // ignore each other; an older letter-world falls back to one shared owner per joined chain.
    const exact = world.ignoreOwners === true;
    const up = new Map(), find = x => { while (up.has(x) && up.get(x) !== x) x = up.get(x); return x; };
    const unite = ps => { for (const q of ps) if (!up.has(q)) up.set(q, q); for (let i = 1; i < ps.length; i++) up.set(find(ps[i]), find(ps[0])); };
    for (const { parts } of joints) unite(parts.filter(pt => pt.path).map(pt => pt.path));
    for (const members of sets) unite(members);
    const setOwner = new Map(), ownerFor = path => { if (exact || !up.has(path)) return null; const r0 = find(path); if (!setOwner.has(r0)) setOwner.set(r0, { kind: 'jointed' }); return setOwner.get(r0); };
    const byPath = new Map();
    for (const e of entities) {
      if (OWN.has(e.path) || e.components.pinJoint || e.components.bend || e.components.collisionGroup) continue;
      const c = e.components, strokes = strokesOf(e);
      if (c.rigidShell) {
        const st = strokes[c.rigidShell.stroke ?? 0];
        if (st?.ellipse) { const b = buildPlate(e); b.e = e; b.used = c.rigidShell.stroke ?? 0; extras.bodies.push(b); continue; }
        const pts = Array.isArray(c.rigidShell.points) && c.rigidShell.points.length > 1 ? c.rigidShell.points : st?.points;
        if (pts?.length > 1) { const b = buildShell(e, pts, !!st?.closed, anchorsOf.get(e.path) || [], ownerFor(e.path), !anchorsOf.has(e.path) && !up.has(e.path)); if (b) { byPath.set(e.path, b); b.e = e; b.used = Array.isArray(c.rigidShell.points) && c.rigidShell.points.length > 1 ? -1 : (c.rigidShell.stroke ?? 0); extras.bodies.push(b); continue; } }
      }
      if (strokes.length) extras.inks.push({ m: e.m, strokes });
      if (c.control?.kind === 'dial') {
        const at = Pm(e.m, 0, 0), texts = e.texts[c.control.texts]?.length ? e.texts[c.control.texts] : cfg.knobTexts, t0 = texts[0] || '·';
        const R = Math.max((c.control.r ?? 38) * matScale(e.m).sx * k, F * 1.6, Math.max(1, ...texts.map(t => graphemes(t).length)) * adv * 1.05 / (2 * Math.PI));
        const n = Math.floor(2 * Math.PI * R / (adv * 1.02)), gl = graphemes(t0);
        extras.dials.push({ x: at.x, y: at.y, R, ring: fillTo(t0, gl.length * Math.max(1, Math.floor(n / Math.max(1, gl.length)))) });
      }
    }
    if (exact) {
      const ignore = (a, b) => { if (!a || !b || a === b) return; (a.ignore ||= new Set()).add(b); };
      for (const members of sets) { const bs = members.map(p => byPath.get(p)).filter(Boolean); for (const a of bs) for (const b of bs) ignore(a, b); }
      for (const { parts } of joints) if (parts[0]?.path && parts[1]?.path) ignore(byPath.get(parts[0].path), byPath.get(parts[1].path));
    }
    if (joints.length) wireJoints(joints, bends, byPath, pathIn);
  }
  function wireJoints(joints, bends, byPath, pathIn) {
    const pinOf = new Map();
    for (const { e, j, parts } of joints) {
      const ends = parts.map(pt => (pt.path ? byPath.get(pt.path)?.anchors[pt.ai] : null));
      const k = jointK(j.softness);
      if (ends[0] && ends[1]) { world.link(ends[0], ends[1], { k, rest: 0, tag: 'joint' }); pinOf.set(e.path, { A: byPath.get(parts[0].path), B: byPath.get(parts[1].path), pa: ends[0], pb: ends[1], parts }); extras.joints++; }
      else {
        const i = ends[0] ? 0 : ends[1] ? 1 : -1; if (i < 0) continue;
        const w = parts[1 - i], q = Pm(e.m, w.at?.x ?? 0, w.at?.y ?? 0), fixedPt = world.add(q.x, q.y, { r: 0.5, mass: 0, cat: 0, mask: 0 });
        world.link(fixedPt, ends[i], { k, rest: 0, tag: 'joint' }); extras.joints++;
      }
    }
    // a bend: b's turn against a held within [min, max]. The draw editor's joint angle is θ = (rotB + partB.angle) −
    // (rotA + partA.angle) in the bend's own a → b order (a bend on the pin's own entity uses the pin's order);
    // the limit is measured from how they stand when built, so its range is shifted by θ at build (degrees →
    // radians, wrapped to ±180°)
    const wrap = d => ((d % 360) + 540) % 360 - 180;
    for (const { e, b } of bends) {
      if (!b.limit) continue;
      const jt = pinOf.get(b.joint ? pathIn(e, b.joint) : e.path); if (!jt) continue;
      const flip = b.a && b.b && jt.parts[0].path === pathIn(e, b.b) && jt.parts[1].path === pathIn(e, b.a);
      const i0 = flip ? 1 : 0, i1 = 1 - i0, bodyA = i0 ? jt.B : jt.A, bodyB = i0 ? jt.A : jt.B, pA = i0 ? jt.pb : jt.pa, pB = i0 ? jt.pa : jt.pb;
      const rot = body => body.e.components.transform?.rotation ?? 0;
      const th0 = (rot(bodyB) + (jt.parts[i1].angle ?? 0)) - (rot(bodyA) + (jt.parts[i0].angle ?? 0));
      // (of the ranges a turn apart, the one holding the build pose, else the nearest: no jump when it starts)
      const range = Math.max(0, (b.max ?? 0) - (b.min ?? 0)), l0 = wrap((b.min ?? 0) - th0), off = c => (c > 0 ? c : c + range < 0 ? -(c + range) : 0);
      const lo = [l0 - 360, l0, l0 + 360].reduce((m, c) => (off(c) < off(m) ? c : m), l0), hi = lo + range;
      world.angleLimit(bodyA.g, bodyB.g, pA, pB, { min: lo * Math.PI / 180, max: hi * Math.PI / 180, softness: b.softness ?? 0 });
      extras.bends = (extras.bends || 0) + 1;
    }
  }
  function drawExtras() {
    for (const b of extras.bodies) {
      if (b.kind === 'plate') { const c = dishCentre(b); g.beginPath(); g.ellipse(c.x, c.y, b.RX, b.RY, b.g.ang, 0, Math.PI * 2); g.stroke(); }
      else poly(b.outline.map(q => world.toWorld(b.g, q.x, q.y)), b.closed);
    }
    for (const d of extras.inks) for (const st of d.strokes) {
      if (st.ellipse) { const [cx, cy, rx, ry] = st.ellipse, c = Pm(d.m, cx, cy), q = matScale(d.m); g.beginPath(); g.ellipse(c.x, c.y, Math.abs(rx * q.sx * k), Math.abs(ry * q.sy * k), q.ang, 0, Math.PI * 2); g.stroke(); }
      else if (Array.isArray(st.points) && st.points.length > 1) poly(st.points.map(p => (Array.isArray(p) ? Pm(d.m, p[0], p[1]) : Pm(d.m, p.x, p.y))), !!st.closed);
    }
  }
  function drawDials() {
    for (const d of extras.dials) { const m = d.ring.length; for (let i = 0; i < m; i++) { const a = i / m * Math.PI * 2 - Math.PI / 2; letter(d.ring[i], d.x + Math.cos(a) * d.R, d.y + Math.sin(a) * d.R, a + Math.PI / 2); } }
  }

  // ── Build everything ──
  function build() {
    ptr = null; open = 0; openMax = 0; heat = 0; temp = 0; knobStep = 0; lastDrop = null; drip = { n: 0, t: 0, gap: 0.3 }; spill = { '-1': 0, 1: 0 }; bubbleAcc = 0; rides = []; streamT = 0; steamAcc = 0;
    tickNo = 0; dropSeq = 0; ghosts.clear(); pending = []; steam = []; evapAcc = 0; potV = { x: 0, y: 0 }; potA = { x: 0, y: 0 }; contact = 1;
    adv = measure('o')[0]?.w || F * 0.6;
    const phone = W < 760 || matchMedia?.('(pointer: coarse)')?.matches;
    world = createLetterWorld({ gravity: 0.15 * cfg.gravity * k, damping: 0.97, substeps: phone ? 6 : 8, maxSpeed: F * 3, bounds: { x0: 0, x1: W, y1: H } });
    wallR = cfg.lineWidth * k / 2 + 0.5;
    // (220 px a metre with the drawing 1 px a sketch unit: 9.81 m/s² is then this world's fall)
    solids = engine === 'new' ? solidsModule.createSceneSolids(world, { pxPerMetre: 0.15 * k * TICK * TICK / 9.81, dt: 1 / TICK, bodyCat: SOLID }) : null; things = []; calm = null; calmT = 0;
    const r = resolveWorld(doc, { layout: layoutName, lang }); ents = new Map(r.entities.map(e => [e.path, e])); conns = r.connections; if (r.errors.length) console.warn('pasta world:', r.errors);
    // the counters: floors across the whole screen (the upright phone has three)
    for (const e of r.entities) if (e.components.floor) world.floor(Pm(e.m, 0, 0).y);
    // the burner: a zone on the stove (sketch units), heating whatever pot stands in it
    { const e = ents.get('hob/burner'), z = e.components.heater.zone, a = matApply(e.m, z[0], z[2]), b = matApply(e.m, z[1], z[2]), A = P(a.x, a.y), B = P(b.x, b.y);
      burner = { x0: Math.min(A.x, B.x), x1: Math.max(A.x, B.x), y: Math.max(A.y, B.y) }; burnerHeat = 0; }
    buildPot();
    plate = buildPlate(ents.get('plate/dish'));
    { const e = ents.get('stove/knob'), ctl = e.components.control, at = matApply(e.m, 0, 0), c = P(at.x, at.y), r = ctl.r ?? 38;
      const texts = e.texts[ctl.texts] && e.texts[ctl.texts].length ? e.texts[ctl.texts] : cfg.knobTexts, longest = Math.max(1, ...texts.map(t => graphemes(t).length));
      knob = { x: c.x, y: c.y, R: Math.max(r * k, F * 1.6, longest * adv * 1.05 / (2 * Math.PI)), ang: 0, clicks: ctl.clicks ?? cfg.knobClicks, mat: e.material };
      const n = Math.floor(2 * Math.PI * knob.R / (adv * 1.02));
      knob.steps = texts.map(t => { const gl = graphemes(t); return fillTo(t, gl.length * Math.max(1, Math.floor(n / Math.max(1, gl.length)))); }); }
    // the faucet: a lever (its handle squeezes as it opens) and the spout the water comes from
    { const e = ents.get('faucet/tap'), ctl = e.components.control, src = e.components.source, d = shapeStroke(e, 'points', 'faucet-shape').points;
      faucet = { mat: e.material, m: e.m, shape: d, squeeze: new Set(ctl.squeeze.points), by: ctl.squeeze.by, src, hub: Pm(e.m, ctl.hub.x, ctl.hub.y), spout: Pm(e.m, src.at.x, src.at.y), hw: ctl.w * k, hh: ctl.h * k }; rate = 0; }
    // the water, in the pot's frame
    const we = ents.get('hob/water'), midY = pot.top + pot.depth * 0.5, Mw = we.material; wMat = Mw;
    liq = we.components.liquid; liqText = we.texts;
    water = createTextWater({ x0: pot.left(midY), x1: pot.right(midY), cols: liq.cols, spread: liq.spread, bottomAt: pot.bottom, rimY: pot.top, bubbleGrow: liq.bubbleGrow, bubblePop: liq.bubblePop, flow: Mw.flow, damping: Mw.slosh, viscosity: Mw.viscosity, bedFriction: Mw.drag * k, substeps: 2 });
    vLetter = liq.fullAt * pot.depth * (water.dx * water.N) / liq.fillLetters;
    { const width = water.dx * water.N - F; let gl = measure(liqText.surface), tot = gl.reduce((a, o) => a + o.w, 0); while (tot > width && gl.length > 1) tot -= gl.pop().w; surfGlyphs = gl; }
    bubbleWords = liqText.bubbles.split(/\s+/).filter(Boolean); if (!bubbleWords.length) bubbleWords = ['o'];
    buildPacket();
    buildExtras(r.entities);
    partInks = [];
    { const pe = ents.get('hob/pot'), de = ents.get('plate/dish'), fe = ents.get('faucet/tap');
      addInk(pe, shapeStroke(pe, 'points', 'pot-shape', 6).index, pot.g); addInk(de, shapeStroke(de, 'ellipse', 'plate-shape').index, plate.g); addInk(fe, shapeStroke(fe, 'points', 'faucet-shape').index); }
    for (const b of extras.bodies) if (b.e) addInk(b.e, b.used, b.g);
    world.medium = medium;
    // every stitch that goes is a tick; the last one, a rip
    world.onBreak = null;
    // settle before it shows (nothing tears while it settles)
    for (let i = 0; i < 220; i++) stepWorld();
    potV = { x: 0, y: 0 }; potA = { x: 0, y: 0 }; potPrev = { x: pot.g.cx, y: pot.g.cy }; pot.ang0 = pot.g.ang;
    surfS = null; built = true;
  }
  let potPrev = { x: 0, y: 0 };

  // ── The packet: a plastic film (a mesh of triangles), solid along its top, bottom and ends.
  // The easy-rip strip runs across it; every letter of the strip is stitched to both halves. ──
  function buildPacket() {
    const fe = ents.get('packet/film'), se = ents.get('packet/strip'), pe = ents.get('packet/spaghetti'), film0 = fe.components.softFilm;
    const rawT = pe.texts[pe.components.strand.text], cookedT = pe.texts[pe.components.cookable.to]; cookTime = pe.components.cookable.time; spMat = pe.material;
    const pairs = rawT.map((r, i) => [r, cookedT[i % Math.max(1, cookedT.length)] || r]);
    const meas = pairs.map(([r, c]) => {
      const a = graphemes(r), b = graphemes(c), n = Math.max(a.length, b.length);
      while (a.length < n) a.push(' '); while (b.length < n) b.push(' ');
      g.font = font(F);
      const w = a.map((ch, i) => Math.max(g.measureText(ch).width, g.measureText(b[i]).width, F * 0.3));
      const rest = []; for (let i = 0; i < n - 1; i++) rest.push((w[i] + w[i + 1]) / 2 * 0.95);
      return { raw: a, cooked: b, rest, len: rest.reduce((x, y) => x + y, 0) };
    });
    const S = Math.max(1, meas.length), maxLen = Math.max(F * 4, ...meas.map(m => m.len));
    // the film's box: length × height (sketch units, × the instance's scale), its anchor on the bottom edge (left end or centre)
    const fsx = fe.m[1] === 0 ? Math.abs(fe.m[0]) : Math.hypot(fe.m[0], fe.m[1]), fsy = fe.m[2] === 0 ? Math.abs(fe.m[3]) : Math.hypot(fe.m[2], fe.m[3]);
    const pl = film0.length * fsx, ph = film0.height * fsy, M = fe.material, M2 = se.material;
    let sgl = measure(se.texts[se.components.tearSeam.text]); const sadv = Math.max(F * 0.5, sgl.reduce((a, o) => a + o.w, 0) / Math.max(1, sgl.length));
    const rowStep = sadv * 1.05, R = Math.max(4, Math.round(Math.max(ph * k, S * F + 0.4 * F) / rowStep)), PH = R * rowStep;
    const ripU = Math.max(pl * k * 0.105, F * 2.2), gap = F * 0.9, u0 = F * 0.5;
    const PL = Math.max(pl * k, u0 + maxLen + F * 1.4), z = Math.min(PL * 0.07, PH * 0.3);
    // packet[0] is its left end (or its centre with 'centre'); always fully on screen, zigzags included
    const base = Pm(fe.m, 0, 0), x0 = clamp(film0.anchor === 'centre' ? base.x - PL / 2 : base.x, F * 0.5 + z, W - F * 0.5 - PL - z), y0 = base.y - PH - F * 0.35;
    const at = (u, v) => ({ x: x0 + u, y: y0 + v });
    const pk = { kind: 'packet', mat: M, PL, PH, R, z, ripU, gap, seams: [], links: [], window: null };
    const node = (u, v, j) => { const q = at(u, v); const p = world.add(q.x, q.y, { r: F * 0.1, mass: M.mass, gravity: M.weight, friction: M.friction, cat: BODY, mask: STATIC | HARD | SOLID, owner: pk, idx: j, hold: 0.8, data: { buoy: M.buoyancy } }); return p; };
    const colsAt = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, j) => lerp(a, b, j / n)); };
    const mk = us => us.map((u, j) => ({ u, nodes: Array.from({ length: R + 1 }, (_, r) => node(u, r * rowStep, j)) }));
    const left = mk(colsAt(0, ripU - gap / 2, F * 1.6)), right = mk(colsAt(ripU + gap / 2, PL, F * 1.8));
    pk.left = left; pk.right = right; pk.film = [...left, ...right].flatMap(c => c.nodes);
    const edge = { cat: SHELL | SOLID, r: F * 0.06, owner: pk };
    const lk = (a, b, o = {}) => { const l = world.link(a, b, { k: M.stiffness, ...o }); pk.links.push(l); return l; };
    const film = (cols, zigAt) => {
      for (let j = 0; j < cols.length; j++) for (let r = 0; r <= R; r++) {
        const a = cols[j].nodes[r];
        if (r < R) lk(a, cols[j].nodes[r + 1], j === zigAt ? { edge, tag: 'zig' } : {});
        if (r < R - 1) lk(a, cols[j].nodes[r + 2], { k: M.bend });
        if (j < cols.length - 1) {
          lk(a, cols[j + 1].nodes[r], r === 0 || r === R ? { edge, tag: 'outline' } : {});
          if (r < R) { const b = cols[j + 1].nodes[r], c = cols[j].nodes[r + 1], d = cols[j + 1].nodes[r + 1]; world.tri(a, b, d, { k: 0.6 }); world.tri(a, d, c, { k: 0.6 }); }
        }
        if (j < cols.length - 2) lk(a, cols[j + 2].nodes[r], { k: M.bend });
      }
    };
    film(left, 0); film(right, right.length - 1);
    // the window: the two columns nearest a quarter in from each end of the closed part
    const near = f => right.reduce((b, c) => (Math.abs(c.u - PL * f) < Math.abs(b.u - PL * f) ? c : b), right[1]);
    pk.window = [near(0.3), near(0.75)];
    // the strip: one letter per row of the film, plus a tab sticking out above
    const tabN = Math.max(3, sgl.length - (R + 1)), n = R + 1 + tabN; // the packet sits on its bottom: the rest is the tab
    const gl = sgl.slice(0, n); while (gl.length < n) gl.push({ ch: ' ', w: sadv });
    const st = { kind: 'strip', mat: M2, glyphs: gl, nodes: [] };
    gl.forEach((o, i) => { const q = at(ripU, (i - tabN) * rowStep); const p = world.add(q.x, q.y, { r: F * 0.1, mass: M2.mass, gravity: M2.weight, friction: i >= tabN ? M.friction : M2.friction, cat: STRIP, mask: STATIC | HARD | STRIP | SOLID, owner: st, idx: i, hold: 0.9, data: { buoy: 0.85 } }); p.grab = M2.grab * F; st.nodes.push(p); });
    st.links = [];
    for (let i = 0; i < n - 1; i++) st.links.push(world.link(st.nodes[i], st.nodes[i + 1], { k: 1 }));
    for (let i = 0; i < n - 2; i++) st.links.push(world.link(st.nodes[i], st.nodes[i + 2], { k: M2.stiffness }));
    st.tabN = tabN;
    // stitches: every strip letter on the film to its row on both sides (and across to the next row)
    const strandsMass = meas.reduce((a, m) => a + m.raw.length, 0) * spMat.mass * spMat.weight;
    const weight = (pk.film.length * M.mass * M.weight + strandsMass) * world.gravity;
    const tear = M2.tear * weight, Lc = left[left.length - 1], Rc = right[0];
    // the stitches of a row tear together when the pull on all of them passes the strength of the row
    // (the band comes out whole, on both of its edges): see tearRows()
    pk.rowTear = tear * 2; pk.toughness = M2.toughness;
    const seam = (a, b, row, o = {}) => { const l = world.link(a, b, { k: M.stiffness, tag: 'seam', ...o }); l.quiet = !!o.quiet; l.row = row; pk.seams.push(l); pk.links.push(l); return l; };
    for (let r = 0; r <= R; r++) {
      // (not solid: the rods are long and rest on both halves, so the stitches carry none of their weight)
      const s = st.nodes[r + tabN], a = seam(Lc.nodes[r], s, r), b = seam(s, Rc.nodes[r], r);
      if (r === 0 || r === R) { a.tag2 = 'outline'; b.tag2 = 'outline'; }
      if (r < R) { const s2 = st.nodes[r + 1 + tabN]; seam(Lc.nodes[r], s2, r + 1, { quiet: 1 }); seam(Lc.nodes[r + 1], s, r, { quiet: 1 }); seam(Rc.nodes[r], s2, r + 1, { quiet: 1 }); seam(Rc.nodes[r + 1], s, r, { quiet: 1 }); }
    }
    st.tabN = tabN; st.joint = r => st.nodes[r + tabN]; strip = st; packet = pk;
    // the spaghetti: rigid rods of letters, from near the far end (under the end that tears off)
    strands = meas.map((m, i) => {
      const v = PH * (i + 0.5) / S, s = { kind: 'strand', ...m, cook: 0, nodes: [], arc: [0], crack: m.raw.map(() => 0), shake: 0 };
      let u = u0; m.raw.forEach((_, j) => {
        const q = at(u, v);
        s.nodes.push(world.add(q.x, q.y, { r: F * 0.4, mass: spMat.mass, gravity: spMat.weight, friction: spMat.friction, cat: LETTER, mask: STATIC | LETTER | SHELL | DROP | HARD | SOLID, owner: s, idx: j, hold: 0.9, data: { buoy: spMat.buoyancy } }));
        if (j < m.rest.length) { u += m.rest[j]; s.arc.push(s.arc[j] + m.rest[j]); }
      });
      let th = 0.2 + Math.random() * 0.7; s.thr = m.raw.map(ch => { if (ch === ' ') th = 0.2 + Math.random() * 0.7; return th; }); // its words change one by one
      wireStrand(s);
      return s;
    });
  }
  // a strand's physics: a chain, a bend at every letter (raw: rigid; cooked: limp), and its rest shape
  function wireStrand(s, grp) {
    s.nodes.forEach((p, j) => { p.owner = s; p.idx = j; p.grab = spMat.grab * F; });
    s.links = []; s.bend = [];
    for (let j = 0; j < s.nodes.length - 1; j++) s.links.push(world.link(s.nodes[j], s.nodes[j + 1], { k: 1 }));
    for (let j = 0; j < s.nodes.length - 2; j++) { const l = world.link(s.nodes[j], s.nodes[j + 2], { k: 1 }); s.links.push(l); s.bend.push(l); }
    s.g = grp || world.group(s.nodes, { k: spMat.stiffness });
  }
  // knocking a raw strand: enough knocks on one spot in a row and it snaps there
  function knock(s, j) {
    if (s.cook > 0.3 || s.nodes.length < 4) return;
    s.crack[j] += 1; if (j > 0) s.crack[j - 1] += 0.5; if (j < s.crack.length - 1) s.crack[j + 1] += 0.5;
    s.shake = 0.18; s.shakeAt = j;
    const c = Math.max(...s.crack);
    sfx.burst(2600 + c * 500, 0.018, 0.12 + c * 0.03, 0, 4);
    if (s.crack[j] >= spMat.snap) snapStrand(s, clamp(j, 1, s.nodes.length - 3));
  }
  function snapStrand(s, j) {
    for (const l of s.links) world.cut(l);
    const [ga, gb] = world.split(s.g, j);
    const part = (a, b, grp) => {
      const t = { kind: 'strand', raw: s.raw.slice(a, b), cooked: s.cooked.slice(a, b), thr: s.thr.slice(a, b), rest: s.rest.slice(a, b - 1), cook: s.cook, nodes: s.nodes.slice(a, b), crack: s.nodes.slice(a, b).map(() => 0), shake: 0.25, shakeAt: a ? 0 : b - a - 1 };
      t.arc = [0]; t.rest.forEach((r, i) => t.arc.push(t.arc[i] + r)); t.len = t.arc[t.arc.length - 1];
      wireStrand(t, grp); return t;
    };
    const A = part(0, j + 1, ga), B = part(j + 1, s.nodes.length, gb);
    strands.splice(strands.indexOf(s), 1, A, B);
    if (ptr?.p && (A.nodes.includes(ptr.p) || B.nodes.includes(ptr.p))) { /* still held: the piece under the finger stays in the hand */ }
    // the two halves jump apart a little
    const d = s.nodes[j + 1], c = s.nodes[j], dx = d.x - c.x, dy = d.y - c.y, l = Math.hypot(dx, dy) || 1;
    for (const p of A.nodes) world.kick(p, -dy / l * 0.6 * k, dx / l * 0.6 * k);
    for (const p of B.nodes) world.kick(p, dy / l * 0.6 * k, -dx / l * 0.6 * k);
    sfx.burst(3200, 0.05, 0.45, 0, 1.5); sfx.burst(900, 0.03, 0.2, 0.01, 2);
  }

  // a row of stitches tears when the pull on all of it (both edges, straight and across) is too much;
  // each row is a tick, the last one a rip
  // Paper tears from the notch: the row at the tip of the tear takes the band's pull (the strip's
  // tension where it enters that row), so the strip unzips row by row from the tab down. It needs
  // work, not just force: the pull over the row's strength builds up (and fades when it eases), and
  // the row goes when enough has gone in. A harder pull tears faster.
  function tearRows() {
    let tip = Infinity, f = 0;
    for (const l of packet.seams) if (!l.broken) tip = Math.min(tip, l.row);
    if (tip === Infinity) return;
    const at = strip.tabN + tip;
    for (const l of strip.links) if (!l.broken && l.force > 0 && Math.min(l.a.idx, l.b.idx) < at && Math.max(l.a.idx, l.b.idx) >= at) f += l.force;
    packet.pull = f;
    packet.damage = Math.max(0, (packet.damage || 0) * 0.97 + (f - packet.rowTear) / packet.rowTear);
    if (packet.damage < packet.toughness) return;
    packet.damage = 0;
    for (const m of packet.seams) if (m.row === tip && !m.broken) world.cut(m);
    sfx.burst(1800 + Math.random() * 2400, 0.04, 0.22, 0, 2);
    if (packet.seams.every(s => s.broken)) sfx.burst(1400, 0.2, 0.25, 0, 0.8);
  }
  // The surface text rides the water on a soft line: each letter is pulled toward the water's
  // height under it by a weak spring and toward its neighbours (so it never jitters), and a slow
  // ripple runs along it, gentle when still, rolling when it boils.
  const surfX = i => { const n = surfGlyphs.length, x0 = water.xs[0] - water.dx * 0.5 + F * 0.5, x1 = water.xs[water.N - 1] + water.dx * 0.5 - F * 0.5; return lerp(x0, x1, n > 1 ? i / (n - 1) : 0.5); };
  function stepSurface(b) {
    const n = surfGlyphs.length; if (!n) return;
    if (!surfS || surfS.y.length !== n) surfS = { y: new Float64Array(n), v: new Float64Array(n), init: false };
    const t = tickNo / TICK * liq.waveSpeed, lam = (surfX(n - 1) - surfX(0)) * 0.7, tgt = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const x = surfX(i), y = water.surfaceY(x), A = F * (0.12 + 0.6 * b) * liq.waves * clamp((pot.bottom(x) - y) / (F * 3));
      tgt[i] = y + A * Math.sin(x / lam * Math.PI * 2 + t * (0.8 + 5 * b)) + A * 0.35 * Math.sin(x / lam * 9 - t * (1.6 + 8 * b)) + A * 0.4 * b * Math.sin(x / lam * 23 + t * 13 * b);
    }
    const { y, v } = surfS;
    if (!surfS.init) { y.set(tgt); surfS.init = true; return; }
    // forces first, then moves (moving in place feeds each letter its neighbour's push: it blows up)
    const acc = new Float64Array(n);
    for (let i = 0; i < n; i++) acc[i] = (tgt[i] - y[i]) * (0.05 + 0.2 * b) + ((i > 0 ? y[i - 1] : y[i]) + (i < n - 1 ? y[i + 1] : y[i]) - 2 * y[i]) * 0.08;
    for (let i = 0; i < n; i++) { v[i] = clamp((v[i] + acc[i]) * 0.9, -F, F); y[i] += v[i]; }
  }
  // the packet's pieces as polygons (for what shows through it): the closed part, and its end
  function piecePolys() {
    const pk = packet, R = pk.R, out = [];
    const intact = (a, b) => pk.seams.some(l => !l.broken && ((l.a === a && l.b === b) || (l.a === b && l.b === a)));
    const jt = strip.joint(0), jb = strip.joint(R);
    { const cols = pk.right, top = cols.map(c => c.nodes[0]), bot = cols.map(c => c.nodes[R]).reverse(), e = cols[cols.length - 1], s = cols[0];
      const ti = intact(jt, s.nodes[0]), bi = intact(jb, s.nodes[R]);
      out.push([...(ti ? [jt] : []), ...top, ...e.nodes.slice(1, R), ...bot, ...(bi ? [jb] : []), ...(ti && bi ? [] : s.nodes.slice(1, R).reverse())]); }
    { const cols = pk.left, top = cols.map(c => c.nodes[0]), bot = cols.map(c => c.nodes[R]).reverse(), e = cols[cols.length - 1], s = cols[0];
      const ti = intact(e.nodes[0], jt), bi = intact(e.nodes[R], jb);
      out.push([...top, ...(ti ? [jt] : []), ...(ti && bi ? [] : e.nodes.slice(1, R)), ...(bi ? [jb] : []), ...bot, ...s.nodes.slice(1, R).reverse()]); }
    return out;
  }
  const windowQuad = () => { const [a, b] = packet.window, R = packet.R; return [...a.nodes.slice().reverse(), ...b.nodes]; };
  function inside(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; }
  const hidden = (x, y, polys = piecePolys()) => polys.some(pg => inside(pg, x, y)) && !inside(windowQuad(), x, y);

  // ── Water acts on what is in it ──
  function medium(p) {
    if (p.owner === 'drop' || !p.data?.buoy || !wet(p.x, p.y)) return null;
    const b = boil(), buoy = p.data.buoy;
    let fx = 0, fy = 0;
    if (b > 0) { fx += (Math.random() - 0.5) * 0.12 * b * k; fy += (Math.random() - 0.6) * 0.12 * b * k; }
    const l = toL(p.x, p.y);
    for (const u of water.bubbles) { const r = water.bubbleR(u) + p.r, dx = l.x - u.x, dy = l.y - u.y, d = Math.hypot(dx, dy); if (d < r && d > 1e-3) { const q = rotW(dx / d, dy / d); fx += q.x * 0.08 * k; fy += q.y * 0.08 * k - 0.04 * k; } }
    return { drag: 0.94, gravity: 1 - buoy, fx, fy };
  }
  const rotW = (x, y) => { const c = Math.cos(pot.g.ang), s = Math.sin(pot.g.ang); return { x: x * c - y * s, y: x * s + y * c }; };
  const rotL = (x, y) => { const c = Math.cos(pot.g.ang), s = Math.sin(pot.g.ang); return { x: x * c + y * s, y: -x * s + y * c }; };

  // ── Drops (the water's letters): they fall freely (no air drag to speak of) ──
  function addDrop(x, y, vx, vy, ch, pinned = false) {
    const M = wMat;
    // in the air a letter of water is a spray of droplets: it hits things with a tenth of its weight
    const p = world.add(x, y, { r: F * 0.28, mass: M.mass * 0.1, gravity: M.weight, friction: M.friction, cat: DROP, mask: STATIC | LETTER | SHELL | HARD | SOLID, owner: 'drop', idx: ++dropSeq, near: 0, drag: 0.998, data: { ch, age: 0, still: 0, ang: Math.PI * 1.5, form: pinned ? 0 : 1 } });
    world.setVel(p, vx, vy);
    if (pinned) p.pin = { x, y };
    return p;
  }
  function addStreamDrop(x, y, v) {
    const p = addDrop(x, y, 0, v, nextWaterCh());
    p.data.stream = { v }; p.data.ang = Math.PI * 1.5; p.gs = wMat.weight * 0.06; p.drag = 1;
    return p;
  }
  // water leaves in clumps: a few letters held together loosely (surface tension) that wobble as
  // they fall and split when they hit something hard
  const clumpN = () => 1 + Math.floor(Math.random() * wMat.clump);
  // (x, y): where its top is, so it never starts inside what it falls from
  function addClump(x, y, vx, vy, n, pinned = false) {
    const ps = [], rr = n > 1 ? F * 0.62 / (2 * Math.sin(Math.PI / n)) : 0, a0 = Math.random() * Math.PI * 2;
    y += rr + F * 0.3;
    for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; ps.push(addDrop(x + Math.cos(a) * rr, y + Math.sin(a) * rr, vx, vy, nextWaterCh(), pinned)); }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) world.link(ps[i], ps[j], { k: 0.12, breakAt: wMat.mass * world.gravity * 5, tag: 'clump' });
    ps[0].data.n = n;
    return ps[0];
  }
  // water over the rim: a clump rises out of the water's edge and runs up over the wall and along the lip
  // (moved along that path, no physics), then lets go off the lip's end and falls
  function spillClump(side, n) {
    const c = pot.c, inner = side < 0 ? c[1] : c[4], lip = side < 0 ? c[0] : c[5];
    const ex = side < 0 ? water.xs[0] : water.xs[water.N - 1], rr = n > 1 ? F * 0.62 / (2 * Math.sin(Math.PI / n)) : 0, up = rr + F * 0.35;
    const path = [{ x: ex, y: Math.min(water.surfaceY(ex), inner.y) - up * 0.4 }, { x: inner.x, y: inner.y - up }, { x: lip.x, y: lip.y - up }, { x: lip.x + side * (rr + F * 0.5), y: lip.y - up * 0.6 }];
    const lens = []; let len = 0; for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y); lens.push(d); len += d; }
    const a0 = Math.random() * Math.PI * 2, ride = { path, lens, len, t: 0, side, ps: [] };
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * Math.PI * 2, q = toW(path[0].x, path[0].y);
      const p = addDrop(q.x, q.y, 0, 0, nextWaterCh(), true);
      p.data.form = 1; p.data.ride = ride; p.data.off = { x: Math.cos(a) * rr, y: Math.sin(a) * rr }; p.data.mask = p.mask; p.data.cat = p.cat; p.mask = 0; p.cat = 0;
      ride.ps.push(p);
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) world.link(ride.ps[i], ride.ps[j], { k: 0.12, breakAt: wMat.mass * world.gravity * 5, tag: 'clump' });
    rides.push(ride);
    placeRide(ride);
  }
  function placeRide(r) {
    // eased: it creeps out of the water and speeds up as it tips over the lip
    let d = r.len * r.t * (0.35 + 0.65 * r.t), i = 0; while (i < r.lens.length - 1 && d > r.lens[i]) d -= r.lens[i++];
    const A = r.path[i], B = r.path[i + 1], f = clamp(d / Math.max(1e-6, r.lens[i])), x = lerp(A.x, B.x, f), y = lerp(A.y, B.y, f);
    const ang = Math.atan2(B.y - A.y, B.x - A.x) + pot.g.ang + Math.PI;
    for (const p of r.ps) { const q = toW(x + p.data.off.x, y + p.data.off.y); p.pin = { x: q.x, y: q.y }; p.data.ang = ang; }
    return { A, B };
  }
  function stepSpills(dt) {
    for (let n = rides.length - 1; n >= 0; n--) {
      const r = rides[n];
      r.t = Math.min(1, r.t + dt * Math.max(2.5, F * 10 / r.len) * liq.spillSpeed);
      const { A, B } = placeRide(r);
      if (r.t < 1) continue;
      // off the end: physics again, carrying on the way it was going (and with the pot's motion)
      const L = Math.hypot(B.x - A.x, B.y - A.y) || 1, sp = Math.min(r.len * Math.max(2.5, F * 10 / r.len) * liq.spillSpeed * 1.65 / TICK, k * 1.2 * liq.spillSpeed), v = rotW((B.x - A.x) / L * sp, (B.y - A.y) / L * sp);
      for (const p of r.ps) { p.pin = null; p.mask = p.data.mask; p.cat = p.data.cat; p.data.ride = null; world.setVel(p, v.x + potV.x, v.y + potV.y); }
      rides.splice(n, 1);
    }
  }
  const nextWaterCh = () => { const gl = waterGlyphs(); return gl.length ? gl[waterIdx++ % gl.length] : 'o'; };

  // ── Tick ──
  function tick() {
    tickNo++; waterVol = water.volume(); settleGhosts();
    // the water in the pot weighs (a full pot is much harder to shove than an empty one)
    { const m = (pot.mat.mass + (vLetter > 0 ? waterVol / vLetter : 0) * wMat.mass) / pot.ps.length; for (const p of pot.ps) p.w = 1 / m; if (pot.solid) pot.solid.setMass(m * pot.ps.length); }
    runConnections(conns, (path, c, prop) => (path === 'stove/knob' && c === 'control' && prop === 'value' ? heat : undefined),
      (path, c, prop, v) => { if (path === 'hob/burner' && c === 'heater' && prop === 'heat') burnerHeat = v; });
    runConnections(conns, (path, c, prop) => (path === 'faucet/tap' && c === 'control' && prop === 'value' ? open : undefined),
      (path, c, prop, v) => { if (path === 'faucet/tap' && c === 'source' && prop === 'rate') rate = v; });
    const dt = 1 / TICK, b = boil();
    // the pot's motion: shoving it pushes the water to the back, tilting it leans the water
    { const vx = pot.g.cx - potPrev.x, vy = pot.g.cy - potPrev.y; potPrev = { x: pot.g.cx, y: pot.g.cy };
      potA.x = lerp(potA.x, vx - potV.x, 0.25); potA.y = lerp(potA.y, vy - potV.y, 0.25); potV = { x: vx, y: vy };
      const gv = world.gravity, gx = clamp(-potA.x, -gv * 0.8, gv * 0.8), gy = gv - clamp(potA.y, -gv * 0.8, gv * 0.8), lg = rotL(gx, gy);
      water.slope = lg.y > gv * 0.15 ? clamp(lg.x / lg.y, -6, 6) : (lg.x >= 0 ? 6 : -6); }
    // the burner only heats a pot that sits on it
    { const a = toW(pot.c[2].x, pot.c[2].y), c = toW(pot.c[3].x, pot.c[3].y), x0 = Math.min(a.x, c.x), x1 = Math.max(a.x, c.x);
      const over = clamp((Math.min(x1, burner.x1) - Math.max(x0, burner.x0)) / Math.max(1, burner.x1 - burner.x0)), down = Math.max(a.y, c.y) > burner.y - F * 0.5 ? 1 : 0;
      contact = over * down * clamp(1 - Math.abs(pot.g.ang - (pot.ang0 ?? 0)) * 6); }
    // the knob below boilAt keeps the water under the boiling point; above it, the water boils, harder
    // the more heat. More water takes longer to warm up (heatTime is for a full pot) and to cool down.
    { const h = burnerHeat * contact, aim = h < liq.boilAt ? h / liq.boilAt : 1.02 + Math.max(0, liq.boilOver - 0.02) * (h - liq.boilAt) / Math.max(0.05, 1 - liq.boilAt);
      // (once it boils, the flame only decides how hard: that follows the knob much faster)
      temp += (aim - temp) * Math.min(1, dt * (temp >= 1 ? 4 : 1) / (liq.heatTime * clamp(waterVol / (vLetter * liq.fillLetters), 0.3, 2))); }
    // the faucet: a stream while open; when it closes, a few drops form and let go
    if (rate > 0.03) {
      openMax = Math.max(openMax, rate); drip.n = 0;
      const v0 = (0.4 + 1.6 * rate) * k * faucet.src.flow, sx = faucet.spout.x, sy = faucet.spout.y + F * 0.3;
      if (rate < 0.3) {
        // barely open: it drips, one letter at a time forming at the spout and letting go
        lastDrop = null;
        if ((streamT -= dt) <= 0) { streamT = lerp(0.8, 0.22, rate / 0.3); const p = addClump(sx, faucet.spout.y, 0, 0, 1, true); p.data.formT = streamT * 0.85; }
      } else if (rate < 0.65) {
        // half open: clumps, bigger and closer together the more it opens
        const n = Math.max(1, Math.min(wMat.clump, 2 + Math.round((rate - 0.3) / 0.35 * (wMat.clump - 2))));
        if (!lastDrop || lastDrop.dead || lastDrop.data.stream || Math.hypot(lastDrop.x - sx, lastDrop.y - faucet.spout.y) >= adv * 1.05 * (lastDrop.data.n || 1) + F * lerp(2.2, 0.6, (rate - 0.3) / 0.35)) lastDrop = addClump(sx, faucet.spout.y, 0, v0, n);
      } else {
        // open: a smooth stream, a column of letters one right behind the other that reads as a line
        // of text. A steady stream barely speeds up as it falls (its letters only feel a little of
        // gravity until they hit something), so it stays one even column
        const sp = adv * 1.02, vs = v0 * faucet.src.streamSpeed;
        if (!lastDrop || lastDrop.dead || !lastDrop.data.stream) lastDrop = addStreamDrop(sx, sy, vs);
        for (let m = 0; m < 6 && lastDrop.y - sy >= sp; m++) lastDrop = addStreamDrop(sx, lastDrop.y - sp, vs);
      }
    } else {
      if (openMax > 0.03) { drip = { n: Math.round(faucet.src.drips * (0.4 + 0.6 * openMax)), t: 0.15, gap: 0.3 }; openMax = 0; lastDrop = null; }
      if (drip.n > 0 && (drip.t -= dt) <= 0) { drip.n--; drip.t = drip.gap; drip.gap *= 1.6; addClump(faucet.spout.x, faucet.spout.y + F * 0.3, 0, 0, 1 + Math.floor(Math.random() * Math.min(3, wMat.clump)), true); }
    }
    stepSpills(dt);
    for (const p of world.particles) if (p.owner === 'drop' && p.pin && !p.data.ride) { p.data.form += dt / (p.data.formT || 0.45); if (p.data.form >= 1) { p.data.form = 1; p.pin = null; } }
    // the knob's heat makes bubbles: rings of letters that spread out, spin, rise and pop
    if (water.level() > pot.depth * 0.08 && temp > 0.75) {
      bubbleAcc += dt * (temp < 1 ? 0.6 : Math.min(2, liq.bubbleRate) + Math.max(0, liq.bubbleRate - 2) * b * b);
      while (bubbleAcc >= 1) {
        bubbleAcc -= 1; if (water.bubbles.length >= (Math.min(0.2, liq.bubbleRoom) + Math.max(0, liq.bubbleRoom - 0.2) * b) * (water.xs[water.N - 1] - water.xs[0]) / F) continue; // as many as the pot has room for
        const word = bubbleWords[bubbleIdx++ % bubbleWords.length], gl = measure(word), tot = gl.reduce((a, o) => a + o.w, 0);
        const R = Math.max(F * 0.85, tot / (2 * Math.PI) * 1.35), x = lerp(water.xs[1], water.xs[water.N - 2], Math.random());
        // at a full boil they form all through the lower water, not only on the bottom
        const room = pot.bottom(x) - water.surfaceY(x), y = pot.bottom(x) - R * 1.2 - Math.random() * b * Math.max(0, room * 0.55 - R * 2);
        if (room > R * 3 && !water.bubbles.some(u => u.state !== 'pop' && Math.hypot(u.x - x, u.y - y) < (u.R + R) * 0.95)) water.bubble(x, y, R, gl, (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 4));
      }
    }
    // a popping bubble heaves the surface up where it breaks
    water.stepBubbles(dt, (0.45 + 1.4 * b) * k * liq.bubbleRise, u => { water.dip(u.x, -u.R * 0.9); sfx.beep(500 + Math.random() * 500, 260, 0.06, 'sine', 0.05); });
    if (b > 0 && Math.random() < 0.6 * b) water.push(lerp(water.xs[0], water.xs[water.N - 1], Math.random()), (Math.random() - 0.5) * 4 * b * k);
    // boiling water slowly goes up as steam (a letter of water at a time leaves the pot)
    if (b > 0 && waterVol > vLetter) {
      evapAcc += dt * wMat.evaporate * b * vLetter;
      while (evapAcc >= vLetter) { evapAcc -= vLetter; water.remove(vLetter); }
    }
    // and the steam you see: wisps of letters off hot water, a cloud of them at a full boil
    if (waterVol > vLetter && temp > 0.7) {
      steamAcc += dt * liq.steam * (temp < 1 ? 0.1 * (temp - 0.7) / 0.3 : 0.13 + 0.87 * b);
      while (steamAcc >= 1) {
        steamAcc -= 1;
        const lx = lerp(water.xs[0], water.xs[water.N - 1], Math.random()), q = toW(lx, water.surfaceY(lx) - F * 0.3);
        steam.push({ x: q.x, y: q.y, ch: nextWaterCh(), age: 0, life: liq.steamLife * (0.73 + Math.random() * 0.53), vx: (Math.random() - 0.5) * 0.25 * k, ang: (Math.random() - 0.5) * 0.6, spin: (Math.random() - 0.5) * 1.2 });
      }
    }
    for (let i = steam.length - 1; i >= 0; i--) { const s = steam[i]; s.age += dt; s.x += s.vx + Math.sin(s.age * 3 + i) * 0.12 * k; s.y -= (0.35 + s.age * 0.25) * k; s.ang += s.spin * dt; if (s.age > s.life) steam.splice(i, 1); }
    // the world
    const before = new Map();
    for (const p of world.particles) if (p.data?.buoy) before.set(p, wet(p.x, p.y));
    stepWorld();
    tearRows();
    // things meet the water: drops join it, everything else splashes it and drags it along
    const gone = [];
    for (const p of world.particles) {
      const v = world.vel(p), vx = v.x, vy = v.y;
      if (p.owner === 'drop') {
        p.data.age += dt;
        if (p.data.ride) continue; // still running over the rim (no physics yet)
        // a stream letter that hits something is a loose drop from then on: full weight, air drag
        if (p.data.stream && (Math.abs(vx) > 0.15 * k || vy < p.data.stream.v * 0.85)) { p.data.stream = null; p.gs = wMat.weight; p.drag = 0.998; }
        if (Math.hypot(vx, vy) > 0.4) p.data.ang = Math.atan2(vy, vx) + Math.PI;
        p.data.still = Math.hypot(vx, vy) < 0.3 ? p.data.still + dt : 0;
        // a drop joins the water when it touches it, or lands anywhere inside the pot
        if (!p.pin) {
          const l = toL(p.x, p.y), insideL = l.y > pot.top - p.r && l.y < pot.bottom(l.x) + p.r && l.x > pot.left(l.y) && l.x < pot.right(l.y);
          const meets = insideL && (l.y + p.r * 1.3 >= Math.min(pot.bottom(l.x) - wallR, waterVol > 1 ? water.surfaceY(l.x) : Infinity) || p.data.still > 0.08);
          if (meets) { const lv = rotL(vx, vy); pending.push([clamp(l.x, water.xs[0], water.xs[water.N - 1]), lv.x, lv.y, p.data.vol ?? 1]); gone.push(p); continue; }
        }
        if (p.data.still > 0.4 || p.data.age > 12 || p.y > H + F) { p.data.fade = (p.data.fade || 0) + dt / 0.5; if (p.data.fade >= 1) gone.push(p); }
        continue;
      }
      if (!before.has(p)) continue;
      const isWet = wet(p.x, p.y), lv = rotL(vx, vy), lx = toL(p.x, p.y).x;
      if (!p.held && before.get(p) !== isWet) { water.dip(lx, lv.y * 0.2 * p.r / F); water.push(lx, lv.x * 0.04); }
      else if (isWet && (Math.abs(lv.x) > 0.3 || p.held)) water.push(lx, lv.x * 0.01);
    }
    // landed drops that touch run together (water merges): a spill is a thin puddle, never a pile
    { const landed = world.particles.filter(p => p.owner === 'drop' && !p.pin && p.data.still > 0.05 && !gone.includes(p));
      for (let i = 0; i < landed.length; i++) for (let j = i + 1; j < landed.length; j++) { const a = landed[i], c = landed[j]; if (!c.merged && !a.merged && Math.hypot(a.x - c.x, a.y - c.y) < F * 0.55) { c.merged = true; gone.push(c); } } }
    if (gone.length) { const s = new Set(gone); world.remove(p => s.has(p)); }
    // poured water joins a little at a time (two letters a tick at most), so a lot landing at once
    // can't throw the surface about
    // tap water is cold: each letter that joins cools the pot by its share (boiling water is only ever at
    // the boiling point, so the boil's extra vigour goes first; it has to warm up and build up again)
    for (let n = 0; n < 2 && pending.length; n++) { const [x, vx, vy, share] = pending.shift(), v0 = water.volume(), vol = vLetter * share; temp = Math.min(1, temp) * v0 / (v0 + vol); water.add(x, vol); water.dip(x, clamp(vy, 0, 12 * k) * 0.05); water.push(x, vx * 0.02); }
    // water rising past the rim (or poured out of a tilted pot) spills over it as drops
    const spilled = water.step(); waterVol = water.volume();
    stepSurface(b);
    for (const s of spilled) {
      spill[s.side] += s.vol;
      const want = spillN[s.side] || (spillN[s.side] = clumpN());
      if (spill[s.side] >= vLetter * want) {
        spill[s.side] -= vLetter * want; spillN[s.side] = 0;
        spillClump(s.side, want);
      }
    }
    // cooking: in boiling water a strand goes limp (rigid → a soft chain) and its words change
    if (boiling()) for (const s of strands) {
      let n = 0; for (const p of s.nodes) if (wet(p.x, p.y)) n++;
      if (n) s.cook = Math.min(1, s.cook + dt / cookTime * (n / s.nodes.length) * (0.4 + 0.6 * b));
    }
    for (const s of strands) {
      const soft = smooth(0.1, 0.75, s.cook);
      s.g.k = spMat.stiffness * (1 - soft) * (1 - soft);
      const kb = lerp(1, spMat.cooked, soft); for (const l of s.bend) l.k = kb;
      for (let j = 0; j < s.crack.length; j++) s.crack[j] = Math.max(0, s.crack[j] - dt * 0.8);
      if (s.shake > 0) s.shake -= dt;
    }
    sfx.loop(sfx.slide, open > 0.03 ? 0.04 + 0.08 * open : 0);
  }

  // ── Draw ──
  function poly(pts, close = false) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); if (close) g.closePath(); g.stroke(); }
  function letter(ch, x, y, ang, scale = 1) {
    if (ch === ' ' || scale <= 0.01) return;
    const c = Math.cos(ang) * scale, s = Math.sin(ang) * scale;
    g.setTransform(DPR * c, DPR * s, -DPR * s, DPR * c, DPR * (x + parX), DPR * (y + parY));
    // from the letter sheet, rasterised at the size it is shown (sizes that keep changing, as a forming
    // drop or rising steam, share a few steps of it so the sheet doesn't fill up)
    atlas.draw(g, ch, letterFont, INK_S, DPR * Math.max(0.25, Math.round(scale * 8) / 8), Math.abs(Math.sin(ang)) > 0.02);
  }
  const chainAng = (ns, i) => { const a = ns[Math.max(0, i - 1)], b = ns[Math.min(ns.length - 1, i + 1)]; return Math.atan2(b.y - a.y, b.x - a.x); };
  function zig(nodes, side) { // an end of the packet: a zigzag along its end column, pointing out
    const z = packet.z, a = nodes[0], b = nodes[nodes.length - 1], teeth = 3;
    g.beginPath(); g.moveTo(a.x, a.y);
    for (let t = 0; t < teeth; t++) {
      const f = (t + 0.5) / teeth, i = f * (nodes.length - 1), i0 = Math.floor(i), q0 = nodes[i0], q1 = nodes[Math.min(nodes.length - 1, i0 + 1)], m = { x: lerp(q0.x, q1.x, i - i0), y: lerp(q0.y, q1.y, i - i0) };
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      g.lineTo(m.x + dy / d * side * z, m.y - dx / d * side * z);
      const e = nodes[Math.min(nodes.length - 1, Math.round((t + 1) / teeth * (nodes.length - 1)))]; g.lineTo(e.x, e.y);
    }
    g.stroke();
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    if (hooks.placing?.()) { parX = 0; parY = 0; } // while the editor places things, the drawing holds still under its handles
    else if (cfg.parallax) { parX += (parTX - parX) * 0.06; parY += (parTY - parY) * 0.06; }
    const base = () => g.setTransform(DPR, 0, 0, DPR, DPR * parX, DPR * parY);
    base();
    g.strokeStyle = INK_S; g.fillStyle = INK_S; g.lineWidth = cfg.lineWidth * k; g.lineCap = 'round'; g.lineJoin = 'round';
    { const c = plateCentre(); g.beginPath(); g.ellipse(c.x, c.y, plate.RX, plate.RY, plate.g.ang, 0, Math.PI * 2); g.stroke(); }
    poly(pot.ps);
    drawExtras();
    drawPartInks();
    { const sq = 1 - faucet.by * open;
      poly(faucet.shape.map(([x, y], i) => Pm(faucet.m, faucet.squeeze.has(i) ? x * sq : x, y))); }
    // the packet's lines: its top and bottom, the zigzag ends, the window (torn stitches draw nothing)
    for (const l of packet.links) if (!l.broken && (l.tag === 'outline' || l.tag2 === 'outline')) poly([l.a, l.b]);
    zig(packet.left[0].nodes, -1); zig(packet.right[packet.right.length - 1].nodes, 1);
    for (const c of packet.window) poly(c.nodes);
    g.font = letterFont = font(F); g.textAlign = 'center'; g.textBaseline = 'middle';
    // the knob
    { const steps = knob.steps, ns = steps.length, t = heat * (ns - 1), b0 = Math.min(ns - 1, Math.floor(t)), fr = t - b0;
      const ring = (st, from, to) => { const m = st.length; for (let i = 0; i < m; i++) { const q = i / m; if (q < from || q >= to) continue; const a = knob.ang + q * Math.PI * 2 - Math.PI / 2; letter(st[i], knob.x + Math.cos(a) * knob.R, knob.y + Math.sin(a) * knob.R, a + Math.PI / 2); } };
      if (b0 + 1 < ns && fr > 0) { ring(steps[b0 + 1], 0, fr); ring(steps[b0], fr, 1); } else ring(steps[b0], 0, 1); }
    drawDials();
    // the water's surface: its text rides the waves; where it is only a film, it fades
    if (water.volume() > 1) {
      const n = surfGlyphs.length, Y = i => (surfS?.init ? surfS.y[Math.max(0, Math.min(n - 1, i))] : water.surfaceY(surfX(i)));
      for (let i = 0; i < n; i++) {
        const x = surfX(i), y = Y(i), depth = pot.bottom(x) - water.surfaceY(x);
        g.globalAlpha = clamp(depth / (F * 0.6));
        const a = n > 1 ? Math.atan2(Y(i + 1) - Y(i - 1), surfX(Math.min(n - 1, i + 1)) - surfX(Math.max(0, i - 1))) : 0, q = toW(x, Math.min(y, pot.bottom(x)) - F * 0.15);
        letter(surfGlyphs[i].ch, q.x, q.y, a + pot.g.ang);
      }
      g.globalAlpha = 1;
    }
    for (const u of water.bubbles) { const r = water.bubbleR(u), m = u.glyphs.length; for (let i = 0; i < m; i++) { const a = u.rot + i / m * Math.PI * 2, q = toW(u.x + Math.cos(a) * r, u.y + Math.sin(a) * r); letter(u.glyphs[i].ch, q.x, q.y, a + Math.PI / 2 + pot.g.ang); } }
    // steam: letters of the water rising off it and thinning out
    for (const s of steam) { g.globalAlpha = 0.55 * smooth(0, 0.3, s.age) * (1 - smooth(s.life * 0.4, s.life, s.age)); letter(s.ch, s.x, s.y, s.ang, 0.8 + s.age * 0.15); }
    // drops
    for (const p of world.particles) if (p.owner === 'drop') { g.globalAlpha = 1 - (p.data.fade || 0); letter(p.data.ch, p.x, p.y, p.data.ang, p.data.form); }
    g.globalAlpha = 1;
    // the spaghetti: inside the packet they only show through its window. Raw they are see-through;
    // cooking turns them opaque, word by word, as their words change
    const polys = piecePolys(), wq = windowQuad();
    g.save(); base();
    g.beginPath(); g.rect(-W, -H, W * 3, H * 3);
    for (const pg of [...polys, wq]) { pg.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); }
    g.clip('evenodd');
    for (const s of strands) s.nodes.forEach((p, j) => {
      const done = s.cook >= s.thr[j];
      g.globalAlpha = done ? 1 : 0.42 + 0.33 * clamp(s.cook / s.thr[j]);
      let x = p.x, y = p.y, a = chainAng(s.nodes, j);
      if (s.shake > 0) { const f = s.shake * Math.max(0, 1 - Math.abs(j - s.shakeAt) / 3) * (1 + Math.max(...s.crack)) * F * 0.25; x += (Math.random() - 0.5) * f; y += (Math.random() - 0.5) * f; a += (Math.random() - 0.5) * f / F; }
      letter(done ? s.cooked[j] : s.raw[j], x, y, a);
    });
    g.globalAlpha = 1;
    g.restore();
    strip.nodes.forEach((p, i) => letter(strip.glyphs[i].ch, p.x, p.y, chainAng(strip.nodes, i)));
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left - parX, y: e.clientY - r.top - parY }; };
  const segDist = (x, y, a, b) => { const ex = b.x - a.x, ey = b.y - a.y, L2 = ex * ex + ey * ey || 1, t = clamp(((x - a.x) * ex + (y - a.y) * ey) / L2); return Math.hypot(a.x + ex * t - x, a.y + ey * t - y); };
  function nearestNode(ps, x, y, R) { let best = null, bd = R; for (const p of ps) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } return best; }
  function hitTest(x, y) {
    const polys = piecePolys();
    // a letter you can see: a spaghetti (not hidden in the packet), the strip
    const hit = world.nearest(x, y, p => (p.owner?.kind === 'strand' && !hidden(p.x, p.y, polys)) || p.owner === strip);
    // spaghetti come by the handful: every strand you can see within reach of the touch is taken by
    // its nearest letter (the material's grab range), not only the one under the finger
    if (hit && hit.p.owner?.kind === 'strand') {
      const R = spMat.grab * F, grip = [];
      for (const s of strands) { let best = null, bd = R; for (const p of s.nodes) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd && !hidden(p.x, p.y, polys)) { bd = d; best = p; } } if (best) grip.push(best); }
      if (!grip.includes(hit.p)) grip.push(hit.p);
      return grip.length > 1 ? { kind: 'patch', grip, strand: hit.p } : { kind: 'particle', p: hit.p, strand: hit.p };
    }
    if (hit) return { kind: 'particle', p: hit.p };
    // the packet: anywhere on it, or near its outline
    { const R = packet.mat.grab * F;
      const on = polys.findIndex(pg => inside(pg, x, y) || pg.some((q, i) => segDist(x, y, q, pg[(i + 1) % pg.length]) < R * 0.6));
      if (on >= 0) { const piece = on === 0 ? packet.right : packet.left, ns = piece.flatMap(c => c.nodes), rr = Math.max(F * 1.8, R * 1.4);
        let grip = ns.filter(p => Math.hypot(p.x - x, p.y - y) < rr); if (!grip.length) grip = [nearestNode(ns, x, y, Infinity)];
        return { kind: 'patch', grip, hand: packet.mat.hand }; } }
    // the plate and the pot: near their lines
    { const c = plateCentre(), dx = (x - c.x) / (plate.RX + plate.mat.grab * F * 0.6), dy = (y - c.y) / (plate.RY + plate.mat.grab * F * 0.6);
      if (dx * dx + dy * dy < 1) return { kind: 'body', p: nearestNode(plate.ps, x, y, Infinity), hand: plate.mat.hand }; }
    for (const b of extras.bodies) {
      const R = (b.mat.grab ?? 1.2) * F;
      if (b.kind === 'plate') { const c = dishCentre(b), dx = (x - c.x) / (b.RX + R * 0.6), dy = (y - c.y) / (b.RY + R * 0.6); if (dx * dx + dy * dy < 1) return { kind: 'body', p: nearestNode(b.ps, x, y, Infinity), hand: b.mat.hand ?? 1 }; }
      else if (b.ps.some((q, i) => i < b.ps.length - 1 && segDist(x, y, q, b.ps[i + 1]) < R)) return { kind: 'body', p: nearestNode(b.ps, x, y, Infinity), hand: b.mat.hand ?? 1 };
    }
    { const R = pot.mat.grab * F; if (pot.ps.some((q, i) => i < pot.ps.length - 1 && segDist(x, y, q, pot.ps[i + 1]) < R)) return { kind: 'body', p: nearestNode(pot.ps, x, y, Infinity), hand: pot.mat.hand }; }
    if (Math.hypot(x - knob.x, y - knob.y) < knob.R + knob.mat.grab * F) return { kind: 'knob' };
    { const rx = faucet.hw + faucet.mat.grab * F * 0.6, ry = faucet.hh + faucet.mat.grab * F * 0.6; if (Math.abs(x - faucet.hub.x) < rx && Math.abs(y - faucet.hub.y) < ry) return { kind: 'faucet' }; }
    if (nearWater(x, y)) return { kind: 'water' };
    return null;
  }
  const nearWater = (x, y) => { const R = wMat.grab * F, l = toL(x, y); if (l.y > pot.top - R && l.y < pot.bottom(l.x) && l.x > pot.left(l.y) && l.x < pot.right(l.y) && l.y > water.surfaceY(l.x) - R) return true; return world.particles.some(p => p.owner === 'drop' && Math.hypot(p.x - x, p.y - y) < R); };
  // a finger (or the cursor) through the water: drops get swept along, the surface is pushed and dented
  function stir(x, y, vx, vy, hand = false) {
    const R = wMat.grab * F;
    for (const p of world.particles) {
      if (p.owner !== 'drop' || p.pin) continue;
      const d = Math.hypot(p.x - x, p.y - y); if (d > R) continue;
      const f = 1 - d / R; world.kick(p, vx * 0.5 * f, vy * 0.5 * f);
    }
    const l = toL(x, y), lv = rotL(vx, vy);
    if (l.x > water.xs[0] - water.dx && l.x < water.xs[water.N - 1] + water.dx && l.y > water.surfaceY(l.x) - R * 0.4 && l.y < pot.bottom(l.x)) {
      const sy = water.surfaceY(l.x), under = l.y > sy;
      // the finger's wake: water is pushed along where it passes (more the deeper it goes), and dented
      const pushV = clamp(lv.x, -3 * F, 3 * F) * (under ? 0.35 : 0.1), steps = Math.max(1, Math.ceil(Math.abs(lv.x) / water.dx));
      for (let i = 0; i < steps; i++) water.push(l.x - lv.x * i / steps, pushV / Math.sqrt(steps));
      // under the surface the finger is a paddle: it shoves water ahead of it (more, the deeper it goes)
      if (under) { const imm = Math.min(l.y - sy, F * 3), sp = Math.min(Math.abs(lv.x), F * 2); if (sp > 0.5) water.move(l.x - Math.sign(lv.x) * water.dx, Math.sign(lv.x) * water.dx * 2.5, sp * imm * 0.25); }
      if (lv.y > 0 && Math.abs(l.y - sy) < R * 0.5) water.dip(l.x, Math.min(lv.y, F) * 0.3);
      // flicked up out of the water, a finger throws some of it
      if (hand && lv.y < -F * 0.6 && l.y - lv.y > sy && l.y < sy + F && waterVol > vLetter * 4) {
        const n = Math.min(wMat.clump, 1 + Math.floor(-lv.y / F)), got = water.take(l.x, vLetter * n);
        if (got >= vLetter * 0.9) { const q = toW(l.x, sy - F * 2.2); addClump(q.x, q.y, vx * 0.6, Math.min(vy, -F * 0.3) * 0.6, Math.max(1, Math.round(got / vLetter))); }
      }
    }
  }
  // Spaghetti in the hand pass in front of the pot and the plate (and other rigid bodies) instead of shoving
  // them: on the upright phone a handful lifted from the packet's counter would hit the pot from below and
  // push it off the burner. Let go, each letter turns solid again as soon as it touches none of them.
  const ghosts = new Set();
  function ghostStrands(grip) {
    for (const s of new Set(grip.map(p => p.owner).filter(o => o?.kind === 'strand'))) for (const p of s.nodes) if (p.mask & HARD) { p.mask &= ~(HARD | SOLID); ghosts.add(p); }
  }
  function settleGhosts() {
    if (!ghosts.size) return;
    const hard = world.edges.filter(e => e.cat === (HARD | SOLID) && !e.link.broken), inHand = new Set();
    for (const p of ghosts) if (p.held) inHand.add(p.owner); // a strand any letter of which is in the hand stays a ghost
    for (const p of ghosts) {
      if (p.dead) { ghosts.delete(p); continue; }
      if (inHand.has(p.owner)) continue;
      if (hard.every(e => segDist(p.x, p.y, e.link.a, e.link.b) > p.r + e.r + 1) && !things.some(o => nearSolid(o, p.x, p.y, p.r + wallR + 1))) { p.mask |= HARD | SOLID; ghosts.delete(p); }
    }
  }
  const grabAt = (t) => {
    if (ptr.kind === 'particle' || ptr.kind === 'body') ptr.p.held = { x: t.x, y: t.y, f: handF(1, ptr.hand ?? 1) };
    if (ptr.kind === 'patch') { const f = handF(ptr.offs.length, ptr.hand ?? 1); for (const [p, ox_, oy_] of ptr.offs) p.held = { x: t.x + ox_, y: t.y + oy_, f }; }
  };
  cv.addEventListener('pointerdown', e => {
    if (!alive || ptr || !built) return;
    const t = local(e), hit = hitTest(t.x, t.y);
    if (!hit) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    ptr = { id: e.pointerId, ...hit, sx: t.x, sy: t.y, lx: t.x, ly: t.y };
    if (hit.kind === 'patch') { ptr.offs = hit.grip.map(p => [p, p.x - t.x, p.y - t.y]); if (!hit.strand) sfx.burst(400, 0.05, 0.12, 0, 0.7); }
    if (hit.p?.solidOf) ptr.local = hit.p.solidOf.solid.toLocal(hit.p.x, hit.p.y); // the point of the body the hand has
    if (hit.kind === 'body') { ptr.p.holdOff = null; sfx.burst(hit.p.owner === pot ? 180 : 700, 0.05, 0.12, 0, 0.8); }
    grabAt(t);
    if (hit.strand) { knock(hit.strand.owner, hit.strand.idx); ghostStrands(hit.kind === 'patch' ? hit.grip : [hit.p]); }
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
    grabAt(t);
    if (ptr.kind === 'water') stir(t.x, t.y, vx, vy, true);
    if (ptr.kind === 'knob') {
      const a = Math.atan2(t.y - knob.y, t.x - knob.x); let da = a - ptr.a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; ptr.a0 = a;
      heat = clamp(heat + da / (Math.PI * 1.5)); knob.ang = heat * Math.PI * 1.5;
      const st = Math.floor(heat * knob.clicks + 0.0001); if (knob.clicks > 0 && st !== knobStep) { knobStep = st; sfx.burst(3400, 0.02, 0.18, 0, 3); }
    }
    if (ptr.kind === 'faucet') open = clamp(ptr.open0 + (t.x - ptr.sx - (t.y - ptr.sy) * 0.5) / (faucet.hw * 2.5));
  });
  const release = e => {
    if (!ptr || (e && e.pointerId !== ptr.id)) return;
    if (ptr.p) ptr.p.held = null;
    if (ptr.offs) for (const [p] of ptr.offs) p.held = null;
    ptr = null; cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('pointerleave', () => { hoverAt = null; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const onParMove = e => { if (e.pointerType !== 'mouse' || !cfg.parallax) return; const a = cfg.parallax * k; parTX = -(e.clientX / Math.max(1, innerWidth) - 0.5) * 2 * a; parTY = -(e.clientY / Math.max(1, innerHeight) - 0.5) * 2 * a * 0.6; };
  if (cfg.parallax) window.addEventListener('pointermove', onParMove, { passive: true });

  // ── Size: one screen; the drawing scales as one picture ──
  // the kitchen's document: generated from the panel's settings, with the editor's stored placement over it
  // (a patch that doesn't validate is ignored, so it can never break the scene)
  function worldDoc() {
    const base = pastaWorldDoc(cfg);
    if (!cfg.world) return base;
    try {
      const merged = mergeWorld(base, cfg.world), errs = validateWorld(merged);
      if (!errs.length) return merged;
      console.warn('pasta: stored placement ignored:', errs);
    } catch (e) { console.warn('pasta: stored placement ignored:', e); }
    return base;
  }
  function resize() {
    if (engine === 'new' && !solidsModule) return false; // the bodies' module is still on its way
    const vh = Math.max(240, window.innerHeight); // (phones on their side are ~360–430 tall: the whole kitchen fits on one screen)
    if (Math.abs(host.clientHeight - vh) > 1) host.style.height = `${vh}px`;
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    // the editor's screen chooser can force a layout (placing the phone's kitchen on a desktop)
    const fl = hooks.layout?.() ?? null, forced = fl === 'wide' || fl === 'tall' || fl === 'low' ? fl : null;
    if (nw === W && nh === H && built && forced === forcedLayout) return true;
    forcedLayout = forced;
    W = nw; H = nh; VH = Math.min(vh, H); DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    doc = worldDoc();
    const stage = doc.scenes[doc.root].stage;
    layoutName = forcedLayout && stage.layouts?.[forcedLayout] ? forcedLayout : pickLayout(stage, W, VH);
    const fit = stageFit(stage, layoutName, W, VH);
    k = fit.k; ox = fit.ox; oy = fit.oy; F = fit.textPx();
    build();
    return true;
  }
  function loop(now) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (!alive || paused) return;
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
    setInk(ink, paper) { INK_S = inkOf(ink, paper); },
    // for the editor's handles: where the kitchen is on screen (x = ox + sketch x · k + parX) and its document
    stage: () => ({ layout: layoutName, k, ox, oy, parX, parY, W, H, doc }),
    // tests: stop the clock, then run exactly n ticks and draw once (same input, same picture)
    pause() { paused = true; if (raf) cancelAnimationFrame(raf); raf = 0; },
    resume() { if (!paused) return; paused = false; last = performance.now(); loop(last); },
    step(n = 1) { if (!resize()) return; for (let i = 0; i < n; i++) tick(); draw(); },
    set(o = {}) { if ('open' in o) open = clamp(o.open); if ('heat' in o) { heat = clamp(o.heat); knob.ang = heat * Math.PI * 1.5; } },
    // tests only: is the world resting (nothing to compute)?
    asleep: () => (solids ? solids.asleep() : Boolean(world?.asleep())),
    // tests only: where the solid things and the loose letters are (canvas px)
    probe: () => ({
      pot: pot.ps.map(q => [q.x, q.y]), plate: plate.ps.map(q => [q.x, q.y]), floors: world.floors.map(f => f.y), wallR, F,
      letters: strands.flatMap((s, i) => s.nodes.map(p => [p.x, p.y, p.held ? 1 : 0, i, p.r, p.mask & HARD ? 0 : 1])),
      drops: world.particles.filter(p => p.owner === 'drop').map(p => [p.x, p.y, p.idx]),
      solids: things.map(o => ({ kind: o.kind, mass: +o.solid.mass.toFixed(1), frozen: o.solid.frozen }))
    }),
    // tests only: a stronger hand (to tip a full pot and see it pour)
    hand(n) { cfg.hand = n; },
    // tests only: lay spaghetti i flat with its middle at (x, y) (canvas px), at `angle`, `cook`ed or not
    putStrand(i, x, y, angle = 0, cook = null) {
      const s = strands[i]; if (!s) return false;
      const c = Math.cos(angle), sn = Math.sin(angle);
      s.nodes.forEach((p, j) => { const d = s.arc[j] - s.len / 2; p.x = p.px = x + c * d; p.y = p.py = y + sn * d; });
      world.pose(s.g); if (cook !== null) s.cook = clamp(cook);
      world.wake(); solids?.wake();
      return true;
    },
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) loop(performance.now()); },
    debug: () => {
      if (!built) return null;
      const polys = piecePolys(), mid = (water.xs[0] + water.xs[water.N - 1]) / 2, top = toW(mid, pot.top), bot = toW(mid, pot.bottom(mid)), sw = toW(mid, water.surfaceY(mid));
      let ke = 0, vmax = 0; for (const p of world.particles) { if (p.owner === 'drop') continue; const v = world.vel(p), s = Math.hypot(v.x, v.y); ke += s * s; vmax = Math.max(vmax, s); }
      for (const o of things) { const v = o.solid.velocity(); vmax = Math.max(vmax, Math.hypot(v.vx, v.vy)); }
      let inverted = 0; for (const t of world.tris) { const A = 0.5 * ((t.b.x - t.a.x) * (t.c.y - t.a.y) - (t.b.y - t.a.y) * (t.c.x - t.a.x)); if (A * t.A0 < 0) inverted++; }
      return {
        W, H, k, F, layout: layoutName, burnerHeat, open, heat, temp, contact, level: water.level() / pot.depth, volume: water.volume(), boiling: boiling(), slope: water.slope, steam: steam.length, pending: pending.length,
        bubbles: water.bubbles.length, drops: world.particles.filter(p => p.owner === 'drop').length, particles: world.particles.length, links: world.links.length,
        rms: Math.sqrt(ke / Math.max(1, world.particles.length)), vmax, inverted,
        seams: packet.seams.filter(l => !l.broken).length + '/' + packet.seams.length,
        broken: packet.seams.map((l, i) => (l.broken ? i : -1)).filter(i => i >= 0), tearDamage: +(packet.damage || 0).toFixed(2), tearPull: Math.round((packet.pull || 0) / packet.rowTear * 100), seamRows: (() => { const m = new Map(); for (const l of packet.seams) if (!l.broken) m.set(l.row, (m.get(l.row) || 0) + Math.max(0, l.force)); return [...m].map(([r, f]) => r + ':' + Math.round(f / packet.rowTear * 100)).join(' '); })(),
        faucet: xy(faucet.hub), knob: { ...xy(knob), R: knob.R }, plate: xy(plateCentre()), plateAng: plate.g.ang, extras: { bodies: extras.bodies.map(b => ({ kind: b.kind, at: xy(b.kind === 'plate' ? dishCentre(b) : b.ps[0]), n: b.ps.length, ang: +b.g.ang.toFixed(3) })), inks: extras.inks.length, dials: extras.dials.length, joints: extras.joints, bends: extras.bends || 0 },
        pot: { x: Math.round(top.x), top: Math.round(top.y), bottom: Math.round(bot.y), ang: pot.g.ang, cx: pot.g.cx, cy: pot.g.cy, rim: xy(pot.ps[pot.corner[1]]) },
        surfaceY: Math.round(sw.y), ptr: ptr && ptr.kind,
        surface: water.xs.filter((_, i) => i % 4 === 0).map(x => Math.round(toW(x, water.surfaceY(x)).y)),
        packet: { right: xy(packet.right[Math.floor(packet.right.length / 2)].nodes[packet.R >> 1]), end: xy(packet.left[0].nodes[packet.R >> 1]), closedEnd: xy(packet.right[packet.right.length - 1].nodes[packet.R >> 1]) },
        strip: strip.nodes.map(xy),
        strands: strands.map(s => ({ cook: s.cook, hidden: s.nodes.filter(p => hidden(p.x, p.y, polys)).length, n: s.nodes.length, wet: s.nodes.filter(p => wet(p.x, p.y)).length, crack: Math.max(...s.crack), nodes: s.nodes.map(xy) }))
      };
    }
  };
}
