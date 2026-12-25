// Colour fields (an editor layer, eval'd right after editor.js, same scope). Every <input type="color"> stays in
// the page as the holder of its value (`value` still reads and writes #rrggbb, `input` fires while choosing,
// `change` when done) and gets a swatch beside it that opens the editor's own picker (js/colour-picker.js,
// fetched only when a field is about to be used). One use of the picker is one undo step.
try {

const COLOUR = 'input[type="color"]';
const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
const swatches = new WeakMap(); // input → its swatch
let picker = null, loading = null, use = null, hold = false, holdKept = false, holdTimer = 0, asked = 0;

// ── one undo step per use: nothing becomes a step while it lasts ──
const pushUndo = maybePushUndo;
maybePushUndo = function (str) { if (!hold) pushUndo(str); };
function settle() {
  clearTimeout(holdTimer);
  if (!hold || use) return;
  hold = false;
  clearTimeout(liveUndoTimer); liveUndoTimer = null;
  const now = localStorage.getItem('tirita.pieceConfig');
  if (holdKept) maybePushUndo(now);
  else lastUndoPushedStr = now || lastUndoPushedStr; // the old colour was put back: no step
}

// ── the field and its swatch ──
// see-through fields are two fields: the colour here, how solid it is in the number beside it
function partnerOf(input) {
  if (input.classList.contains('gradient-stop-color')) return input.closest('.gradient-stop-item')?.querySelector('.gradient-stop-alpha') || null;
  if (input.dataset.paint === 'hex') return input.closest('.dx-row')?.querySelector('.dx-alpha') || null;
  return input.closest('.dx-color')?.querySelector('input:not([type="color"])') || null;
}
const alphaOf = (el) => { const n = Number(String(el?.value ?? '').replace(',', '.')); return el && el.value !== '' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1; };
function paintSwatch(input) {
  const s = swatches.get(input);
  if (!s) return;
  const fill = s.firstChild, faces = input.dataset.paint === 'hex'; // the faces share one opacity field: shown solid
  fill.style.background = input.value;
  fill.style.opacity = faces ? '' : String(alphaOf(partnerOf(input)));
  s.setAttribute('aria-disabled', String(input.disabled));
  s.tabIndex = input.disabled ? -1 : 0;
}
// code that sets a value fires no event: the swatch follows the setter
function watchValue(el, then) {
  if (Object.getOwnPropertyDescriptor(el, 'value')) return;
  Object.defineProperty(el, 'value', { configurable: true, enumerable: true, get() { return nativeValue.get.call(this); }, set(v) { nativeValue.set.call(this, v); then(); } });
}
function upgrade(input) {
  if (swatches.has(input) || input.classList.contains('ux-colour-at')) return;
  const s = document.createElement('span');
  s.className = 'ux-col-swatch';
  s.setAttribute('role', 'button');
  if (partnerOf(input) && input.dataset.paint !== 'hex') s.classList.add('through'); // see-through: the colour lies on checks
  s.appendChild(document.createElement('i'));
  const row = input.closest('.editor-row, label');
  const help = input.getAttribute('data-help') || input.closest('[data-help]')?.getAttribute('data-help') || 'Choose a colour.';
  s.setAttribute('data-help', help);
  if (input.dataset.helpTitle) s.dataset.helpTitle = input.dataset.helpTitle;
  s.setAttribute('aria-label', input.getAttribute('aria-label') || row?.querySelector('label, span')?.textContent?.trim() || 'Colour');
  swatches.set(input, s);
  input.classList.add('ux-col-held');
  input.tabIndex = -1;
  input.after(s);
  watchValue(input, () => paintSwatch(input));
  const partner = partnerOf(input);
  if (partner) watchValue(partner, () => paintSwatch(input));
  new MutationObserver(() => paintSwatch(input)).observe(input, { attributes: true, attributeFilter: ['disabled', 'value'] });
  s.addEventListener('click', (e) => { e.preventDefault(); openColour(input, s); }); // (no click on the label around it)
  s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); openColour(input, s); } });
  // a right click on the swatch is a right click on the field (back to the original, the other language's value)
  s.addEventListener('contextmenu', (e) => {
    const again = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY });
    input.dispatchEvent(again);
    e.stopPropagation();
    if (again.defaultPrevented) e.preventDefault();
  });
  for (const type of ['pointerenter', 'pointerdown', 'focus']) s.addEventListener(type, warm);
  paintSwatch(input);
}
const upgradeIn = (node) => {
  if (node.nodeType !== 1) return;
  if (node.matches(COLOUR)) upgrade(node);
  else if (node.firstElementChild) node.querySelectorAll(COLOUR).forEach(upgrade);
};
const watchFields = (root) => {
  upgradeIn(root);
  new MutationObserver((recs) => { for (const r of recs) r.addedNodes.forEach(upgradeIn); }).observe(root, { childList: true, subtree: true });
  root.addEventListener('input', (e) => { // the opacity beside a colour shows on its swatch
    const row = e.target.closest?.('.gradient-stop-item, .dx-color');
    if (row) row.querySelectorAll(COLOUR).forEach(paintSwatch);
  });
};
[editorPanel, editorUtilityPanel].filter(Boolean).forEach(watchFields);
queueMicrotask(() => document.querySelectorAll('.ux-toolopts').forEach(watchFields)); // made by a later layer
// a click that reaches a field itself (its label, or code calling click()) opens ours, never the browser's
document.addEventListener('click', (e) => {
  if (!e.target.matches?.(COLOUR)) return;
  e.preventDefault();
  openColour(e.target, swatches.get(e.target) || e.target);
}, true);

// ── the picker ──
function loadPicker() {
  return loading ||= import(new URL('js/colour-picker.js', document.baseURI).href).then((m) => (picker = m.createPicker({
    T: (s) => (state.uxT ? state.uxT(s) : s),
    icon: (name) => state.uxIcon(name),
    lang: () => state.uxSettings?.lang,
    dark: () => document.body.dataset.uxTheme === 'night',
    settings: () => state.uxSettings,
    set: (key, value) => state.uxSet(key, value),
    vendor: () => Promise.all([import('vue'), import(new URL('js/vendor/tweeq.js', document.baseURI).href)]).then(([vue, tq]) => ({ vue, tq }))
  }))).catch((e) => { loading = null; console.warn('the colour picker failed to load:', e?.message || e); throw e; });
}
function warm() { loadPicker().then((p) => p.warm(), () => {}); }

// the same field again, should the panel have been drawn anew under the picker
function finder(input) {
  if (input.id) return () => document.getElementById(input.id);
  if (input.dataset.key) return () => [...document.querySelectorAll(`${COLOUR}[data-key]`)].find((el) => el.dataset.key === input.dataset.key);
  const like = input.dataset.brush ? `.ux-toolopts ${COLOUR}` : `${COLOUR}.${[...input.classList].filter((c) => c !== 'ux-col-held')[0]}`;
  try { const i = [...document.querySelectorAll(like)].indexOf(input); return () => document.querySelectorAll(like)[i]; } catch { return () => null; }
}
const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));

async function openColour(input, anchor) {
  if (input.disabled) return;
  if (use?.input === input) { picker.close(true); return; }
  const ask = ++asked, inPage = input.isConnected; // (the palette's field never is)
  const p = picker || await loadPicker().catch(() => null);
  if (!p || ask !== asked || (inPage && !input.isConnected)) return;
  if (p.isOpen) p.close(true);
  settle();
  flushLiveUndoStep(); // an edit still waiting is its own step
  input.dispatchEvent(new FocusEvent('focus')); // which field a palette colour goes to
  if (input.dataset.paint) input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); // that face's opacity
  if (!state.uxColourKeys) {
    for (const hook of ['uxPageKeys', 'shortcutsTakeKey']) { // the editor's shortcuts stay out of the picker
      const base = state[hook];
      state[hook] = (e) => picker.el.contains(e.target) || Boolean(base?.(e));
    }
    state.uxColourKeys = true;
  }
  hold = true;
  const partner = partnerOf(input);
  const u = use = { input, partner, find: finder(input), value: input.value, alpha: partner ? partner.value : null };
  const current = () => {
    if (!u.input.isConnected) {
      const again = u.find();
      if (again) { u.input = again; u.partner = partnerOf(again); upgrade(again); }
    }
    return u.input;
  };
  const set = (el, value) => {
    el.value = value;
    if (el.dataset.numberInput) el.dataset.lastNumericValue = el.value;
    fire(el, 'input');
  };
  // a `change` that is not ours: someone else chose for this field, and the use ends there
  const taken = () => { u.told = true; queueMicrotask(() => { if (use === u) picker.close(true); }); };
  input.addEventListener('change', taken);
  await p.open({
    anchor,
    value: input.value,
    alpha: partner ? alphaOf(partner) : null,
    onChange: (hex, alpha) => {
      if (use !== u) return;
      const el = current();
      if (el.value !== hex) set(el, hex);
      if (alpha !== null && u.partner && alphaOf(u.partner) !== alpha) set(u.partner, String(alpha));
    },
    onClose: (keep) => {
      if (use !== u) return;
      input.removeEventListener('change', taken);
      const el = current();
      const colour = el.value !== u.value, solid = u.partner && u.partner.value !== u.alpha;
      if (!keep) {
        if (colour) set(el, u.value);
        if (solid) set(u.partner, u.alpha); // (who acts on `change` alone never heard the dragged colour)
      } else {
        if (colour && !u.told) fire(el, 'change');
        if (solid) fire(u.partner, 'change');
      }
      use = null;
      holdKept = keep && Boolean(colour || solid);
      paintSwatch(el);
      if (el.classList.contains('ux-colour-at') && !holdKept) el.remove();
      // (some fields apply a moment later: the step waits for them)
      clearTimeout(holdTimer);
      holdTimer = setTimeout(settle, 450);
    }
  });
}

// ── keys: before every other listener, this one being the first the editor adds ──
window.addEventListener('keydown', (e) => {
  const undo = (e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z' || e.key === 'y');
  if (!picker?.isOpen) { if (undo) settle(); return; }
  if (picker.key(e)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (undo && !e.target.matches?.('input[type="text"]')) { picker.close(true); settle(); }
}, true);
for (const id of ['editorUndo', 'editorRedo']) document.getElementById(id)?.addEventListener('click', settle, true);
window.addEventListener('pagehide', settle);
new MutationObserver(() => { if (picker?.isOpen && !document.body.classList.contains('editor-open') && use && !use.input.classList.contains('ux-colour-at')) picker.close(true); })
  .observe(document.body, { attributes: true, attributeFilter: ['class'] });

state.uxColour = { open: openColour, close: (keep = true) => picker?.close(keep), isOpen: () => Boolean(picker?.isOpen), settle };

} catch (err) {
  console.error('editor-colour failed:', err);
}
