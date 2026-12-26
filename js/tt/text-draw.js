// text-draw.js — puts letters on the screen: each one copied from the glyph sheet (js/glyph-atlas.js) by the
// drawer this device has (js/letter-gpu.js: WebGPU, else WebGL2, else Canvas2D). The same two modules draw the
// moving letters of the paragraph scenes; nothing about drawing a letter lives here, only what a page of text
// parts needs on top: one canvas, letters of any size, see-through letters, a glow, and text that is as sharp
// as the page's own while it stands still.
//
//   const td = createTextDraw(host, { order });        // order: which kinds to try, first to last
//   td.begin(w, h);                                    // device px: sizes and clears the canvas
//   td.shift(x, y);                                    // what is drawn from here on goes that far (device px) from where it is
//                                                      //   put: a sheet of text moved under the screen (begin: 0, 0)
//   td.run(font, color, a, b, c, d, state, glow, glowColor, exact, glows)
//                                                      // the letters that follow share a font (at NOMINAL px), a
//                                                      //   colour and a transform: the letter's own frame (NOMINAL
//                                                      //   px a line, y down, the line it stands on at 0) to device px
//   td.put(ch, x, y, alpha);                           // one letter of the run: its middle at x, the line it stands on at y (device px)
//   td.put(ch, x, y, alpha, cos, sin);                 // the same letter turned about that point (clockwise), on its own:
//                                                      //   a letter of a text whose letters have come loose
//   td.pen(ch, pen, y, alpha);                         // one letter of a run at rest by where it starts: `pen` (device px),
//                                                      //   no sum between it and the quarter of a pixel it is put on
//   td.end();
// state: MOVING (its size is changing), SIZED (it moves or turns, at a size it keeps), REST (as it was last frame).
// glow: a blur around every letter of the run, in px of the letter's own frame; glowColor: a CSS colour;
// glows: how many times it is laid down, one on another (1).
// exact: its letters are kept at the very size the transform says (a text that keeps a size is otherwise shown
// at the sixty-fourth of a px nearest to it).
//
// Why a run: what a letter costs is finding its cell in the sheet, and that depends on the font, the colour
// and the size on the screen, which a text's letters share. They are worked out once a run, and each letter
// is then one read of a small table.
//
// A letter is kept in the sheet at the size it is shown. A text that keeps its size has its letters at exactly
// that size; while a size is changing they are taken a step above it (a quarter of a doubling), so a text that
// grows does not fill the sheet with a new set of letters every frame. Never above MAX_RASTER times NOMINAL:
// a letter shown bigger than that is the sheet's, scaled up.
// A text at rest is put the way a page puts its own: the line it stands on on a whole pixel, and each letter
// copied from the cell that has it starting at the quarter of a pixel nearest to where it starts (SUB places).
// The same picture as the page's text, where a letter between two pixels would be a blur of both.
// A shift is added after all that: letters set on the pixels of a sheet, and the sheet then moved by any
// fraction of a pixel, are a blur of two pixels again, as a web page's layer is while it is moved.
import { createGlyphAtlas } from '../glyph-atlas.js';
import { createDrawerPicker } from '../letter-gpu.js';

export const MOVING = 0, SIZED = 1, REST = 2;
const NOMINAL = 100;
const MAX_RASTER = 3, STEPS = 4;
const EXACT = 64;    // sizes a text keeps are told apart to a 64th of a device px (a cell is then copied one px to one)
const SUB = 4;       // places within a pixel where a letter at rest can start
const UP = 0.5 + 1 / 128; // a half goes up, as a page rounds (and a hair more: the sums that come here are not exact)

// own(font): is this a face whose bold or slant the browser makes up? How much it makes up depends on the size
// the letters are made at, so such a text, when it keeps its size and stands upright, has its cells made with
// the face at its own size, as a page makes them, and not at the size all are measured at, scaled.
export function createTextDraw(host, { order = ['gpu', 'gl', '2d'], own = null } = {}) {
  const atlas = createGlyphAtlas({ textBaseline: 'alphabetic' }); // (a letter is put by the line it stands on, as a page puts it)
  let stale = false;
  const drawers = createDrawerPicker(atlas, order, () => { stale = true; });
  let R = null, letters = 0, lastLetters = 0;

  // the canvas of the kind that draws now (WebGPU arrives a moment after the first frame; a lost context moves on)
  function ensure() {
    const kind = drawers.pick();
    if (R && R.kind === kind && !R.lost) return;
    if (R?.lost) drawers.fail(R.kind);
    const old = R?.cv;
    R = drawers.make(cv => { cv.className = 'tt-letters'; cv.setAttribute('aria-hidden', 'true'); });
    if (old?.parentNode) old.replaceWith(R.cv); else host.appendChild(R.cv);
    if (old) { old.width = 0; old.height = 0; }
  }

  // ── the cells of a look: one table per font, colour and size on the screen (and place within a pixel, or glow) ──
  const looks = new Map(); // key → Map(letter → cell, or null: nothing to draw). A letter not in the sheet is not kept.
  let seen = atlas.epoch;
  const tableOf = key => { let m = looks.get(key); if (!m) looks.set(key, m = new Map()); return m; };
  // the sheets were dropped (a font arrived, a long session): every cell kept here is gone
  const dropped = () => { if (atlas.epoch === seen) return false; looks.clear(); seen = atlas.epoch; return true; };

  // ── the run being drawn ──
  let on = false, rFont = '', rNom = '', rColor = '', rKey = '', rShown = 0, rCell = 0, rTurned = false, ra = 0, rb = 0, rc = 0, rd = 0, rq = 1; // (rFont at rCell: what a cell is made from; rNom at rShown: the face as it is measured)
  let cells = null, snap = false, subs = null, glow = null, glowCells = null, glowN = 1;
  let sx = 0, sy = 0; // the shift
  const tables = () => {
    cells = tableOf(rKey);
    subs = subs ? cells.subs || (cells.subs = Array.from({ length: SUB }, (_, i) => tableOf(rKey + '|x' + i))) : null;
    glowCells = glow ? tableOf(rKey + '|g' + glow.key) : null;
  };
  // a letter's cell, asked of the sheet: the first time a look shows that letter
  // n, dx: one of the SUB cells of a letter at rest, drawn `dx` of a pixel to the right
  function ask(which, n, ch, dx) {
    let cell = which === 'glow' ? atlas.lookup(ch, rFont, glow.color, rCell, rTurned, glow) : atlas.lookup(ch, rFont, rColor, rCell, rTurned, n >= 0 ? { dx } : null);
    if (cell && rCell !== rShown) cell = { ...cell, k: 1 / rShown }; // (made at its own size: a px of it is still so much of the face as it is measured)
    if (dropped()) tables(); // (asking made the sheets start over: this run's tables are new)
    if (cell !== false) (which === 'glow' ? glowCells : n >= 0 ? subs[n] : cells).set(ch, cell);
    return cell;
  }
  // A letter at rest that starts at `pen` (half: half of what it moves the pen on): the cell that has it starting
  // at the quarter of a pixel nearest to that (a half goes up, as the page's own), and in `at` where that cell is put
  let at = 0;
  function quarter(ch, pen, half) {
    let whole = Math.floor(pen), n = Math.round((pen - whole) * SUB);
    if (n === SUB) { n = 0; whole++; }
    const mid = n / SUB + half, px = Math.floor(mid);
    let sub = subs[n].get(ch);
    if (sub === undefined) sub = ask('', n, ch, mid - px);
    at = whole + px;
    return sub;
  }
  // the letters of a run with a glow wait until its glows are all down: a glow never lies on its own text
  let held = [], heldN = 0;
  function flush() {
    for (let i = 0; i < heldN; i += 4) R.add(held[i], ra, rb, rc, rd, held[i + 1], held[i + 2], held[i + 3]); // (held where they go, shift and all)
    heldN = 0;
  }

  return {
    begin(w, h) { stale = false; ensure(); R.begin(w, h); letters = 0; on = false; heldN = 0; sx = 0; sy = 0; dropped(); },
    shift(x, y) { sx = x; sy = y; },
    run(font, color, a, b, c, d, state = MOVING, glowPx = 0, glowColor = '', exact = false, glows = 1) {
      if (heldN) flush();
      const s = Math.sqrt(Math.abs(a * d - b * c)); // device px for one px of the letter's own frame
      on = s > 0;
      if (!on) return;
      const turned = Math.abs(b) > 0.02 * s, unit = NOMINAL * EXACT;
      const shown = Math.min(turned ? MAX_RASTER / 2 : MAX_RASTER, state === MOVING ? 2 ** (Math.ceil(Math.log2(s) * STEPS) / STEPS) : exact ? s : Math.max(1, Math.round(s * unit)) / unit);
      const sized = own !== null && state !== MOVING && !turned && own(font);
      rNom = font; rFont = sized ? font.replace(NOMINAL + 'px', +(NOMINAL * shown).toFixed(6) + 'px') : font; rCell = sized ? 1 : shown;
      rColor = color; rShown = shown; rTurned = turned; ra = a; rb = b; rc = c; rd = d;
      rKey = font + '|' + color + '|' + shown + (turned ? 't' : 'u');
      rq = s / (turned && shown < 2 ? shown * 2 : shown); // screen px for one px of a cell
      // at rest and upright: on whole pixels up and down, each letter from the cell that has it where it starts
      snap = state === REST && !turned && a > 0 && d > 0;
      subs = snap;
      glow = glowPx > 0 && glowColor ? { glow: sized ? glowPx * shown : glowPx, color: glowColor, key: glowPx + '|' + glowColor } : null;
      glowN = glows > 1 ? Math.min(4, Math.floor(glows)) : 1;
      tables();
    },
    put(ch, x, y, alpha = 1, co = 1, si = 0) {
      if (!on || !(alpha > 0)) return;
      let cell = cells.get(ch);
      if (cell === undefined) cell = ask('', -1, ch);
      if (cell === null) return; // nothing to draw (a space)
      letters++;
      // a letter turned on its own: the run's transform after its own turn. It is the same cell, copied turned
      // (and its glow goes down with it: it may lie on the letter before)
      if (si !== 0 || co !== 1) {
        const a = ra * co + rc * si, b = rb * co + rd * si, c = rc * co - ra * si, d = rd * co - rb * si;
        if (cell === false) { R.addText?.([ch, rNom, rColor, rShown, rTurned], a, b, c, d, x + sx, y + sy, alpha); return; }
        if (glowCells) { let g = glowCells.get(ch); if (g === undefined) g = ask('glow', -1, ch); if (g) for (let k = 0; k < glowN; k++) R.add(g, a, b, c, d, x + sx, y + sy, alpha); }
        R.add(cell, a, b, c, d, x + sx, y + sy, alpha);
        return;
      }
      if (cell === false) { R.addText?.([ch, rNom, rColor, rShown, rTurned], ra, rb, rc, rd, x + sx, y + sy, alpha); return; } // (its font is still loading: only Canvas2D can write it)
      const gx = x; // (a glow is a blur: it goes where the letter is, to no pixel)
      if (snap) {
        const oy = cell.oy * rq;
        y = Math.floor(y - oy + UP) + oy;
        // where the letter starts (its middle is half of what it moves the pen further on), to a quarter of a pixel
        const half = cell.aw * rCell / 2, sub = quarter(ch, x - half, half);
        if (sub) { cell = sub; x = at; }
      }
      if (glowCells) {
        let g = glowCells.get(ch);
        if (g === undefined) g = ask('glow', -1, ch);
        if (g) for (let k = 0; k < glowN; k++) R.add(g, ra, rb, rc, rd, gx + sx, y + sy, alpha);
        if (heldN + 4 > held.length) held.length = Math.max(256, held.length * 2);
        held[heldN] = cell; held[heldN + 1] = x + sx; held[heldN + 2] = y + sy; held[heldN + 3] = alpha; heldN += 4;
        return;
      }
      R.add(cell, ra, rb, rc, rd, x + sx, y + sy, alpha);
    },
    pen(ch, pen, y, alpha = 1) {
      if (!on || !(alpha > 0)) return;
      let cell = cells.get(ch);
      if (cell === undefined) cell = ask('', -1, ch);
      if (cell === null) return;
      if (cell === false || !snap || glowCells) { this.put(ch, pen + (cell ? cell.aw * rCell / 2 : 0), y, alpha); return; }
      letters++;
      const oy = cell.oy * rq, half = cell.aw * rCell / 2, sub = quarter(ch, pen, half);
      if (sub) R.add(sub, ra, rb, rc, rd, at + sx, Math.floor(y - oy + UP) + oy + sy, alpha);
      else R.add(cell, ra, rb, rc, rd, pen + half + sx, Math.floor(y - oy + UP) + oy + sy, alpha);
    },
    end() { if (heldN) flush(); R.end(); lastLetters = letters; },
    // true when what was drawn last may be out of date for a reason of the drawer's own (a kind became ready,
    // its picture was lost)
    get stale() { return stale || Boolean(R?.lost); },
    get kind() { return R ? R.kind : drawers.pick(); },
    get canvas() { return R?.cv || null; },
    get letters() { return lastLetters; },
    atlas,
    destroy() { if (R?.cv) { R.cv.remove(); R.cv.width = 0; R.cv.height = 0; } R = null; }
  };
}
