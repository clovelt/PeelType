// A hole in the floor for any scene (pieceConfig.floorHole = { width: 0.2, x: 0.5, color: '#111' }):
// a dark, hand-drawn ellipse at the bottom of the screen. Loose letters that fall over it don't land:
// they drop through, behind its dark, and are gone (physics.js asks contains()).
// Its size and place follow the drawing's box like the game scenes (box = min(screen height, 0.8 ×
// width), centred), so it looks the same on every screen.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };

export function normalizeFloorHole(raw = {}) {
  return { width: clamp(num(raw.width, 0.2), 0.03, 0.9), x: clamp(num(raw.x, 0.5), 0, 1), color: String(raw.color || '#111111') };
}

export function createPageHole(raw) {
  const cfg = normalizeFloorHole(raw || {});
  const cv = document.createElement('canvas');
  cv.className = 'floor-hole';
  Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh', zIndex: '7', pointerEvents: 'none' });
  document.body.appendChild(cv);
  const g = cv.getContext('2d');
  let hole = null, W = 0, H = 0;
  function layout() {
    W = innerWidth; H = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const boxH = Math.min(H, W * 0.8), boxW = boxH / 0.8;
    const rx = boxW * cfg.width / 2, ry = Math.max(8, rx * 0.2), cx = W / 2 + (cfg.x - 0.5) * boxW, cy = H - ry * 0.55;
    let seed = 7654321; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const poly = []; for (let k = 0; k < 16; k++) { const a = Math.PI * 2 * k / 16, j = 1 + (rnd() - 0.5) * 0.08; poly.push({ x: cx + Math.cos(a) * rx * j, y: cy + Math.sin(a) * ry * j }); }
    hole = { cx, cy, rx, ry, poly };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.fillStyle = cfg.color; g.beginPath(); poly.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.fill();
  }
  layout();
  const onResize = () => layout();
  addEventListener('resize', onResize);
  return {
    // a letter at screen x (left) of width w is over the hole: it doesn't land on the floor
    contains(x, w = 0) { if (!hole) return false; const c = x + w / 2; return Math.abs(c - hole.cx) < hole.rx * 0.86; },
    get hole() { return hole; },
    destroy() { removeEventListener('resize', onResize); cv.remove(); }
  };
}
