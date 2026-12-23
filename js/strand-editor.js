// Editor panel for One strand (pieceConfig.strand, js/strand.js).
// Edits a plain config object in place and reports changes through api.onChange.
//
//   renderStrandEditor(root, cfg | null, { ui: { tool }, onEnable(), onDisable(), onChange(cfg), onRestart(), onTool(tool), onResetShape() })
// the editor turns number inputs into text inputs (for drag-to-change), marked data-number-input
import { momentsHtml, bindMoments } from './moment-actions.js';
const isNum = el => el.type === 'number' || el.dataset?.numberInput === 'true';
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const row = (label, help, input, cls = 'editor-row inline') => `<div class="${cls}"><label data-help="${esc(help)}">${label}</label>${input}</div>`;
const numIn = (k, v, min, max, step) => `<input data-k="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(v)}">`;

export function defaultStrandConfig() {
  return { text: 'compartimos el mismo hilo hasta el final', textEn: 'we shared the same thread until the end', cordText: 'y luego lo oscuro', cordTextEn: 'and then the dark', darkText: 'las luces estaban apagadas, y aun así daría un bocado si pudiera', darkTextEn: "lights were off, yet i'd still grab a bite if i could" };
}

export function renderStrandEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-st="enable" data-help="Two faces sharing one strand of spaghetti that is a line of poetry. Pluck it like a guitar string to bring them closer; then a cord falls, and pulling it turns the lights out.">Add one strand</button></div>`;
    root.querySelector('[data-st=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  root.innerHTML = `
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Back to the start: faces apart, no cord, lights on">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-st="restart" data-help="Back to the start: faces apart, no cord, lights on">Restart</button>
          <button type="button" data-st="disable" class="danger-icon-button" data-help="Remove One strand from this scene">×</button>
        </div>
      </div>
      <div class="editor-row">
        <label data-help="Shape: drag the points of the faces, the mouths and the ears on the page to redraw them.">Drawing</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-st="shape" class="${api.ui?.tool === 'shape' ? 'active' : ''}" aria-pressed="${api.ui?.tool === 'shape'}" data-help="Drag the points of the faces, the mouths and the ears on the page. Moving a mouth starts the strand again.">Shape</button>
          <button type="button" data-st="resetShape" ${cfg.shape ? '' : 'disabled'} data-help="Back to the faces of the original sketch">Reset shape</button>
        </div>
      </div>
      ${row('Strand', 'The strand between their mouths: a line of poetry. If it is shorter than the gap, the faces start closer.', `<textarea data-k="text" rows="2">${esc(cfg.text)}</textarea>`, 'editor-row')}
      ${row('Strand EN', 'The strand in English (empty: the same text).', `<textarea data-k="textEn" rows="2">${esc(cfg.textEn)}</textarea>`, 'editor-row')}
      ${row('Cord', 'The pull-cord that falls from the sky once the faces are close; its knob hangs at the end.', `<textarea data-k="cordText" rows="2">${esc(cfg.cordText)}</textarea>`, 'editor-row')}
      ${row('Cord EN', 'The cord in English (empty: the same text).', `<textarea data-k="cordTextEn" rows="2">${esc(cfg.cordTextEn)}</textarea>`, 'editor-row')}
      ${row('In the dark', 'A sentence in white, left on the black page when the lights go out. It peels off. Empty: just black.', `<textarea data-k="darkText" rows="2">${esc(cfg.darkText)}</textarea>`, 'editor-row')}
      ${row('In the dark EN', 'The sentence in the dark in English (empty: the same text).', `<textarea data-k="darkTextEn" rows="2">${esc(cfg.darkTextEn)}</textarea>`, 'editor-row')}
      ${row('Plucks', 'How many plucks bring the faces close.', numIn('plucks', cfg.plucks ?? 6, 1, 40, 1))}
      ${row('Pluck at', 'How far (letters) to pull the strand aside before letting go counts as a pluck.', numIn('pluckAt', cfg.pluckAt ?? 1, 0.2, 8, 0.1))}
      ${row('Close at', 'Mouth to mouth when they are close, px when the drawing is 900 px tall (96 ≈ an inch).', numIn('closeGap', cfg.closeGap ?? 96, 20, 600, 1))}
      ${row('Pull at', 'How hard (letters of stretch) to pull the cord to turn the lights out.', numIn('pullAt', cfg.pullAt ?? 1.4, 0.3, 10, 0.1))}
      ${row('Start sag', 'How low the middle of the strand hangs at the start, px when the drawing is 900 px tall. They eat the rest.', numIn('startSag', cfg.startSag ?? 20, 0, 400, 1))}
      ${row('End sag', 'How low the middle of the strand hangs when they are close, px when the drawing is 900 px tall (0 = straight).', numIn('endSag', cfg.endSag ?? 2, 0, 400, 1))}
      ${row('Gape', 'How far the line parts (× the letter size), like the crack opening or lips swallowing. 0 = never.', numIn('gape', cfg.gape ?? 0.9, 0, 3, 0.05))}
      ${row('Gape width', 'How far along the lips the opening reaches (px when the drawing is 900 px tall).', numIn('gapeWidth', cfg.gapeWidth ?? 44, 1, 200, 1))}
      ${row('Tremble', 'How strongly it trembles when hit (0 = never).', numIn('tremble', cfg.tremble ?? 0, 0, 6, 0.1))}
      ${row('Tremble speed', 'Shivers per second.', numIn('trembleSpeed', cfg.trembleSpeed ?? 3, 0.2, 20, 0.1))}
      ${row('Tremble time', 'Seconds until a tremble calms down.', numIn('trembleTime', cfg.trembleTime ?? 1.2, 0.1, 20, 0.1))}
      ${row('Font size', 'Letter size, px when the drawing is 900 px tall.', numIn('fontSize', cfg.fontSize ?? 13, 8, 48, 1))}
      ${row('Line width', 'Thickness of the lines of the faces, px when the drawing is 900 px tall.', numIn('lineWidth', cfg.lineWidth ?? 2.2, 0.5, 12, 0.1))}
      ${row('Wave', 'How uneven the ink lines are (0 = smooth).', numIn('wave', cfg.wave ?? 2.5, 0, 14, 0.5))}
      ${row('Parallax', 'The page sways a little against the cursor (px; 0 = still).', numIn('parallax', cfg.parallax ?? 10, 0, 60, 1))}
      ${row('Head tilt', 'How far each face tilts towards the cursor, or the finger (degrees; 0 = still).', numIn('tilt', cfg.tilt ?? 6, 0, 20, 0.5))}
      ${row('Dance', 'The two faces drift against each other with the cursor\'s height: up, the left one sinks and the right one rises (px when the drawing is 900 px tall; 0 = still). Mouse only.', numIn('dance', cfg.dance ?? 0, 0, 60, 1))}
      ${row('Gravity', 'How heavy the letters are.', numIn('gravity', cfg.gravity ?? 1, 0, 3, 0.05))}
      ${row('Bold', 'Bold letters.', `<input data-k="bold" type="checkbox" ${cfg.bold !== false ? 'checked' : ''}>`)}
      ${row('Sound', 'The twang and the light switch.', `<input data-k="sound" type="checkbox" ${cfg.sound !== false ? 'checked' : ''}>`)}
    </div>`;
  root.querySelector('.tw-editor')?.insertAdjacentHTML('beforeend', momentsHtml(cfg, [{ key: 'pluck', label: 'Strand plucked', help: 'Each time the strand is plucked.' }, { key: 'close', label: 'They are close', help: 'When the faces are close and the cord falls.' }, { key: 'cordPull', label: 'Cord pulled', help: 'When the cord is pulled. With nothing set, the page goes black.' }]));
  let timer = 0;
  const changed = (wait = 0) => { clearTimeout(timer); const go = () => api.onChange(cfg); if (wait) timer = setTimeout(go, wait); else go(); };
  bindMoments(root, cfg, () => changed());
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', e => {
    const k = el.dataset.k, v = el.type === 'checkbox' ? el.checked : el.value;
    if ((k === 'textEn' || k === 'cordTextEn' || k === 'darkTextEn') && !String(v).trim()) delete cfg[k];
    else if (isNum(el)) { if (v === '') delete cfg[k]; else cfg[k] = Number(v); }
    else cfg[k] = v;
    changed(e.type === 'input' ? 400 : 0);
  }));
  root.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.st === 'restart') api.onRestart?.();
    if (b.dataset.st === 'disable') api.onDisable?.();
    if (b.dataset.st === 'shape') api.onTool?.(api.ui?.tool === 'shape' ? 'off' : 'shape');
    if (b.dataset.st === 'resetShape') api.onResetShape?.();
  }));
}
