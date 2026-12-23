// Zipper (from the user's sketch): two lines of poetry of the same length printed over each other down
// the page, so neither can be read. That is a zip, closed. Pull its slider up and the lines part
// behind it, left and right, and can be read; the opening shows a second text, underneath. With the
// slider at the top the two lines come loose: pull them off, letter by letter.
//
// The left line runs bottom to top and the right one top to bottom, so that open they read like a
// roof (/ then \). Letters are nodes: stuck ones follow the zip's shape on soft springs, loose ones
// have PeelType's letter physics. Everything scales as one picture (U = 1 at a 900-px drawing).
//
// Config: pieceConfig.zipper (schema: normalizeZipperConfig).
import { makeSfx } from './ingrown.js';
import { measureGlyphs, restsFor, makeString, stepString, drawString, arcBetween, keepApart } from './letter-string.js';
import { createGlyphAtlas } from './glyph-atlas.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };
const pick = (raw, key, lang) => (lang === 'en' && String(raw?.[key + 'En'] ?? '').trim() !== '' ? raw[key + 'En'] : raw?.[key]);
const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const TICK = 120, DAMP = 0.97;

// measured from the sketch, in px of a 900-px-tall drawing
const TOP = 130;                                                                 // where the line starts
const SPINE = [[0, 0], [0.21, -1.5], [0.37, 1], [0.48, 9], [0.66, 9.5], [0.82, 6], [1, 1]]; // how the closed line wavers: how far down (0…1), px aside
const SLIDER = [[-22, -29], [16, -31], [12, -7], [20, 26], [-13, 31], [-12, 2]];  // the slider's outline, around its middle
const SLIDER_W = 20, SLIDER_H = 31;                                              // half its width, half its height

export function normalizeZipperConfig(raw = {}, lang = 'es') {
  return {
    left: clean(pick(raw, 'left', lang)), right: clean(pick(raw, 'right', lang)), under: clean(pick(raw, 'under', lang)),
    fontSize: clamp(num(raw.fontSize, 15), 6, 48),
    fontFamily: String(raw.fontFamily ?? ''),
    bold: raw.bold === undefined ? null : Boolean(raw.bold), // null: as the page's text
    lineWidth: clamp(num(raw.lineWidth, 2.2), 0.5, 12),
    angle: clamp(num(raw.angle, 32), 5, 70),              // degrees each line opens to its side, at the slider (it bends back towards the ends)
    stiff: clamp(num(raw.stiff, 0.3), 0.02, 1),           // how fast the slider follows the hand
    peelAt: clamp(num(raw.peelAt, 0.5), 0.05, 8),         // letters of pull before the next letter comes off
    parallax: clamp(num(raw.parallax, 10), 0, 60),
    gravity: clamp(num(raw.gravity, 1), 0, 3),
    on: raw.on && typeof raw.on === 'object' ? raw.on : {},
    sound: raw.sound === undefined ? true : Boolean(raw.sound)
  };
}

export function createZipperGame(host, rawConfig, hooks = {}) {
  const cfg = normalizeZipperConfig(rawConfig || {}, hooks.lang === 'en' ? 'en' : 'es');
  const fontFamily = cfg.fontFamily || hooks.fontFamily || "'EB Garamond', Georgia, serif", BOLD = cfg.bold ?? Boolean(hooks.bold);
  let INK = hooks.ink || '#4a4a4a';
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  const g = cv.getContext('2d'), atlas = createGlyphAtlas();
  const font = px => `${BOLD ? 'bold ' : ''}${Math.max(4, px).toFixed(1)}px ${fontFamily}`;

  let built = false, W = 1, H = 1, VH = 1, DPR = 1, U = 1, F = 13, alive = true, visible = true, raf = 0, last = performance.now(), acc = 0, sleepTicks = 0;
  let L = 1;                      // length of the zip
  let z = 0, zWant = 0;           // where the slider is: how much of the zip, from the top, is still closed
  let open = false, off = 0;      // the slider reached the top: the lines can be pulled off; how many are off
  let sides = [], under = null, ptr = null, clicks = 0;
  const top = () => (VH - 900 * U) * 0.4 + TOP * U;

  // ── Shape ──
  function spine(s) { // the closed line, s px from the top
    const t = clamp(s / L); let i = 1; while (i < SPINE.length - 1 && SPINE[i][0] < t) i++;
    const a = SPINE[i - 1], b = SPINE[i];
    return { x: W / 2 + lerp(a[1], b[1], smooth((t - a[0]) / (b[0] - a[0]))) * U, y: top() + s };
  }
  // the open part, d px behind the slider: it steps round the slider, then leaves at an angle that bends back
  let leg = [];
  function makeLeg() {
    const N = 200, room = W / 2 - SLIDER_W * U - F * 1.8;
    for (let A = cfg.angle * Math.PI / 180; ; A *= 0.96) { // on a narrow screen it opens as far as it fits
      leg = [{ x: 0, y: 0 }];
      for (let i = 1; i <= N; i++) { const a = lerp(A, A * 0.55, i / N), p = leg[i - 1]; leg.push({ x: p.x + Math.sin(a) * L / N, y: p.y + Math.cos(a) * L / N }); }
      if (leg[N].x <= room || A < 0.08) return;
    }
  }
  function legAt(d, zz = 0) { // at the top, wide open, even the first letters stand beside the slider
    const f = clamp(d / L) * 200, i = Math.min(199, Math.floor(f)), a = leg[i], b = leg[i + 1];
    return { x: lerp(a.x, b.x, f - i) + (SLIDER_W * U + F * 0.8) * Math.max(smooth(d / (F * 2.5)), smooth(1 - zz / (F * 3))), y: lerp(a.y, b.y, f - i) };
  }
  const shut = s => z > 0 && s <= z; // is the zip still closed s px from the top?
  function place(s, dir) {
    if (shut(s)) return spine(s);
    const o = spine(z), p = legAt(s - z, z);
    return { x: o.x + dir * p.x, y: o.y + p.y };
  }
  const slider = () => { const p = spine(z); return { x: p.x, y: p.y + F * 0.8 + SLIDER_H * U }; };
  const inSlider = p => { const s = slider(); return Math.abs(p.x - s.x) < SLIDER_W * U + F * 0.3 && Math.abs(p.y - s.y) < SLIDER_H * U + F * 0.5; };

  // ── Build ──
  function build(keep = null) { // keep: { z, open, loose } after a resize
    ptr = null; cv.style.cursor = '';
    U = Math.min(VH, W * 1.6) / 900;
    F = cfg.fontSize * Math.max(0.6, 1.15 * U);
    const len = px => Math.max(...[cfg.left, cfg.right].map(t => restsFor(measureGlyphs(g, t || ' ', font(px)).glyphs).reduce((a, b) => a + b, 0)));
    const room = 640 * U; L = len(F); if (L > room) { F *= room / L; L = len(F); } // a longer text gets smaller letters
    L = Math.max(L, F);
    makeLeg();
    z = zWant = keep ? keep.z * L : L; open = Boolean(keep?.open); off = 0; clicks = 0;
    sides = [cfg.left, cfg.right].map((text, k) => {
      const dir = k ? 1 : -1, glyphs = measureGlyphs(g, text || ' ', font(F)).glyphs; if (!k) glyphs.reverse(); // the left line reads upwards
      let rest = restsFor(glyphs); const own = rest.reduce((a, b) => a + b, 0) || 1; rest = rest.map(r => r * L / own); // both exactly as long
      const s = makeString(glyphs, rest, { x: 0, y: 0 }, { x: 0, y: L });
      s.dir = dir;
      s.nodes.forEach((p, i) => {
        const was = keep?.loose[k]?.[i], at = was || place(s.arc[i], dir);
        p.x = p.px = at.x; p.y = p.py = at.y; p.stuck = !was; p.vx = p.vy = 0; if (p.stuck) p.pin = { x: at.x, y: at.y };
      });
      s.off = s.nodes.every(p => !p.stuck); if (s.off) off++;
      return s;
    });
    layUnder();
  }
  // the text underneath, set to the shape of the open zip: short lines at the top, longer ones below
  function layUnder() {
    under = []; if (!cfg.under) return;
    const words = cfg.under.split(' '), o = spine(0), bottom = legAt(L).y - F * 0.4, from = F * 0.8 + SLIDER_H * 2 * U + F * 1.4;
    const half = y => { let d = 0; while (d < L && legAt(d).y < y) d += L / 200; return legAt(d).x - F * 1.5; };
    for (let px = F; ; px *= 0.94) {
      const f = font(px), wide = t => { g.font = f; return g.measureText(t).width; }, rows = []; let w = 0;
      for (let y = from; y <= bottom && w < words.length; y += px * 1.75) {
        const room = 2 * Math.min(half(y - px / 2), half(y + px / 2)); let t = '';
        while (w < words.length && wide(t ? t + ' ' + words[w] : words[w]) <= room) t = t ? t + ' ' + words[w++] : words[w++];
        if (t) rows.push({ t, y: o.y + y });
      }
      if (w < words.length && px > F * 0.5) continue;
      for (const r of rows) { const m = measureGlyphs(g, r.t, f); let x = o.x - m.L / 2; for (const gl of m.glyphs) { if (gl.ch !== ' ') under.push({ ch: gl.ch, x: x + gl.w / 2, y: r.y }); x += gl.w; } }
      under.font = f; under.px = px; under.missing = words.length - w;
      return;
    }
  }

  // ── Tick ──
  function emit(moment, p) {
    for (const a of [].concat(cfg.on?.[moment] || []).filter(a => a && a.type)) { try { hooks.runAction?.(a, p || { x: W / 2, y: H / 2 }); } catch (e) { console.warn('action failed', moment, e); } }
  }
  function moveSlider() {
    if (zWant === z) return;
    const was = Math.round(z / F * 1.6);
    z += clamp((zWant - z) * cfg.stiff, -16 * U, 16 * U); if (Math.abs(zWant - z) < 0.1) z = zWant;
    if (Math.round(z / F * 1.6) !== was) sfx.burst(clicks++ % 2 ? 3100 : 2500, 0.014, 0.12, 0, 3); // a tooth
    if (!open && z <= 0) { open = true; sfx.burst(900, 0.05, 0.3, 0, 1.5); sfx.burst(2600, 0.03, 0.2, 0, 2); emit('open', slider()); }
    else if (open && z > F) open = false; // zipped up again
  }
  function unstick(s, i) {
    const p = s.nodes[i]; p.stuck = false; p.pin = null;
    sfx.burst(2600 + Math.random() * 900, 0.02, 0.1, 0, 2); // a dry tick
    if (!s.off && s.nodes.every(q => !q.stuck)) { s.off = true; off++; sfx.burst(1500, 0.06, 0.13, 0, 1.2); emit('peel', p); if (off === 2) emit('bare', p); }
  }
  function pull() {
    const { s, i, at, from } = ptr, p = s.nodes[i], lim = cfg.peelAt * F;
    if (p.stuck) { if (Math.hypot(at.x - from.x, at.y - from.y) <= lim) return; unstick(s, i); }
    p.held = at;
    for (const dir of [-1, 1]) { // the next stuck letter each way comes off once the loose ones can't reach the hand
      let j = i + dir; while (s.nodes[j] && !s.nodes[j].stuck) j += dir;
      const q = s.nodes[j]; if (q && Math.hypot(at.x - q.x, at.y - q.y) - arcBetween(s, i, j) > lim) unstick(s, j);
    }
  }
  function tick() {
    moveSlider();
    if (ptr?.s) pull();
    for (const s of sides) {
      s.nodes.forEach((p, i) => {
        if (!p.stuck) return;
        const t = place(s.arc[i], s.dir);
        if (ptr?.s === s && ptr.i === i) { t.x += (ptr.at.x - ptr.from.x) * 0.4; t.y += (ptr.at.y - ptr.from.y) * 0.4; } // gives a little
        if (shut(s.arc[i])) { p.vx = p.vy = 0; p.pin = t; return; }
        p.vx = (p.vx + (t.x - p.x) * 0.045) * 0.8; p.vy = (p.vy + (t.y - p.y) * 0.045) * 0.8;
        p.pin = { x: p.x + p.vx, y: p.y + p.vy };
      });
      const loose = s.nodes.some(p => !p.stuck);
      if (!loose) { for (const p of s.nodes) { p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; } continue; }
      stepString(s, { gravity: 0.15 * cfg.gravity * U, damp: DAMP, iters: 30 });
      keepApart(s, F * 0.6);
      const floor = H - F * 0.7, edge = F * 0.5;
      for (const p of s.nodes) {
        if (p.pin || p.held) continue;
        if (p.y > floor) { p.y = p.py = floor; p.px = lerp(p.px, p.x, 0.3); }
        if (p.x < edge) p.x = p.px = edge; else if (p.x > W - edge) p.x = p.px = W - edge;
      }
    }
  }

  // ── Draw ── (parallax: the text underneath is further away, so it moves less)
  let parX = 0, parY = 0, parTX = 0, parTY = 0;
  const onParMove = e => { if (e.pointerType !== 'mouse') return; const a = cfg.parallax * U; parTX = -(e.clientX / Math.max(1, innerWidth) - 0.5) * 2 * a; parTY = -(e.clientY / Math.max(1, innerHeight) - 0.5) * 1.2 * a; };
  if (cfg.parallax) window.addEventListener('pointermove', onParMove, { passive: true });
  function draw() {
    parX += (parTX - parX) * 0.06; parY += (parTY - parY) * 0.06;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (z < L && under.length) {
      // seen only through the opening: between the two lines, wherever they are now
      const edge = s => s.nodes.map((p, i) => { if (shut(s.arc[i])) return null; const q = p.stuck ? p : place(s.arc[i], s.dir); return { x: q.x - s.dir * F * 0.8, y: q.y }; }).filter(Boolean), a = edge(sides[0]), b = edge(sides[1]), o = spine(z);
      g.save(); g.beginPath(); g.moveTo(o.x + parX, o.y + parY);
      for (const p of a) g.lineTo(p.x + parX, p.y + parY);
      for (const p of b.reverse()) g.lineTo(p.x + parX, p.y + parY);
      g.closePath(); g.clip();
      for (const q of under) {
        const x = q.x + parX * 0.3, y = q.y + parY * 0.3; if (inSlider({ x: x - parX, y: y - parY })) continue;
        g.setTransform(DPR, 0, 0, DPR, DPR * x, DPR * y); atlas.draw(g, q.ch, under.font, INK, DPR, false);
      }
      g.restore(); g.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    const f = font(F), sh = { x: parX, y: parY };
    for (const s of sides) drawString(g, s, { font: f, color: INK, dpr: DPR, shift: () => sh, skip: (i, p) => p.stuck && !shut(s.arc[i]) && inSlider(p),
      glyph: (gl, sn) => { if (s.dir < 0) g.rotate(Math.PI); atlas.draw(g, gl.ch, f, INK, DPR, Math.abs(sn) > 0.02); } });
    const c = slider();
    g.strokeStyle = INK; g.lineWidth = cfg.lineWidth * U; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); SLIDER.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](c.x + x * U + parX, c.y + y * U + parY)); g.closePath(); g.stroke();
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left - parX, y: e.clientY - r.top - parY }; };
  const touched = () => sides.some(s => s.nodes.some(p => !p.stuck));
  function hit(t) {
    const c = slider();
    let best = null, bd = Math.max(F * 1.1, 16);
    if (open) for (const s of sides) s.nodes.forEach((p, i) => { if (s.glyphs[i].ch === ' ') return; const d = Math.hypot(p.x - t.x, p.y - t.y); if (d < bd) { bd = d; best = { s, i }; } });
    const pad = Math.max(8 * U, 24 - SLIDER_W * U), over = Math.abs(t.x - c.x) < SLIDER_W * U + pad && Math.abs(t.y - c.y) < SLIDER_H * U + pad;
    const inside = Math.abs(t.x - c.x) < SLIDER_W * U && Math.abs(t.y - c.y) < SLIDER_H * U;
    return over && !touched() && (inside || !best) ? { zip: true } : best; // once a line is coming off, the slider stays at the top
  }
  cv.addEventListener('pointerdown', e => {
    if (!alive || ptr) return;
    const t = local(e), h = hit(t); if (!h) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    ptr = { id: e.pointerId, ...h, from: t, at: t, grab: t.y - z }; cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', e => {
    const t = local(e);
    if (!ptr) { const c = hit(t) ? 'grab' : ''; if (cv.style.cursor !== c) cv.style.cursor = c; return; }
    if (e.pointerId !== ptr.id) return;
    ptr.at = t; if (ptr.zip) zWant = clamp(t.y - ptr.grab, 0, L);
  });
  const release = e => {
    if (!ptr || e.pointerId !== ptr.id) return;
    if (ptr.s) ptr.s.nodes[ptr.i].held = null; else if (zWant < F * 1.5) zWant = 0; // nearly there: it goes the rest of the way
    ptr = null; cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('contextmenu', e => e.preventDefault());

  function resize() {
    const vh = Math.max(420, window.innerHeight);
    if (Math.abs(host.clientHeight - vh) > 1) host.style.height = `${vh}px`;
    const nw = host.clientWidth, nh = host.clientHeight;
    if (nw < 2 || nh < 2) return false;
    if (nw === W && nh === H && built) return true;
    // what is open or pulled off stays so
    const keep = built ? { z: z / L, open, loose: sides.map(s => s.nodes.map(p => (p.stuck ? null : { x: p.x * nw / W, y: p.y * nh / H }))) } : null;
    W = nw; H = nh; VH = Math.min(vh, H); DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    build(keep); built = true;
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
  const refit = () => { if (alive && built) build({ z: z / L, open, loose: sides.map(s => s.nodes.map(p => (p.stuck ? null : { x: p.x, y: p.y }))) }); }; // a web font arrived: measure again
  document.fonts?.addEventListener?.('loadingdone', refit);
  function destroy() { if (!alive) return; alive = false; if (raf) cancelAnimationFrame(raf); io?.disconnect(); window.removeEventListener('pointermove', onParMove); document.fonts?.removeEventListener?.('loadingdone', refit); sfx.close(); cv.remove(); }
  raf = requestAnimationFrame(frame);

  return {
    destroy,
    restart: () => { built = false; resize(); hooks.onRestart?.(); },
    setInk(ink) { INK = ink; },
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) frame(performance.now()); },
    debug: () => ({
      W, H, F, U, L, z, open, off, slider: built ? slider() : null, par: { x: parX, y: parY },
      under: { n: under?.length || 0, px: under?.px, missing: under?.missing },
      sides: sides.map(s => ({ left: s.nodes.filter(p => p.stuck).length, at: s.nodes.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })) }))
    })
  };
}
