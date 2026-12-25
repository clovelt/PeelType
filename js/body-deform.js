// body-deform.js — bending drawings. A readable port of the deformation of the "draw"
// engine (its component `deformable`, used with its author's permission), checked against the original build.
//
// A part's picture is a drawing: filled faces in the part's own frame. A deformable part also has anchors:
// `rest` (a spot on the picture), `pointId` (who holds that spot: a part, a pin joint, a link and one of its
// ends) and `target` (where it goes when nobody holds it). Each frame:
//
// 1. Every anchor gets a place in the world: its holder's (a part's own position, a pin's or a link end's
//    spot), else `target` carried by the part's transform.
// 2. If one move + turn + size change carries every rest spot onto its place (always so with one or two
//    anchors), the picture is not bent: it is moved, turned and sized as a whole.
// 3. Otherwise it is bent, in one of three ways (his setting `anchorWeights`):
//    'diffusion' (his default)  each anchor's share of the picture spreads from its spot through the ink
//                               only (a relaxation on an 8 mm grid), so a gap in the drawing is a gap in
//                               the weight; each point then gets the move + turn + size that best fits the
//                               anchors, weighed by their shares (moving least squares).
//    'distance'                 the same fit, weighed by 1 / distance², straight across any gap.
//    'arap'                     as rigid as possible: the ink is cut into triangles (constrained Delaunay)
//                               and every triangle is kept as unstretched as the anchors allow. It works
//                               towards that over frames, from where it was last frame.
//    The outlines are first cut into pieces of at most 16 mm, so that straight edges can curve.
//
// The order of the floating point work is his; keep it, or the last digits move.
// Pure functions and small caches: no DOM, no imports.

export const DEFAULT_WEIGHTS = 'diffusion';

const DEG = Math.PI / 180;
const MAX_SEGMENT = 0.016;       // longest piece of a bending outline, metres
const MAX_PIECES = 4096;         // and at most this many pieces to one edge
const TINY = 1e-8;               // "the same place"
const SAME_POSE = 1e-9;
const RIGID_SLACK = 1e-4;        // how far off (of the anchors' spread) still counts as not bent

/* ---------- similarities: q = Q + scale · turn · (p − P) ---------- */

const IDENTITY = { cos: 1, sin: 0, scale: 1, px: 0, py: 0, qx: 0, qy: 0 };
export const applySimilarity = (s, p) => {
  const x = p.x - s.px, y = p.y - s.py;
  return { x: s.qx + s.scale * (s.cos * x - s.sin * y), y: s.qy + s.scale * (s.sin * x + s.cos * y) };
};
const invertPoint = (s, p) => {
  if (Math.abs(s.scale) < TINY) return { x: s.px, y: s.py };
  const x = (p.x - s.qx) / s.scale, y = (p.y - s.qy) / s.scale;
  return { x: s.px + s.cos * x + s.sin * y, y: s.py - s.sin * x + s.cos * y };
};
const isIdentity = s => Math.abs(s.cos - 1) < SAME_POSE && Math.abs(s.sin) < SAME_POSE && Math.abs(s.scale - 1) < SAME_POSE
  && Math.abs(s.qx - s.px) < SAME_POSE && Math.abs(s.qy - s.py) < SAME_POSE;
// the same as a canvas / 2×3 matrix
export const similarityMatrix = s => {
  const a = s.scale * s.cos, b = s.scale * s.sin;
  return [a, b, -b, a, s.qx - (a * s.px - b * s.py), s.qy - (b * s.px + a * s.py)];
};
// a part's transform as a similarity
export const poseOf = t => {
  if (!t) return IDENTITY;
  const turn = (t.rotation ?? 0) * DEG;
  return { cos: Math.cos(turn), sin: Math.sin(turn), scale: t.scale ?? 1, px: 0, py: 0, qx: t.pos?.x ?? 0, qy: t.pos?.y ?? 0 };
};

const throughTwo = (a, b) => {
  const dx = b.rest.x - a.rest.x, dy = b.rest.y - a.rest.y, ex = b.pos.x - a.pos.x, ey = b.pos.y - a.pos.y;
  const from = { px: a.rest.x, py: a.rest.y, qx: a.pos.x, qy: a.pos.y }, length = dx * dx + dy * dy;
  if (length < TINY) return { cos: 1, sin: 0, scale: 1, ...from, qx: (a.pos.x + b.pos.x) / 2, qy: (a.pos.y + b.pos.y) / 2 };
  const c = (ex * dx + ey * dy) / length, s = (ey * dx - ex * dy) / length, scale = Math.hypot(c, s);
  return scale < TINY ? { cos: 1, sin: 0, scale: 0, ...from } : { cos: c / scale, sin: s / scale, scale, ...from };
};

const bestFit = handles => {
  let px = 0, py = 0, qx = 0, qy = 0;
  for (const h of handles) { px += h.rest.x; py += h.rest.y; qx += h.pos.x; qy += h.pos.y; }
  const n = handles.length;
  px /= n; py /= n; qx /= n; qy /= n;
  let dot = 0, cross = 0, spread = 0;
  for (const h of handles) {
    const x = h.rest.x - px, y = h.rest.y - py, u = h.pos.x - qx, v = h.pos.y - qy;
    dot += x * u + y * v;
    cross += x * v - y * u;
    spread += x * x + y * y;
  }
  const scale = spread < TINY ? 0 : Math.hypot(dot, cross) / spread;
  const fit = scale < TINY ? { cos: 1, sin: 0, scale: 0, px, py, qx, qy }
    : { cos: dot / (scale * spread), sin: cross / (scale * spread), scale, px, py, qx, qy };
  let off = 0;
  for (const h of handles) {
    const q = applySimilarity(fit, h.rest);
    off = Math.max(off, Math.hypot(q.x - h.pos.x, q.y - h.pos.y));
  }
  return { fit, off, spread: Math.sqrt(spread / n) };
};

// the one move + turn + size that takes every handle's rest to its place, or undefined: the picture bends
export const rigidFit = handles => {
  if (handles.length === 0) return IDENTITY;
  if (handles.length === 1) {
    const h = handles[0];
    return { cos: 1, sin: 0, scale: 1, px: h.rest.x, py: h.rest.y, qx: h.pos.x, qy: h.pos.y };
  }
  if (handles.length === 2) return throughTwo(handles[0], handles[1]);
  const t = bestFit(handles);
  return t.off <= RIGID_SLACK * t.spread ? t.fit : undefined;
};

/* ---------- ours: a drawing that stretches like a spring (`deformable.stretch: 'along'`, two anchors) ---------- */

// The picture is lengthened along the line through its two anchors and nowhere else: its width across and the
// width of its brush line stay, and so does the room between the ink and each anchor, so its ends stay put.
function alongFaces(content, [a, b]) {
  const from = Math.hypot(b.rest.x - a.rest.x, b.rest.y - a.rest.y), to = Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y);
  if (from < TINY || to < TINY) return undefined;
  const u = { x: (b.rest.x - a.rest.x) / from, y: (b.rest.y - a.rest.y) / from }, v = { x: (b.pos.x - a.pos.x) / to, y: (b.pos.y - a.pos.y) / to };
  const faces = facesOf(content), along = p => (p.x - a.rest.x) * u.x + (p.y - a.rest.y) * u.y;
  let t0 = Infinity, t1 = -Infinity;
  for (const f of faces) for (const p of f.spine?.length > 1 ? f.spine : f.area.points) { const t = along(p); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
  if (!(t1 - t0 > TINY)) return undefined;
  const k = Math.max(0.05, (to - from + t1 - t0) / (t1 - t0));
  const map = p => {
    const t = along(p), s = (p.y - a.rest.y) * u.x - (p.x - a.rest.x) * u.y;
    const m = t <= t0 ? t : t0 + (Math.min(t, t1) - t0) * k + Math.max(0, t - t1);
    return { x: a.pos.x + v.x * m - v.y * s, y: a.pos.y + v.y * m + v.x * s };
  };
  return faces.map(f => {
    const color = f.color || [0, 0, 0, 1];
    if (!(f.spine?.length > 1)) return { rings: ringsOf(f.area).map(r => r.map(map)), color };
    // a brush line: its middle line is moved, and the line is laid round it again at its own width
    const half = halfWidth(f), spine = f.spine.map(map);
    return { rings: spine.slice(1).map((q, i) => roundSegment(spine[i], q, half)), spine, color };
  });
}
// half the width of a brush line: how far its outline lies from its middle line (the middle value of all)
function halfWidth(face) {
  const s = face.spine, d = face.area.points.map(p => {
    let least = Infinity;
    for (let i = 1; i < s.length; i++) {
      const x = s[i].x - s[i - 1].x, y = s[i].y - s[i - 1].y, l = x * x + y * y;
      const t = l > 0 ? Math.max(0, Math.min(1, ((p.x - s[i - 1].x) * x + (p.y - s[i - 1].y) * y) / l)) : 0;
      least = Math.min(least, Math.hypot(p.x - s[i - 1].x - x * t, p.y - s[i - 1].y - y * t));
    }
    return least;
  }).sort((x, y) => x - y);
  return d[d.length >> 1] || 0;
}
// a segment as wide as the line, with round ends (all wound the same way, so they add up)
function roundSegment(a, b, r) {
  const turn = Math.atan2(b.y - a.y, b.x - a.x), ring = [];
  for (const [c, from] of [[b, turn - Math.PI / 2], [a, turn + Math.PI / 2]]) {
    for (let i = 0; i <= 6; i++) ring.push({ x: c.x + r * Math.cos(from + Math.PI * i / 6), y: c.y + r * Math.sin(from + Math.PI * i / 6) });
  }
  return ring;
}

/* ---------- where the anchors are ---------- */

// resolve(pointId, end) → world place or undefined. `anchors` as written in the part (its own frame).
// → { rigid } (a world similarity laid over the part's own transform) or { handles } (in the part's frame)
// (bent: handles even where one move, turn and size would do)
export function anchorPlan(anchors, pose, resolve, bent = false) {
  const placed = !isIdentity(pose);
  const world = anchors.map(a => {
    const rest = placed ? applySimilarity(pose, a.rest) : a.rest;
    const target = placed ? applySimilarity(pose, a.target) : a.target;
    return { rest, pos: (a.pointId ? resolve(a.pointId, a.end) : undefined) ?? target };
  });
  const rigid = !bent && rigidFit(world);
  if (rigid) return { rigid };
  return { handles: placed ? world.map((h, i) => ({ rest: anchors[i].rest, pos: invertPoint(pose, h.pos) })) : world };
}

// the place of an anchor's holder: a part's own position, else (from the solver state, js/body-physics.js)
// a pin's or a link end's spot
export function holderPlace(scene, stateOf, id, end) {
  const transform = scene.entities[id]?.components.transform;
  if (transform) return { x: transform.pos.x, y: transform.pos.y };
  const state = stateOf();
  if (state.points[id]?.pos) return state.points[id].pos;
  const link = state.links[id];
  if (!link || (end === undefined && link.jointId !== id)) return undefined;
  const a = state.points[link.aId], b = state.points[link.bId];
  if (!a || !b) return undefined;
  const [point, at] = end === 'b' ? [b, link.bAt] : [a, link.aAt];
  let x = 0, y = 0;
  if (at) {
    const turn = (point.rotation ?? 0) * DEG, cos = Math.cos(turn), sin = Math.sin(turn);
    x = cos * at.x - sin * at.y;
    y = sin * at.x + cos * at.y;
  }
  return { x: point.pos.x + x, y: point.pos.y + y };
}

/* ---------- moving a point by the handles (moving least squares) ---------- */

const shares = [];
// `sample(p, out)` writes each handle's share at p; without it the share is 1 / distance²
export function movePoint(p, handles, sample) {
  if (handles.length === 0) return p;
  if (handles.length === 1) {
    const h = handles[0];
    return { x: p.x + h.pos.x - h.rest.x, y: p.y + h.pos.y - h.rest.y };
  }
  if (sample) sample(p, shares);
  let sum = 0, rx = 0, ry = 0, qx = 0, qy = 0;
  for (let i = 0; i < handles.length; i++) {
    const h = handles[i], d = (h.rest.x - p.x) ** 2 + (h.rest.y - p.y) ** 2;
    if (d < TINY) return { x: h.pos.x, y: h.pos.y };
    const w = sample ? shares[i] : 1 / d;
    shares[i] = w;
    sum += w;
    rx += w * h.rest.x;
    ry += w * h.rest.y;
    qx += w * h.pos.x;
    qy += w * h.pos.y;
  }
  if (sum < TINY) return movePoint(p, handles); // no ink leads here: by distance
  const cx = rx / sum, cy = ry / sum, mx = qx / sum, my = qy / sum, x = p.x - cx, y = p.y - cy;
  let spread = 0;
  for (let i = 0; i < handles.length; i++) {
    const a = handles[i].rest.x - cx, b = handles[i].rest.y - cy;
    spread += shares[i] * (a * a + b * b);
  }
  if (spread < TINY) return { x: p.x + mx - cx, y: p.y + my - cy };
  let u = 0, v = 0;
  for (let i = 0; i < handles.length; i++) {
    const a = handles[i].rest.x - cx, b = handles[i].rest.y - cy, c = handles[i].pos.x - mx, d = handles[i].pos.y - my;
    const along = a * x + b * y, across = b * x - a * y;
    u += shares[i] * (c * along + d * across);
    v += shares[i] * (d * along - c * across);
  }
  return { x: mx + u / spread, y: my + v / spread };
}

/* ---------- cutting outlines into short pieces ---------- */

// a run of points with no piece longer than `longest`, each point passed through `map`; an edge shared
// by two faces is cut at the same places whichever way it is walked
function subdivide(run, longest, map = p => p) {
  if (run.length < 2) return run.map(map);
  const out = [map(run[0])];
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / longest);
    if (n < 1) continue;
    if (!(n <= MAX_PIECES)) { out.push(map(b)); continue; }
    const back = b.x < a.x || (b.x === a.x && b.y < a.y), from = back ? b : a, to = back ? a : b;
    for (let j = 1; j < n; j++) {
      const t = (back ? n - j : j) / n;
      out.push(map({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }));
    }
    out.push(map(b));
  }
  return out;
}

const ringsOf = area => {
  const starts = area.contours?.length ? area.contours : [0];
  return starts.map((from, i) => area.points.slice(from, i + 1 < starts.length ? starts[i + 1] : area.points.length));
};
const facesOf = content => (content?.layers || []).flatMap(l => l?.faces || []).filter(f => f?.area?.points);
const areasOf = content => facesOf(content).map(f => f.area);

// a face's rings cut short, where they rest; and bent: those points moved
const cutArea = area => ringsOf(area).filter(r => r.length).map(ring => {
  const run = subdivide([...ring, ring[0]], MAX_SEGMENT);
  run.pop();
  return run;
});
const movedRings = (cut, map) => cut.map(run => run.map(p => map(p)));
export const bendArea = (area, map) => movedRings(cutArea(area), map);

/* ---------- the diffusion weights: each anchor's share, spread through the ink ---------- */

const CELL = 0.008, CELLS_ACROSS = 192, SEED_CELLS = 2, SETTLED = 1e-5, SWEEPS = 4000, DIST_SWEEPS = 16, NO_SHARE = 1e-12;
const UNIT = 2 ** -20; // his drawings' integer grid, metres
const toGrid = p => ({ x: Math.round(p.x / UNIT), y: Math.round(p.y / UNIT) });

// which cell centres are painted (any face; holes are wound against their outline)
function inkMask(rings, x0, y0, cell, w, h) {
  const mask = new Uint8Array(w * h), cuts = [];
  for (let row = 0; row < h; row++) {
    const y = y0 + (row + 0.5) * cell;
    cuts.length = 0;
    for (const { ring, way } of rings) for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if ((a.y <= y) !== (b.y <= y)) cuts.push([a.x + (y - a.y) / (b.y - a.y) * (b.x - a.x), (b.y > a.y ? 1 : -1) * way]);
    }
    if (cuts.length < 2) continue;
    cuts.sort((p, q) => p[0] - q[0]);
    let winding = 0;
    for (let i = 0; i + 1 < cuts.length; i++) {
      winding += cuts[i][1];
      if (winding === 0) continue;
      const from = Math.max(0, Math.ceil((cuts[i][0] - x0) / cell - 0.5)), to = Math.min(w - 1, Math.floor((cuts[i + 1][0] - x0) / cell - 0.5));
      for (let col = from; col <= to; col++) mask[row * w + col] = 1;
    }
  }
  return mask;
}

// the cells each anchor owns outright: those within two cells of it (of the nearest ink, if it is off it)
function seedCells(rests, mask, x0, y0, cell, w, h) {
  const centre = i => { const col = i % w; return { x: x0 + (col + 0.5) * cell, y: y0 + ((i - col) / w + 0.5) * cell }; };
  const spots = rests.map(rest => {
    let at = -1, least = Infinity;
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue;
      const c = centre(i), d = (c.x - rest.x) ** 2 + (c.y - rest.y) ** 2;
      if (d < least) { least = d; at = i; }
    }
    return at < 0 || least <= (SEED_CELLS * cell) ** 2 ? rest : centre(at);
  });
  const seed = new Int32Array(w * h).fill(-1), best = new Float64Array(w * h).fill(Infinity), reach = (SEED_CELLS * cell) ** 2;
  for (let i = 0; i < seed.length; i++) {
    if (!mask[i]) continue;
    const c = centre(i);
    for (let k = 0; k < spots.length; k++) {
      const d = (c.x - spots[k].x) ** 2 + (c.y - spots[k].y) ** 2;
      if (d > reach || d >= best[i]) continue;
      best[i] = d;
      seed[i] = k;
    }
  }
  return seed;
}

// how far each painted cell is from a seed, through the ink, and whose it is
function throughInk(mask, seed, cell, w, h) {
  const dist = new Float64Array(w * h).fill(Infinity), near = new Int32Array(w * h).fill(-1);
  for (let i = 0; i < dist.length; i++) if (seed[i] >= 0) { dist[i] = 0; near[i] = seed[i]; }
  const slant = Math.SQRT2 * cell;
  const take = (i, from, step) => {
    if (!mask[from] || dist[from] + step >= dist[i]) return false;
    dist[i] = dist[from] + step;
    near[i] = near[from];
    return true;
  };
  for (let sweep = 0; sweep < DIST_SWEEPS; sweep++) {
    let moved = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i] || seed[i] >= 0) continue;
      if (x > 0) moved = take(i, i - 1, cell) || moved;
      if (y > 0) moved = take(i, i - w, cell) || moved;
      if (x > 0 && y > 0) moved = take(i, i - w - 1, slant) || moved;
      if (x + 1 < w && y > 0) moved = take(i, i - w + 1, slant) || moved;
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!mask[i] || seed[i] >= 0) continue;
      if (x + 1 < w) moved = take(i, i + 1, cell) || moved;
      if (y + 1 < h) moved = take(i, i + w, cell) || moved;
      if (x + 1 < w && y + 1 < h) moved = take(i, i + w + 1, slant) || moved;
      if (x > 0 && y + 1 < h) moved = take(i, i + w - 1, slant) || moved;
    }
    if (!moved) break;
  }
  return { dist, near };
}

// relaxed until each cell's share is its neighbours' average, screened toward the nearest anchor
function relax(count, mask, seed, dist, near, cell, w, h) {
  const values = new Float32Array(w * h * count);
  for (let i = 0; i < seed.length; i++) if (seed[i] >= 0) values[i * count + seed[i]] = 1;
  const free = [];
  for (let i = 0; i < mask.length; i++) if (mask[i] && seed[i] < 0) free.push(i);
  const beside = new Int32Array(free.length * 4), screen = new Float64Array(free.length);
  for (let n = 0; n < free.length; n++) {
    const i = free[n], x = i % w, y = (i - x) / w;
    beside[n * 4] = x > 0 && mask[i - 1] ? (i - 1) * count : -1;
    beside[n * 4 + 1] = x + 1 < w && mask[i + 1] ? (i + 1) * count : -1;
    beside[n * 4 + 2] = y > 0 && mask[i - w] ? (i - w) * count : -1;
    beside[n * 4 + 3] = y + 1 < h && mask[i + w] ? (i + w) * count : -1;
    const d = dist[i];
    screen[n] = d > 0 && d < Infinity ? (cell / d) ** 2 : 0;
  }
  const over = 2 / (1 + Math.sin(Math.PI / Math.max(w, h)));
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    let moved = 0;
    for (let n = 0; n < free.length; n++) {
      const l = beside[n * 4], r = beside[n * 4 + 1], u = beside[n * 4 + 2], d = beside[n * 4 + 3];
      let sides = 0;
      if (l >= 0) sides++;
      if (r >= 0) sides++;
      if (u >= 0) sides++;
      if (d >= 0) sides++;
      if (sides === 0) continue;
      const at = free[n] * count, s = screen[n], owner = near[free[n]], inv = 1 / (sides + s);
      for (let k = 0; k < count; k++) {
        let sum = 0;
        if (l >= 0) sum += values[l + k];
        if (r >= 0) sum += values[r + k];
        if (u >= 0) sum += values[u + k];
        if (d >= 0) sum += values[d + k];
        const old = values[at + k], next = old + over * ((sum + (owner === k ? s : 0)) * inv - old), change = Math.abs(next - old);
        if (change > moved) moved = change;
        values[at + k] = next;
      }
    }
    if (moved < SETTLED) break;
  }
  return values;
}

// shares carried outward past the ink, so that a point just off a cell centre still reads them
function spreadOut(values, done, count, w, h) {
  const queue = [];
  for (let i = 0; i < done.length; i++) if (done[i]) queue.push(i);
  for (let n = 0; n < queue.length; n++) {
    const from = queue[n], x = from % w, y = (from - x) / w;
    const give = to => {
      if (done[to]) return;
      done[to] = 1;
      for (let k = 0; k < count; k++) values[to * count + k] = values[from * count + k];
      queue.push(to);
    };
    if (x > 0) give(from - 1);
    if (x + 1 < w) give(from + 1);
    if (y > 0) give(from - w);
    if (y + 1 < h) give(from + w);
  }
}

const ringArea = ring => {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += ring[j].x * ring[i].y - ring[i].x * ring[j].y;
  return sum / 2;
};

// → sample(p, out): each anchor's share of the drawing at p (the drawing's own frame)
export function diffusionField(content, rests) {
  const count = rests.length, rings = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const area of areasOf(content)) {
    // (a face wound the other way round is turned over, so that faces add up)
    let way;
    for (const loop of ringsOf(area)) {
      if (loop.length < 3) continue;
      const ring = loop.map(p => { const q = toGrid(p); return { x: q.x * UNIT, y: q.y * UNIT }; });
      way ??= ringArea(ring) < 0 ? -1 : 1;
      rings.push({ ring, way });
      for (const p of ring) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    }
  }
  let minX = 0, minY = 0, cell = CELL, w = 1, h = 1, values = new Float32Array(count);
  if (count && rings.length) {
    const wide = x1 - x0, high = y1 - y0;
    cell = Math.max(CELL, Math.max(wide, high) / CELLS_ACROSS);
    minX = x0 - cell; minY = y0 - cell;
    w = Math.ceil(wide / cell) + 3; h = Math.ceil(high / cell) + 3;
    const mask = inkMask(rings, minX, minY, cell, w, h), seed = seedCells(rests, mask, minX, minY, cell, w, h);
    const { dist, near } = throughInk(mask, seed, cell, w, h);
    values = relax(count, mask, seed, dist, near, cell, w, h);
    const done = new Uint8Array(w * h);
    for (let i = 0; i < done.length; i++) {
      if (!mask[i]) continue;
      let sum = 0;
      for (let k = 0; k < count; k++) sum += values[i * count + k];
      if (sum < NO_SHARE) continue;
      for (let k = 0; k < count; k++) values[i * count + k] /= sum;
      done[i] = 1;
    }
    spreadOut(values, done, count, w, h);
  }
  const step = 1 / cell, turn = 0 / cell, ox = (0 - minX) / cell - 0.5, oy = (0 - minY) / cell - 0.5;
  return (p, out) => {
    const gx = step * p.x - turn * p.y + ox, gy = turn * p.x + step * p.y + oy;
    const x = Math.min(w - 1, Math.max(0, Math.floor(gx))), y = Math.min(h - 1, Math.max(0, Math.floor(gy)));
    const xn = Math.min(w - 1, x + 1), yn = Math.min(h - 1, y + 1);
    const fx = Math.min(1, Math.max(0, gx - x)), fy = Math.min(1, Math.max(0, gy - y));
    const a = (y * w + x) * count, b = (y * w + xn) * count, c = (yn * w + x) * count, d = (yn * w + xn) * count;
    for (let k = 0; k < count; k++) {
      const top = values[a + k] + (values[b + k] - values[a + k]) * fx;
      out[k] = top + (values[c + k] + (values[d + k] - values[c + k]) * fx - top) * fy;
    }
  };
}

/* ---------- as rigid as possible: the triangles (constrained Delaunay, refined), on the integer grid ---------- */

const NONE = -1, SPAN = 2 ** 26;
const MAX_INTERIOR = 0.256, MAX_DRIFT = (1 / 500) / 100, MIN_EDGE = 1e-4, MIN_ANGLE = 20 * Math.PI / 180, MAX_ADDED = 2e4;
const edgeKey = (a, b) => (a < b ? a * SPAN + b : b * SPAN + a);
const halfKey = (a, b) => a * SPAN + b;

// which side of a→b is c (exact when the doubles cannot tell)
const orient = (ax, ay, bx, by, cx, cy) => {
  const l = (bx - ax) * (cy - ay), r = (cx - ax) * (by - ay), d = l - r;
  if (Math.abs(d) > 1e-14 * (Math.abs(l) + Math.abs(r))) return d;
  const e = BigInt(bx - ax) * BigInt(cy - ay) - BigInt(cx - ax) * BigInt(by - ay);
  return e > 0n ? 1 : e < 0n ? -1 : 0;
};
// is d inside the circle through a, b, c
const inCircle = (ax, ay, bx, by, cx, cy, dx, dy) => {
  const adx = ax - dx, ady = ay - dy, bdx = bx - dx, bdy = by - dy, cdx = cx - dx, cdy = cy - dy;
  const al = adx * adx + ady * ady, bl = bdx * bdx + bdy * bdy, cl = cdx * cdx + cdy * cdy;
  const u = bdx * cdy - cdx * bdy, v = cdx * ady - adx * cdy, w = adx * bdy - bdx * ady;
  const d = al * u + bl * v + cl * w;
  const size = al * (Math.abs(bdx * cdy) + Math.abs(cdx * bdy)) + bl * (Math.abs(cdx * ady) + Math.abs(adx * cdy)) + cl * (Math.abs(adx * bdy) + Math.abs(bdx * ady));
  if (Math.abs(d) > 1e-13 * size) return d;
  const A = BigInt(adx), B = BigInt(ady), C = BigInt(bdx), D = BigInt(bdy), E = BigInt(cdx), F = BigInt(cdy);
  const e = (A * A + B * B) * (C * F - E * D) + (C * C + D * D) * (E * B - A * F) + (E * E + F * F) * (A * D - C * B);
  return e > 0n ? 1 : e < 0n ? -1 : 0;
};
const hilbert = (x, y) => {
  let a = x, b = y, d = 0;
  for (let s = 32768; s > 0; s >>= 1) {
    const rx = +((a & s) > 0), ry = +((b & s) > 0);
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) { a = s - 1 - a; b = s - 1 - b; }
      const t = a; a = b; b = t;
    }
  }
  return d;
};

// a triangle soup with neighbours: tv[3t..] corners, tn[edge] the edge across (edge 3t+k faces corner k),
// way: directed edge → its half edge, con: edges that must stay, cut: an edge split by a point
const newMesh = () => ({ x: [], y: [], tv: [], tn: [], dead: [], way: new Map(), con: new Set(), cut: new Map(), at: [], mark: [], stamp: 0 });
const join = (m, h, a, b) => {
  m.way.set(halfKey(a, b), h);
  const o = m.way.get(halfKey(b, a));
  if (o !== undefined) { m.tn[h] = o; m.tn[o] = h; }
};
const addTri = (m, a, b, c) => {
  const h = m.tv.length, t = h / 3;
  m.tv.push(a, b, c);
  m.tn.push(NONE, NONE, NONE);
  m.dead.push(false);
  m.at[a] = t; m.at[b] = t; m.at[c] = t;
  join(m, h, b, c); join(m, h + 1, c, a); join(m, h + 2, a, b);
  return t;
};
const unjoin = (m, h, a, b) => {
  const key = halfKey(a, b);
  if (m.way.get(key) === h) m.way.delete(key);
  const o = m.tn[h];
  if (o !== NONE && m.tn[o] === h) m.tn[o] = NONE;
  m.tn[h] = NONE;
};
const killTri = (m, t) => {
  if (m.dead[t]) return;
  m.dead[t] = true;
  const h = t * 3, a = m.tv[h], b = m.tv[h + 1], c = m.tv[h + 2];
  unjoin(m, h, b, c); unjoin(m, h + 1, c, a); unjoin(m, h + 2, a, b);
};
const addVertex = (m, x, y) => { m.x.push(Math.round(x)); m.y.push(Math.round(y)); return m.x.length - 1; };
// the triangle holding (x, y), walking from `from`
const locate = (m, x, y, from) => {
  let t = m.dead[from] ? NONE : from;
  if (t === NONE) {
    for (let i = 0; i < m.dead.length; i++) if (!m.dead[i]) { t = i; break; }
    if (t === NONE) return NONE;
  }
  for (let n = 0; n < 1 << 20; n++) {
    let moved = false;
    for (let k = 0; k < 3; k++) {
      const a = m.tv[t * 3 + (k + 1) % 3], b = m.tv[t * 3 + (k + 2) % 3];
      if (orient(m.x[a], m.y[a], m.x[b], m.y[b], x, y) >= 0) continue;
      const o = m.tn[t * 3 + k];
      if (o === NONE) return NONE;
      t = Math.floor(o / 3);
      moved = true;
      break;
    }
    if (!moved) return t;
  }
  return NONE;
};
// Delaunay insertion of vertex v (Bowyer–Watson that stops at constrained edges)
const insert = (m, v, from) => {
  const x = m.x[v], y = m.y[v], first = locate(m, x, y, from);
  if (first === NONE) return NONE;
  for (let k = 0; k < 3; k++) {
    const q = m.tv[first * 3 + k];
    if (q !== v && m.x[q] === x && m.y[q] === y) return NONE;
    const a = m.tv[first * 3 + (k + 1) % 3], b = m.tv[first * 3 + (k + 2) % 3];
    if (m.con.has(edgeKey(a, b)) && orient(m.x[a], m.y[a], m.x[b], m.y[b], x, y) === 0) return NONE;
  }
  const stamp = ++m.stamp, hole = [first];
  m.mark[first] = stamp;
  for (let i = 0; i < hole.length; i++) {
    const t = hole[i];
    for (let k = 0; k < 3; k++) {
      const o = m.tn[t * 3 + k];
      if (o === NONE) continue;
      const a = m.tv[t * 3 + (k + 1) % 3], b = m.tv[t * 3 + (k + 2) % 3];
      if (m.con.has(edgeKey(a, b))) continue;
      const u = Math.floor(o / 3);
      if (m.mark[u] === stamp) continue;
      if (orient(m.x[a], m.y[a], m.x[b], m.y[b], x, y) !== 0) {
        const p = m.tv[u * 3], q = m.tv[u * 3 + 1], r = m.tv[u * 3 + 2];
        if (inCircle(m.x[p], m.y[p], m.x[q], m.y[q], m.x[r], m.y[r], x, y) <= 0) continue;
      }
      m.mark[u] = stamp;
      hole.push(u);
    }
  }
  const rim = [];
  for (const t of hole) for (let k = 0; k < 3; k++) {
    const o = m.tn[t * 3 + k];
    if (o !== NONE && m.mark[Math.floor(o / 3)] === stamp) continue;
    const a = m.tv[t * 3 + (k + 1) % 3], b = m.tv[t * 3 + (k + 2) % 3];
    if (orient(m.x[a], m.y[a], m.x[b], m.y[b], x, y) === 0 && (m.x[a] - x) * (m.x[b] - x) + (m.y[a] - y) * (m.y[b] - y) < 0) continue;
    rim.push(a, b);
  }
  for (const t of hole) killTri(m, t);
  let made;
  for (let i = 0; i < rim.length; i += 2) made = addTri(m, rim[i], rim[i + 1], v);
  return made;
};
const addPoint = (m, x, y, from) => {
  const v = addVertex(m, x, y);
  return insert(m, v, from) === NONE ? NONE : v;
};
const halfEdge = (m, a, b) => m.way.get(halfKey(a, b)) ?? m.way.get(halfKey(b, a)) ?? NONE;
// turn the diagonal of the two triangles at half edge h, if they make a convex quad
const flip = (m, h) => {
  const o = m.tn[h];
  if (o === NONE) return undefined;
  const t = Math.floor(h / 3), k = h % 3, u = Math.floor(o / 3);
  const p = m.tv[t * 3 + k], a = m.tv[t * 3 + (k + 1) % 3], b = m.tv[t * 3 + (k + 2) % 3], q = m.tv[u * 3 + o % 3];
  if (orient(m.x[p], m.y[p], m.x[a], m.y[a], m.x[q], m.y[q]) <= 0 || orient(m.x[q], m.y[q], m.x[b], m.y[b], m.x[p], m.y[p]) <= 0) return undefined;
  killTri(m, t);
  killTri(m, u);
  addTri(m, p, a, q);
  addTri(m, q, b, p);
  return { p, q };
};
const crosses = (m, a, b, c, d) => {
  if (a === c || a === d || b === c || b === d) return false;
  const e = orient(m.x[a], m.y[a], m.x[b], m.y[b], m.x[c], m.y[c]), f = orient(m.x[a], m.y[a], m.x[b], m.y[b], m.x[d], m.y[d]);
  const g = orient(m.x[c], m.y[c], m.x[d], m.y[d], m.x[a], m.y[a]), h = orient(m.x[c], m.y[c], m.x[d], m.y[d], m.x[b], m.y[b]);
  return (e > 0) !== (f > 0) && (g > 0) !== (h > 0) && e !== 0 && f !== 0 && g !== 0 && h !== 0;
};
const crossing = (m, a, b, c, d) => {
  const ux = m.x[b] - m.x[a], uy = m.y[b] - m.y[a], vx = m.x[d] - m.x[c], vy = m.y[d] - m.y[c];
  const t = ((m.x[c] - m.x[a]) * vy - (m.y[c] - m.y[a]) * vx) / (ux * vy - uy * vx);
  return { x: Math.round(m.x[a] + ux * t), y: Math.round(m.y[a] + uy * t) };
};
const cornerOf = (m, t, v) => (m.tv[t * 3] === v ? 0 : m.tv[t * 3 + 1] === v ? 1 : m.tv[t * 3 + 2] === v ? 2 : NONE);
// the triangles round a vertex
const around = (m, v) => {
  let start = m.at[v] ?? NONE;
  if (start === NONE || m.dead[start] || cornerOf(m, start, v) === NONE) {
    start = NONE;
    for (let t = 0; t < m.tv.length / 3 && start === NONE; t++) if (!m.dead[t] && cornerOf(m, t, v) !== NONE) start = t;
    if (start === NONE) return [];
  }
  const list = [start], seen = new Set([start]);
  for (const side of [1, 2]) {
    let t = start;
    for (let n = 0; n < 65536; n++) {
      const k = cornerOf(m, t, v);
      if (k === NONE) break;
      const o = m.tn[t * 3 + (k + side) % 3];
      if (o === NONE) break;
      t = Math.floor(o / 3);
      if (seen.has(t)) break;
      seen.add(t);
      list.push(t);
    }
  }
  return list;
};
// the edges the segment a–b crosses, or the vertex it runs through
const edgesAcross = (m, a, b) => {
  if (halfEdge(m, a, b) !== NONE) return { edges: [] };
  let h = NONE;
  for (const t of around(m, a)) {
    const k = cornerOf(m, t, a), p = m.tv[t * 3 + (k + 1) % 3], q = m.tv[t * 3 + (k + 2) % 3];
    for (const v of [p, q]) {
      if (v !== b && orient(m.x[a], m.y[a], m.x[b], m.y[b], m.x[v], m.y[v]) === 0
        && (m.x[a] - m.x[v]) * (m.x[b] - m.x[v]) + (m.y[a] - m.y[v]) * (m.y[b] - m.y[v]) < 0) return { vertex: v };
    }
    if (crosses(m, a, b, p, q)) { h = t * 3 + k; break; }
  }
  if (h === NONE) return undefined;
  const edges = [];
  for (let n = 0; n < 1 << 20; n++) {
    const t = Math.floor(h / 3), k = h % 3;
    edges.push([m.tv[t * 3 + (k + 1) % 3], m.tv[t * 3 + (k + 2) % 3]]);
    const o = m.tn[h];
    if (o === NONE) return undefined;
    const u = Math.floor(o / 3), far = m.tv[u * 3 + o % 3];
    if (far === b) return { edges };
    let next = NONE;
    for (let s = 1; s <= 2; s++) {
      const j = (o % 3 + s) % 3, p = m.tv[u * 3 + (j + 1) % 3], q = m.tv[u * 3 + (j + 2) % 3];
      if (crosses(m, a, b, p, q)) { next = u * 3 + j; break; }
    }
    if (next === NONE) return orient(m.x[a], m.y[a], m.x[b], m.y[b], m.x[far], m.y[far]) === 0 ? { vertex: far } : undefined;
    h = next;
  }
  return undefined;
};
// make a–b an edge that stays
const constrain = (m, a, b) => {
  if (a === b) return;
  const found = edgesAcross(m, a, b);
  if (found === undefined) return;
  if (found.vertex !== undefined) {
    m.cut.set(edgeKey(a, b), found.vertex);
    constrain(m, a, found.vertex);
    constrain(m, found.vertex, b);
    return;
  }
  const edges = found.edges;
  if (edges.length === 0) { m.con.add(edgeKey(a, b)); return; }
  for (const [c, d] of edges) {
    if (!m.con.has(edgeKey(c, d))) continue;
    const at = crossing(m, a, b, c, d);
    m.con.delete(edgeKey(c, d));
    const v = addPoint(m, at.x, at.y, Math.floor(halfEdge(m, c, d) / 3));
    if (v === NONE) { m.con.add(edgeKey(c, d)); return; }
    m.cut.set(edgeKey(c, d), v);
    constrain(m, c, v);
    constrain(m, v, d);
    m.cut.set(edgeKey(a, b), v);
    constrain(m, a, v);
    constrain(m, v, b);
    return;
  }
  const queue = edges.slice();
  for (let n = 0; queue.length > 0 && n < edges.length * 64 + 64; n++) {
    const [c, d] = queue.shift(), h = halfEdge(m, c, d);
    if (h === NONE) continue;
    const made = flip(m, h);
    if (!made) { queue.push([c, d]); continue; }
    if (crosses(m, a, b, made.p, made.q)) queue.push([made.p, made.q]);
  }
  if (halfEdge(m, a, b) !== NONE) m.con.add(edgeKey(a, b));
};
// the regions the constrained edges wall off
const cellsOf = m => {
  const cells = Array(m.tv.length / 3).fill(NONE);
  let count = 0;
  for (let t = 0; t < cells.length; t++) {
    if (m.dead[t] || cells[t] !== NONE) continue;
    const cell = count++, stack = [t];
    cells[t] = cell;
    while (stack.length > 0) {
      const s = stack.pop();
      for (let k = 0; k < 3; k++) {
        const o = m.tn[s * 3 + k];
        if (o === NONE) continue;
        const a = m.tv[s * 3 + (k + 1) % 3], b = m.tv[s * 3 + (k + 2) % 3];
        if (m.con.has(edgeKey(a, b))) continue;
        const u = Math.floor(o / 3);
        if (!m.dead[u] && cells[u] === NONE) { cells[u] = cell; stack.push(u); }
      }
    }
  }
  return { cells, count };
};
const middle = (m, t) => ({
  x: (m.x[m.tv[t * 3]] + m.x[m.tv[t * 3 + 1]] + m.x[m.tv[t * 3 + 2]]) / 3,
  y: (m.y[m.tv[t * 3]] + m.y[m.tv[t * 3 + 1]] + m.y[m.tv[t * 3 + 2]]) / 3,
});
const insideDiametral = (m, a, b, x, y) => (m.x[a] - x) * (m.x[b] - x) + (m.y[a] - y) * (m.y[b] - y) < 0;
const splitEdge = (m, a, b, minEdge) => {
  if (Math.hypot(m.x[b] - m.x[a], m.y[b] - m.y[a]) < 2 * minEdge) return NONE;
  const x = Math.round((m.x[a] + m.x[b]) / 2), y = Math.round((m.y[a] + m.y[b]) / 2);
  if ((x === m.x[a] && y === m.y[a]) || (x === m.x[b] && y === m.y[b])) return NONE;
  const h = halfEdge(m, a, b);
  if (h === NONE) return NONE;
  m.con.delete(edgeKey(a, b));
  const v = addPoint(m, x, y, Math.floor(h / 3));
  if (v === NONE) { m.con.add(edgeKey(a, b)); return NONE; }
  m.cut.set(edgeKey(a, b), v);
  constrain(m, a, v);
  constrain(m, v, b);
  return v;
};
const circumcentre = (m, t) => {
  const a = m.tv[t * 3], b = m.tv[t * 3 + 1], c = m.tv[t * 3 + 2], x = m.x[a], y = m.y[a];
  const ux = m.x[b] - x, uy = m.y[b] - y, vx = m.x[c] - x, vy = m.y[c] - y, d = 2 * (ux * vy - uy * vx);
  if (d === 0) return undefined;
  const u = ux * ux + uy * uy, v = vx * vx + vy * vy;
  return { x: x + (vy * u - uy * v) / d, y: y + (ux * v - vx * u) / d };
};
// too long an edge, or too thin a corner that is not the drawing's own
const bad = (m, t, o) => {
  const a = m.tv[t * 3], b = m.tv[t * 3 + 1], c = m.tv[t * 3 + 2];
  const ab = Math.hypot(m.x[b] - m.x[a], m.y[b] - m.y[a]), bc = Math.hypot(m.x[c] - m.x[b], m.y[c] - m.y[b]), ca = Math.hypot(m.x[a] - m.x[c], m.y[a] - m.y[c]);
  if (Math.max(ab, bc, ca) > o.maxEdge) return true;
  if (o.minAngle <= 0) return false;
  const area = Math.abs(orient(m.x[a], m.y[a], m.x[b], m.y[b], m.x[c], m.y[c]));
  if (area === 0) return false;
  const short = Math.min(ab, bc, ca);
  if (short < o.minEdge || short >= 2 * (ab * bc * ca / (2 * area)) * Math.sin(o.minAngle)) return false;
  const corner = short === ab ? c : short === bc ? a : b;
  const [p, q] = corner === a ? [b, c] : corner === b ? [c, a] : [a, b];
  return !(m.con.has(edgeKey(corner, p)) && m.con.has(edgeKey(corner, q)));
};
// Ruppert's refinement: split walls something sits too close to, then put points in bad triangles
const refine = (m, o, most) => {
  let added = 0;
  for (let pass = 0; pass < 64; pass++) {
    let moved = false;
    for (const key of [...m.con]) {
      const a = Math.floor(key / SPAN), b = key % SPAN, h = halfEdge(m, a, b);
      if (h === NONE) continue;
      // the corners facing the wall from both sides
      const near = m.tn[h] === NONE ? [m.tv[Math.floor(h / 3) * 3 + h % 3]]
        : [m.tv[Math.floor(h / 3) * 3 + h % 3], m.tv[Math.floor(m.tn[h] / 3) * 3 + m.tn[h] % 3]];
      if (near.some(v => insideDiametral(m, a, b, m.x[v], m.y[v])) && splitEdge(m, a, b, o.minEdge) !== NONE) {
        moved = true;
        if (++added >= most) return;
      }
    }
    if (!moved) break;
  }
  for (let pass = 0; pass < 64 && added < most; pass++) {
    let moved = false;
    for (let t = 0; t < m.tv.length / 3 && added < most; t++) {
      if (m.dead[t] || !bad(m, t, o)) continue;
      const c = circumcentre(m, t);
      if (!c) continue;
      const at = locate(m, Math.round(c.x), Math.round(c.y), t);
      let split = false;
      if (at !== NONE) for (let k = 0; k < 3; k++) {
        const a = m.tv[at * 3 + (k + 1) % 3], b = m.tv[at * 3 + (k + 2) % 3];
        if (m.con.has(edgeKey(a, b)) && insideDiametral(m, a, b, c.x, c.y) && splitEdge(m, a, b, o.minEdge) !== NONE) { split = true; added++; break; }
      }
      if (split) { moved = true; continue; }
      if (at !== NONE && addPoint(m, Math.round(c.x), Math.round(c.y), at) !== NONE) { moved = true; added++; }
    }
    if (!moved) break;
  }
};

// points (grid units), wall segments (index pairs), inside(x, y) → { x, y, triangles }
function triangulate(xs, ys, walls, inside, options, most) {
  const m = newMesh(), count = xs.length;
  if (count < 3) return { x: [], y: [], triangles: [] };
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < count; i++) { low = Math.min(low, xs[i], ys[i]); high = Math.max(high, xs[i], ys[i]); }
  const size = Math.max(high - low, 1);
  for (let i = 0; i < count; i++) addVertex(m, xs[i], ys[i]);
  const a = addVertex(m, low - 8 * size, low - 4 * size), b = addVertex(m, high + 8 * size, low - 4 * size), c = addVertex(m, (low + high) / 2, high + 8 * size);
  addTri(m, a, b, c);
  const seen = new Map(), same = Array(count), order = [];
  for (let i = 0; i < count; i++) {
    const key = `${m.x[i]},${m.y[i]}`, first = seen.get(key);
    if (first !== undefined) { same[i] = first; continue; }
    same[i] = i;
    seen.set(key, i);
    order.push(i);
  }
  const fit = 65535 / size, curve = new Map();
  for (const i of order) curve.set(i, hilbert(Math.round((m.x[i] - low) * fit), Math.round((m.y[i] - low) * fit)));
  order.sort((p, q) => curve.get(p) - curve.get(q));
  let last = 0;
  for (const i of order) if (insert(m, i, last) !== NONE) last = m.tv.length / 3 - 1;
  for (let i = 0; i + 1 < walls.length; i += 2) constrain(m, same[walls[i]], same[walls[i + 1]]);
  const outer = new Set([a, b, c]);
  for (let t = 0; t < m.tv.length / 3; t++) if (!m.dead[t]) for (let k = 0; k < 3; k++) if (outer.has(m.tv[t * 3 + k])) { killTri(m, t); break; }
  // keep the regions whose first triangle lies in the paint
  const regions = cellsOf(m), keep = Array(regions.count).fill(false), asked = Array(regions.count).fill(false);
  for (let t = 0; t < regions.cells.length; t++) {
    const region = regions.cells[t];
    if (m.dead[t] || asked[region]) continue;
    asked[region] = true;
    const p = middle(m, t);
    keep[region] = inside(p.x, p.y);
  }
  for (let t = 0; t < regions.cells.length; t++) if (!m.dead[t] && !keep[regions.cells[t]]) killTri(m, t);
  refine(m, options, most);
  const triangles = [];
  for (let t = 0; t < m.tv.length / 3; t++) if (!m.dead[t]) triangles.push(m.tv[t * 3], m.tv[t * 3 + 1], m.tv[t * 3 + 2]);
  return { x: m.x, y: m.y, triangles };
}

const segmentDistance = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};
// drop outline points that are within `drift` of the line without them (shared by every ring using them)
function thin(areas, xs, ys, drift) {
  const next = Array.from({ length: xs.length }, () => new Set());
  for (const rings of areas) for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (a !== b) { next[a].add(b); next[b].add(a); }
  }
  const point = i => ({ x: xs[i], y: ys[i] }), gone = new Map(), dropped = new Set();
  const key = (a, b) => (a < b ? a : b) * SPAN + (a < b ? b : a);
  for (let v = 0; v < xs.length; v++) {
    if (next[v].size !== 2) continue;
    const [a, b] = [...next[v]];
    if (a === b || next[a].has(b)) continue;
    const run = [v, ...gone.get(key(a, v)) ?? [], ...gone.get(key(v, b)) ?? []];
    if (run.some(i => segmentDistance(point(i), point(a), point(b)) > drift)) continue;
    dropped.add(v);
    next[v].clear();
    next[a].delete(v); next[a].add(b);
    next[b].delete(v); next[b].add(a);
    gone.delete(key(a, v));
    gone.delete(key(v, b));
    gone.set(key(a, b), run);
  }
  if (dropped.size !== 0) for (const rings of areas) for (let i = 0; i < rings.length; i++) rings[i] = rings[i].filter(v => !dropped.has(v));
}

const inRing = (x, y, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};

// all of a drawing's faces as one mesh → { points: Float32Array, triangles: Uint32Array }
export function drawingMesh(content) {
  const areas = areasOf(content);
  if (areas.length === 0) return undefined;
  const xs = [], ys = [], index = new Map();
  const vertex = (x, y) => {
    const key = `${x},${y}`;
    let i = index.get(key);
    if (i === undefined) { i = xs.length; index.set(key, i); xs.push(x); ys.push(y); }
    return i;
  };
  const indexed = areas.map(area => ringsOf(area).map(ring => {
    const run = [];
    for (const p of ring) {
      const q = toGrid(p), i = vertex(q.x, q.y);
      if (run.length === 0 || run[run.length - 1] !== i) run.push(i);
    }
    if (run.length > 1 && run[0] === run[run.length - 1]) run.pop();
    return run;
  }));
  thin(indexed, xs, ys, MAX_DRIFT / UNIT);
  const outlines = indexed.map(rings => rings.filter(r => r.length >= 3).map(r => r.map(i => ({ x: xs[i] * UNIT, y: ys[i] * UNIT }))));
  xs.length = 0; ys.length = 0; index.clear();
  const walls = [];
  const cut = outlines.map(rings => {
    const kept = [];
    for (const ring of rings) {
      const run = [];
      for (const p of subdivide([...ring, ring[0]], MAX_SEGMENT)) {
        const q = toGrid(p), i = vertex(q.x, q.y);
        if (run.length === 0 || run[run.length - 1] !== i) run.push(i);
      }
      if (run.length > 1 && run[0] === run[run.length - 1]) run.pop();
      if (run.length < 3) continue;
      kept.push(run);
      for (let i = 0; i < run.length; i++) walls.push(run[i], run[(i + 1) % run.length]);
    }
    return kept;
  });
  const bounds = outlines.map(rings => rings.flat().reduce((b, p) => (b
    ? [Math.min(b[0], p.x), Math.min(b[1], p.y), Math.max(b[2], p.x), Math.max(b[3], p.y)]
    : [p.x, p.y, p.x, p.y]), undefined));
  const painted = (x, y) => cut.some((_, n) => {
    const b = bounds[n];
    if (!b || x < b[0] || x > b[2] || y < b[1] || y > b[3]) return false;
    let inside = false;
    for (const ring of outlines[n]) if (inRing(x, y, ring)) inside = !inside;
    return inside;
  });
  const made = triangulate(xs, ys, walls, (x, y) => painted(x * UNIT, y * UNIT),
    { minAngle: MIN_ANGLE, maxEdge: MAX_INTERIOR / UNIT, minEdge: MIN_EDGE / UNIT }, MAX_ADDED);
  const points = new Float32Array(made.x.length * 2);
  for (let i = 0; i < made.x.length; i++) { points[i * 2] = made.x[i] * UNIT; points[i * 2 + 1] = made.y[i] * UNIT; }
  return { points, triangles: Uint32Array.from(made.triangles) };
}

/* ---------- as rigid as possible: the solve (local rotations, then one sparse linear system) ---------- */

const PIN = 1e4, FLOAT = 1e-8, STILL = 1e-5, WORK = 24e3, MOST_ROUNDS = 64, RHO = 0.9, PLAIN_ROUNDS = 2, FLAT = 1e-12, COPIES = 32;

// reverse Cuthill–McKee order, to keep the factor small
function ordering({ n, at, column }) {
  const degree = new Uint32Array(n);
  for (let i = 0; i < n; i++) degree[i] = at[i + 1] - at[i];
  const order = new Uint32Array(n), seen = new Uint8Array(n), next = [];
  let size = 0;
  for (let i = 0; i < n; i++) {
    if (seen[i]) continue;
    let start = i;
    for (let j = i; j < n; j++) if (!seen[j] && degree[j] < degree[start]) start = j;
    seen[start] = 1;
    order[size++] = start;
    for (let head = size - 1; head < size; head++) {
      const v = order[head];
      next.length = 0;
      for (let k = at[v]; k < at[v + 1]; k++) {
        const u = column[k];
        if (u === v || seen[u]) continue;
        seen[u] = 1;
        next.push(u);
      }
      next.sort((a, b) => degree[a] - degree[b]);
      for (const u of next) order[size++] = u;
    }
  }
  const reversed = new Uint32Array(n);
  for (let i = 0; i < n; i++) reversed[i] = order[n - 1 - i];
  return reversed;
}

// sparse Cholesky of a symmetric matrix given by rows: factor(values) once, solve(rhs, out) often
function cholesky(pattern) {
  const { n, at, column } = pattern, perm = ordering(pattern), inverse = new Uint32Array(n);
  for (let i = 0; i < n; i++) inverse[perm[i]] = i;
  const upperAt = new Uint32Array(n + 1);
  for (let j = 0; j < n; j++) {
    const v = perm[j];
    let count = 0;
    for (let k = at[v]; k < at[v + 1]; k++) if (inverse[column[k]] <= j) count += 1;
    upperAt[j + 1] = count;
  }
  for (let j = 0; j < n; j++) upperAt[j + 1] += upperAt[j];
  const rows = new Uint32Array(upperAt[n]), source = new Uint32Array(upperAt[n]);
  for (let j = 0; j < n; j++) {
    const v = perm[j], list = [];
    for (let k = at[v]; k < at[v + 1]; k++) {
      const row = inverse[column[k]];
      if (row <= j) list.push({ row, from: k });
    }
    list.sort((a, b) => a.row - b.row);
    for (let k = 0; k < list.length; k++) { rows[upperAt[j] + k] = list[k].row; source[upperAt[j] + k] = list[k].from; }
  }
  // the elimination tree
  const upper = new Float64Array(upperAt[n]), parent = new Int32Array(n).fill(-1), ancestor = new Int32Array(n).fill(-1);
  for (let j = 0; j < n; j++) for (let k = upperAt[j]; k < upperAt[j + 1]; k++) {
    let v = rows[k];
    while (v !== -1 && v < j) {
      const up = ancestor[v];
      ancestor[v] = j;
      if (up === -1) parent[v] = j;
      v = up;
    }
  }
  const stack = new Int32Array(n), marked = new Int32Array(n).fill(-1);
  const reach = j => {
    let top = n;
    marked[j] = j;
    for (let k = upperAt[j]; k < upperAt[j + 1]; k++) {
      let v = rows[k];
      if (v > j) continue;
      let len = 0;
      while (marked[v] !== j) { stack[len++] = v; marked[v] = j; v = parent[v]; }
      while (len > 0) stack[--top] = stack[--len];
    }
    return top;
  };
  const lowerAt = new Uint32Array(n + 1);
  for (let j = 0; j < n; j++) lowerAt[j + 1] = 1;
  for (let j = 0; j < n; j++) for (let k = reach(j); k < n; k++) lowerAt[stack[k] + 1] += 1;
  for (let j = 0; j < n; j++) lowerAt[j + 1] += lowerAt[j];
  const row = new Uint32Array(lowerAt[n]), value = new Float64Array(lowerAt[n]), end = new Uint32Array(n), work = new Float64Array(n);
  marked.fill(-1);
  const factor = values => {
    for (let k = 0; k < upper.length; k++) upper[k] = values[source[k]];
    marked.fill(-1);
    value.fill(0);
    for (let j = 0; j < n; j++) {
      end[j] = lowerAt[j];
      const top = reach(j);
      work[j] = 0;
      for (let k = upperAt[j]; k < upperAt[j + 1]; k++) if (rows[k] <= j) work[rows[k]] = upper[k];
      let diagonal = work[j];
      work[j] = 0;
      for (let k = top; k < n; k++) {
        const c = stack[k], l = work[c] / value[lowerAt[c]];
        work[c] = 0;
        for (let q = lowerAt[c] + 1; q < end[c]; q++) work[row[q]] -= value[q] * l;
        diagonal -= l * l;
        const q = end[c]++;
        row[q] = j;
        value[q] = l;
      }
      if (diagonal <= 0) return false;
      const q = end[j]++;
      row[q] = j;
      value[q] = Math.sqrt(diagonal);
    }
    return true;
  };
  let wide = 0, x = new Float64Array();
  const solve = (rhs, out) => {
    const m = rhs.length / n;
    if (m !== wide) { wide = m; x = new Float64Array(n * m); }
    if (m === 2) { solveTwo(rhs, out, x); return; }
    for (let j = 0; j < n; j++) for (let c = 0; c < m; c++) x[j * m + c] = rhs[perm[j] * m + c];
    for (let j = 0; j < n; j++) {
      const base = j * m, d = value[lowerAt[j]];
      for (let c = 0; c < m; c++) x[base + c] /= d;
      for (let q = lowerAt[j] + 1; q < lowerAt[j + 1]; q++) {
        const to = row[q] * m, v = value[q];
        for (let c = 0; c < m; c++) x[to + c] -= v * x[base + c];
      }
    }
    for (let j = n - 1; j >= 0; j--) {
      const base = j * m;
      for (let q = lowerAt[j] + 1; q < lowerAt[j + 1]; q++) {
        const from = row[q] * m, v = value[q];
        for (let c = 0; c < m; c++) x[base + c] -= v * x[from + c];
      }
      const d = value[lowerAt[j]];
      for (let c = 0; c < m; c++) x[base + c] /= d;
    }
    for (let j = 0; j < n; j++) for (let c = 0; c < m; c++) out[perm[j] * m + c] = x[j * m + c];
  };
  // the same, with x and y written out (the only case the bending asks for): the same sums in the same order
  const solveTwo = (rhs, out, x) => {
    for (let j = 0; j < n; j++) { const p = perm[j] * 2; x[j * 2] = rhs[p]; x[j * 2 + 1] = rhs[p + 1]; }
    for (let j = 0; j < n; j++) {
      const base = j * 2, first = lowerAt[j], end = lowerAt[j + 1], d = value[first];
      const a = x[base] / d, b = x[base + 1] / d;
      x[base] = a; x[base + 1] = b;
      for (let q = first + 1; q < end; q++) {
        const to = row[q] * 2, v = value[q];
        x[to] -= v * a; x[to + 1] -= v * b;
      }
    }
    for (let j = n - 1; j >= 0; j--) {
      const base = j * 2, first = lowerAt[j], end = lowerAt[j + 1], d = value[first];
      let a = x[base], b = x[base + 1];
      for (let q = first + 1; q < end; q++) {
        const from = row[q] * 2, v = value[q];
        a -= v * x[from]; b -= v * x[from + 1];
      }
      x[base] = a / d; x[base + 1] = b / d;
    }
    for (let j = 0; j < n; j++) { const p = perm[j] * 2; out[p] = x[j * 2]; out[p + 1] = x[j * 2 + 1]; }
  };
  return { factor, solve };
}

// which triangle each point falls in, found fast
function bucket(points, triangles) {
  const count = triangles.length / 3;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < triangles.length; i++) {
    const x = points[triangles[i] * 2], y = points[triangles[i] * 2 + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (count === 0) { minX = 0; minY = 0; maxX = 0; maxY = 0; }
  const across = Math.min(128, Math.max(1, Math.round(Math.sqrt(count)))), span = Math.max(maxX - minX, maxY - minY), cell = span > 0 ? span / across : 1;
  const w = Math.max(1, Math.ceil((maxX - minX) / cell) || 1), h = Math.max(1, Math.ceil((maxY - minY) / cell) || 1), at = new Uint32Array(w * h + 1);
  const range = t => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const v = triangles[t * 3 + k], x = points[v * 2], y = points[v * 2 + 1];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const col = x => Math.max(0, Math.min(w - 1, Math.floor((x - minX) / cell))), line = y => Math.max(0, Math.min(h - 1, Math.floor((y - minY) / cell)));
    return [col(x0), line(y0), col(x1), line(y1)];
  };
  for (let t = 0; t < count; t++) {
    const [a, b, c, d] = range(t);
    for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) at[y * w + x + 1] += 1;
  }
  for (let i = 0; i < w * h; i++) at[i + 1] += at[i];
  const of = new Uint32Array(at[w * h]), filled = new Uint32Array(w * h);
  for (let t = 0; t < count; t++) {
    const [a, b, c, d] = range(t);
    for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) { const i = y * w + x; of[at[i] + filled[i]] = t; filled[i] += 1; }
  }
  return { minX, minY, cell, w, h, at, of };
}

// the triangle a point is in (or the nearest to being), and its barycentric coordinates
function spotOf(mesh, x, y) {
  const { grid, points, triangles } = mesh, count = triangles.length / 3;
  if (count === 0) return undefined;
  let best, least = Infinity;
  const tryTriangle = t => {
    const i = triangles[t * 3], j = triangles[t * 3 + 1], k = triangles[t * 3 + 2];
    const ax = points[i * 2], ay = points[i * 2 + 1], bx = points[j * 2], by = points[j * 2 + 1], cx = points[k * 2], cy = points[k * 2 + 1];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < FLAT) return false;
    const b = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area, c = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area, a = 1 - b - c;
    const off = -Math.min(0, Math.min(a, Math.min(b, c)));
    if (off < least) { least = off; best = { t, a, b, c }; }
    return off === 0;
  };
  const col = Math.floor((x - grid.minX) / grid.cell), line = Math.floor((y - grid.minY) / grid.cell);
  for (let ring = 0; ring <= 2; ring++) {
    for (let j = line - ring; j <= line + ring; j++) for (let i = col - ring; i <= col + ring; i++) {
      if ((ring > 0 && Math.abs(i - col) !== ring && Math.abs(j - line) !== ring) || i < 0 || j < 0 || i >= grid.w || j >= grid.h) continue;
      const at = j * grid.w + i;
      for (let n = grid.at[at]; n < grid.at[at + 1]; n++) if (tryTriangle(grid.of[n])) return best;
    }
    if (best && least === 0) return best;
  }
  if (best) return best;
  for (let t = 0; t < count; t++) tryTriangle(t);
  return best;
}

const addAt = (at, column, values, row, col, v) => {
  let lo = at[row], hi = at[row + 1] - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (column[mid] === col) { values[mid] += v; return; }
    if (column[mid] < col) lo = mid + 1; else hi = mid - 1;
  }
};

// everything about a mesh that the anchors do not change: rest edges, cotangent weights, the Laplacian
function prepare({ points, triangles }) {
  const n = points.length / 2, count = triangles.length / 3, inverse = new Float32Array(count * 4), cot = new Float32Array(count * 3);
  for (let t = 0; t < count; t++) {
    const i = triangles[t * 3], j = triangles[t * 3 + 1], k = triangles[t * 3 + 2];
    const ax = points[i * 2], ay = points[i * 2 + 1], bx = points[j * 2], by = points[j * 2 + 1], cx = points[k * 2], cy = points[k * 2 + 1];
    const ux = bx - ax, uy = by - ay, vx = cx - ax, vy = cy - ay, area = ux * vy - uy * vx;
    if (Math.abs(area) < FLAT) continue;
    inverse[t * 4] = vy / area; inverse[t * 4 + 1] = -uy / area; inverse[t * 4 + 2] = -vx / area; inverse[t * 4 + 3] = ux / area;
    const size = Math.abs(area), px = cx - bx, py = cy - by, qx = ax - cx, qy = ay - cy, rx = bx - ax, ry = by - ay;
    cot[t * 3] = (-rx * qx - ry * qy) / size / 2;
    cot[t * 3 + 1] = (-px * rx - py * ry) / size / 2;
    cot[t * 3 + 2] = (-qx * px - qy * py) / size / 2;
  }
  const start = new Uint32Array(n + 1);
  for (let i = 0; i < n; i++) start[i + 1] = 1;
  for (let t = 0; t < count; t++) for (let k = 0; k < 3; k++) start[triangles[t * 3 + k] + 1] += 3;
  for (let i = 0; i < n; i++) start[i + 1] += start[i];
  const all = new Uint32Array(start[n]), used = new Uint32Array(n);
  for (let i = 0; i < n; i++) { all[start[i]] = i; used[i] = 1; }
  for (let t = 0; t < count; t++) for (let k = 0; k < 3; k++) {
    const v = triangles[t * 3 + k];
    for (let j = 0; j < 3; j++) { all[start[v] + used[v]] = triangles[t * 3 + j]; used[v] += 1; }
  }
  const rowAt = new Uint32Array(n + 1), list = [];
  for (let i = 0; i < n; i++) {
    rowAt[i] = list.length;
    let last = -1;
    for (const v of Array.from(all.subarray(start[i], start[i + 1])).sort((a, b) => a - b)) if (v !== last) { list.push(v); last = v; }
  }
  rowAt[n] = list.length;
  const column = Uint32Array.from(list), base = new Float64Array(column.length);
  for (let t = 0; t < count; t++) for (let k = 0; k < 3; k++) {
    const i = triangles[t * 3 + (k + 1) % 3], j = triangles[t * 3 + (k + 2) % 3], w = cot[t * 3 + k];
    addAt(rowAt, column, base, i, j, -w); addAt(rowAt, column, base, j, i, -w); addAt(rowAt, column, base, i, i, w); addAt(rowAt, column, base, j, j, w);
  }
  return {
    n, points, triangles, inverse, cot, rowAt, column, base,
    factorisation: cholesky({ n, at: rowAt, column }), grid: bucket(points, triangles),
    factorKey: '', b: new Float64Array(n * 2), before: new Float64Array(n * 2), copies: new Map(), found: new WeakMap(),
  };
}

// the system's matrix with the anchors pinned (softly, but hard) at their spots
function pinned(mesh, spots) {
  const { n, rowAt, column, triangles } = mesh, values = Float64Array.from(mesh.base);
  let sum = 0;
  for (let i = 0; i < n; i++) for (let k = rowAt[i]; k < rowAt[i + 1]; k++) if (column[k] === i) sum += values[k];
  const mean = n > 0 ? Math.max(sum / n, FLAT) : 1, pin = PIN * mean, float = FLOAT * mean;
  for (let i = 0; i < n; i++) addAt(rowAt, column, values, i, i, float);
  for (const spot of spots) {
    const v = [triangles[spot.t * 3], triangles[spot.t * 3 + 1], triangles[spot.t * 3 + 2]], w = [spot.a, spot.b, spot.c];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) addAt(rowAt, column, values, v[i], v[j], pin * w[i] * w[j]);
  }
  return { values, pin, float };
}

// one round: each triangle's best turn from where the points are, then the points for those turns
function solveRound(mesh, pin, float, spots, targets, now) {
  const { triangles, inverse, cot, points, b: rhs } = mesh;
  rhs.fill(0);
  const count = triangles.length / 3;
  for (let t = 0; t < count; t++) {
    const i = triangles[t * 3], j = triangles[t * 3 + 1], k = triangles[t * 3 + 2];
    const m0 = inverse[t * 4], m1 = inverse[t * 4 + 1], m2 = inverse[t * 4 + 2], m3 = inverse[t * 4 + 3];
    if (m0 === 0 && m1 === 0 && m2 === 0 && m3 === 0) continue;
    const ux = now[j * 2] - now[i * 2], uy = now[j * 2 + 1] - now[i * 2 + 1], vx = now[k * 2] - now[i * 2], vy = now[k * 2 + 1] - now[i * 2 + 1];
    const a = ux * m0 + vx * m1, c = ux * m2 + vx * m3, d = uy * m0 + vy * m1;
    let cos = a + (uy * m2 + vy * m3), sin = d - c;
    const len = Math.sqrt(cos * cos + sin * sin);
    if (len < FLAT) { cos = 1; sin = 0; } else { cos /= len; sin /= len; }
    for (let e = 0; e < 3; e++) {
      const p = triangles[t * 3 + (e + 1) % 3], q = triangles[t * 3 + (e + 2) % 3], w = cot[t * 3 + e];
      const dx = points[p * 2] - points[q * 2], dy = points[p * 2 + 1] - points[q * 2 + 1];
      const x = w * (cos * dx - sin * dy), y = w * (sin * dx + cos * dy);
      rhs[p * 2] += x; rhs[p * 2 + 1] += y; rhs[q * 2] -= x; rhs[q * 2 + 1] -= y;
    }
  }
  for (let n = 0; n < spots.length; n++) {
    const spot = spots[n], target = targets[n];
    const v = [triangles[spot.t * 3], triangles[spot.t * 3 + 1], triangles[spot.t * 3 + 2]], w = [spot.a, spot.b, spot.c];
    for (let e = 0; e < 3; e++) { rhs[v[e] * 2] += pin * w[e] * target.x; rhs[v[e] * 2 + 1] += pin * w[e] * target.y; }
  }
  for (let i = 0; i < mesh.n * 2; i++) rhs[i] += float * points[i];
  mesh.factorisation.solve(rhs, now);
}

const prepared = new WeakMap();
// → { map(p), solve(), settled } : as many rounds as one frame affords, from where part `id` was last frame
export function arapMap(made, handles, id) {
  if (!made || handles.length === 0 || made.triangles.length === 0) return undefined;
  let mesh = prepared.get(made);
  if (!mesh) { mesh = prepare(made); prepared.set(made, mesh); }
  if (mesh.n === 0) return undefined;
  let copy = mesh.copies.get(id);
  mesh.copies.delete(id);
  copy ||= { posed: Float64Array.from(mesh.points), key: '', spots: [], of: [], pin: 0, float: 0, prev: new Float64Array(mesh.n * 2), steps: 0, omega: 1, pose: '' };
  mesh.copies.set(id, copy);
  while (mesh.copies.size > COPIES) mesh.copies.delete(mesh.copies.keys().next().value);
  const rests = handles.map(h => `${h.rest.x},${h.rest.y}`).join(';');
  if (copy.key !== rests) {
    const spots = [], of = [];
    for (let i = 0; i < handles.length; i++) {
      const spot = spotOf(mesh, handles[i].rest.x, handles[i].rest.y);
      if (spot) { spots.push(spot); of.push(i); }
    }
    if (spots.length === 0) return undefined;
    const { pin, float } = pinned(mesh, spots);
    Object.assign(copy, { key: rests, spots, of, pin, float });
    mesh.factorKey = '';
  }
  const now = copy.posed, targets = copy.of.map(i => handles[i].pos);
  let solved = false, broken = false, settled = false;
  const solve = () => {
    if (solved) return;
    solved = true;
    if (mesh.factorKey !== copy.key) {
      if (!mesh.factorisation.factor(pinned(mesh, copy.spots).values)) { mesh.factorKey = ''; broken = true; settled = true; return; }
      mesh.factorKey = copy.key;
    }
    const rounds = Math.max(1, Math.min(MOST_ROUNDS, Math.round(WORK / mesh.n)));
    const pose = targets.map(p => `${p.x},${p.y}`).join(';');
    if (copy.pose !== pose) { copy.pose = pose; copy.steps = 0; copy.omega = 1; }
    for (let r = 0; r < rounds; r++) {
      mesh.before.set(now);
      solveRound(mesh, copy.pin, copy.float, copy.spots, targets, now);
      // Chebyshev over-relaxation after the first rounds
      const step = copy.steps++;
      if (step === PLAIN_ROUNDS) copy.omega = 2 / (2 - RHO * RHO);
      else if (step > PLAIN_ROUNDS) copy.omega = 4 / (4 - RHO * RHO * copy.omega);
      if (step > PLAIN_ROUNDS) {
        const prev = copy.prev, omega = copy.omega;
        for (let i = 0; i < now.length; i++) now[i] = omega * (now[i] - prev[i]) + prev[i];
      }
      copy.prev.set(mesh.before);
      let most = 0;
      for (let i = 0; i < now.length; i++) { const d = Math.abs(now[i] - mesh.before[i]); if (d > most) most = d; }
      if (most < STILL) { settled = true; break; }
    }
  };
  const map = p => {
    solve();
    if (broken) return p;
    let spot = mesh.found.get(p); // (the same point object comes back every frame: js/body-deform.js keeps the cut outlines)
    if (spot === undefined) mesh.found.set(p, spot = spotOf(mesh, p.x, p.y) || null);
    if (!spot) return p;
    const i = mesh.triangles[spot.t * 3], j = mesh.triangles[spot.t * 3 + 1], k = mesh.triangles[spot.t * 3 + 2];
    return { x: spot.a * now[i * 2] + spot.b * now[j * 2] + spot.c * now[k * 2], y: spot.a * now[i * 2 + 1] + spot.b * now[j * 2 + 1] + spot.c * now[k * 2 + 1] };
  };
  return { map, solve, get settled() { return settled; } };
}

/* ---------- a drawing's bending ---------- */

// what a drawing needs only once: its mesh, its weight fields (by where the anchors rest)
const drawings = new WeakMap();
const keptFor = content => {
  let kept = drawings.get(content);
  if (!kept || kept.layers !== content.layers) { kept = { layers: content.layers, fields: new Map(), mesh: undefined, cut: undefined }; drawings.set(content, kept); }
  return kept;
};

// → { map(p), solve(), settled } in the drawing's own frame
export function deformMap(content, handles, weights = DEFAULT_WEIGHTS, id = '') {
  const kept = keptFor(content);
  if (weights === 'arap') {
    if (kept.mesh === undefined) kept.mesh = drawingMesh(content) ?? null;
    const arap = arapMap(kept.mesh, handles, id);
    if (arap) return arap;
  }
  let sample;
  if (weights === 'diffusion' && handles.length) {
    const key = handles.map(h => `${h.rest.x},${h.rest.y}`).join(';');
    sample = kept.fields.get(key);
    if (!sample) {
      if (kept.fields.size >= 8) kept.fields.clear();
      sample = diffusionField(content, handles.map(h => h.rest));
      kept.fields.set(key, sample);
    }
  }
  return { map: p => movePoint(p, handles, sample), solve: () => {}, settled: true };
}

// The bending parts of one running scene. stateOf(scene) → the scene as his solver state (asked only when an
// anchor is held by something with no transform of its own: a pin or a link), assetOf(ref) → the asset.
// keep: a part whose anchors have not moved keeps its outlines (as rigid as possible: once a frame's rounds
// have settled; his goes on polishing it by hundredths of a millimetre; keep: false does the same, for tests)
export function createDeformer({ stateOf, assetOf, keep = true }) {
  let parts = new Map();
  // → undefined (the part does not bend), { rigid, move } (moved as a whole, in the world; null: not at all) or
  //   { faces: [{ rings, color }] in the part's own frame, version } (version changes when they do)
  function bend(scene, id, weights = DEFAULT_WEIGHTS, state) {
    const c = scene.entities[id]?.components;
    if (!c?.deformable || !c.drawing) return undefined;
    const content = assetOf(c.drawing.asset)?.content;
    if (!content) return undefined;
    let made = state;
    const resolve = (holder, end) => holderPlace(scene, () => (made ||= stateOf(scene)), holder, end);
    const anchors = (c.deformable.anchors || []).map(a => ({ ...a, rest: a.rest || { x: 0, y: 0 }, target: a.target || { x: 0, y: 0 } }));
    const along = c.deformable.stretch === 'along' && anchors.length === 2;
    const plan = anchorPlan(anchors, poseOf(c.transform), resolve, along);
    // (at rest it is the drawing itself)
    if (along && plan.handles.every(h => Math.hypot(h.pos.x - h.rest.x, h.pos.y - h.rest.y) < RIGID_SLACK)) return { rigid: null, move: p => p };
    if (plan.rigid) {
      const rigid = isIdentity(plan.rigid) ? null : plan.rigid;
      return { rigid, move: rigid ? p => applySimilarity(rigid, p) : p => p };
    }
    let key = along ? 'along' : String(weights);
    for (const h of plan.handles) key += `;${h.rest.x},${h.rest.y},${h.pos.x},${h.pos.y}`;
    const old = parts.get(id);
    if (keep && old && old.content === content && old.layers === content.layers && old.key === key && old.settled) return old;
    const long = along && alongFaces(content, plan.handles);
    if (long) {
      const next = { faces: long, key, content, layers: content.layers, settled: true, version: (old?.version || 0) + 1 };
      parts.set(id, next);
      return next;
    }
    const warp = deformMap(content, plan.handles, weights, id);
    // (the cut outlines are the same every frame: kept with the drawing; a warp never writes into them)
    const cut = keptFor(content).cut ||= facesOf(content).map(f => ({ rings: cutArea(f.area), color: f.color || [0, 0, 0, 1] }));
    const faces = cut.map(f => ({ rings: movedRings(f.rings, warp.map), color: f.color }));
    const next = { faces, key, content, layers: content.layers, settled: warp.settled, version: (old?.version || 0) + 1 };
    parts.set(id, next);
    return next;
  }
  return { bend, clear() { parts = new Map(); } };
}
