// draw-store.js — where scene files from the draw editor are kept in this browser, apart from the scene's
// own settings: a file is hundreds of KB, and the settings are copied on every undo step.
//   const key = await saveDrawFile(json, name);   const json = await loadDrawFile(key);
//   const json = await fetchDrawFile(url);         (a file beside the page, e.g. local-scenes/bird/scene.json)
//   const key = await saveSound(bytes, name, type);   await loadSound(key);   soundBytes(key) (here already, or null)
// IndexedDB 'tirita-draw', one store 'files': { key, name, saved, json }. Read copies are kept in memory.

import { importDrawDoc, drawStub } from './draw-import.js';

const DB = 'tirita-draw', STORE = 'files', mem = new Map();
function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'key' });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
const tx = (db, mode, run) => new Promise((ok, no) => { const t = db.transaction(STORE, mode), q = run(t.objectStore(STORE)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); });
// a short name for a file's content: the same file saved twice is kept once
async function digest(text) {
  try { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(h)].slice(0, 9).map(b => b.toString(16).padStart(2, '0')).join(''); }
  catch (_) { let a = 0; for (let i = 0; i < text.length; i++) a = (Math.imul(a, 31) + text.charCodeAt(i)) | 0; return (a >>> 0).toString(16) + text.length.toString(16); }
}
export async function saveDrawFile(json, name = '') {
  const text = JSON.stringify(json), key = `d${await digest(text)}`;
  mem.set(key, json);
  const db = await open();
  await tx(db, 'readwrite', s => s.put({ key, name, saved: new Date().toISOString(), json }));
  db.close();
  return key;
}
export async function loadDrawFile(key) {
  if (mem.has(key)) return mem.get(key);
  const db = await open(), row = await tx(db, 'readonly', s => s.get(key));
  db.close();
  if (!row?.json) throw new Error('not in this browser');
  mem.set(key, row.json);
  return row.json;
}
// ── sounds added in the editor: the audio file's bytes, kept by content beside the scene files. A sound asset
// in the patch only names them ({ kind: 'sound', content: { store: key, name, type } }) ──
const sounds = new Map();
export async function saveSound(bytes, name = '', type = '') {
  let hex;
  try { hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 9).map(b => b.toString(16).padStart(2, '0')).join(''); }
  catch (_) { let a = 0; for (let i = 0; i < bytes.length; i++) a = (Math.imul(a, 31) + bytes[i]) | 0; hex = (a >>> 0).toString(16) + bytes.length.toString(16); }
  const key = `s${hex}`, db = await open();
  await tx(db, 'readwrite', s => s.put({ key, name, type, saved: new Date().toISOString(), bytes }));
  db.close();
  sounds.set(key, bytes);
  return key;
}
export const soundBytes = key => sounds.get(key) || null;
export async function loadSound(key) {
  if (sounds.has(key)) return sounds.get(key);
  const db = await open(), row = await tx(db, 'readonly', s => s.get(key));
  db.close();
  if (!row?.bytes) throw new Error('not in this browser');
  sounds.set(key, row.bytes);
  return row.bytes;
}
// a scene file out of bytes: his scene.json, or one of his PNGs with the scene inside (a private chunk
// 'vmDc': the JSON, deflated)
export async function parseDrawBytes(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    let i = 8;
    while (i + 8 <= buf.length) {
      const len = ((buf[i] << 24) | (buf[i + 1] << 16) | (buf[i + 2] << 8) | buf[i + 3]) >>> 0;
      const type = String.fromCharCode(buf[i + 4], buf[i + 5], buf[i + 6], buf[i + 7]);
      if (type === 'vmDc') {
        const stream = new Blob([buf.slice(i + 8, i + 8 + len)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return JSON.parse(await new Response(stream).text());
      }
      if (type === 'IEND') break;
      i += 12 + len;
    }
    throw new Error('no-scene');
  }
  return JSON.parse(new TextDecoder().decode(buf));
}
export const isDrawFile = json => Boolean(json && typeof json === 'object' && json.scenes && typeof json.scenes === 'object' && typeof json.root === 'string' && json.scenes[json.root]?.entities);
export async function fetchDrawFile(url) {
  if (mem.has(url)) return mem.get(url);
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const json = await parseDrawBytes(new Uint8Array(await r.arrayBuffer()));
  mem.set(url, json);
  return json;
}
export const readDrawFile = async file => parseDrawBytes(new Uint8Array(await file.arrayBuffer()));

// ── a draw scene's content by its source (draw.src): { store } or { url } ──
//   const got = await loadDraw(src, { height });   got = { doc (light, see drawStub), content, notes }
//   drawContent(src) → the content if it is already here (no waiting), else null
const contents = new Map();
export const drawKey = src => (src && typeof src === 'object' ? (typeof src.store === 'string' ? `store:${src.store}` : typeof src.url === 'string' ? `url:${src.url}` : '') : '');
export const drawContent = src => contents.get(drawKey(src))?.content || null;
export async function loadDraw(src, { height = 1000 } = {}) {
  const key = drawKey(src);
  if (!key) throw new Error('no source');
  const hit = contents.get(key);
  if (hit && hit.height === height) return hit;
  const json = src.url ? await fetchDrawFile(src.url) : await loadDrawFile(src.store);
  const res = importDrawDoc(json, { height });
  if (!res.doc) throw new Error(res.notes.join('; ') || 'not a scene file');
  const out = { ...drawStub(res.doc, src.url ? { url: src.url } : { store: src.store, ...(src.name ? { name: src.name } : {}) }), notes: res.notes, height };
  contents.set(key, out);
  return out;
}
