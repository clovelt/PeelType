// Moving letters of the paragraph scenes are drawn on a canvas; letters at rest stay page text.
// A letter that moves had its span's transform rewritten every frame: each write was a style recalc and a
// repaint, and with a strip in the hand that was most of the frame (CPU 4x slower, main thread per frame while
// dragging, over three batches: poem 6.8-7.2 -> 5.2-6.0 ms, Chat 6.0-8.1 -> 4.6-7.2, default scene 8.2-8.3 ->
// 4.9-5.5; at rest within 0-6%). Here a moving letter's span is hidden and stays where it was;
// the letter is drawn from the glyph sheet (glyph-atlas.js) on a canvas at its stacking level. When it is still
// for a moment, or stops qualifying, placeLetterEl() puts the span back exactly where the letter is drawn.
//
// Only plain letters go to the canvas: a letter with a decoration, censor bar, shake/float, gradient fill, a
// fading opacity, or any class not listed in PLAIN stays a span. Nothing goes to the canvas while the editor is
// open, in thumbnail mode, or when the camera scales the page.
//
// The canvases live inside #container, so the page scrolls them with the letters between frames; each frame a
// canvas is moved over the band of the window its letters are in and redrawn, only when one of them moved.
// Canvas letters are picked by where they are drawn (letterAt, used by main.js before any span gets the press).
import { createGlyphAtlas } from './glyph-atlas.js';
import { make2d, makeGl, makeGpu, initGpu } from './letter-gpu.js';

// (selected-block only shows while the editor is open, and then nothing is on the canvas)
const PLAIN = new Set(['letter', 'draggable', 'dragging', 'chat-letter', 'bb-strong', 'bb-em', 'selected-block']);
const MARGIN = 0.25; // extra height above and below the window, as a share of it (letters scrolled in before the next frame)
const BAND = 64;     // the canvas covers the letters' band of the window, in steps of this many CSS px

export function createLetterCanvas(state) {
  const atlas = createGlyphAtlas({ textRendering: 'geometricPrecision' }); // the letters' own weight (see .letter in style.css)
  const layers = new Map();      // z-index → { cv, g, set: Set<idx> }
  const plainClass = new Map();  // className → only plain classes
  const looks = new Map();       // className|family|size|color → { font, color, z, size, mid }
  const on = new Set();          // indices drawn on a canvas
  // what draws them (js/letter-gpu.js): WebGPU, else WebGL2, else Canvas2D. Measured in the app (CPU 4x slower):
  // while dragging, WebGL2 costs ~0.1-0.4 ms less a frame than WebGPU (WebGPU's upload and submit calls cost more on
  // the page's thread), but growing a WebGL canvas costs 2-11 ms and gave the worst stutters when grabbing and
  // letting go again and again (frames over 25 ms in 3 runs: WebGPU 1, Canvas2D 2, WebGL2 3). WebGPU starts in the
  // background; Canvas2D draws until it is ready. ?letterCanvas=gpu|gl|2d puts one first (tests),
  // ?letterCanvas=off keeps every letter a span. A lost or failed kind is skipped from then on.
  const want = (() => { try { return new URLSearchParams(location.search).get('letterCanvas') || 'gpu'; } catch { return 'gpu'; } })();
  const order = want === 'gl' ? ['gl', 'gpu', '2d'] : want === '2d' ? ['2d'] : ['gpu', 'gl', '2d'];
  const failed = new Set();
  let gpu = null, gpuState = 'idle', kind = '2d';
  function startGpu() {
    if (gpuState !== 'idle') return;
    gpuState = 'pending';
    initGpu().then(G => { gpuState = G ? 'ready' : 'failed'; gpu = G; if (!G) failed.add('gpu'); dirty = true; })
      .catch(() => { gpuState = 'failed'; failed.add('gpu'); dirty = true; });
  }
  // the kind to draw with now: the first in order that works (Canvas2D while WebGPU is still starting, if it comes first)
  function pick() {
    for (const k of order) {
      if (failed.has(k)) continue;
      if (k === 'gpu') {
        if (gpuState === 'ready' && !gpu.lost) return 'gpu';
        if (gpuState === 'ready' && gpu.lost) { failed.add('gpu'); continue; }
        startGpu();
        if (gpuState === 'pending' && k === order[0]) return '2d';
        continue;
      }
      return k;
    }
    return '2d';
  }
  // (WebGPU starts at the first pick(): when the page warms its drawers or a first letter moves, not on pages
  // without paragraph letters)
  // a GPU drawer starts in ~1.5 ms (context, shaders, first draw): make the usual ones (draggable letters z 32, the letter in
  // the hand z 36) while the page is idle, on pages that have paragraph letters, so the first pull does not pay
  const warm = () => { if (want === 'off' || !state.els?.length || !state.container) return; for (const z of [32, 36]) if (!layers.has(z)) { try { layer(z); } catch {} } };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(warm, { timeout: 3000 }); else setTimeout(warm, 2000);
  let dirty = false, lastL = NaN, lastT = NaN, lastW = 0, lastH = 0, lastDpr = 0, enabled = true, measure = null;

  function allowed() {
    if (want === 'off') return false;
    const b = document.body;
    if (b.classList.contains('editor-open') || b.classList.contains('thumb-mode')) return false;
    const t = state.container?.style.transform;
    return !(t && /scale|matrix/.test(t));
  }

  function plain(el) {
    const cn = el.className;
    let ok = plainClass.get(cn);
    if (ok === undefined) { ok = cn.split(/\s+/).every(c => !c || PLAIN.has(c)); plainClass.set(cn, ok); }
    if (!ok) return false;
    const s = el.style;
    return (s.opacity === '' || s.opacity === '1') && (!s.backgroundImage || s.backgroundImage === 'none') && !s.webkitTextFillColor && s.display !== 'none';
  }

  function lookOf(el) {
    const s = el.style, key = el.className + '|' + s.fontFamily + '|' + s.fontSize + '|' + (state.schemeInk || s.color);
    if (el.ptLookKey === key) return el.ptLook;
    let lk = looks.get(key);
    if (!lk) {
      const cs = getComputedStyle(el);
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      measure ??= document.createElement('canvas').getContext('2d');
      measure.font = font; measure.textBaseline = 'alphabetic';
      const a = measure.measureText('x'); measure.textBaseline = 'middle';
      const b = measure.measureText('x');
      const size = parseFloat(cs.fontSize);
      // the span is line-height 1: its box is one em tall, the font's ascent + descent centred in it
      const base = (size - (a.fontBoundingBoxAscent + a.fontBoundingBoxDescent)) / 2 + a.fontBoundingBoxAscent;
      const mid = base - size / 2 - (a.fontBoundingBoxAscent - b.fontBoundingBoxAscent); // where the sheet's 'middle' goes, from the box centre
      const z = cs.zIndex === 'auto' ? 0 : (parseInt(cs.zIndex, 10) || 0);
      lk = { font, color: cs.color, z, size, mid };
      looks.set(key, lk);
    }
    el.ptLookKey = key; el.ptLook = lk;
    return lk;
  }

  // a canvas and its drawer of the current kind (a kind that cannot start is skipped from then on)
  function drawer(z) {
    for (;;) {
      kind = pick();
      const cv = document.createElement('canvas');
      cv.className = 'letter-canvas';
      cv.style.zIndex = String(z);
      cv.setAttribute('aria-hidden', 'true');
      let r = null;
      try { r = kind === 'gpu' ? makeGpu(cv, gpu, atlas) : kind === 'gl' ? makeGl(cv, atlas) : make2d(cv, atlas.draw); } catch { r = null; }
      if (r) return r;
      failed.add(kind);
      if (kind === '2d') return make2d(document.createElement('canvas'), atlas.draw);
    }
  }
  function layer(z) {
    let L = layers.get(z);
    if (!L) { L = { r: null, set: new Set(), shown: false, z }; layers.set(z, L); }
    if (!L.r) L.r = drawer(z);
    if (!L.r.cv.parentNode) state.container.appendChild(L.r.cv);
    return L;
  }
  // the layer's canvas is of an older kind, or its GPU context was lost: a new canvas in its place
  function renew(L) {
    if (L.r.lost) failed.add(L.r.kind);
    const old = L.r.cv, r = drawer(L.z);
    if (old.parentNode) old.replaceWith(r.cv); else state.container.appendChild(r.cv);
    old.width = 0; old.height = 0;
    L.r = r; L.shown = false;
  }

  // the letter just moved (render() already stored lastRenderedX/Y/Angle): draw it on a canvas if it qualifies.
  // false = it does not: the caller writes its span as before.
  function take(el, i) {
    if (!enabled || !plain(el)) { if (el.ptCanvas) release(el); return false; }
    const lk = lookOf(el);
    if (el.ptCanvas && el.ptZ !== lk.z) release(el);
    if (!el.ptCanvas) {
      el.ptCanvas = true; el.ptZ = lk.z; el.ptIdx = i;
      el.style.visibility = 'hidden';
      layer(lk.z).set.add(i); on.add(i);
    }
    el.ptSeen = el.ptPlain = frameNo; // plain() was just asked: draw() need not ask again
    dirty = true;
    return true;
  }
  // back to page text (placeLetterEl calls this before it places the span)
  function release(el) {
    if (!el.ptCanvas) return;
    el.ptCanvas = false;
    el.style.visibility = '';
    const i = el.ptIdx;
    on.delete(i); layers.get(el.ptZ)?.set.delete(i);
    dirty = true;
  }
  // a canvas letter that did not move this frame (still drawn where it is)
  function keep(el) { el.ptSeen = frameNo; }

  let frameNo = 0;
  function beginFrame() {
    frameNo++;
    const was = enabled;
    enabled = allowed();
    if (was && !enabled) flush();
  }
  // every canvas letter back to its span (editor opened, page rebuilt…)
  function flush() {
    for (const i of [...on]) {
      const el = state.els[i];
      if (!el) { on.delete(i); continue; }
      state.placeLetterEl(el, state.lastRenderedX[i], state.lastRenderedY[i], state.lastRenderedAngle[i], false);
    }
    draw();
  }

  function draw() {
    // letters render() did not visit this frame (deleted, out of the frame window), and still ones that stopped
    // qualifying (a paragraph fading out, a class added), go back to their spans
    for (const i of on) {
      const el = state.els[i];
      if (!el) { on.delete(i); dirty = true; continue; }
      if (el.ptSeen !== frameNo || (el.ptPlain !== frameNo && !plain(el))) {
        const l = state.letters[i];
        if (l?.deleted) release(el);
        else state.placeLetterEl(el, state.lastRenderedX[i], state.lastRenderedY[i], state.lastRenderedAngle[i], false);
      }
    }
    const fv = state.frameViewport;
    if (!fv) return;
    const dpr = window.devicePixelRatio || 1, W = fv.width, H = fv.height;
    const cl = fv.containerLeft, ct = fv.containerTop;
    if (cl !== lastL || ct !== lastT || W !== lastW || H !== lastH || dpr !== lastDpr) { if (on.size || lastW) dirty = true; }
    if (!dirty) return;
    dirty = false; lastL = cl; lastT = ct; lastW = W; lastH = H; lastDpr = dpr;
    const m = Math.round(H * MARGIN), left = `${-cl}px`, cw = Math.ceil(W * dpr);
    const bounce = [];
    kind = pick();
    for (const L of layers.values()) {
      if (L.r.kind !== kind || L.r.lost) renew(L);
      const R = L.r, cv = R.cv;
      if (!L.set.size) {
        if (L.shown) { cv.style.display = 'none'; L.shown = false; cv.width = 0; cv.height = 0; } // memory back
        continue;
      }
      // only the band of the window the letters are in (a full window at 3x was ~18 MB a canvas); the canvas
      // grows, it does not shrink until it is empty, so a falling letter does not reallocate it every frame
      let y0 = Infinity, y1 = -Infinity;
      for (const i of L.set) {
        const lk = state.els[i].ptLook, y = state.lastRenderedY[i] + ct, r = lk.size * 1.2;
        if (y - r < y0) y0 = y - r;
        if (y + lk.size + r > y1) y1 = y + lk.size + r;
      }
      y0 = Math.max(-m, Math.floor(y0 / BAND) * BAND); y1 = Math.min(H + m, Math.ceil(y1 / BAND) * BAND);
      if (!(y1 > y0)) { y1 = y0 + BAND; }
      // growing by half again at a time (up to the window and its margins): a WebGL canvas resize costs 1-3 ms
      // with the CPU 4x slower, and letters spreading out made it grow a little every few frames
      const need = Math.ceil((y1 - y0) * dpr), most = Math.ceil((H + 2 * m) * dpr);
      R.begin(cw, cv.width !== cw || cv.height < need ? Math.min(most, Math.max(need, Math.ceil(cv.height * 1.5), Math.ceil(need * 1.5))) : cv.height);
      const bandH = cv.height / dpr;
      if (!L.shown) { cv.style.display = 'block'; L.shown = true; }
      // container coordinates of the window's left edge and of the band's top
      const topPx = `${y0 - ct}px`, cssW = `${W}px`, cssH = `${bandH}px`;
      if (cv.style.left !== left) cv.style.left = left;
      if (cv.style.top !== topPx) cv.style.top = topPx;
      if (cv.style.width !== cssW) cv.style.width = cssW;
      if (cv.style.height !== cssH) cv.style.height = cssH;
      for (const i of L.set) {
        const lk = state.els[i].ptLook, l = state.letters[i];
        const w = l?.w ?? lk.size * 0.5, h = lk.size;
        const x = state.lastRenderedX[i] + cl, y = state.lastRenderedY[i] + ct - y0;
        if (y + h < -h || y - h > bandH || x + w < -h || x - h > W) continue;
        const a = state.lastRenderedAngle[i] || 0, c = Math.cos(a) * dpr, sn = Math.sin(a) * dpr;
        const cx = (x + w / 2) * dpr, cy = (y + h / 2) * dpr, d = lk.mid;
        const ch = l?.ch ?? state.els[i].textContent, turned = Math.abs(sn) > 0.02 * dpr;
        const cell = atlas.lookup(ch, lk.font, lk.color, dpr, turned);
        if (cell === null) continue; // nothing to draw (a space)
        if (cell === false) { // not in a sheet (its font is still loading, or it is too big)
          if (R.addText) R.addText([ch, lk.font, lk.color, dpr, turned], c, sn, -sn, c, cx - sn * d, cy + c * d);
          else bounce.push(i); // a GPU can't fillText: the letter goes back to its span
          continue;
        }
        R.add(cell, c, sn, -sn, c, cx - sn * d, cy + c * d);
      }
      R.end();
    }
    for (const i of bounce) { const el = state.els[i]; if (el) state.placeLetterEl(el, state.lastRenderedX[i], state.lastRenderedY[i], state.lastRenderedAngle[i], false); }
    if (bounce.length) dirty = true;
  }

  // the topmost draggable canvas letter under a point (client coordinates), or -1
  function letterAt(clientX, clientY) {
    if (!on.size) return -1;
    const fv = state.frameViewport;
    const px = clientX - fv.containerLeft, py = clientY - fv.containerTop;
    let best = -1, bestZ = -Infinity;
    for (const i of on) {
      const el = state.els[i];
      if (!el.ptDraggable || el.ptZ < bestZ) continue;
      const l = state.letters[i], h = el.ptLook.size, w = l?.w ?? h * 0.5, a = state.lastRenderedAngle[i] || 0;
      const dx = px - (state.lastRenderedX[i] + w / 2), dy = py - (state.lastRenderedY[i] + h / 2);
      const c = Math.cos(a), s = Math.sin(a);
      if (Math.abs(dx * c + dy * s) <= w / 2 && Math.abs(-dx * s + dy * c) <= h / 2 && (el.ptZ > bestZ || i > best)) { best = i; bestZ = el.ptZ; }
    }
    return best;
  }

  // the page's colours changed (js/game-schemes.js): the letters on the canvas take the new one
  function recolor() { for (const i of on) if (state.els[i]) lookOf(state.els[i]); dirty = true; }

  // the page was rebuilt (new spans): forget every canvas letter
  function reset() {
    on.clear();
    for (const L of layers.values()) { L.set.clear(); L.shown = false; if (L.r) L.r.cv.style.display = 'none'; }
    dirty = true;
  }

  return { take, keep, release, reset, beginFrame, draw, flush, recolor, letterAt, has: i => on.has(i), get size() { return on.size; },
    get kind() { return want === 'off' ? 'off' : kind; } }; // kind: which drawer draws now (tests)
}
