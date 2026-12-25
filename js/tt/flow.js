// flow.js — texts that stand one under another, as the paragraphs of a page do.
//
// A text part with a `ttFlow` component stands under the one before it that has one, in the order the page
// keeps its parts: `ttFlow: { above, below }` is the room it asks for over and under itself, in metres, and
// between two of them the larger of the two counts (as margins do on a web page). The first one stays where
// it was put: the column hangs from it. A text that is not shown keeps its place, and one that changes size
// (its words, its letters, its line spacing) moves what is under it.
//
//   settleFlow(ids, part, measured) → null, or { top, bottom, changed }
// ids: the page's text parts in order; part(id) → its live components (transform.pos.y is written);
// measured(id, components): called before a part is read, so its box can be made to fit its text as it is now.
// top and bottom: where the column starts and ends, in the page's metres (y up).
//
// Pure: no DOM.

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export function settleFlow(ids, part, measured = null) {
  let end = null, gap = 0, top = 0, changed = false;
  for (const id of ids) {
    const c = part(id), f = c?.ttFlow, t = c?.transform;
    if (!f || !t?.pos || !c.box) continue;
    if (measured) measured(id, c);
    const s = Math.abs(num(t.scale, 1)), oy = num(c.box.offset?.y), half = num(c.box.height) / 2, up = (oy + half) * s, down = (half - oy) * s;
    if (end === null) top = num(t.pos.y) + up;
    else { const y = end - Math.max(gap, num(f.above)) - up; if (t.pos.y !== y) { t.pos.y = y; changed = true; } }
    end = t.pos.y - down; gap = num(f.below);
  }
  return end === null ? null : { top, bottom: end, changed };
}
