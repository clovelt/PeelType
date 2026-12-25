// draw-marks.js — parts locked or hidden in the editor. A matter of editing only (play takes no notice), but
// it is part of the scene: `marks` = { drawSceneId: { locked: [id, …], hidden: [id, …] } } in the game's
// settings (<config>.objects.marks, so every change is an undo step), and `tirita.marks` in a saved copy
// (js/draw-export.js). Nothing here changes what it is given: each change returns a new `marks`.

export const KINDS = ['locked', 'hidden'];
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
// whatever came from a file or the settings, as { sceneId: { locked, hidden } } with nothing empty in it
export function readMarks(raw) {
  const out = {};
  if (isObj(raw)) for (const [sid, e] of Object.entries(raw)) {
    const entry = Object.fromEntries(KINDS.map(k => [k, Array.isArray(e?.[k]) ? [...new Set(e[k].filter(id => typeof id === 'string'))] : []]).filter(([, l]) => l.length));
    if (Object.keys(entry).length) out[sid] = entry;
  }
  return out;
}
export const getMarks = (marks, sid) => ({ locked: new Set(marks?.[sid]?.locked || []), hidden: new Set(marks?.[sid]?.hidden || []) });
// change(sets) edits the two sets of one scene
export function editMarks(marks, sid, change) {
  const sets = getMarks(marks, sid);
  change(sets);
  return readMarks({ ...marks, [sid]: { locked: [...sets.locked], hidden: [...sets.hidden] } });
}
export const setMarks = (marks, sid, ids, kind, on) => editMarks(marks, sid, m => { for (const id of ids) if (on) m[kind].add(id); else m[kind].delete(id); });
export const clearKind = (marks, sid, kind) => editMarks(marks, sid, m => m[kind].clear());
// parts deleted take their marks with them, and a new part never starts life locked or hidden
export const forget = (marks, sid, ids) => editMarks(marks, sid, m => { for (const k of KINDS) for (const id of ids) m[k].delete(id); });
// parts that go into another scene (grouped, ungrouped) stay as they were. pairs: [[id there before, id after]]
export function copyMarks(marks, from, to, pairs) {
  const was = getMarks(marks, from);
  return editMarks(marks, to, m => { for (const k of KINDS) for (const [a, b] of pairs) if (was[k].has(a)) m[k].add(b); });
}
// the ids of one kind as they are seen from scene `sceneId`: its own, and those inside the copies it holds
// ('copy/part'). scenes: { id: { entities } }
export function seenFrom(scenes, sceneId, marks, kind, depth = 0, out = new Set(), prefix = '') {
  for (const id of getMarks(marks, sceneId)[kind]) out.add(prefix + id);
  if (depth < 8) for (const [id, e] of Object.entries(scenes?.[sceneId]?.entities || {})) {
    const inner = !id.includes('/') && e.components?.instance?.scene;
    if (inner && scenes[inner]) seenFrom(scenes, inner, marks, kind, depth + 1, out, `${prefix}${id}/`);
  }
  return out;
}
// Until now the marks were this browser's own (localStorage), keyed `${PeelType scene}|${file}|${draw scene}`.
// Those of `prefix` (scene and file) are taken out and given back as marks, once; null when there are none.
const OLD = 'tirita.partsMarks';
export function takeOld(prefix) {
  let all = null;
  try { all = JSON.parse(localStorage.getItem(OLD)); } catch { /* unreadable: left as it is */ }
  if (!isObj(all)) return null;
  const mine = Object.keys(all).filter(k => k.startsWith(prefix));
  if (!mine.length) return null;
  const found = readMarks(Object.fromEntries(mine.map(k => [k.slice(prefix.length), all[k]])));
  for (const k of mine) delete all[k];
  try { if (Object.keys(all).length) localStorage.setItem(OLD, JSON.stringify(all)); else localStorage.removeItem(OLD); } catch { /* read again next time */ }
  return found;
}
