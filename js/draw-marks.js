// draw-marks.js — parts locked or hidden in the editor. A matter of editing only: kept in this browser
// (localStorage), never in the scene's settings, its patch, a saved copy or a shared link, and no undo step.
// `key` names one scene of one file on one PeelType scene: `${PeelType scene}|${file}|${draw scene id}`.

const KEY = 'tirita.partsMarks';
export const KINDS = ['locked', 'hidden'];
function readAll() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
function writeAll(all) {
  try { if (Object.keys(all).length) localStorage.setItem(KEY, JSON.stringify(all)); else localStorage.removeItem(KEY); } catch { /* not kept then */ }
}
export function getMarks(key) {
  const e = readAll()[key] || {};
  return { locked: new Set(e.locked || []), hidden: new Set(e.hidden || []) };
}
// change(marks) edits the two sets of one scene
export function editMarks(key, change) {
  const all = readAll(), marks = getMarks(key);
  change(marks);
  const entry = Object.fromEntries(KINDS.filter(k => marks[k].size).map(k => [k, [...marks[k]]]));
  if (Object.keys(entry).length) all[key] = entry; else delete all[key];
  writeAll(all);
}
export const setMarks = (key, ids, kind, on) => editMarks(key, m => { for (const id of ids) if (on) m[kind].add(id); else m[kind].delete(id); });
export const clearKind = (key, kind) => editMarks(key, m => m[kind].clear());
// a new part never starts life locked or hidden, even under a name a deleted one had
export const forget = (key, ids) => editMarks(key, m => { for (const k of KINDS) for (const id of ids) m[k].delete(id); });
// parts that go into another scene (grouped, ungrouped) stay as they were. (The old entries stay: Undo brings
// the parts back there.)
export function copyMarks(from, to, pairs) {
  const was = getMarks(from);
  for (const k of KINDS) { const list = pairs.filter(([a]) => was[k].has(a)).map(([, b]) => b); if (list.length) setMarks(to, list, k, true); }
}
// the ids of one kind as they are seen from scene `sceneId`: its own, and those inside the copies it holds
// ('copy/part'). scenes: { id: { entities } }; keyOf(sceneId) → key
export function seenFrom(scenes, sceneId, keyOf, kind, depth = 0, out = new Set(), prefix = '') {
  for (const id of getMarks(keyOf(sceneId))[kind]) out.add(prefix + id);
  if (depth < 8) for (const [id, e] of Object.entries(scenes?.[sceneId]?.entities || {})) {
    const inner = !id.includes('/') && e.components?.instance?.scene;
    if (inner && scenes[inner]) seenFrom(scenes, inner, keyOf, kind, depth + 1, out, `${prefix}${id}/`);
  }
  return out;
}
