// stage.js — one page of a todo tipo game on the screen: its clock, its pointers, its letters.
//
// The page is a draw scene (js/tt/doc.js) run by the engine as it is: js/body-host.js moves the parts
// (bodies, joints, dragging…) inside a letter world (js/letter-world.js), 60 ticks a second like every
// draw scene. What is added here is only what a page of TEXT needs: the parts' letters are laid out
// (js/tt/text-part.js) and drawn where the engine has each part (js/tt/text-draw.js), and a press is told
// to whoever listens (js/tt/player.js, which runs the blocks; the editor).
//
//   const stage = createStage(host, { doc, page, playing, lang, say, on: { fresh, before, press, move, release, tap, built } });
//   stage.setDoc(doc, page) · setPage(id) · setPlaying(bool) · destroy()
// on.fresh(): the running page has just started (a new page, play pressed, a restart); on.before(dt): a tick
// is about to run. say(id, text) → the text a part shows (a text written with {sums} shows them worked out).
// While not playing nothing moves: the page shows as it starts (the editor's view of it).
// A page may be longer than the screen (page.tt.scroll: { past, after }): its texts stand one under another
// (js/tt/flow.js), and the browser itself scrolls it, with the wheel, a finger, the keys or the scrollbar.
// `past`: screens of empty page under its texts; `after`: metres its column goes on under the last of them.
// What a part's `ttFx` says of how it is seen (the part itself stays where it is): shake, sway, scramble,
// spacing (js/tt/rules.js PROPS); turn, sx, sy about pivot (stretched or turned about a point of its own:
// degrees clockwise, times its size, [x, y] in metres from the part's own place, y down); screen: true (it is
// on the screen, not on the page: a page that scrolls leaves it where it is, and no finger takes it);
// loose: { x, y, turn, n, serial } (its letters have come loose from their lines: where each of its first n
// is, by its place among them as they are laid out, spaces counted: metres from the part's own place, y down,
// and how far it is turned about its own middle, radians clockwise; `serial` changes when they move. Whoever
// moves them writes it: js/tt/mechanics.js); blank: { on, serial } (some of its letters are not there: `on` has
// a 1 for each that is not, by its place among them as they are laid out; `serial` changes when it does);
// sharp: true (it is put as a page puts a box of text it carries about: on whole pixels up and down and sharp
// while it moves too, not only once it has stopped).
// A text in an outline (ttText.outline) has its letters where its layout puts them, and asks no page for its lines.
// A text in cells (ttText.cols) is drawn as a canvas draws a picture of each letter by its middle: where it
// falls, to no pixel, at rest or not.
// For the part tools (js/draw-edit.js): editScenes(), setView(matrix), setHidden(ids), like js/objects.js.

import { createLetterWorld } from '../letter-world.js';
import { createBodyHost } from '../body-host.js';
import { pickLayout, stageFit, resolveWorld, drawEntityMat, matMul, pickText } from '../world-doc.js';
import { pointInColliders } from '../body-systems.js';
import { createTextDraw, MOVING, SIZED, REST } from './text-draw.js';
import { layoutText, footOf, pageLine, measurer, cssColor, cssColorA, boxFor, NOMINAL } from './text-part.js';
import { pageLook, entitiesOf } from './doc.js';
import { freshId } from '../draw-edits.js';
import { EASES } from './ease.js';
import { settleFlow } from './flow.js';

const TICK = 60, SUBSTEPS = 32; // the draw engine's own step
// what of a text, besides what it says, its letters are laid out from
const LAID = ['size', 'font', 'weight', 'italic', 'align', 'width', 'leading', 'hang', 'fill', 'wrap', 'cols', 'rows', 'outline', 'seen'];
const TAP_MS = 450, TAP_PX = 10;
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const RAD = Math.PI / 180;
// a whole number stirred into another that looks nothing like it (which letters a scramble swaps)
const stir = n => { let h = n | 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; };
// a text's own letters in another order, a new one every `now` (L: a layout; kept on it until `now` changes)
function shuffled(L, now) {
  const pool = (L.pool ||= L.glyphs.filter(g => !g.space).map(g => g.ch)), n = pool.length;
  if (L.mixAt !== now) {
    const p = L.perm?.length === n ? L.perm : (L.perm = new Array(n));
    for (let i = 0; i < n; i++) p[i] = i;
    for (let i = n - 1; i > 0; i--) { const j = stir(i * 7919 + now * 104729) % (i + 1), t = p[i]; p[i] = p[j]; p[j] = t; }
    L.mixAt = now;
  }
  return L.perm;
}

// a text that sways: at phase p (0 to 1) of a sway, how far to one side (-1 to 1): out, across and back, each
// stretch eased as a web page eases its animations
const cssEase = EASES.ease;
const swayAt = p => (p < 0.25 ? -cssEase(p / 0.25) : p < 0.75 ? -1 + 2 * cssEase((p - 0.25) / 0.5) : 1 - cssEase((p - 0.75) / 0.25));

export function createStage(host, opts = {}) {
  const on = opts.on || {};
  let doc = opts.doc || null, pageId = opts.page || doc?.root || null, playing = opts.playing !== false, lang = opts.lang === 'en' ? 'en' : 'es';
  let W = 0, H = 0, DPR = 1, k = 1, ox = 0, oy = 0, layoutName = 'wide', built = false, alive = true, paused = false;
  let raf = 0, last = performance.now(), acc = 0, tickNo = 0, frames = 0;
  let editView = null, unseen = null, dirty = true;
  // how the page looks now: its own look when it starts, then whatever the blocks make of it
  const look = { bg: '#ffffff', ink: '#000000', shake: 0, cursor: 'show' };
  let shownBg = '', shownCursor = null, hover = null, finger = false, mouseAt = null; // hover: the text under the mouse; finger: the last press was a finger's
  // a page that scrolls: how far down it is (CSS px), what it asks for (page.tt.scroll), the width its
  // scrollbar leaves, its column of texts ({ top, bottom }, metres) and how long it is in all (CSS px)
  let scrolls = false, scroll = 0, scrollSpec = null, cw = 0, col = null, long = -1;

  const world = createLetterWorld({ gravity: 0, substeps: SUBSTEPS, sleep: false });
  const bodies = createBodyHost({ world, audio: opts.audio || null, onRestart: () => fresh() });
  const draw = createTextDraw(host, { order: opts.order });
  // The browser scrolls a long page itself: an empty box over the letters, as long as the page, takes the
  // wheel, the finger, the keys and the scrollbar, and the letters are drawn where it has got to.
  const scroller = document.createElement('div'), filler = document.createElement('div');
  scroller.className = 'tt-scroll'; scroller.tabIndex = -1; scroller.hidden = true; filler.className = 'tt-more';
  scroller.appendChild(filler); host.appendChild(scroller);
  const here = () => (scroll = scrolls ? scroller.scrollTop : 0);
  const scrolled = () => { dirty = true; if (mouseAt) { here(); hover = partAt(mouseAt.x, mouseAt.y); } };
  scroller.addEventListener('scroll', scrolled, { passive: true });
  const pointers = new Map(); // id → { id, x, y, down } in CSS px of the host, as the engine reads them
  const presses = new Map();  // id → { part, x, y, t, moved } of each press that began on the page
  const perf = { tick: new Float64Array(240), draw: new Float64Array(240), n: 0 };

  // ── letters: measured once per font, laid out once per text ──
  let measure = measurer(document.createElement('canvas').getContext('2d'));
  const layouts = new Map(); // part id → its letters laid out, with what they were laid out from
  const say = typeof opts.say === 'function' ? opts.say : null;
  let serial = 0;
  function layoutOf(id, t, c = null) {
    let L = layouts.get(id);
    // what it says now: its text in the page's language, a text with {sums} worked out by whoever runs the blocks
    const raw = typeof t.text === 'string' ? t.text : pickText(t.text, lang);
    if (!L || L.raw !== raw) { if (!L) layouts.set(id, L = {}); L.raw = raw; L.sums = raw.includes('{'); L.text = null; }
    const text = say && playing && L.sums ? say(id, raw) : raw;
    let stale = L.text !== text;
    for (const key of LAID) if (L[key] !== t[key]) { L[key] = t[key]; stale = true; }
    if (stale) {
      L.text = text;
      L.layout = layoutText(text === t.text ? t : { ...t, text }, measure, lang);
      L.layout.serial = ++serial;
      // the part is picked and collides by its box: it is as big as the text it shows on this screen, with this screen's fonts
      if (c?.box) { const b = boxFor(L.layout); c.box.width = b.width; c.box.height = b.height; c.box.offset = b.offset; }
    }
    return L.layout;
  }
  // a font that arrives changes every width
  const fontsIn = () => { measure = measurer(document.createElement('canvas').getContext('2d')); layouts.clear(); dirty = true; on.fonts?.(); };
  document.fonts?.addEventListener?.('loadingdone', fontsIn);

  // ── the page ──
  function build() {
    built = false;
    if (!doc || !doc.scenes?.[pageId]) return false;
    const r = resolveWorld(doc, { layout: layoutName, lang, root: pageId });
    if (r.errors.length) console.warn('todo tipo: the page has errors:', r.errors);
    bodies.load(r.entities.filter(e => e.draw), doc.assets || {});
    bodies.setStage(k, ox, oy, W, H);
    built = true;
    on.built?.();
    fresh();
    return true;
  }
  // the running page has just started: as the document has it
  function fresh() {
    const own = pageLook(doc, pageId);
    look.bg = own.bg; look.ink = own.ink; look.shake = 0; look.cursor = own.cursor === 'hand' || own.cursor === 'hide' ? own.cursor : 'show';
    scrollSpec = own.scroll !== null && typeof own.scroll === 'object' ? own.scroll : null;
    if (scrolls) scroller.scrollTop = 0;
    scroll = 0; col = null; long = -1;
    layouts.clear(); plans.clear(); pointers.clear(); presses.clear(); hover = null;
    acc = 0; tickNo = 0; dirty = true;
    on.fresh?.();
    settle();
  }
  function resize() {
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 3); // (text is drawn at the screen's own pixels, as the page's own is)
    const page = doc?.scenes?.[pageId], sc = page?.tt?.scroll, is = sc !== null && typeof sc === 'object';
    if (is !== scrolls) { scrolls = is; scroller.hidden = !is; host.classList.toggle('tt-scrolls', is); }
    const nc = scrolls ? scroller.clientWidth || nw : nw; // (a page that scrolls is what its scrollbar leaves of the screen)
    if (nw === W && nh === H && nc === cw && dpr === DPR && built) return true;
    W = nw; H = nh; DPR = dpr; cw = nc;
    if (!page) return false;
    layoutName = pickLayout(page.stage, W, H);
    const fit = stageFit(page.stage, layoutName, W, H);
    k = fit.k; ox = fit.ox; oy = fit.oy; dirty = true;
    // a page of real size (page.tt.fit 'px'): a metre is a hundred px on any screen, the page's middle in the screen's
    if (page.tt?.fit === 'px') { const sk = Array.isArray(page.stage?.sketch) ? page.stage.sketch : [1000, 1000]; k = 1; ox = (cw - sk[0]) / 2; oy = (H - sk[1]) / 2; }
    if (built) { bodies.setStage(k, ox, oy, W, H); fitScroll(); return true; } // a new window size: the same parts where they are, seen at the new scale
    return build();
  }
  // Texts that stand one under another take their places (js/tt/flow.js), and a page that scrolls is as long
  // as they make it: down to where its column ends, and so many screens of empty page after that.
  function settle() {
    if (!built) return;
    const ents = bodies.scene.entities;
    drawOrder(ents);
    const c = flowIds.length ? settleFlow(flowIds, id => ents[id]?.components, (id, part) => { layoutOf(id, part.ttText, part); }) : null;
    if (c?.changed) dirty = true;
    col = c ? { top: c.top, bottom: c.bottom - num(scrollSpec?.after, 0) } : null;
    fitScroll();
  }
  function fitScroll() {
    if (!scrolls || !built) return;
    const end = col ? bodies.toPx(0, col.bottom).y : 0;
    const h = Math.round(Math.max(H, end + Math.max(0, num(scrollSpec?.past, 1)) * H) * 64) / 64;
    if (h === long) return;
    long = h; filler.style.height = h + 'px'; dirty = true;
    if ((scroller.clientWidth || W) !== cw) resize(); // (its scrollbar has come or gone: the page is that much narrower or wider)
  }

  // ── drawing: every text part's letters, where the engine has the part ──
  // the scene's parts in the order they are drawn: the page's own order, `graphic.order` first when a part has one
  // (and, in the order the page keeps them, the ones that stand one under another: js/tt/flow.js)
  let orderSig = '', order = [], flowIds = [];
  function drawOrder(ents) {
    const ids = Object.keys(ents), sig = ids.length + ':' + ids[ids.length - 1];
    if (sig !== orderSig) {
      orderSig = sig;
      const texts = ids.filter(id => ents[id].components.ttText);
      order = texts.map((id, i) => ({ id, i, o: num(ents[id].components.graphic?.order, 0) })).sort((a, b) => a.o - b.o || a.i - b.i).map(x => x.id);
      flowIds = texts.filter(id => ents[id].components.ttFlow);
    }
    return order;
  }
  // What each text looked like in the frame before. From it: a frame in which nothing has changed is not drawn
  // at all (the canvas keeps its picture); a text that is where and as it was is drawn at rest (sharp, on whole
  // pixels: js/tt/text-draw.js), one that only moves keeps its letters' size. A page that scrolls moves its
  // texts by whole pixels of the screen, as a browser does: they stay at rest while it goes by.
  const NV = 19;
  const plans = new Map(); // part id → what it looked like when it was last seen
  let shownNow = [], planN = -1, paintNo = 0, lastW = 0, lastH = 0, lastInk = '', lastScroll = 0, skipped = 0;
  const pack = c => Math.round(255 * c[0]) * 65536 + Math.round(255 * c[1]) * 256 + Math.round(255 * c[2]) + Math.round(1000 * num(c[3], 1)) * 16777216;
  function paint() {
    const t0 = performance.now();
    if (!playing) settle();
    const it = bodies.items(editView)[0];
    if (look.bg !== shownBg) host.style.background = shownBg = look.bg;
    // the pointer: hidden when a block says so; a hand over a text that answers a touch
    const hc = playing && hover ? bodies.scene.entities[hover]?.components : null;
    const cur = !playing ? '' : look.cursor === 'hide' ? 'none' : look.cursor === 'hand' ? 'pointer' : hc && opts.answers?.(hover, mouseAt) ? (hc.draggable || hc.ttDoes ? 'grab' : 'pointer') : 'default';
    if (cur !== shownCursor) host.style.cursor = shownCursor = cur;
    const w = Math.round(W * DPR), h = Math.round(H * DPR), ink = look.ink, now = Math.floor(performance.now() / 90), sd = Math.round(here() * DPR);
    let n = 0, same = !draw.stale && w === lastW && h === lastH && ink === lastInk && sd === lastScroll && !(look.shake > 0);
    paintNo++;
    if (it) {
      const ents = bodies.scene.entities, ppm = bodies.pxPerMetre;
      // a page that trembles: the whole picture a little off, anew each frame
      const quake = look.shake > 0 ? look.shake * bodies.pxPerMetre : 0, M = quake ? matMul([1, 0, 0, 1, (Math.random() - 0.5) * 2 * quake, (Math.random() - 0.5) * 2 * quake], it.toPx) : it.toPx;
      for (const id of drawOrder(ents)) {
        const c = ents[id]?.components, t = c?.ttText;
        if (!t || !c.transform || c.graphic?.visible === false || unseen?.has(id)) continue;
        const alpha = num(c.graphic?.opacity, 1) * num(t.opacity, 1);
        if (!(alpha > 0)) continue;
        const fx = c.ttFx, fixed = fx?.screen === true;
        // a long page: what is above or below the screen is neither laid out nor drawn
        if (scrolls && !fixed) {
          const q = c.transform.pos, b = c.box, y = M[1] * num(q?.x, 0) + M[3] * num(q?.y, 0) + M[5] - scroll;
          const far = (b ? (Math.abs(num(b.width, 0)) + Math.abs(num(b.height, 0)) + 2 * Math.abs(num(b.offset?.y, 0))) * Math.abs(num(c.transform.scale, 1)) * ppm : 0) + 60;
          if (y + far < 0 || y - far > H) continue;
        }
        const L = layoutOf(id, t, c), m = matMul(M, drawEntityMat(c.transform)), s = L.size / NOMINAL;
        const sh = fx ? num(fx.shake, 0) : 0, mix = fx ? num(fx.scramble, 0) : 0, wide = 1 + (fx ? num(fx.spacing, 0) : 0);
        // the whole text from side to side (a page's own `shake` animation: out, across and back, so many times a second)
        const sway = fx && num(fx.sway, 0) > 0 ? fx.sway * swayAt((tickNo / TICK * num(fx.swayHz, 10)) % 1) : 0;
        const glow = num(t.glow, 0) > 0 ? Math.round(t.glow / L.size * NOMINAL * 100) / 100 : 0;
        let p = plans.get(id);
        if (!p) plans.set(id, p = { v: new Float64Array(NV), was: new Float64Array(NV), state: -1, drawn: -1, level: false, color: '', glowColor: '', L: null, seen: -1, off: 0, loose: null, blank: null });
        const known = p.seen === paintNo - 1; // (a text that was not there in the frame before is drawn at rest)
        p.seen = paintNo; p.off = fixed ? 0 : sd;
        const v = p.was, old = p.v; p.was = old; p.v = v; // (this frame's numbers go where the ones of two frames ago were)
        // the letters' own frame has y down and NOMINAL px a line; the part's has y up and metres
        let g0 = m[0], g1 = m[1], g2 = -m[2], g3 = -m[3], g4 = m[4], g5 = m[5];
        // seen stretched or turned about a point of its own, as a web page's `transform` does to a line
        if (fx && (fx.turn || fx.sx !== undefined || fx.sy !== undefined)) {
          const th = num(fx.turn, 0) * RAD, sx = num(fx.sx, 1), sy = num(fx.sy, 1);
          if (th !== 0 || sx !== 1 || sy !== 1) {
            const co = Math.cos(th), si = Math.sin(th), px = num(fx.pivot?.[0], 0), py = num(fx.pivot?.[1], 0);
            const wa = co * sx, wb = si * sx, wc = -si * sy, wd = co * sy, we = px - (wa * px + wc * py), wf = py - (wb * px + wd * py);
            const a = g0 * wa + g2 * wb, b = g1 * wa + g3 * wb, cc = g0 * wc + g2 * wd, d = g1 * wc + g3 * wd;
            g4 += g0 * we + g2 * wf; g5 += g1 * we + g3 * wf; g0 = a; g1 = b; g2 = cc; g3 = d;
          }
        }
        v[0] = g0 * DPR * s; v[1] = g1 * DPR * s; v[2] = g2 * DPR * s; v[3] = g3 * DPR * s; v[4] = g4 * DPR; v[5] = g5 * DPR;
        v[6] = L.serial; v[7] = sh; v[8] = mix; v[9] = mix > 0 ? now : 0; v[10] = wide; v[11] = sway;
        v[12] = alpha; v[13] = Array.isArray(t.color) ? pack(t.color) : -1; v[14] = glow; v[15] = glow && Array.isArray(t.glowColor) ? pack(t.glowColor) : -1;
        v[16] = v[0] * v[3] - v[1] * v[2]; // (its size on the screen, squared: a text that only turns keeps it)
        p.loose = fx && fx.loose && fx.loose.n > 0 ? fx.loose : null;
        v[17] = p.loose ? p.loose.serial : 0;
        p.blank = fx && fx.blank && fx.blank.on ? fx.blank : null;
        v[18] = p.blank ? p.blank.serial : 0;
        const sharp = fx ? fx.sharp === true : false;
        // as it was? where it is and its letters (0 to 11, and 17), then its look (12 to 15, and which letters are there: 18)
        // level: upright, as wide as it is tall, and no higher or lower than it was (it may go from side to side)
        let still = !(sh > 0), sized = true, eq = false, level = still && !L.cells && v[1] === 0 && v[2] === 0 && v[0] > 0 && v[3] > 0 && Math.abs(v[0] - v[3]) <= 1e-9 * v[0];
        if (known) {
          sized = Math.abs(v[16] - old[16]) <= 1e-6 * Math.abs(v[16]);
          if (level && !sharp) level = v[0] === old[0] && v[3] === old[3] && v[5] === old[5] && v[6] === old[6];
          if (v[17] !== old[17]) still = false;
          for (let i = 0; still && i < 12; i++) if (v[i] !== old[i]) still = false;
          eq = still && v[18] === old[18];
          for (let i = 12; eq && i < 16; i++) if (v[i] !== old[i]) eq = false;
        }
        p.level = level;
        if (!known || v[13] !== old[13] || !p.color) p.color = v[13] < 0 ? '' : cssColor(t.color);
        if (glow && (!known || v[15] !== old[15] || v[13] !== old[13] || !p.glowColor)) p.glowColor = Array.isArray(t.glowColor) ? cssColorA(t.glowColor) : p.color;
        p.L = L; p.state = (still || (sharp && level && sized)) && !L.cells ? REST : sized ? SIZED : MOVING;
        if (!eq || p.drawn !== p.state) same = false;
        shownNow[n++] = p;
      }
    }
    if (same && n === planN) { skipped++; return; }
    planN = n; lastW = w; lastH = h; lastInk = ink; lastScroll = sd;
    draw.begin(w, h);
    for (let j = 0; j < n; j++) {
      const p = shownNow[j], off = p.off, v = p.v, L = p.L, a = v[0], b = v[1], cc = v[2], d = v[3], e = v[4], f = v[5], sh = v[7], mix = v[8], wide = v[10], sway = v[11], alpha = v[12];
      // per px of the letters' frame: the transform has the text's size in it, a letter's place is in metres
      const u = NOMINAL / L.size, ax = a * u, bx = b * u, cx = cc * u, dx = d * u;
      const perm = mix > 0 ? shuffled(L, now) : null;
      // the line the letters stand on, below the middle of theirs. A text that is upright and keeps its height
      // has it where a page would put it at this size (text-part.js pageLine), line by line
      // (a letter in a cell is held by its middle as a canvas has it, at the size it is seen)
      const em = a * NOMINAL / DPR, mid = L.cells && measure.middle ? measure.middle(L.font, Math.sqrt(Math.abs(v[16])) * NOMINAL / DPR) : null;
      const foot = (mid === null ? footOf(L) : mid) * L.size, face = p.level && !L.placed && measure.face ? measure.face(L.font, em) : null;
      const loose = p.loose, free = loose ? Math.min(loose.n, loose.x.length) : 0, blank = p.blank ? p.blank.on : null;
      const grid = face ? measure.grid() : 1, pitch = L.leading * em;
      // (a text seen as a drawing has its letters where and as big as the screen shows it now, at a size of their
      // own, to no sixty-fourth: text-part.js `fit`; at rest and upright each of its lines is on the row of
      // pixels nearest to it, a half going down)
      const F = L.fit && p.level ? L.fit(Math.fround(ax / 100 / DPR * (measure.grid ? measure.grid() : 1))) : null;
      const own = F ? F.shown : L.shown > 0 ? L.shown : 1, rows = L.shown > 0 && p.level && p.state === REST;
      draw.run(L.font, p.color || ink, a * own, b * own, cc * own, d * own, p.state, v[14], v[14] ? p.glowColor || ink : '', L.shown > 0);
      p.drawn = p.state;
      let k = 0, line = -1, floor = 0, at = -1;
      // what the blocks do to its letters (js/tt/rules.js PROPS): each trembles, some swap, all spread
      for (const g of L.glyphs) {
        at++;
        if (g.space || (blank && blank[at])) continue;
        // a letter that has come loose is where it has got to, turned about its own middle
        if (at < free) {
          const th = loose.turn ? loose.turn[at] : 0, lx = loose.x[at], ly = loose.y[at];
          if (th !== 0) { const co = Math.cos(th), si = Math.sin(th), x = lx - si * foot, y = ly + co * foot; draw.put(g.ch, ax * x + cx * y + e, bx * x + dx * y + f - off, alpha, co, si); }
          else { const y = ly + foot; draw.put(g.ch, ax * lx + cx * y + e, bx * lx + dx * y + f - off, alpha); }
          continue;
        }
        let x = (F ? F.xs[at] : g.x) * wide + sway, y = (F ? F.ys[at] : g.y) + foot, ch = g.ch;
        if (sh > 0) { x += (Math.random() - 0.5) * 2 * sh; y += (Math.random() - 0.5) * 2 * sh; }
        // (its letters change places among themselves, anew every 90 ms: the same ink, nothing new on the sheet;
        // at less than 1 only that share of them does)
        if (perm) { if ((stir(k * 31 + now * 17) & 1023) < mix * 1024) ch = L.pool[perm[k]]; k++; }
        if (face) {
          if (g.line !== line) { line = g.line; floor = pageLine((dx * g.y + f) / DPR, pitch, face, grid) * DPR; }
          draw.put(ch, ax * x + e, floor - off, alpha);
        } else if (rows) draw.put(ch, ax * x + e, Math.floor(dx * y + f - off + 0.5), alpha);
        else draw.put(ch, ax * x + cx * y + e, bx * x + dx * y + f - off, alpha);
      }
    }
    draw.end();
    perf.draw[perf.n % 240] = performance.now() - t0; perf.n++; frames++;
  }

  // ── pointers: every finger and the mouse, pressed or not (the engine's controls read them all) ──
  const at = e => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  // the topmost text part under a point of the host (CSS px), as the scene is now
  // (x, y: of the screen; the page under it is as far down as it has been scrolled)
  function partAt(x, y, reach = 0) {
    if (!built) return null;
    const p = bodies.toWorld(x, y + scroll), ents = bodies.scene.entities, ids = drawOrder(ents), extra = reach / (bodies.pxPerMetre || 1);
    for (let i = ids.length - 1; i >= 0; i--) {
      const c = ents[ids[i]]?.components;
      if (!c || c.graphic?.visible === false || c.ttFx?.screen === true) continue;
      // (a long page has many texts: one that is nowhere near is not asked)
      if (scrolls && c.box && c.transform?.pos && Math.abs(num(c.transform.pos.y, 0) - p.y) > (Math.abs(num(c.box.width, 0)) + Math.abs(num(c.box.height, 0)) + 2 * Math.abs(num(c.box.offset?.y, 0))) * Math.abs(num(c.transform.scale, 1)) + extra) continue;
      if (pointInColliders(bodies.scene, ids[i], p, extra)) return ids[i];
    }
    return null;
  }
  const listening = () => playing && built; // (a stage stopped to be stepped by hand still hears the hand)
  function down(e) {
    if (!listening()) return;
    const q = at(e);
    if (scrolls && q.x >= scroller.clientWidth) return; // (a press on the scrollbar is the scrollbar's)
    on.gesture?.(e); // (sound starts on a touch)
    finger = e.pointerType === 'touch';
    here();
    if (scrolls) scroller.focus({ preventScroll: true }); // (the keys scroll the page that was last pressed)
    try { host.setPointerCapture(e.pointerId); } catch (_) {}
    pointers.set(e.pointerId, { id: e.pointerId, ...q, down: true });
    // a finger is less exact than a mouse: it takes what is near it
    const part = partAt(q.x, q.y) || (e.pointerType === 'touch' ? partAt(q.x, q.y, 14) : null);
    presses.set(e.pointerId, { part, x: q.x, y: q.y, t: performance.now(), moved: 0 });
    // (size, first: how big the browser says the finger is, and whether it is the first one down: js/tt/finger.js)
    on.press?.({ part, pointer: e.pointerId, ...bodies.toWorld(q.x, q.y + scroll), px: q, button: e.button || 0, touch: finger, size: { w: num(e.width, 0), h: num(e.height, 0) }, first: e.isPrimary === true });
    e.preventDefault();
  }
  // a finger on a text that answers it takes the text; anywhere else on a long page it scrolls the page
  function touched(e) {
    if (!scrolls || !listening() || !e.cancelable) return;
    here();
    for (const t of e.changedTouches) { const q = at(t), part = partAt(q.x, q.y) || partAt(q.x, q.y, 14); if (part && opts.answers?.(part, q)) { e.preventDefault(); return; } }
  }
  function move(e) {
    if (!listening()) return;
    const p = pointers.get(e.pointerId), q = at(e), pr = presses.get(e.pointerId);
    if (p) { p.x = q.x; p.y = q.y; } else if (e.pointerType === 'mouse') pointers.set(e.pointerId, { id: e.pointerId, ...q, down: false });
    if (e.pointerType === 'mouse') { here(); mouseAt = q; hover = partAt(q.x, q.y); }
    if (pr) pr.moved = Math.max(pr.moved, Math.hypot(q.x - pr.x, q.y - pr.y));
    on.move?.({ pointer: e.pointerId, px: q, down: Boolean(p?.down), touch: e.pointerType === 'touch' }); // (every move the page hears, the mouse's with no button too)
  }
  function up(e) {
    const p = pointers.get(e.pointerId), pr = presses.get(e.pointerId);
    if (p) { if (e.pointerType === 'mouse' && e.type === 'pointerup') { p.down = false; Object.assign(p, at(e)); } else pointers.delete(e.pointerId); }
    if (!pr) return;
    presses.delete(e.pointerId);
    if (!listening()) return;
    const q = at(e), w = bodies.toWorld(q.x, q.y + here());
    on.release?.({ part: pr.part, pointer: e.pointerId, ...w, px: q, cancelled: e.type === 'pointercancel' });
    if (e.type === 'pointerup' && pr.moved < TAP_PX && performance.now() - pr.t < TAP_MS) on.tap?.({ part: pr.part, pointer: e.pointerId, ...w, px: q });
  }
  host.addEventListener('pointerdown', down);
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', up);
  host.addEventListener('touchstart', touched, { passive: false });
  const leave = e => { if (!pointers.get(e.pointerId)?.down) pointers.delete(e.pointerId); if (e.pointerType === 'mouse') { hover = null; mouseAt = null; } };
  host.addEventListener('pointerleave', leave);
  const noMenu = e => { if (playing) e.preventDefault(); };
  host.addEventListener('contextmenu', noMenu);

  // ── the clock ──
  function tick() {
    if (bodies.pending) return;
    const t0 = performance.now();
    here();
    on.before?.(1 / TICK); // (the blocks: what they change, this tick's physics sees)
    if (!built || bodies.pending) return;
    settle();
    // (the engine reads the fingers on the page: as far down it as it has been scrolled)
    bodies.tick(1 / TICK, scroll ? [...pointers.values()].map(q => ({ ...q, y: q.y + scroll })) : [...pointers.values()]);
    perf.tick[tickNo % 240] = performance.now() - t0;
    tickNo++;
  }
  function loop(now) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (!alive || paused) return;
    if (!host.isConnected) { destroy(); return; }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    raf = requestAnimationFrame(loop);
    if (!resize()) return;
    if (playing) {
      acc += dt * TICK; let n = 0;
      while (acc >= 1 && n < 2) { acc -= 1; n++; tick(); } // at most two ticks a frame, as the engine's own player
      if (acc > 2) acc = 0;
      paint();
    } else if (dirty || draw.stale) { dirty = false; paint(); } // the page as it starts: drawn when something changed
  }
  raf = requestAnimationFrame(loop);

  function destroy() {
    if (!alive) return;
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    document.fonts?.removeEventListener?.('loadingdone', fontsIn);
    host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move);
    host.removeEventListener('pointerup', up); host.removeEventListener('pointercancel', up);
    host.removeEventListener('pointerleave', leave); host.removeEventListener('contextmenu', noMenu);
    host.removeEventListener('touchstart', touched);
    scroller.removeEventListener('scroll', scrolled); scroller.remove(); host.classList.remove('tt-scrolls');
    draw.destroy();
  }

  const mean = (a, count) => { const n = Math.min(count, 240); if (!n) return 0; let s = 0; for (let i = 0; i < n; i++) s += a[i]; return s / n; };
  return {
    destroy,
    // a new document (an edit, an undo): the page builds again as it starts
    setDoc(next, page = pageId) { doc = next; pageId = doc?.scenes?.[page] ? page : doc?.root; built = false; W = 0; resize(); },
    setPage(id) { if (!doc?.scenes?.[id]) return false; pageId = id; built = false; W = 0; resize(); on.page?.(id); return true; },
    page: () => pageId, doc: () => doc,
    // playing: the clock runs and the page answers a touch. Not playing: the page as it starts, still.
    setPlaying(yes) { yes = Boolean(yes); if (yes === playing) return; playing = yes; if (built) { bodies.restart(); fresh(); } },
    playing: () => playing,
    restart() { if (built) { bodies.restart(); fresh(); } },
    setLang(l) { lang = l === 'en' ? 'en' : 'es'; layouts.clear(); dirty = true; },
    lang: () => lang,
    redraw() { dirty = true; },
    // the page's look as it is now (the blocks change it: js/tt/rules.js PAPER)
    look: () => look,
    // was the last press a finger's (not the mouse's)?
    touch: () => finger,
    // every pointer on the page, in its metres
    pointersWorld: () => { here(); return [...pointers.values()].map(p => ({ id: p.id, ...bodies.toWorld(p.x, p.y + scroll), down: p.down })); },
    // one of them, on the screen (CSS px)
    pointer: id => { const p = pointers.get(id); return p ? { sx: p.x, sy: p.y, down: p.down } : null; },
    // a new part on the running page (a copy a block makes), and one taken off it
    spawn(components, like = 'texto') { if (!built) return null; const id = freshId(bodies.scene.entities, like); bodies.scene.entities[id] = { id, components }; return id; },
    remove(id) { if (built && bodies.scene.entities[id]) { delete bodies.scene.entities[id]; layouts.delete(id); plans.delete(id); } },
    // a part as the document has it (a copy)
    original: id => { const c = entitiesOf(doc, pageId)[id]?.components; return c ? structuredClone(c) : null; },
    // the running scene: its parts are read and changed in place (the blocks do)
    bodies: () => bodies, scene: () => bodies.scene, world: () => world,
    // its text parts, in the order they are drawn (the last is on top)
    textIds: () => (built ? drawOrder(bodies.scene.entities) : []),
    partAt, layoutOf: id => { const c = bodies.scene.entities[id]?.components; return c?.ttText ? layoutOf(id, c.ttText, c) : null; },
    measure: (font, ch) => measure(font, ch),
    // what the page itself says (js/tt/text-part.js measurer): of a font at a size, { line, up, down } in CSS px;
    // of a text's width in a box of its own at a size; and how many of its own pixels a CSS px has
    face: (font, px) => (measure.face ? measure.face(font, px) : null), wide: (font, px, text) => (measure.box ? measure.box(font, px, text) : null), grid: () => (measure.grid ? measure.grid() : 1),
    toWorld: (x, y) => bodies.toWorld(x, y), toPx: (x, y) => bodies.toPx(x, y),
    // a place of the page on the screen (CSS px), as far down as the page has been scrolled; and a place of the
    // screen in the page's metres as if it had not been (where a text that stays on the screen is put: ttFx.screen)
    toScreen(x, y) { const p = bodies.toPx(x, y); return { x: p.x, y: p.y - here() }; },
    fromScreen: (x, y) => bodies.toWorld(x, y),
    // a page that scrolls: how far down it is, and where its column of texts ends counted from the top of the
    // screen before any scrolling (metres); its column ({ top, bottom }, the page's metres); and a way to send it somewhere
    reach: () => { const ppm = bodies.pxPerMetre || 1; return { scroll: here() / ppm, end: col && built ? bodies.toPx(0, col.bottom).y / ppm : 0 }; },
    column: () => col,
    scrollTo(m) { if (scrolls) { scroller.scrollTop = m * (bodies.pxPerMetre || 1); dirty = true; } },
    // what shows of the page's world, in its metres: the page itself is the middle PAGE_M of it
    visible() { const a = bodies.toWorld(0, here()), b = bodies.toWorld(W, H + scroll); return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) }; },
    // for the part tools (js/draw-edit.js, js/draw-view.js): as js/objects.js gives them
    stage: () => { if (!doc) return null; const [s, , , , x, y] = editView || [1, 0, 0, 1, 0, 0]; return { layout: layoutName, k: k * s, ox: ox * s + x, oy: oy * s + y, parX: 0, parY: 0, W, H, doc }; },
    setView(matrix) { editView = matrix && matrix.join() !== '1,0,0,1,0,0' ? matrix.slice() : null; dirty = true; },
    setHidden(ids) { unseen = ids?.size ? new Set(ids) : null; dirty = true; },
    editScenes() {
      const page = built && doc.scenes[pageId], d = page?.draw;
      if (!d) return [];
      const ents = entitiesOf(doc, pageId), settings = d.settings || {}, assets = doc.assets || {};
      return bodies.items(editView).map(it => ({ sceneId: pageId, path: it.path, scenePath: it.scenePath, own: it.own, prefix: it.prefix, toPx: it.toPx, root: d.root, scenes: d.scenes, fileScenes: d.scenes, entities: ents, settings, fileEntities: ents, fileSettings: settings, patch: null, assets, fileAssets: assets }));
    },
    // tests: stop the clock, then run exactly n ticks and draw once
    pause() { paused = true; if (raf) cancelAnimationFrame(raf); raf = 0; },
    resume() { if (!paused) return; paused = false; last = performance.now(); loop(last); },
    step(n = 1) { if (!resize() || bodies.pending) return false; for (let i = 0; i < n; i++) tick(); paint(); return true; },
    press(x, y, isDown = true) { if (isDown === null) pointers.delete(-1); else pointers.set(-1, { id: -1, x, y, down: isDown }); },
    debug: () => ({
      W, H, DPR, k, scroll, long, col, page: pageId, playing, built, ticks: tickNo, frames, kind: draw.kind, letters: draw.letters, parts: bodies.count, pxPerMetre: bodies.pxPerMetre,
      tickMs: +mean(perf.tick, tickNo).toFixed(3), drawMs: +mean(perf.draw, perf.n).toFixed(3), skipped,
      poses: Object.fromEntries(Object.entries(bodies.scene.entities).filter(([, e]) => e.components.ttText && e.components.transform).map(([id, e]) => [id, [+e.components.transform.pos.x.toFixed(4), +e.components.transform.pos.y.toFixed(4), +num(e.components.transform.rotation, 0).toFixed(2)]]))
    })
  };
}
