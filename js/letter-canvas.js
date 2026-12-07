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
  let dirty = false, lastL = NaN, lastT = NaN, lastW = 0, lastH = 0, lastDpr = 0, enabled = true, measure = null;

  function allowed() {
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
    const s = el.style, key = el.className + '|' + s.fontFamily + '|' + s.fontSize + '|' + s.color;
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

  function layer(z) {
    let L = layers.get(z);
    if (!L) {
      const cv = document.createElement('canvas');
      cv.className = 'letter-canvas';
      cv.style.zIndex = String(z);
      cv.setAttribute('aria-hidden', 'true');
      L = { cv, g: cv.getContext('2d'), set: new Set(), shown: false };
      layers.set(z, L);
    }
    if (!L.cv.parentNode) state.container.appendChild(L.cv);
    return L;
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
    el.ptSeen = frameNo;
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
      if (el.ptSeen !== frameNo || !plain(el)) {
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
    for (const L of layers.values()) {
      const cv = L.cv, g = L.g;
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
      const need = Math.ceil((y1 - y0) * dpr);
      if (cv.width !== cw || cv.height < need) { cv.width = cw; cv.height = need; }
      else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, cv.height); }
      const bandH = cv.height / dpr;
      if (!L.shown) { cv.style.display = 'block'; L.shown = true; }
      // container coordinates of the window's left edge and of the band's top
      const topPx = `${y0 - ct}px`, cssW = `${W}px`, cssH = `${bandH}px`;
      if (cv.style.left !== left) cv.style.left = left;
      if (cv.style.top !== topPx) cv.style.top = topPx;
      if (cv.style.width !== cssW) cv.style.width = cssW;
      if (cv.style.height !== cssH) cv.style.height = cssH;
      g.globalAlpha = 1;
      for (const i of L.set) {
        const lk = state.els[i].ptLook, l = state.letters[i];
        const w = l?.w ?? lk.size * 0.5, h = lk.size;
        const x = state.lastRenderedX[i] + cl, y = state.lastRenderedY[i] + ct - y0;
        if (y + h < -h || y - h > bandH || x + w < -h || x - h > W) continue;
        const a = state.lastRenderedAngle[i] || 0, c = Math.cos(a) * dpr, sn = Math.sin(a) * dpr;
        const cx = (x + w / 2) * dpr, cy = (y + h / 2) * dpr, d = lk.mid;
        g.setTransform(c, sn, -sn, c, cx - sn * d, cy + c * d);
        atlas.draw(g, l?.ch ?? state.els[i].textContent, lk.font, lk.color, dpr, Math.abs(sn) > 0.02 * dpr);
      }
    }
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

  // the page was rebuilt (new spans): forget every canvas letter
  function reset() {
    on.clear();
    for (const L of layers.values()) { L.set.clear(); L.shown = false; L.cv.style.display = 'none'; }
    dirty = true;
  }

  return { take, keep, release, reset, beginFrame, draw, flush, letterAt, has: i => on.has(i), get size() { return on.size; } };
}
