// draw-view.js — zoom and pan of the page while its parts are edited. Only how the page is looked at: the
// scene, its camera and play know nothing of it. The view is a scale and a shift in CSS px of the game's layer,
// kept for the tab (the editor's Undo loads the page again).
//   Ctrl/Cmd + wheel or a trackpad pinch: zoom at the pointer. Space + drag: pan. Two fingers: both.
//   The wheel alone (two fingers on a trackpad) pans, once zoomed or where the page has nothing to scroll.
//   (Safari says a trackpad pinch with its own gesture events: they zoom too.)
// The page's own text goes with it: dress().

const MIN = 0.2, MAX = 8, KEPT = 'tirita.partsView';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// api: host() → the game's layer or null; on() → the part tools are in use; key() → which page this is;
// changed() → the view moved; abort() → drop a drag in progress; page() → the element that holds the page's text
// and the game's layer; dressed() → the page's text has just been zoomed or moved
export function createDrawView(api) {
  const read = () => { try { return JSON.parse(sessionStorage.getItem(KEPT)) || {}; } catch { return {}; } };
  const FIT = { s: 1, x: 0, y: 0 };
  let at = null, view = { ...FIT };
  function load() {
    const key = api.key();
    if (key === at) return;
    at = key;
    const v = read()[key];
    view = v && [v.s, v.x, v.y].every(Number.isFinite) ? { s: clamp(v.s, MIN, MAX), x: v.x, y: v.y } : { ...FIT };
  }
  const isFit = () => { load(); return view.s === 1 && view.x === 0 && view.y === 0; };
  const matrix = () => { load(); return [view.s, 0, 0, view.s, view.x, view.y]; };
  function set(next) {
    load();
    if (next.s === view.s && next.x === view.x && next.y === view.y) return;
    view = next;
    const all = read();
    if (next.s === 1 && !next.x && !next.y) delete all[at]; else all[at] = next;
    try { sessionStorage.setItem(KEPT, JSON.stringify(all)); } catch { /* not kept then */ }
    api.changed();
  }
  const fit = () => set({ ...FIT });
  function zoomAt(p, factor) {
    load();
    const s = clamp(view.s * factor, MIN, MAX), k = s / view.s;
    set({ s, x: p.x - (p.x - view.x) * k, y: p.y - (p.y - view.y) * k });
  }
  const panBy = (dx, dy) => { load(); set({ s: view.s, x: view.x + dx, y: view.y + dy }); };

  /* ----- the gestures ----- */

  const local = (e, host) => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  // on the parts' layer, or on the page's text (not on a field or button of the editor's that stands among it)
  const onText = t => Boolean(api.page().contains(t) && !t.closest?.('button, a, input, textarea, select, [contenteditable="true"]'));
  const over = e => { const host = api.on() && api.host(); return host && (host.contains(e.target) || onText(e.target)) ? host : null; };
  const typing = t => Boolean(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)));
  const pressable = t => Boolean(t && /^(BUTTON|SUMMARY|A)$/.test(t.tagName)); // Space is theirs, unless the pointer is on the page
  let onPage = false, pointer = { clientX: 0, clientY: 0 };
  window.addEventListener('pointermove', e => { onPage = Boolean(over(e)); pointer = e; }, { capture: true, passive: true });
  const covered = () => Boolean(document.querySelector('.ux-modal:not([hidden]), .ux-new-dialog:not([hidden]), .ux-settings-wrap:not([hidden]), .ux-palette-wrap:not([hidden])'));
  const scrolls = () => { const d = document.scrollingElement || document.documentElement; return d.scrollHeight > window.innerHeight + 2; };

  window.addEventListener('wheel', e => {
    const host = over(e);
    if (!host) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
    const zooming = e.ctrlKey || e.metaKey;
    if (!zooming && isFit() && scrolls()) return; // the page scrolls as ever
    e.preventDefault(); e.stopPropagation();
    if (e.buttons & 1) return; // not in the middle of a drag
    // (a wheel notch is some 100 px, a pinch a few: neither jumps)
    if (zooming) zoomAt(local(e, host), Math.exp(-clamp(e.deltaY * unit, -25, 25) * 0.01));
    else panBy(-e.deltaX * unit, -e.deltaY * unit);
  }, { capture: true, passive: false });

  let space = false;
  const hold = on => { space = on; api.host()?.classList.toggle('dx-pan', on); };
  window.addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey || !api.on() || typing(e.target) || (pressable(e.target) && !onPage) || covered()) return;
    e.preventDefault(); // the page does not jump down, a button last clicked is not pressed again
    if (pressable(e.target)) e.target.blur();
    if (!space) hold(true);
  }, true);
  window.addEventListener('keyup', e => { if (e.code === 'Space' && space) { e.preventDefault(); hold(false); } }, true);
  window.addEventListener('blur', () => hold(false));

  window.addEventListener('pointerdown', e => {
    const host = over(e);
    if (!host) return;
    // the second finger of two is not a press of its own, and ends what the first one began
    if (e.pointerType === 'touch' && !e.isPrimary) { api.abort(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (!space || e.button !== 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    api.abort();
    let last = { x: e.clientX, y: e.clientY };
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      panBy(ev.clientX - last.x, ev.clientY - last.y);
      last = { x: ev.clientX, y: ev.clientY };
    };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      for (const [type, fn] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) window.removeEventListener(type, fn, true);
      host.classList.remove('dx-panning');
      // the click that follows picks nothing
      const eat = c => { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', eat, true), 0);
    };
    host.classList.add('dx-panning');
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  }, true);

  let pinch = null;
  const two = (e, host) => {
    const r = host.getBoundingClientRect(), [a, b] = e.touches;
    return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top };
  };
  document.addEventListener('touchstart', e => {
    const host = over(e);
    if (!host || e.touches.length !== 2) return;
    e.preventDefault();
    api.abort();
    pinch = two(e, host);
  }, { capture: true, passive: false });
  document.addEventListener('touchmove', e => {
    const host = pinch && api.host();
    if (!host || e.touches.length < 2) return;
    e.preventDefault(); e.stopPropagation();
    const now = two(e, host), was = pinch;
    pinch = now;
    panBy(now.x - was.x, now.y - was.y);
    if (was.d > 1) zoomAt(now, now.d / was.d);
  }, { capture: true, passive: false });
  for (const type of ['touchend', 'touchcancel']) document.addEventListener(type, e => { if (e.touches.length < 2) pinch = null; }, true);

  // Safari's trackpad pinch: gesture events with a scale, and no ctrl+wheel. (On an iPad they come along with the
  // touches, which the pinch above already follows: then they are only kept from zooming the whole page.)
  let gesture = null, fingers = 0;
  for (const type of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(type, e => { fingers = e.touches.length; }, { capture: true, passive: true });
  window.addEventListener('gesturestart', e => {
    gesture = over(e) ? e.scale || 1 : null;
    if (gesture !== null) e.preventDefault();
  }, { capture: true, passive: false });
  window.addEventListener('gesturechange', e => {
    const host = gesture !== null && api.on() && api.host();
    if (!host) return;
    e.preventDefault(); e.stopPropagation();
    const factor = e.scale / gesture;
    gesture = e.scale;
    if (fingers || !(factor > 0) || !Number.isFinite(factor)) return;
    zoomAt(local(e.clientX || e.clientY ? e : pointer, host), factor);
  }, { capture: true, passive: false });
  window.addEventListener('gestureend', e => { if (gesture !== null) e.preventDefault(); gesture = null; }, { capture: true, passive: false });

  /* ----- the page's own text goes with the view ----- */

  // The page takes the view as a CSS transform (the letters are drawn again at the size shown: sharp), and the
  // game's layer, which draws the view itself, takes it back. Whatever measures the page meanwhile (its walls,
  // where it stands) is given the box it has untransformed: only the look changes.
  let worn = null; // { page, layer, s, x, y }: the transform the page wears
  function bare() {
    if (!worn) return;
    const { page, layer } = worn;
    worn = null;
    delete page.getBoundingClientRect;
    for (const el of [page, layer]) { el.style.transform = ''; el.style.transformOrigin = ''; }
    document.body.classList.remove('dx-viewing');
  }
  // layer: the game's; on: the part tools are in use. At 100% with no move nothing at all is worn.
  function dress(layer, on) {
    const page = api.page(), wear = on && layer && !isFit() && page.querySelector('.letter');
    if (worn && (!wear || worn.layer !== layer)) bare();
    if (!wear) return;
    const s = view.s, dx = layer.offsetLeft - layer.offsetWidth / 2, dy = layer.offsetTop; // the layer's corner in the page
    const x = view.x + (1 - s) * dx, y = view.y + (1 - s) * dy, first = !worn;
    worn = { page, layer, s, x, y };
    if (first) {
      page.getBoundingClientRect = () => { const r = Element.prototype.getBoundingClientRect.call(page); return worn ? new DOMRect(r.x - worn.x, r.y - worn.y, r.width / worn.s, r.height / worn.s) : r; };
      document.body.classList.add('dx-viewing');
    }
    page.style.transformOrigin = layer.style.transformOrigin = '0 0';
    page.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    layer.style.transform = `translateX(-50%) matrix(${1 / s}, 0, 0, ${1 / s}, ${-view.x / s}, ${-view.y / s})`;
    if (first) api.dressed?.();
  }
  window.addEventListener('resize', () => { if (worn) requestAnimationFrame(() => { if (worn) dress(worn.layer, true); }); });
  // from the untransformed page's corner (client px minus it) to the place in the page itself
  const toPage = p => (worn ? { x: (p.x - worn.x) / worn.s, y: (p.y - worn.y) / worn.s } : p);
  // Letters are not dragged or peeled meanwhile (they would not land under the pointer). The part tools' own
  // sheet takes every press over the page; this stops one on text that the sheet does not reach.
  for (const type of ['pointerdown', 'mousedown', 'touchstart']) document.addEventListener(type, e => {
    if (!worn || !worn.page.contains(e.target) || worn.layer.contains(e.target) || !onText(e.target)) return;
    e.stopPropagation();
  }, { capture: true, passive: true });

  return { matrix, isFit, fit, zoomAt, panBy, dress, toPage };
}
