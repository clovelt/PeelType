// The hand-drawn ink line of the game scenes (the thick tapeworm scene's look): a smooth path
// through the given points, then straight strokes between uneven corners, each corner nudged a
// little off the path. Shared by One strand's faces and the ink drawing tool (js/ink-drawing.js).
//
//   pts = inkLine(points, { seed, step = 12, wave = 2.5, u = 1 })   points in px; u = drawing scale
//   strokeInk(g, pts, shift?)                                        shift(p) → {x, y} (parallax)
// Line width is the caller's: 2.2 px at a 900-px drawing (× u) in the game look.

// a Catmull-Rom curve through P, sampled every `spacing` px
export function catmull(P, spacing) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / spacing));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push({ x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
                 y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3) });
    }
  }
  out.push(P[P.length - 1]);
  return out;
}

// smooth the points, then corners every step–2·step px (× u), nudged up to ±wave (seeded: the same
// line every time)
export function inkLine(P, { seed = 1, step = 12, wave = 2.5, u = 1 } = {}) {
  if (!P || P.length < 2) return P || [];
  const pts = catmull(P, 4 * u); if (pts.length < 3) return pts;
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const amp = wave * 0.85 * 1.2 * u * (step / 20), out = [pts[0]];
  let acc = 0, next = (step + rnd() * step) * u;
  for (let i = 1; i < pts.length - 1; i++) {
    acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (acc >= next) {
      const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], nx = -(b.y - a.y), ny = b.x - a.x, l = Math.hypot(nx, ny) || 1;
      const o = amp * (rnd() * 2 - 1) * 0.8;
      out.push({ x: pts[i].x + nx / l * o, y: pts[i].y + ny / l * o });
      acc = 0; next = (step + rnd() * step) * u;
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function strokeInk(g, P, shift = null) {
  if (!P || P.length < 2) return;
  g.beginPath();
  P.forEach((p, i) => { const o = shift ? shift(p) : null, x = p.x + (o ? o.x : 0), y = p.y + (o ? o.y : 0); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke();
}
