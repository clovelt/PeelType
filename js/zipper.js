// Zipper (from the user's sketch): two lines of poetry of the same length printed over each other down
// the page, so neither can be read. That is a zip, closed. Pull its slider up and the lines part
// behind it, left and right, and can be read; the opening shows a second text, underneath. With the
// slider at the top the two lines come loose: pull them off, letter by letter. The slider can be
// thrown up or down, and swings a little.
//
// The left line runs bottom to top and the right one top to bottom, so that open they read like a
// roof (/ then \). Letters are nodes: stuck ones follow the zip's shape on soft springs, loose ones
// have PeelType's letter physics. Everything scales as one picture (U = 1 at a 900-px drawing).
//
// Config: pieceConfig.zipper (schema: normalizeZipperConfig).
import { makeSfx } from './ingrown.js';
import { measureGlyphs, restsFor, makeString, stepString, drawString, arcBetween, keepApart } from './letter-string.js';
import { createGlyphAtlas, createFrameGate } from './glyph-atlas.js';
import { createLetterWorld } from './letter-world.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };
const pick = (raw, key, lang) => (lang === 'en' && String(raw?.[key + 'En'] ?? '').trim() !== '' ? raw[key + 'En'] : raw?.[key]);
const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const TICK = 120, DAMP = 0.97, ITERS = 30;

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
    glide: clamp(num(raw.glide, 0.9), 0, 1),              // how far the slider runs on when it is thrown
    swing: clamp(num(raw.swing, 22), 0, 60),              // degrees: how far the slider can tilt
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
  const onWorld = hooks.letters === 'new'; // the two lines' letters in the shared letter world (?letters=old in the link: this file's own older loop)
  const sfx = makeSfx(cfg.sound, () => (hooks.isMuted ? hooks.isMuted() : false));
  const cv = document.createElement('canvas');
  cv.className = 'ingrown-canvas';
  host.appendChild(cv);
  let g = cv.getContext('2d');
  const screen = g, gate = createFrameGate(screen), paint = to => { g = to; try { draw(); } finally { g = screen; } }, atlas = createGlyphAtlas(); // a frame like the last one is not drawn (glyph-atlas.js)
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
  // the slider hangs from its top edge: `pivot`; its middle is `slider`, tilted by `ang`
  const pivot = () => { const p = spine(z); return { x: p.x, y: p.y + F * 0.8 }; };
  const slider = () => { const p = pivot(), h = SLIDER_H * U; return { x: p.x - Math.sin(ang) * h, y: p.y + Math.cos(ang) * h }; };
  const onSlider = q => { const s = slider(), c = Math.cos(ang), n = Math.sin(ang), dx = q.x - s.x, dy = q.y - s.y; return { x: Math.abs(dx * c + dy * n), y: Math.abs(-dx * n + dy * c) }; }; // how far from its middle, along its own sides
  const inSlider = p => { const q = onSlider(p); return q.x < SLIDER_W * U + F * 0.3 && q.y < SLIDER_H * U + F * 0.5; };

  // A line as particles and links of the letter world, set to do what the loop of letter-string.js does: one step
  // a tick, the links solved ITERS times in order, letters 0.6 F apart, met in order, no friction between them,
  // and two almost in the same place (1e-6 px², as keepApart) left alone.
  // The particles stand in for the string's nodes (x, y, px, py, pin, held). Each line has its own world, as
  // the two never touch, and one that is all still on the zip is not stepped.
  function worldString(line) {
    const world = createLetterWorld({ gravity: 0.15 * cfg.gravity * U, damping: DAMP, substeps: 1, iterations: ITERS, maxSpeed: 40, sleep: false, inOrder: true, samePlace: 1e-6 });
    line.nodes = line.nodes.map((p, i) => world.add(p.x, p.y, { r: F * 0.6 / 2, friction: 0, cat: 2, mask: 2, owner: line, idx: i }));
    line.rest.forEach((rest, i) => world.link(line.nodes[i], line.nodes[i + 1], { rest }));
    line.world = world;
  }

  // ── Build ──
  function build(keep = null) { // keep: { z, open, loose } after a resize
    ptr = null; cv.style.cursor = '';
    U = Math.min(VH, W * 1.6) / 900;
    F = cfg.fontSize * Math.max(0.6, 1.15 * U);
    const len = px => Math.max(...[cfg.left, cfg.right].map(t => restsFor(measureGlyphs(g, t || ' ', font(px)).glyphs).reduce((a, b) => a + b, 0)));
    const room = 640 * U; L = len(F); if (L > room) { F *= room / L; L = len(F); } // a longer text gets smaller letters
    L = Math.max(L, F);
    makeLeg();
    z = zWant = keep ? keep.z * L : L; open = Boolean(keep?.open); off = 0; clicks = 0; vz = ang = va = 0;
    sides = [cfg.left, cfg.right].map((text, k) => {
      const dir = k ? 1 : -1, glyphs = measureGlyphs(g, text || ' ', font(F)).glyphs; if (!k) glyphs.reverse(); // the left line reads upwards
      let rest = restsFor(glyphs); const own = rest.reduce((a, b) => a + b, 0) || 1; rest = rest.map(r => r * L / own); // both exactly as long
      const s = makeString(glyphs, rest, { x: 0, y: 0 }, { x: 0, y: L });
      s.dir = dir;
      if (onWorld) worldString(s);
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
  // The slider has weight: it follows the hand, keeps going when it is thrown (the teeth slow it down, its
  // own weight a little too), knocks against the ends, and swings from the line like a pendulum.
  let vz = 0, ang = 0, va = 0, ticksAgo = 0;
  function moveSlider() {
    const zip = ptr?.zip, was = z, wasV = vz;
    if (zip) vz = clamp((zWant - z) * cfg.stiff, -26 * U, 26 * U);
    else if (vz || (z > 0 && z < F * 1.5)) {
      vz = vz * lerp(0.9, 0.992, cfg.glide) + 0.02 * U;
      if (z < F * 1.5 && (open || vz < 3 * U)) vz -= 0.3 * U;  // nearly at the top it goes the rest of the way
      const drag = 0.045 * U; vz = Math.abs(vz) <= drag ? 0 : vz - Math.sign(vz) * drag;
    }
    z += vz;
    if (z < 0 || z > L) {
      z = clamp(z, 0, L); const hit = Math.abs(vz) / U;
      if (hit > 0.6) { zipSound.stop(clamp(hit / 14)); va += (Math.random() < 0.5 ? -1 : 1) * hit * 0.004 * cfg.swing / 14; }
      vz = !zip && hit > 1.5 ? -vz * 0.28 : 0;
    }
    // swing: pulled sideways it leans with the hand; let go, it hangs, and every jerk of the slider rocks it
    const most = cfg.swing * Math.PI / 180;
    if (zip) { va += (clamp(-Math.atan((ptr.at.x - ptr.from.x) / (70 * U)), -most, most) - ang) * 0.05; va *= 0.8; }
    else { va -= (0.011 + clamp((wasV - vz) / U * 0.004, -0.008, 0.02)) * Math.sin(ang); va *= 0.975; }
    if (most) va += (Math.random() - 0.5) * Math.min(12, Math.abs(vz) / U) * 0.0011; // the teeth shake it
    ang += va; if (Math.abs(ang) > most) { ang = clamp(ang, -most, most); va *= -0.3; }
    if (!zip && Math.abs(ang) < 1e-4 && Math.abs(va) < 1e-5) ang = va = 0;
    // one click for each tooth passed, at the moment it was passed
    const gap = 6.5 * U, a = Math.floor(was / gap), b = Math.floor(z / gap), n = Math.abs(b - a);
    for (let k = 1; k <= n; k++) zipSound.tooth((ticksAgo + k / n) / TICK, Math.abs(vz) / U);
    clicks += n;
    if (!open && z <= 0) { open = true; emit('open', slider()); }
    else if (open && z > F * 1.5) open = false; // zipped up again
  }

  // ── The sound of a zip ── every tooth is a tiny metal click; run together they buzz, higher and louder the
  // faster they go. Behind them the cloth hisses.
  const zipSound = (() => {
    let teeth = null, frameAt = 0;
    const make = ctx => [0, 1, 2, 3].map(v => {
      const sr = ctx.sampleRate, n = Math.round(sr * 0.022), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), f1 = 1850 + v * 150, f2 = 3700 + v * 260;
      let low = 0, out = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, r = Math.random() * 2 - 1; low += (r - low) * 0.25;
        const x = (r - low) * 0.75 * Math.exp(-t / 0.0016) + Math.sin(2 * Math.PI * f1 * t) * 0.34 * Math.exp(-t / 0.0035) + Math.sin(2 * Math.PI * f2 * t) * 0.22 * Math.exp(-t / 0.0022);
        d[i] = (out += (x - out) * 0.42) * 1.7; // rounded off: metal under cloth
      }
      return buf;
    });
    return {
      frame() { if (sfx.ctx) frameAt = sfx.ctx.currentTime + 0.012; },
      tooth(at, speed) {
        const ctx = sfx.ctx; if (!ctx || !sfx.master || ctx.state !== 'running') return; // (not allowed yet: these would pile up and all go off at once)
        teeth ??= make(ctx);
        const s = ctx.createBufferSource(), v = ctx.createGain(), k = clamp(speed / 14);
        s.buffer = teeth[(Math.random() * 4) | 0]; s.playbackRate.value = lerp(0.82, 1.25, Math.sqrt(k)) * (0.96 + Math.random() * 0.08);
        v.gain.value = lerp(0.3, 0.5, k) * (0.8 + Math.random() * 0.4);
        s.connect(v); v.connect(sfx.master); s.start(frameAt + at);
      },
      cloth(speed) { sfx.loop(sfx.slide, 0.16 * clamp(speed / 12)); },
      stop(k) { if (sfx.ctx?.state !== 'running') return; sfx.burst(850, 0.05, 0.15 + 0.4 * k, 0, 1.6); sfx.burst(3300, 0.035, 0.1 + 0.3 * k, 0, 5); } // metal against the end
    };
  })();
  function unstick(s, i) {
    const p = s.nodes[i]; p.stuck = false; p.pin = null; z = zWant = vz = 0; // the slider stays at the top from now on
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
      if (s.world) {
        // a pinned letter arrives where its pin is with no speed, as in the loop: if it comes off next, it starts still
        for (const p of s.nodes) if (p.pin) { p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; }
        s.world.step();
      } else {
        stepString(s, { gravity: 0.15 * cfg.gravity * U, damp: DAMP, iters: ITERS });
        keepApart(s, F * 0.6);
      }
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
    const co = Math.cos(ang) * U, si = Math.sin(ang) * U;
    g.beginPath(); SLIDER.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](c.x + x * co - y * si + parX, c.y + x * si + y * co + parY)); g.closePath(); g.stroke();
  }

  // ── Input ──
  const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left - parX, y: e.clientY - r.top - parY }; };
  const touched = () => sides.some(s => s.nodes.some(p => !p.stuck));
  function hit(t) {
    const c = onSlider(t);
    let best = null, bd = Math.max(F * 1.1, 16);
    if (open) for (const s of sides) s.nodes.forEach((p, i) => { if (s.glyphs[i].ch === ' ') return; const d = Math.hypot(p.x - t.x, p.y - t.y); if (d < bd) { bd = d; best = { s, i }; } });
    const pad = Math.max(8 * U, 24 - SLIDER_W * U), over = c.x < SLIDER_W * U + pad && c.y < SLIDER_H * U + pad;
    const inside = c.x < SLIDER_W * U && c.y < SLIDER_H * U;
    return over && !touched() && (inside || !best) ? { zip: true } : best; // once a line is coming off, the slider stays at the top
  }
  cv.addEventListener('pointerdown', e => {
    if (!alive || ptr) return;
    const t = local(e), h = hit(t); if (!h) return;
    e.stopPropagation(); e.preventDefault();
    sfx.init(); try { hooks.armAudio?.(); } catch (_) {}
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    ptr = { id: e.pointerId, ...h, from: t, at: t, grab: t.y - z, trail: [{ t: performance.now(), y: t.y }] }; zWant = z; cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', e => {
    const t = local(e);
    if (!ptr) { const c = hit(t) ? 'grab' : ''; if (cv.style.cursor !== c) cv.style.cursor = c; return; }
    if (e.pointerId !== ptr.id) return;
    ptr.at = t; if (ptr.zip) { zWant = clamp(t.y - ptr.grab, 0, L); ptr.trail.push({ t: performance.now(), y: t.y }); if (ptr.trail.length > 24) ptr.trail.shift(); }
  });
  const release = e => {
    if (!ptr || e.pointerId !== ptr.id) return;
    sfx.init(); // a phone allows sound only once the finger lifts: the first throw is heard
    if (ptr.s) ptr.s.nodes[ptr.i].held = null;
    else { // thrown: it leaves with the speed the hand had in its last tenth of a second
      const now = performance.now(), T = ptr.trail.filter(q => now - q.t < 110), a = T[0], b = T[T.length - 1];
      const v = T.length > 1 && b.t > a.t ? clamp((b.y - a.y) / (b.t - a.t) * 1000 / TICK, -26 * U, 26 * U) : 0;
      if (Math.abs(v) > Math.abs(vz)) vz = v;
    }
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
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); gate.reset(); // (sizing wipes the canvas)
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
    zipSound.frame();
    while (acc >= 1 && n < 10) { acc -= 1; ticksAgo = n++; tick(); }
    zipSound.cloth(Math.abs(vz) / U);
    if (acc > 3) acc = 0;
    gate.paint(paint);
  }
  let io = null;
  try {
    io = new IntersectionObserver(es => { for (const en of es) { visible = en.isIntersecting; if (visible && !raf && alive) { last = performance.now(); frame(last); } } });
    io.observe(host);
  } catch (_) {}
  const refit = () => { if (alive && built) build({ z: z / L, open, loose: sides.map(s => s.nodes.map(p => (p.stuck ? null : { x: p.x, y: p.y }))) }); }; // a web font arrived: measure again
  document.fonts?.addEventListener?.('loadingdone', refit);
  function destroy() { if (!alive) return; alive = false; if (raf) cancelAnimationFrame(raf); io?.disconnect(); window.removeEventListener('pointermove', onParMove); document.fonts?.removeEventListener?.('loadingdone', refit); sfx.close(); gate.destroy(); cv.remove(); }
  raf = requestAnimationFrame(frame);

  return {
    destroy,
    restart: () => { built = false; resize(); hooks.onRestart?.(); },
    setInk(ink) { INK = ink; },
    poke() { if (!alive) return; const r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < innerHeight; if (visible) frame(performance.now()); },
    debug: () => ({
      W, H, F, U, L, z, open, off, letters: sides[0]?.world ? 'new' : 'old', vz: vz / U, tilt: ang * 180 / Math.PI, teeth: clicks, slider: built ? slider() : null, par: { x: parX, y: parY },
      under: { n: under?.length || 0, px: under?.px, missing: under?.missing },
      sides: sides.map(s => ({ left: s.nodes.filter(p => p.stuck).length, at: s.nodes.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })) })),
      exact: sides.map(s => s.nodes.map(p => [p.x, p.y])) // unrounded, for recorded comparisons
    })
  };
}
