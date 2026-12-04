// Page parallax (pieceConfig.parallax, px): the whole page of a text scene sways a little against
// the cursor, like the canvas scenes do (tapeworm/ingrown `parallax`). Mouse only; touch has no
// hover. It moves the container with the CSS `translate` property, which adds to (and never
// fights) the `transform` the camera writes. Off while the editor is open.
//
//   const p = createPageParallax(container, 10); … p.destroy();
export function createPageParallax(el, amount = 0) {
  const a = Math.max(0, Math.min(60, Number(amount) || 0));
  if (!el || !a) return { destroy() {} };
  let x = 0, y = 0, tx = 0, ty = 0, raf = 0, alive = true;
  const editing = () => document.body.classList.contains('editor-open');
  const step = () => {
    raf = 0;
    if (!alive) return;
    const gx = editing() ? 0 : tx, gy = editing() ? 0 : ty;
    x += (gx - x) * 0.06; y += (gy - y) * 0.06;
    const done = Math.abs(gx - x) < 0.05 && Math.abs(gy - y) < 0.05;
    if (done) { x = gx; y = gy; }
    el.style.translate = Math.abs(x) < 0.05 && Math.abs(y) < 0.05 ? '' : `${x.toFixed(2)}px ${y.toFixed(2)}px`;
    if (!done) raf = requestAnimationFrame(step);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
  const onMove = e => {
    if (e.pointerType !== 'mouse') return;
    const s = Math.max(0.5, Math.min(1.6, Math.min(innerWidth, innerHeight) / 900)); // same size on every screen
    tx = -(e.clientX / Math.max(1, innerWidth) - 0.5) * 2 * a * s;
    ty = -(e.clientY / Math.max(1, innerHeight) - 0.5) * 2 * a * s * 0.6;
    kick();
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  return {
    destroy() { alive = false; window.removeEventListener('pointermove', onMove); if (raf) cancelAnimationFrame(raf); el.style.translate = ''; },
    recenter: kick // e.g. after the editor closes
  };
}
