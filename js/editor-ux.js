// Friendlier editor: loaded by main.js and eval'd in the SAME scope as editor.js (appended to it),
// so everything editor.js declares (controls, applyLiveEditorState, renderPeelPoints…) is usable here.
// Wrapped in try/catch: a bug in this layer must never take the editor (or the page) down with it.
// Nothing here draws inside a scene for readers: every element is editor chrome, shown only while
// the editor is open.
try {

// ── small helpers ─────────────────────────────────────────────────────────────
const ux$ = (sel, root = document) => root.querySelector(sel);
const ux$$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const uxEditorOpen = () => document.body.classList.contains('editor-open');
const uxOpt = (key) => state.uxSettings?.[key] !== false; // editor-settings.js can switch these behaviours off
const uxEsc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function uxCurrentSceneKey() { return currentSceneKey(); }
// after editor.js re-renders the panel (block switch, load…), the layers below refresh themselves
const uxAfterRefreshHooks = [];
const uxBaseRefresh = refreshVisualEditor; // editor.js's own, without the hooks below
{
  refreshVisualEditor = function uxRefreshVisualEditor(...args) {
    const out = uxBaseRefresh.apply(this, args);
    for (const hook of uxAfterRefreshHooks) { try { hook(); } catch (e) { console.warn('editor-ux hook:', e); } }
    return out;
  };
}

// ── 1. Peel modes with pictures ──────────────────────────────────────────────
// Each mode is drawn as a 5×3 grid of letters (dots) and the order they come off: a line from the
// first letter (the big dot) fading as it goes. The native <select> stays (it holds the value and
// fires the change the editor listens to); a button + list with pictures sits in front of it.
const PEEL_ICON_COLS = 5, PEEL_ICON_ROWS = 3;
const pr = (...rows) => rows.flat();
const PEEL_MODE_ORDERS = {
  linear: { order: pr([0, 1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14]), lifts: [5, 10] },
  zigzag: { order: pr([0, 1, 2, 3, 4], [9, 8, 7, 6, 5], [10, 11, 12, 13, 14]) },
  spiral: { order: [0, 1, 2, 3, 4, 9, 14, 13, 12, 11, 10, 5, 6, 7, 8] },
  'spiral-center': { order: [8, 7, 6, 5, 10, 11, 12, 13, 14, 9, 4, 3, 2, 1, 0] },
  random: { order: [6, 13, 1, 10, 8, 3, 14, 5, 11, 0, 9, 4, 12, 2, 7], jumps: true },
  drunken: { order: [1, 0, 3, 2, 4, 8, 9, 6, 7, 5, 11, 10, 12, 14, 13] },
  outward: { order: [2, 7, 12, 1, 6, 11, 3, 8, 13, 0, 5, 10, 4, 9, 14], jumps: true },
  inward: { order: [0, 5, 10, 4, 9, 14, 1, 6, 11, 3, 8, 13, 2, 7, 12], jumps: true },
  'random-neighbors': { order: [0, 2, 1, 3, 5, 4, 6, 8, 7, 9, 11, 10, 13, 12, 14], lifts: [] },
  center: { order: [7, 6, 8, 5, 9, 4, 10, 3, 11, 2, 12, 1, 13, 0, 14], jumps: true },
  'random-walk': { order: [0, 1, 6, 5, 10, 11, 12, 7, 2, 3, 8, 13, 14, 9, 4] },
  'alternating-ends': { order: [0, 14, 1, 13, 2, 12, 3, 11, 4, 10, 5, 9, 6, 8, 7], jumps: true },
  'vowels-first': { order: [1, 4, 7, 11, 13, 0, 2, 3, 5, 6, 8, 9, 10, 12, 14], first: 5, jumps: true },
  'punctuation-last': { order: [0, 1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 4, 9, 14], last: 3, jumps: true },
  'odd-even': { order: [0, 2, 4, 6, 8, 10, 12, 14, 1, 3, 5, 7, 9, 11, 13], first: 8, jumps: true },
  // words: [0 1] [2 3 4] [5 6 7] [8 9] [10 11 12] [13 14]
  'first-letters': { order: [0, 2, 5, 8, 10, 13, 1, 3, 6, 9, 11, 14, 4, 7, 12], first: 6, jumps: true },
  // syllables (pairs): drawn as separate strokes, in order
  'syllables-in-order': { groups: [[0, 1], [2, 3, 4], [5, 6], [7, 8, 9], [10, 11], [12, 13, 14]] },
  'first-syllables': { groups: [[0, 1], [5, 6], [10, 11], [2, 3, 4], [7, 8, 9], [12, 13, 14]], first: 3 },
  'last-syllables': { groups: [[2, 3, 4], [7, 8, 9], [12, 13, 14], [0, 1], [5, 6], [10, 11]], first: 3 }
};
function peelModeIconSvg(mode, size = 1) {
  const spec = PEEL_MODE_ORDERS[mode] || PEEL_MODE_ORDERS.linear;
  const W = 34, H = 20, gx = 6.5, gy = 6.5, ox = 4, oy = 3.5;
  const pt = i => [ox + (i % PEEL_ICON_COLS) * gx, oy + Math.floor(i / PEEL_ICON_COLS) * gy];
  const ink = 'currentColor';
  let out = '';
  for (let i = 0; i < PEEL_ICON_COLS * PEEL_ICON_ROWS; i++) {
    const [x, y] = pt(i);
    out += `<circle cx="${x}" cy="${y}" r="1.15" fill="${ink}" opacity="0.32"/>`;
  }
  const strokes = spec.groups || [spec.order];
  const total = strokes.reduce((n, s) => n + s.length, 0);
  let k = 0;
  for (const stroke of strokes) {
    for (let j = 1; j < stroke.length; j++) {
      const [x1, y1] = pt(stroke[j - 1]), [x2, y2] = pt(stroke[j]);
      const t = (k + j) / total;
      const lifted = spec.lifts?.includes(j) && stroke === spec.order;
      const jump = spec.jumps && Math.hypot(x2 - x1, y2 - y1) > gx * 1.6;
      const op = (1 - t * 0.78).toFixed(2);
      if (lifted) continue;
      out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ink}" stroke-width="1.2" stroke-linecap="round" opacity="${op}"${jump ? ' stroke-dasharray="1.2 1.8"' : ''}/>`;
    }
    k += stroke.length;
  }
  // the first letters to come off are solid
  const firstCount = spec.first || 1;
  const flat = strokes.flat();
  for (let i = 0; i < firstCount && i < flat.length; i++) {
    const [x, y] = pt(flat[i]);
    out += `<circle cx="${x}" cy="${y}" r="${i === 0 ? 2.3 : 1.7}" fill="${ink}"/>`;
  }
  if (spec.last) {
    for (const i of flat.slice(-spec.last)) {
      const [x, y] = pt(i);
      out += `<circle cx="${x}" cy="${y}" r="1.7" fill="none" stroke="${ink}" stroke-width="0.9"/>`;
    }
  }
  return `<svg class="peel-mode-icon" viewBox="0 0 ${W} ${H}" width="${W * size}" height="${H * size}" aria-hidden="true">${out}</svg>`;
}
const PEEL_MODE_HELP = {
  linear: 'Letter after letter, line by line, like reading.',
  zigzag: 'Line by line, turning back at the end of each line (like a snake).',
  spiral: 'Round the edge of the paragraph and inwards.',
  'spiral-center': 'From the middle of the paragraph outwards, in a spiral.',
  random: 'Any letter, in no order at all.',
  drunken: 'Zigzag that stumbles: nearby letters swap places.',
  outward: 'From the centre column towards both margins, like opening a book.',
  inward: 'From both margins towards the centre column.',
  'random-neighbors': 'Reading order with small, local shuffles.',
  center: 'From the middle of the text towards its two ends.',
  'random-walk': 'Each next letter is the closest one still in place.',
  'alternating-ends': 'First letter, last letter, second, second-to-last… meeting in the middle.',
  'vowels-first': 'All the vowels first, then the consonants.',
  'punctuation-last': 'Everything except punctuation first; the commas and dots come off last.',
  'odd-even': 'Every other letter first, then the ones left between them.',
  'first-letters': 'The first letter of every word, then the second of every word, and so on.',
  'syllables-in-order': 'Syllable by syllable, in reading order.',
  'first-syllables': 'The first syllable of every word, then the rest.',
  'last-syllables': 'The last syllable of every word, then the rest.'
};
function initPeelModePicker() {
  const select = peelModeInput;
  if (!select || select.dataset.uxPicker) return;
  select.dataset.uxPicker = '1';
  const wrap = document.createElement('div');
  wrap.className = 'peel-mode-picker';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'peel-mode-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.dataset.help = 'The order the letters come off. Each picture shows a paragraph as dots and the path the peel takes: it starts at the big dot.';
  const list = document.createElement('div');
  list.className = 'peel-mode-list';
  list.setAttribute('role', 'listbox');
  list.hidden = true;
  for (const opt of select.options) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'peel-mode-option';
    item.dataset.value = opt.value;
    item.dataset.help = PEEL_MODE_HELP[opt.value] || '';
    item.innerHTML = `${peelModeIconSvg(opt.value)}<span>${uxEsc(opt.textContent)}</span>`;
    item.addEventListener('click', () => {
      list.hidden = true;
      if (select.value === opt.value) return;
      select.value = opt.value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
    });
    list.appendChild(item);
  }
  const sync = () => {
    const opt = select.options[select.selectedIndex];
    trigger.innerHTML = `${peelModeIconSvg(select.value)}<span>${uxEsc(opt?.textContent || select.value)}</span><span class="peel-mode-chevron" aria-hidden="true">▾</span>`;
    trigger.title = PEEL_MODE_HELP[select.value] || '';
    list.querySelectorAll('.peel-mode-option').forEach(b => b.classList.toggle('active', b.dataset.value === select.value));
  };
  // the list floats over the page (fixed), so the panel's edges never clip it
  const place = () => {
    const r = trigger.getBoundingClientRect();
    const w = Math.min(340, window.innerWidth - 16);
    list.style.width = `${w}px`;
    list.style.left = `${Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8))}px`;
    const below = window.innerHeight - r.bottom - 8, above = r.top - 8;
    const h = Math.min(320, Math.max(below, above));
    list.style.maxHeight = `${h}px`;
    list.style.top = below >= Math.min(320, above) ? `${r.bottom + 3}px` : `${Math.max(8, r.top - 3 - Math.min(h, list.scrollHeight))}px`;
  };
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    list.hidden = !list.hidden;
    if (!list.hidden) { place(); list.querySelector('.active')?.scrollIntoView({ block: 'nearest' }); }
  });
  document.addEventListener('pointerdown', (e) => { if (!wrap.contains(e.target) && !list.contains(e.target)) list.hidden = true; }, true);
  window.addEventListener('resize', () => { list.hidden = true; });
  editorPanel.querySelector('#editorTools')?.addEventListener('scroll', () => { list.hidden = true; }, { passive: true });
  select.classList.add('peel-mode-native');
  select.after(wrap);
  wrap.append(trigger);
  document.body.appendChild(list);
  // values set in code (refreshVisualEditor) don't fire events: follow them
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  Object.defineProperty(select, 'value', {
    configurable: true,
    get() { return desc.get.call(this); },
    set(v) { desc.set.call(this, v); sync(); }
  });
  select.addEventListener('change', sync);
  sync();
}
initPeelModePicker();

// ── 2. Click the page to pick a block; double-click to edit its text in place ───
// A click (no drag) on a paragraph selects it in the editor and flashes its outline. Dragging a
// loose letter, a tie, a stroke or an authoring tool keeps working as before: those start a drag
// at pointerdown, and a pointer that started a drag never picks.
function uxPointInContainer(e) {
  const p = { x: e.clientX - frameViewport.containerLeft, y: e.clientY - frameViewport.containerTop };
  return state.pageViewPoint?.(p) || p; // the Objects editor zoomed or moved
}
function uxBlockAtPoint(x, y, pad = 8) {
  let best = -1, bestArea = Infinity;
  for (let i = 0; i < blockRanges.length; i++) {
    if (!blockRanges[i] || blockRanges[i].end < blockRanges[i].start) continue;
    const b = getRenderedBlockBounds(i);
    if (!b || !Number.isFinite(b.left) || !(b.width > 0)) continue;
    if (x < b.left - pad || x > b.right + pad || y < b.top - pad || y > b.bottom + pad) continue;
    // in a group only the shown member is pickable (the others are ghosts or hidden)
    const gi = state.getBlockGroupInfo?.(i);
    if (gi && gi.indices.length > 1) {
      const sel = state.getBlockGroupInfo?.(selectedBlockIdx);
      const inSelected = sel && sel.anchorIdx === gi.anchorIdx;
      if (inSelected ? i !== selectedBlockIdx : i !== gi.anchorIdx) continue;
    }
    const area = b.width * b.height;
    if (area < bestArea) { best = i; bestArea = area; }
  }
  return best;
}
function uxFlashSelectedBlock() {
  blockOverlay.classList.remove('ux-flash');
  void blockOverlay.offsetWidth; // restart the animation
  blockOverlay.classList.add('ux-flash');
  const row = blockSelect.closest('.editor-row');
  row?.classList.remove('ux-flash-row'); void row?.offsetWidth; row?.classList.add('ux-flash-row');
}
function uxSelectBlock(idx, { flash = true } = {}) {
  if (idx < 0 || idx >= blockRanges.length) return;
  if (idx !== selectedBlockIdx) {
    selectedBlockIdx = idx; state.selectedBlockIdx = idx;
    refreshVisualEditor(undefined, { allowNonAnchor: true });
  }
  if (flash) uxFlashSelectedBlock();
}
state.uxSelectBlock = uxSelectBlock;
const uxPicks = new Map(); // pointerId → { x, y, t }
function uxAnyDragFor(pointerId) {
  return drags.has(pointerId) || peelStrokeDrags.has(pointerId) || loosePartDrags.has(pointerId)
    || physicsPropDrags.has(pointerId) || Boolean(tieNodeDrags?.has(pointerId)) || Boolean(tangledLineDrags?.has(pointerId));
}
container.addEventListener('pointerdown', (e) => {
  // runs after the engine's own pointerdown (registered earlier): a started drag wins
  if (!uxEditorOpen() || e.button !== 0 || isCanvasAuthoringToolActive() || (state.uxTool && state.uxTool !== 'select')) return;
  if (e.target.closest?.('button, a, input, textarea, select, .ux-handle, .ux-inline-editor')) return;
  if (uxAnyDragFor(e.pointerId)) return;
  uxPicks.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
});
window.addEventListener('pointerup', (e) => {
  const pick = uxPicks.get(e.pointerId);
  uxPicks.delete(e.pointerId);
  if (!pick || !uxEditorOpen() || !uxOpt('clickPick')) return;
  if (Math.hypot(e.clientX - pick.x, e.clientY - pick.y) > 5 || performance.now() - pick.t > 600) return;
  const p = uxPointInContainer(e);
  const idx = uxBlockAtPoint(p.x, p.y);
  if (e.shiftKey && state.uxMultiToggle && idx >= 0) { state.uxMultiToggle(idx); return; }
  if (idx >= 0) state.uxClearMulti?.();
  if (idx >= 0 && idx !== selectedBlockIdx) uxSelectBlock(idx);
});
window.addEventListener('pointercancel', (e) => uxPicks.delete(e.pointerId));

// In-place text editing: double-click a paragraph → a text box over it with its words (BBCode
// included). Enter saves, Shift+Enter is a new line, Esc cancels, clicking away saves.
let uxInlineEditor = null;
function uxCloseInlineEditor(save) {
  const ed = uxInlineEditor;
  if (!ed) return;
  uxInlineEditor = null;
  const { box, blockIdx, original } = ed;
  const text = box.value;
  box.remove();
  if (!save || text === original) return;
  if (blockIdx !== selectedBlockIdx) uxSelectBlock(blockIdx, { flash: false });
  blockText.value = text;
  blockText.dispatchEvent(new Event('input', { bubbles: true }));
  maybePushUndo(localStorage.getItem('tirita.pieceConfig'));
}
function uxOpenInlineEditor(blockIdx) {
  uxCloseInlineEditor(true);
  const blocks = getEditableBlocks(getMutableConfigFromEditor());
  const block = blocks[blockIdx];
  if (!block) return;
  uxSelectBlock(blockIdx, { flash: false });
  const b = getRenderedBlockBounds(blockIdx);
  const box = document.createElement('textarea');
  box.className = 'ux-inline-editor';
  box.spellcheck = false;
  box.value = block.text || '';
  const scale = Number(textBlocks[blockIdx]?.transform?.scale || 1);
  box.style.left = `${b.left - 8}px`;
  box.style.top = `${b.top - 8}px`;
  box.style.width = `${Math.max(220, b.width + 16)}px`;
  box.style.minHeight = `${Math.max(60, b.height + 16)}px`;
  box.style.fontFamily = quoteFontFamily(textBlocks[blockIdx]?.style?.fontFamily || 'EB Garamond');
  box.style.fontSize = `${Math.max(12, Number.parseFloat(baseFontSize) * scale)}px`;
  box.title = 'Enter saves · Shift+Enter new line · Esc cancels';
  box.addEventListener('pointerdown', ev => ev.stopPropagation());
  box.addEventListener('keydown', ev => {
    ev.stopPropagation();
    if (ev.key === 'Escape') { ev.preventDefault(); uxCloseInlineEditor(false); }
    else if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); uxCloseInlineEditor(true); }
  });
  box.addEventListener('blur', () => setTimeout(() => { if (uxInlineEditor?.box === box) uxCloseInlineEditor(true); }, 0));
  const grow = () => { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; };
  box.addEventListener('input', grow);
  container.appendChild(box);
  uxInlineEditor = { box, blockIdx, original: box.value };
  grow();
  box.focus();
  box.setSelectionRange(box.value.length, box.value.length);
}
container.addEventListener('dblclick', (e) => {
  if (!uxEditorOpen() || isCanvasAuthoringToolActive() || !uxOpt('dblEdit') || (state.uxTool && state.uxTool !== 'select')) return;
  if (e.target.closest?.('button, a, input, textarea, select, .ux-handle')) return;
  const p = uxPointInContainer(e);
  const idx = uxBlockAtPoint(p.x, p.y);
  if (idx < 0) return;
  e.preventDefault();
  uxOpenInlineEditor(idx);
});

// ── 3. Show only what the paragraph uses ─────────────────────────────────────
// A section with something switched on gets a dot on its title. When you pick another paragraph,
// optional sections it doesn't use fold away (click the title to open one); sections it uses open.
const uxChecked = el => Boolean(el?.checked);
const UX_SECTION_USE = {
  dynamics: { collapse: true, used: () => uxChecked(dragHintInput) || uxChecked(eraseCompletedInput) || uxChecked(blockHiddenToggle) || uxChecked(timedBtnEnabled) || Number(groupNextInput?.value) > 0 },
  color: { collapse: false, used: () => activeColorMode && activeColorMode !== 'solid' },
  illustration: { collapse: true, used: () => Boolean(attachTypeSelect?.value) },
  modifiers: { collapse: true, used: () => uxChecked(shapeToggle) || uxChecked(textPathEnabled) || uxChecked(document.getElementById('chatEnabled')) || uxChecked(document.getElementById('scriptEnabled')) },
  peel: { collapse: false, used: () => currentPeelPoints.length > 0 || currentBreakPoints.length > 0 || uxChecked(motionOrbitInput) || uxChecked(motionBuoyancyInput) || uxChecked(motionLineLockInput) || uxChecked(drainEnabledInput) },
  page: { collapse: false, used: () => uxChecked(fadeRevealInput) || uxChecked(stepParagraphsInput) || uxChecked(cablePullInput) }
};
function uxSectionTitle(section) { return section.querySelector(':scope > summary')?.textContent?.trim().toLowerCase() || ''; }
function uxUpdateSectionDots() {
  for (const section of editorPanel.querySelectorAll('.editor-section')) {
    const rule = UX_SECTION_USE[uxSectionTitle(section)];
    section.querySelector(':scope > summary')?.classList.toggle('ux-in-use', Boolean(rule?.used()));
  }
}
let uxLastCollapseKey = '';
function uxCollapseUnusedSections() {
  const key = `${uxCurrentSceneKey()}:${selectedBlockIdx}`;
  if (key === uxLastCollapseKey) return; // only when the paragraph changes, never under your hands
  uxLastCollapseKey = key;
  if (!uxOpt('collapseUnused')) return;
  for (const section of editorPanel.querySelectorAll('.editor-section')) {
    const rule = UX_SECTION_USE[uxSectionTitle(section)];
    if (rule?.collapse) section.open = Boolean(rule.used());
  }
}
let uxDotsQueued = false;
function uxQueueDots() { if (!uxDotsQueued) { uxDotsQueued = true; requestAnimationFrame(() => { uxDotsQueued = false; uxUpdateSectionDots(); }); } }
editorPanel.addEventListener('input', uxQueueDots, true);
editorPanel.addEventListener('change', uxQueueDots, true);
editorPanel.addEventListener('click', uxQueueDots, true);
uxAfterRefreshHooks.push(() => { uxUpdateSectionDots(); uxCollapseUnusedSections(); });

// ── 4. Find a setting ────────────────────────────────────────────────────────
// A search box over every label, section title, button and help text of both editor panels.
// Picking a result switches to its tab, opens its section, scrolls to it and flashes it.
const uxSearchRow = document.createElement('div');
uxSearchRow.className = 'ux-search';
uxSearchRow.innerHTML = '<input id="uxSearchInput" type="search" placeholder="Find a setting…  (/ )" autocomplete="off" spellcheck="false" data-help="Type a word (hole, orbit, gap, colour…) to find the setting; Enter jumps to the first match."><div class="ux-search-results" hidden></div>';
editorTabs.before(uxSearchRow);
const uxSearchInput = uxSearchRow.querySelector('input');
const uxSearchResults = uxSearchRow.querySelector('.ux-search-results');
const UX_TAB_NAMES = { content: 'Content', design: 'Design', behavior: 'Behavior', scene: 'Scene' };
function uxSearchCandidates() {
  const out = [];
  const seen = new Set();
  const roots = [editorPanel, editorUtilityPanel].filter(Boolean);
  for (const root of roots) {
    for (const el of root.querySelectorAll('label, summary, button, .editor-subhead')) {
      if (el.closest('.ux-search, .peel-mode-list, .special-add-source')) continue;
      const text = el.textContent.replace(/\s+/g, ' ').trim();
      const help = el.dataset.help || el.querySelector('[data-help]')?.dataset.help || '';
      if (!text || text.length > 60 || /^[×+\-⌃⌄✎⎘←→]$/.test(text)) continue;
      const key = `${text}|${help}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const section = el.closest('details.editor-section');
      const sectionTitle = el.tagName === 'SUMMARY' ? '' : (section?.querySelector(':scope > summary')?.textContent?.trim() || '');
      const tab = el.closest('[data-editor-tab]')?.dataset.editorTab;
      const where = [sectionTitle, root === editorUtilityPanel ? 'Tools' : UX_TAB_NAMES[tab]].filter(Boolean).join(' · ');
      out.push({ el, text, help, where });
    }
  }
  return out;
}
function uxSearch(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/);
  const scored = [];
  for (const c of uxSearchCandidates()) {
    const t = c.text.toLowerCase(), h = c.help.toLowerCase(), w = c.where.toLowerCase();
    if (!words.every(word => t.includes(word) || h.includes(word) || w.includes(word))) continue;
    let score = 0;
    if (t === q) score += 100;
    if (t.startsWith(q)) score += 40;
    if (t.includes(q)) score += 20;
    if (c.el.tagName === 'SUMMARY') score += 10;
    if (h.includes(q)) score += 5;
    scored.push({ ...c, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 12);
}
let uxSearchHits = [], uxSearchActive = 0;
function uxRenderSearch() {
  uxSearchHits = uxSearch(uxSearchInput.value);
  uxSearchActive = 0;
  if (!uxSearchInput.value.trim()) { uxSearchResults.hidden = true; return; }
  uxSearchResults.hidden = false;
  uxSearchResults.innerHTML = uxSearchHits.length
    ? uxSearchHits.map((hit, i) => `<button type="button" data-i="${i}" class="${i === 0 ? 'active' : ''}"><span class="ux-hit-text">${uxEsc(hit.text)}</span><span class="ux-hit-where">${uxEsc(hit.where)}</span></button>`).join('')
    : '<em>Nothing matches.</em>';
}
function uxRevealElement(el) {
  if (!el) return;
  const utility = editorUtilityPanel?.contains(el);
  const tab = el.closest('[data-editor-tab]')?.dataset.editorTab;
  if (tab && tab !== activeEditorTab) setEditorTab(tab);
  if (editorPanel.classList.contains('collapsed') && !utility) setPanelCollapsed(editorPanel, editorCollapseToggle, false);
  if (utility && editorUtilityPanel.classList.contains('collapsed')) setPanelCollapsed(editorUtilityPanel, utilityCollapseToggle, false);
  for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
  if (el.closest('.special-empty')) el.closest('.special-empty').classList.remove('special-empty');
  // a field hidden inside a feature card that is off: show the card's switch instead
  let target = el;
  while (target && target.offsetParent === null && target !== document.body) target = target.parentElement;
  target = target?.closest('.editor-row, .effect-item, .letter-motion-item, summary, button, label') || target || el;
  requestAnimationFrame(() => {
    target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    target.classList.remove('ux-found'); void target.offsetWidth; target.classList.add('ux-found');
    const field = target.matches('input, select, textarea') ? target : target.querySelector?.('input:not([type=hidden]), select, textarea');
    if (field && field.offsetParent !== null && field !== uxSearchInput) setTimeout(() => field.focus({ preventScroll: true }), 250);
  });
}
function uxPickSearch(i) {
  const hit = uxSearchHits[i];
  if (!hit) return;
  uxSearchResults.hidden = true;
  uxRevealElement(hit.el);
}
uxSearchInput.addEventListener('input', uxRenderSearch);
uxSearchInput.addEventListener('focus', () => { if (uxSearchInput.value.trim()) uxRenderSearch(); });
uxSearchInput.addEventListener('keydown', (e) => {
  e.stopPropagation(); // the page's own shortcuts (E toggles the editor) stay out of the box
  if (e.key === 'Enter') { e.preventDefault(); uxPickSearch(uxSearchActive); }
  else if (e.key === 'Escape') { uxSearchInput.value = ''; uxSearchResults.hidden = true; uxSearchInput.blur(); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!uxSearchHits.length) return;
    uxSearchActive = (uxSearchActive + (e.key === 'ArrowDown' ? 1 : -1) + uxSearchHits.length) % uxSearchHits.length;
    uxSearchResults.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', i === uxSearchActive));
  }
});
uxSearchResults.addEventListener('pointerdown', (e) => e.preventDefault()); // keep focus for the click
uxSearchResults.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) uxPickSearch(Number(b.dataset.i)); });
document.addEventListener('pointerdown', (e) => { if (!uxSearchRow.contains(e.target)) uxSearchResults.hidden = true; }, true);
// "/" focuses the search while the editor is open (not while typing somewhere)
window.addEventListener('keydown', (e) => {
  if (e.key !== '/' || !uxEditorOpen() || e.ctrlKey || e.metaKey || e.altKey || state.shortcutsTakeKey?.(e)) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) return;
  e.preventDefault();
  if (editorPanel.classList.contains('collapsed')) setPanelCollapsed(editorPanel, editorCollapseToggle, false);
  uxSearchInput.focus();
  uxSearchInput.select();
});

// ── 5. One Restart button ────────────────────────────────────────────────────
// Replaces Reload / Apply & Reset / Reset / Clean once in the top bar with one menu.
const uxRestartMenu = document.createElement('div');
uxRestartMenu.className = 'ux-menu ux-restart-menu';
uxRestartMenu.setAttribute('role', 'menu');
uxRestartMenu.hidden = true;
uxRestartMenu.innerHTML = `
  <button type="button" data-act="replay" role="menuitem"><b>Replay</b><span>Start the piece again from the top. Your edits stay.</span></button>
  <button type="button" data-act="forget" role="menuitem"><b>Replay, forget my peeling</b><span>Also drop the loose letters this scene remembers.</span></button>
  <button type="button" data-act="original" role="menuitem"><b>Back to the original…</b><span>The scene as it was bundled. Your version goes to History; Undo brings it back.</span></button>`;
document.body.appendChild(uxRestartMenu);
function uxReplay({ forget = false } = {}) {
  uxRestartMenu.hidden = true;
  if (forget) clearPeelState();
  if (uxEditorOpen()) { saveConfigAndReload(buildConfigFromVisualControls()); return; }
  persistEditorPrefs();
  saveSceneScroll();
  window.location.reload();
}
state.openRestartMenu = (anchor) => {
  if (!uxRestartMenu.hidden) { uxRestartMenu.hidden = true; return; }
  const r = anchor.getBoundingClientRect();
  uxRestartMenu.hidden = false;
  const w = uxRestartMenu.offsetWidth;
  uxRestartMenu.style.left = `${Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8))}px`;
  uxRestartMenu.style.top = `${r.bottom + 4}px`;
  uxRestartMenu.querySelector('button')?.focus({ preventScroll: true });
};
uxRestartMenu.addEventListener('click', (e) => {
  const act = e.target.closest('button')?.dataset.act;
  if (act === 'replay') uxReplay();
  else if (act === 'forget') uxReplay({ forget: true });
  else if (act === 'original') { uxRestartMenu.hidden = true; state.resetSceneToOriginal?.(); }
});
// capture: the page's own pointer handlers (letters, canvases) must not keep a menu open
document.addEventListener('pointerdown', (e) => { if (!uxRestartMenu.contains(e.target) && !reloadButton.contains(e.target)) uxRestartMenu.hidden = true; }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') uxRestartMenu.hidden = true; });

// ── 6. Which settings restart the piece (↻), and numbers that look like sliders ───
// Most settings apply live. The ones that rebuild the letters (peel order, layout, illustrations…)
// carry a small ↻ after their label; with Auto update on, changing one restarts the piece.
function uxLabelFor(control, labels) { // labels: id → label, collected once by a caller that asks for many
  if (!control) return null;
  if (control.id) {
    const byFor = labels ? labels.get(control.id) : editorPanel.querySelector(`label[for="${CSS.escape(control.id)}"]`);
    if (byFor) return byFor;
  }
  return control.closest('label') || control.closest('.editor-row, .property-field')?.querySelector(':scope > label') || null;
}
for (const control of controlsNeedingRestart) {
  const label = uxLabelFor(control);
  if (!label || label.querySelector('.ux-restart-mark')) continue;
  const mark = document.createElement('span');
  mark.className = 'ux-restart-mark';
  mark.textContent = '↻';
  mark.title = 'Changing this restarts the piece (with Auto update on)';
  label.appendChild(mark);
}
{
  const autoLabel = autoReloadHeader.closest('label');
  if (autoLabel) autoLabel.dataset.help = 'Restart the piece by itself after you change a setting marked ↻ (those rebuild the letters). Everything else applies live.';
}
// Number fields can be dragged sideways (Shift ×10, Alt ×0.1). Those with a range show how far
// along it the value is, like a slider.
function uxNumberRange(input) {
  const min = Number(input.getAttribute('min')), max = Number(input.getAttribute('max'));
  return Number.isFinite(min) && Number.isFinite(max) && max > min ? { min, max } : null;
}
function uxUpdateNumberFill(input) {
  const range = uxNumberRange(input);
  if (!range) return;
  const v = Number(input.value);
  const f = Number.isFinite(v) && input.value !== '' ? Math.max(0, Math.min(1, (v - range.min) / (range.max - range.min))) : 0;
  const pct = `${(f * 100).toFixed(1)}%`;
  if (input.style.getPropertyValue('--ux-fill') !== pct) input.style.setProperty('--ux-fill', pct);
}
function uxAllNumberInputs() {
  return [editorPanel, editorUtilityPanel].filter(Boolean).flatMap(root => [...root.querySelectorAll('input[data-number-input="true"], input[type="number"]')]);
}
function uxPrepareNumberInputs() {
  for (const input of uxAllNumberInputs()) {
    if (!input.dataset.uxNum) {
      input.dataset.uxNum = '1';
      if (uxNumberRange(input)) input.classList.add('ux-scrub-fill');
      const help = input.dataset.help || uxLabelFor(input)?.dataset.help || '';
      input.dataset.help = `${help}${help ? ' ' : ''}Drag sideways to change (Shift = faster, Alt = finer).`;
    }
    uxUpdateNumberFill(input);
  }
}
uxPrepareNumberInputs();
editorPanel.addEventListener('input', (e) => { if (e.target.dataset?.uxNum) uxUpdateNumberFill(e.target); }, true);
editorUtilityPanel?.addEventListener('input', (e) => { if (e.target.dataset?.uxNum) uxUpdateNumberFill(e.target); }, true);
uxAfterRefreshHooks.push(uxPrepareNumberInputs);
// values also change from code (drags on the page, other panels): keep the fills honest
setInterval(() => { if (uxEditorOpen()) for (const input of uxAllNumberInputs()) uxUpdateNumberFill(input); }, 800);

// ── 7. Named undo steps ──────────────────────────────────────────────────────
// Undo keeps whole configs; each step is named by what changed between two of them
// ("¶3 peel mode: zigzag → spiral"). The Steps list (Tools panel) goes back to any of them.
const UX_WORDS = { blocks: '¶', peel: 'peel', mode: 'mode', letterMotion: 'letter motion', transform: 'layout', style: 'style', behaviors: '', stepParagraphs: 'step paragraphs', fadeReveal: 'fade reveal', cablePull: 'camera', backgroundColor: 'page colour', initialUnlockCount: 'loose at start', fromBeginning: 'peel from the beginning', peelPoints: 'peel points', breakPoints: 'seams', forceFields: 'force fields', attachment: 'illustration', clipShape: 'shape', drawPath: 'text path', ringPath: 'ring path', triggers: 'events', tapeworm: 'tapeworm', mast: 'mast', ingrown: 'ingrown lines', ties: 'ties', tangledLines: 'tangles', optimization: 'options', layout: 'layout', blockGap: 'paragraph gap', colorMode: 'colour mode', color: 'colour', fontFamily: 'font', hint: 'drag hint', timedButton: 'timed button', chat: 'chat bubble', script: 'unknown script', drain: 'drain', hidden: 'starts hidden' };
function uxHumanKey(key) {
  if (key in UX_WORDS) return UX_WORDS[key];
  return String(key).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
}
function uxShortValue(v) {
  if (v === undefined) return '—';
  if (v === null) return 'none';
  if (typeof v === 'object') return Array.isArray(v) ? `${v.length} item${v.length === 1 ? '' : 's'}` : '…';
  const s = typeof v === 'string' ? `“${v}”` : String(v);
  return s.length > 26 ? `${s.slice(0, 24)}…”` : s;
}
function uxDiffConfigs(a, b, limit = 40) {
  const out = [];
  const walk = (x, y, path) => {
    if (out.length >= limit) return;
    if (x === y) return;
    const ox = x && typeof x === 'object', oy = y && typeof y === 'object';
    if (ox && oy && Array.isArray(x) === Array.isArray(y)) {
      if (Array.isArray(x) && path[path.length - 1] === 'blocks' && x.length !== y.length) { out.push({ path, a: x, b: y }); return; }
      if (Array.isArray(x) && path[path.length - 1] !== 'blocks' && x.length !== y.length) { out.push({ path, a: x, b: y }); return; }
      const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
      for (const k of keys) walk(x[k], y[k], [...path, Array.isArray(x) ? Number(k) : k]);
      return;
    }
    if (JSON.stringify(x) !== JSON.stringify(y)) out.push({ path, a: x, b: y });
  };
  walk(a, b, []);
  return out;
}
// values the editor only writes out (or drops) because they equal the default are not a change
function uxMeaningful(changes) {
  const empty = v => v === undefined || v === null || v === false || v === 0 || v === '' || (typeof v === 'object' && !Object.keys(v).length);
  return changes.filter(c => !((c.a === undefined && empty(c.b)) || (c.b === undefined && empty(c.a))));
}
function uxDescribePath(path, cfg) {
  const parts = [];
  for (let i = 0; i < path.length; i++) {
    const k = path[i];
    if (k === 'blocks' && Number.isInteger(path[i + 1])) { parts.push(`¶${path[i + 1] + 1}`); i++; continue; }
    if (Number.isInteger(k)) { parts.push(`#${k + 1}`); continue; }
    const w = uxHumanKey(k);
    if (w) parts.push(w);
  }
  return parts.join(' · ') || 'scene';
}
function uxDescribeStep(fromStr, toStr) {
  let a, b;
  try { a = JSON.parse(fromStr); b = JSON.parse(toStr); } catch { return 'Change'; }
  if (a?.id && b?.id && a.id !== b.id) return `Another scene: ${uxShortValue(b.id)}`;
  const all = uxDiffConfigs(a, b, 200);
  const changes = uxMeaningful(all);
  if (!changes.length) return all.length ? 'Tidied defaults' : 'No visible change';
  changes.sort((x, y) => (x.a === undefined || x.b === undefined) - (y.a === undefined || y.b === undefined));
  const c = changes[0];
  const last = c.path[c.path.length - 1];
  let label;
  if (last === 'blocks' && Array.isArray(c.a) && Array.isArray(c.b)) label = c.b.length > c.a.length ? 'Added a paragraph' : 'Removed a paragraph';
  else if (last === 'text') label = `${uxDescribePath(c.path.slice(0, -1), b)} text: ${uxShortValue(c.b)}`;
  else if (c.a === undefined) label = `${uxDescribePath(c.path, b)}: ${uxShortValue(c.b)}`;
  else if (c.b === undefined) label = `${uxDescribePath(c.path, b)}: ${uxShortValue(c.a)} → default`;
  else label = `${uxDescribePath(c.path, b)}: ${uxShortValue(c.a)} → ${uxShortValue(c.b)}`;
  return changes.length > 1 ? `${label} (+${changes.length - 1} more)` : label;
}
const uxStepsSection = document.createElement('details');
uxStepsSection.className = 'editor-section';
uxStepsSection.id = 'uxStepsSection';
uxStepsSection.innerHTML = '<summary data-help="Every change you made, newest first. Click one to go back to just before it (Redo goes forward again).">Steps (undo list)</summary><div class="editor-section-body"><div class="ux-steps-list"></div></div>';
document.getElementById('editorOptionsSection')?.before(uxStepsSection);
const uxStepsList = uxStepsSection.querySelector('.ux-steps-list');
uxStepsSection.open = localStorage.getItem('tirita.uxStepsOpen') === '1';
uxStepsSection.addEventListener('toggle', () => { localStorage.setItem('tirita.uxStepsOpen', uxStepsSection.open ? '1' : '0'); if (uxStepsSection.open) uxRenderSteps(); });
const uxStepLabelCache = new Map();
function uxStepLabel(fromStr, toStr) {
  const named = uxStepNames()[uxHash(toStr)];
  if (named) return named;
  const key = `${fromStr.length}:${toStr.length}:${fromStr.slice(-40)}:${toStr.slice(-40)}:${fromStr.slice(0, 60)}`;
  // cheap key first; confirm with the real strings when it hits
  const hit = uxStepLabelCache.get(key);
  if (hit && hit.from === fromStr && hit.to === toStr) return hit.label;
  const label = uxDescribeStep(fromStr, toStr);
  uxStepLabelCache.set(key, { from: fromStr, to: toStr, label });
  if (uxStepLabelCache.size > 80) uxStepLabelCache.delete(uxStepLabelCache.keys().next().value);
  return label;
}
// the field the user last touched names the step it makes ("Peel mode: Spiral")
const UX_STEP_NAMES_KEY = 'tirita.uxStepNames';
let uxLastTouched = null;
function uxControlDisplay(el) {
  if (el.type === 'checkbox') return el.checked ? 'on' : 'off';
  if (el.tagName === 'SELECT') return el.selectedOptions?.[0]?.textContent?.trim() || el.value;
  if (el.id === 'blockText') return uxShortValue(el.value.replace(/\s+/g, ' '));
  return el.value === '' ? 'empty' : uxShortValue(el.type === 'text' || el.tagName === 'TEXTAREA' ? (el.dataset.numberInput ? Number(el.value) : el.value) : el.value);
}
function uxControlName(el) {
  const label = uxLabelFor(el);
  let name = (label?.textContent || el.getAttribute('aria-label') || el.dataset.help || el.id || '').replace(/↻/g, '').replace(/\s+/g, ' ').trim();
  if (name.length > 34) name = `${name.slice(0, 32)}…`;
  return name;
}
for (const root of [editorPanel, editorUtilityPanel].filter(Boolean)) {
  const note = (e) => {
    const el = e.target;
    if (!el?.matches?.('input, select, textarea') || el.closest('.ux-search, #uxPreviewSection, #uxStepsSection')) return;
    uxLastTouched = { el, t: performance.now() };
  };
  root.addEventListener('input', note, true);
  root.addEventListener('change', note, true);
}
let uxPendingStepName = null; // editor-tools.js names its own steps (dice, paste, reorder…)
function uxNameNextStep(name) { uxPendingStepName = name ? { name, t: performance.now() } : null; }
function uxStepNames() { try { return JSON.parse(localStorage.getItem(UX_STEP_NAMES_KEY) || '{}'); } catch { return {}; } }
{
  const basePush = maybePushUndo;
  maybePushUndo = function (incomingStr) {
    const before = lastUndoPushedStr;
    basePush(incomingStr);
    if (before === lastUndoPushedStr) return;
    const pending = uxPendingStepName && performance.now() - uxPendingStepName.t < 15000 ? uxPendingStepName.name : '';
    uxPendingStepName = null;
    if (!pending && (!uxLastTouched || performance.now() - uxLastTouched.t > 8000)) return;
    const el = uxLastTouched?.el;
    const name = pending || uxControlName(el);
    if (!name) return;
    const names = uxStepNames();
    names[uxHash(incomingStr)] = pending || `${name}: ${uxControlDisplay(el)}`;
    const keys = Object.keys(names);
    for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete names[k];
    try { localStorage.setItem(UX_STEP_NAMES_KEY, JSON.stringify(names)); } catch {}
    updateUndoRedoButtons(); // again, now that the step has its name
  };
}
function uxGoToStep(i) {
  flushLiveUndoStep();
  const ur = getUndoRedo();
  if (!(i >= 0 && i < ur.past.length)) return;
  const current = localStorage.getItem('tirita.pieceConfig');
  const restored = ur.past[i];
  const forward = ur.past.slice(i + 1);
  ur.past = ur.past.slice(0, i);
  ur.future = [...ur.future, ...(current ? [current] : []), ...forward.reverse()];
  while (ur.future.length > EDITOR_UNDO_MAX) ur.future.shift();
  saveUndoRedo(ur);
  persistEditorPrefs();
  saveSceneScroll();
  localStorage.setItem('tirita.editorOpen', '1');
  persistPieceConfig(restored);
  window.location.reload();
}
function uxRenderSteps() {
  const ur = getUndoRedo();
  const current = localStorage.getItem('tirita.pieceConfig') || '';
  const states = [...ur.past, current];
  const items = [];
  for (let i = ur.past.length - 1; i >= 0; i--) items.push({ i, label: uxStepLabel(states[i], states[i + 1]) });
  uxStepsList.innerHTML = items.length
    ? items.map(it => `<button type="button" class="ux-step" data-i="${it.i}" title="Go back to just before this change">${uxEsc(it.label)}</button>`).join('')
    : '<em class="editor-history-empty">No changes yet. Every change you make shows up here.</em>';
  // Undo / Redo buttons say what they will undo / redo
  if (ur.past.length) editorUndo.title = `Undo: ${uxStepLabel(states[states.length - 2], current)} — Ctrl+Z`;
  if (ur.future.length) editorRedo.title = `Redo: ${uxStepLabel(current, ur.future[ur.future.length - 1])} — Ctrl+Shift+Z`;
}
uxStepsList.addEventListener('click', (e) => { const b = e.target.closest('.ux-step'); if (b) uxGoToStep(Number(b.dataset.i)); });
{
  // follow every new undo step
  const baseUpdate = updateUndoRedoButtons;
  updateUndoRedoButtons = function () { baseUpdate(); if (uxStepsSection.open) uxRenderSteps(); else { try { const ur = getUndoRedo(); const cur = localStorage.getItem('tirita.pieceConfig') || ''; if (ur.past.length) editorUndo.title = `Undo: ${uxStepLabel(ur.past[ur.past.length - 1], cur)} — Ctrl+Z`; } catch {} } };
}
if (uxStepsSection.open) uxRenderSteps();

// ── 8. Changed fields: a dot, and right-click to go back to the original ─────
// "Original" = the bundled scene (for your own scenes: a fresh paragraph). Fields that differ get
// a dot on their label; right-click the field or its label to put the original value back.
const UX_REF_SKIP = new Set(['blockText', 'blockSelect', 'localeSelect', 'mainLocaleSelect', 'editorJson', 'uxSearchInput', 'specialAdd', 'specialAddScene', 'attachSrcSelect', 'attachLooseSrcSelect', 'historySnapshotMinutes', 'bbColorPicker', 'bbGradientPreset', 'bbFontValue', 'bbSizeValue', 'bbUrlValue', 'pauseInput', 'autoReloadHeader', 'variationStrength']);
function uxRefControls() {
  return [editorPanel, editorUtilityPanel].filter(Boolean).flatMap(root => [...root.querySelectorAll('input[id], select[id], textarea[id]')])
    .filter(el => !UX_REF_SKIP.has(el.id) && !el.closest('#bulkImportDetails, .bbcode-toolbar, #uxStepsSection, [id$="EditorRoot"], .event-trigger-list, .force-field-list, .tie-list, #peelPointsList, #breakPointsList, #gradientStops'));
}
const uxControlValue = el => (el.type === 'checkbox' ? el.checked : String(el.value ?? ''));
function uxReferenceConfig(current) {
  const key = uxCurrentSceneKey();
  const preset = scenePresets[key]?.config;
  const ref = structuredClone(current);
  const base = preset ? structuredClone(preset) : structuredClone(defaultPieceConfig);
  for (const k of ['style', 'behaviors', 'layout', 'optimization', 'peel', 'physics']) { if (base[k] !== undefined) ref[k] = base[k]; else delete ref[k]; }
  const blocks = getEditableBlocks(ref);
  const cur = blocks[selectedBlockIdx];
  if (cur) {
    const fromPreset = preset?.blocks?.find(b => b?.id && b.id === cur.id);
    blocks[selectedBlockIdx] = fromPreset ? structuredClone(fromPreset) : { id: cur.id, text: cur.text };
    blocks[selectedBlockIdx].text = cur.text; // never compare the words themselves
  }
  return ref;
}
let uxRefValues = new Map(), uxRefKey = '';
function uxComputeReferenceValues() {
  const key = `${uxCurrentSceneKey()}:${storedLocale}:${selectedBlockIdx}:${getEditableBlocks(getMutableConfigFromEditor())[selectedBlockIdx]?.id || ''}`;
  if (key === uxRefKey) return;
  const controls = uxRefControls();
  const current = getMutableConfigFromEditor();
  const keepIdx = selectedBlockIdx;
  const keepColorMode = activeColorMode;
  const values = new Map();
  try {
    uxBaseRefresh(uxReferenceConfig(current), { allowNonAnchor: true });
    for (const el of controls) values.set(el.id, uxControlValue(el));
    values.set('__colorMode', activeColorMode);
  } finally {
    selectedBlockIdx = keepIdx; state.selectedBlockIdx = keepIdx;
    uxBaseRefresh(current, { allowNonAnchor: true });
    activeColorMode = keepColorMode;
  }
  uxRefValues = values;
  uxRefKey = key;
}
function uxMarkChangedFields() {
  if (!uxRefValues.size) return;
  const labels = new Map(); // one search of the panel; the first label for an id wins
  for (const l of editorPanel.querySelectorAll('label[for]')) if (!labels.has(l.htmlFor)) labels.set(l.htmlFor, l);
  for (const el of uxRefControls()) {
    if (!uxRefValues.has(el.id)) continue;
    const changed = uxRefValues.get(el.id) !== uxControlValue(el);
    el.classList.toggle('ux-changed', changed);
    const label = uxLabelFor(el, labels);
    if (label && !label.contains(el)) label.classList.toggle('ux-changed-label', changed);
    else el.closest('label')?.classList.toggle('ux-changed-label', changed);
  }
}
let uxMarkQueued = false;
function uxQueueMarks() { if (!uxMarkQueued) { uxMarkQueued = true; requestAnimationFrame(() => { uxMarkQueued = false; uxMarkChangedFields(); }); } }
editorPanel.addEventListener('input', uxQueueMarks, true);
editorPanel.addEventListener('change', uxQueueMarks, true);
editorUtilityPanel?.addEventListener('input', uxQueueMarks, true);
editorUtilityPanel?.addEventListener('change', uxQueueMarks, true);
let uxRefRunning = false;
uxAfterRefreshHooks.unshift(() => {
  // computing the reference re-renders the panel twice; never from inside itself
  if (uxRefRunning) return;
  uxRefRunning = true;
  try { uxComputeReferenceValues(); } finally { uxRefRunning = false; }
  uxMarkChangedFields();
});
const uxResetMenu = document.createElement('div');
uxResetMenu.className = 'ux-menu ux-reset-menu';
uxResetMenu.hidden = true;
document.body.appendChild(uxResetMenu);
function uxControlFromEventTarget(target) {
  if (target.matches?.('input[id], select[id], textarea[id]')) return target;
  const label = target.closest?.('label');
  if (!label) return null;
  if (label.htmlFor) return document.getElementById(label.htmlFor);
  return label.querySelector('input[id], select[id], textarea[id]') || label.closest('.editor-row, .property-field')?.querySelector('input[id], select[id], textarea[id]');
}
function uxApplyOriginal(el) {
  const v = uxRefValues.get(el.id);
  if (v === undefined) return;
  if (el.type === 'checkbox') el.checked = v; else el.value = v;
  if (el.dataset.numberInput) el.dataset.lastNumericValue = el.value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  uxQueueMarks();
}
for (const root of [editorPanel, editorUtilityPanel].filter(Boolean)) {
  root.addEventListener('contextmenu', (e) => {
    if (e.defaultPrevented) return; // the language-override menu took it
    const el = uxControlFromEventTarget(e.target);
    if (!el || !el.classList.contains('ux-changed')) return;
    e.preventDefault();
    const v = uxRefValues.get(el.id);
    const shown = el.type === 'checkbox' ? (v ? 'on' : 'off') : (el.tagName === 'SELECT' ? (el.querySelector(`option[value="${CSS.escape(String(v))}"]`)?.textContent || v) : (v === '' ? 'empty' : v));
    uxResetMenu.innerHTML = `<button type="button"><b>Back to the original</b><span>${uxEsc(shown)}</span></button>`;
    uxResetMenu.hidden = false;
    uxResetMenu.style.left = `${Math.min(e.clientX, window.innerWidth - uxResetMenu.offsetWidth - 8)}px`;
    uxResetMenu.style.top = `${Math.min(e.clientY, window.innerHeight - uxResetMenu.offsetHeight - 8)}px`;
    uxResetMenu.onclick = () => { uxResetMenu.hidden = true; uxApplyOriginal(el); };
  });
}
document.addEventListener('pointerdown', (e) => { if (!uxResetMenu.contains(e.target)) uxResetMenu.hidden = true; }, true);

// ── 9. "The original was updated" ────────────────────────────────────────────
// Your edited copy of a bundled scene overrides it. When a later version of the bundled scene
// arrives, say so once, and let the user keep theirs or take the new one (theirs goes to History).
const uxPresetBanner = document.createElement('div');
uxPresetBanner.className = 'ux-preset-banner';
uxPresetBanner.hidden = true;
uxSearchRow.before(uxPresetBanner);
{
  const key = uxCurrentSceneKey();
  const preset = scenePresets[key]?.config;
  if (preset && key !== 'custom') {
    const seenKey = `tirita.presetSeen.${storedLocale}.${key}`;
    const presetHash = uxHash(JSON.stringify(preset));
    const seen = localStorage.getItem(seenKey);
    const stored = getStoredSceneConfigString(key);
    if (!stored || !seen) localStorage.setItem(seenKey, presetHash); // nothing to warn about yet
    else if (seen !== presetHash && (() => {
      // only when the copy really differs from the new original (else just remember the new one)
      try {
        const differs = uxMeaningful(uxDiffConfigs(JSON.parse(stored), preset, 50)).some(c => c.path[0] !== 'version' && c.path[0] !== 'id');
        if (!differs) localStorage.setItem(seenKey, presetHash);
        return differs;
      } catch { return false; }
    })()) {
      uxPresetBanner.innerHTML = `<p><b>${uxEsc(scenePresets[key].label || key)}</b> has a newer original. You are seeing your own edited copy.</p>
        <div><button type="button" data-ux-preset="keep" data-help="Keep working on your copy; this message won't come back until the original changes again.">Keep mine</button>
        <button type="button" data-ux-preset="take" data-help="Load the new original. Your copy is saved in Tools → History first, so you can get it back.">Take the new version</button></div>`;
      uxPresetBanner.hidden = false;
      uxPresetBanner.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ux-preset]');
        if (!b) return;
        localStorage.setItem(seenKey, presetHash);
        if (b.dataset.uxPreset === 'keep') { uxPresetBanner.hidden = true; return; }
        flushLiveUndoStep();
        uxBackupToHistory(getStoredSceneConfigString(key) || localStorage.getItem('tirita.pieceConfig'));
        persistEditorPrefs();
        saveSceneScroll();
        removeStoredSceneConfig(key);
        clearLocaleSyncStores();
        clearAllPeelStates();
        localStorage.setItem('tirita.editorOpen', '1');
        window.location.reload();
      });
    }
  }
}
function uxBackupToHistory(configStr) {
  if (!configStr) return;
  const h = getEditorHistory();
  if (h.snapshots.some(s => s.config === configStr)) return;
  h.snapshots.push({ ts: Date.now(), config: configStr });
  while (h.snapshots.length > 20) h.snapshots.shift();
  saveEditorHistory(h);
}

// ── 10. New scene from a template ────────────────────────────────────────────
const uxNewDialog = document.createElement('div');
uxNewDialog.className = 'ux-new-dialog';
uxNewDialog.hidden = true;
document.body.appendChild(uxNewDialog);
function uxCloseNewDialog() { uxNewDialog.hidden = true; uxNewDialog.innerHTML = ''; }
state.uxNewScene = function uxNewScene() {
  const skip = new Set(['custom', 'bluesky-feed']);
  const keys = Object.keys(scenePresets).filter(k => !skip.has(k) && scenePresets[k]?.config);
  const card = (key, label) => `<button type="button" class="ux-template${key === '' ? ' active' : ''}" data-key="${uxEsc(key)}" title="${key ? 'Start from a copy of this scene' : 'Start from one empty paragraph'}">
      ${key ? `<img src="thumbs/${encodeURIComponent(key)}.jpg" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ux-template-blank'}))">` : '<span class="ux-template-blank"></span>'}
      <span>${uxEsc(label)}</span></button>`;
  uxNewDialog.innerHTML = `<div class="ux-new-box" role="dialog" aria-modal="true">
    <p class="ux-new-title">New scene</p>
    <label class="ux-new-name" data-help="The scene's name (used in its id).">Name <input type="text" value="my-new-scene" autocomplete="off" spellcheck="false"></label>
    <p class="ux-new-sub">Start from</p>
    <div class="ux-template-grid">${card('', 'Blank page')}${keys.map(k => card(k, scenePresets[k].label || k)).join('')}</div>
    <div class="ux-new-actions"><button type="button" data-ux-new="cancel">Cancel</button><button type="button" data-ux-new="ok" data-help="Create the scene. A scene you made before with New is kept in Tools → History.">Create</button></div>
  </div>`;
  uxNewDialog.hidden = false;
  const nameInput = uxNewDialog.querySelector('input');
  let template = '';
  requestAnimationFrame(() => { nameInput.focus(); nameInput.select(); });
  const create = () => {
    const name = nameInput.value.trim();
    if (!name) { nameInput.focus(); return; }
    let newConfig;
    if (template && scenePresets[template]) {
      newConfig = structuredClone(scenePresets[template].config);
    } else {
      newConfig = structuredClone(defaultPieceConfig);
      newConfig.blocks = [makeNewBlock()];
    }
    newConfig.id = name.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-') || 'my-new-scene';
    newConfig.version = defaultPieceConfig.version;
    flushLiveUndoStep();
    // New always writes the 'custom' slot: whatever was there goes to History, never lost
    uxBackupToHistory(getStoredSceneConfigString('custom'));
    persistEditorPrefs();
    clearAllPeelStates();
    clearLocaleSyncStores();
    clearUndoRedo();
    saveSceneScroll();
    setCurrentScene('custom');
    localStorage.setItem('tirita.selectedBlockIdx', '0');
    persistPieceConfig(newConfig, 'custom');
    uxCloseNewDialog();
    reloadWithoutLink();
  };
  uxNewDialog.onclick = (e) => {
    if (e.target === uxNewDialog) { uxCloseNewDialog(); return; }
    const t = e.target.closest('.ux-template');
    if (t) {
      template = t.dataset.key;
      uxNewDialog.querySelectorAll('.ux-template').forEach(b => b.classList.toggle('active', b === t));
      if (template && /^my-new-scene(-\d+)?$|^my-/.test(nameInput.value)) nameInput.value = `my-${template.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`;
      return;
    }
    const a = e.target.closest('[data-ux-new]');
    if (a?.dataset.uxNew === 'cancel') uxCloseNewDialog();
    if (a?.dataset.uxNew === 'ok') create();
  };
  uxNewDialog.ondblclick = (e) => { if (e.target.closest('.ux-template')) create(); };
  uxNewDialog.onkeydown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); uxCloseNewDialog(); }
    if (e.key === 'Enter') { e.preventDefault(); create(); }
  };
};

// ── 11. BBCode in colour ─────────────────────────────────────────────────────
// A mirror behind the Text box draws the same text with the [tags] tinted; the box itself
// keeps its caret and selection (its own letters are transparent).
{
  const wrap = document.createElement('div');
  wrap.className = 'ux-bb-wrap';
  blockText.before(wrap);
  const mirror = document.createElement('div');
  mirror.className = 'ux-bb-mirror';
  mirror.setAttribute('aria-hidden', 'true');
  wrap.append(mirror, blockText);
  blockText.classList.add('ux-bb-on');
  const COPY = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing', 'textIndent', 'tabSize',
    'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
    'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle', 'borderRadius', 'boxSizing'];
  const paint = (text) => uxEsc(text).replace(/\[(\/?)([a-zA-Z*]+)([^\]\n]*)\]/g, (m, slash, name, rest) =>
    `<span class="ux-bb-tag">[${slash}<span class="ux-bb-name">${name}</span>${rest}]</span>`);
  let lastText = null;
  const sync = () => {
    if (!blockText.isConnected || blockText.offsetParent === null) return;
    const cs = getComputedStyle(blockText);
    for (const p of COPY) mirror.style[p] = cs[p];
    mirror.style.borderColor = 'transparent';
    mirror.style.top = `${blockText.offsetTop}px`;
    mirror.style.left = `${blockText.offsetLeft}px`;
    // clientWidth leaves out the scrollbar, so the text wraps at the same place
    const bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0;
    mirror.style.width = `${blockText.clientWidth + bl + br}px`;
    mirror.style.height = `${blockText.offsetHeight}px`;
    if (blockText.value !== lastText) { lastText = blockText.value; mirror.innerHTML = `${paint(lastText)}\n `; }
    mirror.scrollTop = blockText.scrollTop;
  };
  blockText.addEventListener('input', sync);
  blockText.addEventListener('scroll', () => { mirror.scrollTop = blockText.scrollTop; });
  new ResizeObserver(sync).observe(blockText);
  uxAfterRefreshHooks.push(sync);
  // the value is also set from code (refresh, the BBCode toolbar, the in-place editor)
  const desc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
  Object.defineProperty(blockText, 'value', { configurable: true, get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); requestAnimationFrame(sync); } });
  document.addEventListener('click', (e) => { if (e.target.closest?.('#editorTabs, .editor-section summary')) requestAnimationFrame(sync); });
  requestAnimationFrame(sync);
}

// ── 12. Peel preview: scrub how far the piece is peeled ──────────────────────
// Forward peels live, paragraph by paragraph, the same way peeling goes (from each part's end
// backwards); going back rebuilds the scene and peels again up to the new point.
const uxPreviewSection = document.createElement('details');
uxPreviewSection.className = 'editor-section';
uxPreviewSection.id = 'uxPreviewSection';
uxPreviewSection.innerHTML = `<summary data-help="Jump to any point of the reading without peeling by hand: see how the piece looks half-way or at the end.">Preview peeling</summary>
  <div class="editor-section-body">
    <div class="editor-row inline"><label for="uxPeelScrub" data-help="How much of the piece is peeled. Drag right to peel, left to go back (going back restarts the scene and peels again).">Peeled</label>
      <input id="uxPeelScrub" type="range" min="0" max="100" step="1" value="0"><span class="ux-scrub-pct">0%</span></div>
    <div class="editor-actions">
      <button type="button" data-ux-peel="block" data-help="Peel the next paragraph that is still on the page.">Peel next paragraph</button>
      <button type="button" data-ux-peel="all" data-help="Peel every paragraph to see the end of the piece.">Peel everything</button>
      <button type="button" data-ux-peel="reset" data-help="Put every letter back and start the reading again (your settings stay).">Start over</button>
    </div>
  </div>`;
uxStepsSection.before(uxPreviewSection);
uxPreviewSection.open = localStorage.getItem('tirita.uxPreviewOpen') === '1';
uxPreviewSection.addEventListener('toggle', () => { localStorage.setItem('tirita.uxPreviewOpen', uxPreviewSection.open ? '1' : '0'); if (uxPreviewSection.open) uxSyncScrub(); });
const uxScrub = uxPreviewSection.querySelector('#uxPeelScrub');
const uxScrubPct = uxPreviewSection.querySelector('.ux-scrub-pct');
function uxPeelableIndices() {
  // reading order: blocks in order; inside a block, each part from its end backwards
  const out = [];
  for (let b = 0; b < blockRanges.length; b++) {
    const segs = segmentRanges[b] || [];
    const sel = textBlocks[b]?.inlineStyles?.some(s => s?.explicitPeel);
    for (const seg of segs) {
      for (let i = seg.end; i >= seg.start; i--) {
        const l = letters[i];
        if (!l || l.inlineStyle?.noPeel) continue;
        if (sel && !l.inlineStyle?.explicitPeel) continue;
        out.push(i);
      }
    }
  }
  return out;
}
function uxPeeledFraction() {
  const all = uxPeelableIndices();
  if (!all.length) return 0;
  let n = 0;
  for (const i of all) if ((!letters[i].locked && !letters[i].starterIdle) || letters[i].deleted) n++;
  return n / all.length;
}
function uxSyncScrub() {
  if (uxScrubDragging) return;
  const pct = Math.round(uxPeeledFraction() * 100);
  uxScrub.value = String(pct);
  uxScrubPct.textContent = `${pct}%`;
}
function uxPeelTo(fraction) {
  const all = uxPeelableIndices();
  const target = Math.round(all.length * Math.max(0, Math.min(1, fraction)));
  // whole paragraphs first (their end events, sounds and illustrations behave as when you peel them)
  let guard = blockRanges.length + 1;
  while (guard-- > 0) {
    const b = getFirstIncompleteBlock();
    if (completedBlocks[b]) break;
    const blockAll = all.filter(i => letters[i].blockIdx === b);
    const lastPos = all.indexOf(blockAll[blockAll.length - 1]);
    if (!blockAll.length || lastPos < target) forceCompleteCurrentBlock(); else break;
  }
  for (let k = 0; k < target; k++) {
    const i = all[k];
    const l = letters[i];
    if (!l || l.deleted || !l.locked) continue;
    bakeLetterRenderY(i);
    prepareForceCompletedLetter(i);
    unlockLetter(i, true);
  }
}
let uxScrubDragging = false, uxScrubBusy = false;
async function uxRebuildAndPeel(fraction) {
  if (uxScrubBusy) return;
  uxScrubBusy = true;
  try {
    clearPeelState();
    await performSoftReload();
    await new Promise(r => setTimeout(r, 120));
    if (fraction > 0) uxPeelTo(fraction);
  } finally { uxScrubBusy = false; uxSyncScrub(); }
}
uxScrub.addEventListener('pointerdown', () => { uxScrubDragging = true; });
uxScrub.addEventListener('input', () => {
  const f = Number(uxScrub.value) / 100;
  uxScrubPct.textContent = `${uxScrub.value}%`;
  if (f >= uxPeeledFraction()) { armAudio(); uxPeelTo(f); }
});
uxScrub.addEventListener('change', () => {
  uxScrubDragging = false;
  const f = Number(uxScrub.value) / 100;
  if (f < uxPeeledFraction() - 0.005) uxRebuildAndPeel(f);
  else uxSyncScrub();
});
uxPreviewSection.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ux-peel]');
  if (!b) return;
  const what = b.dataset.uxPeel;
  if (what === 'block') forceCompleteCurrentBlock();
  if (what === 'all') { for (let k = 0; k <= blockRanges.length && !completedBlocks.every(Boolean); k++) forceCompleteCurrentBlock(); uxPeelTo(1); }
  if (what === 'reset') { uxRebuildAndPeel(0); return; }
  uxSyncScrub();
});
setInterval(() => { if (uxEditorOpen() && uxPreviewSection.open && !uxScrubBusy) uxSyncScrub(); }, 700);

// ── 13. Handles on the page ──────────────────────────────────────────────────
// While the editor is open, the selected paragraph's seams, peel starts, orbit centre and
// drain hole (and magnetic fields) get small round handles: drag them where you want.
const uxHandleLayer = document.createElement('div');
uxHandleLayer.className = 'ux-handle-layer';
function uxLetterOfReading(blockIdx, readingIdx) {
  const r = blockRanges[blockIdx];
  if (!r) return -1;
  for (let i = r.start; i <= r.end; i++) if (letters[i]?.readingIdx === readingIdx) return i;
  return -1;
}
function uxLetterBox(i) {
  const el = els[i];
  if (!el || el.style.display === 'none') return null;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  const c = container.getBoundingClientRect();
  return { x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2, h: r.height };
}
function uxNearestLetter(blockIdx, cx, cy) {
  const r = blockRanges[blockIdx];
  if (!r) return -1;
  let best = -1, bestD = Infinity;
  for (let i = r.start; i <= r.end; i++) {
    const b = uxLetterBox(i);
    if (!b) continue;
    const d = (b.x - cx) ** 2 + (b.y - cy) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
// where a peel point's part begins, as an index into the paragraph's letters (null: it is line-based)
function uxPeelPointStart(pt, n) {
  if (Number.isFinite(pt.fromGrapheme)) return Math.max(0, Math.min(n - 1, Number(pt.fromGrapheme)));
  if (Number.isFinite(pt.fromRatio)) return Math.max(0, Math.min(n - 1, Math.ceil(n * Number(pt.fromRatio))));
  return null;
}
function uxHandleSpecs() {
  const specs = [];
  const b = selectedBlockIdx;
  const lines = positions?.[b]?.lineIndices || [];
  currentBreakPoints.forEach((bp, k) => {
    const i = uxLetterOfReading(b, Number(bp.grapheme) || 0);
    const box = i >= 0 && uxLetterBox(i);
    if (box) specs.push({ key: `seam${k}`, kind: 'seam', x: box.x, y: box.y + box.h / 2, tip: `Seam ${k + 1}: drag onto another letter to move it` , k });
  });
  currentPeelPoints.forEach((pt, k) => {
    const flat = lines.flat();
    const start = uxPeelPointStart(pt, flat.length);
    const r = start === null ? (lines[Number(pt.fromLine ?? pt.line) || 0] || [])[0] : flat[start];
    const i = r === undefined ? -1 : uxLetterOfReading(b, r);
    const box = i >= 0 && uxLetterBox(i);
    if (box) specs.push({ key: `peel${k}`, kind: 'peel', x: box.x, y: box.y - box.h / 2, tip: `Peel point ${k + 1}: drag onto a letter to start this part there`, k });
  });
  if (motionOrbitInput?.checked && motionOrbitCx && motionOrbitCy) specs.push({ key: 'orbit', kind: 'centre', x: Number(motionOrbitCx.value) || 0, y: Number(motionOrbitCy.value) || 0, tip: 'Orbit centre: drag to move it' });
  if (drainEnabledInput?.checked && drainX && drainY) specs.push({ key: 'drain', kind: 'centre', x: Number(drainX.value) || 0, y: Number(drainY.value) || 0, tip: 'Drain hole: drag to move it (restarts the scene)' });
  (currentForceFields || []).forEach((f, k) => {
    if (f.enabled !== false && f.type === 'magnetic') specs.push({ key: `field${k}`, kind: 'centre', x: Number(f.cx) || 0, y: Number(f.cy) || 0, tip: `Magnet “${f.id}”: drag to move its centre`, k });
  });
  return specs;
}
const uxHandleEls = new Map();
let uxHandleDrag = null;
function uxUpdateHandles() {
  const show = uxEditorOpen() && !mobileRuntime && !isCanvasAuthoringToolActive?.() && uxOpt('handles');
  if (!show) { if (uxHandleLayer.isConnected) uxHandleLayer.remove(); return; }
  if (uxHandleLayer.parentNode !== container) container.appendChild(uxHandleLayer);
  const specs = uxHandleSpecs();
  const live = new Set();
  for (const s of specs) {
    live.add(s.key);
    let el = uxHandleEls.get(s.key);
    if (!el) {
      el = document.createElement('div');
      el.className = `ux-handle ux-handle-${s.kind}`;
      el.dataset.key = s.key;
      uxHandleLayer.appendChild(el);
      uxHandleEls.set(s.key, el);
    }
    if (el.dataset.tip !== s.tip) { el.dataset.tip = s.tip; el.title = s.tip; }
    if (uxHandleDrag?.key === s.key) continue; // follows the pointer
    const tf = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`;
    if (el.style.transform !== tf) el.style.transform = tf;
  }
  for (const [key, el] of uxHandleEls) if (!live.has(key)) { el.remove(); uxHandleEls.delete(key); }
}
(function uxHandleLoop() {
  try { uxUpdateHandles(); } catch (e) { /* the scene may be rebuilding */ }
  setTimeout(() => requestAnimationFrame(uxHandleLoop), 90);
})();
uxHandleLayer.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.ux-handle');
  if (!el) return;
  e.preventDefault();
  e.stopPropagation();
  el.setPointerCapture(e.pointerId);
  uxHandleDrag = { key: el.dataset.key, el, id: e.pointerId };
  el.classList.add('dragging');
});
uxHandleLayer.addEventListener('pointermove', (e) => {
  if (!uxHandleDrag || e.pointerId !== uxHandleDrag.id) return;
  const c = container.getBoundingClientRect();
  const x = e.clientX - c.left, y = e.clientY - c.top;
  uxHandleDrag.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  const key = uxHandleDrag.key;
  // centres follow live (orbit and magnets apply without a restart)
  if (key === 'orbit') { motionOrbitCx.value = String(Math.round(x)); motionOrbitCy.value = String(Math.round(y)); motionOrbitCx.dispatchEvent(new Event('input', { bubbles: true })); }
  if (key.startsWith('field')) { const f = currentForceFields[Number(key.slice(5))]; if (f) { f.cx = Math.round(x); f.cy = Math.round(y); state.currentForceFields = currentForceFields; uxFieldDirty = true; } }
});
let uxFieldDirty = false;
function uxEndHandleDrag(e) {
  if (!uxHandleDrag || e.pointerId !== uxHandleDrag.id) return;
  const { key, el } = uxHandleDrag;
  el.classList.remove('dragging');
  uxHandleDrag = null;
  if (e.type === 'pointercancel') return;
  const c = container.getBoundingClientRect();
  const x = e.clientX - c.left, y = e.clientY - c.top;
  const b = selectedBlockIdx;
  if (key.startsWith('seam')) {
    const i = uxNearestLetter(b, x, y);
    const bp = currentBreakPoints[Number(key.slice(4))];
    if (i >= 0 && bp && bp.grapheme !== letters[i].readingIdx) { bp.grapheme = letters[i].readingIdx; renderBreakPoints(); applyLiveEditorState(); triggerAutoReload(); }
  } else if (key.startsWith('peel')) {
    const i = uxNearestLetter(b, x, y);
    const pt = currentPeelPoints[Number(key.slice(4))];
    const lines = positions?.[b]?.lineIndices || [];
    if (i >= 0 && pt) {
      const r = letters[i].readingIdx;
      const flat = lines.flat();
      const from = uxPeelPointStart(pt, flat.length);
      if (from !== null) {
        // the start of this part moves; a part that ended where it began ends there too
        const pos = flat.indexOf(r);
        if (pos >= 0 && pos !== from) {
          const n = flat.length;
          if (Number.isFinite(pt.fromGrapheme)) {
            for (const other of currentPeelPoints) if (other !== pt && Number(other.toGrapheme) === from - 1) other.toGrapheme = Math.max(Number(other.fromGrapheme) || 0, pos - 1);
            pt.fromGrapheme = pos;
            if (Number.isFinite(pt.toGrapheme) && pt.toGrapheme < pos) pt.toGrapheme = pos;
          } else {
            const ratio = Math.round((pos / n) * 1000) / 1000;
            for (const other of currentPeelPoints) if (other !== pt && Number.isFinite(other.toRatio) && Math.abs(other.toRatio - pt.fromRatio) < 1e-6) other.toRatio = Math.max(Number(other.fromRatio) || 0, ratio);
            pt.fromRatio = ratio;
            if (Number.isFinite(pt.toRatio) && pt.toRatio < ratio) pt.toRatio = ratio;
          }
        }
      } else {
        const line = lines.findIndex(l => l.includes(r));
        if (line >= 0) pt.line = line;
      }
      renderPeelPoints(); applyLiveEditorState(); triggerAutoReload();
    }
  } else if (key === 'orbit') {
    motionOrbitCx.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (key === 'drain') {
    drainX.value = String(Math.round(x)); drainY.value = String(Math.round(y));
    drainX.dispatchEvent(new Event('input', { bubbles: true }));
    drainX.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (key.startsWith('field') && uxFieldDirty) {
    uxFieldDirty = false;
    renderForceFields(); applyLiveEditorState();
  }
  uxQueueMarks();
}
uxHandleLayer.addEventListener('pointerup', uxEndHandleDrag);
uxHandleLayer.addEventListener('pointercancel', uxEndHandleDrag);

// ── 14. "Add to this paragraph" / "Add to the scene": a real menu ────────────
// Everything a paragraph can take lives in different tabs (peel, motion, illustration, events…);
// this menu lists all of it with a line on what it does, marks what is already on, switches the
// thing on and jumps to its settings.
const uxById = id => document.getElementById(id);
const uxCheck = id => ({ target: () => uxById(id), on: () => Boolean(uxById(id)?.checked), add: () => { const el = uxById(id); if (!el.checked) { el.checked = true; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } return el; } });
const uxClick = (id, on) => ({ target: () => uxById(id), on, add: () => { const el = uxById(id); el.click(); return el; } });
const UX_PARAGRAPH_ADDS = [
  { group: 'Peeling', label: 'Peel point (peels left)', desc: 'Another place this paragraph starts peeling from, going left.', ...uxClick('peelPointAddLeft', () => currentPeelPoints.some(p => p.direction === 'left')) },
  { group: 'Peeling', label: 'Peel point (peels right)', desc: 'Another place this paragraph starts peeling from, going right.', ...uxClick('peelPointAddRight', () => currentPeelPoints.some(p => p.direction !== 'left')) },
  { group: 'Peeling', label: 'Seam', desc: 'The strip stops at a letter until you pull hard enough to rip past it.', ...uxClick('breakPointAdd', () => currentBreakPoints.length > 0) },
  { group: 'Peeling', label: 'All loose at once (grid)', desc: 'Every letter is loose from the start; popping one makes the ones above fall.', ...uxCheck('popGridInput') },
  { group: 'Peeling', label: 'Shrink gaps', desc: 'Big gaps in the peeled strip slowly close up.', ...uxCheck('shrinkGapsInput') },
  { group: 'Peeling', label: 'Letters fade when done', desc: 'Once the paragraph is peeled, its letters fade away.', ...uxCheck('eraseCompletedInput') },
  { group: 'Movement', label: 'Orbit', desc: 'Loose letters circle around a centre (drag its handle on the page).', ...uxCheck('motionOrbitInput') },
  { group: 'Movement', label: 'Buoyancy', desc: 'Loose letters float up, swaying a little.', ...uxCheck('motionBuoyancyInput') },
  { group: 'Movement', label: 'Stay on its line', desc: 'Loose letters slide sideways but are pulled back to their line.', ...uxCheck('motionLineLockInput') },
  { group: 'Movement', label: 'Drain from a hole', desc: 'The text comes out of a plughole like a strand of hair.', ...uxCheck('drainEnabledInput') },
  { group: 'Shape & pictures', label: 'Illustration', desc: 'A picture or a peelable line drawing under the paragraph.', target: () => uxById('attachTypeSelect'), on: () => Boolean(uxById('attachTypeSelect')?.value), add: () => { const el = uxById('attachTypeSelect'); if (!el.value) { el.value = 'placeholder'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } return el; } },
  { group: 'Shape & pictures', label: 'Text inside a shape', desc: 'The letters fill a circle, heart, star… instead of lines.', ...uxCheck('shapeToggle') },
  { group: 'Shape & pictures', label: 'Text on a path', desc: 'The text follows a curve you draw, or a ring.', ...uxCheck('textPathEnabled') },
  { group: 'Shape & pictures', label: 'Chat bubble', desc: 'The paragraph becomes a chat message, bubble and ticks included.', ...uxCheck('chatEnabled') },
  { group: 'Shape & pictures', label: 'Unknown script', desc: 'The paragraph is written in an invented alphabet, each word one peelable line.', ...uxCheck('scriptEnabled') },
  { group: 'Story', label: 'Event', desc: 'When something happens here (a word peeled, the paragraph done…), do something: sound, colour, reveal…', ...uxClick('eventTriggerAdd', () => currentTriggers.length > 0) },
  { group: 'Story', label: 'Timed button', desc: 'A button shows up after a while (to go on, or to choose).', ...uxCheck('timedBtnEnabled') },
  { group: 'Story', label: 'Starts hidden', desc: 'The paragraph is invisible until an event reveals it.', ...uxCheck('blockHiddenToggle') },
  { group: 'Story', label: 'Drag hint', desc: 'An arrow points at where to start pulling.', ...uxCheck('dragHintInput') }
];
const uxAddMenu = document.createElement('div');
uxAddMenu.className = 'ux-menu ux-add-menu';
uxAddMenu.hidden = true;
document.body.appendChild(uxAddMenu);
let uxAddItems = [], uxAddActive = 0, uxAddAnchor = null;
const UX_SCENE_ADD_DESC = {
  wind: 'Blows loose letters one way, over the whole page or inside an area.',
  magnet: 'Pulls (or pushes) loose letters toward a point you can drag on the page.',
  'cursor repel': 'Loose letters get out of the way of the pointer.',
  knot: 'Two lines tied together; the reader pulls them apart to undo the knot.',
  cable: 'A cable joining two lines, to loosen until it lets go.',
  bow: 'A bow tying two lines; pull an end to undo it.',
  tangle: 'Loose strands knotted together; slip or fidget the knot to free them.',
  'ingrown lines': 'Lines buried under the page: rub a pore open, then pull them out slowly.',
  tapeworm: 'A line with a tapeworm of text inside; pluck its hairs to let it out.',
  'telephone mast': 'A mast whose telephone line is the poem; rip it off and a phone rings.',
  spaghetti: 'A kitchen in text: fill the pot, boil it, rip the packet, cook the spaghetti, plate them.',
  'one strand': 'Two faces share one strand of text: pluck it to bring them closer, then pull the cord.',
  staircase: 'Pictures made of lines of poetry on a staircase wall: peel a line off and baggage tumbles down.',
  zipper: 'Two lines of poetry zipped together: pull the slider up to part them and see the text underneath.',
  'object scene': 'A page for solid objects with joints, motors and controls; scene files from the draw editor open in it.',
  'floor hole': 'A dark hole in the floor: loose letters that fall over it drop through and are gone.',
  parallax: 'The page sways a little against the cursor, for depth.',
  'ink drawing': 'Draw lines on the page by hand, in the game scenes\' ink style.',
  event: 'When something happens (a word peeled, a paragraph done…), do something.'
};
function uxSceneAddItems(select) {
  // the scene menu stays built by editor.js (from each section's own Add buttons)
  const items = [];
  for (const og of select.querySelectorAll('optgroup')) {
    for (const opt of og.querySelectorAll('option')) {
      const section = specialAddButtons[Number(opt.value)]?.closest('.editor-section');
      const help = section?.querySelector('summary')?.dataset.help || '';
      items.push({ group: og.label, label: opt.textContent, desc: UX_SCENE_ADD_DESC[opt.textContent.trim().toLowerCase()] || help.split(/(?<=\.)\s/)[0], on: () => false, target: () => section,
        add: () => { select.value = opt.value; select.dispatchEvent(new Event('change', { bubbles: true })); return section; } });
    }
  }
  return items;
}
// each add-on's icon (line icons from editor-settings.js)
const UX_ADD_ICONS = {
  'peel point (peels left)': 'arrowLeft', 'peel point (peels right)': 'arrowRight', seam: 'scissors', 'all loose at once (grid)': 'grid',
  'shrink gaps': 'shrink', 'letters fade when done': 'ghost', orbit: 'orbit', buoyancy: 'balloon', 'stay on its line': 'lineLock',
  'drain from a hole': 'drain', illustration: 'image', 'text inside a shape': 'heart', 'text on a path': 'curve', 'chat bubble': 'chat', 'unknown script': 'curve',
  event: 'zap', 'timed button': 'clock', 'starts hidden': 'eyeOff', 'drag hint': 'hand',
  wind: 'wind', magnet: 'magnet', 'cursor repel': 'pointer', knot: 'link', cable: 'cable', bow: 'bow', tangle: 'shuffle',
  'ingrown lines': 'sprout', tapeworm: 'worm', 'telephone mast': 'tower', spaghetti: 'pot', staircase: 'stairs', zipper: 'zipper', 'object scene': 'shapes'
};
function uxAddIcon(it) {
  const name = UX_ADD_ICONS[String(it.label || '').trim().toLowerCase()] || UX_ADD_ICONS[String(it.group || '').trim().toLowerCase()] || 'plus';
  return state.uxIcon ? state.uxIcon(name, 'ux-add-ico') : '';
}
function uxRenderAddMenu(filter = '') {
  const q = filter.trim().toLowerCase();
  const tr = (v) => (state.uxT ? state.uxT(v) : v) || '';
  const shown = uxAddItems.filter(it => !q || `${it.label} ${it.desc} ${it.group} ${tr(it.label)} ${tr(it.desc)} ${tr(it.group)}`.toLowerCase().includes(q));
  uxAddActive = Math.min(uxAddActive, Math.max(0, shown.length - 1));
  let html = '', lastGroup = '';
  shown.forEach((it, k) => {
    if (it.group !== lastGroup) { lastGroup = it.group; html += `<div class="ux-add-group">${uxEsc(it.group)}</div>`; }
    const on = (() => { try { return it.on(); } catch { return false; } })();
    html += `<button type="button" class="ux-add-item${k === uxAddActive ? ' active' : ''}${on ? ' on' : ''}" data-k="${uxAddItems.indexOf(it)}">${uxAddIcon(it)}<b>${uxEsc(it.label)}${on ? '<i>on</i>' : ''}</b><span>${uxEsc(it.desc || '')}</span></button>`;
  });
  uxAddMenu.querySelector('.ux-add-list').innerHTML = html || '<em>Nothing matches.</em>';
}
function uxOpenAddMenu(anchor, items, title) {
  uxAddItems = items; uxAddActive = 0;
  uxAddMenu.innerHTML = `<input type="search" class="ux-add-filter" placeholder="${uxEsc(title)}… type to filter" autocomplete="off" spellcheck="false"><div class="ux-add-list"></div>`;
  uxRenderAddMenu();
  uxAddMenu.hidden = false;
  const r = anchor.getBoundingClientRect();
  const w = uxAddMenu.offsetWidth, h = Math.min(uxAddMenu.offsetHeight, window.innerHeight - 16);
  uxAddMenu.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
  uxAddMenu.style.top = `${r.bottom + 4 + h > window.innerHeight - 8 ? Math.max(8, r.top - 4 - h) : r.bottom + 4}px`;
  const filter = uxAddMenu.querySelector('.ux-add-filter');
  filter.addEventListener('input', () => { uxAddActive = 0; uxRenderAddMenu(filter.value); });
  filter.addEventListener('keydown', (e) => {
    const buttons = [...uxAddMenu.querySelectorAll('.ux-add-item')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); uxAddActive = (uxAddActive + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % Math.max(1, buttons.length); uxRenderAddMenu(filter.value); uxAddMenu.querySelector('.ux-add-item.active')?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); buttons[uxAddActive]?.click(); }
    if (e.key === 'Escape') { e.preventDefault(); uxAddMenu.hidden = true; anchor.focus(); }
  });
  requestAnimationFrame(() => filter.focus());
}
uxAddMenu.addEventListener('click', (e) => {
  const b = e.target.closest('.ux-add-item');
  if (!b) return;
  const it = uxAddItems[Number(b.dataset.k)];
  uxAddMenu.hidden = true;
  if (!it) return;
  let target;
  try { target = it.on() ? it.target() : it.add(); } catch (err) { console.warn('add:', err); }
  // jump to its settings
  setTimeout(() => {
    const el = target;
    const section = el?.closest?.('.editor-section');
    const lastItem = section?.querySelector('.event-trigger-item:last-of-type, .peel-point-item:last-of-type, .seam-point-item:last-of-type');
    uxRevealElement(lastItem || el);
    uxQueueDots();
  }, 80);
});
document.addEventListener('pointerdown', (e) => { if (!uxAddMenu.hidden && !uxAddMenu.contains(e.target) && !e.target.closest('.ux-add-open')) uxAddMenu.hidden = true; }, true);
window.addEventListener('resize', () => { uxAddMenu.hidden = true; });
for (const select of document.querySelectorAll('select.special-add-select')) {
  const scene = select.id === 'specialAddScene';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ux-add-open';
  btn.textContent = scene ? '+ Add to the scene…' : '+ Add to this paragraph…';
  btn.dataset.help = scene
    ? 'Scene-wide mechanics: force fields, ties, tangles, ingrown lines, the tapeworm, the telephone mast…'
    : 'Everything this paragraph can have: peel points, seams, orbit, drain, illustration, shape, chat bubble, events… Picking one switches it on and takes you to its settings.';
  select.classList.add('ux-add-native');
  select.after(btn);
  const label = select.closest('.special-add-row')?.querySelector('label');
  if (label) label.classList.add('ux-add-native');
  btn.addEventListener('click', () => {
    if (!uxAddMenu.hidden && uxAddAnchor === btn) { uxAddMenu.hidden = true; return; }
    uxAddAnchor = btn;
    refreshSpecialAdd();
    const items = scene ? uxSceneAddItems(select) : [...UX_PARAGRAPH_ADDS, ...uxSceneAddItems(select).filter(it => !/^event$/i.test(it.label))];
    uxOpenAddMenu(btn, items, scene ? 'Add to the scene' : 'Add to this paragraph');
  });
}

// the later layers (editor-settings.js, editor-tools.js) are separate blocks: they reach these through state.ux
state.ux = Object.assign(state.ux || {}, {
  esc: uxEsc, sceneKey: uxCurrentSceneKey, editorOpen: uxEditorOpen, afterRefreshHooks: uxAfterRefreshHooks, baseRefresh: uxBaseRefresh,
  selectBlock: uxSelectBlock, openInlineEditor: uxOpenInlineEditor, blockAtPoint: uxBlockAtPoint, pointInContainer: uxPointInContainer,
  searchCandidates: uxSearchCandidates, search: uxSearch, revealElement: uxRevealElement, searchRow: uxSearchRow, searchInput: uxSearchInput,
  replay: uxReplay, labelFor: uxLabelFor, queueDots: uxQueueDots, queueMarks: uxQueueMarks, updateSectionDots: uxUpdateSectionDots,
  describeStep: uxDescribeStep, diffConfigs: uxDiffConfigs, meaningful: uxMeaningful, hash: uxHash, backupToHistory: uxBackupToHistory,
  renderSteps: uxRenderSteps, goToStep: uxGoToStep, stepsSection: uxStepsSection, previewSection: uxPreviewSection,
  peelTo: uxPeelTo, rebuildAndPeel: uxRebuildAndPeel, peeledFraction: uxPeeledFraction, syncScrub: uxSyncScrub,
  refValues: () => uxRefValues, applyOriginal: uxApplyOriginal, markChanged: uxMarkChangedFields,
  openAddMenu: uxOpenAddMenu, paragraphAdds: UX_PARAGRAPH_ADDS, sceneAddItems: uxSceneAddItems, letterBox: uxLetterBox,
  letterOfReading: uxLetterOfReading, nearestLetter: uxNearestLetter, handleLayer: uxHandleLayer, peelModeIcon: peelModeIconSvg,
  newScene: state.uxNewScene, flash: uxFlashSelectedBlock, nameNextStep: uxNameNextStep, lastTouched: () => uxLastTouched
});

// the editor may have opened (and rendered) before this layer was installed
if (uxEditorOpen()) for (const hook of uxAfterRefreshHooks) { try { hook(); } catch (e) { console.warn('editor-ux hook:', e); } }

} catch (err) {
  console.error('editor-ux failed:', err);
}
