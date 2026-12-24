// draw-cut.js — joining and cutting the outlines of drawn shapes (the eraser, Merge shapes, Fill). A shape is
// a list of rings ({x, y}); what is inside is what the rings wind round (the fill the page draws it with), so a
// ring the other way round is a hole and a line that crosses itself covers both of its loops. No DOM.
//
// How: every edge of both shapes is cut wherever it meets another; a piece is kept when the answer is inside on
// one of its sides and outside on the other; the kept pieces are chained back into rings. Points are held on a
// grid far finer than the page keeps them (faces are stored to 0.1 mm).

const GRID = 1e6, NEAR = 3; // grid steps to the metre; how close (in steps) counts as touching

const ringArea = r => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a.x * b.y - a.y * b.x; } return s / 2; };
const around = r => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + Math.hypot(b.x - a.x, b.y - a.y); }, 0);
export const areaOfShape = polys => polys.reduce((s, rings) => s + rings.reduce((t, r) => t + ringArea(r), 0), 0);

// how many times the rings wind round a point
export function windOf(rings, p) {
  let wind = 0;
  for (const r of rings) {
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) wind += b.y > a.y ? 1 : -1;
    }
  }
  return wind;
}

/* ---------- the edges, cut where they meet ---------- */

function cutEdges(edges) {
  const points = [], cells = new Map();
  // one point for everything within NEAR of it
  const point = (x, y) => {
    const cx = Math.floor(x / 8), cy = Math.floor(y / 8);
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cy - 1; j <= cy + 1; j++) {
        for (const k of cells.get(`${i},${j}`) || []) if (Math.abs(points[k].x - x) <= NEAR && Math.abs(points[k].y - y) <= NEAR) return k;
      }
    }
    const k = points.push({ x: Math.round(x), y: Math.round(y) }) - 1, key = `${cx},${cy}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(k);
    return k;
  };
  let list = edges.map(e => ({ a: point(e.a.x, e.a.y), b: point(e.b.x, e.b.y), who: e.who })).filter(e => e.a !== e.b);
  for (let pass = 0; pass < 6; pass++) {
    const cuts = list.map(() => []);
    const boxes = list.map(e => { const p = points[e.a], q = points[e.b]; return [Math.min(p.x, q.x) - NEAR, Math.min(p.y, q.y) - NEAR, Math.max(p.x, q.x) + NEAR, Math.max(p.y, q.y) + NEAR]; });
    const byX = list.map((_, i) => i).sort((i, j) => boxes[i][0] - boxes[j][0]);
    // a point of one edge lying on the other cuts it there
    const onto = (k, i) => {
      const e = list[i];
      if (k === e.a || k === e.b) return false;
      const p = points[k], a = points[e.a], b = points[e.b], vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy;
      const t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2;
      if (t <= 0 || t >= 1 || Math.abs((p.x - a.x) * vy - (p.y - a.y) * vx) / Math.sqrt(l2) > NEAR) return false;
      cuts[i].push({ k, t });
      return true;
    };
    for (let m = 0; m < byX.length; m++) {
      const i = byX[m], B = boxes[i];
      for (let n = m + 1; n < byX.length && boxes[byX[n]][0] <= B[2]; n++) {
        const j = byX[n], D = boxes[j];
        if (D[1] > B[3] || D[3] < B[1]) continue;
        const e = list[i], f = list[j];
        let touched = onto(f.a, i);
        touched = onto(f.b, i) || touched;
        touched = onto(e.a, j) || touched;
        touched = onto(e.b, j) || touched;
        if (touched || e.a === f.a || e.a === f.b || e.b === f.a || e.b === f.b) continue;
        const a = points[e.a], b = points[e.b], c = points[f.a], d = points[f.b];
        const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, den = rx * sy - ry * sx;
        if (!den) continue;
        const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
        if (t <= 0 || t >= 1 || u <= 0 || u >= 1) continue;
        const k = point(a.x + rx * t, a.y + ry * t);
        if (k !== e.a && k !== e.b) cuts[i].push({ k, t });
        if (k !== f.a && k !== f.b) cuts[j].push({ k, t: u });
      }
    }
    if (!cuts.some(c => c.length)) break;
    list = list.flatMap((e, i) => {
      if (!cuts[i].length) return [e];
      const run = [e.a, ...cuts[i].sort((p, q) => p.t - q.t).map(c => c.k), e.b];
      return run.slice(1).map((b, n) => ({ a: run[n], b, who: e.who })).filter(x => x.a !== x.b);
    });
  }
  return { points, list };
}

/* ---------- one answer from two shapes ---------- */

// keep(inA, inB): is a place with these two answers inside the result?
function combine(A, B, keep) {
  const edges = [];
  [A, B].forEach((rings, who) => {
    for (const r of rings) {
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        edges.push({ a: { x: a.x * GRID, y: a.y * GRID }, b: { x: b.x * GRID, y: b.y * GRID }, who });
      }
    }
  });
  const { points, list } = cutEdges(edges);
  // edges that lie on one another are one, with how often each shape runs along it each way
  const same = new Map();
  for (const e of list) {
    const lo = Math.min(e.a, e.b), hi = Math.max(e.a, e.b), key = `${lo} ${hi}`;
    let s = same.get(key);
    if (!s) same.set(key, s = { a: lo, b: hi, n: [0, 0] });
    s.n[e.who] += e.a === lo ? 1 : -1;
  }
  const uniq = [...same.values()].filter(s => s.n[0] || s.n[1]), out = new Map();
  // the edges by the strip they cross, one set for each way a ray goes: a ray only looks at those of its strip
  const strips = axis => {
    let lo = Infinity, hi = -Infinity;
    for (const p of points) { if (p[axis] < lo) lo = p[axis]; if (p[axis] > hi) hi = p[axis]; }
    const count = Math.max(1, Math.round(Math.sqrt(uniq.length))), size = (hi - lo) / count || 1;
    const list = Array.from({ length: count }, () => []), at = v => Math.max(0, Math.min(count - 1, Math.floor((v - lo) / size)));
    for (const t of uniq) {
      const c = points[t.a][axis], d = points[t.b][axis];
      for (let i = at(Math.min(c, d)), to = at(Math.max(c, d)); i <= to; i++) list[i].push(t);
    }
    return v => list[at(v)];
  };
  const near = { x: strips('x'), y: strips('y') };
  for (const s of uniq) {
    const a = points[s.a], b = points[s.b], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    // a ray from the edge's middle, across it: what winds round the side the ray leaves by
    const across = Math.abs(b.y - a.y) >= Math.abs(b.x - a.x) ? 'x' : 'y', along = across === 'x' ? 'y' : 'x';
    const m = { x: mx, y: my };
    const wind = [0, 0];
    for (const t of near[along](m[along])) {
      if (t === s) continue;
      const c = points[t.a], d = points[t.b];
      if ((c[along] > m[along]) === (d[along] > m[along])) continue;
      if (!(m[across] < (d[across] - c[across]) * (m[along] - c[along]) / (d[along] - c[along]) + c[across])) continue;
      // (in x the ray counts upward edges; in y the same turn is the other way round)
      const up = (d[along] > c[along] ? 1 : -1) * (across === 'x' ? 1 : -1);
      wind[0] += up * t.n[0]; wind[1] += up * t.n[1];
    }
    // is the ray's side the left of a → b?
    const rayLeft = across === 'x' ? b.y - a.y < 0 : b.x - a.x > 0;
    // crossing the edge from its right to its left adds n
    const left = rayLeft ? wind : [wind[0] + s.n[0], wind[1] + s.n[1]];
    const right = [left[0] - s.n[0], left[1] - s.n[1]];
    const inL = keep(left[0] !== 0, left[1] !== 0), inR = keep(right[0] !== 0, right[1] !== 0);
    if (inL === inR) continue;
    const [from, to] = inL ? [s.a, s.b] : [s.b, s.a];
    if (!out.has(from)) out.set(from, []);
    out.get(from).push(to);
  }
  // chain them, the inside on the left; where rings touch at a point each keeps to its own
  const rings = [];
  const angle = (i, j) => Math.atan2(points[j].y - points[i].y, points[j].x - points[i].x);
  for (const [start, tos] of out) {
    while (tos.length) {
      const ring = [start];
      let prev = start, at = tos.pop();
      while (at !== start) {
        ring.push(at);
        const next = out.get(at);
        if (!next?.length) break;
        const back = angle(at, prev);
        let best = 0, least = Infinity;
        next.forEach((j, n) => { const turn = ((back - angle(at, j)) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI; if (turn < least) { least = turn; best = n; } });
        prev = at;
        at = next.splice(best, 1)[0];
      }
      if (at === start && ring.length > 2) rings.push(ring.map(k => ({ x: points[k].x / GRID, y: points[k].y / GRID })));
    }
  }
  return rings;
}

// points that lie on the line between their neighbours
function straighten(ring) {
  const out = [...ring];
  for (let i = 0; out.length > 3 && i < out.length;) {
    const a = out[(i - 1 + out.length) % out.length], p = out[i], b = out[(i + 1) % out.length];
    const vx = b.x - a.x, vy = b.y - a.y, l = Math.hypot(vx, vy);
    if (l > 0 && Math.abs((p.x - a.x) * vy - (p.y - a.y) * vx) / l <= NEAR / GRID && (p.x - a.x) * vx + (p.y - a.y) * vy > 0 && (b.x - p.x) * vx + (b.y - p.y) * vy > 0) out.splice(i, 1);
    else i++;
  }
  return out;
}

// rings → separate shapes, each [outline, hole, …]. Dropped: pieces and holes under minArea, and slivers thinner
// than minWidth (their area for their length)
function shapes(rings, { minArea = 0, minWidth = 0 } = {}) {
  const big = rings.map(straighten).filter(r => r.length >= 3).map(r => ({ r, a: ringArea(r) }))
    .filter(x => Math.abs(x.a) > Math.max(minArea, 1e-10) && 2 * Math.abs(x.a) / around(x.r) >= minWidth);
  const outers = big.filter(x => x.a > 0).sort((p, q) => p.a - q.a).map(x => ({ area: x.a, rings: [x.r] }));
  for (const h of big.filter(x => x.a < 0)) {
    // a spot just inside the material beside one of the hole's edges (its corners may touch the outline)
    const a = h.r[0], b = h.r[1], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, e = 2 * NEAR / GRID;
    const spot = { x: (a.x + b.x) / 2 - (b.y - a.y) / l * e, y: (a.y + b.y) / 2 + (b.x - a.x) / l * e };
    const owner = outers.find(o => o.area > -h.a && windOf([o.rings[0]], spot));
    if (owner) owner.rings.push(h.r);
  }
  return outers.reverse().map(o => o.rings);
}

// the shape(s) both cover
export const unite = (A, B = [], opts) => shapes(combine(A, B, (a, b) => a || b), opts);
// what is left of A once B is taken away
export const subtract = (A, B, opts) => shapes(combine(A, B, (a, b) => a && !b), opts);
