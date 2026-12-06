// Ink drawing: lines drawn by hand in the editor, in the game scenes' line style (js/ink-line.js),
// for any scene. Config: pieceConfig.ink
//   { lineWidth: 2.2, wave: 2.5, step: 12, color: '', parallax: 0, strokes: [{ pts: [[x, y], …] }] }
// Points are kept in the drawing's box, like the canvas games: x = 0…1 across the box (centred; as
// wide as the page on a narrow screen), y = 0…1 of its height (box = min(screen height, 0.8 × width)),
// from the top of the page, so a drawing keeps its shape and weight on every screen.
//
// The layer lets clicks through to the scene unless a tool is on: 'draw' (drag to draw a line) or
// 'erase' (click a line, or drag across lines, to remove them). Every change goes to hooks.onChange(cfg),
// once per finished line or erase gesture.
//
// The pen is Tavo Notes' (tldraw's solid-line settings for perfect-freehand): every pointer sample is
// kept (coalesced events too), the centre line is perfect-freehand's streamlined points, and that is
// what is stored (thinned to one point every ~2 px) and drawn as the ink line. A pen on the screen
// wins over the palm: touches are ignored while a pen is down.
import { inkLine, strokeInk } from './ink-line.js';
import { getStrokePoints } from './vendor/perfect-freehand.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };

export function normalizeInkConfig(raw = {}) {
  const strokes = (Array.isArray(raw.strokes) ? raw.strokes : [])
    .map(s => ({ pts: (Array.isArray(s?.pts) ? s.pts : []).filter(p => Array.isArray(p) && p.length >= 2).map(p => [num(p[0], 0), num(p[1], 0)]) }))
    .filter(s => s.pts.length >= 2);
  return {
    lineWidth: clamp(num(raw.lineWidth, 2.2), 0.3, 20), // px when the drawing is 900 px tall
    wave: clamp(num(raw.wave, 2.5), 0, 14),             // how uneven
    step: clamp(num(raw.step, 12), 3, 80),              // corner spacing (px at 900)
    color: String(raw.color || ''),
    parallax: clamp(num(raw.parallax, 0), 0, 60),
    strokes
  };
}

export function createInkDrawing(host, rawConfig, hooks = {}) {
  let cfg = normalizeInkConfig(rawConfig || {});
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d');
  let W = 1, H = 1, VH = 1, DPR = 1, U = 1, alive = true, raf = 0, dirty = true, tool = 'off', live = null;
  let parX = 0, parY = 0, parTX = 0, parTY = 0;
  const boxH = () => Math.min(VH, W * 0.8), boxW = () => boxH() / 0.8;
  const toPx = ([x, y]) => ({ x: W / 2 + (x - 0.5) * boxW(), y: y * boxH() });
  const fromPx = (x, y) => [+((x - W / 2) / boxW() + 0.5).toFixed(4), +(y / boxH()).toFixed(4)];
  const ink = () => cfg.color || hooks.ink || '#4a4a4a';
  const parK = y => 1 - 0.75 * clamp(y / Math.max(1, VH));
  const shift = p => ({ x: parX * parK(p.y), y: parY * parK(p.y) });
  let cache = null; // the strokes as ink lines in px, rebuilt when they or the size change
  const lines = () => cache || (cache = cfg.strokes.map((s, i) => inkLine(s.pts.map(toPx), { seed: 7919 * (i + 1), step: cfg.step, wave: cfg.wave, u: U })));

  function resize() {
    const vh = Math.max(420, window.innerHeight), page = host.parentElement ? host.parentElement.scrollHeight : vh;
    const want = Math.max(vh, page);
    if (Math.abs(host.clientHeight - want) > 1) host.style.height = `${want}px`;
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    if (nw === W && nh === H && vh === VH) return true;
    W = nw; H = nh; VH = vh; DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    U = boxH() / 900; cache = null; dirty = true;
    return true;
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.strokeStyle = ink(); g.lineWidth = cfg.lineWidth * U; g.lineCap = 'round'; g.lineJoin = 'round';
    lines().forEach((P, i) => { if (!erasing?.has(i)) strokeInk(g, P, cfg.parallax ? shift : null); });
    if (live && live.length > 1) { const P = centre(live, true); if (P.length > 1) strokeInk(g, inkLine(P, { seed: 7919 * (cfg.strokes.length + 1), step: cfg.step, wave: cfg.wave, u: U })); }
  }
  function frame() {
    raf = 0; if (!alive) return;
    if (!host.isConnected) { destroy(); return; }
    if (tool !== 'off' && hooks.isEditor && !hooks.isEditor()) { setTool('off'); hooks.onToolOff?.(); } // the editor closed
    resize();
    if (cfg.parallax) {
      const on = tool === 'off' && !document.body.classList.contains('editor-open');
      const tx = on ? parTX : 0, ty = on ? parTY : 0;
      if (Math.abs(tx - parX) > 0.05 || Math.abs(ty - parY) > 0.05) { parX += (tx - parX) * 0.06; parY += (ty - parY) * 0.06; dirty = true; }
    }
    if (dirty) { dirty = false; draw(); }
    raf = requestAnimationFrame(frame);
  }
  const onParMove = e => { if (e.pointerType !== 'mouse' || !cfg.parallax) return; const a = cfg.parallax * U; parTX = -(e.clientX / Math.max(1, innerWidth) - 0.5) * 2 * a; parTY = -(e.clientY / Math.max(1, innerHeight) - 0.5) * 2 * a * 0.6; };
  window.addEventListener('pointermove', onParMove, { passive: true });

  // ── Tools ──
  const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function setTool(t) {
    tool = ['draw', 'erase'].includes(t) ? t : 'off';
    host.style.pointerEvents = tool === 'off' ? 'none' : 'auto';
    cv.style.cursor = tool === 'draw' ? 'crosshair' : tool === 'erase' ? 'pointer' : '';
    cv.style.touchAction = tool === 'off' ? '' : 'none'; // a finger draws instead of scrolling
    live = null; erasing = null; pointer = null; penDown = null; dirty = true;
  }
  function strokeAt(x, y) { // the drawn line nearest (x, y), within a few px
    let best = -1, bd = Math.max(10, cfg.lineWidth * U * 3);
    lines().forEach((P, i) => { for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / l2), d = Math.hypot(x - a.x - t * dx, y - a.y - t * dy); if (d < bd) { bd = d; best = i; } } });
    return best;
  }
  // perfect-freehand's centre line through the samples (Tavo Notes' tlSolid: size = line width + 1)
  const easeLinear = t => t;
  function centre(P, isLive) {
    const sw = cfg.lineWidth * U + 1, streamline = Math.min(0.74, Math.max(0.64, 0.64 + (sw - 9) / 7 * 0.1));
    return getStrokePoints(P.map(p => [p.x, p.y]), { size: sw, thinning: 0, streamline, smoothing: 0.62, simulatePressure: false, easing: easeLinear, last: !isLive })
      .map(s => ({ x: s.point[0], y: s.point[1] }));
  }
  let pointer = null, penDown = null, erasing = null, eraseAt = null; // erasing: the lines a drag has crossed so far
  const samples = e => (e.getCoalescedEvents?.() || []).length ? e.getCoalescedEvents() : [e];
  cv.addEventListener('pointerdown', e => {
    if (tool === 'off' || pointer !== null) return;
    if (e.pointerType === 'touch' && penDown !== null) return; // the palm, while a pen draws
    if (e.button > 0) return;
    e.preventDefault(); e.stopPropagation();
    pointer = e.pointerId; if (e.pointerType === 'pen') penDown = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    const t = local(e);
    if (tool === 'erase') { erasing = new Set(); eraseAt = t; const i = strokeAt(t.x, t.y); if (i >= 0) erasing.add(i); }
    else live = [t];
    dirty = true;
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== pointer) return;
    for (const s of samples(e)) {
      const t = local(s);
      if (live) { const l = live[live.length - 1]; if (t.x !== l.x || t.y !== l.y) live.push(t); }
      else if (erasing) { // everything the eraser passed over, not only where the samples landed
        const a = eraseAt || t, n = Math.max(1, Math.ceil(Math.hypot(t.x - a.x, t.y - a.y) / 4));
        for (let k = 1; k <= n; k++) { const i = strokeAt(a.x + (t.x - a.x) * k / n, a.y + (t.y - a.y) * k / n); if (i >= 0) erasing.add(i); }
        eraseAt = t;
      }
    }
    dirty = true; // drawn on the next frame, once
  });
  const finish = e => {
    if (e.pointerId !== pointer) return;
    pointer = null; if (penDown === e.pointerId) penDown = null;
    if (live) {
      const P = live.length >= 2 ? centre(live, false) : [];
      const len = P.reduce((a, p, i) => a + (i ? Math.hypot(p.x - P[i - 1].x, p.y - P[i - 1].y) : 0), 0);
      if (len >= 3) { // a click is not a line
        const keep = [P[0]], gap = 2 * Math.max(0.5, U);
        for (let i = 1; i < P.length - 1; i++) { const l = keep[keep.length - 1]; if (Math.hypot(P[i].x - l.x, P[i].y - l.y) >= gap) keep.push(P[i]); }
        keep.push(P[P.length - 1]);
        cfg.strokes.push({ pts: keep.map(p => fromPx(p.x, p.y)) }); cache = null; hooks.onChange?.(cfg);
      }
      live = null;
    } else if (erasing) {
      const gone = erasing; erasing = null;
      if (gone.size) { cfg.strokes = cfg.strokes.filter((_, i) => !gone.has(i)); cache = null; hooks.onChange?.(cfg); }
    }
    dirty = true;
  };
  cv.addEventListener('pointerup', finish);
  cv.addEventListener('pointercancel', finish);

  function destroy() { if (!alive) return; alive = false; if (raf) cancelAnimationFrame(raf); window.removeEventListener('pointermove', onParMove); cv.remove(); }
  setTool(hooks.tool || 'off');
  raf = requestAnimationFrame(frame);
  return {
    destroy, setTool,
    get tool() { return tool; },
    update(raw) { cfg = normalizeInkConfig(raw || {}); cache = null; dirty = true; },
    debug: () => ({ W, H, U, tool, strokes: cfg.strokes.length, lines: lines().map(P => P.length) })
  };
}
