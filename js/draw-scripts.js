// draw-scripts.js — the scene's scripts in the editor: the list in the Objects tab, and each script as a
// component the inspector and the page's menus know. Loaded with the part tools (js/editor-tools.js uxDxLoad);
// writing, checking and putting the code together is js/script-editor.js, loaded at the first use.
import { DRAW_COMPONENTS, DRAW_GROUPS } from './draw-components.js';
import { WIRE_TAKERS } from './draw-wire.js';
import { scriptDefault } from './draw-upgrade.js';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------- the scripts as components (the catalogue of js/draw-components.js) ---------- */

const KINDS = { number: ['number', 0], bool: ['boolean', false], text: ['string', ''], vec2: ['point', { x: 0, y: 0 }], color: ['color', [1, 1, 1, 1]], entity: ['entityRef'] };
const prop = (path, kind, more = {}) => ({ min: null, max: null, step: null, unit: null, options: null, label: null, optional: false, advanced: false, help: 'A value of this script.', path, kind, ...more });
// the manifest's shapes as the catalogue's flat paths ('group.field', 'list[].field')
function propsOf(shape, at, out) {
  for (const [key, f] of Object.entries(shape.fields || {})) {
    if (/[.[\]]/.test(key)) continue;
    fieldOf(f, at + key, out);
  }
  return out;
}
function fieldOf(f, path, out) {
  if (f?.kind === 'struct') { out.push(prop(path, 'struct')); propsOf(f, `${path}.`, out); }
  else if (f?.kind === 'list') {
    if (f.item?.kind === 'entity') { out.push(prop(path, 'entityRefList', { def: [] })); return; }
    out.push(prop(path, 'list', { def: [] }));
    if (f.item?.kind === 'struct') propsOf(f.item, `${path}[].`, out);
    else fieldOf(f.item, `${path}[]`, out);
  } else {
    const known = KINDS[f?.kind];
    if (!known) { out.push(prop(path, 'raw')); return; }
    const def = f.value !== undefined ? f.value : known[1];
    out.push(prop(path, known[0], { def: def === undefined ? undefined : structuredClone(def), optional: f.kind === 'entity' }));
  }
}
const entityAt = shape => shape.fields?.source?.kind === 'entity';

// the catalogue holds the scene's scripts and no others (one named like a built-in component keeps that one's fields)
export function registerScripts(scripts) {
  const want = {};
  for (const [name, entry] of Object.entries(scripts || {})) {
    const shape = entry?.manifest?.props;
    if (shape?.kind !== 'struct' || !isObj(shape.fields) || (Object.hasOwn(DRAW_COMPONENTS, name) && !DRAW_COMPONENTS[name].script)) continue;
    want[name] = { shape, requires: Array.isArray(entry.requires) ? entry.requires : [] };
  }
  const sigs = [];
  for (const [name, c] of Object.entries(DRAW_COMPONENTS)) if (c.script && !want[name]) { delete DRAW_COMPONENTS[name]; delete WIRE_TAKERS[name]; }
  for (const [name, { shape, requires }] of Object.entries(want)) {
    const sig = JSON.stringify([name, shape, requires]);
    sigs.push(sig);
    if (DRAW_COMPONENTS[name]?.sig === sig) continue;
    DRAW_COMPONENTS[name] = {
      title: name, word: name, group: 'scripts', requires, needsAny: null, script: true, sig,
      help: 'A script of this scene.', props: propsOf(shape, '', []), make: () => scriptDefault(shape)
    };
    // a field named `source` that names a part takes a wire from a button or a sensor, as the built-in ones do
    if (entityAt(shape)) WIRE_TAKERS[name] = 'The wire names this button or sensor for the script.';
    else delete WIRE_TAKERS[name];
  }
  if (!DRAW_GROUPS.some(g => g.id === 'scripts')) DRAW_GROUPS.push({ id: 'scripts', title: 'Scripts' });
  DRAW_GROUPS.sig = sigs.join(); // the inspector builds again when this changes
}

/* ---------- the list in the Objects tab ---------- */

const CSS = `
.sx-list .dx-prow .dx-part .dx-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sx-err { display: flex; align-items: flex-start; gap: 6px; margin: 0 0 4px 22px; font-size: .92em; color: #a2352a; }
.sx-err span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
body[data-ux-theme=night] .sx-err, body.dark .sx-err { color: #ff9a8a; }
.sx-note { margin: 0 0 4px; font-size: .9em; opacity: .65; font-style: italic; }
`;
let css = null;
let shut = false;
const lists = new WeakMap();
// host: { T, icon(name), menu(x, y, items), info() → the page's scripts, run(op, name), line(name, stack) }
export function renderScripts(slot, host) {
  if (!slot) return;
  const info = host && host.info();
  if (!info) { if (slot.firstChild) slot.innerHTML = ''; return; }
  if (!css) { css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css); }
  let st = lists.get(slot);
  if (!st) { st = { html: '' }; lists.set(slot, st); listen(slot, st); }
  st.host = host;
  const { T } = host, I = host.icon;
  const button = (op, ico, name, label, help) => `<button type="button" class="dx-i" data-ico="${ico}" data-sx="${op}" data-name="${esc(name)}" aria-label="${esc(T(label))}" data-help="${esc(T(help))}">${I(ico)}</button>`;
  const rows = Object.keys(info.scripts).map(name => {
    const err = info.errors.get(name);
    const where = err && host.line(name, err.stack);
    return `<div class="dx-prow"><button type="button" class="dx-part" data-sx="edit" data-name="${esc(name)}" data-help="${esc(T('Edit this script’s code. Right-click for more.'))}">${I('code')}<span class="dx-name">${esc(name)}</span></button>${button('edit', 'pencil', name, 'Edit code', 'Opens its code.')}${button('rename', 'type', name, 'Rename script', 'Gives it another name, here and on the parts that use it.')}${button('duplicate', 'copy', name, 'Duplicate script', 'Makes another script with the same code.')}${button('remove', 'trash', name, 'Delete script', 'Deletes it, and takes it off the parts that use it.')}</div>`
      + (err ? `<div class="sx-err" role="status">${I('alert')}<span>${where ? `${esc(T('Line {n}').replace('{n}', where))}: ` : ''}${esc(err.message)}</span>${where ? button('jump', 'target', name, 'Go to the line', 'Opens the code at the line that stopped.') : ''}</div>` : '');
  }).join('');
  const count = Object.keys(info.scripts).length;
  const html = `<div class="dx-group-head"><button type="button" class="dx-fold" data-sx="fold" data-ico="${shut ? 'chevronDown' : 'chevronUp'}" aria-expanded="${!shut}" data-help="${esc(T('Code that runs with this scene. A script put on a part gives it something of its own to do.'))}">${I('chevronDown')}${I('code')}<span class="dx-section">${esc(T('Scripts'))}</span></button><span class="dx-id">${count || ''}</span><span class="dx-end"><button type="button" class="dx-small" data-ico="plus" data-sx="add" data-help="${esc(T('Writes a new script that turns its part, ready to change.'))}">${I('plus')}<span>${esc(T('Add script'))}</span></button></span></div>`
    + (shut || !count ? '' : `<div class="sx-list">${info.trusted ? '' : `<div class="sx-note">${esc(T('These scripts are not running: you have not said yes to them.'))}</div>`}${rows}</div>`);
  if (st.html !== html || !slot.firstChild) { st.html = html; slot.innerHTML = html; }
}
function listen(slot, st) {
  slot.addEventListener('click', e => {
    const b = e.target.closest('[data-sx]');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.sx === 'fold') { shut = !shut; renderScripts(slot, st.host); return; }
    st.host.run(b.dataset.sx, b.dataset.name);
  });
  slot.addEventListener('contextmenu', e => {
    e.preventDefault();
    e.stopPropagation();
    const { host } = st, name = e.target.closest('.dx-prow')?.querySelector('[data-name]')?.dataset.name;
    const item = (icon, label, op, help) => ({ icon, label, help, run: () => host.run(op, name) });
    host.menu(e.clientX, e.clientY, name ? [
      { head: name, raw: true },
      item('pencil', 'Edit code', 'edit', 'Opens its code.'),
      item('type', 'Rename script', 'rename', 'Gives it another name, here and on the parts that use it.'),
      item('copy', 'Duplicate script', 'duplicate', 'Makes another script with the same code.'),
      item('trash', 'Delete script', 'remove', 'Deletes it, and takes it off the parts that use it.'),
      '-',
      item('plus', 'Add script', 'add', 'Writes a new script that turns its part, ready to change.')
    ] : [item('plus', 'Add script', 'add', 'Writes a new script that turns its part, ready to change.')]);
  });
}
