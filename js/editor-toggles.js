// On/off controls (an editor layer, eval'd after editor-numbers.js, same scope), as the vendored control library's
// own, in the same app as the numbers. A checkbox shows as the library's checkbox and a switch of the settings
// window as its switch: the native element stays in the page as the holder of the value, and a use of the control
// is a click on it, so everything that reads, writes or listens to it goes on as before. A button or a chip that
// is pressed or not (icons) stays itself and is drawn by the library's own rules for its toggle button. The
// library is fetched only when a first such control is seen; if it never arrives, they stay as they are.
try {

const BOXES = 'input[type="checkbox"]';
const SWITCHES = '.ux-set-switch';
const CHIPS = '.dx-chk';
const BUTTONS = '.ux-hdr-toggle, #sceneBoldBtn, .chat-react-pick, .dx-prow > button[data-mark], .ux-world-eye, .ux-tb-act:is([data-act="snap"], [data-act="wires"]), .ux-toolopts button:is([data-opt="look"], [data-opt="whole"], [data-opt="on"], [data-opt="more"], [data-opt^="flip-"]), .ob-bar button:is([data-ob="look"], [data-ob="sound"]), [data-ob-scripts] button, .ux-pfe-expose';
const ALL = `${BOXES}, ${SWITCHES}, ${CHIPS}, ${BUTTONS}`;
const nativeChecked = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked');
const toggles = new WeakMap(); // the native element → its control
const live = new Set(); // the mounted ones
let lib = null, libWait = null, scope = null, asked = [];

// ── one use, one undo step: a library control can use several chosen boxes at once ──
let holdSteps = false;
const pushStep = maybePushUndo;
maybePushUndo = function (str) { if (!holdSteps) pushStep(str); };
function use(f, on) {
  if (!asked.length) queueMicrotask(apply); // after the control has given the focus to its input, as a click would have
  asked.push([f, on]);
}
function apply() {
  const list = asked.filter(([f, on]) => f.on() !== on && f.holder.isConnected);
  asked = [];
  list.forEach(([f], i) => {
    holdSteps = i < list.length - 1;
    try { f.holder.click(); } finally { holdSteps = false; }
  });
  for (const f of live) read(f);
}

// ── a checkbox or a switch, and the library's control for it ──
function read(f) {
  f.st.on = f.on();
  if (!f.box) return;
  const input = f.holder;
  f.st.disabled = input.matches(':disabled');
  f.host.classList.toggle('ux-changed', input.classList.contains('ux-changed'));
  f.host.style.display = input.style.display === 'none' || input.hidden ? 'none' : '';
  const help = input.getAttribute('data-help');
  if (help && f.host.getAttribute('data-help') !== help) f.host.setAttribute('data-help', help);
  if (input.dataset.helpTitle) f.host.dataset.helpTitle = input.dataset.helpTitle;
}
// the control's input answers to the box's names (its own id goes: the box keeps the only one that means something)
function dress(f) {
  const el = f.host.querySelector('input');
  if (!el) return;
  el.removeAttribute('id');
  if (!f.box) { el.tabIndex = -1; el.setAttribute('aria-hidden', 'true'); return; }
  el.dataset.keep = 'f'; // the page's own key (gravity) is not the box's
  const own = f.holder;
  const name = own.getAttribute('aria-label') || (own.labels?.[0] || own.closest('.editor-row, .property-field')?.querySelector('label'))?.textContent?.replace(/↻/g, '').trim();
  if (name) el.setAttribute('aria-label', name);
  if (own.dataset.key) el.dataset.key = own.dataset.key;
  if (document.activeElement === own) el.focus({ preventScroll: true });
}
let Toggle = null;
function mount(f) {
  const { holder } = f, host = document.createElement('span');
  host.className = f.box ? 'ux-tg ux-tg-box' : 'ux-tg ux-tg-switch';
  f.host = host;
  f.as = Toggle;
  f.st = lib.state({ on: f.on(), disabled: false });
  const follow = () => read(f);
  if (f.box) {
    const cs = getComputedStyle(holder);
    Object.assign(host.style, { margin: cs.margin, alignSelf: cs.alignSelf, justifySelf: cs.justifySelf, gridColumn: cs.gridColumn, gridRow: cs.gridRow });
    holder.after(host);
    holder.classList.add('ux-tg-held');
    holder.tabIndex = -1;
    // the value set by code fires no event: the control follows the setter (after any that was there)
    const set = Object.getOwnPropertyDescriptor(holder, 'checked') || nativeChecked;
    Object.defineProperty(holder, 'checked', { configurable: true, enumerable: true, get() { return set.get.call(this); }, set(v) { set.set.call(this, v); read(f); } });
    holder.addEventListener('input', follow);
    holder.addEventListener('change', follow);
    new MutationObserver(follow).observe(holder, { attributes: true, attributeFilter: ['disabled', 'checked', 'class', 'style', 'hidden', 'data-help', 'data-help-title'] });
    holder.addEventListener('focus', () => host.querySelector('input')?.focus({ preventScroll: true }));
  } else {
    const track = holder.querySelector('.ux-sw');
    track.classList.add('ux-tg-sw');
    track.appendChild(host);
    new MutationObserver(follow).observe(holder, { attributes: true, attributeFilter: ['class'] });
    host.addEventListener('focusin', () => holder.focus({ preventScroll: true })); // the row keeps the keys and the focus it had
  }
  // the focus goes to the control as it went to the box, when a button of the pointer goes down. With a
  // modifier held it is the library's to give (it is how several are chosen).
  host.addEventListener('mousedown', (e) => {
    e.preventDefault();
    // (nor when this one is among several chosen: focused first, it would be left alone before the click)
    if (!f.st.disabled && !e.metaKey && !e.ctrlKey && !e.shiftKey && !host.querySelector('.subfocus')) (f.box ? host.querySelector('input') : holder)?.focus({ preventScroll: true });
  });
  // a finger may be scrolling the panel: the control's drag does not begin, a tap still toggles
  let finger = false;
  host.addEventListener('pointerdown', (e) => { finger = e.pointerType === 'touch'; if (finger) e.stopPropagation(); }, true);
  host.addEventListener('click', (e) => {
    e.preventDefault(); // no click on the label around it
    e.stopPropagation(); // nor on the row it is in
    const byHand = e.detail > 0 || finger;
    if (!f.st.disabled && (finger || (!byHand && e.target.tagName === 'INPUT'))) use(f, !f.on());
    finger = false;
  });
  // what the control's own input fires is not the box's: the box speaks for itself
  for (const type of ['input', 'change']) host.addEventListener(type, (e) => e.stopPropagation());
  // a right click on the control is a right click on the box (back to the original)
  host.addEventListener('contextmenu', (e) => {
    if (!f.box) return;
    const again = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY });
    holder.dispatchEvent(again);
    if (again.defaultPrevented) e.preventDefault();
    e.stopPropagation();
  });
  read(f);
  live.add(f);
  lib.add(f);
}
function unmount(f) {
  live.delete(f);
  lib.remove(f);
  f.host.remove();
}
// a control that had the focus when the piece restarts is found again by its box
const saveAndReload = saveConfigAndReload;
saveConfigAndReload = function (config) {
  const host = document.activeElement?.closest?.('.ux-tg-box');
  saveAndReload(config);
  const id = host?.previousElementSibling?.id;
  if (id) localStorage.setItem('tirita.focusedElementId', id);
};

// ── a button or a chip that is pressed or not: itself, drawn as the library draws its toggle button ──
function wear(el) {
  const chip = el.matches(CHIPS), box = chip ? el.querySelector(':scope > input') : null;
  if (chip && !box) return;
  el.classList.add('ux-bt', 'TqInputButtonToggle');
  const read = () => el.classList.toggle('checked', chip ? box.checked && !box.hidden : el.getAttribute('aria-pressed') === 'true');
  if (chip) {
    const set = Object.getOwnPropertyDescriptor(box, 'checked') || nativeChecked;
    Object.defineProperty(box, 'checked', { configurable: true, enumerable: true, get() { return set.get.call(this); }, set(v) { set.set.call(this, v); read(); } });
    box.addEventListener('change', read);
    new MutationObserver(read).observe(box, { attributes: true, attributeFilter: ['hidden', 'checked'] });
  } else new MutationObserver(read).observe(el, { attributes: true, attributeFilter: ['aria-pressed'] });
  read();
}

// ── the library ──
// what the library says of its toggle button's colours and movement, copied with the weight to win over the
// editor's own rules for buttons. The buttons do not take the library's own mark, so nothing else it says of
// them (its height, its width, its layout) reaches them: sizes and places stay the editor's
const LOOK = /^(--|background|color|box-shadow|border-radius|transition|cursor)/;
const HEAVY = ':not(#_):not(#_):not(#_)';
function lookOfButton() {
  const out = [];
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const rule of rules) {
      const sel = rule.selectorText;
      if (!sel?.includes('.TqInputButtonToggle') || !sel.includes(scope) || /\[(inline|block)-position|block-position=| \.(icon|label)|:has\(/.test(sel)) continue;
      const decls = [...rule.style].filter((p) => LOOK.test(p)).map((p) => `${p}: ${rule.style.getPropertyValue(p)} !important;`);
      // shorthands written with var() give their longhands no value: the rule's own text has them
      const text = rule.style.cssText.split(';').map((d) => d.trim()).filter((d) => d && LOOK.test(d)).map((d) => `${d.replace(/\s*!important$/, '')} !important;`);
      if (text.length || decls.length) out.push(`${sel.split(',').map((s) => s.replace(`[${scope}]`, HEAVY)).join(',')} { ${text.join(' ')} }`);
    }
  }
  return out.join('\n');
}
const H = HEAVY;
const CSS = `
.ux-tg { display: inline-block; position: relative; flex: none; width: var(--tq-input-height); height: var(--tq-input-height); box-sizing: border-box; line-height: 1; vertical-align: middle; user-select: none; -webkit-user-select: none; touch-action: pan-y; cursor: pointer; }
.ux-tg.ux-tg { --tq-input-height: 16px; --tq-icon-size: 12px; }
.ux-tg.ux-tg-switch { --tq-input-height: 18px; --tq-icon-size: 14px; width: calc(var(--tq-input-height) * 2); display: block; }
.ux-tg *, .ux-tg *::before { box-sizing: border-box; margin: 0; padding: 0; }
.ux-tg input${H} { width: var(--tq-input-height) !important; height: var(--tq-input-height) !important; min-width: 0 !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; opacity: 0 !important; pointer-events: none; }
.ux-tg input${H}::before { content: none !important; }
.ux-tg-held.ux-tg-held${H} { position: absolute !important; opacity: 0 !important; width: 1px !important; height: 1px !important; min-width: 0 !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; flex: none !important; pointer-events: none; }
.ux-set-switch .ux-sw.ux-tg-sw { width: auto; height: auto; background: none; }
.ux-set-switch .ux-sw.ux-tg-sw::after { content: none; }
.ux-bt { -webkit-tap-highlight-color: transparent; }
.ux-bt.ux-bt${H} { border-color: transparent !important; }
.ux-bt.ux-bt:focus-visible${H}, .dx-chk.ux-bt:has(input:focus-visible)${H} { box-shadow: var(--focus-ring, 0 0 0 1px var(--tq-color-accent)) !important; outline: none !important; }
.dx-chk.ux-bt.checked:hover${H} { background: var(--tq-color-accent-hover) !important; }
.dx-chk.ux-bt:has(input[hidden])${H} { border-color: var(--ux-line) !important; background: transparent !important; }
.dx-prow > .ux-bt.checked${H} .ux-ico, .ux-bt.checked${H} { color: var(--tq-color-on-accent) !important; }
.ux-bt.ux-bt:disabled${H} { opacity: 1; }
body.ux-noanim .ux-tg *, body.ux-noanim .ux-bt${H} { animation: none !important; transition: none !important; }
`;
function load() {
  return libWait ||= Promise.resolve().then(() => state.uxControlLib()).then((l) => {
    lib = l;
    const { vue, tq } = l;
    const icon = (name, body) => tq.addIcon(name, { width: 24, height: 24, body });
    icon('mdi:check-bold', '<path fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.500 4.500L19 7.500"/>');
    icon('ic:baseline-radio-button-unchecked', '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/>');
    icon('ic:baseline-check-circle', '<path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15-5-5 1.4-1.400 3.600 3.600 7.600-7.600L19 8z"/>');
    Toggle = vue.defineComponent({
      props: ['f'],
      setup(props) {
        const f = props.f, st = f.st;
        vue.onMounted(() => dress(f));
        return () => vue.h(f.box ? tq.InputCheckbox : tq.InputSwitch, { modelValue: st.on, disabled: st.disabled, 'onUpdate:modelValue': (v) => use(f, Boolean(v)) });
      }
    });
    // the library writes its button's rules with a mark of its own: read it off one of them
    const probe = document.createElement('div');
    vue.render(vue.h(tq.InputButtonToggle, { modelValue: false }), probe);
    scope = [...probe.firstElementChild.attributes].find((a) => a.name.startsWith('data-v-'))?.name;
    vue.render(null, probe);
    const style = document.createElement('style');
    style.id = 'uxToggleStyle';
    style.textContent = lookOfButton() + CSS;
    document.head.appendChild(style);
    return l;
  });
}

// ── which controls, and when ──
const seen = new IntersectionObserver((entries) => {
  const near = entries.filter((e) => e.isIntersecting).map((e) => e.target);
  if (!near.length) return;
  load().then(() => {
    for (const el of near) {
      const f = toggles.get(el);
      if (!f || f.done || !el.isConnected) continue;
      f.done = true;
      seen.unobserve(el);
      if (f.worn) wear(el);
      else mount(f);
    }
  }, () => {});
}, { rootMargin: '200px' });
function adopt(el) {
  if (toggles.has(el) || el.closest('.ux-col, .ux-num, .ux-num-portal, .ux-tg')) return;
  const box = el.matches(BOXES);
  if (box && el.closest(CHIPS)) return; // a chip's box covers its chip, unseen, and takes its clicks itself
  const sw = !box && el.matches(SWITCHES);
  const f = box ? { holder: el, box: true, on: () => el.checked }
    : sw ? { holder: el, box: false, on: () => el.classList.contains('on') }
      : { holder: el, worn: true };
  toggles.set(el, f);
  seen.observe(el);
}
const adoptIn = (node) => {
  if (node.nodeType !== 1) return;
  if (node.matches(ALL)) adopt(node);
  else if (node.firstElementChild) node.querySelectorAll(ALL).forEach(adopt);
};
let pruning = false;
const prune = () => {
  if (pruning) return;
  pruning = true;
  queueMicrotask(() => { pruning = false; for (const f of [...live]) if (!f.holder.isConnected || !f.host.isConnected) unmount(f); });
};
// (the other layers' own elements are found in the page: their names stay inside those layers)
for (const root of [editorPanel, editorUtilityPanel, ...['#uxToolbar', '#uxToolOpts', '.ux-settings-wrap', '.ux-pfe'].map((s) => document.querySelector(s))]) {
  if (!root) continue;
  adoptIn(root);
  new MutationObserver((recs) => {
    for (const r of recs) { r.addedNodes.forEach(adoptIn); if (r.removedNodes.length && live.size) prune(); }
  }).observe(root, { childList: true, subtree: true });
}

} catch (e) { console.warn('editor-toggles: on/off controls unavailable:', e); }
