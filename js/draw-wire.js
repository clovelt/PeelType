// draw-wire.js — the wires of a draw scene (his editor's: what a button or a sensor says, and what it works),
// for the on-page tools (js/draw-edit.js) and the panel (js/draw-inspector.js). A wire is nothing but a part's
// id in a field of the part it works; which fields, and what reads them, is js/body-systems.js.
import { DRAW_COMPONENTS, DRAW_UNITS, propLabel } from './draw-components.js';
import { PROPS } from './body-systems.js';
import { drawComponentDefault } from './draw-upgrade.js';

// what gives something out: a button (pressed, on press) and a sensor (is inside, on enter)
export const WIRE_SOURCES = ['onPress', 'sensor'];
// what takes a wire, and in one line what the wire then does
export const WIRE_TAKERS = {
  inputMapping: 'The wire changes this drive’s value while the button is pressed or something is in the sensor.',
  instantiator: 'The wire puts a copy of a scene into the world on each press, or each time something enters.',
  restart: 'The wire starts the scene over on a press, or when something enters.',
  forceOnPress: 'The wire pushes while the button is pressed or something is in the sensor.'
};
export const isSource = C => WIRE_SOURCES.some(n => C?.[n]);
export const isWireField = (component, path) => Object.hasOwn(WIRE_TAKERS, component) && path === (component === 'inputMapping' ? 'drives[].source' : 'source');

/* ---------- what components need of each other (the panel's Add list, and a wire dropped on a part) ---------- */

// a rope is dragged by its segments, without being one body
export const requiresOf = (name, components) => (DRAW_COMPONENTS[name]?.requires || []).filter(r => !(name === 'draggable' && r === 'dynamicBody' && components.rope));
export const canAdd = (name, components) => !Object.hasOwn(components, name) && (!DRAW_COMPONENTS[name].needsAny || DRAW_COMPONENTS[name].needsAny.some(n => Object.hasOwn(components, n)));
export function addComponent(components, name) {
  if (Object.hasOwn(components, name)) return;
  const needed = [...requiresOf(name, components), ...(DRAW_COMPONENTS[name]?.brings || [])];
  for (const r of needed) addComponent(components, r);
  components[name] = drawComponentDefault(name) ?? DRAW_COMPONENTS[name]?.make?.() ?? {}; // make: a script's (js/draw-scripts.js)
}

/* ---------- the fields ---------- */

const drivesOf = C => (Array.isArray(C.inputMapping?.drives) ? C.inputMapping.drives : []);
// a new drive as the panel's Add makes it. On a part that bends it drives the bend (his own -30 is degrees of it)
function freshDrive(C) {
  const drive = {};
  for (const p of DRAW_COMPONENTS.inputMapping.props) {
    if (p.path.startsWith('drives[].') && !p.optional) drive[p.path.slice(9)] = structuredClone(p.def);
  }
  if (C.bend) Object.assign(drive, { component: 'bend', prop: 'offset' });
  return drive;
}
// the fields of one part that can hold a wire: [{ name, path, index? }]. A mapping with no drives yet has
// one: the drive a wire would make
export function wireFields(C) {
  return Object.keys(WIRE_TAKERS).filter(n => C?.[n]).flatMap(name => {
    if (name !== 'inputMapping') return [{ name, path: [name, 'source'] }];
    return Array.from({ length: Math.max(1, drivesOf(C).length) }, (_, index) => ({ name, index, path: [name, 'drives', index, 'source'] }));
  });
}
const valueAt = (C, path) => path.reduce((o, k) => o?.[k], C);
// every wire among the parts: [{ from, to, field }]
export function wiresOf(entities) {
  return Object.entries(entities).flatMap(([to, e]) => wireFields(e.components).flatMap(field => {
    const from = valueAt(e.components, field.path);
    return typeof from === 'string' && from && entities[from] ? [{ from, to, field }] : [];
  }));
}
export function wired(C, field, from) {
  const next = structuredClone(C);
  if (field.name === 'inputMapping') {
    const drives = drivesOf(next);
    if (!drives[field.index]) drives[field.index] = freshDrive(next);
    next.inputMapping.drives = drives;
  }
  valueAt(next, field.path.slice(0, -1)).source = from;
  return next;
}
export function unwired(C, field) {
  const next = structuredClone(C), holder = valueAt(next, field.path.slice(0, -1));
  if (holder) delete holder.source;
  return next;
}
// what could be added to a part with no field for a wire
export const wireOffers = C => Object.keys(WIRE_TAKERS).filter(n => canAdd(n, C));
export function addWired(C, name, from) {
  const next = structuredClone(C);
  addComponent(next, name);
  return wired(next, wireFields(next).find(f => f.name === name), from);
}
// a field's name in the menu (T translates)
export function wireLabel(C, field, T) {
  if (field.name !== 'inputMapping') return T(DRAW_COMPONENTS[field.name].title);
  const drive = drivesOf(C)[field.index], driven = DRAW_COMPONENTS[drive?.component];
  const prop = driven?.props.find(p => p.path === drive.prop);
  const what = drive?.component && drive.prop ? ` · ${driven ? T(driven.title) : drive.component} ${T(prop ? propLabel(prop) : drive.prop)}` : '';
  return `${T('Drive')} ${field.index + 1}${what}`;
}

/* ---------- the values a drive can change ---------- */

// (a copy's own place is read when the copy is made: a drive would change nothing there)
const NOT_DRIVEN = ['inputMapping', 'instance', 'nestedDemo'];
const FIRST = ['transform', 'motor', 'linkDrive', 'bend', 'circle', 'box', 'capsule', 'line', 'rope', 'filled', 'graphic', 'dynamicBody', 'collision'];
const rank = n => (FIRST.includes(n) ? FIRST.indexOf(n) : FIRST.length);
// what of this part a drive can change: [{ name, props }]. The engine's own table of drivable values
// (js/body-systems.js), of the values the panel names, on the components the part has
export function drivables(C) {
  if (C?.instance) return []; // (nothing of a copy's own is read again once it is made)
  return Object.keys(DRAW_COMPONENTS).filter(n => C?.[n] && PROPS[n] && !NOT_DRIVEN.includes(n)).sort((a, b) => rank(a) - rank(b))
    .map(name => ({ name, props: DRAW_COMPONENTS[name].props.filter(p => Object.hasOwn(PROPS[name], p.path) && ['number', 'point', 'color', 'boolean'].includes(p.kind)) }))
    .filter(g => g.props.length);
}
const read = (data, path) => path.split('.').reduce((o, k) => o?.[k], data);
// the two ends of a new drive: it rests at what the value is now, and pressing makes a difference one can see
function driveEnds(name, prop, data) {
  const kept = read(data, prop.path) ?? prop.def;
  if (prop.kind === 'boolean') return { invert: (kept ?? prop.path === 'visible') === true };
  if (prop.kind === 'color') {
    const from = Array.isArray(kept) ? [...kept] : [1, 1, 1, 1], light = from[0] * 0.3 + from[1] * 0.6 + from[2] * 0.1 > 0.5;
    return { from, to: [...(light ? [0, 0, 0] : [1, 1, 1]), from[3] ?? 1] };
  }
  if (prop.kind === 'point') {
    const min = { x: kept?.x ?? 0, y: kept?.y ?? 0 }, by = ['force', 'applied'].includes(prop.path) ? 9.81 : 0.2;
    return { min, max: { x: min.x, y: Math.round((min.y + by) * 1e4) / 1e4 } };
  }
  const off = typeof kept === 'number' ? kept : prop.path === 'opacity' || prop.path === 'scale' ? 1 : 0, unit = DRAW_UNITS[prop.unit];
  const on = unit ? unit.from(unit.to(off) > 0.5 ? 0 : 1)
    : prop.path === 'opacity' ? (off > 0.5 ? 0.2 : 1)
    : prop.path === 'rotation' ? off + 90
    : name === 'bend' && prop.path === 'offset' ? off - 30
    : ['order', 'layers', 'watches'].includes(prop.path) ? off + 1
    : ['scale', 'radius', 'width', 'height', 'length', 'segment'].includes(prop.path) ? (off ? off * 1.5 : 1)
    : off ? off * 2 : name === 'motor' ? 360 : 1;
  return { off, on: Math.round(Math.max(prop.min ?? -Infinity, Math.min(prop.max ?? Infinity, on)) * 1e6) / 1e6 };
}
// the part with its drive number `index` (made, with the mapping, when there is none) wired from `from` and
// aimed at one value
export function aimed(C, index, from, name, path) {
  const base = structuredClone(C);
  addComponent(base, 'inputMapping');
  const next = wired(base, { name: 'inputMapping', index, path: ['inputMapping', 'drives', index, 'source'] }, from);
  const prop = DRAW_COMPONENTS[name].props.find(p => p.path === path), drive = next.inputMapping.drives[index];
  delete drive.invert;
  Object.assign(drive, { component: name, prop: path, invert: false }, driveEnds(name, prop, next[name]));
  return next;
}
