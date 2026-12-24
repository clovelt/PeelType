// scene-solids.js — a game scene's own solid things (a suitcase, a pot, a plate) as bodies of the body
// solver (js/letter-bodies.js) inside the scene's letter world (js/letter-world.js). It wraps the body
// host (js/body-host.js): every solid is one entity of the host's scene (transform + polygon + dynamicBody
// + collision + force), and one tick of this module is one whole tick of the letter world, particles and
// bodies sharing its substeps. Load it lazily (await import('./scene-solids.js')): it pulls in the solver.
//
//   const solids = createSceneSolids(world, { pxPerMetre, dt, maxSpeed, bodyCat });
//     world       the scene's letter world. Its gravity, substeps, segments, floors and screen edges are
//                 the bodies' too. Set those before the first tick; substeps must not change afterwards.
//     pxPerMetre  page px in one metre of the solver (default: world.gravity falls as 9.81 m/s²). Pass it
//                 when the scene's gravity can be 0 or changes: it only sets units, not how things fall.
//     dt          seconds in one tick (default 1/120, the game scenes' tick).
//     maxSpeed    top speed of a solid, px a tick (default world.maxSpeed).
//     bodyCat     what solids are to the letters (default 0: letters and solids pass through each other).
//                 To have them touch, give a category (e.g. 64) and add it to the particles' mask.
//
//   const s = solids.add({ outline, collide, angle, mass, friction, bounce, radius, drag, turnDrag,
//                          vx, vy, spin, frozen, data });
//     outline   [{x, y}…] the closed outline in page px (y down), as it lies now: what is drawn and hit
//     collide   [[{x, y}…]…] what it collides with, as convex parts in page px at the same place; parts
//               overlap each other (a suitcase: the case and its handle; a pot: its bottom and two walls).
//               Default: the outline, cut into convex pieces by the solver. Give parts for anything that
//               is not convex: a step's corner catches on the seam between two cut pieces and holds the
//               body there (baggage jammed on the stairs that way).
//     angle     how far it is already turned (radians, + = clockwise on screen); s.angle counts from here
//     mass      in the letter world's own mass units (what w.add takes): world.bodyMass of them are 1 kg
//     friction  Coulomb μ (against the scenery it is at most 0.5, the scenery's own)
//     bounce    0..1
//     radius    px the collider is grown round the outline (half the drawn line)
//     drag, turnDrag  share of its speed / turn it keeps each tick (as a particle's p.drag); 1 = none
//     vx, vy    start velocity, px a tick;  spin: radians a tick, + = clockwise on screen
//
//   A solid: s.x, s.y (the outline's centre, page px), s.angle, s.points (the outline's corners in page px, the
//   same array and objects for life, updated after every tick: draw them or hit-test them), s.R (radius
//   round the centre, px), s.mass, s.frozen, s.ghost, s.data.
//     s.velocity() → { vx, vy, spin }      s.setVelocity(vx, vy, spin)      (px and radians a tick)
//     s.setDrag(drag, turnDrag = drag)
//     s.setMass(mass)   the same body, heavier or lighter from the next tick (a pot with water in it)
//     s.freeze()   it stops where it is and does not move; others still rest on it.   s.thaw()
//     s.setGhost(on)   it passes through the other solids (not through the scenery or the letters)
//     s.toLocal(x, y) / s.toPage(lx, ly)   page px ↔ the solid's own frame (px, from its centre)
//     s.contains(x, y)
//
//   solids.pull(s, local, x, y, force, { straight })   a hand with at most `force` (mass·px/tick², like p.held.f) pulls
//       the point `local` (s.toLocal) toward (x, y) for the NEXT tick: call it before every tick while
//       held. Heavy things follow slowly; it never moves a body kinematically. A frozen body is thawed.
//       straight: its force points from the held point to the finger (as a particle's hand does), so when it
//       is not enough to carry the body it still pulls that way: a heavy pot taken by the rim tips up.
//   solids.tick()      one tick of the letter world (instead of world.step()). With nothing to move it
//                      is world.step(), so the world falls asleep as without solids.
//   solids.wake()      something the module can't see has changed what acts on the letters (water that
//                      boils): step again although nothing has moved.
//   solids.settle()    the scene has watched that nothing goes anywhere (a letter squeezed under a body can
//                      tremble for ever): rest from now, if every solid is frozen, until something changes.
//   solids.add({ …, passes: true })   it goes through the other solids, the letters and the solid links; it still
//     rests on the scenery (segments, floors, the screen's edges).
//
//   Joints, the solver's own, with the numbers a draw scene's joints become (js/body-physics.js):
//   const j = solids.pin(a, at, b, bAt, { softness, damping, bend });
//       a's point now at page px `at` is held to b's point at `bAt`; b = null: to the world at `bAt`.
//       Two pinned solids do not touch each other. softness: the slider 0 (rigid) … 1; damping 0.2.
//       bend: { min, max, aTurn, bTurn, softness, damping }, between two solids: (turn of b + bTurn) −
//       (turn of a + aTurn), degrees, + = clockwise on screen, kept within [min, max] (turns are counted
//       from the pose the solids were added in).
//     j.a, j.b;  j.gap() px between the two points;  j.angle() degrees (with bend)
//   solids.apart([s, …])   a collision set: these pass through each other.
//
//   solids.remove(s) (and its joints);  solids.list;  solids.awake() (a solid is not frozen);  solids.asleep()
//   const snap = solids.snapshot();  solids.restore(snap)   all solids: shape, place, absolute angle,
//                      velocity, material, data (not joints or sets). restore replaces what is there.
//
// Units: the solver works in metres, seconds, y up; the page is px, ticks, y down:
//   x_m = x_px / S, y_m = −y_px / S (S = pxPerMetre); angle_solver = −angle_page; v_m/s = v_px/tick / (S·dt);
//   kg = mass / world.bodyMass; N = force / world.bodyMass / (S·dt²); per-second drag = −ln(kept a tick) / dt.
import { createBodyHost } from './body-host.js';
import { softnessToCompliance } from './body-physics.js';
import { polygonShape } from './body-shapes.js';

const DEG = Math.PI / 180;
const HAND_HZ = 6, HAND_GAIN = 60; // how fast a hand closes on its target, and how firmly (1/s)
const REST_TICKS = 60, REST_EPS = 0.02;

const centroid = P => {
  let a = 0, x = 0, y = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], c = p.x * q.y - q.x * p.y;
    a += c; x += (p.x + q.x) * c; y += (p.y + q.y) * c;
  }
  if (Math.abs(a) < 1e-9) return { x: P.reduce((t, p) => t + p.x, 0) / P.length, y: P.reduce((t, p) => t + p.y, 0) / P.length };
  return { x: x / (3 * a), y: y / (3 * a) };
};
// the convex hull of some points (for a collider's part)
export function hullOf(P) {
  const p = [...P].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 4) return p;
  const turn = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = list => { const h = []; for (const q of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}
const inPoly = (ps, x, y) => { let inside = false; for (let i = 0, j = ps.length - 1; i < ps.length; j = i++) { const a = ps[i], b = ps[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside; } return inside; };

export function createSceneSolids(world, opt = {}) {
  const dt = opt.dt ?? 1 / 120;
  const S = opt.pxPerMetre ?? (world.gravity > 0 ? world.gravity / (dt * dt) / 9.81 : 220);
  const K = world.bodyMass;
  const maxSpeed = opt.maxSpeed ?? world.maxSpeed;
  const host = createBodyHost({ world });
  world.bodyCat = opt.bodyCat ?? 0;
  // the host's page is a draw scene with nothing in it, at one unit a metre, y turned over
  host.load([{ draw: { box: [0, 0, 1, 0], unit: 1, root: 'main', settings: { gravity: 0 }, scenes: { main: { entities: {} } } }, m: [1, 0, 0, 1, 0, 0], path: '' }], {});
  host.setStage(S, 0, 0, 1, 1);
  const solver = host.solver, entities = () => host.scene.entities;
  const substeps = () => Math.max(1, world.substeps | 0);
  // the solver is told the substep length before the first body, or it would rescale start velocities
  solver.step(host.physics.build({ entities: {} }, {}), dt, 0, undefined, undefined, substeps());

  const list = [], joints = [];
  let jointed = 0;
  let serial = 0, ghosts = 0, pulls = [], quiet = 0, rest = null;
  const stir = () => { quiet = 0; rest = null; world.wake(); };
  const driftKept = keep => -Math.log(Math.min(1, Math.max(1e-6, keep))) / dt;

  function place(s) { // the pose and the corners, from the entity
    const t = entities()[s.id].components.transform, a = -t.rotation * DEG;
    s.x = t.pos.x * S; s.y = -t.pos.y * S; s.angle = a;
    const c = Math.cos(a), sn = Math.sin(a);
    for (let i = 0; i < s.local.length; i++) { const q = s.local[i], p = s.points[i]; p.x = s.x + q.x * c - q.y * sn; p.y = s.y + q.x * sn + q.y * c; }
  }
  const slot = s => solver.index(s.id);
  function velocity(s) {
    const i = slot(s), n = substeps();
    if (i === undefined) return { vx: 0, vy: 0, spin: 0 };
    return { vx: (solver.x[i] - solver.px[i]) * n * S, vy: -(solver.y[i] - solver.py[i]) * n * S, spin: -(solver.angle[i] - solver.pangle[i]) * n };
  }
  function setVelocity(s, vx = 0, vy = 0, spin = 0) {
    const i = slot(s), n = substeps();
    if (i === undefined || s.frozen) return;
    solver.px[i] = solver.x[i] - vx / S / n; solver.py[i] = solver.y[i] + vy / S / n; solver.pangle[i] = solver.angle[i] + spin / n;
    stir();
  }

  function add(o) {
    const c = centroid(o.outline), angle = o.angle ?? 0, ca = Math.cos(angle), sa = Math.sin(angle);
    const local = o.local ? o.local.map(p => ({ x: p.x, y: p.y })) : o.outline.map(p => ({ x: (p.x - c.x) * ca + (p.y - c.y) * sa, y: -(p.x - c.x) * sa + (p.y - c.y) * ca }));
    const at = o.local ? { x: o.x, y: o.y } : c;
    const id = 's' + (++serial), mass = Math.max(1e-3, o.mass ?? 1), radius = o.radius ?? 0;
    const toOwn = p => ({ x: (p.x - at.x) * ca + (p.y - at.y) * sa, y: -(p.x - at.x) * sa + (p.y - at.y) * ca });
    const parts = o.localParts ? o.localParts.map(P => P.map(p => ({ x: p.x, y: p.y }))) : o.collide ? o.collide.map(P => P.map(toOwn)) : null;
    // the collider in the solver's frame: one list of points, cut into contours at `starts`
    const contours = (parts || [local]).map(P => P.map(q => ({ x: q.x / S, y: -q.y / S })));
    const points = contours.flat(), starts = [];
    for (let i = 0, n = 0; i + 1 < contours.length; i++) starts.push(n += contours[i].length);
    const shape = polygonShape(points, starts);
    const s = {
      id, local, parts, com: shape.com, points: local.map(() => ({ x: 0, y: 0 })), x: at.x, y: at.y, angle, mass, frozen: false, ghost: false,
      R: Math.max(...local.map(q => Math.hypot(q.x, q.y))), data: o.data ?? null,
      material: { friction: o.friction ?? 0.5, bounce: o.bounce ?? 0, radius, drag: o.drag ?? 1, turnDrag: o.turnDrag ?? o.drag ?? 1 },
      kg: mass / K, inertia: mass / K * shape.inertiaPerMass(radius / S),
      velocity: () => velocity(s), setVelocity: (vx, vy, spin) => setVelocity(s, vx, vy, spin),
      setDrag: (drag, turnDrag = drag) => { s.material.drag = drag; s.material.turnDrag = turnDrag; const d = entities()[s.id].components.dynamicBody; d.drag = driftKept(drag); d.angularDrag = driftKept(turnDrag); },
      setMass: m => {
        const mass = Math.max(1e-3, m); if (mass === s.mass) return;
        s.mass = mass; s.kg = mass / K; s.inertia = s.kg * shape.inertiaPerMass(radius / S);
        entities()[s.id].components.dynamicBody.mass = s.kg;
      },
      freeze: () => freeze(s), thaw: () => thaw(s), setGhost: on => setGhost(s, on),
      toLocal: (x, y) => { const cc = Math.cos(s.angle), ss = Math.sin(s.angle), dx = x - s.x, dy = y - s.y; return { x: dx * cc + dy * ss, y: -dx * ss + dy * cc }; },
      toPage: (x, y) => { const cc = Math.cos(s.angle), ss = Math.sin(s.angle); return { x: s.x + x * cc - y * ss, y: s.y + x * ss + y * cc }; },
      contains: (x, y) => inPoly(s.points, x, y)
    };
    entities()[id] = {
      id, components: {
        transform: { pos: { x: at.x / S, y: -at.y / S }, rotation: -angle / DEG, scale: 1 },
        polygon: { points, starts, radius: radius / S },
        dynamicBody: { lockPosition: false, lockRotation: false, autoMass: false, mass: s.kg, drag: driftKept(s.material.drag), angularDrag: driftKept(s.material.turnDrag) },
        collision: { friction: s.material.friction, bounce: s.material.bounce, softness: 0, layers: 1, groups: [] },
        force: { force: { x: 0, y: 0 }, torque: 0 }
      }
    };
    list.push(s);
    solver.sync(host.physics.build(host.scene, host.settings)); // its slot in the solver, so its speed can be set now
    place(s);
    setVelocity(s, o.vx ?? 0, o.vy ?? 0, o.spin ?? 0);
    if (o.passes) { setGhost(s, true); (world.bodyPasses ||= new Set()).add(id); }
    if (o.frozen) freeze(s);
    stir();
    return s;
  }
  function freeze(s) {
    if (s.frozen) return;
    setVelocity(s);
    s.frozen = true;
    const d = entities()[s.id].components.dynamicBody; d.lockPosition = true; d.lockRotation = true;
  }
  function thaw(s) {
    if (!s.frozen) return;
    s.frozen = false;
    const d = entities()[s.id].components.dynamicBody; d.lockPosition = false; d.lockRotation = false;
    const i = slot(s);
    if (i !== undefined) { solver.px[i] = solver.x[i]; solver.py[i] = solver.y[i]; solver.pangle[i] = solver.angle[i]; }
    stir();
  }
  // a ghost is on a layer of its own, so it meets no other solid
  function setGhost(s, on) {
    if (s.ghost === Boolean(on)) return;
    s.ghost = Boolean(on);
    entities()[s.id].components.collision.layers = on ? 1 << (1 + (ghosts++ % 30)) : 1;
    stir();
  }
  function remove(s) {
    const i = list.indexOf(s); if (i < 0) return;
    list.splice(i, 1); delete entities()[s.id]; pulls = pulls.filter(p => p.s !== s); stir();
    world.bodyPasses?.delete(s.id);
    for (let k = joints.length - 1; k >= 0; k--) if (joints[k].a === s || joints[k].b === s) { delete entities()[joints[k].id]; joints.splice(k, 1); }
  }
  // a joint is an entity of the host's scene, as in a draw scene: its physics reads it every tick
  function pin(a, at, b, bAt, { softness = 0, damping = 0.2, bend = null } = {}) {
    const id = 'j' + (++jointed), give = v => softnessToCompliance(Number.isFinite(v) ? v : 0);
    const metres = (x, y) => ({ x: x / S, y: -y / S });
    const own = (s, q) => { const l = s.toLocal(q.x, q.y); return metres(l.x, l.y); };
    const pa = own(a, at), pb = b ? own(b, bAt) : null, la = a.toLocal(at.x, at.y), lb = b ? b.toLocal(bAt.x, bAt.y) : null;
    const limited = b && bend;
    const components = {
      pinJoint: {
        parts: [
          { body: a.id, at: pa, angle: limited ? -bend.aTurn : 0 },
          b ? { body: b.id, at: pb, angle: limited ? -bend.bTurn : 0 } : { at: metres(bAt.x, bAt.y), angle: 0 }
        ],
        softness: give(softness), damping
      }
    };
    // (the solver turns the other way round, so the range changes sign and ends)
    if (limited) components.bend = { limit: true, min: -bend.max, max: -bend.min, offset: 0, softness: give(bend.softness), damping: bend.damping ?? 0.2 };
    entities()[id] = { id, components };
    const j = {
      id, a, b,
      gap: () => { const p = a.toPage(la.x, la.y), q = b ? b.toPage(lb.x, lb.y) : bAt; return Math.hypot(p.x - q.x, p.y - q.y); },
      angle: () => (limited ? (b.angle + bend.bTurn * DEG - a.angle - bend.aTurn * DEG) / DEG : 0)
    };
    joints.push(j);
    stir();
    return j;
  }
  // a set's members pass through each other (a collisionGroup, as in a draw scene)
  function apart(members) {
    const id = 'g' + (++jointed);
    entities()[id] = { id, components: { collisionGroup: { name: '' } } };
    for (const s of members) entities()[s.id].components.collision.groups.push(id);
    stir();
  }
  function pull(s, local, x, y, force, o) { thaw(s); pulls.push({ s, local, x, y, force, straight: o?.straight }); }

  // the hand, as a force and a turning force on the body for this tick: what would bring the held point
  // to the target, worked out with the point's own inertia (so a far corner can't shake it), then capped
  function applyPull({ s, local, x, y, force, straight }) {
    const i = slot(s); if (i === undefined) return;
    const t = entities()[s.id].components.transform, a = t.rotation * DEG, ca = Math.cos(a), sa = Math.sin(a);
    const lx = local.x / S - s.com.x, ly = -local.y / S - s.com.y, rx = ca * lx - sa * ly, ry = sa * lx + ca * ly; // from its centre of mass
    const cx = t.pos.x + ca * s.com.x - sa * s.com.y, cy = t.pos.y + sa * s.com.x + ca * s.com.y;
    const h = dt / substeps(), vx = (solver.x[i] - solver.px[i]) / h, vy = (solver.y[i] - solver.py[i]) / h, w = (solver.angle[i] - solver.pangle[i]) / h;
    const ex = x / S - (cx + rx), ey = -y / S - (cy + ry), e = Math.hypot(ex, ey);
    const most = force / K / (S * dt * dt), g = world.gravity / (S * dt * dt);
    // no faster than it can still stop in the way left
    const speed = e > 0 ? Math.min(e * Math.PI * HAND_HZ, Math.sqrt(2 * most / s.kg * e)) / e : 0;
    const ax = (ex * speed - (vx - w * ry)) * HAND_GAIN, ay = (ey * speed - (vy + w * rx)) * HAND_GAIN + g;
    const im = 1 / s.kg, ii = 1 / s.inertia, kxx = im + ii * ry * ry, kyy = im + ii * rx * rx, kxy = -ii * rx * ry, det = kxx * kyy - kxy * kxy;
    let fx = (kyy * ax - kxy * ay) / det, fy = (kxx * ay - kxy * ax) / det;
    if (straight) { // the lightest the point can weigh, so it is steady whichever way the body gives
      const m = 1 / (im + ii * (rx * rx + ry * ry));
      fx = m * ax; fy = m * (ay - g) + s.kg * g * Math.max(0, 1 - e * 20); // at the finger it holds the weight
    }
    const f = Math.hypot(fx, fy); if (f > most) { fx *= most / f; fy *= most / f; }
    const c = entities()[s.id].components.force;
    c.force = { x: c.force.x + fx, y: c.force.y + fy }; c.torque += rx * fy - ry * fx;
  }

  const awake = () => list.some(s => !s.frozen);
  // bodies all still and letters that can touch them: the whole world rests until something is changed
  const resting = () => rest !== null && rest.n === world.particles.length && rest.g === world.gravity
    && world.particles.every((p, i) => !p.held && !p.pin && p.x === rest.at[4 * i] && p.y === rest.at[4 * i + 1] && p.px === rest.at[4 * i + 2] && p.py === rest.at[4 * i + 3]);
  function restNow() {
    const at = new Float64Array(world.particles.length * 4);
    world.particles.forEach((p, i) => { p.px = p.x; p.py = p.y; at.set([p.x, p.y, p.x, p.y], 4 * i); });
    rest = { n: world.particles.length, g: world.gravity, at };
  }
  function tick() {
    const moving = awake() || pulls.length > 0;
    if (!moving) {
      // nothing here can move: the letter world alone (and it may fall asleep)
      if (!world.bodyCat || !list.length) { world.step(); return; }
      if (resting()) return;
    }
    rest = null;
    for (const p of pulls) applyPull(p);
    pulls = [];
    host.settings.gravity = world.gravity / (S * dt * dt);
    host.tick(dt);
    const n = substeps();
    for (const s of list) {
      place(s);
      if (s.frozen) continue;
      const i = slot(s);
      // the top speed, and as much turn as takes the far corner to that speed
      const dx = solver.x[i] - solver.px[i], dy = solver.y[i] - solver.py[i], sp = Math.hypot(dx, dy), max = maxSpeed / n / S;
      if (sp > max) { solver.px[i] = solver.x[i] - dx * max / sp; solver.py[i] = solver.y[i] - dy * max / sp; }
      const da = solver.angle[i] - solver.pangle[i], top = maxSpeed / n / Math.max(1, s.R);
      if (Math.abs(da) > top) solver.pangle[i] = solver.angle[i] - Math.sign(da) * top;
    }
    if (!moving) {
      let moved = 0; for (const p of world.particles) if (p.w > 0) moved = Math.max(moved, Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy));
      quiet = moved < REST_EPS ? quiet + 1 : 0;
      if (quiet >= REST_TICKS) restNow();
    } else quiet = 0;
  }

  const snapshot = () => list.map(s => ({ local: s.local.map(p => ({ x: p.x, y: p.y })), localParts: s.parts && s.parts.map(P => P.map(p => ({ x: p.x, y: p.y }))), x: s.x, y: s.y, angle: s.angle, mass: s.mass, ...s.material, ...velocity(s), frozen: s.frozen, ghost: s.ghost, data: s.data }));
  function restore(snap) {
    for (const s of list.slice()) remove(s);
    return (snap || []).map(o => { const s = add({ ...o, outline: o.local }); if (o.ghost) setGhost(s, true); return s; });
  }

  return {
    add, remove, pull, pin, apart, tick, snapshot, restore, awake, host, pxPerMetre: S,
    wake: () => { rest = null; quiet = 0; },
    settle: () => { if (!awake() && !pulls.length) restNow(); },
    asleep: () => !awake() && (resting() || world.asleep()),
    get list() { return list; }
  };
}
