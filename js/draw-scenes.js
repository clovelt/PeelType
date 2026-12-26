// draw-scenes.js — scenes inside a scene, for the editor (docs/prefabs-schema.md §9). A file of his holds
// several scenes; a part with `instance` shows one of them at its place. As the page runs, each copy's parts
// are entities of their own ('instance/member'). Here they are folded back into their instance part, a scene
// is seen on one of its copies (a "view": what js/draw-edit.js and the panel edit), and parts are made into a
// scene or taken out of one. Everything is pure: a patch comes in, a new patch comes out.

import { patchMany, patchScene, patchWithScene, patchRemoveAsset, applyAssets, readPatch, isMemberId, authoredOf } from './draw-edits.js';
import { DRAW_REFS } from './draw-upgrade.js';
import { matMul } from './world-doc.js';

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
export const topOf = id => { const s = String(id).indexOf('/'); return s > 0 ? String(id).slice(0, s) : String(id); };
const frameOf = I => ({ x: num(I?.at?.x), y: num(I?.at?.y), rotation: num(I?.rotation) });
const sameFrame = (a, b) => a.x === b.x && a.y === b.y && a.rotation === b.rotation;
const trig = deg => { const a = deg * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; };
const frameMat = f => { const [c, s] = trig(f.rotation); return [c, s, -s, c, f.x, f.y]; };
// the frame that undoes another
const undoFrame = f => { const [c, s] = trig(-f.rotation); return { x: -(c * f.x - s * f.y), y: -(s * f.x + c * f.y), rotation: -f.rotation }; };

// what a part holds in the scene's own coordinates, moved to where a copy stands (as his loader places it)
export function placeParts(components, frame) {
  const [c, s] = trig(frame.rotation), turn = frame.rotation;
  const move = p => ({ x: frame.x + c * num(p?.x) - s * num(p?.y), y: frame.y + s * num(p?.x) + c * num(p?.y) });
  const spin = p => ({ x: c * num(p?.x) - s * num(p?.y), y: s * num(p?.x) + c * num(p?.y) });
  const out = structuredClone(components);
  if (out.transform) { out.transform.pos = move(out.transform.pos); if (turn) out.transform.rotation = num(out.transform.rotation) + turn; }
  if (out.instance) { out.instance.at = move(out.instance.at); if (turn) out.instance.rotation = num(out.instance.rotation) + turn; }
  if (out.line?.points && !components.transform) out.line.points = out.line.points.map(move);
  if (out.rope) {
    const by = components.transform ? spin : move;
    if (out.rope.points) out.rope.points = out.rope.points.map(by);
    if (out.rope.pose) out.rope.pose = out.rope.pose.map(seg => ({ ...seg, pos: by(seg.pos), rotation: num(seg.rotation) + turn }));
  }
  for (const part of out.pinJoint?.parts || []) if (!part.body) part.at = move(part.at);
  if (out.forceSource) {
    if (out.forceSource.target === undefined) out.forceSource.at = move(out.forceSource.at);
    if (out.forceSource.space !== 'local' && out.forceSource.force) out.forceSource.force = spin(out.forceSource.force);
  }
  return out;
}
// the parts of one copy as they are when the copy stands somewhere else
export const replaceParts = (components, was, now) => (sameFrame(frameOf(was), frameOf(now)) ? components : placeParts(placeParts(components, undoFrame(frameOf(was))), frameOf(now)));

// every place a part names another: change(id) gives the new name. A new object.
function mapRefs(components, change) {
  const out = structuredClone(components);
  const walk = (node, keys) => {
    if (!node || typeof node !== 'object') return;
    const [key, ...rest] = keys;
    for (const k of key === '*' ? Object.keys(node) : [key]) {
      if (rest.length) walk(node[k], rest);
      else if (typeof node[k] === 'string' && node[k]) node[k] = change(node[k]);
    }
  };
  for (const [name, data] of Object.entries(out)) for (const path of DRAW_REFS[name] || []) walk(data, path.split('.'));
  return out;
}
const refsOf = components => { const out = []; mapRefs(components, id => { out.push(id); return id; }); return out; };

/* ---------- a wire into a copy ---------- */

// Something outside a copy works a part inside it the way the draw engine's own files can: the copy's
// `instance.overrides[member]` holds the wired values. A name there that the member's own scene knows means
// that scene's part; any other is read as it stands, so it can only name a part of the page's own scene.

const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// the scene that holds the part `rel` ('member', 'copy/member') of a copy `I`
function holderOf(scenes, I, rel) {
  let sid = I?.scene;
  const parts = rel.split('/');
  for (let i = 0; i < parts.length - 1; i++) sid = scenes?.[sid]?.entities?.[parts[i]]?.components.instance?.scene;
  return { sceneId: sid, name: parts[parts.length - 1], entities: scenes?.[sid]?.entities || {} };
}
// a part inside a copy in its own scene's terms: what it holds before the copy's own values (`base`) and with
// them (`own`), and the parts of its scene, whose names come first there. null: no such part
export function memberOwn(scenes, I, rel) {
  const holder = holderOf(scenes, I, rel), source = holder.entities[holder.name];
  if (!source) return null;
  const merge = (into, set) => { for (const [n, props] of Object.entries(set || {})) into[n] = { ...into[n], ...structuredClone(props) }; return into; };
  const parts = rel.split('/'), chain = [I];
  for (let i = 0, sid = I.scene; i < parts.length - 1; i++) { const inner = scenes[sid]?.entities?.[parts[i]]?.components.instance; chain.push(inner); sid = inner?.scene; }
  const base = structuredClone(source.components);
  for (let i = chain.length - 1; i > 0; i--) merge(base, chain[i]?.overrides?.[parts.slice(i).join('/')]);
  return { base, own: merge(structuredClone(base), I.overrides?.[rel]), inner: holder.entities };
}
// the copy's `instance` with the part `rel` changed to `after`: only what differs from its scene is kept
export function setMember(I, rel, base, after) {
  const next = structuredClone(I), top = next.overrides?.[rel] || {}, entry = structuredClone(top);
  for (const [name, data] of Object.entries(after)) {
    const was = { ...base[name], ...top[name] };
    if (base[name] && sameValue(data, was)) continue;
    if (!base[name]) { entry[name] = structuredClone(data); continue; }
    const set = { ...top[name] };
    for (const key of new Set([...Object.keys(data), ...Object.keys(was)])) {
      if (sameValue(data[key], was[key])) continue;
      if (sameValue(data[key], base[name][key]) || (data[key] === undefined && base[name][key] === undefined)) delete set[key];
      else set[key] = data[key] === undefined ? '' : structuredClone(data[key]);
    }
    if (Object.keys(set).length) entry[name] = set; else delete entry[name];
  }
  const all = { ...next.overrides };
  if (Object.keys(entry).length) all[rel] = entry; else delete all[rel];
  if (Object.keys(all).length) next.overrides = all; else delete next.overrides;
  return next;
}
// a copy's `instance` with every name of an outside part in its own values changed by `change` ('': none)
export function renameOutside(scenes, I, change) {
  if (!I?.overrides || typeof I.overrides !== 'object') return I;
  const all = {};
  for (const [rel, set] of Object.entries(I.overrides)) {
    const holder = holderOf(scenes, I, rel), inner = holder.entities, has = inner[holder.name]?.components || {};
    const next = mapRefs(set, id => (inner[id] ? id : change(id)));
    for (const [name, data] of Object.entries(next)) {
      const named = data?.source === '';
      if (named) delete data.source;
      for (const d of data?.drives || []) if (d?.source === '') delete d.source;
      // nothing left to say about a component the part has anyway (one the copy added stays, unwired)
      if (named && has[name] && !Object.keys(data).length) delete next[name];
    }
    if (Object.keys(next).length) all[rel] = next;
  }
  if (sameValue(all, I.overrides)) return I;
  const out = { ...I, overrides: all };
  if (!Object.keys(all).length) delete out.overrides;
  return out;
}
// the outside parts a copy's own values name
export function outsideRefs(scenes, I) {
  const out = [];
  renameOutside(scenes, I, id => { out.push(id); return id; });
  return out;
}

/* ---------- which scene holds which ---------- */

const instancedBy = (scenes, sid) => Object.values(authoredOf(scenes?.[sid]?.entities)).map(e => e.components.instance?.scene).filter(Boolean);
// does scene `a` hold a copy of scene `b`, however deep (or is it `b`)?
export function sceneHolds(scenes, a, b, seen = new Set()) {
  if (a === b) return true;
  if (seen.has(a)) return false;
  seen.add(a);
  return instancedBy(scenes, a).some(s => sceneHolds(scenes, s, b, seen));
}
// the document's scenes other than the page's own, by name (two alike are numbered)
export function sceneList(scenes, root, word = 'Scene') {
  const seen = new Map();
  return Object.keys(scenes || {}).filter(id => id !== root).map(id => {
    const name = String(scenes[id]?.name || '') || word, n = (seen.get(name) || 0) + 1;
    seen.set(name, n);
    return { id, name: n > 1 ? `${name} (${n})` : name, plain: name };
  });
}
export function newSceneName(scenes, word = 'Scene') {
  const names = new Set(Object.values(scenes || {}).map(s => s?.name));
  for (let n = 1; ; n++) if (!names.has(`${word} ${n}`)) return `${word} ${n}`;
}

/* ---------- a view: one scene, seen on one of its copies ---------- */

// the parts of a scene as it runs: the authored ones, and apart from them the copies' parts
function folded(entities) {
  const own = {}, members = {};
  for (const [id, e] of Object.entries(entities || {})) {
    if (isMemberId(id) && entities[topOf(id)]?.components.instance) members[id] = e; else own[id] = e;
  }
  return { own, members };
}
// item: one entry of the game's editScenes(). sceneId: the scene of the document to see (item.root: the page's
// own); toPx: that scene's metres → CSS px; chain: the copies entered to get there.
export function sceneView(item, sceneId, toPx, chain = []) {
  const nested = sceneId !== item.root;
  const { own: entities, members } = folded(nested ? item.scenes[sceneId]?.entities : item.entities);
  const full = readPatch(item.patch);
  const mine = patchScene(full, sceneId);
  const scenes = item.scenes;
  const elsewhere = Object.entries(scenes).filter(([sid]) => sid !== sceneId).flatMap(([sid, sc]) => Object.values(sid === item.root ? folded(item.entities).own : authoredOf(sc.entities)));
  return {
    ...item,
    sceneId: nested ? `${item.sceneId}>${sceneId}` : item.sceneId, pageSceneId: item.sceneId,
    own: nested ? false : item.own, nested: nested ? sceneId : null, scene: sceneId, chain, toPx,
    entities, members, elsewhere, rootEntities: folded(item.entities).own, rootFile: authoredOf(item.fileEntities),
    fileEntities: nested ? authoredOf(item.fileScenes?.[sceneId]?.entities) : authoredOf(item.fileEntities),
    patch: nested ? { entities: mine.entities, removed: mine.removed, assets: full.assets, removedAssets: full.removedAssets, settings: full.settings } : item.patch,
    fullPatch: item.patch
  };
}
const hasCopies = view => Object.keys(view.members).length > 0 || Object.values(view.scenes).some(sc => Object.values(sc?.entities || {}).some(e => e.components.instance));

// The views of the page's scenes, one of them entered (`into`: { sceneId, path, stack: [instance ids] }). The same
// object comes back while nothing under it has changed (the tools tell changes by that).
export function createSceneViews() {
  const kept = new Map();
  return function views(items, into) {
    return (items || []).map(item => {
      const stack = into && into.sceneId === item.sceneId && into.path === item.path ? into.stack || [] : [];
      const key = `${item.sceneId}\n${item.path}\n${stack.join('\n')}`, was = kept.get(key);
      if (was && was.src === item.entities && was.patch === item.patch && was.toPx.every((v, i) => v === item.toPx[i]) && was.assets === item.assets) return was.view;
      let sceneId = item.root, toPx = item.toPx;
      const chain = [];
      for (const inst of stack) {
        const ents = sceneId === item.root ? item.entities : item.scenes[sceneId]?.entities;
        const I = ents?.[inst]?.components.instance;
        if (!I || !item.scenes[I.scene] || chain.length > 7) break;
        toPx = matMul(toPx, frameMat(frameOf(I)));
        sceneId = I.scene;
        chain.push({ inst, scene: I.scene });
      }
      const view = sceneView(item, sceneId, toPx, chain);
      kept.set(key, { src: item.entities, patch: item.patch, toPx: item.toPx.slice(), assets: item.assets, view });
      return view;
    });
  };
}

/* ---------- writing what was done in a view ---------- */

// `sub`: the view's patch after the change. Gives the page's whole patch.
export function wrapPatch(view, sub) {
  const old = readPatch(view.fullPatch);
  let out;
  if (view.nested) {
    const entry = patchScene(old, view.nested), s = readPatch(sub);
    out = patchWithScene(old, view.nested, { ...entry, entities: s.entities, removed: s.removed });
    out = { ...out, assets: s.assets, removedAssets: s.removedAssets, settings: s.settings };
  } else {
    out = readPatch(sub);
    const entities = { ...out.entities };
    let removed = out.removed;
    // a patch from before scenes could be entered, over a copy that was moved or deleted then: its parts
    // stayed where they were, and stay
    if (!old.unfold) for (const [id, e] of Object.entries(view.members)) {
      if ((old.removed.includes(topOf(id)) || old.entities[topOf(id)]) && !entities[id] && !removed.includes(id)) entities[id] = { id, components: structuredClone(e.components) };
    }
    // a copy's parts that were changed on their own go with their copy
    for (const [inst, e] of Object.entries(view.entities)) {
      const was = e.components.instance;
      if (!was) continue;
      const now = out.removed.includes(inst) ? null : (out.entities[inst] || view.fileEntities[inst] || e).components.instance;
      const mine = id => isMemberId(id) && topOf(id) === inst;
      if (!now) { for (const id of Object.keys(entities)) if (mine(id)) delete entities[id]; removed = removed.filter(id => !mine(id)); }
      else if (!sameFrame(frameOf(was), frameOf(now))) for (const id of Object.keys(entities)) if (mine(id)) entities[id] = { id, components: replaceParts(entities[id].components, was, now) };
    }
    out = { ...out, entities, removed };
  }
  if (out.scenes || hasCopies(view)) out.unfold = true;
  return out;
}
const applyHere = (view, changes) => wrapPatch(view, patchMany(view.patch, changes, view.fileEntities));
// changes to any scene of the document, on a page patch
function applyTo(full, view, sceneId, changes) {
  if (sceneId === view.root) return patchMany(full, changes, view.rootFile);
  const entry = patchScene(full, sceneId);
  const sub = patchMany({ entities: entry.entities, removed: entry.removed }, changes, authoredOf(view.fileScenes?.[sceneId]?.entities));
  return patchWithScene(full, sceneId, { ...entry, entities: sub.entities, removed: sub.removed });
}

// A part of scene `target` changed its place in the tree of names ('x' became something else, by `rename`, which
// gets the path from `target` on): what other scenes call it (their wires and joints into a copy, and a
// copy's own values) follows.
function followNames(full, view, target, rename) {
  const sceneEntities = sid => (sid === view.root ? view.rootEntities : authoredOf(view.scenes[sid]?.entities));
  const path = (from, id) => {
    const parts = id.split('/');
    let sid = from;
    for (let i = 0; i < parts.length; i++) {
      if (sid === target && i > 0) { const rest = rename(parts.slice(i).join('/')); return [...parts.slice(0, i), rest].join('/'); }
      sid = sceneEntities(sid)?.[parts[i]]?.components.instance?.scene;
      if (!sid) break;
    }
    return id;
  };
  let out = full;
  for (const sid of Object.keys(view.scenes)) {
    if (sid === target) continue;
    const changes = {};
    for (const [id, e] of Object.entries(sceneEntities(sid))) {
      const C = mapRefs(e.components, ref => path(sid, ref));
      const I = C.instance;
      if (I?.overrides && typeof I.overrides === 'object') I.overrides = Object.fromEntries(Object.entries(I.overrides).map(([k, v]) => [I.scene === target ? rename(k) : path(I.scene, k), v]));
      if (I && sid === view.root) C.instance = renameOutside(view.scenes, I, ref => path(sid, ref));
      if (JSON.stringify(C) !== JSON.stringify(e.components)) changes[id] = C;
    }
    if (Object.keys(changes).length) out = applyTo(out, view, sid, changes);
  }
  return out;
}

/* ---------- drawn back to front ---------- */

const isDrawn = C => Boolean(C.graphic && (C.drawing || C.filled || C.ropeLine));
const orderOf = C => num(C.graphic?.order, num(C.drawing?.order, 0));
// every drawn part and copy's part of the view, back to front: equal orders keep the order the parts run in
const drawnIn = view => [...Object.entries(view.entities), ...Object.entries(view.members)]
  .filter(([, e]) => isDrawn(e.components)).map(([id, e], i) => ({ id, i, o: orderOf(e.components) })).sort((a, b) => a.o - b.o || a.i - b.i);

/* ---------- parts → a scene ---------- */

const JOINTS = ['pinJoint', 'link', 'angle', 'pointOnLine', 'group', 'forceSource'];
const GRID = 16; // the copy stands on a sixteenth of a metre, so places add back to what they were

// The chosen parts (and the joints among them) become a new scene of the document, with one copy of it where
// they were. Gives { patch, id, sceneId } or { error: 'fixed' | 'crossing', ids }.
export function makeScene(view, chosen, { sceneId, name }) {
  const ents = view.entities, moved = new Set(chosen.filter(id => ents[id]));
  if (!moved.size) return { error: 'nothing' };
  const fixed = [...moved].filter(id => ['viewport', 'boundary', 'follow'].some(n => ents[id].components[n]));
  if (fixed.length) return { error: 'fixed', ids: fixed };
  const refs = id => [...new Set(refsOf(ents[id].components).map(topOf))].filter(r => r !== id && ents[r]);
  // what only joins (or groups) moved parts goes with them
  for (let grew = true; grew;) {
    grew = false;
    for (const [id, e] of Object.entries(ents)) {
      if (moved.has(id) || e.components.viewport) continue;
      let joins = [];
      if (JOINTS.some(n => e.components[n])) joins = refs(id);
      else if (e.components.collisionGroup) joins = Object.keys(ents).filter(x => refs(x).includes(id));
      if (joins.length && joins.every(r => moved.has(r))) { moved.add(id); grew = true; }
    }
  }
  for (const [id, e] of Object.entries(ents)) {
    const own = { ...e.components };
    delete own.follow; // the camera may follow a part inside a copy
    for (const r of [...new Set(refsOf(own).map(topOf))]) if (r !== id && ents[r] && moved.has(id) !== moved.has(r)) return { error: 'crossing', ids: [id, r] };
  }
  const into = [...moved].find(id => ents[id].components.instance && outsideRefs(view.scenes, ents[id].components.instance).length);
  if (into) return { error: 'wired-into', ids: [into] };
  // where the copy stands: the middle of what moves. A part whose place is driven keeps its own numbers.
  const spots = [...moved].flatMap(id => {
    const C = ents[id].components;
    return C.transform ? [C.transform.pos] : C.instance ? [C.instance.at] : C.line?.points || [];
  });
  const driven = [...moved].some(id => (ents[id].components.inputMapping?.drives || []).some(d => ['pos', 'at', 'points', 'pose'].includes(d.prop)));
  const mid = k => (spots.length && !driven ? Math.round((Math.min(...spots.map(p => num(p?.[k]))) + Math.max(...spots.map(p => num(p?.[k])))) / 2 * GRID) / GRID : 0);
  const at = { x: mid('x'), y: mid('y') };

  // the parts keep their places in the drawing order: the copy's parts run last, so a part that stays and
  // was over one of them at the same order is put a hair higher
  const lifted = {};
  const seq = drawnIn(view);
  for (let i = 0; i < seq.length;) {
    let j = i;
    while (j < seq.length && seq[j].o === seq[i].o) j++;
    const tie = seq.slice(i, j), first = tie.findIndex(x => moved.has(topOf(x.id)));
    if (first >= 0 && tie.slice(first).some(x => !moved.has(topOf(x.id)) && ents[x.id])) tie.slice(first).forEach((x, k) => { if (k && ents[x.id]) lifted[x.id] = x.o + k * 1e-6; });
    i = j;
  }
  const ordered = (id, C) => { if (lifted[id] !== undefined) C.graphic = { ...C.graphic, order: lifted[id] }; return C; };

  let n = 1, inst = 'instance';
  while (ents[inst] || view.fileEntities[inst]) inst = `instance-${++n}`;
  const entities = {};
  for (const id of Object.keys(ents)) if (moved.has(id)) entities[id] = { id, components: ordered(id, placeParts(ents[id].components, { x: -at.x, y: -at.y, rotation: 0 })) };
  const changes = { [inst]: { instance: { scene: sceneId, at, rotation: 0 }, graphic: {} } };
  for (const [id, e] of Object.entries(ents)) {
    if (moved.has(id)) { changes[id] = null; continue; }
    const C = mapRefs(e.components, ref => (moved.has(topOf(ref)) ? `${inst}/${ref}` : ref));
    if (C.instance) C.instance = renameOutside(view.scenes, C.instance, ref => (moved.has(topOf(ref)) ? `${inst}/${ref}` : ref));
    if (lifted[id] !== undefined || JSON.stringify(C) !== JSON.stringify(e.components)) changes[id] = ordered(id, C);
  }
  let patch = applyHere(view, changes);
  const exposed = (view.scenes[view.scene]?.exposed || []).filter(id => moved.has(id));
  patch = patchWithScene(patch, sceneId, { new: true, name, entities, removed: [], ...(exposed.length ? { exposed } : {}) });
  patch.unfold = true;
  // copies' parts changed on their own (an old patch) go into the new copy with their copy
  if (!view.nested) {
    const under = id => (isMemberId(id) && moved.has(topOf(id)) ? `${inst}/${id}` : id);
    patch.entities = Object.fromEntries(Object.entries(patch.entities).map(([id, e]) => [under(id), { ...e, id: under(id) }]));
    patch.removed = patch.removed.map(under);
  } else patch = followNames(patch, view, view.scene, path => (moved.has(topOf(path)) ? `${inst}/${path}` : path));
  return { patch, id: inst, sceneId };
}

/* ---------- a copy → parts ---------- */

// The copy `inst` of the view becomes plain copies of its scene's parts, where they are. Gives { patch, ids }.
export function takeApart(view, inst) {
  const ents = view.entities, I = ents[inst]?.components.instance, source = I && view.scenes[I.scene];
  if (!source) return { error: 'nothing' };
  const inside = Object.keys(authoredOf(source.entities));
  const names = new Map(), taken = id => ents[id] || view.fileEntities[id] || [...names.values()].includes(id);
  for (const x of inside) {
    if (!view.members[`${inst}/${x}`]) continue;
    let name = x;
    for (let n = 2; taken(name); n++) name = `${x}-${n}`;
    names.set(x, name);
  }
  const renamed = path => { const x = topOf(path); return names.has(x) ? `${names.get(x)}${path.slice(x.length)}` : path; };
  const out = id => (id.startsWith(`${inst}/`) ? renamed(id.slice(inst.length + 1)) : id);
  // a copy's parts were drawn over copies made before it at the same order: they stay over them
  const seq = drawnIn(view), lift = new Set();
  seq.forEach((x, k) => { if (topOf(x.id) === inst && seq.slice(0, k).some(y => y.o === x.o && view.members[y.id] && topOf(y.id) !== inst)) lift.add(x.id); });
  const changes = { [inst]: null };
  for (const [x, name] of names) {
    const id = `${inst}/${x}`, C = mapRefs(view.members[id].components, out);
    if (C.instance) {
      // values this copy set for parts deeper down move to the new copy of the inner scene
      const deeper = Object.entries(I.overrides || {}).filter(([k]) => k.startsWith(`${x}/`));
      if (deeper.length) {
        const own = structuredClone(C.instance.overrides || {});
        for (const [k, v] of deeper) { const at = k.slice(x.length + 1); own[at] = { ...own[at] }; for (const [n, props] of Object.entries(v)) own[at][n] = { ...own[at][n], ...props }; }
        C.instance.overrides = own;
      }
    }
    if (lift.has(id)) C.graphic = { ...C.graphic, order: orderOf(C) + 1e-6 };
    changes[name] = C;
  }
  for (const [id, e] of Object.entries(ents)) {
    if (id === inst) continue;
    const C = mapRefs(e.components, out);
    if (C.instance) C.instance = renameOutside(view.scenes, C.instance, out);
    if (JSON.stringify(C) !== JSON.stringify(e.components)) changes[id] = C;
  }
  let patch = applyHere(view, changes);
  if (view.nested) patch = followNames(patch, view, view.scene, path => (path.startsWith(`${inst}/`) ? renamed(path.slice(inst.length + 1)) : path));
  return { patch, ids: [...names.values()] };
}

export function renameScene(view, sceneId, name) {
  const full = readPatch(view.fullPatch), entry = patchScene(full, sceneId);
  if (!entry.new && view.fileScenes?.[sceneId]?.name === name) delete entry.name; else entry.name = name;
  const out = patchWithScene(full, sceneId, entry);
  if (out.scenes || hasCopies(view)) out.unfold = true;
  return out;
}
/* ---------- scenes nothing uses ---------- */

const strings = (value, into = new Set()) => {
  if (typeof value === 'string') into.add(value);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) strings(v, into);
  return into;
};
const ownParts = (view, sid) => (sid === view.root ? view.rootEntities : authoredOf(view.scenes[sid]?.entities));
// which scenes are used, and where each is named. A copy names its scene; so does anything else that holds
// its id (a part that puts copies in play, a copy's own values, a script's field). Used: reached from the page.
// where: { sceneId: { holderId: { copies, others } } }
export function sceneUse(view) {
  const where = {};
  for (const holder of Object.keys(view.scenes)) {
    for (const e of Object.values(ownParts(view, holder))) {
      const copy = e.components.instance?.scene;
      for (const sid of strings(e.components)) {
        if (sid === view.root || sid === holder || !view.scenes[sid]) continue;
        const at = ((where[sid] ||= {})[holder] ||= { copies: 0, others: 0 });
        if (sid === copy) at.copies++; else at.others++;
      }
    }
  }
  const used = new Set([view.root]);
  for (let grew = true; grew;) {
    grew = false;
    for (const [sid, holders] of Object.entries(where)) if (!used.has(sid) && Object.keys(holders).some(h => used.has(h))) { used.add(sid); grew = true; }
  }
  return { used, where };
}

// Takes unused scenes out of the file: their parts, the copies of them that other unused scenes hold, and the
// drawings and sounds nothing else names. Gives { patch, ids } (ids: the scenes that went).
export function deleteScenes(view, chosen) {
  const { used } = sceneUse(view), going = new Set(chosen.filter(id => view.scenes[id] && !used.has(id)));
  if (!going.size) return { error: 'nothing' };
  let patch = readPatch(view.fullPatch);
  const removed = new Set(patch.removedScenes || []);
  const staying = Object.keys(view.scenes).filter(sid => !going.has(sid));
  const after = {}; // the parts of the scenes that stay, as they are left
  for (const sid of staying) {
    const changes = {};
    after[sid] = {};
    for (const [id, e] of Object.entries(ownParts(view, sid))) {
      if (going.has(e.components.instance?.scene)) { changes[id] = null; continue; }
      let C = e.components;
      if (going.has(C.instantiator?.scene)) C = changes[id] = { ...C, instantiator: { ...C.instantiator, scene: '' } };
      after[sid][id] = C;
    }
    if (Object.keys(changes).length) patch = applyTo(patch, view, sid, changes);
  }
  const gone = [...going].flatMap(sid => Object.values(ownParts(view, sid)).map(e => e.components));
  for (const sid of going) {
    patch = patchWithScene(patch, sid, {});
    if (view.fileScenes?.[sid]) removed.add(sid);
  }
  if (removed.size) patch = { ...patch, removedScenes: [...removed] };
  // drawings and sounds: only what the parts that go name, and only when nothing that stays names it
  const assets = applyAssets(view.fileAssets, patch), named = strings([after, patch.settings]);
  const drop = new Set([...strings(gone)].filter(id => assets[id] && !named.has(id)));
  const events = Object.entries(assets).filter(([id, a]) => a?.kind === 'audioEvent' && !drop.has(id));
  const heard = strings(events.map(([, a]) => a.content));
  for (const id of [...drop]) if (assets[id].kind === 'audioEvent') for (const clip of assets[id].content?.clips || []) if (assets[clip] && !named.has(clip)) drop.add(clip);
  for (const id of drop) if (!(assets[id].kind === 'sound' && heard.has(id))) patch = patchRemoveAsset(patch, id, view.fileAssets);
  if (patch.scenes || hasCopies(view)) patch.unfold = true;
  return { patch, ids: [...going] };
}

/* ---------- what each copy changes ---------- */

// does a value name a part that is not in the member's own scene? (that scene could not hold it)
const namesOutside = (inner, component, data) => refsOf({ [component]: data }).some(id => id && !inner[topOf(id)]);
// the changes of the copy `inst`, part by part: [{ rel, base, own, inner, rows }]; a row is one value, or a
// component the copy added ({ component, added: true }). Entries for parts that are gone are not listed.
export function copyChanges(view, inst) {
  const I = view.entities[inst]?.components.instance;
  return Object.entries(I?.overrides || {}).flatMap(([rel, set]) => {
    const m = memberOwn(view.scenes, I, rel);
    if (!m) return [];
    const rows = Object.entries(set || {}).flatMap(([component, props]) => (m.base[component]
      ? Object.keys(props || {}).map(prop => ({ component, prop, was: m.base[component][prop], now: props[prop], outside: namesOutside(m.inner, component, { [prop]: props[prop] }) }))
      : [{ component, added: true, now: props, outside: namesOutside(m.inner, component, props) }]));
    return rows.length ? [{ rel, ...m, rows }] : [];
  });
}
// the copy's `instance` without one of its values (no prop: the component's; no rel: all of them)
export function resetMember(I, rel, component, prop) {
  const next = structuredClone(I);
  if (rel === undefined) { delete next.overrides; return next; }
  const set = next.overrides?.[rel];
  if (set) {
    if (prop === undefined) delete set[component]; else delete set[component]?.[prop];
    if (set[component] && !Object.keys(set[component]).length) delete set[component];
    if (!Object.keys(set).length) delete next.overrides[rel];
    if (!Object.keys(next.overrides).length) delete next.overrides;
  }
  return next;
}
// a part of a copy changed in the panel: the copy's `instance` with it, or why it cannot be held
// ('component': something of the scene's taken away; 'empty': a value the scene sets left empty)
export function editMember(scenes, I, rel, after) {
  const m = memberOwn(scenes, I, rel);
  if (!m) return { error: 'nothing' };
  for (const [name, data] of Object.entries(m.base)) {
    if (!after[name]) return { error: 'component' };
    // (a part's name can be left empty: '' says none)
    if (Object.keys(data).some(key => after[name][key] === undefined && !DRAW_REFS[name]?.includes(key))) return { error: 'empty' };
  }
  const next = setMember(I, rel, m.base, after), set = next.overrides?.[rel];
  for (const name of Object.keys(set || {})) if (!m.base[name] && !after[name]) delete set[name];
  if (set && !Object.keys(set).length) delete next.overrides[rel];
  if (next.overrides && !Object.keys(next.overrides).length) delete next.overrides;
  return { instance: next };
}
// one change of a copy made the scene's own value: every copy gets it and this one no longer says it.
// follow(before, after): what the editor does to a part whose value changed (a drive's resting end)
export function applyToScene(view, inst, rel, component, prop, follow) {
  const I = view.entities[inst]?.components.instance, set = I?.overrides?.[rel]?.[component];
  if (!set || (prop !== undefined && !(prop in set))) return { error: 'nothing' };
  const cut = rel.indexOf('/'), head = cut < 0 ? rel : rel.slice(0, cut), sid = I.scene;
  const part = ownParts(view, sid)[head];
  if (!part) return { error: 'nothing' };
  const put = C => {
    C[component] = prop === undefined ? structuredClone(set) : { ...C[component], [prop]: structuredClone(set[prop]) };
    return C;
  };
  const C = structuredClone(part.components);
  if (cut < 0) {
    put(C);
    if (C[component][prop] === '' && DRAW_REFS[component]?.includes(prop)) delete C[component][prop];
    follow?.(part.components, C);
  } else {
    // a part of a copy inside the scene: the value becomes that copy's own, so every copy of the scene has it
    const rest = rel.slice(cut + 1), m = memberOwn(view.scenes, C.instance, rest);
    if (!m) return { error: 'nothing' };
    const after = put(structuredClone(m.own));
    follow?.(m.own, after);
    C.instance = setMember(C.instance, rest, m.base, after);
  }
  const copy = structuredClone(view.entities[inst].components);
  copy.instance = resetMember(I, rel, component, prop);
  let patch = applyTo(readPatch(view.fullPatch), view, sid, { [head]: C });
  patch = applyTo(patch, view, view.scene, { [inst]: copy });
  patch.unfold = true;
  return { patch };
}

// Parts were deleted from the scene a view edits: what copies said about them goes too, in the same change
// (a part given the old name later would be changed by it). `patch`: the page's, after the change.
export function dropLeftovers(view, patch) {
  if (!view.nested) return patch;
  const entry = patchScene(patch, view.nested), gone = new Set(entry.removed);
  const now = new Set([...Object.keys(view.fileEntities).filter(id => !gone.has(id)), ...Object.keys(entry.entities)]);
  const lost = Object.keys(view.entities).filter(id => !now.has(id));
  if (!lost.length) return patch;
  const goes = (sid, rel) => {
    const parts = rel.split('/');
    for (const part of parts) {
      if (sid === view.nested && lost.includes(part)) return true;
      sid = ownParts(view, sid)[part]?.components.instance?.scene;
    }
    return false;
  };
  let out = patch;
  for (const sid of Object.keys(view.scenes)) {
    const changes = {};
    const parts = sid === view.nested ? Object.fromEntries(Object.entries(ownParts(view, sid)).filter(([id]) => now.has(id)).map(([id, e]) => [id, entry.entities[id] || e])) : ownParts(view, sid);
    for (const [id, e] of Object.entries(parts)) {
      const I = e.components.instance;
      const dead = Object.keys(I?.overrides || {}).filter(rel => goes(I.scene, rel));
      if (!dead.length) continue;
      const overrides = Object.fromEntries(Object.entries(I.overrides).filter(([rel]) => !dead.includes(rel)));
      const instance = { ...I, overrides };
      if (!Object.keys(overrides).length) delete instance.overrides;
      changes[id] = { ...e.components, instance };
    }
    if (Object.keys(changes).length) out = applyTo(out, view, sid, changes);
  }
  return out;
}

// the drawing assets parts of other scenes show
export const assetsElsewhere = view => new Set((view.elsewhere || []).map(e => e.components.drawing?.asset).filter(Boolean));
