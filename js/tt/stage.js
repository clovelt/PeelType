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
// while it moves too, not only once it has stopped); dx, dy (it is seen that many metres to the right of and
// below where it is); on: "another part" (it lies on that text: it is seen only as much as that one is, and
// moved as that one is seen moved). A text's loose letters may also have `drop`: metres each is seen below
// where it was set, added after it is set on its pixels (a letter that a web page moves on a layer of its own).
// A text in an outline (ttText.outline) has its letters where its layout puts them, and asks no page for its lines.
// A text in cells (ttText.cols) is drawn as a canvas draws a picture of each letter by its middle: where it
// falls, to no pixel, at rest or not.
// A picture of letters (ttText.art) is put as a page puts a <pre> (drawPre below); what a part's `ttFx.over`
// says is laid over it: { serial, rows: Map(line → [[column, letter, tone]…]) } (js/tt/text-part.js layoutArt).
// A part with `ttSpot: { r, label }` is pressed as a button is: a round place r metres across, at the part's own
// place, that a real <button> stands on, so a click, a finger and the keys (Tab, then Enter or Space) all
// press it and a screen reader says its label; pressed, the part is tapped (on.tap). Its ring, when the keys
// are on it, is the colour of the part's text.
// The page as it is now (look) says, beside its colours: scroll ('off', 'on', or 'bare': it scrolls and shows
// no scrollbar), long (metres the page is long when it scrolls; 0: as long as its texts make it) and cursor
// ('show', 'hand', 'hide', 'updown'). The blocks change them (js/tt/rules.js PAPER).
// camx, camy: the point of the page that is in the middle of the screen (metres from the page's own middle,
// y up). Once a block has said where (look.sheet), the page is a sheet moved under the screen, as a web page's
// layer is: its texts are set on the sheet's own pixels (a page of real size has them on its sketch's; any
// other, on the screen's when the camera is at its middle) and the whole sheet is then moved, by fractions of a
// pixel too: drawn moved by whole pixels, and the canvas itself moved by what is left over (the browser blurs
// the whole picture once, as it does a page's layer). A text that is on the screen (ttFx.screen) is not on the sheet.
// A text may name families of letters that a stylesheet of the game brings (settings.tt.fonts). Until one has
// arrived the text is set in the families that follow it in its list, as a web page sets it meanwhile, and for
// good if it never does.
// A part with `ttField: { cols, margin, enter, focus }` is a text the player writes in. A real box of text that
// can be written in stands for it, set as a web page sets one: in a box as big as the page, `margin` metres
// from its edges, where the part is (a part at the page's middle is in the middle of the screen; its lines are
// set from the middle, the left or the right as the text is aligned, and it hangs by its middle, its top or its
// bottom), no wider than `cols` letters (0: than the text's own line width). Its letters, its caret, its
// selection and the keyboard are the browser's; nothing of it is drawn on the canvas. What is written in it is
// what the part says, and a block that writes the part's text writes it there, with the caret after it.
// enter: false: Enter does not break its line; focus: true: it has the keys when the page starts. When what is
// written no longer fits the screen, the layer the fields are in scrolls, as a page would.
// on.key({ key, field }): a key went down on the page; on.keyup({ key, field }): it came up. field: the text it
// was typed in, if it was typed in one.
// For the part tools (js/draw-edit.js): editScenes(), setView(matrix), setHidden(ids), like js/objects.js.

import { createLetterWorld } from '../letter-world.js';
import { createBodyHost } from '../body-host.js';
import { pickLayout, stageFit, resolveWorld, drawEntityMat, matMul, pickText } from '../world-doc.js';
import { pointInColliders } from '../body-systems.js';
import { createTextDraw, MOVING, SIZED, REST } from './text-draw.js';
import { layoutText, footOf, pageLine, measurer, cssColor, cssColorA, boxFor, fontFamily, NOMINAL } from './text-part.js';
import { pageLook, entitiesOf } from './doc.js';
import { freshId } from '../draw-edits.js';
import { EASES } from './ease.js';
import { settleFlow } from './flow.js';

const TICK = 60, SUBSTEPS = 32; // the draw engine's own step
// what of a text, besides what it says, its letters are laid out from
const LAID = ['size', 'font', 'weight', 'italic', 'align', 'width', 'leading', 'hang', 'fill', 'wrap', 'cols', 'rows', 'outline', 'seen', 'art', 'first', 'apart'];
const CURSORS = { hide: 'none', hand: 'pointer', updown: 'ns-resize' };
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
  const look = { bg: '#ffffff', ink: '#000000', shake: 0, cursor: 'show', scroll: 'off', long: 0, camx: 0, camy: 0, sheet: false };
  let shownBg = '', shownCursor = null, hover = null, finger = false, mouseAt = null; // hover: the text under the mouse; finger: the last press was a finger's
  // a page that scrolls: how far down it is (CSS px), what it asks for (page.tt.scroll), the width its
  // scrollbar leaves, its column of texts ({ top, bottom }, metres) and how long it is in all (CSS px)
  let scrolls = false, bare = false, scroll = 0, scrollSpec = null, cw = 0, col = null, long = -1, wantScroll = null; // wantScroll: where it has been sent, once it is as long as it is to be
  let realSize = false; // a page of real size (page.tt.fit 'px')

  const world = createLetterWorld({ gravity: 0, substeps: SUBSTEPS, sleep: false });
  const bodies = createBodyHost({ world, audio: opts.audio || null, onRestart: () => fresh() });
  const draw = createTextDraw(host, { order: opts.order, own: font => made(font) });
  // The browser scrolls a long page itself: an empty box over the letters, as long as the page, takes the
  // wheel, the finger, the keys and the scrollbar, and the letters are drawn where it has got to.
  const scroller = document.createElement('div'), filler = document.createElement('div');
  scroller.className = 'tt-scroll'; scroller.tabIndex = -1; scroller.hidden = true; filler.className = 'tt-more';
  scroller.appendChild(filler); host.appendChild(scroller);
  const here = () => (scroll = scrolls ? scroller.scrollTop : 0);
  // the page seen from somewhere else: CSS px its sheet is moved by, across and down; and a place of the screen
  // (CSS px) on the page (metres), as far as the page has been scrolled and moved
  const panX = () => (look.sheet ? -num(look.camx, 0) * (bodies.pxPerMetre || 1) : 0), panY = () => (look.sheet ? num(look.camy, 0) * (bodies.pxPerMetre || 1) : 0);
  const toPage = (x, y) => (look.sheet ? bodies.toWorld(x - panX(), y - panY() + scroll) : bodies.toWorld(x, y + scroll));
  const scrolled = () => { dirty = true; if (mouseAt) { here(); hover = partAt(mouseAt.x, mouseAt.y); } };
  scroller.addEventListener('scroll', scrolled, { passive: true });
  const pointers = new Map(); // id → { id, x, y, down } in CSS px of the host, as the engine reads them
  const presses = new Map();  // id → { part, x, y, t, moved } of each press that began on the page
  const perf = { tick: new Float64Array(240), draw: new Float64Array(240), n: 0 };

  // ── letters: measured once per font, laid out once per text ──
  // (a face a game's stylesheet brings may shape a word as a whole: js/tt/text-part.js measure.joins)
  const fresh1 = () => { const m = measurer(document.createElement('canvas').getContext('2d')); m.shapes = font => { const known = webFamilies(); return Boolean(known && known.size) && font.replace(/^.*?\dpx\s+/, '').split(',').some(f => known.has(bare1(f).toLowerCase())); }; return m; };
  let measure = fresh1();
  const layouts = new Map(); // part id → its letters laid out, with what they were laid out from
  const say = typeof opts.say === 'function' ? opts.say : null;
  let serial = 0;
  // ── families of letters that come from the web ──
  // (the text is set without the ones that have not arrived, and asks for them: when one arrives it is set again)
  let webN = -1, web = null;
  const madeUp = new Map(); // font → does the browser make its bold or its slant up? (made(), below)
  const wanted = new Set();
  const bare1 = s => s.trim().replace(/^["']|["']$/g, '');
  function webFamilies() {
    const fs = document.fonts;
    if (!fs || fs.size === webN) return web;
    webN = fs.size; web = new Set(); madeUp.clear();
    for (const f of fs) web.add(bare1(f.family).toLowerCase());
    return web;
  }
  // A family from the web may not have the weight or the slant a text asks for: the browser then makes the bold
  // or the slant up. (Of the faces a computer has, nothing is known: they are taken to have what is asked.)
  function made(font) {
    let v = madeUp.get(font);
    if (v !== undefined) return v;
    v = false;
    const known = webFamilies(), m = /^(italic\s+)?(\d+)\s+[\d.]+px\s+(.*)$/.exec(font);
    if (m && known && known.size) {
      const first = bare1(m[3].split(',')[0]).toLowerCase();
      if (known.has(first)) {
        let heavy = false, slanted = false;
        for (const f of document.fonts) {
          if (bare1(f.family).toLowerCase() !== first) continue;
          if (Math.max(...String(f.weight).split(/\s+/).map(w => (w === 'bold' ? 700 : w === 'normal' ? 400 : Number(w) || 400))) >= 600) heavy = true;
          if (f.style && f.style !== 'normal') slanted = true;
        }
        v = (Number(m[2]) >= 600 && !heavy) || (Boolean(m[1]) && !slanted);
      }
    }
    if (madeUp.size > 400) madeUp.clear();
    madeUp.set(font, v);
    return v;
  }
  function faceNow(t, text) {
    const known = webFamilies();
    if (!known || !known.size) return t.font;
    const list = fontFamily(t).split(',').map(x => x.trim()).filter(Boolean);
    let cut = false;
    for (let i = 0; i < list.length; i++) {
      if (!known.has(bare1(list[i]).toLowerCase())) continue;
      const font = `${t.italic ? 'italic ' : ''}${num(t.weight, 400)} 20px ${list[i]}`, what = text || ' ';
      let there = true;
      try { there = document.fonts.check(font, what); } catch (_) {}
      if (there) continue;
      const key = font + '|' + what;
      if (!wanted.has(key)) {
        if (wanted.size > 800) wanted.clear();
        wanted.add(key);
        document.fonts.load(font, what).then(() => { if (alive) { layouts.clear(); dirty = true; } }, () => {});
      }
      list[i] = ''; cut = true;
    }
    return cut ? list.filter(Boolean).join(', ') || 'sans-serif' : t.font;
  }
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
      const face = faceNow(t, text);
      L.layout = layoutText(text === t.text && face === t.font ? t : { ...t, text, font: face }, measure, lang);
      L.layout.serial = ++serial;
      // the part is picked and collides by its box: it is as big as the text it shows on this screen, with this screen's fonts
      if (c?.box) { const b = boxFor(L.layout); c.box.width = b.width; c.box.height = b.height; c.box.offset = b.offset; }
    }
    return L.layout;
  }
  // a font that arrives changes every width
  const fontsIn = () => { measure = fresh1(); layouts.clear(); dirty = true; on.fonts?.(); };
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
    look.bg = own.bg; look.ink = own.ink; look.shake = 0; look.cursor = CURSORS[own.cursor] ? own.cursor : 'show';
    scrollSpec = own.scroll !== null && typeof own.scroll === 'object' ? own.scroll : null;
    look.scroll = scrollSpec ? (scrollSpec.bar === false ? 'bare' : 'on') : 'off'; look.long = 0; wantScroll = null;
    look.camx = 0; look.camy = 0; look.sheet = false; look.settled = 0;
    if (scrolls) scroller.scrollTop = 0;
    scroll = 0; col = null; long = -1;
    layouts.clear(); plans.clear(); pointers.clear(); presses.clear(); hover = null;
    acc = 0; tickNo = 0; dirty = true;
    on.fresh?.();
    settle();
    // the texts that are written in: as the page starts, and the one that has the keys
    if (fieldPartIds.length || fields.size) {
      syncFields();
      if (playing) for (const id of fieldPartIds) if (bodies.scene.entities[id]?.components.ttField?.focus === true) { fields.get(id)?.el.focus(); break; }
    }
  }
  function resize() {
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 3); // (text is drawn at the screen's own pixels, as the page's own is)
    // (a page scrolls when its document says so, and from then on when its look does: a block may let it loose)
    const page = doc?.scenes?.[pageId], sc = page?.tt?.scroll, is = built ? look.scroll === 'on' || look.scroll === 'bare' : sc !== null && typeof sc === 'object';
    const noBar = built ? look.scroll === 'bare' : is && sc.bar === false;
    if (is !== scrolls) {
      scrolls = is; scroller.hidden = !is; host.classList.toggle('tt-scrolls', is); long = -1;
      if (is && built) { scroller.scrollTop = 0; scroller.focus({ preventScroll: true }); fitScroll(); } // (let loose while it plays: the keys scroll it at once)
    }
    if (noBar !== bare) { bare = noBar; scroller.classList.toggle('tt-bare', bare); }
    const nc = scrolls ? scroller.clientWidth || nw : nw; // (a page that scrolls is what its scrollbar leaves of the screen)
    if (nw === W && nh === H && nc === cw && dpr === DPR && built) return true;
    W = nw; H = nh; DPR = dpr; cw = nc;
    if (!page) return false;
    layoutName = pickLayout(page.stage, W, H);
    const fit = stageFit(page.stage, layoutName, W, H);
    k = fit.k; ox = fit.ox; oy = fit.oy; dirty = true;
    // a page of real size (page.tt.fit 'px'): a metre is a hundred px on any screen, the page's middle in the screen's
    realSize = page.tt?.fit === 'px';
    if (realSize) { const sk = Array.isArray(page.stage?.sketch) ? page.stage.sketch : [1000, 1000]; k = 1; ox = (cw - sk[0]) / 2; oy = (H - sk[1]) / 2; }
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
    const h = Math.round((look.long > 0 ? look.long * (bodies.pxPerMetre || 1) : Math.max(H, end + Math.max(0, num(scrollSpec?.past, 1)) * H)) * 64) / 64;
    if (h !== long) {
      long = h; filler.style.height = h + 'px'; dirty = true;
      if ((scroller.clientWidth || W) !== cw) resize(); // (its scrollbar has come or gone: the page is that much narrower or wider)
    }
    if (wantScroll !== null) { scroller.scrollTop = wantScroll; wantScroll = null; dirty = true; }
  }

  // ── drawing: every text part's letters, where the engine has the part ──
  // the scene's parts in the order they are drawn: the page's own order, `graphic.order` first when a part has one
  // (and, in the order the page keeps them, the ones that stand one under another: js/tt/flow.js)
  let orderSig = '', order = [], flowIds = [], spotIds = [], fieldPartIds = [];
  function drawOrder(ents) {
    const ids = Object.keys(ents), sig = ids.length + ':' + ids[ids.length - 1];
    if (sig !== orderSig) {
      orderSig = sig;
      const texts = ids.filter(id => ents[id].components.ttText);
      order = texts.map((id, i) => ({ id, i, o: num(ents[id].components.graphic?.order, 0) })).sort((a, b) => a.o - b.o || a.i - b.i).map(x => x.id);
      flowIds = texts.filter(id => ents[id].components.ttFlow);
      spotIds = ids.filter(id => ents[id].components.ttSpot);
      fieldPartIds = texts.filter(id => ents[id].components.ttField);
    }
    return order;
  }
  // What each text looked like in the frame before. From it: a frame in which nothing has changed is not drawn
  // at all (the canvas keeps its picture); a text that is where and as it was is drawn at rest (sharp, on whole
  // pixels: js/tt/text-draw.js), one that only moves keeps its letters' size. A page that scrolls moves its
  // texts by whole pixels of the screen, as a browser does: they stay at rest while it goes by.
  const NV = 21;
  const plans = new Map(); // part id → what it looked like when it was last seen
  let shownNow = [], planN = -1, paintNo = 0, lastW = 0, lastH = 0, lastInk = '', lastScroll = 0, lastSX = 0, lastSY = 0, lastFX = 0, lastFY = 0, fixedSeen = false, moved = '', movedOn = null, rimOn = 0, lastRim = 0, skipped = 0;
  let gX = 0, gY = 0, laid = -1, lastGX = 0, lastGY = 0; // where the sheet's own pixels are, against the page's (and which settling put them there)
  const pack = c => Math.round(255 * c[0]) * 65536 + Math.round(255 * c[1]) * 256 + Math.round(255 * c[2]) + Math.round(1000 * num(c[3], 1)) * 16777216;
  function paint() {
    const t0 = performance.now();
    if (!playing) settle();
    const it = bodies.items(editView)[0];
    if (look.bg !== shownBg) host.style.background = shownBg = look.bg;
    // the pointer: hidden when a block says so; a hand over a text that answers a touch
    const hc = playing && hover ? bodies.scene.entities[hover]?.components : null;
    const cur = !playing ? '' : CURSORS[look.cursor] || (hc && opts.answers?.(hover, mouseAt) ? (hc.draggable || hc.ttDoes ? 'grab' : 'pointer') : 'default');
    if (cur !== shownCursor) host.style.cursor = shownCursor = cur;
    if (spotIds.length || spots.size) syncSpots();
    if (fieldPartIds.length || fields.size) syncFields();
    const w = Math.round(W * DPR), h = Math.round(H * DPR), ink = look.ink, now = Math.floor(performance.now() / 90), sd = Math.round(here() * DPR);
    // a page that is a sheet: where its own pixels are when the camera is at its middle (a page of real size has
    // them on its sketch's: half a pixel off the screen's when the window is an odd number of them wide), and how far it is moved now
    const sheet = look.sheet === true, offX = sheet && realSize ? ox * DPR - Math.floor(ox * DPR) : 0, offY = sheet && realSize ? oy * DPR - Math.floor(oy * DPR) : 0;
    // (the sheet is drawn moved by whole pixels of the screen; by the part of a pixel left over, the browser then
    // moves the whole picture, as it moves a page's own layer: what lies on what is piled up first, and all of it
    // is blurred once. A text that is on the screen and not on the sheet is drawn that much back.)
    // The sheet's own pixels are laid on the screen's where the camera is when the page first becomes a sheet, and
    // again each time a block settles it (rules.js, the paper's `settle`): there its texts are sharp, each on a
    // whole pixel of the screen up and down. Between those moments it is a picture that is moved: a browser
    // keeps what it has drawn of a layer marked as one that will move, and lays it anew only when it makes the
    // layer again.
    const tX = sheet ? panX() * DPR + offX : 0, tY = sheet ? panY() * DPR + offY : 0;
    if (!sheet) { gX = gY = 0; laid = -1; }
    else if (laid !== num(look.settled, 0)) { const part = v => { const f = v - Math.floor(v); return f > 1e-7 && f < 1 - 1e-7 ? f : 0; }; gX = part(tX); gY = part(tY); laid = num(look.settled, 0); }
    const sX = Math.floor(tX - gX + 1e-7), sY = Math.floor(tY - gY + 1e-7);
    const fX = tX - gX - sX > 1e-7 ? tX - gX - sX : 0, fY = tY - gY - sY > 1e-7 ? tY - gY - sY : 0;
    let n = 0, same = !draw.stale && w === lastW && h === lastH && ink === lastInk && sd === lastScroll && sX === lastSX && sY === lastSY && gX === lastGX && gY === lastGY && !(look.shake > 0) && (!fixedSeen || (fX === lastFX && fY === lastFY));
    // (a sheet's canvas is a pixel bigger all round: what the move uncovers at an edge is drawn too)
    const cv = draw.canvas, move = fX || fY ? 'translate(' + fX / DPR + 'px, ' + fY / DPR + 'px)' : '', rim = sheet ? 1 : 0;
    if (cv && (cv !== movedOn || move !== moved || rim !== rimOn)) {
      cv.style.transform = moved = move;
      if (rim !== rimOn || cv !== movedOn) { const st = cv.style, r = rim / DPR; st.left = st.top = rim ? -r + 'px' : ''; st.width = rim ? 'calc(100% + ' + 2 * r + 'px)' : ''; st.height = rim ? 'calc(100% + ' + 2 * r + 'px)' : ''; }
      movedOn = cv; rimOn = rim;
    }
    if (rim !== lastRim) same = false;
    fixedSeen = false;
    paintNo++;
    if (it) {
      const ents = bodies.scene.entities, ppm = bodies.pxPerMetre;
      // a page that trembles: the whole picture a little off, anew each frame
      const quake = look.shake > 0 ? look.shake * bodies.pxPerMetre : 0, M = quake ? matMul([1, 0, 0, 1, (Math.random() - 0.5) * 2 * quake, (Math.random() - 0.5) * 2 * quake], it.toPx) : it.toPx;
      const onSheet = offX || offY || gX || gY ? [M[0], M[1], M[2], M[3], M[4] + (gX - offX) / DPR, M[5] + (gY - offY) / DPR] : M;
      for (const id of drawOrder(ents)) {
        const c = ents[id]?.components, t = c?.ttText;
        if (!t || !c.transform || c.graphic?.visible === false || unseen?.has(id) || c.ttField) continue; // (a text that is written in is the browser's to show)
        const fx = c.ttFx, fixed = fx?.screen === true;
        // (a text that lies on another is seen as much as that one is, and moved as that one is seen moved)
        const under = fx && typeof fx.on === 'string' && fx.on !== id ? ents[fx.on]?.components : null;
        if (under && under.graphic?.visible === false) continue;
        const alpha = num(c.graphic?.opacity, 1) * num(t.opacity, 1) * (under ? num(under.graphic?.opacity, 1) * num(under.ttText?.opacity, 1) : 1);
        if (!(alpha > 0)) continue;
        // a long page: what is above or below the screen is neither laid out nor drawn
        if (scrolls && !fixed) {
          const q = c.transform.pos, b = c.box, y = M[1] * num(q?.x, 0) + M[3] * num(q?.y, 0) + M[5] - scroll;
          const far = (b ? (Math.abs(num(b.width, 0)) + Math.abs(num(b.height, 0)) + 2 * Math.abs(num(b.offset?.y, 0))) * Math.abs(num(c.transform.scale, 1)) * ppm : 0) + 60;
          if (y + far < 0 || y - far > H) continue;
        }
        const L = layoutOf(id, t, c), m = matMul(sheet && !fixed ? onSheet : M, drawEntityMat(c.transform)), s = L.size / NOMINAL;
        const sh = fx ? num(fx.shake, 0) : 0, mix = fx ? num(fx.scramble, 0) : 0, wide = 1 + (fx ? num(fx.spacing, 0) : 0);
        // the whole text from side to side (a page's own `shake` animation: out, across and back, so many times a second)
        const sway = fx && num(fx.sway, 0) > 0 ? fx.sway * swayAt((tickNo / TICK * num(fx.swayHz, 10)) % 1) : 0;
        const glow = num(t.glow, 0) > 0 ? Math.round(t.glow / L.size * NOMINAL * 100) / 100 : 0;
        let p = plans.get(id);
        if (!p) plans.set(id, p = { v: new Float64Array(NV), was: new Float64Array(NV), state: -1, drawn: -1, level: false, color: '', glowColor: '', L: null, seen: -1, off: 0, loose: null, blank: null, over: null });
        const known = p.seen === paintNo - 1; // (a text that was not there in the frame before is drawn at rest)
        p.seen = paintNo; p.off = fixed ? 0 : sd; p.sx = (fixed ? -fX : sX) + rim; p.sy = (fixed ? -fY : sY) + rim;
        if (fixed) fixedSeen = true;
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
        // seen a little off its place (and off as the text it lies on is)
        if (fx && (fx.dx || fx.dy)) { g4 += num(fx.dx, 0) * ppm; g5 += num(fx.dy, 0) * ppm; }
        if (under?.ttFx && (under.ttFx.dx || under.ttFx.dy)) { g4 += num(under.ttFx.dx, 0) * ppm; g5 += num(under.ttFx.dy, 0) * ppm; }
        v[0] = g0 * DPR * s; v[1] = g1 * DPR * s; v[2] = g2 * DPR * s; v[3] = g3 * DPR * s; v[4] = g4 * DPR; v[5] = g5 * DPR;
        v[6] = L.serial; v[7] = sh; v[8] = mix; v[9] = mix > 0 ? now : 0; v[10] = wide; v[11] = sway;
        v[12] = alpha; v[13] = Array.isArray(t.color) ? pack(t.color) : -1; v[14] = glow; v[15] = glow && Array.isArray(t.glowColor) ? pack(t.glowColor) : -1;
        v[16] = v[0] * v[3] - v[1] * v[2]; // (its size on the screen, squared: a text that only turns keeps it)
        p.loose = fx && fx.loose && fx.loose.n > 0 ? fx.loose : null;
        v[17] = p.loose ? p.loose.serial : 0;
        p.blank = fx && fx.blank && fx.blank.on ? fx.blank : null;
        v[18] = p.blank ? p.blank.serial : 0;
        p.over = L.pre && fx && fx.over ? fx.over : null;
        v[19] = p.over ? p.over.serial : 0;
        v[20] = glow ? Math.max(1, Math.round(num(t.glows, 1))) : 1;
        const sharp = (fx ? fx.sharp === true : false) || Boolean(L.pre); // (a picture of letters is always put as a page puts it)
        // as it was? where it is and its letters (0 to 11, and 17), then its look (12 to 15, and which letters are there: 18)
        // level: upright, as wide as it is tall, and no higher or lower than it was (it may go from side to side)
        let still = !(sh > 0), sized = true, eq = false, level = still && !L.cells && v[1] === 0 && v[2] === 0 && v[0] > 0 && v[3] > 0 && Math.abs(v[0] - v[3]) <= 1e-9 * v[0];
        if (known) {
          sized = Math.abs(v[16] - old[16]) <= 1e-6 * Math.abs(v[16]);
          if (level && !sharp) level = v[0] === old[0] && v[3] === old[3] && v[5] === old[5] && v[6] === old[6];
          if (v[17] !== old[17]) still = false;
          for (let i = 0; still && i < 12; i++) if (v[i] !== old[i]) still = false;
          eq = still && v[18] === old[18] && v[19] === old[19] && v[20] === old[20];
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
    planN = n; lastW = w; lastH = h; lastInk = ink; lastScroll = sd; lastSX = sX; lastSY = sY; lastFX = fX; lastFY = fY; lastRim = rim; lastGX = gX; lastGY = gY;
    draw.begin(w + 2 * rim, h + 2 * rim);
    for (let j = 0; j < n; j++) {
      const p = shownNow[j], off = p.off, v = p.v, L = p.L, a = v[0], b = v[1], cc = v[2], d = v[3], e = v[4], f = v[5], sh = v[7], mix = v[8], wide = v[10], sway = v[11], alpha = v[12];
      draw.shift(p.sx, p.sy);
      if (L.pre) { drawPre(p, ink, h); p.drawn = p.state; continue; }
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
      draw.run(L.font, p.color || ink, a * own, b * own, cc * own, d * own, p.state, v[14], v[14] ? p.glowColor || ink : '', L.shown > 0, v[20]);
      const drop = loose && loose.drop ? loose.drop : null, perM = bodies.pxPerMetre * DPR;
      p.drawn = p.state;
      let k = 0, line = -1, floor = 0, at = -1;
      // what the blocks do to its letters (js/tt/rules.js PROPS): each trembles, some swap, all spread
      for (const g of L.glyphs) {
        at++;
        if (g.space || (blank && blank[at])) continue;
        // a letter that has come loose is where it has got to, turned about its own middle
        if (at < free) {
          const th = loose.turn ? loose.turn[at] : 0, lx = loose.x[at], ly = loose.y[at], low = drop ? drop[at] * perM : 0;
          if (low) draw.shift(p.sx, p.sy + low);
          if (th !== 0) { const co = Math.cos(th), si = Math.sin(th), x = lx - si * foot, y = ly + co * foot; draw.put(g.ch, ax * x + cx * y + e, bx * x + dx * y + f - off, alpha, co, si); }
          else { const y = ly + foot; draw.put(g.ch, ax * lx + cx * y + e, bx * lx + dx * y + f - off, alpha); }
          if (low) draw.shift(p.sx, p.sy);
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

  // A picture of letters at rest, upright and at the size it was set for is put as a page puts a <pre>: the left
  // of the block on a sixty-fourth of a pixel of the page's own (what is over, cut off), its lines a pitch apart and each on the row of
  // pixels a page would put it on, every letter starting where its run has it (text-part.js layoutArt), and one
  // run of the drawer for each tone. Turned, scaled or on the move, its letters go where the part's frame takes them.
  const pens = []; // tone → [letter, where it is, its line, …] of the picture being drawn
  function drawPre(p, ink, h) {
    const L = p.L, P = L.pre, v = p.v, a = v[0], b = v[1], cc = v[2], d = v[3], e = v[4], f = v[5], alpha = v[12], off = p.off;
    const S = P.set(p.over), em = a * NOMINAL / DPR, paged = p.level && p.state === REST && P.exact && Math.abs(em - P.px) <= 1e-6 * P.px;
    for (let i = 0; i < pens.length; i++) if (pens[i]) pens[i].length = 0;
    if (paged) {
      const face = measure.face ? measure.face(L.font, em) : null, grid = face && measure.grid ? measure.grid() : 1;
      const G = 64 * (measure.grid ? measure.grid() : 1); // (a sixty-fourth of the page's own pixels)
      const left = Math.floor((e / DPR - S.width / 2) * G + 1e-6) / G, top = Math.round((f / DPR + P.top) * 64) / 64, foot = footOf(L) * P.px;
      for (let n = 0; n < S.rows.length; n++) {
        const y = (face ? pageLine(top + (n + 0.5) * P.pitch, P.pitch, face, grid) : top + (n + 0.5) * P.pitch + foot) * DPR - off;
        if (y < -P.px * DPR || y > h + P.px * DPR) continue; // (a line that is not on the screen)
        const r = S.rows[n], chars = r.chars, tones = r.tones, base = r.base, xs = r.xs;
        for (let x = 0; x < P.cols; x++) { const ch = chars[base + x]; if (ch !== ' ') (pens[tones[base + x]] ||= []).push(ch, (left + xs[x]) * DPR, y); }
      }
      const s = P.cut * DPR / NOMINAL;
      for (let tone = 0; tone < pens.length; tone++) {
        const q = pens[tone]; if (!q || !q.length) continue;
        const k = P.look(tone);
        draw.run(k.font, k.color || p.color || ink, s, 0, 0, s, REST, 0, '', true);
        for (let i = 0; i < q.length; i += 3) draw.pen(q[i], q[i + 1], q[i + 2], alpha);
      }
      return;
    }
    // (metres from the part's own place, y down: a letter by the middle of its cell)
    const u = NOMINAL / L.size, ax = a * u, bx = b * u, cx = cc * u, dx = d * u, M = P.px / L.size, foot = footOf(L) * L.size;
    for (let n = 0; n < S.rows.length; n++) {
      const r = S.rows[n], ym = (P.top + (n + 0.5) * P.pitch) / M + foot;
      for (let x = 0; x < P.cols; x++) {
        const ch = r.chars[r.base + x]; if (ch === ' ') continue;
        const xm = ((r.xs[x] + (x + 1 < P.cols ? r.xs[x + 1] : r.width)) / 2 - S.width / 2) / M;
        (pens[r.tones[r.base + x]] ||= []).push(ch, ax * xm + cx * ym + e, bx * xm + dx * ym + f - off);
      }
    }
    for (let tone = 0; tone < pens.length; tone++) {
      const q = pens[tone]; if (!q || !q.length) continue;
      const k = P.look(tone);
      draw.run(k.font, k.color || p.color || ink, a * P.share, b * P.share, cc * P.share, d * P.share, p.state, 0, '', P.exact);
      for (let i = 0; i < q.length; i += 3) draw.put(q[i], q[i + 1], q[i + 2], alpha);
    }
  }

  // ── spots: the parts that are pressed as a button is (ttSpot) ──
  const spots = new Map(); // part id → { el, left, top, size, hidden, label, color }
  function syncSpots() {
    const ents = built ? bodies.scene.entities : {}, ppm = bodies.pxPerMetre || 1;
    for (const id of spotIds) {
      const c = ents[id]?.components, sp = c?.ttSpot;
      if (!sp || !c.transform?.pos) continue;
      let o = spots.get(id);
      if (!o) {
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'tt-spot';
        el.addEventListener('click', e => {
          if (!listening() || !bodies.scene.entities[id]) return;
          on.gesture?.(e);
          const q = at(e);
          here();
          on.tap?.({ part: id, pointer: -2, ...toPage(q.x, q.y), px: q, spot: true });
        });
        host.appendChild(el);
        spots.set(id, o = { el, left: NaN, top: NaN, size: NaN, hidden: null, label: null, color: null });
      }
      const q = bodies.toPx(num(c.transform.pos.x, 0), num(c.transform.pos.y, 0)), r = Math.abs(num(sp.r, 0.36) * num(c.transform.scale, 1)) * ppm;
      // (what going through metres and back leaves in the last digit is not kept)
      const loose = c.ttFx?.screen !== true, left = Math.round((q.x - r + (loose ? panX() : 0)) * 1e6) / 1e6, top = Math.round((q.y - r - (loose ? here() - panY() : 0)) * 1e6) / 1e6, size = Math.round(2 * r * 1e6) / 1e6;
      const hidden = !playing || c.graphic?.visible === false, label = pickText(sp.label ?? '', lang), color = Array.isArray(c.ttText?.color) ? cssColor(c.ttText.color) : look.ink;
      if (left !== o.left) o.el.style.left = (o.left = left) + 'px';
      if (top !== o.top) o.el.style.top = (o.top = top) + 'px';
      if (size !== o.size) { o.size = size; o.el.style.width = o.el.style.height = size + 'px'; }
      if (hidden !== o.hidden) o.el.hidden = o.hidden = hidden;
      if (label !== o.label) { o.label = label; if (label) o.el.setAttribute('aria-label', label); else o.el.removeAttribute('aria-label'); }
      if (color !== o.color) o.el.style.color = o.color = color;
    }
    for (const [id, o] of spots) if (!ents[id]?.components?.ttSpot) { o.el.remove(); spots.delete(id); }
  }

  // ── fields: the texts the player writes in (ttField) ──
  const fields = new Map(), fieldIds = new WeakMap(); // part id → { el, box, text, sig, live, hidden }; its element → the part's id
  let fieldLayer = null, layerHidden = null;
  const JUSTIFY = { left: 'flex-start', center: 'center', right: 'flex-end' }, HANG = { middle: 'center', top: 'flex-start', bottom: 'flex-end' };
  const fieldOf = node => { const el = (node?.nodeType === 1 ? node : node?.parentElement)?.closest?.('.tt-field'); return el ? fieldIds.get(el) ?? null : null; };
  const textOf = t => (typeof t.text === 'string' ? t.text : pickText(t.text, lang));
  function fieldFor(id) {
    let o = fields.get(id);
    if (o) return o;
    const c = built ? bodies.scene.entities[id]?.components : null;
    if (!c?.ttField || !c.ttText) return null;
    if (!fieldLayer) { fieldLayer = document.createElement('div'); fieldLayer.className = 'tt-fields'; host.appendChild(fieldLayer); layerHidden = null; }
    const box = document.createElement('div'), el = document.createElement('div');
    box.className = 'tt-field-box'; el.className = 'tt-field'; el.spellcheck = false; el.contentEditable = playing ? 'true' : 'false';
    el.addEventListener('input', () => heard(id));
    box.appendChild(el); fieldLayer.appendChild(box);
    fields.set(id, o = { el, box, text: null, sig: '', live: playing, hidden: null });
    fieldIds.set(el, id);
    return o;
  }
  // what has been written in it is what the part says
  function heard(id) { const o = fields.get(id), c = built ? bodies.scene.entities[id]?.components : null; if (o && c?.ttText) c.ttText.text = o.text = o.el.innerText; }
  const caretToEnd = el => { const r = document.createRange(), sel = getSelection(); r.selectNodeContents(el); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); };
  function syncFields() {
    const ents = built ? bodies.scene.entities : {}, ppm = bodies.pxPerMetre || 1;
    for (const id of fieldPartIds) {
      const c = ents[id]?.components, f = c?.ttField, t = c?.ttText;
      if (!f || !t || !c.transform?.pos) continue;
      const o = fieldFor(id); if (!o) continue;
      const q = bodies.toPx(num(c.transform.pos.x, 0), num(c.transform.pos.y, 0)), px = num(t.size, 0.6) * Math.abs(num(c.transform.scale, 1)) * ppm;
      // (how far the part is from the page's middle; what going through metres and back leaves in the last digit is not kept)
      const dx = Math.round((q.x - cw / 2) * 64) / 64, dy = Math.round((q.y - H / 2) * 64) / 64;
      const color = Array.isArray(t.color) ? cssColor(t.color) : look.ink, alpha = num(c.graphic?.opacity, 1) * num(t.opacity, 1);
      const sig = [fontFamily(t), px, t.weight, t.italic, t.leading, color, t.align, t.hang, num(f.cols, 0), num(t.width, 0), t.wrap, num(f.margin, 0), dx, dy, alpha, ppm].join('|');
      if (sig !== o.sig) {
        o.sig = sig;
        const st = o.el.style, bs = o.box.style;
        // (its size in the reader's own measure: someone who has asked their browser for bigger letters gets them)
        st.fontFamily = fontFamily(t); st.fontSize = +(px / 16).toFixed(5) + 'rem'; st.fontWeight = String(num(t.weight, 400)); st.fontStyle = t.italic === true ? 'italic' : 'normal';
        st.lineHeight = num(t.leading, 1.2) > 0 ? String(num(t.leading, 1.2)) : 'normal'; st.color = color; st.textAlign = JUSTIFY[t.align] ? t.align : 'center';
        st.maxWidth = num(f.cols, 0) > 0 ? Math.round(f.cols) + 'ch' : num(t.width, 0) > 0 ? Math.round(t.width * ppm * 64) / 64 + 'px' : 'none';
        st.whiteSpace = t.wrap === false ? 'pre' : 'pre-wrap'; st.opacity = alpha < 1 ? String(alpha) : '';
        st.transform = dx || dy ? `translate(${dx}px, ${dy}px)` : '';
        bs.padding = Math.round(Math.max(0, num(f.margin, 0)) * ppm * 64) / 64 + 'px'; bs.justifyContent = JUSTIFY[t.align] || 'center'; bs.alignItems = HANG[t.hang] || 'center';
      }
      const hidden = c.graphic?.visible === false;
      if (hidden !== o.hidden) o.box.hidden = o.hidden = hidden;
      if (playing !== o.live) { o.live = playing; o.el.contentEditable = playing ? 'true' : 'false'; }
      const raw = textOf(t);
      if (raw !== o.text) o.el.innerText = o.text = raw; // (changed by something other than a hand or a block that writes it)
    }
    for (const [id, o] of fields) if (!ents[id]?.components?.ttField) { o.box.remove(); fields.delete(id); }
    if (fieldLayer && layerHidden !== !fields.size) fieldLayer.hidden = layerHidden = !fields.size;
  }

  // ── pointers: every finger and the mouse, pressed or not (the engine's controls read them all) ──
  const at = e => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  // the topmost text part under a point of the host (CSS px), as the scene is now
  // (x, y: of the screen; the page under it is as far down as it has been scrolled)
  function partAt(x, y, reach = 0) {
    if (!built) return null;
    const p = toPage(x, y), ents = bodies.scene.entities, ids = drawOrder(ents), extra = reach / (bodies.pxPerMetre || 1);
    for (let i = ids.length - 1; i >= 0; i--) {
      const c = ents[ids[i]]?.components;
      if (!c || c.graphic?.visible === false || c.ttFx?.screen === true || c.ttSpot || c.ttField) continue; // (a spot is pressed by its own button, a text that is written in by its own box)
      // (a long page has many texts: one that is nowhere near is not asked)
      if (scrolls && c.box && c.transform?.pos && Math.abs(num(c.transform.pos.y, 0) - p.y) > (Math.abs(num(c.box.width, 0)) + Math.abs(num(c.box.height, 0)) + 2 * Math.abs(num(c.box.offset?.y, 0))) * Math.abs(num(c.transform.scale, 1)) + extra) continue;
      if (pointInColliders(bodies.scene, ids[i], p, extra)) return ids[i];
    }
    return null;
  }
  const listening = () => playing && built; // (a stage stopped to be stepped by hand still hears the hand)
  function down(e) {
    if (!listening()) return;
    if (e.target?.closest?.('.tt-spot')) { on.gesture?.(e); return; } // (a spot's own button takes it: the click that follows presses it)
    if (e.target?.closest?.('.tt-field')) { on.gesture?.(e); return; } // (a text that is written in takes it: the caret goes where it is pressed)
    const q = at(e);
    if (scrolls && q.x >= scroller.clientWidth) return; // (a press on the scrollbar is the scrollbar's)
    const beside = fieldLayer !== null && fieldLayer.contains(e.target);
    if (beside && (q.x >= fieldLayer.clientWidth || q.y >= fieldLayer.clientHeight)) return; // (and so is one on those of the texts that are written in)
    on.gesture?.(e); // (sound starts on a touch)
    finger = e.pointerType === 'touch';
    here();
    if (scrolls) scroller.focus({ preventScroll: true }); // (the keys scroll the page that was last pressed)
    // a finger is less exact than a mouse: it takes what is near it
    const part = partAt(q.x, q.y) || (e.pointerType === 'touch' ? partAt(q.x, q.y, 14) : null);
    // (beside a text that is written in, where the page has nothing, the press is also the browser's, as on any
    // page: it puts the caret in the text nearest to it, and a drag from there selects)
    const plain = beside && !part;
    if (!plain) { try { host.setPointerCapture(e.pointerId); } catch (_) {} }
    pointers.set(e.pointerId, { id: e.pointerId, ...q, down: true });
    presses.set(e.pointerId, { part, x: q.x, y: q.y, t: performance.now(), moved: 0 });
    // (size, first: how big the browser says the finger is, and whether it is the first one down: js/tt/finger.js)
    on.press?.({ part, pointer: e.pointerId, ...toPage(q.x, q.y), px: q, button: e.button || 0, touch: finger, size: { w: num(e.width, 0), h: num(e.height, 0) }, first: e.isPrimary === true });
    if (!plain) e.preventDefault();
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
    if (e.type === 'pointerup' && listening()) on.gesture?.(e); // (some browsers start sound when a touch ends, not when it lands)
    if (!pr) return;
    presses.delete(e.pointerId);
    if (!listening()) return;
    here();
    const q = at(e), w = toPage(q.x, q.y);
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
  const noMenu = e => { if (playing && !(fieldLayer !== null && fieldLayer.contains(e.target))) e.preventDefault(); }; // (where texts are written in, the browser's own menu: it pastes)
  host.addEventListener('contextmenu', noMenu);
  // a key that goes down, or comes up, anywhere on the page, unless someone is typing somewhere that is not the
  // page's; typed in a text of the page that is written in, the text is read first (as it is before the key does anything to it)
  const keyed = (e, down) => {
    const el = e.target, f = fieldOf(el);
    if (!listening() || (f === null && el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || '')))) return;
    if (f !== null) { heard(f); if (down && e.key === 'Enter' && bodies.scene.entities[f]?.components.ttField?.enter === false) e.preventDefault(); }
    if (down) { on.gesture?.(e); on.key?.({ key: e.key, field: f }); } else on.keyup?.({ key: e.key, field: f });
  };
  const key = e => keyed(e, true), keyUp = e => keyed(e, false);
  document.addEventListener('keydown', key);
  document.addEventListener('keyup', keyUp);

  // ── the clock ──
  function tick() {
    if (bodies.pending) return;
    const t0 = performance.now();
    here();
    on.before?.(1 / TICK); // (the blocks: what they change, this tick's physics sees)
    if (!built || bodies.pending) return;
    if ((look.scroll === 'on' || look.scroll === 'bare') !== scrolls || (look.scroll === 'bare') !== bare) resize(); // (a block has let the page loose, or held it: from this very tick)
    settle();
    // (the engine reads the fingers on the page: as far down it as it has been scrolled)
    const px = panX(), py = panY();
    bodies.tick(1 / TICK, scroll || px || py ? [...pointers.values()].map(q => ({ ...q, x: q.x - px, y: q.y - py + scroll })) : [...pointers.values()]);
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
    document.removeEventListener('keydown', key); document.removeEventListener('keyup', keyUp);
    for (const o of spots.values()) o.el.remove();
    spots.clear();
    if (fieldLayer) fieldLayer.remove();
    fields.clear(); fieldLayer = null;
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
    pointersWorld: () => { here(); return [...pointers.values()].map(p => ({ id: p.id, ...toPage(p.x, p.y), down: p.down })); },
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
    toScreen(x, y) { const p = bodies.toPx(x, y); return { x: p.x + panX(), y: p.y - here() + panY() }; },
    fromScreen: (x, y) => bodies.toWorld(x, y),
    // a page that scrolls: how far down it is, and where its column of texts ends counted from the top of the
    // screen before any scrolling (metres); its column ({ top, bottom }, the page's metres); and a way to send it somewhere
    reach: () => { const ppm = bodies.pxPerMetre || 1; return { scroll: here() / ppm, end: col && built ? bodies.toPx(0, col.bottom).y / ppm : 0 }; },
    column: () => col,
    scrollTo(m) { if (look.scroll !== 'off') { wantScroll = Math.max(0, m) * (bodies.pxPerMetre || 1); if (scrolls) fitScroll(); dirty = true; } },
    // a block has just written the text of a part: one that is written in gets it written, the caret after it
    said(id) {
      const c = built ? bodies.scene.entities[id]?.components : null, o = c?.ttField && c.ttText ? fieldFor(id) : null;
      if (!o) return;
      o.el.innerText = o.text = textOf(c.ttText);
      if (playing) caretToEnd(o.el);
    },
    // where the caret is in the text being written in: how many letters come before it
    caret() { const sel = typeof getSelection === 'function' ? getSelection() : null, n = sel?.anchorNode; return !n ? 0 : n.nodeType === 3 ? Array.from(n.data.slice(0, sel.anchorOffset)).length : sel.anchorOffset; },
    // what shows of the page's world, in its metres: the page itself is the middle PAGE_M of it
    visible() { here(); const a = toPage(0, 0), b = toPage(W, H); return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) }; },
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
    // (tests) a picture of letters as it is shown: its lines from the top one down, each [its letters, the tone of each], and how wide the page takes it to be (px)
    shown(id) {
      const c = bodies.scene.entities[id]?.components, L = c?.ttText ? layoutOf(id, c.ttText, c) : null;
      if (!L?.pre) return null;
      const S = L.pre.set(c.ttFx?.over || null), n = L.pre.cols;
      return { width: S.width, first: L.pre.first, pitch: L.pre.pitch, px: L.pre.px, cut: L.pre.cut, rows: S.rows.map(r => [r.chars.slice(r.base, r.base + n).join(''), Array.from(r.tones.slice(r.base, r.base + n), i => L.pre.names[i])]) };
    },
    // (tests) the spots of the page: where each button is on the screen (CSS px), and whether it is there
    spots: () => Object.fromEntries([...spots].map(([id, o]) => { const r = o.el.getBoundingClientRect(), b = host.getBoundingClientRect(); return [id, { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, hidden: o.el.hidden, label: o.el.getAttribute('aria-label'), focus: document.activeElement === o.el }]; })),
    // (tests) the texts that are written in: what each says, whether it has the keys, and where it is on the screen (CSS px)
    fields: () => Object.fromEntries([...fields].map(([id, o]) => { const r = o.el.getBoundingClientRect(), b = host.getBoundingClientRect(); return [id, { text: o.el.innerText, focus: document.activeElement === o.el, x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }]; })),
    debug: () => ({
      W, H, DPR, k, scroll, long, col, scrolls, bare, page: pageId, playing, built, ticks: tickNo, frames, kind: draw.kind, letters: draw.letters, parts: bodies.count, pxPerMetre: bodies.pxPerMetre,
      tickMs: +mean(perf.tick, tickNo).toFixed(3), drawMs: +mean(perf.draw, perf.n).toFixed(3), skipped,
      poses: Object.fromEntries(Object.entries(bodies.scene.entities).filter(([, e]) => e.components.ttText && e.components.transform).map(([id, e]) => [id, [+e.components.transform.pos.x.toFixed(4), +e.components.transform.pos.y.toFixed(4), +num(e.components.transform.rotation, 0).toFixed(2)]]))
    })
  };
}
