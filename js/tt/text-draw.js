// text-draw.js — puts letters on the screen: each one copied from the glyph sheet (js/glyph-atlas.js) by the
// drawer this device has (js/letter-gpu.js: WebGPU, else WebGL2, else Canvas2D). The same two modules draw the
// moving letters of the paragraph scenes; nothing about drawing a letter lives here, only what a page of text
// parts needs on top: one canvas, letters of any size, see-through letters.
//
//   const td = createTextDraw(host, { order });        // order: which kinds to try, first to last
//   td.begin(w, h);                                    // device px: sizes and clears the canvas
//   td.letter(ch, font, color, a, b, c, d, e, f, alpha) // font: at NOMINAL px; the transform maps the letter's own
//   td.end();                                          //   frame (NOMINAL px a line, y down, centred on 0,0) to device px
//
// A letter is kept in the sheet per size it is shown at, so sizes are taken in steps (a quarter of a doubling)
// and never above MAX_RASTER times NOMINAL: a letter shown bigger than that is the sheet's, scaled up.
import { createGlyphAtlas } from '../glyph-atlas.js';
import { createDrawerPicker } from '../letter-gpu.js';

const MAX_RASTER = 2, STEPS = 4;

export function createTextDraw(host, { order = ['gpu', 'gl', '2d'] } = {}) {
  const atlas = createGlyphAtlas();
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

  return {
    begin(w, h) { stale = false; ensure(); R.begin(w, h); letters = 0; },
    letter(ch, font, color, a, b, c, d, e, f, alpha = 1) {
      const s = Math.sqrt(Math.abs(a * d - b * c)); // device px for one px of the letter's own frame
      if (!(s > 0) || !(alpha > 0)) return;
      const turned = Math.abs(b) > 0.02 * s;
      const shown = Math.min(2 ** (Math.ceil(Math.log2(s) * STEPS) / STEPS), turned ? MAX_RASTER / 2 : MAX_RASTER);
      const cell = atlas.lookup(ch, font, color, shown, turned);
      if (cell === null) return; // nothing to draw (a space)
      letters++;
      if (cell === false) { R.addText?.([ch, font, color, shown, turned], a, b, c, d, e, f, alpha); return; } // (its font is still loading: only Canvas2D can write it)
      R.add(cell, a, b, c, d, e, f, alpha);
    },
    end() { R.end(); lastLetters = letters; },
    // true when what was drawn last may be out of date for a reason of the drawer's own (a kind became ready)
    get stale() { return stale; },
    get kind() { return R ? R.kind : drawers.pick(); },
    get canvas() { return R?.cv || null; },
    get letters() { return lastLetters; },
    atlas,
    destroy() { if (R?.cv) { R.cv.remove(); R.cv.width = 0; R.cv.height = 0; } R = null; }
  };
}
