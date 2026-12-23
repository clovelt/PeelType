// The inspector of a draw scene: the values of one part (renderDrawInspector) and the list of parts with
// the "add" menu and the scene's settings (renderDrawParts). The catalogue of components is draw-components.js.
// Both may be called again and again with new data; what has the same shape is updated in place, so the
// field being typed in keeps its caret.
import { DRAW_COMPONENTS, DRAW_GROUPS, DRAW_UNITS, entityWord, propLabel } from './draw-components.js';
import { isSource, isWireField, requiresOf, canAdd, addComponent } from './draw-wire.js';
import { makeSound } from './body-host.js';
import { saveSound, loadSound, soundBytes } from './draw-store.js';
import { readBrush, keepBrush, BRUSH_WIDTHS } from './draw-pen.js';

const TYPING_WAIT = 300;
const openMore = new Set(); // component names whose "More" is open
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
const round = (n) => (n !== 0 && Math.abs(n) < 1e-4 ? String(Number(n.toPrecision(3))) : String(Number(n.toFixed(4))));
const readNumber = (str) => {
  const s = String(str).trim().replace(',', '.');
  const n = s === '' ? NaN : Number(s);
  return Number.isFinite(n) ? n : null;
};
const clamp = (n, min, max) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
const toHex = (c) => `#${[0, 1, 2].map((i) => Math.round(clamp(Number(c?.[i]) || 0, 0, 1) * 255).toString(16).padStart(2, '0')).join('')}`;
const fromHex = (hex) => [1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * 10000) / 10000);

// ---- the catalogue's flat paths ("drives[].min") as a tree ----
const trees = new Map();
function treeOf(name) {
  if (trees.has(name)) return trees.get(name);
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
  trees.set(name, root);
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
const orderedNames = (components) => {
  const known = Object.keys(DRAW_COMPONENTS).filter((n) => Object.hasOwn(components, n)); // catalogue order is group order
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
  const list = Object.entries(st.model.entities || {}).map(([id, e]) => ({ ...e, id })).filter(filter);
  if (field.prop.kind === 'entityRefList') {
    const taken = new Set(chosen);
    return `<option value="">${esc(T('Add…'))}</option>${list.filter((e) => !taken.has(e.id)).map((e) => `<option value="${esc(e.id)}">${esc(partName(e, e.id, T))}</option>`).join('')}`;
  }
  const value = typeof chosen === 'string' ? chosen : '';
  if (value && !list.some((e) => e.id === value)) list.push({ ...(st.model.entities?.[value] || { missing: true }), id: value });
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
  return `<div class="editor-row inline dx-row"><label data-help="${esc(colour)}">${esc(T('Brush colour'))}</label><input type="color" data-brush="color" data-key="brush-color" aria-label="${esc(T('Brush colour'))}" data-help="${esc(colour)}"></div><div class="editor-row inline dx-row"><label data-help="${esc(width)}">${esc(T('Brush width'))}</label><input type="number" data-brush="width" data-key="brush-width" min="${BRUSH_WIDTHS.min}" max="${BRUSH_WIDTHS.max}" step="1" aria-label="${esc(T('Brush width'))}" data-help="${esc(width)}"></div>`;
}
function fillBrush(box) {
  const brush = readBrush();
  for (const el of box.querySelectorAll('[data-brush]')) if (el !== document.activeElement) el.value = el.dataset.brush === 'color' ? toHex(brush.color) : round(brush.width);
}
function brushChange(el) {
  if (el.dataset.brush === 'color') keepBrush({ color: [...fromHex(el.value), 1] });
  else { const n = readNumber(el.value); if (n !== null) keepBrush({ width: n }); }
}
const facesOfDrawing = (st) => (st.model.assets?.[st.comps.drawing?.asset]?.content?.layers || []).flatMap((layer, l) => (layer?.faces || []).map((face, f) => ({ face, l, f })));
function renderPen(st) {
  const box = st.root.querySelector('[data-pen]');
  if (!box || !st.api.onArm) return;
  const { T } = st.api, armed = st.model.armed, faces = facesOfDrawing(st);
  const tool = (kind, label, help) => `<button type="button" class="dx-small" data-pen-do="${kind}" data-key="pen-${kind}" aria-pressed="${armed === kind}" data-help="${esc(T(help))}">${esc(T(label))}</button>`;
  const colour = T('The colour this face is filled with, in the original look.'), solid = T('How solid the colour is, from 0 to 1.');
  const rows = faces.map(({ l, f }, i) => `<div class="editor-row inline dx-row" data-face="${l}.${f}"><label data-help="${esc(colour)}">${esc(T('Face #').replace('#', i + 1))}</label><div class="dx-color"><input type="color" data-paint="hex" data-key="face-${l}.${f}" aria-label="${esc(T('Face #').replace('#', i + 1))}" data-help="${esc(colour)}"><input type="number" data-paint="alpha" data-key="alpha-${l}.${f}" min="0" max="1" step="0.01" aria-label="${esc(T('Opacity'))}" data-help="${esc(solid)}"></div></div>`).join('');
  put(box, `<div class="dx-bar">${tool('draw-on', 'Draw on it', 'Each stroke on the page adds a face to this drawing.')}${tool('erase', 'Erase', 'Click a face on the page, or drag across faces, to take them away.')}</div>${armed === 'draw-on' ? brushHtml(T) : ''}${rows}`);
  fillBrush(box);
  for (const { face, l, f } of faces) {
    const row = box.querySelector(`[data-face="${l}.${f}"]`);
    for (const el of row.querySelectorAll('[data-paint]')) if (el !== document.activeElement) el.value = el.dataset.paint === 'hex' ? toHex(face.color) : round(Number(face.color?.[3] ?? 1));
  }
}
function paint(st, el) {
  const [l, f] = el.closest('[data-face]').dataset.face.split('.').map(Number);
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
  const i = st.fields.push({ ...field, part }) - 1;
  return tag(`data-f="${i}" data-key="${esc(JSON.stringify([...field.path, part]))}"`);
}
function numberInput(st, field, part, help, aria) {
  const p = field.prop, plain = p.kind === 'number';
  // the editor's drag reads min/max from the attributes and takes a missing one as 0
  return control(st, field, part, (a) => `<input type="number" ${a} min="${plain && p.min !== null ? p.min : '-Infinity'}" max="${plain && p.max !== null ? p.max : 'Infinity'}" step="${UI_STEP(p)}" aria-label="${esc(aria)}" data-help="${esc(help)}"${p.optional ? ' placeholder="—"' : ''}>`);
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
    case 'boolean': {
      const box = (part, label) => control(st, field, part, (a) => `<input type="checkbox" ${a} aria-label="${esc(label)}" data-help="${esc(help)}">`);
      if (!p.optional) return box('value', aria);
      return `<label class="dx-set" data-help="${esc(T('Write this value in the file; unticked, it is left out.'))}">${box('set', T('set'))}<span>${esc(T('set'))}</span></label>${box('value', aria)}`;
    }
    case 'enum': return control(st, field, 'value', (a) => `<select ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">${p.optional ? '<option value="">—</option>' : ''}${p.options.map((o) => `<option value="${esc(o.value)}">${esc(T(o.label))}</option>`).join('')}</select>`);
    case 'point': return `<div class="dx-pair">${['x', 'y'].map((axis) => `<label class="dx-axis" data-help="${esc(help)}"><span>${esc(T(axis))}</span>${numberInput(st, field, axis, help, `${aria} ${T(axis)}`)}</label>`).join('')}</div>`;
    case 'color': {
      const opacity = T('How solid the colour is, from 0 to 1.');
      return `<div class="dx-color">${control(st, field, 'hex', (a) => `<input type="color" ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">`)}${control(st, field, 'alpha', (a) => `<input type="number" ${a} min="0" max="1" step="0.01" aria-label="${esc(T('Opacity'))}" data-help="${esc(opacity)}">`)}</div>`;
    }
    case 'entityRef': {
      const select = control(st, field, 'value', (a) => `<select ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">${refOptions(st, field, value)}</select>`);
      const pick = st.api.onPick ? control(st, field, 'pick', (a) => `<button type="button" class="dx-small" ${a} data-help="${esc(T('Click a part on the page to choose it.'))}">${esc(T('Pick'))}</button>`) : '';
      return `<div class="dx-ref">${select}${pick}</div>`;
    }
    case 'entityRefList': {
      const ids = Array.isArray(value) ? value : [];
      const chips = ids.map((id, i) => {
        if (typeof id !== 'string' || !id) return '';
        const name = partName(st.model.entities?.[id], id, T);
        return `<span class="dx-chip"><span>${esc(name)}</span>${control(st, { ...field, index: i }, 'unref', (a) => `<button type="button" ${a} aria-label="${esc(T('Remove'))}" data-help="${esc(T('Take it out of this list.'))}">×</button>`)}</span>`;
      }).join('');
      return `<div class="dx-refs">${chips}${control(st, field, 'addref', (a) => `<select ${a} aria-label="${esc(aria)}" data-help="${esc(help)}">${refOptions(st, field, ids)}</select>`)}</div>`;
    }
    case 'points': return `<div class="dx-note" data-help="${esc(help)}">${control(st, field, 'count', (a) => `<span ${a}></span>`)}<small>${esc(T('Drag them on the page.'))}</small></div>`;
    default: return `<div class="dx-note" data-help="${esc(help)}">${control(st, field, 'count', (a) => `<span ${a}></span>`)}<small>${esc(T('Not editable here.'))}</small></div>`;
  }
}
function rowsOf(st, component, node, path) {
  return [...node.kids.values()].map((kid) => rowOf(st, component, kid, [...path, kid.key])).join('');
}
function rowOf(st, component, node, path) {
  const { T } = st.api, p = node.prop;
  const adv = p.advanced ? ' dx-adv' : '';
  const label = `<span class="dx-label" data-help="${esc(T(p.help))}">${esc(T(propLabel(p)))}</span>`;
  if (node.item && p.kind === 'list') return `<div class="dx-group${adv}">${label}${listOf(st, component, node, path)}</div>`;
  if (p.kind === 'struct') return `<div class="dx-group${adv}">${label}<div class="dx-indent">${rowsOf(st, component, node, path)}</div></div>`;
  const field = { component, path, prop: p, selfId: st.model.id };
  const wide = p.kind === 'entityRefList' || p.kind === 'entityRef' ? ' dx-wide' : ''; // names of parts need the width
  return `<div class="editor-row inline dx-row${adv}${wide}"><label data-help="${esc(T(p.help))}">${esc(T(propLabel(p)))}</label><div class="dx-ctl">${controls(st, field)}</div></div>`;
}
function listOf(st, component, node, path) {
  const { T } = st.api, list = getAt(st.comps, path);
  const items = Array.isArray(list) ? list : [];
  const field = { component, path, prop: node.prop, selfId: st.model.id, node };
  const itemName = ITEM_NAMES[node.key] || 'Item';
  const remove = (i) => control(st, { ...field, index: i }, 'remove', (a) => `<button type="button" class="dx-x" ${a} aria-label="${esc(T('Remove'))}" data-help="${esc(T('Remove this item from the list.'))}">×</button>`);
  const html = items.map((_, i) => {
    const at = [...path, i];
    if (!node.item.kids.size) {
      return `<div class="editor-row inline dx-row"><label data-help="${esc(T(node.item.prop.help))}">${esc(T(itemName))} ${i + 1}</label><div class="dx-ctl dx-ref">${controls(st, { component, path: at, prop: node.item.prop, selfId: st.model.id })}${remove(i)}</div></div>`;
    }
    return `<div class="dx-item"><div class="dx-item-head"><span>${esc(T(itemName))} ${i + 1}</span>${remove(i)}</div>${rowsOf(st, component, node.item, at)}</div>`;
  }).join('');
  // a pin holds two parts at most
  const full = component === 'pinJoint' && items.length >= 2;
  const add = control(st, field, 'add', (a) => `<button type="button" class="dx-small dx-add-item" ${a}${full ? ' aria-disabled="true"' : ''} data-help="${esc(T(full ? 'A pin holds two parts at most.' : 'Add an item to the list.'))}">${esc(T('Add'))}</button>`);
  return `<div class="dx-list">${html}${add}</div>`;
}
function blockOf(st, name) {
  const { T } = st.api, info = DRAW_COMPONENTS[name];
  const needers = requiredBy(name, st.comps);
  const removeHelp = needers.length
    ? `${T('It cannot be removed while these need it:')} ${needers.map((n) => T(DRAW_COMPONENTS[n].title)).join(', ')}.`
    : T('Remove this from the part.');
  const remove = control(st, { component: name, path: [name] }, 'drop', (a) => `<button type="button" class="dx-x" ${a}${needers.length ? ' aria-disabled="true"' : ''} aria-label="${esc(T('Remove'))}" data-help="${esc(removeHelp)}">×</button>`);
  const title = info ? T(info.title) : name;
  const help = info?.help ? ` data-help="${esc(T(info.help))}"` : '';
  let body = '', more = '';
  if (!info) {
    body = `<div class="dx-note">${esc(T('This part comes from a script in the file. Not editable here.'))}</div>`;
  } else {
    if (info.needsRefs) body += `<div class="dx-note" data-unnamed="${esc(name)}"><small>${esc(T('It only stays once it names the parts it joins.'))}</small></div>`;
    if (name === 'drawing') body += '<div class="dx-group" data-pen></div>';
    body += rowsOf(st, name, treeOf(name), [name]);
    if (name === 'instance' || name === 'instantiator') body += sceneTools(st, name);
    if (info.props.some((p) => p.advanced)) {
      more = control(st, { component: name, path: [name] }, 'more', (a) => `<button type="button" class="dx-more" ${a} aria-expanded="${openMore.has(name)}" data-help="${esc(T('Show or hide the values that are seldom needed.'))}">${esc(T('More'))}</button>`);
    }
  }
  return `<div class="dx-comp${openMore.has(name) ? ' dx-open' : ''}" data-c="${esc(name)}"><div class="dx-comp-head"><span class="dx-title"${help}>${esc(title)}</span>${remove}</div>${body}${more}</div>`;
}
// under a scene field: the chosen scene's name, and for a copy the two things that can be done with it
function sceneTools(st, component) {
  const { T } = st.api, sid = st.comps[component]?.scene;
  if (!st.api.onRenameScene || st.model.sceneNames?.[sid] === undefined) return '';
  const help = T('What this scene is called in the lists of scenes; every copy of it goes by this name.');
  const name = `<div class="editor-row inline dx-row"><label data-help="${esc(help)}">${esc(T('Scene name'))}</label><input type="text" spellcheck="false" autocomplete="off" data-scene-name="${esc(sid)}" data-key="scene-name-${esc(component)}" aria-label="${esc(T('Scene name'))}" data-help="${esc(help)}"></div>`;
  if (component !== 'instance') return name;
  const tool = (act, label, what) => `<button type="button" class="dx-small" data-scene="${act}" data-key="scene-${act}" data-help="${esc(T(what))}">${esc(T(label))}</button>`;
  return `${name}<div class="dx-bar">${tool('enter', 'Edit its scene', 'Goes into the scene this is a copy of: what changes there shows on every copy')}${tool('apart', 'Take it apart', 'Puts plain copies of its scene’s parts in its place, each on its own')}</div>`;
}
function addSelect(st) {
  const { T } = st.api, has = (n) => Object.hasOwn(st.comps, n);
  const groups = DRAW_GROUPS.map((g) => {
    const options = Object.entries(DRAW_COMPONENTS).filter(([n, c]) => c.group === g.id && !has(n))
      .map(([n, c]) => `<option value="${n}"${canAdd(n, st.comps) ? '' : ' disabled'}>${esc(T(c.title))}</option>`).join('');
    return options ? `<optgroup label="${esc(T(g.title))}">${options}</optgroup>` : '';
  }).join('');
  const help = T('Give this part something new. What it needs comes with it; greyed ones need a shape first.');
  const select = control(st, { path: [] }, 'component', (a) => `<select ${a} aria-label="${esc(T('Add…'))}" data-help="${esc(help)}"><option value="">${esc(T('Add…'))}</option>${groups}</select>`);
  return `<div class="editor-row dx-new">${select}</div>`;
}
function build(st) {
  const { T } = st.api, { id } = st.model;
  st.fields = [];
  const head = `<div class="dx-head">
      <span class="dx-word" data-help="${esc(`${T('The part selected. Its name in the file:')} ${id}`)}">${esc(T(entityWord(st.comps)))}</span>
      <span class="dx-id">${esc(shortId(id))}</span>
      <span class="dx-mark"></span>
      <button type="button" class="dx-small dx-delete" data-do="delete" data-help="${esc(T('Delete this part from the scene.'))}">${esc(T('Delete'))}</button>
    </div>
    <button type="button" class="dx-small dx-restore" data-do="restore" data-help="${esc(T('Forget every change made to this part and use what the file says.'))}" hidden>${esc(T('Back to the file’s own'))}</button>`;
  // what is drawn comes first: its tools are the ones reached for
  const names = orderedNames(st.comps).sort((a, b) => (b === 'drawing') - (a === 'drawing'));
  st.root.innerHTML = `<div class="dx-insp">${head}${names.map((n) => blockOf(st, n)).join('')}${addSelect(st)}</div>`;
}
// put the model's values into the fields, leaving alone the one being typed in
function sync(st) {
  const { T } = st.api, state = st.model.state;
  const mark = st.root.querySelector('.dx-mark'), restore = st.root.querySelector('.dx-restore');
  if (mark) mark.textContent = state === 'new' ? T('new') : state === 'edited' ? T('edited') : '';
  if (restore) restore.hidden = state !== 'edited';
  renderPen(st);
  for (const el of st.root.querySelectorAll('[data-scene-name]')) if (el !== document.activeElement) el.value = st.model.sceneNames?.[el.dataset.sceneName] ?? '';
  for (const note of st.root.querySelectorAll('[data-unnamed]')) note.hidden = !UNNAMED[note.dataset.unnamed]?.(st.comps[note.dataset.unnamed] || {});
  for (const el of st.root.querySelectorAll('[data-f]')) {
    const f = st.fields[Number(el.dataset.f)];
    if (!f) continue;
    const typing = el === document.activeElement && el.tagName === 'INPUT' && el.type !== 'checkbox' && el.type !== 'color';
    const value = getAt(st.comps, f.path), p = f.prop;
    if (f.part === 'count') {
      const n = Array.isArray(value) ? value.length : isBag(value) ? Object.keys(value).length : 0;
      const word = p.kind === 'points' ? (n === 1 ? '1 corner' : '# corners') : (n === 1 ? '1 value' : '# values');
      el.textContent = value === undefined && p.kind !== 'points' ? '—' : T(word).replace('#', n);
    } else if (f.part === 'gone') el.hidden = !eventAbsent(st.model.assets, value, () => st.api.refresh?.());
    else if (p?.asset === 'scene') { refresh(el, sceneOptions(st, f.component, value)); el.value = typeof value === 'string' ? value : ''; }
    else if (p?.asset === 'audioEvent') { refresh(el, eventOptions(st, value)); el.value = typeof value === 'string' ? value : ''; }
    else if (f.part === 'set') el.checked = typeof value === 'boolean';
    else if (f.part === 'component' || f.part === 'addref') { if (f.part === 'addref') refresh(el, refOptions(st, f, value || [])); el.value = ''; }
    else if (!p || typing || ['pick', 'add', 'remove', 'unref', 'drop', 'more'].includes(f.part)) continue;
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
  // (the name row is there only for a scene that exists)
  for (const n of ['instance', 'instantiator']) if (st.comps[n]) lengths.push(n, st.comps[n].scene);
  return JSON.stringify([st.model.sceneId, st.model.id, names, lengths, entityWord(st.comps), st.api.T('Add…'), Boolean(st.api.onPick)]);
}

// ---- the inspector's changes ----
// Typed values wait a moment; they are kept as a list of paths so a new model does not lose them.
const applied = (components, ops) => {
  const next = structuredClone(components);
  for (const op of ops.values()) setAt(next, op.path, structuredClone(op.value));
  return next;
};
function flush(st) {
  const job = st.pending;
  if (!job) return;
  clearTimeout(job.timer);
  st.pending = null;
  const next = applied(st.comps, job.ops);
  if (same(next, st.comps)) return;
  st.comps = next;
  job.api.onChange(structuredClone(next), job.name);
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
  st.comps = next;
  st.api.onChange(structuredClone(next), name);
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
function press(st, button) {
  const { T } = st.api;
  if (button.dataset.do) {
    if (st.pending) { clearTimeout(st.pending.timer); st.pending = null; }
    if (button.dataset.do === 'delete') st.api.onRemove(); else st.api.onRestore();
    return;
  }
  const f = st.fields[Number(button.dataset.f)];
  if (!f || button.getAttribute('aria-disabled') === 'true') return;
  if (f.part === 'more') {
    const open = !openMore.has(f.component);
    if (open) openMore.add(f.component); else openMore.delete(f.component);
    button.closest('.dx-comp').classList.toggle('dx-open', open);
    button.setAttribute('aria-expanded', String(open));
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
    const job = st.pending, next = applied(st.comps, job.ops);
    clearTimeout(job.timer);
    st.pending = null;
    queueMicrotask(() => job.api.onChange(next, job.name));
  }
  st.model = model;
  st.api = api;
  if (!model) {
    st.shape = '';
    root.innerHTML = `<div class="dx-insp"><em class="dx-none">${esc(api.T('Select a part to see what it is made of.'))}</em></div>`;
    return;
  }
  st.comps = structuredClone(model.components || {});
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
}

// ---- the list of parts ----
const KINDS = [
  ['Shapes', [
    ['drawing', 'Drawing', 'A shape or a line drawn by hand: what you draw is its body. Drag on the page.'],
    ['circle', 'Circle', 'A round solid. Click the page to place it.'],
    ['box', 'Box', 'A rectangle. Click the page to place it.'],
    ['capsule', 'Capsule', 'A bar with round ends. Click the page to place it.'],
    ['polygon', 'Polygon', 'A solid with corners of your own. Click the page to place it.'],
    ['line', 'Line', 'A run of straight segments, such as a floor or a wall. Click the page to place it.'],
    ['point', 'Point', 'A place with nothing on it yet. Click the page to place it.']
  ]],
  ['Joints and ropes', [
    ['pin', 'Pin joint', 'Holds two parts together at one spot. Click the page where they meet.'],
    ['link', 'Link', 'Keeps two parts at a distance. Click the parts on the page.'],
    ['rope', 'Rope', 'A rope that bends and hangs. Click the page to place it.']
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

function soundsHtml(st) {
  const { T } = st.api, assets = st.model.assets, again = () => st.api.refresh?.();
  const rows = eventsOf(assets).map((ev) => {
    const open = openSounds.has(ev.id), gone = eventAbsent(assets, ev.id, again);
    const button = (act, cls, label, help, inner, extra = '') => `<button type="button" class="${cls}" data-snd="${act}" data-key="snd-${act}-${esc(ev.id)}"${label ? ` aria-label="${esc(T(label))}"` : ''} data-help="${esc(T(help))}"${extra}>${inner}</button>`;
    const head = `<div class="dx-snd-head">${button('play', 'dx-x', 'Play', 'Hear this sound as the scene would play it.', st.api.icon?.('play') || '▶')}${button('open', 'dx-small dx-snd-name', '', 'Show or hide the name, the files, the volume and the pitch of this sound.', `<span class="dx-user">${esc(ev.name)}</span>`, ` aria-expanded="${open}"`)}${button('remove', 'dx-x', 'Remove', 'Take this sound out of the scene.', '×')}</div>`;
    let body = '';
    if (open) {
      const nameHelp = T('What this sound is called in the list a part chooses from.');
      const clips = clipsOf(assets, ev.id).map((clip) => `<div class="dx-clip"><span class="dx-id dx-user">${esc(assets[clip]?.content?.name || shortId(clip))}</span>${isAbsent(assets, clip, again) ? `<small class="dx-gone">${esc(T(NOT_HERE))}</small>` : ''}</div>`).join('');
      const clipsHelp = T('The files this sound plays: one of them each time, never the same twice running.');
      body = `<div class="dx-indent"><div class="editor-row inline dx-row"><label data-help="${esc(nameHelp)}">${esc(T('Name'))}</label><input type="text" spellcheck="false" autocomplete="off" data-evf="name" data-key="evf-name-${esc(ev.id)}" aria-label="${esc(T('Name'))}" data-help="${esc(nameHelp)}"></div><div class="dx-group"><span class="dx-label" data-help="${esc(clipsHelp)}">${esc(T('Clips'))}</span>${clips}</div>${SOUND_PROPS.map((p) => `<div class="editor-row inline dx-row"><label data-help="${esc(T(p.help))}">${esc(T(p.label))}</label><input type="number" data-evf="${p.key}" data-key="evf-${p.key}-${esc(ev.id)}" min="${p.min}" max="${p.max}" step="${p.step}" aria-label="${esc(T(p.label))}" data-help="${esc(T(p.help))}"></div>`).join('')}</div>`;
    }
    return `<div class="dx-snd" data-ev="${esc(ev.id)}">${head}${gone ? `<small class="dx-gone">${esc(T(NOT_HERE))}</small>` : ''}${body}</div>`;
  }).join('');
  return `<div class="dx-section">${esc(T('Sounds'))}</div>${rows || `<em class="dx-none">${esc(T('No sounds yet.'))}</em>`}<div class="dx-bar"><button type="button" class="dx-small" data-snd="add" data-key="snd-add" data-help="${esc(T('Choose audio files from this computer: they become one sound a part can play.'))}">${esc(T('Add sound…'))}</button></div>${st.soundNote ? `<small class="dx-gone">${esc(st.soundNote)}</small>` : ''}`;
}
function renderSounds(st, section) {
  if (!st.model.assets) { put(section, ''); return; }
  put(section, soundsHtml(st));
  for (const el of section.querySelectorAll('[data-evf]')) {
    if (el === document.activeElement && el.dataset.filled) continue; // being typed in (a new one is filled)
    el.dataset.filled = '1';
    const id = el.closest('[data-ev]').dataset.ev, field = el.dataset.evf, c = st.model.assets[id]?.content || {};
    el.value = field === 'name' ? String(c.name ?? '') : round(Number(c[field] ?? SOUND_PROPS.find((p) => p.key === field).def));
  }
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
function listenParts(st) {
  const { root } = st;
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
    if (b.dataset.snd) pressSound(st, b);
    else if (b.dataset.id !== undefined) st.api.onSelect(b.dataset.id, e.shiftKey);
    else if (b.dataset.do === 'cancel') st.api.onArm(null);
    else if (b.dataset.do === 'leave') st.api.onLeave();
    else if (b.dataset.do === 'make') st.api.onMake();
    else if (b.dataset.do === 'menu') {
      const r = b.getBoundingClientRect(), items = [];
      for (const [head, kinds] of KINDS) {
        if (items.length) items.push('-');
        items.push({ head: T(head) });
        for (const [kind, label, help] of kinds) items.push({ label: T(label), help: T(help), run: () => st.api.onArm(kind) });
      }
      st.api.menu(r.left, r.bottom + 2, items);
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
  if (!root.querySelector(':scope > .dx-parts')) root.innerHTML = '<div class="dx-parts"><div data-inside></div><div></div><div></div><div></div><div></div><div data-sounds></div><input type="file" data-sound-files multiple accept="audio/*,.wav,.mp3,.ogg,.m4a,.aac,.flac" hidden></div>';
  const [inside, scope, add, list, scene, sounds] = root.querySelector(':scope > .dx-parts').children;

  // inside a copy's scene: where this is, and the way back
  const at = model.inside;
  const nameHelp = T('What this scene is called in the lists of scenes; every copy of it goes by this name.');
  put(inside, at ? `<div class="dx-section">${esc(T('Inside a scene'))}</div><div class="editor-row inline dx-row"><label data-help="${esc(nameHelp)}">${esc(T('Scene name'))}</label><input type="text" spellcheck="false" autocomplete="off" data-inside-name="${esc(at.id)}" data-key="inside-name" aria-label="${esc(T('Scene name'))}" data-help="${esc(nameHelp)}"></div><div class="dx-bar"><button type="button" class="dx-small" data-do="leave" data-key="leave" data-help="${esc(T('Leaves this scene for the one that holds the copy. Escape does the same with nothing chosen.'))}">${esc(T('Back out'))}</button></div>` : '');
  const nameField = inside.querySelector('[data-inside-name]');
  if (nameField && nameField !== document.activeElement) nameField.value = at.name;

  const scenes = model.scenes || [];
  const scopeHelp = T('Which scene you are editing: this page’s own, or one placed on it.');
  put(scope, scenes.length < 2 ? '' : `<div class="editor-row inline dx-row"><label data-help="${esc(scopeHelp)}">${esc(T('Editing'))}</label><select data-scope data-key="scope" aria-label="${esc(T('Editing'))}" data-help="${esc(scopeHelp)}">${scenes.map((s) => `<option value="${esc(s.sceneId)}"${s.sceneId === model.scope ? ' selected' : ''}>${esc(s.own ? T('This page') : s.name || s.path || shortId(s.sceneId))}</option>`).join('')}</select></div>`);

  const armed = KINDS.flatMap(([, kinds]) => kinds).find(([kind]) => kind === model.armed);
  put(add, `<div class="dx-bar"><button type="button" class="dx-small" data-do="menu" data-key="menu" data-help="${esc(T('Choose something to place on the page.'))}">${esc(T('Add'))}</button>${!armed && api.onMake && model.selected?.length ? `<button type="button" class="dx-small" data-do="make" data-key="make" data-help="${esc(T('Moves them into a new scene and puts one copy of it where they were'))}">${esc(T('Make a scene of these'))}</button>` : ''}${armed ? `<span class="dx-armed" data-help="${esc(T(armed[2]))}">${esc(T(model.armed === 'drawing' ? 'Drag on the page to draw:' : 'Click the page to place:'))} <b>${esc(T(armed[1]))}</b></span><button type="button" class="dx-small" data-do="cancel" data-key="cancel" data-help="${esc(T('Stop placing.'))}">${esc(T('Cancel'))}</button>` : ''}</div>${model.armed === 'drawing' ? brushHtml(T) : ''}`);
  fillBrush(add);

  const selected = new Set(model.selected || []);
  const rows = Object.entries(model.entities || {}).map(([id, e]) => {
    const state = model.states?.[id];
    const set = e.components?.collisionGroup?.name;
    return `<button type="button" class="dx-part${selected.has(id) ? ' on' : ''}" data-id="${esc(id)}" data-key="${esc(id)}" aria-pressed="${selected.has(id)}" data-help="${esc(T('Select this part. Shift-click to select several.'))}"><span>${esc(T(entityWord(e.components)))}</span><span class="dx-id">${esc(set || shortId(id))}</span><span class="dx-mark">${state === 'new' ? esc(T('new')) : state === 'edited' ? esc(T('edited')) : ''}</span></button>`;
  }).join('');
  const top = list.querySelector('.dx-scroll')?.scrollTop || 0;
  put(list, `<div class="dx-section">${esc(T('All parts'))}</div>${rows ? `<div class="dx-scroll">${rows}</div>` : `<em class="dx-none">${esc(T('No parts yet.'))}</em>`}`);
  const scroller = list.querySelector('.dx-scroll');
  if (scroller) scroller.scrollTop = top;

  const help = T(GRAVITY.help);
  put(scene, `<div class="dx-section">${esc(T('Scene'))}</div><div class="editor-row inline dx-row"><label data-help="${esc(help)}">${esc(T(GRAVITY.label))}</label><input type="number" data-setting="gravity" data-key="gravity" min="${GRAVITY.min}" max="${GRAVITY.max}" step="${GRAVITY.step}" aria-label="${esc(T(GRAVITY.label))}" data-help="${esc(help)}"></div>`);
  const input = scene.querySelector('[data-setting]');
  if (input !== document.activeElement) input.value = round(model.settings?.gravity ?? GRAVITY.def);
  renderSounds(st, sounds);
}
