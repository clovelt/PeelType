// The inspector of a draw scene: the values of one part (renderDrawInspector) and the list of parts with
// the "add" menu and the scene's settings (renderDrawParts). The catalogue of components is draw-components.js.
// Both may be called again and again with new data; what has the same shape is updated in place, so the
// field being typed in keeps its caret.
import { DRAW_COMPONENTS, DRAW_GROUPS, DRAW_UNITS, entityWord, propLabel } from './draw-components.js';
import { isSource, isWireField, requiresOf, canAdd, addComponent } from './draw-wire.js';
import { makeSound } from './body-host.js';
import { saveSound, loadSound, soundBytes } from './draw-store.js';
import { readBrush, keepBrush, BRUSH_WIDTHS } from './draw-pen.js';
import { ALIGNS, needs } from './draw-arrange.js';

const TYPING_WAIT = 300;
const openMore = new Set(); // component names whose "More" is open
// what is folded shut: component names, and the panel's own groups ("@scene", "@sounds"); kept in this browser
const SHUT_KEY = 'tirita.partsFolded';
const shut = new Set((() => { try { const v = JSON.parse(localStorage.getItem(SHUT_KEY)); return Array.isArray(v) ? v : []; } catch { return []; } })());
function setShut(name, on) {
  if (on) shut.add(name); else shut.delete(name);
  try { localStorage.setItem(SHUT_KEY, JSON.stringify([...shut])); } catch { /* not kept then */ }
}
const inspectors = new WeakMap(), partLists = new WeakMap();

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const isBag = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const getAt = (obj, path) => path.reduce((o, k) => (o === null || typeof o !== 'object' ? undefined : o[k]), obj);
function setAt(obj, path, value) {
  let o = obj;
  for (let i = 0; i < path.length - 1; i++) {
    if (o[path[i]] === null || typeof o[path[i]] !== 'object') o[path[i]] = typeof path[i + 1] === 'number' ? [] : {};
    o = o[path[i]];
  }
  if (value === undefined) delete o[path.at(-1)]; else o[path.at(-1)] = value;
}
// "e-db48ae45-142e-…" → "db48ae"; an instance's "outer/inner" keeps both ends short
const shortId = (id) => String(id).split('/').map((s) => {
  const m = /^[a-z]+-([0-9a-f]{8})-[0-9a-f]{4}-/i.exec(s);
  return m ? m[1].slice(0, 6) : s.length > 14 ? `${s.slice(0, 13)}…` : s;
}).join('/');
// Is this field the one being edited? It is when it has the focus, or when it shows as a number control
// (js/editor-numbers.js: the field is out of sight, its control comes right after it) that has the focus or is
// being dragged. A field in hand is not written back: it holds what the person is giving it.
const inHand = (el) => el === document.activeElement || Boolean(el?.classList?.contains('ux-num-held')
  && (el.nextElementSibling?.contains(document.activeElement) || el.nextElementSibling?.querySelector('.tweaking')));
const round = (n) => (n !== 0 && Math.abs(n) < 1e-4 ? String(Number(n.toPrecision(3))) : String(Number(n.toFixed(4))));
const readNumber = (str) => {
  const s = String(str).trim().replace(',', '.');
  const n = s === '' ? NaN : Number(s);
  return Number.isFinite(n) ? n : null;
};
const clamp = (n, min, max) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
const toHex = (c) => `#${[0, 1, 2].map((i) => Math.round(clamp(Number(c?.[i]) || 0, 0, 1) * 255).toString(16).padStart(2, '0')).join('')}`;
const fromHex = (hex) => [1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * 10000) / 10000);

// ---- icons (the editor's line icons, js/editor-settings.js) ----
const ICONS = {
  transform: 'move', drawing: 'curve', graphic: 'eye', filled: 'palette', ropeLine: 'brush',
  circle: 'circle', box: 'box', capsule: 'capsule', polygon: 'polygon', line: 'line', rope: 'rope',
  dynamicBody: 'weight', worldFriction: 'friction', collision: 'impact', collisionGroup: 'folder', boundary: 'dashed',
  pinJoint: 'pin', link: 'rod', angle: 'angle', pointOnLine: 'onLine', bend: 'angle', deformable: 'deform',
  motor: 'motor', linkDrive: 'motor', linkFriction: 'friction', lerpToTarget: 'target', copyPosition: 'copy', follow: 'video',
  inputMapping: 'sliders', onPress: 'press', draggable: 'hand', followsMouse: 'mouse', avoidsPointer: 'pointer', instantiator: 'copyPlus', restart: 'restart',
  force: 'force', forceSource: 'force', forceOnPress: 'force', sensor: 'sensor',
  soundPlayer: 'volume', collisionSound: 'bell', group: 'shapes', instance: 'layers', viewport: 'camera'
};
// what a part is, for its icon: what it does (a button, a sensor) before the shape it has
const KIND_ORDER = ['motor', 'pinJoint', 'link', 'angle', 'pointOnLine', 'viewport', 'collisionGroup', 'group', 'instance', 'sensor', 'onPress', 'drawing',
  'rope', 'polygon', 'box', 'circle', 'capsule', 'line', 'instantiator', 'forceSource', 'restart', 'soundPlayer'];
const partIcon = (components) => ICONS[KIND_ORDER.find((n) => Object.hasOwn(components || {}, n))] || (Object.hasOwn(components || {}, 'transform') ? 'point' : 'dot');
const icon = (api, name) => api.icon?.(name) || '';
// a button that shows an icon: its words are there for a screen reader, the search box and the right-click menu
function iconButton(api, name, attrs, label, help, cls = 'dx-i') {
  return `<button type="button" class="${cls}" data-ico="${name}" ${attrs} data-help="${esc(help)}">${icon(api, name) || (name === 'x' ? '×' : '')}<span class="dx-vh">${esc(label)}</span></button>`;
}
// the same buttons as entries of the editor's right-click menu; the button is looked up again when chosen
function menuEntries(root, buttons) {
  return [...buttons].filter((b) => b && !b.hidden && b.dataset.key).map((b) => {
    const label = (b.dataset.menu || b.textContent).trim(), key = b.dataset.key;
    return { icon: b.dataset.ico || 'dot', label: `${label}${b.getAttribute('aria-pressed') === 'true' ? ' ✓' : ''}`, raw: true, help: b.dataset.help, disabled: b.disabled || b.getAttribute('aria-disabled') === 'true',
      run: () => (b.isConnected ? b : [...root.querySelectorAll('[data-key]')].find((x) => x.dataset.key === key && x.dataset.n === b.dataset.n))?.click() };
  });
}

// ---- the catalogue's flat paths ("drives[].min") as a tree ----
const trees = new WeakMap(); // by the catalogue's entry: a script's changes with its code
function treeOf(name) {
  const info = DRAW_COMPONENTS[name];
  if (trees.has(info)) return trees.get(info);
  const root = { kids: new Map() };
  for (const prop of DRAW_COMPONENTS[name].props) {
    let node = root;
    for (const seg of prop.path.match(/\[\]|[^.[\]]+/g)) {
      if (seg === '[]') node = node.item || (node.item = { kids: new Map() });
      else {
        if (!node.kids.has(seg)) node.kids.set(seg, { key: seg, kids: new Map() });
        node = node.kids.get(seg);
      }
    }
    node.prop = prop;
  }
  trees.set(info, root);
  return root;
}
// what a new list item holds: every field that is not optional, at its default
function freshValue(node) {
  const p = node.prop;
  if (node.kids.size) return Object.fromEntries([...node.kids.values()].filter((k) => !k.prop.optional).map((k) => [k.key, freshValue(k)]));
  if (p.def !== undefined) return structuredClone(p.def);
  return { number: p.min ?? 0, boolean: false, string: '', point: { x: 0, y: 0 }, color: [1, 1, 1, 1], list: [], entityRefList: [] }[p.kind] ?? '';
}
const ITEM_NAMES = { parts: 'Part', anchors: 'Anchor', drives: 'Drive', stops: 'Stop', weights: 'Value' };

// ---- what components need of each other ----
// (requiresOf, addComponent: js/draw-wire.js, shared with a wire dropped on a part)
const requiredBy = (name, components) => Object.keys(components).filter((k) => k !== name && requiresOf(k, components).includes(name));
// where it is, how it looks, its shape, its body, what it touches; then the rest in the catalogue's order
const FIRST = ['transform', 'drawing', 'graphic', 'filled', 'ropeLine', 'polygon', 'box', 'circle', 'capsule', 'line', 'rope', 'dynamicBody', 'collision', 'collisionGroup'];
const placeOf = (n) => (FIRST.includes(n) ? FIRST.indexOf(n) : FIRST.length);
const orderedNames = (all) => {
  const components = Object.fromEntries(Object.entries(all).filter(([n]) => !n.startsWith('@'))); // (@m: a copy's parts)
  const known = Object.keys(DRAW_COMPONENTS).filter((n) => Object.hasOwn(components, n)).sort((a, b) => placeOf(a) - placeOf(b));
  return [...known, ...Object.keys(components).filter((n) => !Object.hasOwn(DRAW_COMPONENTS, n))];
};

// his loader drops these until they name what they join
const UNNAMED = {
  pinJoint: (d) => !(d.parts || []).some((p) => p?.body),
  link: (d) => !(d.a && d.b),
  angle: (d) => !(d.p && d.a && d.b),
  pointOnLine: (d) => !(d.p && d.a && d.b),
  group: (d) => (d.members || []).filter(Boolean).length < 2
};

// ---- naming other parts ----
const partName = (entity, id, T) => {
  if (!entity) return `${shortId(id)} · ${T('missing')}`;
  const set = entity.components?.collisionGroup?.name;
  return `${T(entityWord(entity.components))} · ${set || shortId(id)}`;
};
// which parts a reference prop may name
function refFilter(field) {
  const { prop, component, selfId } = field;
  if (isWireField(component, prop.path)) return (entity) => isSource(entity?.components); // a button or a sensor
  const needs = component === 'collision' ? ['collisionGroup'] : prop.ref || [];
  const notSelf = prop.kind === 'entityRefList';
  return (entity) => {
    if (!entity?.components || (notSelf && entity.id === selfId)) return false;
    const has = (n) => Object.hasOwn(entity.components, n);
    return !needs.length || (prop.refAny ? needs.some(has) : needs.every(has));
  };
}
function refOptions(st, field, chosen) {
  const { T } = st.api, filter = refFilter(field);
  const known = field.entities || st.model.entities;
  const list = Object.entries(known || {}).map(([id, e]) => ({ ...e, id })).filter(filter);
  if (field.prop.kind === 'entityRefList') {
    const taken = new Set(chosen);
    return `<option value="">${esc(T('Add…'))}</option>${list.filter((e) => !taken.has(e.id)).map((e) => `<option value="${esc(e.id)}">${esc(partName(e, e.id, T))}</option>`).join('')}`;
  }
  const value = typeof chosen === 'string' ? chosen : '';
  if (value && !list.some((e) => e.id === value)) list.push({ ...(known?.[value] || { missing: true }), id: value });
  return `<option value="">${isWireField(field.component, field.prop.path) ? esc(T('none')) : '—'}</option>${list.map((e) => `<option value="${esc(e.id)}">${esc(partName(e.missing ? null : e, e.id, T))}</option>`).join('')}`;
}

// ---- the scene's sounds: audio events (a few clips, a volume and a pitch) and the clips' bytes ----
// st.model.assets is the scene's assets as they run. A clip added in the editor names its bytes in this
// browser's store (content.store); a scene file's own carry them (content.data).
const eventsOf = (assets) => {
  const seen = new Map();
  return Object.entries(assets || {}).filter(([, a]) => a?.kind === 'audioEvent').map(([id, a]) => {
    const name = String(a.content?.name || '') || shortId(id), n = (seen.get(name) || 0) + 1;
    seen.set(name, n);
    return { id, name: n > 1 ? `${name} (${n})` : name, content: a.content || {} };
  });
};
const clipsOf = (assets, id) => { const a = assets?.[id]; return a?.kind === 'sound' ? [id] : a?.content?.clips || []; };
const storeOf = (assets, clip) => { const c = assets?.[clip]?.content; return c && !c.data && typeof c.store === 'string' ? c.store : ''; };
// bytes the store was asked for and does not hold; `again` renders once the answer is in
const absent = new Set(), asked = new Set();
function isAbsent(assets, clip, again) {
  const key = storeOf(assets, clip);
  if (!key || soundBytes(key)) return false;
  if (!asked.has(key)) {
    asked.add(key);
    loadSound(key).then(() => { asked.delete(key); again?.(); }, () => { absent.add(key); again?.(); });
  }
  return absent.has(key);
}
const eventAbsent = (assets, id, again) => clipsOf(assets, id).map((clip) => isAbsent(assets, clip, again)).includes(true);
const NOT_HERE = 'not in this browser: add the file again';
function eventOptions(st, value) {
  const { T } = st.api, list = eventsOf(st.model.assets);
  const gone = value && !list.some((e) => e.id === value) ? `<option value="${esc(value)}">${esc(`${shortId(value)} · ${T(st.model.assets?.[value] ? 'sound' : 'missing')}`)}</option>` : '';
  return `<option value="">${esc(T('none'))}</option>${list.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}${gone}`;
}
function sceneOptions(st, component, value) {
  const { T } = st.api, list = st.model.choices?.[component] || [];
  const gone = value && !list.some((s) => s.id === value) ? `<option value="${esc(value)}">${esc(st.model.sceneNames?.[value] || `${shortId(value)} · ${T('missing')}`)}</option>` : '';
  return `<option value="">${esc(T('none'))}</option>${list.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}${gone}`;
}
// hearing a sound from the panel: the scene's own player, on an audio context of the editor's
let hearCtx = null, hearAssets = {}, heard = 0;
const hearPlayer = makeSound({ ctx: () => hearCtx }, (id) => hearAssets[id]);
export const hearStats = () => hearPlayer.stats(); // for tests
function hear(assets, id) {
  hearCtx ||= new (window.AudioContext || window.webkitAudioContext)();
  hearCtx.resume?.();
  hearAssets = assets;
  hearPlayer.stop(heard);
  heard = hearPlayer.play(id);
}

// ---- drawing by hand: the brush, and the faces of the chosen part's drawing ----
function brushHtml(T) {
  const colour = T('The colour of what is drawn next.'), width = T('How thick a line drawn next is, in pixels on the screen.');
  return `<div class="dx-grid"><div class="editor-row dx-row"><label data-help="${esc(colour)}">${esc(T('Brush colour'))}</label><div class="dx-ctl"><input type="color" data-brush="color" data-key="brush-color" aria-label="${esc(T('Brush colour'))}" data-help="${esc(colour)}"></div></div><div class="editor-row dx-row"><label data-help="${esc(width)}">${esc(T('Brush width'))}</label><div class="dx-ctl"><input type="number" data-brush="width" data-key="brush-width" min="${BRUSH_WIDTHS.min}" max="${BRUSH_WIDTHS.max}" step="1" aria-label="${esc(T('Brush width'))}" data-help="${esc(width)}"></div></div></div>`;
}
function fillBrush(box) {
  const brush = readBrush();
  for (const el of box.querySelectorAll('[data-brush]')) if (!inHand(el)) el.value = el.dataset.brush === 'color' ? toHex(brush.color) : round(brush.width);
}
function brushChange(el) {
  if (el.dataset.brush === 'color') keepBrush({ color: [...fromHex(el.value), 1] });
  else { const n = readNumber(el.value); if (n !== null) keepBrush({ width: n }); }
}
const facesOfDrawing = (st) => (st.model.assets?.[st.comps.drawing?.asset]?.content?.layers || []).flatMap((layer, l) => (layer?.faces || []).map((face, f) => ({ face, l, f })));
// the two drawing tools, in the head of the Drawing block
function penTools(st) {
  if (!st.api.onArm) return '';
  const { T } = st.api;
  return [['draw-on', 'pencil', 'Draw on it', 'Each stroke on the page adds a face to this drawing.'], ['erase', 'eraser', 'Erase', 'Click a face to take it away, or drag to rub out what you pass over.']]
    .map(([kind, ico, label, help]) => iconButton(st.api, ico, `data-pen-do="${kind}" data-key="pen-${kind}" aria-pressed="false"`, T(label), T(help))).join('');
}
// the faces as swatches, and how solid the chosen one is
function renderPen(st) {
  const box = st.root.querySelector('[data-pen]');
  if (!box || !st.api.onArm) return;
  const { T } = st.api, armed = st.model.armed, faces = facesOfDrawing(st);
  for (const b of st.root.querySelectorAll('[data-pen-do]')) b.setAttribute('aria-pressed', String(armed === b.dataset.penDo));
  const colour = T('The colour this face is filled with, in the original look.'), solid = T('How solid the colour is, from 0 to 1.');
  const swatches = faces.map(({ l, f }, i) => { const name = T('Face #').replace('#', i + 1); return `<span class="dx-face" data-face="${l}.${f}"><input type="color" data-paint="hex" data-key="face-${l}.${f}" aria-label="${esc(name)}" data-help="${esc(`${name} · ${colour}`)}"></span>`; }).join('');
  put(box, `${swatches ? `<div class="dx-row dx-full"><span class="dx-label" data-help="${esc(colour)}">${esc(T('Faces'))}</span><div class="dx-ctl"><div class="dx-faces">${swatches}</div><input type="number" class="dx-alpha" data-paint="alpha" data-key="face-alpha" min="0" max="1" step="0.01" aria-label="${esc(T('Opacity'))}" data-help="${esc(solid)}"></div></div>` : ''}${armed === 'draw-on' ? brushHtml(T) : ''}`);
  fillBrush(box);
  for (const { face, l, f } of faces) {
    const el = box.querySelector(`[data-face="${l}.${f}"] input`);
    if (el !== document.activeElement) el.value = toHex(face.color);
  }
  chooseFace(st);
}
// the swatch the opacity field speaks of
function chooseFace(st, key) {
  const faces = facesOfDrawing(st), alpha = st.root.querySelector('[data-paint="alpha"]');
  if (key) st.face = key;
  const at = faces.find(({ l, f }) => `${l}.${f}` === st.face) || faces[0];
  if (!at || !alpha) return;
  const now = `${at.l}.${at.f}`;
  for (const el of st.root.querySelectorAll('[data-face]')) el.classList.toggle('on', faces.length > 1 && el.dataset.face === now);
  if (inHand(alpha) && alpha.dataset.of === now) return;
  alpha.dataset.of = now;
  alpha.value = round(Number(at.face.color?.[3] ?? 1));
}
function paint(st, el) {
  const [l, f] = (el.dataset.of || el.closest('[data-face]').dataset.face).split('.').map(Number);
  const face = facesOfDrawing(st).find((x) => x.l === l && x.f === f)?.face;
  if (!face) return;
  const color = Array.isArray(face.color) ? [...face.color] : [0, 0, 0, 1];
  if (el.dataset.paint === 'hex') color.splice(0, 3, ...fromHex(el.value));
  else { const a = readNumber(el.value); if (a === null) return; color[3] = clamp(a, 0, 1); }
  st.api.onRecolor(l, f, color);
}

// ---- the inspector's markup ----
const UI_STEP = (p) => p.step ?? (p.kind === 'point' || Math.abs(p.def ?? 0) < 100 ? 0.01 : 1);

// one control; st.fields remembers what each stands for
function control(st, field, part, tag) {
  const i = st.fields.push({ ...field, ...st.ref, part }) - 1; // st.ref: the fields are of a part inside a copy
  return tag(`data-f="${i}" data-key="${esc(JSON.stringify([...field.path, part]))}"${field.index === undefined ? '' : ` data-n="${field.index}"`}`);
}
function numberInput(st, field, part, help, aria) {
  const p = field.prop, plain = p.kind === 'number';
  // the editor's drag reads min/max from the attributes and takes a missing one as 0
  return control(st, field, part, (a) => `<input type="number" ${a} min="${plain && p.min !== null ? p.min : '-Infinity'}" max="${plain && p.max !== null ? p.max : 'Infinity'}" step="${UI_STEP(p)}" aria-label="${esc(aria)}" data-help="${esc(help)}"${p.optional ? ' placeholder="—"' : ''}${/in degrees(?! a second)/.test(p.help) || /\.angle$/.test(p.path) ? ' data-angle' : ''}>`);
}
function controls(st, field) {
  const { T } = st.api, p = field.prop, help = T(p.help), aria = T(propLabel(p));
  const value = getAt(st.comps, field.path);
  switch (p.kind) {
    case 'number': return numberInput(st, field, 'value', help, aria);
    case 'string': if (p.asset === 'scene') {
      // one of the document's scenes by name, and the name of the one chosen
      const select = control(st, field, 'value', (a) => `<select ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">${sceneOptions(st, field.component, value)}</select>`);
      return select;
    }
    if (p.asset === 'audioEvent') {
      const select = control(st, field, 'value', (a) => `<select ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">${eventOptions(st, value)}</select>`);
      return `<div class="dx-sound">${select}${control(st, field, 'gone', (a) => `<small class="dx-gone" ${a} hidden>${esc(T(NOT_HERE))}</small>`)}</div>`;
    }
    return control(st, field, 'value', (a) => `<input type="text" spellcheck="false" autocomplete="off" ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">`);
    case 'boolean': return chip(st, field);
    case 'enum': return control(st, field, 'value', (a) => `<select ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">${p.optional ? '<option value="">—</option>' : ''}${p.options.map((o) => `<option value="${esc(o.value)}">${esc(T(o.label))}</option>`).join('')}</select>`);
    case 'point': return `<div class="dx-pair">${['x', 'y'].map((axis) => `<label class="dx-axis" data-help="${esc(help)}"><span>${esc(T(axis))}</span>${numberInput(st, field, axis, help, `${aria} ${T(axis)}`)}</label>`).join('')}</div>`;
    case 'color': {
      const opacity = T('How solid the colour is, from 0 to 1.');
      return `<div class="dx-color">${control(st, field, 'hex', (a) => `<input type="color" ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">`)}${control(st, field, 'alpha', (a) => `<input type="number" ${a} min="0" max="1" step="0.01" aria-label="${esc(T('Opacity'))}" data-help="${esc(opacity)}">`)}</div>`;
    }
    case 'entityRef': {
      const select = control(st, field, 'value', (a) => `<select ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">${refOptions(st, field, value)}</select>`);
      const pick = st.api.onPick ? control(st, field, 'pick', (a) => iconButton(st.api, 'target', a, T('Pick'), T('Click a part on the page to choose it.'))) : '';
      return `<div class="dx-ref">${select}${pick}</div>`;
    }
    case 'entityRefList': {
      const ids = Array.isArray(value) ? value : [];
      const chips = ids.map((id, i) => {
        if (typeof id !== 'string' || !id) return '';
        const name = partName((st.ref?.entities || st.model.entities)?.[id], id, T);
        return `<span class="dx-chip"><span>${esc(name)}</span>${control(st, { ...field, index: i }, 'unref', (a) => iconButton(st.api, 'x', a, T('Remove'), T('Take it out of this list.')))}</span>`;
      }).join('');
      return `<div class="dx-refs">${chips}${control(st, field, 'addref', (a) => `<select ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">${refOptions(st, field, ids)}</select>`)}</div>`;
    }
    case 'points': return `<div class="dx-note" data-help="${esc(help)}">${control(st, field, 'count', (a) => `<span ${a}></span>`)}<small>${esc(T(st.ref || st.model.member ? 'Not one copy’s own: drag them inside the scene.' : 'Drag them on the page.'))}</small></div>`;
    default: return `<div class="dx-note" data-help="${esc(help)}">${control(st, field, 'count', (a) => `<span ${a}></span>`)}<small>${esc(T('Not editable here.'))}</small></div>`;
  }
}
// an on/off value: an icon and its name, filled in while on. An optional one has a box that says whether it is written at all
const CHIP_ICONS = {
  visible: 'eye', lockPosition: 'lock', lockRotation: 'lock', autoMass: 'weight', loop: 'refresh', limit: 'angle', useMin: 'ruler', useMax: 'ruler', invert: 'shuffle',
  oneWay: 'arrowRight', stiff: 'activity', selfCollide: 'impact', holdFacing: 'hand', bottom: 'toBack', top: 'toFront', left: 'arrowLeft', right: 'arrowRight'
};
function chip(st, field) {
  const { T } = st.api, p = field.prop, help = T(p.help), label = T(propLabel(p));
  const box = control(st, field, 'value', (a) => `<input type="checkbox" ${a} aria-label="${esc(label)}" data-help="${esc(help)}">`);
  const chipHtml = `<label class="dx-chk" data-help="${esc(help)}">${box}${icon(st.api, CHIP_ICONS[field.path.at(-1)] || 'check')}<span>${esc(label)}</span></label>`;
  if (!p.optional) return chipHtml;
  const what = T('Write this value in the file; unticked, it is left out.');
  return `<span class="dx-opt"><label class="dx-set" data-help="${esc(what)}">${control(st, field, 'set', (a) => `<input type="checkbox" ${a} aria-label="${esc(`${label}: ${T('set')}`)}" data-help="${esc(what)}">`)}</label>${chipHtml}</span>`;
}
// values nobody types: the drawing's own name in the file, and what is only counted. They wait behind "More".
const TUCKED = new Set(['drawing.asset', 'polygon.starts']);
const isTucked = (component, p) => p.advanced || p.kind === 'raw' || TUCKED.has(`${component}.${p.path}`);
// short words that fit half a row
const SHORT_TEXT = new Set(['mode', 'prop', 'component', 'id']);
const isHalf = (st, p, key) => p.kind === 'number' || p.kind === 'color' || (p.kind === 'string' && !p.asset && SHORT_TEXT.has(key))
  || (p.kind === 'enum' && p.options.every((o) => st.api.T(o.label).length <= 9));
function rowsOf(st, component, node, path) {
  const kids = [...node.kids.values()].filter((k) => `${component}.${k.prop.path}` !== 'instance.overrides');
  const row = (kid) => rowOf(st, component, kid, [...path, kid.key], kids);
  const chips = kids.filter((k) => k.prop.kind === 'boolean');
  if (chips.length === 1 && !chips[0].prop.optional) {
    // one switch takes half a row; it never parts a smallest from a largest
    const at = kids.indexOf(chips[0]);
    if (kids[at + 1]?.key === 'min' && kids[at + 2]?.key === 'max') kids.splice(at + 2, 0, ...kids.splice(at, 1));
    return kids.map(row).join('');
  }
  let done = false;
  return kids.map((kid) => {
    if (kid.prop.kind !== 'boolean') return row(kid);
    if (done) return '';
    done = true; // several share one row, where the first of them stands
    const one = (k) => `<span class="dx-one${isTucked(component, k.prop) ? ' dx-adv' : ''}">${chip(st, { component, path: [...path, k.key], prop: k.prop, selfId: st.model.id })}</span>`;
    return `<div class="dx-chips dx-full${chips.every((k) => isTucked(component, k.prop)) ? ' dx-adv' : ''}">${chips.map(one).join('')}</div>`;
  }).join('');
}
function rowOf(st, component, node, path, kids = []) {
  const { T } = st.api, p = node.prop;
  const adv = isTucked(component, p) ? ' dx-adv' : '';
  const label = `<span class="dx-label" data-help="${esc(T(p.help))}">${esc(T(propLabel(p)))}</span>`;
  if (node.item && p.kind === 'list') return `<div class="dx-group dx-full${adv}">${listOf(st, component, node, path, label)}</div>`;
  if (p.kind === 'struct') return `<div class="dx-group dx-full${adv}">${label}<div class="dx-grid dx-indent">${rowsOf(st, component, node, path)}</div></div>`;
  const field = { component, path, prop: p, selfId: st.model.id };
  if (p.kind === 'boolean') return `<div class="dx-row dx-bool${adv}">${chip(st, field)}</div>`;
  // a smallest and its largest stand side by side
  const next = kids[kids.indexOf(node) + 1]?.key;
  const pair = (node.key === 'min' && next === 'max') || (node.key === 'tMin' && kids.some((k) => k.key === 'tMax')) ? ' dx-first' : '';
  return `<div class="editor-row dx-row${isHalf(st, p, node.key) ? '' : ' dx-full'}${pair}${adv}"><label data-help="${esc(T(p.help))}">${esc(T(propLabel(p)))}</label><div class="dx-ctl">${controls(st, field)}</div></div>`;
}
function listOf(st, component, node, path, label) {
  const { T } = st.api, list = getAt(st.comps, path);
  const items = Array.isArray(list) ? list : [];
  const field = { component, path, prop: node.prop, selfId: st.model.id, node };
  const itemName = ITEM_NAMES[node.key] || 'Item';
  const remove = (i) => control(st, { ...field, index: i }, 'remove', (a) => iconButton(st.api, 'x', a, T('Remove'), T('Remove this item from the list.'), 'dx-i dx-x'));
  const html = items.map((_, i) => {
    const at = [...path, i];
    if (!node.item.kids.size) {
      return `<div class="editor-row dx-row dx-full dx-item"><label data-help="${esc(T(node.item.prop.help))}">${esc(T(itemName))} ${i + 1}</label><div class="dx-ctl">${controls(st, { component, path: at, prop: node.item.prop, selfId: st.model.id })}${remove(i)}</div></div>`;
    }
    return `<div class="dx-item"><div class="dx-item-head"><span>${esc(T(itemName))} ${i + 1}</span>${remove(i)}</div><div class="dx-grid">${rowsOf(st, component, node.item, at)}</div></div>`;
  }).join('');
  // a pin holds two parts at most
  const full = component === 'pinJoint' && items.length >= 2;
  const add = control(st, field, 'add', (a) => iconButton(st.api, 'plus', `${a}${full ? ' aria-disabled="true"' : ''}`, T('Add'), T(full ? 'A pin holds two parts at most.' : 'Add an item to the list.'), 'dx-i dx-add-item'));
  return `<div class="dx-list-head">${label}${add}</div>${html ? `<div class="dx-list">${html}</div>` : ''}`;
}
// a script's name and its fields' are the person's own words: shown as written, never translated
function blockOf(st, name) {
  const info = DRAW_COMPONENTS[name];
  if (!info?.script) return blockHtml(st, name);
  const api = st.api, own = new Set([info.title, ...info.props.map(propLabel)]);
  st.api = { ...api, T: (s) => (own.has(s) ? s : api.T(s)) };
  try { return blockHtml(st, name); } finally { st.api = api; }
}
function blockHtml(st, name) {
  const { T } = st.api, info = DRAW_COMPONENTS[name];
  const needers = requiredBy(name, st.comps);
  const removeHelp = needers.length
    ? `${T('It cannot be removed while these need it:')} ${needers.map((n) => T(DRAW_COMPONENTS[n].title)).join(', ')}.`
    : T('Remove this from the part.');
  const remove = control(st, { component: name, path: [name] }, 'drop', (a) => iconButton(st.api, 'x', `${a}${needers.length ? ' aria-disabled="true"' : ''}`, T('Remove'), removeHelp, 'dx-i dx-x'));
  let body = '', more = '';
  if (!info) {
    body = `<div class="dx-note dx-full">${esc(T('This part comes from a script in the file. Not editable here.'))}</div>`;
  } else {
    if (info.needsRefs) body += `<div class="dx-note dx-full" data-unnamed="${esc(name)}"><small>${esc(T('It only stays once it names the parts it joins.'))}</small></div>`;
    if (name === 'drawing') body += '<div class="dx-full" data-pen></div>';
    body += rowsOf(st, name, treeOf(name), [name]);
    if (name === 'instance' || name === 'instantiator') body += sceneTools(st, name);
    if (info.props.some((p) => isTucked(name, p) && `${name}.${p.path}` !== 'instance.overrides')) {
      more = control(st, { component: name, path: [name] }, 'more', (a) => iconButton(st.api, 'more', `${a} aria-expanded="${openMore.has(name)}"`, T('More'), T('Show or hide the values that are seldom needed.'), 'dx-i dx-more'));
    }
  }
  const title = info ? T(info.title) : name, fold = T('Click to show or hide its values.');
  const closed = Boolean(body) && shut.has(name);
  const head = control(st, { component: name, path: [name] }, 'fold', (a) => `<button type="button" class="dx-fold" data-ico="${closed ? 'chevronDown' : 'chevronUp'}" data-menu="${esc(T(closed ? 'Show its values' : 'Hide its values'))}" ${a}${body ? ` aria-expanded="${!closed}"` : ' aria-disabled="true"'} data-help="${esc([info?.help ? T(info.help).replace(/[.\s]*$/, '.') : '', body ? fold : ''].filter(Boolean).join(' ') || title)}">${icon(st.api, 'chevronDown')}${icon(st.api, ICONS[name] || (info?.script ? 'code' : 'dot'))}<span class="dx-title">${esc(title)}</span></button>`);
  if (name === 'drawing' && st.model.member) body = `<div class="dx-note dx-full"><small>${esc(T('A drawing’s faces are shared by every copy: draw on them inside the scene.'))}</small></div>${body.replace('<div class="dx-full" data-pen></div>', '')}`;
  return `<div class="dx-comp${openMore.has(name) ? ' dx-open' : ''}${closed ? ' dx-shut' : ''}" data-c="${esc(name)}"><div class="dx-comp-head">${head}${name === 'drawing' && !st.model.member ? penTools(st) : ''}${more}${remove}</div>${body ? `<div class="dx-grid">${body}</div>` : ''}</div>`;
}
// under a scene field: the chosen scene's name, and for a copy the two things that can be done with it
function sceneTools(st, component) {
  const { T } = st.api, sid = st.comps[component]?.scene;
  if (!st.api.onRenameScene || st.model.sceneNames?.[sid] === undefined) return '';
  const help = T('What this scene is called in the lists of scenes; every copy of it goes by this name.');
  const name = `<div class="editor-row dx-row dx-full"><label data-help="${esc(help)}">${esc(T('Scene name'))}</label><div class="dx-ctl"><input type="text" spellcheck="false" autocomplete="off" data-scene-name="${esc(sid)}" data-key="scene-name-${esc(component)}" aria-label="${esc(T('Scene name'))}" data-help="${esc(help)}"></div></div>`;
  if (component !== 'instance') return name;
  const tool = (act, ico, label, what) => `<button type="button" class="dx-small" data-ico="${ico}" data-scene="${act}" data-key="scene-${act}" data-help="${esc(T(what))}">${icon(st.api, ico)}<span>${esc(T(label))}</span></button>`;
  return `${name}<div class="dx-bar dx-full">${tool('enter', 'folder', 'Edit its scene', 'Goes into the scene this is a copy of: what changes there shows on every copy')}${tool('apart', 'apart', 'Ungroup', 'Puts plain copies of its scene’s parts in its place, each on its own')}</div>`;
}
const NOT_A_COPYS = ['instance', 'viewport', 'boundary']; // (joints too: they need names before they are anything)
function addSelect(st) {
  const { T } = st.api, has = (n) => Object.hasOwn(st.comps, n);
  const groups = DRAW_GROUPS.map((g) => {
    const options = Object.entries(DRAW_COMPONENTS).filter(([n, c]) => c.group === g.id && !has(n) && !(st.model.member && (UNNAMED[n] || NOT_A_COPYS.includes(n))))
      .map(([n, c]) => `<option value="${esc(n)}"${canAdd(n, st.comps) ? '' : ' disabled'}>${esc(c.script ? c.title : T(c.title))}</option>`).join('');
    return options ? `<optgroup label="${esc(T(g.title))}">${options}</optgroup>` : '';
  }).join('');
  const help = T('Give this part something new. What it needs comes with it; greyed ones need a shape first.');
  const select = control(st, { path: [] }, 'component', (a) => `<select ${a} aria-label="${esc(T('Add…'))}" data-help="${esc(help)}"><option value="">${esc(T('Add…'))}</option>${groups}</select>`);
  return `<div class="dx-new">${icon(st.api, 'plus')}${select}</div>`;
}
function build(st) {
  const { T } = st.api, { id } = st.model;
  st.fields = [];
  const act = (what, ico, label, help, cls, hidden) => iconButton(st.api, ico, `data-do="${what}" data-key="do-${what}"${hidden ? ' hidden' : ''}`, T(label), T(help), `dx-i ${cls}`);
  const head = `<div class="dx-head">
      <span class="dx-word" data-help="${esc(`${T('The part selected. Its name in the file:')} ${id}`)}">${icon(st.api, partIcon(st.comps))}${esc(T(entityWord(st.comps)))}</span>
      <span class="dx-id">${esc(shortId(id))}</span>
      <span class="dx-mark"></span>
      ${act('restore', 'undo', 'Back to the file’s own', 'Forget every change made to this part and use what the file says.', 'dx-restore', true)}
      ${st.api.onDuplicate ? act('duplicate', 'copy', 'Duplicate', 'Makes a copy beside it', '') : ''}
      ${act('delete', 'trash', 'Delete', 'Delete this part from the scene.', 'dx-delete')}
    </div>`;
  const blocks = orderedNames(st.comps).map((n) => blockOf(st, n)).join('');
  st.root.innerHTML = `<div class="dx-insp">${st.model.member ? memberHead(st) : head}${blocks}${st.model.copy ? copyHtml(st) : ''}${addSelect(st)}</div>`;
}

/* ---- a copy of a scene: what it changes, and its parts ---- */
// model.copy: { changes: [{ rel, own, inner, rows }] (js/draw-scenes.js copyChanges), parts: [{ rel, components }] }
// model.member: { rel, changed: { component: [prop] | true } }: the part shown is one inside a copy
const NEEDS_SCENE = 'It names a part outside the scene, so the scene cannot hold it.';
function memberHead(st) {
  const { T } = st.api, { member } = st.model;
  const back = `<button type="button" class="dx-small" data-ico="arrowLeft" data-cp="whole" data-key="cp-whole" data-help="${esc(T('Goes back to the copy as a whole. Escape does the same.'))}">${icon(st.api, 'arrowLeft')}<span>${esc(T('Whole copy'))}</span></button>`;
  return `<div class="dx-head"><span class="dx-word" data-help="${esc(`${T('A part inside the copy. Its name in the file:')} ${member.rel}`)}">${icon(st.api, partIcon(st.comps))}${esc(T(entityWord(st.comps)))}</span><span class="dx-id">${esc(shortId(member.rel))}</span><span class="dx-mark">${esc(T('in this copy'))}</span>${back}</div>
    <div class="dx-note"><small>${esc(T('What you change here is this copy’s own: the scene and its other copies stay as they are.'))}</small></div>`;
}
// a value in a few words
function valueText(st, component, prop, value, entities) {
  const { T } = st.api, p = DRAW_COMPONENTS[component]?.props.find((x) => x.path === prop);
  const num = (v) => (typeof v === 'number' ? round(p?.unit ? Number(DRAW_UNITS[p.unit].to(v).toFixed(4)) : v) : String(v));
  if (value === undefined || value === '') return p?.kind === 'entityRef' ? T('none') : '—';
  if (p?.kind === 'entityRef') return partName(entities?.[value] || st.model.entities?.[value], value, T);
  if (p?.kind === 'color' && Array.isArray(value)) return `${toHex(value)}${Number(value[3] ?? 1) < 1 ? ` · ${round(Number(value[3]))}` : ''}`;
  if (typeof value === 'boolean') return T(value ? 'ticked' : 'unticked');
  if (p?.kind === 'enum') return T(p.options.find((o) => o.value === value)?.label || String(value));
  if (p?.asset === 'audioEvent') return eventName(st.model.assets, value);
  if (p?.asset === 'scene') return st.model.sceneNames?.[value] || shortId(value);
  if (component === 'inputMapping' && Array.isArray(value)) {
    // (a wire written in the copy: who works what)
    return value.map((d) => [d?.source ? partName(entities?.[d.source] || st.model.entities?.[d.source], d.source, T) : '', d?.component ? `${T(DRAW_COMPONENTS[d.component]?.title || d.component)} ${T(propLabel(DRAW_COMPONENTS[d.component]?.props.find((x) => x.path === d.prop) || { path: d.prop || '' }))}` : ''].filter(Boolean).join(' → ') || '—').join(', ') || '—';
  }
  if (Array.isArray(value)) return T(value.length === 1 ? '1 value' : '# values').replace('#', value.length);
  if (isBag(value)) return Object.values(value).map(num).join(', ');
  return num(value);
}
const rowTitle = (T, row) => `${DRAW_COMPONENTS[row.component] ? T(DRAW_COMPONENTS[row.component].title) : row.component}${row.added ? '' : ` · ${T(propLabel(DRAW_COMPONENTS[row.component]?.props.find((p) => p.path === row.prop) || { path: row.prop }))}`}`;
function wasText(st, group, row) {
  const { T } = st.api;
  if (!row.added) return `${T('Scene:')} ${valueText(st, row.component, row.prop, row.was, group.inner)} → ${T('this copy:')} ${valueText(st, row.component, row.prop, row.now, group.inner)}`;
  const set = Object.entries(row.now || {}).map(([k, v]) => `${T(propLabel(DRAW_COMPONENTS[row.component]?.props.find((p) => p.path === k) || { path: k }))} ${valueText(st, row.component, k, v, group.inner)}`).join(' · ');
  return `${T('Added by this copy')}${set ? `: ${set}` : ''}`;
}
function copyHtml(st) {
  const { T } = st.api, { changes, parts } = st.model.copy;
  const button = (act, ico, label, help, attrs = '') => iconButton(st.api, ico, `data-cp="${act}" data-key="cp-${act}${attrs ? `-${esc(attrs)}` : ''}"${attrs ? ` data-n="${esc(attrs)}"` : ''}`, T(label), T(help));
  const groups = changes.map((group, g) => {
    const rows = group.rows.map((row, r) => {
      const n = `${g}.${r}`, tree = DRAW_COMPONENTS[row.component] && treeOf(row.component).kids.get(row.component);
      const top = tree || (DRAW_COMPONENTS[row.component] && treeOf(row.component));
      st.ref = { selfId: group.rel, entities: group.inner };
      // the panel's own row for each value
      const controls = (row.added ? Object.keys(row.now || {}) : [row.prop]).map((key) => {
        const node = top?.kids.get(key);
        return node ? rowOf(st, row.component, node, ['@m', group.rel, row.component, key]) : `<div class="dx-note dx-full"><small>${esc(T('Not editable here.'))}</small></div>`;
      }).join('');
      st.ref = null;
      const apply = button('apply', 'forward', 'Apply to the scene', row.outside ? NEEDS_SCENE : 'Makes it the scene’s own value: every copy gets it, and this one no longer changes it.', n);
      return `<div class="dx-change" data-chg="${n}"><div class="dx-change-head"><span class="dx-change-what">${esc(rowTitle(T, row))}</span>${row.outside ? apply.replace('<button ', '<button aria-disabled="true" ') : apply}${button('reset', 'undo', 'Reset', 'Puts the scene’s value back in this copy.', n)}</div><small class="dx-was" data-was="${n}"></small><div class="dx-grid">${controls}</div></div>`;
    }).join('');
    return `<div class="dx-change-part"><div class="dx-change-name">${esc(partName({ components: group.own }, group.rel, T))}</div>${rows}</div>`;
  }).join('');
  const all = changes.length ? button('all', 'restart', 'Reset all', 'Puts every value back as the scene has it: this copy then changes nothing.') : '';
  const none = `<div class="dx-note"><small>${esc(T('This copy changes nothing.'))}</small></div>`;
  const list = parts.map((p) => `<button type="button" class="dx-member" data-ico="${partIcon(p.components)}" data-cp="part" data-n="${esc(p.rel)}" data-key="cp-part-${esc(p.rel)}" data-help="${esc(T('Shows this part’s values: what you change there is this copy’s own.'))}">${icon(st.api, partIcon(p.components))}<span>${esc(partName(p, p.rel, T))}</span></button>`).join('');
  const pick = st.api.onPickPart ? button('pick', 'target', 'Pick on the page', 'Click a part of this copy on the page to see its values.') : '';
  return `<div class="dx-copy"><div class="dx-changes"><div class="dx-change-top"><span class="dx-section">${esc(T('Changes in this copy'))}</span>${all}</div>${groups || none}</div><div class="dx-members"><div class="dx-change-top"><span class="dx-section">${esc(T('Parts of this copy'))}</span>${pick}</div><div class="dx-scroll">${list}</div></div></div>`;
}
// what a copy changes, marked on the fields of its part as changed fields are elsewhere in the editor
function markChanged(st) {
  const changed = st.model.member?.changed;
  for (const el of st.root.querySelectorAll('[data-f]')) {
    const f = st.fields[Number(el.dataset.f)];
    if (!f || !['value', 'x', 'y', 'hex', 'alpha', 'count', 'add'].includes(f.part)) continue;
    const inCopy = f.path[0] === '@m';
    const mine = inCopy || Boolean(changed && (changed[f.path[0]] === true || changed[f.path[0]]?.includes(f.path[1])));
    if (!inCopy && !changed) continue;
    el.classList.toggle('ux-changed', mine);
    const row = el.closest('.dx-row, .dx-chk, .dx-group');
    const label = row?.matches('.dx-chk') ? row.querySelector('span') : row?.querySelector(':scope > label, :scope > .dx-label, :scope > .dx-list-head > .dx-label, :scope > .dx-chk > span');
    label?.classList.toggle('ux-changed-label', mine);
  }
}
// put the model's values into the fields, leaving alone the one being typed in
function sync(st) {
  const { T } = st.api, state = st.model.state;
  const mark = st.root.querySelector('.dx-mark'), restore = st.root.querySelector('.dx-restore');
  // text is written only when it differs: writing the same words again still wakes the page watchers
  const markText = state === 'new' ? T('new') : state === 'edited' ? T('edited') : '';
  if (mark && mark.textContent !== markText) mark.textContent = markText;
  if (restore) restore.hidden = state !== 'edited';
  renderPen(st);
  for (const el of st.root.querySelectorAll('[data-scene-name]')) if (el !== document.activeElement) el.value = st.model.sceneNames?.[el.dataset.sceneName] ?? '';
  for (const el of st.root.querySelectorAll('[data-was]')) {
    const [g, r] = el.dataset.was.split('.').map(Number), group = st.model.copy?.changes[g], text = group?.rows[r] ? wasText(st, group, group.rows[r]) : '';
    if (el.textContent !== text) el.textContent = text;
  }
  for (const note of st.root.querySelectorAll('[data-unnamed]')) note.hidden = !UNNAMED[note.dataset.unnamed]?.(st.comps[note.dataset.unnamed] || {});
  for (const el of st.root.querySelectorAll('[data-f]')) {
    const f = st.fields[Number(el.dataset.f)];
    if (!f) continue;
    const typing = inHand(el) && el.tagName === 'INPUT' && el.type !== 'checkbox' && el.type !== 'color';
    const value = getAt(st.comps, f.path), p = f.prop;
    if (f.part === 'count') {
      const n = Array.isArray(value) ? value.length : isBag(value) ? Object.keys(value).length : 0;
      const word = p.kind === 'points' ? (n === 1 ? '1 corner' : '# corners') : (n === 1 ? '1 value' : '# values');
      const text = value === undefined && p.kind !== 'points' ? '—' : T(word).replace('#', n);
      if (el.textContent !== text) el.textContent = text;
    } else if (f.part === 'gone') el.hidden = !eventAbsent(st.model.assets, value, () => st.api.refresh?.());
    else if (p?.asset === 'scene') { refresh(el, sceneOptions(st, f.component, value)); el.value = typeof value === 'string' ? value : ''; }
    else if (p?.asset === 'audioEvent') { refresh(el, eventOptions(st, value)); el.value = typeof value === 'string' ? value : ''; }
    else if (f.part === 'set') el.checked = typeof value === 'boolean';
    else if (f.part === 'component' || f.part === 'addref') { if (f.part === 'addref') refresh(el, refOptions(st, f, value || [])); el.value = ''; }
    else if (!p || typing || ['pick', 'add', 'remove', 'unref', 'drop', 'more', 'fold'].includes(f.part)) continue;
    else if (p.kind === 'entityRef') { refresh(el, refOptions(st, f, value)); el.value = typeof value === 'string' ? value : ''; }
    else if (p.kind === 'boolean') {
      el.checked = Boolean(value ?? p.def);
      if (p.optional) el.hidden = typeof value !== 'boolean';
    } else if (p.kind === 'color') {
      const c = Array.isArray(value) ? value : p.def || [1, 1, 1, 1];
      el.value = f.part === 'hex' ? toHex(c) : round(Number(c[3] ?? 1));
    } else {
      let v = f.part === 'x' || f.part === 'y' ? value?.[f.part] ?? (p.optional ? undefined : p.def?.[f.part] ?? 0) : value ?? (p.optional ? undefined : p.def);
      if (p.kind === 'number' || p.kind === 'point') {
        if (typeof v === 'number' && Number.isFinite(v)) v = round(p.unit ? Number(DRAW_UNITS[p.unit].to(v).toFixed(4)) : v);
        else v = '';
      }
      const next = String(v ?? '');
      if (el.value !== next) el.value = next;
    }
  }
  markChanged(st);
}
// new options only when they differ (a list that is open stays as it is)
function refresh(select, html) {
  if (select.dxOptions === html) return;
  select.dxOptions = html;
  select.innerHTML = html;
}
// what decides whether the fields can be kept
function shapeOf(st) {
  const lengths = [];
  const walk = (node, value, path) => {
    for (const kid of node.kids.values()) {
      const v = value?.[kid.key], at = `${path}.${kid.key}`;
      if (kid.prop.kind === 'entityRefList') lengths.push(at, v || []);
      if (kid.item && kid.prop.kind === 'list') {
        lengths.push(at, v?.length || 0);
        (v || []).forEach((item, i) => walk(kid.item, item, `${at}.${i}`));
      }
      if (kid.prop.kind === 'struct') walk(kid, v, at);
    }
  };
  const names = orderedNames(st.comps);
  for (const n of names) if (DRAW_COMPONENTS[n]) walk(treeOf(n), st.comps[n], n);
  const { copy, member } = st.model;
  for (const g of copy?.changes || []) for (const [n, c] of Object.entries(g.own)) if (DRAW_COMPONENTS[n]) walk(treeOf(n), c, `${g.rel}.${n}`);
  if (copy) lengths.push(copy.changes.map((g) => [g.rel, entityWord(g.own), g.rows.map((r) => [r.component, r.prop || Object.keys(r.now || {}), r.outside])]), copy.parts.map((p) => [p.rel, entityWord(p.components)]));
  if (member) lengths.push(member.rel);
  // (the name row is there only for a scene that exists)
  for (const n of ['instance', 'instantiator']) if (st.comps[n]) lengths.push(n, st.comps[n].scene);
  return JSON.stringify([st.model.sceneId, st.model.id, names, DRAW_GROUPS.sig, lengths, entityWord(st.comps), st.api.T('Add…'), Boolean(st.api.onPick), Boolean(st.api.onArm)]);
}

// ---- the inspector's changes ----
// Typed values wait a moment; they are kept as a list of paths so a new model does not lose them.
const applied = (components, ops) => {
  const next = structuredClone(components);
  for (const op of ops.values()) setAt(next, op.path, structuredClone(op.value));
  return next;
};
function send(api, prev, next, name) {
  const { '@m': was, ...before } = prev, { '@m': now, ...after } = next;
  const rel = now && Object.keys(now).find((k) => !same(now[k], was?.[k]));
  if (rel) api.onMember(rel, structuredClone(now[rel]), name);
  else if (!same(before, after)) api.onChange(structuredClone(after), name);
}
function flush(st) {
  const job = st.pending;
  if (!job) return;
  clearTimeout(job.timer);
  st.pending = null;
  const next = applied(st.comps, job.ops);
  if (same(next, st.comps)) return;
  const prev = st.comps;
  st.comps = next;
  send(job.api, prev, next, job.name);
}
function write(st, path, value, name, wait) {
  const job = st.pending || (st.pending = { api: st.api, ops: new Map() });
  clearTimeout(job.timer);
  const key = JSON.stringify(path);
  job.ops.delete(key); // the latest goes last
  job.ops.set(key, { path, value });
  job.name = name;
  if (wait) job.timer = setTimeout(() => flush(st), TYPING_WAIT);
  else flush(st);
}
// a change of the whole part (components or list items added and taken away), done at once
function change(st, mutate, name) {
  flush(st);
  const next = structuredClone(st.comps);
  mutate(next);
  if (same(next, st.comps)) return;
  const prev = st.comps;
  st.comps = next;
  send(st.api, prev, next, name);
}
const undoName = (st, f) => `${cap(st.api.T(propLabel(f.prop)))} · ${st.api.T(DRAW_COMPONENTS[f.component].title)}`;

// an edit of one control → the value to write (nothing to write: no call)
function edit(st, el, wait) {
  const f = st.fields[Number(el.dataset.f)];
  if (!f) return;
  const p = f.prop;
  if (f.part === 'component') {
    const name = el.value;
    el.value = '';
    if (name) change(st, (c) => addComponent(c, name), `${st.api.T('Add')} · ${st.api.T(DRAW_COMPONENTS[name].title)}`);
    return;
  }
  if (!p) return;
  const named = undoName(st, f);
  const live = st.pending ? applied(st.comps, st.pending.ops) : st.comps;
  const current = getAt(live, f.path);
  if (f.part === 'addref') {
    const id = el.value;
    el.value = '';
    if (id) change(st, (c) => setAt(c, f.path, [...(getAt(c, f.path) || []), id]), named);
    return;
  }
  if (f.part === 'set') return write(st, f.path, el.checked ? false : undefined, named);
  if (p.kind === 'boolean') return write(st, f.path, el.checked, named);
  if (p.kind === 'enum' || p.kind === 'entityRef') return write(st, f.path, el.value === '' ? undefined : el.value, named);
  if (p.asset === 'scene') return write(st, f.path, el.value, named);
  if (p.kind === 'string') return write(st, f.path, p.optional && el.value === '' ? undefined : el.value, named, wait);
  if (p.kind === 'color') {
    const color = Array.isArray(current) ? current.slice() : [...(p.def || [1, 1, 1, 1])];
    if (f.part === 'hex') color.splice(0, 3, ...fromHex(el.value));
    else { const a = readNumber(el.value); if (a === null) return; color[3] = clamp(a, 0, 1); }
    return write(st, f.path, color, named, wait);
  }
  const axis = f.part === 'x' || f.part === 'y' ? f.part : null;
  const typed = readNumber(el.value);
  if (typed === null) {
    // emptied: an optional value goes away, any other stays as it was
    if (el.value.trim() !== '' || !p.optional) return;
    if (axis) {
      const other = [...el.closest('.dx-pair').querySelectorAll('[data-f]')].find((o) => o !== el);
      if (other.value.trim() !== '') return;
    }
    return write(st, f.path, undefined, named, wait);
  }
  const shown = clamp(typed, p.kind === 'number' ? p.min : null, p.kind === 'number' ? p.max : null);
  const base = getAt(st.comps, f.path);
  const stored = axis ? base?.[axis] : base;
  // the same as what is shown: keep every digit the file has
  if (typeof stored === 'number' && round(p.unit ? Number(DRAW_UNITS[p.unit].to(stored).toFixed(4)) : stored) === round(shown)) {
    if (st.pending) st.pending.ops.delete(JSON.stringify(axis ? [...f.path, axis] : f.path));
    return;
  }
  const value = p.unit ? DRAW_UNITS[p.unit].from(shown) : shown;
  if (!axis) return write(st, f.path, value, named, wait);
  if (isBag(current) && typeof current.x === 'number' && typeof current.y === 'number') return write(st, [...f.path, axis], value, named, wait);
  write(st, f.path, { x: p.def?.x ?? 0, y: p.def?.y ?? 0, ...(isBag(current) ? current : {}), [axis]: value }, named, wait);
}
function setFold(st, name, closed) {
  setShut(name, closed);
  const block = [...st.root.querySelectorAll('.dx-comp')].find((b) => b.dataset.c === name), button = block?.querySelector('.dx-fold');
  if (!button) return;
  block.classList.toggle('dx-shut', closed);
  button.setAttribute('aria-expanded', String(!closed));
  button.dataset.ico = closed ? 'chevronDown' : 'chevronUp';
  button.dataset.menu = st.api.T(closed ? 'Show its values' : 'Hide its values');
}
// what a right click offers: the buttons of the thing under it
function inspectorMenu(st, target) {
  const { T } = st.api, all = (q, from = st.root) => from.querySelectorAll(q);
  const block = target.closest('.dx-comp'), face = target.closest('[data-face]'), chipEl = target.closest('.dx-chip'), item = target.closest('.dx-item');
  const items = [];
  const add = (head, buttons) => { const more = menuEntries(st.root, buttons); if (more.length) items.push({ head }, ...more); };
  const change = target.closest('[data-chg]'), inCopy = target.closest('.dx-copy');
  if (inCopy) {
    if (change) add(change.querySelector('.dx-change-what').textContent, all('[data-cp]', change));
    const member = target.closest('.dx-member');
    if (member) add(member.textContent, [member]);
    add(T('Changes in this copy'), all('.dx-copy [data-cp="all"], .dx-copy [data-cp="pick"]'));
    return items;
  }
  // a value of a part inside a copy that the copy changes: back to the scene's, or made the scene's
  const field = target.closest('.dx-row, .dx-chk, .dx-group')?.querySelector('[data-f]'), f = field && st.fields[Number(field.dataset.f)];
  const changed = st.model.member?.changed, mine = f && (changed?.[f.path[0]] === true ? [f.path[0]] : changed?.[f.path[0]]?.includes(f.path[1]) ? [f.path[0], f.path[1]] : null);
  if (mine) {
    items.push({ head: T('This copy’s own value') },
      { icon: 'undo', label: T('Back to the scene’s value'), raw: true, help: T('Puts the scene’s value back in this copy.'), run: () => st.api.onResetMember(...mine) },
      { icon: 'forward', label: T('Apply to the scene'), raw: true, help: T('Makes it the scene’s own value: every copy gets it, and this one no longer changes it.'), run: () => st.api.onApplyMember(...mine) });
  }
  if (!block) {
    const part = [...all('.dx-head button')];
    add(`${T(entityWord(st.comps))} · ${shortId(st.model.id)}`, part);
    return items;
  }
  const title = block.querySelector('.dx-title').textContent;
  if (face) {
    chooseFace(st, face.dataset.face);
    const input = face.querySelector('input'), key = input.dataset.key;
    items.push({ head: input.getAttribute('aria-label') }, { icon: 'palette', label: T('Change colour'), raw: true, help: T('The colour this face is filled with, in the original look.'),
      run: () => { const el = [...all('[data-key]')].find((x) => x.dataset.key === key); try { el.showPicker(); } catch { el?.click(); } } });
  }
  if (chipEl) add(chipEl.querySelector('span').textContent, all('button', chipEl));
  else if (item) add(item.querySelector('.dx-item-head span, label').textContent, all('button', item));
  else if (target.closest('.dx-list-head')) add(target.closest('.dx-list-head').querySelector('.dx-label').textContent, all('button', target.closest('.dx-list-head')));
  else add(target.closest('.dx-row')?.querySelector('label, .dx-label')?.textContent || title, all('.dx-ctl button', target.closest('.dx-row') || document.createElement('i')));
  add(title, [...all('.dx-fold[aria-expanded]', block), ...all('[data-pen-do], [data-scene], .dx-more, .dx-comp-head .dx-x', block)]);
  add(T(entityWord(st.comps)), all('.dx-restore'));
  return items;
}
function press(st, button) {
  const { T } = st.api;
  if (button.dataset.cp) {
    if (button.getAttribute('aria-disabled') === 'true') return;
    flush(st);
    const act = button.dataset.cp;
    if (act === 'whole') st.api.onChoosePart(null);
    else if (act === 'part') st.api.onChoosePart(button.dataset.n);
    else if (act === 'pick') st.api.onPickPart();
    else if (act === 'all') st.api.onReset();
    else {
      const [g, r] = button.dataset.n.split('.').map(Number), group = st.model.copy.changes[g], row = group.rows[r];
      (act === 'reset' ? st.api.onReset : st.api.onApply)(group.rel, row.component, row.prop);
    }
    return;
  }
  if (button.dataset.do) {
    if (st.pending) { clearTimeout(st.pending.timer); st.pending = null; }
    if (button.dataset.do === 'delete') st.api.onRemove(); else if (button.dataset.do === 'duplicate') st.api.onDuplicate(); else st.api.onRestore();
    return;
  }
  const f = st.fields[Number(button.dataset.f)];
  if (!f || button.getAttribute('aria-disabled') === 'true') return;
  if (f.part === 'more') {
    const open = !openMore.has(f.component);
    if (open) openMore.add(f.component); else openMore.delete(f.component);
    button.closest('.dx-comp').classList.toggle('dx-open', open);
    button.setAttribute('aria-expanded', String(open));
    if (open && shut.has(f.component)) setFold(st, f.component, false);
  } else if (f.part === 'fold') {
    setFold(st, f.component, !shut.has(f.component));
  } else if (f.part === 'drop') {
    change(st, (c) => { delete c[f.component]; }, `${T('Remove')} · ${DRAW_COMPONENTS[f.component] ? T(DRAW_COMPONENTS[f.component].title) : f.component}`);
  } else if (f.part === 'unref' || f.part === 'remove') {
    change(st, (c) => setAt(c, f.path, getAt(c, f.path).filter((_, i) => i !== f.index)), undoName(st, f));
  } else if (f.part === 'add') {
    change(st, (c) => {
      const list = getAt(c, f.path) || [];
      const item = freshValue(f.node.item);
      if (f.node.key === 'anchors') {
        let n = 1;
        while (list.some((a) => a?.id === `anchor-${n}`)) n++;
        item.id = `anchor-${n}`;
      }
      setAt(c, f.path, [...list, item]);
    }, undoName(st, f));
  } else if (f.part === 'pick') {
    const id = st.model.id, path = f.path;
    st.api.onPick(refFilter(f), (picked) => { if (picked && st.model?.id === id) write(st, path, picked, undoName(st, f)); });
  }
}
function listen(st) {
  const { root } = st;
  const mine = (e) => st.model && e.target.closest?.('.dx-insp');
  root.addEventListener('input', (e) => { if (mine(e) && e.target.dataset.brush) brushChange(e.target); });
  root.addEventListener('input', (e) => { if (mine(e) && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && e.target.dataset.f) edit(st, e.target, true); });
  root.addEventListener('change', (e) => {
    if (!st.building && mine(e) && e.target.dataset.brush) { brushChange(e.target); return; }
    if (!st.building && mine(e) && e.target.dataset.sceneName) { flush(st); st.api.onRenameScene(e.target.dataset.sceneName, e.target.value); return; }
    if (!st.building && mine(e) && e.target.dataset.paint) { flush(st); paint(st, e.target); return; }
    if (st.building || !mine(e) || !e.target.dataset.f) return;
    const el = e.target;
    if (el.tagName === 'SELECT' || el.type === 'checkbox') edit(st, el, false);
    else flush(st);
  });
  root.addEventListener('click', (e) => {
    const b = mine(e) && e.target.closest('button');
    if (!b) return;
    if (b.dataset.scene) { flush(st); if (b.dataset.scene === 'enter') st.api.onEnter(); else st.api.onApart(); return; }
    if (b.dataset.penDo) { flush(st); st.api.onArm(st.model.armed === b.dataset.penDo ? null : b.dataset.penDo); } else press(st, b);
  });
  root.addEventListener('focusin', (e) => { const face = mine(e) && e.target.closest('[data-face]'); if (face) chooseFace(st, face.dataset.face); });
  root.addEventListener('contextmenu', (e) => {
    if (!mine(e) || !st.api.menu) return;
    e.preventDefault();
    e.stopPropagation();
    const items = inspectorMenu(st, e.target);
    if (items.length) st.api.menu(e.clientX, e.clientY, items);
  });
  // The list of a copy's changes keeps the row of a value that is in hand, typed in or dragged, also when the value is the
  // scene's own again (js/editor-tools.js, uxDxListed). Let go, the panel is asked for again; never under a press.
  const rowInHand = () => [...root.querySelectorAll('.dx-change')].some((n) => n.contains(document.activeElement) || n.querySelector('.tweaking'));
  let pressed = false, owed = false;
  const again = () => { if (pressed) { owed = true; return; } owed = false; if (st.model?.copy && !st.building && !rowInHand()) st.api.refresh?.(); };
  window.addEventListener('pointerdown', (e) => { pressed = true; if (root.contains(e.target) && e.target.closest?.('.dx-change')) owed = true; }, true);
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { pressed = false; if (owed) setTimeout(again, 60); }, true);
  root.addEventListener('focusout', (e) => { if (!st.building && mine(e) && e.target.closest('.dx-change')) setTimeout(again, 0); });
  // on leaving a field it shows what was really written (clamped, or the old value)
  root.addEventListener('focusout', (e) => {
    // (taking the old fields away also blurs them)
    if (st.building || !mine(e) || e.target.tagName !== 'INPUT') return;
    flush(st);
    // going from x to y keeps what was emptied: a point goes away only when both are
    const pair = e.target.closest('.dx-pair');
    if (st.model && !(pair && pair.contains(e.relatedTarget))) sync(st);
  });
}

export function renderDrawInspector(root, model, api) {
  let st = inspectors.get(root);
  if (!st) {
    st = { root, fields: [], pending: null };
    inspectors.set(root, st);
    listen(st);
  }
  // typing that has not been sent belongs to the part it was typed on
  if (st.pending && (model?.id !== st.model?.id || model?.sceneId !== st.model?.sceneId)) {
    const job = st.pending, prev = st.comps, next = applied(st.comps, job.ops);
    clearTimeout(job.timer);
    st.pending = null;
    queueMicrotask(() => send(job.api, prev, next, job.name));
  }
  st.model = model;
  st.api = api;
  if (!model) {
    st.shape = '';
    root.innerHTML = `<div class="dx-insp"><em class="dx-none">${esc(api.count > 1 ? api.T('# parts selected. Select one alone to see its values.').replace('#', api.count) : api.T('Select a part to see what it is made of.'))}</em></div>`;
    return;
  }
  st.comps = structuredClone(model.components || {});
  if (model.copy?.changes.length) st.comps['@m'] = structuredClone(Object.fromEntries(model.copy.changes.map((g) => [g.rel, g.own])));
  const shape = shapeOf(st);
  if (shape !== st.shape || !root.querySelector('.dx-head')) {
    const focused = root.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    st.shape = shape;
    st.building = true;
    build(st);
    st.building = false;
    sync(st);
    if (focused) [...root.querySelectorAll('[data-key]')].find((el) => el.dataset.key === focused)?.focus({ preventScroll: true });
  } else sync(st);
  api.numbers?.();
}

// The values of the part shown while it is dragged on the page: only what the fields say moves, nothing is kept.
// components null: as the part is.
export function previewDrawInspector(root, id, components) {
  const st = root && inspectors.get(root);
  if (!st?.model || st.model.id !== id || !st.comps) return;
  const real = st.comps;
  st.comps = components ? { ...components, ...(real['@m'] ? { '@m': real['@m'] } : {}) } : real;
  try { sync(st); } finally { st.comps = real; }
}

// ---- the list of parts ----
const KINDS = [
  ['Shapes', [
    ['drawing', 'Drawing', 'A shape or a line drawn by hand: what you draw is its body. Drag on the page.', 'curve'],
    ['circle', 'Circle', 'A round solid. Click the page to place it.', 'circle'],
    ['box', 'Box', 'A rectangle. Click the page to place it.', 'box'],
    ['capsule', 'Capsule', 'A bar with round ends. Click the page to place it.', 'capsule'],
    ['polygon', 'Polygon', 'A solid with corners of your own. Click the page to place it.', 'polygon'],
    ['line', 'Line', 'A run of straight segments, such as a floor or a wall. Click the page to place it.', 'line'],
    ['point', 'Point', 'A place with nothing on it yet. Click the page to place it.', 'point']
  ]],
  ['Joints and ropes', [
    ['pin', 'Pin joint', 'Holds two parts together at one spot. Click the page where they meet.', 'pin'],
    ['link', 'Link', 'Keeps two parts at a distance. Click the parts on the page.', 'rod'],
    ['rope', 'Rope', 'A rope that bends and hangs. Click the page to place it.', 'rope']
  ]]
];
const GRAVITY = { key: 'gravity', label: 'Gravity', help: 'How hard things fall, in m/s² — Earth is 9.81 and zero is off', def: 9.81, min: 0, max: 30, step: 0.01 };

// the fields of an audio event: his names, shown as what they do
const SOUND_PROPS = [
  { key: 'volume', label: 'Volume (dB)', help: 'How loud it plays, in decibels: 0 is the file as it is, -60 is silent', def: 0, min: -60, max: 0, step: 0.1 },
  { key: 'volumeRange', label: 'Volume range', help: 'How much the loudness differs from one play to the next, from 0 to 1', def: 0, min: 0, max: 1, step: 0.01 },
  { key: 'rate', label: 'Pitch', help: 'How high it plays: 1 is the file as it is, 2 is an octave up and twice as fast', def: 1, min: 0.125, max: 8, step: 0.01 },
  { key: 'rateRange', label: 'Pitch range', help: 'How much the pitch differs from one play to the next, in octaves', def: 0, min: 0, max: 6, step: 0.01 }
];
const openSounds = new Set();
const SOUND_FIELDS = Object.entries(DRAW_COMPONENTS).flatMap(([n, c]) => c.props.filter((p) => p.asset === 'audioEvent').map((p) => [n, p.path]));
const eventName = (assets, id) => String(assets?.[id]?.content?.name || '') || shortId(id);

// a group of the panel that folds: its head (with what stands at its end) and its fields
function groupHtml(api, key, ico, title, help, end, body, note = '') {
  const { T } = api, closed = shut.has(key);
  return `<div class="dx-group-head"><button type="button" class="dx-fold" data-fold="${key}" data-key="fold-${key}" data-ico="${closed ? 'chevronDown' : 'chevronUp'}" data-menu="${esc(T(closed ? 'Show its values' : 'Hide its values'))}"${body ? ` aria-expanded="${!closed}"` : ' aria-disabled="true"'} data-help="${esc(help)}">${icon(api, 'chevronDown')}${icon(api, ico)}<span class="dx-section">${esc(title)}</span></button>${note}${end}</div>${body && !closed ? body : ''}`;
}
function soundsHtml(st) {
  const { T } = st.api, assets = st.model.assets, again = () => st.api.refresh?.();
  const events = eventsOf(assets);
  const rows = events.map((ev) => {
    const open = openSounds.has(ev.id), gone = eventAbsent(assets, ev.id, again);
    const button = (act, ico, label, help) => iconButton(st.api, ico, `data-snd="${act}" data-key="snd-${act}-${esc(ev.id)}"`, T(label), T(help));
    const head = `<div class="dx-snd-head">${button('play', 'play', 'Play', 'Hear this sound as the scene would play it.')}<button type="button" class="dx-snd-name" data-ico="sliders" data-menu="${esc(T(open ? 'Hide its values' : 'Show its values'))}" data-snd="open" data-key="snd-open-${esc(ev.id)}" data-help="${esc(T('Show or hide the name, the files, the volume and the pitch of this sound.'))}" aria-expanded="${open}"><span class="dx-user">${esc(ev.name)}</span></button>${button('remove', 'x', 'Remove', 'Take this sound out of the scene.')}</div>`;
    let body = '';
    if (open) {
      const nameHelp = T('What this sound is called in the list a part chooses from.');
      const clips = clipsOf(assets, ev.id).map((clip) => `<div class="dx-clip"><span class="dx-id dx-user">${esc(assets[clip]?.content?.name || shortId(clip))}</span>${isAbsent(assets, clip, again) ? `<small class="dx-gone">${esc(T(NOT_HERE))}</small>` : ''}</div>`).join('');
      const clipsHelp = T('The files this sound plays: one of them each time, never the same twice running.');
      body = `<div class="dx-grid dx-indent"><div class="editor-row dx-row dx-full"><label data-help="${esc(nameHelp)}">${esc(T('Name'))}</label><div class="dx-ctl"><input type="text" spellcheck="false" autocomplete="off" data-evf="name" data-key="evf-name-${esc(ev.id)}" aria-label="${esc(T('Name'))}" data-help="${esc(nameHelp)}"></div></div><div class="dx-row dx-full"><span class="dx-label" data-help="${esc(clipsHelp)}">${esc(T('Clips'))}</span><div class="dx-clips">${clips}</div></div>${SOUND_PROPS.map((p) => `<div class="editor-row dx-row"><label data-help="${esc(T(p.help))}">${esc(T(p.label))}</label><div class="dx-ctl"><input type="number" data-evf="${p.key}" data-key="evf-${p.key}-${esc(ev.id)}" min="${p.min}" max="${p.max}" step="${p.step}" aria-label="${esc(T(p.label))}" data-help="${esc(T(p.help))}"></div></div>`).join('')}</div>`;
    }
    return `<div class="dx-snd" data-ev="${esc(ev.id)}">${head}${gone ? `<small class="dx-gone">${esc(T(NOT_HERE))}</small>` : ''}${body}</div>`;
  }).join('');
  const add = iconButton(st.api, 'plus', 'data-snd="add" data-key="snd-add"', T('Add sound…'), T('Choose audio files from this computer: they become one sound a part can play.'));
  const note = events.length ? `<span class="dx-id">${events.length}</span>` : `<em class="dx-none">${esc(T('No sounds yet.'))}</em>`;
  return `${groupHtml(st.api, '@sounds', 'volume', T('Sounds'), T('The sounds a part of this scene can play.'), add, rows, note)}${st.soundNote ? `<small class="dx-gone">${esc(st.soundNote)}</small>` : ''}`;
}
function renderSounds(st, section) {
  if (!st.model.assets) { put(section, ''); return; }
  put(section, soundsHtml(st));
  for (const el of section.querySelectorAll('[data-evf]')) {
    if (inHand(el) && el.dataset.filled) continue; // being typed in (a new one is filled)
    el.dataset.filled = '1';
    const id = el.closest('[data-ev]').dataset.ev, field = el.dataset.evf, c = st.model.assets[id]?.content || {};
    el.value = field === 'name' ? String(c.name ?? '') : round(Number(c[field] ?? SOUND_PROPS.find((p) => p.key === field).def));
  }
  st.api.numbers?.();
}
// one field of one audio event, written as one step
function writeSound(api, id, field, value, label) {
  api.onPatch(`${api.T(label)} · ${value && field === 'name' ? value : api.name(id)}`, (now, E) => {
    const event = E.applyAssets(now.fileAssets, now.patch)[id];
    return event ? E.patchSetAsset(now.patch, id, { ...event, content: { ...event.content, [field]: value } }, now.fileAssets) : now.patch;
  });
}
// the api of this moment, for something that answers later: its scene stays the one it was asked in
const soundApi = (st) => { const assets = st.model.assets; return { ...st.api, name: (id) => eventName(assets, id) }; };
function flushSound(st) {
  const job = st.sound;
  if (!job) return;
  clearTimeout(job.timer);
  st.sound = null;
  writeSound(job.api, job.id, job.field, job.value, job.label);
}
// files from this computer: a sound each and one audio event holding them. Files whose bytes this browser
// had lost are only put back (the scene already names them).
async function addSounds(st, files) {
  const api = soundApi(st), { T } = api, assets = st.model.assets;
  const lost = new Set();
  for (const id of Object.keys(assets)) { const key = storeOf(assets, id); if (key) await loadSound(key).catch(() => lost.add(key)); }
  const got = new Map(), bad = [];
  let failed = false;
  const decoder = new OfflineAudioContext(1, 1, 44100);
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    try { await decoder.decodeAudioData(bytes.slice().buffer); } catch (_) { bad.push(file.name); continue; }
    try { const key = await saveSound(bytes, file.name, file.type); got.set(key, { key, name: file.name, type: file.type }); }
    catch (e) { console.warn('sound not kept:', e); failed = true; }
  }
  st.soundNote = [bad.length ? `${T('Not a sound file:')} ${bad.join(', ')}` : '', failed ? T('This browser could not keep the file.') : ''].filter(Boolean).join(' ');
  const list = [...got.values()];
  if (list.length) setShut('@sounds', false); // what was added is seen
  if (!list.length || list.every((g) => lost.has(g.key))) { api.refresh?.(); return; }
  const base = list[0].name.replace(/\.[^.]+$/, '') || T('sound');
  api.onPatch(`${T('Add sound')} · ${base}`, (now, E) => {
    const have = E.applyAssets(now.fileAssets, now.patch);
    let patch = now.patch;
    const clips = list.map((g) => {
      const old = Object.keys(have).find((id) => have[id]?.kind === 'sound' && have[id].content?.store === g.key);
      if (old) return old;
      const id = `sound-${g.key}`;
      patch = E.patchSetAsset(patch, id, { kind: 'sound', content: { name: g.name, type: g.type, store: g.key } }, now.fileAssets);
      return id;
    });
    const names = new Set(Object.values(have).filter((a) => a?.kind === 'audioEvent').map((a) => a.content?.name));
    let name = base;
    for (let n = 2; names.has(name); n++) name = `${base} ${n}`;
    const id = `event-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
    return E.patchSetAsset(patch, id, { kind: 'audioEvent', content: { name, clips, volume: 0, rate: 1, volumeRange: 0, rateRange: 0 } }, now.fileAssets);
  });
}
// an audio event goes, with the clips nothing else plays. Parts that used it stay, with no sound.
async function removeSound(st, id) {
  const api = soundApi(st), { T } = api;
  const names = (components, asset) => SOUND_FIELDS.filter(([n, path]) => components?.[n]?.[path] === asset);
  const used = Object.values(st.model.entities || {}).filter((e) => names(e.components, id).length).length;
  if (used) {
    const ask = `${T('Remove this sound?')} “${api.name(id)}” · ${T('Parts that use it: #').replace('#', used)} · ${T('They stay, with no sound.')}`;
    if (!(await api.confirm?.(ask, T('Remove')))) return;
  }
  openSounds.delete(id);
  api.onPatch(`${T('Remove sound')} · ${api.name(id)}`, (now, E) => {
    const before = E.applyAssets(now.fileAssets, now.patch);
    let patch = E.patchRemoveAsset(now.patch, id, now.fileAssets);
    for (const [eid, e] of Object.entries(now.entities)) {
      const fields = names(e.components, id);
      if (!fields.length) continue;
      const components = structuredClone(e.components);
      for (const [n, path] of fields) components[n][path] = '';
      patch = E.patchSet(patch, eid, components, now.fileEntities);
    }
    const after = E.applyAssets(now.fileAssets, patch);
    for (const clip of before[id]?.content?.clips || []) {
      const still = Object.values(after).some((a) => a?.kind === 'audioEvent' && a.content?.clips?.includes(clip))
        || [...Object.values(now.entities), ...(st.model.others || [])].some((e) => names(e.components, clip).length);
      if (!still && after[clip]?.kind === 'sound') patch = E.patchRemoveAsset(patch, clip, now.fileAssets);
    }
    return patch;
  });
}
function pressSound(st, button) {
  const act = button.dataset.snd, id = button.closest('[data-ev]')?.dataset.ev;
  flushSound(st);
  if (act === 'add') st.root.querySelector('[data-sound-files]').click();
  else if (act === 'play') hear(st.model.assets, id);
  else if (act === 'open') { if (openSounds.has(id)) openSounds.delete(id); else openSounds.add(id); renderSounds(st, button.closest('[data-sounds]')); }
  else if (act === 'remove') removeSound(st, id);
}

// the file's scenes: which are in use and where; one that nothing uses can be deleted
const UNUSED_HELP = 'No copy of this scene is on the page, or inside a scene that is: nothing shows it or puts it in play.';
function scenesHtml(st) {
  const { T } = st.api, list = st.model.sceneRows || [];
  if (!list.length) return '';
  const count = (one, many, n) => T(n === 1 ? one : many).replace('#', n);
  const place = (w) => (w.holder === null ? T('on this page') : `${T(w.used ? 'inside' : 'inside the unused')} ${w.holder}`);
  const rows = list.map((s) => {
    const where = s.where.map((w) => [w.copies ? count('1 copy', '# copies', w.copies) : '', w.others ? count('put in play by 1 part', 'put in play by # parts', w.others) : '', place(w)].filter(Boolean).join(' · ')).join('; ');
    const end = s.used ? '' : `<span class="dx-unused" data-help="${esc(T(UNUSED_HELP))}">${esc(T('unused'))}</span>${iconButton(st.api, 'trash', `data-scn="delete" data-of="${esc(s.id)}" data-key="scn-del-${esc(s.id)}"`, T('Delete scene'), T('Takes this scene out of the file, with the drawings and sounds only it has. Undo brings it back.'), 'dx-i dx-x')}`;
    return `<div class="dx-srow${s.used ? '' : ' dx-srow-unused'}" data-sc="${esc(s.id)}"><div class="dx-srow-head">${icon(st.api, 'layers')}<span class="dx-sname dx-user">${esc(s.name)}</span>${end}</div>${where ? `<small class="dx-was">${esc(where)}</small>` : ''}</div>`;
  }).join('');
  const unused = list.filter((s) => !s.used);
  const all = unused.length ? `<div class="dx-bar"><button type="button" class="dx-small" data-ico="trash" data-scn="all" data-key="scn-all" data-help="${esc(T('Takes every scene nothing uses out of the file, in one step. Undo brings them back.'))}">${icon(st.api, 'trash')}<span>${esc(`${T('Delete unused scenes')} (${unused.length})`)}</span></button></div>` : '';
  return groupHtml(st.api, '@scenes', 'layers', T('Scenes'), T('The other scenes this file holds: the ones its copies show.'), '', `<div class="dx-slist">${rows}</div>${all}`, `<span class="dx-id">${list.length}</span>`);
}
function pressScene(st, button) {
  const unused = (st.model.sceneRows || []).filter((s) => !s.used).map((s) => s.id);
  if (button.dataset.scn === 'all') st.api.onDeleteScenes(unused, true); else st.api.onDeleteScenes([button.dataset.of], false);
}

// replace a section only when it differs, and keep the focus inside it
function put(section, html) {
  if (section.dxHtml === html) return;
  const key = section.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  section.dxHtml = html;
  section.innerHTML = html;
  if (key) [...section.querySelectorAll('[data-key]')].find((el) => el.dataset.key === key)?.focus({ preventScroll: true });
}
function flushSetting(st) {
  const job = st.pending;
  if (!job) return;
  clearTimeout(job.timer);
  st.pending = null;
  job.api.onSetting(GRAVITY.key, job.value, job.name);
}
// what can be added, for the editor's menu
function addItems(st) {
  const { T } = st.api, items = [];
  for (const [head, kinds] of KINDS) {
    if (items.length) items.push('-');
    items.push({ head: T(head) });
    for (const [kind, label, help, ico] of kinds) items.push({ icon: ico, label: T(label), help: T(help), run: () => st.api.onArm(kind) });
  }
  return items;
}
function partsMenu(st, e) {
  const { api, root } = st, { T } = api, row = e.target.closest('.dx-prow')?.querySelector('.dx-part') || e.target.closest('.dx-part'), sound = e.target.closest('.dx-snd'), group = e.target.closest('[data-sounds], [data-scene-group], [data-scenes], [data-inside]'), sceneRow = e.target.closest('.dx-srow');
  if (row) {
    const id = row.dataset.id;
    if (!st.model.selected?.includes(id)) api.onSelect(id, false);
    api.onMenu?.(id, e.clientX, e.clientY);
    return;
  }
  const items = [];
  const add = (head, buttons) => { const more = menuEntries(root, buttons); if (more.length) items.push({ head }, ...more); };
  if (sceneRow) add(sceneRow.querySelector('.dx-sname').textContent, sceneRow.querySelectorAll('[data-scn]'));
  if (sound) add(sound.querySelector('.dx-snd-name').textContent, sound.querySelectorAll('.dx-snd-head button'));
  if (group) add(group.querySelector('.dx-section')?.textContent || '', group.querySelectorAll('.dx-fold[aria-expanded], [data-snd="add"], [data-scn="all"], [data-do]'));
  else {
    add(T('All parts'), root.querySelectorAll('[data-do="make"], [data-do="cancel"]'));
    if (items.length) items.push('-');
    items.push(...addItems(st));
  }
  if (items.length) api.menu?.(e.clientX, e.clientY, items);
}
function listenParts(st) {
  // (the inspector may stand inside this panel: its fields and buttons are its own)
  const ours = { addEventListener: (type, fn) => st.root.addEventListener(type, (e) => { if (!e.target.closest?.('.dx-insp')) fn(e); }), contains: (n) => st.root.contains(n) };
  const root = ours;
  root.addEventListener('contextmenu', (e) => { if (st.api.menu) { e.preventDefault(); e.stopPropagation(); partsMenu(st, e); } });
  // "Add a part" from elsewhere in the panel: the same menu, at that button
  root.addEventListener('dx-add', (e) => st.api.menu?.(e.detail.x, e.detail.y, addItems(st)));
  const gravity = (e) => e.target.matches?.('[data-setting]');
  const soundNumber = (e) => e.target.matches?.('[data-evf]') && e.target.dataset.evf !== 'name';
  root.addEventListener('input', (e) => {
    if (e.target.matches?.('[data-brush]')) return brushChange(e.target);
    if (soundNumber(e)) {
      const n = readNumber(e.target.value), field = e.target.dataset.evf, id = e.target.closest('[data-ev]').dataset.ev;
      const p = SOUND_PROPS.find((x) => x.key === field);
      if (st.sound && (st.sound.id !== id || st.sound.field !== field)) flushSound(st);
      if (st.sound) clearTimeout(st.sound.timer);
      st.sound = null;
      if (n === null || round(clamp(n, p.min, p.max)) === round(Number(st.model.assets[id]?.content?.[field] ?? p.def))) return;
      st.sound = { api: soundApi(st), id, field, value: clamp(n, p.min, p.max), label: p.label, timer: setTimeout(() => flushSound(st), TYPING_WAIT) };
      return;
    }
    if (!gravity(e)) return;
    const n = readNumber(e.target.value);
    if (st.pending) clearTimeout(st.pending.timer);
    st.pending = null;
    if (n === null) return;
    st.pending = { api: st.api, value: clamp(n, GRAVITY.min, GRAVITY.max), name: `${st.api.T(GRAVITY.label)} · ${st.api.T('Scene')}`, timer: setTimeout(() => flushSetting(st), TYPING_WAIT) };
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches?.('[data-brush]')) brushChange(e.target);
    else if (soundNumber(e)) flushSound(st);
    else if (e.target.matches?.('[data-evf]')) {
      const id = e.target.closest('[data-ev]').dataset.ev, name = e.target.value.trim(), api = soundApi(st);
      if (name && name !== st.model.assets[id]?.content?.name) writeSound(api, id, 'name', name, 'Rename sound');
    } else if (e.target.matches?.('[data-sound-files]')) {
      const files = [...e.target.files];
      e.target.value = '';
      if (files.length) addSounds(st, files);
    } else if (gravity(e)) flushSetting(st);
    else if (e.target.matches?.('[data-inside-name]')) st.api.onRenameScene(e.target.dataset.insideName, e.target.value);
    else if (e.target.matches?.('[data-scope]')) st.api.onScope(e.target.value);
  });
  root.addEventListener('focusout', (e) => {
    if (e.target.matches?.('[data-evf]')) {
      // (a field replaced while it has the focus blurs too: nothing to do for it then)
      if (soundNumber(e)) { flushSound(st); const c = st.model.assets?.[e.target.closest('[data-ev]')?.dataset.ev]?.content; if (c) e.target.value = round(Number(c[e.target.dataset.evf] ?? SOUND_PROPS.find((p) => p.key === e.target.dataset.evf).def)); }
      return;
    }
    if (!gravity(e)) return;
    flushSetting(st);
    e.target.value = round(st.model.settings?.gravity ?? GRAVITY.def);
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest?.('button');
    if (!b || !root.contains(b)) return;
    const { T } = st.api;
    if (b.dataset.fold) { if (b.getAttribute('aria-disabled') !== 'true') { flushSetting(st); flushSound(st); setShut(b.dataset.fold, !shut.has(b.dataset.fold)); renderDrawParts(st.root, st.model, st.api); } }
    else if (b.dataset.snd) pressSound(st, b);
    else if (b.dataset.scn) { flushSetting(st); flushSound(st); pressScene(st, b); }
    else if (b.dataset.mark) st.api.onMark([b.dataset.of], b.dataset.mark, b.getAttribute('aria-pressed') !== 'true');
    else if (b.dataset.showall) st.api.onShowAll(b.dataset.showall);
    else if (b.dataset.align) { if (b.getAttribute('aria-disabled') !== 'true') st.api.onAlign(b.dataset.align); }
    else if (b.dataset.id !== undefined) st.api.onSelect(b.dataset.id, e.shiftKey);
    else if (b.dataset.do === 'cancel') st.api.onArm(null);
    else if (b.dataset.do === 'leave') st.api.onLeave();
    else if (b.dataset.do === 'make') st.api.onMake();
    else if (b.dataset.do === 'menu') {
      const r = b.getBoundingClientRect();
      st.api.menu(r.left, r.bottom + 2, addItems(st));
    }
  });
}

export function renderDrawParts(root, model, api) {
  let st = partLists.get(root);
  if (!st) {
    st = { root, pending: null };
    partLists.set(root, st);
    listenParts(st);
  }
  if (st.pending && model.scope !== st.model?.scope) flushSetting(st);
  if (model.scope !== st.model?.scope) { flushSound(st); st.soundNote = ''; }
  st.model = model;
  st.api = api;
  const { T } = api;
  if (!root.querySelector(':scope > .dx-parts')) root.innerHTML = '<div class="dx-parts"><div data-inside></div><div></div><div data-list-head></div><div data-list></div><div data-insp></div><div data-scene-group></div><div data-scenes></div><div data-sounds></div><div data-scripts></div><input type="file" data-sound-files multiple accept="audio/*,.wav,.mp3,.ogg,.m4a,.aac,.flac" hidden></div>';
  const panel = root.querySelector(':scope > .dx-parts'), [inside, scope, add, list, , scene, scenesBox, sounds] = panel.children;

  // inside a copy's scene: where this is, and the way back
  const at = model.inside;
  const nameHelp = T('What this scene is called in the lists of scenes; every copy of it goes by this name.');
  put(inside, at ? `<div class="dx-group-head"><span class="dx-section">${icon(api, 'layers')}${esc(T('Inside a scene'))}</span><button type="button" class="dx-small" data-ico="arrowLeft" data-do="leave" data-key="leave" data-help="${esc(T('Leaves this scene for the one that holds the copy. Escape does the same with nothing chosen.'))}">${icon(api, 'arrowLeft')}<span>${esc(T('Back out'))}</span></button></div><div class="editor-row dx-row dx-full"><label data-help="${esc(nameHelp)}">${esc(T('Scene name'))}</label><div class="dx-ctl"><input type="text" spellcheck="false" autocomplete="off" data-inside-name="${esc(at.id)}" data-key="inside-name" aria-label="${esc(T('Scene name'))}" data-help="${esc(nameHelp)}"></div></div>` : '');
  const nameField = inside.querySelector('[data-inside-name]');
  if (nameField && nameField !== document.activeElement) nameField.value = at.name;

  const scenes = model.scenes || [];
  const scopeHelp = T('Which scene you are editing: this page’s own, or one placed on it.');
  put(scope, scenes.length < 2 ? '' : `<div class="editor-row dx-row dx-full"><label data-help="${esc(scopeHelp)}">${esc(T('Editing'))}</label><div class="dx-ctl"><select data-scope data-key="scope" aria-label="${esc(T('Editing'))}" data-help="${esc(scopeHelp)}">${scenes.map((s) => `<option value="${esc(s.sceneId)}"${s.sceneId === model.scope ? ' selected' : ''}>${esc(s.own ? T('This page') : s.name || s.path || shortId(s.sceneId))}</option>`).join('')}</select></div></div>`);

  const armed = KINDS.flatMap(([, kinds]) => kinds).find(([kind]) => kind === model.armed);
  const parts = Object.entries(model.entities || {});
  // nothing but the camera: the page is empty (the scene bar then shows how to begin)
  panel.classList.toggle('dx-empty', !at && !armed && parts.every(([, e]) => e.components?.viewport));
  const several = model.selected?.length > 1;
  const make = !armed && api.onMake && model.selected?.length ? iconButton(api, 'layers', 'data-do="make" data-key="make"', T(several ? 'Group parts' : 'Make a scene of these'),
    T(several ? 'Makes them one part, moved, turned and lined up whole (a new scene, with one copy of it where they were).' : 'Moves them into a new scene and puts one copy of it where they were')) : '';
  // parts locked or hidden while editing: each row's two switches, and one button to bring all of them back
  const marks = model.marks || { locked: new Set(), hidden: new Set() };
  const all = [['hidden', 'eye', 'Show all', 'Shows every part hidden while editing.'], ['locked', 'lockOpen', 'Unlock all', 'Every locked part can be picked and dragged again.']]
    .map(([kind, ico, label, help]) => (marks[kind].size && api.onShowAll ? iconButton(api, ico, `data-showall="${kind}" data-key="all-${kind}"`, T(label), T(help)) : '')).join('');
  // several parts chosen: a row that lines them up
  const lineUp = model.alignable > 1 && api.onAlign ? `<div class="dx-align">${ALIGNS.map(([how, label, ico, help]) => `${how === 'top' || how === 'across' ? '<i></i>' : ''}${iconButton(api, ico, `data-align="${how}" data-key="align-${how}"${model.alignable < needs(how) ? ' aria-disabled="true"' : ''}`, T(label), T(help))}`).join('')}</div>` : '';
  put(add, `<div class="dx-group-head"><span class="dx-section">${icon(api, 'list')}${esc(T('All parts'))}</span><span class="dx-id">${parts.length}</span><span class="dx-end">${all}${make}<button type="button" class="dx-small dx-add" data-ico="plus" data-do="menu" data-key="menu" aria-haspopup="menu" data-help="${esc(T('Choose something to place on the page.'))}">${icon(api, 'plus')}<span>${esc(T('Add'))}</span></button></span></div>${armed ? `<div class="dx-armed" data-help="${esc(T(armed[2]))}">${icon(api, armed[3])}<span>${esc(T(model.armed === 'drawing' ? 'Drag on the page to draw:' : 'Click the page to place:'))} <b>${esc(T(armed[1]))}</b></span>${iconButton(api, 'x', 'data-do="cancel" data-key="cancel"', T('Cancel'), T('Stop placing.'))}</div>` : ''}${model.armed === 'drawing' ? brushHtml(T) : ''}${lineUp}`);
  fillBrush(add);

  const selected = new Set(model.selected || []);
  const rows = parts.map(([id, e]) => {
    const state = model.states?.[id];
    const set = e.components?.collisionGroup?.name;
    const flag = (kind, on, offIcon, onIcon, offWords, onWords) => (api.onMark ? `<button type="button" class="dx-i" data-ico="${on ? onIcon : offIcon}" data-mark="${kind}" data-of="${esc(id)}" data-key="${kind}:${esc(id)}" aria-pressed="${on}" aria-label="${esc(T(on ? onWords[0] : offWords[0]))}" data-help="${esc(T(on ? onWords[1] : offWords[1]))}">${icon(api, on ? onIcon : offIcon)}</button>` : ''); // (no hidden words: one of these on every row would fill the panel’s text)
    const locked = marks.locked.has(id), unseen = marks.hidden.has(id);
    return `<div class="dx-prow${unseen ? ' dx-unseen' : ''}"><button type="button" class="dx-part${selected.has(id) ? ' on' : ''}" data-id="${esc(id)}" data-key="${esc(id)}" aria-pressed="${selected.has(id)}" data-help="${esc(T('Select this part. Shift-click to select several.'))}">${icon(api, partIcon(e.components))}<span class="dx-name">${esc(T(entityWord(e.components)))}</span><span class="dx-id">${esc(set || shortId(id))}</span><span class="dx-mark">${state === 'new' ? esc(T('new')) : state === 'edited' ? esc(T('edited')) : ''}</span></button>${flag('locked', locked, 'lockOpen', 'lock', ['Lock while editing', 'It cannot be picked or dragged on the page until you unlock it in the parts list. Play is not affected.'], ['Unlock', 'It can be picked and dragged on the page again.'])}${flag('hidden', unseen, 'eye', 'eyeOff', ['Hide while editing', 'It is not drawn while you edit. Play and saved copies still have it.'], ['Show', 'Draws it again while you edit.'])}</div>`;
  }).join('');
  const top = list.querySelector('.dx-scroll')?.scrollTop || 0;
  put(list, `${rows ? `<div class="dx-scroll">${rows}</div>` : `<em class="dx-none">${esc(T('No parts yet.'))}</em>`}`);
  const scroller = list.querySelector('.dx-scroll');
  if (scroller) scroller.scrollTop = top;
  // a part just selected on the page is brought into the list's view
  const chosen = [...selected].join('|'), row = chosen !== st.chosen && scroller?.querySelector('.dx-part.on');
  st.chosen = chosen;
  if (row && (row.offsetTop < scroller.scrollTop || row.offsetTop + row.offsetHeight > scroller.scrollTop + scroller.clientHeight)) scroller.scrollTop = row.offsetTop - (scroller.clientHeight - row.offsetHeight) / 2;

  const help = T(GRAVITY.help);
  put(scene, groupHtml(api, '@scene', 'settings', T('Scene settings'), T('What holds for the whole scene.'), '', `<div class="dx-grid"><div class="editor-row dx-row"><label data-help="${esc(help)}">${esc(T(GRAVITY.label))}</label><div class="dx-ctl"><input type="number" data-setting="gravity" data-key="gravity" min="${GRAVITY.min}" max="${GRAVITY.max}" step="${GRAVITY.step}" aria-label="${esc(T(GRAVITY.label))}" data-help="${esc(help)}"></div></div></div>`));
  const input = scene.querySelector('[data-setting]');
  if (input && !inHand(input)) input.value = round(model.settings?.gravity ?? GRAVITY.def);
  put(scenesBox, scenesHtml(st));
  renderSounds(st, sounds);
  api.scripts?.(panel.querySelector(':scope > [data-scripts]'));
}
