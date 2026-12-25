// Letter sheet for the canvas games: each letter is drawn once with fillText into a sheet, then copied
// with drawImage. Canvas fillText re-rasterises the glyph on every call and was the games' biggest
// cost (300 moving letters on a phone-speed CPU: 28 ms per frame with fillText, 1.6 ms from a sheet).
//
// draw() works like fillText with textAlign 'center' and textBaseline 'middle' at (0, 0) under the
// context's current transform, globalAlpha and clip. Pass the transform's device-pixel scale so the
// letter is rasterised at the size it is shown (DPR × any zoom). Letters are cached per font string,
// colour and scale: pass only colours that stay the same (a colour that changes every frame should
// keep using fillText). A font that has not loaded yet is drawn with fillText and cached once ready.
// lookup() also gives a letter set a part of a pixel to the right, and a letter's glow alone (its `fx`).
const SHEET = 1024, PAD = 2, MAX_SHEETS = 6, FAR = 4096;

let beforeSheetWrite = null; // set while a frame gate (below) is holding calls back
// opts.textRendering: the sheet's canvas textRendering ('geometricPrecision' draws the lighter, unsmoothed weight
// of macOS page text with -webkit-font-smoothing: antialiased, which the paragraph letters use)
// opts.textBaseline: what of a letter is at (0, 0): 'middle' (the default: as the games place letters) or
// 'alphabetic' (the line the letters stand on, as a page places text)
export function createGlyphAtlas(opts = {}) {
  const textRendering = opts.textRendering || '', textBaseline = opts.textBaseline || 'middle';
  const sheets = [];      // { cv, g, x, y, rowH }
  const cache = new Map(); // key → { cv, sx, sy, sw, sh, ox, oy }, null = nothing to draw, false = use fillText
  const ready = new Set(); // font strings known to be loaded
  let measure = null, epoch = 0, sheetIds = 0;

  function clear() { sheets.length = 0; cache.clear(); ready.clear(); epoch++; }
  // a web font that finishes loading after a letter was cached would leave the fallback face in the sheet
  if (typeof document !== 'undefined' && document.fonts?.addEventListener) document.fonts.addEventListener('loadingdone', clear);

  function fontReady(font) {
    if (ready.has(font)) return true;
    let ok = true;
    try { ok = document.fonts ? document.fonts.check(font) : true; } catch { ok = true; }
    if (ok) ready.add(font);
    return ok;
  }
  function newSheet() {
    if (sheets.length >= MAX_SHEETS) clear(); // a long session of resizes: start over
    const cv = document.createElement('canvas'); cv.width = SHEET; cv.height = SHEET;
    // ver: letters drawn into it so far; rows[k] = [top, bottom] of letter k (a GPU copy uploads only the new rows)
    const s = { cv, g: cv.getContext('2d'), x: 0, y: 0, rowH: 0, id: ++sheetIds, ver: 0, rows: [] };
    if (textRendering) s.g.textRendering = textRendering;
    sheets.push(s); return s;
  }
  function place(w, h) {
    let s = sheets[sheets.length - 1] || newSheet();
    if (s.x + w > SHEET) { s.x = 0; s.y += s.rowH; s.rowH = 0; }
    if (s.y + h > SHEET) { s = newSheet(); }
    const at = { s, x: s.x, y: s.y };
    s.x += w; s.rowH = Math.max(s.rowH, h);
    return at;
  }
  // fx (only for a letter that is not as fillText gives it at a whole pixel):
  //   fx.dx    the letter drawn that part of a device px to the right (0 to 1): small text that stands still is
  //            copied to a whole pixel from the cell nearest to where it falls, as sharp as the page's own text
  //   fx.glow  the cell holds only the letter's glow: a blur of that many px of the font's own size, in `color`
  //            (a colour with its own alpha); the letter itself is another cell, drawn over it
  function make(ch, font, color, shown, turned, fx = null) {
    // a turned letter on a 1× screen is drawn at 2× and scaled down, or it comes out ~5% lighter than
    // fillText; upright letters are drawn at their own size (pixel-identical to fillText)
    const scale = turned && shown < 2 ? shown * 2 : shown;
    measure ??= document.createElement('canvas').getContext('2d');
    measure.font = font; measure.textAlign = 'center'; measure.textBaseline = textBaseline;
    const m = measure.measureText(ch);
    const l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight, up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent;
    if (!(l + r > 0) || !(up + dn > 0)) return null;
    const dx = fx ? Math.min(1, Math.max(0, fx.dx || 0)) : 0, blur = fx && fx.glow > 0 ? fx.glow * scale : 0;
    const pad = PAD + (blur ? Math.ceil(blur * 1.5) + 1 : 0); // (a blur of b px reaches about 1.5 b)
    const ox = Math.ceil(l * scale) + pad, oy = Math.ceil(up * scale) + pad; // the letter's origin inside its cell
    const sw = ox + Math.ceil(r * scale + dx) + pad, sh = oy + Math.ceil(dn * scale) + pad;
    if (sw > SHEET || sh > SHEET) return false; // too big for a sheet: keep using fillText
    beforeSheetWrite?.(); // calls held back so far reach the screen while the sheet is still as they saw it
    const { s, x, y } = place(sw, sh);
    const g = s.g;
    g.setTransform(scale, 0, 0, scale, x + ox + dx, y + oy);
    g.font = font; g.textAlign = 'center'; g.textBaseline = textBaseline; g.fillStyle = color;
    if (blur) {
      // only the glow lands in the cell: the letter is drawn far outside the sheet and its shadow comes back here
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(x, y, sw, sh); g.clip();
      g.setTransform(scale, 0, 0, scale, x + ox + dx - FAR, y + oy);
      g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = FAR; g.shadowOffsetY = 0; g.fillStyle = '#000';
      g.fillText(ch, 0, 0);
      g.restore();
    } else g.fillText(ch, 0, 0);
    s.rows.push(y, y + sh); s.ver++;
    return { cv: s.cv, s, sx: x, sy: y, sw, sh, ox, oy, k: 1 / scale, aw: m.width }; // (aw: how far the letter moves the pen, in the font's own px)
  }

  // g: the target context (its transform already places and turns the letter); scale: device px per unit;
  // turned: the transform rotates the letter (not upright)
  function fallback(g, ch, font, color) {
    const tr = g.textRendering;
    if (textRendering) g.textRendering = textRendering;
    g.font = font; g.textAlign = 'center'; g.textBaseline = textBaseline; g.fillStyle = color; g.fillText(ch, 0, 0);
    if (textRendering) g.textRendering = tr;
  }
  // the sheet cell of a letter: { cv, s (its sheet), sx, sy, sw, sh, ox, oy, k, aw }, null = nothing to draw (a space),
  // false = not in a sheet (too big, or its font has not loaded yet: draw it with fillText)
  function lookup(ch, font, color, scale, turned = false, fx = null) {
    if (!fontReady(font)) return false;
    const key = font + '|' + color + '|' + scale + (turned ? '|t|' : '|u|') + ch + (fx ? '|' + (fx.dx || 0) + '|' + (fx.glow || 0) : '');
    let e = cache.get(key);
    if (e === undefined) { e = make(ch, font, color, scale, turned, fx); cache.set(key, e); }
    return e;
  }
  function draw(g, ch, font, color, scale, turned = false) {
    const e = lookup(ch, font, color, scale, turned);
    if (e === null) return;
    if (e === false) { fallback(g, ch, font, color); return; }
    const k = e.k;
    g.drawImage(e.cv, e.sx, e.sy, e.sw, e.sh, -e.ox * k, -e.oy * k, e.sw * k, e.sh * k);
  }

  // sheets and epoch (bumped when everything is dropped) let a GPU copy of the sheets stay in step
  return { draw, clear, lookup, get sheets() { return sheets; }, get epoch() { return epoch; } };
}

// ── Skipping a frame that would paint the picture already there ──
// draw() is run against a stand-in that writes the calls down. While they are the calls of the last painted frame,
// argument for argument, nothing is sent to the canvas, which keeps its picture; from the first one that is not,
// what was held back is sent and the rest goes straight through, in the order draw() made them. A frame that writes
// a new letter into the sheet is painted as before and once more after: Chrome samples a sheet written between two
// copies a shade differently (a few levels in a few pixels), so that picture is not the one the same calls give next.
// Numbers are compared as the canvas takes them (32-bit floats), so a pile that hums in the thirteenth decimal is
// still; there is no threshold. Woken by: any different call or value (a letter, the parallax, a colour, a new
// letter), a font that arrives (same calls, other shapes), reset() after whatever sized the canvas (that wipes it),
// a lost context, and the page coming back into view.
const CALLS = ['setTransform', 'clearRect', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'stroke', 'fill', 'arc', 'ellipse', 'rect', 'clip', 'save', 'restore', 'rotate', 'drawImage', 'fillText'];
const PROPS = ['strokeStyle', 'fillStyle', 'lineWidth', 'lineCap', 'lineJoin', 'font', 'textAlign', 'textBaseline', 'globalAlpha', 'textRendering'];
const BUSY = 8, DIRECT = 32; // after BUSY painted frames in a row, the next DIRECT are drawn straight (a moving scene pays nothing)

export function createFrameGate(real) {
  let now = [], last = [], n = 0, sent = 0, lastN = -1, differs = false, painted = 0, direct = 0, wrote = false;
  const put = v => { const was = last[n]; if (!differs && v !== was && !(typeof v === 'number' && typeof was === 'number' && Math.fround(v) === Math.fround(was))) differs = true; now[n++] = v; };
  function send() { // what draw() asked for and the canvas has not had
    for (let i = sent; i < n;) {
      const op = now[i++];
      if (op < 0) { real[PROPS[-1 - op]] = now[i++]; continue; }
      const name = CALLS[op], c = now[i++];
      if (c === 0) real[name]();
      else if (c === 2) real[name](now[i], now[i + 1]);
      else if (c === 6) real[name](now[i], now[i + 1], now[i + 2], now[i + 3], now[i + 4], now[i + 5]);
      else real[name](...now.slice(i, i + c));
      i += c;
    }
    sent = n;
  }
  const goLive = () => { differs = true; wrote = true; send(); };
  const rec = {};
  CALLS.forEach((name, op) => { rec[name] = function () { put(op); put(arguments.length); for (let i = 0; i < arguments.length; i++) put(arguments[i]); if (differs) send(); }; });
  PROPS.forEach((name, k) => Object.defineProperty(rec, name, { get: () => '', set: v => { put(-1 - k); put(v); if (differs) send(); } }));
  Object.preventExtensions(rec); // (a call or setting the list lacks must fail loudly, not be dropped)
  const reset = () => { lastN = -1; painted = 0; direct = 0; };
  const onShow = () => { if (document.visibilityState === 'visible') reset(); };
  document.fonts?.addEventListener?.('loadingdone', reset);
  document.addEventListener('visibilitychange', onShow);
  real.canvas.addEventListener('contextlost', reset);
  real.canvas.addEventListener('contextrestored', reset);
  return {
    reset,
    // draw(g): g is what to draw on this time (the canvas's context, or the stand-in)
    paint(draw) {
      if (direct > 0) { direct--; lastN = -1; draw(real); return; }
      n = 0; sent = 0; wrote = false; differs = lastN < 0;
      beforeSheetWrite = goLive;
      try { draw(rec); } finally { beforeSheetWrite = null; }
      if (!differs && n === lastN) { painted = 0; return; }
      send(); // (a frame that only stops short of the last one)
      const t = last; last = now; now = t;
      lastN = wrote ? -1 : n; // (a picture painted while its sheet was being written is painted once more)
      if (++painted >= BUSY) { painted = 0; direct = DIRECT; }
    },
    destroy() { document.fonts?.removeEventListener?.('loadingdone', reset); document.removeEventListener('visibilitychange', onShow); }
  };
}
