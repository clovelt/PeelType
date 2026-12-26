// objects.js — a page for objects: solid bodies, joints, controls and drawings, with nothing else on it
// until something is placed. Scene-level (pieceConfig.objects), one full-bleed canvas like the other games.
//
// Its objects are draw scenes: scenes in the layout of the draw editor (js/world-doc.js,
// drawFrame), run by ports of his engine inside our letter world (js/body-host.js). The page itself is one
// (empty, with a floor and two walls at the screen's edges, until a file is opened), and more can be placed
// on it. A page is a prefab document (docs/prefabs-schema.md): the editor's Objects tools place, move and
// resize what is on it, the same as in the Spaghetti kitchen.
//   cfg.source  a whole scene file opened as the page: { url } (a file beside the page) or { store } (js/draw-store.js)
//   cfg.world   the editor's edits, a partial document merged over the page
//   cfg.look    'original' (the file's own colours, fills and background) or 'ink' (the page's ink, single lines:
//               the empty page's own look)
// A scene opened from a file is not copied into the settings: the document names the file (draw.src) and
// the content is read from the browser's store when the page builds. Edits to its parts are a patch
// (js/draw-edits.js): draw.patch = { entities: { id: whole entity }, removed: [ids], settings: { … },
// assets: { id: whole asset }, removedAssets: [ids] }. A sound added in the editor keeps its bytes in the store.
// A scene file can carry code (his scene scripts, js/body-scripts.js). It never runs unasked: the person says
// yes in the project's own dialog, and that yes is kept in this browser under a hash of the code.

import { makeSfx } from './ingrown.js';
import { createLetterWorld, evenTicks } from './letter-world.js';
import { pickLayout, stageFit, resolveWorld, mergeWorld, validateWorld } from './world-doc.js';
import { createBodyHost } from './body-host.js';
import { loadDraw, drawContent, loadDrawFile, fetchDrawFile } from './draw-store.js';
import { scriptsOf, scriptsHash, compileScripts } from './body-scripts.js';
import { applyDrawPatch, trimPatch } from './draw-edits.js';

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const TICK = 60;      // ticks a second: the draw engine's own step
const SUBSTEPS = 32;  // and its substeps per tick

// the code the person has allowed, by hash. Never part of the settings: a shared scene cannot carry a yes.
const ALLOWED = 'tirita.allowedScripts';
function allowedScripts() {
  try { const list = JSON.parse(localStorage.getItem(ALLOWED) || '[]'); return Array.isArray(list) ? list : []; } catch (_) { return []; }
}
function setAllowed(hash, yes) {
  const list = allowedScripts().filter(h => h !== hash);
  if (yes) list.push(hash);
  try { if (list.length) localStorage.setItem(ALLOWED, JSON.stringify(list)); else localStorage.removeItem(ALLOWED); }
  catch (e) { console.warn('scene scripts: the answer could not be kept', e); }
}
// A script that never comes back (an endless loop) freezes the page, and a remembered yes would freeze it again
// on every load. So a start is marked, and the mark comes off once the scene has got through its first ticks (or
// the page is left while it still answers). A mark still there at the next load means the last start never got
// that far: the yes is forgotten and the question is asked again, saying so.
const STARTING = 'tirita.scriptsStarting', START_TICKS = 120;
function startMark(hash) { try { if (hash) localStorage.setItem(STARTING, hash); else localStorage.removeItem(STARTING); } catch (_) {} }
function startedBadly(hash) { try { return localStorage.getItem(STARTING) === hash; } catch (_) { return false; } }
const ASK_AGAIN = 'Last time these scripts did not finish starting, so they were turned off.';
const ASK = 'This file holds scripts: code written by whoever made it. If you run them, that code can do anything this page can do, including reading and changing everything this site keeps in this browser, and sending it elsewhere. Run them only if you trust the file.';

export function normalizeObjectsConfig(raw = {}) {
  const src = raw.source && typeof raw.source === 'object' ? raw.source : null;
  return {
    rev: num(raw.rev, 1),
    look: raw.look === 'ink' || raw.look === 'original' ? raw.look : src ? 'original' : 'ink', // a file opens as it is; our own page is ink
    lineWidth: clamp(num(raw.lineWidth, 1.2), 0.3, 8),
    sound: raw.sound !== false,
    source: src && typeof src.url === 'string' ? { url: src.url } : src && typeof src.store === 'string' ? { store: src.store, name: String(src.name || '') } : null,
    world: raw.world && typeof raw.world === 'object' ? raw.world : null
  };
}
// an empty page: 16 × 10 m (100 sketch units a metre), all of it in view, with a floor and two walls where
// the screen ends. No background of its own: the page's paper shows.
export function objectsBaseDoc() {
  const draw = {
    version: 46, root: 'main', settings: {}, box: [-8, -5, 8, 5], unit: 100, view: { mode: 'fit', background: null },
    scenes: { main: { entities: { frame: { id: 'frame', components: {
      viewport: { mode: 'fit', rect: { center: { x: 0, y: 0 }, size: { x: 16, y: 10 } } },
      boundary: { bottom: true, top: false, left: true, right: true },
      collision: { friction: 0.5, bounce: 0, softness: 0, layers: 1, groups: [] }
    } } } } }
  };
  return {
    format: 1, id: 'objects', name: { es: 'Objetos', en: 'Objects' }, rev: 1, root: 'page',
    scenes: { page: { name: { es: 'Página', en: 'Page' }, rev: 1, draw, entities: {}, connections: [], exposed: [],
      stage: { sketch: [1600, 1000], layouts: { wide: { span: [0, 0, 1600, 1000] } }, pick: [{ layout: 'wide' }], fit: { margin: [1, 1], alignY: 0.5, mode: 'contain' }, text: { size: 13, mul: 1.15, min: 0.75 }, line: { width: 1.2 } } } },
    assets: {}, settings: {}
  };
}
// a draw scene as it runs: the file's content where the document only names it, then the editor's patch.
// Also what the editor needs to change it: the file's own entities, settings and assets, before the patch.
// docAssets: the document's assets, which are the file's own for a scene kept inline (a prefab).
export function drawForRun(draw, docAssets, scripts) {
  const content = draw.scenes ? null : drawContent(draw.src);
  if (!draw.scenes && !content) return null;
  const full = content ? { ...draw, root: content.root, scenes: content.scenes, settings: content.settings } : draw;
  const root = full.scenes[full.root] || { entities: {} }, patch = trimPatch(draw.patch);
  const file = { entities: root.entities || {}, settings: full.settings || {}, assets: (content ? content.assets : docAssets) || {}, scenes: full.scenes };
  if (!patch) return { draw: full, assets: content?.assets || null, file, patch: null };
  const run = applyDrawPatch(file.entities, file.settings, patch, file.assets, { scenes: full.scenes, root: full.root, scripts });
  const touched = patch.assets || patch.removedAssets;
  return { draw: { ...full, settings: run.settings, scenes: run.scenes }, assets: touched ? run.assets : content?.assets || null, file, patch };
}

export function createObjectsGame(host, rawConfig, hooks = {}) {
  const cfg = normalizeObjectsConfig(rawConfig || {});
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d');
  let ink = hooks.ink || '#4a4a4a';

  let W = 1, H = 1, VH = 1, DPR = 1, k = 1, ox = 0, oy = 0, built = false, layoutName = 'wide';
  let alive = true, paused = false, visible = true, raf = 0, last = performance.now(), acc = 0, sleepTicks = 0, tickNo = 0;
  let base = objectsBaseDoc(), doc = null, loading = false, loadError = '', wasPlacing = false, editable = [], allAssets = {};
  const world = createLetterWorld({ gravity: 0, substeps: SUBSTEPS, sleep: false });
  const bodies = createBodyHost({ world, audio: { ctx: () => sfx.ctx, muted: () => !cfg.sound || Boolean(hooks.isMuted?.()) } });
  const pointers = new Map();
  const perf = { tick: new Float64Array(240), draw: new Float64Array(240), n: 0 };

  // ── the page's document: an opened file (or the empty page), with the editor's edits over it ──
  function pageDoc() {
    if (!cfg.world) return base;
    try {
      const merged = mergeWorld(base, cfg.world), errs = validateWorld(merged);
      if (!errs.length) return merged;
      console.warn('objects: stored edits ignored:', errs);
    } catch (e) { console.warn('objects: stored edits ignored:', e); }
    return base;
  }
  async function open() {
    if (!cfg.source) return openOwnScripts();
    loading = true;
    try { base = (await loadDraw(cfg.source, { height: 1000 })).doc; }
    catch (e) { loadError = String(e?.message || e); console.warn('objects: could not open', cfg.source, e); }
    if (!loadError) await openScripts();
    loading = false; W = 0; // build again at the next frame
  }
  // the empty page with scripts written on it
  async function openOwnScripts() {
    if (!scriptsNow(pageDoc())) return;
    loading = true;
    await syncScripts(pageDoc());
    loading = false; W = 0;
  }

  // ── the file's scripts: found, and run only with the person's yes ──
  let code = null, codeOn = false, codeBroken = false; // code: { scripts, bundle, hash }
  let fileScripts; // the opened file's script components, so their fields are known when copies are made again
  let fileMarks = null; // the parts a saved copy of ours says are locked or hidden in the editor (js/draw-marks.js)
  let starting = 0; // ticks since the scripts were started, while their start is still marked
  const started = () => { if (starting) { starting = 0; startMark(null); } };
  window.addEventListener('pagehide', started);
  const changed = () => { if (alive) window.dispatchEvent(new CustomEvent('tirita:scripts')); };
  let fileFound = null, fileBundle = '', scriptKey = '', scriptVer = 0, trustNext = false;
  const errors = new Map(); // script name → { message, stack }: what last stopped it, until the scripts change or run again (shown by the editor)
  function threw(message, e, name) {
    console.error(message);
    errors.set(name, { message: e instanceof Error ? e.message : String(e), stack: e?.stack || '' });
    setTimeout(changed, 0);
  }
  function unfit(...said) {
    console.warn(...said);
    const m = /^scene script (.*?): (.*)$/.exec(String(said[0]));
    if (m) errors.set(m[1], { message: m[2], stack: '' });
  }
  async function openScripts() {
    try {
      const file = await (cfg.source.url ? fetchDrawFile(cfg.source.url) : loadDrawFile(cfg.source.store));
      fileScripts = file?.scripts;
      fileMarks = file?.tirita?.marks || null;
      fileFound = scriptsOf(file);
      fileBundle = typeof file?.scriptBundle === 'string' ? file.scriptBundle : '';
    } catch (e) { console.warn('scene scripts:', e); return; }
    await syncScripts(pageDoc());
  }
  // the scripts the page has now: those written in the editor (the page's patch), else the file's
  const patchOf = d => d?.scenes?.[d.root]?.draw?.patch;
  function scriptsNow(d) {
    const p = patchOf(d);
    return p?.scripts ? scriptsOf({ scripts: p.scripts, scriptBundle: p.scriptBundle }) : fileFound;
  }
  // when they are not the ones in hand: those stop, and these run if the person has said yes to them
  async function syncScripts(d) {
    const found = scriptsNow(d), key = found ? JSON.stringify([found.bundle, found.scripts]) : '';
    const trusted = trustNext;
    trustNext = false;
    if (key === scriptKey) return;
    scriptKey = key;
    const mine = ++scriptVer;
    errors.clear();
    if (code) { code = null; codeOn = codeBroken = false; started(); bodies.scripts(null); changed(); }
    if (!found) return;
    try {
      const hash = await scriptsHash(found);
      if (mine !== scriptVer || !alive) return;
      code = { ...found, hash };
    } catch (e) { console.warn('scene scripts:', e); return; }
    if (trusted) setAllowed(code.hash, true); // written here, by the person, just now
    const again = startedBadly(code.hash);
    if (again) { startMark(null); setAllowed(code.hash, false); }
    if (allowedScripts().includes(code.hash)) run(true);
    else {
      // asked once for this code while the page is open; a game mounted while the question is up waits for it
      const asks = hooks.scriptAsks, hash = code.hash;
      if (asks?.has(hash)) asks.get(hash).then(yes => { if (yes && alive && code?.hash === hash) run(true); });
      else ask(again);
    }
    changed();
  }
  function ask(again = false) {
    if (!hooks.ask) return;
    const hash = code.hash;
    const answer = Promise.resolve(hooks.ask(again ? [ASK_AGAIN, ASK] : ASK, 'Run them', 'Not now')).then(yes => {
      if (yes === true) setAllowed(hash, true);
      return yes === true;
    });
    hooks.scriptAsks?.set(hash, answer);
    answer.then(yes => { if (yes && alive && code?.hash === hash) run(true); });
  }
  // the scene starts over, with the scripts or without them
  function run(on) {
    codeOn = on; codeBroken = false; acc = 0;
    started();
    if (on) { starting = 1; startMark(code.hash); }
    errors.clear();
    const running = code;
    bodies.scripts(on ? () => { return compileScripts(running, { log: threw, warn: unfit }).then(program => { codeBroken = !program; changed(); return program; }); } : null);
    changed();
  }
  // the files the page's scenes name, read from the store before it builds (once each)
  const asked = new Set();
  function filesReady() {
    const missing = Object.values(doc.scenes).map(sc => sc?.draw).filter(d => d && !d.scenes && d.src && !drawContent(d.src) && !asked.has(JSON.stringify(d.src)));
    if (!missing.length) return true;
    loading = true;
    for (const d of missing) asked.add(JSON.stringify(d.src));
    Promise.all(missing.map(d => loadDraw(d.src).catch(e => console.warn('objects: could not open', d.src, e)))).then(() => { loading = false; W = 0; });
    return false;
  }

  function build() {
    const r = resolveWorld(doc, { layout: layoutName, lang: hooks.lang === 'en' ? 'en' : 'es' });
    if (r.errors.length) console.warn('objects world:', r.errors);
    const items = [], assets = { ...doc.assets };
    editable = [];
    for (const e of r.entities) {
      if (!e.draw) continue;
      const run = drawForRun(e.draw, doc.assets, e.path === '@draw' ? fileScripts : undefined); // a file that could not be read leaves its place empty
      if (!run) continue;
      if (run.assets) Object.assign(assets, run.assets);
      for (const id of run.patch?.removedAssets || []) delete assets[id];
      items.push({ ...e, draw: run.draw });
      editable.push({ sceneId: e.sceneId, path: e.path, run });
    }
    allAssets = assets;
    bodies.load(items, assets);
    bodies.setStage(k, ox, oy, W, VH);
    built = true; acc = 0;
    hooks.onReady?.(); // the editor draws its handles from the page as built
  }
  function resize() {
    const vh = Math.max(240, window.innerHeight);
    if (Math.abs(host.clientHeight - vh) > 1) host.style.height = `${vh}px`;
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    if (nw === W && nh === H && built) return true;
    const sizeOnly = built && doc && W > 0;
    W = nw; H = nh; VH = Math.min(vh, H); DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    if (!sizeOnly) { doc = pageDoc(); if (!filesReady()) { W = 0; return false; } }
    const stage = doc.scenes[doc.root].stage;
    layoutName = pickLayout(stage, W, VH);
    const fit = stageFit(stage, layoutName, W, VH);
    k = fit.k; ox = fit.ox; oy = fit.oy;
    if (sizeOnly) bodies.setStage(k, ox, oy, W, VH); // a new window size: the same objects, where they are, seen at the new scale
    else build();
    return true;
  }

  function tick() {
    if (bodies.pending) return; // the scripts of this run are still loading
    const t0 = performance.now();
    bodies.tick(1 / TICK, [...pointers.values()]);
    perf.tick[perf.n % 240] = performance.now() - t0;
    tickNo++;
    if (starting && ++starting > START_TICKS) started();
  }
  // the editor's own way of looking at the page (never kept, gone when its tools are put down): zoomed and
  // panned (a matrix in CSS px), and without the parts hidden while editing
  let editView = null, unseen = null, dragged = null; // dragged: what a drag of the editor's tools shows (js/body-host.js draw)
  // the page as it plays, on a canvas of its own: what a saved picture is taken from while the editor looks otherwise
  function wholePage() {
    const c = document.createElement('canvas');
    c.width = cv.width; c.height = cv.height;
    paint(c.getContext('2d'), null, null);
    return c;
  }
  function paint(g, view, hidden, drag = null) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    const frame = cfg.look === 'original' ? bodies.view : null;
    if (Array.isArray(frame?.background)) { // a scene opened as the page: painted on its own background, as on its own page
      const b = frame.background;
      g.fillStyle = `rgb(${Math.round(b[0] * 255)},${Math.round(b[1] * 255)},${Math.round(b[2] * 255)})`;
      g.fillRect(0, 0, cv.width, cv.height);
    }
    bodies.draw(g, { look: cfg.look, ink, lineWidth: cfg.lineWidth * Math.max(0.6, 1.15 * Math.min(VH, W * 0.8) / 900), dpr: DPR, view, hidden, drag });
  }
  function draw() {
    const t0 = performance.now();
    paint(g, editView, unseen, dragged);
    perf.draw[perf.n % 240] = performance.now() - t0; perf.n++;
  }

  // ── pointers: every finger and the mouse, pressed or not (his controls read them all) ──
  const at = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const placing = () => Boolean(hooks.placing?.());
  cv.addEventListener('pointerdown', e => {
    if (placing()) return;
    sfx.init(); hooks.armAudio?.();
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    pointers.set(e.pointerId, { id: e.pointerId, ...at(e), down: true });
    e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId), q = at(e);
    if (p) { p.x = q.x; p.y = q.y; } else if (e.pointerType === 'mouse') pointers.set(e.pointerId, { id: e.pointerId, ...q, down: false });
  });
  const up = e => { const p = pointers.get(e.pointerId); if (!p) return; if (e.pointerType === 'mouse' && e.type === 'pointerup') { p.down = false; Object.assign(p, at(e)); } else pointers.delete(e.pointerId); };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', e => { if (!pointers.get(e.pointerId)?.down) pointers.delete(e.pointerId); });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  function loop(now) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (!alive || paused) return;
    if (!host.isConnected) { destroy(); return; }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    raf = requestAnimationFrame(loop);
    if (!visible) {
      if (++sleepTicks % 30 === 0) { const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; }
      if (!visible) return;
    }
    if (loading || !resize()) return;
    // the editor's handles are on: the page shows where things are placed, nothing moves
    const pl = placing();
    if (pl !== wasPlacing) { wasPlacing = pl; pointers.clear(); if (pl) bodies.restart(); acc = 0; }
    if (!pl) {
      acc += dt * TICK; let n = 0;
      while (acc >= 1 && n < 2) { acc -= 1; n++; tick(); } // at most two ticks a frame, as his player
      if (acc > 2) acc = 0; else acc = evenTicks(acc);
    }
    draw();
  }
  let io = null;
  try {
    io = new IntersectionObserver(es => { for (const en of es) { visible = en.isIntersecting; if (visible && !raf && alive) { last = performance.now(); loop(last); } } });
    io.observe(host);
  } catch (_) {}
  function destroy() { if (!alive) return; alive = false; started(); window.removeEventListener('pagehide', started); if (raf) cancelAnimationFrame(raf); io?.disconnect(); sfx.close?.(); cv.remove(); }
  open().then(() => { if (alive && !raf && !paused) { last = performance.now(); loop(last); } });
  raf = requestAnimationFrame(loop);

  const mean = a => { const n = Math.min(perf.n, 240); if (!n) return 0; let s = 0; for (let i = 0; i < n; i++) s += a[i]; return s / n; };
  return {
    destroy,
    restart: () => { built = false; W = 0; resize(); },
    // the editor's edits, live: the page builds again with them (the settings are saved by the editor itself)
    setWorld(world) { cfg.world = world && typeof world === 'object' ? world : null; built = false; W = 0; resize(); if (!loading) syncScripts(doc || pageDoc()); },
    world: () => cfg.world,
    fileMarks: () => fileMarks,
    setInk(v) { ink = v || ink; },
    // for the editor's handles: where the page is on screen (x = ox + sketch x · k) and its document
    stage: () => {
      if (!doc) return null;
      const [s, , , , x, y] = editView || [1, 0, 0, 1, 0, 0];
      return { layout: layoutName, k: k * s, ox: ox * s + x, oy: oy * s + y, parX: 0, parY: 0, W, H, doc };
    },
    // the editor's zoom and pan, and the parts it hides while editing (js/draw-view.js, js/draw-marks.js)
    setView(matrix) { editView = matrix && matrix.join() !== '1,0,0,1,0,0' ? matrix.slice() : null; },
    setHidden(ids) { unseen = ids?.size ? new Set(ids) : null; },
    setDrag(d) { dragged = d || null; if (paused && built) draw(); },
    // tests: stop the clock, then run exactly n ticks and draw once
    pause() { paused = true; if (raf) cancelAnimationFrame(raf); raf = 0; },
    resume() { if (!paused) return; paused = false; last = performance.now(); loop(last); },
    step(n = 1) { if (loading || !resize() || bodies.pending) return false; for (let i = 0; i < n; i++) tick(); draw(); return true; },
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) loop(performance.now()); },
    press(x, y, down = true) { if (down === null) pointers.delete(-1); else pointers.set(-1, { id: -1, x, y, down }); },
    bodies: () => bodies,
    // for the panel: null when the file holds no code; allow asks the question, stop also forgets the yes
    scripts: () => (code ? { on: codeOn, broken: codeBroken } : null),
    // for the Scripts list and the code field: every script of the page, its built module, whether what is here has
    // the person's yes, and what stopped while running. null until the page's file has been read.
    scriptInfo: () => {
      if (loading || loadError) return null;
      const p = patchOf(doc);
      return { scripts: (p?.scripts ?? fileScripts) || {}, bundle: p?.scripts ? p.scriptBundle : fileBundle, errors, on: codeOn,
        trusted: !scriptsNow(doc) || Boolean(code && allowedScripts().includes(code.hash)), fileHas: Boolean(fileScripts && Object.keys(fileScripts).length) };
    },
    // the next change of scripts was written here by the person: that is their yes to it
    trustNext: () => { trustNext = true; },
    allowScripts: () => { if (code && !codeOn) ask(); },
    stopScripts: () => { if (!code) return; setAllowed(code.hash, false); hooks.scriptAsks?.set(code.hash, Promise.resolve(false)); run(false); },
    // for saving a copy as a file (js/draw-export.js): the page's own scene as it is edited, and its canvas.
    // null when there is nothing to save: the empty page with no parts on it, or a file that did not open.
    own: () => {
      const e = built && !loadError ? editable.find(x => x.path === '@draw') : null;
      if (!e || (!cfg.source && !Object.keys(e.run.patch?.entities || {}).length)) return null;
      return { run: e.run, source: cfg.source, name: doc.name, get canvas() { return editView || unseen || dragged ? wholePage() : cv; } };
    },
    // for the editor's part tools (js/draw-edit.js): every draw scene on the page as it starts. Each one's
    // parts are in its own metres (y up); toPx maps them to CSS px of this layer. A change is written as
    // that scene's patch: <config>.world.scenes[sceneId].draw.patch (js/draw-edits.js).
    editScenes: () => (built ? bodies.items(editView).map(it => {
      const e = editable.find(x => x.path === it.path), d = e?.run.draw;
      return e ? { sceneId: e.sceneId, path: it.path, scenePath: it.scenePath, own: it.own, prefix: it.prefix, toPx: it.toPx, root: d.root, scenes: d.scenes, fileScenes: e.run.file.scenes, entities: d.scenes[d.root].entities, settings: d.settings || {}, fileEntities: e.run.file.entities, fileSettings: e.run.file.settings, patch: e.run.patch, assets: allAssets, fileAssets: e.run.file.assets } : null;
    }).filter(Boolean) : []),
    debug: () => ({
      W, H, k, layout: layoutName, loading, loadError, built, ticks: tickNo, entities: bodies.count, pxPerMetre: bodies.pxPerMetre,
      tickMs: +mean(perf.tick).toFixed(3), drawMs: +mean(perf.draw).toFixed(3),
      poses: Object.fromEntries(Object.entries(bodies.scene.entities).filter(([, e]) => e.components.transform && e.components.dynamicBody).map(([id, e]) => [id, [e.components.transform.pos.x, e.components.transform.pos.y, e.components.transform.rotation]]))
    })
  };
}
