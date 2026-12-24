// letter-world.js — a small physics world for things made of letters.
//
// Nothing here knows what it simulates. A scene builds its objects out of:
//  · particles (Verlet): position, radius, inverse mass, gravity scale, friction, collision
//    category/mask, an owner and an index (neighbours on the same owner don't collide);
//  · links between particles: distance constraints with a stiffness 0..1, optionally breakable
//    (breakAt = the pull it holds, in mass·px/tick²: past it, the link tears), optionally solid ('edge': a segment
//    other particles can't pass, two-way: contents push their container and the other way round);
//  · triangles that keep their area (and so can't fold inside out): cloth, film, soft bodies;
//  · groups matched to their rest shape (shape matching): k = 1 is a true rigid body (a stick,
//    a pot, a plate: it moves and turns as one, it never wobbles), k < 1 is a soft one; a group
//    can be split in two (a stick that snaps);
//  · static segments and one-way floors (the scenery), and the screen's edges; a particle of mass 0 is a
//    fixed point of the scenery that solid links can't pass (a step's corner under a suitcase's side);
//  · a medium(p) hook the scene uses for water or anything else (extra drag, less gravity, forces);
//  · solid bodies with joints (js/letter-bodies.js, a port of the solver of the draw
//    engine): one body is one position and one angle, however detailed its outline. They are stepped in
//    this world's substeps and push, and are pushed by, particles, solid links and the scenery (bodyTick).
// A held particle follows its target exactly, or, with p.hold < 1 (per tick), is pulled toward
// it like a hand: with held.f, a hand with that much force at most (heavy things accelerate
// slowly, light things can't bulldoze heavy ones). p.drag overrides the world's damping.
// Small-step position-based dynamics (XPBD style): each tick is split into substeps, each one
// integrates, solves every link once (mass-weighted) and every contact (with Coulomb friction),
// so heavy things really resist and friction really holds; links that carried more pull than
// they can take break.
//
//   const w = createLetterWorld({ gravity, damping, substeps, bounds: { x0, x1, y1 } });
//   const p = w.add(x, y, { r, mass, gravity, friction, cat, mask, owner, idx });
//   w.link(a, b, { k, rest, breakAt, edge: { cat, r }, tag });   w.seg(A, B, r);   w.floor(y, x0, x1);
//   w.tri(a, b, c, { k });   const g = w.group(particles, { k });  g.k = …;  w.split(g, i) → [g1, g2];
//   owner.ignore = new Set([otherOwner]) (those two pass through each other: pairs and solid edges);
//   w.angleLimit(gA, gB, pinA, pinB, { min, max, softness }) (a hinge's range between two groups);
//   g.cx, g.cy, g.ang (its pose; w.toLocal(g, x, y) / w.toWorld(g, lx, ly));
//   w.step();   w.vel(p) / w.setVel(p, vx, vy) / w.kick(p, dvx, dvy) (px per tick);   w.remove(p => …);   w.onBreak = link => …;   w.medium = p => ({ drag, gravity, fx, fy });

export const STATIC = 1; // the scenery: every particle whose mask has it hits segments, floors, edges of the screen

// A game scene's own solid things (a suitcase, a pot, a plate) are bodies of the body solver: js/scene-solids.js,
// loaded when such a scene mounts and never on the page's boot path. A load that fails is tried again until
// it comes (under a new address: a browser may keep a failed import); the scene waits for it.
let solidsModule = null, solidsLoad = null;
export const sceneSolids = () => solidsModule; // null until loaded
export function loadSceneSolids() {
  return solidsLoad || (solidsLoad = new Promise(done => {
    let tries = 0;
    const attempt = () => import(tries ? `./scene-solids.js?retry=${tries}` : './scene-solids.js').then(m => done(solidsModule = m), e => {
      const wait = Math.min(30, 2 ** tries++);
      console.warn(`the scene's solid bodies did not load (try ${tries}): trying again in ${wait} s. If this goes on, reload the page.`, e);
      setTimeout(attempt, wait * 1000);
    });
    attempt();
  }));
}

export function createLetterWorld(opt = {}) {
  const w = {
    particles: [], links: [], edges: [], segs: [], floors: [], tris: [], groups: [], angles: [],
    gravity: opt.gravity ?? 0.15, damping: opt.damping ?? 0.97,
    maxSpeed: opt.maxSpeed ?? 40, bounds: opt.bounds || null,
    medium: null, onBreak: null,
    ignoreOwners: true, // an owner object may carry ignore: Set of other owners it passes through (both ways)
    iterations: opt.iterations ?? 1, // passes over the links in each substep (a long taut string between two pins needs many)
    inOrder: opt.inOrder ?? false // particle pairs met in the order they were added, not by the grid (a few hundred at most)
  };

  w.add = (x, y, o = {}) => {
    const mass = o.mass ?? 1;
    const p = {
      x, y, px: x, py: y, r: o.r ?? 4, w: mass > 0 ? 1 / mass : 0, gs: o.gravity ?? 1, fr: o.friction ?? 0.5,
      cat: o.cat ?? 0, mask: o.mask ?? STATIC, owner: o.owner ?? null, idx: o.idx ?? 0, near: o.near ?? 1,
      held: null, hold: o.hold ?? 1, drag: o.drag ?? null, pin: null, dead: false, data: o.data ?? null, group: null
    };
    w.particles.push(p);
    return p;
  };
  w.link = (a, b, o = {}) => {
    const l = { a, b, rest: o.rest ?? Math.hypot(b.x - a.x, b.y - a.y), k: o.k ?? 1, breakAt: o.breakAt ?? Infinity, broken: false, tag: o.tag ?? null, edge: null, force: 0 };
    if (o.edge) { l.edge = { link: l, cat: o.edge.cat ?? 0, r: o.edge.r ?? 1, owner: o.edge.owner ?? a.owner }; w.edges.push(l.edge); }
    w.links.push(l);
    return l;
  };
  const area = (a, b, c) => 0.5 * ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  w.tri = (a, b, c, o = {}) => { const t = { a, b, c, k: o.k ?? 1, A0: area(a, b, c) }; w.tris.push(t); return t; };
  // a group's rest shape: each particle's offset from the (mass-weighted) centre, in the group's own frame
  const massOf = p => (p.w > 0 ? 1 / p.w : 1e3);
  function makeGroup(ps, rest, k, ang0 = 0) {
    let M = 0, cx = 0, cy = 0;
    ps.forEach((p, i) => { const m = massOf(p); M += m; cx += rest[i][0] * m; cy += rest[i][1] * m; });
    cx /= M; cy /= M;
    const g = { ps, r0: rest.map(([x, y]) => [x - cx, y - cy]), k, M, cx: 0, cy: 0, ang: ang0 };
    for (const p of ps) p.group = g;
    pose(g); w.groups.push(g); return g;
  }
  w.group = (ps, o = {}) => makeGroup(ps, ps.map(p => [p.x, p.y]), o.k ?? 1);
  w.split = (g, i) => { // [0..i] and [i+1..]: two groups, each keeping its part of the rest shape
    if (i < 0 || i >= g.ps.length - 1) return [g];
    w.groups.splice(w.groups.indexOf(g), 1); g.gone = true;
    const c = Math.cos(g.ang), s = Math.sin(g.ang), worldRest = g.r0.map(([x, y]) => [x * c - y * s, x * s + y * c]);
    return [makeGroup(g.ps.slice(0, i + 1), worldRest.slice(0, i + 1), g.k, 0), makeGroup(g.ps.slice(i + 1), worldRest.slice(i + 1), g.k, 0)];
  };
  // where a group is now: centre and turn that best fit its rest shape onto its particles
  function pose(g) {
    let M = 0, cx = 0, cy = 0;
    for (const p of g.ps) { const m = kin(p) ? 1e4 : massOf(p); M += m; cx += p.x * m; cy += p.y * m; }
    cx /= M; cy /= M;
    let A = 0, B = 0;
    g.ps.forEach((p, i) => { const m = kin(p) ? 1e4 : massOf(p), [rx, ry] = g.r0[i], qx = p.x - cx, qy = p.y - cy; A += m * (rx * qx + ry * qy); B += m * (rx * qy - ry * qx); });
    g.cx = cx; g.cy = cy; g.ang = Math.atan2(B, A);
  }
  w.pose = pose;
  w.toLocal = (g, x, y) => { const c = Math.cos(g.ang), s = Math.sin(g.ang), dx = x - g.cx, dy = y - g.cy; return { x: dx * c + dy * s, y: -dx * s + dy * c }; };
  w.toWorld = (g, x, y) => { const c = Math.cos(g.ang), s = Math.sin(g.ang); return { x: g.cx + x * c - y * s, y: g.cy + x * s + y * c }; };
  // a static segment: A and B stay where they are (its box is kept, to skip particles far from it)
  w.seg = (A, B, r = 1) => { const s = { A, B, r, x0: Math.min(A.x, B.x) - r, x1: Math.max(A.x, B.x) + r, y0: Math.min(A.y, B.y) - r, y1: Math.max(A.y, B.y) + r }; w.segs.push(s); return s; };
  w.floor = (y, x0 = -Infinity, x1 = Infinity) => { const f = { y, x0, x1 }; w.floors.push(f); return f; };
  w.cut = l => { if (l.broken) return; l.broken = true; if (l.edge) w.edges.splice(w.edges.indexOf(l.edge), 1); w.onBreak?.(l); };
  w.remove = pred => {
    const gone = new Set(w.particles.filter(pred));
    if (!gone.size) return;
    for (const p of gone) p.dead = true;
    w.particles = w.particles.filter(p => !p.dead);
    w.links = w.links.filter(l => !(l.a.dead || l.b.dead));
    w.edges = w.edges.filter(e => !(e.link.a.dead || e.link.b.dead));
    w.tris = w.tris.filter(t => !(t.a.dead || t.b.dead || t.c.dead));
    for (const g of w.groups.slice()) if (g.ps.some(p => p.dead)) { w.groups.splice(w.groups.indexOf(g), 1); g.gone = true; }
    w.angles = w.angles.filter(c => !(c.gA?.gone || c.gB.gone || c.a.dead || c.b.dead));
  };
  const kin = p => !!(p.pin || (p.held && !(p.hold < 1))); // moved by hand or pinned: nothing else moves it
  const free = p => !kin(p) && p.w > 0;
  const inv = p => (free(p) ? p.w : 0);

  // ── contacts (positional, with Coulomb friction: a contact pressed by d can hold up to μ·d of sliding) ──
  let sub = 1; // substeps per tick (set in step)
  function friction(p, nx, ny, d, sx = 0, sy = 0) { // sx, sy: how far the surface moved this substep
    const dx = (p.x - p.px) - sx, dy = (p.y - p.py) - sy, dn = dx * nx + dy * ny, tx = dx - nx * dn, ty = dy - ny * dn, tl = Math.hypot(tx, ty);
    if (tl < 1e-9) return;
    const mu = p.fr, lim = d * mu * 1.25;
    if (tl <= lim) { p.x -= tx; p.y -= ty; } else { const f = d * mu / tl; p.x -= tx * f; p.y -= ty * f; }
  }
  function segContact(p, A, B, r, wa, wb) {
    const ex = B.x - A.x, ey = B.y - A.y, L2 = ex * ex + ey * ey; if (L2 < 1e-9) return;
    const t = ((p.x - A.x) * ex + (p.y - A.y) * ey) / L2;
    const Ln = Math.sqrt(L2), nx = -ey / Ln, ny = ex / Ln;
    const sNow = (p.x - A.x) * nx + (p.y - A.y) * ny;
    const Apx = A.px ?? A.x, Apy = A.py ?? A.y, Bpx = B.px ?? B.x, Bpy = B.py ?? B.y;
    const fx = Bpx - Apx, fy = Bpy - Apy, Fl = Math.hypot(fx, fy) || Ln, mx = -fy / Fl, my = fx / Fl;
    const sPrev = (p.px - Apx) * mx + (p.py - Apy) * my, tPrev = ((p.px - Apx) * fx + (p.py - Apy) * fy) / (Fl * Fl);
    const wp = inv(p);
    if (t >= 0 && t <= 1) {
      let side, depth;
      if (sNow * sPrev < 0 && tPrev > -0.1 && tPrev < 1.1) { side = Math.sign(sPrev); depth = r + Math.abs(sNow); } // went through: back to its side
      else if (Math.abs(sNow) < r) { side = Math.sign(sNow) || Math.sign(sPrev) || 1; depth = r - Math.abs(sNow); }
      else return;
      const ta = 1 - t, sum = wp + wa * ta * ta + wb * t * t; if (sum <= 0) return;
      const lam = depth / sum, Nx = nx * side, Ny = ny * side;
      p.x += Nx * lam * wp; p.y += Ny * lam * wp;
      if (wa) { A.x -= Nx * lam * wa * ta; A.y -= Ny * lam * wa * ta; }
      if (wb) { B.x -= Nx * lam * wb * t; B.y -= Ny * lam * wb * t; }
      if (wp) friction(p, Nx, Ny, lam * wp, ((A.x - Apx) * ta + (B.x - Bpx) * t), ((A.y - Apy) * ta + (B.y - Bpy) * t));
      return;
    }
    const C = t < 0 ? A : B, wc = t < 0 ? wa : wb, dx = p.x - C.x, dy = p.y - C.y, d = Math.hypot(dx, dy);
    if (d >= r || d < 1e-6) return;
    const sum = wp + wc; if (sum <= 0) return;
    const lam = (r - d) / sum;
    p.x += dx / d * lam * wp; p.y += dy / d * lam * wp;
    if (wc) { C.x -= dx / d * lam * wc; C.y -= dy / d * lam * wc; }
    if (wp) friction(p, dx / d, dy / d, lam * wp);
  }
  function wall(p, nx, ny, depth) { p.x += nx * depth; p.y += ny * depth; friction(p, nx, ny, depth); }
  // The broadphase: a hashed grid in flat typed arrays, rebuilt each substep by counting sort and reused
  // (a Map of arrays per substep was half of the frame). Each particle keeps its true cell, and a query
  // only takes the particles of the cell it asked for, so two cells sharing a bucket never mix.
  let cell = 8, T = 0, mask = 0, start = new Int32Array(1), heads = new Int32Array(1), items = new Int32Array(1), cellOf = new Int32Array(1), cx = new Int32Array(1), cy = new Int32Array(1);
  const bucket = (ix, iy) => (Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663)) & mask;
  function buildGrid(ps) {
    const n = ps.length;
    if (T < n * 2 || T < 1024) { T = 1024; while (T < n * 2) T *= 2; mask = T - 1; start = new Int32Array(T + 1); heads = new Int32Array(T); }
    if (cellOf.length < n) { cellOf = new Int32Array(n * 2); items = new Int32Array(n * 2); cx = new Int32Array(n * 2); cy = new Int32Array(n * 2); }
    start.fill(0);
    for (let i = 0; i < n; i++) {
      const p = ps[i]; if (!p.cat && !p.mask) { cellOf[i] = -1; continue; }
      const ix = Math.floor(p.x / cell), iy = Math.floor(p.y / cell), b = bucket(ix, iy);
      cx[i] = ix; cy[i] = iy; cellOf[i] = b; start[b + 1]++;
    }
    for (let b = 0; b < T; b++) start[b + 1] += start[b];
    heads.set(start.subarray(0, T));
    for (let i = 0; i < n; i++) { const b = cellOf[i]; if (b >= 0) items[heads[b]++] = i; }
  }
  // one pair of particles: push apart if they overlap, with friction
  function pair(p, q) {
    if (!((p.mask & q.cat) || (q.mask & p.cat))) return;
    if (p.owner && p.owner === q.owner && Math.abs(p.idx - q.idx) <= Math.max(p.near, q.near)) return;
    if (p.owner?.ignore?.has(q.owner) || q.owner?.ignore?.has(p.owner)) return; // owners told to pass through each other
    const dx = q.x - p.x, dy = q.y - p.y, R = p.r + q.r, d2 = dx * dx + dy * dy; if (d2 >= R * R || d2 < 1e-9) return;
    const wp = inv(p), wq = inv(q), sum = wp + wq; if (!sum) return;
    const d = Math.sqrt(d2), lam = (R - d) / sum, nx = dx / d, ny = dy / d;
    p.x -= nx * lam * wp; p.y -= ny * lam * wp; q.x += nx * lam * wq; q.y += ny * lam * wq;
    // friction between them: the slip of one against the other, shared by their masses
    const rx = (q.x - q.px) - (p.x - p.px), ry = (q.y - q.py) - (p.y - p.py), rn = rx * nx + ry * ny, tx = rx - nx * rn, ty = ry - ny * rn, tl = Math.hypot(tx, ty);
    if (tl > 1e-9) { const mu = (p.fr + q.fr) / 2, lim = lam * mu, f = tl <= lim * 1.25 ? 1 : lim / tl; p.x += tx * f * wp / sum; p.y += ty * f * wp / sum; q.x -= tx * f * wq / sum; q.y -= ty * f * wq / sum; }
  }
  const FWD = [1, -1, 1, 0, 1, 1, 0, 1]; // the four neighbour cells ahead (the other four see this one)
  function collide() {
    const ps = w.particles;
    for (const p of ps) {
      if (!free(p) || !(p.mask & STATIC)) continue;
      for (const s of w.segs) {
        // outside the segment's box now and a substep ago, on the same side: it can't have touched or crossed it
        const r = p.r;
        if ((p.x < s.x0 - r && p.px < s.x0 - r) || (p.x > s.x1 + r && p.px > s.x1 + r) || (p.y < s.y0 - r && p.py < s.y0 - r) || (p.y > s.y1 + r && p.py > s.y1 + r)) continue;
        segContact(p, s.A, s.B, p.r + s.r, 0, 0);
      }
      for (const f of w.floors) {
        const y = f.y - p.r;
        if (p.x < f.x0 || p.x > f.x1 || p.y <= y || p.py > y + Math.max(1, p.r * 0.5)) continue;
        wall(p, 0, -1, p.y - y);
      }
      const b = w.bounds;
      if (b) {
        if (p.y > b.y1 - p.r) wall(p, 0, -1, p.y - (b.y1 - p.r));
        if (p.x < b.x0 + p.r) wall(p, 1, 0, b.x0 + p.r - p.x); else if (p.x > b.x1 - p.r) wall(p, -1, 0, p.x - (b.x1 - p.r));
      }
    }
    // a grid of everything that touches anything
    cell = 8; for (const p of ps) if (p.r * 2 > cell) cell = p.r * 2;
    if (!w.inOrder || w.edges.length) buildGrid(ps);
    // solid links (edges) against particles of other owners
    for (const e of w.edges) {
      const A = e.link.a, B = e.link.b, wa = inv(A), wb = inv(B), pad = cell + e.r;
      const gx0 = Math.floor((Math.min(A.x, B.x) - pad) / cell), gx1 = Math.floor((Math.max(A.x, B.x) + pad) / cell);
      const gy0 = Math.floor((Math.min(A.y, B.y) - pad) / cell), gy1 = Math.floor((Math.max(A.y, B.y) + pad) / cell);
      for (let ix = gx0; ix <= gx1; ix++) for (let iy = gy0; iy <= gy1; iy++) {
        const bk = bucket(ix, iy);
        for (let j = start[bk], je = start[bk + 1]; j < je; j++) {
          const i = items[j]; if (cx[i] !== ix || cy[i] !== iy) continue;
          const p = ps[i]; if (!(p.mask & e.cat) || p.owner === e.owner || p === A || p === B || p.owner?.ignore?.has(e.owner) || e.owner?.ignore?.has(p.owner)) continue; segContact(p, A, B, p.r + e.r, wa, wb);
        }
      }
    }
    if (w.inOrder) {
      for (let n = 0; n < ps.length; n++) {
        const p = ps[n]; if (!p.cat) continue;
        for (let m = n + 1; m < ps.length; m++) { const q = ps[m], R = p.r + q.r, dx = q.x - p.x; if (q.cat && dx <= R && dx >= -R && q.y - p.y <= R && p.y - q.y <= R) pair(p, q); } // far apart: not even asked
      }
      return;
    }
    // particle against particle: its own cell (each pair once) and the four cells ahead
    for (let n = 0; n < ps.length; n++) {
      const p = ps[n]; if (!p.cat || cellOf[n] < 0) continue;
      const gx = cx[n], gy = cy[n];
      { const bk = cellOf[n];
        for (let j = start[bk], je = start[bk + 1]; j < je; j++) { const m = items[j]; if (m <= n || cx[m] !== gx || cy[m] !== gy) continue; const q = ps[m]; if (q.cat) pair(p, q); } }
      for (let f = 0; f < 8; f += 2) {
        const ix = gx + FWD[f], iy = gy + FWD[f + 1], bk = bucket(ix, iy);
        for (let j = start[bk], je = start[bk + 1]; j < je; j++) { const m = items[j]; if (cx[m] !== ix || cy[m] !== iy) continue; const q = ps[m]; if (q.cat) pair(p, q); }
      }
    }
  }
  // links, once per substep (XPBD-style small steps: k<1 is spread over the substeps); the force a
  // link carries is what it had to pull, per unit time², summed over the tick (for tearing)
  function solveLinks() {
    for (const l of w.links) {
      if (l.broken) continue;
      const a = l.a, b = l.b, wa = inv(a), wb = inv(b), s = wa + wb; if (!s) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, C = d - l.rest;
      const ks = l.k >= 1 ? 1 : 1 - Math.pow(1 - l.k, 1 / sub), lam = C * ks / s, c = lam / d;
      if (lam > 0) l.force += lam * sub; // tension (mass·px/tick², averaged over the tick)
      a.x += dx * c * wa; a.y += dy * c * wa; b.x -= dx * c * wb; b.y -= dy * c * wb;
    }
  }

  // triangles keep their area (signed: a triangle folding over pushes back hard)
  function solveTris() {
    for (const t of w.tris) {
      const { a, b, c } = t, wa = inv(a), wb = inv(b), wc = inv(c);
      const C = area(a, b, c) - t.A0; if (Math.abs(C) < 1e-6) continue;
      const gax = 0.5 * (b.y - c.y), gay = 0.5 * (c.x - b.x), gbx = 0.5 * (c.y - a.y), gby = 0.5 * (a.x - c.x), gcx = 0.5 * (a.y - b.y), gcy = 0.5 * (b.x - a.x);
      const s = wa * (gax * gax + gay * gay) + wb * (gbx * gbx + gby * gby) + wc * (gcx * gcx + gcy * gcy); if (s < 1e-9) continue;
      const ks = t.k >= 1 ? 1 : 1 - Math.pow(1 - t.k, 1 / sub), lam = -C * ks / s;
      a.x += wa * lam * gax; a.y += wa * lam * gay; b.x += wb * lam * gbx; b.y += wb * lam * gby; c.x += wc * lam * gcx; c.y += wc * lam * gcy;
    }
  }
  // groups: every particle moves toward where the best-fit pose of the rest shape puts it
  function solveGroups() {
    for (const g of w.groups) {
      pose(g);
      if (g.k <= 0) continue;
      const ks = g.k >= 1 ? 1 : 1 - Math.pow(1 - g.k, 1 / sub), c = Math.cos(g.ang), s = Math.sin(g.ang);
      g.ps.forEach((p, i) => { if (!free(p)) return; const [rx, ry] = g.r0[i]; p.x += (g.cx + rx * c - ry * s - p.x) * ks; p.y += (g.cy + rx * s + ry * c - p.y) * ks; });
    }
  }

  w.substeps = opt.substeps ?? 8;
  // velocities in px per tick (inside, a particle's speed is per substep)
  w.vel = p => { const n = Math.max(1, w.substeps | 0); return { x: (p.x - p.px) * n, y: (p.y - p.py) * n }; };
  w.setVel = (p, vx, vy) => { const n = Math.max(1, w.substeps | 0); p.px = p.x - vx / n; p.py = p.y - vy / n; };
  w.kick = (p, dvx, dvy) => { const n = Math.max(1, w.substeps | 0); p.px -= dvx / n; p.py -= dvy / n; };
  // ── angle limits between two rigid groups (a hinge's range: an elbow, a beak, a lid) ──
  //   w.angleLimit(gA, gB, a, b, { min, max, softness }) — gB's turn relative to gA (radians, + = clockwise
  //   on screen), measured from how they stand now, kept within [min, max] (min = max: held at that angle).
  //   a, b: the two pin particles (one in each group; the pivot is between them). gA = null: against the
  //   world. softness 0–1 lets it give. Each substep, after the groups: both turn about the pivot, shared
  //   by how hard each is to turn. c.min / c.max / c.offset can change at any time (a motor: move offset).
  w.angleLimit = (gA, gB, a, b, o = {}) => {
    const c = { gA, gB, a, b, min: o.min ?? 0, max: o.max ?? 0, offset: o.offset ?? 0, softness: o.softness ?? 0, rel0: 0 };
    c.rel0 = gB.ang - (gA ? gA.ang : 0);
    w.angles.push(c); return c;
  };
  const wrapPi = x => { while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return x; };
  function turnGroup(g, cx, cy, d) {
    const c = Math.cos(d), s = Math.sin(d);
    for (const p of g.ps) { if (!free(p)) continue; const x = p.x - cx, y = p.y - cy; p.x = cx + x * c - y * s; p.y = cy + x * s + y * c; }
    const gx = g.cx - cx, gy = g.cy - cy; g.cx = cx + gx * c - gy * s; g.cy = cy + gx * s + gy * c; g.ang += d;
  }
  function turnWeight(g, cx, cy) { // 1 / moment of inertia about the pivot (0: can't turn)
    if (!g) return 0; let I = 0;
    for (const p of g.ps) if (free(p)) I += ((p.x - cx) ** 2 + (p.y - cy) ** 2) / p.w;
    return I > 0 ? 1 / I : 0;
  }
  function solveAngles(n) {
    for (const c of w.angles) {
      const { gA, gB } = c;
      if (gB.gone || gA?.gone) continue;
      const rel = wrapPi(gB.ang - (gA ? gA.ang : 0) - c.rel0), lo = c.min + c.offset, hi = c.max + c.offset;
      let C = rel < lo ? lo - rel : rel > hi ? hi - rel : 0;
      if (!C) continue;
      C = wrapPi(C);
      const soft = Math.min(0.98, Math.max(0, c.softness)), ks = soft > 0 ? 1 - Math.pow(soft, 1 / n) : 1;
      const cx = (c.a.x + c.b.x) / 2, cy = (c.a.y + c.b.y) / 2, wa = turnWeight(gA, cx, cy), wb = turnWeight(gB, cx, cy), sum = wa + wb;
      if (!sum) continue;
      if (wb) turnGroup(gB, cx, cy, C * ks * wb / sum);
      if (wa) turnGroup(gA, cx, cy, -C * ks * wa / sum);
    }
  }

  // ── solid bodies (js/letter-bodies.js) ──
  //   w.bodyTick(solver, state, dt, gravity, forces, torques) is ONE tick of this world with the bodies in it:
  //   each substep also runs one substep of the body solver, and then bodies and particles, bodies and solid
  //   links, bodies and the scenery (segments, floors, the screen's edges) push each other apart.
  //   The bodies live in their own frame (metres, y up, as their solver was written):
  //   w.bodyFrame = { toPx, toWorld (2×3 matrices), unit (px per metre) }; w.bodyMass = how many of a
  //   particle's mass units weigh a kilogram (a letter of mass 1 with bodyMass 20 weighs 50 g);
  //   w.bodyCat = what bodies are to particles and solid links (a particle whose mask has it, or a link
  //   whose edge.cat has it, touches them; the scenery always does). w.bodyContact = the solver's own
  //   contact test between two convex outlines (convexContact; whoever brings the solver sets it).
  w.bodyContact = null; w.bodyFrame = null; w.bodyMass = opt.bodyMass ?? 20; w.bodyCat = opt.bodyCat ?? STATIC;
  let bodySolver = null, bX, bY, bPX, bPY, bA, bPA, bW, bI, bH = null;
  let bpP = [], bpH = new Int32Array(64), bpN = 0;                                  // particle–hull pairs of this tick
  let beA = [], beB = [], beR = new Float64Array(64), beH = new Int32Array(64), beN = 0; // segment–hull pairs (solid links and scenery)
  let hwx = new Float64Array(64), hwy = new Float64Array(64), hStamp = new Int32Array(64), stamp = 0; // hull points in the world, per substep
  // where each hull's body was when the hull was first met in a substep (its points are worked out from that,
  // and only if something comes near): cos, sin, the body's place, the centre of the hull's circle
  let hpStamp = new Int32Array(64), hpC = new Float64Array(64), hpS = new Float64Array(64), hpX = new Float64Array(64), hpY = new Float64Array(64), hpCx = new Float64Array(64), hpCy = new Float64Array(64);
  const hvX = [], hvY = [], hvA = [], hvN = []; // per hull: its points as two views into hwx, hwy (made once, not per test)
  const cOut = new Float64Array(10), cScratch = new Float64Array(4), qx1 = new Float64Array(1), qy1 = new Float64Array(1), sx2 = new Float64Array(2), sy2 = new Float64Array(2);
  let scenery = [], scenerySig = '';
  // the scenery as plain segments: static segments, floors and the screen's edges
  function scenerySegs() {
    const b = w.bounds, sig = `${w.segs.length}|${w.floors.length}|${b ? b.x0 + ',' + b.x1 + ',' + b.y1 : ''}`;
    if (sig === scenerySig) return scenery;
    scenerySig = sig; scenery = [];
    for (const g of w.segs) scenery.push({ A: g.A, B: g.B, r: g.r });
    for (const f of w.floors) scenery.push({ A: { x: Math.max(f.x0, -1e5), y: f.y }, B: { x: Math.min(f.x1, 1e5), y: f.y }, r: 0 });
    if (b) { const top = b.y1 - 1e5; scenery.push({ A: { x: b.x0 - 1e5, y: b.y1 }, B: { x: b.x1 + 1e5, y: b.y1 }, r: 0 }, { A: { x: b.x0, y: top }, B: { x: b.x0, y: b.y1 }, r: 0 }, { A: { x: b.x1, y: top }, B: { x: b.x1, y: b.y1 }, r: 0 }); }
    return scenery;
  }
  // once a tick: which particles and which segments each hull could reach before the tick is over
  function gatherBodyPairs(n) {
    bpN = 0; beN = 0; bpP.length = 0; beA.length = 0; beB.length = 0;
    const F = w.bodyFrame, H = bH, nh = H ? H.count : 0;
    if (!F || !nh) return;
    const ps = w.particles, T = F.toPx, U = F.unit, cat = w.bodyCat, segs = scenerySegs();
    const hb = H.body, hcx = H.cx, hcy = H.cy, hbound = H.bound, hrad = H.radius;
    if (ps.length) { cell = 8; for (const p of ps) if (p.r * 2 > cell) cell = p.r * 2; buildGrid(ps); }
    for (let h = 0; h < nh; h++) {
      const i = hb[h], c = Math.cos(bA[i]), sn = Math.sin(bA[i]);
      const wx = bX[i] + c * hcx[h] - sn * hcy[h], wy = bY[i] + sn * hcx[h] + c * hcy[h];
      const X = T[0] * wx + T[2] * wy + T[4], Y = T[1] * wx + T[3] * wy + T[5];
      // how far it can get in a tick: its speed now, its turn, and a fall from rest
      const reach = (hbound[h] + hrad[h] + (Math.hypot(bX[i] - bPX[i], bY[i] - bPY[i]) + Math.abs(bA[i] - bPA[i]) * (Math.hypot(hcx[h], hcy[h]) + hbound[h])) * n) * U + 4;
      const still = bW[i] === 0 && bX[i] === bPX[i] && bY[i] === bPY[i];
      if (ps.length) {
        const R = reach + cell, gx0 = Math.floor((X - R) / cell), gx1 = Math.floor((X + R) / cell), gy0 = Math.floor((Y - R) / cell), gy1 = Math.floor((Y + R) / cell);
        const test = p => {
          if (!(p.mask & cat) || (still && !(p.w > 0) && !p.held && !p.pin)) return;
          const m = reach + p.r + Math.hypot(p.x - p.px, p.y - p.py) * n + 2, dx = p.x - X, dy = p.y - Y;
          if (dx * dx + dy * dy > m * m) return;
          if (bpN === bpH.length) { const a = new Int32Array(bpN * 2); a.set(bpH); bpH = a; }
          bpP.push(p); bpH[bpN++] = h;
        };
        if ((gx1 - gx0 + 1) * (gy1 - gy0 + 1) > ps.length) for (const p of ps) test(p);
        else for (let ix = gx0; ix <= gx1; ix++) for (let iy = gy0; iy <= gy1; iy++) {
          const bk = bucket(ix, iy);
          for (let j = start[bk], je = start[bk + 1]; j < je; j++) { const k = items[j]; if (cx[k] === ix && cy[k] === iy) test(ps[k]); }
        }
      }
      const seg = (A, B, r, moving) => {
        const m = reach + r + moving;
        if (X < Math.min(A.x, B.x) - m || X > Math.max(A.x, B.x) + m || Y < Math.min(A.y, B.y) - m || Y > Math.max(A.y, B.y) + m) return;
        if (beN === beH.length) { const a = new Int32Array(beN * 2); a.set(beH); beH = a; const b = new Float64Array(beN * 2); b.set(beR); beR = b; }
        beA.push(A); beB.push(B); beR[beN] = r; beH[beN++] = h;
      };
      if (bW[i] > 0) for (const g of segs) seg(g.A, g.B, g.r, 0);
      for (const e of w.edges) {
        if (!(e.cat & cat)) continue;
        const A = e.link.a, B = e.link.b;
        if (still && !free(A) && !free(B)) continue;
        seg(A, B, e.r, Math.max(Math.hypot(A.x - A.px, A.y - A.py), Math.hypot(B.x - B.px, B.y - B.py)) * n + 2);
      }
    }
  }
  // where a hull's body is, taken once a substep: the first time the hull is met
  function hullPose(h) {
    if (h >= hpStamp.length) {
      const m = Math.max(h + 1, hpStamp.length * 2), grow = (old, A) => { const a = new A(m); a.set(old); return a; };
      hpStamp = grow(hpStamp, Int32Array); hpC = grow(hpC, Float64Array); hpS = grow(hpS, Float64Array); hpX = grow(hpX, Float64Array); hpY = grow(hpY, Float64Array); hpCx = grow(hpCx, Float64Array); hpCy = grow(hpCy, Float64Array);
    }
    if (hpStamp[h] === stamp) return;
    hpStamp[h] = stamp;
    const H = bH, i = H.body[h], c = Math.cos(bA[i]), sn = Math.sin(bA[i]), x0 = bX[i], y0 = bY[i];
    hpC[h] = c; hpS[h] = sn; hpX[h] = x0; hpY[h] = y0;
    hpCx[h] = x0 + c * H.cx[h] - sn * H.cy[h]; hpCy[h] = y0 + sn * H.cx[h] + c * H.cy[h];
  }
  // a hull's points in the bodies' world, worked out once a substep (from where hullPose found its body)
  function hullWorld(h) {
    if (h >= hStamp.length) { const s2 = new Int32Array(Math.max(h + 1, hStamp.length * 2)); s2.set(hStamp); hStamp = s2; }
    if (hStamp[h] === stamp) return;
    const H = bH, a = H.start[h], n = H.size[h];
    if (a + n > hwx.length) { const m = Math.max(a + n, hwx.length * 2), x2 = new Float64Array(m), y2 = new Float64Array(m); x2.set(hwx); y2.set(hwy); hwx = x2; hwy = y2; hvA.length = 0; }
    hullPose(h);
    hStamp[h] = stamp;
    if (hvA[h] !== a || hvN[h] !== n) { hvX[h] = hwx.subarray(a, a + n); hvY[h] = hwy.subarray(a, a + n); hvA[h] = a; hvN[h] = n; }
    const c = hpC[h], sn = hpS[h], lx = H.lx, ly = H.ly, x0 = hpX[h], y0 = hpY[h];
    for (let j = a; j < a + n; j++) { hwx[j] = x0 + c * lx[j] - sn * ly[j]; hwy[j] = y0 + sn * lx[j] + c * ly[j]; }
  }
  // one contact between a body (at point ax, ay on its skin, normal nx, ny pointing out of it) and something
  // of this world with inverse mass wo that moved (ox, oy) this substep; all in the bodies' frame. Pushes the
  // body and returns how far the other must move along the normal (and, in cOut[8..9], along the tangent).
  function bodyPush(i, ax, ay, nx, ny, depth, wo, mu, ox, oy) {
    const rx = ax - bX[i], ry = ay - bY[i], rn = rx * ny - ry * nx, m = bW[i], I = bI[i];
    const wn = m + I * rn * rn, sum = wn + wo;
    cOut[8] = 0; cOut[9] = 0;
    if (sum < 1e-12) return 0;
    const lam = depth / sum;
    // friction: how the two slid past each other this substep, taken back up to μ × the push
    const dth = bA[i] - bPA[i], vx = ox - ((bX[i] - bPX[i]) - dth * ry), vy = oy - ((bY[i] - bPY[i]) + dth * rx);
    const tx = -ny, ty = nx, slip = vx * tx + vy * ty, lever = rx * nx + ry * ny, wt = m + I * lever * lever, sumT = wt + wo;
    if (m) { bX[i] -= nx * lam * m; bY[i] -= ny * lam * m; }
    if (I) bA[i] -= lam * I * rn;
    if (mu > 0 && sumT > 1e-12 && Math.abs(slip) > 1e-12) {
      const lim = mu * depth * (sumT / sum), take = Math.abs(slip) <= lim ? slip : Math.sign(slip) * lim, lt = take / sumT;
      if (m) { bX[i] += tx * lt * m; bY[i] += ty * lt * m; }
      if (I) bA[i] += lt * I * lever;
      cOut[8] = -tx * lt * wo; cOut[9] = -ty * lt * wo;
    }
    return lam * wo;
  }
  function bodyContacts() {
    const F = w.bodyFrame, H = bH, convexContact = w.bodyContact;
    if (!F || !H || !convexContact || !(bpN || beN)) return;
    stamp++;
    const T = F.toPx, V = F.toWorld, U = F.unit, K = w.bodyMass, hb = H.body, hstart = H.start, hsize = H.size, hrad = H.radius, hfr = H.friction, hbound = H.bound;
    for (let k = 0; k < bpN; k++) {
      const p = bpP[k], h = bpH[k], i = hb[h];
      if (p.dead) continue;
      const wp = inv(p) * K;
      if (!wp && !bW[i] && !bI[i]) continue;
      hullPose(h);
      const reach = hrad[h] + p.r / U, qx = V[0] * p.x + V[2] * p.y + V[4], qy = V[1] * p.x + V[3] * p.y + V[5];
      // further from the hull's circle than the two can reach: nothing of the hull is that near (the test below
      // would find the nearest place on it and then drop it for the same reason)
      const far = hbound[h] + reach + 1e-9, fx = qx - hpCx[h], fy = qy - hpCy[h];
      if (fx * fx + fy * fy > far * far) continue;
      hullWorld(h);
      const n = hsize[h];
      qx1[0] = qx; qy1[0] = qy;
      if (!convexContact(hvX[h], hvY[h], n, qx1, qy1, 1, cOut, cScratch, reach)) continue;
      const nx = cOut[0], ny = cOut[1], depth = reach - ((cOut[4] - cOut[2]) * nx + (cOut[5] - cOut[3]) * ny);
      if (!(depth > 0)) continue;
      const dx = p.x - p.px, dy = p.y - p.py, ox = V[0] * dx + V[2] * dy, oy = V[1] * dx + V[3] * dy;
      const out = bodyPush(i, cOut[2] + nx * hrad[h], cOut[3] + ny * hrad[h], nx, ny, depth, wp, Math.min(p.fr, hfr[h]), ox, oy);
      if (wp) { const mx = nx * out + cOut[8], my = ny * out + cOut[9]; p.x += T[0] * mx + T[2] * my; p.y += T[1] * mx + T[3] * my; }
    }
    for (let k = 0; k < beN; k++) {
      const A = beA[k], B = beB[k], h = beH[k], i = hb[h];
      const wa = A.w !== undefined ? inv(A) * K : 0, wb = B.w !== undefined ? inv(B) * K : 0;
      if (!wa && !wb && !bW[i] && !bI[i]) continue;
      hullWorld(h);
      const a = hstart[h], n = hsize[h], reach = hrad[h] + beR[k] / U;
      sx2[0] = V[0] * A.x + V[2] * A.y + V[4]; sy2[0] = V[1] * A.x + V[3] * A.y + V[5];
      sx2[1] = V[0] * B.x + V[2] * B.y + V[4]; sy2[1] = V[1] * B.x + V[3] * B.y + V[5];
      const cnt = convexContact(hvX[h], hvY[h], n, sx2, sy2, 2, cOut, cScratch, reach);
      if (!cnt) continue;
      const nx = cOut[0], ny = cOut[1], ex = sx2[1] - sx2[0], ey = sy2[1] - sy2[0], L2 = ex * ex + ey * ey || 1e-12;
      const k0 = cOut[2], k1 = cOut[3], k2 = cOut[4], k3 = cOut[5], m0 = cOut[6], m1 = cOut[7], m2 = cOut[8], m3 = cOut[9]; // kept: bodyPush reuses cOut[8..9]
      for (let ci = 0; ci < cnt; ci++) {
        const c0 = ci ? m0 : k0, c1 = ci ? m1 : k1, c2 = ci ? m2 : k2, c3 = ci ? m3 : k3;
        const depth = (reach - ((c2 - c0) * nx + (c3 - c1) * ny)) / cnt;
        if (!(depth > 0)) continue;
        const t = Math.min(1, Math.max(0, ((c2 - sx2[0]) * ex + (c3 - sy2[0]) * ey) / L2)), ta = 1 - t, wo = wa * ta * ta + wb * t * t;
        const dax = A.px !== undefined ? A.x - A.px : 0, day = A.py !== undefined ? A.y - A.py : 0, dbx = B.px !== undefined ? B.x - B.px : 0, dby = B.py !== undefined ? B.y - B.py : 0;
        const dx = dax * ta + dbx * t, dy = day * ta + dby * t;
        const out = bodyPush(i, c0 + nx * hrad[h], c1 + ny * hrad[h], nx, ny, depth, wo, Math.min(hfr[h], A.fr ?? 0.5), V[0] * dx + V[2] * dy, V[1] * dx + V[3] * dy);
        if (!wo) continue;
        const mx = (nx * out + cOut[8]) / wo, my = (ny * out + cOut[9]) / wo, qx = T[0] * mx + T[2] * my, qy = T[1] * mx + T[3] * my;
        if (wa) { A.x += qx * wa * ta; A.y += qy * wa * ta; }
        if (wb) { B.x += qx * wb * t; B.y += qy * wb * t; }
      }
    }
  }
  w.bodyTick = (solver, state, dt, gravity, forces, torques) => {
    const n = Math.max(1, w.substeps | 0);
    solver.begin(state, dt, gravity, forces, torques, n);
    bX = solver.x; bY = solver.y; bPX = solver.px; bPY = solver.py; bA = solver.angle; bPA = solver.pangle; bW = solver.invMass; bI = solver.invInertia; bH = solver.hulls;
    if (!w.particles.length && !w.segs.length && !w.floors.length && !w.bounds) { for (let s = 0; s < n; s++) solver.substep(); } // bodies alone: their solver, nothing added
    else { gatherBodyPairs(n); bodySolver = solver; asleep = false; quiet = 0; stepAwake(); bodySolver = null; }
    solver.end();
  };

  // ── sleep: when nothing has moved more than SLEEP_EPS px a tick for SLEEP_TICKS ticks, the whole world
  // stops stepping (resting things jitter by ~0.005 px a tick and never quite stop). It wakes the moment
  // anything could change: a hand or a pin, a particle moved or kicked from outside, particles or links
  // added or removed, gravity, or what the medium does to any particle. w.sleep = false turns it off.
  const SLEEP_EPS = opt.sleepEps ?? 0.02, SLEEP_TICKS = 60; // (sleepEps: a scene whose heaps hum more than that can ask for more)
  let quiet = 0, asleep = false, sleepSig = '';
  w.sleep = opt.sleep ?? true;
  w.asleep = () => asleep;
  w.wake = () => { asleep = false; quiet = 0; };
  const sig = () => `${w.particles.length}|${w.links.length}|${w.tris.length}|${w.groups.length}|${w.edges.length}|${w.segs.length}|${w.floors.length}|${w.angles.length}|${w.angles.map(c => c.offset + ',' + c.min + ',' + c.max).join(';')}|${w.gravity}|${w.substeps}`;
  const mediumKey = m => (m ? `${m.drag ?? ''},${m.gravity ?? ''},${m.fx ?? ''},${m.fy ?? ''}` : '');
  function stillAsleep() {
    if (!w.sleep || sig() !== sleepSig) return false;
    for (const p of w.particles) {
      if (p.held || p.pin || p.x !== p.sx || p.y !== p.sy || p.px !== p.x || p.py !== p.y) return false;
      if (w.medium && mediumKey(w.medium(p)) !== p.sm) return false;
    }
    return true;
  }
  function fallAsleep() {
    asleep = true; sleepSig = sig();
    for (const p of w.particles) { p.px = p.x; p.py = p.y; p.sx = p.x; p.sy = p.y; p.sm = w.medium ? mediumKey(w.medium(p)) : ''; }
    for (const l of w.links) l.force = 0;
  }
  w.step = () => {
    if (asleep) { if (stillAsleep()) return; asleep = false; quiet = 0; }
    stepAwake();
    if (!w.sleep) return;
    let moved = 0, held = false;
    for (const p of w.particles) { if (p.held || p.pin) { held = true; break; } if (p.w > 0) { const d = Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy); if (d > moved) moved = d; } }
    quiet = !held && moved < SLEEP_EPS ? quiet + 1 : 0;
    if (quiet >= SLEEP_TICKS) fallAsleep();
  };
  function stepAwake() {
    const ps = w.particles, n = sub = Math.max(1, w.substeps | 0), h2 = 1 / (n * n);
    const drag0 = Math.pow(w.damping, 1 / n), vmax = w.maxSpeed / n;
    for (const p of ps) { p.m = w.medium ? w.medium(p) : null; p.hx = p.x; p.hy = p.y; p.d0 = p.drag != null ? Math.pow(p.drag, 1 / n) : drag0; }
    for (const l of w.links) l.force = 0;
    for (let s = 1; s <= n; s++) {
      for (const p of ps) {
        if (kin(p)) { const T = p.pin || p.held, f = s / n; p.px = p.x; p.py = p.y; p.x = p.hx + (T.x - p.hx) * f; p.y = p.hy + (T.y - p.hy) * f; continue; }
        if (!p.w) continue;
        const m = p.m, drag = m?.drag ? p.d0 * Math.pow(m.drag, 1 / n) : p.d0;
        let vx = (p.x - p.px) * drag + (m?.fx ?? 0) * h2, vy = (p.y - p.py) * drag + (m?.fy ?? 0) * h2;
        const sp = Math.hypot(vx, vy); if (sp > vmax) { vx *= vmax / sp; vy *= vmax / sp; }
        p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + w.gravity * p.gs * (m?.gravity ?? 1) * h2;
        // a hand on something heavy: pulled toward the hand, not put there
        // (p.held.f: the most force the hand has for it, mass·px/tick²; heavy things accelerate slowly)
        if (p.held) {
          const ks = 1 - Math.pow(1 - Math.max(0, p.hold), 1 / n), f = s / n, tx = p.hx + (p.held.x - p.hx) * f, ty = p.hy + (p.held.y - p.hy) * f;
          let cx = (tx - p.x) * ks, cy = (ty - p.y) * ks; const cl = Math.hypot(cx, cy), lim = p.held.f != null ? p.held.f * p.w * h2 : Infinity;
          if (cl > lim) { cx *= lim / cl; cy *= lim / cl; }
          p.x += cx; p.y += cy;
        }
      }
      for (let it = 0; it < w.iterations; it++) solveLinks();
      solveTris();
      solveGroups();
      if (w.angles.length) solveAngles(n);
      collide();
      if (bodySolver) { bodySolver.substep(); bodyContacts(); }
    }
    for (const l of w.links) if (!l.broken && l.breakAt !== Infinity && l.force > l.breakAt) w.cut(l);
    // nothing may ever go NaN or fly off: back to where it was this tick, at rest
    for (const p of ps) if (!Number.isFinite(p.x + p.y + p.px + p.py)) { p.x = p.px = Number.isFinite(p.hx) ? p.hx : 0; p.y = p.py = Number.isFinite(p.hy) ? p.hy : 0; }
    for (const g of w.groups) pose(g);
  }
  // the particle a touch at (x, y) grabs: nearest relative to its own reach (p.grab, px)
  w.nearest = (x, y, ok = () => true) => {
    let best = null, bd = 1;
    for (const p of w.particles) {
      if (!p.grab || !ok(p)) continue;
      const d = Math.hypot(p.x - x, p.y - y) / p.grab;
      if (d < bd) { bd = d; best = p; }
    }
    return best && { p: best, d: bd };
  };
  return w;
}
