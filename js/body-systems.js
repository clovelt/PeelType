// body-systems.js — everything the "draw" engine does each tick except physics
// (used with its author's permission), rewritten readably and kept identical to his behaviour, one-tick lags
// included. Pure functions on a version-46 scene ({ entities: { id: { id, components } } }, already
// loaded: defaults filled, instances unfolded). No DOM, no Node.
//
// Order of one tick (his sort of the before/after declarations):
//   forceSource → forceOnPress → inputMappingStart* → inputMapping → onPress → instantiator →
//   followsMouse → followStart* → draggable → copyPosition → lerpToTarget → soundPlayer →
//   [physics] → collisionSound → sensor → sensorStart* → restart → follow → spawns → restart
//   (* only on the first tick of a run)
//
// The host gives createSystems:
//   physics.step(scene, settings, dt, { pointers: [{ id, pos, pressed }], starting }) →
//       { impacts: [{ a, b, speed }], overlaps: [{ sensor }] } (body-physics.js fits). It pulls what
//       draggable.hands hold, pushes avoidsPointer bodies and must clear the `force` accumulators.
//       Resetting its own state on a new run is the host's job.
//   audio?     { play(assetId, { volume, rate, loop }) → handle, stop(handle), playing?(handle),
//                set?(handle, { volume, rate }) }   volume is linear gain, rate a playback factor
//   assets?(id) → asset           drawings, for pressing on ink
//   scenes?(id) → scene           the scenes an instantiator copies
//   inkAt?(scene, id, point)      replaces the built-in ink test (which ignores bent drawings)
//   propKind?(component, prop) → [kind, unit?]   for components that are not his own
//   newId?() → string, onSpawn?(entities), onRestart?()
// and each tick: the scene, its settings, input = { pointers: [{ id, x, y, down }], mouse? } in scene
// coordinates (make them with pointerToScene from the viewport as it is BEFORE the tick). Keep one
// entry per pointer in the order it first appeared (a lifted mouse stays, a lifted finger goes):
// followsMouse follows the first. `mouse` is used only while there is no pointer at all.

const TICK = 1 / 60;
const RAD = Math.PI / 180;

/* ---------- reading and writing the scene ---------- */

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const point = (v, d = { x: 0, y: 0 }) => (typeof v === 'object' && v && typeof v.x === 'number' && typeof v.y === 'number' ? v : d);
const isColor = v => Array.isArray(v) && v.length === 4 && v.every(c => Number.isFinite(c));
const WHITE = [1, 1, 1, 1];
const color = v => (isColor(v) ? v : WHITE);
const ref = v => (typeof v === 'string' && v !== '' ? v : undefined);
const comp = (scene, id, name) => scene.entities[id]?.components[name];

const readPath = (data, path) => {
  if (!path.includes('.')) return data[path];
  let node = data;
  for (const key of path.split('.')) {
    if (typeof node !== 'object' || !node) return undefined;
    node = node[key];
  }
  return node;
};
// (a path is split once: the same few are written every tick)
const split = new Map();
const keysOf = path => {
  let keys = split.get(path);
  if (!keys) { if (split.size > 4000) split.clear(); split.set(path, keys = path.split('.')); }
  return keys;
};
const writePath = (data, path, value) => {
  const keys = keysOf(path), last = keys.length - 1;
  let node = data;
  for (let i = 0; i < last; i++) {
    const key = keys[i];
    if (typeof node[key] !== 'object' || !node[key]) node[key] = /^\d+$/.test(keys[i + 1]) ? [] : {};
    node = node[key];
  }
  node[keys[last]] = value;
};
// his writes are checked against the prop's kind; a number that is not finite is not written
const valid = v => {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(valid);
  return !v || typeof v !== 'object' || Object.values(v).every(valid);
};
const write = (scene, id, name, path, value) => {
  const data = comp(scene, id, name);
  if (data && valid(value)) writePath(data, path, value);
};

/* ---------- screen ↔ scene ---------- */

// the frame on a canvas: { scale: px per metre, x, y: where the scene origin lands }
const screenFrame = (viewport, width, height) => {
  const rect = viewport?.rect ?? viewport;
  if (!rect) return { scale: 500, x: width / 2, y: height / 2 };
  const center = { x: rect.center?.x ?? 0, y: rect.center?.y ?? 0 };
  const w = Math.max(rect.size?.x ?? 1, 0.01), h = Math.max(rect.size?.y ?? 1, 0.01);
  const sx = width / w, sy = height / h, mode = viewport.mode;
  const scale = mode === 'width' ? sx : mode === 'height' ? sy : mode === 'fill' ? Math.max(sx, sy) : Math.min(sx, sy);
  return { scale, x: width / 2 - center.x * scale, y: height / 2 + center.y * scale };
};
// viewportRect: the viewport component ({ mode, rect }) or a bare { center, size } (= fit);
// cssX, cssY: CSS pixels from the canvas's top left corner. Scene y points up.
export function pointerToScene(viewportRect, canvasW, canvasH, cssX, cssY) {
  const f = screenFrame(viewportRect, canvasW, canvasH);
  return { x: (cssX - f.x) / f.scale, y: (f.y - cssY) / f.scale };
}
export function sceneToPointer(viewportRect, canvasW, canvasH, x, y) {
  const f = screenFrame(viewportRect, canvasW, canvasH);
  return { x: x * f.scale + f.x, y: f.y - y * f.scale };
}

/* ---------- hit testing ---------- */

const COLLIDERS = ['line', 'polygon', 'box', 'capsule', 'circle'];
const hasCollider = components => COLLIDERS.some(name => components[name] !== undefined);
const scaleOf = components => (components.transform === undefined ? 1 : Math.max(num(components.transform.scale, 1), 0));

// a scene point in a body's own unscaled frame
const toLocal = (components, p) => {
  if (components.transform === undefined) return { ...p };
  const pos = point(components.transform.pos), a = num(components.transform.rotation) * RAD;
  const cos = Math.cos(a), sin = Math.sin(a), dx = p.x - pos.x, dy = p.y - pos.y;
  return { x: dx * cos + dy * sin, y: dy * cos - dx * sin };
};

const nearSegment = (x, y, a, b, reach) => {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  let t = 0;
  if (!(len < 1e-12)) {
    t = ((x - a.x) * dx + (y - a.y) * dy) / len;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
  }
  const ex = x - (a.x + t * dx), ey = y - (a.y + t * dy);
  return ex * ex + ey * ey <= reach * reach;
};
const nearRun = (x, y, points, closed, reach) => {
  const n = points.length;
  if (n === 1) return nearSegment(x, y, points[0], points[0], reach);
  for (let i = 0; i < (closed ? n : n - 1); i++) if (nearSegment(x, y, points[i], points[(i + 1) % n], reach)) return true;
  return false;
};
const inRing = (x, y, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};
const nearPolygon = (x, y, ring, reach) => inRing(x, y, ring) || nearRun(x, y, ring, true, reach);

// a polygon's outlines: `starts` says where each further ring begins
const rings = (points, starts) => {
  const at = [0];
  for (const s of starts ?? []) {
    const i = Math.floor(s);
    if (i > at[at.length - 1] && i < points.length) at.push(i);
  }
  return at.map((from, i) => points.slice(from, i + 1 < at.length ? at[i + 1] : points.length)).filter(r => r.length >= 2);
};

const inShape = (components, name, p, extra) => {
  const data = components[name];
  const offset = point(data.offset), turn = num(data.rotation) * RAD;
  if (!(offset.x === 0 && offset.y === 0 && turn === 0)) {
    const dx = p.x - offset.x, dy = p.y - offset.y, cos = Math.cos(turn), sin = Math.sin(turn);
    p = { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
  }
  const reach = Math.max(name === 'line' ? num(data.width) / 2 : num(data.radius), 0) + extra;
  if (name === 'polygon' || name === 'line') {
    const points = data.points ?? [];
    if (points.length >= 2) {
      return name === 'polygon'
        ? rings(points, data.starts).some(r => nearPolygon(p.x, p.y, r, reach))
        : nearRun(p.x, p.y, points, data.closed === true, reach);
    }
  }
  if (name === 'box') {
    const w = Math.max(num(data.width), 0) / 2, h = Math.max(num(data.height), 0) / 2;
    return nearPolygon(p.x, p.y, [{ x: -w, y: -h }, { x: w, y: -h }, { x: w, y: h }, { x: -w, y: h }], reach);
  }
  const half = name === 'capsule' ? Math.max(num(data.length), 0) / 2 : 0;
  return nearSegment(p.x, p.y, { x: -half, y: 0 }, { x: half, y: 0 }, reach);
};

// is a scene point inside one of an entity's collider shapes? (a line counts only on a dynamic body)
export function pointInColliders(scene, id, p, extra = 0) {
  const components = scene.entities[id]?.components;
  if (!components || components.transform === undefined) return false;
  const names = COLLIDERS.filter(n => components[n] !== undefined && !(n === 'line' && components.dynamicBody === undefined));
  if (names.length === 0) return false;
  const scale = scaleOf(components);
  if (scale === 0) return false;
  const local = toLocal(components, p), q = { x: local.x / scale, y: local.y / scale };
  return names.some(n => inShape(components, n, q, extra / scale));
}

const hidden = (scene, id) => {
  const off = key => scene.entities[key]?.components.graphic?.visible === false;
  if (off(id)) return true;
  for (let i = id.indexOf('/'); i > 0; i = id.indexOf('/', i + 1)) if (off(id.slice(0, i))) return true;
  return false;
};

const INK_WIDTH = 0.002 / 100;
const segmentDistance = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};
// is a scene point on the painted faces of an entity's drawing? As in his engine, on the picture as it is
// drawn: `bend` is what js/body-deform.js says of a deformable part (moved as a whole, or bent outlines)
export function pointOnInk(scene, id, p, assets, bend) {
  const components = scene.entities[id]?.components;
  const drawing = components?.drawing;
  if (!drawing || hidden(scene, id)) return false;
  const asset = assets?.(drawing.asset);
  if (asset?.kind !== 'drawing') return false;
  const t = components.transform;
  const a = t ? t.rotation * RAD : 0, cos = Math.cos(a), sin = Math.sin(a), scale = t ? t.scale : 1;
  const place = q => (t ? { x: t.pos.x + scale * (cos * q.x - sin * q.y), y: t.pos.y + scale * (sin * q.x + cos * q.y) } : q);
  let n = 0;
  for (const layer of asset.content.layers) {
    for (const face of layer.faces) {
      const { points, contours } = face.area;
      const runs = bend?.faces ? bend.faces[n++].rings : contours
        ? contours.map((from, i) => points.slice(from, i + 1 < contours.length ? contours[i + 1] : points.length))
        : [points];
      const placed = runs.map(r => r.map(bend?.move ? q => bend.move(place(q)) : place));
      const near = placed.some(r => {
        if (r.length === 1) return Math.hypot(r[0].x - p.x, r[0].y - p.y) <= INK_WIDTH / 2;
        for (let i = 1; i < r.length; i++) if (segmentDistance(p, r[i - 1], r[i]) <= INK_WIDTH / 2) return true;
        return false;
      });
      if (near) return true;
      let inside = false;
      for (const r of placed) if (inRing(p.x, p.y, r)) inside = !inside;
      if (inside) return true;
    }
  }
  return false;
}

// what a press would pick on this body: a rope gives the segment, anything else 0, a miss undefined
const ropeSegment = (scene, id, p) => {
  const components = scene.entities[id]?.components, rope = components?.rope;
  if (!rope) return undefined;
  const scale = scaleOf(components), pos = point(components.transform?.pos);
  const run = ropePoints(rope).map(q => ({ x: pos.x + q.x * scale, y: pos.y + q.y * scale }));
  const reach = Math.max(num(rope.radius), 0) * scale;
  for (let i = 0; i + 1 < run.length; i++) if (nearSegment(p.x, p.y, run[i], run[i + 1], reach)) return i;
  return undefined;
};
// a smooth curve through the authored points (natural cubic spline, 8 samples a span)
const spline = (points) => {
  if (points.length < 3) return points.map(p => ({ x: p.x, y: p.y }));
  const t = [0];
  for (let i = 1; i < points.length; i++) t.push(t[i - 1] + Math.max(Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y), 1e-9));
  const bend = (v) => {
    const n = t.length - 1, h = Array.from({ length: n }, (_, i) => t[i + 1] - t[i]);
    const diag = Array(n + 1).fill(1), up = Array(n + 1).fill(0), rhs = Array(n + 1).fill(0), low = Array(n + 1).fill(0);
    for (let i = 1; i < n; i++) {
      low[i] = h[i - 1]; diag[i] = 2 * (h[i - 1] + h[i]); up[i] = h[i];
      rhs[i] = 6 * ((v[i + 1] - v[i]) / h[i] - (v[i] - v[i - 1]) / h[i - 1]);
    }
    for (let i = 1; i <= n; i++) {
      const f = low[i] / diag[i - 1];
      diag[i] -= f * up[i - 1]; rhs[i] -= f * rhs[i - 1];
    }
    const out = Array(n + 1).fill(0);
    for (let i = n - 1; i >= 1; i--) out[i] = (rhs[i] - up[i] * out[i + 1]) / diag[i];
    return out;
  };
  const xs = points.map(p => p.x), ys = points.map(p => p.y), mx = bend(xs), my = bend(ys), out = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const h = t[i + 1] - t[i];
    for (let k = 0; k < 8; k++) {
      const r = k / 8, u = r * h, d = h - u;
      const at = (m0, m1, v0, v1) => (m0 * d * d * d + m1 * u * u * u) / (6 * h) + (v0 / h - m0 * h / 6) * d + (v1 / h - m1 * h / 6) * u;
      out.push({ x: at(mx[i], mx[i + 1], xs[i], xs[i + 1]), y: at(my[i], my[i + 1], ys[i], ys[i + 1]) });
    }
  }
  out.push({ x: points[points.length - 1].x, y: points[points.length - 1].y });
  return out;
};
// the rope as equal segments { pos, rotation }: its pose when it fits, else cut from the authored curve
const ropeSegments = (rope) => {
  const run = spline(rope.points ?? []), size = rope.segment ?? 0;
  const total = run.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - run[i].x, p.y - run[i].y), 0);
  if (run.length < 2 || total <= 0 || !(size > 0)) return { length: 0, segments: [] };
  const count = Math.max(1, Math.round(total / size)), length = total / count;
  let i = 0, passed = 0;
  const along = (d) => {
    for (; i < run.length - 2;) {
      const step = Math.hypot(run[i + 1].x - run[i].x, run[i + 1].y - run[i].y);
      if (passed + step >= d) break;
      passed += step; i++;
    }
    const a = run[i], b = run[i + 1], step = Math.hypot(b.x - a.x, b.y - a.y), f = step > 0 ? (d - passed) / step : 0;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };
  const rest = [];
  let from = along(0);
  for (let k = 0; k < count; k++) {
    const to = along((k + 1) * length);
    rest.push({ pos: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, rotation: Math.atan2(to.y - from.y, to.x - from.x) * (180 / Math.PI) });
    from = to;
  }
  const pose = rope.pose ?? [];
  return { length, segments: pose.length === rest.length && pose.length > 0 ? pose : rest };
};
// the segment ends in the scene's frame, before the entity's own position and scale
const ropePoints = (rope) => {
  const { length, segments } = ropeSegments(rope);
  if (segments.length === 0) return [];
  const end = (s, side) => {
    const a = s.rotation * RAD, x = Math.cos(a) * length / 2, y = Math.sin(a) * length / 2;
    return { x: s.pos.x + side * x, y: s.pos.y + side * y };
  };
  return [end(segments[0], -1), ...segments.map(s => end(s, 1))];
};

// back to front: graphic.order (none = on top), then place in the scene, level by level through instances
const drawOrder = (scene, list) => {
  if (list.length < 2) return list;
  const index = new Map(Object.keys(scene.entities).map((id, i) => [id, i]));
  const orderOf = id => {
    const order = comp(scene, id, 'graphic')?.order;
    return typeof order === 'number' ? order : Infinity;
  };
  const key = id => {
    const out = [];
    for (let i = id.indexOf('/'); i > 0; i = id.indexOf('/', i + 1)) {
      const parent = id.slice(0, i);
      if (scene.entities[parent]) out.push(orderOf(parent), index.get(parent) ?? 0);
    }
    out.push(orderOf(id), index.get(id) ?? 0);
    return out;
  };
  return list.map(id => ({ id, key: key(id) })).sort((a, b) => {
    for (let i = 0; i < Math.max(a.key.length, b.key.length); i++) {
      const x = a.key[i] ?? -Infinity, y = b.key[i] ?? -Infinity;
      if (x !== y) return x < y ? -1 : 1;
    }
    return 0;
  }).map(e => e.id);
};

/* ---------- what a drive may move, and the slider spaces ---------- */

const N = 'number', P = 'vec2', B = 'bool', C = 'color';
const SOFT = [N, 'softness'];
export const PROPS = {
  transform: { pos: P, rotation: N, scale: N },
  viewport: { 'rect.center': P, 'rect.size': P, background: C },
  dynamicBody: { lockPosition: B, lockRotation: B, autoMass: B, mass: N, drag: N, angularDrag: N },
  worldFriction: { force: N, turn: N },
  collision: { friction: N, bounce: N, softness: N, layers: N },
  collisionSound: { quiet: N, loud: N, volume: [N, 'gain'], gap: N, at: N },
  sensor: { watches: N, inside: B, entered: B },
  circle: { radius: N, offset: P },
  box: { width: N, height: N, offset: P, rotation: N },
  capsule: { length: N, radius: N, offset: P, rotation: N },
  line: { closed: B, width: N },
  boundary: { bottom: B, top: B, left: B, right: B },
  filled: { color: C },
  rope: { segment: N, radius: N, softness: SOFT, damping: N, stiff: B, bendSoftness: SOFT, bendDamping: N, selfCollide: B, drag: N, angularDrag: N },
  ropeLine: { color: C, padding: N, smooth: N },
  pinJoint: { softness: SOFT, damping: N, oneWay: B, turnFriction: N, slideFriction: N },
  bend: { limit: B, min: N, max: N, offset: N, softness: SOFT, damping: N },
  motor: { speed: N, torque: [N, 'strength'] },
  force: { force: P, torque: N, applied: P, appliedTorque: N },
  forceSource: { at: P, force: P },
  forceOnPress: { force: P },
  onPress: { held: B, fired: B },
  draggable: { holdFacing: B, facingSoftness: SOFT, facingDamping: N, held: B },
  instantiator: { offset: P },
  avoidsPointer: { radius: N, center: P },
  link: { aAt: P, bAt: P, length: N, softness: SOFT, damping: N, useMin: B, min: N, useMax: B, max: N },
  linkDrive: { speed: N, force: [N, 'strength'] },
  linkFriction: { force: N },
  pointOnLine: { t: N, useMin: B, tMin: N, useMax: B, tMax: N },
  angle: { limit: B, min: N, max: N, softness: SOFT, damping: N },
  graphic: { order: N, visible: B, opacity: N, tint: C },
  instance: { at: P, rotation: N },
  copyPosition: { from: P, offset: P },
  follow: { at: P, frameAt: P, frequency: N, damping: N, vel: P },
  lerpToTarget: { t: N },
  soundPlayer: { volume: [N, 'gain'], rate: [N, 'octave'], loop: B, playing: N, sounding: B },
  nestedDemo: { strength: N, 'spring.stiffness': N, 'spring.damping': N, 'spring.rest.length': N, 'spring.rest.locked': B, offset: P },
};

const clamp01 = v => Math.max(0, Math.min(1, v));
const HARD = 5e-6, SOFTEST = 0.1, CURVE = 1.2;
const logRange = Math.log(100 / 0.001);
const gain = db => (db <= -60 ? 0 : 10 ** (Math.min(db, 0) / 20));
// a prop with a unit moves evenly along its slider, not in its own number
const SLIDERS = {
  strength: {
    to: n => (n <= 0 ? 0 : clamp01(Math.log(Math.max(n, 0.001) / 0.001) / logRange)),
    from: i => (i <= 0 ? 0 : i >= 1 ? 100 : 0.001 * Math.exp(logRange * i)),
  },
  softness: {
    to: c => (c <= HARD ? 0 : clamp01((Math.log(Math.min(c, SOFTEST) / HARD) / Math.log(SOFTEST / HARD)) ** (1 / CURVE))),
    from: s => {
      const t = clamp01(s);
      return t <= 0 ? 0 : HARD * (SOFTEST / HARD) ** t ** CURVE;
    },
  },
  gain: { to: db => clamp01(1 - db / -60), from: s => -60 * (1 - clamp01(s)) },
  octave: { to: rate => (rate > 0 ? Math.log2(rate) : 0), from: o => 2 ** o },
};

const stepNumber = (from, to, step) => {
  const d = to - from;
  return Math.abs(d) <= step ? to : from + Math.sign(d) * step;
};
const stepPoint = (from, to, step) => {
  const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy);
  return d <= step ? { x: to.x, y: to.y } : { x: from.x + (dx / d) * step, y: from.y + (dy / d) * step };
};
const stepColor = (from, to, step) => {
  const d = from.map((c, i) => to[i] - c), len = Math.hypot(...d);
  return len <= step ? [...to] : from.map((c, i) => c + d[i] * (step / len));
};

/* ---------- instances ---------- */

const ENTITY_REFS = {
  restart: ['source'], instantiator: ['source'], collision: ['groups.*'], pinJoint: ['parts.*.body'],
  deformable: ['anchors.*.pointId'], follow: ['target'], lerpToTarget: ['target'], forceSource: ['target'],
  forceOnPress: ['target', 'source'], inputMapping: ['drives.*.source'], link: ['a', 'b'],
  angle: ['p', 'a', 'b'], pointOnLine: ['p', 'a', 'b'], group: ['members.*'], nestedDemo: ['target', 'targets.*'],
};
const isBodyPart = part => part.body !== '' && part.body !== undefined;
const remapRefs = (name, data, mapId) => {
  const walk = (node, keys) => {
    if (!node || typeof node !== 'object') return;
    const [key, ...rest] = keys;
    for (const k of key === '*' ? Object.keys(node) : [key]) {
      if (rest.length) walk(node[k], rest);
      else if (typeof node[k] === 'string') node[k] = mapId(node[k]);
    }
  };
  for (const path of ENTITY_REFS[name] ?? []) walk(data, path.split('.'));
  if (name === 'pinJoint' && data.parts) {
    const parts = [];
    for (const part of data.parts) {
      if (parts.length >= 2) break;
      if (!(isBodyPart(part) ? parts.some(p => p.body === part.body) : parts.some(p => !isBodyPart(p)))) parts.push(part);
    }
    if (parts.length !== data.parts.length) return { ...data, parts };
  }
  return data;
};

// moves what a component holds in world coordinates to where the instance stands
const place = (name, data, frame, merged) => {
  const turn = Math.atan2(frame.sin, frame.cos) * 180 / Math.PI;
  const move = (p, f = frame) => ({ x: f.x + f.cos * p.x - f.sin * p.y, y: f.y + f.sin * p.x + f.cos * p.y });
  const spin = { ...frame, x: 0, y: 0 };
  if (name === 'transform') return { ...data, pos: move(data.pos), rotation: data.rotation + turn };
  if (name === 'instance') return { ...data, at: move({ x: data.at?.x ?? 0, y: data.at?.y ?? 0 }), rotation: (data.rotation ?? 0) + turn };
  if (name === 'line') return !data.points || merged.transform ? data : { ...data, points: data.points.map(p => move(p)) };
  if (name === 'rope') {
    const f = merged.transform ? spin : frame, out = { ...data };
    if (data.points) out.points = data.points.map(p => move(p, f));
    if (data.pose) out.pose = data.pose.map(s => ({ ...s, pos: move(s.pos, f), rotation: s.rotation + turn }));
    return out;
  }
  if (name === 'pinJoint') {
    return data.parts?.some(p => !isBodyPart(p)) ? { ...data, parts: data.parts.map(p => (isBodyPart(p) ? p : { ...p, at: move(p.at) })) } : data;
  }
  if (name === 'forceSource') {
    const out = { ...data };
    if (data.target === undefined) out.at = move(data.at);
    if (data.space !== 'local') out.force = move(data.force, spin);
    return out;
  }
  return data;
};

// puts a copy of a scene into this one: an instance entity, then its members as "instance/member"
const spawnInstance = (scene, request, scenes, newId) => {
  if (!scenes(request.scene)) return [];
  const root = { id: newId(), components: { instance: { scene: request.scene, at: { ...request.at }, rotation: request.rotation } } };
  scene.entities[root.id] = root;
  const made = [root];
  const expand = placed => {
    const instance = scene.entities[placed.id]?.components.instance;
    const source = instance && scenes(instance.scene);
    if (!source) return [];
    const a = (instance.rotation ?? 0) * RAD;
    const frame = { cos: Math.cos(a), sin: Math.sin(a), x: instance.at?.x ?? 0, y: instance.at?.y ?? 0 };
    const mapId = id => (source.entities[id] ? `${placed.id}/${id}` : id);
    for (const original of Object.values(source.entities)) {
      const id = mapId(original.id);
      let overrides; // from every enclosing instance, the outermost winning
      for (let at = id.lastIndexOf('/'); at > 0; at = id.lastIndexOf('/', at - 1)) {
        const set = scene.entities[id.slice(0, at)]?.components.instance?.overrides?.[id.slice(at + 1)];
        if (!set) continue;
        overrides ??= {};
        for (const [name, props] of Object.entries(set)) overrides[name] = { ...overrides[name], ...props };
      }
      const names = new Set([...Object.keys(original.components), ...Object.keys(overrides ?? {})]);
      const merged = {}, components = {};
      for (const name of names) merged[name] = structuredClone({ ...original.components[name], ...overrides?.[name] });
      for (const name of names) components[name] = place(name, remapRefs(name, structuredClone(merged[name]), mapId), frame, merged);
      const entity = { id, components };
      if (original.name !== undefined) entity.name = original.name;
      scene.entities[id] = entity;
      made.push(entity);
    }
    return Object.values(source.entities).filter(e => e.components.instance !== undefined).map(e => scene.entities[mapId(e.id)]).filter(Boolean);
  };
  let waiting = [root];
  for (let depth = 0; depth < 8 && waiting.length; depth++) waiting = waiting.flatMap(expand);
  return made;
};

/* ---------- sources: what a button or a sensor says ---------- */

// pressed right now: a down pointer inside the collider, or on the ink where there is no collider
const isPressed = (ctx, id) => {
  const components = ctx.scene.entities[id]?.components;
  if (components?.onPress === undefined) return false;
  const solid = hasCollider(components);
  return ctx.pointers.some(p => p.pressed && (solid ? pointInColliders(ctx.scene, id, p.pos) : ctx.inkAt(id, p.pos)));
};
// the source's first output of a kind: 'bool' (onPress live, sensor.inside as of last tick) or
// 'event' (onPress.fired, sensor.entered), in the order its components are listed
const sourceSays = (ctx, source, kind) => {
  const id = ref(source), entity = id === undefined ? undefined : ctx.scene.entities[id];
  if (!entity) return false;
  for (const name in entity.components) {
    if (name === 'onPress') return kind === 'bool' ? isPressed(ctx, id) : entity.components.onPress.fired === true;
    if (name === 'sensor') return entity.components.sensor[kind === 'bool' ? 'inside' : 'entered'] === true;
  }
  return false;
};

const each = (ctx, name, run) => {
  for (const entity of ctx.entities) {
    const data = entity.components[name];
    if (data) run(entity.id, data, entity.components);
  }
};

const addForce = (ctx, id, push, arm) => {
  const data = comp(ctx.scene, id, 'force');
  if (!data) return;
  const sum = point(data.force);
  write(ctx.scene, id, 'force', 'force', { x: sum.x + push.x, y: sum.y + push.y });
  if (arm && !(arm.x === 0 && arm.y === 0)) write(ctx.scene, id, 'force', 'torque', num(data.torque) + (arm.x * push.y - arm.y * push.x));
};

const turned = (v, degrees) => {
  const c = Math.cos(degrees * RAD), s = Math.sin(degrees * RAD);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
};

/* ---------- the systems ---------- */

// reads forceSource {target, at, force, space} and the target's transform; adds to the target's `force`
const forceSource = ctx => each(ctx, 'forceSource', (id, data) => {
  const target = ref(data.target);
  if (target === undefined) return;
  const rotation = comp(ctx.scene, target, 'transform')?.rotation ?? 0;
  const push = point(data.force), arm = turned(point(data.at), rotation);
  const entity = ctx.scene.entities[target];
  const scale = entity ? scaleOf(entity.components) : 1;
  addForce(ctx, target, data.space === 'local' ? turned(push, rotation) : push, { x: arm.x * scale, y: arm.y * scale });
});

// reads pointers, forceOnPress {force, target, source} and the source; adds to `force` while held
const forceOnPress = ctx => {
  const down = ctx.pointers.filter(p => p.pressed);
  if (down.length === 0) return;
  each(ctx, 'forceOnPress', (id, data, components) => {
    const held = ref(data.source) === undefined
      ? (hasCollider(components) ? down.some(p => pointInColliders(ctx.scene, id, p.pos)) : true)
      : sourceSays(ctx, data.source, 'bool');
    if (held) addForce(ctx, ref(data.target) ?? id, point(data.force));
  });
};

// first tick: puts every drive's run state at its idle end
const inputMappingStart = ctx => each(ctx, 'inputMapping', (id, data) => {
  (Array.isArray(data.drives) ? data.drives : []).forEach((drive, i) => {
    write(ctx.scene, id, 'inputMapping', `drives.${i}.value`, num(drive.off));
    const min = point(drive.min);
    write(ctx.scene, id, 'inputMapping', `drives.${i}.point`, { x: min.x, y: min.y });
    write(ctx.scene, id, 'inputMapping', `drives.${i}.color`, [...color(drive.from)]);
  });
});

// reads pointers or the source, and each drive; writes the drive's run state and the driven prop
const inputMapping = ctx => {
  const any = ctx.pointers.some(p => p.pressed);
  each(ctx, 'inputMapping', (id, data, components) => {
    (Array.isArray(data.drives) ? data.drives : []).forEach((drive, i) => {
      const set = (key, value) => write(ctx.scene, id, 'inputMapping', `drives.${i}.${key}`, value);
      const held = ref(drive.source) === undefined ? any : sourceSays(ctx, drive.source, 'bool');
      set('held', held);
      const step = drive.travel === 'jump' ? Infinity : Math.max(num(drive.speed), 0) * ctx.dt;
      const { component, prop } = drive;
      let kind, unit;
      if (ref(component) && ref(prop)) {
        const found = PROPS[component]?.[prop] ?? ctx.host.propKind?.(component, prop);
        [kind, unit] = Array.isArray(found) ? found : [found];
      }
      const slider = SLIDERS[unit];
      const value = num(drive.value), goal = num(drive[held ? 'on' : 'off']);
      set('value', slider ? slider.from(stepNumber(slider.to(value), slider.to(goal), step)) : stepNumber(value, goal, step));
      set('point', stepPoint(point(drive.point), point(drive[held ? 'max' : 'min']), step));
      set('color', stepColor(color(drive.color), color(drive[held ? 'to' : 'from']), step));
      set('flag', drive.invert === true ? !held : held);
      const field = { number: 'value', vec2: 'point', bool: 'flag', color: 'color' }[kind];
      if (field && components[component]) write(ctx.scene, id, component, prop, drive[field]);
    });
  });
};

// reads pointers against the collider or ink; writes onPress.held and .fired (the tick it goes down)
const onPress = ctx => each(ctx, 'onPress', (id, data) => {
  const now = isPressed(ctx, id), before = data.held === true;
  write(ctx.scene, id, 'onPress', 'fired', now && !before);
  write(ctx.scene, id, 'onPress', 'held', now);
});

// reads the source's event, the transform and offset; queues a copy, made after the tick
const instantiator = ctx => each(ctx, 'instantiator', (id, data, components) => {
  if (!components.transform || !sourceSays(ctx, data.source, 'event') || !data.scene) return;
  const { pos, rotation = 0 } = components.transform;
  const offset = turned(point(data.offset), rotation);
  ctx.spawns.push({ scene: data.scene, at: { x: (pos?.x ?? 0) + offset.x, y: (pos?.y ?? 0) + offset.y }, rotation });
});

// reads the first pointer; writes transform.pos
const followsMouse = ctx => each(ctx, 'followsMouse', (id, data, components) => {
  if (components.transform && ctx.mouse) write(ctx.scene, id, 'transform', 'pos', { x: ctx.mouse.x, y: ctx.mouse.y });
});

// where the follow component wants the frame's middle, or undefined
const followGoal = (ctx, id) => {
  if (!comp(ctx.scene, id, 'viewport')) return undefined;
  const follow = comp(ctx.scene, id, 'follow'), target = ref(follow.target);
  const t = target === undefined ? undefined : comp(ctx.scene, target, 'transform');
  if (!t) return undefined;
  const pos = point(t.pos), a = num(t.rotation) * RAD, scale = num(t.scale, 1);
  const cos = Math.cos(a), sin = Math.sin(a), at = point(follow.at);
  const x = pos.x + scale * (cos * at.x - sin * at.y), y = pos.y + scale * (sin * at.x + cos * at.y);
  const size = point(comp(ctx.scene, id, 'viewport').rect?.size, { x: 1, y: 1 });
  const frameAt = point(follow.frameAt, { x: 0.5, y: 0.5 });
  return { x: x - (frameAt.x - 0.5) * size.x, y: y - (frameAt.y - 0.5) * size.y };
};

// first tick: snaps viewport.rect.center onto the goal with no speed
const followStart = ctx => each(ctx, 'follow', id => {
  const goal = followGoal(ctx, id);
  if (!goal) return;
  write(ctx.scene, id, 'follow', 'vel', { x: 0, y: 0 });
  write(ctx.scene, id, 'viewport', 'rect.center', goal);
});

// implicit spring: reads the target and follow.vel; writes follow.vel and viewport.rect.center
const follow = ctx => each(ctx, 'follow', (id, data) => {
  const goal = followGoal(ctx, id);
  if (!goal) return;
  const frequency = Math.min(Math.max(num(data.frequency), 0), 10);
  if (frequency === 0) {
    write(ctx.scene, id, 'follow', 'vel', { x: 0, y: 0 });
    return;
  }
  const w = 2 * Math.PI * frequency, dt = ctx.dt;
  const div = 1 + 2 * Math.max(num(data.damping), 0) * w * dt;
  const at = point(comp(ctx.scene, id, 'viewport').rect?.center), was = point(data.vel);
  const vel = { x: (was.x - w * w * (at.x - goal.x) * dt) / div, y: (was.y - w * w * (at.y - goal.y) * dt) / div };
  write(ctx.scene, id, 'follow', 'vel', vel);
  write(ctx.scene, id, 'viewport', 'rect.center', { x: at.x + vel.x * dt, y: at.y + vel.y * dt });
});

// reads pointers, colliders and draw order; writes draggable.held and .hands[] (physics pulls them).
// A hand keeps its body while its pointer stays down; a down pointer with no body takes the top one
// under it, on any tick, not only the tick it went down.
const draggable = ctx => {
  const list = ctx.entities.filter(e => e.components.draggable).map(e => ({ id: e.id, data: e.components.draggable }));
  const holds = new Map(), used = new Set();
  const add = (id, hold) => (holds.get(id) ?? holds.set(id, []).get(id)).push(hold);
  for (const { id, data } of list) {
    for (const hand of data.hands ?? []) {
      if (!hand.held) continue;
      const pointer = ctx.pointers.find(p => p.pressed && p.id === hand.pointer && !used.has(p.id));
      if (!pointer) continue;
      add(id, { pointer, at: { ...hand.at }, part: hand.part, facing: hand.facing });
      used.add(pointer.id);
    }
  }
  const pick = (id, p) => (comp(ctx.scene, id, 'rope') ? ropeSegment(ctx.scene, id, p) : pointInColliders(ctx.scene, id, p) ? 0 : undefined);
  for (const pointer of ctx.pointers) {
    if (!pointer.pressed || used.has(pointer.id)) continue;
    const top = drawOrder(ctx.scene, list.filter(e => pick(e.id, pointer.pos) !== undefined).map(e => e.id)).at(-1);
    if (top === undefined) continue;
    add(top, { pointer });
    used.add(pointer.id);
  }
  for (const { id, data } of list) {
    const mine = holds.get(id) ?? [];
    write(ctx.scene, id, 'draggable', 'held', mine.length > 0);
    const set = (i, key, value) => write(ctx.scene, id, 'draggable', `hands.${i}.${key}`, value);
    mine.forEach((hold, i) => {
      const p = hold.pointer.pos;
      const part = hold.part ?? pick(id, p) ?? 0;
      let at = hold.at;
      if (!at) at = ropeSegment(ctx.scene, id, p) === undefined ? toLocal(ctx.scene.entities[id].components, p) : segmentLocal(ctx.scene, id, part, p);
      set(i, 'held', true);
      set(i, 'pointer', hold.pointer.id);
      set(i, 'at', { x: at.x, y: at.y });
      set(i, 'part', part);
      set(i, 'facing', hold.facing ?? num(comp(ctx.scene, id, 'transform')?.rotation));
      set(i, 'grab', { x: p.x, y: p.y });
    });
    for (let i = mine.length; i < (data.hands ?? []).length; i++) set(i, 'held', false);
  }
};
// a point in the frame of one rope segment (middle, along the segment)
const segmentLocal = (scene, id, part, p) => {
  const components = scene.entities[id].components;
  const scale = scaleOf(components), pos = point(components.transform?.pos);
  const run = ropePoints(components.rope);
  if (!run[part] || !run[part + 1]) return { x: 0, y: 0 };
  const a = { x: pos.x + run[part].x * scale, y: pos.y + run[part].y * scale };
  const b = { x: pos.x + run[part + 1].x * scale, y: pos.y + run[part + 1].y * scale };
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  if (len === 0) return { x: 0, y: 0 };
  const ux = dx / len, uy = dy / len, mx = p.x - (a.x + b.x) / 2, my = p.y - (a.y + b.y) / 2;
  return { x: mx * ux + my * uy, y: my * ux - mx * uy };
};

// reads copyPosition {from, offset}; writes transform.pos
const copyPosition = ctx => each(ctx, 'copyPosition', (id, data, components) => {
  if (!components.transform) return;
  const from = point(data.from), offset = point(data.offset);
  write(ctx.scene, id, 'transform', 'pos', { x: from.x + offset.x, y: from.y + offset.y });
});

// reads the target's transform.pos and t; writes transform.pos
const lerpToTarget = ctx => each(ctx, 'lerpToTarget', (id, data, components) => {
  if (!components.transform || !data.target || data.target === id) return;
  const goal = comp(ctx.scene, data.target, 'transform')?.pos;
  if (!goal) return;
  const at = components.transform.pos, t = Math.min(Math.max(data.t, 0), 1);
  write(ctx.scene, id, 'transform', 'pos', { x: at.x + (goal.x - at.x) * t, y: at.y + (goal.y - at.y) * t });
});

// first tick: starts the sound; later: keeps volume and rate up to date; writes .playing and .sounding
const soundPlayer = ctx => each(ctx, 'soundPlayer', (id, data) => {
  const { audio } = ctx;
  const volume = gain(num(data.volume)), rate = num(data.rate);
  if (ctx.starting) {
    const handle = data.asset ? audio.play(data.asset, { volume, rate, loop: data.loop }) : 0;
    write(ctx.scene, id, 'soundPlayer', 'playing', handle);
    write(ctx.scene, id, 'soundPlayer', 'sounding', audio.playing(handle));
    return;
  }
  const handle = num(data.playing), sounding = audio.playing(handle);
  if (sounding) audio.set(handle, { volume, rate });
  if (sounding !== data.sounding) write(ctx.scene, id, 'soundPlayer', 'sounding', sounding);
});

// reads the physics system's impacts (the 8 hardest); plays the sound of both sides, writes .at
const collisionSound = (ctx, impacts) => {
  if (impacts.length === 0) return;
  const now = ctx.time;
  const list = impacts.length <= 8 ? impacts : [...impacts].sort((a, b) => b.speed - a.speed);
  let played = 0;
  const hit = (entity, speed) => {
    const data = entity?.components.collisionSound;
    if (!data?.asset) return false;
    const last = num(data.at);
    if (last > 0 && (now - last) * 1e3 < num(data.gap)) return false;
    const quiet = num(data.quiet), loud = num(data.loud);
    if (speed <= quiet) return false;
    const volume = (loud > quiet ? Math.min(1, (speed - quiet) / (loud - quiet)) : 1) * gain(num(data.volume, 0));
    if (!(volume > 0)) return false;
    ctx.audio.play(data.asset, { volume: Math.min(1, volume) });
    write(ctx.scene, entity.id, 'collisionSound', 'at', now);
    return true;
  };
  for (const impact of list) {
    if (played >= 8) break;
    const a = ctx.scene.entities[impact.a], b = ctx.scene.entities[impact.b];
    if (a && hit(a, impact.speed)) played++;
    if (b && hit(b, impact.speed)) played++;
  }
};

// reads the physics system's overlaps; writes sensor.inside and .entered
const sensor = (ctx, overlaps) => {
  const was = new Map();
  each(ctx, 'sensor', (id, data) => {
    was.set(id, data.inside === true);
    write(ctx.scene, id, 'sensor', 'inside', false);
    write(ctx.scene, id, 'sensor', 'entered', false);
  });
  for (const { sensor: id } of overlaps) {
    if (was.get(id) === undefined) continue;
    write(ctx.scene, id, 'sensor', 'inside', true);
    if (!was.get(id)) write(ctx.scene, id, 'sensor', 'entered', true);
  }
};

// first tick: what already overlaps does not count as entering
const sensorStart = ctx => each(ctx, 'sensor', id => write(ctx.scene, id, 'sensor', 'entered', false));

// reads the source's event; asks for the run to start over once the tick is done
const restart = ctx => each(ctx, 'restart', (id, data) => {
  if (sourceSays(ctx, data.source, 'event')) ctx.restart = true;
});

/* ---------- the schedule ---------- */

export function createSystems(host) {
  let time = 0, starting = true, lastMouse, spawned = 0;
  const playing = new Set();
  const audio = {
    play(asset, options) {
      const handle = host.audio?.play(asset, options) ?? 0;
      if (handle) playing.add(handle);
      return handle;
    },
    playing: handle => (host.audio?.playing ? host.audio.playing(handle) : playing.has(handle)),
    set: (handle, options) => host.audio?.set?.(handle, options),
  };
  const newId = host.newId ?? (() => `e-${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${++spawned}`}`);
  let program = null; // scene scripts (js/body-scripts.js): with them, the tick's order is theirs and his together

  // his passes by name, and the physics, for a tick whose order the scripts changed
  const physicsStep = (ctx, settings) => { ctx.out = host.physics.step(ctx.scene, settings, ctx.dt, { pointers: ctx.pointers, starting: ctx.starting }); };
  const PASSES = {
    forceSource, forceOnPress, inputMappingStart, inputMapping, onPress, instantiator, followStart, draggable, soundPlayer,
    'followsMouse:update': followsMouse, 'copyPosition:update': copyPosition, 'lerpToTarget:update': lerpToTarget,
    physics: physicsStep,
    collisionSound: ctx => collisionSound(ctx, ctx.out?.impacts ?? []),
    sensor: ctx => sensor(ctx, ctx.out?.overlaps ?? []),
    sensorStart, restart, follow
  };
  // what a script is handed, on this tick
  const scriptApi = ctx => {
    const api = {
      read: (id, name, path) => { const data = comp(ctx.scene, id, name); return data ? readPath(data, path) : undefined; },
      write: (id, name, path, value) => { const data = comp(ctx.scene, id, name); if (data && program.fits(name, path, value)) writePath(data, path, value); },
      mouse: () => ({ pos: { x: ctx.mouse?.x ?? 0, y: ctx.mouse?.y ?? 0 }, pressed: !!ctx.pointers[0]?.pressed }),
      pressedOn: id => isPressed(ctx, id),
      call: (id, name, action) => { const entity = ctx.scene.entities[id]; if (entity?.components[name] !== undefined) program.action(name, action)?.(ctx, entity); }
    };
    return api;
  };
  const scriptedTick = (ctx, settings) => {
    const api = scriptApi(ctx);
    for (const pass of program.order) {
      if (pass.when === 'start' && !ctx.starting) continue;
      if (pass.run) pass.run(ctx, api); else PASSES[pass.name]?.(ctx, settings);
    }
  };

  return {
    tick(scene, settings, input, dt = TICK) {
      time += dt;
      const pointers = (input?.pointers ?? []).map(p => ({ id: p.id, pos: { x: p.x, y: p.y }, pressed: !!p.down }));
      const mouse = pointers[0]?.pos ?? input?.mouse ?? lastMouse;
      lastMouse = mouse;
      const ctx = {
        host, scene, dt, time, starting, pointers, mouse, audio,
        entities: Object.values(scene.entities),
        inkAt: (id, p) => (host.inkAt ? host.inkAt(scene, id, p) === true : pointOnInk(scene, id, p, host.assets)),
        spawns: [], restart: false,
      };

      if (program) scriptedTick(ctx, settings);
      else {
        forceSource(ctx);
        forceOnPress(ctx);
        if (starting) inputMappingStart(ctx);
        inputMapping(ctx);
        onPress(ctx);
        instantiator(ctx);
        followsMouse(ctx);
        if (starting) followStart(ctx);
        draggable(ctx);
        copyPosition(ctx);
        lerpToTarget(ctx);
        soundPlayer(ctx);

        const out = host.physics.step(scene, settings, dt, { pointers, starting });

        collisionSound(ctx, out?.impacts ?? []);
        sensor(ctx, out?.overlaps ?? []);
        if (starting) sensorStart(ctx);
        restart(ctx);
        follow(ctx);
      }

      starting = false;
      for (const request of ctx.spawns) {
        const made = spawnInstance(scene, request, id => host.scenes?.(id), newId);
        if (made.length) host.onSpawn?.(made);
      }
      if (ctx.restart) host.onRestart?.();
    },
    // scene scripts for the run that starts now (null: none)
    scripts(compiled) { program = compiled; },
    reset() {
      for (const handle of playing) host.audio?.stop?.(handle);
      playing.clear();
      time = 0;
      starting = true;
    },
  };
}
