// Editor panel for the zipper (pieceConfig.zipper, js/zipper.js).
// Edits a plain config object in place and reports changes through api.onChange.
//
//   renderZipperEditor(root, cfg | null, { onEnable(), onDisable(), onChange(cfg), onRestart() })
// the editor turns number inputs into text inputs (for drag-to-change), marked data-number-input
import { momentsHtml, bindMoments } from './moment-actions.js';
const isNum = el => el.type === 'number' || el.dataset?.numberInput === 'true';
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const row = (label, help, input, cls = 'editor-row inline') => `<div class="${cls}"><label data-help="${esc(help)}">${label}</label>${input}</div>`;
const numIn = (k, v, min, max, step) => `<input data-k="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(v)}">`;

// lines from "Peel after reading"
export function defaultZipperConfig() {
  return {
    left: 'nada nunca os podrá separar, aunque lo intentéis', leftEn: 'nothing will ever be able to tear you apart even if you try',
    right: 'poca gente entenderá la explicación de lo ocurrido', rightEn: 'few people will understand what happened, no matter how hard',
    under: 'acurrucados sentados sobre algo flotante, dormidos a la luz de la luna. os decís que fue increíble, que nunca habíais conectado así con alguien y que necesitaríais un tiempo para procesar todo',
    underEn: "snuggled up, sitting on something floating, asleep in the moonlight. you tell each other it was incredible, that you've never connected with someone like that before, and that you'll need some time to process it all"
  };
}

export function renderZipperEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-zp="enable" data-help="Two lines of poetry zipped together so neither can be read. Pull the slider up and they part, showing a text underneath; then pull the lines off.">Add zipper</button></div>`;
    root.querySelector('[data-zp=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  const area = (k, rows) => `<textarea data-k="${k}" rows="${rows}">${esc(cfg[k])}</textarea>`;
  root.innerHTML = `
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Zip it closed again, with both lines back in place">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-zp="restart" data-help="Zip it closed again, with both lines back in place">Restart</button>
          <button type="button" data-zp="disable" class="danger-icon-button" data-help="Remove the zipper from this scene">×</button>
        </div>
      </div>
      ${row('Left line', 'The line that opens to the left. It works best about as long as the right one: the shorter one is spaced out to match.', area('left', 2), 'editor-row')}
      ${row('Left line EN', 'The left line in English (empty: the same text).', area('leftEn', 2), 'editor-row')}
      ${row('Right line', 'The line that opens to the right.', area('right', 2), 'editor-row')}
      ${row('Right line EN', 'The right line in English (empty: the same text).', area('rightEn', 2), 'editor-row')}
      ${row('Underneath', 'The text hidden behind the zip, seen only through the opening. Its letters get smaller if it is long. Empty: nothing.', area('under', 4), 'editor-row')}
      ${row('Underneath EN', 'The hidden text in English (empty: the same text).', area('underEn', 4), 'editor-row')}
      ${row('Opening', 'How far each line opens to its side (degrees).', numIn('angle', cfg.angle ?? 32, 5, 70, 1))}
      ${row('Slider speed', 'How closely the slider follows the hand (1 = at once; lower is stiffer).', numIn('stiff', cfg.stiff ?? 0.3, 0.02, 1, 0.01))}
      ${row('Glide', 'How far the slider runs on when you throw it up or down (0 = it stops at once, 1 = it hardly slows).', numIn('glide', cfg.glide ?? 0.9, 0, 1, 0.05))}
      ${row('Swing', 'How far the slider can tilt when you pull it sideways or it knocks against an end (degrees; 0 = never).', numIn('swing', cfg.swing ?? 22, 0, 60, 1))}
      ${row('Peel at', 'How far (letters) you pull before the next letter comes off.', numIn('peelAt', cfg.peelAt ?? 0.5, 0.05, 8, 0.05))}
      ${row('Font size', 'Letter size, px when the drawing is 900 px tall.', numIn('fontSize', cfg.fontSize ?? 15, 6, 48, 1))}
      ${row('Line width', 'Thickness of the slider, px when the drawing is 900 px tall.', numIn('lineWidth', cfg.lineWidth ?? 2.2, 0.5, 12, 0.1))}
      ${row('Parallax', 'The page sways a little against the cursor (px; 0 = still).', numIn('parallax', cfg.parallax ?? 10, 0, 60, 1))}
      ${row('Gravity', 'How heavy the letters are.', numIn('gravity', cfg.gravity ?? 1, 0, 3, 0.05))}
      ${row('Sound', 'The teeth of the zip and the ticks of the letters.', `<input data-k="sound" type="checkbox" ${cfg.sound !== false ? 'checked' : ''}>`)}
    </div>`;
  root.querySelector('.tw-editor')?.insertAdjacentHTML('beforeend', momentsHtml(cfg, [
    { key: 'open', label: 'Zip open', help: 'When the slider reaches the top.' },
    { key: 'peel', label: 'Line off', help: 'Each time a whole line comes off.' },
    { key: 'bare', label: 'Both lines off', help: 'When both lines are off and only the hidden text is left.' }]));
  let timer = 0;
  const changed = (wait = 0) => { clearTimeout(timer); const go = () => api.onChange(cfg); if (wait) timer = setTimeout(go, wait); else go(); };
  bindMoments(root, cfg, () => changed());
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', e => {
    const k = el.dataset.k, v = el.type === 'checkbox' ? el.checked : el.value;
    if (/En$/.test(k) && !String(v).trim()) delete cfg[k];
    else if (isNum(el)) { if (v === '') delete cfg[k]; else cfg[k] = Number(v); }
    else cfg[k] = v;
    changed(e.type === 'input' ? 400 : 0);
  }));
  root.querySelectorAll('[data-zp]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.zp === 'restart') api.onRestart?.();
    if (b.dataset.zp === 'disable') api.onDisable?.();
  }));
}
