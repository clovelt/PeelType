// Editor tools (eval'd after editor-settings.js, same scope; the other layers are reached through state.ux).
// Paragraph tools (several at once, copy/paste a section, styles, list, duplicate, move, snapping),
// the peel order on the page, events as sentences and a timeline, a problems check, help mode,
// the dice, author notes, the phone preview, Export (file, link, backup, recover, record, thumbnail).
// The editor is a tool, not the art: nothing here ever draws inside a scene except while editing.
try {

const X = state.ux || {};
const esc = X.esc || (s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
const T = (s) => (state.uxT ? state.uxT(s) : s);
const I = (name, cls) => (state.uxIcon ? state.uxIcon(name, cls) : '');
const S = () => state.uxSettings || {};
const es = () => S().lang === 'es';
const editorIsOpen = () => document.body.classList.contains('editor-open');
const sceneKeyNow = () => (X.sceneKey ? X.sceneKey() : currentSceneKey());
const cfgNow = () => getMutableConfigFromEditor();
const blocksOf = (cfg) => getEditableBlocks(cfg) || [];
const clone = (v) => (v === undefined ? undefined : structuredClone(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const plain = (text) => String(text || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
const readJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const dateStamp = () => new Date().toISOString().slice(0, 10);
const sceneLabel = (k) => scenePresets?.[k]?.label || (k === 'custom' ? T('My scene') : k);

// ── Shared bits ──────────────────────────────────────────────────────────────
// a settings change on the same paragraphs: one named undo step, the piece restarts if asked
function commitLive(cfg, name, { restart = true, refresh = true } = {}) {
  X.nameNextStep?.(name);
  if (refresh) setEditorConfig(cfg);
  else editorJson.value = JSON.stringify(cfg, null, 2);
  applyLiveEditorState();
  if (restart === 'auto') triggerAutoReload();
  else if (restart) performSoftReload();
}
// paragraphs added, removed or moved: saved (one named undo step), then the page reloads
function commitReload(cfg, name, selectIdx) {
  X.nameNextStep?.(name);
  if (Number.isInteger(selectIdx)) { selectedBlockIdx = selectIdx; state.selectedBlockIdx = selectIdx; }
  saveConfigAndReload(cfg);
}
function download(name, data, type = 'application/json') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function copyText(text, what) {
  try { await navigator.clipboard.writeText(text); showToast(`${T(what)} ${T('copied')}`); return true; }
  catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    ta.remove();
    showToast(ok ? `${T(what)} ${T('copied')}` : T('Could not copy (the browser said no)'));
    return ok;
  }
}
function pickFile(accept = 'application/json,.json') {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = accept;
    input.addEventListener('change', () => resolve(input.files?.[0] || null), { once: true });
    input.click();
  });
}
// every editor section remembers its English title (the Spanish editor translates the text)
function uxStampTitles(root = document) {
  for (const s of root.querySelectorAll('.editor-section > summary:not([data-ux-title])')) {
    const t = [...s.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').replace(/\s+/g, ' ').trim();
    if (t) s.dataset.uxTitle = t;
  }
}
uxStampTitles();
const titleOf = (section) => section?.querySelector(':scope > summary')?.dataset.uxTitle || '';
const sectionByTitle = (t) => [...document.querySelectorAll('.editor-section')].find(d => titleOf(d) === t) || null;
function revealSection(t) {
  const d = sectionByTitle(t);
  if (!d) return null;
  d.open = true;
  X.revealElement?.(d.querySelector(':scope > summary'));
  return d;
}
function selectParagraph(i, { flash = true } = {}) {
  if (!editorIsOpen()) toggleEditor(true);
  X.selectBlock?.(i, { flash });
}
// a layer over the page (the soft restart empties the container, so it is put back when needed)
function pageLayer(cls) {
  const el = document.createElement('div');
  el.className = `ux-page-layer ${cls}`;
  el.setAttribute('aria-hidden', 'true');
  return () => { if (!el.isConnected || el.parentElement !== container) container.appendChild(el); return el; };
}

// ── Modals (one look for every window this file opens) ───────────────────────
const uxModals = new Map();
function uxModal(id, { title, icon, wide = false, onClose = null } = {}) {
  let m = uxModals.get(id);
  if (!m) {
    const wrap = document.createElement('div');
    wrap.className = 'ux-modal';
    wrap.hidden = true;
    wrap.dataset.modal = id;
    wrap.innerHTML = `<div class="ux-modal-box" role="dialog" aria-modal="true"><div class="ux-modal-head"><span class="ux-modal-ico"></span><p class="ux-modal-title"></p><button type="button" class="ux-modal-x" data-help="Close (Esc)">${I('x')}</button></div><div class="ux-modal-body"></div></div>`;
    document.body.appendChild(wrap);
    m = { wrap, box: wrap.firstElementChild, body: wrap.querySelector('.ux-modal-body'), onClose: null };
    m.close = () => { if (wrap.hidden) return; wrap.hidden = true; const f = m.onClose; m.onClose = null; f?.(); };
    wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) m.close(); });
    wrap.querySelector('.ux-modal-x').addEventListener('click', () => m.close());
    uxModals.set(id, m);
  }
  m.onClose = onClose;
  m.wrap.classList.toggle('wide', wide);
  m.wrap.querySelector('.ux-modal-title').textContent = T(title || '');
  m.wrap.querySelector('.ux-modal-ico').innerHTML = I(icon || 'info');
  m.wrap.hidden = false;
  return m;
}
const uxOpenModals = () => [...uxModals.values()].filter(m => !m.wrap.hidden);
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const open = uxOpenModals();
  if (!open.length) return;
  e.preventDefault(); e.stopPropagation();
  open.at(-1).close();
}, true);
// a one-line question (a name for a style…), in the editor's own look
function uxAsk(title, value = '', placeholder = '') {
  return new Promise((resolve) => {
    let done = false;
    const m = uxModal('ask', { title, icon: 'pencil', onClose: () => { if (!done) resolve(null); } });
    m.body.innerHTML = `<div class="ux-ask"><input type="text" class="ux-ask-in" autocomplete="off" spellcheck="false" placeholder="${esc(T(placeholder))}"><div class="ux-modal-actions"><button type="button" data-a="cancel">${esc(T('Cancel'))}</button><button type="button" class="primary" data-a="ok">${esc(T('OK'))}</button></div></div>`;
    const input = m.body.querySelector('input');
    input.value = value;
    const finish = (v) => { done = true; m.close(); resolve(v); };
    m.body.querySelector('[data-a=ok]').onclick = () => finish(input.value.trim() || null);
    m.body.querySelector('[data-a=cancel]').onclick = () => finish(null);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(input.value.trim() || null); } });
    requestAnimationFrame(() => { input.focus(); input.select(); });
  });
}
// a small menu at the pointer (right-click on a section title)
const uxCtx = document.createElement('div');
uxCtx.className = 'ux-ctx';
uxCtx.hidden = true;
uxCtx.setAttribute('role', 'menu');
document.body.appendChild(uxCtx);
const uxCtxSubs = []; // the menus opened out of an entry that has `items`, the nearest first
function uxCloseCtxSubs(from = 0) {
  while (uxCtxSubs.length > from) uxCtxSubs.pop().remove();
  for (const m of [uxCtx, ...uxCtxSubs].slice(from, from + 1)) m.querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded', 'false');
}
function uxCloseCtx() { uxCloseCtxSubs(); uxCtx.hidden = true; uxCtx.innerHTML = ''; }
function uxFillCtx(menu, items, level) {
  menu.innerHTML = items.map((it, k) => it === '-' ? '<div class="ux-ctx-sep"></div>'
    : it.head ? `<div class="ux-ctx-head">${esc(T(it.head))}</div>`
    : `<button type="button" role="menuitem" data-k="${k}"${it.disabled ? ' disabled' : ''}${it.items ? ' aria-haspopup="menu" aria-expanded="false"' : ''}${it.help ? ` data-help="${esc(T(it.help))}"` : ''}>${I(it.icon || 'dot')}<span>${esc(it.raw ? it.label : T(it.label))}</span>${it.items ? I('chevronRight', 'ux-ctx-more') : it.keys ? `<kbd>${esc(it.keys)}</kbd>` : ''}</button>`).join('');
  const openSub = (b, it) => {
    if (b.getAttribute('aria-expanded') === 'true') return;
    uxCloseCtxSubs(level);
    const sub = document.createElement('div');
    sub.className = 'ux-ctx ux-ctx-sub';
    sub.setAttribute('role', 'menu');
    document.body.appendChild(sub);
    uxCtxSubs.push(sub);
    b.setAttribute('aria-expanded', 'true');
    uxFillCtx(sub, it.items, level + 1);
    const at = b.getBoundingClientRect(), r = sub.getBoundingClientRect(), right = at.right + 2;
    sub.style.left = `${Math.max(6, right + r.width <= innerWidth - 6 ? right : at.left - r.width - 2 >= 6 ? at.left - r.width - 2 : innerWidth - r.width - 6)}px`;
    sub.style.top = `${Math.max(6, Math.min(at.top - 5, innerHeight - r.height - 6))}px`;
  };
  let wait = 0; // a moment before another entry takes over, so the pointer can cross to the open menu
  menu.onpointerover = (e) => {
    clearTimeout(wait);
    const b = e.pointerType !== 'touch' && e.target.closest('button[data-k]');
    if (!b || b.disabled) return;
    const it = items[Number(b.dataset.k)];
    if (it.items || uxCtxSubs.length > level) wait = setTimeout(() => { if (b.isConnected && !uxCtx.hidden) { if (it.items) openSub(b, it); else uxCloseCtxSubs(level); } }, uxCtxSubs.length > level ? 180 : 60);
  };
  menu.onpointerleave = () => clearTimeout(wait);
  menu.onclick = (e) => {
    const b = e.target.closest('button[data-k]');
    if (!b) return;
    const it = items[Number(b.dataset.k)];
    if (it?.items) { clearTimeout(wait); openSub(b, it); return; }
    uxCloseCtx();
    it?.run?.();
  };
}
function uxOpenCtx(x, y, items) {
  uxCloseCtxSubs();
  uxFillCtx(uxCtx, items, 0);
  uxCtx.hidden = false;
  const r = uxCtx.getBoundingClientRect();
  uxCtx.style.left = `${Math.max(6, Math.min(x, innerWidth - r.width - 6))}px`;
  uxCtx.style.top = `${Math.max(6, Math.min(y, innerHeight - r.height - 6))}px`;
}
document.addEventListener('pointerdown', (e) => { if (!uxCtx.hidden && ![uxCtx, ...uxCtxSubs].some(m => m.contains(e.target))) uxCloseCtx(); }, true);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !uxCtx.hidden) { e.preventDefault(); e.stopPropagation(); uxCloseCtx(); } }, true);
window.addEventListener('blur', uxCloseCtx);
const keyOf = (id) => { const s = X.shortcuts?.find(x => x.id === id); return s && X.keysOf?.(s) ? X.keyLabel?.(X.keysOf(s)) : ''; };

// ── Several paragraphs at once (Shift-click) ─────────────────────────────────
const uxMulti = new Set();
const uxMultiLayer = pageLayer('ux-multi-layer');
const uxMultiBar = document.createElement('div');
uxMultiBar.className = 'ux-multi-bar';
uxMultiBar.hidden = true;
blockSelect.closest('.editor-row')?.after(uxMultiBar);
function uxDrawMulti() {
  const layer = uxMultiLayer();
  if (!uxMulti.size || !editorIsOpen()) { if (layer.childElementCount) layer.innerHTML = ''; return; }
  let html = '';
  for (const i of uxMulti) {
    const b = getRenderedBlockBounds(i);
    if (!b || !(b.width > 0) || !Number.isFinite(b.left)) continue;
    html += `<div class="ux-multi-box${i === selectedBlockIdx ? ' primary' : ''}" style="left:${b.left - 6}px;top:${b.top - 6}px;width:${b.width + 12}px;height:${b.height + 12}px"><span>${i + 1}</span></div>`;
  }
  layer.innerHTML = html;
}
function uxMultiChanged() {
  if (uxMulti.size < 2) uxMulti.clear();
  uxMultiBar.hidden = !uxMulti.size;
  if (uxMulti.size) {
    const list = [...uxMulti].sort((a, b) => a - b).map(i => i + 1).join(', ');
    uxMultiBar.innerHTML = `${I('layers')}<span>${esc(T('Editing'))} <b>${uxMulti.size}</b> ${esc(T('paragraphs together'))} <small>(¶ ${list})</small></span><button type="button" data-help="${esc(T('Edit only the selected paragraph again (Esc)'))}">${I('x')}</button>`;
    uxMultiBar.querySelector('button').onclick = () => state.uxClearMulti();
  }
  uxDrawMulti();
}
setInterval(() => { if (uxMulti.size) uxDrawMulti(); }, 250);
state.uxMultiToggle = (idx) => {
  if (S().multiSelect === false) { X.selectBlock?.(idx); return; }
  if (!uxMulti.size) uxMulti.add(selectedBlockIdx);
  if (uxMulti.has(idx)) {
    uxMulti.delete(idx);
    if (idx === selectedBlockIdx && uxMulti.size) X.selectBlock?.([...uxMulti][0], { flash: false });
  } else {
    uxMulti.add(idx);
    X.selectBlock?.(idx);
  }
  uxMultiChanged();
};
state.uxClearMulti = () => { if (!uxMulti.size) return; uxMulti.clear(); uxMultiChanged(); };
state.uxHasMulti = () => uxMulti.size > 0;
state.uxSelectAllParagraphs = () => {
  const n = blocksOf(cfgNow()).length;
  if (n < 2) return;
  for (let i = 0; i < n; i++) uxMulti.add(i);
  uxMultiChanged();
  showToast(`${n} ${T('paragraphs selected: changes apply to all')}`);
};
// a change to the selected paragraph is copied to the others (text, id, note and position stay their own)
const UX_MULTI_SKIP = new Set(['text', 'textEn', 'id', 'note', 'transform']);
let uxMultiPre = null, uxMultiTimer = 0, uxMultiApplying = false;
function uxMergeChange(pre, cur, other) {
  if (isObj(pre) && isObj(cur) && isObj(other)) {
    const out = { ...other };
    for (const k of new Set([...Object.keys(pre), ...Object.keys(cur)])) {
      if (same(pre[k], cur[k])) continue;
      if (cur[k] === undefined) delete out[k];
      else out[k] = uxMergeChange(pre[k], cur[k], other[k]);
    }
    return out;
  }
  return clone(cur);
}
function uxPropagateMulti() {
  const pre = uxMultiPre;
  uxMultiPre = null;
  if (!pre || uxMulti.size < 2) return;
  const cfg = cfgNow();
  const blocks = blocksOf(cfg);
  const cur = blocks[selectedBlockIdx];
  if (!cur) return;
  let changed = 0;
  for (const k of new Set([...Object.keys(pre), ...Object.keys(cur)])) {
    if (UX_MULTI_SKIP.has(k) || same(pre[k], cur[k])) continue;
    for (const i of uxMulti) {
      if (i === selectedBlockIdx || !blocks[i]) continue;
      if (cur[k] === undefined) delete blocks[i][k];
      else blocks[i][k] = uxMergeChange(pre[k], cur[k], blocks[i][k]);
      changed++;
    }
  }
  for (const tk of ['scale', 'width', 'height']) {
    if (same(pre.transform?.[tk], cur.transform?.[tk])) continue;
    for (const i of uxMulti) if (i !== selectedBlockIdx && blocks[i]) { blocks[i].transform = { ...(blocks[i].transform || {}), [tk]: cur.transform?.[tk] }; changed++; }
  }
  if (!changed) return;
  uxMultiApplying = true;
  try { commitLive(cfg, `${T('Same change on')} ${uxMulti.size} ${T('paragraphs')}`, { restart: 'auto', refresh: false }); }
  finally { uxMultiApplying = false; }
}
function uxOnMultiEdit(e) {
  if (uxMulti.size < 2 || uxMultiApplying) return;
  const t = e.target;
  if (!t?.matches?.('input, select, textarea') || t.closest('#blockSelect, #blockText, .ux-search, #uxPreviewSection, #uxStepsSection, .ux-multi-bar, .ux-note-row')) return;
  if (!uxMultiPre) uxMultiPre = clone(blocksOf(cfgNow())[selectedBlockIdx]);
  clearTimeout(uxMultiTimer);
  uxMultiTimer = setTimeout(uxPropagateMulti, 700);
}
editorPanel.addEventListener('input', uxOnMultiEdit, true);
editorPanel.addEventListener('change', uxOnMultiEdit, true);
// picking another paragraph from the list ends the group
blockSelect.addEventListener('change', () => { if (!uxMulti.has(Number(blockSelect.value))) state.uxClearMulti(); });

// ── Copy / paste a section's settings, paragraph styles ──────────────────────
const UX_SECTION_KEYS = {
  'Peel': ['peel', 'peelPoints', 'breakPoints', 'letterMotion', 'drain'],
  'Dynamics': ['hint', 'eraseCompleted', 'hidden', 'groupNext', 'groupOpacity', 'groupGhostLayers', 'groupPeelReveal', 'timedButton'],
  'Color': ['style'],
  'Illustration': ['attachment'],
  'Modifiers': ['clipShape', 'drawPath', 'ringPath', 'chat', 'script'],
  'Events & effects': ['triggers'],
  'Properties & Actions': ['transform.scale', 'transform.width', 'transform.height']
};
const UX_ALL_KEYS = Object.values(UX_SECTION_KEYS).flat();
const UX_STYLE_KEYS = ['style', 'peel', 'letterMotion', 'drain', 'clipShape', 'transform.scale', 'transform.width'];
function uxTakeKeys(block, keys) {
  const out = {};
  for (const k of keys) {
    const [a, b] = k.split('.');
    if (b) { if (block.transform?.[b] !== undefined) out[k] = clone(block.transform[b]); }
    else if (block[a] !== undefined) out[a] = clone(block[a]);
  }
  return out;
}
function uxPutKeys(block, keys, data) {
  for (const k of keys) {
    const [a, b] = k.split('.');
    if (b) {
      if (data[k] === undefined) { if (block.transform) delete block.transform[b]; }
      else block.transform = { ...(block.transform || { x: 0, y: 0, scale: 1 }), [b]: clone(data[k]) };
    } else if (data[a] === undefined) delete block[a];
    else block[a] = clone(data[a]);
  }
}
const uxTargets = () => (uxMulti.size ? [...uxMulti] : [selectedBlockIdx]);
const UX_CLIP_KEY = 'tirita.clipboardParagraph';
function uxCopySection(title) {
  const keys = title ? UX_SECTION_KEYS[title] : UX_ALL_KEYS;
  const block = blocksOf(cfgNow())[selectedBlockIdx];
  if (!keys || !block) return;
  writeJSON(UX_CLIP_KEY, { section: title || '', keys, data: uxTakeKeys(block, keys), from: plain(block.text).slice(0, 40) });
  showToast(title ? `${T('Copied the')} “${T(title)}” ${T('settings')}` : T('Copied every setting of this paragraph'));
}
function uxPasteSection(title) {
  const clip = readJSON(UX_CLIP_KEY, null);
  if (!clip?.keys) { showToast(T('Nothing copied yet: right-click a section title → Copy')); return; }
  if (title && clip.section && clip.section !== title) { showToast(`${T('The copied settings are for')} “${T(clip.section)}”`); return; }
  const keys = title ? UX_SECTION_KEYS[title] : clip.keys;
  const cfg = cfgNow();
  const blocks = blocksOf(cfg);
  const targets = uxTargets().filter(i => blocks[i]);
  for (const i of targets) uxPutKeys(blocks[i], keys, clip.data || {});
  commitLive(cfg, `${T('Paste')} ${clip.section ? `“${T(clip.section)}”` : T('all settings')}${targets.length > 1 ? ` → ${targets.length} ${T('paragraphs')}` : ''}`);
}
state.uxCopyParagraphSettings = () => uxCopySection('');
state.uxPasteParagraphSettings = () => uxPasteSection('');
const UX_STYLES_KEY = 'tirita.paragraphStyles';
const uxStyles = () => readJSON(UX_STYLES_KEY, []);
async function uxSaveStyle() {
  const block = blocksOf(cfgNow())[selectedBlockIdx];
  if (!block) return;
  const name = await uxAsk('Save this paragraph’s look as a style', '', 'Name, e.g. “whisper”');
  if (!name) return;
  const list = uxStyles().filter(s => s.name !== name);
  list.push({ name, data: uxTakeKeys(block, UX_STYLE_KEYS), t: Date.now() });
  writeJSON(UX_STYLES_KEY, list);
  showToast(`${T('Style saved')}: ${name}`);
  if (!uxModals.get('list')?.wrap.hidden) uxRenderList();
}
function uxApplyStyle(name) {
  const st = uxStyles().find(s => s.name === name);
  if (!st) return;
  const cfg = cfgNow();
  const blocks = blocksOf(cfg);
  const targets = uxTargets().filter(i => blocks[i]);
  for (const i of targets) uxPutKeys(blocks[i], UX_STYLE_KEYS, st.data || {});
  commitLive(cfg, `${T('Style')}: ${name}${targets.length > 1 ? ` → ${targets.length} ${T('paragraphs')}` : ''}`);
}
function uxDeleteStyle(name) { writeJSON(UX_STYLES_KEY, uxStyles().filter(s => s.name !== name)); }

// right-click a section title: copy, paste, dice, styles
editorPanel.addEventListener('contextmenu', (e) => {
  const summary = e.target.closest('.editor-section > summary');
  if (!summary) return;
  const title = summary.dataset.uxTitle;
  if (!UX_SECTION_KEYS[title] || !blockRanges.length) return;
  e.preventDefault();
  const clip = readJSON(UX_CLIP_KEY, null);
  const canPaste = Boolean(clip?.keys && (clip.section === title || !clip.section));
  const many = uxMulti.size > 1 ? ` (${uxMulti.size} ${T('paragraphs')})` : '';
  const items = [
    { head: T(title) },
    { icon: 'copy', label: `${T('Copy')} “${T(title)}” ${T('settings')}`, raw: true, run: () => uxCopySection(title) },
    { icon: 'clipboard', label: `${T('Paste')} “${T(title)}” ${T('settings')}${many}`, raw: true, disabled: !canPaste, help: clip?.from ? `${T('From')}: “${clip.from}”` : '', run: () => uxPasteSection(title) },
    { icon: 'dice', label: `${T('Surprise me')}${many}`, raw: true, disabled: !uxDiceable(summary.parentElement), run: () => uxDice(summary.parentElement) },
    '-',
    { icon: 'copy', label: 'Copy every setting of this paragraph', keys: keyOf('copySettings'), run: () => uxCopySection('') },
    { icon: 'clipboard', label: 'Paste every setting', keys: keyOf('pasteSettings'), disabled: !clip?.keys, run: () => uxPasteSection('') },
    '-',
    { icon: 'brush', label: 'Save this look as a style…', run: uxSaveStyle },
    ...uxStyles().map(s => ({ icon: 'brush', label: `${T('Apply style')}: ${s.name}${many}`, raw: true, run: () => uxApplyStyle(s.name) }))
  ];
  uxOpenCtx(e.clientX, e.clientY, items);
});

// ── Surprise me (the dice): new random values in one section, one undo step ──
const UX_LOCKS_KEY = 'tirita.uxDiceLocks';
const uxLocks = new Set(readJSON(UX_LOCKS_KEY, []));
const UX_DICE_SKIP_SECTIONS = new Set(['Events & effects', 'Page', 'Options', 'History snapshots', 'Procedural generation & bulk import', 'Properties & Actions']);
const UX_DICE_SKIP_SELECT = /src|attach(Type)?Select|preset|blockSelect|sceneSelect|timedBtnAction|cablePull|locale|lang/i;
function uxDiceFields(section) {
  const body = section.querySelector(':scope > .editor-section-body') || section;
  return [...body.querySelectorAll('input, select')].filter(el => {
    if (el.disabled || el.readOnly || el.closest('[hidden], .ux-note-row, .editor-actions')) return false;
    if (el.id && uxLocks.has(el.id)) return false;
    if (el.tagName === 'SELECT') return !el.multiple && el.options.length > 1 && !UX_DICE_SKIP_SELECT.test(el.id || el.className);
    if (el.type === 'color') return true;
    return el.type === 'range' || el.dataset.numberInput === 'true' || el.type === 'number';
  });
}
function uxDiceable(section) {
  if (!section || UX_DICE_SKIP_SECTIONS.has(titleOf(section)) || section.closest('#editorUtilityPanel')) return false;
  return uxDiceFields(section).length > 0;
}
const rnd = (a, b) => a + Math.random() * (b - a);
function uxRandomValue(el) {
  if (el.tagName === 'SELECT') {
    const opts = [...el.options].filter(o => !o.disabled && o.value !== el.value);
    return opts.length ? opts[Math.floor(Math.random() * opts.length)].value : el.value;
  }
  if (el.type === 'color') {
    const h = Math.round(rnd(0, 360)), s = rnd(25, 70) / 100, l = rnd(22, 50) / 100;
    const f = (n) => { const k = (n + h / 30) % 12; const c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); };
    return `#${f(0)}${f(8)}${f(4)}`;
  }
  const min = Number(el.getAttribute('min')), max = Number(el.getAttribute('max'));
  const stepAttr = el.getAttribute('step');
  const step = stepAttr && stepAttr !== 'any' && Number(stepAttr) > 0 ? Number(stepAttr) : (Number.isFinite(min) && Number.isFinite(max) && max - min <= 2 ? 0.01 : 1);
  const cur = Number(el.value);
  let v;
  if (Number.isFinite(cur) && cur !== 0) v = cur * rnd(0.45, 1.8);
  else if (Number.isFinite(min) && Number.isFinite(max)) v = rnd(min, min + (max - min) * 0.35);
  else v = rnd(0, 10);
  if (Number.isFinite(min)) v = Math.max(min, v);
  if (Number.isFinite(max)) v = Math.min(max, v);
  v = Math.round(v / step) * step;
  const decimals = (String(step).split('.')[1] || '').length;
  return String(Number(v.toFixed(decimals)));
}
function uxDice(sections, name) {
  const list = (Array.isArray(sections) ? sections : [sections]).filter(uxDiceable);
  if (!list.length) { showToast(T('Nothing here to shuffle')); return; }
  let n = 0;
  for (const sec of list) {
    sec.open = true;
    for (const el of uxDiceFields(sec)) {
      const v = uxRandomValue(el);
      if (v === el.value) continue;
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      n++;
    }
  }
  if (!n) return;
  X.nameNextStep?.(name || `${T('Surprise me')}: ${list.map(s => T(titleOf(s))).join(', ')}`);
  applyLiveEditorState();
  clearTimeout(uxDiceTimer);
  uxDiceTimer = setTimeout(() => performSoftReload(), 80);
  showToast(`${T('Shuffled')} ${n} ${T('values · undo with')} ${X.keyLabel?.('mod+z') || 'Ctrl+Z'}`);
}
let uxDiceTimer = 0;
function uxAddDiceButtons() {
  for (const sec of editorPanel.querySelectorAll('.editor-section')) {
    const sum = sec.querySelector(':scope > summary');
    if (!sum || sum.querySelector('.ux-dice') || UX_DICE_SKIP_SECTIONS.has(sum.dataset.uxTitle) || !(sum.dataset.uxTitle in UX_SECTION_KEYS)) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ux-dice';
    b.dataset.help = 'Surprise me: new random values for this section (fields you Alt-click stay as they are). One step to undo.';
    b.innerHTML = I('dice');
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); uxDice(sec); });
    sum.appendChild(b);
  }
}
uxAddDiceButtons();
// Alt-click a label: the dice leave that field alone
editorPanel.addEventListener('click', (e) => {
  if (!e.altKey) return;
  const label = e.target.closest('.editor-row > label, .editor-row label');
  if (!label) return;
  const row = label.closest('.editor-row');
  const field = row?.querySelector('input[id], select[id]');
  if (!field) return;
  e.preventDefault();
  if (uxLocks.has(field.id)) uxLocks.delete(field.id); else uxLocks.add(field.id);
  writeJSON(UX_LOCKS_KEY, [...uxLocks]);
  uxMarkLocks();
  showToast(uxLocks.has(field.id) ? T('Locked: the dice leave this one alone') : T('Unlocked'));
}, true);
function uxMarkLocks() {
  for (const row of editorPanel.querySelectorAll('.editor-row.ux-locked')) row.classList.remove('ux-locked');
  for (const id of uxLocks) document.getElementById(id)?.closest('.editor-row')?.classList.add('ux-locked');
}
uxMarkLocks();
state.uxSurprise = () => {
  const open = [...editorPanel.querySelectorAll('.editor-section[open]')].filter(s => !s.closest('.editor-tab-hidden') && s.offsetParent !== null && s.querySelector(':scope > summary .ux-dice'));
  uxDice(open, T('Surprise me'));
};

// ── Paragraph list: drag to reorder, see what each one has ───────────────────
function uxFeatureIcons(b) {
  const f = [];
  if (b.attachment) f.push(['image', 'Illustration']);
  if (b.chat?.enabled || (b.chat && b.chat.enabled !== false && Object.keys(b.chat).length)) f.push(['chat', 'Chat bubble']);
  if (b.script) f.push(['curve', 'Unknown script']);
  if (b.triggers?.length) f.push(['zap', `${b.triggers.length} ${T(b.triggers.length === 1 ? 'event' : 'events')}`]);
  if (b.hidden) f.push(['eyeOff', 'Hidden at the start']);
  if (b.timedButton?.enabled) f.push(['clock', 'Timed button']);
  if (b.drawPath || b.ringPath?.enabled) f.push(['shapes', 'Text on a path']);
  if (b.clipShape) f.push(['target', 'Shape']);
  if (b.groupNext) f.push(['layers', 'Grouped with the next']);
  if (b.peelPoints?.length > 1) f.push(['scissors', `${b.peelPoints.length} ${T('parts')}`]);
  if (b.note) f.push(['note', `${T('Note')}: ${b.note}`]);
  return f;
}
function uxRenderList() {
  const m = uxModals.get('list');
  if (!m || m.wrap.hidden) return;
  const blocks = blocksOf(cfgNow());
  const rows = blocks.map((b, i) => {
    const mode = b.peel?.mode || pieceConfig.peel?.mode || 'zigzag';
    const feats = uxFeatureIcons(b).map(([ic, h]) => `<span class="ux-feat" data-help="${esc(T(h))}">${I(ic)}</span>`).join('');
    return `<div class="ux-plist-row${i === selectedBlockIdx ? ' active' : ''}${uxMulti.has(i) ? ' multi' : ''}" draggable="true" data-i="${i}">
      <span class="ux-plist-grip" data-help="${esc(T('Drag to move this paragraph'))}">${I('move')}</span>
      <span class="ux-plist-n">${i + 1}</span>
      <span class="ux-plist-mode" data-help="${esc(T('Peel mode'))}: ${esc(mode)}">${X.peelModeIcon ? X.peelModeIcon(mode, 0.7) : ''}</span>
      <span class="ux-plist-text">${esc(plain(b.text).slice(0, 90) || T('(no text)'))}</span>
      <span class="ux-plist-feats">${feats}</span>
      <span class="ux-plist-acts"><button type="button" data-a="dup" data-help="${esc(T('Duplicate'))}">${I('copy')}</button><button type="button" data-a="del" data-help="${esc(T('Delete (undoable)'))}">${I('trash')}</button></span>
    </div>`;
  }).join('');
  const styles = uxStyles();
  m.body.innerHTML = `<p class="ux-modal-note">${esc(T('Click to select, Shift-click to add to the selection, drag to reorder. Every change is one undo step.'))}</p>
    <div class="ux-plist">${rows || `<p class="ux-set-empty">${esc(T('This scene has no text paragraphs.'))}</p>`}</div>
    <div class="ux-styles"><p class="ux-modal-sub">${I('brush')}${esc(T('Paragraph styles'))}</p>
      <div class="ux-style-chips">${styles.map(s => `<span class="ux-style-chip"><button type="button" data-style="${esc(s.name)}" data-help="${esc(T('Apply this style to the selected paragraph(s)'))}">${esc(s.name)}</button><button type="button" class="x" data-style-del="${esc(s.name)}" data-help="${esc(T('Forget this style'))}">${I('x')}</button></span>`).join('')}
      <button type="button" class="ux-style-add" data-help="${esc(T('Save the selected paragraph’s look (colour, font, peel, motion, size) as a style'))}">${I('plus')}${esc(T('Save current as style'))}</button></div></div>`;
}
state.uxOpenParagraphList = () => {
  const m = uxModal('list', { title: 'Paragraphs', icon: 'list', wide: true });
  if (!m.bound) {
    m.bound = true;
    let dragFrom = -1;
    m.body.addEventListener('click', (e) => {
      const st = e.target.closest('[data-style]');
      if (st) { uxApplyStyle(st.dataset.style); return; }
      const sd = e.target.closest('[data-style-del]');
      if (sd) { uxDeleteStyle(sd.dataset.styleDel); uxRenderList(); return; }
      if (e.target.closest('.ux-style-add')) { uxSaveStyle(); return; }
      const row = e.target.closest('.ux-plist-row');
      if (!row) return;
      const i = Number(row.dataset.i);
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'dup') { X.selectBlock?.(i, { flash: false }); state.uxDuplicateParagraph(); return; }
      if (a === 'del') { X.selectBlock?.(i, { flash: false }); blockRemove.click(); return; }
      if (e.shiftKey) state.uxMultiToggle(i); else { state.uxClearMulti(); selectParagraph(i); }
      uxRenderList();
    });
    m.body.addEventListener('dragstart', (e) => {
      const row = e.target.closest('.ux-plist-row');
      if (!row) return;
      dragFrom = Number(row.dataset.i);
      row.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(dragFrom));
    });
    m.body.addEventListener('dragover', (e) => {
      const row = e.target.closest('.ux-plist-row');
      if (!row || dragFrom < 0) return;
      e.preventDefault();
      const r = row.getBoundingClientRect();
      m.body.querySelectorAll('.drop-before, .drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after'));
      row.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
    });
    m.body.addEventListener('dragend', () => { dragFrom = -1; m.body.querySelectorAll('.dragging, .drop-before, .drop-after').forEach(x => x.classList.remove('dragging', 'drop-before', 'drop-after')); });
    m.body.addEventListener('drop', (e) => {
      const row = e.target.closest('.ux-plist-row');
      if (!row || dragFrom < 0) return;
      e.preventDefault();
      const r = row.getBoundingClientRect();
      let to = Number(row.dataset.i) + (e.clientY < r.top + r.height / 2 ? 0 : 1);
      const from = dragFrom;
      dragFrom = -1;
      if (to > from) to--;
      if (to === from) { uxRenderList(); return; }
      uxMoveBlock(from, to);
    });
  }
  uxRenderList();
};
function uxMoveBlock(from, to) {
  const cfg = buildConfigFromVisualControls();
  const blocks = blocksOf(cfg);
  if (!blocks[from] || to < 0 || to >= blocks.length) return;
  const [b] = blocks.splice(from, 1);
  blocks.splice(to, 0, b);
  commitReload(cfg, `${T('Move paragraph')} ${from + 1} → ${to + 1}`, to);
}
state.uxMoveParagraph = (d) => uxMoveBlock(selectedBlockIdx, selectedBlockIdx + d);
state.uxDuplicateParagraph = () => {
  const cfg = buildConfigFromVisualControls();
  const blocks = blocksOf(cfg);
  const b = blocks[selectedBlockIdx];
  if (!b) return;
  const copy = clone(b);
  if (copy.id) {
    const ids = new Set(blocks.map(x => x.id));
    let n = 2, id = `${b.id}-copy`;
    while (ids.has(id)) id = `${b.id}-copy${n++}`;
    copy.id = id;
  }
  if (copy.transform) copy.transform.y = Number(copy.transform.y || 0) + 24;
  blocks.splice(selectedBlockIdx + 1, 0, copy);
  commitReload(cfg, `${T('Duplicate paragraph')} ${selectedBlockIdx + 1}`, selectedBlockIdx + 1);
};
// a list button next to the paragraph picker
{
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ux-mini-btn';
  b.dataset.help = 'All paragraphs: reorder by dragging, see what each one has, paragraph styles';
  b.innerHTML = I('list');
  b.addEventListener('click', () => state.uxOpenParagraphList());
  blockSelect.after(b);
}

// ── Move with snapping guides ────────────────────────────────────────────────
const uxGuideLayer = pageLayer('ux-guide-layer');
{
  const baseTransformDrag = startTransformDrag;
  startTransformDrag = function (e, mode) {
    if (mode !== 'move' || S().snap === false || isCanvasAuthoringToolActive()) return baseTransformDrag(e, mode);
    const sel = selectedBlockIdx;
    const b0 = getRenderedBlockBounds(sel);
    if (!b0 || !(b0.width > 0) || !Number.isFinite(b0.left)) return baseTransformDrag(e, mode);
    e.preventDefault();
    const others = [];
    for (let i = 0; i < blockRanges.length; i++) {
      if (i === sel) continue;
      const b = getRenderedBlockBounds(i);
      if (b && b.width > 0 && Number.isFinite(b.left) && Number.isFinite(b.top)) others.push(b);
    }
    const cw = container.clientWidth;
    const xs = [cw / 2, ...others.flatMap(b => [b.left, b.left + b.width / 2, b.left + b.width])];
    const ys = others.flatMap(b => [b.top, b.top + b.height / 2, b.top + b.height]);
    const TH = 6;
    const sx = e.clientX, sy = e.clientY;
    let ax = 0, ay = 0;
    const snap = (cands, targets) => {
      let best = null;
      for (const c of cands) for (const t of targets) { const d = t - c; if (Math.abs(d) <= TH && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t }; }
      return best;
    };
    const layer = uxGuideLayer();
    const onMove = (ev) => {
      let wx = ev.clientX - sx, wy = ev.clientY - sy;
      let gx = null, gy = null;
      if (!ev.altKey) {
        const bx = snap([b0.left + wx, b0.left + b0.width / 2 + wx, b0.left + b0.width + wx], xs);
        if (bx) { wx += bx.d; gx = bx.t; }
        const by = snap([b0.top + wy, b0.top + b0.height / 2 + wy, b0.top + b0.height + wy], ys);
        if (by) { wy += by.d; gy = by.t; }
      }
      const dx = wx - ax, dy = wy - ay;
      if (dx || dy) {
        moveSelectedBlockLive(dx, dy);
        const block = textBlocks[sel];
        if (block?.transform) {
          block.transform.x = Number(block.transform.x || 0) + dx;
          block.transform.y = Number(block.transform.y || 0) + dy;
          syncTransformControls(block.transform);
        }
        ax = wx; ay = wy;
      }
      layer.innerHTML = (gx !== null ? `<div class="ux-guide v" style="left:${gx}px"></div>` : '') + (gy !== null ? `<div class="ux-guide h" style="top:${gy}px"></div>` : '');
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      layer.innerHTML = '';
      if (!ax && !ay) return;
      const nextConfig = buildConfigFromVisualControls();
      const block = getEditableBlocks(nextConfig)[sel];
      if (block) block.transform = normalizeBlockTransform(textBlocks[sel]?.transform || block.transform);
      const nextStr = JSON.stringify(nextConfig);
      X.nameNextStep?.(`${T('Move paragraph')} ${sel + 1}`);
      maybePushUndo(nextStr);
      persistPieceConfig(nextStr);
      setEditorConfig(nextConfig);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };
}

// ── Peel order on the page; hovering a peel mode draws its path ──────────────
const uxOrderLayer = pageLayer('ux-order-layer');
let uxOrderPreview = null; // a peel mode being hovered
function uxSegmentsInPeelOrder(blockIdx) {
  // the runtime's own order: each part peels from its end backward
  return (segmentRanges[blockIdx] || []).map(seg => { const out = []; for (let i = seg.end; i >= seg.start; i--) out.push(i); return out; });
}
function uxModeOrder(blockIdx, mode) {
  const L = positions?.[blockIdx];
  const block = textBlocks[blockIdx];
  if (!L?.lineIndices || !block) return [];
  let order;
  try { order = buildSegmentOrder(L.lineIndices.map(l => l.slice()), 'right', mode, block.graphemes, L.positions); } catch { return []; }
  return [order.slice().reverse().map(ri => X.letterOfReading?.(blockIdx, ri) ?? -1).filter(i => i >= 0)];
}
function uxDrawOrder() {
  const layer = uxOrderLayer();
  const show = editorIsOpen() && (uxOrderPreview || S().peelOrder) && blockRanges[selectedBlockIdx];
  if (!show) { if (layer.childElementCount) layer.innerHTML = ''; return; }
  const parts = uxOrderPreview ? uxModeOrder(selectedBlockIdx, uxOrderPreview) : uxSegmentsInPeelOrder(selectedBlockIdx);
  let svg = '';
  let n = 0;
  const total = parts.reduce((s, p) => s + p.length, 0);
  const every = total > 160 ? 10 : total > 60 ? 5 : 1;
  parts.forEach((part, pi) => {
    const pts = [];
    for (const li of part) {
      if (letters[li]?.deleted) continue;
      const b = X.letterBox?.(li);
      if (b) pts.push([b.x, b.y, li]);
    }
    if (!pts.length) return;
    svg += `<polyline points="${pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}"/>`;
    svg += `<circle class="start" cx="${pts[0][0]}" cy="${pts[0][1]}" r="4"/>`;
    if (parts.length > 1) svg += `<text class="part" x="${pts[0][0] + 6}" y="${pts[0][1] - 8}">${pi + 1}</text>`;
    if (!uxOrderPreview) pts.forEach((p, k) => { if (k % every === 0) svg += `<text x="${p[0]}" y="${p[1] - 9}">${k + 1}</text>`; });
    n += pts.length;
  });
  const w = container.scrollWidth, h = container.scrollHeight;
  layer.innerHTML = n ? `<svg width="${w}" height="${h}" class="${uxOrderPreview ? 'preview' : ''}">${svg}</svg>` : '';
}
setInterval(() => { if (editorIsOpen() && (S().peelOrder || uxOrderPreview)) uxDrawOrder(); }, 400);
state.uxOnSetting?.((key) => { if (key === 'peelOrder') uxDrawOrder(); if (key === 'noteMarks') uxDrawNoteMarks(); if (key === 'healthBadge') uxScheduleHealth(); if (key === 'helpButton' || key === 'lang') uxSentencesAll(); });
document.addEventListener('pointerover', (e) => {
  const opt = e.target.closest?.('.peel-mode-option[data-value]');
  const mode = opt && S().peelPreviewHover !== false ? opt.dataset.value : null;
  if (mode === uxOrderPreview) return;
  uxOrderPreview = mode;
  uxDrawOrder();
});
document.addEventListener('click', (e) => { if (uxOrderPreview && e.target.closest?.('.peel-mode-option')) { uxOrderPreview = null; setTimeout(uxDrawOrder, 50); } }, true);

// ── Events as sentences ──────────────────────────────────────────────────────
const UX_EV = {
  en: {
    on: { blockAppear: 'When this paragraph appears', letterUnlock: 'Each time a letter comes loose', wordComplete: 'When the word “{w}” is peeled', peelPointComplete: 'When a part is fully peeled', blockComplete: 'When the paragraph is fully peeled', beforeLetterUnlock: 'Just before the last letter comes loose' },
    hold: ' (holds it {ms} ms)', once: '', every: ', every time', ifDone: ', if “{b}” is done', ifNotDone: ', if “{b}” is not done', ifFlag: ', if the flag “{f}” is set', ifNoFlag: ', if the flag “{f}” is not set',
    act: { particles: '{n} {p} particles', bgColor: 'the page turns {c}', textColor: 'the text turns {c}', sound: 'play the sound “{name}”', ambient: 'fade in the ambience “{name}”', physicsObject: 'drop a “{name}” object', revealBlock: 'show paragraph “{id}”', hideBlock: 'hide paragraph “{id}”', skipBlock: 'skip paragraph “{id}”', setFlag: 'set the flag “{name}”', setForceField: '{state} the force field “{id}”' },
    st: { enable: 'turn on', disable: 'turn off', toggle: 'switch' }, anyWord: 'any word', nothing: 'nothing yet'
  },
  es: {
    on: { blockAppear: 'Cuando aparece este párrafo', letterUnlock: 'Cada vez que se suelta una letra', wordComplete: 'Cuando se despega la palabra «{w}»', peelPointComplete: 'Cuando una parte queda despegada', blockComplete: 'Cuando el párrafo queda despegado', beforeLetterUnlock: 'Justo antes de que se suelte la última letra' },
    hold: ' (la retiene {ms} ms)', once: '', every: ', cada vez', ifDone: ', si «{b}» está hecho', ifNotDone: ', si «{b}» no está hecho', ifFlag: ', si la marca «{f}» está puesta', ifNoFlag: ', si la marca «{f}» no está puesta',
    act: { particles: '{n} partículas «{p}»', bgColor: 'la página se vuelve {c}', textColor: 'el texto se vuelve {c}', sound: 'suena «{name}»', ambient: 'entra el ambiente «{name}»', physicsObject: 'cae un objeto «{name}»', revealBlock: 'aparece el párrafo «{id}»', hideBlock: 'se oculta el párrafo «{id}»', skipBlock: 'se salta el párrafo «{id}»', setFlag: 'se pone la marca «{name}»', setForceField: 'el campo de fuerza «{id}»: {state}' },
    st: { enable: 'encender', disable: 'apagar', toggle: 'alternar' }, anyWord: 'cualquier palabra', nothing: 'nada todavía'
  }
};
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
function uxTriggerSentence(trigger, { html = true } = {}) {
  const L = UX_EV[es() ? 'es' : 'en'];
  const t = trigger || {};
  const h = (v) => (html ? `<b>${esc(v)}</b>` : v);
  const sw = (c) => (html ? `<span class="ux-swatch" style="background:${esc(c)}"></span>${esc(c)}` : c);
  let s = fill(L.on[t.on] || L.on.blockAppear, { w: html ? esc(t.word || (t.words || []).join(', ') || L.anyWord) : (t.word || L.anyWord) });
  if (t.on === 'beforeLetterUnlock' && t.holdMs > 0) s += fill(L.hold, { ms: t.holdMs });
  if (t.once === false) s += L.every;
  const c = t.condition || t.conditions?.[0];
  if (c) {
    const b = c.completedBlock ?? c.blockId ?? c.block ?? c.blockIndex;
    if (b !== undefined && b !== '') s += fill(c.completed === false ? L.ifNotDone : L.ifDone, { b: html ? esc(b) : b });
    if (c.flag) s += fill(L.ifFlag, { f: html ? esc(c.flag) : c.flag });
    if (c.flagNot) s += fill(L.ifNoFlag, { f: html ? esc(c.flagNot) : c.flagNot });
  }
  const acts = (t.actions || []).map(a => {
    const tpl = L.act[a.type] || a.type;
    return fill(tpl, { n: h(a.count ?? 12), p: h(a.preset || 'spark'), c: sw(a.color || '#4a4a4a'), name: h(a.name || a.label || '?'), id: h(a.blockId || a.fieldId || a.id || a.name || '?'), state: h(L.st[a.state || a.mode] || L.st.toggle) });
  });
  return `${s} → ${acts.join(', ') || L.nothing}`;
}
function uxSentencesAll() {
  const items = eventTriggerList?.querySelectorAll(':scope > .event-trigger-item') || [];
  items.forEach((row, i) => {
    let p = row.querySelector(':scope > .ux-event-sentence');
    if (!p) { p = document.createElement('p'); p.className = 'ux-event-sentence'; row.prepend(p); }
    p.innerHTML = `${I('zap')}<span>${uxTriggerSentence(currentTriggers[i])}</span>`;
  });
}
{
  const baseRenderTriggers = renderEventTriggers;
  renderEventTriggers = function () { baseRenderTriggers(); try { uxSentencesAll(); } catch {} };
  const later = () => setTimeout(uxSentencesAll, 0);
  eventTriggerList?.addEventListener('input', later);
  eventTriggerList?.addEventListener('change', later);
  uxSentencesAll();
}

// ── Events timeline: every event of the scene, in the order the reader meets them ──
const UX_ON_ORDER = ['blockAppear', 'beforeLetterUnlock', 'letterUnlock', 'wordComplete', 'peelPointComplete', 'blockComplete'];
const UX_ON_ICON = { blockAppear: 'eye', beforeLetterUnlock: 'hand', letterUnlock: 'pointer', wordComplete: 'type', peelPointComplete: 'scissors', blockComplete: 'check' };
state.uxOpenTimeline = () => {
  const m = uxModal('timeline', { title: 'Events timeline', icon: 'timeline', wide: true });
  const cfg = cfgNow();
  const blocks = blocksOf(cfg);
  const setFlags = new Set(), needFlags = new Set();
  blocks.forEach(b => (b.triggers || []).forEach(t => {
    (t.actions || []).forEach(a => { if (a.type === 'setFlag' && a.name) setFlags.add(a.name); });
    const c = t.condition || t.conditions?.[0];
    if (c?.flag) needFlags.add(c.flag);
    if (c?.flagNot) needFlags.add(c.flagNot);
  }));
  let html = '', total = 0;
  blocks.forEach((b, i) => {
    const text = plain(b.text);
    const trig = (b.triggers || []).map((t, k) => ({ t, k })).sort((a, c) => {
      const d = UX_ON_ORDER.indexOf(a.t.on) - UX_ON_ORDER.indexOf(c.t.on);
      if (d || a.t.on !== 'wordComplete') return d;
      return text.toLowerCase().indexOf(String(a.t.word || '').toLowerCase()) - text.toLowerCase().indexOf(String(c.t.word || '').toLowerCase());
    });
    total += trig.length;
    html += `<div class="ux-tl-para${trig.length ? '' : ' empty'}"><button type="button" class="ux-tl-head" data-i="${i}"><span class="ux-tl-n">${i + 1}</span><span class="ux-tl-text">${esc(text.slice(0, 70) || T('(no text)'))}</span>${b.hidden ? `<span class="ux-tl-tag">${I('eyeOff')}${esc(T('hidden at first'))}</span>` : ''}${b.id ? `<span class="ux-tl-id">${esc(b.id)}</span>` : ''}</button>`;
    for (const { t, k } of trig) html += `<button type="button" class="ux-tl-ev" data-i="${i}" data-k="${k}">${I(UX_ON_ICON[t.on] || 'zap')}<span>${uxTriggerSentence(t)}</span></button>`;
    html += '</div>';
  });
  const orphan = [...needFlags].filter(f => !setFlags.has(f));
  m.body.innerHTML = `<p class="ux-modal-note">${esc(T('Paragraphs from top to bottom, each with its events in the order they can happen. Click one to edit it.'))} <b>${total}</b> ${esc(T(total === 1 ? 'event' : 'events'))}.</p>
    ${orphan.length ? `<p class="ux-warn">${I('alert')}${esc(T('Flags that are checked but never set'))}: ${orphan.map(f => `<b>${esc(f)}</b>`).join(', ')}</p>` : ''}
    <div class="ux-tl">${html || `<p class="ux-set-empty">${esc(T('This scene has no text paragraphs.'))}</p>`}</div>`;
  m.body.onclick = (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    const i = Number(b.dataset.i), k = b.dataset.k;
    m.close();
    selectParagraph(i);
    if (k === undefined) return;
    requestAnimationFrame(() => {
      revealSection('Events & effects');
      const item = eventTriggerList.querySelectorAll(':scope > .event-trigger-item')[Number(k)];
      if (item) { item.scrollIntoView({ block: 'center', behavior: 'smooth' }); item.classList.remove('ux-found'); void item.offsetWidth; item.classList.add('ux-found'); }
    });
  };
};

// ── Problems check ───────────────────────────────────────────────────────────
function uxFindProblems(cfg = cfgNow()) {
  const out = [];
  const blocks = blocksOf(cfg);
  const add = (level, text, block, section) => out.push({ level, text, block, section });
  const ids = new Map();
  blocks.forEach((b, i) => { if (b.id) ids.set(b.id, [...(ids.get(b.id) || []), i]); });
  const idOk = (v) => v === undefined || v === '' || ids.has(String(v).replace(/^!/, '')) || (Number.isInteger(Number(v)) && blocks[Number(v)]);
  const setFlags = new Set();
  const revealed = new Set();
  blocks.forEach(b => (b.triggers || []).forEach(t => (t.actions || []).forEach(a => {
    if (a.type === 'setFlag' && a.name) setFlags.add(a.name);
    if (a.type === 'revealBlock' && a.blockId !== undefined) revealed.add(String(a.blockId));
  })));
  // timed buttons can show paragraphs too
  blocks.forEach(b => { if (b.timedButton?.enabled && b.timedButton.blockId) revealed.add(String(b.timedButton.blockId)); });
  const fields = new Set((cfg.forceFields || []).map(f => f.id));
  const bg = String(cfg.style?.backgroundColor || '#f5f0e8').toLowerCase();
  blocks.forEach((b, i) => {
    const text = String(b.text || '');
    if (!plain(text) && !b.attachment) add('warn', 'This paragraph has no text.', i, null);
    for (const [id, list] of ids) if (list.length > 1 && list[0] === i && b.id === id) add('warn', `${T('Several paragraphs share the id')} “${id}” (¶ ${list.map(x => x + 1).join(', ')}).`, i, 'Properties & Actions');
    // BBCode left open
    const opens = {}, closes = {};
    for (const mm of text.matchAll(/\[(\/?)([a-zA-Z]+)(?:=[^\]]*)?\]/g)) { const tag = mm[2].toLowerCase(); (mm[1] ? closes : opens)[tag] = ((mm[1] ? closes : opens)[tag] || 0) + 1; }
    for (const tag of Object.keys(opens)) if ((closes[tag] || 0) < opens[tag]) add('warn', `${T('A')} [${tag}] ${T('is never closed with')} [/${tag}].`, i, null);
    const color = String(b.style?.color || cfg.style?.color || '').toLowerCase();
    if (color && color === bg) add('warn', 'The text is the same colour as the page: it can’t be seen.', i, 'Color');
    if (b.hidden && !(b.id && revealed.has(b.id)) && !revealed.has(String(i))) add('info', 'Hidden at the start, and no event ever shows it.', i, 'Dynamics');
    (b.triggers || []).forEach((t) => {
      if (t.on === 'wordComplete' && t.word && !plain(text).toLowerCase().includes(String(t.word).toLowerCase())) add('warn', `${T('An event waits for the word')} “${t.word}”, ${T('which is not in this paragraph.')}`, i, 'Events & effects');
      const c = t.condition || t.conditions?.[0];
      const cb = c?.completedBlock ?? c?.blockId ?? c?.block;
      if (cb !== undefined && !idOk(cb)) add('warn', `${T('An event checks paragraph')} “${cb}”, ${T('but no paragraph has that id.')}`, i, 'Events & effects');
      if (c?.flag && !setFlags.has(c.flag)) add('warn', `${T('An event needs the flag')} “${c.flag}”, ${T('but nothing sets it.')}`, i, 'Events & effects');
      (t.actions || []).forEach(a => {
        if (['revealBlock', 'hideBlock', 'skipBlock'].includes(a.type) && (a.blockId === undefined || a.blockId === '' || !idOk(a.blockId))) add('warn', `${T('An event points at paragraph')} “${a.blockId ?? ''}”, ${T('but no paragraph has that id.')}`, i, 'Events & effects');
        if (a.type === 'setForceField' && !fields.has(a.fieldId || a.id || a.name)) add('warn', `${T('An event switches the force field')} “${a.fieldId || a.id || a.name || ''}”, ${T('which doesn’t exist.')}`, i, 'Events & effects');
        if ((a.type === 'sound' || a.type === 'ambient') && !(a.name || a.label)) add('warn', 'A sound event has no sound name.', i, 'Events & effects');
      });
    });
    const a = b.attachment;
    if (a && typeof a === 'object' && 'src' in a && !a.src && !/rough|line|draw/i.test(String(a.type || ''))) add('warn', 'The illustration has no picture chosen.', i, 'Illustration');
    // peel parts that overlap or run backwards
    const pts = b.peelPoints || [];
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k];
      if (Number.isFinite(p.fromRatio) && Number.isFinite(p.toRatio) && p.toRatio < p.fromRatio) add('warn', `${T('Peel part')} ${k + 1} ${T('ends before it starts.')}`, i, 'Peel');
      const nx = pts[k + 1];
      if (nx && Number.isFinite(p.toRatio) && Number.isFinite(nx.fromRatio) && nx.fromRatio < p.toRatio - 1e-6) add('warn', `${T('Peel parts')} ${k + 1} ${T('and')} ${k + 2} ${T('overlap.')}`, i, 'Peel');
      const len = [...plain(text)].length;
      if (Number.isFinite(p.toGrapheme) && len && p.toGrapheme > len + 20) add('info', `${T('Peel part')} ${k + 1} ${T('runs past the end of the text.')}`, i, 'Peel');
    }
  });
  const starters = Number(cfg.peel?.initialUnlockCount ?? 3);
  if (blocks.length && starters === 0 && !blocks.some(b => b.peel?.popGrid || Number(b.peel?.initialUnlockCount) > 0 || (b.peelPoints || []).some(p => Number(p.starterCount) > 0))) add('info', 'No letter starts loose (starters = 0): the reader may have nothing to grab.', null, 'Peel');
  return out;
}
let uxHealthTimer = 0, uxHealthList = [];
const uxHealthBtn = document.createElement('button');
uxHealthBtn.type = 'button';
uxHealthBtn.className = 'ux-hdr-btn ux-health';
uxHealthBtn.hidden = true;
uxHealthBtn.dataset.help = 'Problems found in this scene (an event pointing nowhere, a word that isn’t in the text…). Click to see them.';
uxHealthBtn.addEventListener('click', () => state.uxOpenHealth());
X.exportBtn?.before(uxHealthBtn);
function uxScheduleHealth() {
  clearTimeout(uxHealthTimer);
  uxHealthTimer = setTimeout(() => {
    try { uxHealthList = uxFindProblems(); } catch (e) { uxHealthList = []; }
    const warns = uxHealthList.filter(p => p.level === 'warn').length;
    uxHealthBtn.hidden = S().healthBadge === false || !warns;
    uxHealthBtn.innerHTML = `${I('alert')}<span class="ux-health-n">${warns}</span>`;
    const hm = uxModals.get('health'); if (hm && !hm.wrap.hidden) uxRenderHealth();
  }, 700);
}
function uxRenderHealth() {
  const m = uxModals.get('health');
  const list = uxHealthList;
  m.body.innerHTML = list.length
    ? `<div class="ux-health-list">${list.map((p, k) => `<div class="ux-health-row ${p.level}">${I(p.level === 'warn' ? 'alert' : 'info')}<span class="ux-health-where">${p.block !== null && p.block !== undefined ? `¶${p.block + 1}` : T('Scene')}</span><span class="ux-health-text">${esc(T(p.text))}</span>${p.block !== null || p.section ? `<button type="button" data-k="${k}">${esc(T('Go'))}${I('chevronRight')}</button>` : ''}</div>`).join('')}</div>`
    : `<p class="ux-ok">${I('check')}${esc(T('No problems found.'))}</p>`;
  m.body.onclick = (e) => {
    const b = e.target.closest('button[data-k]');
    if (!b) return;
    const p = list[Number(b.dataset.k)];
    m.close();
    if (p.block !== null && p.block !== undefined) selectParagraph(p.block);
    if (p.section) requestAnimationFrame(() => revealSection(p.section));
  };
}
state.uxOpenHealth = () => {
  uxHealthList = uxFindProblems();
  uxModal('health', { title: 'Problems', icon: 'alert', wide: true });
  uxRenderHealth();
};
editorPanel.addEventListener('change', uxScheduleHealth);
editorPanel.addEventListener('input', uxScheduleHealth);

// ── Help mode: click anything to see what it does ────────────────────────────
const uxHelpCard = document.createElement('div');
uxHelpCard.className = 'ux-help-card';
uxHelpCard.hidden = true;
document.body.appendChild(uxHelpCard);
const uxHelpBtn = document.createElement('button');
uxHelpBtn.type = 'button';
uxHelpBtn.className = 'ux-hdr-btn ux-hdr-icon ux-help-btn';
uxHelpBtn.dataset.help = 'Help mode: click this, then click anything in the editor to see what it does (Esc to stop).';
uxHelpBtn.innerHTML = I('help');
uxHelpBtn.addEventListener('click', () => state.uxHelpMode());
X.settingsBtn?.before(uxHelpBtn);
function uxHelpLabel(el) {
  if (el.dataset.helpTitle) return el.dataset.helpTitle;
  const own = el.matches('label, summary, button') ? el : el.closest('.editor-row')?.querySelector('label') || el;
  return [...own.childNodes].filter(n => n.nodeType === 3 || n.classList?.contains('ux-btn-label')).map(n => n.textContent).join(' ').replace(/[↻▾]/g, '').replace(/\s+/g, ' ').trim()
    || own.getAttribute?.('aria-label') || (own.textContent || '').replace(/[↻▾]/g, '').replace(/\s+/g, ' ').trim().slice(0, 48);
}
// sections that never had an explanation get one
const UX_SECTION_HELP = {
  'Peel': 'How the selected paragraph comes off: where the loose end starts, the order of the letters (peel mode), peel points and seams, and how loose letters move.',
  'Dynamics': 'What happens around the peeling: a drag hint, letters fading when done, starting hidden, grouping with the next paragraphs, a timed button.',
  'Color': 'The colour of the selected paragraph’s letters: one colour, a gradient, or a per-letter variation.',
  'Illustration': 'A picture or a peelable line drawing under the selected paragraph.',
  'Modifiers': 'Change the paragraph’s shape: text inside a shape, text on a path or ring, or a chat message bubble.',
  'Properties & Actions': 'Position, size and opacity of the selected paragraph, plus undo, redo, add and remove.',
  'Options': 'Performance limits and how often History takes a snapshot.',
  'Procedural generation & bulk import': 'Paste a long text to split it into paragraphs, or generate a maze or labyrinth of text.'
};
for (const sum of document.querySelectorAll('.editor-section > summary')) if (!sum.dataset.help && UX_SECTION_HELP[sum.dataset.uxTitle]) sum.dataset.help = UX_SECTION_HELP[sum.dataset.uxTitle];
function uxShowHelpFor(el) {
  const help = el.dataset.help || el.getAttribute('title') || el.getAttribute('aria-label') || T('No explanation for this one yet.');
  const demoFn = el.dataset.helpDemo && S().tipDemos !== false ? X.tipDemos?.[el.dataset.helpDemo] : null;
  const demo = typeof demoFn === 'function' ? demoFn() : (demoFn || '');
  const keys = el.dataset.keys;
  const label = uxHelpLabel(el);
  uxHelpCard.innerHTML = `${label ? `<p class="ux-help-title">${esc(label)}</p>` : ''}${demo}<p>${esc(T(help))}</p>${keys ? `<p class="ux-help-keys">${esc(T('Shortcut'))}: <kbd>${esc(keys)}</kbd></p>` : ''}
    <div class="ux-help-acts"><button type="button" data-a="show">${I('pointer')}${esc(T('Show me'))}</button><button type="button" data-a="done">${esc(T('Done'))}</button></div>`;
  uxHelpCard.hidden = false;
  const r = el.getBoundingClientRect();
  const cr = uxHelpCard.getBoundingClientRect();
  let left = r.left, top = r.bottom + 8;
  // inside a panel: beside the panel, so the card never covers what you click next
  const panel = el.closest('#editorPanel, #editorUtilityPanel');
  if (panel) {
    const pr = panel.getBoundingClientRect();
    left = pr.left - cr.width - 10 >= 8 ? pr.left - cr.width - 10 : pr.right + 10;
    top = Math.max(8, Math.min(r.top - 6, innerHeight - cr.height - 8));
  } else if (top + cr.height > innerHeight - 8) top = Math.max(8, r.top - cr.height - 8);
  left = Math.max(8, Math.min(left, innerWidth - cr.width - 8));
  uxHelpCard.style.left = `${left}px`;
  uxHelpCard.style.top = `${top}px`;
  uxHelpCard.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'done') state.uxHelpMode(false);
    if (a === 'show') { uxHelpCard.hidden = true; X.revealElement?.(el); }
  };
  document.querySelectorAll('.ux-help-target').forEach(x => x.classList.remove('ux-help-target'));
  el.classList.add('ux-help-target');
}
state.uxHelpMode = (on) => {
  const next = on ?? !document.body.classList.contains('ux-help-mode');
  document.body.classList.toggle('ux-help-mode', next);
  uxHelpBtn.classList.toggle('on', next);
  uxHelpCard.hidden = true;
  document.querySelectorAll('.ux-help-target').forEach(x => x.classList.remove('ux-help-target'));
  if (next) { if (!editorIsOpen()) toggleEditor(true); showToast(T('Help mode: click anything to see what it does. Esc to stop.'), 3200); }
};
// what a click explains: the thing itself if it explains itself, else its label / row / section
const UX_HELP_SCOPE = '#editorPanel, #editorUtilityPanel, .peel-mode-list, .ux-add-menu, .ux-phone, #uiToggle, #gameSchemeBtn, #sceneGalleryBtn, #sceneSelectCustom, #sceneNewBtn, #atmosphereBtn, #languageFlagBtn, #reloadButton, #muteButton, #skipButton, #editorToggle, #debugPanel';
function uxHelpTarget(t) {
  if (!t?.closest) return null;
  const field = t.closest('input, select, textarea');
  if (field) {
    if (field.dataset.help) return field;
    const byFor = field.id ? document.querySelector(`label[for="${CSS.escape(field.id)}"]`) : null;
    const lab = field.closest('label') || byFor;
    if (lab?.dataset.help) return lab;
    const row = field.closest('.editor-row, .letter-motion-item, .ux-note-row');
    const rowHelp = row?.matches('[data-help]') ? row : row?.querySelector(':scope > label[data-help], :scope > [data-help]');
    if (rowHelp) return rowHelp;
    if (lab) return lab;
  }
  const own = t.closest('[data-help], [title], button, summary, label');
  if (own) return own;
  const sec = t.closest('.editor-section');
  return sec?.querySelector(':scope > summary') || null;
}
const UX_HELP_EVENTS = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'touchend'];
for (const type of UX_HELP_EVENTS) {
  // window + capture: runs before every other handler (dropdowns, drags, menus), so nothing else reacts
  window.addEventListener(type, (e) => {
    if (!document.body.classList.contains('ux-help-mode')) return;
    const t = e.target;
    if (!t?.closest || uxHelpCard.contains(t) || t.closest('.ux-help-btn')) return;
    if (t.closest('.ux-modal, .ux-settings-wrap, .ux-palette-wrap')) return;
    if (!t.closest(UX_HELP_SCOPE)) return; // the scene itself still plays
    e.preventDefault();
    e.stopImmediatePropagation();
    if (type !== 'click') return;
    const el = uxHelpTarget(t);
    if (el) uxShowHelpFor(el);
  }, { capture: true, passive: false });
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('ux-help-mode') && !uxOpenModals().length) { e.preventDefault(); e.stopPropagation(); state.uxHelpMode(false); }
}, true);

// ── Author notes (only in the editor, never in the scene) ────────────────────
// one compact line under the text, in the Content tab (it lives inside the text's own row)
const uxNoteRow = document.createElement('div');
uxNoteRow.className = 'ux-note-row';
uxNoteRow.dataset.helpTitle = 'Note';
uxNoteRow.dataset.help = 'A note for yourself about this paragraph. It is saved with the scene but never shown to readers.';
uxNoteRow.innerHTML = `${I('note')}<textarea id="uxNoteInput" rows="1" spellcheck="false" aria-label="Author note" placeholder="Note for yourself (readers never see it)"></textarea>`;
(blockText.closest('.editor-row') || blockText.parentElement).appendChild(uxNoteRow);
const uxNoteInput = uxNoteRow.querySelector('textarea');
const uxNoteFit = () => { if (!uxNoteInput.offsetParent) return; uxNoteInput.style.height = 'auto'; uxNoteInput.style.height = `${Math.max(24, Math.min(120, uxNoteInput.scrollHeight + 2))}px`; };
uxNoteInput.addEventListener('input', uxNoteFit);
let uxNoteTimer = 0;
uxNoteInput.addEventListener('input', () => {
  clearTimeout(uxNoteTimer);
  uxNoteTimer = setTimeout(() => {
    const cfg = cfgNow();
    const b = blocksOf(cfg)[selectedBlockIdx];
    if (!b) return;
    const v = uxNoteInput.value.trim();
    if ((b.note || '') === v) return;
    if (v) b.note = v; else delete b.note;
    commitLive(cfg, `${T('Note')}: ${v.slice(0, 24) || T('removed')}`, { restart: false, refresh: false });
    uxDrawNoteMarks();
  }, 400);
});
function uxSyncNote() {
  if (document.activeElement === uxNoteInput) return;
  uxNoteInput.value = blocksOf(cfgNow())[selectedBlockIdx]?.note || '';
  uxNoteFit();
}
const uxNoteLayer = pageLayer('ux-note-layer');
function uxDrawNoteMarks() {
  const layer = uxNoteLayer();
  if (!editorIsOpen() || S().noteMarks === false) { if (layer.childElementCount) layer.innerHTML = ''; return; }
  const blocks = blocksOf(cfgNow());
  let html = '';
  blocks.forEach((b, i) => {
    if (!b.note) return;
    const r = getRenderedBlockBounds(i);
    if (!r || !(r.width > 0) || !Number.isFinite(r.left)) return;
    html += `<button type="button" class="ux-note-mark" data-i="${i}" style="left:${r.left + r.width + 6}px;top:${r.top - 4}px" data-help="${esc(b.note)}">${I('note')}</button>`;
  });
  layer.innerHTML = html;
}
container.addEventListener('click', (e) => {
  const mark = e.target.closest?.('.ux-note-mark');
  if (!mark) return;
  e.stopPropagation();
  selectParagraph(Number(mark.dataset.i));
  state.uxEditNote();
});
setInterval(() => { if (editorIsOpen() && S().noteMarks !== false) uxDrawNoteMarks(); }, 1000);
state.uxEditNote = () => {
  if (!editorIsOpen()) toggleEditor(true);
  X.revealElement?.(uxNoteInput);
  requestAnimationFrame(() => uxNoteInput.focus());
};

// ── Phone preview: the scene in a phone-sized frame, updated as you edit ─────
const uxPhone = document.createElement('div');
uxPhone.className = 'ux-phone';
uxPhone.hidden = true;
uxPhone.innerHTML = `<div class="ux-phone-head"><span class="ux-phone-title">${I('phone')}<span></span></span><button type="button" data-a="reload" data-help="Reload the phone preview">${I('refresh')}</button><button type="button" data-a="close" data-help="Close the phone preview">${I('x')}</button></div><div class="ux-phone-screen"><iframe title="Phone preview" loading="eager"></iframe></div>`;
document.body.appendChild(uxPhone);
const uxPhoneFrame = uxPhone.querySelector('iframe');
let uxPhoneSeen = '', uxPhoneTimer = 0, uxPhonePoll = 0;
function uxPhoneLayout() {
  const w = Number(S().phoneWidth) || 390, h = 844;
  const scale = Math.min(1, (innerHeight - 90) / h, (innerWidth * 0.45) / w);
  uxPhoneFrame.style.width = `${w}px`;
  uxPhoneFrame.style.height = `${h}px`;
  uxPhoneFrame.style.transform = `scale(${scale})`;
  const screen = uxPhone.querySelector('.ux-phone-screen');
  screen.style.width = `${w * scale}px`;
  screen.style.height = `${h * scale}px`;
  uxPhone.querySelector('.ux-phone-title span').textContent = `${w} × ${h}`;
}
function uxPhoneReload() {
  uxPhoneSeen = localStorage.getItem('tirita.pieceConfig') || '';
  uxPhoneFrame.src = `${location.pathname}?embed=1&t=${Date.now()}`;
}
state.uxTogglePhone = (on) => {
  const next = on ?? uxPhone.hidden;
  uxPhone.hidden = !next;
  document.body.classList.toggle('ux-phone-open', next);
  clearInterval(uxPhonePoll);
  if (!next) { uxPhoneFrame.src = 'about:blank'; return; }
  uxPhoneLayout();
  uxPhoneReload();
  uxPhonePoll = setInterval(() => {
    const now = localStorage.getItem('tirita.pieceConfig') || '';
    if (now === uxPhoneSeen) return;
    uxPhoneSeen = now;
    clearTimeout(uxPhoneTimer);
    uxPhoneTimer = setTimeout(uxPhoneReload, 700);
  }, 800);
};
uxPhone.addEventListener('click', (e) => {
  const a = e.target.closest('[data-a]')?.dataset.a;
  if (a === 'reload') uxPhoneReload();
  if (a === 'close') state.uxTogglePhone(false);
});
window.addEventListener('resize', () => { if (!uxPhone.hidden) uxPhoneLayout(); });
state.uxOnSetting?.((key) => { if (key === 'phoneWidth' && !uxPhone.hidden) { uxPhoneLayout(); uxPhoneReload(); } });

// ── Share link: the whole scene inside the link ──────────────────────────────
const b64url = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = (str) => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
async function uxPack(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return b64url(new Uint8Array(await new Response(stream).arrayBuffer()));
}
async function uxUnpack(str) {
  const stream = new Blob([unb64url(str)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}
async function uxShareLink() {
  const cfg = buildConfigFromVisualControls();
  return `${location.origin}${location.pathname}#share=${await uxPack(JSON.stringify(cfg))}`;
}
state.uxCopyShareLink = async () => {
  try {
    const url = await uxShareLink();
    await copyText(url, 'Share link');
    if (url.length > 60000) showToast(T('The link is very long: some apps may cut it. A file (Download) is safer.'), 4200);
    return url;
  } catch (e) { showToast(`${T('Could not make the link')}: ${e.message || e}`); return ''; }
};
// opening a share link: the scene goes into “My scene” (what was there is kept in Recover deleted + History)
async function uxImportShared() {
  const m = /^#share=([A-Za-z0-9_-]+)$/.exec(location.hash || '');
  if (!m || state.embedded) return;
  let cfg;
  try { cfg = JSON.parse(await uxUnpack(m[1])); } catch (e) { showToast(T('This share link is broken or cut short.'), 4000); history.replaceState(null, '', location.pathname + location.search); return; }
  if (!isObj(cfg)) return;
  uxLoadIntoCustom(cfg, T('Opened a shared scene'));
}
function uxLoadIntoCustom(cfg, message) {
  const prev = getStoredSceneConfigString('custom');
  if (prev) { uxTrashPut('custom', prev, 'replaced'); X.backupToHistory?.(prev); }
  flushLiveUndoStep?.();
  persistEditorPrefs();
  clearAllPeelStates();
  clearLocaleSyncStores();
  clearUndoRedo();
  saveSceneScroll();
  setCurrentScene('custom');
  localStorage.setItem('tirita.selectedBlockIdx', '0');
  persistPieceConfig(cfg, 'custom');
  try { sessionStorage.setItem('tirita.uxToast', `${message}${prev ? ` · ${T('your previous “My scene” is in Export → Recover deleted')}` : ''}`); } catch {}
  reloadWithoutLink(false); // (without the #hash: it is the scene that has just been taken in)
}
try { const msg = sessionStorage.getItem('tirita.uxToast'); if (msg) { sessionStorage.removeItem('tirita.uxToast'); setTimeout(() => showToast(msg, 5000), 600); } } catch {}
window.addEventListener('hashchange', uxImportShared);
uxImportShared();

// ── Recover deleted: scene copies that were removed or replaced ──────────────
const UX_TRASH_KEY = 'tirita.trash';
const UX_SCENE_PREFIX = 'tirita.sceneConfig.';
function uxTrashPut(key, value, why = 'removed') {
  if (!value || state.embedded) return;
  const days = Number(S().trashDays) || 30;
  const now = Date.now();
  let list = readJSON(UX_TRASH_KEY, []).filter(x => now - x.t < days * 864e5);
  if (list.some(x => x.k === key && x.v === value)) return;
  let label = '';
  try { label = JSON.parse(value)?.id || ''; } catch {}
  list.push({ k: key, v: value, t: now, why, label });
  while (list.length > 40) list.shift();
  while (list.length > 1 && JSON.stringify(list).length > 2.5e6) list.shift();
  while (list.length && !writeJSON(UX_TRASH_KEY, list)) list.shift();
}
{
  const baseRemove = Storage.prototype.removeItem;
  Storage.prototype.removeItem = function (key) {
    try { if (this === window.localStorage && typeof key === 'string' && key.startsWith(UX_SCENE_PREFIX)) uxTrashPut(key.slice(UX_SCENE_PREFIX.length), this.getItem(key), 'removed'); } catch {}
    return baseRemove.call(this, key);
  };
}
state.uxOpenTrash = () => {
  const m = uxModal('trash', { title: 'Recover deleted scenes', icon: 'trash', wide: true });
  const render = () => {
    const list = readJSON(UX_TRASH_KEY, []).map((x, k) => ({ ...x, k2: k })).reverse();
    const when = (t) => new Date(t).toLocaleString(es() ? 'es' : 'en', { dateStyle: 'medium', timeStyle: 'short' });
    m.body.innerHTML = `<p class="ux-modal-note">${esc(T('Scene copies that were reset, replaced or removed in this browser. They are kept for'))} ${Number(S().trashDays) || 30} ${esc(T('days (Settings → Saving & data).'))}</p>
      ${list.length ? `<div class="ux-trash">${list.map(x => `<div class="ux-trash-row"><span class="ux-trash-name"><b>${esc(sceneLabel(x.k))}</b>${x.label ? ` <small>${esc(x.label)}</small>` : ''}</span><span class="ux-trash-when">${esc(T(x.why === 'replaced' ? 'replaced' : 'removed'))} · ${esc(when(x.t))} · ${Math.max(1, Math.round(x.v.length / 1024))} KB</span>
        <button type="button" data-a="restore" data-k="${x.k2}" data-help="${esc(T('Put this copy back (what is there now is kept here too)'))}">${I('undo')}${esc(T('Restore'))}</button><button type="button" data-a="dl" data-k="${x.k2}" data-help="${esc(T('Download this copy as a file'))}">${I('download')}</button><button type="button" data-a="del" data-k="${x.k2}" data-help="${esc(T('Delete this copy for good'))}">${I('trash')}</button></div>`).join('')}</div>`
        : `<p class="ux-set-empty">${esc(T('Nothing here. Good.'))}</p>`}`;
  };
  render();
  m.body.onclick = (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const all = readJSON(UX_TRASH_KEY, []);
    const x = all[Number(b.dataset.k)];
    if (!x) return;
    if (b.dataset.a === 'dl') { download(`${x.k}-${new Date(x.t).toISOString().slice(0, 10)}.json`, x.v); return; }
    if (b.dataset.a === 'del') { all.splice(Number(b.dataset.k), 1); writeJSON(UX_TRASH_KEY, all); render(); return; }
    let cfg; try { cfg = JSON.parse(x.v); } catch { showToast(T('This copy is damaged.')); return; }
    if (x.k === sceneKeyNow()) {
      X.backupToHistory?.(localStorage.getItem('tirita.pieceConfig'));
      m.close();
      commitReload(cfg, T('Restored a deleted copy'));
    } else {
      const cur = getStoredSceneConfigString(x.k);
      if (cur) uxTrashPut(x.k, cur, 'replaced');
      localStorage.setItem(UX_SCENE_PREFIX + x.k, x.v);
      m.close();
      showToast(`${T('Restored')}: ${sceneLabel(x.k)}`);
      if (sceneSelect.querySelector(`option[value="${CSS.escape(x.k)}"]`) || x.k === 'custom') loadScene(x.k);
    }
  };
};

// ── Back up everything / restore ─────────────────────────────────────────────
function uxBackupData() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('tirita.')) data[k] = localStorage.getItem(k);
  }
  return { app: 'PeelType', kind: 'backup', version: 1, date: new Date().toISOString(), data };
}
state.uxBackupAll = () => {
  flushLiveUndoStep?.();
  const backup = uxBackupData();
  download(`peeltype-backup-${dateStamp()}.json`, JSON.stringify(backup));
  localStorage.setItem('tirita.lastBackup', String(Date.now()));
  showToast(`${T('Backup downloaded')} (${Object.keys(backup.data).length} ${T('items')})`);
};
state.uxRestoreBackup = async () => {
  const file = await pickFile();
  if (!file) return;
  let backup;
  try { backup = JSON.parse(await file.text()); } catch { showToast(T('That file is not a PeelType backup.')); return; }
  if (backup?.kind !== 'backup' || !isObj(backup.data)) {
    // a single scene file: load it like Import
    if (isObj(backup) && (Array.isArray(backup.blocks) || backup.style)) { uxImportScene(backup); return; }
    showToast(T('That file is not a PeelType backup.'));
    return;
  }
  // what is here now goes into a backup file first: restoring never loses anything
  state.uxBackupAll();
  let n = 0;
  for (const [k, v] of Object.entries(backup.data)) {
    if (!k.startsWith('tirita.') || typeof v !== 'string') continue;
    try { localStorage.setItem(k, v); n++; } catch {}
  }
  try { sessionStorage.setItem('tirita.uxToast', `${T('Backup restored')} (${n} ${T('items')}) · ${T('what was here before was downloaded first')}`); } catch {}
  setTimeout(() => location.replace(location.pathname), 400);
};
function uxBackupReminder() {
  const every = { weekly: 7, monthly: 30 }[S().backupReminder];
  if (!every || state.embedded) return;
  try { if (sessionStorage.getItem('tirita.uxBackupNagged')) return; } catch {}
  const hasScenes = Object.keys(localStorage).some(k => k.startsWith(UX_SCENE_PREFIX));
  const last = Number(localStorage.getItem('tirita.lastBackup') || 0);
  if (!last) { localStorage.setItem('tirita.lastBackup', String(Date.now())); return; } // the clock starts now
  if (!hasScenes || Date.now() - last < every * 864e5) return;
  try { sessionStorage.setItem('tirita.uxBackupNagged', '1'); } catch {}
  showToast(T('Your scenes live only in this browser. Export → Back up everything keeps a copy.'), 6000);
}

// ── Import a scene file ──────────────────────────────────────────────────────
function uxImportScene(cfg) {
  if (!isObj(cfg)) { showToast(T('That file is not a scene.')); return; }
  X.backupToHistory?.(localStorage.getItem('tirita.pieceConfig'));
  commitReload(cfg, T('Imported a scene file'), 0);
}
async function uxImportSceneFile() {
  const file = await pickFile();
  if (!file) return;
  try { uxImportScene(JSON.parse(await file.text())); } catch { showToast(T('That file is not a scene.')); }
}

// ── Capture: record a playthrough, a screenshot, the gallery thumbnail ───────
async function uxTabStream(fps = 30, audio = false) {
  if (!navigator.mediaDevices?.getDisplayMedia) throw new Error(T('this browser can’t capture the page'));
  return navigator.mediaDevices.getDisplayMedia({ video: { frameRate: fps }, audio, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
}
const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
async function uxGrabFrame() {
  document.body.classList.add('ux-capturing');
  let stream;
  try {
    stream = await uxTabStream(30, false);
    const video = document.createElement('video');
    video.muted = true; video.playsInline = true; video.srcObject = stream;
    await video.play();
    await new Promise(r => setTimeout(r, 450));
    await nextFrame();
    const vw = video.videoWidth, vh = video.videoHeight;
    const k = vw / innerWidth;
    const cr = container.getBoundingClientRect();
    const x0 = Math.max(0, cr.left), y0 = Math.max(0, cr.top);
    const x1 = Math.min(innerWidth, cr.right), y1 = Math.min(innerHeight, cr.bottom);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((x1 - x0) * k); canvas.height = Math.round((y1 - y0) * k);
    canvas.getContext('2d').drawImage(video, x0 * k, y0 * k, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    return { canvas, vh };
  } finally {
    stream?.getTracks().forEach(t => t.stop());
    document.body.classList.remove('ux-capturing');
  }
}
state.uxScreenshot = async () => {
  try {
    const { canvas } = await uxGrabFrame();
    canvas.toBlob(b => b && download(`${sceneKeyNow()}-${dateStamp()}.png`, b), 'image/png');
  } catch (e) { if (e?.name !== 'NotAllowedError') showToast(`${T('Could not capture')}: ${e.message || e}`); }
};
const UX_THUMB_PREFIX = 'tirita.thumb.';
state.uxUpdateThumbnail = async () => {
  try {
    const { canvas } = await uxGrabFrame();
    // 4:3 from the top of the scene, 640 wide (like the bundled ones)
    const w = canvas.width, h = Math.min(canvas.height, Math.round(w * 0.75));
    const out = document.createElement('canvas');
    out.width = 640; out.height = Math.round(640 * h / w);
    out.getContext('2d').drawImage(canvas, 0, 0, w, h, 0, 0, out.width, out.height);
    const data = out.toDataURL('image/jpeg', 0.85);
    const key = sceneKeyNow();
    try { localStorage.setItem(UX_THUMB_PREFIX + key, data); } catch {}
    uxApplyLocalThumbs(document);
    let saved = '';
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
      try {
        const r = await fetch('/api/thumb-save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, data }) });
        if (r.ok) saved = ` · ${T('saved to')} thumbs/${key}.jpg`;
      } catch {}
    }
    showToast(`${T('Thumbnail updated')}${saved}`, 3600);
  } catch (e) { if (e?.name !== 'NotAllowedError') showToast(`${T('Could not capture')}: ${e.message || e}`); }
};
function uxApplyLocalThumbs(root) {
  for (const img of root.querySelectorAll?.('img.scene-gallery-thumb-img, .ux-template img') || []) {
    const key = img.closest('[data-key]')?.dataset.key;
    if (!key) continue;
    let data = null;
    try { data = localStorage.getItem(UX_THUMB_PREFIX + key); } catch {}
    if (data && img.src !== data) img.src = data;
  }
}
new MutationObserver((muts) => { for (const mu of muts) for (const n of mu.addedNodes) if (n.nodeType === 1) uxApplyLocalThumbs(n.matches?.('img') ? n.parentElement || n : n); })
  .observe(document.body, { childList: true, subtree: true });
let uxRec = null;
state.uxRecord = async () => {
  if (uxRec) { uxRec.stop(); return; }
  if (typeof MediaRecorder === 'undefined') { showToast(T('This browser can’t record video.')); return; }
  let stream;
  try { stream = await uxTabStream(Number(S().recordFps) || 30, true); }
  catch (e) { if (e?.name !== 'NotAllowedError') showToast(`${T('Could not record')}: ${e.message || e}`); return; }
  const [track] = stream.getVideoTracks();
  try { if (window.CropTarget && track.cropTo) await track.cropTo(await CropTarget.fromElement(container)); } catch {}
  const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 8e6 } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
  rec.onstop = () => {
    stream.getTracks().forEach(t => t.stop());
    document.body.classList.remove('ux-recording', 'ux-recording-clean');
    uxRec = null;
    const ext = (rec.mimeType || type).includes('mp4') ? 'mp4' : 'webm';
    if (chunks.length) download(`${sceneKeyNow()}-${dateStamp()}.${ext}`, new Blob(chunks, { type: rec.mimeType || 'video/webm' }));
    showToast(T('Recording saved'));
  };
  track.addEventListener('ended', () => { if (rec.state !== 'inactive') rec.stop(); });
  uxRec = { stop: () => { if (rec.state !== 'inactive') rec.stop(); } };
  document.body.classList.add('ux-recording');
  if (S().recordHideUI !== false) document.body.classList.add('ux-recording-clean');
  showToast(`${T('Recording… stop with')} ${keyOf('record') || 'Alt+R'} ${T('or Esc')}`, 3000);
  setTimeout(() => { if (rec.state === 'inactive' && uxRec) rec.start(500); }, 300);
};
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && uxRec) { e.preventDefault(); e.stopPropagation(); uxRec.stop(); } }, true);

// ── Export & share (was the JSON button) ─────────────────────────────────────
function uxCard(a, icon, title, sub, help) {
  return `<button type="button" class="ux-x-card" data-x="${a}" data-help="${esc(T(help || sub))}">${I(icon)}<span><b>${esc(T(title))}</b><small>${esc(T(sub))}</small></span></button>`;
}
state.uxOpenExport = () => {
  const m = uxModal('export', { title: 'Export & share', icon: 'export', wide: true });
  const cfg = cfgNow();
  const json = JSON.stringify(cfg);
  const blocks = blocksOf(cfg);
  const lettersN = blocks.reduce((s, b) => s + [...plain(b.text)].length, 0);
  const last = Number(localStorage.getItem('tirita.lastBackup') || 0);
  const key = sceneKeyNow();
  m.body.innerHTML = `
    <p class="ux-modal-sub">${I('file')}${esc(T('This scene'))}</p>
    <div class="ux-x-grid">
      ${uxCard('download', 'download', 'Download file', 'The scene as a .json file: send it, keep it, load it back.')}
      ${uxCard('link', 'link', 'Copy share link', 'Anyone who opens it gets this exact scene (no server needed).')}
      ${uxCard('copy', 'copy', 'Copy JSON', 'The scene’s text, to paste somewhere.')}
      ${uxCard('raw', 'pencil', 'Edit the JSON', 'Open the raw JSON box under the editor.')}
      ${uxCard('import', 'upload', 'Import a scene file…', 'Replace this scene with a .json file (undoable).')}
      ${uxCard('preset', 'hash', 'Copy as preset code', 'A snippet for scenes.js, for the developer.')}
    </div>
    <p class="ux-modal-sub">${I('camera')}${esc(T('Pictures & video'))}</p>
    <div class="ux-x-grid">
      ${uxCard('thumb', 'image', 'Update thumbnail', 'This scene’s picture in the gallery, from what you see now.', 'Takes a picture of the scene as it is now (the browser asks which tab to share: pick this one).')}
      ${uxCard('shot', 'camera', 'Screenshot', 'A PNG of the scene as it is now.', 'The browser asks which tab to share: pick this one.')}
      ${uxCard('record', 'video', uxRec ? 'Stop recording' : 'Record a playthrough', 'A video of you playing the scene (WebM).', 'The browser asks which tab to share: pick this one. Stop with Esc.')}
      ${uxCard('phone', 'phone', 'Phone preview', 'The scene in a phone-sized frame next to the editor.')}
    </div>
    <p class="ux-modal-sub">${I('archive')}${esc(T('Everything in this browser'))}</p>
    <div class="ux-x-grid">
      ${uxCard('backup', 'archive', 'Back up everything', 'All scenes, History and settings in one file.')}
      ${uxCard('restore', 'upload', 'Restore a backup…', 'What is here now is downloaded first.')}
      ${uxCard('trash', 'trash', 'Recover deleted scenes', 'Copies that were reset, replaced or removed.')}
    </div>
    <p class="ux-x-info">${esc(sceneLabel(key))} · <code>${esc(key)}</code> · ${blocks.length} ${esc(T(blocks.length === 1 ? 'paragraph' : 'paragraphs'))} · ${lettersN} ${esc(T('letters'))} · ${Math.max(1, Math.round(json.length / 1024))} KB · ${esc(T('last backup'))}: ${last ? esc(new Date(last).toLocaleDateString(es() ? 'es' : 'en')) : esc(T('never'))}</p>`;
  m.body.onclick = async (e) => {
    const a = e.target.closest('[data-x]')?.dataset.x;
    if (!a) return;
    const run = {
      download: () => editorDownload.click(),
      link: () => state.uxCopyShareLink(),
      copy: () => copyText(JSON.stringify(buildConfigFromVisualControls(), null, 2), 'JSON'),
      raw: () => { m.close(); if (!editorPanel.classList.contains('raw-open')) rawToggle.click(); requestAnimationFrame(() => { editorJson.scrollIntoView({ block: 'center', behavior: 'smooth' }); editorJson.focus(); }); },
      import: () => { m.close(); uxImportSceneFile(); },
      preset: () => { const c = buildConfigFromVisualControls(); copyText(`  ${/^[a-zA-Z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: {\n    label: ${JSON.stringify(sceneLabel(key))},\n    config: ${JSON.stringify(c, null, 2).replace(/\n/g, '\n    ')}\n  },`, 'Preset code'); },
      thumb: () => { m.close(); state.uxUpdateThumbnail(); },
      shot: () => { m.close(); state.uxScreenshot(); },
      record: () => { m.close(); state.uxRecord(); },
      phone: () => { m.close(); state.uxTogglePhone(true); },
      backup: () => state.uxBackupAll(),
      restore: () => { m.close(); state.uxRestoreBackup(); },
      trash: () => { m.close(); state.uxOpenTrash(); }
    }[a];
    run?.();
  };
};

// ── Objects: where each prefab instance of a game scene sits, per screen (docs/prefabs-schema.md §4.3) ──
// The handles live in a DOM layer over the game's canvas, never drawn into it. While dragging, only the
// outline moves; on release the placement goes into <game config>.world (a partial document the game
// merges over its own) as one undo step, and the game remounts once.
const UX_WORLD_GAMES = [{ key: 'pasta', game: () => state.pastaGame, remount: () => state.remountPasta?.(), layer: '.pasta-layer' },
  { key: 'objects', game: () => state.objectsGame, remount: () => state.remountObjects?.(), layer: '.objects-layer' }];
const UX_DRAW_GAMES = ['objects']; // the games that can run scenes from the draw editor (js/body-host.js)
const UX_SCREENS = [['wide', 'Wide'], ['tall', 'Phone'], ['low', 'Phone on its side']];
let uxWD = null; // js/world-doc.js, the same module instance the game uses (the import map adds the version)
let uxMatLib = null; // js/materials.js: each field's range and help
const uxWDLoad = () => uxWD ? Promise.resolve(uxWD) : Promise.all([
  import(new URL('js/world-doc.js', document.baseURI).href),
  import(new URL('js/materials.js', document.baseURI).href).catch(() => null)
]).then(([m, mat]) => { uxMatLib = mat; return (uxWD = m); });
const uxW = { sel: null, drag: null, sig: '', raf: 0 };
// the parts of a draw scene (further down): what is picked, which create tool is armed, which scene is edited
// into: the copy of a scene that was entered ({ sceneId, path, stack: [instance ids] }), kept for the tab
// (the editor's Undo loads the whole page again)
const uxDx = { view: null, on: false, mods: null, wait: null, edit: null, host: null, sel: null, armed: null, scope: null,
  into: (() => { try { return JSON.parse(sessionStorage.getItem('tirita.partsInside')); } catch { return null; } })() };
const uxDrawRoot = document.getElementById('uxDrawRoot');
state.worldEditLayout = null; // the screen being placed (null: whatever this screen is)
state.worldPlacing = false;   // handles on, the game doesn't take the mouse
const uxWorldRoot = document.getElementById('uxWorldRoot');
const uxWLang = () => (state.uxSettings?.lang === 'es' ? 'es' : 'en');
function uxWorldGame() {
  for (const g of UX_WORLD_GAMES) {
    if (!pieceConfig?.[g.key]) continue;
    const inst = g.game();
    const st = typeof inst?.stage === 'function' ? inst.stage() : null;
    if (st?.doc) return { ...g, inst, st };
  }
  return null;
}
// the root scene's instances, with readable (and distinct) names
function uxWorldInstances(doc) {
  const ents = doc?.scenes?.[doc.root]?.entities || {};
  const seen = new Map();
  return Object.entries(ents).filter(([, e]) => e?.components?.instance).map(([id, e]) => {
    const inst = e.components.instance;
    let name = uxWD.pickText(e.name ?? doc.scenes?.[inst.scene]?.name ?? id, uxWLang());
    const n = (seen.get(name) || 0) + 1; seen.set(name, n);
    if (n > 1) name = `${name} ${n}`;
    return { id, inst, name };
  });
}
function uxWorldPlace(inst, L) {
  const lay = inst.layouts?.[L] || {};
  return { at: uxWD.pt(lay.at ?? inst.at), rotation: Number(lay.rotation ?? inst.rotation) || 0, scale: lay.scale ?? inst.scale ?? 1, hidden: Boolean(lay.hidden ?? inst.hidden) };
}
// what an instance looks like, as polylines in sketch units (drawings, dials, film boxes, burner zones, floors)
function uxWorldShapes(doc, id, span, resolved) {
  const out = [];
  for (const e of resolved.entities) {
    if (e.path !== id && !e.path.startsWith(`${id}/`)) continue;
    if (e.draw) { for (const poly of uxWD.drawOutlines(e.draw, doc.assets)) out.push(poly.map(p => uxWD.matApply(e.m, p.x, p.y))); continue; } // a scene from the draw editor: its own outline
    const c = e.components, local = [];
    for (const s of (c.drawing && doc.assets?.[c.drawing.asset]?.content?.strokes) || []) local.push(uxWD.strokePoints(s, 40));
    if (c.control?.kind === 'dial') { const r = Number(c.control.r) || 38; local.push(Array.from({ length: 33 }, (_, i) => ({ x: r * Math.cos(i / 32 * 2 * Math.PI), y: r * Math.sin(i / 32 * 2 * Math.PI) }))); }
    if (c.softFilm) { const w = Number(c.softFilm.length) || 0, h = Number(c.softFilm.height) || 0, x0 = c.softFilm.anchor === 'centre' ? -w / 2 : 0; local.push([{ x: x0, y: -h }, { x: x0 + w, y: -h }, { x: x0 + w, y: 0 }, { x: x0, y: 0 }, { x: x0, y: -h }]); }
    if (Array.isArray(c.heater?.zone)) { const [a, b, y] = c.heater.zone; local.push([{ x: a, y }, { x: b, y }]); }
    for (const poly of local) out.push(poly.map(p => uxWD.matApply(e.m, p.x, p.y)));
    if (c.floor) { const y = uxWD.matApply(e.m, 0, 0).y; out.push([{ x: span[0], y }, { x: span[2], y }]); }
    else if (!local.length) out.push([uxWD.matApply(e.m, 0, 0)]);
  }
  return out;
}
function uxWorldLayer(g) {
  const host = document.querySelector(g.layer);
  if (!host) return null;
  let l = host.querySelector(':scope > .ux-world-layer');
  if (l) return l;
  l = document.createElement('div');
  l.className = 'ux-world-layer';
  l.innerHTML = `<svg class="ux-world-svg"></svg><div class="ux-world-box" hidden></div><span class="ux-world-origin" hidden></span>
    <button type="button" class="ux-world-h ux-world-scale" data-h="scale" hidden data-help="Drag to resize it. Shift: width and height separately."></button>
    <button type="button" class="ux-world-h ux-world-rot" data-h="rot" hidden data-help="Drag to turn it. Shift: in steps of 15°."></button>`;
  host.appendChild(l);
  l.addEventListener('pointerdown', uxWorldDown);
  l.addEventListener('contextmenu', (e) => { e.preventDefault(); const id = uxWorldHit(e) || uxW.sel; if (id) { uxW.sel = id; uxDrawWorld(); uxWorldMenu(id, e.clientX, e.clientY); } });
  return l;
}
// the current picture: every visible instance's outline in screen px (relative to the game layer)
function uxWorldModel() {
  const g = uxWorldGame();
  if (!g) return null;
  const { st } = g, L = st.layout, span = st.doc.scenes?.[st.doc.root]?.stage?.layouts?.[L]?.span || [0, 0, st.W / st.k, st.H / st.k];
  const S = (p) => ({ x: st.ox + p.x * st.k + (st.parX || 0), y: st.oy + p.y * st.k + (st.parY || 0) });
  const resolved = uxWD.resolveWorld(st.doc, { layout: L, lang: uxWLang() });
  const items = uxWorldInstances(st.doc).map(it => {
    const place = uxWorldPlace(it.inst, L);
    const polys = place.hidden ? [] : uxWorldShapes(st.doc, it.id, span, resolved).map(poly => poly.map(S));
    const b = place.hidden ? null : uxWD.instanceBounds(st.doc, it.id, L, resolved);
    const box = b ? (() => { const a = S({ x: b.x0, y: b.y0 }), c = S({ x: b.x1, y: b.y1 }); return { x0: a.x, y0: a.y, x1: c.x, y1: c.y }; })() : null;
    return { ...it, place, polys, box, origin: S(place.at) };
  });
  return { g, st, L, items, S };
}
function uxWorldHit(e) {
  const m = uxWorldModel();
  if (!m) return null;
  const r = e.currentTarget?.getBoundingClientRect?.() || document.querySelector(m.g.layer).getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top, pad = 6;
  let best = null, area = Infinity;
  for (const it of m.items) {
    const b = it.box;
    if (!b || x < b.x0 - pad || x > b.x1 + pad || y < b.y0 - pad || y > b.y1 + pad) continue;
    const a = (b.x1 - b.x0 + 2 * pad) * (b.y1 - b.y0 + 2 * pad);
    if (a < area) { area = a; best = it.id; }
  }
  return best;
}
function uxDrawWorld() {
  const m = uxWorldModel();
  for (const l of document.querySelectorAll('.ux-world-layer')) l.classList.toggle('placing', Boolean(m && state.worldPlacing && editorIsOpen()));
  if (!m) return;
  const l = uxWorldLayer(m.g);
  if (!l) return;
  const svg = l.querySelector('.ux-world-svg');
  svg.innerHTML = m.items.filter(it => it.polys.length).map(it => `<g data-id="${esc(it.id)}"${it.id === uxW.sel ? ' class="sel"' : ''}>${it.polys.map(poly => poly.length > 1 ? `<polyline points="${poly.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}"/>` : `<circle cx="${poly[0].x.toFixed(1)}" cy="${poly[0].y.toFixed(1)}" r="4"/>`).join('')}</g>`).join('');
  const sel = m.items.find(it => it.id === uxW.sel && it.box);
  const box = l.querySelector('.ux-world-box'), org = l.querySelector('.ux-world-origin'), hs = l.querySelector('.ux-world-scale'), hr = l.querySelector('.ux-world-rot');
  for (const el of [box, org, hs, hr]) el.hidden = !sel;
  if (!sel) return;
  const b = sel.box;
  Object.assign(box.style, { left: `${b.x0 - 4}px`, top: `${b.y0 - 4}px`, width: `${b.x1 - b.x0 + 8}px`, height: `${b.y1 - b.y0 + 8}px` });
  Object.assign(org.style, { left: `${sel.origin.x}px`, top: `${sel.origin.y}px` });
  Object.assign(hs.style, { left: `${b.x1 + 4}px`, top: `${b.y1 + 4}px` });
  Object.assign(hr.style, { left: `${(b.x0 + b.x1) / 2}px`, top: `${b.y0 - 26}px` });
  box.dataset.name = sel.name;
}
function uxWorldDown(e) {
  if (e.button !== 0 || !state.worldPlacing) return;
  e.preventDefault(); e.stopPropagation();
  const m = uxWorldModel();
  if (!m) return;
  if (state.uxTool === 'place') { if (uxLib.armed) uxLibPlace(m, uxLibAt(m, e)); return; } // Place: a click puts the picked object there
  const handle = e.target.closest?.('[data-h]')?.dataset.h;
  const id = handle ? uxW.sel : uxWorldHit(e);
  uxW.sel = id;
  if (id && typeof uxDxSelect === 'function' && uxDx.sel) uxDxSelect(null);
  if (id && typeof uxDxCopy === 'function') uxDxCopy(id);
  uxRenderWorldPanel();
  uxDrawWorld();
  const it = id && m.items.find(x => x.id === id);
  if (!it?.box) return;
  const layer = document.querySelector(m.g.layer), r = layer.getBoundingClientRect();
  const p0 = { x: e.clientX - r.left, y: e.clientY - r.top };
  uxW.drag = { kind: handle || 'move', id, it, m, p0, r, out: null };
  layer.querySelector('.ux-world-layer')?.setPointerCapture?.(e.pointerId);
  const move = (ev) => uxWorldMove(ev);
  const up = (ev) => { window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); uxWorldUp(ev); };
  window.addEventListener('pointermove', move, true);
  window.addEventListener('pointerup', up, true);
}
function uxWorldMove(e) {
  const d = uxW.drag;
  if (!d) return;
  const p = { x: e.clientX - d.r.left, y: e.clientY - d.r.top }, O = d.it.origin;
  let dx = 0, dy = 0, deg = 0, sx = 1, sy = 1;
  if (d.kind === 'move') { dx = p.x - d.p0.x; dy = p.y - d.p0.y; }
  else if (d.kind === 'rot') {
    deg = (Math.atan2(p.y - O.y, p.x - O.x) - Math.atan2(d.p0.y - O.y, d.p0.x - O.x)) * 180 / Math.PI;
    if (e.shiftKey) deg = Math.round(deg / 15) * 15;
  } else {
    if (e.shiftKey) { sx = Math.abs(p.x - O.x) / Math.max(4, Math.abs(d.p0.x - O.x)); sy = Math.abs(p.y - O.y) / Math.max(4, Math.abs(d.p0.y - O.y)); }
    else sx = sy = Math.hypot(p.x - O.x, p.y - O.y) / Math.max(4, Math.hypot(d.p0.x - O.x, d.p0.y - O.y));
    sx = Math.max(0.05, Math.min(20, sx)); sy = Math.max(0.05, Math.min(20, sy));
  }
  d.out = { dx, dy, deg, sx, sy };
  const layer = document.querySelector(d.m.g.layer)?.querySelector('.ux-world-layer');
  const grp = layer?.querySelector(`.ux-world-svg g[data-id="${CSS.escape(d.id)}"]`);
  grp?.setAttribute('transform', `translate(${O.x + dx} ${O.y + dy}) rotate(${deg}) scale(${sx} ${sy}) translate(${-O.x} ${-O.y})`);
  for (const el of layer?.querySelectorAll('.ux-world-box, .ux-world-h') || []) el.hidden = true;
  const org = layer?.querySelector('.ux-world-origin');
  if (org) Object.assign(org.style, { left: `${O.x + dx}px`, top: `${O.y + dy}px` });
}
const uxR1 = (v) => Math.round(v * 10) / 10;
const uxR3 = (v) => Math.round(v * 1000) / 1000;
function uxWorldUp() {
  const d = uxW.drag;
  uxW.drag = null;
  if (!d?.out) { uxDrawWorld(); return; }
  const { dx, dy, deg, sx, sy } = d.out, { place } = d.it, k = d.m.st.k;
  if (Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(deg) < 0.2 && Math.abs(sx - 1) + Math.abs(sy - 1) < 0.004) { uxDrawWorld(); return; }
  const fields = {};
  if (d.kind === 'move') fields.at = { x: uxR1(place.at.x + dx / k), y: uxR1(place.at.y + dy / k) };
  if (d.kind === 'rot') fields.rotation = uxR1(((place.rotation + deg + 540) % 360) - 180);
  if (d.kind === 'scale') {
    const s = typeof place.scale === 'number' ? { x: place.scale, y: place.scale } : uxWD.pt(place.scale, { x: 1, y: 1 });
    const nx = uxR3(s.x * sx), ny = uxR3(s.y * sy);
    fields.scale = nx === ny ? nx : { x: nx, y: ny };
  }
  const verb = { move: 'Move', rot: 'Turn', scale: 'Resize' }[d.kind];
  uxWorldWrite(d.m, d.id, fields, `${verb} ${d.it.name} (${UX_SCREENS.find(s => s[0] === d.m.L)?.[1] || d.m.L})`);
}
// placement goes where the schema says: wide is the instance's own default; other screens are layout overrides
const uxObjPath = (o, keys) => keys.reduce((a, k) => (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? a[k] : (a[k] = {})), o);
function uxWorldWrite(m, id, fields, name, { layoutOnly = false } = {}) {
  const cfg = cfgNow();
  const gc = cfg[m.g.key];
  if (!gc) return;
  const root = m.st.doc.root, inst = m.st.doc.scenes[root].entities[id].components.instance, L = m.L;
  const toLayout = layoutOnly || L !== 'wide' || Object.keys(fields).some(f => inst.layouts?.wide?.[f] !== undefined);
  gc.world = gc.world && typeof gc.world === 'object' ? gc.world : {};
  const base = uxObjPath(gc.world, ['scenes', root, 'entities', id, 'components', 'instance']);
  Object.assign(toLayout ? uxObjPath(base, ['layouts', L]) : base, fields);
  uxWorldCommit(m.g, cfg, name);
}
function uxWorldCommit(g, cfg, name) {
  commitLive(cfg, name, { restart: false });
  g.remount();
  requestAnimationFrame(() => requestAnimationFrame(() => { uxDrawWorld(); uxRenderWorldPanel(); }));
}
// right-click: undo what was placed by hand, on this screen or on all of them
function uxWorldReset(id, everywhere) {
  const m = uxWorldModel();
  if (!m) return;
  const cfg = cfgNow(), gc = cfg[m.g.key], root = m.st.doc.root;
  const inst = gc?.world?.scenes?.[root]?.entities?.[id]?.components?.instance;
  if (!inst) return;
  const it = m.items.find(x => x.id === id);
  if (everywhere) delete gc.world.scenes[root].entities[id];
  else if (m.L === 'wide') { for (const f of ['at', 'rotation', 'scale']) delete inst[f]; if (inst.layouts) delete inst.layouts.wide; }
  else if (inst.layouts) delete inst.layouts[m.L];
  uxWorldCommit(m.g, cfg, `${everywhere ? 'Reset' : 'Reset on this screen:'} ${it?.name || id}`);
}
function uxWorldHasEdit(id, L) {
  const m = uxWorldModel();
  const inst = m && pieceConfig?.[m.g.key]?.world?.scenes?.[m.st.doc.root]?.entities?.[id]?.components?.instance;
  if (!inst) return { here: false, any: false };
  const here = L === 'wide' ? ['at', 'rotation', 'scale'].some(f => inst[f] !== undefined) || Boolean(inst.layouts?.wide) : Boolean(inst.layouts?.[L]);
  return { here, any: true };
}
function uxWorldMenu(id, x, y) {
  const m = uxWorldModel();
  const h = uxWorldHasEdit(id, m?.L);
  uxOpenCtx(x, y, [
    { head: m?.items.find(i => i.id === id)?.name || id, raw: true },
    { label: 'Reset on this screen', icon: 'undo', disabled: !h.here, help: 'Back to where the scene had it on this screen.', run: () => uxWorldReset(id, false) },
    { label: 'Reset on every screen', icon: 'restart', disabled: !h.any, help: 'Forget every move, turn and resize of this object.', run: () => uxWorldReset(id, true) },
    { label: 'Edit prefab', icon: 'pencil', help: 'Open this object alone to draw its parts, pick their materials and write their texts (double-click it too).', run: () => uxPfOpen(id) },
    { label: 'Save as prefab', icon: 'save', help: 'Keep this object, as it is here (its texts and materials), in your library to place it again.', run: () => uxWorldSavePrefab(id) },
    ...(uxWorldPlaced(id) ? [{ label: 'Remove from the scene', icon: 'trash', help: 'Take away this object you placed.', run: () => uxWorldRemove(id) }] : [])
  ]);
}
function uxWorldSetHidden(id, hidden) {
  const m = uxWorldModel();
  const it = m?.items.find(x => x.id === id);
  if (!it) return;
  if (hidden && uxW.sel === id) uxW.sel = null;
  uxWorldWrite(m, id, { hidden }, `${hidden ? 'Hide' : 'Show'} ${it.name} (${UX_SCREENS.find(s => s[0] === m.L)?.[1] || m.L})`, { layoutOnly: true });
}
// ── The inspector: what the selected object exposes (docs/prefabs-schema.md §7) ──
// Texts for now: each exposed text slot in Spanish and English. An edit is an override on the
// instance (the prefab itself is untouched); right-click a field to go back to the object's own text.
const uxSceneLang = () => (typeof storedLocale !== 'undefined' && storedLocale === 'en' ? 'en' : 'es');
const uxIsBi = (v) => v && typeof v === 'object' && !Array.isArray(v) && ('es' in v || 'en' in v);
const uxAsLines = (v) => (Array.isArray(v) ? v.join('\n') : String(v ?? ''));
const uxSame = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
function uxInspectorFields(m, id) {
  const it = m.items.find(x => x.id === id);
  if (!it) return null;
  const sc = m.st.doc.scenes?.[it.inst.scene];
  const fields = [];
  for (const x of sc?.exposed || []) {
    if (x.component !== 'text' || !/^slots\./.test(x.prop || '') || String(x.path).includes('/')) continue;
    const slot = x.prop.slice(6);
    const base = sc.entities?.[x.path]?.components?.text?.slots || {};
    const over = it.inst.overrides?.[x.path]?.text?.slots;
    const value = over && slot in over ? over[slot] : base[slot];
    fields.push({ x, slot, path: x.path, base, value, prefab: base[slot], edited: Boolean(over && slot in over && !uxSame(over[slot], base[slot])),
      list: Array.isArray(value) || Array.isArray(value?.es) || Array.isArray(value?.en) });
  }
  return { it, sc, fields };
}
function uxInspectorSig(m) {
  const f = uxW.sel && uxInspectorFields(m, uxW.sel);
  return f ? [uxW.sel, f.fields.map(x => [x.slot, x.value, x.edited]), uxInspectorMats(m, f.it).map(g => [g.path, g.cells.map(c => [c.value, c.edited])])] : null;
}
// The materials the object's parts are made of: one group per part with a material, one number per
// field the material has. An edit goes to the instance (overrides[part].material.overrides), so it
// changes this object only; Spaghetti → Materials still sets every object's material at once.
const UX_MAT_FIELD_LABEL = { grab: 'Grab', hand: 'Hand', mass: 'Mass', weight: 'Weight', stiffness: 'Stiffness', cooked: 'Cooked', bend: 'Bend', tear: 'Tear', toughness: 'Toughness', friction: 'Friction', buoyancy: 'Buoyancy', flow: 'Flow', slosh: 'Slosh', viscosity: 'Viscosity', drag: 'Drag', evaporate: 'Evaporate', clump: 'Clump', snap: 'Snap' };
function uxInspectorMats(m, it) {
  const sc = m.st.doc.scenes?.[it.inst.scene], assets = m.st.doc.assets || {}, out = [];
  for (const [path, ent] of Object.entries(sc?.entities || {})) {
    const comp = ent?.components?.material, asset = comp && assets[comp.asset];
    if (!asset || asset.kind !== 'material') continue;
    const own = comp.overrides && typeof comp.overrides === 'object' ? comp.overrides : {};
    const over = it.inst.overrides?.[path]?.material?.overrides || {};
    const order = Object.keys(uxMatLib?.MATERIALS?.[comp.asset] || asset.values || {});
    const fields = [...new Set([...order, ...Object.keys(asset.values || {}), ...Object.keys(own)])];
    const cells = fields.map((f) => {
      const prefab = f in own ? own[f] : asset.values?.[f];
      const value = f in over ? over[f] : prefab;
      const [lo, hi, step, help] = uxMatLib?.MATERIAL_FIELDS?.[f] || [-Infinity, Infinity, 'any', ''];
      return { f, value, prefab, lo, hi, step, help, edited: f in over && !uxSame(over[f], prefab) };
    }).filter(c => Number.isFinite(Number(c.value)));
    if (cells.length) out.push({ path, asset: comp.asset, name: asset.name, own, over, cells });
  }
  return out;
}
function uxInspectorMatsHTML(m, it) {
  const lang = uxWLang();
  return uxInspectorMats(m, it).map((g, gi) => `<div class="ux-insp-mat" data-g="${gi}">
      <div class="ux-insp-sub" data-help="${esc(T('How this part behaves when you handle it, on this object only. Right-click a number to go back to the material.'))}">${esc(T('Material'))} · ${esc(uxWD.pickText(g.name, lang) || g.asset)}</div>
      <div class="ux-insp-mat-row">${g.cells.map((c, ci) => `<label class="ux-insp-num${c.edited ? ' edited' : ''}" data-g="${gi}" data-c="${ci}" data-help="${esc(T(c.help))}">${esc(T(UX_MAT_FIELD_LABEL[c.f] || c.f))}<input type="number" data-g="${gi}" data-c="${ci}" min="${c.lo}" max="${c.hi}" step="${c.step}" value="${esc(c.value)}" data-help="${esc(T(c.help))}"></label>`).join('')}</div>
    </div>`).join('');
}
// write one field of a part's material on the instance (a value equal to the material's is forgotten)
function uxInspectorWriteMat(g, it, field, value, name) {
  const m = uxWorldModel();
  if (!m) return;
  const cfg = cfgNow(), gc = cfg[m.g.key];
  if (!gc) return;
  gc.world = gc.world && typeof gc.world === 'object' ? gc.world : {};
  const inst = uxObjPath(gc.world, ['scenes', m.st.doc.root, 'entities', it.id, 'components', 'instance']);
  const prefabOf = (f) => (f in g.own ? g.own[f] : m.st.doc.assets?.[g.asset]?.values?.[f]);
  const next = { ...structuredClone(g.over) };
  if (value === null || uxSame(value, prefabOf(field))) delete next[field]; else next[field] = value;
  for (const f of Object.keys(next)) if (uxSame(next[f], prefabOf(f))) delete next[f];
  const ov = uxObjPath(inst, ['overrides', g.path]);
  if (!Object.keys(next).length) {
    delete ov.material;
    if (!Object.keys(ov).length) delete inst.overrides[g.path];
    if (!Object.keys(inst.overrides).length) delete inst.overrides;
  } else ov.material = { overrides: { ...structuredClone(g.own), ...next } }; // components merge shallowly: keep the part's own overrides
  uxWorldCommit(m.g, cfg, name);
}
function uxInspectorHTML(m) {
  const f = uxW.sel && uxInspectorFields(m, uxW.sel);
  if (!f) return '';
  const lang = uxWLang();
  const rows = f.fields.map((fd, k) => {
    const label = uxWD.pickText(fd.x.label, lang), help = uxWD.pickText(fd.x.help, lang);
    const langs = uxIsBi(fd.value) ? ['es', 'en'] : [uxSceneLang()];
    return `<div class="ux-insp-field${fd.edited ? ' edited' : ''}" data-k="${k}">
      <label data-help="${esc(help)}">${esc(label)}${fd.edited ? `<span class="ux-world-edited" data-help="${esc(T('Changed on this object. Right-click to go back to its own text.'))}"></span>` : ''}</label>
      ${langs.map(l => `<textarea rows="1" spellcheck="false" data-k="${k}" data-lang="${l}" data-help="${esc(help)}${fd.list ? ` ${esc(T('One per line.'))}` : ''}" placeholder="${esc(l === 'es' ? 'Español' : 'English')}">${esc(uxAsLines(uxIsBi(fd.value) ? fd.value[l] : fd.value))}</textarea>`).join('')}
    </div>`;
  }).join('');
  return `<div class="ux-insp" data-id="${esc(f.it.id)}">
    <div class="ux-insp-head" data-help="${esc(T('What this object lets you change. Changes stay on this object; the object itself is untouched.'))}">${esc(f.it.name)}</div>
    ${rows}${uxInspectorMatsHTML(m, f.it)}
    ${rows || uxInspectorMats(m, f.it).length ? '' : `<em class="ux-insp-none">${esc(T('Nothing to change on this object yet.'))}</em>`}
  </div>`;
}
function uxFitInspector() {
  for (const ta of uxWorldRoot.querySelectorAll('.ux-insp textarea')) { ta.style.height = 'auto'; ta.style.height = `${Math.max(26, Math.min(160, ta.scrollHeight + 2))}px`; }
}
// write the whole slots object of that entity (components merge shallowly when the world resolves)
function uxInspectorWrite(fd, it, nextValue, name) {
  const m = uxWorldModel();
  if (!m) return;
  const cfg = cfgNow(), gc = cfg[m.g.key];
  if (!gc) return;
  const root = m.st.doc.root;
  gc.world = gc.world && typeof gc.world === 'object' ? gc.world : {};
  const inst = uxObjPath(gc.world, ['scenes', root, 'entities', it.id, 'components', 'instance']);
  const cur = it.inst.overrides?.[fd.path]?.text?.slots || {};
  const slots = { ...structuredClone(fd.base), ...structuredClone(cur), [fd.slot]: nextValue };
  const text = uxObjPath(inst, ['overrides', fd.path, 'text']);
  if (Object.keys(slots).every(k => uxSame(slots[k], fd.base[k]))) {
    delete inst.overrides[fd.path].text;
    if (!Object.keys(inst.overrides[fd.path]).length) delete inst.overrides[fd.path];
    if (!Object.keys(inst.overrides).length) delete inst.overrides;
  } else text.slots = slots;
  uxWorldCommit(m.g, cfg, name);
}
let uxInspTimer = 0;
uxWorldRoot?.addEventListener('focusout', (e) => setTimeout(() => { if (uxW.renderLater || e.target.closest?.('.ux-insp')) uxRenderWorldPanel(); }, 0)); // the field's own change shows once it is left (the redraw skips itself when nothing changed)
uxWorldRoot?.addEventListener('input', (e) => {
  const ta = e.target.closest?.('.ux-insp textarea');
  if (!ta) return;
  ta.style.height = 'auto'; ta.style.height = `${Math.max(26, Math.min(160, ta.scrollHeight + 2))}px`;
  clearTimeout(uxInspTimer);
  uxInspTimer = setTimeout(() => {
    const m = uxWorldModel(), f = m && uxInspectorFields(m, uxW.sel), fd = f?.fields[Number(ta.dataset.k)];
    if (!fd) return;
    const parse = (v) => (fd.list ? v.split('\n').filter(s => s.trim()) : v);
    const field = ta.closest('.ux-insp-field');
    let next;
    if (uxIsBi(fd.value)) { next = {}; for (const t of field.querySelectorAll('textarea')) next[t.dataset.lang] = parse(t.value); }
    else next = { [uxSceneLang()]: parse(ta.value) }; // one language known: the other falls back to it
    uxInspectorWrite(fd, f.it, next, `${T('Text')}: ${uxWD.pickText(fd.x.label, uxWLang())} (${f.it.name})`);
  }, 600);
});
let uxMatTimer = 0;
uxWorldRoot?.addEventListener('input', (e) => {
  const inp = e.target.closest?.('.ux-insp-mat input');
  if (!inp) return;
  clearTimeout(uxMatTimer);
  uxMatTimer = setTimeout(() => {
    const m = uxWorldModel(), it = m?.items.find(x => x.id === uxW.sel);
    const g = it && uxInspectorMats(m, it)[Number(inp.dataset.g)], c = g?.cells[Number(inp.dataset.c)];
    if (!c) return;
    const raw = String(inp.value).trim().replace(',', '.');
    if (raw === '') return; // an empty field while typing: wait for a number
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    const v = Math.max(c.lo, Math.min(c.hi, n));
    if (uxSame(v, c.value)) return;
    uxInspectorWriteMat(g, it, c.f, v, `${T(UX_MAT_FIELD_LABEL[c.f] || c.f)}: ${uxWD.pickText(g.name, uxWLang()) || g.asset} (${it.name})`);
  }, 400);
});
uxWorldRoot?.addEventListener('contextmenu', (e) => {
  const cell = e.target.closest?.('.ux-insp-num'), sub = !cell && e.target.closest?.('.ux-insp-mat');
  if (!cell && !sub) return;
  e.preventDefault(); e.stopPropagation();
  const m = uxWorldModel(), it = m?.items.find(x => x.id === uxW.sel);
  const g = it && uxInspectorMats(m, it)[Number((cell || sub).dataset.g)];
  if (!g) return;
  const gname = uxWD.pickText(g.name, uxWLang()) || g.asset;
  if (cell) {
    const c = g.cells[Number(cell.dataset.c)];
    uxOpenCtx(e.clientX, e.clientY, [
      { head: `${T(UX_MAT_FIELD_LABEL[c.f] || c.f)} · ${gname}`, raw: true },
      { label: 'Back to the material’s value', icon: 'undo', disabled: !c.edited, help: 'Forget the change made on this object.', run: () => uxInspectorWriteMat(g, it, c.f, null, `${T('Reset')}: ${T(UX_MAT_FIELD_LABEL[c.f] || c.f)} (${it.name})`) }
    ]);
  } else {
    uxOpenCtx(e.clientX, e.clientY, [
      { head: `${T('Material')} · ${gname}`, raw: true },
      { label: 'Back to the material', icon: 'undo', disabled: !g.cells.some(c => c.edited), help: 'Forget every change made to this part’s material on this object.', run: () => { const g2 = { ...g, over: {} }; uxInspectorWriteMat(g2, it, g.cells[0].f, null, `${T('Reset')}: ${T('Material')} · ${gname} (${it.name})`); } }
    ]);
  }
}, true);
uxWorldRoot?.addEventListener('contextmenu', (e) => {
  const field = e.target.closest?.('.ux-insp-field');
  if (!field) return;
  e.preventDefault(); e.stopPropagation();
  const m = uxWorldModel(), f = m && uxInspectorFields(m, uxW.sel), fd = f?.fields[Number(field.dataset.k)];
  if (!fd) return;
  uxOpenCtx(e.clientX, e.clientY, [
    { head: uxWD.pickText(fd.x.label, uxWLang()), raw: true },
    { label: 'Back to the object’s own text', icon: 'undo', disabled: !fd.edited, help: 'Forget the change made on this object.', run: () => uxInspectorWrite(fd, f.it, structuredClone(fd.prefab), `${T('Reset')}: ${uxWD.pickText(fd.x.label, uxWLang())} (${f.it.name})`) }
  ]);
}, true);

// the panel block: which screen, handles on/off, and the objects
function uxRenderWorldPanel() {
  if (!uxWorldRoot) return;
  // never rebuild under the caret: wait until the field is left
  if (document.activeElement?.matches?.('#uxWorldRoot .ux-insp textarea, #uxWorldRoot .ux-insp input')) { uxW.renderLater = true; return; }
  uxW.renderLater = false;
  const m = uxWD && uxWorldModel();
  const sec = document.getElementById('uxObjectsSection');
  if (sec) sec.hidden = !m;
  uxSyncTabs();
  if (!m) { uxWorldRoot.innerHTML = ''; uxW.sig = ''; return; }
  const forced = state.worldEditLayout || '';
  const sig = JSON.stringify([uxInspectorSig(m), forced, m.L, state.worldPlacing, uxW.sel, uxWLang(), m.items.map(it => [it.id, it.name, it.place.hidden, uxWorldHasEdit(it.id, m.L).here])]);
  if (sig === uxW.sig && uxWorldRoot.firstChild) return;
  uxW.sig = sig;
  const screenName = (L) => T(UX_SCREENS.find(s => s[0] === L)?.[1] || L);
  uxWorldRoot.innerHTML = `<div class="editor-row inline ux-world-bar">
      <label for="uxWorldScreen" data-help="Which screen you are placing: the scene keeps a place for each object on wide screens, upright phones and phones on their side.">${esc(T('Screen'))}</label>
      <div class="ux-world-bar-in">
        <select id="uxWorldScreen" data-help="Which screen you are placing: the scene keeps a place for each object on wide screens, upright phones and phones on their side.">
          <option value=""${forced ? '' : ' selected'}>${esc(`${T('This screen')} (${screenName(m.L)})`)}</option>
          ${UX_SCREENS.map(([v, n]) => `<option value="${v}"${forced === v ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="ux-world-list">${m.items.map(it => {
      const edit = uxWorldHasEdit(it.id, m.L).here;
      return `<div class="ux-world-item${it.id === uxW.sel ? ' on' : ''}${it.place.hidden ? ' off' : ''}" data-id="${esc(it.id)}">
        <button type="button" class="ux-world-pick" data-help="${esc(T('Select it on the page (switches to the Select tool). Right-click to undo what you placed.'))}">${esc(it.name)}${edit ? `<span class="ux-world-edited" data-help="${esc(T('Placed by hand on this screen.'))}"></span>` : ''}</button>
        <button type="button" class="ux-world-eye ux-icon-only" aria-pressed="${!it.place.hidden}" aria-label="${esc(T(it.place.hidden ? 'Show on this screen' : 'Hide on this screen'))}" data-help="${esc(T(it.place.hidden ? 'Show on this screen' : 'Hide on this screen'))}">${X.icon ? X.icon(it.place.hidden ? 'eyeOff' : 'eye', 'ux-btn-ico') : ''}</button>
      </div>`;
    }).join('')}</div>${uxInspectorHTML(m)}`;
  uxFitInspector();
}
uxWorldRoot?.addEventListener('change', (e) => {
  if (e.target.id !== 'uxWorldScreen') return;
  state.worldEditLayout = e.target.value || null; // the game rebuilds for it on its next frame
  requestAnimationFrame(() => requestAnimationFrame(() => { uxRenderWorldPanel(); uxDrawWorld(); }));
});
uxWorldRoot?.addEventListener('click', (e) => {
  const row = e.target.closest('.ux-world-item');
  if (!row) return;
  if (e.target.closest('.ux-world-eye')) { uxWorldSetHidden(row.dataset.id, !row.classList.contains('off')); return; }
  if (row.classList.contains('off')) return;
  uxW.sel = uxW.sel === row.dataset.id ? null : row.dataset.id;
  if (uxW.sel && state.uxTool !== 'select') uxSetTool('select');
  else { uxRenderWorldPanel(); uxDrawWorld(); }
});
uxWorldRoot?.addEventListener('contextmenu', (e) => {
  const row = e.target.closest('.ux-world-item');
  if (!row) return;
  e.preventDefault();
  uxWorldMenu(row.dataset.id, e.clientX, e.clientY);
});
// while the handles are on, follow the game (it may remount or the window may change size): a cheap check per frame
const uxDocIds = new WeakMap();
let uxDocNext = 0;
const uxDocId = (d) => (d && typeof d === 'object' ? (uxDocIds.get(d) ?? (uxDocIds.set(d, ++uxDocNext), uxDocNext)) : 0);
function uxWorldSetPlacing(on) {
  state.worldPlacing = Boolean(on); // the selection stays: the inspector keeps showing it in Play
  uxRenderWorldPanel();
  uxDrawWorld();
  cancelAnimationFrame(uxW.raf);
  if (!on) return;
  let last = '';
  const tick = () => {
    if (!state.worldPlacing || !editorIsOpen()) { if (state.worldPlacing) uxWorldSetPlacing(false); return; }
    const g = uxWorldGame(), st = g?.st;
    const now = st ? `${st.layout}|${st.k}|${st.ox}|${st.oy}|${Math.round(st.parX || 0)}|${Math.round(st.parY || 0)}|${!!document.querySelector(`${g.layer} > .ux-world-layer`)}|${uxDocId(st.doc)}` : ''; // a rebuilt document (an object placed, removed…) redraws too
    if (now !== last && !uxW.drag) { last = now; uxDrawWorld(); uxRenderWorldPanel(); if (typeof uxDxSync === 'function') uxDxSync(); }
    if (uxLib.open && uxLibPop.hidden) uxLibRender(); // opened while the game was remounting
    uxW.raf = requestAnimationFrame(tick);
  };
  uxW.raf = requestAnimationFrame(tick);
}
// leaving the editor puts the scene back as it plays: this screen's own layout, the mouse to the game
function uxWorldLeave() {
  state.worldEditLayout = null;
  if (uxLib.open) uxLibOpen(false);
  if (state.worldPlacing) uxWorldSetPlacing(false);
}
uxWDLoad().then(() => { uxRenderWorldPanel(); }).catch((e) => console.warn('world-doc:', e));
// object names come from the document in the editor's language: draw the block again when it changes
state.uxOnSetting?.((key) => { if (key === 'lang' && uxWD) { uxW.sig = ''; uxRenderWorldPanel(); } });

// ── Tabs in the order a scene is made: Scene → Objects → Text → Behavior ──
// Text holds what used to be split between Content and Design. Objects only exists in a game with
// objects; Behavior only when there are paragraphs to give behaviour to. When the scene changes, the
// editor opens on the tab that has the work: Objects in a game, Text in a paragraph scene.
const uxTabBtn = (t) => editorTabs.querySelector(`button[data-tab="${t}"]`);
function uxHasParagraphs() { try { return getEditableBlocks(getMutableConfigFromEditor()).length > 0; } catch { return true; } }
function uxTabAvailable(t) {
  if (t === 'objects') return Boolean(uxWD && uxWorldGame());
  if (t === 'behavior') return uxHasParagraphs();
  return t === 'scene' || t === 'content';
}
const uxBaseAssignTabs = assignEditorTabs;
// the base goes by each section's English title; once the editor is in Spanish those titles are
// translated, so a section keeps the tab it got the first time (otherwise it shows on every tab)
const uxSectionTab = new WeakMap();
assignEditorTabs = function () {
  uxBaseAssignTabs();
  for (const sec of editorPanel.querySelectorAll('.editor-section')) {
    if (sec.dataset.editorTab) uxSectionTab.set(sec, sec.dataset.editorTab);
    else if (uxSectionTab.has(sec)) sec.dataset.editorTab = uxSectionTab.get(sec);
  }
  document.querySelectorAll('[data-editor-tab="design"]').forEach(el => { el.dataset.editorTab = 'content'; });
  document.getElementById('uxObjectsSection')?.setAttribute('data-editor-tab', 'objects');
};
const uxBaseSetTab = setEditorTab;
setEditorTab = function (tab) {
  if (tab === 'design') tab = 'content';
  if (!uxTabAvailable(tab)) tab = uxTabAvailable('objects') ? 'objects' : uxHasParagraphs() ? 'content' : 'scene';
  uxBaseSetTab(tab);
};
let uxTabScene = null;
function uxSyncTabs() {
  for (const t of ['objects', 'behavior']) { const b = uxTabBtn(t); if (b) b.hidden = !uxTabAvailable(t); }
  const key = `${X.sceneKey?.() || ''}|${uxTabAvailable('objects')}`; // a game's objects show up once it has mounted
  if (key !== uxTabScene && editorIsOpen()) {
    uxTabScene = key;
    setEditorTab(uxTabAvailable('objects') ? 'objects' : uxHasParagraphs() ? 'content' : 'scene');
  } else if (!uxTabAvailable(activeEditorTab)) setEditorTab(activeEditorTab);
}
assignEditorTabs();
setEditorTab(activeEditorTab);

// ── The object library and the Place tool (docs/prefabs-schema.md §8) ────────
// Two shelves: the game's own objects (the prefab scenes of its document) and yours (localStorage
// tirita.prefabs, made with "Save as prefab" on an object's right-click menu). Place (Shift+O) opens
// the library; pick one, click the page, and a new object stands there, selected with its handles.
// A placed object is an instance added in the game's cfg.world: the game's own prefabs are used as
// they are (they are in its document already); yours are copied in with `from: { library: 'mine', … }`.
const UX_LIB_KEY = 'tirita.prefabs';
const uxLib = { open: false, armed: null, ghost: null, note: '', fresh: null };
function uxLibMine() { try { const v = JSON.parse(localStorage.getItem(UX_LIB_KEY) || '{}'); return v && typeof v === 'object' && v.items ? v : { format: 1, items: {} }; } catch { return { format: 1, items: {} }; } }
function uxLibSaveMine(v) { try { localStorage.setItem(UX_LIB_KEY, JSON.stringify(v)); return true; } catch { return false; } }
// every asset a scene (and the scenes it holds) points at, and those scenes
function uxLibDeps(doc, sid, out = { scenes: {}, assets: {} }) {
  const sc = doc.scenes?.[sid];
  if (!sc || out.scenes[sid]) return out;
  out.scenes[sid] = sc;
  const walk = (v) => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) { v.forEach(walk); return; }
    for (const [k, x] of Object.entries(v)) {
      if (k === 'asset' && typeof x === 'string' && doc.assets?.[x]) out.assets[x] = doc.assets[x];
      else if (k === 'instance' && x && typeof x.scene === 'string') { uxLibDeps(doc, x.scene, out); walk(x); }
      else walk(x);
    }
  };
  walk(sc.entities);
  return out;
}
// the shelves: [{ key, shelf: 'game' | 'mine', sid, name, doc (a document whose root holds it), rev }]
function uxLibEntries(m) {
  const out = [], doc = m.st.doc;
  for (const [sid, sc] of Object.entries(doc.scenes || {})) {
    if (sid === doc.root || sc?.from) continue; // the page itself, and copies already placed
    if (!Object.keys(sc?.entities || {}).length && !sc?.draw) continue;
    out.push({ key: `game:${sid}`, shelf: 'game', sid, name: sc.name ?? sid, rev: sc.rev ?? 1, doc, later: !uxLibPlaceable(doc, sid) });
  }
  for (const [id, it] of Object.entries(uxLibMine().items)) {
    if (!it?.scenes?.[it.scene] || (it.game && it.game !== m.g.key)) continue;
    // a scene from the draw editor runs only where the game brings its engine (UX_DRAW_GAMES)
    out.push({ key: `mine:${id}`, shelf: 'mine', id, sid: it.scene, name: it.name ?? id, rev: it.rev ?? 1, doc: { format: 1, root: it.scene, scenes: it.scenes, assets: it.assets || {} }, later: Boolean(it.scenes[it.scene]?.draw) && !UX_DRAW_GAMES.includes(m.g.key) });
  }
  return out;
}
// something the game can make a new one of: a drawing, a shell, a floor or a dial (the packet's film,
// strip and strands are built by the kitchen alone, so a second packet would be empty)
function uxLibPlaceable(doc, sid, seen = new Set()) {
  if (seen.has(sid)) return false;
  seen.add(sid);
  if (doc.scenes?.[sid]?.draw) return true;
  return Object.values(doc.scenes?.[sid]?.entities || {}).some(e => { const c = e?.components || {}; return c.drawing || c.rigidShell || c.floor || c.control?.kind === 'dial' || (c.instance && uxLibPlaceable(doc, c.instance.scene, seen)); });
}
// its outline in sketch units, placed at (0, 0)
function uxLibShapes(entry) {
  const doc = { ...entry.doc, root: '__lib', scenes: { ...entry.doc.scenes, __lib: { entities: { o: { components: { instance: { scene: entry.sid, at: { x: 0, y: 0 } } } } } } } };
  try { const r = uxWD.resolveWorld(doc, { layout: 'wide', lang: uxWLang() }); return uxWorldShapes(doc, 'o', [-2000, -2000, 2000, 2000], r).filter(p => p.length > 1); } catch { return []; }
}
function uxLibThumb(entry) {
  const polys = uxLibShapes(entry);
  if (!polys.length) return `<svg viewBox="0 0 64 44" aria-hidden="true"><circle cx="32" cy="22" r="3"/></svg>`;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys.flat()) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), s = Math.min(56 / w, 36 / h), ox = 32 - (x0 + w / 2) * s, oy = 22 - (y0 + h / 2) * s;
  return `<svg viewBox="0 0 64 44" aria-hidden="true">${polys.map(poly => `<polyline points="${poly.map(p => `${(ox + p.x * s).toFixed(1)},${(oy + p.y * s).toFixed(1)}`).join(' ')}"/>`).join('')}</svg>`;
}
const uxLibPop = document.createElement('div');
uxLibPop.className = 'ux-lib';
uxLibPop.hidden = true;
uxLibPop.setAttribute('role', 'dialog');
document.body.appendChild(uxLibPop);
function uxLibRender() {
  const m = uxWD && uxWorldModel();
  if (!uxLib.open || !m) { uxLibPop.hidden = true; return; }
  const entries = uxLibEntries(m), lang = uxWLang();
  const tile = (e) => `<button type="button" class="ux-lib-tile${uxLib.fresh === e.key ? ' fresh' : ''}" data-key="${esc(e.key)}" aria-pressed="${uxLib.armed === e.key}"${e.later ? ' disabled' : ''} data-help="${esc(T(e.later ? 'Coming later: the game can’t make a second one of these yet.' : 'Pick it, then click the page where it should stand.'))}">${uxLibThumb(e)}<span>${esc(uxWD.pickText(e.name, lang))}</span></button>`;
  const shelf = (title, help, list, empty) => `<div class="ux-lib-shelf"><div class="ux-lib-head" data-help="${esc(T(help))}">${esc(T(title))}</div>${list.length ? `<div class="ux-lib-grid">${list.map(tile).join('')}</div>` : `<em class="ux-lib-none">${esc(T(empty))}</em>`}</div>`;
  uxLibPop.innerHTML = `<div class="ux-lib-top"><span data-help="${esc(T('Objects you can put in this scene: the game’s own and the ones you saved.'))}">${esc(T('Library'))}</span><button type="button" class="ux-lib-x" aria-label="${esc(T('Close'))}" data-help="${esc(T('Close the library (Esc).'))}">${I('x')}</button></div>
    ${shelf('In this game', 'The objects this game is made of. A new one starts as the game has it.', entries.filter(e => e.shelf === 'game'), 'This game has no objects to place.')}
    ${shelf('Mine', 'Objects you saved: right-click an object on the page and choose Save as prefab. Right-click one here to rename or delete it.', entries.filter(e => e.shelf === 'mine'), 'Nothing saved yet. Right-click an object on the page → Save as prefab.')}
    <button type="button" class="ux-lib-import" data-act="import" data-help="${esc(T('A scene.json from the draw editor, or one of its PNGs with the scene inside. It joins your objects as it is, to place in an object scene; its scripts are not run. You can also drop the file here.'))}">${I('upload')}<span>${esc(T('Import a draw scene…'))}</span></button>
    <div class="ux-lib-foot">${esc(uxLib.note || T(uxLib.armed ? 'Click the page to place it. Esc to stop.' : 'Pick an object.'))}${uxLib.notes?.length ? `<ul class="ux-lib-notes" data-help="${esc(T('What the import left out or changed (in English, from the importer).'))}">${uxLib.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</div>`;
  uxLibPop.hidden = false;
  const r = uxToolbar.getBoundingClientRect(), w = uxLibPop.offsetWidth || 260;
  const left = uxToolbar.dataset.dock === 'right' ? r.left - w - 8 : r.right + 8;
  uxLibPop.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, left))}px`;
  uxLibPop.style.top = `${Math.max(56, Math.min(innerHeight - uxLibPop.offsetHeight - 8, r.top))}px`;
}
function uxLibOpen(on) {
  uxLib.open = Boolean(on);
  if (!on) { uxLib.armed = null; uxLib.note = ''; uxLib.notes = []; uxLib.fresh = null; uxLibGhost(null); }
  uxLibRender();
}
uxLibPop.addEventListener('click', (e) => {
  if (e.target.closest('.ux-lib-x')) { uxSetTool('select'); return; }
  if (e.target.closest('[data-act=import]')) { uxImpInput.click(); return; }
  const t = e.target.closest('.ux-lib-tile');
  if (!t || t.disabled) return;
  uxLib.armed = uxLib.armed === t.dataset.key ? null : t.dataset.key;
  uxLib.note = ''; uxLib.notes = []; uxLib.fresh = null;
  uxLibRender();
});
uxLibPop.addEventListener('contextmenu', (e) => {
  const t = e.target.closest('.ux-lib-tile[data-key^="mine:"]');
  if (!t) return;
  e.preventDefault();
  const id = t.dataset.key.slice(5), mine = uxLibMine(), it = mine.items[id];
  if (!it) return;
  uxOpenCtx(e.clientX, e.clientY, [
    { head: uxWD.pickText(it.name, uxWLang()), raw: true },
    { label: 'Rename', icon: 'pencil', help: 'Give it another name in your library.', run: () => uxLibRename(id, t) },
    { label: 'Delete from my library', icon: 'trash', help: 'Objects already placed in scenes stay as they are.', run: () => { const v = uxLibMine(); delete v.items[id]; uxLibSaveMine(v); if (uxLib.armed === `mine:${id}`) uxLib.armed = null; uxLibRender(); } }
  ]);
});
function uxLibRename(id, tile) {
  const span = tile.querySelector('span'), v = uxLibMine(), it = v.items[id];
  const input = document.createElement('input');
  input.type = 'text'; input.className = 'ux-lib-rename'; input.value = uxWD.pickText(it.name, uxWLang());
  input.setAttribute('data-help', T('Its name in your library. Enter to keep it, Esc to cancel.'));
  span.replaceWith(input); input.focus(); input.select();
  let done = false;
  const finish = (keep) => {
    if (done) return; done = true;
    const name = input.value.trim();
    if (keep && name) { const w = uxLibMine(); if (w.items[id]) { w.items[id].name = name; uxLibSaveMine(w); } }
    uxLibRender();
  };
  input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
  input.addEventListener('blur', () => finish(true));
  input.addEventListener('click', (e) => e.stopPropagation());
}
// the armed object's outline under the pointer, where it will stand
function uxLibGhost(pt) {
  uxLib.ghost = pt;
  const m = uxWD && uxWorldModel(), l = m && uxWorldLayer(m.g);
  const svg = l?.querySelector('.ux-world-svg');
  svg?.querySelector('.ux-lib-ghost')?.remove();
  const entry = pt && uxLib.armed && m && uxLibEntries(m).find(e => e.key === uxLib.armed);
  if (!entry || !svg) return;
  const polys = uxLibShapes(entry).map(poly => poly.map(p => m.S({ x: pt.x + p.x, y: pt.y + p.y })));
  svg.insertAdjacentHTML('beforeend', `<g class="ux-lib-ghost">${polys.map(poly => `<polyline points="${poly.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}"/>`).join('')}</g>`);
}
// screen px (relative to the game layer) → sketch units of the current screen
function uxLibAt(m, e) {
  const r = document.querySelector(m.g.layer).getBoundingClientRect(), st = m.st;
  return { x: Math.round((e.clientX - r.left - st.ox - (st.parX || 0)) / st.k), y: Math.round((e.clientY - r.top - st.oy - (st.parY || 0)) / st.k) };
}
function uxLibPlace(m, at) {
  const entry = uxLibEntries(m).find(e => e.key === uxLib.armed);
  if (!entry) return;
  const cfg = cfgNow(), gc = cfg[m.g.key];
  if (!gc) return;
  gc.world = gc.world && typeof gc.world === 'object' ? gc.world : {};
  const root = m.st.doc.root, ents = uxObjPath(gc.world, ['scenes', root, 'entities']);
  let sid = entry.sid;
  if (entry.shelf === 'mine') {
    // copy it in (its scenes and assets, under their own names), once per library rev
    const deps = uxLibDeps(entry.doc, entry.sid), have = m.st.doc;
    const rename = {};
    for (const s of Object.keys(deps.scenes)) { let n = `mine-${entry.id}-${s}`; rename[s] = n; }
    const swap = (v) => {
      if (!v || typeof v !== 'object') return v;
      if (Array.isArray(v)) return v.map(swap);
      const o = {};
      for (const [k, x] of Object.entries(v)) o[k] = k === 'instance' && x && rename[x.scene] ? { ...swap(x), scene: rename[x.scene] } : swap(x);
      return o;
    };
    gc.world.scenes ||= {};
    for (const [s, sc] of Object.entries(deps.scenes)) {
      if (have.scenes?.[rename[s]]?.from?.rev === entry.rev) continue;
      gc.world.scenes[rename[s]] = { ...swap(structuredClone(sc)), from: { library: 'mine', scene: entry.id, rev: entry.rev } };
    }
    gc.world.assets ||= {};
    for (const [a, v] of Object.entries(deps.assets)) if (!have.assets?.[a]) gc.world.assets[a] = structuredClone(v);
    if (!Object.keys(gc.world.assets).length) delete gc.world.assets;
    sid = rename[entry.sid];
  }
  const base = uxWD.pickText(entry.name, 'en').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'object';
  let id = base, n = 2;
  while (m.st.doc.scenes?.[root]?.entities?.[id] || ents[id]) id = `${base}-${n++}`;
  const inst = { scene: sid, at: { x: at.x, y: at.y } };
  if (m.L !== 'wide') inst.layouts = { [m.L]: { at: { x: at.x, y: at.y } } };
  ents[id] = { components: { instance: inst } };
  uxW.sel = id;
  uxWorldCommit(m.g, cfg, `${T('Place')} ${uxWD.pickText(entry.name, uxWLang())}`);
  uxLib.armed = null;
  uxLibGhost(null);
  uxSetTool('select'); // there it is, with its handles
}
// placed objects can go again (the game's own can only be hidden)
function uxWorldPlaced(id) {
  const m = uxWorldModel(), gc = m && cfgNow()[m.g.key];
  return Boolean(gc?.world?.scenes?.[m.st.doc.root]?.entities?.[id]?.components?.instance?.scene);
}
function uxWorldRemove(id) {
  const m = uxWorldModel();
  if (!m) return;
  const cfg = cfgNow(), gc = cfg[m.g.key], ents = gc?.world?.scenes?.[m.st.doc.root]?.entities;
  if (!ents?.[id]) return;
  const name = m.items.find(x => x.id === id)?.name || id;
  delete ents[id];
  if (uxW.sel === id) uxW.sel = null;
  uxWorldCommit(m.g, cfg, `${T('Remove')} ${name}`);
}
// "Save as prefab": the object as it is here (its texts and materials), into your library
function uxWorldSavePrefab(id) {
  const m = uxWorldModel(), it = m?.items.find(x => x.id === id);
  if (!it) return;
  const doc = m.st.doc, deps = uxLibDeps(doc, it.inst.scene);
  const scenes = structuredClone(deps.scenes), sc = scenes[it.inst.scene];
  delete sc.from;
  for (const [path, comps] of Object.entries(it.inst.overrides || {})) { // overrides baked in (one level, as they resolve)
    const ent = sc.entities?.[path];
    if (!ent || !comps || typeof comps !== 'object') continue;
    ent.components ||= {};
    for (const [c, props] of Object.entries(comps)) ent.components[c] = { ...(ent.components[c] || {}), ...structuredClone(props) };
  }
  const v = uxLibMine();
  const names = new Set(Object.values(v.items).map(x => uxWD.pickText(x.name, uxWLang())));
  let name = it.name, n = 2;
  while (names.has(name)) name = `${it.name} ${n++}`;
  const key = `p${Date.now().toString(36)}`;
  v.items[key] = { name, rev: 1, game: m.g.key, scene: it.inst.scene, scenes, assets: structuredClone(deps.assets), saved: new Date().toISOString() };
  const ok = uxLibSaveMine(v);
  uxLib.note = ok ? `${T('Saved in your library')}: ${name}` : T('Your library is full: delete something from it first.');
  uxLib.fresh = ok ? `mine:${key}` : null;
  uxSetTool('place'); // there it is, on your shelf
}
// the Place tool on the page: the ghost follows, a click places
document.addEventListener('pointermove', (e) => {
  if (state.uxTool !== 'place' || !uxLib.armed) return;
  const m = uxWD && uxWorldModel(), layer = m && document.querySelector(m.g.layer);
  if (!layer || !layer.contains(e.target)) { if (uxLib.ghost) uxLibGhost(null); return; }
  uxLibGhost(uxLibAt(m, e));
}, { passive: true });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.uxTool === 'place') { if (uxLib.armed) { uxLib.armed = null; uxLibGhost(null); uxLibRender(); } else uxSetTool('select'); } });
window.addEventListener('resize', () => { if (uxLib.open) uxLibRender(); });

// ── Import a scene from the draw engine (js/draw-import.js, schema §9) ──
// His scene.json, or one of his PNGs with the scene inside (the vmDc chunk), dropped on the library
// or picked with "Import a draw scene…", becomes one of your prefabs: the whole scene is the object, kept
// as it is (js/draw-import.js). The file stays in this browser's store (js/draw-store.js); the prefab
// names it. It runs where the game brings his engine (UX_DRAW_GAMES); its scripts are not run.
const UX_IMPORT_HEIGHT = 400; // sketch units his viewport is made tall (a kitchen is ~1000)
const uxImpInput = document.createElement('input');
uxImpInput.type = 'file';
uxImpInput.accept = '.json,.png,application/json,image/png';
uxImpInput.hidden = true;
document.body.appendChild(uxImpInput);
uxImpInput.addEventListener('change', () => { const f = uxImpInput.files?.[0]; uxImpInput.value = ''; if (f) uxLibImport(f); });
async function uxLibImport(file) {
  uxLib.notes = []; uxLib.fresh = null;
  let got = null, why = '';
  try {
    const store = await import(new URL('js/draw-store.js', document.baseURI).href);
    const json = await store.readDrawFile(file);
    if (!store.isDrawFile(json)) throw new Error('not-scene');
    // the file is kept in this browser's store; the prefab only names it and carries a thin outline
    const stored = await store.saveDrawFile(json, file.name);
    got = await store.loadDraw({ store: stored, name: file.name }, { height: UX_IMPORT_HEIGHT });
  } catch (e) { why = String(e?.message || ''); if (why !== 'no-scene' && why !== 'not-scene') console.warn('scene import:', e); }
  const doc = got?.doc;
  if (!doc || (uxWD.validateWorld(doc) || []).length) { uxLib.note = T(why === 'no-scene' ? 'That image has no scene inside.' : 'That file is not a scene from the draw editor.'); uxLib.notes = got?.notes || []; uxLibRender(); return; }
  const key = `m${Date.now().toString(36)}`, v = uxLibMine();
  const name = String(doc.name || file.name.replace(/\.[^.]+$/, '') || 'Imported');
  const scenes = structuredClone(doc.scenes);
  if (scenes[doc.root]) { scenes[doc.root].name = { es: name, en: name }; delete scenes[doc.root].stage; } // placed on a page, it has no stage of its own
  const notes = [...(got.notes || [])], bodies = scenes[doc.root]?.draw?.bodies || 0;
  if (bodies > 40) notes.push(`heavy: ${bodies} moving parts, it can slow the page down`);
  v.items[key] = { name, rev: 1, game: null, scene: doc.root, scenes, assets: {}, imported: { from: 'draw', file: file.name, notes }, saved: new Date().toISOString() };
  const ok = uxLibSaveMine(v);
  uxLib.note = ok ? `${T('Imported')}: ${name}` : T('Your library is full: delete something from it first.');
  uxLib.notes = ok ? notes : [];
  uxLib.fresh = ok ? `mine:${key}` : null;
  if (ok) uxLib.armed = `mine:${key}`; // ready to place
  uxLibRender();
}
uxLibPop.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); uxLibPop.classList.add('drop'); } });
uxLibPop.addEventListener('dragleave', () => uxLibPop.classList.remove('drop'));
uxLibPop.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; uxLibPop.classList.remove('drop'); if (!f) return; e.preventDefault(); uxLibImport(f); });

// ── The prefab editor (docs/editor-ux-proposal.md: "Objetos: de la biblioteca al prefab") ──
// Double-click an object (or right-click → Edit prefab): it opens alone on a sheet over the page.
// Its parts are listed; draw a part's shape (Draw / Erase, the same pen as the page), pick its
// material, write its texts and choose which of them show on the object. Back applies the change to
// every object made from it in this scene (one undo step, a patch in the game's cfg.world). A part's
// drawing is copied before it changes, so a drawing other prefabs share stays as it is.
const uxPf = { open: false, sid: null, scene: null, assets: null, orig: null, part: null, tool: 'select', live: null, dirty: false, pf: null, g: null, inst: null };
const uxPfEl = document.createElement('div');
uxPfEl.className = 'ux-pfe';
uxPfEl.hidden = true;
uxPfEl.setAttribute('role', 'dialog');
document.body.appendChild(uxPfEl);
const uxPfLoad = () => uxPf.pf ? Promise.resolve(uxPf.pf) : import(new URL('js/vendor/perfect-freehand.js', document.baseURI).href).then(m => (uxPf.pf = m));
const uxPfDoc = () => ({ ...uxPf.base, scenes: { ...uxPf.base.scenes, [uxPf.sid]: uxPf.scene, __pf: { entities: { o: { components: { instance: { scene: uxPf.sid, at: { x: 0, y: 0 } } } } } } }, assets: uxPf.assets, root: '__pf' });
// each part: its shapes in sketch units; drawing strokes keep their index (Erase removes them)
function uxPfParts() {
  const doc = uxPfDoc();
  let r;
  try { r = uxWD.resolveWorld(doc, { layout: 'wide', lang: uxWLang() }); } catch { r = { entities: [] }; }
  const parts = [];
  for (const [path, ent] of Object.entries(uxPf.scene.entities || {})) {
    const e = r.entities.find(x => x.path === `o/${path}`), c = ent.components || {};
    const m = e?.m || [1, 0, 0, 1, 0, 0], strokes = [], others = [];
    const dr = c.drawing && uxPf.assets[c.drawing.asset];
    (dr?.content?.strokes || []).forEach((s, i) => strokes.push({ i, pts: uxWD.strokePoints(s, 48).map(p => uxWD.matApply(m, p.x, p.y)), closed: Boolean(s.ellipse || s.closed) }));
    if (e) for (const poly of uxWorldShapes(doc, `o/${path}`, [-600, -600, 600, 600], { entities: [{ ...e, components: { ...e.components, drawing: undefined } }] })) if (poly.length > 1) others.push(poly);
    parts.push({ path, ent, m, strokes, others, name: uxWD.pickText(ent.name, uxWLang()) || path });
  }
  return parts;
}
function uxPfOpen(id) {
  const m = uxWorldModel(), it = m?.items.find(x => x.id === id);
  if (!it) return;
  const doc = m.st.doc, sid = it.inst.scene;
  uxPf.g = m.g; uxPf.sid = sid; uxPf.inst = id; uxPf.base = doc;
  uxPf.orig = structuredClone(doc.scenes[sid]);
  uxPf.scene = structuredClone(doc.scenes[sid]);
  uxPf.assets = structuredClone(doc.assets || {});
  uxPf.origAssets = new Set(Object.keys(uxPf.assets));
  uxPf.part = Object.keys(uxPf.scene.entities || {})[0] || null;
  uxPf.tool = 'select'; uxPf.live = null; uxPf.dirty = false; uxPf.open = true;
  uxPf.users = m.items.filter(x => x.inst.scene === sid).length;
  document.body.classList.add('ux-pfe-open');
  uxPfLoad().catch(() => {});
  uxPfRender();
}
function uxPfClose(apply) {
  if (!uxPf.open) return;
  if (apply && uxPf.dirty) uxPfApply();
  uxPf.open = false;
  document.body.classList.remove('ux-pfe-open');
  uxPfEl.hidden = true; uxPfEl.innerHTML = '';
}
// a patch from a to b: changed values replace, objects recurse, keys gone become null
function uxPfDiff(a, b) {
  const isO = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (!isO(a) || !isO(b)) return uxSame(a, b) ? undefined : structuredClone(b);
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!(k in b)) { out[k] = null; continue; }
    const d = k in a ? uxPfDiff(a[k], b[k]) : structuredClone(b[k]);
    if (d !== undefined) out[k] = d;
  }
  return Object.keys(out).length ? out : undefined;
}
// a patch over a patch: nulls are kept (they delete from the game's own document)
function uxPfMerge(p, q) {
  const isO = (v) => v && typeof v === 'object' && !Array.isArray(v);
  for (const [k, v] of Object.entries(q)) {
    if (isO(v) && isO(p[k])) uxPfMerge(p[k], v);
    else p[k] = structuredClone(v);
  }
  return p;
}
function uxPfApply() {
  const cfg = cfgNow(), gc = cfg[uxPf.g.key];
  if (!gc) return;
  const patch = {};
  const sd = uxPfDiff(uxPf.orig, uxPf.scene);
  if (sd) patch.scenes = { [uxPf.sid]: sd };
  const added = Object.fromEntries(Object.entries(uxPf.assets).filter(([k]) => !uxPf.origAssets.has(k) || !uxSame(uxPf.assets[k], uxPf.base.assets?.[k])));
  if (Object.keys(added).length) patch.assets = added;
  if (!Object.keys(patch).length) return;
  const next = uxWD.mergeWorld(uxPf.base, patch), errs = uxWD.validateWorld(next) || [];
  if (errs.length) { console.warn('prefab editor:', errs); return; }
  gc.world = uxPfMerge(gc.world && typeof gc.world === 'object' ? gc.world : {}, patch);
  // a prefab from your library: the library keeps the new version too
  const from = uxPf.scene.from;
  if (from?.library === 'mine') {
    const v = uxLibMine(), item = v.items[from.scene];
    if (item) {
      const rev = (item.rev || 1) + 1, sc = structuredClone(uxPf.scene);
      delete sc.from;
      item.scenes[item.scene] = sc; item.rev = rev;
      for (const [k, a] of Object.entries(added)) item.assets[k] = structuredClone(a);
      uxLibSaveMine(v);
      gc.world.scenes[uxPf.sid].from = { ...from, rev };
    }
  }
  uxWorldCommit(uxPf.g, cfg, `${T('Edit prefab')}: ${uxWD.pickText(uxPf.scene.name, uxWLang()) || uxPf.sid}`);
}
function uxPfRender() {
  if (!uxPf.open) return;
  const lang = uxWLang(), parts = uxPfParts(), part = parts.find(p => p.path === uxPf.part);
  const all = parts.flatMap(p => [...p.strokes.map(s => s.pts), ...p.others]).flat();
  let x0 = -100, y0 = -100, x1 = 100, y1 = 100;
  if (all.length) { x0 = Math.min(...all.map(p => p.x)); y0 = Math.min(...all.map(p => p.y)); x1 = Math.max(...all.map(p => p.x)); y1 = Math.max(...all.map(p => p.y)); }
  if (!uxPf.view || !uxPf.keepView) { const pad = Math.max(60, (x1 - x0) * 0.25, (y1 - y0) * 0.25); uxPf.view = [x0 - pad, y0 - pad, Math.max(240, x1 - x0 + 2 * pad), Math.max(180, y1 - y0 + 2 * pad)]; }
  const pl = (pts, closed) => `<polyline points="${pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}${closed && pts.length ? ` ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}` : ''}"/>`;
  const svgParts = parts.map(p => `<g class="ux-pfe-part${p.path === uxPf.part ? ' sel' : ''}" data-path="${esc(p.path)}">${p.strokes.map(s => `<g class="ux-pfe-stroke" data-i="${s.i}">${pl(s.pts, s.closed)}</g>`).join('')}${p.others.map(o => `<g class="ux-pfe-other">${pl(o, false)}</g>`).join('')}</g>`).join('');
  const c = part?.ent?.components || {};
  const mats = Object.entries(uxPf.assets).filter(([, a]) => a?.kind === 'material');
  const matName = c.material ? (uxWD.pickText(uxPf.assets[c.material.asset]?.name, lang) || c.material.asset) : T('None');
  const exposed = uxPf.scene.exposed || [];
  const slots = Object.entries(c.text?.slots || {});
  const slotRows = slots.map(([slot, v]) => {
    const on = exposed.some(x => x.path === uxPf.part && x.component === 'text' && x.prop === `slots.${slot}`);
    const bi = uxIsBi(v), langs = bi ? ['es', 'en'] : [uxSceneLang()];
    return `<div class="ux-pfe-slot" data-slot="${esc(slot)}">
      <div class="ux-pfe-slot-head"><span>${esc(slot)}</span><button type="button" class="ux-pfe-expose" data-slot="${esc(slot)}" aria-pressed="${on}" aria-label="${esc(T('Show on the object'))}" data-help="${esc(T('Show this text on the object, so it can be changed there (Objects → the object) without opening the prefab.'))}">${I(on ? 'eye' : 'eyeOff')}</button></div>
      ${langs.map(l => `<textarea rows="2" spellcheck="false" data-slot="${esc(slot)}" data-lang="${l}" placeholder="${l === 'es' ? 'Español' : 'English'}" data-help="${esc(T('The text this part writes. One per line where it takes several.'))}">${esc(uxAsLines(bi ? v[l] : v))}</textarea>`).join('')}
    </div>`;
  }).join('');
  const tool = (id, icon, label, keys, help) => `<button type="button" class="ux-pfe-tool" data-tool="${id}" aria-pressed="${uxPf.tool === id}" aria-label="${esc(T(label))}" data-help-title="${esc(T(label))} (${keys})" data-help="${esc(T(help))}">${I(icon)}</button>`;
  uxPfEl.innerHTML = `<div class="ux-pfe-bar">
      <button type="button" class="ux-pfe-back" data-act="back" data-help="${esc(T('Back to the scene. The change goes to every object made from this prefab here (Esc).'))}">${I('chevronRight')}<span>${esc(T('Back to the scene'))}</span></button>
      <input class="ux-pfe-name" value="${esc(uxWD.pickText(uxPf.scene.name, uxSceneLang()) || uxPf.sid)}" aria-label="${esc(T('Prefab name'))}" data-help="${esc(T('The prefab’s name, as the library and the objects list show it.'))}">
      <span class="ux-pfe-users" data-help="${esc(T('How many objects in this scene are made from this prefab: they all change.'))}">${esc(`${uxPf.users} ${T(uxPf.users === 1 ? 'object' : 'objects')}`)}</span>
      <span class="ux-pfe-sp"></span>
      <button type="button" data-act="discard" ${uxPf.dirty ? '' : 'disabled'} data-help="${esc(T('Close without keeping what you changed here.'))}">${I('x')}<span>${esc(T('Discard changes'))}</span></button>
    </div>
    <div class="ux-pfe-body">
      <div class="ux-pfe-tools">${tool('select', 'pointer', 'Select', 'V', 'Click a part to choose it.')}${tool('draw', 'pencil', 'Draw', 'D', 'Drag to draw a line on the chosen part (or on a new one).')}${tool('erase', 'eraser', 'Erase', 'Shift+E', 'Click a line, or drag across lines, to remove them.')}</div>
      <svg class="ux-pfe-svg tool-${uxPf.tool}" viewBox="${uxPf.view.map(v => v.toFixed(1)).join(' ')}" preserveAspectRatio="xMidYMid meet">${svgParts}<g class="ux-pfe-live"></g></svg>
      <div class="ux-pfe-side">
        <div class="ux-pfe-h" data-help="${esc(T('The parts this prefab is made of.'))}">${esc(T('Parts'))}</div>
        <div class="ux-pfe-parts">${parts.map(p => `<button type="button" class="ux-pfe-row" data-path="${esc(p.path)}" aria-pressed="${p.path === uxPf.part}" data-help="${esc(T('Choose this part. Right-click to remove it.'))}">${I(p.strokes.length ? 'pencil' : 'shapes')}<span>${esc(p.name)}</span></button>`).join('')}
          <button type="button" class="ux-pfe-row ux-pfe-add" data-act="addpart" data-help="${esc(T('A new part with nothing in it yet: draw its shape with Draw.'))}">${I('plus')}<span>${esc(T('New part'))}</span></button></div>
        ${part ? `<div class="ux-pfe-h">${esc(part.name)}</div>
        <div class="ux-pfe-field"><label data-help="${esc(T('What this part is made of: how it grabs, weighs and grips.'))}">${esc(T('Material'))}</label><button type="button" class="ux-pfe-mat" data-act="material" data-help="${esc(T('Pick the material this part is made of.'))}">${esc(matName)}${I('chevronDown')}</button></div>
        <div class="ux-pfe-field"><label data-help="${esc(T('Lines drawn on this part.'))}">${esc(T('Lines'))}</label><span>${part.strokes.length}</span>${part.strokes.length ? `<button type="button" data-act="clear" data-help="${esc(T('Remove every line of this part.'))}">${esc(T('Clear'))}</button>` : ''}</div>
        ${slots.length ? `<div class="ux-pfe-h" data-help="${esc(T('The texts this part writes. The eye shows a text on the object, so it can be changed there.'))}">${esc(T('Texts'))}</div>${slotRows}` : ''}` : ''}
      </div>
    </div>`;
  uxPfEl.hidden = false;
  uxPf.keepView = true;
}
function uxPfChanged() { uxPf.dirty = true; uxPfRender(); }
function uxPfOwnDrawing(path) { // the part's drawing, copied for this prefab before it changes
  const ent = uxPf.scene.entities[path];
  ent.components ||= {};
  const cur = ent.components.drawing?.asset;
  const mine = `${uxPf.sid}~${path}`;
  if (cur === mine && uxPf.assets[mine]) return uxPf.assets[mine];
  let id = mine, n = 2;
  while (uxPf.origAssets.has(id) && id !== cur) id = `${mine}-${n++}`;
  uxPf.assets[id] = { kind: 'drawing', content: { strokes: structuredClone(uxPf.assets[cur]?.content?.strokes || []) } };
  ent.components.drawing = { ...(ent.components.drawing || {}), asset: id };
  return uxPf.assets[id];
}
function uxPfNewPart() {
  const ents = (uxPf.scene.entities ||= {});
  let n = 1; while (ents[`part-${n}`]) n++;
  ents[`part-${n}`] = { name: { es: `Parte ${n}`, en: `Part ${n}` }, components: { transform: { pos: { x: 0, y: 0 } } } };
  uxPf.part = `part-${n}`;
  return uxPf.part;
}
const uxPfPt = (e) => { const svg = uxPfEl.querySelector('.ux-pfe-svg'), p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse()); return { x: q.x, y: q.y }; };
function uxPfStrokeAt(pt, onlyPart) {
  const tol = uxPf.view[2] / 120;
  let best = null, bd = tol;
  for (const p of uxPfParts()) {
    if (onlyPart && p.path !== onlyPart) continue;
    for (const s of p.strokes) for (let k = 1; k < s.pts.length; k++) {
      const a = s.pts[k - 1], b = s.pts[k], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / l2));
      const d = Math.hypot(pt.x - a.x - t * dx, pt.y - a.y - t * dy);
      if (d < bd) { bd = d; best = { path: p.path, i: s.i }; }
    }
  }
  return best;
}
function uxPfPartAt(pt) {
  const hit = uxPfStrokeAt(pt);
  if (hit) return hit.path;
  const tol = uxPf.view[2] / 80;
  for (const p of uxPfParts()) for (const o of p.others) if (o.some(q => Math.hypot(q.x - pt.x, q.y - pt.y) < tol)) return p.path;
  return null;
}
uxPfEl.addEventListener('pointerdown', (e) => {
  const svg = e.target.closest?.('.ux-pfe-svg');
  if (!svg || e.button !== 0) return;
  e.preventDefault();
  const pt = uxPfPt(e);
  if (uxPf.tool === 'select') { const p = uxPfPartAt(pt); if (p) { uxPf.part = p; uxPfRender(); } return; }
  svg.setPointerCapture(e.pointerId);
  uxPf.live = { id: e.pointerId, pts: [pt], gone: new Map() };
  if (uxPf.tool === 'erase') { const h = uxPfStrokeAt(pt); if (h) uxPf.live.gone.set(`${h.path}|${h.i}`, h); uxPfLiveDraw(); }
});
uxPfEl.addEventListener('pointermove', (e) => {
  const L = uxPf.live;
  if (!L || e.pointerId !== L.id) return;
  for (const s of (e.getCoalescedEvents?.() || []).length ? e.getCoalescedEvents() : [e]) {
    const pt = uxPfPt(s), last = L.pts[L.pts.length - 1];
    if (uxPf.tool === 'erase') {
      const n = Math.max(1, Math.ceil(Math.hypot(pt.x - last.x, pt.y - last.y) / (uxPf.view[2] / 300)));
      for (let k = 1; k <= n; k++) { const h = uxPfStrokeAt({ x: last.x + (pt.x - last.x) * k / n, y: last.y + (pt.y - last.y) * k / n }); if (h) L.gone.set(`${h.path}|${h.i}`, h); }
    }
    if (pt.x !== last.x || pt.y !== last.y) L.pts.push(pt);
  }
  if (!L.raf) L.raf = requestAnimationFrame(() => { L.raf = 0; uxPfLiveDraw(); });
});
function uxPfCentre(pts, live) {
  const sw = Math.max(2, uxPf.view[2] / 400) + 1, streamline = Math.min(0.74, Math.max(0.64, 0.64 + (sw - 9) / 7 * 0.1));
  if (!uxPf.pf) return pts;
  return uxPf.pf.getStrokePoints(pts.map(p => [p.x, p.y]), { size: sw, thinning: 0, streamline, smoothing: 0.62, simulatePressure: false, easing: (t) => t, last: !live }).map(s => ({ x: s.point[0], y: s.point[1] }));
}
function uxPfLiveDraw() {
  const L = uxPf.live, g = uxPfEl.querySelector('.ux-pfe-live');
  if (!L || !g) return;
  if (uxPf.tool === 'draw') { const P = uxPfCentre(L.pts, true); g.innerHTML = P.length > 1 ? `<polyline points="${P.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}"/>` : ''; }
  else uxPfEl.querySelectorAll('.ux-pfe-stroke').forEach(s => s.classList.toggle('gone', L.gone.has(`${s.parentElement.dataset.path}|${s.dataset.i}`)));
}
function uxPfUp(e) {
  const L = uxPf.live;
  if (!L || e.pointerId !== L.id) return;
  uxPf.live = null;
  if (uxPf.tool === 'draw') {
    const P = uxPfCentre(L.pts, false), len = P.reduce((a, p, i) => a + (i ? Math.hypot(p.x - P[i - 1].x, p.y - P[i - 1].y) : 0), 0);
    if (P.length < 2 || len < uxPf.view[2] / 200) { uxPfRender(); return; }
    const path = uxPf.part && uxPf.scene.entities[uxPf.part] ? uxPf.part : uxPfNewPart();
    const m = uxPfParts().find(p => p.path === path)?.m || [1, 0, 0, 1, 0, 0], inv = uxWD.matInvert(m);
    const gap = uxPf.view[2] / 400, keep = [P[0]];
    for (let i = 1; i < P.length - 1; i++) { const l = keep[keep.length - 1]; if (Math.hypot(P[i].x - l.x, P[i].y - l.y) >= gap) keep.push(P[i]); }
    keep.push(P[P.length - 1]);
    const dr = uxPfOwnDrawing(path);
    dr.content.strokes.push({ points: keep.map(p => { const q = uxWD.matApply(inv, p.x, p.y); return [Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10]; }), closed: false });
    uxPfChanged();
  } else if (uxPf.tool === 'erase' && L.gone.size) {
    const byPath = new Map();
    for (const h of L.gone.values()) { if (!byPath.has(h.path)) byPath.set(h.path, new Set()); byPath.get(h.path).add(h.i); }
    for (const [path, idx] of byPath) { const dr = uxPfOwnDrawing(path); dr.content.strokes = dr.content.strokes.filter((_, i) => !idx.has(i)); }
    uxPfChanged();
  } else uxPfRender();
}
uxPfEl.addEventListener('pointerup', uxPfUp);
uxPfEl.addEventListener('pointercancel', uxPfUp);
uxPfEl.addEventListener('click', (e) => {
  const tb = e.target.closest('.ux-pfe-tool');
  if (tb) { uxPf.tool = tb.dataset.tool; uxPfRender(); return; }
  const row = e.target.closest('.ux-pfe-row[data-path]');
  if (row) { uxPf.part = row.dataset.path; uxPfRender(); return; }
  const ex = e.target.closest('.ux-pfe-expose');
  if (ex) {
    const slot = ex.dataset.slot, list = (uxPf.scene.exposed ||= []);
    const k = list.findIndex(x => x.path === uxPf.part && x.component === 'text' && x.prop === `slots.${slot}`);
    if (k >= 0) list.splice(k, 1);
    else { const nm = uxPfParts().find(p => p.path === uxPf.part)?.name || uxPf.part; list.push({ path: uxPf.part, component: 'text', prop: `slots.${slot}`, label: { es: `${nm}: ${slot}`, en: `${nm}: ${slot}` } }); }
    uxPfChanged();
    return;
  }
  const a = e.target.closest('[data-act]');
  if (!a || a.disabled) return;
  const act = a.dataset.act;
  if (act === 'back') uxPfClose(true);
  else if (act === 'discard') uxPfClose(false);
  else if (act === 'addpart') { uxPfNewPart(); uxPf.tool = 'draw'; uxPfChanged(); }
  else if (act === 'clear') { uxPfOwnDrawing(uxPf.part).content.strokes = []; uxPfChanged(); }
  else if (act === 'material') {
    const r = a.getBoundingClientRect(), ent = uxPf.scene.entities[uxPf.part];
    const set = (asset) => { ent.components ||= {}; if (asset) ent.components.material = { ...(ent.components.material?.asset === asset ? ent.components.material : {}), asset }; else delete ent.components.material; uxPfChanged(); };
    uxOpenCtx(r.left, r.bottom + 4, [
      { head: 'Material' },
      { label: 'None', icon: ent.components?.material ? 'dot' : 'check', help: 'This part is made of nothing in particular.', run: () => set(null) },
      ...Object.entries(uxPf.assets).filter(([, x]) => x?.kind === 'material').map(([id, x]) => ({ label: uxWD.pickText(x.name, uxWLang()) || id, raw: true, icon: ent.components?.material?.asset === id ? 'check' : 'dot', run: () => set(id) }))
    ]);
  }
});
uxPfEl.addEventListener('contextmenu', (e) => {
  const row = e.target.closest('.ux-pfe-row[data-path]');
  if (!row) return;
  e.preventDefault();
  const path = row.dataset.path;
  uxOpenCtx(e.clientX, e.clientY, [
    { head: row.textContent.trim(), raw: true },
    { label: 'Remove this part', icon: 'trash', help: 'Take this part out of the prefab (and whatever shows it on the object).', run: () => {
      delete uxPf.scene.entities[path];
      uxPf.scene.exposed = (uxPf.scene.exposed || []).filter(x => x.path !== path);
      uxPf.scene.connections = (uxPf.scene.connections || []).filter(c => c.from?.entity !== path && c.to?.entity !== path);
      if (uxPf.part === path) uxPf.part = Object.keys(uxPf.scene.entities)[0] || null;
      uxPfChanged();
    } }
  ]);
});
let uxPfTextTimer = 0;
uxPfEl.addEventListener('input', (e) => {
  const ta = e.target.closest('textarea[data-slot]'), nm = e.target.closest('.ux-pfe-name');
  if (nm) { const l = uxSceneLang(), cur = uxPf.scene.name; uxPf.scene.name = uxIsBi(cur) ? { ...cur, [l]: nm.value } : { es: nm.value, en: nm.value }; uxPf.dirty = true; uxPfEl.querySelector('[data-act=discard]')?.removeAttribute('disabled'); return; }
  if (!ta) return;
  clearTimeout(uxPfTextTimer);
  uxPfTextTimer = setTimeout(() => {
    const slots = uxPf.scene.entities[uxPf.part]?.components?.text?.slots;
    if (!slots) return;
    const cur = slots[ta.dataset.slot], list = Array.isArray(cur) || Array.isArray(cur?.es) || Array.isArray(cur?.en);
    const parse = (v) => (list ? v.split('\n').filter(s => s.trim()) : v);
    if (uxIsBi(cur)) slots[ta.dataset.slot] = { ...cur, [ta.dataset.lang]: parse(ta.value) };
    else slots[ta.dataset.slot] = parse(ta.value);
    uxPf.dirty = true;
    uxPfEl.querySelector('[data-act=discard]')?.removeAttribute('disabled');
  }, 300);
});
// keys while it is open: V / D / Shift+E pick its tools, Esc goes back (the scene's shortcuts wait)
window.addEventListener('keydown', (e) => {
  if (!uxPf.open) return;
  const typing = e.target.closest?.('input, textarea');
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (typing) e.target.blur(); else uxPfClose(true); return; }
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.key === 'v' ? 'select' : e.key === 'd' ? 'draw' : (e.key === 'E' && e.shiftKey) ? 'erase' : null;
  e.stopImmediatePropagation();
  if (t) { e.preventDefault(); uxPf.tool = t; uxPfRender(); }
}, true);
// open it: double-click an object on the page, or its right-click menu
document.addEventListener('dblclick', (e) => {
  if (!state.worldPlacing || state.uxTool !== 'select' || !e.target.closest?.('.ux-world-layer')) return;
  const box = uxW.sel && uxWorldModel()?.items.find(x => x.id === uxW.sel)?.box, r = document.querySelector(uxWorldGame()?.layer || 'x')?.getBoundingClientRect();
  const inSel = box && r && e.clientX - r.left >= box.x0 - 4 && e.clientX - r.left <= box.x1 + 4 && e.clientY - r.top >= box.y0 - 4 && e.clientY - r.top <= box.y1 + 4;
  const id = uxWorldHit(e) || (inSel ? uxW.sel : null); // on its lines, or anywhere in the selected one's box
  if (id) { e.preventDefault(); e.stopPropagation(); uxPfOpen(id); }
}, true);

// ── The toolbar: one tool at a time on the page (docs/editor-ux-proposal.md) ──
// Select: paragraphs and objects can be picked and moved (in a game, the object handles are on).
// Play: the scene takes the mouse as a reader's would; no gizmos, handles or picks on the page.
// It stands on the left by default; drag its grip anywhere, or let go near an edge to dock it there.
const UX_TOOLS = [
  { id: 'select', icon: 'pointer', label: 'Select', key: 'toolSelect', help: 'Click a paragraph or an object to pick it, and drag its handles to move it.' },
  { id: 'play', icon: 'play', label: 'Play', key: 'toolPlay', help: 'Use the scene as a reader would, with the editor still open: no handles or gizmos on the page.' },
  { id: 'place', icon: 'shapes', label: 'Place', key: 'toolPlace', help: 'Open the library of objects; pick one and click the page to put it there. In games.' },
  { id: 'draw', icon: 'pencil', label: 'Draw', key: 'toolDraw', help: 'Drag on the page to draw a line in ink. The lines are kept in Scene → Ink drawing.',
    parts: 'Drag on the page: what you draw becomes a part that falls and collides. End where you began for a filled shape. With a drawing chosen, you draw on it.' },
  { id: 'brush', icon: 'brush', label: 'Brush', key: 'toolBrush', partsOnly: true, help: 'Drag on the page to paint solid mass; paint that touches a part joins it. Hold Shift (or use a pen’s eraser end) to rub out with the brush’s size.' },
  { id: 'erase', icon: 'eraser', label: 'Erase', key: 'toolErase', help: 'Click a drawn line, or drag across lines, to remove them.',
    parts: 'Drag over drawn shapes to rub out what you pass over; click one to take it away whole. The last shape takes the part with it.' },
  { id: 'fill', icon: 'bucket', label: 'Fill a shape', key: 'toolFill', partsOnly: true, help: 'Click a drawn shape to give it the brush colour, or an empty space closed in by shapes to fill it.' },
  { id: 'pick', icon: 'pipette', label: 'Pick a colour', key: 'toolPick', partsOnly: true, help: 'Click a drawn shape or a filled part to draw with its colour.' }
];
// in a scene made of parts (the Objects scene) Draw and Erase work on the parts themselves (js/draw-edit.js);
// the ink drawing keeps its own two buttons there, and has the page while neither of these is pressed ('ink')
const UX_PART_TOOLS = { draw: ['drawing', 'draw-on'], brush: ['brush'], erase: ['erase'], fill: ['fill'], pick: ['pick'] };
const uxHasParts = () => UX_DRAW_GAMES.some(k => pieceConfig?.[k]);
const uxIsGame = () => UX_WORLD_GAMES.some(g => pieceConfig?.[g.key]) || ['ingrown', 'tapeworm', 'mast', 'strand', 'zipper'].some(k => pieceConfig?.[k]);
const uxToolbar = document.createElement('div');
uxToolbar.id = 'uxToolbar';
uxToolbar.className = 'ux-toolbar';
uxToolbar.setAttribute('role', 'toolbar');
document.body.appendChild(uxToolbar);
function uxRenderToolbar() {
  const key = (k) => keyOf(k), parts = uxHasParts();
  uxToolbar.dataset.parts = parts;
  uxToolbar.setAttribute('aria-label', T('Tools'));
  uxToolbar.innerHTML = `<div class="ux-tb-grip" data-help="${esc(T('Drag to move the toolbar. Let go near an edge of the window to dock it there.'))}"></div>
    ${UX_TOOLS.filter(t => parts || !t.partsOnly).map(t => `<button type="button" class="ux-tb-tool" data-tool="${t.id}" aria-pressed="${state.uxTool === t.id}" aria-label="${esc(T(t.label))}" data-help-title="${esc(T(t.label))}${key(t.key) ? ` (${esc(key(t.key))})` : ''}" data-help="${esc(T((parts && t.parts) || t.help))}">${I(t.icon)}</button>`).join('')}
    ${parts ? `<button type="button" class="ux-tb-act" data-act="merge"${uxDxMergeable() ? '' : ' disabled'} aria-label="${esc(T('Merge shapes'))}" data-help-title="${esc(T('Merge shapes'))}${key('mergeShapes') ? ` (${esc(key('mergeShapes'))})` : ''}" data-help="${esc(T('Choose drawn parts (Shift-click for several), then this makes them one part; shapes of one colour that overlap become one shape.'))}">${I('merge')}</button>
    <div class="ux-tb-sep"></div>
    <button type="button" class="ux-tb-act" data-act="snap" aria-pressed="${uxDxSnapOn()}" aria-label="${esc(T('Snapping'))}" data-help-title="${esc(T('Snapping'))}${key('snap') ? ` (${esc(key('snap'))})` : ''}" data-help="${esc(T('A part you drag catches on the edges and middles of other parts and the middle of the page. Holding Ctrl (Cmd) while dragging does the opposite.'))}">${I('magnet')}</button>
    <button type="button" class="ux-tb-act" data-act="wires" aria-pressed="${uxDxWiresOn()}" aria-label="${esc(T('Show every wire'))}" data-help-title="${esc(T('Show every wire'))}${key('allWires') ? ` (${esc(key('allWires'))})` : ''}" data-help="${esc(T('Shows all the wires of the page at once: drag the dot of one to move it, or rest on the dot to read what it does.'))}">${I('wires')}</button>
    <button type="button" class="ux-tb-act" data-act="fit"${uxDx.on && uxDx.view && !uxDx.view.isFit() ? '' : ' disabled'} aria-label="${esc(T('Fit the page'))}" data-help-title="${esc(T('Fit the page'))}${key('fitPage') ? ` (${esc(key('fitPage'))})` : ''}" data-help="${esc(T('Puts the view back to the whole page. Ctrl (Cmd) with the wheel, or a pinch, zooms; hold Space and drag, or use two fingers, to move around.'))}">${I('fitPage')}</button>` : ''}
    <div class="ux-tb-sep"></div>
    <button type="button" class="ux-tb-act" data-act="undo" aria-label="${esc(T('Undo'))}" data-help-title="${esc(T('Undo'))} (${esc(key('undo'))})" data-help="${esc(T('Step back to the previous saved state.'))}">${I('undo')}</button>
    <button type="button" class="ux-tb-act" data-act="redo" aria-label="${esc(T('Redo'))}" data-help-title="${esc(T('Redo'))} (${esc(key('redo'))})" data-help="${esc(T('Step forward to the next saved state.'))}">${I('redo')}</button>`;
  uxSyncToolbarUndo();
  uxPlaceToolbar();
}
// snapping while parts are dragged (on unless turned off; kept in this browser)
const UX_SNAP_KEY = 'tirita.partsSnap';
function uxDxSnapOn() { try { return localStorage.getItem(UX_SNAP_KEY) !== '0'; } catch { return true; } }
state.uxDxToggleSnap = () => {
  const on = !uxDxSnapOn();
  try { localStorage.setItem(UX_SNAP_KEY, on ? '1' : '0'); } catch {}
  uxToolbar.querySelector('[data-act=snap]')?.setAttribute('aria-pressed', String(on));
  showToast(T(on ? 'Snapping on' : 'Snapping off'), 1600);
};
state.uxDxFitPage = () => uxDx.view?.fit();
// every wire of the page shown at once (off unless turned on; kept while this tab is open)
const UX_WIRES_KEY = 'tirita.partsWires';
function uxDxWiresOn() { try { return sessionStorage.getItem(UX_WIRES_KEY) === '1'; } catch { return false; } }
state.uxDxToggleWires = () => {
  if (!uxHasParts()) return;
  const on = !uxDxWiresOn();
  try { sessionStorage.setItem(UX_WIRES_KEY, on ? '1' : '0'); } catch {}
  uxToolbar.querySelector('[data-act=wires]')?.setAttribute('aria-pressed', String(on));
  if (on && state.uxTool !== 'select') uxSetTool('select'); // wires are drawn while the parts are edited
  uxDx.edit?.refresh();
  showToast(T(on ? 'Every wire is shown' : 'Only the chosen part’s wires are shown'), 1600);
};
const uxDxChosen = () => (uxDx.on && uxDx.edit && uxDx.sel ? uxDx.sel.ids : []);
const uxDxMergeable = () => { const ids = uxDxChosen(); return Boolean(ids.length && uxDx.edit.canMerge(ids)); };
state.uxDxMerge = () => {
  if (!uxHasParts()) return;
  const ids = uxDxChosen();
  if (uxDxMergeable()) uxDx.edit.merge(ids);
  else showToast(T('Choose the drawn parts to merge first (Shift-click for several).'), 4000);
};
function uxSyncToolbarUndo() {
  for (const [act, id] of [['undo', 'editorUndo'], ['redo', 'editorRedo']]) {
    const b = uxToolbar.querySelector(`[data-act=${act}]`), src = document.getElementById(id);
    if (b) b.disabled = Boolean(src?.disabled);
  }
}
for (const id of ['editorUndo', 'editorRedo']) {
  const src = document.getElementById(id);
  if (src) new MutationObserver(uxSyncToolbarUndo).observe(src, { attributes: true, attributeFilter: ['disabled'] });
}
const uxToolRetry = { t: 0, n: 0 };
const UX_TOOL_KEPT = 'tirita.partsTool'; // the tool in hand, kept for the tab: the editor's Undo loads the page again
const uxToolWas = (() => { try { return sessionStorage.getItem(UX_TOOL_KEPT); } catch { return null; } })();
function uxSetTool(tool) {
  const world = Boolean(uxWD && uxWorldGame());
  const worldScene = UX_WORLD_GAMES.some(g => pieceConfig?.[g.key]); // mounted or not (a remount must not drop Place)
  const parts = uxHasParts(), onParts = parts && UX_PART_TOOLS[tool];
  if (tool === 'ink' ? !parts || !UX_INK_TOOLS.includes(inkUi.tool) : !UX_TOOLS.some(t => t.id === tool && (parts || !t.partsOnly)) || (tool === 'place' && !worldScene)) tool = 'select';
  if (uxToolbar.dataset.parts !== String(parts)) uxRenderToolbar(); // the tools say what they do in this scene
  const pb = uxToolbar.querySelector('[data-tool=place]');
  if (pb) pb.hidden = !worldScene;
  state.uxTool = tool;
  for (const t of UX_TOOLS) document.body.classList.toggle(`ux-tool-${t.id}`, t.id === (tool === 'ink' ? inkUi.tool : tool));
  uxToolbar.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
  // in a game, Select is the object handles (the game doesn't take the mouse); Play gives the mouse back
  // (with the interface hidden the page is the reader's: the game keeps the mouse whatever the tool)
  const wantPlacing = (tool === 'select' || tool === 'place' || Boolean(onParts)) && !document.body.classList.contains('ui-hidden') && worldScene;
  const placing = wantPlacing && world;
  if (placing !== Boolean(state.worldPlacing)) uxWorldSetPlacing(placing);
  // the game is remounting (an object placed, a setting changed): try again once it is back
  clearTimeout(uxToolRetry.t);
  if (wantPlacing && !world && uxToolRetry.n++ < 60) uxToolRetry.t = setTimeout(() => uxSetTool(state.uxTool), 100);
  else if (world) uxToolRetry.n = 0;
  if ((tool === 'place') !== uxLib.open) uxLibOpen(tool === 'place');
  if (typeof uxDxSync === 'function' && (uxDx.edit || uxDrawRoot?.firstChild)) uxDxSync(); // the parts' own tools go with Select, Draw and Erase
  if (parts && editorIsOpen() && tool !== 'place' && tool !== 'ink') try { sessionStorage.setItem(UX_TOOL_KEPT, tool); } catch {}
  // Draw and Erase are the ink drawing's tools (Scene → Ink drawing); drawing in a scene without one adds it
  const ink = !parts && (tool === 'draw' || tool === 'erase');
  if (ink && !currentInk) {
    currentInk = defaultInkConfig();
    X.nameNextStep?.(T('Add ink drawing'));
    applyLiveEditorState();
    state.remountInk?.();
  }
  if (ink || (tool !== 'ink' && UX_INK_TOOLS.includes(inkUi.tool))) { uxBaseSetInkTool(ink ? tool : 'off'); renderInkPanel(); }
}
// chosen by the person: Select also puts down something waiting to be placed
state.uxSetTool = (tool) => { if (!uxHasParts() && UX_TOOLS.some(t => t.id === tool && t.partsOnly)) return; if (tool === 'select' && state.uxTool === 'select' && uxDx.armed) uxDxArm(null); uxSetTool(tool); };
// the ink panel's own Draw / Erase buttons move the toolbar too
const UX_INK_TOOLS = ['draw', 'erase'];
const uxBaseSetInkTool = setInkTool;
setInkTool = function (t) {
  uxBaseSetInkTool(t);
  if (uxHasParts()) { // its own buttons don't light the toolbar's pencil here: that one draws parts
    if (UX_INK_TOOLS.includes(t)) uxSetTool('ink'); else if (state.uxTool === 'ink') uxSetTool('select');
    return;
  }
  const want = UX_INK_TOOLS.includes(t) ? t : UX_INK_TOOLS.includes(state.uxTool) ? 'select' : state.uxTool;
  if (want && want !== state.uxTool) uxSetTool(want);
};
// Escape on the page puts the ink pencil down: a scene made of parts goes back to picking them
const uxInkToolOff = state.onInkToolOff;
state.onInkToolOff = () => { uxInkToolOff?.(); if (state.uxTool === 'ink') uxSetTool('select'); };
// hiding or showing the interface: hand the mouse back to the game, or the handles back to Select
let uxUiHidden = document.body.classList.contains('ui-hidden');
new MutationObserver(() => {
  const now = document.body.classList.contains('ui-hidden');
  if (now !== uxUiHidden) { uxUiHidden = now; if (state.uxTool) uxSetTool(state.uxTool); }
}).observe(document.body, { attributes: true, attributeFilter: ['class'] });
// a game opens ready to play (as it always did); a paragraph scene opens on Select, and so does a scene made of
// parts: they are there to be picked. After a reload (kept) it has the tool it had.
function uxDefaultTool(kept = false) {
  uxSetTool((kept && uxHasParts() && uxToolWas) || (uxIsGame() && !uxHasParts() ? 'play' : 'select'));
}
uxToolbar.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tool]');
  if (t) { state.uxSetTool(t.dataset.tool); return; }
  const a = e.target.closest('[data-act]');
  if (!a || a.disabled) return;
  if (a.dataset.act === 'merge') state.uxDxMerge();
  else if (a.dataset.act === 'snap') state.uxDxToggleSnap();
  else if (a.dataset.act === 'wires') state.uxDxToggleWires();
  else if (a.dataset.act === 'fit') state.uxDxFitPage();
  else document.getElementById(a.dataset.act === 'undo' ? 'editorUndo' : 'editorRedo')?.click();
});
// where it stands: { dock: 'left' | 'right' | 'float', x, y } (CSS px), remembered
const UX_TB_KEY = 'tirita.uxToolbar';
function uxToolbarPos() { try { return { dock: 'left', y: 60, ...JSON.parse(localStorage.getItem(UX_TB_KEY) || '{}') }; } catch { return { dock: 'left', y: 60 }; } }
function uxPlaceToolbar(pos = uxToolbarPos()) {
  const h = uxToolbar.offsetHeight || 140, w = uxToolbar.offsetWidth || 40;
  const y = Math.max(56, Math.min(innerHeight - h - 8, Number(pos.y) || 60));
  uxToolbar.dataset.dock = pos.dock;
  uxToolbar.style.top = `${y}px`;
  if (pos.dock === 'right') { uxToolbar.style.left = ''; uxToolbar.style.right = '16px'; }
  else { uxToolbar.style.right = ''; uxToolbar.style.left = `${pos.dock === 'float' ? Math.max(8, Math.min(innerWidth - w - 8, Number(pos.x) || 16)) : 16}px`; }
  uxPlaceToolOpts();
}
// what goes with the tool in hand, beside the toolbar: the brush while Draw draws parts; for something being
// placed or wired, what to do next, and a way to end it (there is no Escape under a finger)
const uxToolOpts = document.createElement('div');
uxToolOpts.id = 'uxToolOpts';
uxToolOpts.className = 'ux-toolopts';
uxToolOpts.hidden = true;
document.body.appendChild(uxToolOpts);
const UX_ARMED = {
  circle: ['circle', 'Click the page, or drag to size it.'], box: ['box', 'Click the page, or drag to size it.'], capsule: ['capsule', 'Click the page, or drag to size it.'],
  polygon: ['polygon', 'Click each corner; click the first one again to close it.'],
  line: ['line', 'Drag from end to end, or click each corner and then finish.'], rope: ['rope', 'Drag from end to end, or click each corner and then finish.'],
  point: ['point', 'Click the page.'], pin: ['pin', 'Click where two parts overlap, or on one part to pin it to the page.'],
  link: ['rod', 'Click one part, then the other.'], wire: ['wire', 'Click the part it should work.']
};
const uxHexOf = (c) => `#${[0, 1, 2].map(i => Math.round(Math.max(0, Math.min(1, Number(c?.[i]) || 0)) * 255).toString(16).padStart(2, '0')).join('')}`;
const uxHexTo = (hex) => [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) / 255 * 10000) / 10000);
function uxRenderToolOpts() {
  const pen = uxDx.mods?.pen, on = editorIsOpen() && Boolean(uxDx.edit) && state.worldPlacing;
  const brush = on && pen && uxDx.armed === 'brush', draw = on && pen && UX_PART_TOOLS.draw.includes(uxDx.armed), rub = on && pen && uxDx.armed === 'erase', paint = on && pen && (uxDx.armed === 'fill' || uxDx.armed === 'pick'), wait = on && UX_ARMED[uxDx.armed];
  const btn = (act, icon, label, help, more = '') => `<button type="button" data-opt="${act}" aria-label="${esc(T(label))}" data-help-title="${esc(T(label))}" data-help="${esc(T(help))}"${more}>${I(icon)}</button>`;
  let html = '';
  const lookButton = () => btn('look', 'palette', 'Show colours', 'On: the page is shown in its own colours. Off: everything is drawn in the page’s ink.', ` aria-pressed="${!uxDxInk()}"`);
  const colourField = (colour) => `<input type="color" data-brush="color" aria-label="${esc(T('Brush colour'))}" data-help-title="${esc(T('Brush colour'))}" data-help="${esc(colour)}">`;
  if (brush) {
    html = uxBrushOpts(pen, btn, colourField, lookButton);
  } else if (rub) {
    const W = pen.ERASER_WIDTHS, width = T('How wide the eraser is, in pixels on the screen.'), whole = pen.readEraser().whole;
    html = `${btn('whole', 'wholeOut', 'Erase whole shapes', 'On: a drag takes away every shape it crosses. Off: a drag rubs out only what it passes over.', ` aria-pressed="${whole}"`)}
      <span class="ux-to-width" data-help-title="${esc(T('Eraser width'))}" data-help="${esc(width)}"><input type="range" data-eraser="width" min="${W.min}" max="${W.max}" step="1" aria-label="${esc(T('Eraser width'))}"><output></output></span>`;
  } else if (paint) {
    html = `${colourField(T(uxDx.armed === 'fill' ? 'The colour a click fills with. Alt (Option) click picks it from the page.' : 'The colour last picked: what is drawn or filled next.'))}${lookButton()}`;
  } else if (draw) {
    const W = pen.BRUSH_WIDTHS, colour = T('The colour of what is drawn next. Alt (Option) click picks it from the page.'), width = T('How thick a line drawn next is, in pixels on the screen.');
    html = `${colourField(colour)}
      <span class="ux-to-width" data-help-title="${esc(T('Brush width'))}" data-help="${esc(width)}"><input type="range" data-brush="width" min="${W.min}" max="${W.max}" step="1" aria-label="${esc(T('Brush width'))}"><output></output></span>
      ${lookButton()}
      ${uxDxDrawing() ? btn('on', 'layers', 'Draw on the chosen drawing', 'On: strokes go onto the drawing that is chosen. Off: each stroke makes a new part.', ` aria-pressed="${uxDx.armed === 'draw-on'}"`) : ''}`;
  } else if (wait) {
    const [icon, hint] = wait;
    html = `${I(icon)}<span class="ux-to-hint">${esc(T(hint))}</span>${['polygon', 'line', 'rope'].includes(uxDx.armed) ? btn('finish', 'check', 'Finish it', 'Makes the part from the corners clicked so far.') : ''}${btn('cancel', 'x', 'Cancel', 'Puts this down and goes back to Select.')}`;
  }
  uxToolOpts.hidden = !html;
  uxToolOpts.classList.toggle('ux-brushopts', Boolean(brush));
  if (uxToolOpts.dxHtml !== html) { uxToolOpts.dxHtml = html; uxToolOpts.innerHTML = html; }
  if (brush) uxFillBrushOpts();
  if (draw || paint || brush) uxFillToolOpts();
  if (rub) { const w = uxToolOpts.querySelector('[data-eraser=width]'), now = pen.readEraser().width; w.value = now; uxToolOpts.querySelector('output').textContent = Math.round(now); }
  uxPlaceToolOpts();
}
function uxFillToolOpts() {
  const b = uxDx.mods.pen.readBrush(), c = uxToolOpts.querySelector('[data-brush=color]'), w = uxToolOpts.querySelector('[data-brush=width]');
  if (!c) return;
  if (document.activeElement !== c) c.value = uxHexOf(b.color);
  if (!w) return;
  w.value = b.width;
  uxToolOpts.querySelector('output').textContent = Math.round(b.width);
}
function uxPlaceToolOpts() {
  if (uxToolOpts.hidden) return;
  const bar = uxToolbar.getBoundingClientRect(), tool = (uxToolbar.querySelector('[aria-pressed=true]') || uxToolbar).getBoundingClientRect(), r = uxToolOpts.getBoundingClientRect();
  const right = bar.right + 6;
  uxToolOpts.style.left = `${Math.max(8, right + r.width <= innerWidth - 8 ? right : bar.left - r.width - 6)}px`;
  uxToolOpts.style.top = `${Math.max(8, Math.min(innerHeight - r.height - 8, tool.top + tool.height / 2 - r.height / 2))}px`;
}
/* ----- the Brush tool's kinds and settings (js/draw-pen.js keeps them) ----- */

// [kind, label, icon, help]
const UX_PAINT_KINDS = [
  ['marker', 'Marker', 'kindMarker', 'An even line with round ends.'],
  ['nib', 'Nib', 'kindNib', 'Thins where the stroke goes fast, with short tapers at both ends.'],
  ['long', 'Long brush', 'kindLong', 'Swells and thins a great deal, with a long thinning tail.'],
  ['chalk', 'Chalk', 'kindChalk', 'Square ends and no smoothing: every shake of the hand shows.'],
  ['leaf', 'Leaf', 'kindLeaf', 'Thin at both ends and full in the middle, however long the stroke.']
];
// [setting, label, help, step]
const UX_PAINT_FIELDS = {
  thinning: ['Thinning', 'How much speed or pressure changes the width. 0: even all along; below 0: faster is thicker.', 0.05],
  smoothing: ['Smoothing', 'How much the edges of the stroke are softened.', 0.05],
  streamline: ['Streamline', 'How much the stroke is steadied behind the pointer: more leaves out more of the hand’s shake.', 0.05],
  taperStart: ['Taper at the start', 'Over how many pixels the start of the stroke thins to a point. 0: none.', 5],
  taperEnd: ['Taper at the end', 'Over how many pixels the end of the stroke thins to a point. 0: none.', 5]
};
const UX_PAINT_EASINGS = [['linear', 'Linear'], ['easeIn', 'Ease in'], ['easeOut', 'Ease out'], ['easeInOut', 'Ease in-out']];
let uxBrushMore = false;
const uxPaintNum = (k, label, help, range) => `<input type="text" class="ux-to-num" data-number-input="true" inputmode="decimal" data-paint-num="${k}" aria-label="${esc(T(label))}" data-help-title="${esc(T(label))}" data-help="${esc(T(help))}">`;
function uxPaintRow(pen, k, more = '') {
  const [label, help, step] = UX_PAINT_FIELDS[k], [min, max] = pen.PAINT_RANGES[k];
  return `<span class="ux-to-name" data-help="${esc(T(help))}">${esc(T(label))}</span><input type="range" data-paint="${k}" min="${min}" max="${max}" step="${step}" aria-label="${esc(T(label))}" data-help-title="${esc(T(label))}" data-help="${esc(T(help))}">${uxPaintNum(k, label, help)}<span class="ux-to-ends">${more}</span>`;
}
function uxBrushOpts(pen, btn, colourField, lookButton) {
  const s = pen.readPaint(), [min, max] = pen.PAINT_RANGES.size;
  const size = 'How thick the brush is, in pixels on the screen at the page’s own size.';
  const flip = (k, icon, label, help) => btn(`flip-${k}`, icon, label, help, ` aria-pressed="${s[k]}"`);
  const main = `${UX_PAINT_KINDS.map(([k, label, icon, help]) => btn(`kind-${k}`, icon, label, help, ` aria-pressed="${s.kind === k}"`)).join('')}
    ${colourField(T('The colour of the paint. Alt (Option) click picks it from the page.'))}
    <span class="ux-to-width" data-help-title="${esc(T('Brush size'))}" data-help="${esc(T(size))}"><input type="range" data-paint="size" min="${min}" max="${max}" step="1" aria-label="${esc(T('Brush size'))}">${uxPaintNum('size', 'Brush size', size)}</span>
    ${lookButton()}${btn('more', 'sliders', 'More brush settings', 'Thinning, smoothing, tapers, ends and pressure.', ` aria-pressed="${uxBrushMore}" aria-expanded="${uxBrushMore}"`)}`;
  if (!uxBrushMore) return `<div class="ux-to-row">${main}</div>`;
  const rows = ['thinning', 'smoothing', 'streamline'].map(k => uxPaintRow(pen, k)).join('')
    + uxPaintRow(pen, 'taperStart', flip('wholeStart', 'taperWhole', 'Taper the whole stroke from the start', 'On: the start’s thinning runs over the whole stroke, however long.') + flip('roundStart', 'capRound', 'Round start', 'On: the stroke starts round. Off: it starts flat.'))
    + uxPaintRow(pen, 'taperEnd', flip('wholeEnd', 'taperWhole', 'Taper the whole stroke to the end', 'On: the end’s thinning runs over the whole stroke, however long.') + flip('roundEnd', 'capRound', 'Round end', 'On: the stroke ends round. Off: it ends flat.'));
  const easing = 'How pressure (or speed) turns into width: evenly, slowly at first, slowly at the end, or both.';
  return `<div class="ux-to-row">${main}</div><div class="ux-to-more">${rows}
    <span class="ux-to-name" data-help="${esc(T(easing))}">${esc(T('Easing of pressure'))}</span><select data-paint-easing aria-label="${esc(T('Easing of pressure'))}" data-help="${esc(T(easing))}">${UX_PAINT_EASINGS.map(([v, l]) => `<option value="${v}"${s.easing === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select>
    <span class="ux-to-ends">${flip('pen', 'penPressure', 'Pressure from the pen', 'On: a pen’s own pressure sets the width. Off, and always with a mouse or a finger: speed does.')}</span></div>`;
}
function uxFillBrushOpts() {
  const s = uxDx.mods.pen.readPaint();
  for (const el of uxToolOpts.querySelectorAll('[data-paint], [data-paint-num]')) {
    const v = s[el.dataset.paint || el.dataset.paintNum];
    if (el !== fieldInHand() || el.type === 'range') el.value = String(Math.round(v * 100) / 100);
  }
}
function uxKeepPaint(change) {
  uxDx.mods.pen.keepPaint(change);
  uxRenderToolOpts();
}
uxToolOpts.addEventListener('input', (e) => {
  const k = e.target.dataset.paint || e.target.dataset.paintNum;
  if (k && e.target.value.trim() !== '' && Number.isFinite(Number(e.target.value))) { uxDx.mods.pen.keepPaint({ [k]: Number(e.target.value) }); uxFillBrushOpts(); }
});
uxToolOpts.addEventListener('change', (e) => {
  if ('paintEasing' in e.target.dataset) uxKeepPaint({ easing: e.target.value });
  else if (e.target.dataset.paintNum) { e.target.blur(); uxFillBrushOpts(); }
});
uxToolOpts.addEventListener('keydown', (e) => { if (e.target.dataset.paintNum && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); e.stopPropagation(); e.target.blur(); } });
// a number field of the brush dragged sideways, as the editor's own are
uxToolOpts.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-paint-num]');
  if (!el || e.button !== 0) return;
  const k = el.dataset.paintNum, was = uxDx.mods.pen.readPaint()[k], step = UX_PAINT_FIELDS[k]?.[2] || 1, from = e.clientX;
  const fine = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
  let dragged = false;
  const move = (ev) => {
    if (!dragged && Math.abs(ev.clientX - from) < 4) return;
    dragged = true;
    ev.preventDefault();
    el.blur();
    uxDx.mods.pen.keepPaint({ [k]: was + Math.round((ev.clientX - from) / 8) * step * fine });
    uxFillBrushOpts();
  };
  const up = () => { for (const t of ['pointermove', 'pointerup', 'pointercancel']) window.removeEventListener(t, t === 'pointermove' ? move : up); };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
});
uxToolOpts.addEventListener('input', (e) => {
  if (e.target.dataset.eraser) { uxDx.mods.pen.keepEraser({ width: Number(e.target.value) }); uxToolOpts.querySelector('output').textContent = Math.round(uxDx.mods.pen.readEraser().width); return; }
  const k = e.target.dataset.brush;
  if (!k) return;
  uxDx.mods.pen.keepBrush(k === 'color' ? { color: [...uxHexTo(e.target.value), 1] } : { width: Number(e.target.value) });
  const shown = uxToolOpts.querySelector('output');
  if (shown) shown.textContent = Math.round(uxDx.mods.pen.readBrush().width);
});
uxToolOpts.addEventListener('change', (e) => { if (e.target.dataset.brush === 'color') { uxInkLookNote(); e.target.blur(); } uxDxRender(); }); // the panel shows the same brush
for (const type of ['input', 'change']) document.addEventListener(type, (e) => { if (e.target.dataset?.brush && !uxToolOpts.contains(e.target) && !uxToolOpts.hidden && uxDx.mods?.pen) setTimeout(uxFillToolOpts, 0); });
uxToolOpts.addEventListener('click', (e) => {
  const act = e.target.closest('[data-opt]')?.dataset.opt;
  if (act?.startsWith('kind-')) { uxDx.mods.pen.pickPaintKind(act.slice(5)); uxRenderToolOpts(); }
  else if (act?.startsWith('flip-')) uxKeepPaint({ [act.slice(5)]: !uxDx.mods.pen.readPaint()[act.slice(5)] });
  else if (act === 'more') { uxBrushMore = !uxBrushMore; uxRenderToolOpts(); }
  else if (act === 'cancel') uxDxArm(null);
  else if (act === 'finish') { if (!uxDx.edit?.finish()) showToast(T(uxDx.armed === 'polygon' ? 'Click at least three corners first.' : 'Click at least two corners first.')); }
  else if (act === 'whole') { uxDx.mods.pen.keepEraser({ whole: !uxDx.mods.pen.readEraser().whole }); uxRenderToolOpts(); }
  else if (act === 'on') uxDxArm(uxDx.armed === 'draw-on' ? 'drawing' : 'draw-on');
  else if (act === 'look') { uxDxLook(uxDxInk() ? 'original' : 'ink'); uxRenderToolOpts(); }
});
// the look, from the page. The panel's own button says which one shows and changes it: a file named by the
// address (?draw=…) plays in its own colours whatever the settings say, and moves into them at the first choice
const uxDxLookButton = () => document.querySelector('#objectsEditorRoot [data-ob="look"]');
const uxDxInk = () => (uxDxLookButton() ? uxDxLookButton().getAttribute('aria-pressed') === 'true' : pieceConfig?.objects?.look === 'ink');
function uxDxLook(look) {
  if (uxDxInk() === (look === 'ink')) return;
  X.nameNextStep?.(`${T('Look')} · ${T(look === 'ink' ? 'Ink' : 'Original')}`);
  uxDxLookButton()?.click();
}
function uxInkLookNote() { if (uxDxInk()) showToast(T('The page is in the Ink look, so colours do not show. Right-click the page → Look → Original to see them.'), 5000); }
uxToolbar.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.target.closest('.ux-tb-grip')) return;
  e.preventDefault();
  const r = uxToolbar.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
  uxToolbar.classList.add('dragging');
  uxToolbar.setPointerCapture(e.pointerId);
  const move = (ev) => uxPlaceToolbar({ dock: 'float', x: ev.clientX - dx, y: ev.clientY - dy });
  const up = (ev) => {
    uxToolbar.removeEventListener('pointermove', move);
    uxToolbar.removeEventListener('pointerup', up);
    uxToolbar.classList.remove('dragging');
    const x = ev.clientX - dx, y = ev.clientY - dy, w = uxToolbar.offsetWidth;
    const pos = x < 48 ? { dock: 'left', y } : x + w > innerWidth - 48 ? { dock: 'right', y } : { dock: 'float', x, y };
    try { localStorage.setItem(UX_TB_KEY, JSON.stringify(pos)); } catch {}
    uxPlaceToolbar(pos);
  };
  uxToolbar.addEventListener('pointermove', move);
  uxToolbar.addEventListener('pointerup', up);
});
window.addEventListener('resize', () => uxPlaceToolbar());
state.uxOnSetting?.((key) => { if (key === 'lang' || key === 'keys') uxRenderToolbar(); });
uxRenderToolbar();
uxSetTool('select');
setTimeout(() => { if (editorIsOpen()) uxDefaultTool(true); }, 0);

// ── Page → Lettering: the font, bold and ink a game scene's drawing is written in ──
// (config.style.fontFamily / bold / color; every canvas game reads them when it mounts)
const UX_GAMES = [['ingrown', 'remountIngrown'], ['tapeworm', 'remountTapeworm'], ['mast', 'remountMast'], ['pasta', 'remountPasta']];
const uxLetterRow = document.getElementById('uxLetteringRow');
const uxLetterFont = document.getElementById('sceneFontInput');
const uxLetterBold = document.getElementById('sceneBoldBtn');
const uxLetterInk = document.getElementById('sceneInkInput');
if (uxLetterBold && X.icon) { uxLetterBold.innerHTML = X.icon('bold', 'ux-btn-ico'); uxLetterBold.classList.add('ux-icon-only'); }
function uxSyncLettering() {
  if (!uxLetterRow) return;
  const cfg = pieceConfig || {};
  const games = UX_GAMES.filter(([k]) => cfg[k]);
  uxLetterRow.hidden = !games.length;
  if (!games.length) return;
  const s = cfg.style || {};
  if (document.activeElement !== uxLetterFont) uxLetterFont.value = s.fontFamily || '';
  uxLetterBold.setAttribute('aria-pressed', s.bold ? 'true' : 'false');
  uxLetterBold.hidden = !cfg.pasta; // only Spaghetti draws bold from here so far
  const ink = /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : '#4a4a4a';
  if (document.activeElement !== uxLetterInk) uxLetterInk.value = ink;
}
function uxCommitLettering(name, edit) {
  const cfg = cfgNow();
  cfg.style ||= {};
  edit(cfg.style);
  commitLive(cfg, name, { restart: false });
  for (const [k, fn] of UX_GAMES) if (pieceConfig?.[k]) state[fn]?.();
  uxSyncLettering();
}
uxLetterFont?.addEventListener('change', () => {
  const v = uxLetterFont.value.trim();
  if (v === (pieceConfig?.style?.fontFamily || '')) return;
  uxCommitLettering('Lettering font', (s) => { if (v) s.fontFamily = v; else delete s.fontFamily; });
});
uxLetterFont?.addEventListener('keydown', (e) => { if (e.key === 'Enter') uxLetterFont.blur(); });
uxLetterBold?.addEventListener('click', () => {
  const on = !pieceConfig?.style?.bold;
  uxCommitLettering(on ? 'Bold lettering' : 'Regular lettering', (s) => { if (on) s.bold = true; else delete s.bold; });
});
let uxInkTimer = 0;
uxLetterInk?.addEventListener('input', () => {
  clearTimeout(uxInkTimer);
  const v = uxLetterInk.value;
  uxInkTimer = setTimeout(() => { if (v !== pieceConfig?.style?.color) uxCommitLettering('Lettering ink', (s) => { s.color = v; }); }, 250);
});
uxSyncLettering();

// ── Number fields ────────────────────────────────────────────────────────────
// The fields drawn after boot (the game panels, the ink drawing, the inspector) become the same
// drag-to-change text fields as the rest (editor.js initEditorNumberInputs), and every number field
// takes a comma as the decimal point: "1,2" is stored as 1.2, never as NaN or a string.
function uxNumberize(root) {
  const list = root?.matches?.('input[type="number"]') ? [root] : [...(root?.querySelectorAll?.('input[type="number"]') || [])];
  for (const input of list) {
    input.dataset.numberInput = 'true';
    input.dataset.lastNumericValue = input.value || '';
    const step = input.getAttribute('step') || '';
    input.setAttribute('inputmode', step.includes('.') || step === 'any' ? 'decimal' : 'numeric');
    input.type = 'text';
  }
}
for (const root of [editorPanel, editorUtilityPanel].filter(Boolean)) {
  uxNumberize(root);
  new MutationObserver((recs) => { for (const r of recs) for (const n of r.addedNodes) if (n.nodeType === 1) uxNumberize(n); })
    .observe(root, { childList: true, subtree: true });
}
document.addEventListener('input', (e) => { // capture: before any panel reads the value
  const el = e.target;
  if (!(el instanceof HTMLInputElement) || el.dataset.numberInput !== 'true' || !el.value.includes(',')) return;
  const at = el.selectionStart;
  el.value = el.value.replace(/,/g, '.');
  try { el.setSelectionRange(at, at); } catch {}
}, true);

// ── Parts: what a draw scene is made of (docs/prefabs-schema.md §9) ──────────
// On the page js/draw-edit.js picks, moves and resizes them and adds shapes and joints; in the panel
// js/draw-inspector.js shows every component's values. An edit is the scene's patch in
// <game config>.world (js/draw-edits.js): one undo step, and the game takes it at once, without remounting.
function uxDxLoad() {
  return uxDx.mods ? Promise.resolve(uxDx.mods) : (uxDx.wait ||= Promise.all(['draw-edit', 'draw-inspector', 'draw-edits', 'draw-scenes', 'draw-pen', 'draw-marks', 'draw-view', 'draw-arrange', 'draw-scripts']
    .map(n => import(new URL(`js/${n}.js`, document.baseURI).href))).then(([edit, insp, edits, scenes, pen, marks, view, arrange, scripts]) => (uxDx.mods = { edit, insp, edits, scenes, pen, marks, view, arrange, scripts, views: scenes.createSceneViews() })));
}
function uxDxGame() {
  const g = uxWD ? uxWorldGame() : null;
  return g && UX_DRAW_GAMES.includes(g.key) && typeof g.inst.editScenes === 'function' ? g : null;
}
// every draw scene on the page as a view: copies folded into their part, the entered one seen from inside
function uxDxScenes(g) { try { const all = g.inst.editScenes() || []; return uxDx.mods ? uxDx.mods.views(all, uxDx.into) : all; } catch (e) { console.warn('draw tools:', e); return []; } }
// the scene being edited: the page's own unless another was chosen
function uxDxScene(g) { const all = uxDxScenes(g), into = uxDx.into; return (into && all.find(sc => sc.pageSceneId === into.sceneId && sc.path === into.path)) || all.find(sc => sc.sceneId === uxDx.scope && sc.path === uxDx.path) || all.find(sc => sc.sceneId === uxDx.scope) || all.find(sc => sc.own) || all[0] || null; }
// a scene placed more than once: its parts are edited on the copy that was picked last (the object `id` on the page)
function uxDxCopy(id) {
  const g = uxDx.edit && uxDxGame(), sc = g && uxDxScene(g);
  const it = sc && !sc.own && uxDxScenes(g).find(x => x.scenePath === id && x.sceneId === sc.sceneId);
  if (!it || it.path === sc.path) return;
  uxDx.path = it.path;
  uxDx.edit.setScope(it.sceneId, it.path);
  uxDxRender();
}
// the view a key names ('page' or 'page>scene'), also one that has been left since
function uxDxView(g, key) {
  const seen = uxDxScenes(g).find(x => x.sceneId === key);
  if (seen) return seen;
  const [page, scene] = String(key).split('>'), item = (g.inst.editScenes() || []).find(x => x.sceneId === page);
  return item ? uxDx.mods.scenes.sceneView(item, scene || item.root, item.toPx) : null;
}
// the patch of one of the page's draw scenes, whole: one undo step
function uxDxPut(sceneId, patch, name, marks = null) {
  const g = uxDxGame(), M = uxDx.mods;
  if (!g || !M) return;
  const cfg = cfgNow(), gc = cfg[g.key];
  if (!gc) return;
  const world = M.edits.writeDrawPatch(gc.world, sceneId, patch);
  if (world) gc.world = world; else delete gc.world;
  if (marks) { const was = uxDxAllMarks(), next = marks(was); if (JSON.stringify(next) !== JSON.stringify(was)) uxDxSetMarks(g, gc, next); } // the same step
  commitLive(cfg, name, { restart: false });
  g.inst.setWorld?.(world);
  requestAnimationFrame(() => requestAnimationFrame(uxDxSync));
}
// a change made in a view (its own patch). gone: parts deleted or new, which have no lock or hidden state
function uxDxWrite(key, patch, name, gone = []) {
  const g = uxDxGame(), view = g && uxDx.mods && uxDxView(g, key), M = view && uxDx.mods.scenes;
  // (parts deleted inside a scene take with them what copies said about them)
  if (view) uxDxPut(view.pageSceneId, M.dropLeftovers(view, M.wrapPatch(view, patch)), name, gone.length ? m => uxDx.mods.marks.forget(m, view.scene, gone) : null);
}
// one change to the scene as it is now (never to a copy read earlier)
function uxDxChange(key, name, change) {
  const g = uxDxGame(), sc = g && uxDxView(g, key);
  if (sc) uxDxWrite(key, change(sc, uxDx.mods.edits), name);
}
/* ----- locked and hidden while editing, and how the page is looked at ----- */
// which file the page plays: the view (and the browser's old locks and eyes) are remembered for it
const uxDxFileKey = () => { const g = uxDxGame(), src = g && pieceConfig?.[g.key]?.source; return `${sceneKeyNow()}|${new URLSearchParams(location.search).get('draw') || src?.url || src?.store || ''}`; };
// what is locked or hidden, by draw scene: the game's settings, else what the opened file came with
function uxDxAllMarks() {
  const g = uxDxGame(), M = uxDx.mods?.marks;
  return g && M ? M.readMarks(pieceConfig?.[g.key]?.marks ?? g.inst.fileMarks?.()) : {};
}
// (an empty one is kept only where the file has marks of its own, which would otherwise come back)
function uxDxSetMarks(g, gc, marks) {
  if (Object.keys(marks).length || Object.keys(g.inst.fileMarks?.() || {}).length) gc.marks = marks; else delete gc.marks;
}
function uxDxMarks(view) {
  const M = uxDx.mods?.marks;
  if (!M || !view) return null;
  const all = uxDxAllMarks();
  return { locked: M.getMarks(all, view.scene).locked, hidden: M.seenFrom(view.scenes, view.scene, all, 'hidden') };
}
// The browser's own locks and eyes of before are carried into the settings once. It is not an edit: no undo
// step, and the steps already in the list get them too, so that Undo does not take them away.
function uxDxCarry(g) {
  const M = uxDx.mods.marks, old = pieceConfig?.[g.key] && M.takeOld(`${uxDxFileKey()}|`);
  if (!old) return;
  flushLiveUndoStep();
  const source = JSON.stringify(pieceConfig[g.key].source ?? null), id = pieceConfig.id;
  const add = (str) => {
    let c = null;
    try { c = JSON.parse(str); } catch { return str; }
    const gc = c?.[g.key];
    if (!gc || c.id !== id || JSON.stringify(gc.source ?? null) !== source) return str;
    let marks = M.readMarks(gc.marks ?? g.inst.fileMarks?.());
    for (const sid of Object.keys(old)) for (const kind of M.KINDS) marks = M.setMarks(marks, sid, old[sid][kind] || [], kind, true);
    gc.marks = marks;
    return JSON.stringify(c);
  };
  const now = persistPieceConfig(add(localStorage.getItem('tirita.pieceConfig') || JSON.stringify(pieceConfig)));
  pieceConfig[g.key].marks = JSON.parse(now)[g.key].marks;
  if (currentObjects) currentObjects.marks = structuredClone(pieceConfig[g.key].marks);
  editorJson.value = JSON.stringify(pieceConfig, null, 2);
  if (lastUndoPushedStr) lastUndoPushedStr = add(lastUndoPushedStr);
  const ur = getUndoRedo();
  saveUndoRedo({ ...ur, past: ur.past.map(add), future: ur.future.map(add) });
}
// a place on the screen as a place in a page that is looked at zoomed or moved (js/draw-view.js)
state.pageViewPoint = p => (uxDx.view ? uxDx.view.toPage(p) : p);
// the view and the hidden parts go to the running page while the part tools are on, and come off with them
function uxDxDress(g) {
  if (!g || !uxDx.mods) return;
  g.inst.setView?.(uxDx.on && uxDx.view ? uxDx.view.matrix() : null);
  const hidden = new Set(), all = uxDx.on ? uxDxAllMarks() : null;
  if (uxDx.on) for (const item of g.inst.editScenes() || []) for (const id of uxDx.mods.marks.seenFrom(item.scenes, item.root, all, 'hidden')) hidden.add(item.prefix + id);
  g.inst.setHidden?.(hidden);
  uxDx.view?.dress(document.querySelector(g.layer), uxDx.on);
  const fit = uxToolbar.querySelector('[data-act=fit]');
  if (fit) fit.disabled = !uxDx.on || !uxDx.view || uxDx.view.isFit();
}
function uxDxMarked() {
  uxDxDress(uxDxGame());
  uxDx.edit?.refresh();
  uxDxRender();
}
// one undo step of the marks alone (the parts are not touched, so nothing is built again)
function uxDxMarkStep(change, name) {
  const g = uxDxGame(), cfg = g && cfgNow(), gc = cfg?.[g.key];
  if (!gc) return;
  const was = uxDxAllMarks(), next = change(was);
  if (JSON.stringify(next) === JSON.stringify(was)) return;
  uxDxSetMarks(g, gc, next);
  flushLiveUndoStep();
  commitLive(cfg, T(name), { restart: false });
  flushLiveUndoStep(); // its own step, however fast the next one follows
  uxDxMarked();
}
function uxDxMark(ids, kind, on) {
  const g = uxDxGame(), sc = g && uxDxScene(g);
  if (sc) uxDxMarkStep(m => uxDx.mods.marks.setMarks(m, sc.scene, ids, kind, on), kind === 'locked' ? (on ? 'Lock' : 'Unlock') : (on ? 'Hide' : 'Show'));
}
function uxDxShowAll(kind) {
  const g = uxDxGame(), sc = g && uxDxScene(g);
  if (!sc) return;
  // (every scene of the file: a part hidden inside a copy comes back too)
  uxDxMarkStep(m => [sc.scene, ...Object.keys(sc.scenes)].reduce((all, sceneId) => uxDx.mods.marks.clearKind(all, sceneId, kind), m), kind === 'hidden' ? 'Show all' : 'Unlock all');
}

/* ----- scenes inside a scene ----- */
// into a copy's scene, or back out of it (`stack`: the copies entered, outermost first)
function uxDxInto(stack, chosen = []) {
  const g = uxDxGame(), sc = g && uxDxScene(g);
  if (!sc) return;
  uxDx.into = stack.length ? { sceneId: sc.pageSceneId, path: sc.path, stack } : null;
  try { if (uxDx.into) sessionStorage.setItem('tirita.partsInside', JSON.stringify(uxDx.into)); else sessionStorage.removeItem('tirita.partsInside'); } catch {}
  const now = uxDxScene(g);
  uxDx.scope = now.sceneId; uxDx.path = now.path; uxDx.sel = null; uxDx.armed = null;
  if (UX_PART_TOOLS[state.uxTool]) uxSetTool('select');
  uxDx.edit?.arm(null);
  uxDx.edit?.setScope(now.sceneId, now.path);
  uxDxChoose(chosen);
}
const uxDxEnter = (id) => { const g = uxDxGame(), sc = g && uxDxScene(g); if (sc?.entities[id]?.components.instance) uxDxInto([...sc.chain.map(c => c.inst), id]); };
function uxDxLeave() {
  const g = uxDxGame(), sc = g && uxDxScene(g);
  if (sc?.chain.length) uxDxInto(sc.chain.slice(0, -1).map(c => c.inst), [sc.chain.at(-1).inst]);
}
function uxDxChoose(ids) {
  const g = uxDxGame(), sc = g && uxDxScene(g);
  uxDx.sel = sc && ids.length ? { sceneId: sc.sceneId, ids: [...ids] } : null;
  uxDx.edit?.refresh();
  uxDx.edit?.select(ids, { quiet: true });
  uxDxRender();
}
function uxDxMake(ids) {
  const g = uxDxGame(), sc = g && uxDxScene(g);
  if (!sc) return;
  const M = uxDx.mods.scenes, sceneId = `scene-${[...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('')}`;
  const made = M.makeScene(sc, ids, { sceneId, name: M.newSceneName(sc.scenes, T('Scene')) });
  if (made.error === 'fixed') return showToast(T('The camera and the walls stay on the page: no group was made.'), 5000);
  if (made.error === 'wired-into') return showToast(T('A wire runs into a copy among these parts and would stop working inside a group: take that wire away first.'), 5000);
  if (made.error === 'crossing') return showToast(T('A joint or a wire runs between a chosen part and one that stays: no group was made.'), 5000);
  if (made.error) return;
  const inside = Object.keys(made.patch.scenes?.[sceneId]?.entities || {});
  // (locks and eyes go into the new scene with their parts; the copy itself starts with neither)
  const K = uxDx.mods.marks;
  uxDxPut(sc.pageSceneId, made.patch, T(ids.length > 1 ? 'Group parts' : 'Make a scene'), m => K.forget(K.copyMarks(m, sc.scene, sceneId, inside.map(x => [x, x])), sc.scene, [...inside, made.id]));
  uxDxChoose([made.id]);
}
function uxDxApart(id) {
  const g = uxDxGame(), sc = g && uxDxScene(g);
  const done = sc && uxDx.mods.scenes.takeApart(sc, id);
  if (!done || done.error) return;
  // (a part may come out under a new name: its lock and hidden state go with it, in the order takeApart made them.
  // What held the whole copy holds each of its parts.)
  const inner = sc.entities[id].components.instance.scene, from = Object.keys(sc.scenes[inner]?.entities || {}).filter(x => sc.members[`${id}/${x}`]);
  const K = uxDx.mods.marks;
  uxDxPut(sc.pageSceneId, done.patch, T('Ungroup'), m => {
    let next = K.copyMarks(K.forget(m, sc.scene, done.ids), inner, sc.scene, from.map((x, i) => [x, done.ids[i]]));
    for (const kind of K.KINDS) if (K.getMarks(m, sc.scene)[kind].has(id)) next = K.setMarks(next, sc.scene, done.ids, kind, true);
    return K.forget(next, sc.scene, [id]);
  });
  uxDxChoose(done.ids);
}
function uxDxRename(sceneId, name) {
  const g = uxDxGame(), sc = g && uxDxScene(g), next = name.trim();
  if (!sc || !next || !sc.scenes[sceneId] || sc.scenes[sceneId].name === next) return;
  uxDxPut(sc.pageSceneId, uxDx.mods.scenes.renameScene(sc, sceneId, next), `${T('Rename scene')} · ${next}`);
}
/* ----- what a copy changes, and scenes nothing uses ----- */
// each of these is one undo step of its own, made at once
function uxDxStep(run) { flushLiveUndoStep(); run(); flushLiveUndoStep(); }
const uxDxMemberId = () => { const m = uxDx.member; return m && uxDx.sel?.ids.length === 1 && uxDx.sel.ids[0] === m.inst ? `${m.inst}/${m.rel}` : null; };
function uxDxChoosePart(rel) {
  uxDx.member = rel && uxDx.sel?.ids.length === 1 ? { sceneId: uxDx.sel.sceneId, inst: uxDx.sel.ids[0], rel } : null;
  uxDx.edit?.refresh();
  uxDxRender();
}
// the copy `inst` of a view with another `instance`
function uxDxCopyPut(sceneId, inst, instance, name) {
  uxDxStep(() => uxDxChange(sceneId, name, (now, E) => E.patchSet(now.patch, inst, { ...now.entities[inst].components, instance }, now.fileEntities)));
}
// a part inside a copy changed in the panel
function uxDxMember(sceneId, inst, rel, components, name) {
  const g = uxDxGame(), sc = g && uxDxView(g, sceneId), I = sc?.entities[inst]?.components.instance;
  if (!I) return;
  const M = uxDx.mods.scenes, was = M.memberOwn(sc.scenes, I, rel);
  if (!was) return;
  const done = M.editMember(sc.scenes, I, rel, uxDx.mods.edit.followDrives(was.own, components));
  if (done.error) {
    showToast(T(done.error === 'component' ? 'A copy cannot be without something its scene gives the part: take it away inside the scene, or ungroup the copy.' : 'A copy cannot leave empty a value that its scene sets.'), 5000);
    return uxDxRender();
  }
  uxDxCopyPut(sceneId, inst, done.instance, `${name} · ${T('in this copy')}`);
}
function uxDxReset(sceneId, inst, rel, component, prop) {
  const g = uxDxGame(), sc = g && uxDxView(g, sceneId), I = sc?.entities[inst]?.components.instance;
  if (I) uxDxCopyPut(sceneId, inst, uxDx.mods.scenes.resetMember(I, rel, component, prop), T(rel === undefined ? 'Reset all values' : 'Reset value'));
}
function uxDxApply(sceneId, inst, rel, component, prop) {
  const g = uxDxGame(), sc = g && uxDxView(g, sceneId);
  const done = sc && uxDx.mods.scenes.applyToScene(sc, inst, rel, component, prop, uxDx.mods.edit.followDrives);
  if (done?.patch) uxDxStep(() => uxDxPut(sc.pageSceneId, done.patch, T('Apply to the scene')));
}
function uxDxDeleteScenes(ids, all) {
  const g = uxDxGame(), sc = g && uxDxScene(g);
  const done = sc && uxDx.mods.scenes.deleteScenes(sc, ids);
  if (done?.patch) uxDxStep(() => uxDxPut(sc.pageSceneId, done.patch, T(all ? 'Delete unused scenes' : 'Delete scene')));
}
// the scenes of the file for the panel's list: in use or not, and where each is named
function uxDxSceneRows(sc, list) {
  if (!list.length) return [];
  const use = uxDx.mods.scenes.sceneUse(sc);
  return list.map(x => ({ id: x.id, name: x.name, used: use.used.has(x.id),
    where: Object.entries(use.where[x.id] || {}).map(([holder, n]) => ({ ...n, holder: holder === sc.root ? null : list.find(y => y.id === holder)?.name || T('Scene'), used: use.used.has(holder) })) }));
}
// The list of a copy's changes while one of its values is in hand (typed in, or its control dragged): that row stays where it
// is, also when the value is the scene's own again and so no longer a change. Without it the row would go from under the
// hand in the middle of a number. It goes when the field is let go (js/draw-inspector.js asks for the panel again then).
function uxDxListed(sc, id, changes) {
  const was = uxDx.listed, own = Boolean(was) && was.sceneId === sc.sceneId && was.inst === id;
  const row = own ? [...uxDrawRoot.querySelectorAll('[data-insp] .dx-change')].find(n => n.contains(document.activeElement) || n.querySelector('.tweaking')) : null;
  const [g, r] = row ? row.dataset.chg.split('.').map(Number) : [], at = row ? was.rows[g] : null, held = at?.rows[r];
  if (held && !held.added && !changes.find(x => x.rel === at.rel)?.rows.some(x => x.component === held.component && x.prop === held.prop)) {
    const m = uxDx.mods.scenes.memberOwn(sc.scenes, sc.entities[id].components.instance, at.rel);
    if (m?.base[held.component]) {
      const kept = { component: held.component, prop: held.prop, was: m.base[held.component][held.prop], now: m.own[held.component][held.prop], outside: false };
      const i = changes.findIndex(x => x.rel === at.rel);
      changes = i < 0 ? [...changes.slice(0, g), { rel: at.rel, ...m, rows: [kept] }, ...changes.slice(g)]
        : changes.map((x, k) => (k === i ? { ...x, rows: [...x.rows.slice(0, r), kept, ...x.rows.slice(r)] } : x));
    }
  }
  uxDx.listed = { sceneId: sc.sceneId, inst: id, rows: changes.map(x => ({ rel: x.rel, rows: x.rows.map(y => ({ component: y.component, prop: y.prop, added: Boolean(y.added) })) })) };
  return changes;
}
function uxDxSelect(sel, fromPage) {
  uxDx.sel = sel && sel.ids?.length ? { sceneId: sel.sceneId, ids: [...sel.ids] } : null;
  if (uxDx.sel && uxW.sel) { uxW.sel = null; uxDrawWorld(); uxRenderWorldPanel(); } // a part or an object, not both
  if (!fromPage) uxDx.edit?.select(uxDx.sel ? uxDx.sel.ids : [], { quiet: true });
  uxDxRender();
  uxRenderToolOpts();
}
// a tool of the page's taken up or put down, from the panel or from a menu: drawing by hand is the toolbar's Draw
// and Erase, something to place goes with Select
function uxDxArm(kind) {
  const tool = Object.keys(UX_PART_TOOLS).find(t => UX_PART_TOOLS[t].includes(kind)) || 'select';
  uxDx.armed = kind || null;
  if (state.uxTool !== tool) uxSetTool(tool);
  uxDxSync();
}
// is the one chosen part a drawing?
function uxDxDrawing() {
  const g = uxDxGame(), sc = g && uxDxScene(g), ids = uxDx.sel && sc && uxDx.sel.sceneId === sc.sceneId ? uxDx.sel.ids : [];
  return ids.length === 1 && Boolean(sc.entities[ids[0]]?.components.drawing);
}
// what the page's tools take up for the toolbar's tool: Draw draws on the one drawing chosen, else a new part
function uxDxAim() {
  const mine = uxHasParts() && UX_PART_TOOLS[state.uxTool];
  if (mine) { if (!mine.includes(uxDx.armed)) uxDx.armed = state.uxTool === 'draw' && uxDxDrawing() ? 'draw-on' : mine[0]; }
  else if (state.uxTool !== 'select' || Object.values(UX_PART_TOOLS).flat().includes(uxDx.armed)) uxDx.armed = null;
}
// the menu of a part, opened from its row in the panel's list
function uxDxMenu(id, x, y) {
  if (state.uxTool !== 'select') uxSetTool('select');
  uxDx.edit?.openMenu(id, x, y);
}
// what the right button offers on the empty page besides the parts' own
function uxDxPageItems() {
  const look = uxDxInk() ? 'ink' : 'original', can = Boolean(uxDxGame()?.inst.own?.());
  const save = (kind) => state.saveDrawCopy?.(kind)?.catch?.((e) => { console.warn('save a copy:', e); showToast(T(e?.code === 'sound-missing' ? 'A sound of this scene is not in this browser. Add it again, then save.' : 'The copy could not be saved.')); });
  return [
    { label: 'Look', icon: 'palette', help: 'Original: the file’s own colours, fills and background. Ink: the page’s ink, each shape as one line.', items: [
      { label: 'Original', icon: look === 'original' ? 'check' : 'droplet', help: 'The file’s own colours, fills and background.', run: () => uxDxLook('original') },
      { label: 'Ink', icon: look === 'ink' ? 'check' : 'pencil', help: 'Everything in the page’s ink, each shape as one line.', run: () => uxDxLook('ink') }
    ] },
    { label: 'Open a scene file…', icon: 'folder', help: 'Choose a scene file from this computer: a scene.json from the draw editor, or one of its pictures (a PNG with the scene inside).', run: () => uxDxFile.click() },
    { label: 'Save a copy', icon: 'download', disabled: !can, help: 'Downloads the page’s own scene as a file (copies of scenes placed on it are not included).', items: [
      { label: 'Scene file (scene.json)', icon: 'download', help: 'Downloads the page’s own scene, with your changes, as a scene.json the draw editor reads.', run: () => save('json') },
      { label: 'Picture with the scene inside (PNG)', icon: 'image', help: 'Downloads a picture of the scene as it is now, which can be opened again as the scene itself.', run: () => save('png') }
    ] },
    { label: 'Snapping', icon: uxDxSnapOn() ? 'check' : 'magnet', keys: keyOf('snap'), help: uxDxSnapOn() ? 'On: a dragged part catches on others. Click to turn it off.' : 'Off. Click to make a dragged part catch on others and on the middle of the page.', run: () => state.uxDxToggleSnap() },
    { label: 'Show every wire', icon: uxDxWiresOn() ? 'check' : 'wires', keys: keyOf('allWires'), help: uxDxWiresOn() ? 'On: all the wires of the page are shown. Click to show only the chosen part’s.' : 'Off: a wire shows while one of its ends is chosen. Click to show all of them at once.', run: () => state.uxDxToggleWires() },
    { label: 'Play', icon: 'play', keys: keyOf('toolPlay'), help: 'Lets the scene run. Select puts every part back where it starts.', run: () => uxSetTool('play') }
  ];
}
const uxDxFile = document.createElement('input');
uxDxFile.type = 'file';
uxDxFile.accept = '.json,.png,application/json,image/png';
uxDxFile.hidden = true;
document.body.appendChild(uxDxFile);
uxDxFile.addEventListener('change', () => { const f = uxDxFile.files?.[0]; uxDxFile.value = ''; if (f) state.openDrawFile?.(f).then(ok => { if (!ok) showToast(T('That file has no scene inside.')); }); });
// while the scene plays its parts are not there to pick: the right button says how to get at them
document.addEventListener('contextmenu', (e) => {
  if (state.uxTool !== 'play' || !editorIsOpen() || document.body.classList.contains('ui-hidden') || !uxHasParts()) return;
  const g = uxDxGame();
  if (!g || !e.target.closest?.(g.layer)) return;
  e.preventDefault(); e.stopPropagation();
  uxOpenCtx(e.clientX, e.clientY, [
    { label: 'Edit the parts', icon: 'pointer', keys: keyOf('toolSelect'), help: 'Stops the scene and takes the Select tool: every part is back where it starts, to pick and move.', run: () => uxSetTool('select') },
    { label: 'Restart', icon: 'restart', help: 'Put every object back where it starts', run: () => g.inst.restart?.() }
  ]);
}, true);
// the editor's colour field, opened at a point: one change when it is closed
function uxPickColour(x, y, color, done) {
  document.getElementById('uxColourAt')?.remove();
  const i = document.createElement('input');
  i.type = 'color'; i.id = 'uxColourAt'; i.className = 'ux-colour-at';
  i.value = uxHexOf(color);
  Object.assign(i.style, { left: `${Math.min(x, innerWidth - 20)}px`, top: `${Math.min(y, innerHeight - 20)}px` });
  document.body.appendChild(i);
  i.addEventListener('change', () => { i.remove(); done([...uxHexTo(i.value), Number(color?.[3] ?? 1)]); uxInkLookNote(); });
  i.click();
}
function uxDxRender() {
  if (!uxDrawRoot) return;
  const g = uxDx.mods && uxDxGame(), sc = g && uxDxScene(g);
  if (!sc) { if (uxDrawRoot.firstChild) uxDrawRoot.innerHTML = ''; return; }
  if (!uxDrawRoot.firstChild) uxDrawRoot.innerHTML = '<div class="ux-dx-parts"></div>';
  const mergeButton = uxToolbar.querySelector('[data-act=merge]');
  if (mergeButton) mergeButton.disabled = !uxDxMergeable();
  const M = uxDx.mods, all = uxDxScenes(g), names = new Map();
  for (const it of uxWorldInstances(g.st.doc)) if (!names.has(it.inst.scene)) names.set(it.inst.scene, it.name);
  const scenes = [];
  for (const x of all) if (!x.nested && !scenes.some(y => y.sceneId === x.sceneId)) scenes.push({ sceneId: x.sceneId, path: x.path, own: x.own, name: x.own ? T('This page') : names.get(x.sceneId) || x.sceneId });
  // the document's scenes by name: a copy cannot be of a scene that holds this one
  const list = M.scenes.sceneList(sc.scenes, sc.root, T('Scene'));
  const choices = { instance: list.filter(x => !M.scenes.sceneHolds(sc.scenes, x.id, sc.scene)), instantiator: list };
  const inside = sc.nested ? { id: sc.nested, name: list.find(x => x.id === sc.nested)?.plain || T('Scene') } : null;
  const states = {};
  for (const id of Object.keys(sc.entities)) { const st = M.edits.patchState(sc.patch, id, sc.fileEntities); if (st) states[id] = st; }
  const sel = uxDx.sel?.sceneId === sc.sceneId ? uxDx.sel.ids.filter(id => sc.entities[id]) : [];
  const assets = M.edits.applyAssets(sc.fileAssets, sc.patch); // this scene's own, with what the editor changed
  const numbers = X.afterRefreshHooks?.find(h => h.name === 'uxPrepareNumberInputs'); // new number fields get their fill and their drag hint at once
  M.scripts.registerScripts(g.inst.scriptInfo?.()?.scripts); // the scene's scripts are components of its parts
  const marks = uxDxMarks(sc), alignable = uxDx.on && sel.length > 1 && uxDx.edit ? uxDx.edit.alignable() : 0;
  M.insp.renderDrawParts(uxDrawRoot.firstChild, { scenes: sc.nested ? [] : scenes, inside, others: sc.elsewhere, scope: sc.sceneId, entities: sc.entities, selected: sel, settings: sc.settings, armed: uxDx.armed, states, assets, marks, alignable, sceneRows: uxDxSceneRows(sc, list) }, {
    T, menu: uxOpenCtx, icon: I, numbers, refresh: uxDxRender, confirm: (message, label) => showConfirm(message, label, true),
    scripts: (slot) => M.scripts.renderScripts(slot, sc.own && !sc.nested ? uxScriptHost : null),
    onPatch: (name, change) => uxDxChange(sc.sceneId, name, change),
    onSelect: (id, more) => uxDxSelect({ sceneId: sc.sceneId, ids: more ? (sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]) : sel.length === 1 && sel[0] === id ? [] : [id] }),
    onScope: (sceneId) => { uxDx.scope = sceneId; uxDx.path = null; uxDx.sel = null; uxDx.into = null; uxDx.edit?.setScope(sceneId); uxDxRender(); },
    onLeave: uxDxLeave, onRenameScene: uxDxRename, onMake: () => uxDxMake(sel),
    onArm: uxDxArm, onMenu: uxDxMenu,
    onDeleteScenes: uxDxDeleteScenes,
    onMark: uxDxMark, onShowAll: uxDxShowAll, onAlign: (how) => { uxDx.edit?.setScope(sc.sceneId); uxDx.edit?.align(how); },
    onSetting: (key, value, name) => uxDxChange(sc.sceneId, name, (now, E) => E.patchSetting(now.patch, key, value, now.fileSettings))
  });
  const id = sel.length === 1 ? sel[0] : null, sceneId = sc.sceneId;
  const box = uxDrawRoot.querySelector('[data-insp]'), sceneNames = Object.fromEntries(list.map(x => [x.id, x.plain]));
  const placed = id && sc.entities[id].components.instance;
  if (uxDx.member && (uxDx.member.sceneId !== sceneId || uxDx.member.inst !== id || !sc.members[`${id}/${uxDx.member.rel}`])) uxDx.member = null;
  // (a copy's own values may name the page's buttons and sensors, unless its scene has the name)
  const outer = sc.nested ? {} : Object.fromEntries(Object.entries(sc.entities).filter(([, e]) => e.components.onPress || e.components.sensor));
  const copy = placed && sc.scenes[placed.scene] ? { changes: uxDxListed(sc, id, M.scenes.copyChanges(sc, id)).map(x => ({ ...x, inner: { ...outer, ...x.inner } })),
    parts: Object.entries(sc.members).filter(([m, e]) => m.startsWith(`${id}/`) && !e.components.viewport).map(([m, e]) => ({ rel: m.slice(id.length + 1), components: e.components })) } : null;
  const member = uxDx.member && M.scenes.memberOwn(sc.scenes, placed, uxDx.member.rel);
  if (member) return uxDxRenderMember(box, sc, id, uxDx.member.rel, member, { list, outer, sceneNames, assets, numbers });
  M.insp.renderDrawInspector(box, id ? { sceneId, id, components: sc.entities[id].components, entities: { ...sc.entities, ...sc.members }, choices, sceneNames, assets, state: states[id] || '', armed: uxDx.armed, copy } : null, {
    T, menu: uxOpenCtx, ...(copy ? {
      onChoosePart: uxDxChoosePart, onMember: (rel, components, name) => uxDxMember(sceneId, id, rel, components, name),
      onReset: (rel, component, prop) => uxDxReset(sceneId, id, rel, component, prop), onApply: (rel, component, prop) => uxDxApply(sceneId, id, rel, component, prop),
      ...(uxDx.edit ? { onPickPart: () => { uxDx.edit.setScope(sceneId); uxDx.edit.pickPart(() => true, (picked) => { if (picked) uxDxChoosePart(picked.slice(id.length + 1)); }, id); } } : {})
    } : {}), icon: I, numbers, count: sel.length, refresh: uxDxRender,
    onChange: (components, name) => uxDxChange(sceneId, name, (now, E) => E.patchSet(now.patch, id, uxDx.mods.edit.followDrives((now.entities[id] || sc.entities[id]).components, components), now.fileEntities)),
    onRemove: () => { uxDx.sel = null; if (uxDx.edit?.remove) { uxDx.edit.setScope(sceneId); uxDx.edit.remove([id]); } else uxDxChange(sceneId, T('Delete part'), (now, E) => E.patchRemove(now.patch, id, now.fileEntities)); },
    onRestore: () => uxDxChange(sceneId, T('Back to the file’s own'), (now, E) => E.patchRestore(now.patch, id)),
    onEnter: () => uxDxEnter(id), onApart: () => uxDxApart(id), onRenameScene: uxDxRename,
    ...(uxDx.edit ? { onDuplicate: () => { uxDx.edit.setScope(sceneId); uxDx.edit.duplicate([id]); }, onPick: (filter, done) => uxDx.edit.pickPart(filter, done), onArm: uxDxArm, onRecolor: (layer, face, color) => { uxDx.edit.setScope(sceneId); uxDx.edit.recolor(id, layer, face, color); } } : {})
  });
}
// the inspector on a part inside a copy: what is changed here is that copy's own
function uxDxRenderMember(box, sc, inst, rel, m, { list, outer, sceneNames, assets, numbers }) {
  const M = uxDx.mods, sceneId = sc.sceneId, placed = sc.entities[inst].components.instance, set = placed.overrides?.[rel] || {};
  const changed = Object.fromEntries(Object.entries(set).map(([name, props]) => [name, m.base[name] ? Object.keys(props) : true]));
  const can = list.filter(x => !M.scenes.sceneHolds(sc.scenes, x.id, sc.scene) && !M.scenes.sceneHolds(sc.scenes, x.id, placed.scene));
  M.insp.renderDrawInspector(box, { sceneId, id: `${inst}/${rel}`, components: m.own, entities: { ...outer, ...m.inner }, choices: { instance: can, instantiator: list }, sceneNames, assets, state: '', armed: null, member: { rel, changed } }, {
    T, menu: uxOpenCtx, icon: I, numbers, count: 1, refresh: uxDxRender,
    onChange: (components, name) => uxDxMember(sceneId, inst, rel, components, name),
    onChoosePart: uxDxChoosePart,
    onResetMember: (component, prop) => uxDxReset(sceneId, inst, rel, component, prop),
    onApplyMember: (component, prop) => uxDxApply(sceneId, inst, rel, component, prop),
    ...(uxDx.edit ? { onPick: (filter, done) => uxDx.edit.pickPart(filter, done) } : {})
  });
}
// the scene's scripts (js/draw-scripts.js lists them; js/script-editor.js, fetched at the first use, writes them)
const uxScriptCode = () => import(new URL('js/script-editor.js', document.baseURI).href);
const uxScriptOwn = () => uxDxGame()?.inst.editScenes().find(x => x.path === '@draw') || null;
let uxScriptMod = null;
const uxScriptHost = {
  T, icon: I, menu: uxOpenCtx, toast: (message) => showToast(message, 5000), prompt: (message, value) => showPrompt(message, value),
  confirm: (message, label) => showConfirm(message, label, true),
  get es() { return es(); },
  get key() { return uxDxFileKey(); },
  info: () => uxDxGame()?.inst.scriptInfo?.() || null,
  item: uxScriptOwn,
  line: (name, stack) => (uxScriptMod ? uxScriptMod.errorLine(uxScriptHost.info(), name, stack) : (uxScriptCode().then(m => { uxScriptMod = m; uxDxRender(); }), 0)),
  run: (op, name) => uxScriptCode().then(m => { uxScriptMod = m; return m.runOp(uxScriptHost, op, name, op === 'jump' ? m.errorLine(uxScriptHost.info(), name, uxScriptHost.info()?.errors.get(name)?.stack) : 0); }),
  // one undo step of its own; the game takes it at once, and after Apply it plays
  commit(label, patch, { trust, play }) {
    const g = uxDxGame(), item = uxScriptOwn();
    if (!g || !item) return;
    flushLiveUndoStep();
    if (trust) g.inst.trustNext();
    uxDxPut(item.sceneId, patch, label);
    flushLiveUndoStep();
    if (play && state.uxTool === 'select') uxSetTool('play');
  }
};
window.addEventListener('tirita:scripts', () => { if (uxDx.mods) uxDxRender(); });
// with a part chosen, its keys are the tools' own (the shortcuts ask before running: Ctrl+D is not Duplicate paragraph then)
state.uxPageKeys = e => Boolean(e.target.closest?.('.sx-panel') || uxDx.edit?.takesKey?.(e)); // typing code: no shortcut
// the page's own tools: on with the Select tool in a game that runs draw scenes
function uxDxSync() {
  const g = uxDxGame(), host = g && document.querySelector(g.layer);
  const on = Boolean(host && state.worldPlacing && editorIsOpen() && (state.uxTool === 'select' || UX_PART_TOOLS[state.uxTool]));
  if (uxDx.armed === 'wire' && !uxDx.edit) uxDx.armed = null;
  uxDxAim();
  uxDx.on = on;
  if (uxDx.edit && uxDx.host !== host) { try { uxDx.edit.destroy(); } catch {} uxDx.edit = null; uxDx.host = null; if (uxDx.armed === 'wire') uxDx.armed = null; }
  if (!g) { uxDx.sel = null; uxDx.armed = null; uxDx.view?.dress(null, false); uxDxRender(); uxRenderToolOpts(); return; }
  if ((!editorIsOpen() || document.body.classList.contains('ui-hidden')) && !uxDx.edit) return; // nothing to show or pick with the editor shut or hidden
  if (!uxDx.mods) { uxDxLoad().then(uxDxSync).catch(e => console.warn('draw tools:', e)); return; }
  if (g.inst.debug?.().built) uxDxCarry(g); // (built: the file's own marks are read by then)
  // zoom and pan (js/draw-view.js): made before the tools, so that a pan is heard before they are
  uxDx.view ||= uxDx.mods.view.createDrawView({
    host: () => { const now = uxDxGame(); return now && document.querySelector(now.layer); },
    on: () => uxDx.on && Boolean(uxDx.edit), key: uxDxFileKey,
    page: () => container,
    dressed: () => {
      if (uxDx.said) return;
      uxDx.said = true;
      showToast(T('While the page is zoomed or moved, double-click a paragraph to retype it; it cannot be dragged or resized. Shift+1 goes back to 100%.'), 6000);
    },
    changed: () => { uxDxDress(uxDxGame()); uxDx.edit?.refresh(); },
    abort: () => uxDx.edit?.abort()
  });
  if (host && !uxDx.edit) { // made with the game (the panel's Delete goes through them); on the page only with Select
    uxDx.host = host;
    uxDx.edit = uxDx.mods.edit.createDrawEdit({ host, game: () => { const now = uxDxGame(); return now && { editScenes: () => uxDxScenes(now) }; }, api: {
      T, menu: uxOpenCtx, enter: uxDxEnter, leave: uxDxLeave, apart: uxDxApart, make: uxDxMake,
      member: uxDxMemberId, choosePart: uxDxChoosePart,
      marks: uxDxMarks, mark: uxDxMark, showAll: uxDxShowAll, snapping: uxDxSnapOn, allWires: uxDxWiresOn,
      view: () => uxDx.view.matrix(), zoomed: () => !uxDx.view.isFit(), fitPage: () => uxDx.view.fit(), fitKey: () => keyOf('fitPage'), note: (message) => showToast(T(message), 5000), keyLabel: (combo) => X.keyLabel?.(combo) || '',
      // each thing done on the page is its own undo step, however fast it follows the last
      write: (key, patch, name, gone) => { flushLiveUndoStep(); uxDxWrite(key, patch, name, gone); },
      // the page's own running scene, still while it is edited: a preview is laid on it and taken off again
      live: () => uxDxGame()?.inst.bodies?.().scene,
      // and what a drag shows of the parts meanwhile (null: the drag is over)
      drag: (d) => uxDxGame()?.inst.setDrag?.(d),
      // while a handle is dragged the panel's numbers follow it
      draft: (id, components) => uxDx.mods.insp.previewDrawInspector(uxDrawRoot?.querySelector('[data-insp]'), id, components),
      // where a marquee may start: not on a placed object or its handles (those are dragged)
      empty: (e) => !e.target.closest?.('[data-h]') && !uxWorldHit(e),
      onSelect: (sel) => uxDxSelect(sel, true),
      onArm: (kind) => { if (!uxDx.hush) uxDxArm(kind); },
      wake: () => { if (state.uxTool !== 'select') uxSetTool('select'); },
      inkLook: () => (uxDxInk() ? pieceConfig?.style?.color || '#4a4a4a' : null),
      page: uxDxPageItems, pickColour: uxPickColour, toolKey: (tool) => keyOf(tool === 'merge' ? 'mergeShapes' : UX_TOOLS.find(t => t.id === tool)?.key),
      brushed: () => { uxDxRender(); uxRenderToolOpts(); }, coloured: uxInkLookNote
    } });
    // a click that reaches the object handles under the tools picked no part
    host.addEventListener('pointerdown', (e) => { if (uxDx.sel && !e.shiftKey && e.target.closest?.('.ux-world-layer') && !e.target.closest('.dx-edit')) uxDxSelect(null); }, true);
    const entered = uxDx.into && uxDxScene(g);
    if (entered?.nested) { uxDx.scope = entered.sceneId; uxDx.path = entered.path; }
    if (uxDx.scope) uxDx.edit.setScope(uxDx.scope, uxDx.path || null);
    if (uxDx.sel) uxDx.edit.select(uxDx.sel.ids, { quiet: true });
  }
  if (uxDx.edit && uxDx.into) {
    const sc = uxDxScene(g);
    if (sc && sc.pageSceneId === uxDx.into.sceneId && sc.path === uxDx.into.path && sc.chain.length < uxDx.into.stack.length) {
      uxDx.into = sc.chain.length ? { ...uxDx.into, stack: sc.chain.map(c => c.inst) } : null;
      uxDx.scope = sc.sceneId; uxDx.edit.setScope(sc.sceneId, sc.path);
    }
  }
  uxDxDress(g);
  if (uxDx.edit) {
    uxDx.hush = true; // put down here because the tools go off, not by the person
    uxDx.edit.setActive(on);
    uxDx.hush = false;
    if (on) { uxDx.edit.refresh(); if ((uxDx.edit.armed() || null) !== (uxDx.armed || null)) uxDx.edit.arm(uxDx.armed); }
    else if (!UX_PART_TOOLS[state.uxTool]) uxDx.armed = null;
  }
  uxDxRender();
  uxRenderToolOpts();
}

// ── Keep everything current ──────────────────────────────────────────────────
let uxLastSel = -1;
function uxAfterRefresh() {
  uxStampTitles();
  uxAddDiceButtons();
  uxMarkLocks();
  uxSyncNote();
  if (uxLastSel !== selectedBlockIdx) { uxLastSel = selectedBlockIdx; uxMultiPre = null; }
  uxDrawMulti();
  uxDrawOrder();
  uxDrawNoteMarks();
  uxScheduleHealth();
  uxRenderList();
  uxSyncLettering();
  if (uxWD) { uxRenderWorldPanel(); if (state.worldPlacing) uxDrawWorld(); }
  if (state.uxTool) uxSetTool(state.uxTool); // a game may have mounted since: Select turns its handles on
  uxSyncTabs();
  uxDxSync();
}
X.afterRefreshHooks?.push?.(uxAfterRefresh);
// a game whose modules load after the page (the object scene) says when its page is built: its objects show up then
state.uxWorldRefresh = () => { if (uxWD) { uxRenderWorldPanel(); if (state.worldPlacing) uxDrawWorld(); } if (state.uxTool) uxSetTool(state.uxTool); uxSyncTabs(); uxDxSync(); };
if (typeof toggleEditor === 'function') {
  const baseToggle = toggleEditor;
  toggleEditor = function (...args) {
    const r = baseToggle.apply(this, args);
    setTimeout(() => { uxAfterRefresh(); if (editorIsOpen()) { uxBackupReminder(); uxDefaultTool(); } else uxWorldLeave(); }, 0);
    return r;
  };
}
uxAfterRefresh();
if (editorIsOpen()) uxBackupReminder();

Object.assign(X, { modal: uxModal, ask: uxAsk, commitLive, commitReload, findProblems: uxFindProblems, triggerSentence: uxTriggerSentence, multi: uxMulti, dice: uxDice, sectionKeys: UX_SECTION_KEYS, trashPut: uxTrashPut, pack: uxPack, unpack: uxUnpack, loadIntoCustom: uxLoadIntoCustom });

} catch (err) {
  console.error('editor-tools failed:', err);
}
