// Editor panel for the telephone mast (pieceConfig.mast, js/mast.js).
// Edits a plain config object in place and reports changes through api.onChange.
//
//   renderMastEditor(root, cfg | null, { ui: { tool }, onEnable(), onDisable(), onChange(cfg), onRestart(), onTool(tool), onResetHill() })
//
// Every field applies live (the layer is remounted); the panel never adds anything the scene
// didn't ask for.
// the editor turns number inputs into text inputs (for drag-to-change), marked data-number-input
import { momentsHtml, bindMoments } from './moment-actions.js';
const isNum = el => el.type === 'number' || el.dataset?.numberInput === 'true';
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const row = (label, help, input, cls = 'editor-row inline') => `<div class="${cls}"><label data-help="${esc(help)}">${label}</label>${input}</div>`;
const numIn = (k, v, min, max, step) => `<input data-k="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(v)}">`;

export function defaultMastConfig() {
  return { text: 'ya nadie llama a esta colina', textEn: 'nobody calls this hill anymore', fontSize: 18 };
}

export function renderMastEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-mt="enable" data-help="A hill with a telephone mast; its line is the poem. Rip it off the mast and a phone rings.">Add telephone mast</button></div>`;
    root.querySelector('[data-mt=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  root.innerHTML = `
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Put the line back on the mast">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-mt="restart" data-help="Put the line back on the mast">Restart</button>
          <button type="button" data-mt="disable" class="danger-icon-button" data-help="Remove the telephone mast from this scene">×</button>
        </div>
      </div>
      <div class="editor-row">
        <label data-help="Hill: drag the points of the hill on the page to redraw it. The mast stands on it again when you let go.">Drawing</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-mt="hill" class="${api.ui?.tool === 'hill' ? 'active' : ''}" aria-pressed="${api.ui?.tool === 'hill'}" data-help="Drag the points of the hill on the page.">Hill</button>
          <button type="button" data-mt="resetHill" ${cfg.hill ? '' : 'disabled'} data-help="Back to the original hill">Reset hill</button>
        </div>
      </div>
      ${row('Text', 'The poem: the telephone line, from the mast to the right edge of the page. The mast moves so the poem ends at the edge.', `<textarea data-k="text" rows="2">${esc(cfg.text)}</textarea>`, 'editor-row')}
      ${row('Text EN', 'The poem in English (empty: the same text).', `<textarea data-k="textEn" rows="2">${esc(cfg.textEn)}</textarea>`, 'editor-row')}
      ${row('Font size', 'Letter size, px when the drawing is 900px tall (it scales with the screen).', numIn('fontSize', cfg.fontSize ?? 20, 8, 48, 1))}
      ${row('Line width', 'Thickness of the hill and the mast, px when the drawing is 900px tall.', numIn('lineWidth', cfg.lineWidth ?? 1.8, 0.5, 12, 0.1))}
      ${row('Mast height', 'How tall the mast is (× the drawing\'s height).', numIn('mastHeight', cfg.mastHeight ?? 0.32, 0.05, 0.8, 0.01))}
      ${row('Mast at least at', 'The mast never stands further left than this (× the page width); a poem too long to fit runs off the edge.', numIn('minMastX', cfg.minMastX ?? 0.06, 0, 0.9, 0.01))}
      ${row('Sag', 'How much longer the line is than straight (0 = taut).', numIn('sag', cfg.sag ?? 0.004, 0, 0.5, 0.001))}
      ${row('Rip at', 'How hard you have to pull to rip it off the mast (letters of stretch).', numIn('rip', cfg.rip ?? 3.5, 0.5, 20, 0.1))}
      ${row('Ring after', 'Seconds of silence between the rip and the first ring.', numIn('ringAfter', cfg.ringAfter ?? 1.2, 0, 10, 0.1))}
      ${row('Rings', 'How many times the phone rings (0 = it never rings).', numIn('rings', cfg.rings ?? 6, 0, 40, 1))}
      ${row('Gravity', 'How heavy the letters are.', numIn('gravity', cfg.gravity ?? 1, 0, 3, 0.05))}
      ${row('Sound', 'The snap and the ring.', `<input data-k="sound" type="checkbox" ${cfg.sound !== false ? 'checked' : ''}>`)}
    </div>`;
  root.querySelector('.tw-editor')?.insertAdjacentHTML('beforeend', momentsHtml(cfg, [{ key: 'rip', label: 'Line ripped', help: 'When the line is ripped off the mast.' }, { key: 'ring', label: 'Phone rings', help: 'When the phone starts ringing.' }]));
  let timer = 0;
  const changed = (wait = 0) => { clearTimeout(timer); const go = () => api.onChange(cfg); if (wait) timer = setTimeout(go, wait); else go(); };
  bindMoments(root, cfg, () => changed());
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', e => {
    const k = el.dataset.k, v = el.type === 'checkbox' ? el.checked : el.value;
    if (k === 'textEn' && !String(v).trim()) delete cfg.textEn;
    else if (isNum(el)) { if (v === '') delete cfg[k]; else cfg[k] = Number(v); }
    else cfg[k] = v;
    changed(e.type === 'input' ? 400 : 0);
  }));
  root.querySelectorAll('[data-mt]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.mt === 'restart') api.onRestart?.();
    if (b.dataset.mt === 'disable') api.onDisable?.();
    if (b.dataset.mt === 'hill') api.onTool?.(api.ui?.tool === 'hill' ? 'off' : 'hill');
    if (b.dataset.mt === 'resetHill') api.onResetHill?.();
  }));
}
