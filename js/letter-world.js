// letter-world.js — a small physics world for things made of letters.
//
// Nothing here knows what it simulates. A scene builds its objects out of:
//  · particles (Verlet): position, radius, inverse mass, gravity scale, friction, collision
//    category/mask, an owner and an index (neighbours on the same owner don't collide);
//  · links between particles: distance constraints with a stiffness 0..1, optionally breakable
//    (breakAt = the pull it holds, in mass·px/tick²: past it, the link tears), optionally solid ('edge': a segment
//    other particles can't pass, two-way: contents push their container and the other way round);
//  · static segments and one-way floors (the scenery), and the screen's edges;
//  · a medium(p) hook the scene uses for water or anything else (extra drag, less gravity, forces).
// Small-step position-based dynamics (XPBD style): each tick is split into substeps, each one
// integrates, solves every link once (mass-weighted) and every contact (with Coulomb friction),
// so heavy things really resist and friction really holds; links that carried more pull than
// they can take break.
//
//   const w = createLetterWorld({ gravity, damping, substeps, bounds: { x0, x1, y1 } });
//   const p = w.add(x, y, { r, mass, gravity, friction, cat, mask, owner, idx });
//   w.link(a, b, { k, rest, breakAt, edge: { cat, r }, tag });   w.seg(A, B, r);   w.floor(y, x0, x1);
//   w.step();   w.vel(p) / w.setVel(p, vx, vy) / w.kick(p, dvx, dvy) (px per tick);   w.remove(p => …);   w.onBreak = link => …;   w.medium = p => ({ drag, gravity, fx, fy });

export const STATIC = 1; // the scenery: every particle whose mask has it hits segments, floors, edges of the screen

export function createLetterWorld(opt = {}) {
  const w = {
    particles: [], links: [], edges: [], segs: [], floors: [],
    gravity: opt.gravity ?? 0.15, damping: opt.damping ?? 0.97,
    maxSpeed: opt.maxSpeed ?? 40, bounds: opt.bounds || null,
    medium: null, onBreak: null
  };

  w.add = (x, y, o = {}) => {
    const mass = o.mass ?? 1;
    const p = {
      x, y, px: x, py: y, r: o.r ?? 4, w: mass > 0 ? 1 / mass : 0, gs: o.gravity ?? 1, fr: o.friction ?? 0.5,
      cat: o.cat ?? 0, mask: o.mask ?? STATIC, owner: o.owner ?? null, idx: o.idx ?? 0, near: o.near ?? 1,
      held: null, pin: null, dead: false, data: o.data ?? null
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
  w.seg = (A, B, r = 1) => { const s = { A, B, r }; w.segs.push(s); return s; };
  w.floor = (y, x0 = -Infinity, x1 = Infinity) => { const f = { y, x0, x1 }; w.floors.push(f); return f; };
  w.cut = l => { if (l.broken) return; l.broken = true; if (l.edge) w.edges.splice(w.edges.indexOf(l.edge), 1); w.onBreak?.(l); };
  w.remove = pred => {
    const gone = new Set(w.particles.filter(pred));
    if (!gone.size) return;
    for (const p of gone) p.dead = true;
    w.particles = w.particles.filter(p => !p.dead);
    w.links = w.links.filter(l => !(l.a.dead || l.b.dead));
    w.edges = w.edges.filter(e => !(e.link.a.dead || e.link.b.dead));
  };
  const free = p => !p.held && !p.pin && p.w > 0;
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
  let grid = new Map(), cell = 8;
  const key = (ix, iy) => ix * 73856093 ^ iy * 19349663;
  function collide() {
    const ps = w.particles;
    for (const p of ps) {
      if (!free(p) || !(p.mask & STATIC)) continue;
      for (const s of w.segs) segContact(p, s.A, s.B, p.r + s.r, 0, 0);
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
    grid = new Map();
    for (let n = 0; n < ps.length; n++) { const p = ps[n]; if (!p.cat && !p.mask) continue; const kk = key((p.x / cell) | 0, (p.y / cell) | 0); let a = grid.get(kk); if (!a) grid.set(kk, a = []); a.push(n); }
    // solid links (edges) against particles of other owners
    for (const e of w.edges) {
      const A = e.link.a, B = e.link.b, wa = inv(A), wb = inv(B), pad = cell + e.r;
      const gx0 = Math.floor((Math.min(A.x, B.x) - pad) / cell), gx1 = Math.floor((Math.max(A.x, B.x) + pad) / cell);
      const gy0 = Math.floor((Math.min(A.y, B.y) - pad) / cell), gy1 = Math.floor((Math.max(A.y, B.y) + pad) / cell);
      for (let ix = gx0; ix <= gx1; ix++) for (let iy = gy0; iy <= gy1; iy++) {
        const a = grid.get(key(ix, iy)); if (!a) continue;
        for (const n of a) { const p = ps[n]; if (!(p.mask & e.cat) || p.owner === e.owner || p === A || p === B) continue; segContact(p, A, B, p.r + e.r, wa, wb); }
      }
    }
    // particle against particle
    for (let n = 0; n < ps.length; n++) {
      const p = ps[n]; if (!p.cat) continue;
      const gx = (p.x / cell) | 0, gy = (p.y / cell) | 0;
      for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iy = gy - 1; iy <= gy + 1; iy++) {
        const a = grid.get(key(ix, iy)); if (!a) continue;
        for (const m of a) {
          if (m <= n) continue;
          const q = ps[m]; if (!q.cat) continue;
          if (!((p.mask & q.cat) || (q.mask & p.cat))) continue;
          if (p.owner && p.owner === q.owner && Math.abs(p.idx - q.idx) <= Math.max(p.near, q.near)) continue;
          const dx = q.x - p.x, dy = q.y - p.y, R = p.r + q.r, d2 = dx * dx + dy * dy; if (d2 >= R * R || d2 < 1e-9) continue;
          const wp = inv(p), wq = inv(q), sum = wp + wq; if (!sum) continue;
          const d = Math.sqrt(d2), lam = (R - d) / sum, nx = dx / d, ny = dy / d;
          p.x -= nx * lam * wp; p.y -= ny * lam * wp; q.x += nx * lam * wq; q.y += ny * lam * wq;
          // friction between them: the slip of one against the other, shared by their masses
          const rx = (q.x - q.px) - (p.x - p.px), ry = (q.y - q.py) - (p.y - p.py), rn = rx * nx + ry * ny, tx = rx - nx * rn, ty = ry - ny * rn, tl = Math.hypot(tx, ty);
          if (tl > 1e-9) { const mu = (p.fr + q.fr) / 2, lim = lam * mu, f = tl <= lim * 1.25 ? 1 : lim / tl; p.x += tx * f * wp / sum; p.y += ty * f * wp / sum; q.x -= tx * f * wq / sum; q.y -= ty * f * wq / sum; }
        }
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

  w.substeps = opt.substeps ?? 8;
  // velocities in px per tick (inside, a particle's speed is per substep)
  w.vel = p => { const n = Math.max(1, w.substeps | 0); return { x: (p.x - p.px) * n, y: (p.y - p.py) * n }; };
  w.setVel = (p, vx, vy) => { const n = Math.max(1, w.substeps | 0); p.px = p.x - vx / n; p.py = p.y - vy / n; };
  w.kick = (p, dvx, dvy) => { const n = Math.max(1, w.substeps | 0); p.px -= dvx / n; p.py -= dvy / n; };
  w.step = () => {
    const ps = w.particles, n = sub = Math.max(1, w.substeps | 0), h2 = 1 / (n * n);
    const drag0 = Math.pow(w.damping, 1 / n), vmax = w.maxSpeed / n;
    for (const p of ps) { p.m = w.medium ? w.medium(p) : null; p.hx = p.x; p.hy = p.y; }
    for (const l of w.links) l.force = 0;
    for (let s = 1; s <= n; s++) {
      for (const p of ps) {
        const T = p.held || p.pin;
        if (T) { const f = s / n; p.px = p.x; p.py = p.y; p.x = p.hx + (T.x - p.hx) * f; p.y = p.hy + (T.y - p.hy) * f; continue; }
        if (!p.w) continue;
        const m = p.m, drag = m?.drag ? drag0 * Math.pow(m.drag, 1 / n) : drag0;
        let vx = (p.x - p.px) * drag + (m?.fx ?? 0) * h2, vy = (p.y - p.py) * drag + (m?.fy ?? 0) * h2;
        const sp = Math.hypot(vx, vy); if (sp > vmax) { vx *= vmax / sp; vy *= vmax / sp; }
        p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + w.gravity * p.gs * (m?.gravity ?? 1) * h2;
      }
      solveLinks();
      collide();
    }
    for (const l of w.links) if (!l.broken && l.breakAt !== Infinity && l.force > l.breakAt) w.cut(l);
  };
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
