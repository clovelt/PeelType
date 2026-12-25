// stage.js — one page of a todo tipo game on the screen: its clock, its pointers, its letters.
//
// The page is a draw scene (js/tt/doc.js) run by the engine as it is: js/body-host.js moves the parts
// (bodies, joints, dragging…) inside a letter world (js/letter-world.js), 60 ticks a second like every
// draw scene. What is added here is only what a page of TEXT needs: the parts' letters are laid out
// (js/tt/text-part.js) and drawn where the engine has each part (js/tt/text-draw.js), and a press is told
// to whoever listens (the blocks, js/tt/rules.js; the editor).
//
//   const stage = createStage(host, { doc, page, playing, lang, on: { press, release, tap, tick, built } });
//   stage.setDoc(doc, page) · setPage(id) · setPlaying(bool) · destroy()
// While not playing nothing moves: the page shows as it starts (the editor's view of it).
// For the part tools (js/draw-edit.js): editScenes(), setView(matrix), setHidden(ids), like js/objects.js.

import { createLetterWorld } from '../letter-world.js';
import { createBodyHost } from '../body-host.js';
import { pickLayout, stageFit, resolveWorld, drawEntityMat, matMul } from '../world-doc.js';
import { pointInColliders } from '../body-systems.js';
import { createTextDraw } from './text-draw.js';
import { layoutText, measurer, cssColor, NOMINAL } from './text-part.js';
import { pageLook, entitiesOf } from './doc.js';

const TICK = 60, SUBSTEPS = 32; // the draw engine's own step
const TAP_MS = 450, TAP_PX = 10;
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export function createStage(host, opts = {}) {
  const on = opts.on || {};
  let doc = opts.doc || null, pageId = opts.page || doc?.root || null, playing = opts.playing !== false, lang = opts.lang === 'en' ? 'en' : 'es';
  let W = 0, H = 0, DPR = 1, k = 1, ox = 0, oy = 0, layoutName = 'wide', built = false, alive = true, paused = false;
  let raf = 0, last = performance.now(), acc = 0, tickNo = 0, frames = 0;
  let editView = null, unseen = null, ink = '#000000', dirty = true;

  const world = createLetterWorld({ gravity: 0, substeps: SUBSTEPS, sleep: false });
  const bodies = createBodyHost({ world, audio: opts.audio || null, onRestart: () => on.restart?.() });
  const draw = createTextDraw(host, { order: opts.order });
  const pointers = new Map(); // id → { id, x, y, down } in CSS px of the host, as the engine reads them
  const presses = new Map();  // id → { part, x, y, t, moved } of each press that began on the page
  const perf = { tick: new Float64Array(240), draw: new Float64Array(240), n: 0 };

  // ── letters: measured once per font, laid out once per text ──
  let measure = measurer(document.createElement('canvas').getContext('2d'));
  const layouts = new Map(); // part id → { sig, layout }
  const sigOf = t => `${typeof t.text === 'string' ? t.text : JSON.stringify(t.text)}|${t.size}|${t.font}|${t.weight}|${t.italic}|${t.align}|${t.width}|${t.leading}|${lang}`;
  function layoutOf(id, t) {
    const sig = sigOf(t);
    let L = layouts.get(id);
    if (!L || L.sig !== sig) { L = { sig, layout: layoutText(t, measure, lang) }; layouts.set(id, L); }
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
    const look = pageLook(doc, pageId);
    ink = look.ink; host.style.background = look.bg;
    layouts.clear(); pointers.clear(); presses.clear();
    built = true; acc = 0; tickNo = 0; dirty = true;
    on.built?.();
    return true;
  }
  function resize() {
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (nw === W && nh === H && dpr === DPR && built) return true;
    W = nw; H = nh; DPR = dpr;
    const page = doc?.scenes?.[pageId];
    if (!page) return false;
    layoutName = pickLayout(page.stage, W, H);
    const fit = stageFit(page.stage, layoutName, W, H);
    k = fit.k; ox = fit.ox; oy = fit.oy; dirty = true;
    if (built) { bodies.setStage(k, ox, oy, W, H); return true; } // a new window size: the same parts where they are, seen at the new scale
    return build();
  }

  // ── drawing: every text part's letters, where the engine has the part ──
  // the scene's parts in the order they are drawn: the page's own order, `graphic.order` first when a part has one
  let orderSig = '', order = [];
  function drawOrder(ents) {
    const ids = Object.keys(ents), sig = ids.length + ':' + ids[ids.length - 1];
    if (sig !== orderSig) {
      orderSig = sig;
      order = ids.filter(id => ents[id].components.text).map((id, i) => ({ id, i, o: num(ents[id].components.graphic?.order, 0) })).sort((a, b) => a.o - b.o || a.i - b.i).map(x => x.id);
    }
    return order;
  }
  function paint() {
    const t0 = performance.now();
    const it = bodies.items(editView)[0];
    draw.begin(Math.round(W * DPR), Math.round(H * DPR));
    if (it) {
      const M = it.toPx, ents = bodies.scene.entities;
      for (const id of drawOrder(ents)) {
        const c = ents[id]?.components, t = c?.text;
        if (!t || !c.transform || c.graphic?.visible === false || unseen?.has(id)) continue;
        const alpha = num(c.graphic?.opacity, 1) * num(t.opacity, 1);
        if (!(alpha > 0)) continue;
        const L = layoutOf(id, t), m = matMul(M, drawEntityMat(c.transform)), s = L.size / NOMINAL;
        // the letters' own frame has y down and NOMINAL px a line; the part's has y up and metres
        const a = m[0] * DPR, b = m[1] * DPR, cc = -m[2] * DPR, d = -m[3] * DPR, e = m[4] * DPR, f = m[5] * DPR;
        const color = Array.isArray(t.color) ? cssColor(t.color) : ink, fx = c.textFx, sh = fx ? num(fx.shake, 0) : 0;
        for (const g of L.glyphs) {
          if (g.space) continue;
          let x = g.x, y = g.y;
          if (sh > 0) { x += (Math.random() - 0.5) * 2 * sh; y += (Math.random() - 0.5) * 2 * sh; } // (a part that trembles: js/tt/rules.js)
          draw.letter(g.ch, L.font, color, a * s, b * s, cc * s, d * s, a * x + cc * y + e, b * x + d * y + f, alpha);
        }
      }
    }
    draw.end();
    perf.draw[perf.n % 240] = performance.now() - t0; perf.n++; frames++;
  }

  // ── pointers: every finger and the mouse, pressed or not (the engine's controls read them all) ──
  const at = e => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  // the topmost text part under a point of the host (CSS px), as the scene is now
  function partAt(x, y, reach = 0) {
    if (!built) return null;
    const p = bodies.toWorld(x, y), ents = bodies.scene.entities, ids = drawOrder(ents), extra = reach / (bodies.pxPerMetre || 1);
    for (let i = ids.length - 1; i >= 0; i--) {
      const c = ents[ids[i]]?.components;
      if (!c || c.graphic?.visible === false) continue;
      if (pointInColliders(bodies.scene, ids[i], p, extra)) return ids[i];
    }
    return null;
  }
  const listening = () => playing && built && !paused;
  function down(e) {
    if (!listening()) return;
    on.gesture?.(e); // (sound starts on a touch)
    const q = at(e);
    try { host.setPointerCapture(e.pointerId); } catch (_) {}
    pointers.set(e.pointerId, { id: e.pointerId, ...q, down: true });
    // a finger is less exact than a mouse: it takes what is near it
    const part = partAt(q.x, q.y) || (e.pointerType === 'touch' ? partAt(q.x, q.y, 14) : null);
    presses.set(e.pointerId, { part, x: q.x, y: q.y, t: performance.now(), moved: 0 });
    on.press?.({ part, pointer: e.pointerId, ...bodies.toWorld(q.x, q.y), px: q });
    e.preventDefault();
  }
  function move(e) {
    if (!listening()) return;
    const p = pointers.get(e.pointerId), q = at(e), pr = presses.get(e.pointerId);
    if (p) { p.x = q.x; p.y = q.y; } else if (e.pointerType === 'mouse') pointers.set(e.pointerId, { id: e.pointerId, ...q, down: false });
    if (pr) pr.moved = Math.max(pr.moved, Math.hypot(q.x - pr.x, q.y - pr.y));
  }
  function up(e) {
    const p = pointers.get(e.pointerId), pr = presses.get(e.pointerId);
    if (p) { if (e.pointerType === 'mouse' && e.type === 'pointerup') { p.down = false; Object.assign(p, at(e)); } else pointers.delete(e.pointerId); }
    if (!pr) return;
    presses.delete(e.pointerId);
    if (!listening()) return;
    const q = at(e), w = bodies.toWorld(q.x, q.y);
    on.release?.({ part: pr.part, pointer: e.pointerId, ...w, px: q, cancelled: e.type === 'pointercancel' });
    if (e.type === 'pointerup' && pr.moved < TAP_PX && performance.now() - pr.t < TAP_MS) on.tap?.({ part: pr.part, pointer: e.pointerId, ...w, px: q });
  }
  host.addEventListener('pointerdown', down);
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', up);
  const leave = e => { if (!pointers.get(e.pointerId)?.down) pointers.delete(e.pointerId); };
  host.addEventListener('pointerleave', leave);
  const noMenu = e => { if (playing) e.preventDefault(); };
  host.addEventListener('contextmenu', noMenu);

  // ── the clock ──
  function tick() {
    if (bodies.pending) return;
    const t0 = performance.now();
    bodies.tick(1 / TICK, [...pointers.values()]);
    on.tick?.(1 / TICK);
    perf.tick[perf.n % 240] = performance.now() - t0;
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
    draw.destroy();
  }

  const mean = a => { const n = Math.min(perf.n, 240); if (!n) return 0; let s = 0; for (let i = 0; i < n; i++) s += a[i]; return s / n; };
  return {
    destroy,
    // a new document (an edit, an undo): the page builds again as it starts
    setDoc(next, page = pageId) { doc = next; pageId = doc?.scenes?.[page] ? page : doc?.root; built = false; W = 0; resize(); },
    setPage(id) { if (!doc?.scenes?.[id]) return false; pageId = id; built = false; W = 0; resize(); on.page?.(id); return true; },
    page: () => pageId, doc: () => doc,
    // playing: the clock runs and the page answers a touch. Not playing: the page as it starts, still.
    setPlaying(yes) { yes = Boolean(yes); if (yes === playing) return; playing = yes; pointers.clear(); presses.clear(); acc = 0; if (built) bodies.restart(); dirty = true; },
    playing: () => playing,
    restart() { if (built) { bodies.restart(); pointers.clear(); presses.clear(); acc = 0; tickNo = 0; dirty = true; } },
    setLang(l) { lang = l === 'en' ? 'en' : 'es'; layouts.clear(); dirty = true; },
    redraw() { dirty = true; },
    // the running scene: its parts are read and changed in place (the blocks do)
    bodies: () => bodies, scene: () => bodies.scene, world: () => world,
    partAt, layoutOf: id => { const t = bodies.scene.entities[id]?.components.text; return t ? layoutOf(id, t) : null; },
    measure: (font, ch) => measure(font, ch),
    toWorld: (x, y) => bodies.toWorld(x, y), toPx: (x, y) => bodies.toPx(x, y),
    // what shows of the page's world, in its metres: the page itself is the middle PAGE_M of it
    visible() { const a = bodies.toWorld(0, 0), b = bodies.toWorld(W, H); return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) }; },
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
      W, H, DPR, k, page: pageId, playing, built, ticks: tickNo, frames, kind: draw.kind, letters: draw.letters, parts: bodies.count, pxPerMetre: bodies.pxPerMetre,
      tickMs: +mean(perf.tick).toFixed(3), drawMs: +mean(perf.draw).toFixed(3),
      poses: Object.fromEntries(Object.entries(bodies.scene.entities).filter(([, e]) => e.components.text && e.components.transform).map(([id, e]) => [id, [+e.components.transform.pos.x.toFixed(4), +e.components.transform.pos.y.toFixed(4), +num(e.components.transform.rotation, 0).toFixed(2)]]))
    })
  };
}
