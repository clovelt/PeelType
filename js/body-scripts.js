// body-scripts.js — SCENE SCRIPTS: the code a scene file of the "draw" engine can
// carry, run the way that engine runs it (used with its author's permission), rewritten readably.
//
// A file keeps two things: `scripts` (by name, each { name, manifest: { props }, …its source }) and
// `scriptBundle`, the text of ONE JavaScript module his editor built from them. Only the bundle runs: its
// default export is a list of components { name, props, requires?, before?, after?, start?, update?,
// systems? }. Each becomes a component of the scene beside his own, with passes of its own in the tick.
// A file with no bundle runs no code, here as there.
//
// THERE IS NO SANDBOX, here or in his engine: the bundle is imported as an ordinary module and can do
// anything this page can. So nothing here runs by itself: js/objects.js calls compileScripts only for
// content the person has said yes to (scriptsHash is what that yes is kept under).
//
//   const found = scriptsOf(file);                  → { scripts, bundle } | null
//   const program = await compileScripts(found);    → what js/body-systems.js runs (or null: nothing can)
//
// What a script reaches, as in his:
//   start(props, ctx) / update(props, ctx), once for every entity that has the component (and all it
//   `requires`): props = the component's own fields (nested ones as 'a.b'), written back after the call;
//   ctx = { id, dt, time, mouse: { pos, pressed }, read(component, prop), write(component, prop, value),
//           readOn(id, component, prop), writeOn(id, component, prop, value), pressedOn(id),
//           call(id, component, action) }
//   systems: [{ name?, before?, after?, impacts?, run(ctx) }] once a tick, ctx = { dt, time, mouse,
//   entities(component?) → ids, impacts, readOn, writeOn, pressedOn, call }
// write / writeOn are kept and applied when the call ends; a value of the wrong kind, or a number that is
// not finite, is not written. `start` runs on the first tick of a run; `start` and `update` run just before
// the physics unless `before`/`after` say otherwise; an `impacts` pass runs after it. A script that throws
// is logged once and the whole component is not called again until the scene restarts. A restart imports
// the bundle afresh, so what a script keeps in its own variables starts over.

// ── his components: the kind of every field, and the passes of those that have one, in his order ──
// (the kinds are what a script's writes are checked against; the order of this list breaks ties)
const N = 'number', B = 'bool', T = 'text', E = 'entity', C = 'color', V = 'vec2';
const BUILT_IN = [
  ['transform', { pos: V, rotation: N, scale: N }],
  ['viewport', { mode: T, rect: { center: V, size: V }, background: C }],
  ['dynamicBody', { lockPosition: B, lockRotation: B, autoMass: B, mass: N, drag: N, angularDrag: N }],
  ['worldFriction', { force: N, turn: N }],
  ['collision', { friction: N, bounce: N, softness: N, layers: N, groups: [E] }],
  ['collisionSound', { asset: T, quiet: N, loud: N, volume: N, gap: N, at: N }, { name: 'collisionSound', after: ['physics'] }],
  ['sensor', { watches: N, inside: B, entered: B }, { name: 'sensorStart', when: 'start', after: ['sensor'] }, { name: 'sensor', after: ['physics'] }],
  ['restart', { source: E }, { name: 'restart', after: ['onPress', 'sensor'] }],
  ['circle', { radius: N, offset: V }],
  ['box', { width: N, height: N, offset: V, rotation: N }],
  ['capsule', { length: N, radius: N, offset: V, rotation: N }],
  ['line', { points: [V], closed: B, width: N }],
  ['polygon', { points: [V], starts: [N] }],
  ['boundary', { bottom: B, top: B, left: B, right: B }],
  ['filled', { color: C }],
  ['rope', { points: [V], segment: N, radius: N, softness: N, damping: N, stiff: B, bendSoftness: N, bendDamping: N, bendTo: T, selfCollide: B, drag: N, angularDrag: N, pose: [{ pos: V, rotation: N }] }],
  ['ropeLine', { color: C, padding: N, smooth: N }],
  ['pinJoint', { parts: [{ body: E, at: V, along: N, angle: N }], softness: N, damping: N, oneWay: B, turnFriction: N, slideFriction: N }],
  ['bend', { limit: B, min: N, max: N, offset: N, mode: T, softness: N, damping: N }],
  ['motor', { speed: N, torque: N }],
  ['force', { force: V, torque: N, applied: V, appliedTorque: N }],
  ['forceSource', { target: E, at: V, force: V, space: T }, { name: 'forceSource', before: ['physics'] }],
  ['forceOnPress', { force: V, target: E, source: E }, { name: 'forceOnPress', before: ['physics'] }],
  ['inputMapping', { drives: [{ source: E, component: T, prop: T, off: N, on: N, min: V, max: V, from: C, to: C, invert: B, travel: T, speed: N, value: N, point: V, flag: B, color: C, held: B }] },
    { name: 'inputMappingStart', when: 'start', before: ['inputMapping'] }, { name: 'inputMapping', before: ['physics'] }],
  ['onPress', { held: B, fired: B }, { name: 'onPress', before: ['physics'] }],
  ['instantiator', { scene: T, offset: V, source: E }, { name: 'instantiator', before: ['physics'], after: ['onPress'] }],
  ['avoidsPointer', { radius: N, center: V }],
  ['link', { a: E, b: E, aAt: V, bAt: V, length: N, softness: N, damping: N, mode: T, useMin: B, min: N, useMax: B, max: N }],
  ['linkDrive', { speed: N, force: N }],
  ['linkFriction', { force: N }],
  ['pointOnLine', { p: E, a: E, b: E, t: N, useMin: B, tMin: N, useMax: B, tMax: N }],
  ['angle', { p: E, a: E, b: E, limit: B, min: N, max: N, mode: T, softness: N, damping: N }],
  ['graphic', { order: N, visible: B, opacity: N, tint: C }],
  ['drawing', { asset: T }],
  ['deformable', { anchors: [{ id: T, rest: V, target: V, pointId: E, end: T }] }],
  ['instance', { scene: T, at: V, rotation: N, overrides: 'raw' }],
  ['group', { members: [E] }],
  ['collisionGroup', { name: T }],
  ['followsMouse', {}, { name: 'followsMouse:update', when: 'playing', before: ['physics'] }],
  ['follow', { target: E, at: V, frameAt: V, frequency: N, damping: N, vel: V }, { name: 'followStart', when: 'start', before: ['follow'] }, { name: 'follow', after: ['physics'] }],
  ['draggable', { holdFacing: B, facingSoftness: N, facingDamping: N, held: B, hands: [{ held: B, pointer: N, grab: V, at: V, part: N, facing: N }] }, { name: 'draggable', before: ['physics'] }],
  ['copyPosition', { from: V, offset: V }, { name: 'copyPosition:update', when: 'playing', before: ['physics'] }],
  ['lerpToTarget', { target: E, t: N }, { name: 'lerpToTarget:update', when: 'playing', before: ['physics'] }],
  ['soundPlayer', { asset: T, volume: N, rate: N, loop: B, playing: N, sounding: B }, { name: 'soundPlayer' }],
  ['nestedDemo', { strength: N, spring: { stiffness: N, damping: N, rest: { length: N, locked: B } }, offset: V, label: T, target: E, weights: [N], targets: [E], stops: [{ at: N, hold: B }] }]
];
// [kinds] as a description of the sort a script declares
const described = k => (typeof k === 'string' ? { kind: k } : Array.isArray(k) ? { kind: 'list', item: described(k[0]) }
  : { kind: 'struct', fields: Object.fromEntries(Object.entries(k).map(([n, f]) => [n, described(f)])) });
const ACTIONS = {
  restart: { restart: ctx => { ctx.restart = true; } },
  instantiator: {
    instantiate: (ctx, entity) => {
      const data = entity.components.instantiator;
      if (!data?.scene) return;
      const t = entity.components.transform, rotation = t?.rotation ?? 0, a = rotation * Math.PI / 180, o = data.offset || { x: 0, y: 0 };
      ctx.spawns.push({ scene: data.scene, at: { x: (t?.pos?.x ?? 0) + Math.cos(a) * o.x - Math.sin(a) * o.y, y: (t?.pos?.y ?? 0) + Math.sin(a) * o.x + Math.cos(a) * o.y }, rotation });
    }
  }
};

// ── what a file carries ──
const isBag = v => Boolean(v) && typeof v === 'object';
export function scriptsOf(file) {
  const scripts = file?.scripts, bundle = file?.scriptBundle;
  return isBag(scripts) && Object.keys(scripts).length && typeof bundle === 'string' && bundle ? { scripts, bundle } : null;
}
// what the person's yes is kept under: every character of the code and of its declarations
export async function scriptsHash({ scripts, bundle }) {
  const bytes = new TextEncoder().encode(JSON.stringify([bundle, scripts]));
  // (no crypto.subtle: a page that is not https. Then nothing can be remembered safely, so it throws)
  const h = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// ── from the bundle to components ──
const KINDS = new Set([N, V, B, T, E, C]);
const badShape = (s, path) => {
  if (!s || typeof s !== 'object') return `${path} must be a declaration object`;
  if (s.kind === 'struct') {
    if (!s.fields || typeof s.fields !== 'object') return `${path} has no fields`;
    for (const [n, f] of Object.entries(s.fields)) { const bad = badShape(f, path ? `${path}.${n}` : n); if (bad) return bad; }
    return undefined;
  }
  if (s.kind === 'list' || s.kind === 'map') return badShape(s.item, `${path}[]`);
  return s.kind === 'raw' || KINDS.has(s.kind) ? undefined : `${path} has no known kind: ${String(s.kind)}`;
};
const badNames = (v, what) => (v !== undefined && (!Array.isArray(v) || v.some(n => typeof n !== 'string')) ? `${what} must be a list of names` : undefined);
const NO_PROPS = { kind: 'struct', fields: {} };
// why a component of the bundle cannot be used (his checks), or undefined
function problem(def) {
  if (!def || typeof def !== 'object') return 'no default export';
  const props = def.props ?? NO_PROPS, bad = badShape(props, '');
  if (bad) return bad.replace(/^\./, '').trim() || 'props must be a struct';
  if (props.kind !== 'struct') return 'props must be a struct';
  for (const k of ['start', 'update']) if (def[k] !== undefined && typeof def[k] !== 'function') return `${k} is not a function`;
  const names = badNames(def.requires, 'requires') || badNames(def.before, 'before') || badNames(def.after, 'after');
  if (names) return names;
  if (def.systems !== undefined && (!Array.isArray(def.systems) || def.systems.some(s => typeof s?.run !== 'function'))) return 'systems must be a list of passes, each with a run';
  if (def.systems?.some(s => s.impacts !== undefined && typeof s.impacts !== 'boolean')) return "a pass's impacts must be true or false";
  return undefined;
}
// the fields start/update are handed: every single value, structs opened ('a.b'); not lists, maps or raw
const leaves = (shape, path = '') => Object.entries(shape.fields ?? {}).flatMap(([n, f]) => {
  const p = path ? `${path}.${n}` : n;
  return f.kind === 'list' || f.kind === 'map' || f.kind === 'raw' ? [] : f.kind === 'struct' ? leaves(f, p) : [p];
});

// a component of the bundle as passes of the tick: { name, when, before, after, impacts, run(ctx, api) }
function passesOf(entry, def, log) {
  const name = entry.name, shape = def.props ?? NO_PROPS, fields = leaves(shape), out = [];
  let failed = false; // one throw stops the whole component (until the bundle is imported again)
  const attempt = (what, fn) => {
    if (failed) return false;
    try { fn(); return true; }
    catch (e) { failed = true; log(`${name}.${what} threw: ${e instanceof Error ? e.message : String(e)}`, e, name); return false; }
  };
  for (const kind of ['start', 'update']) {
    const fn = def[kind];
    if (!fn) continue;
    out.push({
      name: `${name}:${kind}`, when: kind === 'start' ? 'start' : 'playing',
      before: [...(kind === 'start' ? [`${name}:update`] : []), 'physics', 'editSolve', ...(def.before ?? [])], after: def.after,
      run(ctx, api) {
        const writes = [], props = {};
        let id = '';
        const self = {
          id: '', dt: ctx.dt, time: 0, mouse: { pos: { x: 0, y: 0 }, pressed: false },
          read: (component, prop) => api.read(id, component, prop),
          write: (component, prop, value) => { writes.push({ at: id, component, prop, value }); },
          readOn: api.read,
          writeOn: (at, component, prop, value) => { writes.push({ at, component, prop, value }); },
          pressedOn: api.pressedOn, call: api.call
        };
        for (const entity of ctx.entities) {
          if (entity.components[name] === undefined || def.requires?.some(r => entity.components[r] === undefined)) continue;
          id = entity.id; self.id = id; self.time = ctx.time; self.mouse = api.mouse();
          for (const f of fields) props[f] = api.read(id, name, f);
          writes.length = 0;
          attempt(kind, () => fn(props, self));
          // (his: what the call had done before a throw still lands, and the fields are written back)
          for (const f of fields) api.write(id, name, f, props[f]);
          for (const w of writes) api.write(w.at, w.component, w.prop, w.value);
        }
      }
    });
  }
  (def.systems ?? []).forEach((pass, i) => {
    const what = pass.name ?? i;
    out.push({
      name: `${name}:${what}`, when: 'playing', impacts: Boolean(pass.impacts),
      before: pass.impacts ? pass.before : ['physics', 'editSolve', ...(pass.before ?? [])],
      after: pass.impacts ? ['physics', ...(pass.after ?? [])] : pass.after,
      run(ctx, api) {
        if (failed) return;
        const writes = [];
        const ok = attempt(what, () => pass.run({
          dt: ctx.dt, time: ctx.time, mouse: api.mouse(),
          entities: component => ctx.entities.filter(e => component === undefined || e.components[component] !== undefined).map(e => e.id),
          impacts: ctx.out?.impacts ?? [],
          readOn: api.read,
          writeOn: (at, component, prop, value) => { writes.push({ at, component, prop, value }); },
          pressedOn: api.pressedOn, call: api.call
        }));
        if (ok) for (const w of writes) api.write(w.at, w.component, w.prop, w.value); // a pass that threw writes nothing
      }
    });
  });
  return out;
}

// ── one order for his passes and the scripts' ──
// his sort: again and again the first pass in the list whose earlier ones have all run
function sorted(list) {
  const names = new Set();
  for (const s of list) { if (names.has(s.name)) throw new Error(`two systems named "${s.name}"`); names.add(s.name); }
  const needs = new Map(list.map(s => [s.name, new Set((s.after ?? []).filter(n => names.has(n)))]));
  for (const s of list) for (const n of s.before ?? []) needs.get(n)?.add(s.name);
  const out = [], done = new Set(), left = list.slice();
  while (left.length) {
    const i = left.findIndex(s => [...needs.get(s.name)].every(n => done.has(n)));
    if (i < 0) throw new Error(`system order has a cycle: ${left.map(s => s.name).join(' → ')}`);
    const [s] = left.splice(i, 1);
    out.push(s); done.add(s.name);
  }
  return out;
}

// a new import every time: the module's own variables start over (his restart)
async function importBundle(text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
  try { return (await import(url)).default; }
  finally { URL.revokeObjectURL(url); }
}

// The bundle run, as what a tick needs: { order, impactsOn, kindOf(component, prop), action(component, name) }.
// null: nothing could be made of it (the scene then plays without scripts, as his does).
export async function compileScripts({ scripts, bundle }, { log = m => console.error(m), warn = (...a) => console.warn(...a) } = {}) {
  try {
    const byName = new Map();
    for (const def of (await importBundle(bundle)) ?? []) if (def && typeof def.name === 'string') byName.set(def.name, def);
    const compiled = new Map();
    for (const [key, entry] of Object.entries(scripts)) {
      const def = byName.get(key), why = def ? problem(def) : 'the bundle does not carry this component';
      if (why) warn(`scene script ${key}: ${why}`);
      else compiled.set(key, { shape: def.props ?? NO_PROPS, passes: passesOf(entry, def, log) });
    }
    // the scene's components: his, then the scripts' (one with the name of his takes its place)
    const types = new Map(BUILT_IN.map(([name, shape, ...passes]) => [name, { shape: described(shape), passes, actions: ACTIONS[name] }]));
    for (const entry of Object.values(scripts)) types.set(entry.name, compiled.get(entry.name) ?? { shape: entry.manifest?.props ?? NO_PROPS, passes: [] });
    const list = [...types.values()].flatMap(t => t.passes);
    list.push({ name: 'physics', when: 'playing' });
    const fieldOf = (component, path) => {
      const shape = types.get(component)?.shape;
      if (!shape) return null; // a component nobody declares: anything goes
      if (!path.includes('.')) return shape.fields?.[path];
      let at = shape;
      for (const key of path.split('.')) {
        if (at?.kind === 'struct') at = at.fields?.[key];
        else if (at?.kind === 'list') at = /^\d+$/.test(key) ? at.item : undefined;
        else if (at?.kind === 'map') at = at.item;
        else return undefined;
      }
      return at;
    };
    return {
      order: sorted(list),
      impactsOn: [...types].filter(([, t]) => t.passes.some(p => p.impacts)).map(([name]) => name),
      // may `value` be written there?
      fits: (component, path, value) => {
        const field = fieldOf(component, path);
        return field === null || (field !== undefined && fits(field, value));
      },
      action: (component, name) => types.get(component)?.actions?.[name]
    };
  } catch (e) {
    warn('scene scripts could not be run:', e);
    return null;
  }
}
const finite = v => typeof v === 'number' && Number.isFinite(v);
const object = v => typeof v === 'object' && v !== null && !Array.isArray(v);
function fits(s, v) {
  if (v === undefined) return true;
  switch (s.kind) {
    case N: return finite(v);
    case B: return typeof v === 'boolean';
    case T: case E: return typeof v === 'string';
    case V: return object(v) && finite(v.x) && finite(v.y);
    case C: return Array.isArray(v) && v.length === 4 && v.every(finite);
    case 'list': return Array.isArray(v) && v.every(x => fits(s.item, x));
    case 'map': return object(v) && Object.values(v).every(x => fits(s.item, x));
    case 'struct': return object(v) && Object.entries(s.fields ?? {}).every(([n, f]) => fits(f, v[n]));
    default: return true;
  }
}
