// The scene bar at the top of the Objects tab, for an object scene (pieceConfig.objects, js/objects.js).
// Edits a plain config object in place and reports changes through api.onChange.
//
//   renderObjectsEditor(root, cfg | null, { onEnable(), onDisable(), onChange(cfg), onRestart(), onOpen(file), local? })
//   local: [{ name, url }] scene files kept beside the page on this computer (listed only when there are any)
//   canSave(), onSave('json' | 'png'): "Save a copy"; icon(name): the editor's line icons
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
export function defaultObjectsConfig() {
  return { rev: 1, look: 'ink', lineWidth: 1.2, sound: true, source: null, stock: 0 }; // stock 0: empty by choice, no preset replaces it
}

// the project's own menu (the look of the tools' right-click menus), under a button or at the pointer
// items: { head } | '-' | { icon, label, help, disabled, attrs, run }
let closeMenu = null;
function openMenu(at, items, api, button = null) {
  if (closeMenu) { const again = closeMenu.button === button && button; closeMenu(); if (again) return; }
  const icon = api.icon || (() => '');
  const menu = document.createElement('div');
  menu.className = 'ux-ctx';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = items.map((it, k) => (it === '-' ? '<div class="ux-ctx-sep"></div>' : it.head ? `<div class="ux-ctx-head${it.user ? ' dx-user' : ''}">${esc(it.head)}</div>`
    : `<button type="button" role="menuitem" data-k="${k}" ${it.attrs || ''} data-help="${esc(it.help)}"${it.disabled ? ' disabled' : ''}>${icon(it.icon)}<span${it.user ? ' class="dx-user"' : ''}>${esc(it.label)}</span></button>`)).join('');
  document.body.appendChild(menu);
  const r = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(6, Math.min(at.left, innerWidth - r.width - 6))}px`;
  menu.style.top = `${at.bottom + 4 + r.height > innerHeight - 6 ? Math.max(6, at.top - 4 - r.height) : at.bottom + 4}px`;
  const outside = e => { if (!menu.contains(e.target) && !button?.contains(e.target)) close(); };
  const escape = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); button?.focus(); } };
  const close = () => { closeMenu = null; menu.remove(); document.removeEventListener('pointerdown', outside, true); window.removeEventListener('keydown', escape, true); window.removeEventListener('blur', close); };
  close.button = button;
  closeMenu = close;
  document.addEventListener('pointerdown', outside, true);
  window.addEventListener('keydown', escape, true);
  window.addEventListener('blur', close);
  menu.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b || b.disabled) return; close(); items[Number(b.dataset.k)].run(); });
}
// "Save a copy": as a file, or as a picture that holds the scene
function saveItems(api) {
  const can = Boolean(api.canSave?.());
  const entry = (kind, icon, label, help) => ({ icon, label, help, disabled: !can, attrs: `data-save="${kind}"`, run: () => api.onSave?.(kind) });
  return [...(can ? [] : [{ head: 'Nothing to save yet' }]),
    entry('json', 'download', 'Scene file (scene.json)', 'Downloads the page’s own scene, with your changes, as a scene.json the draw editor reads.'),
    entry('png', 'image', 'Picture with the scene inside (PNG)', 'Downloads a picture of the scene as it is now, which can be opened again as the scene itself.')];
}

// the switch for the file's scripts, there when the game has read a file that has them (and again when that changes)
let scriptsRow = null;
function showScripts() {
  if (!scriptsRow?.isConnected) return;
  const state = globalThis.__tiritaState?.objectsGame?.scripts?.() || null;
  scriptsRow.hidden = !state;
  if (!state) return;
  const line = scriptsRow.querySelector('.editor-hint'), button = scriptsRow.querySelector('button');
  line.textContent = !state.on ? 'This file has scripts. They are not running.' : state.broken ? 'This file has scripts. They could not be run.' : 'This file has scripts. They are running.';
  line.classList.toggle('dx-vh', !(state.on && state.broken)); // a trouble is said in full; the rest is the switch's to show
  button.setAttribute('aria-pressed', String(Boolean(state.on)));
  button.querySelector('span').textContent = state.on ? 'Stop scripts' : 'Run scripts';
  button.dataset.help = state.on ? 'Restarts the scene without the file’s code, and forgets that you allowed it.' : 'Asks you, then runs the code that comes inside this file and restarts the scene with it.';
  button.onclick = () => { const game = globalThis.__tiritaState?.objectsGame; if (state.on) game?.stopScripts(); else game?.allowScripts(); };
}
globalThis.addEventListener?.('tirita:scripts', showScripts);

const OPEN_HELP = 'Choose a scene file from this computer: a scene.json from the draw editor, or one of its pictures (a PNG with the scene inside).';
const LOCAL_HELP = 'Scene files kept beside the page on this computer. They are not part of the published site.';
const FILE_HELP = 'The scene file this page plays: a scene.json from the draw editor, or one of its pictures (a PNG with the scene inside). You can also drop the file anywhere on the page.';

// a link can name the file the page plays (?draw=folder/scene.json, js/main.js): it goes before the settings until
// something else is chosen here; then it moves into the settings and leaves the address
function linkedFile() {
  const url = new URLSearchParams(location.search).get('draw');
  return url && /^(?!\/)[\w./-]+\.(json|png)$/i.test(url) && !url.includes('..') ? url : null;
}
function settleLink(cfg, api) {
  const url = linkedFile();
  if (!url) return;
  cfg.source = { url };
  cfg.look = 'original';
  const q = new URLSearchParams(location.search);
  q.delete('draw');
  const rest = q.toString(); // (not q.size: older Safari has none, and the whole query would go)
  history.replaceState(history.state, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`);
  api?.onSettle?.(); // an undo step of its own: Undo of the choice that follows goes back to this file, not to the page before the link
}

export function renderObjectsEditor(root, cfg, api) {
  closeMenu?.();
  // "Add to the scene" (Scene tab) offers this while the page has no object scene
  const adder = document.getElementById('objectsAddEditorRoot') || root;
  adder.innerHTML = cfg ? '' : `<div class="editor-actions"><button type="button" data-ob="enable" data-help="A page for solid objects with joints, motors and controls. Empty until you open a scene file or place objects on it.">Add object scene</button></div>`;
  if (!cfg) {
    if (adder !== root) root.innerHTML = '';
    adder.querySelector('[data-ob=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  const icon = api.icon || (() => '');
  const link = linkedFile(), src = link ? { url: link } : cfg.source, fileName = src?.name || (src?.url ? String(src.url).split('/').slice(-2).join('/') : '');
  const local = Array.isArray(api.local) ? api.local : [], here = local.some(l => l.url === src?.url);
  const ink = !link && cfg.look === 'ink', sound = cfg.sound !== false;
  const pageName = Object.keys(cfg.world?.scenes?.page?.draw?.patch?.entities || {}).length ? 'Page with parts' : 'Empty page';
  // an icon button; its words are for a screen reader, the search box and the right-click menu
  const button = (act, ico, label, help, extra = '') => `<button type="button" class="dx-i" data-ob="${act}" data-ico="${ico}" ${extra} data-help="${esc(help)}">${icon(ico)}<span class="dx-vh">${label}</span></button>`;
  const name = local.length
    ? `<select data-ob-local aria-label="Scene file" data-help="${esc(FILE_HELP)}">${src && !here ? `<option value="" selected>${esc(fileName)}</option>` : ''}<option value="#empty" ${src ? '' : 'selected'}>${pageName}</option><optgroup label="On this computer">${local.map(l => `<option value="${esc(l.url)}" ${src?.url === l.url ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</optgroup></select>`
    : `<span class="ob-name${src ? ' dx-user' : ''}" data-help="${esc(FILE_HELP)}">${src ? esc(fileName) : pageName}</span>`;
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset.k || document.activeElement.dataset.ob : null, caret = focused && document.activeElement.selectionStart;
  root.innerHTML = `
    <div class="ob-bar">
      <span class="ob-file" data-ob-name>${icon('file')}${name}${src ? button('close', 'x', 'Close', 'Close the file and go back to an empty page') : ''}</span>
      <span class="ob-tools">${button('open', 'folder', 'Open a file', OPEN_HELP)}${button('save', 'download', 'Save a copy', 'Downloads the page’s own scene as a file (copies of scenes placed on it are not included).', 'aria-haspopup="menu"')}${button('restart', 'restart', 'Restart', 'Put every object back where it starts')}</span>
      <span class="ob-tools">${button('look', 'pencil', 'Ink look', 'On: the page’s ink, each shape as one line. Off: the file’s own colours, fills and background.', `aria-pressed="${ink}"`)}${ink ? `<input data-k="lineWidth" type="number" min="0.3" max="8" step="0.1" value="${esc(cfg.lineWidth ?? 1.2)}" aria-label="Line width" data-help="Thickness of the lines in the Ink look, px when the drawing is 900 px tall.">` : ''}${button('sound', sound ? 'volume' : 'volumeX', 'Sound', 'The sounds the scene file carries (hits, loops).', `aria-pressed="${sound}"`)}<span data-ob-scripts hidden><button type="button" class="dx-i" data-ob="scripts" data-ico="code">${icon('code')}<span class="dx-vh"></span></button><span class="editor-hint dx-vh"></span></span>${button('more', 'more', 'More', 'Everything that can be done with this scene, the removal of the object scene too.', 'aria-haspopup="menu"')}</span>
      <input type="file" data-ob-file accept=".json,.png,application/json,image/png" hidden>
    </div>
    <div class="ob-missing" hidden>${icon('alert')}<span data-ob-missing hidden></span></div>
    ${src ? '' : `<div class="ob-empty">
      <div class="ob-start"><button type="button" class="dx-small" data-ob="open" data-help="${esc(OPEN_HELP)}">${icon('folder')}<span>Open a scene file</span></button><button type="button" class="dx-small" data-ob="add" aria-haspopup="menu" data-help="Choose something to place on the page.">${icon('plus')}<span>Add a part</span></button></div>
      ${local.length ? `<div class="ob-local"><span data-help="${esc(LOCAL_HELP)}">On this computer</span>${local.map(l => `<button type="button" class="dx-small" data-ob-url="${esc(l.url)}" data-help="Opens this scene on the page."><span class="dx-user">${esc(l.name)}</span></button>`).join('')}</div>` : ''}
      <small>You can also drop a scene file, or a picture with a scene inside, on the page.</small>
    </div>`}`;
  if (focused) {
    const el = root.querySelector(`[data-k="${focused}"], [data-ob="${focused}"]`);
    el?.focus({ preventScroll: true });
    if (caret !== null && caret !== undefined && el?.tagName === 'INPUT') requestAnimationFrame(() => { try { el.setSelectionRange(caret, caret); } catch { /* a field without a caret */ } });
  }
  // a file the settings name but this browser does not hold (the scene's JSON opened on another computer)
  const gone = root.querySelector('[data-ob-missing]');
  if (src?.store && gone && api.fileThere) api.fileThere(src.store).then(there => {
    if (there || !gone.isConnected) return;
    gone.textContent = 'This file is not in this browser. Open it again: the changes made to it are kept.';
    gone.hidden = gone.parentElement.hidden = false;
  });
  scriptsRow = root.querySelector('[data-ob-scripts]');
  showScripts();
  let timer = 0;
  const changed = (wait = 0) => { clearTimeout(timer); const go = () => { if (root.isConnected) api.onChange(cfg); }; if (wait) timer = setTimeout(go, wait); else go(); };
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => {
    if (el.value === '') delete cfg[el.dataset.k]; else if (Number.isFinite(Number(el.value))) cfg[el.dataset.k] = Number(el.value); else return;
    changed(400);
  }));
  const file = root.querySelector('[data-ob-file]');
  file.addEventListener('change', () => { const f = file.files?.[0]; file.value = ''; if (f) { settleLink(cfg, api); api.onOpen?.(f); } });
  const close = () => { settleLink(cfg, api); cfg.source = null; delete cfg.world; delete cfg.marks; cfg.stock = 0; changed(); }; // empty by choice: it stays empty
  const openUrl = url => { settleLink(cfg, api); cfg.source = { url }; cfg.look = 'original'; delete cfg.world; delete cfg.marks; changed(); };
  root.querySelector('[data-ob-local]')?.addEventListener('change', e => { const url = e.target.value; if (url === '#empty') { if (src) close(); } else if (url && url !== src?.url) openUrl(url); });
  root.querySelectorAll('[data-ob-url]').forEach(b => b.addEventListener('click', () => openUrl(b.dataset.obUrl)));
  // the bar's own actions, for a right click on it and for "More"
  const menuItems = () => {
    const of = act => { const b = root.querySelector(`.ob-bar [data-ob="${act}"]`); if (!b || b.closest('[hidden]')) return []; const on = b.getAttribute('aria-pressed');
      return [{ icon: b.dataset.ico, label: b.textContent.trim(), help: b.dataset.help, attrs: on === null ? '' : `aria-checked="${on}"`, run: () => root.querySelector(`.ob-bar [data-ob="${act}"]`)?.click() }]; };
    const save = saveItems(api).filter(it => !it.head);
    return [{ head: src ? fileName : pageName, user: Boolean(src) }, ...of('open'), ...save, ...of('close'), '-', ...of('restart'), ...of('look'), ...of('sound'), ...of('scripts'), '-',
      { icon: 'trash', label: 'Remove the object scene', help: 'Remove the object scene from this scene', run: () => api.onDisable?.() }];
  };
  root.querySelectorAll('[data-ob]').forEach(b => b.addEventListener('click', () => {
    const act = b.dataset.ob;
    if (act === 'restart') api.onRestart?.();
    if (act === 'open') file.click();
    if (act === 'save') openMenu(b.getBoundingClientRect(), saveItems(api), api, b);
    if (act === 'more') openMenu(b.getBoundingClientRect(), menuItems(), api, b);
    if (act === 'close') close();
    if (act === 'look') { settleLink(cfg, api); cfg.look = ink ? 'original' : 'ink'; changed(); }
    if (act === 'sound') { cfg.sound = !sound; changed(); }
    if (act === 'add') { const r = b.getBoundingClientRect(); document.querySelector('#uxDrawRoot .dx-parts')?.dispatchEvent(new CustomEvent('dx-add', { bubbles: true, detail: { x: r.left, y: r.bottom + 2 } })); }
  }));
  root.oncontextmenu = e => {
    if (!e.target.closest('.ob-bar')) return;
    e.preventDefault();
    openMenu({ left: e.clientX, top: e.clientY - 4, bottom: e.clientY - 4 }, menuItems(), api);
  };
}
