// body-host.js — runs a page's draw scenes (scenes kept in the draw editor's own layout: js/world-doc.js,
// drawFrame) inside a letter world, and draws them.
//
// The pieces are ports of the draw engine (with its author's permission), each checked against the original
// code: js/letter-bodies.js (the solver), js/body-physics.js (scene → bodies and joints, and back),
// js/body-systems.js (controls, dragging, forces, sensors, sound…), js/body-shapes.js (collider shapes).
// This file is the glue a scene needs:
//   const host = createBodyHost({ world, audio });           // world: a letter world (js/letter-world.js) or null
//   host.load(resolveWorld(doc).entities.filter(e => e.draw), doc.assets);
//   host.setStage(k, ox, oy, W, H);                           // sketch units → CSS px (stageFit), and the view's size
//   each tick: host.tick(dt, pointers)                        // pointers: [{ id, x, y, down }] in CSS px
//   each frame: host.draw(g, { look: 'original' | 'ink', ink, lineWidth, dpr })
// audio: { ctx: () => AudioContext | null, muted: () => boolean }.
// His world is metres with y up. All the draw scenes of a page live in ONE such world (the page's body
// frame: the first scene's own frame; the others are moved, turned and scaled into it), so their
// bodies meet each other, and through the letter world they meet the letters.

import { createBodySolver, convexContact } from './letter-bodies.js';
import { createPhysics, ropeJoints, smoothRun } from './body-physics.js';
import { createSystems } from './body-systems.js';
import { drawFrame, drawEntityMat, matMul, matApply, matInvert, IDENTITY } from './world-doc.js';
import { renameDrawEntities } from './draw-upgrade.js';
import { loadSound } from './draw-store.js';
import { createDeformer, similarityMatrix } from './body-deform.js';
import { pointOnInk } from './body-systems.js';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const css = (c, mul = 1) => `rgba(${Math.round(255 * num(c?.[0], 0))},${Math.round(255 * num(c?.[1], 0))},${Math.round(255 * num(c?.[2], 0))},${(num(c?.[3], 1) * mul).toFixed(3)})`;

// a similarity (move, turn, one scale) out of a 2×3 matrix that maps his frame to his frame
function similarity(m) {
  const s = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1, a = Math.atan2(m[1], m[0]);
  return { s, turn: a * 180 / Math.PI, cos: Math.cos(a), sin: Math.sin(a), x: m[4], y: m[5] };
}
// moves one of his entities into another place of his world (what his own `instance` does, plus a scale)
function placeEntity(ent, f) {
  if (f.s === 1 && f.turn === 0 && f.x === 0 && f.y === 0) return ent;
  const move = p => ({ x: f.x + f.s * (f.cos * num(p?.x) - f.sin * num(p?.y)), y: f.y + f.s * (f.sin * num(p?.x) + f.cos * num(p?.y)) });
  const spin = p => ({ x: f.cos * num(p?.x) - f.sin * num(p?.y), y: f.sin * num(p?.x) + f.cos * num(p?.y) });
  const c = { ...ent.components };
  if (c.transform) c.transform = { ...c.transform, pos: move(c.transform.pos), rotation: num(c.transform.rotation) + f.turn, scale: num(c.transform.scale, 1) * f.s };
  if (c.viewport?.rect) c.viewport = { ...c.viewport, rect: { center: move(c.viewport.rect.center), size: { x: num(c.viewport.rect.size?.x, 1) * f.s, y: num(c.viewport.rect.size?.y, 1) * f.s } } };
  if (c.line?.points && !c.transform) c.line = { ...c.line, points: c.line.points.map(move), ...(c.line.width != null ? { width: c.line.width * f.s } : {}) };
  if (c.rope) {
    const g = c.transform ? p => { const q = spin(p); return { x: q.x * f.s, y: q.y * f.s }; } : move, r = { ...c.rope };
    if (r.points) r.points = r.points.map(g);
    if (r.pose) r.pose = r.pose.map(s => ({ ...s, pos: g(s.pos), rotation: num(s.rotation) + f.turn }));
    for (const k of ['radius', 'length', 'segmentLength']) if (typeof r[k] === 'number') r[k] *= f.s;
    c.rope = r;
  }
  if (c.pinJoint?.parts) c.pinJoint = { ...c.pinJoint, parts: c.pinJoint.parts.map(p => (p.body ? p : { ...p, at: move(p.at), ...(p.angle != null ? { angle: p.angle + f.turn } : {}) })) };
  if (c.link) { const l = { ...c.link }; for (const k of ['length', 'min', 'max']) if (typeof l[k] === 'number') l[k] *= f.s; c.link = l; }
  if (c.forceSource) { const fs = { ...c.forceSource }; if (fs.target === undefined && fs.at) fs.at = move(fs.at); if (fs.space !== 'local' && fs.force) fs.force = spin(fs.force); c.forceSource = fs; }
  return { ...ent, components: c };
}

const DARK = [0.0667, 0.0667, 0.0667, 1];
// a plain shape (circle, box, capsule, polygon, line) as a path in its entity's own frame
function shapePath(c) {
  const p = new Path2D(), RAD = Math.PI / 180;
  if (c.circle) { p.arc(num(c.circle.offset?.x), num(c.circle.offset?.y), Math.max(0, num(c.circle.radius, 0.1)), 0, Math.PI * 2); return p; }
  if (c.box) {
    const w = num(c.box.width, 0.2) / 2, h = num(c.box.height, 0.2) / 2, a = num(c.box.rotation) * RAD, co = Math.cos(a), si = Math.sin(a), ox = num(c.box.offset?.x), oy = num(c.box.offset?.y);
    [[-w, -h], [w, -h], [w, h], [-w, h]].forEach(([x, y], i) => (i ? p.lineTo(ox + co * x - si * y, oy + si * x + co * y) : p.moveTo(ox + co * x - si * y, oy + si * x + co * y)));
    p.closePath(); return p;
  }
  if (c.capsule) {
    const l = num(c.capsule.length, 0.1) / 2, r = Math.max(0, num(c.capsule.radius, 0.05)), a = num(c.capsule.rotation) * RAD, co = Math.cos(a), si = Math.sin(a), ox = num(c.capsule.offset?.x), oy = num(c.capsule.offset?.y);
    p.arc(ox + co * l, oy + si * l, r, a - Math.PI / 2, a + Math.PI / 2); p.arc(ox - co * l, oy - si * l, r, a + Math.PI / 2, a + Math.PI * 1.5); p.closePath(); return p;
  }
  const pts = c.polygon?.points || c.line?.points;
  if (!Array.isArray(pts) || pts.length < 2) return null;
  const starts = c.polygon?.starts?.length ? [0, ...c.polygon.starts.filter(n => n > 0)] : [0];
  for (let i = 0; i < starts.length; i++) {
    const a = starts[i], b = i + 1 < starts.length ? starts[i + 1] : pts.length;
    if (b - a < 2) continue;
    p.moveTo(pts[a].x, pts[a].y);
    for (let j = a + 1; j < b; j++) p.lineTo(pts[j].x, pts[j].y);
    if (c.polygon || c.line.closed) p.closePath();
  }
  return p;
}

// a circle's, box's or capsule's path is the same until one of its numbers changes: kept with those numbers
// (a polygon or a line is built each time: looking through its points costs what building it does)
const shapes = new WeakMap();
function keptShape(c) {
  const s = c.circle || c.box || c.capsule;
  if (!s) return shapePath(c);
  const kind = c.circle ? 0 : c.box ? 1 : 2, a = kind === 0 ? s.radius : kind === 1 ? s.width : s.length, b = kind === 0 ? 0 : kind === 1 ? s.height : s.radius;
  const r = s.rotation, x = s.offset?.x, y = s.offset?.y;
  let k = shapes.get(s);
  if (!k || k.kind !== kind || k.a !== a || k.b !== b || k.r !== r || k.x !== x || k.y !== y) shapes.set(s, k = { kind, a, b, r, x, y, path: shapePath(c) });
  return k.path;
}

// ── sound: his player. A sound is a clip, or an audio event: one of a few clips (never the same twice
// running), its own volume (dB) and rate, each with a little chance. At most 32 at once. ──
const GAIN_FLOOR = -60, VOICES = 32, GLIDE = 0.02;
const clamp01 = v => Math.max(0, Math.min(1, v));
const dbToGain = db => (db <= GAIN_FLOOR ? 0 : 10 ** (Math.min(db, 0) / 20));
const dbToSlider = db => clamp01(1 - db / GAIN_FLOOR), sliderToDb = v => GAIN_FLOOR * (1 - clamp01(v));
const jitter = (value, fallback, range, lo, hi) => Math.min(hi, Math.max(lo, (Number.isFinite(value) ? value : fallback) + (Math.random() - 0.5) * num(range, 0)));
// A clip's bytes are in the asset (content.data, base64: his files) or in this browser's store (content.store:
// added in the editor, js/draw-store.js). Bytes that are not here: that play is silent.
export function makeSound(audio, assetOf) {
  const bags = new Map(), buffers = new Map(), voices = new Map();
  let handles = 0, played = 0, out = null, outCtx = null, started = 0, last = null; // started, last: for tests
  const ctxNow = () => { const c = audio?.ctx?.() || null; if (c && c !== outCtx) { outCtx = c; out = c.createGain(); out.connect(c.destination); } return c; };
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  function pick(key, clips) { // a shuffled bag, refilled when empty, whose first is never the last one played
    if (!clips.length) { bags.delete(key); return undefined; }
    const old = bags.get(key), bag = old && same(old.of, clips) ? old : { of: [...clips], left: [], last: old?.last };
    if (!bag.left.length) {
      const r = [...clips];
      for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
      if (r.length > 1 && r[0] === bag.last) { const j = 1 + Math.floor(Math.random() * (r.length - 1)); [r[0], r[j]] = [r[j], r[0]]; }
      bag.left = r;
    }
    const clip = bag.left.shift();
    bag.last = clip; bags.set(key, bag);
    return clip;
  }
  function resolve(ref) {
    const a = assetOf(ref);
    if (a?.kind === 'sound') return { clip: ref, gain: 1, rate: 1 };
    if (a?.kind !== 'audioEvent') return null;
    const ev = a.content || {}, clip = pick(ref, Array.isArray(ev.clips) ? ev.clips : []);
    if (clip === undefined || assetOf(clip)?.kind !== 'sound') return null;
    return { clip, gain: dbToGain(sliderToDb(jitter(dbToSlider(num(ev.volume, 0)), 1, ev.volumeRange, 0, 1))), rate: 2 ** jitter(num(ev.rate, 1) > 0 ? Math.log2(num(ev.rate, 1)) : 0, 0, ev.rateRange, -3, 3) };
  }
  function buffer(clip, ctx) {
    let b = buffers.get(clip);
    if (b) return b;
    const { data, store } = assetOf(clip)?.content || {};
    b = { buf: null, ready: null };
    const decode = bytes => ctx.decodeAudioData(bytes.buffer).then(x => { b.buf = x; return x; }, () => null);
    buffers.set(clip, b);
    // (decoding takes the array for itself: the store's own copy stays whole)
    if (!data && store) b.ready = loadSound(store).then(bytes => decode(bytes.slice()), () => { if (buffers.get(clip) === b) buffers.delete(clip); return null; }); // not here: asked again next time
    else try { const bin = atob(String(data || '')), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); b.ready = decode(bytes); }
    catch (_) { b.ready = Promise.resolve(null); }
    return b;
  }
  function start(h, v, buf, ctx) {
    const gain = ctx.createGain(), src = ctx.createBufferSource();
    gain.gain.value = v.gain; gain.connect(out);
    src.buffer = buf; src.loop = v.loop; src.playbackRate.value = v.rate; src.connect(gain);
    src.onended = () => { if (voices.get(h) === v) voices.delete(h); };
    src.start(); v.src = src; v.node = gain;
    started++; last = { clip: v.clip, gain: v.gain, rate: v.rate, seconds: buf.duration };
  }
  function stop(h) { const v = voices.get(h); if (!v) return; voices.delete(h); try { v.src?.stop(); } catch (_) {} }
  function room() { // 32 voices: a new one takes the place of the oldest that does not loop
    if (voices.size < VOICES) return true;
    let old, least = Infinity;
    for (const [h, v] of voices) if (!v.loop && v.order < least) { old = h; least = v.order; }
    if (old === undefined) return false;
    stop(old); return true;
  }
  return {
    play(ref, o = {}) {
      const ctx = ctxNow(); if (!ctx) return 0;
      const what = resolve(ref); if (!what || !room()) return 0;
      const h = ++handles, v = { clip: what.clip, loop: !!o.loop, scale: what, gain: num(o.volume, 1) * what.gain, rate: num(o.rate, 1) * what.rate, order: ++played };
      voices.set(h, v);
      const b = buffer(what.clip, ctx);
      if (b.buf) start(h, v, b.buf, ctx);
      else b.ready.then(buf => { if (voices.get(h) !== v) return; if (buf) start(h, v, buf, ctx); else voices.delete(h); });
      return h;
    },
    set(h, o) {
      const v = voices.get(h); if (!v || !outCtx) return;
      const t = outCtx.currentTime;
      if (o.volume !== undefined) { v.gain = num(o.volume, 1) * v.scale.gain; v.node?.gain.setTargetAtTime(v.gain, t, GLIDE); }
      if (o.rate !== undefined) { v.rate = num(o.rate, 1) * v.scale.rate; v.src?.playbackRate.setTargetAtTime(v.rate, t, GLIDE); }
    },
    stop, playing: h => voices.has(h),
    stats: () => ({ started, voices: voices.size, last }),
    sync() { if (out) { const g = audio?.muted?.() ? 0 : 1; if (out.gain.value !== g) out.gain.value = g; } },
    clear() { for (const h of [...voices.keys()]) stop(h); bags.clear(); buffers.clear(); }
  };
}

export function createBodyHost({ world = null, audio = null, onRestart = null } = {}) {
  const solver = createBodySolver();
  // his physics asks its solver for one step a tick. With a letter world, that step IS the world's tick:
  // particles and bodies share its substeps (js/letter-world.js, bodyTick).
  const stepper = {
    sync: s => solver.sync(s), teleport: (id, pos) => solver.teleport(id, pos), reset: () => solver.reset(),
    impacts: () => solver.impacts(), overlaps: () => solver.overlaps(),
    step: (state, dt, gravity, forces, torques) => {
      // a script that listens for hits (his `impacts` passes): the solver is asked to report them
      if (impactsOn.length && Object.values(scene.entities).some(e => impactsOn.some(n => e.components[n] !== undefined))) state.watchImpacts = true;
      return world ? world.bodyTick(solver, state, dt, gravity, forces, torques) : solver.step(state, dt, gravity, forces, torques);
    }
  };
  if (world) world.bodyContact = convexContact;
  const physics = createPhysics({ solver: stepper });
  let scene = { entities: {} }, settings = {}, assets = {}, start = null, items = [];
  let pageM = IDENTITY, stageM = IDENTITY, toPx = IDENTITY, toWorld = IDENTITY, pxPerMetre = 100, viewW = 1, viewH = 1;
  let view = { mode: 'fit', background: [1, 1, 1, 1] }, camId = null, camBox = null; // the page's own frame (a whole scene opened as the page)
  let order = [], orderSig = '', lastResult = { impacts: [], overlaps: [] }, restartAsked = false, mouseAt = { x: 0, y: 0 };
  // scene scripts: makes the scripts of one run (js/body-scripts.js), asked again at every restart
  let scriptSource = null, scriptRun = 0, pending = false, impactsOn = [];
  const paths = new Map(); // drawing asset → [{ path: Path2D, color }]
  const sound = makeSound(audio, id => assets[id]);

  // parts whose drawing bends (his `deformable`, js/body-deform.js); how, unless the scene says, is his way
  // (the solver state a pin's or a link's place is read from: the scene does not change while it is drawn, so
  // one frame builds it once for all its bending parts; outside a frame it is built each time it is asked)
  let drawing = null; // { state } while draw() runs
  const stateNow = sc => (drawing && sc === scene ? (drawing.state ||= physics.build(sc, settings)) : physics.build(sc, settings));
  const deformer = createDeformer({ stateOf: stateNow, assetOf: id => assets[id] });
  const bendOf = (sc, id) => deformer.bend(sc, id, settings.anchorWeights);
  const systems = createSystems({
    inkAt: (sc, id, p) => pointOnInk(sc, id, p, ref => assets[ref], bendOf(sc, id)),
    physics: { step: (sc, st, dt, env) => (lastResult = physics.step(sc, st, dt, { ...env, aspect: camId ? viewW / viewH : undefined }) || lastResult) },
    audio: audio && sound,
    assets: id => assets[id],
    scenes: id => { for (const it of items) { const sc = it.draw?.scenes?.[id]; if (sc) return sc; } return undefined; },
    onRestart: () => { restartAsked = true; },
    onSpawn: () => { orderSig = ''; }
  });

  // ── the live scene: every draw scene's entities in one world of his ──
  function load(drawItems, docAssets) {
    // the page's own scene first (its frame is the page's); the scenes placed on it after
    items = [...(drawItems || [])].sort((a, b) => (a.scenePath ? 1 : 0) - (b.scenePath ? 1 : 0));
    assets = docAssets || {}; paths.clear(); sound.clear();
    const first = items[0];
    camId = null; camBox = null;
    pageM = first ? matMul(first.m, drawFrame(first.draw)) : IDENTITY; // his metres → sketch units, for the whole page
    view = first?.draw?.view || view;
    settings = { ...(isObj(first?.draw?.settings) ? first.draw.settings : {}) };
    const inv = matInvert(pageM), entities = {};
    items.forEach((it, i) => {
      const d = it.draw, src = structuredClone(d.scenes?.[d.root]?.entities || {});
      const f = similarity(matMul(inv, matMul(it.m, drawFrame(d))));
      const near = (v, t) => Math.abs(v - t) < 1e-9;
      if (near(f.s, 1)) f.s = 1; if (near(f.turn, 0)) { f.turn = 0; f.cos = 1; f.sin = 0; } if (near(f.x, 0)) f.x = 0; if (near(f.y, 0)) f.y = 0;
      // the page's own scene keeps its frame (its camera and its walls at the screen's edges);
      // a scene placed on a page is an object there: no frame of its own
      const own = i === 0 && !it.scenePath;
      if (!own) for (const e of Object.values(src)) for (const k of ['viewport', 'boundary', 'follow']) delete e.components[k];
      const named = i === 0 ? src : renameDrawEntities(src, id => `${it.path}:${id}`);
      for (const [id, e] of Object.entries(named)) entities[id] = placeEntity(e, f);
      if (own) { camId = Object.keys(src).find(id => src[id].components.viewport) || null; camBox = Array.isArray(d.box) ? d.box : null; }
    });
    start = { entities };
    restart();
  }
  function restart() {
    scene = structuredClone(start || { entities: {} });
    physics.reset(); systems.reset(); solver.reset(); orderSig = ''; restartAsked = false;
    frame();
    loadScripts();
  }
  // the run waits for its scripts, so their `start` is on its first tick
  function loadScripts() {
    const run = ++scriptRun;
    systems.scripts(null); impactsOn = []; pending = Boolean(scriptSource);
    scriptSource?.().then(program => { if (run !== scriptRun) return; systems.scripts(program); impactsOn = program?.impactsOn || []; pending = false; },
      e => { console.warn('scene scripts:', e); if (run === scriptRun) pending = false; });
  }
  // () => Promise of a compiled program, or null for none. The scene starts over, with or without.
  function scripts(source) { scriptSource = source; if (start) restart(); } // before load: load restarts
  // sketch units → CSS px (the stage) and the view's size in CSS px
  function setStage(k, ox, oy, W = viewW, H = viewH) { stageM = [k, 0, 0, k, ox, oy]; viewW = Math.max(1, W); viewH = Math.max(1, H); frame(); }
  // his metres → CSS px and back, through the page's frame as it is now: a frame that follows something
  // (his `follow`) or was resized by a control moves the whole picture, as his own camera does
  const zoomOf = (mode, w, h) => { const sx = viewW / Math.max(w, 0.01), sy = viewH / Math.max(h, 0.01); return mode === 'width' ? sx : mode === 'height' ? sy : mode === 'fill' ? Math.max(sx, sy) : Math.min(sx, sy); };
  function frame() {
    let m = matMul(stageM, pageM);
    const vp = camId && scene.entities[camId]?.components.viewport, r = vp?.rect;
    if (r && camBox) {
      const c0x = (camBox[0] + camBox[2]) / 2, c0y = (camBox[1] + camBox[3]) / 2, cx = num(r.center?.x), cy = num(r.center?.y);
      const f = zoomOf(vp.mode, num(r.size?.x, 1), num(r.size?.y, 1)) / zoomOf(view.mode, camBox[2] - camBox[0], camBox[3] - camBox[1]);
      if (cx !== c0x || cy !== c0y || Math.abs(f - 1) > 1e-12) m = matMul(m, [f, 0, 0, f, c0x - cx * f, c0y - cy * f]);
    }
    toPx = m; toWorld = matInvert(m);
    pxPerMetre = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
    if (world) world.bodyFrame = { toPx, toWorld, unit: pxPerMetre };
  }

  // ── one tick: his systems in his order, physics among them ──
  function tick(dt = 1 / 60, pointers = []) {
    drawing = null;
    if (pending) return lastResult;
    frame(); // pointers are read through the frame as it is before the tick
    sound.sync();
    // with no pointer on the page the mouse is where it last was (the page's top left corner before any)
    if (pointers.length) mouseAt = { x: pointers[0].x, y: pointers[0].y };
    const input = { pointers: pointers.map(p => { const q = matApply(toWorld, p.x, p.y); return { id: p.id, x: q.x, y: q.y, down: !!p.down }; }), mouse: matApply(toWorld, mouseAt.x, mouseAt.y) };
    systems.tick(scene, settings, input, dt);
    if (restartAsked) { restart(); onRestart?.(); }
    return lastResult;
  }

  // ── drawing ──
  function facesOf(assetId) {
    let list = paths.get(assetId);
    if (list) return list;
    list = pathsOf(assets[assetId]);
    paths.set(assetId, list);
    return list;
  }
  function pathsOf(asset) {
    const list = [];
    for (const layer of asset?.content?.layers || []) for (const face of layer?.faces || []) {
      const pts = face?.area?.points || [], starts = face?.area?.contours?.length ? face.area.contours : [0], path = new Path2D();
      for (let i = 0; i < starts.length; i++) {
        const a = starts[i], b = i + 1 < starts.length ? starts[i + 1] : pts.length;
        if (b - a < 2) continue;
        path.moveTo(pts[a].x, pts[a].y);
        for (let j = a + 1; j < b; j++) path.lineTo(pts[j].x, pts[j].y);
        path.closePath();
      }
      // a brush line drawn in our editor keeps its middle line (face.spine, js/draw-pen.js): the ink look
      // draws that, one stroke, where it would otherwise draw the line's outline, two
      let line = null;
      const spine = Array.isArray(face?.spine) ? face.spine : [];
      if (spine.length > 1) { line = new Path2D(); line.moveTo(spine[0].x, spine[0].y); for (let j = 1; j < spine.length; j++) line.lineTo(spine[j].x, spine[j].y); }
      list.push({ path, color: face?.color || [0, 0, 0, 1], line });
    }
    return list;
  }
  // a bending part's faces: built again only when its anchors have moved (the deformer then gives a new one)
  function bentFaces(bend) {
    return (bend.paths ||= bend.faces.map(({ rings, color, spine }) => {
      const path = new Path2D();
      for (const ring of rings) {
        if (ring.length < 2) continue;
        path.moveTo(ring[0].x, ring[0].y);
        for (let j = 1; j < ring.length; j++) path.lineTo(ring[j].x, ring[j].y);
        path.closePath();
      }
      let line = null;
      if (spine) { line = new Path2D(); line.moveTo(spine[0].x, spine[0].y); for (let j = 1; j < spine.length; j++) line.lineTo(spine[j].x, spine[j].y); }
      return { path, color, line };
    }));
  }
  // what is drawn, back to front (his `graphic.order`; equal orders keep the scene's own order)
  function drawOrder() {
    const ids = Object.keys(scene.entities), sig = ids.length + ':' + ids[ids.length - 1];
    if (sig === orderSig) return order;
    orderSig = sig;
    order = ids.filter(id => { const c = scene.entities[id].components; return c.graphic && (c.drawing || c.filled || c.ropeLine); })
      .map((id, i) => ({ id, i, o: num(scene.entities[id].components.graphic.order, num(scene.entities[id].components.drawing?.order, 0)) }))
      .sort((a, b) => a.o - b.o || a.i - b.i).map(x => x.id);
    return order;
  }
  // g: a 2D context whose transform is CSS px → device px (the caller's dpr scale). look: 'original' = his
  // colours and fills; 'ink' = the page's ink, one line round every face, nothing filled (house style).
  // view: the editor's own zoom and pan over the page (a matrix in CSS px); hidden: ids it does not show while editing
  // drag: what a drag of the editor's tools shows meanwhile, nothing of the scene is changed:
  //   move: ids drawn `by` (CSS px) from where they are, and left where they are `ghost` times as strong (0: not)
  //   faces: id → a drawing asset shown in place of the part's own (a line or a shape being reshaped)
  function draw(g, { look = 'original', ink = '#4a4a4a', lineWidth = 1.2, dpr = 1, view = null, hidden = null, drag = null } = {}) {
    frame();
    const seen = view ? matMul(view, toPx) : toPx;
    const base = [dpr * seen[0], dpr * seen[1], dpr * seen[2], dpr * seen[3], dpr * seen[4], dpr * seen[5]];
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    drawing = { state: null };
    const one = (id, base, fade) => {
      const c = scene.entities[id]?.components, gr = c?.graphic;
      if (!c || gr.visible === false || hidden?.has(id)) return;
      const alpha = num(gr.opacity, 1) * fade; if (alpha <= 0) return;
      const shown = drag?.faces?.get(id);
      const t = c.transform, bend = c.deformable && c.drawing ? bendOf(scene, id) : undefined;
      // (anchors that agree on one move, turn and size move the whole picture instead of bending it)
      const under = bend?.rigid ? matMul(base, similarityMatrix(bend.rigid)) : base, m = t ? matMul(under, drawEntityMat(t)) : under;
      g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      const scale = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
      if (c.drawing) {
        const tint = gr.tint;
        for (const f of shown ? pathsOf(shown) : bend?.faces ? bentFaces(bend) : facesOf(c.drawing.asset)) {
          if (look === 'ink') { g.strokeStyle = ink; g.globalAlpha = alpha; g.lineWidth = lineWidth * dpr / scale; g.stroke(f.line || f.path); }
          else { const col = tint ? [f.color[0] * num(tint[0], 1), f.color[1] * num(tint[1], 1), f.color[2] * num(tint[2], 1), num(f.color[3], 1) * num(tint[3], 1)] : f.color; g.fillStyle = css(col, alpha); g.fill(f.path, 'nonzero'); }
        }
      }
      if (c.filled && !c.drawing) { // a plain shape drawn as it collides
        const path = keptShape(c);
        if (path) {
          g.globalAlpha = look === 'ink' ? alpha : fade;
          if (look === 'ink') { g.strokeStyle = ink; g.lineWidth = lineWidth * dpr / scale; g.stroke(path); }
          else if (c.line && !c.line.closed) { g.strokeStyle = css(c.filled.color || DARK, alpha); g.lineWidth = Math.max(0, num(c.line.width, 0.008)); g.stroke(path); }
          else { g.fillStyle = css(c.filled.color || DARK, alpha); g.fill(path, 'nonzero'); if (c.line) { g.strokeStyle = g.fillStyle; g.lineWidth = Math.max(0, num(c.line.width, 0.008)); g.stroke(path); } }
        }
      }
      if (c.ropeLine && c.rope) { // a rope: a line through the ends of its segments, as thick as it collides (plus its padding)
        // the segments are kept from the rope's own place and in its own size (before it has played: as it was laid out),
        // so the run is put at the rope's place and size, then rounded into a curve through the joints by `smooth`
        const sc = Math.max(0, num(t?.scale, 1)), ox = num(t?.pos?.x), oy = num(t?.pos?.y);
        const run = smoothRun(ropeJoints(c.rope).map(p => ({ x: ox + sc * p.x, y: oy + sc * p.y })), num(c.ropeLine.smooth, 1));
        if (run.length > 1) {
          const w = 2 * Math.max(0, num(c.rope.radius, 0.01) + num(c.ropeLine.padding, 0)) * sc;
          g.setTransform(base[0], base[1], base[2], base[3], base[4], base[5]);
          g.beginPath(); g.moveTo(run[0].x, run[0].y);
          for (let i = 1; i < run.length; i++) g.lineTo(run[i].x, run[i].y);
          g.globalAlpha = alpha;
          if (look === 'ink') { g.strokeStyle = ink; g.lineWidth = lineWidth * dpr / (Math.sqrt(Math.abs(base[0] * base[3] - base[1] * base[2])) || 1); }
          else { g.strokeStyle = css(c.ropeLine.color || DARK); g.lineWidth = w; }
          g.stroke(); g.globalAlpha = 1;
        }
      }
      g.globalAlpha = 1;
    };
    const by = drag?.move && [...base.slice(0, 4), base[4] + dpr * drag.by.x, base[5] + dpr * drag.by.y];
    for (const id of drawOrder()) {
      if (!by || !drag.move.has(id)) { one(id, base, 1); continue; }
      one(id, base, drag.ghost);
      one(id, by, 1);
    }
    drawing = null;
    g.restore();
  }

  // what is under a point (CSS px): the topmost drawn entity whose collider or drawing holds it (the editor)
  function pick(x, y, g) {
    const ids = drawOrder();
    for (let i = ids.length - 1; i >= 0; i--) {
      const c = scene.entities[ids[i]].components; if (!c.drawing || !c.transform) continue;
      const bend = c.deformable ? bendOf(scene, ids[i]) : undefined; // picked where it is drawn
      const q = matApply(matInvert(matMul(bend?.rigid ? matMul(toPx, similarityMatrix(bend.rigid)) : toPx, drawEntityMat(c.transform))), x, y);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      const hit = (bend?.faces ? bentFaces(bend) : facesOf(c.drawing.asset)).some(f => g.isPointInPath(f.path, q.x, q.y));
      g.restore();
      if (hit) return ids[i];
    }
    return null;
  }

  // every draw scene on the page, for the editor: `toPx` maps that scene's own metres to CSS px, `prefix`
  // is what its entities' ids start with in the live scene
  function itemList(view = null) {
    frame();
    const inv = matInvert(pageM), seen = view ? matMul(view, toPx) : toPx;
    return items.map((it, i) => ({ path: it.path, scenePath: it.scenePath || '', own: i === 0 && !it.scenePath, prefix: i === 0 ? '' : `${it.path}:`, toPx: matMul(seen, matMul(inv, matMul(it.m, drawFrame(it.draw)))) }));
  }

  return {
    load, restart, setStage, tick, draw, pick, items: itemList, scripts,
    get pending() { return pending; },
    get scene() { return scene; }, get settings() { return settings; }, get pxPerMetre() { return pxPerMetre; },
    // the page's frame: how it meets the screen and what it is painted on (null: no scene is the page itself)
    soundStats: () => sound.stats(),
    get view() { const vp = camId && scene.entities[camId]?.components.viewport; return camId ? { mode: vp?.mode || view.mode, background: vp?.background ?? view.background ?? null } : null; },
    get count() { return Object.keys(scene.entities).length; }, get last() { return lastResult; },
    toPx: (x, y) => matApply(toPx, x, y), toWorld: (x, y) => matApply(toWorld, x, y),
    solver, physics, systems
  };
}
