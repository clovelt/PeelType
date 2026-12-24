// body-shapes.js — collider outlines into convex pieces, centre of mass, area and inertia. A readable
// port of the shape functions of the "draw" engine (used with its author's permission),
// kept numerically identical to his. The triangulation is earcut (mapbox/earcut, ISC), no-holes path.
// Pure functions: no DOM, no imports.
//
// A shape is { runs, outline, com, inertiaPerMass(skinRadius), area, perimeter }:
//   runs            convex pieces (polygon, box) or 2-point segments (chain, capsule) or 1 point (disc)
//   outline         the drawn contours (polygon and box only)
//   inertiaPerMass  inertia about com for mass 1, once the runs are swollen by a skin radius
// `frame` is where a collider sits inside its object: { x, y, cos, sin }, or undefined (see shapeFrame).

const ORIGIN = { x: 0, y: 0 };
const discInertia = r => r * r / 2;

export const EMPTY_SHAPE = {
  runs: [], outline: [], com: ORIGIN, inertiaPerMass: discInertia, area: 0, perimeter: 0,
};

/* ---------- earcut ---------- */

const signedRingArea = (data) => {
  let sum = 0;
  for (let i = 0, j = data.length - 2; i < data.length; i += 2) {
    sum += (data[j] - data[i]) * (data[i + 1] + data[j + 1]);
    j = i;
  }
  return sum;
};

const newNode = (i, x, y) => ({ i, x, y, prev: null, next: null, z: 0, prevZ: null, nextZ: null });

function insertNode(i, x, y, last) {
  const p = newNode(i, x, y);
  if (!last) {
    p.prev = p;
    p.next = p;
  } else {
    p.next = last.next;
    p.prev = last;
    last.next.prev = p;
    last.next = p;
  }
  return p;
}

function removeNode(p) {
  p.next.prev = p.prev;
  p.prev.next = p.next;
  if (p.prevZ) p.prevZ.nextZ = p.nextZ;
  if (p.nextZ) p.nextZ.prevZ = p.prevZ;
}

// circular linked list of the corners, always wound the same way
function linkedList(data) {
  let last = null;
  if (signedRingArea(data) > 0) {
    for (let i = 0; i < data.length; i += 2) last = insertNode(i / 2 | 0, data[i], data[i + 1], last);
  } else {
    for (let i = data.length - 2; i >= 0; i -= 2) last = insertNode(i / 2 | 0, data[i], data[i + 1], last);
  }
  if (last && samePoint(last, last.next)) {
    removeNode(last);
    last = last.next;
  }
  return last;
}

const turn = (p, q, r) => (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
const samePoint = (a, b) => a.x === b.x && a.y === b.y;

// drop repeated and collinear corners; `removed` reports whether anything went
function filterPoints(start, removed = { any: false }, end = start) {
  const whole = end === start;
  let p = start;
  let again;
  do {
    again = false;
    if (p !== p.next && (samePoint(p, p.next) || turn(p.prev, p, p.next) === 0)) {
      if (whole || p === end) end = p.prev;
      removed.any = true;
      removeNode(p);
      p = p.prev;
      again = true;
    } else if (whole || p !== end) {
      p = p.next;
      again = !whole;
    }
  } while (again || p !== end);
  return end;
}

const inTriangle = (ax, ay, bx, by, cx, cy, px, py) =>
  (cx - px) * (ay - py) >= (ax - px) * (cy - py)
  && (ax - px) * (by - py) >= (bx - px) * (ay - py)
  && (bx - px) * (cy - py) >= (cx - px) * (by - py);

// is p a corner that stops a-b-c (bounding box x0..y1) from being an ear?
const blocksEar = (p, a, b, c, x0, y0, x1, y1) =>
  p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && !(a.x === p.x && a.y === p.y)
  && inTriangle(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) && turn(p.prev, p, p.next) >= 0;

// interleaved bits of the two coordinates (z-order curve)
function zOrder(x, y, minX, minY, invSize) {
  x = (x - minX) * invSize | 0;
  y = (y - minY) * invSize | 0;
  x = (x | x << 8) & 0x00ff00ff;
  x = (x | x << 4) & 0x0f0f0f0f;
  x = (x | x << 2) & 0x33333333;
  x = (x | x << 1) & 0x55555555;
  y = (y | y << 8) & 0x00ff00ff;
  y = (y | y << 4) & 0x0f0f0f0f;
  y = (y | y << 2) & 0x33333333;
  y = (y | y << 1) & 0x55555555;
  return x | y << 1;
}

// hash is undefined for small polygons, else { minX, minY, invSize }
function isEar(ear, hash) {
  const a = ear.prev, b = ear, c = ear.next;
  if (turn(a, b, c) >= 0) return false;
  const x0 = Math.min(a.x, b.x, c.x), y0 = Math.min(a.y, b.y, c.y);
  const x1 = Math.max(a.x, b.x, c.x), y1 = Math.max(a.y, b.y, c.y);
  if (!hash) {
    for (let p = c.next; p !== a; p = p.next) if (blocksEar(p, a, b, c, x0, y0, x1, y1)) return false;
    return true;
  }
  const minZ = zOrder(x0, y0, hash.minX, hash.minY, hash.invSize);
  const maxZ = zOrder(x1, y1, hash.minX, hash.minY, hash.invSize);
  for (let p = ear.prevZ; p && p.z >= minZ; p = p.prevZ) if (p !== c && blocksEar(p, a, b, c, x0, y0, x1, y1)) return false;
  for (let p = ear.nextZ; p && p.z <= maxZ; p = p.nextZ) if (p !== c && blocksEar(p, a, b, c, x0, y0, x1, y1)) return false;
  return true;
}

function indexByZ(start, hash) {
  const nodes = [];
  let p = start;
  do {
    p.z = zOrder(p.x, p.y, hash.minX, hash.minY, hash.invSize);
    nodes.push(p);
    p = p.next;
  } while (p !== start);
  nodes.sort((a, b) => a.z - b.z); // stable, like his radix sort
  nodes.forEach((n, i) => {
    n.prevZ = nodes[i - 1] || null;
    n.nextZ = nodes[i + 1] || null;
  });
}

const onSegment = (p, q, r) =>
  q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) && q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y);

function segmentsCross(p1, q1, p2, q2, touching = true) {
  const o1 = turn(p1, q1, p2), o2 = turn(p1, q1, q2), o3 = turn(p2, q2, p1), o4 = turn(p2, q2, q1);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return true;
  if (!touching) return false;
  return (o1 === 0 && onSegment(p1, p2, q1)) || (o2 === 0 && onSegment(p1, q2, q1))
    || (o3 === 0 && onSegment(p2, p1, q2)) || (o4 === 0 && onSegment(p2, q1, q2));
}

function crossesPolygon(a, b) {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  let p = a;
  do {
    const n = p.next;
    const clear = (p.x > x1 && n.x > x1) || (p.x < x0 && n.x < x0) || (p.y > y1 && n.y > y1) || (p.y < y0 && n.y < y0);
    if (!clear && p.i !== a.i && n.i !== a.i && p.i !== b.i && n.i !== b.i && segmentsCross(p, n, a, b)) return true;
    p = n;
  } while (p !== a);
  return false;
}

const locallyInside = (a, b) => (turn(a.prev, a, a.next) < 0
  ? turn(a, b, a.next) >= 0 && turn(a, a.prev, b) >= 0
  : turn(a, b, a.prev) < 0 || turn(a, a.next, b) < 0);

function middleInside(a, b) {
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  let p = a, inside = false;
  do {
    const n = p.next;
    if ((p.y > y) !== (n.y > y) && x < (n.x - p.x) * (y - p.y) / (n.y - p.y) + p.x) inside = !inside;
    p = n;
  } while (p !== a);
  return inside;
}

function validDiagonal(a, b) {
  const zeroLength = samePoint(a, b) && turn(a.prev, a, a.next) > 0 && turn(b.prev, b, b.next) > 0;
  return a.next.i !== b.i
    && (zeroLength || (locallyInside(a, b) && locallyInside(b, a)
      && (turn(a.prev, a, b.prev) !== 0 || turn(a, b.prev, b) !== 0)))
    && !crossesPolygon(a, b)
    && (zeroLength || middleInside(a, b));
}

// cut the ring along a-b into two rings; returns a node of the new one
function splitRing(a, b) {
  const a2 = newNode(a.i, a.x, a.y), b2 = newNode(b.i, b.x, b.y);
  const an = a.next, bp = b.prev;
  a.next = b;
  b.prev = a;
  a2.next = an;
  an.prev = a2;
  b2.next = a2;
  a2.prev = b2;
  bp.next = b2;
  b2.prev = bp;
  return b2;
}

function cureIntersections(start, triangles) {
  let p = start, cured = false;
  do {
    const a = p.prev, b = p.next.next;
    if (segmentsCross(a, p, p.next, b, false) && locallyInside(a, b) && locallyInside(b, a)) {
      triangles.push(a.i, p.i, b.i);
      removeNode(p);
      removeNode(p.next);
      p = start = b;
      cured = true;
    }
    p = p.next;
  } while (p !== start);
  return cured ? filterPoints(p) : p;
}

function splitAndCut(start, triangles, hash) {
  let a = start;
  do {
    for (let b = a.next.next; b !== a.prev; b = b.next) {
      if (a.i !== b.i && validDiagonal(a, b)) {
        let c = splitRing(a, b);
        a = filterPoints(a, undefined, a.next);
        c = filterPoints(c, undefined, c.next);
        cutEars(a, triangles, hash);
        cutEars(c, triangles, hash);
        return;
      }
    }
    a = a.next;
  } while (a !== start);
}

function cutEars(ear, triangles, hash) {
  if (hash) indexByZ(ear, hash);
  let stop = ear, cured = false;
  while (ear.prev !== ear.next) {
    const prev = ear.prev, next = ear.next;
    if (isEar(ear, hash)) {
      triangles.push(prev.i, ear.i, next.i);
      removeNode(ear);
      ear = next;
      stop = next;
      continue;
    }
    ear = next;
    if (ear === stop) {
      const removed = { any: false };
      ear = filterPoints(ear, removed);
      if (removed.any) {
        stop = ear;
        continue;
      }
      if (!cured) {
        ear = cureIntersections(ear, triangles);
        stop = ear;
        cured = true;
        continue;
      }
      splitAndCut(ear, triangles, hash);
      break;
    }
  }
}

// flat [x, y, x, y, …] of one ring → triangle corner indices
export function earcut(data) {
  const triangles = [];
  const start = linkedList(data);
  if (!start || start.next === start.prev) return triangles;
  let hash;
  if (data.length > 160) {
    let minX = data[0], minY = data[1], maxX = minX, maxY = minY;
    for (let i = 2; i < data.length; i += 2) {
      minX = Math.min(minX, data[i]);
      minY = Math.min(minY, data[i + 1]);
      maxX = Math.max(maxX, data[i]);
      maxY = Math.max(maxY, data[i + 1]);
    }
    const size = Math.max(maxX - minX, maxY - minY);
    if (size !== 0) hash = { minX, minY, invSize: 32767 / size };
  }
  cutEars(start, triangles, hash);
  return triangles;
}

/* ---------- convex pieces ---------- */

// twice the signed area: positive when counter-clockwise (y up)
const doubleArea = (pts) => {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - a.y * b.x;
  }
  return sum;
};

const perimeterOf = (pts) => {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    sum += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return sum;
};

// convex counter-clockwise ring, with a tolerance scaled by its size
const isConvex = (pts, size) => {
  const slack = -1e-9 * size * size;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], c = pts[(i + 2) % n];
    if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) < slack) return false;
  }
  return true;
};

const edgeKey = (i, j) => (i < j ? i * 1e6 + j : j * 1e6 + i);

// Hertel-Mehlhorn: join neighbouring pieces across their shared edge while the result stays convex
function mergePieces(pieces, pts, size) {
  const edges = new Map();
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    for (let k = 0; k < p.length; k++) {
      const key = edgeKey(p[k], p[(k + 1) % p.length]);
      const owners = edges.get(key);
      if (owners) owners.push(i);
      else edges.set(key, [i]);
    }
  }
  for (const [, owners] of edges) {
    if (owners.length !== 2) continue;
    const [i, j] = owners;
    const a = pieces[i], b = pieces[j];
    if (!a || !b || i === j) continue;
    let at = -1, bt = -1;
    for (let m = 0; m < a.length && at < 0; m++) {
      for (let n = 0; n < b.length; n++) {
        if (a[m] === b[(n + 1) % b.length] && a[(m + 1) % a.length] === b[n]) {
          at = m;
          bt = n;
          break;
        }
      }
    }
    if (at < 0) continue;
    const joined = [];
    for (let k = 1; k <= a.length; k++) joined.push(a[(at + k) % a.length]);
    for (let k = 2; k < b.length; k++) joined.push(b[(bt + k) % b.length]);
    if (!isConvex(joined.map(k => pts[k]), size)) continue;
    pieces[i] = joined;
    pieces[j] = undefined;
    for (const [, list] of edges) {
      for (let k = 0; k < list.length; k++) if (list[k] === j) list[k] = i;
    }
  }
  return pieces.filter(p => p !== undefined);
}

/** One simple contour → convex counter-clockwise pieces. */
export function convexPieces(contour) {
  const pts = contour.map(p => ({ x: p.x, y: p.y }));
  if (pts.length < 2) return [];
  if (pts.length === 2) return [pts];
  if (doubleArea(pts) < 0) pts.reverse();
  let size = 0;
  for (const p of pts) size = Math.max(size, Math.abs(p.x), Math.abs(p.y));
  size = size || 1;
  if (pts.length === 3 || isConvex(pts, size)) return [pts];
  const flat = [];
  for (const p of pts) flat.push(p.x, p.y);
  const tris = earcut(flat), pieces = [];
  for (let i = 0; i + 2 < tris.length; i += 3) {
    const t = [tris[i], tris[i + 1], tris[i + 2]];
    const area = doubleArea(t.map(k => pts[k]));
    if (Math.abs(area) < 1e-12 * size * size) continue; // sliver
    pieces.push(area < 0 ? [t[0], t[2], t[1]] : t);
  }
  if (pieces.length === 0) return [];
  return mergePieces(pieces, pts, size).map(p => p.map(k => pts[k]));
}

/* ---------- mass properties ---------- */

function centroid(pts) {
  let sum = 0, x = 0, y = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const cross = a.x * b.y - a.y * b.x;
    sum += cross;
    x += (a.x + b.x) * cross;
    y += (a.y + b.y) * cross;
  }
  if (Math.abs(sum) > 1e-12) return { x: x / (3 * sum), y: y / (3 * sum) };
  let sx = 0, sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  return pts.length > 0 ? { x: sx / pts.length, y: sy / pts.length } : { x: 0, y: 0 };
}

// polar moment about the origin, per unit mass
function originInertia(pts) {
  let moment = 0, sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const cross = a.x * b.y - a.y * b.x;
    sum += cross;
    moment += cross * (a.x * a.x + a.x * b.x + b.x * b.x + a.y * a.y + a.y * b.y + b.y * b.y);
  }
  return Math.abs(sum) < 1e-12 ? 0 : moment / (6 * sum);
}

// parallel axis theorem: move it to the centre of mass
const aboutCom = (inertia, com) => Math.max(0, inertia - (com.x * com.x + com.y * com.y));

// centre of mass of a set of segments, weighted by length
function segmentsCentre(runs) {
  let length = 0, x = 0, y = 0;
  for (const run of runs) {
    if (run.length !== 2) continue;
    const l = Math.hypot(run[1].x - run[0].x, run[1].y - run[0].y);
    length += l;
    x += l * (run[0].x + run[1].x) / 2;
    y += l * (run[0].y + run[1].y) / 2;
  }
  return length > 0 ? { x: x / length, y: y / length } : { x: 0, y: 0 };
}

// what a swept chain needs to give its inertia at any skin radius
function chainMoments(runs, com, closed) {
  let spread = 0, length = 0;
  for (const run of runs) {
    if (run.length !== 2) continue;
    const [a, b] = run;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l <= 0) continue;
    const mx = (a.x + b.x) / 2 - com.x, my = (a.y + b.y) / 2 - com.y;
    spread += l * (l * l / 12 + mx * mx + my * my);
    length += l;
  }
  let reach = 0, bulge = 0, caps = 0;
  const addCap = (end, other) => {
    const dx = end.x - other.x, dy = end.y - other.y, l = Math.hypot(dx, dy);
    if (l <= 0) return;
    const rx = end.x - com.x, ry = end.y - com.y;
    reach += rx * rx + ry * ry;
    bulge += (rx * dx + ry * dy) / l;
    caps++;
  };
  const first = runs[0], last = runs[runs.length - 1];
  if (!closed && first?.length === 2 && last?.length === 2) {
    addCap(first[0], first[1]);
    addCap(last[1], last[0]);
  }
  return { spread, length, reach, bulge, caps };
}

function sweptInertia(m, r) {
  if (r <= 0) return m.length > 0 ? m.spread / m.length : 0;
  const r2 = r * r;
  const bands = 2 * r * m.spread + 2 * r * r2 / 3 * m.length;
  const ends = Math.PI * r2 * r2 / 4 * m.caps + Math.PI * r2 / 2 * m.reach + 4 * r * r2 / 3 * m.bulge;
  const area = 2 * r * m.length + Math.PI * r2 / 2 * m.caps;
  return area > 0 ? (bands + ends) / area : discInertia(r);
}

/* ---------- shapes ---------- */

/** Offset and rotation (degrees) of a collider inside its object; undefined when both are zero. */
export function shapeFrame(offset, rotation = 0) {
  const x = offset?.x ?? 0, y = offset?.y ?? 0, a = rotation * (Math.PI / 180);
  if (x === 0 && y === 0 && a === 0) return undefined;
  return { x, y, cos: Math.cos(a), sin: Math.sin(a) };
}

const place = (frame, p) => ({ x: frame.x + p.x * frame.cos - p.y * frame.sin, y: frame.y + p.x * frame.sin + p.y * frame.cos });

// scale then place; hands back the same array when there is nothing to do
const transformPoints = (pts, scale, frame) => {
  if (frame) return pts.map(p => place(frame, { x: p.x * scale, y: p.y * scale }));
  return scale === 1 ? pts : pts.map(p => ({ x: p.x * scale, y: p.y * scale }));
};

const copyPoints = pts => pts.map(p => ({ x: p.x, y: p.y }));

// cut a flat point list at `starts`, dropping contours under 2 points
function splitContours(points, starts) {
  const cuts = [0];
  for (const s of starts ?? []) {
    const i = Math.floor(s);
    if (i > cuts[cuts.length - 1] && i < points.length) cuts.push(i);
  }
  const contours = [];
  for (let k = 0; k < cuts.length; k++) {
    const c = points.slice(cuts[k], k + 1 < cuts.length ? cuts[k + 1] : points.length);
    if (c.length >= 2) contours.push(c);
  }
  return contours;
}

/** A filled outline; `starts` cuts it into several contours (opposite winding makes a hole in the mass). */
export function polygonShape(points, starts, scale = 1, frame) {
  const contours = splitContours(transformPoints(points, scale, frame), starts);
  if (contours.length === 0) return EMPTY_SHAPE;
  if (contours.length === 1) {
    const c = contours[0];
    if (c.length < 2) return EMPTY_SHAPE;
    const com = centroid(c);
    const base = aboutCom(originInertia(c), com);
    return {
      runs: convexPieces(c), outline: [copyPoints(c)], com,
      inertiaPerMass: r => base + discInertia(r),
      area: Math.abs(doubleArea(c)) / 2, perimeter: perimeterOf(c),
    };
  }
  const areas = contours.map(doubleArea);
  const total = areas.reduce((s, a) => s + a, 0);
  if (Math.abs(total) < 1e-12) return EMPTY_SHAPE;
  let x = 0, y = 0;
  contours.forEach((c, i) => {
    const m = centroid(c);
    x += areas[i] / total * m.x;
    y += areas[i] / total * m.y;
  });
  const com = { x, y };
  let inertia = 0;
  contours.forEach((c, i) => { inertia += areas[i] / total * originInertia(c); });
  const runs = [];
  for (const c of contours) if (c.length >= 2) runs.push(...convexPieces(c));
  const base = aboutCom(inertia, com);
  return {
    runs, outline: contours.map(copyPoints), com,
    inertiaPerMass: r => base + discInertia(r),
    area: Math.abs(total) / 2, perimeter: contours.reduce((s, c) => s + perimeterOf(c), 0),
  };
}

/** A run of segments, hollow even when closed. */
export function chainShape(points, closed, scale = 1) {
  if (points.length < 2) return EMPTY_SHAPE;
  const runs = [];
  const n = closed ? points.length : points.length - 1;
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    runs.push([{ x: a.x * scale, y: a.y * scale }, { x: b.x * scale, y: b.y * scale }]);
  }
  const com = segmentsCentre(runs);
  const moments = chainMoments(runs, com, closed);
  return {
    runs, outline: [], com,
    inertiaPerMass: r => sweptInertia(moments, r),
    area: 0, perimeter: runs.reduce((s, run) => s + perimeterOf(run), 0), // there and back
  };
}

/** A single point (the skin radius makes it a disc). At the origin it is the empty shape. */
export function discShape(cx, cy) {
  if (cx === 0 && cy === 0) return EMPTY_SHAPE;
  return { runs: [[{ x: cx, y: cy }]], outline: [], com: { x: cx, y: cy }, inertiaPerMass: discInertia, area: 0, perimeter: 0 };
}

const discAt = frame => (frame ? discShape(frame.x, frame.y) : EMPTY_SHAPE);

/** A segment of `length` along the frame's x axis. `length` is already scaled. */
export function capsuleShape(length, frame) {
  if (length <= 0) return discAt(frame);
  const half = length / 2;
  const runs = [[...transformPoints([{ x: -half, y: 0 }, { x: half, y: 0 }], 1, frame)]];
  const com = frame ? { x: frame.x, y: frame.y } : ORIGIN;
  const moments = chainMoments(runs, com, false);
  return { runs, outline: [], com, inertiaPerMass: r => sweptInertia(moments, r), area: 0, perimeter: 2 * length };
}

/** A rectangle; width and height are already scaled. Flat ones become a disc. */
export function boxShape(width, height, frame) {
  if (!(width > 0 && height > 0)) return discAt(frame);
  const x = Math.max(width, 0) / 2, y = Math.max(height, 0) / 2;
  return polygonShape([{ x: -x, y: -y }, { x, y: -y }, { x, y }, { x: -x, y }], undefined, 1, frame);
}

/* ---------- one body from several colliders ---------- */

// area of a shape swollen by its skin radius
const skinArea = (shape, r) => shape.area + shape.perimeter * r + Math.PI * r * r;
const runsOrCentre = shape => (shape.runs.length > 0 ? shape.runs : [[{ ...shape.com }]]);
const outlineOf = (shape, alone) => (shape.outline.length > 0 ? shape.outline : alone ? shape.runs : runsOrCentre(shape));

/**
 * Combine the first `count` of [{ shape, radius }] into one body. Mass is shared by swollen area.
 * `inertiaPerMass` is a number here. `radii` (per run) and `outlineRadii` (per contour) are
 * undefined for a single collider, whose radius the body carries itself.
 */
export function combineShapes(list, count = list.length) {
  if (count === 1) {
    const { shape, radius } = list[0];
    return {
      runs: shape.runs, radii: undefined, outline: outlineOf(shape, true), outlineRadii: undefined,
      com: shape.com, inertiaPerMass: shape.inertiaPerMass(radius), area: skinArea(shape, radius),
    };
  }
  const parts = list.slice(0, count);
  const areas = parts.map(p => skinArea(p.shape, p.radius));
  const area = areas.reduce((s, a) => s + a, 0);
  const share = i => (area > 0 ? areas[i] / area : 1 / count);
  let x = 0, y = 0;
  parts.forEach(({ shape }, i) => {
    x += share(i) * shape.com.x;
    y += share(i) * shape.com.y;
  });
  let inertia = 0;
  const runs = [], radii = [], outline = [], outlineRadii = [];
  parts.forEach(({ shape, radius }, i) => {
    const dx = shape.com.x - x, dy = shape.com.y - y;
    inertia += share(i) * (shape.inertiaPerMass(radius) + dx * dx + dy * dy);
    for (const run of runsOrCentre(shape)) {
      runs.push(run);
      radii.push(radius);
    }
    for (const contour of outlineOf(shape, false)) {
      outline.push(contour);
      outlineRadii.push(radius);
    }
  });
  return { runs, radii, outline, outlineRadii, com: { x, y }, inertiaPerMass: inertia, area };
}
