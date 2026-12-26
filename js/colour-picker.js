// The editor's floating colour picker, fetched the first time a colour field is used (js/editor-colour.js).
// Two modes, remembered as a setting: "normal" is the vendored control library's own picker (js/vendor/,
// loaded only in this mode), "advanced" is built here (sRGB and Display P3, OKLCH, every CSS notation).
// This module knows nothing about scenes: it is given a colour and says each new one.
import * as M from './colour-math.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const svg = (tag) => document.createElementNS('http://www.w3.org/2000/svg', tag);
const RING = `url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='18' height='18'><circle cx='9' cy='9' r='6.5' fill='none' stroke='#fff' stroke-width='1.5'/><circle cx='9' cy='9' r='8' fill='none' stroke='#000' stroke-opacity='.3'/></svg>")}") 9 9, crosshair`;

const CSS = `
.ux-col { position: fixed; z-index: 2750; box-sizing: border-box; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); max-height: calc(100dvh - 16px); overflow: auto; overscroll-behavior: contain;
  background: var(--ux-bg-solid); color: var(--ux-ink); border: 1px solid var(--ux-line); border-radius: var(--ux-radius); box-shadow: var(--ux-shadow); font: var(--ux-fs)/1.3 var(--ux-font); user-select: none; -webkit-user-select: none;
  animation: ux-col-in 64ms ease-out; outline: none; }
@keyframes ux-col-in { from { opacity: 0; } }
body.ux-noanim .ux-col, body.ux-noanim .ux-col * { animation: none !important; transition: none !important; }
.ux-col[hidden] { display: none; }
.ux-col :where(button) { all: unset; box-sizing: border-box; cursor: pointer; }
.ux-col .ux-col-ico { display: inline-grid; place-items: center; width: 24px; height: 24px; flex: none; color: var(--ux-ink-2); transition: color .1s, background-color .1s; border-radius: max(0px, calc(var(--ux-radius) * .75)); }
.ux-col .ux-col-ico:hover, .ux-col .ux-col-ico[aria-expanded=true] { color: var(--ux-ink); background: var(--ux-hover); }
.ux-col .ux-col-ico svg { width: 13px; height: 13px; }
.ux-col :focus-visible { outline: 1px solid var(--ux-accent, #1f6f52); outline-offset: 1px; }
.ux-col-adv { width: 535px; max-width: 100%; }
.ux-col-head { display: flex; align-items: stretch; height: 26px; background: color-mix(in srgb, var(--ux-ink) 7%, var(--ux-bg-solid)); border-bottom: 1px solid var(--ux-line); }
.ux-col-tabs { display: flex; flex: 1; }
.ux-col .ux-col-tabs button { padding: 0 11px; color: var(--ux-ink-2); border-right: 1px solid transparent; border-left: 1px solid transparent; }
.ux-col .ux-col-tabs button[aria-selected=true] { color: var(--ux-ink); background: var(--ux-bg-solid); border-color: var(--ux-line); margin-bottom: -1px; }
.ux-col .ux-col-tabs button:first-child { border-left-color: transparent; }
.ux-col-head .ux-col-ico { align-self: center; }
.ux-col-body { display: flex; gap: 10px; padding: 12px; }
.ux-col-pad { position: relative; flex: none; width: 230px; height: 256px; touch-action: none; cursor: ${RING}; }
.ux-col-thumb { position: absolute; width: 15px; height: 15px; margin: -7.5px 0 0 -7.5px; border: 1.5px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, .3); box-sizing: border-box; pointer-events: none; }
.ux-col-bar { position: relative; flex: none; width: 14px; height: 256px; border-radius: 4px; touch-action: none; }
.ux-col-bar > i { position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(128, 128, 128, .18); }
.ux-col-bar > b { position: absolute; left: 1px; right: 1px; height: 6px; margin-top: -3px; border-radius: 3px; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .35); pointer-events: none; }
.ux-col-check { background: repeating-conic-gradient(rgba(128, 128, 128, .42) 0 25%, transparent 0 50%) 0 0 / 10px 10px #fff; }
.ux-col-side { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.ux-col-preview { position: relative; display: flex; height: 56px; }
.ux-col-preview > i { flex: 1; }
.ux-col .ux-col-preview button { position: absolute; top: 0; bottom: 0; left: 0; width: 50%; }
.ux-col-preview::after { content: ""; position: absolute; inset: 0; box-shadow: inset 0 0 0 1px var(--ux-line); pointer-events: none; }
.ux-col-clipped { position: absolute; top: 5px; right: 5px; padding: 2px 6px; border-radius: 999px; background: rgba(70, 10, 10, .72); color: #fff; font-size: .82em; }
.ux-col-clipped[hidden] { display: none; }
.ux-col-under { display: flex; margin-top: -3px; font-size: .84em; color: var(--ux-ink-2); text-align: center; }
.ux-col-under > span { flex: 1; }
.ux-col-row { display: grid; grid-template-columns: minmax(0, 1fr) 24px; gap: 2px 7px; align-items: center; }
.ux-col-group { display: flex; height: 24px; background: var(--ux-field); border: 1px solid var(--ux-line); border-radius: max(0px, calc(var(--ux-radius) * .75)); box-sizing: border-box; }
.ux-col-group:focus-within { border-color: color-mix(in srgb, var(--ux-accent, #1f6f52) 60%, transparent); }
.ux-col input.ux-col-num, .ux-col input.ux-col-value { all: unset; box-sizing: border-box; flex: 1; min-width: 0; width: 100%; text-align: center; color: var(--ux-ink); font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; cursor: text; user-select: text; -webkit-user-select: text; }
.ux-col input.ux-col-num + input.ux-col-num { border-left: 1px solid var(--ux-line); }
.ux-col-names { display: flex; font-size: .84em; color: var(--ux-ink-2); text-align: center; }
.ux-col-names > span { flex: 1; }
.ux-col .ux-col-row > button { width: 24px; height: 24px; background: var(--ux-field); border: 1px solid var(--ux-line); color: var(--ux-ink-2); display: grid; place-items: center; border-radius: max(0px, calc(var(--ux-radius) * .75)); }
.ux-col .ux-col-row > button:hover { color: var(--ux-ink); background: var(--ux-hover); }
.ux-col .ux-col-row > button svg { width: 12px; height: 12px; }
.ux-col-swap > span { grid-area: 1 / 1; display: grid; transition: opacity .15s ease-in-out, filter .15s ease-in-out, scale .15s ease-in-out; }
.ux-col-swap > span + span { opacity: 0; filter: blur(2px); scale: .25; color: var(--ux-accent, #1f6f52); }
.ux-col-swap.done > span { opacity: 0; filter: blur(2px); scale: .25; }
.ux-col-swap.done > span + span { opacity: 1; filter: none; scale: 1; }
.ux-col-pop { position: fixed; z-index: 2760; display: grid; min-width: 90px; padding: 4px; gap: 1px; background: var(--ux-bg-solid); border: 1px solid var(--ux-line); box-shadow: var(--ux-shadow); border-radius: max(0px, calc(var(--ux-radius) * .75)); animation: ux-col-in 64ms ease-out; }
.ux-col-pop > span { padding: 3px 8px; color: var(--ux-ink-2); }
.ux-col .ux-col-pop button { display: flex; gap: 6px; align-items: center; padding: 4px 8px; white-space: nowrap; }
.ux-col .ux-col-pop button:hover, .ux-col .ux-col-pop button:focus-visible { background: var(--ux-hover); outline: none; }
.ux-col-pop button i { width: 11px; flex: none; }
.ux-col-pop button i svg { width: 11px; height: 11px; }
.ux-col-pop button[aria-checked=false] i { visibility: hidden; }
@media (max-width: 560px) {
  .ux-col-adv { width: calc(100vw - 18px); }
  .ux-col-body { flex-wrap: wrap; }
  .ux-col-pad { flex: 1; width: auto; min-width: 0; height: 180px; }
  .ux-col-bar { height: 180px; width: 20px; }
  .ux-col-side { flex: none; width: 100%; }
}
@media (pointer: coarse) { .ux-col input.ux-col-num, .ux-col input.ux-col-value { font-size: 16px; } .ux-col-group { height: 30px; } .ux-col-head { height: 34px; } .ux-col .ux-col-head .ux-col-ico { width: 34px; height: 34px; } }

/* the library's picker, dressed in the editor's colours and fonts (its tokens, set on our box) */
.ux-col { --tq-color-accent: var(--ux-accent, #1f6f52); --tq-color-on-accent: var(--ux-bg-solid); --tq-color-accent-hover: color-mix(in srgb, var(--ux-accent, #1f6f52) 82%, var(--ux-ink)); --tq-color-accent-soft: color-mix(in srgb, var(--ux-accent, #1f6f52) 18%, var(--ux-field)); --tq-color-accent-soft-hover: color-mix(in srgb, var(--ux-accent, #1f6f52) 28%, var(--ux-field));
  --tq-color-background: var(--ux-bg-solid); --tq-color-text: var(--ux-ink); --tq-color-text-mute: var(--ux-ink-2); --tq-color-text-subtle: color-mix(in srgb, var(--ux-ink) 45%, transparent); --tq-color-surface: var(--ux-bg); --tq-color-border: var(--ux-line); --tq-color-border-subtle: color-mix(in srgb, var(--ux-line) 55%, transparent); --tq-color-shadow: rgba(30, 30, 30, .2);
  --tq-color-input: color-mix(in srgb, var(--ux-ink) 8%, var(--ux-field)); --tq-color-input-hover: color-mix(in srgb, var(--ux-accent, #1f6f52) 12%, var(--ux-field)); --tq-color-neutral: color-mix(in srgb, var(--ux-ink) 14%, var(--ux-field)); --tq-color-neutral-hover: color-mix(in srgb, var(--ux-ink) 22%, var(--ux-field)); --tq-color-selection: var(--ux-accent, #1f6f52); --tq-color-on-selection: var(--ux-bg-solid);
  --tq-font-ui: var(--ux-font); --tq-font-heading: var(--ux-font); --tq-font-numeric: var(--ux-font); --tq-font-code: ui-monospace, SFMono-Regular, Menlo, monospace;
  --tq-radius-input: max(2px, calc(var(--ux-radius) * .5)); --tq-radius-popup: var(--ux-radius); --tq-shadow-menu: var(--ux-shadow); --tq-shadow-popup: var(--ux-shadow); }
.ux-col-lib { position: relative; width: var(--tq-popup-width, 240px); padding: var(--tq-popup-padding, 9px); box-sizing: content-box; max-width: calc(100vw - 36px); }
:where(.ux-col-lib) :where(button, input, select, textarea), :where(.ux-col-lib) :where(button):hover:not(:disabled) { border: 0; border-radius: 0; background: transparent; color: inherit; font: inherit; padding: 0; }
.ux-col .ux-col-lib > .ux-col-mode { position: absolute; right: 9px; bottom: 9px; }
`;

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : v);
  el.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return el;
}
const nameCtx = () => (nameCtx.c ||= document.createElement('canvas').getContext('2d'));
// a colour's English name, as the browser knows it
const namedColour = (name) => {
  if (name === 'currentcolor' || !CSS_supports(name)) return null;
  const c = nameCtx(); c.fillStyle = '#000000'; c.fillStyle = name;
  return /^#[0-9a-f]{6}$/.test(c.fillStyle) ? c.fillStyle : null;
};
const CSS_supports = (v) => window.CSS.supports('color', v);

/**
 * env: {T(text), icon(name), lang(), dark(), settings(), set(key, value), vendor()}.
 * vendor() loads the control library: {vue, tq}.
 */
export function createPicker(env) {
  const T = env.T;
  document.head.appendChild(h('style', { id: 'uxColourStyle' }, CSS));
  const el = h('div', { class: 'ux-col TqViewport', role: 'dialog', tabindex: -1, hidden: true });
  document.body.prepend(el); // the first box the library's own lists look for while it is open

  let now = null; // the use in hand: {anchor, onChange, onClose, alpha, original}
  const S = { rgb: [0, 0, 0], a: 1, h: 0, sat: 0, okH: 0, hslH: 0, hslS: 0, intent: [0, 0], mapped: false };
  let ui = null, popup = null, dirty = null, dirtyLib = null;

  const settings = () => env.settings() || {};
  const mode = () => (settings().colourMode === 'advanced' ? 'advanced' : 'normal');
  const space = () => (settings().colourSpace === 'p3' && window.CSS.supports('color', 'color(display-p3 1 0 0)') ? 'p3' : 'srgb');
  const format = () => (['hex', 'rgb', 'hsl', 'oklch'].includes(settings().colourFormat) ? settings().colourFormat : 'hex');
  const hueMode = () => (['chroma', 'lightness'].includes(settings().colourHue) ? settings().colourHue : 'closest');
  const comma = () => env.lang() === 'es';
  const shownNum = (v, d) => { const s = M.round(v, d).toFixed(d); return comma() ? s.replace('.', ',') : s; };
  const stored = () => M.clipTo(S.rgb);
  const hex = () => M.toHex(stored());

  // ── the colour ──
  // what the pad and the hue bar need: kept through greys and black, where the numbers say nothing
  function remember(keepHue = false) {
    const [hh, s, v] = M.rgbToHsv(M.toSpace(M.clipTo(S.rgb, space()), space()));
    if (!keepHue && Number.isFinite(hh) && s > 0.0005) S.h = hh;
    if (v > 0.0005) S.sat = s;
    const lch = M.srgbToOklch(S.rgb);
    if (lch[1] > 0.0005) S.okH = lch[2];
    const [hl, sl, l] = M.rgbToHsl(stored());
    if (Number.isFinite(hl) && sl > 0.0005) S.hslH = hl;
    if (l > 0.0005 && l < 0.9995) S.hslS = sl;
    return lch;
  }
  function setColour(rgb, { keepHue = false, keepIntent = false, mapped = false, a = S.a, silent = false } = {}) {
    S.rgb = rgb; S.mapped = mapped; S.a = now && now.alpha !== null ? a : 1;
    const lch = remember(keepHue);
    if (!keepIntent) keep(lch);
    render();
    if (!silent) say();
  }
  // what a turn of the hue aims for: the lightness and chroma chosen, and where on the pad that was
  const keep = (lch) => { S.intent = [lch[0], lch[1], ...hsvNow()]; };
  function say() {
    if (!now) return;
    const value = hex(), alpha = now.alpha === null ? null : M.round(S.a, 3);
    if (value === now.said && alpha === now.saidAlpha) return;
    now.said = value; now.saidAlpha = alpha;
    now.onChange(value, alpha);
  }
  const fromHex = (value) => M.parseColour(value)?.rgb || [0, 0, 0];
  const clippedNow = () => S.mapped || !M.inGamut(S.rgb, 'srgb', 0.002);

  /** Typed or pasted text, in any notation; bare numbers are read as the notation shown. */
  function readText(text) {
    const raw = String(text).trim();
    let p = M.parseColour(raw, namedColour);
    if (!p) {
      const [main, slash] = raw.replace(/°/g, '').split('/');
      const bare = main.trim();
      p = M.parseColour(/^#?[0-9a-fA-F]{3,8}$/.test(bare) && (bare.length !== 4 || format() === 'hex') ? `#${bare.replace('#', '')}` : `${format() === 'hex' ? 'rgb' : format()}(${bare})`, namedColour);
      if (p && slash !== undefined) {
        const a = Number.parseFloat(slash.replace(',', '.')) / (slash.includes('%') ? 100 : 1);
        if (Number.isFinite(a)) p.a = clamp(a, 0, 1);
      } else if (p && !/[0-9a-fA-F]{8}/.test(bare)) p.a = S.a;
    }
    return p;
  }
  function takeText(text) {
    const p = readText(text);
    if (!p) return false;
    const fmt = p.notation === 'hex' ? 'hex' : p.notation === 'rgb' ? 'rgb' : p.notation === 'hsl' ? 'hsl' : 'oklch';
    if (fmt !== format()) env.set('colourFormat', fmt);
    const sp = p.kind === 'perceptual' ? space() : 'srgb';
    const out = p.kind === 'perceptual' && !M.inGamut(p.rgb, sp, 0.001);
    setColour(out ? M.mapToGamut(p.rgb, sp) : p.rgb, { a: p.a, mapped: out });
    return true;
  }

  // ── the advanced picker ──
  const NUM = {
    L: { min: 0, max: 100, step: 0.5, big: 5, small: 0.1, d: 1 }, C: { min: 0, max: 0.4, step: 0.005, big: 0.05, small: 0.001, d: 3 },
    H: { min: 0, max: 360, step: 1, big: 10, small: 0.1, d: 1 }, pct: { min: 0, max: 100, step: 1, big: 10, small: 0.1, d: 1 },
    byte: { min: 0, max: 255, step: 1, big: 10, small: 1, d: 0 }, ab: { min: -0.4, max: 0.4, step: 0.005, big: 0.05, small: 0.001, d: 3 },
    unit: { min: 0, max: 1, step: 0.01, big: 0.1, small: 0.001, d: 3 }
  };
  const channelRows = () => {
    const sp = space(), lch = () => { const c = M.srgbToOklch(S.rgb); return [c[0] * 100, c[1], c[1] > 0.0005 ? c[2] : S.okH]; };
    const setLch = (i, v) => {
      const c = lch(); c[i] = v; S.okH = c[2];
      const rgb = M.oklchToSrgb([c[0] / 100, c[1], c[2]]), out = !M.inGamut(rgb, space(), 0.001);
      setColour(out ? M.mapToGamut(rgb, space()) : rgb, { mapped: out });
    };
    const rows = [{ name: 'OKLCH', labels: ['L', 'C', 'H'], kinds: ['L', 'C', 'H'], get: lch, set: setLch,
      css: () => { const c = lch(); return `oklch(${M.round(c[0], 1)}% ${M.round(c[1], 3)} ${M.round(c[2], 1)}${alphaCss()})`; } }];
    if (sp === 'srgb') {
      const hsl = () => { const [hh, s, l] = M.rgbToHsl(stored()); return [Number.isFinite(hh) && s > 0.0005 ? hh : S.hslH, (l > 0.0005 && l < 0.9995 ? s : S.hslS) * 100, l * 100]; };
      rows.push({ name: 'HSL', labels: ['H', 'S', 'L'], kinds: ['H', 'pct', 'pct'], get: hsl,
        set: (i, v) => { const c = hsl(); c[i] = v; S.hslH = c[0]; S.hslS = c[1] / 100; setColour(M.hslToRgb([c[0] % 360, c[1] / 100, c[2] / 100])); },
        css: () => { const c = hsl(); return `hsl(${M.round(c[0], 1)} ${M.round(c[1], 1)}% ${M.round(c[2], 1)}%${alphaCss()})`; } });
      rows.push({ name: 'RGB', labels: ['R', 'G', 'B'], kinds: ['byte', 'byte', 'byte'], get: () => stored().map((v) => v * 255),
        set: (i, v) => { const c = stored(); c[i] = v / 255; setColour(c); },
        css: () => `rgb(${stored().map((v) => Math.round(v * 255)).join(' ')}${alphaCss()})` });
    } else {
      const lab = () => { const c = M.srgbToOklab(S.rgb); return [c[0] * 100, c[1], c[2]]; };
      rows.push({ name: 'OKLab', labels: ['L', 'A', 'B'], kinds: ['L', 'ab', 'ab'], get: lab,
        set: (i, v) => { const c = lab(); c[i] = v; const rgb = M.oklabToSrgb([c[0] / 100, c[1], c[2]]), out = !M.inGamut(rgb, 'p3', 0.001); setColour(out ? M.mapToGamut(rgb, 'p3') : rgb, { mapped: out }); },
        css: () => { const c = lab(); return `oklab(${M.round(c[0], 1)}% ${M.round(c[1], 3)} ${M.round(c[2], 3)}${alphaCss()})`; } });
      const p3 = () => M.srgbToP3(S.rgb).map((v) => clamp(v, 0, 1));
      rows.push({ name: 'P3', labels: ['R', 'G', 'B'], kinds: ['unit', 'unit', 'unit'], get: p3,
        set: (i, v) => { const c = p3(); c[i] = v; setColour(M.p3ToSrgb(c)); },
        css: () => `color(display-p3 ${p3().map((v) => M.round(v, 3)).join(' ')}${alphaCss()})` });
    }
    return rows;
  };
  const alphaCss = () => (S.a < 0.9995 ? ` / ${M.round(S.a * 100, 1)}%` : '');
  const valueText = () => {
    const c = stored(), lch = M.srgbToOklch(S.rgb), alpha = now?.alpha === null ? '' : ` / ${M.round(S.a * 100, 1)}%`;
    const f = format();
    if (f === 'rgb') return `${c.map((v) => Math.round(v * 255)).join(' ')}${alpha}`;
    if (f === 'hsl') { const [hh, s, l] = M.rgbToHsl(c); return `${Math.round(Number.isFinite(hh) && s > 0.0005 ? hh : S.hslH)}° ${Math.round(s * 100)}% ${Math.round(l * 100)}%${alpha}`; }
    if (f === 'oklch') return `${Math.round(lch[0] * 100)}% ${M.round(lch[1], 3)} ${Math.round(lch[1] > 0.0005 ? lch[2] : S.okH)}°${alpha}`;
    return `${M.toHex(c).slice(1).toUpperCase()}${alpha}`;
  };
  const cssIn = (v, a = 1) => (space() === 'p3' ? `color(display-p3 ${v.map((x) => M.round(x, 4)).join(' ')} / ${a})` : `rgb(${v.map((x) => M.round(x * 255, 2)).join(' ')} / ${a})`);
  const cssNow = (a = 1) => cssIn(M.toSpace(M.clipTo(S.rgb, space()), space()), a);

  // one use of a slider: where the pointer is, until it is let go
  function dragOn(node, at) {
    node.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      e.preventDefault(); node.focus({ preventScroll: true }); closePop();
      try { node.setPointerCapture(e.pointerId); } catch {}
      const move = (ev) => { const r = node.getBoundingClientRect(); at(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1)); };
      const up = () => { node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up); };
      node.addEventListener('pointermove', move); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
      move(e);
    });
  }
  // arrows: Shift takes ten at a time
  function keysOn(node, fn) {
    node.addEventListener('keydown', (e) => {
      const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], Home: 'home', End: 'end' }[e.key];
      if (!dir || e.metaKey || e.ctrlKey) return;
      if (fn(dir, e.shiftKey ? 10 : 1) === false) return;
      e.preventDefault();
    });
  }
  function padTo(s, v) {
    S.sat = s;
    setColour(M.fromSpace(M.hsvToRgb([S.h, s, v]), space()), { keepHue: true });
  }
  const hsvNow = () => { const [, s, v] = M.rgbToHsv(M.toSpace(M.clipTo(S.rgb, space()), space())); return [v > 0.0005 ? s : S.sat, v]; };
  function hueTo(hue) {
    const sp = space(), [, , s, v] = S.intent;
    S.h = clamp(hue, 0, 359.99);
    const lch = M.srgbToOklch(S.rgb);
    if (lch[1] < 0.0005) { render(); return; } // a grey has no hue: only the pad turns
    const to = M.srgbToOklch(M.fromSpace(M.hsvToRgb([S.h, s, v]), sp))[2];
    S.okH = to;
    setColour(M.fitHue(S.intent[0], S.intent[1], to, hueMode(), sp), { keepHue: true, keepIntent: true });
  }

  function icon(name) { const s = h('span'); s.innerHTML = env.icon(name); return s.firstElementChild || s; }
  const iconButton = (act, name, label, help, more = {}) => h('button', { type: 'button', class: 'ux-col-ico', 'data-act': act, 'aria-label': label, 'data-help': help, ...more }, icon(name));
  const dropperButton = () => (window.EyeDropper ? iconButton('dropper', 'pipette', 'Pick from the screen', 'Take a colour from anywhere on the screen.') : null);
  async function useDropper() {
    const use = now;
    try {
      const got = await new window.EyeDropper().open();
      if (now === use) setColour(fromHex(got.sRGBHex));
    } catch {} // put away without picking
  }

  function buildAdvanced() {
    const p3able = window.CSS.supports('color', 'color(display-p3 1 0 0)');
    const tab = (id, label, help) => h('button', { type: 'button', role: 'tab', 'data-space': id, 'data-help': help, 'aria-selected': String(space() === id), tabindex: space() === id ? 0 : -1 }, label);
    const tabs = h('div', { class: 'ux-col-tabs', role: 'tablist', 'aria-label': 'Colour space' },
      tab('srgb', 'sRGB', 'The colours every screen shows.'), p3able ? tab('p3', 'Display P3', 'The wider colours of newer screens. The field keeps the nearest sRGB colour.') : null);
    const head = h('div', { class: 'ux-col-head' }, tabs,
      iconButton('mode', 'palette', 'Normal picker', 'Switch to the simple picker.'),
      dropperButton(),
      iconButton('menu', 'menu', 'Picker options', 'What the hue bar keeps when it changes the hue.', { 'aria-haspopup': 'menu', 'aria-expanded': 'false' }),
      iconButton('close', 'x', 'Close', 'Close and keep the colour (Esc puts the old one back).'));
    const slider = (cls, label, help) => h('div', { class: cls, role: 'slider', tabindex: 0, 'aria-label': label, 'data-help': help });
    const pad = slider('ux-col-pad', 'Saturation and brightness', 'Drag, or use the arrows (Shift for bigger steps).');
    const padThumb = h('span', { class: 'ux-col-thumb' }); pad.append(padThumb);
    const alpha = now.alpha === null ? null : slider('ux-col-bar ux-col-check', 'Opacity', 'How solid the colour is.');
    if (alpha) alpha.append(h('i'), h('b'));
    const hue = slider('ux-col-bar', 'Hue', 'The hue, round the colour wheel.');
    hue.append(h('i'), h('b'));
    hue.setAttribute('aria-valuemin', 0); hue.setAttribute('aria-valuemax', 360);
    hue.firstChild.style.background = `linear-gradient(${Array.from({ length: 25 }, (_, i) => `${cssIn(M.hsvToRgb([i * 15, 1, 1]))} ${M.round(i / 24 * 100, 3)}%`).join(', ')})`;

    const prevFill = h('i'), newFill = h('i');
    const clipped = h('span', { class: 'ux-col-clipped', 'data-help': 'This colour is outside sRGB: the field keeps the nearest colour it can.', hidden: true }, 'Clipped');
    const preview = h('div', { class: 'ux-col-preview ux-col-check' }, prevFill, newFill, clipped,
      h('button', { type: 'button', 'data-act': 'restore', 'aria-label': 'Previous colour', 'data-help': 'Go back to the colour the picker opened with.' }));
    const side = h('div', { class: 'ux-col-side' }, preview, h('div', { class: 'ux-col-under' }, h('span', {}, 'Previous'), h('span', {}, 'New')));

    const rows = channelRows().map((row, r) => {
      const inputs = row.labels.map((label, i) => h('input', { type: 'text', class: 'ux-col-num', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', 'aria-label': `${row.name} ${label}`, 'data-row': r, 'data-i': i }));
      const swap = h('button', { type: 'button', class: 'ux-col-swap', 'data-act': 'copy', 'data-row': r, 'aria-label': `Copy ${row.name}`, 'data-help': 'Copy these numbers as a CSS colour.' }, h('span', {}, icon('copy')), h('span', {}, icon('check')));
      side.append(h('div', { class: 'ux-col-row', role: 'group', 'aria-label': row.name }, h('div', { class: 'ux-col-group' }, ...inputs), swap,
        h('div', { class: 'ux-col-names', 'aria-hidden': 'true' }, ...row.labels.map((l) => h('span', {}, l)))));
      return inputs;
    });
    const value = h('input', { type: 'text', class: 'ux-col-value', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Colour value', 'data-help': 'Type or paste a colour in any CSS notation.' });
    side.append(h('div', { class: 'ux-col-row' }, h('div', { class: 'ux-col-group' }, value),
      h('button', { type: 'button', 'data-act': 'notation', 'aria-label': 'Notation', 'data-help': 'How the colour is written here.', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' }, icon('unfold'))));

    const body = h('div', { class: 'ux-col-body' }, pad, alpha, hue, side);
    el.replaceChildren(h('div', { class: 'ux-col-adv' }, head, body));
    ui = { pad, padThumb, alpha, hue, prevFill, newFill, clipped, rows, value };

    dragOn(pad, (x, y) => padTo(x, 1 - y));
    keysOn(pad, (dir, n) => { if (typeof dir === 'string') return false; const [s, v] = hsvNow(); padTo(clamp(s + dir[0] * n / 100, 0, 1), clamp(v + dir[1] * n / 100, 0, 1)); });
    dragOn(hue, (x, y) => hueTo(y * 360));
    // keys move the thumb: up and right go up the bar
    keysOn(hue, (dir, n) => hueTo(dir === 'home' ? 0 : dir === 'end' ? 360 : Math.round(S.h) - (dir[0] + dir[1]) * n));
    if (alpha) {
      const to = (a) => setColour(S.rgb, { a: clamp(a, 0, 1), keepIntent: true, keepHue: true, mapped: S.mapped });
      dragOn(alpha, (x, y) => to(M.round(1 - y, 2)));
      keysOn(alpha, (dir, n) => to(dir === 'home' ? 0 : dir === 'end' ? 1 : M.round(S.a + (dir[0] + dir[1]) * n / 100, 3)));
    }
  }

  // text in a field that has not been taken yet
  function commitDirty() {
    const f = dirty;
    if (!f) return;
    dirty = null;
    if (f === ui?.value) takeText(f.value);
    else {
      const row = channelRows()[f.dataset.row], kind = NUM[row.kinds[f.dataset.i]], v = Number(f.value.trim().replace(',', '.').replace(/[%°]$/, ''));
      if (f.value.trim() !== '' && Number.isFinite(v)) row.set(Number(f.dataset.i), clamp(v, kind.min, kind.max));
    }
    render(true);
  }

  function render(force = false) {
    if (!ui || !now) return;
    const sp = space(), [s, v] = hsvNow(), pure = M.hsvToRgb([S.h, 1, 1]);
    ui.pad.style.background = `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), ${cssIn(pure)}`;
    ui.padThumb.style.left = `${s * 100}%`; ui.padThumb.style.top = `${(1 - v) * 100}%`;
    ui.padThumb.style.background = cssNow();
    ui.pad.setAttribute('aria-valuetext', `${T('Saturation')} ${Math.round(s * 100)}%, ${T('brightness')} ${Math.round(v * 100)}%`);
    const thumb = (bar, f) => { bar.lastChild.style.top = `calc(${f * 100}% + ${M.round(4 - f * 8, 3)}px)`; };
    thumb(ui.hue, S.h / 360);
    ui.hue.setAttribute('aria-valuenow', Math.round(S.h));
    if (ui.alpha) {
      thumb(ui.alpha, 1 - S.a);
      ui.alpha.firstChild.style.background = `linear-gradient(${cssNow(1)}, ${cssNow(0)})`;
      ui.alpha.setAttribute('aria-valuenow', Math.round(S.a * 100));
      ui.alpha.setAttribute('aria-valuemin', 0); ui.alpha.setAttribute('aria-valuemax', 100);
    }
    ui.prevFill.style.background = now.prevCss;
    ui.newFill.style.background = cssNow(S.a);
    ui.clipped.hidden = !clippedNow();
    channelRows().forEach((row, r) => {
      const values = row.get();
      row.kinds.forEach((kind, i) => {
        const input = ui.rows[r][i];
        if (input === dirty && !force) return;
        const text = shownNum(values[i], NUM[kind].d);
        if (input.value !== text) { input.value = text; if (input === document.activeElement) input.setSelectionRange(text.length, text.length); }
      });
    });
    if (ui.value !== dirty || force) { const text = valueText(); if (ui.value.value !== text) ui.value.value = text; }
  }

  // ── menus ──
  function closePop() {
    if (!popup) return;
    const { node, button } = popup;
    popup = null;
    const held = node.contains(document.activeElement);
    node.remove(); button.setAttribute('aria-expanded', 'false');
    if (held) button.focus({ preventScroll: true });
  }
  function openPop(button, kind, title, items, chosen, pick) {
    if (popup?.button === button) { closePop(); return; }
    closePop();
    const role = kind === 'menu' ? 'menuitemradio' : 'option';
    const node = h('div', { class: 'ux-col-pop', role: kind, 'aria-label': title || 'Notation' }, title ? h('span', {}, title) : null,
      ...items.map(([id, label, help]) => h('button', { type: 'button', role, 'data-v': id, 'data-help': help, 'aria-checked': String(id === chosen), 'aria-selected': kind === 'menu' ? null : String(id === chosen) }, h('i', {}, icon('check')), label)));
    el.append(node);
    button.setAttribute('aria-expanded', 'true');
    popup = { node, button };
    const b = button.getBoundingClientRect(), r = node.getBoundingClientRect();
    node.style.left = `${clamp(b.right - r.width + 30, 8, innerWidth - r.width - 8)}px`;
    node.style.top = `${b.bottom + 4 + r.height < innerHeight - 8 ? b.bottom + 4 : Math.max(8, b.top - r.height - 4)}px`;
    const buttons = [...node.querySelectorAll('button')];
    (buttons.find((x) => x.dataset.v === chosen) || buttons[0]).focus({ preventScroll: true });
    node.addEventListener('click', (e) => { const it = e.target.closest('button'); if (!it) return; e.stopPropagation(); closePop(); pick(it.dataset.v); });
    node.addEventListener('keydown', (e) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length].focus({ preventScroll: true });
    });
  }

  // ── events of the box ──
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !now) return;
    if (b.dataset.space) { setSpace(b.dataset.space); return; }
    const act = b.dataset.act;
    if (act === 'mode') { env.set('colourMode', mode() === 'advanced' ? 'normal' : 'advanced'); show(); }
    else if (act === 'dropper') useDropper();
    else if (act === 'close') close(true);
    else if (act === 'restore') setColour(fromHex(now.original), { a: now.alpha ?? 1 });
    else if (act === 'copy') {
      commitDirty();
      navigator.clipboard?.writeText(channelRows()[b.dataset.row].css()).then(() => {
        b.classList.add('done'); clearTimeout(b.back); b.back = setTimeout(() => b.classList.remove('done'), 1500);
      }, () => {});
    } else if (act === 'menu') {
      openPop(b, 'menu', 'When changing hue…', [['closest', 'Find closest colour', 'The nearest colour of the new hue.'], ['chroma', 'Maintain chroma', 'Keep how colourful it is; the lightness may change.'], ['lightness', 'Maintain lightness', 'Keep how light it is; the colour may fade.']], hueMode(), (v) => env.set('colourHue', v));
    } else if (act === 'notation') {
      openPop(b, 'listbox', '', [['oklch', 'OKLCH', 'Lightness, chroma, hue.'], ['hsl', 'HSL', 'Hue, saturation, lightness.'], ['rgb', 'RGB', 'Red, green, blue.'], ['hex', 'Hex', 'Six letters and numbers.']], format(), (v) => { env.set('colourFormat', v); render(true); });
    }
  });
  function setSpace(id) {
    env.set('colourSpace', id);
    remember();
    buildAdvanced(); render(true);
    el.querySelector(`[data-space="${id}"]`)?.focus({ preventScroll: true });
    place();
  }
  el.addEventListener('keydown', (e) => {
    const tab = e.target.closest?.('[role=tab]');
    if (tab && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const tabs = [...el.querySelectorAll('[role=tab]')];
      tabs[(tabs.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].focus({ preventScroll: true });
      return;
    }
    const num = e.target.closest?.('input.ux-col-num');
    if (!num) return;
    const step = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    commitDirty();
    const row = channelRows()[num.dataset.row], i = Number(num.dataset.i), k = NUM[row.kinds[i]];
    const v = e.key === 'Home' ? k.min : e.key === 'End' ? k.max : M.round(M.round(row.get()[i], k.d) + step * (e.shiftKey ? k.big : e.altKey ? k.small : k.step), 4);
    row.set(i, clamp(v, k.min, k.max));
    render(true);
    num.setSelectionRange(num.value.length, num.value.length);
  });
  el.addEventListener('input', (e) => {
    if (e.target.matches('.ux-col-num, .ux-col-value')) dirty = e.target;
    else if (e.target.closest('.ux-col-lib')) dirtyLib = e.target;
  });
  // the field is left, or Enter is pressed: what was typed is taken
  el.addEventListener('focusout', (e) => { if (e.target === dirty) commitDirty(); if (e.target === dirtyLib) dirtyLib = null; });
  el.addEventListener('paste', (e) => {
    if (!e.target.matches?.('.ux-col-value')) return;
    const text = e.clipboardData?.getData('text');
    if (text && readText(text)) { e.preventDefault(); dirty = null; takeText(text); render(true); }
  });

  // ── the library's picker ──
  let lib = null; // {app, host, state}
  let libWait = null;
  function loadLib() {
    return libWait ||= env.vendor().then(({ vue, tq }) => {
      for (const [name, body] of Object.entries(LIB_ICONS)) tq.addIcon(name, { width: 24, height: 24, body: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</g>` });
      const state = vue.reactive({ model: '#000000', alpha: false, key: 0 });
      const theme = { setMode: null };
      const app = vue.createApp({
        setup() {
          // as the library's own set-up, without touching the page's theme colour
          const had = document.querySelector('meta[name=theme-color]');
          tq.initTweeq('uxColour', {});
          const t = tq.useTweeq().theme;
          if (!had) document.querySelector('meta[name=theme-color]')?.remove();
          theme.setMode = (dark) => { t.colorMode = dark ? 'dark' : 'light'; };
          return () => vue.h(tq.InputColorPicker, {
            key: state.key, modelValue: state.model, alpha: state.alpha,
            'onUpdate:modelValue': (v) => {
              state.model = v;
              if (!now) return;
              const p = M.parseColour(v);
              if (!p) return;
              S.rgb = p.rgb; S.mapped = false; S.a = now.alpha === null ? 1 : p.a; remember();
              say();
            }
          });
        }
      });
      app.use(tq.createPinia());
      app.directive('tooltip', tq.vTooltip);
      const host = h('div');
      app.mount(host);
      return lib = { app, host, state, theme };
    }).catch((e) => { libWait = null; throw e; });
  }
  const modelNow = () => (now.alpha === null || S.a >= 0.9995 ? hex() : `${hex()}${Math.round(S.a * 255).toString(16).padStart(2, '0')}`);
  function buildLib() {
    const toggle = iconButton('mode', 'sliders', 'Advanced picker', 'Switch to the picker with every notation and wide colours.', { class: 'ux-col-ico ux-col-mode' });
    const box = h('div', { class: 'ux-col-lib' });
    el.replaceChildren(box);
    ui = null;
    const use = now;
    return loadLib().then(() => {
      if (now !== use || !box.isConnected) return;
      lib.theme.setMode(env.dark());
      lib.state.model = modelNow(); lib.state.alpha = now.alpha !== null; lib.state.key++;
      box.replaceChildren(lib.host, toggle);
      place();
    }, (e) => {
      console.warn('the colour library failed to load:', e?.message || e);
      if (now === use) { env.set('colourMode', 'advanced'); show(); }
    });
  }

  // ── where it goes: beside its field, never out of the window ──
  function place() {
    if (!now || el.hidden) return;
    const a = now.anchor.isConnected ? now.anchor.getBoundingClientRect() : now.rect;
    if (a.width || a.height) now.rect = a;
    const r = now.rect, vw = document.documentElement.clientWidth, vh = window.innerHeight, w = el.offsetWidth, hh = el.offsetHeight, gap = 6, edge = 8;
    let x = r.left, y;
    if (r.bottom + gap + hh <= vh - edge) y = r.bottom + gap;
    else if (r.top - gap - hh >= edge) y = r.top - gap - hh;
    else {
      y = r.top + r.height / 2 - hh / 2;
      if (r.left - gap - w >= edge) x = r.left - gap - w;
      else if (r.right + gap + w <= vw - edge) x = r.right + gap;
    }
    el.style.left = `${clamp(x, edge, Math.max(edge, vw - w - edge))}px`;
    el.style.top = `${clamp(y, edge, Math.max(edge, vh - hh - edge))}px`;
  }
  const replace = (e) => { if (e?.target !== el) { closePop(); place(); } };

  function show() {
    closePop(); dirty = dirtyLib = null;
    el.setAttribute('aria-label', 'Colour picker');
    el.dataset.mode = mode();
    if (mode() === 'advanced') {
      buildAdvanced(); render(true); place();
      if (window.matchMedia('(pointer: coarse)').matches) el.focus({ preventScroll: true });
      else { ui.value.focus({ preventScroll: true }); ui.value.select(); }
      return Promise.resolve();
    }
    el.focus({ preventScroll: true });
    const done = buildLib(); place();
    return done;
  }

  const outside = (e) => {
    if (!now) return;
    const t = e.target;
    if (popup && !popup.node.contains(t) && !popup.button.contains(t)) closePop();
    if (el.contains(t) || now.anchor.contains(t) || t.closest?.('#uxTip')) return;
    close(true);
  };

  function open({ anchor, value, alpha = null, onChange, onClose }) {
    if (now) close(true);
    now = { anchor, rect: anchor.getBoundingClientRect(), onChange, onClose, alpha, original: value, said: value, saidAlpha: alpha, focus: document.activeElement };
    S.rgb = fromHex(value); S.a = alpha ?? 1; S.mapped = false; S.sat = 0; S.hslS = 0;
    keep(remember());
    now.prevCss = `rgb(${S.rgb.map((v) => v * 255).join(' ')} / ${S.a})`;
    el.hidden = false;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('scroll', replace, true);
    window.addEventListener('resize', replace);
    return show();
  }
  function close(keep = true) {
    if (!now) return;
    if (keep) commitDirty();
    dirty = dirtyLib = null;
    closePop();
    const use = now, held = el.contains(document.activeElement);
    now = null; ui = null;
    el.hidden = true;
    el.replaceChildren();
    document.removeEventListener('pointerdown', outside, true);
    window.removeEventListener('scroll', replace, true);
    window.removeEventListener('resize', replace);
    if (held) (use.anchor.isConnected ? use.anchor : null)?.focus?.({ preventScroll: true });
    use.onClose(keep);
  }
  /** A key pressed while open, heard before anyone else. True: it was the picker's and goes no further. */
  function key(e) {
    if (!now) return false;
    const t = e.target, inside = el.contains(t);
    if (e.key === 'Escape') {
      if (el.querySelector(':popover-open')) return false; // a list of the library's: its own Escape
      if (popup) closePop();
      else if (inside && t === dirty) { dirty = null; render(true); } // only what was typed goes
      else close(false);
      return true;
    }
    if (e.key === 'Enter') {
      if (inside && (t === dirty)) { commitDirty(); return true; }
      if (inside && t === dirtyLib) { dirtyLib = null; return false; }
      if (inside && (t.closest('button') || el.querySelector(':popover-open'))) return false;
      close(true);
      return true;
    }
    return false;
  }

  return {
    el, open, close, key,
    get isOpen() { return Boolean(now); },
    /** Fetch what the chosen mode needs, before it is asked for. */
    warm() { if (mode() === 'normal') loadLib().catch(() => {}); },
    refresh() { if (now) { show(); } }
  };
}

// the library draws its icons from a network service: these few are drawn here instead
const LIB_ICONS = {
  'material-symbols:colorize': '<path d="m2 22 1-4 11-11 3 3L6 21l-4 1z"/><path d="m12.5 5.500 6 6"/><path d="m15 8 3-4.500a2.100 2.100 0 0 1 3 3L16.500 10"/>',
  'mdi:chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'mdi:check-bold': '<path d="m5 13 4 4L19 7"/>',
  'mdi:check': '<path d="m5 13 4 4L19 7"/>',
  'mdi:chevron-right': '<path d="m9 6 6 6-6 6"/>'
};
