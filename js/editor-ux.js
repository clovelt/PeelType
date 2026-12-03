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
const uxEsc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function uxCurrentSceneKey() { return localStorage.getItem('tirita.scene') || 'default'; }
// after editor.js re-renders the panel (block switch, load…), the layers below refresh themselves
const uxAfterRefreshHooks = [];
{
  const baseRefresh = refreshVisualEditor;
  refreshVisualEditor = function uxRefreshVisualEditor(...args) {
    const out = baseRefresh.apply(this, args);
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
  document.addEventListener('pointerdown', (e) => { if (!wrap.contains(e.target) && !list.contains(e.target)) list.hidden = true; });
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
  return { x: e.clientX - frameViewport.containerLeft, y: e.clientY - frameViewport.containerTop };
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
  if (!uxEditorOpen() || e.button !== 0 || isCanvasAuthoringToolActive()) return;
  if (e.target.closest?.('button, a, input, textarea, select, .ux-handle, .ux-inline-editor')) return;
  if (uxAnyDragFor(e.pointerId)) return;
  uxPicks.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
});
window.addEventListener('pointerup', (e) => {
  const pick = uxPicks.get(e.pointerId);
  uxPicks.delete(e.pointerId);
  if (!pick || !uxEditorOpen()) return;
  if (Math.hypot(e.clientX - pick.x, e.clientY - pick.y) > 5 || performance.now() - pick.t > 600) return;
  const p = uxPointInContainer(e);
  const idx = uxBlockAtPoint(p.x, p.y);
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
  if (!uxEditorOpen() || isCanvasAuthoringToolActive()) return;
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
  'chat bubble': { collapse: true, used: () => uxChecked(document.getElementById('chatEnabled')) },
  modifiers: { collapse: true, used: () => uxChecked(shapeToggle) || uxChecked(textPathEnabled) },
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
document.addEventListener('pointerdown', (e) => { if (!uxSearchRow.contains(e.target)) uxSearchResults.hidden = true; });
// "/" focuses the search while the editor is open (not while typing somewhere)
window.addEventListener('keydown', (e) => {
  if (e.key !== '/' || !uxEditorOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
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
document.addEventListener('pointerdown', (e) => { if (!uxRestartMenu.contains(e.target) && e.target !== reloadButton) uxRestartMenu.hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') uxRestartMenu.hidden = true; });

// ── 6. Which settings restart the piece (↻), and numbers that look like sliders ───
// Most settings apply live. The ones that rebuild the letters (peel order, layout, illustrations…)
// carry a small ↻ after their label; with Auto update on, changing one restarts the piece.
function uxLabelFor(control) {
  if (!control) return null;
  if (control.id) {
    const byFor = editorPanel.querySelector(`label[for="${CSS.escape(control.id)}"]`);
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

// the editor may have opened (and rendered) before this layer was installed
if (uxEditorOpen()) for (const hook of uxAfterRefreshHooks) { try { hook(); } catch (e) { console.warn('editor-ux hook:', e); } }

} catch (err) {
  console.error('editor-ux failed:', err);
}
