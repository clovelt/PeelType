// draw-pen.js — the geometry of drawing by hand (used by js/draw-edit.js): a stroke becomes a filled face of a
// drawing asset and the outline its part collides with. A stroke that ends near where it began is a closed
// shape (the stroke is its outline); any other is a brush line, a thin filled shape with round ends and joins.
// Below that, the paint brush: its settings, the outline of a painted stroke and the solid of painted mass.
// Everything is in one flat frame, y up, in whatever unit the caller uses (the page passes metres). No DOM.
import { subtract } from './draw-cut.js';

export const COLLIDER_MAX = 32, COLLIDER_SPARE = 48, DEFAULT_INK = [0.0667, 0.0667, 0.0667, 1];
export const BRUSH_WIDTHS = { min: 2, max: 80, def: 6 }; // px on screen
const DECIMALS = 1e4; // face and collider points are kept to 0.1 mm
const GRID_MAX = 1.5e6;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const round = v => Math.round(v * DECIMALS) / DECIMALS;
const roundPoint = p => ({ x: round(p.x), y: round(p.y) });

/* ---------- the brush, kept for the session ---------- */

const BRUSH_KEY = 'tirita.drawBrush';
let brush = null;
export function readBrush() {
  if (!brush) {
    let kept = null;
    try { kept = JSON.parse(sessionStorage.getItem(BRUSH_KEY)); } catch (_) {}
    brush = cleanBrush(kept);
  }
  return { color: [...brush.color], width: brush.width };
}
function cleanBrush(b) {
  const color = Array.isArray(b?.color) && b.color.length === 4 && b.color.every(v => Number.isFinite(v) && v >= 0 && v <= 1) ? [...b.color] : [...DEFAULT_INK];
  const width = Number.isFinite(b?.width) ? Math.max(BRUSH_WIDTHS.min, Math.min(BRUSH_WIDTHS.max, b.width)) : BRUSH_WIDTHS.def;
  return { color, width };
}
export function keepBrush(change) {
  brush = cleanBrush({ ...readBrush(), ...change });
  try { sessionStorage.setItem(BRUSH_KEY, JSON.stringify(brush)); } catch (_) {}
}

/* ---------- the eraser, kept for the session ---------- */

// width: px on screen; whole: a drag takes every whole shape it crosses (off: only what it passes over)
export const ERASER_WIDTHS = { min: 4, max: 80, def: 18 };
const ERASER_KEY = 'tirita.drawEraser';
let eraser = null;
const cleanEraser = e => ({ width: Number.isFinite(e?.width) ? Math.max(ERASER_WIDTHS.min, Math.min(ERASER_WIDTHS.max, e.width)) : ERASER_WIDTHS.def, whole: e?.whole === true });
export function readEraser() {
  if (!eraser) {
    let kept = null;
    try { kept = JSON.parse(sessionStorage.getItem(ERASER_KEY)); } catch (_) {}
    eraser = cleanEraser(kept);
  }
  return { ...eraser };
}
export function keepEraser(change) {
  eraser = cleanEraser({ ...readEraser(), ...change });
  try { sessionStorage.setItem(ERASER_KEY, JSON.stringify(eraser)); } catch (_) {}
}

/* ---------- the paint brush, kept for the session ---------- */

// size: px on screen at zoom 1; tapers: the same, along the stroke (whole…: over all of it); round…: the end's
// cap; pen: a pen's own pressure (off, or no pen: pressure is made up from speed, as the library does)
export const PAINT_RANGES = { size: [2, 200], thinning: [-1, 1], smoothing: [0, 1], streamline: [0, 1], taperStart: [0, 500], taperEnd: [0, 500] };
export const PAINT_EASINGS = { linear: t => t, easeIn: t => t * t, easeOut: t => t * (2 - t), easeInOut: t => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)) };
const PLAIN_PAINT = { thinning: 0, smoothing: 0.5, streamline: 0.5, taperStart: 0, taperEnd: 0, wholeStart: false, wholeEnd: false, roundStart: true, roundEnd: true, easing: 'linear' };
export const PAINT_KINDS = {
  marker: PLAIN_PAINT,
  nib: { ...PLAIN_PAINT, thinning: 0.65, streamline: 0.4, taperStart: 20, taperEnd: 40 },
  long: { ...PLAIN_PAINT, thinning: 0.85, smoothing: 0.7, streamline: 0.65, taperStart: 30, taperEnd: 200, easing: 'easeInOut' },
  chalk: { ...PLAIN_PAINT, smoothing: 0, streamline: 0, roundStart: false, roundEnd: false },
  leaf: { ...PLAIN_PAINT, thinning: 0.2, smoothing: 0.6, wholeStart: true, wholeEnd: true }
};
const PAINT_KEY = 'tirita.drawPaint';
let paint = null;
function cleanPaint(p) {
  const out = { kind: PAINT_KINDS[p?.kind] ? p.kind : 'marker', size: 24, pen: p?.pen !== false }, from = { ...PAINT_KINDS[out.kind], size: 24, ...p };
  for (const [k, [a, b]] of Object.entries(PAINT_RANGES)) out[k] = Number.isFinite(from[k]) ? Math.max(a, Math.min(b, from[k])) : PLAIN_PAINT[k] ?? 24;
  for (const k of ['wholeStart', 'wholeEnd', 'roundStart', 'roundEnd']) out[k] = from[k] === true;
  out.easing = PAINT_EASINGS[from.easing] ? from.easing : 'linear';
  return out;
}
export function readPaint() {
  if (!paint) {
    let kept = null;
    try { kept = JSON.parse(sessionStorage.getItem(PAINT_KEY)); } catch (_) {}
    paint = cleanPaint(kept);
  }
  return { ...paint };
}
export function keepPaint(change) {
  paint = cleanPaint({ ...readPaint(), ...change });
  try { sessionStorage.setItem(PAINT_KEY, JSON.stringify(paint)); } catch (_) {}
}
// a kind sets everything but the size (and where pressure comes from)
export const pickPaintKind = kind => keepPaint({ kind, ...PAINT_KINDS[kind] });

/* ---------- measures ---------- */

export const lengthOf = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1], pts[i]); return s; };
export function boundsOf(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}
// signed: positive counterclockwise
export function areaOf(ring) {
  let s = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; s += a.x * b.y - a.y * b.x; }
  return s / 2;
}
export function centroidOf(ring) {
  let s = 0, x = 0, y = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], c = a.x * b.y - a.y * b.x;
    s += c; x += (a.x + b.x) * c; y += (a.y + b.y) * c;
  }
  if (Math.abs(s) > 1e-12) return { x: x / (3 * s), y: y / (3 * s) };
  const b = boundsOf(ring);
  return { x: b.cx, y: b.cy };
}
const toSegment = (p, a, b) => {
  const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2)) : 0;
  return Math.hypot(p.x - a.x - vx * t, p.y - a.y - vy * t);
};
// where segments ab and cd properly cross, or null
function crossing(a, b, c, d) {
  const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y }, den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-14) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den, u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
  return t > 0 && t < 1 && u > 0 && u < 1 ? { x: a.x + r.x * t, y: a.y + r.y * t } : null;
}
export function selfCrosses(ring) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // neighbours round the end
      if (crossing(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n])) return true;
    }
  }
  return false;
}
export function convexHull(pts) {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const turn = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = list => {
    const out = [];
    for (const q of list) {
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], q) <= 1e-14) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half([...p].reverse())]; // counterclockwise
}

/* ---------- cleaning a stroke ---------- */

// the pointer's samples without repeats and jitter: points at least `step` apart, both ends kept
export function sample(points, step = 0) {
  const out = [];
  for (const p of points) {
    if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y)) continue;
    const last = out[out.length - 1];
    if (!last || (dist(last, p) >= step && dist(last, p) > 0)) out.push({ x: p.x, y: p.y });
  }
  const end = points[points.length - 1], last = out[out.length - 1];
  if (last && Number.isFinite(end?.x) && Number.isFinite(end?.y) && dist(last, end) > 0) {
    if (out.length > 1 && dist(last, end) < step) out.pop();
    out.push({ x: end.x, y: end.y });
  }
  return out;
}
// each point drawn a little toward its neighbours; an open line keeps its ends
export function smooth(pts, closed = false, passes = 1) {
  let out = pts;
  for (let k = 0; k < passes && out.length > 2; k++) {
    const n = out.length, from = out;
    out = from.map((p, i) => {
      if (!closed && (i === 0 || i === n - 1)) return { x: p.x, y: p.y };
      const a = from[(i - 1 + n) % n], b = from[(i + 1) % n];
      return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
    });
  }
  return out;
}
// Ramer–Douglas–Peucker: no point of the line given is further than `tolerance` from the line returned
export function simplify(pts, tolerance) {
  const n = pts.length;
  if (n < 3) return pts.slice();
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let far = -1, most = tolerance;
    for (let i = a + 1; i < b; i++) { const d = toSegment(pts[i], pts[a], pts[b]); if (d > most) { most = d; far = i; } }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
// the same for a closed ring: cut at its first point and the one furthest from it
export function simplifyRing(ring, tolerance) {
  if (ring.length < 4) return ring.slice();
  let far = 0;
  for (let i = 1; i < ring.length; i++) if (dist(ring[i], ring[0]) > dist(ring[far], ring[0])) far = i;
  if (!far) return ring.slice(0, 1);
  const a = simplify(ring.slice(0, far + 1), tolerance), b = simplify([...ring.slice(far), ring[0]], tolerance);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

/* ---------- is it closed ---------- */

// a stroke that runs past its start: its two short tails cross, or one end lies beside the other tail
// (within closeAt of it). Gives the loop without what is left over, or null
function trimmed(pts, closeAt) {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + dist(pts[i - 1], pts[i]));
  const total = at[at.length - 1], tail = Math.min(closeAt * 2, total * 0.2), end = pts.length - 1;
  for (let i = 0; i < end && at[i] <= tail; i++) {
    for (let j = end - 1; j > i + 1 && total - at[j + 1] <= tail; j--) {
      const x = crossing(pts[i], pts[i + 1], pts[j], pts[j + 1]);
      if (x) return [x, ...pts.slice(i + 1, j + 1)];
    }
  }
  if (dist(pts[0], pts[end]) <= closeAt) return null;
  for (let i = 1; i < end && at[i] <= tail; i++) if (dist(pts[i], pts[end]) <= closeAt / 2) return pts.slice(i);
  for (let j = end - 1; j > 0 && total - at[j] <= tail; j--) if (dist(pts[j], pts[0]) <= closeAt / 2) return pts.slice(0, j + 1);
  return null;
}
// the loop a stroke makes when it ends near where it began (within closeAt), or null: not a tap's worth of
// line, and not a line that only goes there and back (it must hold some area)
export function closedLoop(pts, closeAt) {
  if (pts.length < 3) return null;
  const total = lengthOf(pts);
  if (total < closeAt * 3) return null;
  const loop = trimmed(pts, closeAt) || (dist(pts[0], pts[pts.length - 1]) <= closeAt ? pts : null);
  if (!loop || loop.length < 3) return null;
  return Math.abs(areaOf(convexHull(loop))) > lengthOf(loop) * closeAt * 0.15 ? loop : null;
}

/* ---------- the outline of a brush line ---------- */

// the edge of everything within width/2 of the line, traced over a grid (so a line that crosses or doubles
// back on itself still gives clean rings): rings with the inside on their left, the largest first
export function strokeOutline(pts, width, tolerance = width * 0.05) {
  const r = width / 2;
  if (!pts.length || !(r > 0)) return [];
  const b = boundsOf(pts);
  let cell = width / 6;
  const spread = () => ((b.x1 - b.x0 + width + 4 * cell) / cell) * ((b.y1 - b.y0 + width + 4 * cell) / cell);
  while (spread() > GRID_MAX) cell *= 1.25;
  // half a cell off the line's own numbers, so no edge falls exactly on a row of nodes
  const x0 = b.x0 - r - 2.013 * cell, y0 = b.y0 - r - 2.027 * cell;
  const nx = Math.ceil((b.x1 + r + 2 * cell - x0) / cell) + 1, ny = Math.ceil((b.y1 + r + 2 * cell - y0) / cell) + 1;
  const field = new Float64Array(nx * ny).fill(cell); // distance to the line less r: below zero is inside
  const near = r + 1.5 * cell;
  for (let s = 0; s < Math.max(1, pts.length - 1); s++) {
    const a = pts[s], c = pts[s + 1] || a;
    const i0 = Math.max(0, Math.floor((Math.min(a.x, c.x) - near - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((Math.max(a.x, c.x) + near - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(a.y, c.y) - near - y0) / cell)), j1 = Math.min(ny - 1, Math.ceil((Math.max(a.y, c.y) + near - y0) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const d = toSegment({ x: x0 + i * cell, y: y0 + j * cell }, a, c) - r, at = j * nx + i;
        if (d < field[at]) field[at] = d;
      }
    }
  }
  // marching squares: in each cell, from the side where its boundary leaves the inside to where it comes back
  const next = new Map(), where = new Map();
  for (let j = 0; j + 1 < ny; j++) {
    for (let i = 0; i + 1 < nx; i++) {
      const corners = [j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i];
      const v = corners.map(c => field[c]), inside = v.map(d => d < 0);
      if (inside.every(Boolean) || !inside.some(Boolean)) continue;
      const pos = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const edges = [2 * corners[0], 2 * corners[1] + 1, 2 * corners[3], 2 * corners[0] + 1];
      const exits = [], entries = [];
      for (let k = 0; k < 4; k++) {
        const l = (k + 1) % 4;
        if (inside[k] === inside[l]) continue;
        const t = v[k] / (v[k] - v[l]);
        where.set(edges[k], { x: x0 + cell * (pos[k][0] + (pos[l][0] - pos[k][0]) * t), y: y0 + cell * (pos[k][1] + (pos[l][1] - pos[k][1]) * t) });
        (inside[k] ? exits : entries).push(k);
      }
      const joined = v[0] + v[1] + v[2] + v[3] < 0; // two inside corners across: is the middle inside too?
      for (const k of exits) {
        let e = entries[0];
        if (entries.length > 1) for (let step = 1; step < 4; step++) { const c = (k + (joined ? step : 4 - step)) % 4; if (entries.includes(c)) { e = c; break; } }
        next.set(edges[k], edges[e]);
      }
    }
  }
  const rings = [];
  while (next.size) {
    const first = next.keys().next().value, ring = [];
    for (let key = first; next.has(key);) {
      ring.push(where.get(key));
      const to = next.get(key);
      next.delete(key);
      key = to;
    }
    const out = simplifyRing(ring, tolerance);
    if (out.length >= 3) rings.push(out);
  }
  rings.sort((p, q) => Math.abs(areaOf(q)) - Math.abs(areaOf(p)));
  // (a pinhole where the line all but touches itself is no hole)
  return rings.filter((ring, k) => k === 0 || Math.abs(areaOf(ring)) > width * width * 0.25);
}

/* ---------- a stroke, a face, a collider ---------- */

// what a stroke draws: { closed, contours: [ring, …] } (the first the outline, further ones holes), or null
// for a tap or a scribble smaller than minSize. width: the brush; closeAt: how near its start a stroke must
// end to be a shape; tolerance: how far the kept points may leave the hand's.
export function strokeShape(points, { width, closeAt, tolerance, minSize }) {
  const pts = sample(points, tolerance * 0.75);
  if (!pts.length) return null;
  const b = boundsOf(pts);
  if (Math.hypot(b.x1 - b.x0, b.y1 - b.y0) < minSize) return null;
  const loop = closedLoop(pts, closeAt);
  if (loop) {
    const ring = simplifyRing(smooth(loop, true), tolerance);
    // (a figure eight's two halves cancel in the signed area: what it covers is measured by its hull)
    if (ring.length >= 3 && Math.abs(areaOf(convexHull(ring))) > tolerance * tolerance * 4) {
      if (areaOf(ring) < 0) ring.reverse(); // counterclockwise, as his own shapes are
      return { closed: true, contours: [ring] };
    }
  }
  // (spine: the line the hand drew, kept so the ink look can show a brush line as one stroke)
  const spine = simplify(smooth(pts), tolerance), contours = strokeOutline(spine, width, Math.min(tolerance, width * 0.08));
  return contours.length ? { closed: false, contours, spine } : null;
}

// a face of a drawing asset from rings, seen from `origin` (the part's middle)
// `spine`: a brush line's own middle line. It is ours, not part of his layout: his editor fills `area` and
// leaves the rest alone; the ink look draws the spine as one stroke in place of the outline (js/body-host.js).
export function faceFrom(contours, color, id, origin = { x: 0, y: 0 }, spine = null) {
  const points = [], starts = [], seen = p => roundPoint({ x: p.x - origin.x, y: p.y - origin.y });
  for (const ring of contours) {
    starts.push(points.length);
    for (const p of ring) points.push(seen(p));
  }
  const face = { id, color: [...color], area: { points, contours: starts } };
  if (spine?.length > 1) face.spine = spine.map(seen);
  return face;
}
export function faceContours(face) {
  const points = face?.area?.points || [], starts = face?.area?.contours?.length ? face.area.contours : [0];
  return starts.map((a, i) => points.slice(a, i + 1 < starts.length ? starts[i + 1] : points.length)).filter(r => r.length >= 3);
}

// The outline a face collides with: its outer ring as a simple counterclockwise polygon of at most about 32
// points; where the simpler outline would cross itself, the hull. It depends only on the face's own points,
// so the same face gives the same outline again (that is how Erase finds the contour it may remove).
export function colliderFromFace(face) {
  const ring = faceContours(face)[0];
  if (!ring) return [];
  const b = boundsOf(ring), size = Math.hypot(b.x1 - b.x0, b.y1 - b.y0);
  const within = max => {
    let out = ring, tol = size * 0.004;
    for (let k = 0; k < 40 && out.length > max; k++, tol *= 1.3) out = simplifyRing(ring, tol);
    return out;
  };
  let out = null;
  for (const max of [COLLIDER_MAX, COLLIDER_SPARE]) { // a long thin line may need a few more to stay uncrossed
    const tried = within(max);
    if (tried.length >= 3 && tried.length <= max && !selfCrosses(tried)) { out = tried; break; }
  }
  if (!out) {
    const hull = convexHull(ring);
    let tol = size * 0.004;
    out = hull;
    for (let k = 0; k < 40 && out.length > COLLIDER_MAX; k++, tol *= 1.3) out = convexHull(simplifyRing(hull, tol));
  }
  out = out.map(roundPoint).filter((p, i, all) => dist(p, all[(i + 1) % all.length]) > 0);
  if (areaOf(out) < 0) out.reverse();
  return out;
}
// the same ring, point for point (a tenth of a millimetre or two apart)
export const sameRing = (a, b, slack = 3e-4) => a.length === b.length && a.every((p, i) => dist(p, b[i]) <= slack);

/* ---------- paint: the outline of a freehand stroke ---------- */

// The outline of a painted stroke, as the freehand library's own demo draws it (getStroke, then a curve through
// the middles of its edges), thinned so no point of it moves more than `tolerance`. points: [x, y, pressure] in
// px at zoom 1; pen: these pressures are a pen's. Null when there is nothing to fill.
export function paintRing(points, set, pen, getStroke, tolerance = 0.45) {
  let long = 0;
  for (let i = 1; i < points.length; i++) long += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  // (a dab is a dot: a taper would leave nothing of it)
  const dab = long < set.size / 2;
  const end = (whole, taper, round) => ({ cap: round, taper: dab ? 0 : whole || taper });
  // (made up from speed, the library still starts from the pressures given: a mouse's half, then)
  const real = pen && set.pen, out = getStroke(real ? points : points.map(([x, y]) => [x, y, 0.5]), {
    size: set.size, thinning: set.thinning, smoothing: set.smoothing, streamline: set.streamline, easing: PAINT_EASINGS[set.easing],
    simulatePressure: !real, last: true,
    start: end(set.wholeStart, set.taperStart, set.roundStart), end: end(set.wholeEnd, set.taperEnd, set.roundEnd)
  });
  if (out.length < 3) return null;
  const mid = (a, b) => ({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }), ring = [];
  for (let i = 0; i < out.length; i++) {
    const a = mid(out[(i - 1 + out.length) % out.length], out[i]), c = { x: out[i][0], y: out[i][1] }, b = mid(out[i], out[(i + 1) % out.length]);
    const steps = Math.max(1, Math.min(8, Math.ceil((dist(a, c) + dist(c, b)) / 4)));
    for (let k = 0; k < steps; k++) {
      const t = k / steps, u = 1 - t;
      ring.push({ x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y });
    }
  }
  const thin = simplifyRing(ring, tolerance);
  return thin.length >= 3 && thin.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)) ? thin : null;
}

/* ---------- mass: a solid with its holes left empty ---------- */

// The engine's solid outlines have no holes, so a shape with one is cut through each hole into pieces with none.
// MASS_POINTS: the most points one outline keeps (past it the outline is coarser, never its hull). HOLE_PX: a
// hole whose width (four areas to its length round, halved) is under this is filled in: nothing fits through it.
export const MASS_POINTS = 128, HOLE_PX = 4, MASS_TOLERANCE = 1.2;
const around = r => r.reduce((s, a, i) => s + dist(a, r[(i + 1) % r.length]), 0);
// shapes: [[outline, hole, …], …] (as js/draw-cut.js gives them), in a frame of k px at zoom 1 to the unit.
// Returns the outlines, each without holes, counterclockwise
export function massSolids(shapes, k) {
  const out = [], todo = shapes.map(s => [s[0], ...s.slice(1).filter(h => 2 * Math.abs(areaOf(h)) / around(h) * k >= HOLE_PX)])
    .map(s => (s.length > 1 ? s.map(r => simplifyRing(r, 0.8 / k)) : s)); // (cut from fewer points: much quicker)
  const cut = { minArea: (2 / k) ** 2, minWidth: 0.8 / k };
  for (let guard = 0; todo.length && guard < 4000; guard++) {
    const shape = todo.pop();
    if (shape.length === 1) { const ring = massRing(shape[0], k); if (ring) out.push(ring); continue; }
    // (straight down through the middle of the middle hole, left to right: each side keeps about half of them)
    const xs = shape.slice(1).map(h => boundsOf(h).cx).sort((a, b) => a - b), x = xs[xs.length >> 1], b = boundsOf(shape[0]), pad = 1 / k;
    const half = (x0, x1) => [[{ x: x0, y: b.y0 - pad }, { x: x1, y: b.y0 - pad }, { x: x1, y: b.y1 + pad }, { x: x0, y: b.y1 + pad }]];
    for (const side of [half(x, b.x1 + pad), half(b.x0 - pad, x)]) todo.push(...subtract(shape, side, cut));
  }
  return out;
}
function massRing(ring, k) {
  let tol = MASS_TOLERANCE / k, out = simplifyRing(ring, tol);
  for (let i = 0; i < 40 && out.length > MASS_POINTS; i++) out = simplifyRing(ring, tol *= 1.3);
  // (where the simpler outline crosses itself, keep more points)
  for (let i = 0; i < 6 && selfCrosses(out); i++) out = simplifyRing(ring, tol /= 2);
  if (selfCrosses(out)) out = ring;
  out = out.map(roundPoint).filter((p, i, all) => dist(p, all[(i + 1) % all.length]) > 0);
  if (out.length < 3 || Math.abs(areaOf(out)) * k * k < 1) return null;
  if (areaOf(out) < 0) out.reverse();
  return out;
}

export const drawingAsset = (face, layerId) => ({ kind: 'drawing', content: { layers: [{ id: layerId, faces: [face] }] } });
