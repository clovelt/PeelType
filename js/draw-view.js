// draw-view.js — zoom and pan of the page while its parts are edited. Only how the page is looked at: the
// scene, its camera and play know nothing of it. The view is a scale and a shift in CSS px of the game's layer,
// kept for the tab (the editor's Undo loads the page again).
//   Ctrl/Cmd + wheel or a trackpad pinch: zoom at the pointer. Space + drag: pan. Two fingers: both.
//   The wheel alone (two fingers on a trackpad) pans, once zoomed or where the page has nothing to scroll.

const MIN = 0.2, MAX = 8, KEPT = 'tirita.partsView';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// api: host() → the game's layer or null; on() → the part tools are in use; key() → which page this is;
// changed() → the view moved; abort() → drop a drag in progress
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
  const over = e => { const host = api.on() && api.host(); return host && host.contains(e.target) ? host : null; };
  const typing = t => Boolean(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)));
  const pressable = t => Boolean(t && /^(BUTTON|SUMMARY|A)$/.test(t.tagName)); // Space is theirs, unless the pointer is on the page
  let onPage = false;
  window.addEventListener('pointermove', e => { onPage = Boolean(over(e)); }, { capture: true, passive: true });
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

  return { matrix, isFit, fit, zoomAt, panBy };
}
