// body-physics.js — the physics system of the "draw" engine (used with its author's permission),
// as a readable port: it turns a scene into the flat state his solver steps, and writes the result back.
//
// Scene (his live layout, after upgrade and instance unfolding): { entities: { id: { id, components } } }.
//   components read: transform, dynamicBody, worldFriction, collision, collisionGroup, sensor, drawing (only
//   whether it is there), circle, box, capsule, line, polygon, rope, boundary + viewport, pinJoint, bend,
//   motor, link, linkDrive, linkFriction, angle, pointOnLine, force, draggable (hands), avoidsPointer.
// Units: metres, +y up, degrees in the scene (the solver works in radians). Softness props already hold a
// compliance, and strength props (torque, force) already hold the physical value: nothing is converted here.
// Settings: { gravity } (default 9.81). His substep count is a global tuning value (32), not a scene setting.
// Env (all optional): { pointers: [{ id, pos, pressed }] in world metres (they push avoidsPointer bodies),
//   aspect: view width / height (moves the boundary edges), held: [{ id, at, pos }] bodies an editor drags }.
// Written back each step: transform.pos / rotation of every point that has an entity and is not a "place"
//   (a rope or a drawing that only stands somewhere), rope.pose, force.applied / appliedTorque / force / torque.
//
// Not here (separate systems of his that run around the physics one): draggable's picking of hands,
// forceSource, forceOnPress, inputMapping, followsMouse, lerpToTarget, sensor, collisionSound.

import {
  EMPTY_SHAPE, shapeFrame, polygonShape, chainShape, discShape, capsuleShape, boxShape, combineShapes,
} from './body-shapes.js';

const GRAVITY = 9.81, SUBSTEPS = 32, DT = 1 / 60;
const DRAG = 0.3, ANGULAR_DRAG = 0.1, DAMPING = 0.2, FRICTION = 0.5, MIN_MASS = 0.001;
const WORLD_FRICTION = 5, WORLD_TURN_FRICTION = 0.2;
const DEG = Math.PI / 180, RAD = 180 / Math.PI;
const BOUNDARY_SIDES = ['bottom', 'top', 'left', 'right'];
const BOUNDARY_SINK = 0.25, BOUNDARY_REACH = 1e4;
const GRAB_FREQUENCY = 6, GRAB_DAMPING = 1, FACING_GIVE = 30, GRAB_SOFTNESS = 0.35;
const PUSH_STIFFNESS = 60, PUSH_DAMPING = 0.2, PUSH_RADIUS = 0.2;

/* ---------- conversions ---------- */

const HARDEST = 5e-6, SOFTEST = 0.1, SOFTNESS_CURVE = 1.2;
const STRENGTH_MIN = 0.001, STRENGTH_MAX = 100, STRENGTH_SPAN = Math.log(STRENGTH_MAX / STRENGTH_MIN);
const clamp01 = v => Math.max(0, Math.min(1, v));

// softness slider (0…1) -> the compliance the scene stores
export const softnessToCompliance = (s) => {
  const t = clamp01(s);
  return t <= 0 ? 0 : HARDEST * (SOFTEST / HARDEST) ** t ** SOFTNESS_CURVE;
};
export const complianceToSoftness = c => (c <= HARDEST ? 0
  : clamp01((Math.log(Math.min(c, SOFTEST) / HARDEST) / Math.log(SOFTEST / HARDEST)) ** (1 / SOFTNESS_CURVE)));
// strength slider (0…1) <-> torque / force
export const strengthFromSlider = i => (i <= 0 ? 0 : i >= 1 ? STRENGTH_MAX : STRENGTH_MIN * Math.exp(STRENGTH_SPAN * i));
export const strengthToSlider = n => (n <= 0 ? 0 : clamp01(Math.log(Math.max(n, STRENGTH_MIN) / STRENGTH_MIN) / STRENGTH_SPAN));
// a rope's stretch joints are never quite rigid (its bend joints take the stored value as it is)
export const ropeCompliance = c => Math.max(HARDEST, c);
// the spring a hand holds a body with: 6 wobbles a second whatever it weighs
export const grabCompliance = mass => 1 / (mass * (2 * Math.PI * GRAB_FREQUENCY) ** 2);

/* ---------- reading the scene ---------- */

const num = (v, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const point = v => (typeof v === 'object' && v && typeof v.x === 'number' && typeof v.y === 'number' ? v : { x: 0, y: 0 });
const ref = v => (typeof v === 'string' && v !== '' ? v : undefined);
const read = (components, name, prop) => components[name]?.[prop];
const numberOf = (components, name, prop, fallback) => num(read(components, name, prop), fallback);
const flag = (components, name, prop) => read(components, name, prop) === true;
const editMode = v => (v === 'authored' ? 'authored' : 'dynamic');
const entitiesOf = scene => Object.values(scene.entities);
const scaled = (p, s) => (p === undefined || s === 1 ? p : { x: p.x * s, y: p.y * s });
const segmentId = (id, i) => `${id}~s${i}`;
const turned = (body, at) => {
  if (!at || !body) return { x: 0, y: 0 };
  const a = (body.rotation ?? 0) * DEG, cos = Math.cos(a), sin = Math.sin(a);
  return { x: cos * at.x - sin * at.y, y: sin * at.x + cos * at.y };
};

// the object's own size multiplier
const scaleOf = (scene, id) => {
  const components = scene.entities[id]?.components;
  return components?.transform === undefined ? 1 : Math.max(num(components.transform.scale, 1), 0);
};

/* ---------- rope layout ---------- */

const SPLINE_STEPS = 8;

// second derivatives of a natural cubic spline through (knots, values)
const splineCurvature = (knots, values) => {
  const n = knots.length - 1;
  const gaps = new Array(n);
  for (let i = 0; i < n; i++) gaps[i] = knots[i + 1] - knots[i];
  const diag = new Array(n + 1).fill(1), upper = new Array(n + 1).fill(0);
  const rhs = new Array(n + 1).fill(0), lower = new Array(n + 1).fill(0);
  for (let i = 1; i < n; i++) {
    lower[i] = gaps[i - 1];
    diag[i] = 2 * (gaps[i - 1] + gaps[i]);
    upper[i] = gaps[i];
    rhs[i] = 6 * ((values[i + 1] - values[i]) / gaps[i] - (values[i] - values[i - 1]) / gaps[i - 1]);
  }
  for (let i = 1; i <= n; i++) {
    const k = lower[i] / diag[i - 1];
    diag[i] -= k * upper[i - 1];
    rhs[i] -= k * rhs[i - 1];
  }
  const out = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 1; i--) out[i] = (rhs[i] - upper[i] * out[i + 1]) / diag[i];
  return out;
};

// the rope's drawn run: a smooth curve through its corners (straight with fewer than three)
export const smoothRun = (points, tension) => {
  if (!(tension > 0) || points.length < 3) return points.map(p => ({ x: p.x, y: p.y }));
  const knots = [0];
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    knots.push(knots[i - 1] + Math.max(d, 1e-9));
  }
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const xc = splineCurvature(knots, xs), yc = splineCurvature(knots, ys);
  const out = [];
  for (let c = 0; c + 1 < points.length; c++) {
    const h = knots[c + 1] - knots[c];
    for (let n = 0; n < SPLINE_STEPS; n++) {
      const l = n / SPLINE_STEPS, u = l * h, d = h - u;
      const cubic = (m0, m1, v0, v1) => (m0 * d * d * d + m1 * u * u * u) / (6 * h)
        + (v0 / h - m0 * h / 6) * d + (v1 / h - m1 * h / 6) * u;
      const px = xs[c] + (xs[c + 1] - xs[c]) * l, py = ys[c] + (ys[c + 1] - ys[c]) * l;
      out.push({
        x: px + (cubic(xc[c], xc[c + 1], xs[c], xs[c + 1]) - px) * tension,
        y: py + (cubic(yc[c], yc[c + 1], ys[c], ys[c + 1]) - py) * tension,
      });
    }
  }
  const end = points[points.length - 1];
  out.push({ x: end.x, y: end.y });
  return out;
};

// cut the run into a whole number of equal segments: { length, segments: [{ pos, rotation }] } (unscaled)
const cutRope = (points, segment) => {
  const run = smoothRun(points, 1);
  let total = 0;
  for (let i = 1; i < run.length; i++) total += Math.hypot(run[i].x - run[i - 1].x, run[i].y - run[i - 1].y);
  if (run.length < 2 || total <= 0 || !(segment > 0)) return { length: 0, segments: [] };
  const count = Math.max(1, Math.round(total / segment)), length = total / count;
  let at = 0, walked = 0;
  const along = (distance) => {
    while (at < run.length - 2) {
      const step = Math.hypot(run[at + 1].x - run[at].x, run[at + 1].y - run[at].y);
      if (walked + step >= distance) break;
      walked += step;
      at++;
    }
    const a = run[at], b = run[at + 1], step = Math.hypot(b.x - a.x, b.y - a.y);
    const t = step > 0 ? (distance - walked) / step : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };
  const segments = [];
  let from = along(0);
  for (let i = 0; i < count; i++) {
    const to = along((i + 1) * length);
    segments.push({
      pos: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
      rotation: Math.atan2(to.y - from.y, to.x - from.x) * RAD,
    });
    from = to;
  }
  return { length, segments };
};

// a rope is asked for its cut several times a tick, and it is the same cut until its points or its piece change:
// kept with the points it was made from, compared number by number (a point written in place is noticed).
// Nothing writes into the segments of a cut.
const cuts = new WeakMap();
const keptCut = (points, segment) => {
  let kept = cuts.get(points);
  if (kept && kept.segment === segment && samePoints(kept.of, points)) return kept.cut;
  kept = { segment, of: keepPoints(points), cut: cutRope(points, segment) };
  cuts.set(points, kept);
  return kept.cut;
};

// the rest layout, and where the segments are now (the saved pose, when it still has as many)
const ropeLayout = (rope) => {
  const { length, segments } = rope.points ? keptCut(rope.points, rope.segment ?? 0) : cutRope([], rope.segment ?? 0);
  const pose = rope.pose ?? [], posed = pose.length === segments.length && pose.length > 0;
  return { length, rest: segments, segments: posed ? pose : segments, posed };
};

// the run a rope is drawn along, in its own frame and size: from the start of its first segment through the end of
// each one, where they are now (before it has played: where it was laid out)
export const ropeJoints = (rope) => {
  const { length, segments } = ropeLayout(rope);
  if (segments.length === 0) return [];
  const tip = (segment, side) => {
    const a = segment.rotation * DEG, dx = Math.cos(a) * length / 2, dy = Math.sin(a) * length / 2;
    return { x: segment.pos.x + side * dx, y: segment.pos.y + side * dy };
  };
  const run = [tip(segments[0], -1)];
  for (const segment of segments) run.push(tip(segment, 1));
  return run;
};

// which segment sits `along` (0…1) the rope, and where in it
const ropeSpot = (rope, along) => {
  const { length, segments } = ropeLayout(rope);
  if (segments.length === 0 || length <= 0) return undefined;
  const d = clamp01(along) * length * segments.length;
  const segment = Math.min(segments.length - 1, Math.floor(d / length));
  return { segment, at: { x: d - segment * length - length / 2, y: 0 } };
};

/* ---------- collider shapes, kept between ticks ---------- */

const sameFrame = (a, b) => (a === undefined || b === undefined ? a === b
  : a.x === b.x && a.y === b.y && a.cos === b.cos && a.sin === b.sin);

// one map per kind of collider, keyed by entity: a shape is only rebuilt when its inputs change.
// A shape's points are compared with a kept copy, number by number (nothing is allocated on a tick
// where nothing changed; a point written in place is still noticed).
const samePoints = (kept, points) => {
  if (kept.length !== points.length * 2) return false;
  for (let i = 0; i < points.length; i++) if (kept[2 * i] !== points[i].x || kept[2 * i + 1] !== points[i].y) return false;
  return true;
};
const keepPoints = points => { const out = new Float64Array(points.length * 2); for (let i = 0; i < points.length; i++) { out[2 * i] = points[i].x; out[2 * i + 1] = points[i].y; } return out; };
const sameList = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const createShapeCache = () => {
  const kinds = { polygon: new Map(), chain: new Map(), capsule: new Map(), box: new Map(), disc: new Map() };
  let pass = 0;
  // a, b: two plain values; points: [{ x, y }] or undefined; list: an array of plain values or undefined
  const get = (kind, id, a, b, points, list, frame, build) => {
    const hit = kinds[kind].get(id);
    if (hit && hit.a === a && hit.b === b && sameFrame(hit.frame, frame)
      && (points === undefined ? hit.points === undefined : hit.points !== undefined && samePoints(hit.points, points))
      && (list === undefined ? hit.list === undefined : hit.list !== undefined && sameList(hit.list, list))) {
      hit.seen = pass;
      return hit.shape;
    }
    const shape = build();
    kinds[kind].set(id, { a, b, points: points && keepPoints(points), list: list && [...list], frame: frame && { ...frame }, shape, seen: pass });
    return shape;
  };
  return {
    polygon: (id, points, starts, scale, frame) => get('polygon', id, scale, undefined, points, starts ?? undefined, frame, () => polygonShape(points, starts, scale, frame)),
    chain: (id, points, closed, scale) => get('chain', id, closed, scale, points, undefined, undefined, () => chainShape(points, closed, scale)),
    capsule: (id, length, frame) => get('capsule', id, length, undefined, undefined, undefined, frame, () => capsuleShape(length, frame)),
    box: (id, width, height, frame) => get('box', id, width, height, undefined, undefined, frame, () => boxShape(width, height, frame)),
    disc: (id, x, y) => (x === 0 && y === 0 ? EMPTY_SHAPE : get('disc', id, x, y, undefined, undefined, undefined, () => discShape(x, y))),
    // forget what the last pass did not ask for
    endPass() {
      for (const map of Object.values(kinds)) for (const [id, v] of map) if (v.seen !== pass) map.delete(id);
      pass++;
    },
    clear() {
      for (const map of Object.values(kinds)) map.clear();
    },
  };
};

/* ---------- bodies and their shapes ---------- */

const COLLIDERS = ['line', 'polygon', 'box', 'capsule', 'circle'];
// a line without a dynamicBody is scenery (edges), not a collider of the body
const collidersOf = components => COLLIDERS.filter(name => components[name] !== undefined
  && !(name === 'line' && components.dynamicBody === undefined));

const isBody = c => c.transform !== undefined && (c.drawing === undefined || c.dynamicBody !== undefined);
const isPlace = c => c.transform !== undefined && (c.rope !== undefined || (!isBody(c) && c.drawing !== undefined));

// line width is a diameter, every other radius is a radius
const skinOf = (components, name) => {
  const v = num(read(components, name, name === 'line' ? 'width' : 'radius'));
  return Math.max(name === 'line' ? v / 2 : v, 0);
};

// where an offset / rotated collider sits inside its object, with the object's scale applied to the offset
const frameOf = (components, name, scale) => {
  const frame = shapeFrame(point(read(components, name, 'offset')), num(read(components, name, 'rotation')));
  if (frame && scale !== 1) {
    frame.x *= scale;
    frame.y *= scale;
  }
  return frame;
};

const colliderShape = (id, components, name, scale, cache) => {
  if (name === 'line') return cache.chain(id, components.line.points ?? [], flag(components, 'line', 'closed'), scale);
  if (name === 'polygon') {
    const polygon = components.polygon;
    return cache.polygon(id, polygon.points ?? [], polygon.starts, scale, frameOf(components, name, scale));
  }
  if (name === 'box') {
    return cache.box(id, numberOf(components, 'box', 'width') * scale, numberOf(components, 'box', 'height') * scale,
      frameOf(components, name, scale));
  }
  if (name === 'capsule') {
    return cache.capsule(id, numberOf(components, 'capsule', 'length') * scale, frameOf(components, name, scale));
  }
  const frame = frameOf(components, name, scale);
  return cache.disc(id, frame?.x ?? 0, frame?.y ?? 0);
};

// friction, bounce, softness and layers of a body or an edge (no layers: it touches nothing)
const setMaterial = (target, components) => {
  const has = components.collision !== undefined;
  target.friction = has ? numberOf(components, 'collision', 'friction', FRICTION) : FRICTION;
  target.bounce = has ? numberOf(components, 'collision', 'bounce', 0) : 0;
  target.softness = has ? numberOf(components, 'collision', 'softness', 0) : 0;
  target.layers = has ? numberOf(components, 'collision', 'layers', 1) : undefined;
};

// the solver point of one entity
const addBody = (scene, state, id, c, place, cache) => {
  const dynamic = c.rope ? undefined : c.dynamicBody;
  const body = {
    id,
    pos: point(read(c, 'transform', 'pos')),
    rotation: numberOf(c, 'transform', 'rotation'),
    fixed: dynamic ? flag(c, 'dynamicBody', 'lockPosition') : true,
  };
  if (dynamic) {
    body.simulated = true;
    body.mass = numberOf(c, 'dynamicBody', 'mass', 1);
    body.drag = numberOf(c, 'dynamicBody', 'drag', DRAG);
    body.angularDrag = numberOf(c, 'dynamicBody', 'angularDrag', ANGULAR_DRAG);
    if (c.worldFriction) {
      body.worldFriction = numberOf(c, 'worldFriction', 'force', WORLD_FRICTION);
      body.worldTurnFriction = numberOf(c, 'worldFriction', 'turn', WORLD_TURN_FRICTION);
    }
  }
  if (place) body.place = true;
  const colliders = collidersOf(c);
  if (colliders.length > 0) {
    body.anchorable = true;
    const scale = scaleOf(scene, id);
    body.radius = skinOf(c, colliders[0]) * scale;
    setMaterial(body, c);
    body.senses = c.sensor === undefined ? undefined : numberOf(c, 'sensor', 'watches', 1);
    const shape = combineShapes(colliders.map(name => ({
      shape: colliderShape(id, c, name, scale, cache), radius: skinOf(c, name) * scale,
    })));
    if (shape.runs.length > 0) body.hulls = shape.runs;
    if (shape.radii !== undefined) body.radii = shape.radii;
    if (shape.outline.length > 0) body.outline = shape.outline;
    if (shape.outlineRadii !== undefined) body.outlineRadii = shape.outlineRadii;
    if (shape.com.x !== 0 || shape.com.y !== 0) body.com = shape.com;
    if (dynamic && flag(c, 'dynamicBody', 'autoMass')) body.mass = shape.area * 10;
    if (dynamic && !flag(c, 'dynamicBody', 'lockRotation')) body.inertia = (body.mass ?? 1) * shape.inertiaPerMass;
  }
  state.points[id] = body;
};

/* ---------- static edges and the boundary ---------- */

// a line with no dynamicBody: scenery the others run into
const addStaticLine = (scene, state, id, c) => {
  const line = c.dynamicBody ? undefined : c.line;
  if (!(line && line.points?.length >= 2)) return;
  const scale = scaleOf(scene, id), rotation = numberOf(c, 'transform', 'rotation');
  const edge = {
    id,
    origin: state.points[id]?.pos,
    ...(rotation === 0 ? {} : { rotation }),
    points: scale === 1 ? line.points : line.points.map(p => ({ x: p.x * scale, y: p.y * scale })),
    closed: flag(c, 'line', 'closed'),
    radius: skinOf(c, 'line') * scale,
  };
  setMaterial(edge, c);
  state.edges[id] = edge;
};

// the frame as a view of this aspect ratio actually shows it (the authored rect when unknown)
const visibleRect = (viewport, aspect) => {
  const rect = {
    center: { x: viewport.rect?.center?.x ?? 0, y: viewport.rect?.center?.y ?? 0 },
    size: { x: Math.max(viewport.rect?.size?.x ?? 1, 0.01), y: Math.max(viewport.rect?.size?.y ?? 1, 0.01) },
  };
  if (!(aspect > 0) || !Number.isFinite(aspect)) return rect;
  const mode = ['fit', 'fill', 'width', 'height'].includes(viewport.mode) ? viewport.mode : 'fit';
  const byWidth = aspect / rect.size.x, byHeight = 1 / rect.size.y;
  const scale = mode === 'width' ? byWidth : mode === 'height' ? byHeight
    : mode === 'fill' ? Math.max(byWidth, byHeight) : Math.min(byWidth, byHeight);
  return { center: rect.center, size: { x: aspect / scale, y: 1 / scale } };
};

// boundary: a thick wall along each switched-on side of the viewport frame
const addBoundary = (scene, state, id, c, aspect) => {
  if (!c.boundary) return;
  const viewport = scene.entities[id]?.components.viewport;
  if (!viewport) return;
  const { center, size } = visibleRect(viewport, aspect);
  const min = { x: center.x - size.x / 2, y: center.y - size.y / 2 };
  const max = { x: center.x + size.x / 2, y: center.y + size.y / 2 };
  const radius = BOUNDARY_SINK * Math.min(max.x - min.x, max.y - min.y);
  const lo = { x: min.x - BOUNDARY_REACH, y: min.y - BOUNDARY_REACH };
  const hi = { x: max.x + BOUNDARY_REACH, y: max.y + BOUNDARY_REACH };
  const at = { bottom: min.y - radius, top: max.y + radius, left: min.x - radius, right: max.x + radius };
  for (const side of BOUNDARY_SIDES) {
    if (!flag(c, 'boundary', side)) continue;
    const points = side === 'bottom' || side === 'top'
      ? [{ x: lo.x, y: at[side] }, { x: hi.x, y: at[side] }]
      : [{ x: at[side], y: lo.y }, { x: at[side], y: hi.y }];
    const edge = { id: `${id}~boundary~${side}`, minted: true, points, radius };
    setMaterial(edge, c);
    edge.softness = 0;
    state.edges[edge.id] = edge;
  }
};

/* ---------- ropes ---------- */

const RIGID_LINK = { useMin: true, min: 0, useMax: true, max: 0, mode: 'authored' };

// a rope is a row of capsules, linked end to end, with bend springs when it is stiff
const addRope = (scene, state, id, c, cache) => {
  const rope = c.rope;
  if (!rope) return;
  const scale = scaleOf(scene, id), origin = state.points[id]?.pos ?? { x: 0, y: 0 };
  const layout = ropeLayout(rope);
  if (layout.segments.length === 0) return;
  const step = layout.length * scale, radius = numberOf(c, 'rope', 'radius') * scale;
  const material = {};
  setMaterial(material, c);
  const { friction, bounce, softness, layers } = material;
  const drag = numberOf(c, 'rope', 'drag', DRAG), angularDrag = numberOf(c, 'rope', 'angularDrag', ANGULAR_DRAG);
  const shape = cache.capsule(id, step);
  const count = layout.segments.length;
  const area = shape.area + shape.perimeter * radius + Math.PI * radius * radius;
  // every segment weighs the same: the capsules of the whole rope, shared out
  const mass = (area + shape.perimeter * radius * (count - 1)) * 10 / count;
  const inertia = mass * shape.inertiaPerMass(radius);
  const stretch = {
    compliance: ropeCompliance(numberOf(c, 'rope', 'softness')), damping: numberOf(c, 'rope', 'damping', DAMPING),
  };
  const stiff = flag(c, 'rope', 'stiff'), straight = read(c, 'rope', 'bendTo') === 'straight';
  const bending = {
    compliance: numberOf(c, 'rope', 'bendSoftness'), damping: numberOf(c, 'rope', 'bendDamping', DAMPING),
  };
  const selfCollide = flag(c, 'rope', 'selfCollide');
  // segments this close to each other never collide
  const reach = selfCollide ? Math.max(1, Math.ceil(2 * radius / Math.max(step, 1e-6))) : count;

  for (const [i, segment] of layout.segments.entries()) {
    const sid = segmentId(id, i);
    state.points[sid] = {
      id: sid, minted: true, simulated: true, anchorable: true,
      pos: { x: origin.x + segment.pos.x * scale, y: origin.y + segment.pos.y * scale },
      rotation: segment.rotation, mass, inertia, radius, friction, bounce, softness, layers, drag, angularDrag,
      hulls: shape.runs,
    };
    if (i === 0) continue;
    const joint = `${sid}~j`;
    state.links[joint] = {
      ...RIGID_LINK, ...stretch, id: joint, minted: true, aId: segmentId(id, i - 1), bId: sid,
      aAt: { x: step / 2, y: 0 }, bAt: { x: -step / 2, y: 0 },
    };
    if (stiff) {
      const bend = `${sid}~b`;
      state.twists[bend] = {
        id: bend, aId: segmentId(id, i - 1), bId: sid, limit: true, min: 0, max: 0,
        rest: straight ? 0 : (layout.rest[i]?.rotation ?? 0) - (layout.rest[i - 1]?.rotation ?? 0),
        ...bending,
      };
    }
  }
  for (let i = 0; i + 1 < count; i++) {
    const group = [];
    for (let j = i; j <= i + reach && j < count; j++) group.push(segmentId(id, j));
    if (group.length > 1) (state.noContact ??= []).push(group);
    if (!selfCollide) break;
  }
};

/* ---------- joints and constraints ---------- */

const bodyRef = (state, id) => (id !== undefined && state.points[id] ? id : undefined);
const segmentCount = (scene, id) => {
  const rope = scene.entities[id]?.components.rope;
  return rope ? ropeLayout(rope).segments.length : 0;
};

// which point a joint part holds, and where on it (scaled): a rope part resolves to one of its segments
const partTarget = (scene, state, part) => {
  const id = part.body;
  if (id === undefined) return { id: undefined, at: undefined };
  const scale = scaleOf(scene, id);
  if (part.along === undefined) return { id: bodyRef(state, id), at: scaled(part.at, scale) };
  const rope = scene.entities[id]?.components.rope;
  const spot = rope && ropeSpot(rope, part.along);
  return spot ? { id: bodyRef(state, segmentId(id, spot.segment)), at: scaled(spot.at, scale) }
    : { id: undefined, at: undefined };
};

// a pinJoint's parts: at most two, each body once, at most one "world"
const namesBody = part => part.body !== '' && part.body !== undefined;
const jointParts = (joint) => {
  const out = [];
  for (const part of joint?.parts ?? []) {
    if (out.length >= 2) break;
    if (namesBody(part) ? out.some(p => p.body === part.body) : out.some(p => !namesBody(p))) continue;
    out.push(part);
  }
  return out;
};
const worldPart = joint => jointParts(joint).find(p => !namesBody(p));

// the fixed point standing for "the world" in a joint
const worldPoint = (scene, state, id) => {
  const at = worldPart(scene.entities[id]?.components.pinJoint)?.at;
  if (at === undefined) return undefined;
  const pid = `${id}~at`;
  state.points[pid] = { id: pid, pos: at, fixed: true, minted: true };
  return pid;
};

// aAt / bAt of a link, when given
const linkEnd = (scene, state, c, prop, pid) => {
  const at = read(c, 'link', prop);
  if (at === undefined || !state.points[pid]?.anchorable) return {};
  return { [prop]: scaled(point(at), scaleOf(scene, pid)) };
};

// link, with its motor (linkDrive) and its friction (linkFriction) as pistons
const addLink = (scene, state, id, c) => {
  const a = bodyRef(state, ref(read(c, 'link', 'a'))), b = bodyRef(state, ref(read(c, 'link', 'b')));
  if (!(a && b)) return;
  const ends = () => ({ ...linkEnd(scene, state, c, 'aAt', a), ...linkEnd(scene, state, c, 'bAt', b) });
  state.links[id] = {
    id, aId: a, bId: b, ...ends(),
    param: numberOf(c, 'link', 'length'),
    compliance: numberOf(c, 'link', 'softness'),
    damping: numberOf(c, 'link', 'damping', DAMPING),
    mode: editMode(read(c, 'link', 'mode')),
    useMin: flag(c, 'link', 'useMin'), min: numberOf(c, 'link', 'min'),
    useMax: flag(c, 'link', 'useMax'), max: numberOf(c, 'link', 'max'),
  };
  const piston = { aId: a, bId: b, ...ends() };
  if (c.linkDrive) {
    state.pistons[id] = {
      ...piston, id, speed: numberOf(c, 'linkDrive', 'speed'), force: numberOf(c, 'linkDrive', 'force', 10),
    };
  }
  if (c.linkFriction) {
    const pid = `${id}~friction0`;
    state.pistons[pid] = { ...piston, id: pid, speed: 0, force: numberOf(c, 'linkFriction', 'force', 1) };
  }
};

// a point that slides along the line through two others
const addPointOnLine = (state, id, c) => {
  const [p, a, b] = ['p', 'a', 'b'].map(k => bodyRef(state, ref(read(c, 'pointOnLine', k))));
  if (!(p && a && b)) return;
  state.pointsOnLine[id] = {
    id, pId: p, aId: a, bId: b, param: numberOf(c, 'pointOnLine', 't'),
    useMin: flag(c, 'pointOnLine', 'useMin'), tMin: numberOf(c, 'pointOnLine', 'tMin'),
    useMax: flag(c, 'pointOnLine', 'useMax'), tMax: numberOf(c, 'pointOnLine', 'tMax'),
  };
};

// the angle at p between a and b
const addAngle = (state, id, c) => {
  const [p, a, b] = ['p', 'a', 'b'].map(k => bodyRef(state, ref(read(c, 'angle', k))));
  if (!(p && a && b)) return;
  state.angles[id] = {
    id, pId: p, aId: a, bId: b,
    limit: flag(c, 'angle', 'limit'), min: numberOf(c, 'angle', 'min'), max: numberOf(c, 'angle', 'max'),
    mode: editMode(read(c, 'angle', 'mode')),
    compliance: numberOf(c, 'angle', 'softness'), damping: numberOf(c, 'angle', 'damping', DAMPING),
  };
};

// bend: the range of the turn between the two parts of a pin
const addBend = (state, id, c, parts, aId, bId, oneWay) => {
  const aAngle = parts.find(p => p.body === parts[0].body)?.angle ?? 0;
  const bAngle = (parts.length > 1 ? parts.find(p => p.body === parts[1].body)?.angle
    : worldPart(c.pinJoint)?.angle) ?? 0;
  const offset = numberOf(c, 'bend', 'offset');
  state.twists[id] = {
    id, aId, bId, limit: true, ...oneWay,
    min: numberOf(c, 'bend', 'min') + offset, max: numberOf(c, 'bend', 'max') + offset,
    aAngle, bAngle, rest: aAngle - bAngle,
    compliance: numberOf(c, 'bend', 'softness'), damping: numberOf(c, 'bend', 'damping', DAMPING),
    mode: editMode(read(c, 'bend', 'mode')), jointId: id,
  };
};

// motor and turnFriction: every other part turned (or braked) against the first; the world counts as a part here
const addTurners = (scene, state, id, c, oneWay, turnFriction) => {
  const all = jointParts(c.pinJoint);
  const pointOf = part => (namesBody(part) ? partTarget(scene, state, part).id : worldPoint(scene, state, id));
  const first = all.length > 0 ? pointOf(all[0]) : undefined;
  const others = [];
  for (let i = 1; first !== undefined && i < all.length; i++) {
    const pid = pointOf(all[i]);
    if (pid && pid !== first) others.push(pid);
  }
  if (first === undefined) return;
  if (c.motor) {
    const speed = numberOf(c, 'motor', 'speed'), torque = numberOf(c, 'motor', 'torque', 1);
    others.forEach((pid, i) => {
      const mid = `${id}~motor${i}`;
      state.motors[mid] = { id: mid, aId: first, bId: pid, speed, torque, ...oneWay };
    });
  }
  if (turnFriction > 0) {
    others.forEach((pid, i) => {
      const mid = `${id}~friction${i}`;
      state.motors[mid] = { id: mid, aId: first, bId: pid, speed: 0, torque: turnFriction, ...oneWay };
    });
  }
};

// pinJoint: a link of length zero between its two parts, plus bend, motor and frictions
const addPinJoint = (scene, state, id, c) => {
  const soft = {
    compliance: numberOf(c, 'pinJoint', 'softness'), damping: numberOf(c, 'pinJoint', 'damping', DAMPING),
  };
  const parts = jointParts(c.pinJoint).filter(namesBody);
  const a = parts.length > 0 ? partTarget(scene, state, parts[0]).id : undefined;
  const oneWay = parts.length > 1 && flag(c, 'pinJoint', 'oneWay') ? { oneWay: true } : {};
  const slideFriction = numberOf(c, 'pinJoint', 'slideFriction');
  const b = parts.length > 1 ? partTarget(scene, state, parts[1])
    : { id: worldPoint(scene, state, id), at: undefined };
  if (!a) return;
  let linked = false;
  if (b.id !== undefined) {
    const ends = {
      id, aId: a, bId: b.id, aAt: partTarget(scene, state, parts[0]).at,
      ...(b.at === undefined ? {} : { bAt: b.at }),
    };
    state.links[id] = { ...RIGID_LINK, ...soft, ...ends, ...oneWay, jointId: id };
    if (slideFriction > 0) {
      const pid = `${id}~friction0`;
      state.pistons[pid] = { ...ends, ...oneWay, id: pid, speed: 0, force: slideFriction };
    }
    linked = true;
  }
  // a pin on a rope: what it joins does not collide with the rope (or each other)
  if (parts.some(p => p.along !== undefined)) {
    const group = [];
    for (const part of parts) {
      const body = part.body;
      if (body === undefined) continue;
      const count = part.along === undefined ? 0 : segmentCount(scene, body);
      if (count === 0) {
        const pid = bodyRef(state, body);
        if (pid) group.push(pid);
        continue;
      }
      for (let i = 0; i < count; i++) {
        const pid = bodyRef(state, segmentId(body, i));
        if (pid) group.push(pid);
      }
    }
    if (group.length > 1) (state.noContact ??= []).push(group);
  }
  if (c.bend && b.id !== undefined && flag(c, 'bend', 'limit')) addBend(state, id, c, parts, a, b.id, oneWay);
  // one part and nowhere to hold it: the joint stays as a mark on the body
  if (!linked) {
    const at = partTarget(scene, state, parts[0]).at;
    state.links[id] = {
      ...RIGID_LINK, ...soft, id, jointId: id, useMin: false, useMax: false, aId: a, bId: a, aAt: at, bAt: at,
    };
  }
  const turnFriction = numberOf(c, 'pinJoint', 'turnFriction');
  if (c.motor || turnFriction > 0) addTurners(scene, state, id, c, oneWay, turnFriction);
};

// collision groups: the members of one set pass through each other
const addCollisionGroups = (scene, state) => {
  const sets = new Map();
  for (const e of entitiesOf(scene)) if (e.components.collisionGroup !== undefined) sets.set(e.id, []);
  for (const id in scene.entities) {
    for (const group of scene.entities[id]?.components.collision?.groups ?? []) sets.get(group)?.push(id);
  }
  for (const members of sets.values()) {
    const touching = members.filter(id => (state.points[id]?.layers ?? 0) !== 0);
    if (touching.length > 1) (state.noContact ??= []).push(touching);
  }
};

/* ---------- the whole scene ---------- */

// the scene as solver state, before hands and pushes (his Tg)
const sceneState = (scene, cache, aspect) => {
  const state = {
    points: {}, links: {}, pointsOnLine: {}, angles: {}, twists: {}, motors: {}, pistons: {}, edges: {},
  };
  const joints = [];
  // first every body, so joints can be resolved against them
  for (const entity of entitiesOf(scene)) {
    const { id, components: c } = entity;
    if (c.link || c.pointOnLine || c.angle || c.pinJoint || c.bend) joints.push(entity);
    const place = isPlace(c);
    if (isBody(c) || place) addBody(scene, state, id, c, place, cache);
    addStaticLine(scene, state, id, c);
    addBoundary(scene, state, id, c, aspect);
    addRope(scene, state, id, c, cache);
  }
  for (const { id, components: c } of joints) {
    if (c.link) addLink(scene, state, id, c);
    if (c.pointOnLine) addPointOnLine(state, id, c);
    if (c.angle) addAngle(state, id, c);
    if (c.pinJoint) addPinJoint(scene, state, id, c);
  }
  addCollisionGroups(scene, state);
  return state;
};

/* ---------- hands and pointer pushes ---------- */

// one hand: a fixed point under the pointer, a soft link to the press spot, maybe a spring on the facing
const addHand = (state, pid, hand, index) => {
  const body = state.points[pid];
  if (!body) return;
  const at = hand.at ?? { x: 0, y: 0 }, pos = { x: hand.pos.x, y: hand.pos.y };
  const id = `${pid}#drag${index}`;
  state.points[id] = { id, pos, fixed: true, from: pos };
  const mass = Math.max(MIN_MASS, body.mass ?? 1);
  const softness = Math.max(hand.facingSoftness, 0), give = complianceToSoftness(softness);
  if (hand.holdFacing && give < 1) {
    state.twists[id] = {
      id, aId: id, bId: pid, rest: hand.facing ?? 0, limit: true, min: 0, max: 0,
      compliance: softness * FACING_GIVE / mass, damping: (hand.facingDamping ?? 1) * (1 - give),
    };
  }
  state.links[id] = {
    id, aId: id, bId: pid, bAt: { x: at.x, y: at.y },
    compliance: grabCompliance(mass), damping: GRAB_DAMPING, grip: true,
  };
};

// what the draggable components say is held (his draggable system picks the hands; this only reads them)
const addHands = (scene, state) => {
  for (const { id, components } of entitiesOf(scene)) {
    const drag = components.draggable;
    if (!drag?.held) continue;
    const holdFacing = drag.holdFacing === true;
    const facingSoftness = num(drag.facingSoftness, softnessToCompliance(GRAB_SOFTNESS));
    const facingDamping = num(drag.facingDamping, 1);
    for (const [i, hand] of (drag.hands ?? []).filter(h => h.held).entries()) {
      const target = components.rope === undefined ? id : segmentId(id, num(hand.part));
      addHand(state, target, {
        pos: point(hand.grab), at: point(hand.at), facing: num(hand.facing), holdFacing, facingSoftness, facingDamping,
      }, i);
    }
  }
};

// avoidsPointer: a one-sided spring that keeps each pointer at least `radius` away
const addPointerPushes = (scene, state, pointers) => {
  if (pointers.length === 0) return;
  for (const { id, components } of entitiesOf(scene)) {
    const avoid = components.avoidsPointer;
    if (avoid === undefined) continue;
    const body = state.points[id];
    if (!body) continue;
    const scale = scaleOf(scene, id), radius = Math.max(num(avoid.radius, PUSH_RADIUS), 0) * scale;
    if (radius <= 0) continue;
    const center = point(avoid.center), bAt = { x: center.x * scale, y: center.y * scale };
    for (const pointer of pointers) {
      const pid = `${id}#push${pointer.id}`;
      state.points[pid] = { id: pid, pos: { x: pointer.pos.x, y: pointer.pos.y }, fixed: true };
      state.links[pid] = {
        id: pid, aId: pid, bId: id, bAt,
        compliance: radius / (PUSH_STIFFNESS * Math.max(MIN_MASS, body.mass ?? 1)), damping: PUSH_DAMPING,
        useMin: true, min: radius, useMax: false, max: 0,
      };
    }
  }
};

// bodies an editor holds rigidly while the scene plays; `previous` carries where each was last tick
const holdBodies = (state, held, previous) => {
  const now = {};
  for (const grip of held) {
    const body = state.points[grip.id];
    if (!body) continue;
    const pos = grip.pos ?? body.pos, before = previous[grip.id];
    now[grip.id] = { x: pos.x, y: pos.y };
    body.fixed = true;
    body.inertia = 0;
    const offset = turned(body, grip.at);
    body.from = before ? { x: before.x - offset.x, y: before.y - offset.y } : { x: body.pos.x, y: body.pos.y };
    body.pos = { x: pos.x - offset.x, y: pos.y - offset.y };
  }
  return now;
};

/* ---------- writing back ---------- */

export const writeTransforms = (scene, state) => {
  for (const id in state.points) {
    const transform = scene.entities[id]?.components.transform;
    if (!transform || state.points[id].place) continue;
    transform.pos = { x: state.points[id].pos.x, y: state.points[id].pos.y };
    const rotation = state.points[id].rotation;
    if (rotation !== undefined) transform.rotation = rotation;
  }
};

// each rope's segments, saved in its own frame (unscaled)
export const writeRopePoses = (scene, state) => {
  for (const id in scene.entities) {
    const rope = scene.entities[id]?.components.rope;
    if (!rope) continue;
    const scale = scaleOf(scene, id), origin = state.points[id]?.pos ?? { x: 0, y: 0 };
    const count = ropeLayout(rope).segments.length;
    const pose = rope.pose ??= [];
    for (let i = 0; i < count; i++) {
      const segment = state.points[segmentId(id, i)];
      if (!segment) break;
      const x = (segment.pos.x - origin.x) / scale, y = (segment.pos.y - origin.y) / scale;
      const saved = pose[i];
      if (saved) {
        saved.pos.x = x;
        saved.pos.y = y;
        saved.rotation = segment.rotation ?? 0;
      } else pose[i] = { pos: { x, y }, rotation: segment.rotation ?? 0 };
    }
    if (pose.length > count) pose.length = count;
  }
};

// his editor's extra write-back, for "dynamic" ranges it has re-measured; the playing tick does NOT call it
export const writeRanges = (scene, state) => {
  for (const id in state.links) {
    const solved = state.links[id], link = scene.entities[id]?.components.link;
    if (!link) continue;
    if (solved.param !== undefined) link.length = solved.param;
    if (editMode(solved.mode) === 'dynamic') {
      link.min = solved.min ?? 0;
      link.max = solved.max ?? 0;
    }
  }
  for (const id in state.angles) {
    const solved = state.angles[id], angle = scene.entities[id]?.components.angle;
    if (angle && editMode(solved.mode) === 'dynamic') {
      angle.min = solved.min;
      angle.max = solved.max;
    }
  }
  for (const id in state.twists) {
    const solved = state.twists[id], bend = scene.entities[id]?.components.bend;
    if (bend && editMode(solved.mode) === 'dynamic') {
      bend.min = solved.min ?? 0;
      bend.max = solved.max ?? 0;
    }
  }
};

/* ---------- the system ---------- */

export function createPhysics({ solver, substeps = SUBSTEPS }) {
  const cache = createShapeCache();
  let written = {}, held = {};

  // the exact object the solver receives this tick
  function build(scene, settings, env = {}) {
    const state = sceneState(scene, cache, env.aspect);
    cache.endPass();
    addHands(scene, state);
    addPointerPushes(scene, state, env.pointers ?? []);
    // collision sounds need the solver to report impacts
    if (entitiesOf(scene).some(e => e.components.collisionSound !== undefined)) state.watchImpacts = true;
    return state;
  }

  function step(scene, settings, dt = DT, env = {}) {
    const state = build(scene, settings, env);
    solver.sync(state);
    held = holdBodies(state, env.held ?? [], held);
    // a body something else moved since the last tick is moved in the solver, keeping its velocity
    for (const id in state.points) {
      const pos = state.points[id].pos, last = written[id];
      if (!last || last.x !== pos.x || last.y !== pos.y) solver.teleport(id, pos);
    }
    const forces = {}, torques = {}, pushed = [];
    for (const { id, components } of entitiesOf(scene)) {
      if (components.force === undefined) continue;
      pushed.push(components.force);
      forces[id] = point(components.force.force);
      torques[id] = num(components.force.torque);
    }
    solver.step(state, dt, Number(settings?.gravity ?? GRAVITY), forces, torques, substeps);
    const impacts = solver.impacts(), overlaps = solver.overlaps();
    writeTransforms(scene, state);
    writeRopePoses(scene, state);
    for (const force of pushed) {
      force.applied = point(force.force);
      force.appliedTorque = num(force.torque);
      force.force = { x: 0, y: 0 };
      force.torque = 0;
    }
    const next = {};
    for (const id in state.points) next[id] = { x: state.points[id].pos.x, y: state.points[id].pos.y };
    written = next;
    return { impacts, overlaps };
  }

  function reset() {
    solver.reset();
    cache.clear();
    written = {};
    held = {};
  }

  return { build, step, reset };
}
