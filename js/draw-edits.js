// draw-edits.js — the editor's changes to a draw scene (docs/prefabs-schema.md §9), kept beside it:
//   draw.patch = { entities: { id: { id, components } }, removed: [id, …], settings: { … } }
// An entry of `entities` is a whole entity as edited: it takes the place of the file's own, or is new.
// `removed` lists the file's entities that were deleted. `settings` are the scene settings that changed.
// The file itself is never rewritten, so a patch is small and an edit is undone by dropping its entry.
// Everything here is pure: a function returns a new patch and leaves the one it was given alone.

import { tidyDrawEntities } from './draw-upgrade.js';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const emptyPatch = () => ({ entities: {}, removed: [], settings: {} });
export function readPatch(patch) {
  return {
    entities: isObj(patch?.entities) ? patch.entities : {},
    removed: Array.isArray(patch?.removed) ? patch.removed.filter(id => typeof id === 'string') : [],
    settings: isObj(patch?.settings) ? patch.settings : {}
  };
}
// null when nothing is left in it (the scene is the file's again)
export function trimPatch(patch) {
  const p = readPatch(patch), out = {};
  if (Object.keys(p.entities).length) out.entities = p.entities;
  if (p.removed.length) out.removed = p.removed;
  if (Object.keys(p.settings).length) out.settings = p.settings;
  return Object.keys(out).length ? out : null;
}

// the scene as it runs: the file's entities with the patch over them, then tidied as his loader would
// (defaults filled in, references to deleted entities cleared, a link with one end removed)
export function applyDrawPatch(fileEntities, fileSettings, patch) {
  const p = readPatch(patch), gone = new Set(p.removed), ents = {};
  for (const [id, e] of Object.entries(fileEntities || {})) if (!gone.has(id)) ents[id] = e;
  for (const [id, e] of Object.entries(p.entities)) if (isObj(e?.components)) ents[id] = { ...e, id };
  const edited = Object.keys(p.entities).length || p.removed.length;
  return { entities: edited ? tidyDrawEntities(ents) : ents, settings: { ...(fileSettings || {}), ...p.settings } };
}

// one entity written whole (new or edited). Written back as the file has it: forgotten.
export function patchSet(patch, id, components, fileEntities = {}) {
  const p = readPatch(patch), entities = { ...p.entities }, removed = p.removed.filter(x => x !== id);
  if (fileEntities[id] && same(fileEntities[id].components, components)) delete entities[id];
  else entities[id] = { id, components: structuredClone(components) };
  return { entities, removed, settings: p.settings };
}
// several at once: { id: components | null } (null deletes)
export function patchMany(patch, changes, fileEntities = {}) {
  let p = readPatch(patch);
  for (const [id, components] of Object.entries(changes)) p = components === null ? patchRemove(p, id, fileEntities) : patchSet(p, id, components, fileEntities);
  return p;
}
export function patchRemove(patch, id, fileEntities = {}) {
  const p = readPatch(patch), entities = { ...p.entities };
  delete entities[id];
  const removed = fileEntities[id] && !p.removed.includes(id) ? [...p.removed, id] : p.removed;
  return { entities, removed, settings: p.settings };
}
// back to the file's own (an edited entity) or back at all (a deleted one)
export function patchRestore(patch, id) {
  const p = readPatch(patch), entities = { ...p.entities };
  delete entities[id];
  return { entities, removed: p.removed.filter(x => x !== id), settings: p.settings };
}
export function patchSetting(patch, key, value, fileSettings = {}) {
  const p = readPatch(patch), settings = { ...p.settings };
  if (value === undefined || same(fileSettings[key], value)) delete settings[key]; else settings[key] = structuredClone(value);
  return { entities: p.entities, removed: p.removed, settings };
}
// what the patch did to an entity: 'new' | 'edited' | 'removed' | ''
export function patchState(patch, id, fileEntities = {}) {
  const p = readPatch(patch);
  if (p.removed.includes(id)) return 'removed';
  if (p.entities[id]) return fileEntities[id] ? 'edited' : 'new';
  return '';
}
// an id nothing has yet: 'pin', 'pin-2', 'pin-3'… (word: the kind of thing, lower case)
export function freshId(entities, word = 'part', also = []) {
  const base = String(word || 'part').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'part';
  const taken = id => Boolean(entities?.[id]) || also.includes(id);
  if (!taken(base)) return base;
  for (let n = 2; ; n++) if (!taken(`${base}-${n}`)) return `${base}-${n}`;
}

// where a scene's patch lives in a game's settings: <config>.world.scenes[sceneId].draw.patch.
// Returns a new `world` with that scene's patch set (null or empty: taken away).
export function writeDrawPatch(world, sceneId, patch) {
  const out = isObj(world) ? structuredClone(world) : {}, p = trimPatch(patch);
  const scenes = (out.scenes = isObj(out.scenes) ? out.scenes : {});
  const sc = (scenes[sceneId] = isObj(scenes[sceneId]) ? scenes[sceneId] : {});
  const draw = (sc.draw = isObj(sc.draw) ? sc.draw : {});
  if (p) draw.patch = p; else delete draw.patch;
  if (!Object.keys(draw).length) delete sc.draw;
  if (!Object.keys(sc).length) delete scenes[sceneId];
  if (!Object.keys(scenes).length) delete out.scenes;
  return Object.keys(out).length ? out : null;
}
