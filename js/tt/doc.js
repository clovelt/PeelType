// doc.js — a todo tipo game as a document.
//
// It is a prefab document (js/world-doc.js, docs/prefabs-schema.md), the same kind the Objects page runs:
//   { format, id, name, rev, root, scenes: { pageId: page }, assets, settings: { tt: { v, vars, rules, console, lists, fonts } } }
// Each scene is a PAGE of the game: one draw scene (page.draw, metres, y up) whose parts are all text
// (js/tt/text-part.js), plus what only todo tipo reads: page.tt = { bg, ink, rules, fit, cursor, scroll, desk }. `root` is the page a
// game starts on; the pages keep the order they have in `scenes`. page.tt.fit: 'page' (the whole page always
// shows, as big as the screen lets it) or 'px' (a metre is a hundred px on every screen, the page's middle in
// the screen's: what a web page does). page.tt.scroll: { past, after } makes it a page longer than the screen,
// that scrolls (js/tt/stage.js). settings.tt.rules: the game's own rules, which run on every page.
// settings.tt.console: names of variables a player may change from the browser's console (js/tt/player.js).
// settings.tt.lists: the long lists of words the game brings, by a name (js/tt/word-list.js).
// settings.tt.fonts: the stylesheets of families of letters the game brings from the web (their addresses): a
// text names one of those families as a web page does (ttText.font: "'Its Name', serif").
// page.tt.desk: true lays the page out on a phone as wide as a desk shows it (980 px across), seen small and
// zoomed by hand: what a web page that says nothing of phones gets (js/tt/app.js).
// A part's own blocks are its `ttBlocks` component: { rules: [{ when, do }] } (js/tt/rules.js); what it does in
// a hand, its `ttDoes` (js/tt/mechanics.js); `ttFlow` stands it under the text before it (js/tt/flow.js);
// `ttField` makes it a text the player writes in, and `ttSpot` one pressed as a button is (js/tt/stage.js).
// What todo tipo adds to a part or a page is named tt…: a component the engine may one day call `text` is not ours.
// Nothing here is new machinery: the engine (js/body-host.js) runs these pages as they are, the part tools
// (js/draw-edit.js) edit them, and their edits come as patches (js/draw-edits.js) that bake() writes in.
//
// Pure: every function returns a new document and leaves the one it was given alone.

import { drawComponentDefault, DRAW_VERSION } from '../draw-upgrade.js';
import { applyDrawPatch, freshId } from '../draw-edits.js';
import { TEXT_SIZE, normalizeText } from './text-part.js';

export const PAGE_M = 10;   // a page's side, in metres: what always shows, on any screen
export const UNIT = 100;    // sketch units a metre
export const FRAME = 'frame'; // the part that is the page itself: its camera and its walls
export const TT_VERSION = 1;

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const D = name => structuredClone(drawComponentDefault(name));
const pick = (v, lang = 'es') => (isObj(v) ? v[lang] ?? v.es ?? v.en ?? '' : String(v ?? ''));

const stage = () => ({
  sketch: [PAGE_M * UNIT, PAGE_M * UNIT], layouts: { wide: { span: [0, 0, PAGE_M * UNIT, PAGE_M * UNIT] } }, pick: [{ layout: 'wide' }],
  fit: { margin: [1, 1], alignY: 0.5, mode: 'contain' }
});
const frame = () => ({ id: FRAME, components: {
  viewport: { mode: 'fit', rect: { center: { x: 0, y: 0 }, size: { x: PAGE_M, y: PAGE_M } } },
  boundary: { bottom: true, top: false, left: true, right: true },
  collision: D('collision')
} });

export function newPage(name = '') {
  return {
    name: { es: name }, rev: 1, entities: {}, connections: [], exposed: [], stage: stage(),
    draw: { version: DRAW_VERSION, root: 'main', settings: {}, box: [-PAGE_M / 2, -PAGE_M / 2, PAGE_M / 2, PAGE_M / 2], unit: UNIT, view: { mode: 'fit', background: null },
      scenes: { main: { entities: { [FRAME]: frame() } } } },
    tt: { bg: '#ffffff', ink: '#000000', rules: [] }
  };
}
export function newGame(title = '') {
  const id = 'tt-' + Math.random().toString(36).slice(2, 10);
  return { format: 1, id, name: { es: title }, rev: 1, root: 'p1', scenes: { p1: newPage('1') }, assets: {}, settings: { tt: { v: TT_VERSION, vars: {} } } };
}
// is this a game of ours? (a file someone opens, a link's content)
export function isGame(doc) {
  return isObj(doc) && isObj(doc.scenes) && isObj(doc.settings?.tt) && Object.values(doc.scenes).every(p => isObj(p?.draw?.scenes?.[p.draw.root]?.entities));
}

// ── reading ──
export const title = (doc, lang) => pick(doc?.name, lang);
export const pageIds = doc => Object.keys(doc?.scenes || {});
export const pageOf = (doc, pageId) => doc?.scenes?.[pageId] || null;
export const pageName = (doc, pageId, lang) => pick(pageOf(doc, pageId)?.name, lang);
export const pageLook = (doc, pageId) => ({ bg: '#ffffff', ink: '#000000', ...(pageOf(doc, pageId)?.tt || {}) });
export const pageRules = (doc, pageId) => (Array.isArray(pageOf(doc, pageId)?.tt?.rules) ? pageOf(doc, pageId).tt.rules : []);
// every part of a page, the page's own frame included: { id: { id, components } }
export function entitiesOf(doc, pageId) {
  const d = pageOf(doc, pageId)?.draw;
  return d?.scenes?.[d.root]?.entities || {};
}
// its text parts, in the order they are drawn (the last is on top)
export const textIds = (doc, pageId) => Object.entries(entitiesOf(doc, pageId)).filter(([, e]) => e?.components?.ttText).map(([id]) => id);
export const partOf = (doc, pageId, id) => entitiesOf(doc, pageId)[id]?.components || null;
export const partRules = components => (Array.isArray(components?.ttBlocks?.rules) ? components.ttBlocks.rules : []);
export const vars = doc => (isObj(doc?.settings?.tt?.vars) ? doc.settings.tt.vars : {});
// the rules that run on every page of the game
export const gameRules = doc => (Array.isArray(doc?.settings?.tt?.rules) ? doc.settings.tt.rules : []);
// the variables a player may change from the browser's console
export const consoleVars = doc => (Array.isArray(doc?.settings?.tt?.console) ? doc.settings.tt.console.filter(n => typeof n === 'string' && /^[\p{L}_][\p{L}\p{N}_]*$/u.test(n)) : []);

// ── writing ──
export function withPage(doc, pageId, change) {
  const page = pageOf(doc, pageId);
  if (!page) return doc;
  return { ...doc, scenes: { ...doc.scenes, [pageId]: change(page) } };
}
export function withEntities(doc, pageId, entities) {
  return withPage(doc, pageId, page => ({ ...page, draw: { ...page.draw, scenes: { ...page.draw.scenes, [page.draw.root]: { ...page.draw.scenes[page.draw.root], entities } } } }));
}
// one part written whole (null: taken off the page)
export function withPart(doc, pageId, id, components) {
  const ents = { ...entitiesOf(doc, pageId) };
  if (components === null) delete ents[id]; else ents[id] = { id, components };
  return withEntities(doc, pageId, ents);
}
export const withPageLook = (doc, pageId, look) => withPage(doc, pageId, page => ({ ...page, tt: { ...(page.tt || {}), ...look } }));
export const withPageRules = (doc, pageId, rules) => withPageLook(doc, pageId, { rules });
export const withPartRules = (doc, pageId, id, rules) => {
  const c = partOf(doc, pageId, id);
  if (!c) return doc;
  const next = { ...c };
  if (rules?.length) next.ttBlocks = { ...(c.ttBlocks || {}), rules }; else delete next.ttBlocks;
  return withPart(doc, pageId, id, next);
};
// how hard things fall on a page (m/s², 0: nothing falls: a page seen from above), and which of its edges stop them
export const GRAVITY = 9.81;
export const pageGravity = (doc, pageId) => { const g = pageOf(doc, pageId)?.draw?.settings?.gravity; return typeof g === 'number' && Number.isFinite(g) ? g : GRAVITY; };
export const withGravity = (doc, pageId, g) => withPage(doc, pageId, page => ({ ...page, draw: { ...page.draw, settings: { ...(page.draw.settings || {}), gravity: Math.max(0, g) } } }));
export const WALLS = ['bottom', 'left', 'right', 'top'];
export const pageWalls = (doc, pageId) => { const b = partOf(doc, pageId, FRAME)?.boundary || {}; return Object.fromEntries(WALLS.map(k => [k, b[k] === true])); };
export function withWalls(doc, pageId, walls) {
  const c = partOf(doc, pageId, FRAME);
  if (!c) return doc;
  return withPart(doc, pageId, FRAME, { ...c, boundary: { ...(c.boundary || {}), ...Object.fromEntries(WALLS.filter(k => k in walls).map(k => [k, walls[k] === true])) } });
}
export const withTitle = (doc, text) => ({ ...doc, name: { ...(isObj(doc.name) ? doc.name : {}), es: text } });
export const withVars = (doc, v) => ({ ...doc, settings: { ...doc.settings, tt: { ...(doc.settings?.tt || { v: TT_VERSION }), vars: v } } });
export const withConsole = (doc, names) => ({ ...doc, settings: { ...doc.settings, tt: { ...(doc.settings?.tt || { v: TT_VERSION, vars: {} }), console: names } } });
// the long lists of words a game brings: a name → one of the lists todo tipo comes with, or the words themselves (js/tt/word-list.js)
export const withLists = (doc, lists) => ({ ...doc, settings: { ...doc.settings, tt: { ...(doc.settings?.tt || { v: TT_VERSION, vars: {} }), lists } } });
// the stylesheets of web fonts a game brings (addresses), and the ones a document has
export const withFonts = (doc, fonts) => ({ ...doc, settings: { ...doc.settings, tt: { ...(doc.settings?.tt || { v: TT_VERSION, vars: {} }), fonts } } });
export const fontSheets = doc => (Array.isArray(doc?.settings?.tt?.fonts) ? doc.settings.tt.fonts.filter(u => typeof u === 'string' && /^https?:\/\//.test(u)) : []);
export const withGameRules = (doc, rules) => ({ ...doc, settings: { ...doc.settings, tt: { ...(doc.settings?.tt || { v: TT_VERSION, vars: {} }), rules } } });

// the part tools' edit of a page (a patch over its parts, js/draw-edits.js), written into the page itself:
// a game's pages never carry a patch
export function bake(doc, pageId, patch) {
  const d = pageOf(doc, pageId)?.draw;
  if (!d) return doc;
  const run = applyDrawPatch(entitiesOf(doc, pageId), d.settings || {}, patch, doc.assets || {}, { scenes: d.scenes, root: d.root });
  const next = withPage(doc, pageId, page => ({ ...page, draw: { ...page.draw, settings: run.settings, scenes: run.scenes } }));
  return { ...next, assets: run.assets };
}

// ── pages ──
const freshPageId = doc => { for (let n = 1; ; n++) if (!doc.scenes[`p${n}`]) return `p${n}`; };
// a new empty page after `afterId` (at the end without one); → { doc, id }
export function addPage(doc, afterId = null, page = null) {
  const id = freshPageId(doc), scenes = {}, made = page || newPage(String(pageIds(doc).length + 1));
  let placed = false;
  for (const [k, v] of Object.entries(doc.scenes)) { scenes[k] = v; if (k === afterId) { scenes[id] = made; placed = true; } }
  if (!placed) scenes[id] = made;
  return { doc: { ...doc, scenes }, id };
}
export function duplicatePage(doc, pageId) {
  const page = pageOf(doc, pageId);
  if (!page) return { doc, id: pageId };
  return addPage(doc, pageId, structuredClone(page));
}
// the last page stays: a game has at least one
export function removePage(doc, pageId) {
  const ids = pageIds(doc);
  if (ids.length < 2 || !doc.scenes[pageId]) return doc;
  const scenes = { ...doc.scenes };
  delete scenes[pageId];
  return { ...doc, scenes, root: doc.root === pageId ? Object.keys(scenes)[0] : doc.root };
}
export function movePage(doc, pageId, to) {
  const ids = pageIds(doc).filter(id => id !== pageId);
  if (!doc.scenes[pageId]) return doc;
  ids.splice(Math.max(0, Math.min(ids.length, to)), 0, pageId);
  return { ...doc, scenes: Object.fromEntries(ids.map(id => [id, doc.scenes[id]])) };
}

// ── parts ──
// the components of a new text part. box: its size (js/tt/text-part.js boxFor), which the caller measures
export function textPart({ text = '', x = 0, y = 0, rotation = 0, scale = 1, box = null, ...look } = {}) {
  return {
    transform: { pos: { x, y }, rotation, scale },
    box: { ...D('box'), ...(box || { width: TEXT_SIZE * 2, height: TEXT_SIZE * 1.2 }) },
    ttText: normalizeText({ size: TEXT_SIZE, ...look, text })
  };
}
export const freshPartId = (doc, pageId, word = 'texto') => freshId(entitiesOf(doc, pageId), word);

// What a part does on the page, as the engine's own components (js/draw-components.js). A part is one of:
//   'still'   it stays where it is put, and nothing touches it
//   'solid'   it stays, and things land on it
//   'falls'   it has weight: it falls, lands, is pushed
export const BODIES = ['still', 'solid', 'falls'];
export const bodyOf = c => (c?.dynamicBody ? 'falls' : c?.collision ? 'solid' : 'still');
export function withBody(components, kind) {
  const c = { ...components };
  delete c.dynamicBody; delete c.collision;
  if (kind === 'solid' || kind === 'falls') c.collision = components.collision || D('collision');
  if (kind === 'falls') c.dynamicBody = components.dynamicBody || D('dynamicBody');
  return c;
}
// how soon a part with weight stops by itself (the engine's drag: 0 coasts for ever, 2 stops at once): what
// makes a thrown word glide on a page where nothing falls
export function withDrag(components, drag, turn = drag) {
  if (!components.dynamicBody) return components;
  return { ...components, dynamicBody: { ...components.dynamicBody, drag, angularDrag: turn } };
}
// taken with a finger while the game plays (the engine's `draggable`)
export const isDraggable = c => Boolean(c?.draggable);
export function withDraggable(components, on) {
  const c = { ...components };
  if (on) c.draggable = components.draggable || D('draggable'); else delete c.draggable;
  return c;
}
