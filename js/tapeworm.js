// Tapeworm — "take enough of something and the whole piece comes down".
//
// One ink line runs across the page and rises to a peak; from the peak hangs a
// long strand of text, the tapeworm. Short hairs grow along the line, and each
// hair is made of letters the tapeworm owns: a fragment of one of its words.
// Pluck a hair (grab it and pull it away from the line) and those letters go
// missing from the tapeworm, which sags and stretches around the holes. Pluck
// enough and it lets go of the peak and breaks apart at every hole; then the
// line itself crumbles from the peak outwards, and everything falls.
//
// Everything is ink on the page and every letter is a node of a Verlet chain
// with PeelType's letter physics (120 Hz, gravity 0.15, damping 0.97, 1.2×
// spacing), reading along its strand. Fallen pieces can be picked up again.
//
// Config: pieceConfig.tapeworm (schema: normalizeTapewormConfig). The game owns
// one full-bleed canvas and its rAF loop, and sleeps while off-screen.
import { makeSfx } from './ingrown.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fr = (a, b) => a + (b - a) * Math.random();
const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };
const pick = (raw, key, lang) => (lang === 'en' && raw?.[key + 'En'] !== undefined && String(raw[key + 'En']).trim() !== '' ? raw[key + 'En'] : raw?.[key]);
function rgbArr(hex) {
  const h = String(hex || '').trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return [74, 74, 74];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
const TICK = 120, DAMP = 0.97, ITER = 8, K = 1.2, KW = 1.0; // the tapeworm itself hangs tighter, so it reads as one body

// a bat-wing line: up at both corners, down in two dips, up to a peak in the middle
export const DEFAULT_TAPEWORM_CURVE = [[0.13, 0.17], [0.18, 0.24], [0.24, 0.29], [0.32, 0.32], [0.4, 0.31], [0.46, 0.26], [0.5, 0.18], [0.54, 0.26], [0.6, 0.31], [0.68, 0.32], [0.76, 0.29], [0.82, 0.24], [0.87, 0.17]];

// ── Config ────────────────────────────────────────────────────────────────────
export function normalizeTapewormConfig(raw = {}, lang = 'es') {
  const curve = (Array.isArray(raw.curve) ? raw.curve : []).filter(p => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1])).map(p => [clamp(+p[0], -0.2, 1.2), clamp(+p[1], -0.2, 1.2)]);
  const hairs = (Array.isArray(raw.hairs) ? raw.hairs : []).map(h => ({
    text: String(pick(h, 'text', lang) ?? '').replace(/\s+/g, '').trim(),
    at: clamp(num(h.at, 0.5), 0, 1),
    side: h.side === 'above' ? 'above' : 'below'
  })); // empty ones are kept (and skipped when built) so indices match the editor's list
  return {
    height: clamp(num(raw.height, 0), 0, 6000),
    text: String(pick(raw, 'text', lang) ?? '').replace(/\s+/g, ' ').trim() || 'a tapeworm sliding down, like this',
    fontSize: clamp(num(raw.fontSize, 20), 8, 48),
    hairScale: clamp(num(raw.hairScale, 0.85), 0.4, 1.5),
    fontFamily: String(raw.fontFamily ?? ''),
    ink: String(raw.ink || ''),
    curve: curve.length >= 2 ? curve : DEFAULT_TAPEWORM_CURVE.map(p => p.slice()),
    anchor: raw.anchor === undefined || raw.anchor === null || raw.anchor === '' ? null : clamp(num(raw.anchor, 0.5), 0, 1),
    hairs,
    collapseAfter: raw.collapseAfter === undefined || raw.collapseAfter === null || raw.collapseAfter === '' ? null : Math.max(1, Math.round(num(raw.collapseAfter, 5))),
    gravity: clamp(num(raw.gravity, 1), 0, 3),
    sound: raw.sound === undefined ? true : Boolean(raw.sound),
    ...(raw.onCollapse ? { onCollapse: raw.onCollapse } : {})
  };
}

const graphemes = text => (typeof Intl !== 'undefined' && Intl.Segmenter
  ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(s => s.segment)
  : Array.from(text));
const fold = ch => ch.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Which tapeworm letters each hair takes: its fragment found in the text (accents and
// case ignored), at the first place whose letters no earlier hair has claimed.
export function claimTapewormLetters(text, hairs) {
  const chars = graphemes(text), folded = chars.map(fold), used = new Array(chars.length).fill(false);
  return hairs.map(h => {
    const frag = graphemes(h.text).map(fold);
    if (!frag.length) return [];
    for (let s = 0; s + frag.length <= chars.length; s++) {
      let ok = true;
      for (let j = 0; j < frag.length && ok; j++) ok = folded[s + j] === frag[j] && !used[s + j];
      if (ok) { const idx = frag.map((_, j) => s + j); idx.forEach(i => { used[i] = true; }); return idx; }
    }
    return [];
  });
}

// A hair for each of the longer words, spread along the line (away from the peak).
export function autoTapewormHairs(text, count = 8) {
  const ws = (String(text).match(/[\p{L}\p{N}]+/gu) || []).filter(w => graphemes(w).length >= 3);
  if (!ws.length) return [];
  const n = Math.min(count, ws.length), picked = [];
  for (let i = 0; i < n; i++) picked.push(ws[Math.floor(i * ws.length / n)]);
  const slots = []; for (let i = 0; i < n; i++) { let at = 0.06 + 0.88 * (i + 0.5) / n; if (Math.abs(at - 0.5) < 0.07) at += at < 0.5 ? -0.07 : 0.07; slots.push(+at.toFixed(3)); }
  return picked.map((w, i) => {
    const g = graphemes(w), len = Math.min(5, Math.max(2, Math.round(g.length * 0.65)));
    let h = 0; for (const ch of w) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const start = h % (g.length - len + 1);
    return { text: g.slice(start, start + len).join(''), at: slots[i], side: 'below' };
  });
}

// ── Game ──────────────────────────────────────────────────────────────────────
export function createTapewormGame(host, rawConfig, hooks = {}) {
  const lang = hooks.lang === 'en' ? 'en' : 'es';
  let cfg = normalizeTapewormConfig(rawConfig || {}, lang);
  const fontFamily = cfg.fontFamily ? `"${cfg.fontFamily}", Georgia, serif` : (hooks.fontFamily || "'EB Garamond', Georgia, serif");
  const INK = rgbArr(cfg.ink || hooks.ink || '#4a4a4a'), INK_S = `rgb(${INK.join(',')})`;
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d');

  let W = 1, H = 1, DPR = 1, S = 1, F = 20, alive = true, visible = true, raf = 0, last = performance.now(), sleepTicks = 0, acc = 0, tickNo = 0;
  let curvePts = [], curve = null, worm = null, hairs = [], strands = [], plucked = 0, collapsed = false, collapseT = 0, ptr = null, shake = 0;
  let editTool = 'off', editDrag = null, editSel = -1;
  const parts = [];
  let impact = 0, lastTap = 0;
  const font = px => `${Math.max(4, px).toFixed(1)}px ${fontFamily}`;

  function measure(text, px) {
    g.font = font(px);
    const track = px * 0.03; let s = 0;
    const out = graphemes(text).map(ch => { const w = g.measureText(ch).width + track; const o = { ch, w, sc: s + w / 2 }; s += w; return o; });
    return { glyphs: out, L: s };
  }

  // ── The line: control points smoothed (Catmull-Rom), then sampled every ~7px ──
  // The curve's y is measured against a box no taller than .8 × the width, so the line keeps the
  // proportions it was drawn with on tall phone screens (and sits a little lower there).
  const boxH = () => Math.min(H, W * 0.8), boxTop = () => Math.max(0, (H - boxH()) * 0.25);
  const toPx = ([x, y]) => ({ x: x * W, y: boxTop() + y * boxH() });
  const fromPx = (x, y) => [+(x / W).toFixed(4), +((y - boxTop()) / boxH()).toFixed(4)];
  function sampleCurve() {
    const P = cfg.curve.map(toPx), out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      const n = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 4));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push({
          x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
          y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
        });
      }
    }
    out.push({ ...P[P.length - 1] });
    // resample evenly
    const step = 7, res = [out[0]]; let carry = 0;
    for (let i = 1; i < out.length; i++) {
      const a = out[i - 1], b = out[i], d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 1e-6) continue;
      let t = step - carry;
      while (t <= d) { res.push({ x: a.x + (b.x - a.x) * t / d, y: a.y + (b.y - a.y) * t / d }); t += step; }
      carry = d - (t - step);
    }
    if (Math.hypot(res[res.length - 1].x - out[out.length - 1].x, res[res.length - 1].y - out[out.length - 1].y) > 2) res.push(out[out.length - 1]);
    return res;
  }
  const curveIndexAt = t => clamp(Math.round(t * (curvePts.length - 1)), 0, curvePts.length - 1);
  function normalAt(i, side) {
    const a = curvePts[Math.max(0, i - 2)], b = curvePts[Math.min(curvePts.length - 1, i + 2)];
    let nx = -(b.y - a.y), ny = b.x - a.x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if ((side === 'above') === (ny > 0)) { nx = -nx; ny = -ny; }
    return { x: nx, y: ny };
  }
  function anchorIndex() {
    if (cfg.anchor !== null) return curveIndexAt(cfg.anchor);
    let best = Math.floor(curvePts.length / 2), by = Infinity; // the highest point away from the ends
    for (let i = Math.floor(curvePts.length * 0.2); i < curvePts.length * 0.8; i++) if (curvePts[i].y < by) { by = curvePts[i].y; best = i; }
    return best;
  }
  const node = (x, y) => ({ x, y, px: x, py: y });

  // ── Build ──
  function build() {
    curvePts = sampleCurve();
    strands = []; plucked = 0; collapsed = false; collapseT = 0; ptr = null; parts.length = 0;
    // the line, pinned in place until the collapse
    curve = { kind: 'curve', nodes: curvePts.map(p => ({ ...node(p.x, p.y), pin: { x: p.x, y: p.y } })), rest: [] };
    for (let i = 0; i < curve.nodes.length - 1; i++) curve.rest.push(Math.hypot(curvePts[i + 1].x - curvePts[i].x, curvePts[i + 1].y - curvePts[i].y));
    // the tapeworm, hanging from the peak
    const ai = anchorIndex(), A = curvePts[ai];
    const wm = measure(cfg.text, F);
    worm = { kind: 'worm', glyphs: wm.glyphs, anchorIdx: ai, nodes: [], rest: [], taken: new Array(wm.glyphs.length).fill(0), fade: new Array(wm.glyphs.length).fill(0) };
    wm.glyphs.forEach((gl, i) => worm.nodes.push(node(A.x + Math.sin(i * 0.3) * 0.5, A.y + F * 0.5 + KW * gl.sc)));
    for (let i = 0; i < wm.glyphs.length - 1; i++) worm.rest.push(KW * (wm.glyphs[i + 1].sc - wm.glyphs[i].sc));
    // hairs, rooted on the line, standing out along its normal
    const claims = claimTapewormLetters(cfg.text, cfg.hairs);
    hairs = cfg.hairs.map((h, hi) => {
      if (!h.text) return null;
      const ri = curveIndexAt(h.at), n = normalAt(ri, h.side), R = curvePts[ri], m = measure(h.text, F * cfg.hairScale);
      const nodes = m.glyphs.map(gl => node(R.x + n.x * (F * 0.4 + K * gl.sc), R.y + n.y * (F * 0.4 + K * gl.sc)));
      const rest = []; for (let i = 0; i < m.glyphs.length - 1; i++) rest.push(K * (m.glyphs[i + 1].sc - m.glyphs[i].sc));
      return { kind: 'hair', idx: hi, glyphs: m.glyphs, px: F * cfg.hairScale, nodes, rest, rootIdx: ri, normal: n, rooted: true, claim: claims[hi] || [], g: 0.3 };
    }).filter(Boolean);
  }

  // ── Physics ──
  function link(a, b, rest) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, k = (d - rest) / d;
    const pa = a.pin || a.held, pb = b.pin || b.held;
    if (pa && pb) return;
    if (pa) { b.x -= dx * k; b.y -= dy * k; } else if (pb) { a.x += dx * k; a.y += dy * k; }
    else { a.x += dx * k * 0.5; a.y += dy * k * 0.5; b.x -= dx * k * 0.5; b.y -= dy * k * 0.5; }
  }
  const floorY = () => H - 6 - F * 0.45;
  function integrate(c, gmul) {
    const gr = 0.15 * cfg.gravity * gmul;
    let motion = 0;
    for (const p of c.nodes) {
      if (p.pin) { p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; continue; }
      if (p.held) { p.px = p.x; p.py = p.y; p.x = p.held.x; p.y = p.held.y; continue; }
      let vx = (p.x - p.px) * DAMP, vy = (p.y - p.py) * DAMP; const sp = Math.hypot(vx, vy);
      if (sp > 40) { vx *= 40 / sp; vy *= 40 / sp; }
      p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + gr; motion += sp;
    }
    return motion;
  }
  function bounds(c) {
    const fl = floorY();
    for (const p of c.nodes) {
      if (p.pin || p.held) continue;
      if (p.y > fl) { if (p.y - p.py > impact) impact = p.y - p.py; p.y = fl; p.py = fl; p.px = p.x - (p.x - p.px) * 0.5; }
      if (p.x < 4) { p.x = 4; p.px = 4; } else if (p.x > W - 4) { p.x = W - 4; p.px = W - 4; }
    }
  }
  // letters of fallen pieces keep their volume; the grid is reused (no allocation per tick)
  const grid = new Map(); let gridT = -1;
  function buildGrid() {
    for (const b of grid.values()) b.length = 0;
    if (grid.size > 4000) grid.clear();
    const add = c => { c.nodes.forEach((p, i) => { p.c = c; p.i = i; const k = Math.floor(p.x / F) * 65536 + Math.floor(p.y / F); let b = grid.get(k); if (!b) grid.set(k, b = []); b.push(p); }); };
    for (const s of strands) add(s);
  }
  function collide(c) {
    if (gridT !== tickNo) { gridT = tickNo; buildGrid(); }
    const rr = F * 0.3;
    for (let i = 0; i < c.nodes.length; i++) {
      const p = c.nodes[i], cx = Math.floor(p.x / F), cy = Math.floor(p.y / F);
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const b = grid.get(gx * 65536 + gy); if (!b) continue;
        for (let m = 0; m < b.length; m++) {
          const q = b[m]; if (q === p || (q.c === c && Math.abs(q.i - i) < 2)) continue;
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), mm = rr * 2;
          if (d >= mm || d < 1e-4) continue;
          if (q.c !== c) { const iv = Math.abs(p.x - p.px - q.x + q.px) + Math.abs(p.y - p.py - q.y + q.py); if (iv > impact) impact = iv; q.c.still = 0; }
          const k = (mm - d) / d * 0.5;
          if (!p.held) { p.x -= dx * k; p.y -= dy * k; }
          if (!q.held) { q.x += dx * k; q.y += dy * k; }
        }
      }
    }
  }
  function tick() {
    tickNo++;
    // the line is still until it crumbles
    if (collapsed) for (const p of curve.nodes) if (p.pin && p.dropAt !== undefined && collapseT >= p.dropAt) p.pin = null;
    // tapeworm: hangs from the peak, sags where letters are missing
    if (worm) {
      const A = curve.nodes[worm.anchorIdx];
      worm.nodes[0].pin = { x: A.x, y: A.y + F * 0.45 };
      integrate(worm, 1);
      for (let it = 0; it < ITER; it++) {
        for (let i = 0; i < worm.nodes.length - 1; i++) link(worm.nodes[i], worm.nodes[i + 1], worm.rest[i] * (worm.taken[i] || worm.taken[i + 1] ? 1.3 : 1));
      }
      bounds(worm);
    }
    // hairs: stiff while rooted (they stand out from the line), loose once plucked
    for (const h of hairs) {
      if (!h.rooted) continue;
      const R = curve.nodes[h.rootIdx];
      integrate(h, h.g);
      if (!h.nodes.some(p => p.held)) h.nodes.forEach((p, i) => { // spring back towards standing straight out
        const tx = R.x + h.normal.x * (F * 0.4 + K * h.glyphs[i].sc), ty = R.y + h.normal.y * (F * 0.4 + K * h.glyphs[i].sc);
        p.x += (tx - p.x) * 0.06; p.y += (ty - p.y) * 0.06;
      });
      for (let it = 0; it < ITER; it++) {
        const p0 = h.nodes[0], d0 = Math.hypot(p0.x - R.x, p0.y - R.y) || 0.001, r0 = F * 0.4 + K * h.glyphs[0].sc;
        if (!p0.held) { p0.x = R.x + (p0.x - R.x) / d0 * r0; p0.y = R.y + (p0.y - R.y) / d0 * r0; }
        for (let i = 0; i < h.nodes.length - 1; i++) link(h.nodes[i], h.nodes[i + 1], h.rest[i]);
      }
      // pulled far enough from the line: it comes out
      const held = h.nodes.findIndex(p => p.held);
      if (held >= 0) {
        const p = h.nodes[held], reach = F * 0.4 + K * h.glyphs[held].sc;
        if (Math.hypot(p.x - R.x, p.y - R.y) > reach + F * 1.1) pluck(h);
      }
      if (!h.rooted) continue;
      bounds(h);
    }
    // the line once it has crumbled: pieces, and loose strands
    if (collapsed) {
      integrate(curve, 1);
      for (let it = 0; it < ITER; it++) for (let i = 0; i < curve.nodes.length - 1; i++) if (curve.rest[i] !== null) link(curve.nodes[i], curve.nodes[i + 1], curve.rest[i]);
      bounds(curve);
    }
    for (const s of strands) {
      if (!s.nodes.some(p => p.held) && s.still > TICK) continue; // resting
      const m = integrate(s, 1);
      for (let it = 0; it < ITER; it++) for (let i = 0; i < s.nodes.length - 1; i++) link(s.nodes[i], s.nodes[i + 1], s.rest[i]);
      collide(s); bounds(s);
      s.still = !s.nodes.some(p => p.held) && m < 0.02 * s.nodes.length ? (s.still || 0) + 1 : 0;
    }
  }

  function puff(x, y, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = fr(20, 90) * S; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20 * S, life: fr(0.3, 0.6), max: 0.6, r: fr(0.6, 1.4) * S }); }
  }
  function pluck(h) {
    h.rooted = false; hairs = hairs.filter(x => x !== h);
    const st = { kind: 'piece', glyphs: h.glyphs, px: h.px, nodes: h.nodes, rest: h.rest, still: 0 };
    strands.push(st);
    if (ptr && ptr.chain === h) ptr.chain = st;
    sfx.beep(1250 + Math.random() * 400, 820, 0.04, 'sine', 0.14); sfx.burst(2400, 0.03, 0.2, 0, 2);
    const R = curve.nodes[h.rootIdx]; puff(R.x, R.y, 4);
    for (const i of h.claim) { worm.taken[i] = 1; const p = worm.nodes[i]; if (p) puff(p.x, p.y, 3); } // its letters leave the tapeworm
    plucked++;
    if (!collapsed && plucked >= collapseAfter()) setTimeout(() => { if (alive && !collapsed) collapse(); }, 380);
  }
  const collapseAfter = () => cfg.collapseAfter ?? Math.max(1, Math.ceil(cfg.hairs.filter(h => h.text).length * 0.6));
  function collapse() {
    const peak = worm ? worm.anchorIdx : anchorIndex();
    collapsed = true; collapseT = 0; shake = 0.45;
    sfx.burst(180, 0.5, 0.35, 0, 0.7); sfx.beep(120, 50, 0.6, 'sine', 0.2);
    // the tapeworm lets go and breaks at every hole
    if (worm) {
      let run = [];
      const flush = () => {
        if (run.length) {
          const nodes = run.map(i => worm.nodes[i]), rest = []; for (let k = 0; k < run.length - 1; k++) rest.push(worm.rest[run[k]]);
          strands.push({ kind: 'piece', glyphs: run.map(i => worm.glyphs[i]), px: F, nodes, rest, still: 0 });
        }
        run = [];
      };
      worm.glyphs.forEach((gl, i) => { if (worm.taken[i]) flush(); else run.push(i); });
      flush();
      strands.forEach(s => s.nodes.forEach(p => { p.pin = null; if (p.held && ptr?.node !== p) p.held = null; }));
      worm = null;
    }
    // the line crumbles from the peak outwards, in short pieces
    let segLeft = 0;
    curve.nodes.forEach((p, i) => {
      p.dropAt = 0.35 + Math.abs(i - peak) * 7 / 650 + Math.random() * 0.08;
      if (i < curve.nodes.length - 1 && --segLeft <= 0) { curve.rest[i] = null; segLeft = 5 + Math.floor(Math.random() * 12); } // break into pieces
    });
    // hairs still rooted fall with their bit of line
    for (const h of hairs) { const st = { kind: 'piece', glyphs: h.glyphs, px: h.px, nodes: h.nodes, rest: h.rest, still: 0, delay: curve.nodes[h.rootIdx].dropAt }; h.nodes.forEach(p => { p.pin = { x: p.x, y: p.y }; }); strands.push(st); }
    hairs = [];
    fire(cfg.onCollapse);
  }
  function fire(actions) {
    const list = Array.isArray(actions) ? actions : actions?.type ? [actions] : [];
    for (const a of list) { try { hooks.runAction?.(a, { x: W / 2, y: H / 2 }); } catch (e) { console.warn('tapeworm action failed', e); } }
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function nearest(x, y) {
    let best = null, bd = F * 0.9;
    const scan = (c, grabbable) => { if (!grabbable) return; c.nodes.forEach((p, i) => { if (c.kind === 'worm' && worm.taken[i]) return; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { chain: c, node: p }; } }); };
    hairs.forEach(h => scan(h, true)); strands.forEach(s => scan(s, true)); if (worm) scan(worm, true);
    return best;
  }
  cv.addEventListener('pointerdown', e => {
    if (!alive || ptr) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    const t = local(e);
    if (editTool !== 'off') { editDown(e, t); return; }
    const hit = nearest(t.x, t.y);
    if (!hit) return;
    ptr = { id: e.pointerId, chain: hit.chain, node: hit.node };
    hit.node.held = { x: t.x, y: t.y };
    hit.chain.still = 0;
    sfx.burst(900, 0.03, 0.12);
  });
  cv.addEventListener('pointermove', e => {
    const t = local(e);
    if (editTool !== 'off') { editMove(e, t); return; }
    if (!ptr) { const c = nearest(t.x, t.y) ? 'grab' : ''; if (cv.style.cursor !== c) cv.style.cursor = c; return; }
    if (e.pointerId !== ptr.id) return;
    ptr.node.held = { x: t.x, y: t.y };
  });
  const release = e => {
    if (editTool !== 'off') { editUp(e); return; }
    if (!ptr || (e && e.pointerId !== ptr.id)) return;
    ptr.node.held = null; ptr.chain.still = 0; ptr = null; cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('contextmenu', e => e.preventDefault());

  // ── Editor tools: 'curve' drags the line's points (click the line to add one, double-click a point to remove it),
  //    'hairs' slides hairs along the line, 'anchor' sets where the tapeworm hangs ──
  const ctrlPts = () => cfg.curve.map(toPx);
  function projectOnCurve(x, y) { let bi = 0, bd = Infinity; curvePts.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; bi = i; } }); return { i: bi, t: bi / Math.max(1, curvePts.length - 1), d: bd }; }
  let lastDownAt = 0, lastDownIdx = -1;
  function editDown(e, t) {
    if (editTool === 'curve') {
      const pts = ctrlPts(); let pi = -1, bd = 12 * S;
      pts.forEach((p, i) => { const d = Math.hypot(p.x - t.x, p.y - t.y); if (d < bd) { bd = d; pi = i; } });
      const now = performance.now();
      if (pi >= 0 && pi === lastDownIdx && now - lastDownAt < 350 && cfg.curve.length > 2) { cfg.curve.splice(pi, 1); rebuildAndCommit({ curve: cfg.curve }); lastDownIdx = -1; return; }
      lastDownAt = now; lastDownIdx = pi;
      if (pi < 0) { // on the line: add a point there
        const pr = projectOnCurve(t.x, t.y); if (pr.d > 14 * S) return;
        const seg = Math.min(cfg.curve.length - 2, Math.floor(pr.t * (cfg.curve.length - 1)));
        cfg.curve.splice(seg + 1, 0, fromPx(t.x, t.y)); pi = seg + 1; rebuild();
      }
      editDrag = { id: e.pointerId, kind: 'curve', pi };
    } else if (editTool === 'hairs') {
      let hi = -1, bd = F;
      hairs.forEach(h => h.nodes.forEach(p => { const d = Math.hypot(p.x - t.x, p.y - t.y); if (d < bd) { bd = d; hi = h.idx; } }));
      editSel = hi; hooks.onEditSelect?.(hi);
      if (hi >= 0) editDrag = { id: e.pointerId, kind: 'hair', hi };
    } else if (editTool === 'anchor') {
      const pr = projectOnCurve(t.x, t.y); if (pr.d > 20 * S) return;
      cfg.anchor = +pr.t.toFixed(3); rebuildAndCommit({ anchor: cfg.anchor });
    }
  }
  function editMove(e, t) {
    if (!editDrag || e.pointerId !== editDrag.id) return;
    if (editDrag.kind === 'curve') { cfg.curve[editDrag.pi] = fromPx(t.x, t.y); rebuild(); }
    else { const pr = projectOnCurve(t.x, t.y); const h = cfg.hairs[editDrag.hi]; if (h) { h.at = +pr.t.toFixed(3); rebuild(); } }
  }
  function editUp(e) {
    if (!editDrag || (e && e.pointerId !== editDrag.id)) return;
    const d = editDrag; editDrag = null;
    if (d.kind === 'curve') hooks.onEdit?.({ curve: cfg.curve.map(p => p.slice()) });
    else hooks.onEdit?.({ hairAt: { idx: d.hi, at: cfg.hairs[d.hi]?.at } });
  }
  function rebuild() { build(); }
  function rebuildAndCommit(change) { build(); hooks.onEdit?.(change); }

  // ── Drawing ──
  function drawGlyphs(c, px, alphaOf) {
    const n = c.nodes.length;
    g.font = font(px); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK_S;
    for (let i = 0; i < n; i++) {
      const gl = c.glyphs[i]; if (!gl || gl.ch === ' ') continue;
      const a0 = c.nodes[Math.max(0, i - 1)], a1 = c.nodes[Math.min(n - 1, i + 1)], p = c.nodes[i];
      const ang = n > 1 ? Math.atan2(a1.y - a0.y, a1.x - a0.x) : 0;
      const al = alphaOf ? alphaOf(i) : 1; if (al <= 0.01) continue;
      g.globalAlpha = al;
      g.setTransform(DPR * Math.cos(ang), DPR * Math.sin(ang), -DPR * Math.sin(ang), DPR * Math.cos(ang), DPR * (p.x + shx), DPR * (p.y + shy));
      g.fillText(gl.ch, 0, 0);
    }
    g.globalAlpha = 1; g.setTransform(DPR, 0, 0, DPR, DPR * shx, DPR * shy);
  }
  let shx = 0, shy = 0;
  function draw(now, dt) {
    shake = Math.max(0, shake - dt);
    shx = shake > 0 ? Math.sin(now * 0.09) * shake * 8 * S : 0; shy = shake > 0 ? Math.cos(now * 0.11) * shake * 6 * S : 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(DPR, 0, 0, DPR, DPR * shx, DPR * shy);
    // the line
    g.strokeStyle = INK_S; g.lineWidth = 1.8; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    curve.nodes.forEach((p, i) => { if (i === 0 || curve.rest[i - 1] === null) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
    g.stroke();
    // tapeworm (missing letters fade out)
    if (worm) {
      worm.taken.forEach((t, i) => { if (t && worm.fade[i] < 1) worm.fade[i] = Math.min(1, worm.fade[i] + dt / 0.4); });
      drawGlyphs(worm, F, i => 1 - worm.fade[i]);
    }
    for (const h of hairs) drawGlyphs(h, h.px);
    for (const s of strands) drawGlyphs(s, s.px);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += 260 * S * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      g.globalAlpha = clamp(p.life / p.max * 1.5); g.fillStyle = INK_S; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); g.globalAlpha = 1;
    }
    if (editTool !== 'off') drawEdit();
  }
  function drawEdit() {
    g.lineWidth = 1;
    if (editTool === 'curve') ctrlPts().forEach(p => { g.fillStyle = '#fff'; g.strokeStyle = '#1f6f52'; g.beginPath(); g.arc(p.x, p.y, 5 * S, 0, 7); g.fill(); g.stroke(); });
    if (editTool === 'hairs') hairs.forEach(h => { const R = curvePts[h.rootIdx]; g.fillStyle = h.idx === editSel ? '#1f6f52' : '#4a4a4a'; g.beginPath(); g.arc(R.x, R.y, 4 * S, 0, 7); g.fill(); });
    if (worm) { const A = curvePts[worm.anchorIdx]; g.strokeStyle = '#1f6f52'; g.lineWidth = 1.5; g.beginPath(); g.arc(A.x, A.y, 8 * S, 0, 7); g.stroke(); }
  }

  // ── Loop ──
  function resize() {
    const want = cfg.height > 0 ? cfg.height : Math.max(420, window.innerHeight);
    if (Math.abs(host.clientHeight - want) > 1) host.style.height = `${want}px`;
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    if (nw === W && nh === H && curve) return true;
    W = nw; H = nh; DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    S = clamp(Math.min(W, H) / 500, 0.8, 1.4);
    F = cfg.fontSize * clamp(Math.min(W, H) / 700, 0.72, 1.15);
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
    if (editTool !== 'off' && hooks.isEditor && !hooks.isEditor()) { editTool = 'off'; editDrag = null; hooks.onEditToolOff?.(); }
    if (editTool === 'off') {
      if (collapsed) collapseT += dt;
      // pieces that were waiting for their bit of line to drop
      for (const s of strands) if (s.delay !== undefined && collapseT >= s.delay) { s.nodes.forEach(p => { p.pin = null; }); s.delay = undefined; }
      acc += dt * TICK; let n = 0;
      while (acc >= 1 && n < 10) { acc -= 1; n++; tick(); }
      if (acc > 3) acc = 0;
      if (impact > 2.2 && now - lastTap > 70) { lastTap = now; sfx.tap?.(Math.min(0.08, 0.012 + (impact - 2.2) * 0.009)); }
      impact = 0;
    }
    sfx.syncMute?.();
    draw(now, dt);
  }

  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(entries => {
      for (const en of entries) visible = en.isIntersecting;
      if (visible && !raf && alive) { last = performance.now(); raf = requestAnimationFrame(frame); }
    });
    io.observe(host);
  }
  raf = requestAnimationFrame(frame);
  function destroy() { if (!alive) return; alive = false; if (raf) cancelAnimationFrame(raf); io?.disconnect(); sfx.close(); cv.remove(); }

  return {
    destroy,
    restart: () => build(),
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) frame(performance.now()); },
    setEditTool(tool) { editTool = ['curve', 'hairs', 'anchor'].includes(tool) ? tool : 'off'; editDrag = null; if (ptr) { ptr.node.held = null; ptr = null; } build(); },
    get editTool() { return editTool; },
    select(i) { editSel = i; },
    debug: () => ({ W, H, F, plucked, collapsed, collapseAfter: collapseAfter(), hairs: hairs.map(h => ({ text: h.glyphs.map(q => q.ch).join(''), root: curvePts[h.rootIdx], tip: h.nodes[h.nodes.length - 1], claim: h.claim })), worm: worm && { taken: worm.taken.reduce((a, b) => a + b, 0), n: worm.glyphs.length, top: worm.nodes[0], bottom: worm.nodes[worm.nodes.length - 1] }, strands: strands.length, curveN: curvePts.length })
  };
}
