// Editor panel for the ink drawing (pieceConfig.ink, js/ink-drawing.js): draw lines on the page in
// the game scenes' hand-drawn style, in any scene.
//
//   renderInkEditor(root, cfg | null, { ui: { tool }, onEnable(), onDisable(), onChange(cfg, { remount }), onTool(tool) })
const isNum = el => el.type === 'number' || el.dataset?.numberInput === 'true';
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const row = (label, help, input, cls = 'editor-row inline') => `<div class="${cls}"><label data-help="${esc(help)}">${label}</label>${input}</div>`;
const numIn = (k, v, min, max, step) => `<input data-k="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(v)}">`;

export function defaultInkConfig() { return { lineWidth: 2.2, wave: 2.5, step: 12, strokes: [] }; }

export function renderInkEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-ik="enable" data-help="Draw lines on the page by hand, in the game scenes' ink style (black, uneven corners), in any scene.">Add ink drawing</button></div>`;
    root.querySelector('[data-ik=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  const ui = api.ui || {}, n = (cfg.strokes || []).length;
  const tool = (k, label, help) => `<button type="button" data-ik-tool="${k}" class="${ui.tool === k ? 'active' : ''}" aria-pressed="${ui.tool === k}" data-help="${esc(help)}">${label}</button>`;
  root.innerHTML = `
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Draw: drag on the page to draw a line. Erase: click a line, or drag across lines, to remove them.">Canvas tool</label>
        <div class="lineart-draw-tools tw-tools">
          ${tool('draw', 'Draw', 'Drag on the page to draw a line.')}
          ${tool('erase', 'Erase', 'Click a line on the page, or drag across lines, to remove them.')}
          <button type="button" data-ik="undo" data-help="Remove the last line drawn" ${n ? '' : 'disabled'}>Undo line</button>
          <button type="button" data-ik="disable" class="danger-icon-button" data-help="Remove the ink drawing from this scene">×</button>
        </div>
      </div>
      <div class="editor-row"><label data-help="How many lines are drawn">Lines</label><span>${n}</span></div>
      ${row('Line width', 'Thickness, px when the drawing is 900 px tall (2.2 = the game scenes).', numIn('lineWidth', cfg.lineWidth ?? 2.2, 0.3, 20, 0.1))}
      ${row('Wave', 'How uneven the lines are (0 = smooth curves).', numIn('wave', cfg.wave ?? 2.5, 0, 14, 0.5))}
      ${row('Corner spacing', 'How far apart the corners are (px at a 900-px drawing): smaller = more corners.', numIn('step', cfg.step ?? 12, 3, 80, 1))}
      ${row('Colour', 'Ink colour. Empty = the text colour of the scene.', `<input data-k="color" type="text" value="${esc(cfg.color || '')}" placeholder="scene colour">`)}
      ${row('Parallax', 'The drawing sways a little against the cursor (px; 0 = still).', numIn('parallax', cfg.parallax ?? 0, 0, 60, 1))}
    </div>`;
  let timer = 0;
  const changed = (wait = 0, remount = false) => { clearTimeout(timer); const go = () => api.onChange(cfg, { remount }); if (wait) timer = setTimeout(go, wait); else go(); };
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => {
    const k = el.dataset.k, v = el.value;
    if (isNum(el)) { if (v === '') delete cfg[k]; else cfg[k] = Number(v); } else if (v.trim()) cfg[k] = v.trim(); else delete cfg[k];
    changed(300);
  }));
  root.querySelectorAll('[data-ik-tool]').forEach(b => b.addEventListener('click', () => api.onTool(ui.tool === b.dataset.ikTool ? 'off' : b.dataset.ikTool)));
  root.querySelectorAll('[data-ik]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.ik === 'disable') api.onDisable();
    if (b.dataset.ik === 'undo' && cfg.strokes?.length) { cfg.strokes.pop(); changed(0); renderInkEditor(root, cfg, api); }
  }));
}
