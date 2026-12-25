// draw-export.js — the Object scene written back out as a file of the draw editor
// (docs/prefabs-schema.md §9): his scene.json, or a PNG picture with the same JSON inside (chunk 'vmDc').
//
//   const doc = await sceneDocument(own);               own: what objects.js's `own()` hands out
//   const file = await sceneCopy(own, 'json' | 'png');  { name, blob, doc }
//   await saveSceneCopy(own, kind, { paper, lang });    the same, downloaded
//
// Only the page's own scene: the opened file with the editor's patch applied, or what was built on the
// empty page. Locked and hidden parts are in it like any other; which they are goes in `tirita.marks`. Scenes placed on the page as prefab copies are not part of it. Nothing here changes the
// scene, the stored file or the settings.

import { loadDrawFile, fetchDrawFile, loadSound } from './draw-store.js';
import { DRAW_VERSION, upgradeDrawDoc, tidyDrawEntities, renameDrawEntities } from './draw-upgrade.js';

// what a file of his holds beside the scenes, their assets and the settings
const CARRIED = ['scripts', 'scriptBundle', 'scriptPackage', 'scriptBuildId', 'scriptHistory', 'sounds', 'audioEvents'];
const stable = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const isMember = id => { const s = id.indexOf('/'); return s > 0 && s < id.length - 1; }; // 'instance/member'

// Scenes of his that hold `instance` entities: as they run, the placed members are in them too, under
// 'instance/member'. His loader drops those and makes them again, so the file leaves them out. When the
// editor changed or deleted one, making them again would undo that: then they are written as plain
// entities of their own (no '/' in the id, no instance left), and the file plays what the page shows.
function settleInstances(doc) {
  const root = doc.scenes[doc.root], all = root.entities;
  const members = Object.keys(all).filter(isMember);
  const strip = ents => Object.fromEntries(Object.entries(ents).filter(([id]) => !isMember(id)));
  for (const [id, sc] of Object.entries(doc.scenes)) if (id !== doc.root) doc.scenes[id] = { ...sc, entities: strip(sc.entities || {}) };
  const placed = Object.values(all).some(e => e.components.instance);
  if (!members.length && !placed) return;
  const lean = { ...doc, scenes: { ...doc.scenes, [doc.root]: { ...root, entities: strip(all) } } };
  const again = upgradeDrawDoc(lean)?.scenes[doc.root].entities || {};
  const ids = new Set([...members, ...Object.keys(again).filter(isMember)]);
  if ([...ids].every(id => all[id] && again[id] && stable(all[id].components) === stable(again[id].components))) { root.entities = strip(all); return; }
  const taken = new Set(Object.keys(all)), names = new Map();
  for (const id of members) {
    let name = id.replaceAll('/', '.');
    while (taken.has(name)) name += '.copy';
    taken.add(name); names.set(id, name);
  }
  const flat = renameDrawEntities(all, id => names.get(id) || id);
  for (const [id, e] of Object.entries(flat)) { delete e.components.instance; if (!Object.keys(e.components).length) delete flat[id]; }
  root.entities = flat;
}

// sounds added in the editor are only named by their asset (content.store, js/draw-store.js): the file gets
// their bytes, as his own sounds carry them (content.data, base64). One that is not in this browser stops the
// save: a file without it would look whole and be silent.
const base64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
async function inlineSounds(assets) {
  for (const a of Object.values(assets)) {
    if (a?.kind !== 'sound' || !a.content?.store) continue;
    const { store, ...content } = a.content;
    if (!content.data) {
      try { content.data = base64(await loadSound(store)); }
      catch (_) { throw Object.assign(new Error(`sound not in this browser: ${content.name || store}`), { code: 'sound-missing' }); }
    }
    a.content = content;
  }
}

// the locks and eyes (js/draw-marks.js) of the parts the file holds; null when there are none
function keptMarks(scenes, marks) {
  const out = {};
  for (const [sid, sc] of Object.entries(scenes)) for (const [kind, ids] of Object.entries(marks?.[sid] || {})) {
    const there = (Array.isArray(ids) ? ids : []).filter(id => sc.entities?.[id]);
    if (there.length) (out[sid] ||= {})[kind] = there;
  }
  return Object.keys(out).length ? out : null;
}
// the document of the page's own scene, in his layout at his newest version
export async function sceneDocument(own, { lang = 'en', marks = null } = {}) {
  const { run, source } = own;
  // the file as it was read: its name and what it carries beside the scenes
  let file = null;
  if (source) file = upgradeDrawDoc(source.url ? await fetchDrawFile(source.url) : await loadDrawFile(source.store));
  const draw = structuredClone({ root: run.draw.root, scenes: run.draw.scenes, settings: run.draw.settings || {}, assets: run.assets || {} });
  const root = draw.scenes[draw.root];
  if (!file) { root.entities = tidyDrawEntities(root.entities || {}, run.patch?.scripts); root.exposed = root.exposed || []; }
  const doc = {
    id: file?.id || `doc-${crypto.randomUUID?.() || Date.now().toString(36)}`,
    name: file?.name || own.name?.[lang] || own.name?.en || 'Scene',
    updatedAt: run.patch || !file ? Date.now() : file.updatedAt,
    version: DRAW_VERSION,
    scenes: draw.scenes,
    root: draw.root,
    assets: draw.assets
  };
  for (const key of CARRIED) if (file?.[key] !== undefined) doc[key] = file[key];
  doc.settings = draw.settings;
  // scripts written or changed in the editor take the place of the file's
  const written = run.patch?.scripts;
  if (written) {
    if (Object.keys(written).length) Object.assign(doc, { scripts: written, scriptBundle: run.patch.scriptBundle });
    else { delete doc.scripts; delete doc.scriptBundle; }
  }
  // his two lists of sounds follow the assets: those added here are in them, those removed are not
  for (const [kind, key] of [['sound', 'sounds'], ['audioEvent', 'audioEvents']]) {
    const gone = new Set(run.patch?.removedAssets || []), had = (doc[key] || []).filter(id => !gone.has(id));
    const added = Object.keys(doc.assets).filter(id => doc.assets[id]?.kind === kind && !had.includes(id));
    if (doc[key] || added.length) doc[key] = [...had, ...added];
  }
  await inlineSounds(doc.assets);
  settleInstances(doc);
  // the one thing of ours, beside his keys, which his player passes over: the parts locked or hidden in the editor
  const kept = keptMarks(doc.scenes, marks);
  if (kept) doc.tirita = { marks: kept };
  return doc;
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
// a PNG with the scene inside: a private chunk 'vmDc' (the JSON, raw-deflated) just before IEND
export async function pngWithScene(png, doc) {
  const stream = new Blob([JSON.stringify(doc)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const data = new Uint8Array(await new Response(stream).arrayBuffer());
  const chunk = new Uint8Array(12 + data.length), view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set([0x76, 0x6d, 0x44, 0x63], 4); // 'vmDc'
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc(chunk.subarray(4, 8 + data.length)));
  const end = png.length - 12; // IEND is the last chunk: 4 length, 4 type, no data, 4 CRC
  return new Blob([png.subarray(0, end), chunk, png.subarray(end)], { type: 'image/png' });
}
// the scene as it is drawn now, on the page's paper where it has no background of its own
async function picture(canvas, paper) {
  const out = document.createElement('canvas');
  out.width = canvas.width; out.height = canvas.height;
  const g = out.getContext('2d');
  g.fillStyle = paper || '#ffffff';
  g.fillRect(0, 0, out.width, out.height);
  g.drawImage(canvas, 0, 0);
  const blob = await new Promise(ok => out.toBlob(ok, 'image/png'));
  if (!blob) throw new Error('no picture');
  return new Uint8Array(await blob.arrayBuffer());
}
const fileName = name => String(name).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 80) || 'scene';

export async function sceneCopy(own, kind, { paper, lang, marks } = {}) {
  // the picture first: it is the frame on screen when the entry was chosen
  const png = kind === 'png' ? await picture(own.canvas, paper) : null;
  const doc = await sceneDocument(own, { lang, marks });
  const blob = png ? await pngWithScene(png, doc) : new Blob([JSON.stringify(doc)], { type: 'application/json' });
  return { name: `${fileName(doc.name)}.${png ? 'png' : 'json'}`, blob, doc };
}
export async function saveSceneCopy(own, kind, options) {
  const { name, blob } = await sceneCopy(own, kind, options);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  return name;
}
