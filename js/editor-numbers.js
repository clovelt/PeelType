// Number fields (an editor layer, eval'd after editor-tools.js, same scope). Every number field, range and angle
// of the editor shows as the vendored control library's own number (or angle) control. The native <input> stays
// in the page as the holder of its value: code reads and writes it as before, and the control writes into it and
// fires `input` while changing and `change` when done. One use of a control is one undo step. A control is
// mounted when its field is first seen, and the library is fetched only then; if it never arrives, the fields
// stay as they are.
try {

const FIELDS = 'input[type="number"], input[data-number-input="true"], input[type="range"]';
const ANGLES = ['gradientAngle', 'ringPathStartAngle', 'shapeRotation'];
const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
const fields = new WeakMap(); // input → its field
const live = new Set(); // the mounted fields
const inUse = new Set(); // the fields changed by the use in hand
let lib = null, libWait = null, portal = null, pressing = null, pending = null, hold = false, holdTimer = 0;

// ── one undo step per use: nothing becomes a step while it lasts ──
const pushUndo = maybePushUndo;
maybePushUndo = function (str) { if (!hold) pushUndo(str); };
// A lone 0 typed on the way to 0.5 was not taken as the value while the field had the focus. Now its control has
// it: the same holds, by the same rule, while the control is typed in (not while it is dragged).
const pendingEdit = isPendingNumericEdit;
isPendingNumericEdit = function (input) {
  if (pendingEdit(input)) return true;
  if (!input?.dataset?.numberInput || pressing) return false;
  const typed = fields.get(input)?.host?.querySelector('input:focus');
  return Boolean(typed && /^0+$/.test(typed.value.trim()) && Number(input.dataset.lastNumericValue || 0) > 0);
};
function beginUse(f) {
  if (inUse.has(f)) return;
  if (!inUse.size) { hold = true; }
  inUse.add(f);
  f.before = nativeValue.get.call(f.input);
  if (f.input.type === 'range') f.input.dispatchEvent(new PointerEvent('pointerdown'));
}
function endUse() {
  clearTimeout(holdTimer);
  if (!inUse.size) return;
  let changed = false;
  for (const f of inUse) {
    if (nativeValue.get.call(f.input) === f.before) continue;
    changed = true;
    f.writing = true;
    f.input.dispatchEvent(new Event('change', { bubbles: true }));
    f.writing = false;
  }
  inUse.clear();
  hold = false;
  clearTimeout(liveUndoTimer); liveUndoTimer = null;
  const now = localStorage.getItem('tirita.pieceConfig');
  if (changed) maybePushUndo(now);
  else lastUndoPushedStr = now || lastUndoPushedStr; // put back as it was: no step
}
const endSoon = () => { clearTimeout(holdTimer); holdTimer = setTimeout(() => { if (!pressing) endUse(); }, 0); };

// ── the field and the library's control for it ──
const attr = (el, name) => { const v = el?.getAttribute(name); const n = v === null || v === undefined || v === '' ? NaN : Number(v); return Number.isFinite(n) ? n : null; };
function read(f) {
  const { input, range, st } = f;
  const text = nativeValue.get.call(input).trim().replace(',', '.');
  const n = text === '' ? NaN : Number(text);
  const own = [attr(input, 'min'), attr(input, 'max')];
  const min = own[0] ?? attr(range, 'min'), max = own[1] ?? attr(range, 'max');
  const step = attr(input, 'step') ?? attr(range, 'step') ?? 1;
  st.min = min ?? undefined;
  st.max = max ?? undefined;
  // a side the value is already past is not clamped: showing a field never changes it
  st.clampMin = own[0] !== null && !(n < own[0]);
  st.clampMax = own[1] !== null && !(n > own[1]);
  st.step = step > 0 ? step : 1;
  // the bar is where the value lies between the limits; limits thousands of steps apart are only limits
  st.bar = min !== null && max !== null && (input.type === 'range' || range || (max - min) / st.step <= 1000) ? Math.min(Math.max(0, min), max) : false; // filled from nought, or from the limit nearest it
  st.empty = !Number.isFinite(n);
  st.value = st.empty ? Math.min(Math.max(0, st.clampMin ? min : 0), st.clampMax ? max : Math.max(0, min ?? 0)) : n;
  st.disabled = input.matches(':disabled') || input.readOnly;
  if (!f.host) return;
  f.host.classList.toggle('empty', st.empty);
  f.host.classList.toggle('ux-changed', input.classList.contains('ux-changed'));
  f.host.style.display = input.style.display === 'none' || input.hidden ? 'none' : '';
  const help = input.getAttribute('data-help') || range?.getAttribute('data-help');
  if (help && f.host.getAttribute('data-help') !== help) f.host.setAttribute('data-help', help);
  if (input.dataset.helpTitle) f.host.dataset.helpTitle = input.dataset.helpTitle;
}
function write(f, v) {
  let s = '';
  if (v !== '') {
    if (f.st.clampMin) v = Math.max(v, f.st.min);
    if (f.st.clampMax) v = Math.min(v, f.st.max);
    s = String(+v.toPrecision(12));
  }
  const old = nativeValue.get.call(f.input);
  if (s === old || (s !== '' && old !== '' && Number(s) === Number(old))) return;
  beginUse(f);
  f.writing = true;
  f.input.value = s;
  f.input.dispatchEvent(new Event('input', { bubbles: true }));
  f.writing = false;
  f.st.empty = s === '';
  f.host.classList.toggle('empty', f.st.empty);
}
// the library also says values by itself (as it appears): only what a person does is written
const atWork = () => pressing || document.activeElement?.closest?.('.ux-num, .ux-num-portal');
function said(f, v) {
  if (!Number.isFinite(v) || !atWork()) return;
  // the dial has no limits of its own, and turns in far finer steps than the field
  if (f.st.angle) {
    if (pressing === f && !f.host.querySelector('input:focus')) v = Number(v.toFixed(String(f.st.step).split('.')[1]?.length || 0));
    v = Math.min(Math.max(v, f.st.clampMin ? f.st.min : v), f.st.clampMax ? f.st.max : Infinity);
  }
  f.st.value = v;
  if (pending === f) return; // a press that has not moved yet may be only a click
  write(f, v);
}
function done(f) {
  if (f.cleared) { f.cleared = false; write(f, ''); }
  endSoon();
}

// its place is that of the field it shows as
function measure(f) {
  const el = f.input, box = el.getBoundingClientRect(), cs = getComputedStyle(el), up = el.parentElement, ps = up && getComputedStyle(up);
  if (!box.width || !up) return null;
  const inner = up.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
  const style = {
    width: f.range || Math.abs(box.width - inner) < 2 ? '100%' : `${box.width}px`,
    height: `${Math.max(20, Math.round(el.type === 'range' ? (f.range ? f.input.offsetHeight : 22) : el.offsetHeight))}px`,
    fontFamily: cs.fontFamily, fontSize: cs.fontSize,
    margin: cs.margin, alignSelf: cs.alignSelf, justifySelf: cs.justifySelf,
    flex: f.range ? '1 1 100%' : `${cs.flexGrow} ${cs.flexShrink} ${cs.flexBasis}`,
    gridColumn: f.range ? '1 / -1' : cs.gridColumn, gridRow: cs.gridRow
  };
  // the last thing of a row takes what the row leaves, so that a longer label (another language) still fits
  const ends = !f.range && Math.abs(box.right - (up.getBoundingClientRect().right - parseFloat(ps.paddingRight) - parseFloat(ps.borderRightWidth))) < 2;
  if (ends && ps.display.includes('grid')) style.width = '100%';
  else if (ends && ps.display.includes('flex') && !ps.flexDirection.startsWith('column')) Object.assign(style, { width: '0', flex: '1 1 0' });
  return { style, width: f.range ? up.clientWidth : box.width };
}
function mount(f, m) {
  const { input, range } = f, host = document.createElement('div');
  host.className = 'ux-num';
  Object.assign(host.style, m.style);
  host.style.setProperty('--tq-input-height', m.style.height);
  host.style.setProperty('--tq-font-numeric', m.style.fontFamily); // the figures the fields had
  f.host = host;
  const angle = (ANGLES.includes(input.id) || input.hasAttribute('data-angle'));
  f.st.angle = angle && m.width >= 100;
  f.st.suffix = angle ? '°' : input.id === 'uxPeelScrub' ? '%' : '';
  read(f);
  input.after(host);
  for (const el of [input, range]) if (el) { el.classList.add('ux-num-held'); el.tabIndex = -1; }
  // the value set by code fires no event: the control follows the setter
  Object.defineProperty(input, 'value', { configurable: true, enumerable: true, get() { return nativeValue.get.call(this); }, set(v) { nativeValue.set.call(this, v); if (!f.writing) read(f); } });
  const follow = () => { if (!f.writing) read(f); };
  input.addEventListener('input', follow);
  input.addEventListener('change', follow);
  new MutationObserver(follow).observe(input, { attributes: true, attributeFilter: ['disabled', 'readonly', 'min', 'max', 'step', 'value', 'class', 'style', 'hidden', 'data-help', 'data-help-title'] });
  input.addEventListener('focus', () => { if (!pressing) host.querySelector('input.input')?.focus({ preventScroll: true }); });

  host.addEventListener('pointerdown', (e) => {
    pressing = f;
    pending = e.button === 0 && !host.querySelector('input:focus') ? f : null;
    f.from = [e.clientX, e.clientY, e.pointerType === 'mouse' ? 3 : 5, e.pointerType === 'touch'];
    // the dial takes the focus only after its drag has begun: focused first, it lets go of a field chosen before
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey) e.target.closest?.('.TqInputRotary')?.focus({ preventScroll: true });
  }, true);
  // commas are decimal points; a field emptied by hand is emptied when done
  host.addEventListener('input', (e) => {
    const el = e.target;
    if (el.value.includes(',')) { const at = el.selectionStart; el.value = el.value.replace(/,/g, '.'); try { el.setSelectionRange(at, at); } catch {} }
    f.cleared = el.value.trim() === '';
    host.classList.toggle('empty', false);
  }, true);
  // what the control's own input fires is not the field's: the field speaks for itself
  for (const type of ['input', 'change']) host.addEventListener(type, (e) => e.stopPropagation());
  host.addEventListener('focusout', (e) => { if (!host.contains(e.relatedTarget)) { done(f); read(f); } });
  // a right click on the control is a right click on the field (back to the original, the other language's value)
  host.addEventListener('contextmenu', (e) => {
    const again = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY });
    input.dispatchEvent(again);
    if (again.defaultPrevented) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  host.addEventListener('contextmenu', (e) => e.stopPropagation());
  host.addEventListener('click', (e) => e.preventDefault()); // no click on the label around it
  live.add(f);
  lib.add(f);
}
function unmount(f) {
  live.delete(f);
  if (pressing === f) pressing = pending = null;
  lib.remove(f);
  f.host.remove();
}
// the control's input answers to the field's names
function dress(f) {
  const el = f.host?.querySelector('input.input');
  if (!el) return;
  el.spellcheck = false;
  el.autocomplete = 'off';
  el.setAttribute('inputmode', f.input.getAttribute('inputmode') || 'decimal');
  const name = f.input.getAttribute('aria-label') || (f.input.labels?.[0] || f.input.closest('.editor-row, .property-field')?.querySelector('label'))?.textContent?.trim();
  if (name) el.setAttribute('aria-label', name);
  if (f.input.dataset.key) el.dataset.key = f.input.dataset.key;
}

addEventListener('pointermove', (e) => {
  const f = pending;
  if (!f) return;
  const dx = Math.abs(e.clientX - f.from[0]), dy = Math.abs(e.clientY - f.from[1]);
  // a finger going up or down is scrolling the panel, not changing the field it started on
  if (Math.hypot(dx, dy) < f.from[2] || (f.from[3] && dx <= dy)) return;
  pending = null;
  write(f, f.st.value);
}, true);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => {
  if (!pressing) return;
  const untouched = pending;
  setTimeout(() => {
    pressing = pending = null;
    if (untouched?.host) read(untouched); // a press that never became a drag leaves what was there
    if (!document.activeElement?.closest?.('.ux-num input, .ux-num-portal')) endUse();
  }, 0);
}, true);

// ── the library ──
const CSS = `
.ux-num, .ux-num-portal, .ux-tg, .ux-bt { --tq-color-accent: var(--ux-accent, #1f6f52); --tq-color-on-accent: var(--ux-bg-solid); --tq-color-accent-hover: color-mix(in srgb, var(--ux-accent, #1f6f52) 82%, var(--ux-ink)); --tq-color-accent-soft: color-mix(in srgb, var(--ux-accent, #1f6f52) 18%, var(--ux-field)); --tq-color-accent-soft-hover: color-mix(in srgb, var(--ux-accent, #1f6f52) 28%, var(--ux-field));
  --tq-color-background: var(--ux-bg-solid); --tq-color-text: var(--ux-ink); --tq-color-text-mute: var(--ux-ink-2); --tq-color-text-subtle: color-mix(in srgb, var(--ux-ink) 45%, transparent); --tq-color-surface: var(--ux-bg); --tq-color-border: var(--ux-line); --tq-color-border-subtle: color-mix(in srgb, var(--ux-line) 55%, transparent); --tq-color-shadow: rgba(30, 30, 30, .2);
  --tq-color-input: color-mix(in srgb, var(--ux-ink) 8%, var(--ux-field)); --tq-color-input-hover: color-mix(in srgb, var(--ux-accent, #1f6f52) 12%, var(--ux-field)); --tq-color-neutral: color-mix(in srgb, var(--ux-ink) 14%, var(--ux-field)); --tq-color-neutral-hover: color-mix(in srgb, var(--ux-ink) 22%, var(--ux-field));
  --tq-font-ui: var(--ux-font); --tq-font-code: ui-monospace, SFMono-Regular, Menlo, monospace;
  --tq-radius-input: max(2px, calc(var(--ux-radius) * .5)); --tq-radius-popup: var(--ux-radius); --tq-shadow-menu: var(--ux-shadow); --tq-shadow-popup: var(--ux-shadow); }
.ux-num-portal { --tq-font-numeric: ui-monospace, SFMono-Regular, Menlo, monospace; position: fixed; left: 0; top: 0; z-index: 2770; font: var(--ux-fs)/1 var(--ux-font); color: var(--ux-ink); }
.ux-num { position: relative; box-sizing: border-box; min-width: 0; line-height: 1; color: var(--ux-ink); user-select: none; -webkit-user-select: none; touch-action: pan-y; cursor: auto; }
.ux-num .TqInputNumber, .ux-num .TqInputNumber input { touch-action: pan-y; }
.ux-num *, .ux-num *::before, .ux-num *::after { box-sizing: border-box; margin: 0; padding: 0; }
.ux-num .TqInputTextBase { width: 100%; min-width: 0; overflow: visible; }
.ux-num .TqInputAngle > .number { flex: 1; min-width: 0; }
.ux-num.ux-num.ux-num input.input { position: absolute; left: .5em; right: .5em; width: calc(100% - 1em); height: var(--tq-input-height); min-height: 0; min-width: 0; margin: 0; padding: 0; border: 0; outline: 0; border-radius: 0; background: transparent; box-shadow: none; color: inherit; font: inherit; font-variant-numeric: tabular-nums; text-align: center; -webkit-appearance: none; appearance: none; }
.ux-num.ux-num.ux-num input.input.has-inactive-content:not(:focus) { opacity: 0; }
.ux-num.ux-num button.TqInputRotary { flex: none !important; min-width: 0 !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 50% !important; background: transparent !important; box-shadow: none !important; }
.ux-num.empty .input, .ux-num.empty .inactive-content { color: transparent !important; }
.ux-num.empty::after { content: "—"; position: absolute; inset: 0; z-index: 2; display: flex; align-items: center; justify-content: center; pointer-events: none; color: var(--ux-ink-2); }
.ux-num-held.ux-num-held.ux-num-held { position: absolute !important; opacity: 0 !important; width: 1px !important; height: 1px !important; min-width: 0 !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; flex: none !important; pointer-events: none; }
.ux-num + .ux-scrub-pct, .ux-to-width .ux-num + output { display: none; }
body.ux-noanim .ux-num *, body.ux-noanim .ux-num-portal * { animation: none !important; transition: none !important; }
@media (pointer: coarse) { .ux-num.ux-num.ux-num input.input { font-size: 16px; } }
`;
function loadLib() {
  return libWait ||= new Promise((go) => requestAnimationFrame(() => setTimeout(go, 0))) // the editor is painted first
    .then(() => Promise.all([import('vue'), import(new URL('js/vendor/tweeq.js', document.baseURI).href)]))
    .then(([vue, tq]) => {
      // the library draws its icons from a network service: the dial's menu has these, drawn here instead
      for (const [name, d] of [['mdi:rotate-360', 'M20 12a8 8 0 1 1-2.5-5.8M20 4v4h-4'], ['mdi:chevron-right', 'm9 6 6 6-6 6']])
        tq.addIcon(name, { width: 24, height: 24, body: `<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>` });
      const list = vue.shallowReactive([]), dark = vue.ref(false);
      const style = document.createElement('style');
      style.id = 'uxNumberStyle';
      style.textContent = CSS;
      portal = document.createElement('div');
      portal.className = 'TqViewport ux-num-portal';
      portal.addEventListener('pointerdown', () => { pressing ||= portal; }, true);
      const Field = vue.defineComponent({
        props: ['f'],
        setup(props) {
          const f = props.f, st = f.st;
          const on = { 'onUpdate:modelValue': (v) => said(f, v), onConfirm: () => done(f) };
          vue.onMounted(() => dress(f));
          return () => (st.angle
            ? vue.h(tq.InputAngle, { modelValue: st.value, disabled: st.disabled, ...on })
            : vue.h(tq.InputNumber, { modelValue: st.value, min: st.min, max: st.max, bar: st.bar, clampMin: st.clampMin, clampMax: st.clampMax, step: st.step, free: f.input.type !== 'range', suffix: st.suffix, disabled: st.disabled, ...on }));
        }
      });
      const app = vue.createApp({
        setup() {
          const had = document.querySelector('meta[name=theme-color]');
          tq.initTweeq('uxColour', {});
          const theme = tq.useTweeq().theme;
          if (!had) document.querySelector('meta[name=theme-color]')?.remove();
          vue.watch(dark, (d) => { theme.colorMode = d ? 'dark' : 'light'; }, { immediate: true });
          return () => list.map((f) => vue.h(vue.Teleport, { to: f.host, key: f.id }, [vue.h(f.as || Field, { f })]));
        }
      });
      app.use(tq.createPinia());
      app.directive('tooltip', tq.vTooltip);
      document.head.appendChild(style);
      document.body.appendChild(portal);
      app.mount(document.createElement('div'));
      const night = () => { dark.value = document.body.dataset.uxTheme === 'night'; };
      new MutationObserver(night).observe(document.body, { attributes: true, attributeFilter: ['data-ux-theme'] });
      night();
      let ids = 0;
      lib = {
        vue, tq,
        state: (init) => vue.reactive(init),
        add: (f) => { f.id = ++ids; list.push(f); },
        remove: (f) => { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); }
      };
      return lib;
    })
    .catch((e) => { console.warn('the number controls failed to load:', e?.message || e); throw e; });
}

state.uxControlLib = loadLib; // the on/off controls (editor-toggles.js) are in the same app

// ── which fields, and when ──
const seen = new IntersectionObserver((entries) => {
  const near = entries.filter((e) => e.isIntersecting).map((e) => e.target);
  if (!near.length) return;
  loadLib().then(() => {
    // all measured before any is changed: one layout for the lot
    const ready = [];
    for (const input of near) {
      const f = fields.get(input);
      if (!f || f.host || !input.isConnected) continue;
      // a field that is being typed in (the library was still on its way) is not taken from under the hand:
      // it becomes a control when it is left
      const busy = [input, f.range].find((el) => el && el === document.activeElement);
      if (busy) { busy.addEventListener('blur', () => { seen.unobserve(input); seen.observe(input); }, { once: true }); continue; }
      f.st ||= lib.state({ value: 0 });
      const m = measure(f);
      if (m) ready.push([f, m]);
    }
    for (const [f, m] of ready) { seen.unobserve(f.input); mount(f, m); }
  }, () => {});
}, { rootMargin: '200px' });

function adopt(input) {
  if (fields.has(input) || input.closest('.ux-col, .ux-num, .ux-num-portal')) return;
  // a range and a number side by side are one value: one control, the number's, with the range's bar
  const pair = input.closest('.range-with-value, .gradient-stop-slider');
  const range = pair?.querySelector('input[type="range"]');
  const number = pair?.querySelector('input[data-number-input="true"], input[type="number"]');
  if (range && number) {
    if (input !== number || fields.has(number)) return;
    fields.set(number, { input: number, range, host: null, st: null });
  } else fields.set(input, { input, range: null, host: null, st: null });
  seen.observe(input);
}
const adoptIn = (node) => {
  if (node.nodeType !== 1) return;
  if (node.matches(FIELDS)) adopt(node);
  else if (node.firstElementChild) node.querySelectorAll(FIELDS).forEach(adopt);
};
let pruning = false;
const prune = () => {
  if (pruning) return;
  pruning = true;
  queueMicrotask(() => { pruning = false; for (const f of [...live]) if (!f.input.isConnected || !f.host.isConnected) unmount(f); });
};
const watched = new WeakSet();
const watchFields = (root) => {
  if (!root || watched.has(root)) return;
  watched.add(root);
  adoptIn(root);
  new MutationObserver((recs) => {
    for (const r of recs) { r.addedNodes.forEach(adoptIn); if (r.removedNodes.length && live.size) prune(); }
  }).observe(root, { childList: true, subtree: true });
};
[editorPanel, editorUtilityPanel].forEach(watchFields);
document.querySelectorAll('.ux-toolopts').forEach(watchFields);

} catch (e) { console.warn('editor-numbers: number controls unavailable:', e); }
