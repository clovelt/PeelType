// Where a finger is taken to be pressing.
// A finger is not a point. A browser takes the first finger that lands for a square of the screen around the
// place it is told: as wide and as tall as the finger is said to be, 20 px at least and 32 at most. When that
// square reaches things that can be pressed, the press goes to the one it reaches best, at a whole pixel of it;
// so on a web page a finger takes a small thing it only comes near. This is Chrome's way of choosing, followed
// sum for sum, so that a page made again here answers a finger as the page it comes from does: the same thing
// taken from the same place of the finger.
// A browser counts all of this in the screen's own pixels (two or three to a px on most phones), kept in
// sixty-fourths: `grid` says how many of them a px takes; 1 when it is not known.
// Places are given and told in px of the page, counted from its corner as it is seen. Nothing here knows what
// the things are: whoever asks says which boxes can be pressed, the topmost first.

const U = 64, MIN = 20, MAX = 32; // (sixty-fourths; a finger's square is 20 px at least and 32 at most)
const f = Math.fround;

// The square a finger covers. x0, y0, x1, y1: its sides, in px. box: the whole pixels of the screen it lies in.
// spot: the whole pixel of the screen at its middle.
export function fingerSquare(x, y, wide = 0, tall = 0, grid = 1) {
  const G = grid > 0 ? grid : 1, cut = v => Math.trunc(f(v) * U) / U;
  const side = v => Math.min(cut(MAX * G), Math.max(cut(MIN * G), cut((Number.isFinite(v) ? v : 0) * G)));
  const w = side(wide), h = side(tall), cx = Math.round(f(f(x) * G) * U) / U, cy = Math.round(f(f(y) * G) * U) / U;
  const x0 = cx - cut(w * 0.5), y0 = cy - cut(h * 0.5), x1 = x0 + w, y1 = y0 + h;
  return { x0: x0 / G, y0: y0 / G, x1: x1 / G, y1: y1 / G, grid: G, box: { x0: Math.floor(x0), y0: Math.floor(y0), x1: Math.ceil(x1), y1: Math.ceil(y1) }, spot: { x: Math.floor(cx + 0.5), y: Math.floor(cy + 0.5) } };
}

// The place (px) a finger's press is taken to: a whole pixel of the screen, given the boxes ({ x0, y0, x1, y1 },
// px) of the things that can be pressed which its square reaches, the topmost first; null when it reaches none
// (the press stays where the finger is). Each thing is scored by how far the finger's middle is from it (against
// the square's half diagonal) and by how little of what could lie under the square does: the lowest score wins,
// the topmost of equals. The press lands on the finger's middle when the thing's box holds it, else on the
// middle of what the square and the box share.
export function fingerAim(square, boxes) {
  const G = square.grid || 1, T = square.box, S = square.spot, tw = T.x1 - T.x0, th = T.y1 - T.y0, r2 = f(0.25 * (tw * tw + th * th));
  let best = Infinity, at = null;
  for (const b of boxes) {
    const B = { x0: Math.floor(b.x0 * G), y0: Math.floor(b.y0 * G), x1: Math.ceil(b.x1 * G), y1: Math.ceil(b.y1 * G) }, bw = B.x1 - B.x0, bh = B.y1 - B.y0;
    const dx = S.x < B.x0 ? B.x0 - S.x : S.x > B.x1 ? S.x - B.x1 : 0, dy = S.y < B.y0 ? B.y0 - S.y : S.y > B.y1 ? S.y - B.y1 : 0;
    const ix0 = Math.max(B.x0, T.x0), iy0 = Math.max(B.y0, T.y0), iw = Math.min(B.x1, T.x1) - ix0, ih = Math.min(B.y1, T.y1) - iy0, shared = iw > 0 && ih > 0;
    const most = Math.max(Math.min(tw, bw) * Math.min(th, bh), 1);
    const score = f(f(1 - f((shared ? iw * ih : 0) / most)) + f((dx * dx + dy * dy) / r2));
    if (!(score < best)) continue;
    const holds = S.x >= B.x0 && S.x < B.x1 && S.y >= B.y0 && S.y < B.y1;
    if (!holds && !shared) continue;
    best = score;
    at = holds ? { x: S.x / G, y: S.y / G } : { x: (ix0 + Math.trunc(iw / 2)) / G, y: (iy0 + Math.trunc(ih / 2)) / G };
  }
  return at;
}
