// Letter sheet for the canvas games: each letter is drawn once with fillText into a sheet, then copied
// with drawImage. Canvas fillText re-rasterises the glyph on every call and was the games' biggest
// cost (300 moving letters on a phone-speed CPU: 28 ms per frame with fillText, 1.6 ms from a sheet).
//
// draw() works like fillText with textAlign 'center' and textBaseline 'middle' at (0, 0) under the
// context's current transform, globalAlpha and clip. Pass the transform's device-pixel scale so the
// letter is rasterised at the size it is shown (DPR × any zoom). Letters are cached per font string,
// colour and scale: pass only colours that stay the same (a colour that changes every frame should
// keep using fillText). A font that has not loaded yet is drawn with fillText and cached once ready.
const SHEET = 1024, PAD = 2, MAX_SHEETS = 6;

// opts.textRendering: the sheet's canvas textRendering ('geometricPrecision' draws the lighter, unsmoothed weight
// of macOS page text with -webkit-font-smoothing: antialiased, which the paragraph letters use)
export function createGlyphAtlas(opts = {}) {
  const textRendering = opts.textRendering || '';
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
  function make(ch, font, color, shown, turned) {
    // a turned letter on a 1× screen is drawn at 2× and scaled down, or it comes out ~5% lighter than
    // fillText; upright letters are drawn at their own size (pixel-identical to fillText)
    const scale = turned && shown < 2 ? shown * 2 : shown;
    measure ??= document.createElement('canvas').getContext('2d');
    measure.font = font; measure.textAlign = 'center'; measure.textBaseline = 'middle';
    const m = measure.measureText(ch);
    const l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight, up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent;
    if (!(l + r > 0) || !(up + dn > 0)) return null;
    const ox = Math.ceil(l * scale) + PAD, oy = Math.ceil(up * scale) + PAD; // the letter's origin inside its cell
    const sw = ox + Math.ceil(r * scale) + PAD, sh = oy + Math.ceil(dn * scale) + PAD;
    if (sw > SHEET || sh > SHEET) return false; // too big for a sheet: keep using fillText
    const { s, x, y } = place(sw, sh);
    const g = s.g;
    g.setTransform(scale, 0, 0, scale, x + ox, y + oy);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
    g.fillText(ch, 0, 0);
    s.rows.push(y, y + sh); s.ver++;
    return { cv: s.cv, s, sx: x, sy: y, sw, sh, ox, oy, k: 1 / scale };
  }

  // g: the target context (its transform already places and turns the letter); scale: device px per unit;
  // turned: the transform rotates the letter (not upright)
  function fallback(g, ch, font, color) {
    const tr = g.textRendering;
    if (textRendering) g.textRendering = textRendering;
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(ch, 0, 0);
    if (textRendering) g.textRendering = tr;
  }
  // the sheet cell of a letter: { cv, s (its sheet), sx, sy, sw, sh, ox, oy, k }, null = nothing to draw (a space),
  // false = not in a sheet (too big, or its font has not loaded yet: draw it with fillText)
  function lookup(ch, font, color, scale, turned = false) {
    if (!fontReady(font)) return false;
    const key = font + '|' + color + '|' + scale + (turned ? '|t|' : '|u|') + ch;
    let e = cache.get(key);
    if (e === undefined) { e = make(ch, font, color, scale, turned); cache.set(key, e); }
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
