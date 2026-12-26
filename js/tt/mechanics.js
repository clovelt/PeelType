// mechanics.js — what a text does in a hand, when that is more than a list of blocks can say.
//
// A text part does one with a `ttDoes` component: [{ type, …its fields }]. Like the blocks' tables
// (js/tt/rules.js), every entry of MECHANICS carries its own words (es, en), its fields and its code, so the
// editor lists and edits them from here, and a new one is one entry.
//
// createMechanics(io) runs them on a page that is playing, beside the blocks. `io` is the blocks' own
// (js/tt/player.js makes it) and, on top of that:
//   pointer(id) → { sx, sy } | null     a finger on the screen (CSS px)
//   toScreen(x, y) → { x, y }           a place of the page, on the screen as it is scrolled (CSS px)
//   fromScreen(x, y) → { x, y }         a place of the screen, in the page's metres as if it were not scrolled
//   scale() → px a metre on this screen column() → { top, bottom } | null: the page's column of texts (metres)
//   layout(id) → a text as it is laid out now (js/tt/text-part.js)      send(name): a name called out to the blocks
//   sum(id, src, d), say(id, text): a sum, or a text with {sums}, worked out as one of that text's blocks would
//   face(font, px) → { up, down } | null, wide(font, px, text) → px | null, grid(): what the page itself says of
//   a font at a size, of how wide its own box of a text is, and of how many of its own pixels a CSS px has
// A press is { part, pointer, px: { x, y }, button, touch }, as the stage tells it; a move, { pointer, px, down, touch }.
// What runs a mechanic on a page: { press(e, fields)?, pressed(e)?, moved(e)?, add(id, fields)?, hand(id, px)?, settle()?, ahead(dt)?, release(e), tick(dt), debug(all) }.
// press: a finger on a text that does it; pressed: a finger anywhere on the page; moved: a finger or the mouse
// that moves anywhere on it, pressed or not, each time the page hears it; add: a text that does it from the
// start, without being touched (the table says which: `always`); hand: is the pointer a hand at that place of
// the screen, over that text? (without it, it is a hand all over the text); settle: the page has just started
// and its blocks have set it up: what the mechanic shows of it is put right before the page is first seen;
// ahead: what it does each tick before the blocks run, the clock already moved on (tick: after them).
//
// Pure: no DOM.

import { createBoxes } from './boxes.js';
import { createCloth, CLOTH } from './cloth.js';
import { EASES, bezier } from './ease.js';
import { F, PROPS } from './rules.js';
import { fingerSquare, fingerAim } from './finger.js';
import { footOf, insideOutline, shrunkOutline } from './text-part.js';

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const TICK_MS = 1000 / 60;
// how many ticks from now something put off for so many ms happens (as a page's own timer would, between two frames)
const ticksIn = ms => Math.ceil(ms / TICK_MS - 1e-6);
// a length on the screen as a web page gives it: in sixty-fourths of a px (what is left over is only what going
// through metres and back leaves in the last digit, and a box 395.99999999999994 wide does not weigh what one 396 wide does)
const fine = v => Math.round(v * 64) / 64;

// ── a value that goes where it is told the way a web page's `transition` does ──
// Told somewhere new, it sets off from wherever it has got to and takes its whole time again. What it is told
// between two frames counts from the frame that follows: that frame still shows it where it was.
const glide = v => ({ from: v.slice(), to: v.slice(), now: v.slice(), want: v.slice(), t: 0, dur: 0, ease: EASES.ease, wdur: 0, wease: EASES.ease });
const aim = (g, to, dur, ease) => { g.want = to; g.wdur = dur; g.wease = ease; };
function advance(g, dt) {
  if (g.t < g.dur) {
    g.t += dt;
    const u = g.t >= g.dur ? 1 : g.ease(g.t / g.dur);
    for (let i = 0; i < g.now.length; i++) g.now[i] = g.from[i] + (g.to[i] - g.from[i]) * u;
  }
  for (let i = 0; i < g.want.length; i++) if (g.want[i] !== g.to[i]) { g.from = g.now.slice(); g.to = g.want.slice(); g.t = 0; g.dur = g.wdur; g.ease = g.wease; break; }
  return g.now;
}
const resting = g => g.t >= g.dur && g.want.every((v, i) => v === g.to[i]);

// ── pluck: a line of text pulled off the page like a petal ──
// The web page this comes from (Gustavo's While_Inseguirdad=True) is followed step for step. A finger on the
// line makes a copy of it that nobody sees yet, and a box of its size that hangs from the finger by a spring
// (js/tt/boxes.js). Pulled, the line on the page stretches and leans towards the finger; once the finger is
// far enough from the box the line is loose, and it comes off when the finger leaves the column, or lets go
// having gone far enough to one side. Then the line is gone from the page (its place stays), and the copy is
// seen where the box is: thrown as the finger was going, in a faint breeze, bumping into the others in the
// air, until it is taken away. Let go before that, the line goes back as it was.
// Everything is counted in hundredths of a metre of the screen: a px, on a page of real size.
const AIR = { restitution: 0.16, friction: 0.01, frictionAir: 0.02, inertia: 3 }, SPRING = { stiffness: 0.05, damping: 0.06 };
const GRAVITY = 0.12, WIND = 0.00002, GUST = 0.00001, SPIN = 0.12;
const BACK = bezier(0.2, 0.9, 0.3, 1);
function pluck(io, ticksSoFar) {
  const world = createBoxes({ gravity: GRAVITY }), rnd = () => (io.random || Math.random)();
  const flying = new Map(); // box → { clone, w, h, wide, origin, visible, turn, alpha, dur }: every copy there is, seen or not
  const rows = new Map();   // part → what its line remembers from one press to the next
  let timers = [], tickNo = ticksSoFar, phase = 0;
  for (let i = 0; i <= ticksSoFar; i++) phase += 0.006; // (the breeze has blown since the page started)
  const unit = () => 100 / (io.scale() || 100);
  const later = (ms, run) => timers.push({ at: tickNo + ticksIn(ms), run });

  // a line's box on the screen
  function rectOf(id) {
    const c = io.part(id), b = c?.box, t = c?.transform;
    if (!b || !t?.pos) return null;
    const s = Math.abs(num(t.scale, 1)), w = num(b.width) * s, h = num(b.height) * s;
    const p = io.toScreen(num(t.pos.x) + num(b.offset?.x) * s - w / 2, num(t.pos.y) + num(b.offset?.y) * s + h / 2), u = unit();
    return { left: fine(p.x * u), top: fine(p.y * u), width: fine(w * 100), height: fine(h * 100) };
  }
  // the copy where its box is, turned about the point it was taken by: as far as it has got to turning
  function pose(body, e) {
    const c = io.part(e.clone);
    if (!c) return;
    const a = e.turn.now[0], co = Math.cos(a), si = Math.sin(a), u = unit();
    const dx = e.w / 2 - e.origin * e.w, dy = -e.h / 2, px = body.position.x - dx, py = body.position.y;
    const p = io.fromScreen((px + co * dx - si * dy) / u, (py + si * dx + co * dy) / u);
    c.transform.pos.x = p.x; c.transform.pos.y = p.y; c.transform.rotation = -a * 180 / Math.PI;
    c.ttText.opacity = e.alpha.now[0];
    c.ttText.width = e.wide; // (it keeps the width it was taken with, whatever the page makes of its texts since)
  }
  function velocity(r) {
    let vx = 0, vy = -4;
    const m = r.moves;
    if (m.length >= 2) {
      const a = m[m.length - 1];
      let b = m[0];
      for (let i = m.length - 2; i >= 0; i--) if (a.t - m[i].t > 25) { b = m[i]; break; }
      const dt = (a.t - b.t) / 1000 || 0.016;
      vx = (a.x - b.x) / dt / 40;
      vy = (a.y - b.y) / dt / 40;
      vy = vy * -1 - 2;
    }
    return { vx: clamp(vx, -12, 12), vy: clamp(vy, -12, 12) };
  }
  function outside(r, x, y) {
    const rect = rectOf(r.id), col = io.column(), side = r.o.side * 100, edge = r.o.edge * 100;
    if (!rect) return false;
    if (x < rect.left - side || x > rect.left + rect.width + side) return true;
    if (!col) return y < rect.top - edge || y > rect.top + rect.height + edge;
    const u = unit();
    return y < io.toScreen(0, col.top).y * u - edge || y > io.toScreen(0, col.bottom).y * u + edge;
  }
  function away(body) {
    const e = flying.get(body);
    if (!e) return;
    e.dur = 0.42;
    later(520, () => { if (flying.has(body)) { io.remove(flying.get(body).clone); world.remove(body); flying.delete(body); } });
  }
  function detach(r) {
    if (!r.body || !r.clone) return;
    // the line leaves the page: its place stays, and nothing of it answers any more
    const c = io.part(r.id);
    if (c) { c.graphic = { ...(c.graphic || {}), visible: false }; delete c.ttBlocks; delete c.ttDoes; if (c.ttFx) { delete c.ttFx.turn; delete c.ttFx.sx; delete c.ttFx.sy; delete c.ttFx.pivot; } }
    const e = flying.get(r.body);
    if (e) { e.visible = true; aim(e.alpha, [1], 0.16, EASES.ease); }
    if (r.spring) { world.release(r.spring); r.spring = null; }
    const { vx, vy } = velocity(r);
    const body = r.body;
    world.speed(body, clamp(vx + (rnd() * 2 - 1) * 0.25, -6, 6), clamp(vy + (rnd() * 0.6 - 0.3), -10, 10));
    world.spin(body, clamp((rnd() * 2 - 1) * SPIN, -0.35, 0.35));
    world.push(body, (rnd() - 0.5) * GUST * 4, 0);
    later(r.o.life * 1000, () => away(r.body));
  }
  // the finger has moved
  function moved(r, x, y) {
    r.moves.push({ t: tickNo * TICK_MS, x, y });
    if (r.moves.length > 14) r.moves.shift();
    if (r.spring) { r.spring.pointA.x = x; r.spring.pointA.y = y; }
    if (r.body && flying.has(r.body)) {
      if (!r.spring) return; // (its copy is already in the air: the finger has nothing more to say)
      const dx = x - r.body.position.x, dy = y - r.body.position.y, dist = Math.sqrt(dx * dx + dy * dy), back = r.slow ? 0.22 : 0.16, ease = r.slow ? BACK : EASES.ease;
      if (dist > r.o.arm * 100) {
        r.armed = true;
        const s = Math.min(dist / (r.o.stretch * 100), 1);
        aim(r.warp, [Math.sign(dx) * 0.10 * s, 1 - 0.18 * s, 1 + 0.28 * s], back, ease);
      } else { r.armed = false; aim(r.warp, [0, 1, 1], back, ease); }
    }
    if (r.armed && outside(r, x, y) && !r.detached) { detach(r); r.detached = true; }
  }

  return {
    press(e, o) {
      if (num(e.button, 0) !== 0) return; // (the mouse takes it with its main button)
      const id = e.part, rect = rectOf(id), c = io.part(id);
      if (!rect || !c?.ttText) return;
      let r = rows.get(id);
      if (!r) rows.set(id, r = { id, o, dragging: false, pointer: null, startX: 0, startY: 0, lastX: 0, lastY: 0, moves: [], spring: null, body: null, clone: null, armed: false, detached: false, slow: false, warp: glide([0, 1, 1]), pivot: [0, 0] });
      const u = unit(), x = e.px.x * u, y = e.px.y * u;
      r.o = o; r.dragging = true; r.pointer = e.pointer; r.startX = r.lastX = x; r.startY = r.lastY = y;
      r.moves = [{ t: tickNo * TICK_MS, x, y }]; r.armed = false; r.detached = false;
      const origin = clamp((x - rect.left) / rect.width, 0, 1), b = c.box, wide = num(b.width);
      // a copy nobody sees yet: its words set as a page sets a line it has taken out of its column
      r.clone = io.spawn({
        transform: { pos: { x: 0, y: 0 }, rotation: 0, scale: num(c.transform.scale, 1) }, box: structuredClone(b),
        ttText: { ...structuredClone(c.ttText), leading: 0, hang: 'top', wrap: false, fill: true, width: wide, opacity: 0 }, ttFx: { screen: true }
      }, id + '-copia');
      // and a box of its size, hung by a spring from the finger at the point the finger took it by
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      r.body = world.add(cx, cy, rect.width, rect.height, AIR);
      const entry = { clone: r.clone, w: rect.width, h: rect.height, wide, origin, visible: false, turn: glide([0]), alpha: glide([0]), dur: 0.3 };
      flying.set(r.body, entry);
      r.spring = world.hold(r.body, x, y, x - cx, y - cy, SPRING);
      r.pivot = [num(b.offset?.x) + (origin - 0.5) * wide, -num(b.offset?.y)];
      pose(r.body, entry);
    },
    release(e) {
      let r = null;
      for (const row of rows.values()) if (row.dragging && row.pointer === e.pointer) { r = row; break; }
      if (!r) return;
      if (e.px) { const u = unit(), x = e.px.x * u, y = e.px.y * u; if (x !== r.lastX || y !== r.lastY) { r.lastX = x; r.lastY = y; moved(r, x, y); } } // (a finger that lifts somewhere else has gone there first)
      r.dragging = false;
      const last = r.moves[r.moves.length - 1] || { x: r.startX, y: r.startY };
      if (r.armed && Math.abs(last.x - r.startX) > r.o.pull * 100 && !r.detached) { detach(r); r.detached = true; return; }
      if (r.detached) return;
      // it goes back as it was (from now on that line eases back this way), and its copy and box are taken away
      r.slow = true; aim(r.warp, [0, 1, 1], 0.22, BACK);
      later(200, () => {
        if (r.spring) { world.release(r.spring); r.spring = null; }
        if (r.body && flying.has(r.body)) { io.remove(flying.get(r.body).clone); world.remove(r.body); flying.delete(r.body); }
      });
    },
    tick(dt) {
      // what was put off until now
      if (timers.length && timers.some(t => t.at <= tickNo)) { const due = timers.filter(t => t.at <= tickNo); timers = timers.filter(t => t.at > tickNo); for (const t of due) t.run(); }
      // fingers that have moved since the last tick
      for (const r of rows.values()) {
        if (!r.dragging) continue;
        const p = io.pointer(r.pointer);
        if (!p) continue;
        const u = unit(), x = p.sx * u, y = p.sy * u;
        if (x !== r.lastX || y !== r.lastY) { r.lastX = x; r.lastY = y; moved(r, x, y); }
      }
      world.step();
      // the breeze on every box, its turning worn down, and each copy where its box has got to
      phase += 0.006;
      const base = Math.sin(phase) * WIND;
      for (const [body, e] of flying) {
        world.push(body, base + ((body.id % 9) * 0.000001 + (rnd() - 0.5) * GUST), 0);
        const av = body.angularVelocity, damped = av * 0.94;
        if (Math.abs(damped - av) > 1e-5) world.spin(body, damped);
        aim(e.turn, [body.angle], e.dur, EASES.ease);
        advance(e.turn, dt); advance(e.alpha, dt);
        pose(body, e);
      }
      // the lines a finger is stretching, or that are going back
      for (const r of rows.values()) {
        if (r.detached || (!r.dragging && resting(r.warp) && !r.warped)) continue;
        const c = io.part(r.id);
        if (!c) continue;
        const [turn, sx, sy] = advance(r.warp, dt);
        r.warped = turn !== 0 || sx !== 1 || sy !== 1;
        if (r.warped) { const f = (c.ttFx ||= {}); f.turn = turn * 180 / Math.PI; f.sx = sx; f.sy = sy; f.pivot = r.pivot; }
        else if (c.ttFx) { delete c.ttFx.turn; delete c.ttFx.sx; delete c.ttFx.sy; delete c.ttFx.pivot; }
      }
      tickNo++;
    },
    debug: all => ({
      tick: tickNo, phase, timers: timers.length, world: world.debug(all),
      boxes: [...flying].map(([b, e]) => ({ id: b.id, x: b.position.x, y: b.position.y, angle: b.angle, spin: b.angularVelocity, seen: e.visible, turn: e.turn.now[0], alpha: e.alpha.now[0], clone: e.clone })),
      rows: [...rows.values()].map(r => ({ id: r.id, dragging: r.dragging, armed: r.armed, detached: r.detached, warp: r.warp.now.slice(), held: Boolean(r.spring) }))
    })
  };
}

// ── cloth: a text in cells that hangs like a curtain ──
// The web page this comes from (Gustavo's "Cambiaremos el mundo empezando por las cortinas") is followed step
// for step. Every cell of the text is a point of a sheet that hangs from its top line (js/tt/cloth.js); each
// letter is where its point is, leaning as the link under it leans. From the moment the text is seen: a
// finger or the mouse that moves near it pushes its letters away, pressed or not, once each time the page hears
// it move; one that lands near a letter takes it, carries it, and lets it fly when it lifts. It listens to the
// whole page, not to its own text.
// Counted in hundredths of a metre of the screen (a px, on a page of real size); a step of the page is a frame.
const FRAME = TICK_MS / 16; // how long a step is, as the page it comes from counts it (its first step counts double)
function cloth(io) {
  const hung = new Map(); // text → { o: its fields, sim, key, first, on, ox, oy, u, s, cy, loose }
  let recent = [];        // the moves heard since the last step: a sheet made in this step has heard them too
  const unit = () => 100 / (io.scale() || 100);
  // the sheet of a text as it is laid out now: made when the text is first seen, and again if its cells or its
  // size change. → was it made just now?
  function sheet(id, h) {
    const c = io.part(id);
    h.on = false;
    if (!c?.ttText || c.graphic?.visible === false || !c.transform?.pos) return false;
    const z = io.size(id), cols = c.ttText.cols | 0, rows = z ? z.lines | 0 : 0;
    if (cols < 2 || rows < 2) return false;
    const s = Math.abs(num(c.transform.scale, 1)), w = fine(z.w * s * 100 * (cols - 1) / cols), tall = fine(z.h * s * 100 * (rows - 1) / rows), key = cols + 'x' + rows + ' ' + w + 'x' + tall, o = h.o, fresh = h.key !== key;
    if (fresh) {
      h.key = key; h.first = true;
      h.sim = createCloth({ cols, rows, w, h: tall, gravity: o.gravity, damping: o.damping, rounds: Math.max(1, Math.round(o.rounds)), squeeze: o.squeeze, stretch: o.stretch, sideSqueeze: o.sideSqueeze, sideStretch: o.sideStretch, near2: Math.round((o.near * 100) ** 2), push: o.push, take2: Math.round(o.take * o.take * 100) / 100 });
      h.loose = { x: new Float64Array(h.sim.n), y: new Float64Array(h.sim.n), turn: new Float64Array(h.sim.n), n: h.sim.n, serial: 0 };
    }
    // where its first point hangs, on the screen
    const b = c.box, m = io.toScreen(num(c.transform.pos.x) + num(b?.offset?.x) * s, num(c.transform.pos.y) + num(b?.offset?.y) * s), u = unit();
    h.ox = fine(m.x * u) - w / 2; h.oy = fine(m.y * u) - tall / 2; h.u = u; h.s = s; h.cy = -num(b?.offset?.y); h.on = true;
    return fresh;
  }
  const each = run => { for (const h of hung.values()) if (h.on) run(h); };
  return {
    add(id, o) { if (!hung.has(id)) hung.set(id, { o, sim: null, key: '', first: true, on: false, ox: 0, oy: 0, u: 1, s: 1, cy: 0, loose: null }); },
    pressed(e) { if (e.px) each(h => h.sim.take(e.px.x * h.u - h.ox, e.px.y * h.u - h.oy)); },
    moved(e) { recent.push(e.px.x, e.px.y); each(h => h.sim.move(e.px.x * h.u - h.ox, e.px.y * h.u - h.oy)); },
    // (a finger the browser took away is not one that lifted: the page it comes from does not hear it)
    release(e) { if (!e.cancelled) each(h => h.sim.drop()); },
    tick() {
      for (const [id, h] of hung) {
        if (!io.part(id)) { hung.delete(id); continue; }
        // (the text is shown between two frames, as the page it comes from makes its cloth: before that frame's moves)
        if (sheet(id, h)) for (let i = 0; i < recent.length; i += 2) h.sim.move(recent[i] * h.u - h.ox, recent[i + 1] * h.u - h.oy);
        if (!h.on) continue;
        const sim = h.sim, L = h.loose, k = 1 / (100 * h.s), dx = -sim.w / 2, dy = -sim.h / 2;
        sim.step(h.first ? 2 : FRAME); h.first = false;
        for (let i = 0; i < sim.n; i++) { L.x[i] = (sim.x[i] + dx) * k; L.y[i] = (sim.y[i] + dy) * k + h.cy; L.turn[i] = sim.turn(i); }
        L.serial++;
        (io.part(id).ttFx ||= {}).loose = L;
      }
      recent = [];
    },
    debug: all => ({ sheets: Object.fromEntries([...hung].map(([id, h]) => [id, h.sim ? { on: h.on, ox: h.ox, oy: h.oy, w: h.sim.w, h: h.sim.h, ...h.sim.debug(all) } : null])) })
  };
}

// ── pull: words taken out of a text with the hand ──
// The web page this comes from (Gustavo's "Cuántos años. Cuántas cosas") is followed step for step. A press on
// one of the words that can be taken leaves its place in the text empty and puts the word in the hand: a text
// of its own on the screen, its letters as big as the text says they are (not as the text is seen), held by
// its middle, the hand eight tenths of a letter under its top. Let go inside the text's shape (its outline, or
// its box when it has none; every corner drawn in a little), the word is back in its place; let go outside, it
// fades in the hand and is gone for good. There is one hand on the page: a word taken while another fades takes
// its place in it, and leaves it when the first is gone, as on that page; with several fingers down the word
// goes with the one that has been down longest, and any finger that lifts lets it go where that finger is. A
// finger still down on a word that has since been thrown away and is gone is no longer heard: neither its
// moves nor its lifting (that page hears a finger through what it landed on, and that is no longer on the page).
// The first finger down takes a word it only comes near, the one a browser would take for it (js/tt/finger.js:
// that page's words that can be taken are things a browser aims a finger at); the word is still carried where
// the finger is. A second finger, and the mouse, take only the word they are on.
// What it sounds like is the blocks': a name is called out when a word is taken and another when one is thrown
// away (js/tt/rules.js "al oír …").
// Counted in px of the screen and in the text's own measure: hundredths of a metre from its own place, y down.
const runsOf = L => {
  const out = [];
  let cur = null;
  L.glyphs.forEach((g, at) => {
    if (g.space) { cur = null; return; }
    if (!cur || g.line !== cur.line) out.push(cur = { n: out.length, text: '', at, len: 0, x: (g.x - g.w / 2) * 100, y: (g.y + footOf(L) * L.size) * 100, w: 0, line: g.line });
    cur.text += g.ch; cur.len++; cur.w = (g.x + g.w / 2) * 100 - cur.x;
  });
  return out;
};
function pull(io, ticksSoFar) {
  const texts = new Map();   // text → { o: its fields, serial, said, L, words, out: the words that are not in their place, can, canOf }
  const fingers = new Map(); // finger → where it is on the screen, in the order they landed
  const deaf = new Set();    // the fingers that are not heard any more
  const hand = { part: null, on: false, text: '', px: 0, wide: 0, half: 0, left: 0, top: 0, alpha: glide([1]) }; // the one hand of the page
  let active = null, timers = [], tickNo = ticksSoFar;
  const later = (ms, run) => timers.push({ at: tickNo + ticksIn(ms), run });
  const grid = () => io.grid?.() || 1;
  const sum = (id, v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && io.sum ? io.sum(id, v, d) : d);

  // which of a text's letters are not there: those of the words that are out
  function mask(id, h) {
    const c = io.part(id);
    if (!c || !h.L || (!h.out.size && !c.ttFx?.blank)) return;
    const fx = (c.ttFx ||= {}), n = h.L.glyphs.length;
    if (!fx.blank || fx.blank.on?.length !== n) fx.blank = { on: new Uint8Array(n), serial: num(fx.blank?.serial) };
    fx.blank.on.fill(0);
    for (const w of h.words) if (h.out.has(w.n)) fx.blank.on.fill(1, w.at, w.at + w.len);
    fx.blank.serial++;
  }
  // the words of a text as it is laid out now (a text that says something else has all its words again)
  function wordsOf(id, h) {
    const L = io.layout?.(id), c = io.part(id);
    if (!L || !c?.ttText) return null;
    if (h.serial !== L.serial) {
      h.serial = L.serial; h.L = L;
      h.words = L.words ? L.words.map(w => ({ n: w.n, text: w.text, at: w.at, len: w.len, x: w.x * 100, y: w.y * 100, w: w.w * 100 })) : runsOf(L);
      const said = typeof c.ttText.text === 'string' ? c.ttText.text : JSON.stringify(c.ttText.text);
      if (said !== h.said) { h.said = said; h.out.clear(); if (active && active.id === id) active = null; }
      mask(id, h);
    }
    return h.words;
  }
  const can = (id, h, text) => {
    const list = typeof h.o.words === 'string' ? h.o.words : '';
    if (!list.trim()) return true;
    const said = io.say ? io.say(id, list) : list;
    if (said !== h.canOf) { h.canOf = said; h.can = new Set(said.split(/\s+/).filter(Boolean)); }
    return h.can.has(text);
  };
  // a place of the screen in a text's own measure, and the px one unit of it takes there
  function local(c, x, y) {
    const k = Math.abs(num(c.transform.scale, 1)) * (io.scale() || 100) / 100;
    if (!(k > 0)) return null;
    const p0 = io.toScreen(num(c.transform.pos.x), num(c.transform.pos.y)), a = -num(c.transform.rotation) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), dx = x - p0.x, dy = y - p0.y;
    return { x: (co * dx + si * dy) / k, y: (co * dy - si * dx) / k, k };
  }
  // how far above and below its line the face reaches at a size, as the page has it there: in whole pixels of its own
  const reachOf = (L, px) => { const G = grid(), cut = Math.floor(Math.fround(px * G) * 100) / 100 / G, f = io.face?.(L.font, cut); return f || { up: Math.round(L.up * cut * G) / G, down: Math.round(L.down * cut * G) / G }; };
  // The word of a text under a place of the screen, if it is in its place and can be taken. A word answers where
  // a page has its box: from the start of its first letter to the end of its last, and as far above and below
  // its line as the face reaches at the size it is seen. (A browser takes the pointer for a square one unit of
  // the drawing wide whose corner is the place, cut to a sixty-fourth of a unit counted from the corner of the
  // text's frame: a word answers that far to its left and above it too.)
  function wordAt(id, px) {
    const h = texts.get(id), c = io.part(id);
    if (!h || !px || !c?.transform?.pos || c.graphic?.visible === false) return null;
    const words = wordsOf(id, h), q = words && words.length ? local(c, px.x, px.y) : null;
    if (!q) return null;
    const f = reachOf(h.L, h.L.size * 100 * q.k), up = f.up / q.k + 1, down = f.down / q.k;
    // (a text seen as a drawing tells how long its words are at the size it is seen now)
    const F = h.L.fit ? h.L.fit(Math.fround(q.k * grid())) : null;
    const hw = h.L.width * 50, hh = h.L.height * 50, x = Math.floor((q.x + hw) * 64) / 64 - hw, y = Math.floor((q.y - num(h.L.cy) * 100 + hh) * 64) / 64 - hh + num(h.L.cy) * 100;
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i];
      if (x > w.x - 1 && x < w.x + (F ? F.wide(i) * 100 : w.w) && y > w.y - up && y < w.y + down) return !h.out.has(w.n) && can(id, h, w.text) ? w : null;
    }
    return null;
  }
  // The boxes of a text's words on the screen (px), as a page has them: from the start of a word's first letter
  // to the end of its last, and as far above and below its line as the face reaches at the size it is seen,
  // each side taken out to the next sixty-fourth of the text's own measure counted from the corner of its frame
  // (a browser keeps a word's box so). → { k, up, down, wide(i), box(i) }, the first four in the text's own measure
  function boxesOf(id, h, c) {
    const k = Math.abs(num(c.transform.scale, 1)) * (io.scale() || 100) / 100;
    if (!(k > 0)) return null;
    const f = reachOf(h.L, h.L.size * 100 * k), up = f.up / k, down = f.down / k, F = h.L.fit ? h.L.fit(Math.fround(k * grid())) : null;
    const p0 = io.toScreen(num(c.transform.pos.x), num(c.transform.pos.y)), a = num(c.transform.rotation) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
    const seen = (x, y) => [p0.x + k * (co * x + si * y), p0.y + k * (co * y - si * x)], wide = i => (F ? F.wide(i) * 100 : h.words[i].w);
    const ox = h.L.width * 50, oy = h.L.height * 50 - num(h.L.cy) * 100, out = (v, o, round) => round((v + o) * 64) / 64 - o;
    const box = i => {
      const w = h.words[i], x0 = out(w.x, ox, Math.floor), x1 = out(w.x + wide(i), ox, Math.ceil), y0 = out(w.y - up, oy, Math.floor), y1 = out(w.y + down, oy, Math.ceil), q = [seen(x0, y0), seen(x1, y0), seen(x0, y1), seen(x1, y1)];
      return { x0: Math.min(...q.map(v => v[0])), y0: Math.min(...q.map(v => v[1])), x1: Math.max(...q.map(v => v[0])), y1: Math.max(...q.map(v => v[1])) };
    };
    return { k, up, down, wide, box };
  }
  // Where the first finger down is taken to be pressing a text: at the word that can be taken, and is in its
  // place, that the finger's square reaches best (the square meets a word as a place does: in the text's own
  // measure, in sixty-fourths counted from the corner of its frame); where the finger is when it reaches none.
  function aimed(id, e) {
    const h = texts.get(id), c = io.part(id);
    if (!h || !c?.transform?.pos || c.graphic?.visible === false) return e.px;
    const words = wordsOf(id, h), sq = fingerSquare(e.px.x, e.px.y, e.size?.w, e.size?.h, grid()), B = words && words.length ? boxesOf(id, h, c) : null;
    const ends = B ? [[sq.x0, sq.y0], [sq.x1, sq.y0], [sq.x0, sq.y1], [sq.x1, sq.y1]].map(([x, y]) => local(c, x, y)) : null;
    if (!ends || ends.some(q => !q)) return e.px;
    const hw = h.L.width * 50, hh = h.L.height * 50, cy = num(h.L.cy) * 100, xs = ends.map(q => q.x), ys = ends.map(q => q.y);
    const x0 = Math.floor((Math.min(...xs) + hw) * 64) / 64 - hw, x1 = Math.ceil((Math.max(...xs) + hw) * 64) / 64 - hw;
    const y0 = Math.floor((Math.min(...ys) - cy + hh) * 64) / 64 - hh + cy, y1 = Math.ceil((Math.max(...ys) - cy + hh) * 64) / 64 - hh + cy;
    const reached = [];
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i];
      if (!h.out.has(w.n) && x1 > w.x && x0 < w.x + B.wide(i) && y1 > w.y - B.up && y0 < w.y + B.down && can(id, h, w.text)) reached.push(B.box(i));
    }
    return (reached.length && fingerAim(sq, reached)) || e.px;
  }
  // Is a place of the screen inside a text's shape? Its corners are drawn in by the margin, and the place is
  // taken towards the shape's middle by as much as the shape is said to be stretched.
  function inside(id, h, c, x, y) {
    const L = h.L || io.layout?.(id), q = L ? local(c, x, y) : null;
    if (!q) return false;
    const o = c.ttText.outline, W = L.width * 100, H = L.height * 100, shaped = Array.isArray(o?.points) && o.points.length >= 3;
    const pts = shaped ? o.points : [[0, 0], [W, 0], [W, H], [0, H]], fw = shaped ? num(o.width, W) : W, fh = shaped ? num(o.height, H) : H;
    const wide = Math.max(0.01, sum(id, h.o.wide, 1)), tall = Math.max(0.01, sum(id, h.o.tall, 1));
    return insideOutline(q.x / wide + fw / 2, (q.y - num(L.cy) * 100) / tall + fh / 2, shrunkOutline(pts, num(h.o.margin, 0.3) * 100));
  }

  // the word in the hand where the hand has it (a page keeps a box's place in sixty-fourths of its own pixels,
  // what is left over dropped)
  function place() {
    const c = hand.part ? io.part(hand.part) : null;
    if (!c) return;
    const G = grid() * 64, q = io.fromScreen(Math.trunc(hand.left * G) / G + hand.half, Math.trunc(hand.top * G) / G);
    c.transform.pos.x = q.x; c.transform.pos.y = q.y;
    c.ttText.opacity = hand.alpha.now[0];
    if ((c.graphic?.visible !== false) !== hand.on) c.graphic = { ...(c.graphic || {}), visible: hand.on };
  }
  // a word goes into the hand: a text of its own on the screen, made the first time one is taken
  function hold(text, from) {
    const src = io.part(from), look = { ...structuredClone(src.ttText), text, outline: null, seen: 0, cols: 0, rows: 0, width: 0, wrap: false, fill: false, align: 'left', hang: 'top', leading: 0, opacity: 1 };
    let c = hand.part ? io.part(hand.part) : null;
    if (c) { c.ttText = look; c.graphic = { ...(c.graphic || {}), visible: true }; }
    else { hand.part = io.spawn({ transform: { pos: { x: 0, y: 0 }, rotation: 0, scale: 1 }, box: structuredClone(src.box), ttText: look, ttFx: { screen: true, sharp: true }, graphic: { visible: true } }, 'mano'); c = io.part(hand.part); }
    hand.on = true; hand.text = text; hand.alpha = glide([1]);
    const ppm = io.scale() || 100, L = c ? io.layout?.(hand.part) : null;
    hand.px = fine(num(src.ttText.size, 0.22) * ppm); // its letters, in px: as big as the text says, whatever size the text is seen at
    // how wide a page's own box of it is, and how far to the left of its own place its letters start
    const asked = L ? io.wide?.(L.font, hand.px, text) : null;
    hand.wide = asked !== null && asked !== undefined ? asked : L ? Math.ceil(L.width * ppm * 64 - 1e-6) / 64 : 0;
    hand.half = L ? L.width * ppm / 2 : 0;
  }
  // the hand is somewhere: the word by its middle (the page tells a box's width in whole px; one that is not
  // shown has none), the hand eight tenths of a letter under its top
  function carry(x, y) {
    hand.left = x - (hand.on ? Math.round(hand.wide) : 0) / 2;
    hand.top = y - hand.px * 0.8;
    place();
  }
  function take(id, w, x, y, by) {
    const h = texts.get(id);
    active = { id, n: w.n, by };
    h.out.add(w.n); mask(id, h);
    hold(w.text, id);
    if (h.o.taken) io.send?.(String(h.o.taken));
    carry(x, y);
  }
  function drop(x, y) {
    if (!active) return;
    const { id, n, by } = active, h = texts.get(id), c = io.part(id);
    active = null;
    if (!h || !c) return;
    if (inside(id, h, c, x, y)) { h.out.delete(n); mask(id, h); hand.on = false; place(); return; }
    if (h.o.gone) io.send?.(String(h.o.gone));
    const fade = Math.max(0, num(h.o.fade, 0.35));
    if (fade > 0) aim(hand.alpha, [0], fade, EASES.ease); else hand.alpha = glide([0]);
    later(fade * 1000, () => { hand.on = false; hand.alpha = glide([1]); place(); if (by !== null && fingers.has(by)) deaf.add(by); });
  }

  return {
    add(id, o) { const h = texts.get(id); if (h) h.o = o; else texts.set(id, { o, serial: -1, said: null, L: null, words: [], out: new Set(), can: null, canOf: null }); },
    pressed(e) { if (e.touch && e.px) fingers.set(e.pointer, e.px); },
    press(e, o) {
      const h = texts.get(e.part);
      if (!h || !e.px) return;
      h.o = o;
      const w = wordAt(e.part, e.touch && e.first ? aimed(e.part, e) : e.px);
      if (!w) return;
      const at = e.touch && fingers.size ? fingers.values().next().value : e.px;
      take(e.part, w, at.x, at.y, e.touch ? e.pointer : null);
    },
    moved(e) {
      if (e.touch) { if (fingers.has(e.pointer)) fingers.set(e.pointer, e.px); if (active && fingers.size && !deaf.has(e.pointer)) { const f = fingers.values().next().value; carry(f.x, f.y); } }
      else if (active) carry(e.px.x, e.px.y);
    },
    // (a finger the browser took away is not one that lifted: the page it comes from does not hear it)
    release(e) { fingers.delete(e.pointer); if (!deaf.delete(e.pointer) && !e.cancelled && e.px) drop(e.px.x, e.px.y); },
    hand: (id, px) => Boolean(px && wordAt(id, px)),
    tick(dt) {
      if (timers.length && timers.some(t => t.at <= tickNo)) { const due = timers.filter(t => t.at <= tickNo); timers = timers.filter(t => t.at > tickNo); for (const t of due) t.run(); }
      for (const [id, h] of texts) {
        if (!io.part(id)) { texts.delete(id); if (active && active.id === id) active = null; continue; }
        if (h.out.size) wordsOf(id, h); // (laid out anew, its words that are out are still out)
      }
      if (!resting(hand.alpha)) { advance(hand.alpha, dt); place(); }
      tickNo++;
    },
    debug: () => ({
      tick: tickNo, timers: timers.length, fingers: fingers.size, deaf: deaf.size, active: active ? { ...active } : null,
      hand: { part: hand.part, on: hand.on, text: hand.text, left: hand.left, top: hand.top, wide: hand.wide, px: hand.px, alpha: hand.alpha.now[0], fading: hand.alpha.want[0] === 0 },
      texts: Object.fromEntries([...texts].map(([id, h]) => [id, { words: h.words.length, out: [...h.out].sort((a, b) => a - b) }])),
      // (tests: which of a text's words, counted as they are laid out, would be taken at a place of the screen; -1: none)
      which: (id, x, y, size = null) => { const w = wordAt(id, size ? aimed(id, { px: { x, y }, size }) : { x, y }); return w ? texts.get(id).words.indexOf(w) : -1; },
      // (and where a first finger of a size ({ w, h }) there would be taken to be pressing)
      aim: (id, x, y, size) => aimed(id, { px: { x, y }, size }),
      // (and the box of each of a text's words on the screen)
      boxes: id => { const h = texts.get(id), c = io.part(id), B = h && c && wordsOf(id, h) ? boxesOf(id, h, c) : null; return B ? h.words.map((w, i) => B.box(i)) : []; }
    })
  };
}

// ── coil: something that goes round and round a picture of letters, up its column, and leaves a trail ──
// The web page this comes from (Gustavo's "¿Qué hace un chicle dando la vuelta a un árbol?") is followed step
// for step. `at` says how many turns it has gone (a sum: the blocks move it). A turn takes it once round the
// middle column of the picture, `radius` cells to each side, and `rise` lines up. Where it is, its `head` is
// written; behind it, a trail: `step` marks a turn, each on the cell it falls in, `front` on the near side of
// the column and `back` on the far side, where the column itself (`half` cells to each side of the middle)
// hides both the trail and the head. Only what falls on the lines the picture shows is worked out, counted
// from where the original starts counting, so the same marks fall on the same cells.
// It writes nothing into the picture: its letters are laid over it (the part's ttFx.over: js/tt/stage.js).
function coil(io) {
  const wound = new Map(); // text → { o: its fields, key: what its marks were worked out from, over }
  let serial = 0;
  function wind(id, w) {
    const c = io.part(id), P = c ? io.layout(id)?.pre : null;
    if (!P) return;
    const o = w.o, p = io.sum(id, o.at, 0), lo = P.first, rows = P.lines, cols = P.cols, key = p + '|' + lo + '|' + rows + '|' + cols;
    if (key === w.key && c.ttFx?.over === w.over) return;
    const radius = io.sum(id, o.radius, 7), rise = Math.max(1e-6, io.sum(id, o.rise, 4)), half = io.sum(id, o.half, 4), step = Math.max(1, io.sum(id, o.step, 48)), mid = Math.floor((cols - 1) / 2);
    const head = Array.from(String(o.head ?? '')), front = String(o.front ?? ''), back = String(o.back ?? '');
    const where = q => { const a = q * Math.PI * 2; return { x: mid + Math.round(radius * Math.sin(a)), h: Math.round(q * rise), front: Math.cos(a) >= -1e-9 }; };
    const marks = new Map(); // line → [[column, letter, tone]…], in the order they are written
    const mark = (x, h, ch, tone) => { if (h < lo || h > lo + rows - 1 || x < 0 || x >= cols || !ch) return; let m = marks.get(h); if (!m) marks.set(h, m = []); m.push([x, ch, tone]); };
    const to = Math.min(p, (lo + rows) / rise);
    for (let q = Math.max(0, (lo - 1) / rise); q < to; q += 1 / step) {
      const g = where(q);
      if (g.front) mark(g.x, g.h, front, o.frontTone); else if (Math.abs(g.x - mid) > half) mark(g.x, g.h, back, o.backTone);
    }
    const g = where(p);
    if (g.front || Math.abs(g.x - mid) > half) head.forEach((ch, i) => mark(g.x - Math.floor(head.length / 2) + i, g.h, ch, o.headTone));
    w.key = key; w.at = p; w.cell = [g.x, g.h];
    w.over = { serial: ++serial, rows: marks };
    (c.ttFx ||= {}).over = w.over;
  }
  const all = () => { for (const [id, w] of wound) { if (!io.part(id)) { wound.delete(id); continue; } wind(id, w); } };
  return {
    add(id, o) { if (!wound.has(id)) wound.set(id, { o, key: '', over: null, at: 0, cell: null }); },
    settle: all, tick: all, release() {},
    debug: () => ({ wound: Object.fromEntries([...wound].map(([id, w]) => [id, { at: w.at, cell: w.cell, lines: w.over ? w.over.rows.size : 0 }])) })
  };
}

// ── follow: something of the text goes where a sum says, the way a web page's `transition` takes it ──
// Each tick the sum is worked out; when it gives something new the value sets off for it from wherever it has
// got to, over `s` seconds. Sent back where it was coming from before it got there, it takes only the share of
// that time it had used (a page's "reversing" rule: back as fast as it came). The tick it is told still shows
// it where it was. A text may have several, one for each thing that follows.
const led = v => ({ from: v, to: v, now: v, t: 0, dur: 0, ease: EASES.ease, back: v, share: 1, out: 1 });
function lead(g, want, dt, dur, ease) {
  if (g.t < g.dur) { g.t += dt; g.out = g.t >= g.dur ? 1 : g.ease(g.t / g.dur); g.now = g.from + (g.to - g.from) * g.out; }
  if (want !== g.to) {
    if (g.t < g.dur && want === g.back) { g.share = clamp(Math.abs(g.out * g.share + 1 - g.share), 0, 1); g.back = g.to; g.dur = dur * g.share; }
    else { g.back = g.now; g.share = 1; g.dur = dur; }
    g.from = g.now; g.to = want; g.t = 0; g.ease = ease; g.out = 0;
    if (!(g.dur > 0)) g.now = want;
  }
  return g.now;
}
function follow(io) {
  const all = new Map(); // 'text|what' → { id, o, g }
  function step(dt) {
    for (const [key, e] of all) {
      const c = io.part(e.id), P = PROPS[e.o.prop];
      if (!c || !P || P.kind !== 'number') { all.delete(key); continue; }
      if (!e.g) e.g = led(P.get(c, io));
      const v = lead(e.g, io.sum(e.id, e.o.to, e.g.to), dt, Math.max(0, io.sum(e.id, e.o.s, 0)), EASES[e.o.curve] || EASES.ease);
      if (v !== P.get(c, io)) P.set(c, v, io);
    }
  }
  return {
    add(id, o) { const key = id + '|' + o.prop; if (!all.has(key)) all.set(key, { id, o, g: null }); },
    tick: step, release() {},
    debug: () => ({ led: Object.fromEntries([...all].map(([k, e]) => [k, e.g ? { now: e.g.now, to: e.g.to, t: e.g.t, dur: e.g.dur } : null])) })
  };
}

// ── jumble: a word that turns into another through a jumble of letters ──
// The web page this comes from (the author's "Yo") is followed step for step. `to` says what the text is to say.
// When that changes, and the text is not already on its way, for `s` seconds every tick writes each of its
// letters anew: the one it will end as, one time in `keep`; else any of `pool`. Meanwhile the whole word is
// as see-through as `dim` and every letter bobs up and down, `bob` metres, each a little after the one before
// (a wave: one radian every `beat` seconds, and one a letter), both taken there as a web page's `transition`
// takes them, in `ease` seconds: a bob that is told somewhere new every tick never gets far. At the end the
// word is what it was told, at once, and `done` is called out to the blocks.
// The word is set as a web page sets a row of boxes, one a letter: each box as wide as the page says that
// letter is in the text's own face, `tight` metres less; the row a line of that face tall, its middle on the
// part's own place; where the row starts, to a sixty-fourth of a pixel; its letters on a whole pixel of the row
// from its top, before the row is put with its middle there. They are the part's loose letters
// (js/tt/stage.js ttFx.loose): the bob is their `drop`.
function jumble(io) {
  const words = new Map(); // text → { o, says, busy, el, chars, n, fade, bobs, loose, key }
  let serial = 0;
  const ease = EASES.ease;
  // the letters as boxes in a row
  function set(id, e) {
    const c = io.part(id); if (!c?.ttText) return;
    const text = e.chars.join('');
    if (c.ttText.text !== text) c.ttText.text = text;
    if (c.ttText.apart !== true) c.ttText.apart = true; // (a row of boxes: every letter as it is alone)
    if (e.busy || e.fade) { const a = e.fade ? e.fade.now[0] : 1; if (c.ttText.opacity !== a) c.ttText.opacity = a; if (!e.busy) e.fade = null; }
    const L = io.layout(id), ppm = io.scale() || 100;
    if (!L) return;
    const px = Math.round(L.size * Math.abs(num(c.transform?.scale, 1)) * ppm * 1e6) / 1e6, face = io.face(L.font, px), tight = io.sum(id, e.o.tight, 0) * ppm;
    // (a page keeps a box's place to a sixty-fourth of one of its own pixels, which on a screen of high density are the screen's)
    const grid = io.grid?.() || 1, cut = v => Math.floor(v * 64 * grid + 1e-6) / (64 * grid);
    const line = face ? face.line : px * 1.15, up = face ? face.up : px * 0.9, low = face ? face.down : px * 0.25, over = Math.floor((line - up - low) * grid / 2 + 1e-6) / grid;
    const wide = e.chars.map(ch => (ch === '' ? 0 : Math.max(0, num(io.wide(L.font, px, ch), 0) - tight)));
    const W = wide.reduce((a, b) => a + b, 0), x0 = num(c.transform?.pos?.x, 0) * ppm, y0 = -num(c.transform?.pos?.y, 0) * ppm;
    // the row is moved up and left by half of itself after its letters are put in it: across, they are where that
    // leaves them; down, they stand on a whole pixel of the row (the nearest to where the row is, a half going
    // down) before it is moved, so a row an odd number of pixels tall has them half a pixel off, and the drawer
    // then takes them to the pixel below
    const left = cut(x0) - x0 - W / 2, top = cut(y0) - y0 - line / 2, base = Math.floor(cut(y0) * grid + 0.5) / grid - y0 - line / 2 + over + up, foot = (L.up - L.down) / 2 * L.size;
    const bobs = e.busy && e.bobs ? e.bobs.now : null;
    const key = L.serial + '|' + left + '|' + base + '|' + (bobs ? bobs.join() : '');
    if (key === e.key && c.ttFx?.loose === e.loose) return;
    const n = L.glyphs.length, lo = { x: new Float64Array(n), y: new Float64Array(n), drop: new Float64Array(n), n, serial: ++serial };
    let pen = left, g = 0;
    const lefts = e.chars.map(() => 0);
    for (let i = 0; i < e.chars.length && g < n; i++) {
      lefts[i] = pen;
      if (e.chars[i] === '') continue;
      // (a small bit to the right, so a letter that starts just on the line between two quarters of a pixel goes up to the next, as a page's does)
      lo.x[g] = (pen + L.glyphs[g].w * ppm / 2 + 1e-6) / ppm; lo.y[g] = base / ppm - foot; lo.drop[g] = bobs ? bobs[i] / ppm : 0;
      pen += wide[i]; g++;
    }
    for (let i = 0; i < lefts.length; i++) if (e.chars[i] === '' && !lefts[i]) lefts[i] = pen; // (boxes with nothing in them, after the last letter)
    e.key = key; e.loose = lo; e.row = { left, top, width: W, height: line, lefts, wide };
    (c.ttFx ||= {}).loose = lo;
  }
  function ahead(dt) {
    for (const [id, e] of words) {
      const c = io.part(id); if (!c?.ttText) { words.delete(id); continue; }
      const o = e.o;
      if (!e.busy) {
        const want = io.say(id, String(o.to ?? ''));
        if (want === e.says) continue;
        // (it sets off: as many boxes as the longer of the two words, the new ones empty)
        e.says = want; e.busy = true; e.el = 0; e.goal = want.split('');
        while (e.chars.length < e.goal.length) e.chars.push('');
        e.fade = glide([num(c.ttText.opacity, 1)]); e.bobs = glide(e.chars.map(() => 0));
      }
      e.el += dt;
      const s = Math.max(0, io.sum(id, o.s, 0.82)), n = e.chars.length, lag = Math.max(0, io.sum(id, o.ease, 0.25));
      if (s > 0 && e.el / s < 1 - 1e-9) {
        const keep = io.sum(id, o.keep, 0.2), pool = Array.from(String(o.pool || '')), ppm = io.scale() || 100;
        const at = io.sum(id, 'tiempo', 0) / Math.max(1e-6, io.sum(id, o.beat, 0.05)), far = io.sum(id, o.bob, 0.04) * ppm, bob = new Array(n);
        for (let i = 0; i < n; i++) {
          e.chars[i] = io.random() < keep || !pool.length ? e.goal[i] || '' : pool[Math.floor(io.random() * pool.length)];
          bob[i] = Math.sin(at + i) * far;
        }
        aim(e.fade, [clamp(io.sum(id, o.dim, 0.75), 0, 1)], lag, ease); advance(e.fade, dt);
        aim(e.bobs, bob, lag, ease); advance(e.bobs, dt);
      } else {
        e.chars = e.goal.slice(); e.busy = false; e.bobs = null; e.fade = glide([1]);
        if (o.done) io.send(String(o.done));
      }
    }
  }
  const lay = () => { for (const [id, e] of words) { if (!io.part(id)) { words.delete(id); continue; } set(id, e); } };
  return {
    add(id, o) { if (words.has(id)) return; const c = io.part(id), says = io.say(id, String(c?.ttText?.text ?? '')); words.set(id, { o, says, busy: false, el: 0, chars: says.split(''), goal: null, fade: null, bobs: null, loose: null, key: '', row: null }); },
    settle: lay, ahead, tick: lay, release() {},
    debug: () => ({ words: Object.fromEntries([...words].map(([id, e]) => [id, { says: e.says, busy: e.busy, el: e.el, boxes: e.chars.slice(), row: e.row, opacity: e.fade ? e.fade.now[0] : 1, bobs: e.busy && e.bobs ? Array.from(e.bobs.now) : [], aims: e.chars.map((ch, i) => (e.busy && e.bobs ? [e.fade.want[0], e.bobs.want[i]] : [1, 0])) }])) })
  };
}

// ── every mechanic there is ──
// always: it runs from the moment the page starts, not from a press. pointer: false, the pointer is not a hand over it.
// sums: its number fields may hold a sum, worked out when it is needed.
export const MECHANICS = {
  pluck: {
    es: 'se arranca tirando de él', en: 'it is plucked by pulling it', make: pluck,
    fields: [
      F('arm', 'number', 0.55, { min: 0, unit: 'm', es: 'queda suelto cuando el dedo se aleja', en: 'it is loose once the finger is this far' }),
      F('pull', 'number', 0.22, { min: 0, unit: 'm', es: 'y se arranca al soltarlo si el dedo se ha ido de lado', en: 'and comes off when let go if the finger has gone this far sideways' }),
      F('side', 'number', 0.16, { min: 0, unit: 'm', es: 'o cuando el dedo sale por un lado más de', en: 'or when the finger goes past its side by' }),
      F('edge', 'number', 0.04, { min: 0, unit: 'm', es: 'o por arriba o por abajo de su columna más de', en: 'or past the top or bottom of its column by' }),
      F('stretch', 'number', 1.2, { min: 0.01, unit: 'm', es: 'se estira del todo a', en: 'it is stretched the most at' }),
      F('life', 'number', 4.2, { min: 0, unit: 's', es: 'vuela durante', en: 'it flies for' })
    ]
  },
  cloth: {
    es: 'cuelga como una cortina', en: 'it hangs like a curtain', make: cloth, always: true, pointer: false,
    note: { es: 'el texto tiene que estar en casillas', en: 'the text has to be in cells' },
    fields: [
      F('gravity', 'number', CLOTH.gravity, { min: 0, es: 'cae, en centésimas de metro cada paso', en: 'it falls, hundredths of a metre a step' }),
      F('damping', 'number', CLOTH.damping, { min: 0, max: 1, es: 'conserva de su velocidad cada paso', en: 'it keeps of its speed each step' }),
      F('rounds', 'number', CLOTH.rounds, { min: 1, max: 40, es: 'veces que se ajusta cada paso', en: 'times it is put right each step' }),
      F('squeeze', 'number', CLOTH.squeeze, { min: 0, max: 1, unit: '×', es: 'de arriba abajo se encoge hasta', en: 'top to bottom it shrinks to' }),
      F('stretch', 'number', CLOTH.stretch, { min: 1, unit: '×', es: 'y se estira hasta', en: 'and stretches to' }),
      F('sideSqueeze', 'number', CLOTH.sideSqueeze, { min: 0, max: 1, unit: '×', es: 'de lado a lado se encoge hasta', en: 'side to side it shrinks to' }),
      F('sideStretch', 'number', CLOTH.sideStretch, { min: 1, unit: '×', es: 'y se estira hasta', en: 'and stretches to' }),
      F('near', 'number', 0.7746, { min: 0, unit: 'm', es: 'el dedo empuja las letras que tiene a menos de', en: 'a finger pushes the letters within' }),
      F('push', 'number', CLOTH.push, { min: 0, es: 'con esta fuerza', en: 'this hard' }),
      F('take', 'number', 3.1623, { min: 0, es: 'y coge una letra que esté a menos de tantas casillas', en: 'and takes a letter within so many cells' })
    ]
  },
  coil: {
    es: 'algo le da vueltas dejando un rastro', en: 'something goes round it and leaves a trail', make: coil, always: true, pointer: false, sums: true,
    note: { es: 'el texto tiene que ser un dibujo de letras', en: 'the text has to be a picture of letters' },
    fields: [
      F('at', 'number', 0, { min: 0, es: 'vueltas que lleva dadas', en: 'turns it has gone' }),
      F('radius', 'number', 7, { min: 0, es: 'se aparta del centro tantas casillas', en: 'it swings so many cells from the middle' }),
      F('rise', 'number', 4, { min: 0, es: 'y sube tantas líneas cada vuelta', en: 'and climbs so many lines a turn' }),
      F('half', 'number', 4, { min: 0, es: 'por detrás, la columna lo tapa hasta tantas casillas del centro', en: 'behind, the column hides it up to so many cells from the middle' }),
      F('step', 'number', 48, { min: 1, es: 'marcas de rastro por vuelta', en: 'marks of trail a turn' }),
      F('head', 'word', '(@)', { es: 'lo que da vueltas', en: 'what goes round' }), F('headTone', 'word', '', { es: 'con el tono', en: 'in the tone' }),
      F('front', 'word', '~', { es: 'su rastro por delante', en: 'its trail in front' }), F('frontTone', 'word', '', { es: 'con el tono', en: 'in the tone' }),
      F('back', 'word', '.', { es: 'y por detrás', en: 'and behind' }), F('backTone', 'word', '', { es: 'con el tono', en: 'in the tone' })
    ]
  },
  follow: {
    es: 'algo suyo va a donde diga una suma, como lo lleva una página web', en: 'something of it goes where a sum says, as a web page takes it', make: follow, always: true, pointer: false, sums: true,
    fields: [
      F('prop', 'choice', 'opacity', { options: Object.keys(PROPS).filter(k => PROPS[k].kind === 'number'), from: 'PROPS', es: 'qué', en: 'what' }),
      F('to', 'number', 1, { es: 'va a', en: 'goes to' }),
      F('s', 'number', 0.22, { min: 0, unit: 's', es: 'en', en: 'in' }),
      F('curve', 'choice', 'ease', { options: Object.keys(EASES), es: 'cómo llega', en: 'how it gets there' })
    ]
  },
  jumble: {
    es: 'cambia de palabra pasando por un revoltijo de letras', en: 'it turns into another word through a jumble of letters', make: jumble, always: true, pointer: false, sums: true,
    fields: [
      F('to', 'text', '', { es: 'lo que tiene que decir', en: 'what it is to say' }),
      F('s', 'number', 0.82, { min: 0, unit: 's', es: 'tarda en cambiar', en: 'a change takes' }),
      F('keep', 'number', 0.2, { min: 0, max: 1, es: 'cada letra es ya la buena una de cada tantas veces', en: 'each letter is already the right one this share of the time' }),
      F('pool', 'word', 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZáéíóúñ0123456789', { es: 'y si no, una de estas', en: 'and else one of these' }),
      F('dim', 'number', 0.75, { min: 0, max: 1, es: 'mientras cambia, su opacidad', en: 'while it changes, its opacity' }),
      F('bob', 'number', 0.04, { min: 0, unit: 'm', es: 'y sus letras suben y bajan', en: 'and its letters bob by' }),
      F('beat', 'number', 0.05, { min: 0.001, unit: 's', es: 'una vuelta de onda cada 6,28 veces', en: 'a turn of the wave every 6.28 times' }),
      F('ease', 'number', 0.25, { min: 0, unit: 's', es: 'la opacidad y el vaivén llegan en', en: 'the opacity and the bob get there in' }),
      F('tight', 'number', 0.005, { unit: 'm', es: 'sus letras, más juntas', en: 'its letters, closer by' }),
      F('done', 'word', '', { es: 'avisa al acabar', en: 'it calls out when it is done' })
    ]
  },
  pull: {
    es: 'se le sacan palabras con la mano', en: 'words are taken out of it with the hand', make: pull, always: true, sums: true,
    fields: [
      F('words', 'long', '', { es: 'las palabras que se dejan coger (vacío: todas)', en: 'the words that can be taken (empty: all of them)' }),
      F('margin', 'number', 0.3, { min: 0, unit: 'm', es: 'la palabra vuelve a su sitio si se suelta dentro de su silueta, metida hacia dentro', en: 'a word goes back if let go inside its outline, drawn in by' }),
      F('wide', 'number', 1, { min: 0.01, unit: '×', es: 'con la silueta estirada a lo ancho', en: 'with the outline stretched across' }),
      F('tall', 'number', 1, { min: 0.01, unit: '×', es: 'y a lo alto', en: 'and down' }),
      F('fade', 'number', 0.35, { min: 0, unit: 's', es: 'si no, se desvanece en', en: 'else it fades in' }),
      F('taken', 'word', '', { es: 'avisa al cogerla', en: 'it calls out when one is taken' }),
      F('gone', 'word', '', { es: 'y al tirarla', en: 'and when one is thrown away' })
    ]
  }
};
// a part's mechanic with every field it leaves out at its default (a text in a field of numbers is a sum: kept
// where the mechanic works sums out)
const filled = d => { const M = MECHANICS[d?.type]; return M ? { ...Object.fromEntries(M.fields.map(f => [f.key, f.def])), ...Object.fromEntries(M.fields.filter(f => (typeof d[f.key] === 'number' && Number.isFinite(d[f.key])) || (typeof d[f.key] === 'string' && (f.kind !== 'number' || M.sums === true))).map(f => [f.key, d[f.key]])) } : null; };
export const newMechanic = type => { const M = MECHANICS[type]; return M ? { type, ...Object.fromEntries(M.fields.map(f => [f.key, f.def])) } : null; };

export function createMechanics(io) {
  const made = new Map(); // type → what runs it on this page (made when a text first needs it)
  let ticks = 0, counted = -1;
  const does = id => { const c = io.part(id); return c && c.graphic?.visible !== false && Array.isArray(c.ttDoes) ? c.ttDoes : []; };
  const get = type => { let m = made.get(type); if (!m && MECHANICS[type]) made.set(type, m = MECHANICS[type].make(io, ticks)); return m; };
  // the texts that do something without being touched: looked for as the page starts, and again when it has more or fewer texts
  function always() {
    const ids = io.ids();
    if (ids.length === counted) return;
    counted = ids.length;
    for (const id of ids) { const list = io.part(id)?.ttDoes; if (Array.isArray(list)) for (const d of list) if (MECHANICS[d?.type]?.always) get(d.type).add?.(id, filled(d)); }
  }
  return {
    // the page has just started
    start() { made.clear(); ticks = 0; counted = -1; always(); },
    press(e) {
      for (const m of made.values()) m.pressed?.(e);
      if (e.part) for (const d of does(e.part)) { const o = filled(d), m = o && get(d.type); if (m?.press) m.press(e, o); }
    },
    move(e) { for (const m of made.values()) m.moved?.(e); },
    release(e) { for (const m of made.values()) m.release(e); },
    // a tick: before the blocks run (its clock has moved on), and after them
    ahead(dt) { always(); for (const m of made.values()) m.ahead?.(dt); },
    tick(dt) { always(); for (const m of made.values()) m.tick(dt); ticks++; },
    // the page has just started and its blocks have set it up
    settle() { always(); for (const m of made.values()) m.settle?.(); },
    // does this text answer a finger by one of these? (the pointer is a hand over it)
    // (px: where on the screen, when the one who asks knows: a mechanic may make it a hand over part of the text only)
    answers: (id, px = null) => does(id).some(d => { const M = MECHANICS[d?.type]; if (!M || M.pointer === false) return false; const m = made.get(d.type); return m?.hand && px ? m.hand(id, px) : true; }),
    debug: all => Object.fromEntries([...made].map(([k, m]) => [k, m.debug(all)]))
  };
}
