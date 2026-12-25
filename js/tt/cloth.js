// cloth.js — a sheet of points that hangs: so many across and down, each held to the one above it and the one
// to its left by a link that gives a little, the top row pinned. What a text in cells hangs by when it is a
// curtain (js/tt/mechanics.js `cloth`).
//
// It is the cloth of the web page it comes from (Gustavo's "Cambiaremos el mundo empezando por las cortinas"),
// kept sum for sum so the two give the very same numbers: a point goes on as it was going, a little slower
// each step, and falls by the same amount every step however long the step was; a link does nothing while its
// length is between its shortest and its longest, and past either it brings both ends in or out by halves,
// one link after another in the order they were made (down the sheet row by row: for each point, the link to
// the one above, then the link to the one on its left), so many rounds a step.
//
//   const c = createCloth({ cols, rows, w, h, …CLOTH });   // w, h: from the first point to the last, across and down
//   c.step(f)            one step; f: how long it was, counted in stretches of 16 ms (a frame of a 60 Hz screen: 1000 / 60 / 16)
//   c.take(x, y) → i     a finger lands: the first point near enough, in their order, is held (pinned where it is)
//   c.move(x, y)         a finger moves: the held point goes with it, and every point near is pushed away from it
//   c.drop()             the finger lifts
//   c.x, c.y             where every point is (0, 0: where the first one hangs from)      c.turn(i): how the link
//                        under a point leans, in radians clockwise from straight down (0 for the bottom row)
// A second finger that lands while one holds takes another point, and the first stays pinned for good, as on
// the page it comes from.
//
// Pure: no DOM.

export const CLOTH = { gravity: 0.25, damping: 0.98, rounds: 5, squeeze: 0.02, stretch: 1.1, sideSqueeze: 0.6, sideStretch: 4, near2: 6000, push: 5, take2: 10 };

export function createCloth(opts) {
  const o = { ...CLOTH, ...opts }, cols = o.cols | 0, rows = o.rows | 0, n = cols * rows;
  const cw = o.w / (cols - 1), ch = o.h / (rows - 1);
  const x = new Float64Array(n), y = new Float64Array(n), px = new Float64Array(n), py = new Float64Array(n), ax = new Float64Array(n), ay = new Float64Array(n), pinned = new Uint8Array(n);
  // the links, in the order they are made
  const m = (rows - 1) * cols + rows * (cols - 1), la = new Int32Array(m), lb = new Int32Array(m), lmin = new Float64Array(m), lmax = new Float64Array(m);
  let links = 0, held = -1;
  const link = (a, b, length, lo, hi) => { la[links] = a; lb[links] = b; lmin[links] = length * lo; lmax[links] = length * hi; links++; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const p = j * cols + i;
    x[p] = px[p] = i * cw; y[p] = py[p] = j * ch; pinned[p] = j === 0 ? 1 : 0;
    if (j > 0) link(p - cols, p, ch, o.squeeze, o.stretch);
    if (i > 0) link(p - 1, p, cw, o.sideSqueeze, o.sideStretch);
  }

  function step(f) {
    const dd = f * f, fall = (o.gravity / dd) * dd, damping = o.damping;
    for (let p = 0; p < n; p++) {
      if (pinned[p]) { ax[p] = 0; ay[p] = 0; continue; }
      const vx = (x[p] - px[p]) * damping, vy = (y[p] - py[p]) * damping;
      px[p] = x[p]; py[p] = y[p];
      x[p] += vx + ax[p] * dd;
      y[p] += vy + fall + ay[p] * dd;
      ax[p] = 0; ay[p] = 0;
    }
    for (let r = 0; r < o.rounds; r++) for (let k = 0; k < links; k++) {
      const a = la[k], b = lb[k], dx = x[b] - x[a], dy = y[b] - y[a], dist = Math.hypot(dx, dy);
      if (dist === 0) continue;
      let target;
      if (dist < lmin[k]) target = lmin[k]; else if (dist > lmax[k]) target = lmax[k]; else continue;
      const pct = (target - dist) / dist / 2;
      if (!pinned[a]) { x[a] -= dx * pct; y[a] -= dy * pct; }
      if (!pinned[b]) { x[b] += dx * pct; y[b] += dy * pct; }
    }
  }
  function take(mx, my) {
    const reach = cw * cw * o.take2;
    for (let p = 0; p < n; p++) {
      if (pinned[p]) continue;
      const dx = mx - x[p], dy = my - y[p];
      if (dx * dx + dy * dy < reach) { held = p; pinned[p] = 1; return p; }
    }
    return -1;
  }
  function drop() { if (held >= 0) { pinned[held] = 0; held = -1; } }
  function move(mx, my) {
    if (held >= 0) { x[held] = mx; y[held] = my; }
    const near = o.near2, push = o.push;
    for (let p = 0; p < n; p++) {
      const dx = mx - x[p], dy = my - y[p], ls = dx * dx + dy * dy;
      if (ls < near) {
        const s = Math.max(0, Math.min(1, (near - ls) / near)) * push / 300, a = Math.atan2(dy, dx) - Math.PI;
        ax[p] += Math.cos(a) * s; ay[p] += Math.sin(a) * s;
      }
    }
  }
  const turn = p => (p + cols < n ? Math.atan2(y[p + cols] - y[p], x[p + cols] - x[p]) - Math.PI / 2 : 0);

  return {
    n, cols, rows, w: o.w, h: o.h, x, y, step, take, drop, move, turn,
    get held() { return held; },
    debug: all => (all ? { n, held, x: Array.from(x), y: Array.from(y), pinned: Array.from(pinned) } : { n, held, pinned: pinned.reduce((a, b) => a + b, 0) })
  };
}
