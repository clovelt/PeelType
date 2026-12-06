// Editor panels for two scene-wide options (any scene, text scenes especially):
//   renderFloorHoleEditor(root, cfg | null, api) — pieceConfig.floorHole (js/page-hole.js)
//   renderParallaxEditor(root, px | null, api)   — pieceConfig.parallax (js/page-parallax.js)
// api: { onEnable(), onDisable(), onChange(value) }
const isNum = el => el.type === 'number' || el.dataset?.numberInput === 'true';
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const row = (label, help, input) => `<div class="editor-row inline"><label data-help="${esc(help)}">${label}</label>${input}</div>`;
const numIn = (k, v, min, max, step) => `<input data-k="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(v)}">`;
const removeRow = (what, help) => `<div class="editor-row"><label data-help="${esc(help)}">${what}</label><div class="lineart-draw-tools tw-tools"><button type="button" data-pd="disable" class="danger-icon-button" data-help="${esc(help)}">×</button></div></div>`;

export function renderFloorHoleEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-pd="enable" data-help="A dark hole in the floor: loose letters that fall over it drop through and are gone.">Add floor hole</button></div>`;
    root.querySelector('[data-pd=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  root.innerHTML = `<div class="tw-editor">
    ${removeRow('Floor hole', 'Remove the floor hole from this scene')}
    ${row('Width', 'How wide the hole is (× the drawing width).', numIn('width', cfg.width ?? 0.2, 0.03, 0.9, 0.01))}
    ${row('Across', 'Where it sits across the page (0 = left, 1 = right).', numIn('x', cfg.x ?? 0.5, 0, 1, 0.01))}
    ${row('Colour', 'Its colour.', `<input data-k="color" type="text" value="${esc(cfg.color || '#111111')}">`)}
  </div>`;
  bind(root, cfg, api);
}

export function renderParallaxEditor(root, px, api) {
  if (px === null || px === undefined || px === 0) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-pd="enable" data-help="The page sways a little against the cursor, for depth (mouse only).">Add parallax</button></div>`;
    root.querySelector('[data-pd=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  const box = { amount: px };
  root.innerHTML = `<div class="tw-editor">
    ${removeRow('Parallax', 'Remove the parallax from this scene')}
    ${row('Amount', 'How far the page sways against the cursor (px).', numIn('amount', px, 1, 60, 1))}
  </div>`;
  bind(root, box, { ...api, onChange: () => api.onChange(box.amount) });
}

function bind(root, cfg, api) {
  let timer = 0;
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => {
    const k = el.dataset.k, v = el.value;
    if (isNum(el)) { if (v !== '') cfg[k] = Number(v); } else cfg[k] = v.trim();
    clearTimeout(timer); timer = setTimeout(() => api.onChange(cfg), 250);
  }));
  root.querySelector('[data-pd=disable]')?.addEventListener('click', () => api.onDisable());
}
