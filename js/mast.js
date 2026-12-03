// Telephone mast — a hill with a telephone mast on it. It is silent.
//
// The telephone line comes in from a mast off the page on the left, runs over
// this mast's crossarm and goes on to another mast off the page on the right. A
// stretch of it, across the page, is the poem. Grab the line and pull: pull hard
// enough and you rip it off the mast (with a snap). It sags down onto the hill,
// still strung between the far masts, and a moment later, somewhere, a phone
// starts to ring.
//
// Everything is ink on the page: the hill, the mast and its crossarm are single
// strokes, the line is an ink stroke, and every letter of the poem on it is a node of a Verlet chain with
// PeelType's letter physics (120 Hz, gravity 0.15, damping 0.97, 1.2× spacing),
// reading along the line. Nothing makes a sound until you rip it.
//
// Like the tapeworm, the whole drawing scales as one picture with the screen
// (letters, lines, mast), so it looks the same on every screen.
//
// Config: pieceConfig.mast (schema: normalizeMastConfig). The game owns one
// full-bleed canvas and its rAF loop, and sleeps while off-screen.
import { makeSfx } from './ingrown.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };
const pick = (raw, key, lang) => (lang === 'en' && raw?.[key + 'En'] !== undefined && String(raw[key + 'En']).trim() !== '' ? raw[key + 'En'] : raw?.[key]);
function rgbArr(hex) {
  const h = String(hex || '').trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return [74, 74, 74];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
const TICK = 120, DAMP = 0.97, ITER = 24, K = 1.2; // more passes than loose letters: a long wire between two fixed ends stays taut
const graphemes = text => (typeof Intl !== 'undefined' && Intl.Segmenter
  ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(s => s.segment)
  : Array.from(text));

// The hill, in the drawing's box (x: 0..1 across the box, which is centred and as wide as the
// page on a narrow screen; y: 0..1 down it). The ends run past the box so it reaches both edges.
export const DEFAULT_MAST_HILL = [[-1.8, 0.9], [-0.8, 0.9], [-0.15, 0.88], [0.1, 0.83], [0.26, 0.72], [0.36, 0.62], [0.44, 0.585], [0.53, 0.61], [0.66, 0.7], [0.82, 0.79], [1.05, 0.85], [1.8, 0.88], [2.8, 0.88]];

// ── Config ────────────────────────────────────────────────────────────────────
export function normalizeMastConfig(raw = {}, lang = 'es') {
  const hill = (Array.isArray(raw.hill) ? raw.hill : []).filter(p => Array.isArray(p) && p.length >= 2).map(p => [num(p[0], 0.5), num(p[1], 0.8)]);
  return {
    text: String(pick(raw, 'text', lang) ?? '').replace(/\s+/g, ' ').trim(),
    fontSize: clamp(num(raw.fontSize, 20), 8, 48),
    fontFamily: String(raw.fontFamily ?? ''),
    lineWidth: clamp(num(raw.lineWidth, 1.8), 0.5, 12), // ink lines, px when the drawing is 900px tall
    hill: hill.length >= 3 ? hill : DEFAULT_MAST_HILL.map(p => p.slice()),
    mastAt: clamp(num(raw.mastAt, 0.44), 0, 1),         // where on the hill the mast stands (box x)
    mastHeight: clamp(num(raw.mastHeight, 0.32), 0.05, 0.8), // of the box's height
    span: clamp(num(raw.span, 1.25), 0.3, 3),            // how far the next masts stand, each side (box widths; off the page)
    sag: clamp(num(raw.sag, 0.004), 0, 0.5),             // how much longer the line is than straight between the masts
    rip: clamp(num(raw.rip, 3.5), 0.5, 20),             // how hard (letters of stretch) it takes to rip it out
    ringAfter: clamp(num(raw.ringAfter, 1.2), 0, 10),   // seconds of silence before the phone rings
    rings: clamp(Math.round(num(raw.rings, 6)), 0, 40), // how many times it rings
    gravity: clamp(num(raw.gravity, 1), 0, 3),
    sound: raw.sound === undefined ? true : Boolean(raw.sound)
  };
}

// ── Game ──────────────────────────────────────────────────────────────────────
export function createMastGame(host, rawConfig, hooks = {}) {
  const lang = hooks.lang === 'en' ? 'en' : 'es';
  const cfg = normalizeMastConfig(rawConfig || {}, lang);
  const fontFamily = cfg.fontFamily ? (/,|^(monospace|serif|sans-serif)$/.test(cfg.fontFamily) ? cfg.fontFamily : `"${cfg.fontFamily}", Georgia, serif`) : (hooks.fontFamily || "'EB Garamond', Georgia, serif");
  const INK = rgbArr(hooks.ink || '#4a4a4a'), INK_S = `rgb(${INK.join(',')})`;
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d');

  let W = 1, H = 1, VH = 1, DPR = 1, F = 20, U = 1, alive = true, visible = true, raf = 0, last = performance.now(), acc = 0, sleepTicks = 0;
  let hillPts = [], mast = null, masts = [], wire = null, ptr = null, ripped = false, ripT = 0, ringing = null;
  const font = px => `${Math.max(4, px).toFixed(1)}px ${fontFamily}`;
  const boxH = () => Math.min(VH, W * 0.8), boxW = () => boxH() / 0.8, boxTop = () => Math.max(0, (VH - boxH()) * 0.25);
  const toPx = ([x, y]) => ({ x: W / 2 + (x - 0.5) * boxW(), y: boxTop() + y * boxH() });

  // ── The hill: control points smoothed (Catmull-Rom), sampled finely; also the ground ──
  function sampleHill() {
    const P = cfg.hill.map(toPx), out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      const n = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / (6 * U)));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push({
          x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
          y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
        });
      }
    }
    out.push(P[P.length - 1]);
    return out;
  }
  function groundY(x) { // the hill's height at x
    const P = hillPts; if (!P.length) return H;
    if (x <= P[0].x) return P[0].y;
    for (let i = 1; i < P.length; i++) if (P[i].x >= x) { const a = P[i - 1], b = P[i]; return lerp(a.y, b.y, (x - a.x) / Math.max(1e-6, b.x - a.x)); }
    return P[P.length - 1].y;
  }

  function measure(text, px) {
    g.font = font(px);
    let s = 0;
    const out = graphemes(text).map(ch => { const w = g.measureText(ch).width; const o = { ch, w }; s += w; return o; });
    return { glyphs: out, L: s };
  }
  const node = (x, y) => ({ x, y, px: x, py: y });

  // ── Build: three masts (this one, and one far off each side) and the line over them ──
  function makeMast(bx) {
    const bh = boxH(), bw = boxW();
    const base = toPx([bx, 0]); base.y = groundY(base.x);
    const top = { x: base.x, y: base.y - cfg.mastHeight * bh };
    const armY = top.y + bh * 0.03, armW = bw * 0.055, insH = bh * 0.018;
    return { base, top, armY, armL: base.x - armW, armR: base.x + armW, insH, tie: { x: base.x + armW, y: armY - insH } };
  }
  function build() {
    hillPts = sampleHill();
    masts = [makeMast(cfg.mastAt - cfg.span), makeMast(cfg.mastAt), makeMast(cfg.mastAt + cfg.span)];
    mast = masts[1];
    ripped = false; ripT = 0; stopRing(); ringing = null; ptr = null;
    // the line runs over each mast's right insulator
    const P = masts.map(m => m.tie);
    const seg0 = Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y), seg1 = Math.hypot(P[2].x - P[1].x, P[2].y - P[1].y), S = seg0 + seg1;
    const Lr = S * (1 + cfg.sag), sp = F * 0.5 * K; // its length; the spacing of its plain (letterless) nodes
    const m = measure(cfg.text, F), Lt = m.glyphs.reduce((a, gl) => a + gl.w * K, 0);
    // the poem is the stretch of line across the middle of the page
    const xc = W / 2;
    const fc = xc <= P[1].x ? seg0 * clamp((xc - P[0].x) / (P[1].x - P[0].x)) / S : (seg0 + seg1 * clamp((xc - P[1].x) / (P[2].x - P[1].x))) / S;
    const start = clamp(fc * Lr - Lt / 2, sp, Math.max(sp, Lr - Lt - sp));
    const glyphs = [], half = [];
    const plain = n => { for (let i = 0; i < n; i++) { glyphs.push(null); half.push(sp / 2); } };
    plain(Math.max(1, Math.round(start / sp)));
    for (const gl of m.glyphs) { glyphs.push(gl); half.push(gl.w * K / 2); }
    const sofar = half.reduce((a, h) => a + 2 * h, 0);
    plain(Math.max(1, Math.round((Lr - sofar) / sp)));
    const rest = []; for (let i = 0; i < glyphs.length - 1; i++) rest.push(half[i] + half[i + 1]);
    const total = rest.reduce((a, r) => a + r, 0);
    // laid out along the straight line over the masts first, then left to settle
    const at = d => { const u = d / total * S; if (u <= seg0) return { x: lerp(P[0].x, P[1].x, u / seg0), y: lerp(P[0].y, P[1].y, u / seg0) }; const v = (u - seg0) / seg1; return { x: lerp(P[1].x, P[2].x, v), y: lerp(P[1].y, P[2].y, v) }; };
    const nodes = []; let d = 0, mid = 0, best = Infinity;
    for (let i = 0; i < glyphs.length; i++) {
      const q = at(d); nodes.push(node(q.x, q.y));
      const off = Math.abs(d / total * S - seg0); if (off < best) { best = off; mid = i; }
      if (i < rest.length) d += rest[i];
    }
    nodes[0].pin = { ...P[0] }; nodes[nodes.length - 1].pin = { ...P[2] }; nodes[mid].pin = { ...P[1] };
    const lettered = []; glyphs.forEach((gl, i) => { if (gl) lettered.push(i); });
    wire = { glyphs, nodes, rest, mid, lettered, P };
    for (let k = 0; k < 400; k++) step(); // let it settle before it shows
  }

  // ── Physics ──
  function link(a, b, rest) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, k = (d - rest) / d;
    const pa = a.pin || a.held, pb = b.pin || b.held;
    if (pa && pb) return;
    if (pa) { b.x -= dx * k; b.y -= dy * k; } else if (pb) { a.x += dx * k; a.y += dy * k; }
    else { a.x += dx * k * 0.5; a.y += dy * k * 0.5; b.x -= dx * k * 0.5; b.y -= dy * k * 0.5; }
  }
  function step() {
    if (!wire) return;
    const gr = 0.15 * cfg.gravity * U;
    for (const p of wire.nodes) {
      if (p.pin) { p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; continue; }
      if (p.held) { p.px = p.x; p.py = p.y; p.x = p.held.x; p.y = p.held.y; continue; }
      let vx = (p.x - p.px) * DAMP, vy = (p.y - p.py) * DAMP; const sp = Math.hypot(vx, vy);
      if (sp > 40) { vx *= 40 / sp; vy *= 40 / sp; }
      p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + gr;
    }
    for (let it = 0; it < ITER; it++) for (let i = 0; i < wire.rest.length; i++) link(wire.nodes[i], wire.nodes[i + 1], wire.rest[i]);
    // letters keep their volume: two that are not neighbours on the line can't overlap
    const ns = wire.nodes, L = wire.lettered, n = L.length, md = F * 0.55, md2 = md * md;
    for (let ii = 0; ii < n; ii++) {
      const a = ns[L[ii]];
      for (let jj = ii + 2; jj < n; jj++) {
        const b = ns[L[jj]], dx = b.x - a.x; if (dx > md || dx < -md) continue;
        const dy = b.y - a.y; if (dy > md || dy < -md) continue;
        const d2 = dx * dx + dy * dy; if (d2 >= md2 || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), k = (md - d) / d * 0.5, fa = a.pin || a.held ? 0 : 1, fb = b.pin || b.held ? 0 : 1;
        if (!fa && !fb) continue;
        const wa = fa / (fa + fb), wb = fb / (fa + fb);
        a.x -= dx * k * 2 * wa; a.y -= dy * k * 2 * wa; b.x += dx * k * 2 * wb; b.y += dy * k * 2 * wb;
      }
    }
    // the hill is the ground (letters rest on it, half a letter up)
    const lift = F * 0.32;
    for (const p of wire.nodes) {
      if (p.pin || p.held) continue;
      const gy = groundY(p.x) - lift;
      if (p.y > gy) { p.y = gy; p.py = gy; p.px = p.x - (p.x - p.px) * 0.6; }
    }
  }
  // how hard the line is pulled: how far (in letters) the held point is beyond the length of
  // line between it and where it lies on this mast (0 once it is off the mast)
  function pull() {
    if (!wire || !ptr || !ptr.node.held) return 0;
    const ns = wire.nodes, j = ns.indexOf(ptr.node), h = ptr.node.held, M = ns[wire.mid];
    if (j < 0 || !M.pin) return 0;
    let arc = 0; for (let i = Math.min(j, wire.mid); i < Math.max(j, wire.mid); i++) arc += wire.rest[i];
    return (Math.hypot(h.x - M.pin.x, h.y - M.pin.y) - arc) / F;
  }
  function tick() {
    step();
    if (!ripped && pull() > cfg.rip) { // ripped off the mast
      ripped = true; ripT = 0;
      const M = wire.nodes[wire.mid]; M.pin = null; M.py = M.y + F * 0.4; // it springs up off the insulator
      sfx.snap(); sfx.beep(150, 62, 0.55, 'triangle', 0.16, 0.01); // a snap, and the line thrums
    }
    if (ripped && !ringing && cfg.rings > 0) { ripT += 1 / TICK; if (ripT >= cfg.ringAfter) ring(); }
  }

  // ── The phone: an old double ring, a few times, then nothing ──
  function ring() {
    ringing = { stops: [] };
    const ctx = sfx.ctx; if (!ctx || !sfx.master) return;
    const t0 = ctx.currentTime + 0.05, period = 3, on = 0.4, gap = 0.2;
    const out = ctx.createGain(); out.gain.value = 0.16;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; // a little distant
    out.connect(lp); lp.connect(sfx.master);
    for (let k = 0; k < cfg.rings; k++) for (const off of [0, on + gap]) {
      const t = t0 + k * period + off;
      const env = ctx.createGain(); env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(1, t + 0.01); env.gain.setValueAtTime(1, t + on - 0.02); env.gain.linearRampToValueAtTime(0, t + on);
      env.connect(out);
      // the bell's trill: two tones, fluttering 20 times a second
      const trem = ctx.createGain(); trem.gain.value = 0.5; trem.connect(env);
      const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 20; lfoG.gain.value = 0.5;
      lfo.connect(lfoG); lfoG.connect(trem.gain);
      const oscs = [400, 450].map(f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(trem); return o; });
      for (const o of [lfo, ...oscs]) { o.start(t); o.stop(t + on + 0.02); ringing.stops.push(o); }
    }
  }
  function stopRing() { for (const o of ringing?.stops || []) { try { o.stop(); } catch (_) {} } }

  // ── Draw ──
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.strokeStyle = INK_S; g.fillStyle = INK_S; g.lineWidth = cfg.lineWidth * U; g.lineCap = 'round'; g.lineJoin = 'round';
    // the hill
    g.beginPath(); hillPts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
    // the masts, each with its crossarm and two insulators
    for (const m of masts) {
      if (m.armR < -F || m.armL > W + F) continue;
      g.beginPath(); g.moveTo(m.base.x, m.base.y); g.lineTo(m.top.x, m.top.y); g.stroke();
      g.beginPath(); g.moveTo(m.armL, m.armY); g.lineTo(m.armR, m.armY); g.stroke();
      for (const x of [m.armL, m.armR]) { g.beginPath(); g.moveTo(x, m.armY); g.lineTo(x, m.armY - m.insH); g.stroke(); }
    }
    if (wire) {
      const ns = wire.nodes, n = ns.length;
      // the line: a thinner ink stroke, wherever it has no letters
      g.lineWidth = cfg.lineWidth * 0.7 * U; g.beginPath(); let on = false;
      for (let i = 0; i < n - 1; i++) {
        const a = ns[i], b = ns[i + 1], draw = !wire.glyphs[i] || !wire.glyphs[i + 1];
        if (draw) { if (!on) g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
        on = draw;
      }
      g.stroke();
      // the poem: its letters, reading along the line
      g.font = font(F); g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const i of wire.lettered) {
        const gl = wire.glyphs[i]; if (gl.ch === ' ') continue;
        const p = ns[i]; if (p.x < -F || p.x > W + F) continue;
        const a0 = ns[Math.max(0, i - 1)], a1 = ns[Math.min(n - 1, i + 1)];
        const ang = Math.atan2(a1.y - a0.y, a1.x - a0.x), c = Math.cos(ang), sn = Math.sin(ang);
        g.setTransform(DPR * c, DPR * sn, -DPR * sn, DPR * c, DPR * p.x, DPR * p.y); g.fillText(gl.ch, 0, 0);
      }
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function nearest(x, y) {
    if (!wire) return null;
    let best = null, bd = F * 0.9;
    wire.nodes.forEach(p => { if (p.pin) return; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } });
    return best;
  }
  cv.addEventListener('pointerdown', e => {
    if (!alive || ptr) return;
    const t = local(e), hit = nearest(t.x, t.y);
    if (!hit) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    ptr = { id: e.pointerId, node: hit }; hit.held = { x: t.x, y: t.y };
  });
  cv.addEventListener('pointermove', e => {
    const t = local(e);
    if (!ptr) { const c = nearest(t.x, t.y) ? 'grab' : ''; if (cv.style.cursor !== c) cv.style.cursor = c; return; }
    if (e.pointerId !== ptr.id) return;
    ptr.node.held = { x: t.x, y: t.y };
  });
  const release = e => {
    if (!ptr || (e && e.pointerId !== ptr.id)) return;
    ptr.node.held = null; ptr = null; cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('contextmenu', e => e.preventDefault());

  // ── Size: one screen; everything scales with the drawing's box ──
  function resize() {
    const vh = Math.max(420, window.innerHeight);
    if (Math.abs(host.clientHeight - vh) > 1) host.style.height = `${vh}px`;
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    if (nw === W && nh === H && wire !== undefined && mast) return true;
    W = nw; H = nh; VH = Math.min(vh, H); DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    U = boxH() / 900;
    F = cfg.fontSize * Math.max(0.6, 1.15 * U);
    build();
    return true;
  }
  function frame(now) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (!alive) return;
    if (!host.isConnected) { destroy(); return; }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    raf = requestAnimationFrame(frame);
    if (!visible) {
      if (++sleepTicks % 30 === 0) { const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; }
      if (!visible) return;
    }
    if (!resize()) return;
    acc += dt * TICK; let n = 0;
    while (acc >= 1 && n < 10) { acc -= 1; n++; tick(); }
    if (acc > 3) acc = 0;
    draw();
  }
  let io = null;
  try {
    io = new IntersectionObserver(es => { for (const en of es) { visible = en.isIntersecting; if (visible && !raf && alive) { last = performance.now(); frame(last); } } });
    io.observe(host);
  } catch (_) {}
  function destroy() { if (!alive) return; alive = false; if (raf) cancelAnimationFrame(raf); io?.disconnect(); stopRing(); sfx.close(); cv.remove(); }
  raf = requestAnimationFrame(frame);

  return {
    destroy,
    restart: () => { W = 0; resize(); },
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) frame(performance.now()); },
    debug: () => ({
      W, H, F, ripped, ringing: Boolean(ringing), pull: pull(),
      P: wire?.P, mid: wire?.mid, n: wire?.nodes.length, lettered: wire ? [wire.lettered[0], wire.lettered[wire.lettered.length - 1]] : null,
      nodes: wire ? wire.nodes.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })) : [],
      mast: mast && { base: mast.base, top: mast.top }
    })
  };
}
