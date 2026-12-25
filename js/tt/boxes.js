// boxes.js — boxes that fall, hang from a finger on a spring and bump into each other.
//
// These are the steps of Matter.js 0.19 (Liam Brummitt and contributors, MIT licence), the library the web
// page this was first needed for ran on: written again here for boxes alone, step for step and number for
// number, so that a text plucked in todo tipo hangs, flies and is knocked about as it was there (the tests
// run both side by side and ask for the same numbers). Nothing else in todo tipo moves this way: a page's
// parts are the engine's own (js/body-host.js).
//
//   const w = createBoxes({ gravity: 0.12 });
//   const b = w.add(x, y, width, height, { restitution, friction, frictionAir, inertia });  // px, y down; inertia: × its own
//   const s = w.hold(b, ax, ay, bx, by, { stiffness, damping });  // a spring of no length from the point (ax, ay)
//   s.pointA.x = …;                                               // to the box's own point (bx, by, from its middle)
//   w.release(s) · w.remove(b) · w.step()                         // a step is a sixtieth of a second
//   w.speed(b, vx, vy) · w.spin(b, v) · w.push(b, fx, fy)         // px a step, radians a step, a force for one step
//   b.position, b.angle, b.angularVelocity: read as they are
//
// Pure: no DOM.

const BASE = 1000 / 60, STEP2 = BASE * BASE;
const WARMING = 0.4, MIN_LENGTH = 0.000001;                                  // springs
const RESTING = 2, RESTING_TANGENT = Math.sqrt(6), POSITION_DAMPEN = 0.9, POSITION_WARMING = 0.8, FRICTION_NORMAL = 5, FRICTION_MAX_STATIC = Number.MAX_VALUE; // contacts
const POSITION_ROUNDS = 6, VELOCITY_ROUNDS = 4, SPRING_ROUNDS = 2;

export function createBoxes({ gravity = 1, gravityScale = 0.001 } = {}) {
  let nextId = 1; // (the library's own world took 0: a box's number is what the breeze goes by)
  const bodies = [], springs = [], pairs = [], table = new Map();
  let sorted = [], modified = false;

  // ── a box's corners, the sides it is tested by, and the room it takes ──
  const translate = (vs, x, y) => { for (const v of vs) { v.x += x; v.y += y; } };
  const rotate = (vs, a, cx, cy) => {
    if (a === 0) return;
    const c = Math.cos(a), s = Math.sin(a);
    for (const v of vs) { const dx = v.x - cx, dy = v.y - cy; v.x = cx + (dx * c - dy * s); v.y = cy + (dx * s + dy * c); }
  };
  const turnAxes = (axes, a) => {
    if (a === 0) return;
    const c = Math.cos(a), s = Math.sin(a);
    for (const ax of axes) { const x = ax.x * c - ax.y * s; ax.y = ax.x * s + ax.y * c; ax.x = x; }
  };
  // (the room it takes reaches as far as it is going this step)
  function bound(b) {
    const B = b.bounds, v = b.velocity;
    B.minX = Infinity; B.maxX = -Infinity; B.minY = Infinity; B.maxY = -Infinity;
    for (const p of b.vertices) { if (p.x > B.maxX) B.maxX = p.x; if (p.x < B.minX) B.minX = p.x; if (p.y > B.maxY) B.maxY = p.y; if (p.y < B.minY) B.minY = p.y; }
    if (v.x > 0) B.maxX += v.x; else B.minX += v.x;
    if (v.y > 0) B.maxY += v.y; else B.minY += v.y;
  }

  function add(x, y, w, h, o = {}) {
    const corners = [[0, 0], [w, 0], [w, h], [0, h]], cross = (a, b) => a[0] * b[1] - a[1] * b[0], dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    // its area and middle, then its weight and how hard it is to turn, from its corners as the library works them out
    let area = 0, cx = 0, cy = 0;
    for (let i = 0, j = 3; i < 4; j = i, i++) area += (corners[j][0] - corners[i][0]) * (corners[j][1] + corners[i][1]);
    const signed = area / 2; area = Math.abs(area) / 2;
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, c = cross(corners[i], corners[j]); cx += (corners[i][0] + corners[j][0]) * c; cy += (corners[i][1] + corners[j][1]) * c; }
    cx /= 6 * signed; cy /= 6 * signed;
    const own = corners.map(([px, py]) => [px - cx, py - cy]), mass = (o.density ?? 0.001) * area;
    let top = 0, bottom = 0;
    for (let n = 0; n < 4; n++) { const j = (n + 1) % 4, c = Math.abs(cross(own[j], own[n])); top += c * (dot(own[j], own[j]) + dot(own[j], own[n]) + dot(own[n], own[n])); bottom += c; }
    const inertia = 4 * (mass / 6 * (top / bottom)) * (o.inertia ?? 1);
    const b = {
      id: nextId++, position: { x, y }, positionPrev: { x, y }, angle: 0, anglePrev: 0, velocity: { x: 0, y: 0 }, angularVelocity: 0,
      force: { x: 0, y: 0 }, torque: 0, constraintImpulse: { x: 0, y: 0, angle: 0 }, positionImpulse: { x: 0, y: 0 }, totalContacts: 0,
      vertices: null, axes: [{ x: 0, y: 1 }, { x: -1, y: 0 }], bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
      mass, inverseMass: 1 / mass, inertia, inverseInertia: 1 / inertia,
      frictionAir: o.frictionAir ?? 0.01, friction: o.friction ?? 0.1, frictionStatic: 0.5, restitution: o.restitution ?? 0, slop: 0.05, width: w, height: h
    };
    b.vertices = own.map(([px, py], index) => ({ x: px + x, y: py + y, index, body: b }));
    bound(b);
    bodies.push(b); modified = true;
    return b;
  }
  function remove(b) { const i = bodies.indexOf(b); if (i >= 0) { bodies.splice(i, 1); modified = true; } }
  function hold(b, ax, ay, bx, by, o = {}) {
    const s = { id: nextId++, body: b, pointA: { x: ax, y: ay }, pointB: { x: bx, y: by }, angleB: b.angle, stiffness: o.stiffness || 0.7, damping: o.damping || 0 };
    springs.push(s);
    return s;
  }
  function release(s) { const i = springs.indexOf(s); if (i >= 0) springs.splice(i, 1); }

  // ── a step ──
  function integrate(b) {
    const air = 1 - b.frictionAir, vx = b.position.x - b.positionPrev.x, vy = b.position.y - b.positionPrev.y;
    b.velocity.x = vx * air + b.force.x / b.mass * STEP2;
    b.velocity.y = vy * air + b.force.y / b.mass * STEP2;
    b.positionPrev.x = b.position.x; b.positionPrev.y = b.position.y;
    b.position.x += b.velocity.x; b.position.y += b.velocity.y;
    b.angularVelocity = (b.angle - b.anglePrev) * air + b.torque / b.inertia * STEP2;
    b.anglePrev = b.angle; b.angle += b.angularVelocity;
    translate(b.vertices, b.velocity.x, b.velocity.y);
    if (b.angularVelocity !== 0) { rotate(b.vertices, b.angularVelocity, b.position.x, b.position.y); turnAxes(b.axes, b.angularVelocity); }
    bound(b);
  }

  // the springs: what they did last step is done again first (a share of it), then each pulls its box to its point
  function pull(s) {
    const b = s.body, pB = s.pointB, turn = b.angle - s.angleB, co = Math.cos(turn), si = Math.sin(turn);
    const rx = pB.x * co - pB.y * si; pB.y = pB.x * si + pB.y * co; pB.x = rx; // (its own point turns with it)
    s.angleB = b.angle;
    const dx = s.pointA.x - (b.position.x + pB.x), dy = s.pointA.y - (b.position.y + pB.y);
    let len = Math.sqrt(dx * dx + dy * dy);
    if (len < MIN_LENGTH) len = MIN_LENGTH;
    const k = (len - 0) / len * s.stiffness, fx = dx * k, fy = dy * k, massTotal = b.inverseMass, resistance = massTotal + b.inverseInertia, share = b.inverseMass / massTotal;
    let nx = 0, ny = 0, nv = 0;
    if (s.damping > 0) { nx = dx / len; ny = dy / len; nv = nx * (b.position.x - b.positionPrev.x) + ny * (b.position.y - b.positionPrev.y); }
    b.constraintImpulse.x += fx * share; b.constraintImpulse.y += fy * share;
    b.position.x += fx * share; b.position.y += fy * share;
    if (s.damping > 0) { b.positionPrev.x += s.damping * nx * nv * share; b.positionPrev.y += s.damping * ny * nv * share; }
    const torque = (pB.x * fy - pB.y * fx) / resistance * b.inverseInertia;
    b.constraintImpulse.angle += torque; b.angle += torque;
  }
  function springsPass() {
    for (const b of bodies) { const i = b.constraintImpulse; if (i.x === 0 && i.y === 0 && i.angle === 0) continue; b.position.x += i.x; b.position.y += i.y; b.angle += i.angle; }
    for (let n = 0; n < SPRING_ROUNDS; n++) for (const s of springs) pull(s);
    for (const b of bodies) {
      const i = b.constraintImpulse;
      if (i.x === 0 && i.y === 0 && i.angle === 0) continue;
      translate(b.vertices, i.x, i.y);
      if (i.angle !== 0) { rotate(b.vertices, i.angle, b.position.x, b.position.y); turnAxes(b.axes, i.angle); }
      bound(b);
      i.angle *= WARMING; i.x *= WARMING; i.y *= WARMING;
    }
  }

  // do two boxes overlap, and how: along which side, how deep, and at which corners
  const oAB = { axis: null, overlap: 0 }, oBA = { axis: null, overlap: 0 }, found2 = [null, null];
  function overlapAxes(out, va, vb, axes) {
    let least = Number.MAX_VALUE, which = 0;
    for (let i = 0; i < axes.length; i++) {
      const ax = axes[i].x, ay = axes[i].y;
      let minA = va[0].x * ax + va[0].y * ay, minB = vb[0].x * ax + vb[0].y * ay, maxA = minA, maxB = minB, d;
      for (let j = 1; j < va.length; j++) { d = va[j].x * ax + va[j].y * ay; if (d > maxA) maxA = d; else if (d < minA) minA = d; }
      for (let j = 1; j < vb.length; j++) { d = vb[j].x * ax + vb[j].y * ay; if (d > maxB) maxB = d; else if (d < minB) minB = d; }
      const ab = maxA - minB, ba = maxB - minA, o = ab < ba ? ab : ba;
      if (o < least) { least = o; which = i; if (o <= 0) break; }
    }
    out.axis = axes[which]; out.overlap = least;
  }
  function supports(a, b, nx, ny) {
    const vs = b.vertices, n = vs.length, px = a.position.x, py = a.position.y;
    let near = Number.MAX_VALUE, va = null, d;
    for (let j = 0; j < n; j++) { d = nx * (px - vs[j].x) + ny * (py - vs[j].y); if (d < near) { near = d; va = vs[j]; } }
    const vc = vs[(n + va.index - 1) % n], vb = vs[(va.index + 1) % n];
    near = nx * (px - vc.x) + ny * (py - vc.y);
    found2[0] = va; found2[1] = nx * (px - vb.x) + ny * (py - vb.y) < near ? vb : vc;
    return found2; // (one pair of corners is kept for both boxes, as the library keeps it: the last asked for is what it holds)
  }
  function contains(vs, p) {
    let v = vs[vs.length - 1];
    for (let i = 0; i < vs.length; i++) { const nv = vs[i]; if ((p.x - v.x) * (nv.y - v.y) + (p.y - v.y) * (v.x - nv.x) > 0) return false; v = nv; }
    return true;
  }
  const keyOf = (a, b) => (a.id < b.id ? a.id + ':' + b.id : b.id + ':' + a.id);
  function collide(a, b) {
    overlapAxes(oAB, a.vertices, b.vertices, a.axes);
    if (oAB.overlap <= 0) return null;
    overlapAxes(oBA, b.vertices, a.vertices, b.axes);
    if (oBA.overlap <= 0) return null;
    const pair = table.get(keyOf(a, b));
    const col = pair ? pair.collision : { bodyA: a.id < b.id ? a : b, bodyB: a.id < b.id ? b : a, normal: { x: 0, y: 0 }, tangent: { x: 0, y: 0 }, penetration: { x: 0, y: 0 }, depth: 0, supports: [], pair: null };
    a = col.bodyA; b = col.bodyB;
    const least = oAB.overlap < oBA.overlap ? oAB : oBA, ax = least.axis.x, ay = least.axis.y, n = col.normal, sup = col.supports;
    if (ax * (b.position.x - a.position.x) + ay * (b.position.y - a.position.y) < 0) { n.x = ax; n.y = ay; } else { n.x = -ax; n.y = -ay; }
    col.tangent.x = -n.y; col.tangent.y = n.x;
    col.depth = least.overlap;
    col.penetration.x = n.x * col.depth; col.penetration.y = n.y * col.depth;
    const sB = supports(a, b, n.x, n.y);
    let count = 0;
    if (contains(a.vertices, sB[0])) sup[count++] = sB[0];
    if (contains(a.vertices, sB[1])) sup[count++] = sB[1];
    if (count < 2) {
      const sA = supports(b, a, -n.x, -n.y);
      if (contains(b.vertices, sA[0])) sup[count++] = sA[0];
      if (count < 2 && contains(b.vertices, sA[1])) sup[count++] = sA[1];
    }
    if (count === 0) sup[count++] = sB[0];
    sup.length = count;
    return col;
  }
  function meet(pair, col) {
    const A = col.bodyA, B = col.bodyB;
    pair.collision = col; pair.separation = col.depth;
    pair.friction = A.friction < B.friction ? A.friction : B.friction;
    pair.frictionStatic = A.frictionStatic > B.frictionStatic ? A.frictionStatic : B.frictionStatic;
    pair.restitution = A.restitution > B.restitution ? A.restitution : B.restitution;
    pair.slop = A.slop > B.slop ? A.slop : B.slop;
    col.pair = pair; pair.active.length = 0;
    for (const s of col.supports) { const id = s.body === A ? s.index : A.vertices.length + s.index; pair.active.push(pair.contacts[id] || (pair.contacts[id] = { vertex: s, normalImpulse: 0, tangentImpulse: 0 })); }
  }
  function findPairs() {
    sorted.sort((a, b) => a.bounds.minX - b.bounds.minX);
    for (const p of pairs) p.confirmed = false;
    for (let i = 0; i < sorted.length; i++) {
      const A = sorted[i], maxX = A.bounds.maxX, maxY = A.bounds.maxY, minY = A.bounds.minY;
      for (let j = i + 1; j < sorted.length; j++) {
        const B = sorted[j];
        if (B.bounds.minX > maxX) break;
        if (maxY < B.bounds.minY || minY > B.bounds.maxY) continue;
        const col = collide(A, B);
        if (!col) continue;
        let pair = col.pair;
        if (!pair) { pair = { key: keyOf(A, B), collision: col, contacts: [], active: [], separation: 0, confirmed: true, friction: 0, frictionStatic: 0, restitution: 0, slop: 0 }; table.set(pair.key, pair); pairs.push(pair); }
        meet(pair, col); pair.confirmed = true;
      }
    }
    for (let i = pairs.length - 1; i >= 0; i--) if (!pairs[i].confirmed) { table.delete(pairs[i].key); pairs.splice(i, 1); }
  }
  // boxes one inside another are moved apart, a share each round
  function apart() {
    for (const p of pairs) { const n = p.active.length; p.collision.bodyA.totalContacts += n; p.collision.bodyB.totalContacts += n; }
    for (let round = 0; round < POSITION_ROUNDS; round++) {
      for (const p of pairs) {
        const c = p.collision, A = c.bodyA, B = c.bodyB, n = c.normal;
        p.separation = n.x * (B.positionImpulse.x + c.penetration.x - A.positionImpulse.x) + n.y * (B.positionImpulse.y + c.penetration.y - A.positionImpulse.y);
      }
      for (const p of pairs) {
        const c = p.collision, A = c.bodyA, B = c.bodyB, n = c.normal, imp = p.separation - p.slop;
        let share = POSITION_DAMPEN / A.totalContacts;
        A.positionImpulse.x += n.x * imp * share; A.positionImpulse.y += n.y * imp * share;
        share = POSITION_DAMPEN / B.totalContacts;
        B.positionImpulse.x -= n.x * imp * share; B.positionImpulse.y -= n.y * imp * share;
      }
    }
    for (const b of bodies) {
      const i = b.positionImpulse, ix = i.x, iy = i.y, v = b.velocity;
      b.totalContacts = 0;
      if (ix === 0 && iy === 0) continue;
      translate(b.vertices, ix, iy); bound(b);
      b.position.x += ix; b.position.y += iy;
      b.positionPrev.x += ix; b.positionPrev.y += iy; // (moved, not sped up)
      if (ix * v.x + iy * v.y < 0) { i.x = 0; i.y = 0; } else { i.x *= POSITION_WARMING; i.y *= POSITION_WARMING; }
    }
  }
  // and what they hit each other with: a knock along the side they meet on, a rub along it
  function knocks() {
    for (const p of pairs) {
      const c = p.collision, A = c.bodyA, B = c.bodyB, n = c.normal, t = c.tangent;
      for (const k of p.active) {
        const ni = k.normalImpulse, ti = k.tangentImpulse;
        if (ni === 0 && ti === 0) continue;
        const ix = n.x * ni + t.x * ti, iy = n.y * ni + t.y * ti, v = k.vertex;
        A.positionPrev.x += ix * A.inverseMass; A.positionPrev.y += iy * A.inverseMass;
        A.anglePrev += A.inverseInertia * ((v.x - A.position.x) * iy - (v.y - A.position.y) * ix);
        B.positionPrev.x -= ix * B.inverseMass; B.positionPrev.y -= iy * B.inverseMass;
        B.anglePrev -= B.inverseInertia * ((v.x - B.position.x) * iy - (v.y - B.position.y) * ix);
      }
    }
    for (let round = 0; round < VELOCITY_ROUNDS; round++) for (const p of pairs) {
      const c = p.collision, A = c.bodyA, B = c.bodyB, av = A.velocity, bv = B.velocity, nx = c.normal.x, ny = c.normal.y, tx = c.tangent.x, ty = c.tangent.y;
      const contacts = p.active, each = 1 / contacts.length, inverseMassTotal = A.inverseMass + B.inverseMass, friction = p.friction * p.frictionStatic * FRICTION_NORMAL;
      av.x = A.position.x - A.positionPrev.x; av.y = A.position.y - A.positionPrev.y;
      bv.x = B.position.x - B.positionPrev.x; bv.y = B.position.y - B.positionPrev.y;
      A.angularVelocity = A.angle - A.anglePrev; B.angularVelocity = B.angle - B.anglePrev;
      for (const k of contacts) {
        const v = k.vertex, oax = v.x - A.position.x, oay = v.y - A.position.y, obx = v.x - B.position.x, oby = v.y - B.position.y;
        const pax = av.x - oay * A.angularVelocity, pay = av.y + oax * A.angularVelocity;
        const rx = pax - (bv.x - oby * B.angularVelocity), ry = pay - (bv.y + obx * B.angularVelocity);
        const normalVelocity = nx * rx + ny * ry, tangentVelocity = tx * rx + ty * ry;
        const overlap = p.separation + normalVelocity;
        let force = Math.min(overlap, 1);
        force = overlap < 0 ? 0 : force;
        const limit = force * friction;
        let tangentImpulse, maxFriction;
        if (tangentVelocity < -limit || tangentVelocity > limit) {
          maxFriction = tangentVelocity > 0 ? tangentVelocity : -tangentVelocity;
          tangentImpulse = p.friction * (tangentVelocity > 0 ? 1 : -1);
          if (tangentImpulse < -maxFriction) tangentImpulse = -maxFriction; else if (tangentImpulse > maxFriction) tangentImpulse = maxFriction;
        } else { tangentImpulse = tangentVelocity; maxFriction = FRICTION_MAX_STATIC; }
        const oAcN = oax * ny - oay * nx, oBcN = obx * ny - oby * nx, share = each / (inverseMassTotal + A.inverseInertia * oAcN * oAcN + B.inverseInertia * oBcN * oBcN);
        let normalImpulse = (1 + p.restitution) * normalVelocity * share;
        tangentImpulse *= share;
        if (normalVelocity < -RESTING) k.normalImpulse = 0; // (a hard knock: nothing is kept of it)
        else { const was = k.normalImpulse; k.normalImpulse += normalImpulse; if (k.normalImpulse > 0) k.normalImpulse = 0; normalImpulse = k.normalImpulse - was; }
        if (tangentVelocity < -RESTING_TANGENT || tangentVelocity > RESTING_TANGENT) k.tangentImpulse = 0;
        else { const was = k.tangentImpulse; k.tangentImpulse += tangentImpulse; if (k.tangentImpulse < -maxFriction) k.tangentImpulse = -maxFriction; if (k.tangentImpulse > maxFriction) k.tangentImpulse = maxFriction; tangentImpulse = k.tangentImpulse - was; }
        const ix = nx * normalImpulse + tx * tangentImpulse, iy = ny * normalImpulse + ty * tangentImpulse;
        A.positionPrev.x += ix * A.inverseMass; A.positionPrev.y += iy * A.inverseMass;
        A.anglePrev += (oax * iy - oay * ix) * A.inverseInertia;
        B.positionPrev.x -= ix * B.inverseMass; B.positionPrev.y -= iy * B.inverseMass;
        B.anglePrev -= (obx * iy - oby * ix) * B.inverseInertia;
      }
    }
  }

  function step() {
    if (modified) { sorted = bodies.slice(); modified = false; }
    if (gravity !== 0 && gravityScale !== 0) for (const b of bodies) b.force.y += b.mass * gravity * gravityScale;
    for (const b of bodies) integrate(b);
    springsPass();
    findPairs();
    apart();
    springsPass();
    knocks();
    for (const b of bodies) {
      b.velocity.x = b.position.x - b.positionPrev.x; b.velocity.y = b.position.y - b.positionPrev.y;
      b.angularVelocity = b.angle - b.anglePrev;
      b.force.x = 0; b.force.y = 0; b.torque = 0;
    }
  }

  return {
    add, remove, hold, release, step,
    speed(b, vx, vy) { b.positionPrev.x = b.position.x - vx; b.positionPrev.y = b.position.y - vy; b.velocity.x = b.position.x - b.positionPrev.x; b.velocity.y = b.position.y - b.positionPrev.y; },
    spin(b, v) { b.anglePrev = b.angle - v; b.angularVelocity = b.angle - b.anglePrev; },
    push(b, fx, fy) { b.force.x += fx; b.force.y += fy; },
    bodies: () => bodies, has: b => bodies.includes(b),
    // how many there are; asked for all of it, every number a step goes by (the tests set these beside the library's)
    debug: all => (!all ? { bodies: bodies.length, springs: springs.length, pairs: pairs.length } : {
      bodies: bodies.map(b => ({ id: b.id, x: b.position.x, y: b.position.y, px: b.positionPrev.x, py: b.positionPrev.y, angle: b.angle, anglePrev: b.anglePrev, spin: b.angularVelocity, pulled: [b.constraintImpulse.x, b.constraintImpulse.y, b.constraintImpulse.angle], parted: [b.positionImpulse.x, b.positionImpulse.y], corners: b.vertices.map(v => [v.x, v.y]) })),
      springs: springs.map(s => ({ id: s.id, body: s.body.id, a: [s.pointA.x, s.pointA.y], b: [s.pointB.x, s.pointB.y], angleB: s.angleB })),
      pairs: pairs.map(p => ({ key: p.key, depth: p.separation, contacts: p.active.map(k => [k.normalImpulse, k.tangentImpulse]) }))
    })
  };
}
