// Line effects (js/line-fx.js) on the peelable line art of text scenes: a paragraph's illustration
// lines or its chat bubble. Config on the block: block.lineFx
//   { tremble: 0, trembleSpeed: 3, trembleTime: 1.2, gape: 0, gapeWidth: 40 }
//   tremble  — px: the drawing shivers each time a bit of one of its lines comes loose, strongest
//              around where it tore (the cheek trembling when a hair is plucked); 0 = never
//   gape     — px: while you pull a line off, the drawing parts around the tear (the crack opening);
//              gapeWidth = how far around it reaches (px); 0 = never
// Only the lines still stuck to the drawing move (the loose ones are physical already), and only
// where they are drawn: the physics never sees these offsets.
//
//   lineFxOf(block)                  normalized config, or null when both are off
//   kickLineFx(strokes, stroke, nodeIdx, block)  a node came loose: the drawing's lines shiver
//   renderLineFxEditor(root, cfg | null, { onEnable(), onDisable(), onChange(cfg) })  the editor panel
//   tickLineFx(strokes, drags, blocks)  once a frame
//   lineFxOffsets(stroke, block)     null, or [dx0, dy0, dx1, dy1, …] for the stroke's nodes
import { createTremble, gapeWeight } from './line-fx.js';

const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function lineFxOf(block) {
  const r = block?.lineFx;
  if (!r || typeof r !== 'object') return null;
  const c = {
    tremble: clamp(num(r.tremble, 0), 0, 40), trembleSpeed: clamp(num(r.trembleSpeed, 3), 0.2, 20), trembleTime: clamp(num(r.trembleTime, 1.2), 0.1, 20),
    gape: clamp(num(r.gape, 0), 0, 120), gapeWidth: clamp(num(r.gapeWidth, 40), 2, 600)
  };
  return c.tremble > 0 || c.gape > 0 ? c : null;
}

// per stroke: its tremble, and how open the gape is (eased) around the tear
function fxState(stroke) {
  return stroke._fx || (stroke._fx = { tremble: createTremble({ hz: 60 }), open: 0, at: null, last: performance.now() });
}

export function kickLineFx(strokes, stroke, nodeIdx, block) {
  const c = lineFxOf(block); if (!c || !c.tremble) return;
  const at = stroke.nodes[nodeIdx]; if (!at) return;
  for (const s of strokes) { // every line of the same drawing, the more the nearer it is to the tear
    if (s.blockIdx !== stroke.blockIdx) continue;
    let best = 0, bd = Infinity;
    s.nodes.forEach((n, i) => { const d = Math.hypot(n.ox - at.ox, n.oy - at.oy); if (d < bd) { bd = d; best = i; } });
    const k = s === stroke ? 1 : Math.exp(-((bd / Math.max(60, c.gapeWidth * 2)) ** 2));
    if (k < 0.05) continue;
    const f = fxState(s);
    f.tremble.configure({ amplitude: c.tremble, speed: c.trembleSpeed, seconds: c.trembleTime, spread: Math.max(3, s.nodes.length / 4) });
    f.tremble.kick(s === stroke ? nodeIdx : best, 0.6 * k);
  }
}

// the tear: where the loose part of a dragged stroke meets the part still stuck
function tearPoint(stroke) {
  const N = stroke.nodes; let i = N.findIndex(n => n.locked);
  if (i < 0) return null;
  if (i === 0) { for (let k = N.length - 1; k >= 0; k--) if (N[k].locked) { i = k; break; } }
  return { x: N[i].ox, y: N[i].oy };
}

export function tickLineFx(strokes, drags, blocks) {
  const pulled = new Set(); for (const d of drags.values()) if (d?.stroke) pulled.add(d.stroke);
  const tears = new Map(); // block → tear point of the line being pulled
  for (const s of pulled) { const p = tearPoint(s); if (p) tears.set(s.blockIdx, p); }
  for (const s of strokes) {
    const c = lineFxOf(blocks[s.blockIdx]);
    if (!c) { if (s._fx) s._fx = null; continue; }
    if (!c.gape && !s._fx) continue;
    const f = fxState(s), now = performance.now(), steps = Math.min(6, Math.max(1, Math.round((now - f.last) / (1000 / 60)))); f.last = now;
    for (let k = 0; k < steps; k++) f.tremble.tick();
    const tear = c.gape ? tears.get(s.blockIdx) : null;
    if (tear) f.at = tear;
    f.open += ((tear ? 1 : 0) - f.open) * Math.min(1, 0.08 * steps); if (f.open < 0.003) f.open = 0;
  }
}

export function lineFxOffsets(stroke, block) {
  const f = stroke._fx; if (!f) return null;
  const c = lineFxOf(block); if (!c) return null;
  const trem = f.tremble.level > 0, gape = c.gape && f.open > 0 && f.at;
  if (!trem && !gape) return null;
  const N = stroke.nodes, n = N.length, out = new Float32Array(n * 2), t = performance.now() / 1000;
  for (let i = 0; i < n; i++) {
    const p = N[i]; if (!p.locked) continue;
    let dx = 0, dy = 0;
    if (trem) { // along the line's normal
      const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 1, i + 1)], tx = b.ox - a.ox, ty = b.oy - a.oy, l = Math.hypot(tx, ty) || 1;
      const o = f.tremble.offset(i, n > 1 ? i / (n - 1) : 0.5, t); dx += -ty / l * o; dy += tx / l * o;
    }
    if (gape) { // away from the tear
      const rx = p.ox - f.at.x, ry = p.oy - f.at.y, d = Math.hypot(rx, ry);
      if (d > 0.5) { const o = c.gape * f.open * gapeWeight(d, c.gapeWidth); dx += rx / d * o; dy += ry / d * o; }
    }
    out[i * 2] = dx; out[i * 2 + 1] = dy;
  }
  return out;
}

// ── Editor panel (Behavior tab, "Line effects") ──
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const isNum = el => el.type === 'number' || el.dataset?.numberInput === 'true';
const row = (label, help, input) => `<div class="editor-row inline"><label data-help="${esc(help)}">${label}</label>${input}</div>`;
const numIn = (k, v, min, max, step) => `<input data-k="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(v)}">`;
export function defaultLineFxConfig() { return { tremble: 2, gape: 6, gapeWidth: 40 }; }
export function renderLineFxEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-lf="enable" data-help="The paragraph's line drawing (illustration or chat bubble) trembles each time a bit of a line comes loose, and opens around the tear while you pull.">Add line effects</button></div>`;
    root.querySelector('[data-lf=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  root.innerHTML = `
    <div class="tw-editor">
      <div class="editor-row"><label data-help="Remove the line effects from this paragraph">Line effects</label>
        <div class="lineart-draw-tools tw-tools"><button type="button" data-lf="disable" class="danger-icon-button" data-help="Remove the line effects from this paragraph">×</button></div></div>
      ${row('Tremble', 'How far the drawing shivers (px) each time a bit of one of its lines comes loose. 0 = never.', numIn('tremble', cfg.tremble ?? 0, 0, 40, 0.5))}
      ${row('Tremble speed', 'Shivers per second.', numIn('trembleSpeed', cfg.trembleSpeed ?? 3, 0.2, 20, 0.1))}
      ${row('Tremble time', 'Seconds until a tremble calms down.', numIn('trembleTime', cfg.trembleTime ?? 1.2, 0.1, 20, 0.1))}
      ${row('Gape', 'How far the drawing parts around the tear while you pull a line off (px). 0 = never.', numIn('gape', cfg.gape ?? 0, 0, 120, 0.5))}
      ${row('Gape width', 'How far around the tear the parting reaches (px).', numIn('gapeWidth', cfg.gapeWidth ?? 40, 2, 600, 1))}
    </div>`;
  let timer = 0;
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => {
    const k = el.dataset.k, v = el.value;
    if (isNum(el) || el.type === 'text') { if (v === '') delete cfg[k]; else cfg[k] = Number(v); }
    clearTimeout(timer); timer = setTimeout(() => api.onChange(cfg), 250);
  }));
  root.querySelector('[data-lf=disable]').addEventListener('click', () => api.onDisable());
}
