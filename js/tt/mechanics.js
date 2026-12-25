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
// A press is { part, pointer, px: { x, y }, button, touch }, as the stage tells it; a move, { pointer, px, down, touch }.
// What runs a mechanic on a page: { press(e, fields)?, pressed(e)?, moved(e)?, add(id, fields)?, release(e), tick(dt), debug(all) }.
// press: a finger on a text that does it; pressed: a finger anywhere on the page; moved: a finger or the mouse
// that moves anywhere on it, pressed or not, each time the page hears it; add: a text that does it from the
// start, without being touched (the table says which: `always`).
//
// Pure: no DOM.

import { createBoxes } from './boxes.js';
import { createCloth, CLOTH } from './cloth.js';
import { EASES, bezier } from './ease.js';
import { F } from './rules.js';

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

// ── every mechanic there is ──
// always: it runs from the moment the page starts, not from a press. pointer: false, the pointer is not a hand over it.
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
  }
};
// a part's mechanic with every field it leaves out at its default
const filled = d => { const M = MECHANICS[d?.type]; return M ? { ...Object.fromEntries(M.fields.map(f => [f.key, f.def])), ...Object.fromEntries(M.fields.filter(f => typeof d[f.key] === 'number' && Number.isFinite(d[f.key])).map(f => [f.key, d[f.key]])) } : null; };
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
    tick(dt) { always(); for (const m of made.values()) m.tick(dt); ticks++; },
    // does this text answer a finger by one of these? (the pointer is a hand over it)
    answers: id => does(id).some(d => MECHANICS[d?.type] && MECHANICS[d.type].pointer !== false),
    debug: all => Object.fromEntries([...made].map(([k, m]) => [k, m.debug(all)]))
  };
}
