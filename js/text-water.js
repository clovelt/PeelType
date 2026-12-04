// text-water.js — water in a container, as a height field, and the bubbles that boil in it.
//
// The water is columns of height across the container, joined by "virtual pipes" (a shallow-water
// model): each pipe's flow speeds up with the difference in surface height between its two columns
// and keeps its momentum, so poured water spreads, sloshes and settles, waves travel and bounce off
// the walls, and volume is conserved. Water poured in adds volume where it lands; a push moves
// water sideways; a dip pushes the surface down there (and up around). What rises above the rim
// spills out (step() returns it, for the scene to turn into falling drops).
//
// Bubbles are rings of letters: they appear at the bottom by slowly spreading out of one point (all
// their letters overlapping; bubbleGrow s), spin as they rise, and at the surface pop: they fold back
// into one point at once (bubblePop s).
//
//   const water = createTextWater({ x0, x1, cols, bottomAt(x), rimY, flow?, damping?, spread?, substeps?,
//                                   viscosity?, bedFriction?, deep? });
//   (spread: columns a poured volume lands across; substeps per step(); viscosity: how fast
//   neighbouring columns even out; shallow water is slower (flow × depth/deep, below `deep` px)
//   and drags on the bottom (bedFriction px), so a thin film creeps instead of racing to the walls)
//   water.add(x, volume); water.push(x, v); water.dip(x, d); const spill = water.step();
//   water.surfaceY(x); water.volume(); water.level();   // level: mean depth in px
//   water.slope = s;   // the container tilted or shoved: gravity's sideways part ÷ its downward part
//                      // (in the container's frame), so the water leans, sloshes and pours out the low side
//   water.remove(vol); // evaporation: off the whole surface evenly
//   water.take(x, vol); // a scoop out of one place (returns the volume it got)
//   water.move(x, d, vol); // a paddle: shoves water from x to x + d (trough behind, bow wave ahead)
// Everything is in the container's own frame (x across, y down); the scene maps it to the screen.
//   water.bubble(x, y, R, glyphs, spin); water.stepBubbles(dt, onPop);   water.bubbles

export function createTextWater(o) {
  const N = Math.max(4, o.cols | 0), x0 = o.x0, x1 = o.x1, dx = (x1 - x0) / N;
  const xs = Array.from({ length: N }, (_, i) => x0 + (i + 0.5) * dx);
  const bot = xs.map(x => o.bottomAt(x)), ref = Math.max(...bot);
  const h = new Float64Array(N), q = new Float64Array(N - 1);
  const C = o.flow ?? 0.2, damp = o.damping ?? 0.994, bed = o.bedFriction ?? 0.5, deep = Math.max(1, o.deep ?? (x1 - x0) * 0.2);
  const col = x => Math.max(0, Math.min(N - 1, Math.floor((x - x0) / dx)));
  const water = { N, xs, dx, h, bubbles: [], slope: 0 };

  // poured water lands spread over a few columns (a bump, not a spike)
  const spread = Math.max(1, o.spread ?? 3);
  water.add = (x, vol) => {
    const c = (x - x0) / dx - 0.5, lo = Math.ceil(c - spread), hi = Math.floor(c + spread), wts = [];
    let sum = 0; for (let i = lo; i <= hi; i++) { const t = 1 - Math.abs(i - c) / spread; if (t > 0) { wts.push([Math.max(0, Math.min(N - 1, i)), t]); sum += t; } }
    for (const [i, t] of wts) h[i] += vol / dx * t / sum;
  };
  water.push = (x, v) => { const i = col(x); if (i > 0) q[i - 1] += v; if (i < N - 1) q[i] += v; };
  water.dip = (x, d) => { // the surface goes down here (a dent ~3 columns wide) and up on both sides (volume stays)
    const i = col(x);
    for (const [j, f] of [[i, 1], [i - 1, 0.5], [i + 1, 0.5]]) {
      if (j < 0 || j >= N) continue;
      const take = Math.max(-h[j], Math.min(h[j] * 0.5, d * f)), l = Math.max(0, i - 2), r = Math.min(N - 1, i + 2);
      h[j] -= take; h[l] += take / 2; h[r] += take / 2;
    }
  };
  const subs = Math.max(1, o.substeps ?? 3), visc = o.viscosity ?? 0.02;
  const stepOnce = () => {
    // flow between columns: pushed by the difference in surface height; shallow water drags on the
    // bottom (bed friction ∝ 1/depth), so a thin film spreads gently instead of racing to the walls
    for (let i = 0; i < N - 1; i++) {
      const d = Math.max(0.5, (h[i] + h[i + 1]) * 0.5);
      const lean = -water.slope * (xs[i] - xs[i + 1]);
      q[i] = (q[i] * damp + C * Math.min(1, d / deep) * ((ref - bot[i] + h[i]) - (ref - bot[i + 1] + h[i + 1]) + lean)) / (1 + bed / d);
    }
    // no column gives more water than it has
    for (let i = 0; i < N; i++) {
      const out = (i < N - 1 ? Math.max(0, q[i]) : 0) + (i > 0 ? Math.max(0, -q[i - 1]) : 0);
      if (out > h[i] && out > 0) { const s = h[i] / out; if (i < N - 1 && q[i] > 0) q[i] *= s; if (i > 0 && q[i - 1] < 0) q[i - 1] *= s; }
    }
    for (let i = 0; i < N; i++) h[i] += (i > 0 ? q[i - 1] : 0) - (i < N - 1 ? q[i] : 0);
    // a little viscosity: neighbouring columns pull toward each other (volume stays; no saw-tooth)
    for (let i = 0; i < N - 1; i++) { const f = visc * 0.5 * ((h[i] - bot[i]) - (h[i + 1] - bot[i + 1]) - water.slope * (xs[i] - xs[i + 1])); const m = f > 0 ? Math.min(f, h[i] * 0.25) : Math.max(f, -h[i + 1] * 0.25); h[i] -= m; h[i + 1] += m; }
  };
  water.step = () => {
    for (let s = 0; s < subs; s++) stepOnce();
    const spill = [];
    for (const i of [0, N - 1]) {
      const over = o.rimY - (bot[i] - h[i]);
      if (over > 0) { h[i] -= over; spill.push({ side: i === 0 ? -1 : 1, vol: over * dx, x: xs[i] }); }
    }
    return spill;
  };
  water.surfaceY = x => {
    const t = (x - x0) / dx - 0.5, i = Math.max(0, Math.min(N - 2, Math.floor(t))), f = Math.max(0, Math.min(1, t - i));
    return (bot[i] - h[i]) * (1 - f) + (bot[i + 1] - h[i + 1]) * f;
  };
  // a paddle: water shoved from x toward x + d (a trough behind, a bow wave ahead; volume stays),
  // and the flow keeps going that way
  water.move = (x, d, vol) => {
    const i = col(x), j = col(x + d); if (i === j) return;
    const t = Math.min(h[i] * 0.4, vol / dx); h[i] -= t; h[j] += t;
    const a = Math.min(i, j), b = Math.max(i, j), dir = Math.sign(j - i);
    for (let m = a; m < b; m++) q[m] += dir * t * 0.3;
  };
  // a scoop: water taken out around x (as much as there is), returns what it got
  water.take = (x, vol) => {
    const i = col(x); let got = 0;
    for (const j of [i, i - 1, i + 1, i - 2, i + 2]) { if (j < 0 || j >= N || got >= vol) continue; const t = Math.min(h[j] * 0.5, (vol - got) / dx); h[j] -= t; got += t * dx; }
    return got;
  };
  water.remove = vol => { let left = vol / dx; for (let pass = 0; pass < 3 && left > 1e-9; pass++) { let wet = 0; for (let i = 0; i < N; i++) if (h[i] > 0) wet++; if (!wet) break; const each = left / wet; left = 0; for (let i = 0; i < N; i++) if (h[i] > 0) { const t = Math.min(h[i], each); h[i] -= t; left += each - t; } } };
  water.volume = () => { let v = 0; for (let i = 0; i < N; i++) v += h[i]; return v * dx; };
  water.level = () => water.volume() / (dx * N);
  water.calm = () => { let e = 0; for (let i = 0; i < N - 1; i++) e += q[i] * q[i]; return e; };

  // ── bubbles ──
  water.bubble = (x, y, R, glyphs, spin) => { water.bubbles.push({ x, y, R, glyphs, rot: Math.random() * Math.PI * 2, spin, s: 0, state: 'grow', vy: 0, wob: Math.random() * 6.28 }); };
  water.stepBubbles = (dt, rise, onPop) => {
    for (let i = water.bubbles.length - 1; i >= 0; i--) {
      const b = water.bubbles[i];
      b.rot += b.spin * dt; b.wob += dt * 4;
      if (b.state === 'grow') { b.s = Math.min(1, b.s + dt / (o.bubbleGrow ?? 1.4)); b.y -= rise * 0.3; if (b.s >= 1) b.state = 'rise'; }
      else if (b.state === 'rise') { b.vy = Math.min(rise * 2.2, b.vy + rise * 0.04); b.y -= b.vy; b.x += Math.sin(b.wob) * rise * 0.15; if (b.y < water.surfaceY(b.x) - b.R * 0.15) b.state = 'pop'; }
      else { b.s -= dt / (o.bubblePop ?? 0.07); b.y -= rise * 0.2; if (b.s <= 0) { water.bubbles.splice(i, 1); onPop?.(b); } }
    }
  };
  // a bubble's radius now: its letters spread out of one point and fold back into it
  water.bubbleR = b => { const s = Math.max(0, Math.min(1, b.s)); return b.R * (1 - Math.pow(1 - s, 3)); };
  return water;
}
