// Rigid bodies for letter-world: a port of the solver of the "draw" physics engine,
// used with its author's permission. It keeps his algorithm and his order of floating-point work, so it gives the
// same numbers as the original. Do not reorder sums or products here without running the solver tests.
//
// STATE (read at every tick, written back at its end):
//   points        { id: body } a rigid body: pos {x,y}, rotation, fixed, mass, inertia, drag, angularDrag,
//                 radius, radii (one per hull), hulls (convex pieces, arrays of {x,y} in body space),
//                 com {x,y} (centre of mass in body space), friction, bounce, softness, layers, senses,
//                 from (where a moving fixed body was last tick), worldFriction, worldTurnFriction
//   links         aId, bId, aAt, bAt (anchors), useMin, min, useMax, max, grip, oneWay, compliance, damping
//   pointsOnLine  pId, aId, bId, pAt, aAt, bAt, useMin, tMin, useMax, tMax
//   angles        pId, aId, bId, pAt, aAt, bAt, limit, min, max, compliance, damping
//   twists        aId, bId, limit, min, max, rest, oneWay, compliance, damping
//   motors        aId, bId, speed, torque, oneWay
//   pistons       aId, bId, aAt, bAt, speed, force, oneWay
//   edges         { id: { points, closed, radius, friction, bounce, softness, layers, origin, rotation } }
//   noContact     [ [id, id, ...], ... ] groups whose bodies do not touch each other
//   watchImpacts  true to collect new touches (see impacts())
//
// UNITS: metres and seconds. Angles are degrees in the state and radians inside. y points up and a
// positive `gravity` pulls toward -y.
//
// ORDER OF WORK IN A TICK (step = begin + substeps x substep + end):
//   begin    sync bodies, read bodies, read joints into flat arrays, read hulls, guess how far each hull
//            will move, broadphase into body-body contact pairs, pick the edge segments that may be hit
//   substep  integrate, world friction, move moving fixed bodies, links, points on line, angles, twists,
//            motors, pistons, body-body contacts, body-edge contacts
//   end      sensor overlaps, write pos and rotation back into state.points
//
// HOST ACCESS (between substeps, for example to add letter-body contacts after substep()):
//   count(), index(id), x, y, px, py, angle, pangle, invMass, invInertia and hulls.*
// x,y is the centre of mass now and px,py one substep ago, so (x - px) / h is the velocity. angle and
// pangle work the same way, in radians. To push a body, move x,y (and angle); to change only its speed,
// move px,py (and pangle). The getters return the current typed arrays; they are replaced when bodies are
// added or removed (inside begin) or when more room is needed, so read them again after each begin.
// A hull point in the world is: body position + rotate(angle, lx, ly), then grown by the hull radius.

// ---------------------------------------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------------------------------------

const DEFAULT_DRAG = 0.3; // linear air drag, 1/s
const DEFAULT_ANGULAR_DRAG = 0.1; // turning air drag, 1/s
const MIN_MASS = 0.001; // kg
const DEFAULT_MASS = 1; // kg
const DEFAULT_FRICTION = 0.5; // no unit
const DEFAULT_DAMPING = 0.2; // damping ratio of soft joints, no unit
const DEFAULT_MOTOR_TORQUE = 1; // N m
const DEFAULT_PISTON_FORCE = 10; // N
const SOFTNESS_GRAVITY = 9.81; // m/s2, sets how stiff soft contacts are (not the world's gravity)
const SOFT_SHARE = 0.5; // share of the softness depth that a contact may sink
const SPARE = 1e-6; // kept back from the room a pair has to spare: far above any rounding, far below any size
const BOUNCE_THRESHOLD = 0.08; // m/s, slower hits do not bounce
const SENSOR_MARGIN = 0.001; // m, how close counts as an overlap
const EDGE_CHUNK = 16; // edge segments per bounding box
const DEFAULT_SUBSTEPS = 32; // substeps per tick
const DEFAULT_STEP = 1 / 60; // s, the tick that velocity() and setVelocity() assume
const POINT_HULL = [[{ x: 0, y: 0 }]]; // hull of a body without hulls: a disc around its centre
const DEG_PER_RAD = 180 / Math.PI;
const RAD_PER_DEG = Math.PI / 180;

// ---------------------------------------------------------------------------------------------------------
// Small readers of the state
// ---------------------------------------------------------------------------------------------------------

const readDrag = b => Math.max(0, b.drag ?? DEFAULT_DRAG);
const readWorldFriction = b => Math.max(0, b.worldFriction ?? 0);
const readWorldTurnFriction = b => Math.max(0, b.worldTurnFriction ?? 0);
const readAngularDrag = b => Math.max(0, b.angularDrag ?? DEFAULT_ANGULAR_DRAG);
const readMass = b => Math.max(MIN_MASS, b.mass ?? DEFAULT_MASS);
const readRadius = b => Math.max(0, b.radius ?? 0);
const readMaxRadius = b => {
  let max = readRadius(b);
  const radii = b.radii;
  if (radii === undefined) return max;
  for (const r of radii) if (r > max) max = r;
  return max;
};
const readRotation = b => b.rotation ?? 0;
// furthest hull point from the centre of mass (m)
const readReach = b => {
  const hulls = b.hulls, com = b.com;
  if (hulls === undefined) return com ? Math.hypot(com.x, com.y) : 0;
  const cx = com ? com.x : 0, cy = com ? com.y : 0;
  let max = 0;
  for (const hull of hulls) {
    for (const p of hull) {
      const dx = p.x - cx, dy = p.y - cy, d2 = dx * dx + dy * dy;
      if (d2 > max) max = d2;
    }
  }
  return Math.sqrt(max);
};
const readInvInertia = b => {
  const inertia = b.inertia ?? 0;
  return inertia > 0 ? 1 / inertia : 0;
};
const readFriction = b => Math.max(0, b.friction ?? DEFAULT_FRICTION);
const readBounce = b => Math.max(0, b.bounce ?? 0);
const readSoftness = b => Math.max(0, b.softness ?? 0);
const readCompliance = j => Math.max(0, j.compliance ?? 0);
const readDamping = d => Math.max(0, d ?? DEFAULT_DAMPING);
const hasRange = link => link.useMin === true || link.useMax === true;
const masksMeet = (a, b) => ((a ?? 0) & (b ?? 0)) !== 0;

// ---------------------------------------------------------------------------------------------------------
// Small maths
// ---------------------------------------------------------------------------------------------------------

const wrap180 = deg => (deg >= -180 && deg < 180 ? deg : ((deg + 180) % 360 + 360) % 360 - 180);
const wrap360 = deg => (deg > 0 && deg < 360 ? deg : deg >= -360 && deg < 0 ? deg + 360 : (deg % 360 + 360) % 360);
// part of the velocity error that a damped soft joint takes away (0 = no damping)
const dampingGain = (damping, compliance, invMass, h) => {
  if (damping <= 0 || compliance <= 0 || invMass <= 0) return 0;
  const omega = Math.sqrt(invMass / compliance);
  return Math.expm1(2 * damping * omega * h) * (1 + compliance / (h * h * invMass));
};

// ---------------------------------------------------------------------------------------------------------
// Geometry (also used by the host)
// ---------------------------------------------------------------------------------------------------------

// Where on segment a-b the point p is closest: 0 at a, 1 at b.
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  if (len2 < 1e-12) return 0;
  const t = ((px - ax) * dx + (py - ay) * dy) / len2;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

// Squared distance between segment a-b and segment c-d. out[0], out[1] get the closest place on each (0..1).
export function segmentSegmentDistance2(ax, ay, bx, by, cx, cy, dx, dy, out) {
  const ux = bx - ax, uy = by - ay, vx = dx - cx, vy = dy - cy, wx = ax - cx, wy = ay - cy;
  const uu = ux * ux + uy * uy, vv = vx * vx + vy * vy, vw = vx * wx + vy * wy;
  let s = 0, t = 0;
  if (uu < 1e-12) {
    t = vv < 1e-12 ? 0 : vw / vv;
  } else {
    const uw = ux * wx + uy * wy;
    if (vv < 1e-12) {
      s = -uw / uu;
    } else {
      const uv = ux * vx + uy * vy, den = uu * vv - uv * uv;
      s = den > 1e-12 ? (uv * vw - uw * vv) / den : 0;
      s = s < 0 ? 0 : s > 1 ? 1 : s;
      t = (uv * s + vw) / vv;
      if (t < 0) {
        t = 0;
        s = -uw / uu;
      } else if (t > 1) {
        t = 1;
        s = (uv - uw) / uu;
      }
    }
  }
  s = s < 0 ? 0 : s > 1 ? 1 : s;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  out[0] = s;
  out[1] = t;
  const ex = wx + s * ux - t * vx, ey = wy + s * uy - t * vy;
  return ex * ex + ey * ey;
}

// Best separating edge of polygon a against polygon b: returns the gap (negative = overlap) and puts the
// edge index in out[0]. Stops early once the gap is above maxSep. The lowest point of b is found by
// walking from the one of the previous edge.
function maxSeparation(ax, ay, na, bx, by, nb, out, maxSep) {
  let best = -Infinity, bestEdge = 0, low = 0;
  for (let i = 0; i < na; i++) {
    const j = (i + 1) % na, ex = ax[j] - ax[i], ey = ay[j] - ay[i], len = Math.sqrt(ex * ex + ey * ey);
    if (len < 1e-12) continue;
    const nx = ey / len, ny = -ex / len;
    let min = bx[low] * nx + by[low] * ny;
    for (;;) {
      const next = low + 1 === nb ? 0 : low + 1, d = bx[next] * nx + by[next] * ny;
      if (d >= min) break;
      min = d;
      low = next;
    }
    for (;;) {
      const prev = low === 0 ? nb - 1 : low - 1, d = bx[prev] * nx + by[prev] * ny;
      if (d >= min) break;
      min = d;
      low = prev;
    }
    const sep = min - (ax[i] * nx + ay[i] * ny);
    if (sep > best) {
      best = sep;
      bestEdge = i;
      if (best > maxSep) break;
    }
  }
  out[0] = bestEdge;
  return best;
}

// Contact between two convex shapes (points, segments or polygons), points counter-clockwise.
// Returns the number of contacts (0, 1 or 2). out = [nx, ny, then per contact: aX, aY, bX, bY]; the normal
// points from a to b. scratch needs room for one number.
export function convexContact(ax, ay, na, bx, by, nb, out, scratch, maxSep = Infinity) {
  if (na < 2 || nb < 2) {
    // one side is a single point: find the closest place on the other side
    const aIsPoly = na >= 2;
    const qx = aIsPoly ? bx[0] : ax[0], qy = aIsPoly ? by[0] : ay[0];
    const sx = aIsPoly ? ax : bx, sy = aIsPoly ? ay : by, n = aIsPoly ? na : nb;
    let best = Infinity, hitX = sx[0], hitY = sy[0], inside = n > 2;
    const edges = n < 3 ? Math.max(1, n - 1) : n;
    for (let i = 0; i < edges; i++) {
      const j = (i + 1) % n;
      const t = closestOnSegment(qx, qy, sx[i], sy[i], sx[j], sy[j]);
      const cx = sx[i] + t * (sx[j] - sx[i]), cy = sy[i] + t * (sy[j] - sy[i]);
      const d2 = (qx - cx) * (qx - cx) + (qy - cy) * (qy - cy);
      if (d2 < best) {
        best = d2;
        hitX = cx;
        hitY = cy;
      }
      if (inside) {
        const ex = sx[j] - sx[i], ey = sy[j] - sy[i];
        if ((qx - sx[i]) * ey - (qy - sy[i]) * ex > 0) inside = false;
      }
    }
    const dist = Math.sqrt(best);
    let nx = dist > 1e-9 ? (hitX - qx) / dist : 1, ny = dist > 1e-9 ? (hitY - qy) / dist : 0;
    if (inside) {
      nx = -nx;
      ny = -ny;
    }
    out[0] = aIsPoly ? -nx : nx;
    out[1] = aIsPoly ? -ny : ny;
    if (aIsPoly) {
      out[2] = hitX;
      out[3] = hitY;
      out[4] = qx;
      out[5] = qy;
    } else {
      out[2] = qx;
      out[3] = qy;
      out[4] = hitX;
      out[5] = hitY;
    }
    return 1;
  }
  // separating axis test from both sides
  const sepA = maxSeparation(ax, ay, na, bx, by, nb, scratch, maxSep);
  if (sepA > maxSep) return 0;
  const edgeA = scratch[0];
  const sepB = maxSeparation(bx, by, nb, ax, ay, na, scratch, maxSep);
  if (sepB > maxSep) return 0;
  const edgeB = scratch[0];
  // reference polygon (r) owns the best edge, the other one is the incident polygon (s)
  const flip = sepB > sepA;
  const rx = flip ? bx : ax, ry = flip ? by : ay, rn = flip ? nb : na;
  const sx = flip ? ax : bx, sy = flip ? ay : by, sn = flip ? na : nb;
  const r0 = flip ? edgeB : edgeA, r1 = (r0 + 1) % rn;
  const ex = rx[r1] - rx[r0], ey = ry[r1] - ry[r0], len = Math.sqrt(ex * ex + ey * ey) || 1;
  const tx = ex / len, ty = ey / len, nx = ty, ny = -tx;
  // incident edge: the one that faces the reference edge most
  let inc = 0, least = Infinity;
  for (let i = 0; i < sn; i++) {
    const j = (i + 1) % sn, dx = sx[j] - sx[i], dy = sy[j] - sy[i], l = Math.sqrt(dx * dx + dy * dy) || 1;
    const dot = dy / l * nx + -dx / l * ny;
    if (dot < least) {
      least = dot;
      inc = i;
    }
  }
  // cut the incident edge to the length of the reference edge
  const i0 = inc, i1 = (inc + 1) % sn;
  const u0 = ((sx[i0] - rx[r0]) * tx + (sy[i0] - ry[r0]) * ty) / len;
  const u1 = ((sx[i1] - rx[r0]) * tx + (sy[i1] - ry[r0]) * ty) / len;
  const lo = Math.max(0, Math.min(u0, u1)), hi = Math.min(1, Math.max(u0, u1)), span = u1 - u0;
  out[0] = flip ? -nx : nx;
  out[1] = flip ? -ny : ny;
  const two = hi - lo > 1e-9, count = two ? 2 : 1;
  for (let c = 0; c < count; c++) {
    const u = two ? (c === 0 ? lo : hi) : Math.min(1, Math.max(0, (lo + hi) / 2));
    let t = Math.abs(span) > 1e-12 ? (u - u0) / span : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = sx[i0] + t * (sx[i1] - sx[i0]), qy = sy[i0] + t * (sy[i1] - sy[i0]);
    const depth = (qx - rx[r0]) * nx + (qy - ry[r0]) * ny;
    const px = qx - depth * nx, py = qy - depth * ny;
    const k = 2 + c * 4;
    if (flip) {
      out[k] = qx;
      out[k + 1] = qy;
      out[k + 2] = px;
      out[k + 3] = py;
    } else {
      out[k] = px;
      out[k + 1] = py;
      out[k + 2] = qx;
      out[k + 3] = qy;
    }
  }
  return count;
}

// How far a contact pushes out in this substep, hard or soft.
//   softDepth  how deep the soft skin is (m), 0 for a hard contact
//   depth      overlap now (m); approach: how far the two closed in during this substep (m)
//   count      contacts that share the push
//   softK      9.81 h2 (m); softC: 2 h sqrt(9.81) (sqrt m), h = substep length
//   out[0] = total push, out[1] = part that adds no speed (also moves px,py), out[2] = part that does
export function contactPush(softDepth, depth, approach, count, out, softK, softC) {
  const room = softDepth > 0 ? softDepth - depth : 0;
  let push = depth, soft = false;
  if (room > 1e-9) {
    const damp = softC / Math.sqrt(room);
    const s = (depth * (softK / (softK + room)) + approach * (damp < 1 ? damp : 1)) / count;
    push = s < depth ? s : depth;
    if (push < 0) push = 0;
    soft = true;
  }
  const moving = soft ? push : approach > 0 ? (approach < push ? approach : push) : 0;
  out[0] = push;
  out[1] = push - moving;
  out[2] = moving;
}

// Copies into a longer typed array (used by the growing stores).
const growF = (old, size) => {
  const a = new Float64Array(size);
  a.set(old);
  return a;
};
const growI = (old, size) => {
  const a = new Int32Array(size);
  a.set(old);
  return a;
};

// ---------------------------------------------------------------------------------------------------------
// The solver
// ---------------------------------------------------------------------------------------------------------

export function createBodySolver() {
  // --- bodies (one slot each) ----------------------------------------------------------------------------
  let ids = [], indexOf = {}, posObjects = [];
  let x = new Float64Array(0), y = new Float64Array(0); // centre of mass (m)
  let px = new Float64Array(0), py = new Float64Array(0); // one substep ago
  let angle = new Float64Array(0), pangle = new Float64Array(0); // rad
  let comX = new Float64Array(0), comY = new Float64Array(0); // centre of mass in body space
  let invMass = new Float64Array(0), invInertia = new Float64Array(0);
  let dragKeep = new Float64Array(0), turnKeep = new Float64Array(0); // speed kept per substep
  let forceX = new Float64Array(0), forceY = new Float64Array(0); // outside force, m per substep2
  let torqueStep = new Float64Array(0); // outside torque, rad per substep2
  let worldFric = new Float64Array(0), worldTurnFric = new Float64Array(0); // speed lost per substep
  let moveDist = new Float64Array(0); // how far a moving fixed body goes this tick (m)
  let dynamicList = new Int32Array(0), dynamicCount = 0;
  let turningList = new Int32Array(0), turningCount = 0;
  let frictionList = new Int32Array(0), frictionCount = 0;
  let movingList = new Int32Array(0), movingCount = 0;
  let movingDx = new Float64Array(0), movingDy = new Float64Array(0);
  let firstHull = new Int32Array(0), hullsOfBody = new Int32Array(0);

  // --- links ---------------------------------------------------------------------------------------------
  let linkCap = 0, linkCount = 0, anyLinkAnchor = false;
  let linkA = new Int32Array(0), linkB = new Int32Array(0), linkOneWay = new Uint8Array(0), linkGrip = new Uint8Array(0);
  let linkMin = new Float64Array(0), linkMax = new Float64Array(0);
  let linkGain = new Float64Array(0), linkDen = new Float64Array(0);
  let linkCompliance = new Float64Array(0), linkDamping = new Float64Array(0);
  let linkAx = new Float64Array(0), linkAy = new Float64Array(0), linkBx = new Float64Array(0), linkBy = new Float64Array(0);

  // --- points on a line ----------------------------------------------------------------------------------
  let lineCap = 0, lineCount = 0, anyLineAnchor = false;
  let lineP = new Int32Array(0), lineA = new Int32Array(0), lineB = new Int32Array(0);
  let lineTMin = new Float64Array(0), lineTMax = new Float64Array(0);
  let linePx = new Float64Array(0), linePy = new Float64Array(0), lineAx = new Float64Array(0), lineAy = new Float64Array(0);
  let lineBx = new Float64Array(0), lineBy = new Float64Array(0);

  // --- three-point angles --------------------------------------------------------------------------------
  let angleCap = 0, angleCount = 0, anyAngleAnchor = false;
  let angleP = new Int32Array(0), angleA = new Int32Array(0), angleB = new Int32Array(0);
  let angleMin = new Float64Array(0), angleMax = new Float64Array(0); // degrees
  let angleCompliance = new Float64Array(0), angleDamping = new Float64Array(0);
  let anglePx = new Float64Array(0), anglePy = new Float64Array(0), angleAx = new Float64Array(0), angleAy = new Float64Array(0);
  let angleBx = new Float64Array(0), angleBy = new Float64Array(0);

  // --- twists --------------------------------------------------------------------------------------------
  let twistCap = 0, twistCount = 0;
  let twistA = new Int32Array(0), twistB = new Int32Array(0), twistOneWay = new Uint8Array(0);
  let twistMin = new Float64Array(0), twistMax = new Float64Array(0), twistRest = new Float64Array(0); // degrees
  let twistSpan = new Float64Array(0), twistGain = new Float64Array(0), twistDen = new Float64Array(0);

  // --- motors and pistons --------------------------------------------------------------------------------
  let motorCap = 0, motorCount = 0;
  let motorA = new Int32Array(0), motorB = new Int32Array(0), motorOneWay = new Uint8Array(0);
  let motorSpeed = new Float64Array(0), motorTorque = new Float64Array(0); // rad per substep, torque x h2
  let pistonCap = 0, pistonCount = 0, anyPistonAnchor = false;
  let pistonA = new Int32Array(0), pistonB = new Int32Array(0), pistonOneWay = new Uint8Array(0);
  let pistonSpeed = new Float64Array(0), pistonForce = new Float64Array(0); // m per substep, force x h2
  let pistonAx = new Float64Array(0), pistonAy = new Float64Array(0), pistonBx = new Float64Array(0), pistonBy = new Float64Array(0);

  // --- hulls (convex pieces of the bodies) ---------------------------------------------------------------
  let hullCap = 0, hullCount = 0, pointCount = 0;
  let hullBody = new Int32Array(0), hullStart = new Int32Array(0), hullSize = new Int32Array(0);
  let hullRadius = new Float64Array(0);
  let hullMargin = new Float64Array(0); // how far it may move this tick
  let hullReach = new Float64Array(0); // the body's furthest point from its centre of mass
  let hullCx = new Float64Array(0), hullCy = new Float64Array(0), hullBound = new Float64Array(0); // bounding circle
  let hullFriction = new Float64Array(0), hullBounce = new Float64Array(0), hullSoftness = new Float64Array(0);
  let hullLayers = new Int32Array(0), hullSenses = new Int32Array(0);
  let localX = new Float64Array(0), localY = new Float64Array(0); // hull points, from the centre of mass
  // broadphase helpers: bounding circle in the world, its reach, and the shift that joints will force
  let worldCx = new Float64Array(0), worldCy = new Float64Array(0), broadReach = new Float64Array(0);
  let shiftX = new Float64Array(0), shiftY = new Float64Array(0), sweep = new Float64Array(0);
  // hashed grid
  let gridCap = 0, bucketCap = 0;
  let cellX = new Int32Array(0), cellY = new Int32Array(0), bucketOf = new Int32Array(0), sorted = new Int32Array(0);
  let hullStill = new Uint8Array(0); // per hull: its body never moves and it senses nothing
  let bucketStart = new Int32Array(0), bucketCursor = new Int32Array(0);
  const excluded = new Set(); // body pairs that must not touch

  // --- body-body contact pairs ---------------------------------------------------------------------------
  let pairCap = 0, pairCount = 0;
  let pairHullA = new Int32Array(0), pairHullB = new Int32Array(0), pairBodyA = new Int32Array(0), pairBodyB = new Int32Array(0);
  let pairReach = new Float64Array(0), pairRadiusA = new Float64Array(0), pairRadiusB = new Float64Array(0);
  let pairFriction = new Float64Array(0), pairBounce = new Float64Array(0);
  let pairSoftA = new Float64Array(0), pairSoftB = new Float64Array(0);

  // --- sensor pairs --------------------------------------------------------------------------------------
  let senseCap = 0, senseCount = 0, anySenses = false;
  let senseHullA = new Int32Array(0), senseHullB = new Int32Array(0), senseFlags = new Int32Array(0); // 1: A senses B, 2: B senses A
  const sensed = new Set();

  // --- static edges --------------------------------------------------------------------------------------
  let chunkCap = 0;
  let chunkMinX = new Float64Array(0), chunkMinY = new Float64Array(0), chunkMaxX = new Float64Array(0), chunkMaxY = new Float64Array(0);
  let edgeCap = 0, edgeCount = 0; // hull-segment candidates
  let contactBody = new Int32Array(0), contactHull = new Int32Array(0), contactEdge = new Int32Array(0);
  let segAx = new Float64Array(0), segAy = new Float64Array(0), segBx = new Float64Array(0), segBy = new Float64Array(0);
  let contactReach = new Float64Array(0), contactRadius = new Float64Array(0);
  let contactFriction = new Float64Array(0), contactBounce = new Float64Array(0);
  let contactHullSoft = new Float64Array(0); // share of the hull radius
  let contactEdgeSoft = new Float64Array(0); // m
  const edgeIds = [];

  // --- touches and overlaps ------------------------------------------------------------------------------
  let touching = new Set(), touchedBefore = new Set();
  const impactList = [], overlapList = [];
  let fresh = true; // bodies were just rebuilt: report no impacts in this tick

  // --- values of the running tick ------------------------------------------------------------------------
  let lastSubsteps = DEFAULT_SUBSTEPS;
  let state = null, running = false;
  let h = 0, h2 = 0; // substep length (s) and its square
  let softK = 0, softC = 0; // see contactPush
  let bounceStep = 0; // bounce threshold, m per substep
  let gravityDrop = 0; // m per substep2, negative is down
  let watching = false;
  let anySoft = false, anyShapes = false, discsOnly = false;

  // --- work buffers --------------------------------------------------------------------------------------
  const push = new Float64Array(3); // contactPush result
  const closest = new Float64Array(2); // segmentSegmentDistance2 places
  const manifold = new Float64Array(10); // convexContact result
  const satScratch = new Float64Array(4);
  const anchorOut = new Float64Array(4); // [worldX, worldY, armX, armY]
  let aX = new Float64Array(8), aY = new Float64Array(8), bX = new Float64Array(8), bY = new Float64Array(8); // world points of two hulls
  // Each hull's points in the world, kept for as long as its body stays where it is (most hulls are tested
  // against many others between two moves, and most pairs do not touch). The numbers are worked out
  // exactly as a fresh test would.
  let worldX = new Float64Array(0), worldY = new Float64Array(0);        // per hull point
  let poseX = new Float64Array(0), poseY = new Float64Array(0), poseA = new Float64Array(0); // the body pose each hull was worked out for
  let pairAxis = new Int32Array(0); // per pair: the edge that last kept the two apart (i + 1 on a, −(i + 1) on b, 0 none)
  // A pair found apart with room to spare stays apart until its bodies have moved that much. Per body: the
  // path it has gone this tick (|dx| + |dy|) and how much it has turned, counted from the pose last seen.
  // Per pair: the room it had, the two bodies' path and turn at that moment, and the longest arm a turn has.
  let travel = new Float64Array(0), turned = new Float64Array(0);
  let seenX = new Float64Array(0), seenY = new Float64Array(0), seenA = new Float64Array(0);
  let pairSpare = new Float64Array(0), pairTravel = new Float64Array(0), pairTurn = new Float64Array(0), pairLever = new Float64Array(0);
  let hullFar = new Float64Array(0); // per hull: its farthest point from the body's centre
  // It only pays where many pairs are apart (in a tight pile nearly all touch): it is tried one tick in 16
  // and kept on while at least half of the pair visits were skipped. On or off, the numbers are the same.
  let spareOn = true, spareTick = 0, spareSkipped = 0, spareSeen = 0;

  // ---------------------------------------------------------------------------------------------------------
  // Bodies: keep the slots in step with state.points
  // ---------------------------------------------------------------------------------------------------------

  // New slots: bodies that stay keep their order and motion, new ones go to the end at rest.
  const rebuild = next => {
    const list = [];
    for (const id of ids) if (next.points[id]) list.push(id);
    for (const id in next.points) if (indexOf[id] === undefined) list.push(id);
    const n = list.length;
    const nx = new Float64Array(n), ny = new Float64Array(n), npx = new Float64Array(n), npy = new Float64Array(n);
    const na = new Float64Array(n), npa = new Float64Array(n), ncx = new Float64Array(n), ncy = new Float64Array(n);
    const npos = Array(n), nindex = {};
    for (let i = 0; i < n; i++) {
      const id = list[i], old = indexOf[id];
      if (old === undefined) {
        const pos = next.points[id].pos;
        nx[i] = pos.x;
        ny[i] = pos.y;
        npx[i] = pos.x;
        npy[i] = pos.y;
        const a = readRotation(next.points[id]) * RAD_PER_DEG;
        na[i] = a;
        npa[i] = a;
        npos[i] = { x: pos.x, y: pos.y };
      } else {
        nx[i] = x[old];
        ny[i] = y[old];
        npx[i] = px[old];
        npy[i] = py[old];
        na[i] = angle[old];
        npa[i] = pangle[old];
        ncx[i] = comX[old];
        ncy[i] = comY[old];
        npos[i] = posObjects[old];
      }
      nindex[id] = i;
    }
    x = nx;
    y = ny;
    px = npx;
    py = npy;
    angle = na;
    pangle = npa;
    comX = ncx;
    comY = ncy;
    posObjects = npos;
    ids = list;
    indexOf = nindex;
    fresh = true;
    invMass = new Float64Array(n);
    invInertia = new Float64Array(n);
    dragKeep = new Float64Array(n);
    worldFric = new Float64Array(n);
    worldTurnFric = new Float64Array(n);
    frictionList = new Int32Array(n);
    turnKeep = new Float64Array(n);
    forceX = new Float64Array(n);
    forceY = new Float64Array(n);
    torqueStep = new Float64Array(n);
    dynamicList = new Int32Array(n);
    turningList = new Int32Array(n);
    movingList = new Int32Array(n);
    movingDx = new Float64Array(n);
    movingDy = new Float64Array(n);
    moveDist = new Float64Array(n);
    firstHull = new Int32Array(n);
    hullsOfBody = new Int32Array(n);
  };

  const sync = next => {
    let changed = false;
    for (const id of ids) {
      if (!next.points[id]) {
        changed = true;
        break;
      }
    }
    if (!changed) {
      for (const id in next.points) {
        if (indexOf[id] === undefined) {
          changed = true;
          break;
        }
      }
    }
    if (changed) rebuild(next);
  };

  // ---------------------------------------------------------------------------------------------------------
  // Helpers of the tick
  // ---------------------------------------------------------------------------------------------------------

  const growHulls = used => {
    if (used < hullCap) return;
    hullCap = Math.max(16, used * 2);
    const n = hullCap;
    hullBody = growI(hullBody, n);
    hullStart = growI(hullStart, n);
    hullSize = growI(hullSize, n);
    hullRadius = growF(hullRadius, n);
    hullMargin = growF(hullMargin, n);
    hullReach = growF(hullReach, n);
    hullCx = growF(hullCx, n);
    hullCy = growF(hullCy, n);
    hullBound = growF(hullBound, n);
    hullFar = growF(hullFar, n);
    worldCx = growF(worldCx, n);
    worldCy = growF(worldCy, n);
    broadReach = growF(broadReach, n);
    shiftX = growF(shiftX, n);
    shiftY = growF(shiftY, n);
    sweep = growF(sweep, n);
    hullFriction = growF(hullFriction, n);
    hullBounce = growF(hullBounce, n);
    hullSoftness = growF(hullSoftness, n);
    hullLayers = growI(hullLayers, n);
    hullSenses = growI(hullSenses, n);
  };

  // World points of one hull into buffer a (slot 0) or b (slot 1); returns how many.
  const worldPoints = (slot, hull, bodyX, bodyY, bodyAngle) => {
    const start = hullStart[hull], n = hullSize[hull];
    if (slot === 0) {
      if (n > aX.length) {
        aX = new Float64Array(n * 2);
        aY = new Float64Array(n * 2);
      }
    } else if (n > bX.length) {
      bX = new Float64Array(n * 2);
      bY = new Float64Array(n * 2);
    }
    const ox = slot === 0 ? aX : bX, oy = slot === 0 ? aY : bY;
    const c = Math.cos(bodyAngle), s = Math.sin(bodyAngle);
    for (let i = 0; i < n; i++) {
      const lx = localX[start + i], ly = localY[start + i];
      ox[i] = bodyX + c * lx - s * ly;
      oy[i] = bodyY + s * lx + c * ly;
    }
    return n;
  };

  // Brings one hull's world points up to date with its body (call it when the pose it was worked out
  // for, poseX/poseY/poseA, is not the body's).
  const hullWorld = (hull, bodyX, bodyY, bodyAngle) => {
    poseX[hull] = bodyX;
    poseY[hull] = bodyY;
    poseA[hull] = bodyAngle;
    const c = Math.cos(bodyAngle), s = Math.sin(bodyAngle);
    for (let i = hullStart[hull], endAt = i + hullSize[hull]; i < endAt; i++) {
      const lx = localX[i], ly = localY[i];
      worldX[i] = bodyX + c * lx - s * ly;
      worldY[i] = bodyY + s * lx + c * ly;
    }
  };

  // maxSeparation on two hulls kept by hullWorld (a from sa, na points; b from sb, nb points).
  const hullSeparation = (sa, na, sb, nb, out, maxSep) => {
    let best = -Infinity, bestEdge = 0, low = 0;
    const WX = worldX, WY = worldY;
    for (let i = 0; i < na; i++) {
      const p0 = sa + i, p1 = i + 1 === na ? sa : p0 + 1, ex = WX[p1] - WX[p0], ey = WY[p1] - WY[p0], len = Math.sqrt(ex * ex + ey * ey);
      if (len < 1e-12) continue;
      const nx = ey / len, ny = -ex / len;
      let min = WX[sb + low] * nx + WY[sb + low] * ny;
      for (;;) {
        const next = low + 1 === nb ? 0 : low + 1, d = WX[sb + next] * nx + WY[sb + next] * ny;
        if (d >= min) break;
        min = d;
        low = next;
      }
      for (;;) {
        const prev = low === 0 ? nb - 1 : low - 1, d = WX[sb + prev] * nx + WY[sb + prev] * ny;
        if (d >= min) break;
        min = d;
        low = prev;
      }
      const sep = min - (WX[p0] * nx + WY[p0] * ny);
      if (sep > best) {
        best = sep;
        bestEdge = i;
        if (best > maxSep) break;
      }
    }
    out[0] = bestEdge;
    return best;
  };

  // convexContact for pair p's two hulls (both with 2 points or more, both up to date). The same answer,
  // number for number. A pair that was apart is first tried on the edge that kept it apart: if every
  // point of the other hull is still beyond maxSep of that edge, the full test would find that too.
  const hullContact = (p, ha, hb, out, maxSep) => {
    const sa = hullStart[ha], na = hullSize[ha], sb = hullStart[hb], nb = hullSize[hb];
    const WX = worldX, WY = worldY;
    const axis = pairAxis[p];
    if (axis !== 0) {
      const onA = axis > 0, own = onA ? sa : sb, n = onA ? na : nb, i = (onA ? axis : -axis) - 1;
      const p0 = own + i, p1 = i + 1 === n ? own : p0 + 1, ex = WX[p1] - WX[p0], ey = WY[p1] - WY[p0], len = Math.sqrt(ex * ex + ey * ey);
      if (len >= 1e-12) {
        const nx = ey / len, ny = -ex / len, from = onA ? sb : sa, to = from + (onA ? nb : na);
        let min = WX[from] * nx + WY[from] * ny;
        for (let k = from + 1; k < to; k++) {
          const d = WX[k] * nx + WY[k] * ny;
          if (d < min) min = d;
        }
        if (min - (WX[p0] * nx + WY[p0] * ny) > maxSep) return 0;
      }
      pairAxis[p] = 0;
    }
    const sepA = hullSeparation(sa, na, sb, nb, satScratch, maxSep);
    if (sepA > maxSep) {
      pairAxis[p] = satScratch[0] + 1;
      return 0;
    }
    const edgeA = satScratch[0];
    const sepB = hullSeparation(sb, nb, sa, na, satScratch, maxSep);
    if (sepB > maxSep) {
      pairAxis[p] = -(satScratch[0] + 1);
      return 0;
    }
    const edgeB = satScratch[0];
    // reference polygon (r) owns the best edge, the other one is the incident polygon (s)
    const flip = sepB > sepA;
    const rs = flip ? sb : sa, rn = flip ? nb : na, ss = flip ? sa : sb, sn = flip ? na : nb;
    const r0 = flip ? edgeB : edgeA, r1 = (r0 + 1) % rn;
    const ex = WX[rs + r1] - WX[rs + r0], ey = WY[rs + r1] - WY[rs + r0], len = Math.sqrt(ex * ex + ey * ey) || 1;
    const tx = ex / len, ty = ey / len, nx = ty, ny = -tx;
    // incident edge: the one that faces the reference edge most
    let inc = 0, least = Infinity;
    for (let i = 0; i < sn; i++) {
      const j = (i + 1) % sn, dx = WX[ss + j] - WX[ss + i], dy = WY[ss + j] - WY[ss + i], l = Math.sqrt(dx * dx + dy * dy) || 1;
      const dot = dy / l * nx + -dx / l * ny;
      if (dot < least) {
        least = dot;
        inc = i;
      }
    }
    // cut the incident edge to the length of the reference edge
    const i0 = ss + inc, i1 = ss + (inc + 1) % sn, rx0 = WX[rs + r0], ry0 = WY[rs + r0];
    const u0 = ((WX[i0] - rx0) * tx + (WY[i0] - ry0) * ty) / len;
    const u1 = ((WX[i1] - rx0) * tx + (WY[i1] - ry0) * ty) / len;
    const lo = Math.max(0, Math.min(u0, u1)), hi = Math.min(1, Math.max(u0, u1)), span = u1 - u0;
    out[0] = flip ? -nx : nx;
    out[1] = flip ? -ny : ny;
    const two = hi - lo > 1e-9, count = two ? 2 : 1;
    for (let c = 0; c < count; c++) {
      const u = two ? (c === 0 ? lo : hi) : Math.min(1, Math.max(0, (lo + hi) / 2));
      let t = Math.abs(span) > 1e-12 ? (u - u0) / span : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = WX[i0] + t * (WX[i1] - WX[i0]), qy = WY[i0] + t * (WY[i1] - WY[i0]);
      const depth = (qx - rx0) * nx + (qy - ry0) * ny;
      const px = qx - depth * nx, py = qy - depth * ny;
      const k = 2 + c * 4;
      if (flip) {
        out[k] = qx;
        out[k + 1] = qy;
        out[k + 2] = px;
        out[k + 3] = py;
      } else {
        out[k] = px;
        out[k + 1] = py;
        out[k + 2] = qx;
        out[k + 3] = qy;
      }
    }
    return count;
  };

  // Stores a joint anchor relative to the centre of mass; true if it is off centre.
  const setAnchor = (ax, ay, i, at, body) => {
    const dx = (at ? at.x : 0) - comX[body], dy = (at ? at.y : 0) - comY[body];
    ax[i] = dx;
    ay[i] = dy;
    return dx !== 0 || dy !== 0;
  };

  // anchorOut = world place of an anchor and its arm from the centre of mass.
  const anchor = (body, ax, ay) => {
    if (ax === 0 && ay === 0) {
      anchorOut[0] = x[body];
      anchorOut[1] = y[body];
      anchorOut[2] = 0;
      anchorOut[3] = 0;
      return;
    }
    const c = Math.cos(angle[body]), s = Math.sin(angle[body]);
    anchorOut[2] = c * ax - s * ay;
    anchorOut[3] = s * ax + c * ay;
    anchorOut[0] = x[body] + anchorOut[2];
    anchorOut[1] = y[body] + anchorOut[3];
  };

  const excludePair = (a, b, n) => excluded.add(a < b ? a * n + b : b * n + a);

  // A touch counts as an impact only if the two did not touch in the tick before.
  // b < 0 means edge number -1 - b. approach is in m per substep.
  const recordImpact = (a, b, approach, hitX, hitY) => {
    const n = ids.length;
    const key = b < 0 ? n * n + (-1 - b) * n + a : a < b ? a * n + b : b * n + a;
    if (!touching.has(key)) {
      touching.add(key);
      if (!touchedBefore.has(key)) impactList.push({ a: ids[a], b: b < 0 ? edgeIds[-1 - b] : ids[b], speed: approach / h, x: hitX, y: hitY });
    }
  };

  // ---------------------------------------------------------------------------------------------------------
  // begin 1: read the bodies
  // ---------------------------------------------------------------------------------------------------------

  const readBodies = (forces, torques) => {
    const n = ids.length;
    dynamicCount = 0;
    turningCount = 0;
    frictionCount = 0;
    movingCount = 0;
    for (let i = 0; i < n; i++) {
      const body = state.points[ids[i]];
      moveDist[i] = 0;
      // an outside change of rotation turns both angles, so it adds no speed
      const was = angle[i], now = readRotation(body) * RAD_PER_DEG;
      pangle[i] += now - was;
      angle[i] = now;
      // offset of the centre of mass in the world; shift x and px if com or rotation changed
      let ox = 0, oy = 0;
      const com = body.com;
      if (com !== undefined || comX[i] !== 0 || comY[i] !== 0) {
        if (com !== undefined) {
          const c = Math.cos(now), s = Math.sin(now);
          ox = c * com.x - s * com.y;
          oy = s * com.x + c * com.y;
        }
        const c = Math.cos(was), s = Math.sin(was);
        const dx = ox - (c * comX[i] - s * comY[i]), dy = oy - (s * comX[i] + c * comY[i]);
        x[i] += dx;
        y[i] += dy;
        px[i] += dx;
        py[i] += dy;
        comX[i] = com === undefined ? 0 : com.x;
        comY[i] = com === undefined ? 0 : com.y;
      }
      invInertia[i] = readInvInertia(body);
      if (invInertia[i] > 0) {
        turningList[turningCount++] = i;
        const d = readAngularDrag(body);
        turnKeep[i] = d > 0 ? Math.exp(-d * h) : 1;
        const torque = torques?.[ids[i]];
        torqueStep[i] = torque ? torque * invInertia[i] * h2 : 0;
      } else {
        turnKeep[i] = 1;
        torqueStep[i] = 0;
        pangle[i] = angle[i];
      }
      if (body.fixed) {
        invMass[i] = 0;
        dragKeep[i] = 1;
        forceX[i] = 0;
        forceY[i] = 0;
        const from = body.from;
        if (from && (from.x !== body.pos.x || from.y !== body.pos.y)) {
          // moving fixed body: go from `from` to `pos` in equal parts over the substeps
          const dx = (body.pos.x - from.x) / lastSubsteps, dy = (body.pos.y - from.y) / lastSubsteps;
          movingList[movingCount] = i;
          movingDx[movingCount] = dx;
          movingDy[movingCount] = dy;
          movingCount++;
          moveDist[i] = Math.hypot(body.pos.x - from.x, body.pos.y - from.y);
          x[i] = from.x + ox;
          y[i] = from.y + oy;
          px[i] = x[i] - dx;
          py[i] = y[i] - dy;
        } else {
          x[i] = body.pos.x + ox;
          y[i] = body.pos.y + oy;
          px[i] = x[i];
          py[i] = y[i];
        }
      } else {
        const im = 1 / readMass(body), force = forces?.[ids[i]];
        invMass[i] = im;
        const d = readDrag(body);
        dragKeep[i] = d > 0 ? Math.exp(-d * h) : 1;
        forceX[i] = force ? force.x * im * h2 : 0;
        forceY[i] = force ? force.y * im * h2 : 0;
        dynamicList[dynamicCount++] = i;
      }
      const wf = readWorldFriction(body) * invMass[i] * h2, wt = readWorldTurnFriction(body) * invInertia[i] * h2;
      worldFric[i] = wf;
      worldTurnFric[i] = wt;
      if (wf > 0 || wt > 0) frictionList[frictionCount++] = i;
    }
  };

  // ---------------------------------------------------------------------------------------------------------
  // begin 2: read the joints into flat arrays
  // ---------------------------------------------------------------------------------------------------------

  const readLinks = () => {
    linkCount = 0;
    const list = Object.values(state.links);
    if (list.length > linkCap) {
      const n = linkCap = list.length;
      linkA = new Int32Array(n);
      linkB = new Int32Array(n);
      linkMin = new Float64Array(n);
      linkMax = new Float64Array(n);
      linkGain = new Float64Array(n);
      linkDen = new Float64Array(n);
      linkGrip = new Uint8Array(n);
      linkCompliance = new Float64Array(n);
      linkDamping = new Float64Array(n);
      linkOneWay = new Uint8Array(n);
      linkAx = new Float64Array(n);
      linkAy = new Float64Array(n);
      linkBx = new Float64Array(n);
      linkBy = new Float64Array(n);
    }
    anyLinkAnchor = false;
    for (const link of list) {
      if (!link.grip && !hasRange(link)) continue;
      const a = indexOf[link.aId], b = indexOf[link.bId];
      if (a === undefined || b === undefined) continue;
      const oneWay = link.oneWay === true;
      const imA = oneWay ? 0 : invMass[a], iiA = oneWay ? 0 : invInertia[a], w = imA + invMass[b];
      if (w < 1e-12 && iiA + invInertia[b] < 1e-12) continue;
      const damping = readDamping(link.damping), gain = dampingGain(damping, link.compliance, w, h);
      const i = linkCount;
      linkCompliance[i] = link.compliance;
      linkDamping[i] = damping;
      linkA[i] = a;
      linkB[i] = b;
      linkOneWay[i] = +!!oneWay;
      linkMin[i] = link.useMin ? link.min ?? 0 : -Infinity;
      linkMax[i] = link.useMax ? link.max ?? 0 : Infinity;
      linkGain[i] = gain;
      linkGrip[i] = +!!link.grip;
      linkDen[i] = (1 + gain) * w + link.compliance / h2;
      if (setAnchor(linkAx, linkAy, i, link.aAt, a)) anyLinkAnchor = true;
      if (setAnchor(linkBx, linkBy, i, link.bAt, b)) anyLinkAnchor = true;
      linkCount++;
    }
  };

  const readLines = () => {
    lineCount = 0;
    const list = Object.values(state.pointsOnLine);
    if (list.length > lineCap) {
      const n = lineCap = list.length;
      lineP = new Int32Array(n);
      lineA = new Int32Array(n);
      lineB = new Int32Array(n);
      lineTMin = new Float64Array(n);
      lineTMax = new Float64Array(n);
      linePx = new Float64Array(n);
      linePy = new Float64Array(n);
      lineAx = new Float64Array(n);
      lineAy = new Float64Array(n);
      lineBx = new Float64Array(n);
      lineBy = new Float64Array(n);
    }
    anyLineAnchor = false;
    for (const line of list) {
      const p = indexOf[line.pId], a = indexOf[line.aId], b = indexOf[line.bId];
      if (p === undefined || a === undefined || b === undefined) continue;
      const i = lineCount;
      lineP[i] = p;
      lineA[i] = a;
      lineB[i] = b;
      lineTMin[i] = line.useMin ? line.tMin ?? 0 : -Infinity;
      lineTMax[i] = line.useMax ? line.tMax ?? 1 : Infinity;
      if (setAnchor(linePx, linePy, i, line.pAt, p)) anyLineAnchor = true;
      if (setAnchor(lineAx, lineAy, i, line.aAt, a)) anyLineAnchor = true;
      if (setAnchor(lineBx, lineBy, i, line.bAt, b)) anyLineAnchor = true;
      lineCount++;
    }
  };

  const readAngles = () => {
    angleCount = 0;
    const list = Object.values(state.angles);
    if (list.length > angleCap) {
      const n = angleCap = list.length;
      angleP = new Int32Array(n);
      angleA = new Int32Array(n);
      angleB = new Int32Array(n);
      angleMin = new Float64Array(n);
      angleMax = new Float64Array(n);
      angleCompliance = new Float64Array(n);
      angleDamping = new Float64Array(n);
      anglePx = new Float64Array(n);
      anglePy = new Float64Array(n);
      angleAx = new Float64Array(n);
      angleAy = new Float64Array(n);
      angleBx = new Float64Array(n);
      angleBy = new Float64Array(n);
    }
    anyAngleAnchor = false;
    for (const joint of list) {
      if (joint.limit !== true) continue;
      const p = indexOf[joint.pId], a = indexOf[joint.aId], b = indexOf[joint.bId];
      if (p === undefined || a === undefined || b === undefined) continue;
      const i = angleCount;
      angleP[i] = p;
      angleA[i] = a;
      angleB[i] = b;
      angleMin[i] = joint.min ?? 0;
      angleMax[i] = joint.max ?? 0;
      angleCompliance[i] = readCompliance(joint);
      angleDamping[i] = readDamping(joint.damping);
      if (setAnchor(anglePx, anglePy, i, joint.pAt, p)) anyAngleAnchor = true;
      if (setAnchor(angleAx, angleAy, i, joint.aAt, a)) anyAngleAnchor = true;
      if (setAnchor(angleBx, angleBy, i, joint.bAt, b)) anyAngleAnchor = true;
      angleCount++;
    }
  };

  const readTwists = () => {
    twistCount = 0;
    const list = Object.values(state.twists ?? {});
    if (list.length > twistCap) {
      const n = twistCap = list.length;
      twistA = new Int32Array(n);
      twistB = new Int32Array(n);
      twistOneWay = new Uint8Array(n);
      twistMin = new Float64Array(n);
      twistMax = new Float64Array(n);
      twistRest = new Float64Array(n);
      twistSpan = new Float64Array(n);
      twistGain = new Float64Array(n);
      twistDen = new Float64Array(n);
    }
    for (const twist of list) {
      if (twist.limit !== true) continue;
      const a = indexOf[twist.aId], b = indexOf[twist.bId];
      if (a === undefined || b === undefined) continue;
      const oneWay = twist.oneWay === true, iiA = oneWay ? 0 : invInertia[a];
      if (iiA + invInertia[b] < 1e-12) continue;
      const min = twist.min ?? 0, max = twist.max ?? 0, i = twistCount;
      twistA[i] = a;
      twistB[i] = b;
      twistOneWay[i] = +!!oneWay;
      twistMin[i] = min;
      twistMax[i] = max;
      twistRest[i] = twist.rest ?? 0;
      twistSpan[i] = min === max ? 0 : wrap360(max - min) || 360;
      const im = (oneWay ? 0 : invMass[a]) + invMass[b];
      // compliance is given for a straight joint; scale it to turning
      const compliance = im > 0 ? Math.max(0, twist.compliance ?? 0) * (iiA + invInertia[b]) / im : 0;
      const w = iiA + invInertia[b], gain = dampingGain(readDamping(twist.damping), compliance, w, h);
      twistGain[i] = gain;
      twistDen[i] = (1 + gain) * w + compliance / h2;
      twistCount++;
    }
  };

  const readMotors = () => {
    motorCount = 0;
    const list = Object.values(state.motors ?? {});
    if (list.length > motorCap) {
      const n = motorCap = list.length;
      motorA = new Int32Array(n);
      motorB = new Int32Array(n);
      motorOneWay = new Uint8Array(n);
      motorSpeed = new Float64Array(n);
      motorTorque = new Float64Array(n);
    }
    for (const motor of list) {
      const torque = Math.max(0, motor.torque ?? DEFAULT_MOTOR_TORQUE);
      if (torque <= 0) continue;
      const a = indexOf[motor.aId], b = indexOf[motor.bId];
      if (a === undefined || b === undefined) continue;
      const oneWay = motor.oneWay === true;
      if ((oneWay ? 0 : invInertia[a]) + invInertia[b] < 1e-12) continue;
      motorA[motorCount] = a;
      motorB[motorCount] = b;
      motorOneWay[motorCount] = +!!oneWay;
      motorSpeed[motorCount] = (motor.speed ?? 0) * RAD_PER_DEG * h;
      motorTorque[motorCount] = torque * h2;
      motorCount++;
    }
  };

  const readPistons = () => {
    pistonCount = 0;
    anyPistonAnchor = false;
    const list = Object.values(state.pistons ?? {});
    if (list.length > pistonCap) {
      const n = pistonCap = list.length;
      pistonA = new Int32Array(n);
      pistonB = new Int32Array(n);
      pistonOneWay = new Uint8Array(n);
      pistonSpeed = new Float64Array(n);
      pistonForce = new Float64Array(n);
      pistonAx = new Float64Array(n);
      pistonAy = new Float64Array(n);
      pistonBx = new Float64Array(n);
      pistonBy = new Float64Array(n);
    }
    for (const piston of list) {
      const force = Math.max(0, piston.force ?? DEFAULT_PISTON_FORCE);
      if (force <= 0) continue;
      const a = indexOf[piston.aId], b = indexOf[piston.bId];
      if (a === undefined || b === undefined) continue;
      const oneWay = piston.oneWay === true, imA = oneWay ? 0 : invMass[a], iiA = oneWay ? 0 : invInertia[a];
      if (imA + invMass[b] < 1e-12 && iiA + invInertia[b] < 1e-12) continue;
      const i = pistonCount;
      pistonA[i] = a;
      pistonB[i] = b;
      pistonOneWay[i] = +!!oneWay;
      pistonSpeed[i] = (piston.speed ?? 0) * h;
      pistonForce[i] = force * h2;
      if (setAnchor(pistonAx, pistonAy, i, piston.aAt, a)) anyPistonAnchor = true;
      if (setAnchor(pistonBx, pistonBy, i, piston.bAt, b)) anyPistonAnchor = true;
      pistonCount++;
    }
  };

  // ---------------------------------------------------------------------------------------------------------
  // begin 3: read the hulls and guess how far each may move in this tick (speculative margin)
  // ---------------------------------------------------------------------------------------------------------

  const readHulls = () => {
    const n = ids.length;
    hullCount = 0;
    pointCount = 0;
    senseCount = 0;
    anySenses = false;
    firstHull.fill(-1);
    for (let b = 0; b < n; b++) {
      const body = state.points[ids[b]];
      if (!body.layers && !body.senses) continue;
      const radius = readRadius(body), maxRadius = readMaxRadius(body), radii = body.radii, reach = readReach(body);
      if (maxRadius <= 0 && reach <= 0) continue;
      firstHull[b] = hullCount;
      const hulls = body.hulls && body.hulls.length > 0 ? body.hulls : POINT_HULL;
      hullsOfBody[b] = hulls.length;
      for (let k = 0; k < hulls.length; k++) {
        const points = hulls[k], i = hullCount;
        growHulls(i);
        hullBody[i] = b;
        hullRadius[i] = radii === undefined ? radius : Math.max(0, radii[k] ?? radius);
        if (pointCount + points.length > localX.length) {
          const size = Math.max(16, (pointCount + points.length) * 2);
          localX = growF(localX, size);
          localY = growF(localY, size);
        }
        hullStart[i] = pointCount;
        hullSize[i] = points.length;
        // store the points counter-clockwise, from the centre of mass
        const cx = comX[b], cy = comY[b];
        let area = 0;
        for (let p = 0; p < points.length; p++) {
          const u = points[p], v = points[(p + 1) % points.length];
          area += u.x * v.y - u.y * v.x;
        }
        if (area < 0) {
          for (let p = points.length - 1; p >= 0; p--) {
            localX[pointCount] = points[p].x - cx;
            localY[pointCount] = points[p].y - cy;
            pointCount++;
          }
        } else {
          for (let p = 0; p < points.length; p++) {
            localX[pointCount] = points[p].x - cx;
            localY[pointCount] = points[p].y - cy;
            pointCount++;
          }
        }
        hullReach[i] = reach;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let p = hullStart[i]; p < pointCount; p++) {
          const u = localX[p], v = localY[p];
          if (u < minX) minX = u;
          if (u > maxX) maxX = u;
          if (v < minY) minY = v;
          if (v > maxY) maxY = v;
        }
        const midX = (minX + maxX) * 0.5, midY = (minY + maxY) * 0.5;
        let far = 0, out = 0;
        for (let p = hullStart[i]; p < pointCount; p++) {
          const u = localX[p] - midX, v = localY[p] - midY, d2 = u * u + v * v;
          if (d2 > far) far = d2;
          const o2 = localX[p] * localX[p] + localY[p] * localY[p];
          if (o2 > out) out = o2;
        }
        hullFar[i] = Math.sqrt(out);
        hullCx[i] = midX;
        hullCy[i] = midY;
        hullBound[i] = Math.sqrt(far);
        hullFriction[i] = readFriction(body);
        hullBounce[i] = readBounce(body);
        hullSoftness[i] = readSoftness(body);
        hullLayers[i] = body.layers ?? 0;
        hullSenses[i] = body.senses ?? 0;
        if (body.senses) anySenses = true;
        const turn = Math.abs(angle[b] - pangle[b]) * lastSubsteps, arm = Math.hypot(midX, midY);
        hullMargin[i] = Math.hypot(x[b] - px[b], y[b] - py[b]) * lastSubsteps
          + Math.hypot(forceX[b], forceY[b] + gravityDrop) * 0.5 * lastSubsteps * lastSubsteps
          + (turn < 2 ? turn : 2) * arm;
        shiftX[i] = 0;
        shiftY[i] = 0;
        sweep[i] = 0;
        hullCount++;
      }
    }
    // links that are already stretched will drag their bodies this tick: add that to the margins
    for (let l = 0; l < linkCount; l++) {
      const a = linkA[l], b = linkB[l], fa = firstHull[a], fb = firstHull[b];
      if (fa < 0 && fb < 0) continue;
      const na = fa < 0 ? 0 : hullsOfBody[a], nb = fb < 0 ? 0 : hullsOfBody[b];
      if (moveDist[a] !== 0 || moveDist[b] !== 0) {
        for (let k = 0; k < na; k++) hullMargin[fa + k] += moveDist[b];
        for (let k = 0; k < nb; k++) hullMargin[fb + k] += moveDist[a];
      }
      let ax = x[a], ay = y[a], bx = x[b], by = y[b];
      if (anyLinkAnchor) {
        const ca = Math.cos(angle[a]), sa = Math.sin(angle[a]), cb = Math.cos(angle[b]), sb = Math.sin(angle[b]);
        ax += ca * linkAx[l] - sa * linkAy[l];
        ay += sa * linkAx[l] + ca * linkAy[l];
        bx += cb * linkBx[l] - sb * linkBy[l];
        by += sb * linkBx[l] + cb * linkBy[l];
      }
      const dx = bx - ax, dy = by - ay, dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 1e-9) continue;
      const over = dist > linkMax[l] ? dist - linkMax[l] : dist < linkMin[l] ? linkMin[l] - dist : 0;
      if (over <= 0) continue;
      const w = invMass[a] + invMass[b];
      if (w < 1e-12) continue;
      const full = lastSubsteps * w * over / linkDen[l], move = full < over ? full : over;
      const scale = (dist > linkMax[l] ? move : -move) / w / dist, sx = dx * scale, sy = dy * scale;
      for (let k = 0; k < na; k++) {
        shiftX[fa + k] += sx * invMass[a];
        shiftY[fa + k] += sy * invMass[a];
      }
      for (let k = 0; k < nb; k++) {
        shiftX[fb + k] -= sx * invMass[b];
        shiftY[fb + k] -= sy * invMass[b];
      }
    }
    // small shifts widen the margin, large ones are kept as a swept path
    for (let i = 0; i < hullCount; i++) {
      const sx = shiftX[i], sy = shiftY[i];
      if (sx === 0 && sy === 0) continue;
      const len = Math.sqrt(sx * sx + sy * sy);
      if (len > hullRadius[i]) {
        sweep[i] = len;
        continue;
      }
      hullMargin[i] += len;
      shiftX[i] = 0;
      shiftY[i] = 0;
    }
  };

  let movingStart = new Int32Array(0), movingSorted = new Int32Array(0); // the grid's buckets without the fixed hulls (findPairs)

  // ---------------------------------------------------------------------------------------------------------
  // begin 4: broadphase (hashed grid) into body-body contact pairs and sensor pairs
  // ---------------------------------------------------------------------------------------------------------

  const findPairs = () => {
    pairCount = 0;
    if (!(hullCount > 1)) return;
    const n = ids.length, count = hullCount;
    excluded.clear();
    for (let i = 0; i < linkCount; i++) excludePair(linkA[i], linkB[i], n);
    for (let i = 0; i < lineCount; i++) {
      excludePair(lineP[i], lineA[i], n);
      excludePair(lineP[i], lineB[i], n);
    }
    for (const group of state.noContact ?? []) {
      for (let i = 0; i < group.length; i++) {
        const a = indexOf[group[i]];
        if (a === undefined) continue;
        for (let j = i + 1; j < group.length; j++) {
          const b = indexOf[group[j]];
          if (b !== undefined) excludePair(a, b, n);
        }
      }
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, biggest = 0;
    let lastBody = -1, c = 1, s = 0;
    for (let i = 0; i < count; i++) {
      const b = hullBody[i];
      if (b !== lastBody) {
        lastBody = b;
        const a = angle[b];
        c = a === 0 ? 1 : Math.cos(a);
        s = a === 0 ? 0 : Math.sin(a);
      }
      const lx = hullCx[i], ly = hullCy[i], wx = x[b] + c * lx - s * ly, wy = y[b] + s * lx + c * ly;
      worldCx[i] = wx;
      worldCy[i] = wy;
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wy < minY) minY = wy;
      if (wy > maxY) maxY = wy;
      const reach = hullRadius[i] + hullBound[i] + hullMargin[i];
      broadReach[i] = reach;
      const swept = reach + sweep[i];
      if (swept > biggest) biggest = swept;
    }
    const cell = Math.max(2 * biggest, (maxX - minX) / count, (maxY - minY) / count);
    let buckets = 16;
    while (buckets < count) buckets *= 2;
    const mask = buckets - 1;
    if (count > gridCap) {
      gridCap = count;
      cellX = new Int32Array(gridCap);
      cellY = new Int32Array(gridCap);
      bucketOf = new Int32Array(gridCap);
      sorted = new Int32Array(gridCap);
      hullStill = new Uint8Array(gridCap);
    }
    if (buckets + 1 > bucketCap) {
      bucketCap = buckets + 1;
      bucketStart = new Int32Array(bucketCap);
      bucketCursor = new Int32Array(bucketCap);
    }
    bucketCursor.fill(0, 0, buckets);
    for (let i = 0; i < count; i++) {
      const gx = (worldCx[i] - minX) / cell | 0, gy = (worldCy[i] - minY) / cell | 0;
      cellX[i] = gx;
      cellY[i] = gy;
      const bucket = (gx * 73856093 ^ gy * 19349663) & mask;
      bucketOf[i] = bucket;
      bucketCursor[bucket]++;
      hullStill[i] = invMass[hullBody[i]] === 0 && !(anySenses && hullSenses[i]) ? 1 : 0;
    }
    for (let i = 0, start = 0; i <= buckets; i++) {
      const size = i < buckets ? bucketCursor[i] : 0;
      bucketStart[i] = start;
      if (i < buckets) bucketCursor[i] = start;
      start += size;
    }
    for (let i = 0; i < count; i++) sorted[bucketCursor[bucketOf[i]]++] = i;
    // a hull that never moves can only pair with one that does: for it, the same buckets with the moving hulls
    // alone (in the same order), so that many fixed hulls are not tried against each other
    let fixed = 0;
    for (let i = 0; i < count; i++) fixed += hullStill[i];
    const split = fixed > 32;
    if (split) {
      if (movingStart.length < buckets + 1) movingStart = new Int32Array(buckets + 1);
      if (movingSorted.length < count) movingSorted = new Int32Array(count);
      let m = 0;
      for (let b = 0; b < buckets; b++) {
        movingStart[b] = m;
        for (let k = bucketStart[b], end = bucketStart[b + 1]; k < end; k++) if (hullStill[sorted[k]] === 0) movingSorted[m++] = sorted[k];
      }
      movingStart[buckets] = m;
    }
    for (let i = 0; i < count; i++) {
      const bodyA = hullBody[i], gx = cellX[i], gy = cellY[i], swept = sweep[i], radius = hullRadius[i];
      const reach = broadReach[i], ax = worldCx[i], ay = worldCy[i], still = hullStill[i] === 1;
      const from = split && still ? movingStart : bucketStart, list = split && still ? movingSorted : sorted;
      for (let ny = gy - 1; ny <= gy + 1; ny++) {
        for (let nx = gx - 1; nx <= gx + 1; nx++) {
          const bucket = (nx * 73856093 ^ ny * 19349663) & mask;
          for (let k = from[bucket], end = from[bucket + 1]; k < end; k++) {
            const j = list[k];
            if (j <= i || cellX[j] !== nx || cellY[j] !== ny) continue;
            // two hulls that never move and sense nothing: no pair, whatever the distance
            if (still && hullStill[j] === 1) continue;
            const limit = reach + broadReach[j], bx = worldCx[j], by = worldCy[j], dx = bx - ax, dy = by - ay, d2 = dx * dx + dy * dy;
            const sweptJ = sweep[j];
            if (swept === 0 && sweptJ === 0) {
              if (d2 > limit * limit) continue;
            } else {
              // the two paths stay within their lengths of where they start: further apart than that, no need to measure
              const far = limit + swept + sweptJ + 1e-6;
              if (d2 > far * far
                || segmentSegmentDistance2(ax, ay, ax + shiftX[i], ay + shiftY[i], bx, by, bx + shiftX[j], by + shiftY[j], closest) > limit * limit) continue;
            }
            const bodyB = hullBody[j];
            if (bodyA === bodyB) continue;
            if (anySenses) {
              const flags = !!masksMeet(hullSenses[i], hullLayers[j]) | (masksMeet(hullSenses[j], hullLayers[i]) ? 2 : 0);
              if (flags !== 0) {
                if (senseCount === senseCap) {
                  senseCap = senseCap > 0 ? senseCap * 2 : 8;
                  senseHullA = growI(senseHullA, senseCap);
                  senseHullB = growI(senseHullB, senseCap);
                  senseFlags = growI(senseFlags, senseCap);
                }
                senseHullA[senseCount] = i;
                senseHullB[senseCount] = j;
                senseFlags[senseCount] = flags;
                senseCount++;
              }
            }
            if (!masksMeet(hullLayers[i], hullLayers[j]) || (invMass[bodyA] === 0 && invMass[bodyB] === 0)
              || (excluded.size > 0 && excluded.has(bodyA < bodyB ? bodyA * n + bodyB : bodyB * n + bodyA))) continue;
            const radii = radius + hullRadius[j];
            if (pairCount === pairCap) {
              pairCap = pairCap > 0 ? pairCap * 2 : 16;
              pairHullA = growI(pairHullA, pairCap);
              pairAxis = growI(pairAxis, pairCap);
              pairSpare = growF(pairSpare, pairCap);
              pairTravel = growF(pairTravel, pairCap);
              pairTurn = growF(pairTurn, pairCap);
              pairLever = growF(pairLever, pairCap);
              pairHullB = growI(pairHullB, pairCap);
              pairReach = growF(pairReach, pairCap);
              pairFriction = growF(pairFriction, pairCap);
              pairBounce = growF(pairBounce, pairCap);
              pairBodyA = growI(pairBodyA, pairCap);
              pairBodyB = growI(pairBodyB, pairCap);
              pairSoftA = growF(pairSoftA, pairCap);
              pairSoftB = growF(pairSoftB, pairCap);
              pairRadiusA = growF(pairRadiusA, pairCap);
              pairRadiusB = growF(pairRadiusB, pairCap);
            }
            const p = pairCount;
            pairAxis[p] = 0;
            pairSpare[p] = 0; // no room known yet, so nothing is skipped (and the two counts below start from this tick's zero)
            pairTravel[p] = 0;
            pairTurn[p] = 0;
            pairLever[p] = Math.sqrt((x[bodyB] - x[bodyA]) * (x[bodyB] - x[bodyA]) + (y[bodyB] - y[bodyA]) * (y[bodyB] - y[bodyA])) + hullFar[i] + hullFar[j];
            pairHullA[p] = i;
            pairHullB[p] = j;
            pairReach[p] = radii;
            pairBodyA[p] = bodyA;
            pairBodyB[p] = bodyB;
            pairRadiusA[p] = radius;
            pairRadiusB[p] = hullRadius[j];
            pairFriction[p] = hullFriction[i] < hullFriction[j] ? hullFriction[i] : hullFriction[j];
            const softI = hullSoftness[i], softJ = hullSoftness[j];
            pairSoftA[p] = softI < 1 ? softI : 1;
            pairSoftB[p] = softJ < 1 ? softJ : 1;
            pairBounce[p] = pairSoftA[p] + pairSoftB[p] > 0 ? 0 : hullBounce[i] > hullBounce[j] ? hullBounce[i] : hullBounce[j];
            pairCount++;
          }
        }
      }
    }
  };

  // ---------------------------------------------------------------------------------------------------------
  // begin 5: pick the edge segments that each moving hull may hit in this tick
  // ---------------------------------------------------------------------------------------------------------

  const findEdgeContacts = () => {
    edgeCount = 0;
    edgeIds.length = 0;
    let softEdge = false, edgeNumber = -1;
    for (const id in state.edges) {
      const edge = state.edges[id];
      edgeNumber++;
      if (watching) edgeIds.push(id);
      const points = edge.points;
      if (points.length < 2) continue;
      const ox = edge.origin?.x ?? 0, oy = edge.origin?.y ?? 0, turn = (edge.rotation ?? 0) * RAD_PER_DEG;
      const c = turn === 0 ? 1 : Math.cos(turn), s = turn === 0 ? 0 : Math.sin(turn);
      const radius = Math.max(0, edge.radius ?? 0), friction = Math.max(0, edge.friction ?? DEFAULT_FRICTION);
      const bounce = Math.max(0, edge.bounce ?? 0), softness = Math.max(0, edge.softness ?? 0);
      if (softness > 0) softEdge = true;
      const segments = edge.closed ? points.length : points.length - 1, chunks = Math.ceil(segments / EDGE_CHUNK);
      if (chunks > chunkCap) {
        chunkCap = chunks;
        chunkMinX = new Float64Array(chunkCap);
        chunkMinY = new Float64Array(chunkCap);
        chunkMaxX = new Float64Array(chunkCap);
        chunkMaxY = new Float64Array(chunkCap);
      }
      // bounding boxes: one per chunk and one for the whole edge
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let k = 0; k < chunks; k++) {
        const from = k * EDGE_CHUNK, to = from + EDGE_CHUNK < segments ? from + EDGE_CHUNK : segments;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let q = from; q <= to; q++) {
          const p = points[q === points.length ? 0 : q], wx = ox + c * p.x - s * p.y, wy = oy + s * p.x + c * p.y;
          if (wx < x0) x0 = wx;
          if (wx > x1) x1 = wx;
          if (wy < y0) y0 = wy;
          if (wy > y1) y1 = wy;
        }
        chunkMinX[k] = x0;
        chunkMinY[k] = y0;
        chunkMaxX[k] = x1;
        chunkMaxY[k] = y1;
        if (x0 < minX) minX = x0;
        if (x1 > maxX) maxX = x1;
        if (y0 < minY) minY = y0;
        if (y1 > maxY) maxY = y1;
      }
      for (let i = 0; i < hullCount; i++) {
        const b = hullBody[i];
        if (invMass[b] === 0 || !masksMeet(hullLayers[i], edge.layers)) continue;
        const reach = hullRadius[i] + radius, grow = reach + hullReach[i] + hullMargin[i];
        const bx = x[b], by = y[b], tx = bx + shiftX[i], ty = by + shiftY[i];
        const left = (bx < tx ? bx : tx) - grow, right = (bx > tx ? bx : tx) + grow;
        const bottom = (by < ty ? by : ty) - grow, top = (by > ty ? by : ty) + grow;
        if (left > maxX || right < minX || bottom > maxY || top < minY) continue;
        const swept = sweep[i];
        for (let k = 0; k < chunks; k++) {
          if (left > chunkMaxX[k] || right < chunkMinX[k] || bottom > chunkMaxY[k] || top < chunkMinY[k]) continue;
          const from = k * EDGE_CHUNK, to = from + EDGE_CHUNK < segments ? from + EDGE_CHUNK : segments;
          for (let q = from; q < to; q++) {
            const u = points[q], v = points[(q + 1) % points.length];
            const x0 = ox + c * u.x - s * u.y, y0 = oy + s * u.x + c * u.y;
            const x1 = ox + c * v.x - s * v.y, y1 = oy + s * v.x + c * v.y;
            if (left > (x0 > x1 ? x0 : x1) || right < (x0 < x1 ? x0 : x1)
              || bottom > (y0 > y1 ? y0 : y1) || top < (y0 < y1 ? y0 : y1)) continue;
            let d2;
            if (swept === 0) {
              const t = closestOnSegment(bx, by, x0, y0, x1, y1);
              const dx = bx - (x0 + t * (x1 - x0)), dy = by - (y0 + t * (y1 - y0));
              d2 = dx * dx + dy * dy;
            } else {
              d2 = segmentSegmentDistance2(bx, by, tx, ty, x0, y0, x1, y1, closest);
            }
            if (d2 > grow * grow) continue;
            if (edgeCount === edgeCap) {
              const n = edgeCap = edgeCap > 0 ? edgeCap * 2 : 16;
              contactBody = growI(contactBody, n);
              contactHull = growI(contactHull, n);
              contactEdge = growI(contactEdge, n);
              segAx = growF(segAx, n);
              segAy = growF(segAy, n);
              segBx = growF(segBx, n);
              segBy = growF(segBy, n);
              contactReach = growF(contactReach, n);
              contactFriction = growF(contactFriction, n);
              contactBounce = growF(contactBounce, n);
              contactRadius = growF(contactRadius, n);
              contactHullSoft = growF(contactHullSoft, n);
              contactEdgeSoft = growF(contactEdgeSoft, n);
            }
            const e = edgeCount;
            contactBody[e] = b;
            contactHull[e] = i;
            contactEdge[e] = edgeNumber;
            segAx[e] = x0;
            segAy[e] = y0;
            segBx[e] = x1;
            segBy[e] = y1;
            contactReach[e] = reach;
            contactRadius[e] = hullRadius[i];
            contactFriction[e] = hullFriction[i] < friction ? hullFriction[i] : friction;
            contactHullSoft[e] = hullSoftness[i] < 1 ? hullSoftness[i] : 1;
            contactEdgeSoft[e] = (softness < 1 ? softness : 1) * radius;
            contactBounce[e] = contactHullSoft[e] + contactEdgeSoft[e] > 0 ? 0 : hullBounce[i] > bounce ? hullBounce[i] : bounce;
            edgeCount++;
          }
        }
      }
    }
    return softEdge;
  };

  // ---------------------------------------------------------------------------------------------------------
  // substep 1: integrate, world friction, moving fixed bodies
  // ---------------------------------------------------------------------------------------------------------

  const integrate = () => {
    const X = x, Y = y, PX = px, PY = py, A = angle, PA = pangle, drop = gravityDrop;
    for (let i = 0; i < dynamicCount; i++) {
      const b = dynamicList[i], keep = dragKeep[b];
      const dx = (X[b] - PX[b]) * keep + forceX[b], dy = (Y[b] - PY[b]) * keep + drop + forceY[b];
      PX[b] = X[b];
      PY[b] = Y[b];
      X[b] += dx;
      Y[b] += dy;
    }
    for (let i = 0; i < turningCount; i++) {
      const b = turningList[i], da = (A[b] - PA[b]) * turnKeep[b];
      PA[b] = A[b];
      A[b] += da + torqueStep[b];
    }
    // world friction: take a fixed amount of speed away (like rubbing on the table below)
    for (let i = 0; i < frictionCount; i++) {
      const b = frictionList[i], lin = worldFric[b];
      if (lin > 0) {
        const dx = X[b] - PX[b], dy = Y[b] - PY[b], len = Math.sqrt(dx * dx + dy * dy);
        if (len > 1e-12) {
          const k = (lin < len ? lin : len) / len;
          X[b] -= k * dx;
          Y[b] -= k * dy;
        }
      }
      const turn = worldTurnFric[b];
      if (turn > 0) {
        const da = A[b] - PA[b], size = da < 0 ? -da : da;
        if (size > 1e-12) A[b] -= (turn < size ? turn : size) * (da < 0 ? -1 : 1);
      }
    }
    for (let i = 0; i < movingCount; i++) {
      const b = movingList[i];
      PX[b] = X[b];
      PY[b] = Y[b];
      X[b] += movingDx[i];
      Y[b] += movingDy[i];
    }
  };

  // ---------------------------------------------------------------------------------------------------------
  // substep 2: joints (links, points on line, angles, twists, motors, pistons)
  // ---------------------------------------------------------------------------------------------------------

  const solveLinks = () => {
    const X = x, Y = y, PX = px, PY = py, A = angle, PA = pangle, IM = invMass, II = invInertia;
    for (let l = 0; l < linkCount; l++) {
      const a = linkA[l], b = linkB[l];
      let ax = X[a], ay = Y[a], bx = X[b], by = Y[b], rax = 0, ray = 0, rbx = 0, rby = 0;
      if (anyLinkAnchor) {
        anchor(a, linkAx[l], linkAy[l]);
        ax = anchorOut[0];
        ay = anchorOut[1];
        rax = anchorOut[2];
        ray = anchorOut[3];
        anchor(b, linkBx[l], linkBy[l]);
        bx = anchorOut[0];
        by = anchorOut[1];
        rbx = anchorOut[2];
        rby = anchorOut[3];
      }
      if (linkGrip[l]) {
        // grip: hold both anchors together, x and y solved at the same time
        const ex = bx - ax, ey = by - ay;
        const wa = II[a] === 0 ? 0 : A[a] - PA[a], wb = II[b] === 0 ? 0 : A[b] - PA[b];
        const vx = X[b] - PX[b] - wb * rby - (X[a] - PX[a] - wa * ray);
        const vy = Y[b] - PY[b] + wb * rbx - (Y[a] - PY[a] + wa * rax);
        const imA = IM[a], imB = IM[b], iiA = anyLinkAnchor ? II[a] : 0, iiB = anyLinkAnchor ? II[b] : 0;
        const kxx = imA + imB + iiA * ray * ray + iiB * rby * rby;
        const kyy = imA + imB + iiA * rax * rax + iiB * rbx * rbx;
        const kxy = -(iiA * rax * ray + iiB * rbx * rby);
        const gain = dampingGain(linkDamping[l], linkCompliance[l], (kxx + kyy) / 2, h);
        const soft = linkCompliance[l] / h2;
        const m00 = (1 + gain) * kxx + soft, m11 = (1 + gain) * kyy + soft, m01 = (1 + gain) * kxy;
        const det = m00 * m11 - m01 * m01;
        if (Math.abs(det) < 1e-18) continue;
        const cx = ex + gain * vx, cy = ey + gain * vy;
        const lx = (m11 * cx - m01 * cy) / det, ly = (m00 * cy - m01 * cx) / det;
        if (imA) {
          X[a] += imA * lx;
          Y[a] += imA * ly;
        }
        if (imB) {
          X[b] -= imB * lx;
          Y[b] -= imB * ly;
        }
        if (iiA) A[a] += iiA * (rax * ly - ray * lx);
        if (iiB) A[b] -= iiB * (rbx * ly - rby * lx);
        continue;
      }
      // distance range: act only when outside min..max
      const dx = bx - ax, dy = by - ay, dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 1e-9) continue;
      const under = linkMin[l] - dist, over = dist - linkMax[l];
      let err;
      if (under > 0 && over > 0) err = under < over ? -under : over;
      else if (under > 0) err = -under;
      else if (over > 0) err = over;
      else continue;
      const nx = dx / dist, ny = dy / dist;
      let vn = nx * (X[b] - PX[b] - (X[a] - PX[a])) + ny * (Y[b] - PY[b] - (Y[a] - PY[a]));
      const oneWay = linkOneWay[l] === 1;
      const imA = oneWay ? 0 : IM[a], imB = IM[b];
      const iiA = anyLinkAnchor && !oneWay ? II[a] : 0, iiB = anyLinkAnchor ? II[b] : 0;
      if (iiA === 0 && iiB === 0) {
        const lambda = (err + linkGain[l] * vn) / linkDen[l];
        if (imA) {
          X[a] += imA * lambda * nx;
          Y[a] += imA * lambda * ny;
        }
        if (imB) {
          X[b] -= imB * lambda * nx;
          Y[b] -= imB * lambda * ny;
        }
        continue;
      }
      const ta = rax * ny - ray * nx, tb = rbx * ny - rby * nx;
      const w = imA + imB + iiA * ta * ta + iiB * tb * tb;
      vn += tb * (A[b] - PA[b]) - ta * (A[a] - PA[a]);
      const gain = dampingGain(linkDamping[l], linkCompliance[l], w, h), den = (1 + gain) * w + linkCompliance[l] / h2;
      if (den < 1e-12) continue;
      const lambda = (err + gain * vn) / den;
      if (imA) {
        X[a] += imA * lambda * nx;
        Y[a] += imA * lambda * ny;
      }
      if (imB) {
        X[b] -= imB * lambda * nx;
        Y[b] -= imB * lambda * ny;
      }
      if (iiA) A[a] += iiA * lambda * ta;
      if (iiB) A[b] -= iiB * lambda * tb;
    }
  };

  const solveLines = () => {
    const X = x, Y = y, A = angle, IM = invMass, II = invInertia;
    for (let i = 0; i < lineCount; i++) {
      const p = lineP[i], a = lineA[i], b = lineB[i], imP = IM[p], imA = IM[a], imB = IM[b];
      if (!anyLineAnchor) {
        const dx = X[b] - X[a], dy = Y[b] - Y[a], len2 = dx * dx + dy * dy;
        if (len2 < 1e-12) continue;
        let t = ((X[p] - X[a]) * dx + (Y[p] - Y[a]) * dy) / len2;
        t = Math.min(Math.max(t, lineTMin[i]), lineTMax[i]);
        const ex = X[p] - (X[a] + t * dx), ey = Y[p] - (Y[a] + t * dy), u = 1 - t;
        const w = imP + imA * u * u + imB * t * t;
        if (w < 1e-12) continue;
        const lx = -ex / w, ly = -ey / w;
        if (imP) {
          X[p] += imP * lx;
          Y[p] += imP * ly;
        }
        if (imA) {
          X[a] -= imA * u * lx;
          Y[a] -= imA * u * ly;
        }
        if (imB) {
          X[b] -= imB * t * lx;
          Y[b] -= imB * t * ly;
        }
        continue;
      }
      const cp = Math.cos(A[p]), sp = Math.sin(A[p]), ca = Math.cos(A[a]), sa = Math.sin(A[a]), cb = Math.cos(A[b]), sb = Math.sin(A[b]);
      const rpx = cp * linePx[i] - sp * linePy[i], rpy = sp * linePx[i] + cp * linePy[i];
      const rax = ca * lineAx[i] - sa * lineAy[i], ray = sa * lineAx[i] + ca * lineAy[i];
      const rbx = cb * lineBx[i] - sb * lineBy[i], rby = sb * lineBx[i] + cb * lineBy[i];
      const qx = X[p] + rpx, qy = Y[p] + rpy, sx = X[a] + rax, sy = Y[a] + ray;
      const dx = X[b] + rbx - sx, dy = Y[b] + rby - sy, len2 = dx * dx + dy * dy;
      if (len2 < 1e-12) continue;
      let t = ((qx - sx) * dx + (qy - sy) * dy) / len2;
      t = Math.min(Math.max(t, lineTMin[i]), lineTMax[i]);
      const ex = qx - (sx + t * dx), ey = qy - (sy + t * dy), u = 1 - t;
      const iiP = II[p], iiA = II[a], iiB = II[b], w = imP + imA * u * u + imB * t * t;
      let kxx = w, kxy = 0, kyy = w;
      if (iiP) {
        kxx += iiP * rpy * rpy;
        kxy -= iiP * rpx * rpy;
        kyy += iiP * rpx * rpx;
      }
      if (iiA) {
        const k = iiA * u * u;
        kxx += k * ray * ray;
        kxy -= k * rax * ray;
        kyy += k * rax * rax;
      }
      if (iiB) {
        const k = iiB * t * t;
        kxx += k * rby * rby;
        kxy -= k * rbx * rby;
        kyy += k * rbx * rbx;
      }
      const det = kxx * kyy - kxy * kxy;
      if (det < 1e-12) continue;
      const lx = -(kyy * ex - kxy * ey) / det, ly = -(kxx * ey - kxy * ex) / det;
      if (imP) {
        X[p] += imP * lx;
        Y[p] += imP * ly;
      }
      if (imA) {
        X[a] -= imA * u * lx;
        Y[a] -= imA * u * ly;
      }
      if (imB) {
        X[b] -= imB * t * lx;
        Y[b] -= imB * t * ly;
      }
      if (iiP) A[p] += iiP * (rpx * ly - rpy * lx);
      if (iiA) A[a] -= iiA * u * (rax * ly - ray * lx);
      if (iiB) A[b] -= iiB * t * (rbx * ly - rby * lx);
    }
  };

  const solveAngles = () => {
    const X = x, Y = y, PX = px, PY = py, A = angle, PA = pangle, IM = invMass, II = invInertia;
    for (let i = 0; i < angleCount; i++) {
      const p = angleP[i], a = angleA[i], b = angleB[i];
      let rpx = 0, rpy = 0, rax = 0, ray = 0, rbx = 0, rby = 0;
      if (anyAngleAnchor) {
        const cp = Math.cos(A[p]), sp = Math.sin(A[p]), ca = Math.cos(A[a]), sa = Math.sin(A[a]), cb = Math.cos(A[b]), sb = Math.sin(A[b]);
        rpx = cp * anglePx[i] - sp * anglePy[i];
        rpy = sp * anglePx[i] + cp * anglePy[i];
        rax = ca * angleAx[i] - sa * angleAy[i];
        ray = sa * angleAx[i] + ca * angleAy[i];
        rbx = cb * angleBx[i] - sb * angleBy[i];
        rby = sb * angleBx[i] + cb * angleBy[i];
      }
      // arms from p to a and from p to b
      const ux = X[a] + rax - (X[p] + rpx), uy = Y[a] + ray - (Y[p] + rpy);
      const vx = X[b] + rbx - (X[p] + rpx), vy = Y[b] + rby - (Y[p] + rpy);
      const uu = ux * ux + uy * uy, vv = vx * vx + vy * vy;
      if (uu < 1e-12 || vv < 1e-12) continue;
      const now = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) * DEG_PER_RAD;
      const min = angleMin[i], max = angleMax[i], span = min === max ? 0 : wrap360(max - min) || 360;
      if (wrap360(now - min) <= span) continue;
      const over = wrap360(now - max), under = wrap360(min - now), err = (over < under ? over : -under) * RAD_PER_DEG;
      const gax = uy / uu, gay = -ux / uu, gbx = -vy / vv, gby = vx / vv, gpx = -gax - gbx, gpy = -gay - gby;
      const imP = IM[p], imA = IM[a], imB = IM[b];
      const tp = anyAngleAnchor ? gpy * rpx - gpx * rpy : 0;
      const ta = anyAngleAnchor ? gay * rax - gax * ray : 0;
      const tb = anyAngleAnchor ? gby * rbx - gbx * rby : 0;
      const iiP = anyAngleAnchor ? II[p] : 0, iiA = anyAngleAnchor ? II[a] : 0, iiB = anyAngleAnchor ? II[b] : 0;
      const w = imP * (gpx * gpx + gpy * gpy) + imA * (gax * gax + gay * gay) + imB * (gbx * gbx + gby * gby)
        + iiP * tp * tp + iiA * ta * ta + iiB * tb * tb;
      if (w < 1e-12) continue;
      const vel = gpx * (X[p] - PX[p]) + gpy * (Y[p] - PY[p]) + gax * (X[a] - PX[a]) + gay * (Y[a] - PY[a])
        + gbx * (X[b] - PX[b]) + gby * (Y[b] - PY[b]) + tp * (A[p] - PA[p]) + ta * (A[a] - PA[a]) + tb * (A[b] - PA[b]);
      const im = imP + imA + imB, compliance = im > 0 ? angleCompliance[i] * w / im : 0;
      const gain = dampingGain(angleDamping[i], compliance, w, h);
      const lambda = -(err + gain * vel) / ((1 + gain) * w + compliance / h2);
      if (imP) {
        X[p] += imP * lambda * gpx;
        Y[p] += imP * lambda * gpy;
      }
      // the outer points move along arcs, so the arm lengths stay
      if (imA) {
        const turn = -imA * lambda / uu, c = Math.cos(turn), s = Math.sin(turn);
        X[a] += c * ux - s * uy - ux;
        Y[a] += s * ux + c * uy - uy;
      }
      if (imB) {
        const turn = imB * lambda / vv, c = Math.cos(turn), s = Math.sin(turn);
        X[b] += c * vx - s * vy - vx;
        Y[b] += s * vx + c * vy - vy;
      }
      if (iiP) A[p] += iiP * lambda * tp;
      if (iiA) A[a] += iiA * lambda * ta;
      if (iiB) A[b] += iiB * lambda * tb;
    }
  };

  const solveTwists = () => {
    const A = angle, PA = pangle, II = invInertia;
    for (let i = 0; i < twistCount; i++) {
      const a = twistA[i], b = twistB[i], iiA = twistOneWay[i] === 1 ? 0 : II[a], iiB = II[b];
      const now = wrap180((A[b] - A[a]) * DEG_PER_RAD - twistRest[i]), min = twistMin[i];
      if (wrap360(now - min) <= twistSpan[i]) continue;
      const over = wrap360(now - twistMax[i]), under = wrap360(min - now), err = (over < under ? over : -under) * RAD_PER_DEG;
      const vel = A[b] - PA[b] - (A[a] - PA[a]);
      const lambda = -(err + twistGain[i] * vel) / twistDen[i];
      if (iiA) A[a] -= iiA * lambda;
      if (iiB) A[b] += iiB * lambda;
    }
  };

  const solveMotors = () => {
    const A = angle, PA = pangle, II = invInertia;
    for (let i = 0; i < motorCount; i++) {
      const a = motorA[i], b = motorB[i], iiA = motorOneWay[i] === 1 ? 0 : II[a], iiB = II[b];
      const vel = A[b] - PA[b] - (A[a] - PA[a]), max = motorTorque[i];
      let lambda = (motorSpeed[i] - vel) / (iiA + iiB);
      if (lambda > max) lambda = max;
      else if (lambda < -max) lambda = -max;
      if (iiA) A[a] -= iiA * lambda;
      if (iiB) A[b] += iiB * lambda;
    }
  };

  const solvePistons = () => {
    const X = x, Y = y, PX = px, PY = py, A = angle, PA = pangle, IM = invMass, II = invInertia;
    for (let i = 0; i < pistonCount; i++) {
      const a = pistonA[i], b = pistonB[i];
      let ax = X[a], ay = Y[a], bx = X[b], by = Y[b], rax = 0, ray = 0, rbx = 0, rby = 0;
      if (anyPistonAnchor) {
        anchor(a, pistonAx[i], pistonAy[i]);
        ax = anchorOut[0];
        ay = anchorOut[1];
        rax = anchorOut[2];
        ray = anchorOut[3];
        anchor(b, pistonBx[i], pistonBy[i]);
        bx = anchorOut[0];
        by = anchorOut[1];
        rbx = anchorOut[2];
        rby = anchorOut[3];
      }
      const dx = bx - ax, dy = by - ay, dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 1e-9) continue;
      const nx = dx / dist, ny = dy / dist, oneWay = pistonOneWay[i] === 1;
      const imA = oneWay ? 0 : IM[a], imB = IM[b];
      const iiA = anyPistonAnchor && !oneWay ? II[a] : 0, iiB = anyPistonAnchor ? II[b] : 0;
      const ta = rax * ny - ray * nx, tb = rbx * ny - rby * nx;
      const vel = nx * (X[b] - PX[b] - (X[a] - PX[a])) + ny * (Y[b] - PY[b] - (Y[a] - PY[a]))
        + tb * (A[b] - PA[b]) - ta * (A[a] - PA[a]);
      const w = imA + imB + iiA * ta * ta + iiB * tb * tb;
      if (w < 1e-12) continue;
      let lambda = (pistonSpeed[i] - vel) / w;
      const max = pistonForce[i];
      if (lambda > max) lambda = max;
      else if (lambda < -max) lambda = -max;
      if (imA) {
        X[a] -= imA * lambda * nx;
        Y[a] -= imA * lambda * ny;
      }
      if (imB) {
        X[b] += imB * lambda * nx;
        Y[b] += imB * lambda * ny;
      }
      if (iiA) A[a] -= iiA * lambda * ta;
      if (iiB) A[b] += iiB * lambda * tb;
    }
  };

  // ---------------------------------------------------------------------------------------------------------
  // substep 3: body-body contacts
  // ---------------------------------------------------------------------------------------------------------

  const solveBodyContacts = () => {
    const X = x, Y = y, PX = px, PY = py, A = angle, PA = pangle, IM = invMass, II = invInertia;
    const soft = anySoft, shapes = anyShapes, discs = discsOnly, watch = watching, threshold = bounceStep;
    const k0 = softK, k1 = softC, WX = worldX, WY = worldY;
    const TR = travel, TU = turned, SX = seenX, SY = seenY, SA = seenA, spare = spareOn && shapes && !discs && pairCount > 0;
    let skipped = 0;
    if (spare) {
      spareSeen += pairCount;
      // count what every body has moved since it was last seen
      for (let i = 0, n = ids.length; i < n; i++) {
        const cx = X[i], cy = Y[i], ca = A[i];
        if (cx !== SX[i] || cy !== SY[i] || ca !== SA[i]) {
          const dx = cx - SX[i], dy = cy - SY[i], da = ca - SA[i];
          TR[i] += (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy);
          TU[i] += da < 0 ? -da : da;
          SX[i] = cx;
          SY[i] = cy;
          SA[i] = ca;
        }
      }
    }
    const PT = pairTravel, PU = pairTurn, PL = pairLever, PS = pairSpare;
    for (let p = 0; p < pairCount; p++) {
      const a = pairBodyA[p], b = pairBodyB[p];
      if (spare) {
        // found apart with room to spare, and the two have not moved or turned enough since to use it up:
        // every point of the other hull is still beyond the edge that kept them apart (seen from that edge's
        // own body a point moves by no more than the two paths, plus each turn times its longest arm).
        // A pair with no room known has 0 to spare and is never skipped.
        const gone = TR[a] + TR[b];
        if (gone - PT[p] + (TU[a] + TU[b] - PU[p]) * (PL[p] + gone) < PS[p]) {
          skipped++;
          continue;
        }
      }
      if (discs) {
        // fast path: all hulls are discs and nothing turns
        const limit = pairReach[p], dx = X[b] - X[a], dy = Y[b] - Y[a], d2 = dx * dx + dy * dy;
        if (d2 >= limit * limit) continue;
        const dist = Math.sqrt(d2), nx = dist > 1e-9 ? dx / dist : 1, ny = dist > 1e-9 ? dy / dist : 0;
        const vx = X[a] - PX[a] - (X[b] - PX[b]), vy = Y[a] - PY[a] - (Y[b] - PY[b]), approach = vx * nx + vy * ny;
        if (watch) recordImpact(a, b, approach, X[a] + nx * pairRadiusA[p], Y[a] + ny * pairRadiusA[p]);
        const depth = limit - dist;
        contactPush(soft ? SOFT_SHARE * (pairSoftA[p] * pairRadiusA[p] + pairSoftB[p] * pairRadiusB[p]) : 0, depth, approach, 1, push, k0, k1);
        const total = push[0], still = push[1], moving = push[2];
        const imA = IM[a], imB = IM[b], la = -total / (imA + imB), ls = -still / (imA + imB);
        if (imA) {
          X[a] += imA * la * nx;
          Y[a] += imA * la * ny;
          PX[a] += imA * ls * nx;
          PY[a] += imA * ls * ny;
        }
        if (imB) {
          X[b] -= imB * la * nx;
          Y[b] -= imB * la * ny;
          PX[b] -= imB * ls * nx;
          PY[b] -= imB * ls * ny;
        }
        const friction = pairFriction[p];
        if (friction > 0) {
          const tx = -ny, ty = nx, vt = vx * tx + vy * ty, speed = vt < 0 ? -vt : vt;
          if (speed > 1e-9) {
            const max = friction * total, lt = (speed < max ? vt : vt < 0 ? -max : max) / (imA + imB);
            if (imA) {
              X[a] -= imA * lt * tx;
              Y[a] -= imA * lt * ty;
            }
            if (imB) {
              X[b] += imB * lt * tx;
              Y[b] += imB * lt * ty;
            }
          }
        }
        const bounce = pairBounce[p];
        if (bounce > 0 && approach > threshold) {
          const lb = (approach - moving + bounce * approach) / (imA + imB);
          if (imA) {
            PX[a] += imA * lb * nx;
            PY[a] += imA * lb * ny;
          }
          if (imB) {
            PX[b] -= imB * lb * nx;
            PY[b] -= imB * lb * ny;
          }
        }
        continue;
      }
      const limit = pairReach[p];
      let contacts = 1;
      if (shapes) {
        const ha = pairHullA[p], hb = pairHullB[p];
        if (hullSize[ha] >= 2 && hullSize[hb] >= 2) {
          const axis = pairAxis[p];
          if (poseX[ha] !== X[a] || poseY[ha] !== Y[a] || poseA[ha] !== A[a]) hullWorld(ha, X[a], Y[a], A[a]);
          if (poseX[hb] !== X[b] || poseY[hb] !== Y[b] || poseA[hb] !== A[b]) hullWorld(hb, X[b], Y[b], A[b]);
          // a pair that was apart: still apart if every point of the other hull is beyond the edge that kept it so
          contacts = -1;
          if (axis !== 0) {
            const onA = axis > 0, own = onA ? hullStart[ha] : hullStart[hb], n = onA ? hullSize[ha] : hullSize[hb], i = (onA ? axis : -axis) - 1;
            const p0 = own + i, p1 = i + 1 === n ? own : p0 + 1, ex = WX[p1] - WX[p0], ey = WY[p1] - WY[p0], len = Math.sqrt(ex * ex + ey * ey);
            if (len >= 1e-12) {
              const ux = ey / len, uy = -ex / len, from = onA ? hullStart[hb] : hullStart[ha], to = from + (onA ? hullSize[hb] : hullSize[ha]);
              let min = WX[from] * ux + WY[from] * uy;
              for (let k = from + 1; k < to; k++) {
                const d = WX[k] * ux + WY[k] * uy;
                if (d < min) min = d;
              }
              const room = min - (WX[p0] * ux + WY[p0] * uy) - limit;
              if (room > 0) {
                contacts = 0;
                if (spare) {
                  pairSpare[p] = room - SPARE;
                  pairTravel[p] = TR[a] + TR[b];
                  pairTurn[p] = TU[a] + TU[b];
                }
              }
            }
            if (contacts !== 0) {
              pairAxis[p] = 0;
              pairSpare[p] = 0;
            }
          }
          if (contacts !== 0) contacts = hullContact(p, ha, hb, manifold, limit);
        } else {
          const na = worldPoints(0, ha, X[a], Y[a], A[a]);
          const nb = worldPoints(1, hb, X[b], Y[b], A[b]);
          contacts = convexContact(aX, aY, na, bX, bY, nb, manifold, satScratch, limit);
        }
        if (contacts === 0) continue;
      } else {
        const dx = X[b] - X[a], dy = Y[b] - Y[a], dist = Math.hypot(dx, dy);
        manifold[0] = dist > 1e-9 ? dx / dist : 1;
        manifold[1] = dist > 1e-9 ? dy / dist : 0;
        manifold[2] = X[a];
        manifold[3] = Y[a];
        manifold[4] = X[b];
        manifold[5] = Y[b];
      }
      const radiusA = pairRadiusA[p], radiusB = pairRadiusB[p];
      const imA = IM[a], imB = IM[b], iiA = II[a], iiB = II[b];
      const nx = manifold[0], ny = manifold[1];
      // soft contacts share the push between the points that touch
      let share = 1;
      if (soft && contacts > 1 && pairSoftA[p] + pairSoftB[p] > 0) {
        share = 0;
        for (let c = 0; c < contacts; c++) {
          const m = 2 + c * 4;
          if ((manifold[m + 2] - manifold[m]) * manifold[0] + (manifold[m + 3] - manifold[m + 1]) * manifold[1] < limit) share++;
        }
        if (share === 0) share = 1;
      }
      for (let c = 0; c < contacts; c++) {
        const m = 2 + c * 4, qax = manifold[m], qay = manifold[m + 1], qbx = manifold[m + 2], qby = manifold[m + 3];
        const gap = (qbx - qax) * nx + (qby - qay) * ny;
        if (gap >= limit) continue;
        // arms from each centre of mass to the touching surface
        const rax = qax - X[a] + radiusA * nx, ray = qay - Y[a] + radiusA * ny;
        const rbx = qbx - X[b] - radiusB * nx, rby = qby - Y[b] - radiusB * ny;
        const wa = iiA > 0 ? A[a] - PA[a] : 0, wb = iiB > 0 ? A[b] - PA[b] : 0;
        const vx = X[a] - PX[a] - wa * ray - (X[b] - PX[b] - wb * rby);
        const vy = Y[a] - PY[a] + wa * rax - (Y[b] - PY[b] + wb * rbx);
        const approach = vx * nx + vy * ny;
        if (watch) recordImpact(a, b, approach, X[a] + rax, Y[a] + ray);
        const depth = limit - gap, sinkA = rax * nx + ray * ny, sinkB = -(rbx * nx + rby * ny);
        contactPush(soft ? SOFT_SHARE * (pairSoftA[p] * sinkA + pairSoftB[p] * sinkB) : 0, depth, approach, share, push, k0, k1);
        const total = push[0], still = push[1], moving = push[2];
        const ta = rax * ny - ray * nx, tb = rbx * ny - rby * nx;
        const w = imA + imB + iiA * ta * ta + iiB * tb * tb;
        if (w < 1e-12) continue;
        const la = -total / w, ls = -still / w;
        if (imA) {
          X[a] += imA * la * nx;
          Y[a] += imA * la * ny;
          PX[a] += imA * ls * nx;
          PY[a] += imA * ls * ny;
        }
        if (imB) {
          X[b] -= imB * la * nx;
          Y[b] -= imB * la * ny;
          PX[b] -= imB * ls * nx;
          PY[b] -= imB * ls * ny;
        }
        if (iiA) {
          A[a] += iiA * la * ta;
          PA[a] += iiA * ls * ta;
        }
        if (iiB) {
          A[b] -= iiB * la * tb;
          PA[b] -= iiB * ls * tb;
        }
        const friction = pairFriction[p];
        if (friction > 0) {
          const tx = -ny, ty = nx, vt = vx * tx + vy * ty, speed = vt < 0 ? -vt : vt;
          if (speed > 1e-9) {
            const fa = rax * nx + ray * ny, fb = rbx * nx + rby * ny;
            const wt = imA + imB + iiA * fa * fa + iiB * fb * fb;
            if (wt > 1e-12) {
              const max = friction * total * (wt / w), lt = -(speed < max ? vt : vt < 0 ? -max : max) / wt;
              if (imA) {
                X[a] += imA * lt * tx;
                Y[a] += imA * lt * ty;
              }
              if (imB) {
                X[b] -= imB * lt * tx;
                Y[b] -= imB * lt * ty;
              }
              if (iiA) A[a] += iiA * lt * fa;
              if (iiB) A[b] -= iiB * lt * fb;
            }
          }
        }
        const bounce = pairBounce[p];
        if (bounce > 0 && approach > threshold) {
          const lb = (approach - moving + bounce * approach) / w;
          if (imA) {
            PX[a] += imA * lb * nx;
            PY[a] += imA * lb * ny;
          }
          if (imB) {
            PX[b] -= imB * lb * nx;
            PY[b] -= imB * lb * ny;
          }
          if (iiA) PA[a] += iiA * lb * ta;
          if (iiB) PA[b] -= iiB * lb * tb;
        }
      }
      if (spare) {
        // the two may have been moved: count it now, the pairs after this one read it
        let cx = X[a], cy = Y[a], ca = A[a];
        if (cx !== SX[a] || cy !== SY[a] || ca !== SA[a]) {
          const dx = cx - SX[a], dy = cy - SY[a], da = ca - SA[a];
          TR[a] += (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy);
          TU[a] += da < 0 ? -da : da;
          SX[a] = cx;
          SY[a] = cy;
          SA[a] = ca;
        }
        cx = X[b];
        cy = Y[b];
        ca = A[b];
        if (cx !== SX[b] || cy !== SY[b] || ca !== SA[b]) {
          const dx = cx - SX[b], dy = cy - SY[b], da = ca - SA[b];
          TR[b] += (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy);
          TU[b] += da < 0 ? -da : da;
          SX[b] = cx;
          SY[b] = cy;
          SA[b] = ca;
        }
      }
    }
    spareSkipped += skipped;
  };

  // ---------------------------------------------------------------------------------------------------------
  // substep 4: body-edge contacts (only the body moves)
  // ---------------------------------------------------------------------------------------------------------

  const solveEdgeContacts = () => {
    const X = x, Y = y, PX = px, PY = py, A = angle, PA = pangle;
    const soft = anySoft, shapes = anyShapes, discs = discsOnly, watch = watching, threshold = bounceStep;
    const k0 = softK, k1 = softC;
    for (let e = 0; e < edgeCount; e++) {
      const b = contactBody[e];
      if (discs) {
        const x0 = segAx[e], y0 = segAy[e], bx = X[b], by = Y[b];
        const t = closestOnSegment(bx, by, x0, y0, segBx[e], segBy[e]);
        const qx = x0 + t * (segBx[e] - x0), qy = y0 + t * (segBy[e] - y0);
        let nx = bx - qx, ny = by - qy;
        const d2 = nx * nx + ny * ny, limit = contactReach[e];
        if (d2 >= limit * limit) continue;
        let dist = Math.sqrt(d2);
        if (dist <= 1e-9) {
          // centre on the line: push to the left of the segment
          const ex = segBx[e] - x0, ey = segBy[e] - y0, len = Math.sqrt(ex * ex + ey * ey);
          if (len <= 1e-9) continue;
          nx = -ey / len;
          ny = ex / len;
          dist = 0;
        } else {
          nx /= dist;
          ny /= dist;
        }
        const vx = X[b] - PX[b], vy = Y[b] - PY[b], approach = -(vx * nx + vy * ny);
        if (watch) recordImpact(b, -1 - contactEdge[e], approach, qx, qy);
        const depth = limit - dist;
        contactPush(soft ? SOFT_SHARE * (contactHullSoft[e] * contactRadius[e] + contactEdgeSoft[e]) : 0, depth, approach, 1, push, k0, k1);
        const total = push[0], still = push[1], moving = push[2];
        X[b] = bx + nx * total;
        Y[b] = by + ny * total;
        PX[b] += nx * still;
        PY[b] += ny * still;
        const friction = contactFriction[e];
        if (friction > 0) {
          const tx = -ny, ty = nx, vt = vx * tx + vy * ty, speed = vt < 0 ? -vt : vt;
          if (speed > 1e-9) {
            const max = friction * total, lt = speed < max ? vt : vt < 0 ? -max : max;
            X[b] -= lt * tx;
            Y[b] -= lt * ty;
          }
        }
        const bounce = contactBounce[e];
        if (bounce > 0 && approach > threshold) {
          const lb = approach - moving + bounce * approach;
          PX[b] -= nx * lb;
          PY[b] -= ny * lb;
        }
        continue;
      }
      const limit = contactReach[e], radius = contactRadius[e], im = invMass[b], ii = invInertia[b];
      const x0 = segAx[e], y0 = segAy[e], x1 = segBx[e], y1 = segBy[e];
      let contacts = 1;
      if (shapes) {
        const na = worldPoints(0, contactHull[e], X[b], Y[b], A[b]);
        bX[0] = x0;
        bY[0] = y0;
        bX[1] = x1;
        bY[1] = y1;
        contacts = convexContact(aX, aY, na, bX, bY, 2, manifold, satScratch, limit);
      } else {
        const t = closestOnSegment(X[b], Y[b], x0, y0, x1, y1);
        const qx = x0 + t * (x1 - x0), qy = y0 + t * (y1 - y0);
        let dx = qx - X[b], dy = qy - Y[b];
        const dist = Math.hypot(dx, dy);
        if (dist <= 1e-9) {
          const ex = x1 - x0, ey = y1 - y0, len = Math.hypot(ex, ey);
          if (len <= 1e-9) continue;
          dx = ey / len;
          dy = -ex / len;
        } else {
          dx /= dist;
          dy /= dist;
        }
        manifold[0] = dx;
        manifold[1] = dy;
        manifold[2] = X[b];
        manifold[3] = Y[b];
        manifold[4] = qx;
        manifold[5] = qy;
      }
      // normal from the edge to the body
      const nx = -manifold[0], ny = -manifold[1];
      let share = 1;
      if (soft && contacts > 1 && contactHullSoft[e] + contactEdgeSoft[e] > 0) {
        share = 0;
        for (let c = 0; c < contacts; c++) {
          const m = 2 + c * 4;
          if ((manifold[m + 2] - manifold[m]) * manifold[0] + (manifold[m + 3] - manifold[m + 1]) * manifold[1] < limit) share++;
        }
        if (share === 0) share = 1;
      }
      for (let c = 0; c < contacts; c++) {
        const m = 2 + c * 4, qax = manifold[m], qay = manifold[m + 1], qbx = manifold[m + 2], qby = manifold[m + 3];
        const gap = (qbx - qax) * -nx + (qby - qay) * -ny;
        if (gap >= limit) continue;
        const rx = qax - X[b] - radius * nx, ry = qay - Y[b] - radius * ny;
        const w = ii > 0 ? A[b] - PA[b] : 0;
        const vx = X[b] - PX[b] - w * ry, vy = Y[b] - PY[b] + w * rx;
        const approach = -(vx * nx + vy * ny);
        if (watch) recordImpact(b, -1 - contactEdge[e], approach, qax - radius * nx, qay - radius * ny);
        const depth = limit - gap;
        contactPush(soft ? SOFT_SHARE * (contactHullSoft[e] * -(rx * nx + ry * ny) + contactEdgeSoft[e]) : 0, depth, approach, share, push, k0, k1);
        const total = push[0], still = push[1], moving = push[2];
        const arm = rx * -ny - ry * -nx, wn = im + ii * arm * arm;
        if (ii === 0) {
          X[b] += total * nx;
          Y[b] += total * ny;
          PX[b] += still * nx;
          PY[b] += still * ny;
        } else {
          if (wn < 1e-12) continue;
          const la = total / wn, ls = still / wn;
          X[b] += im * la * nx;
          Y[b] += im * la * ny;
          PX[b] += im * ls * nx;
          PY[b] += im * ls * ny;
          A[b] -= ii * la * arm;
          PA[b] -= ii * ls * arm;
        }
        const friction = contactFriction[e];
        if (friction > 0) {
          const tx = -ny, ty = nx, vt = vx * tx + vy * ty, speed = vt < 0 ? -vt : vt;
          if (speed > 1e-9) {
            const fa = rx * nx + ry * ny, wt = im + ii * fa * fa;
            if (wt > 1e-12 && wn > 1e-12) {
              const max = friction * total * (wt / wn), lt = -(speed < max ? vt : vt < 0 ? -max : max) / wt;
              X[b] += im * lt * tx;
              Y[b] += im * lt * ty;
              A[b] += ii * lt * fa;
            }
          }
        }
        const bounce = contactBounce[e];
        if (bounce > 0 && approach > threshold) {
          const extra = approach - moving + bounce * approach;
          if (ii === 0) {
            PX[b] -= extra * nx;
            PY[b] -= extra * ny;
          } else {
            const lb = extra / (im + ii * arm * arm);
            PX[b] -= im * lb * nx;
            PY[b] -= im * lb * ny;
            PA[b] += ii * lb * arm;
          }
        }
      }
    }
  };

  // ---------------------------------------------------------------------------------------------------------
  // end: sensor overlaps and write back
  // ---------------------------------------------------------------------------------------------------------

  const findOverlaps = () => {
    const n = ids.length;
    for (let i = 0; i < senseCount; i++) {
      const ha = senseHullA[i], hb = senseHullB[i], a = hullBody[ha], b = hullBody[hb];
      const key = a < b ? a * n + b : b * n + a;
      if (sensed.has(key)) continue;
      const limit = hullRadius[ha] + hullRadius[hb] + SENSOR_MARGIN;
      const na = worldPoints(0, ha, x[a], y[a], angle[a]);
      const nb = worldPoints(1, hb, x[b], y[b], angle[b]);
      const contacts = convexContact(aX, aY, na, bX, bY, nb, manifold, satScratch, limit);
      let hit = false;
      for (let c = 0; c < contacts && !hit; c++) {
        const m = 2 + c * 4;
        hit = (manifold[m + 2] - manifold[m]) * manifold[0] + (manifold[m + 3] - manifold[m + 1]) * manifold[1] < limit;
      }
      if (hit) {
        sensed.add(key);
        if (senseFlags[i] & 1) overlapList.push({ sensor: ids[a], other: ids[b] });
        if (senseFlags[i] & 2) overlapList.push({ sensor: ids[b], other: ids[a] });
      }
    }
    sensed.clear();
  };

  const writeBack = () => {
    const n = ids.length;
    for (let i = 0; i < n; i++) {
      const pos = posObjects[i];
      if (comX[i] !== 0 || comY[i] !== 0) {
        const c = Math.cos(angle[i]), s = Math.sin(angle[i]);
        pos.x = x[i] - (c * comX[i] - s * comY[i]);
        pos.y = y[i] - (s * comX[i] + c * comY[i]);
      } else {
        pos.x = x[i];
        pos.y = y[i];
      }
      const body = state.points[ids[i]];
      body.pos = pos;
      if (invInertia[i] > 0) body.rotation = angle[i] * DEG_PER_RAD;
    }
  };

  // ---------------------------------------------------------------------------------------------------------
  // Public calls
  // ---------------------------------------------------------------------------------------------------------

  // Everything before the substeps. Returns the number of substeps to run (0 if dt is not above 0).
  const begin = (next, dt, gravity = 0, forces, torques, substeps = DEFAULT_SUBSTEPS) => {
    running = false;
    if (!(dt > 0)) return 0;
    sync(next);
    const count = substeps >= 1 ? Math.round(substeps) : 1;
    if (count !== lastSubsteps) {
      // keep the speed when the substep length changes (linear only, as in the original)
      const ratio = lastSubsteps / count;
      for (let i = 0; i < ids.length; i++) {
        px[i] = x[i] - (x[i] - px[i]) * ratio;
        py[i] = y[i] - (y[i] - py[i]) * ratio;
      }
      lastSubsteps = count;
    }
    state = next;
    running = true;
    h = dt / lastSubsteps;
    h2 = h * h;
    softK = SOFTNESS_GRAVITY * h * h;
    softC = 2 * h * Math.sqrt(SOFTNESS_GRAVITY);
    bounceStep = BOUNCE_THRESHOLD * h;
    gravityDrop = -gravity * h2;
    watching = next.watchImpacts === true;
    impactList.length = 0;
    overlapList.length = 0;
    if (watching) {
      const swap = touchedBefore;
      touchedBefore = touching;
      touching = swap;
      touching.clear();
    } else if (touching.size > 0) {
      touching.clear();
      touchedBefore.clear();
      fresh = true;
    }
    readBodies(forces, torques);
    readLinks();
    readLines();
    readAngles();
    readTwists();
    readMotors();
    readPistons();
    readHulls();
    if (worldX.length < localX.length) {
      const size = localX.length;
      worldX = new Float64Array(size);
      worldY = new Float64Array(size);
    }
    if (poseX.length < hullCount) {
      poseX = new Float64Array(hullCount * 2);
      poseY = new Float64Array(hullCount * 2);
      poseA = new Float64Array(hullCount * 2);
    }
    poseA.fill(NaN, 0, hullCount); // the hulls' own points may be new this tick
    const bodies = ids.length;
    spareOn = (spareTick++ & 15) === 0 || (spareSeen > 0 && spareSkipped * 2 >= spareSeen);
    if (spareOn) {
      spareSkipped = 0;
      spareSeen = 0;
    }
    if (travel.length < bodies) {
      travel = new Float64Array(bodies * 2);
      turned = new Float64Array(bodies * 2);
      seenX = new Float64Array(bodies * 2);
      seenY = new Float64Array(bodies * 2);
      seenA = new Float64Array(bodies * 2);
    }
    for (let i = 0; i < bodies; i++) {
      travel[i] = 0;
      turned[i] = 0;
      seenX[i] = x[i];
      seenY[i] = y[i];
      seenA[i] = angle[i];
    }
    findPairs();
    const softEdge = findEdgeContacts();
    anyShapes = false;
    for (let i = 0; i < hullCount; i++) {
      if (hullReach[i] > 0) {
        anyShapes = true;
        break;
      }
    }
    anySoft = softEdge;
    if (!anySoft) {
      for (let i = 0; i < hullCount; i++) {
        if (hullSoftness[i] > 0) {
          anySoft = true;
          break;
        }
      }
    }
    discsOnly = !anyShapes && turningCount === 0;
    return lastSubsteps;
  };

  // One substep. Does nothing outside begin..end.
  const substep = () => {
    if (!running) return;
    integrate();
    solveLinks();
    solveLines();
    solveAngles();
    solveTwists();
    solveMotors();
    solvePistons();
    solveBodyContacts();
    solveEdgeContacts();
  };

  const end = () => {
    if (!running) return;
    running = false;
    findOverlaps();
    writeBack();
    if (fresh) {
      impactList.length = 0;
      fresh = false;
    }
    state = null;
  };

  const step = (next, dt, gravity, forces, torques, substeps) => {
    const count = begin(next, dt, gravity, forces, torques, substeps);
    if (count === 0) return;
    for (let i = 0; i < count; i++) substep();
    end();
  };

  // length of the substep that px,py refer to, taking a tick of 1/60 s
  const assumedStep = () => DEFAULT_STEP / lastSubsteps;

  const velocity = id => {
    const i = indexOf[id];
    if (i === undefined) return { x: 0, y: 0 };
    const s = assumedStep();
    return { x: (x[i] - px[i]) / s, y: (y[i] - py[i]) / s };
  };

  const setVelocity = (id, v) => {
    const i = indexOf[id];
    if (i === undefined) return;
    const s = assumedStep();
    px[i] = x[i] - v.x * s;
    py[i] = y[i] - v.y * s;
  };

  // Moves a body so that its pos is `to`, keeping its speed.
  const teleport = (id, to) => {
    const i = indexOf[id];
    if (i === undefined) return;
    let ox = 0, oy = 0;
    if (comX[i] !== 0 || comY[i] !== 0) {
      const c = Math.cos(angle[i]), s = Math.sin(angle[i]);
      ox = c * comX[i] - s * comY[i];
      oy = s * comX[i] + c * comY[i];
    }
    const dx = to.x + ox - x[i], dy = to.y + oy - y[i];
    x[i] += dx;
    y[i] += dy;
    px[i] += dx;
    py[i] += dy;
    const pos = posObjects[i];
    pos.x = to.x;
    pos.y = to.y;
  };

  const reset = () => {
    ids = [];
    indexOf = {};
    posObjects = [];
    x = new Float64Array(0);
    y = new Float64Array(0);
    px = new Float64Array(0);
    py = new Float64Array(0);
    lastSubsteps = DEFAULT_SUBSTEPS;
    running = false;
  };

  const hulls = {
    get count() { return hullCount; },
    get body() { return hullBody; },
    get start() { return hullStart; },
    get size() { return hullSize; },
    get lx() { return localX; },
    get ly() { return localY; },
    get radius() { return hullRadius; },
    get cx() { return hullCx; },
    get cy() { return hullCy; },
    get bound() { return hullBound; },
    get friction() { return hullFriction; },
    get bounce() { return hullBounce; },
    get softness() { return hullSoftness; },
    get layers() { return hullLayers; },
  };

  return {
    begin,
    substep,
    end,
    step,
    sync,
    velocity,
    setVelocity,
    teleport,
    reset,
    impacts: () => impactList,
    overlaps: () => overlapList,
    count: () => ids.length,
    index: id => indexOf[id],
    get x() { return x; },
    get y() { return y; },
    get px() { return px; },
    get py() { return py; },
    get angle() { return angle; },
    get pangle() { return pangle; },
    get invMass() { return invMass; },
    get invInertia() { return invInertia; },
    hulls,
  };
}

export const makeSolver = createBodySolver;
