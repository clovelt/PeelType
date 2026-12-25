// ease.js — how a value gets from one place to another: the curves a block may name.
//
//   EASES[name](u) → 0…1 for u 0…1
// `smooth` is the blocks' own (slow, fast, slow). The four that follow are a web page's, point for point
// (CSS ease, ease-in, ease-out, ease-in-out: cubic curves through the same handles), so something made to
// move as a page moves it does.
//
// Pure: no DOM.

// a CSS cubic-bezier(x1, y1, x2, y2) as a function of time
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = t => ((ax * t + bx) * t + cx) * t, Y = t => ((ay * t + by) * t + cy) * t, dX = t => (3 * ax * t + 2 * bx) * t + cx;
  return x => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = X(t) - x; if (Math.abs(e) < 1e-7) break; const d = dX(t); if (Math.abs(d) < 1e-7) break; t -= e / d; }
    if (!(t >= 0 && t <= 1) || Math.abs(X(t) - x) > 1e-5) { // (a curve too steep for that: halve the way)
      let lo = 0, hi = 1; t = x;
      for (let i = 0; i < 40; i++) { const e = X(t) - x; if (Math.abs(e) < 1e-7) break; if (e > 0) hi = t; else lo = t; t = (lo + hi) / 2; }
    }
    return Y(t);
  };
}

export const EASES = {
  smooth: u => u * u * (3 - 2 * u),
  line: u => u,
  ease: bezier(0.25, 0.1, 0.25, 1),
  in: bezier(0.42, 0, 1, 1),
  out: bezier(0, 0, 0.58, 1),
  inout: bezier(0.42, 0, 0.58, 1)
};
export const EASE_NAMES = {
  es: { smooth: 'suave', line: 'a paso fijo', ease: 'como una página', in: 'arrancando despacio', out: 'frenando', inout: 'despacio, deprisa, despacio' },
  en: { smooth: 'smooth', line: 'at a steady pace', ease: 'as a page does', in: 'starting slowly', out: 'slowing down', inout: 'slow, fast, slow' }
};
export const easeOf = name => EASES[name] || EASES.smooth;
