// Editor panel for the staircase (pieceConfig.stairs, js/stairs.js).
// Edits a plain config object in place and reports changes through api.onChange.
//
//   renderStairsEditor(root, cfg | null, { onEnable(), onDisable(), onChange(cfg), onRestart() })
//
// Every field applies live (the layer is remounted); the panel never adds anything the scene
// didn't ask for.
// the editor turns number inputs into text inputs (for drag-to-change), marked data-number-input
import { momentsHtml, bindMoments } from './moment-actions.js';
import { DEFAULT_STAIRS_PAINTINGS, STAIRS_THINGS } from './stairs.js';
const isNum = el => el.type === 'number' || el.dataset?.numberInput === 'true';
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const row = (label, help, input, cls = 'editor-row inline') => `<div class="${cls}"><label data-help="${esc(help)}">${label}</label>${input}</div>`;
const numIn = (k, v, min, max, step) => `<input data-k="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(v)}">`;

export function defaultStairsConfig() {
  return { paintings: structuredClone(DEFAULT_STAIRS_PAINTINGS) };
}

export function renderStairsEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-sc="enable" data-help="A staircase with pictures on its wall, each made of lines of poetry. Peel a line off and something comes tumbling down the stairs.">Add staircase</button></div>`;
    root.querySelector('[data-sc=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  const pics = Array.isArray(cfg.paintings) ? cfg.paintings : DEFAULT_STAIRS_PAINTINGS;
  const things = Array.isArray(cfg.things) ? cfg.things.join(', ') : String(cfg.things ?? STAIRS_THINGS.join(', '));
  const picHtml = pics.map((p, i) => `
      <div class="editor-row">
        <label data-help="A picture on the wall: each row of its text hangs as one line under the nail.">Picture ${i + 1}</label>
        <div class="lineart-draw-tools tw-tools"><button type="button" data-sc="removePic" data-p="${i}" class="danger-icon-button" data-help="Take this picture (and its nail) off the wall">×</button></div>
      </div>
      ${row('Text', 'The lines of this picture, one per row: each row hangs side by side under the nail and peels off on its own.', `<textarea data-p="${i}" data-pk="text" rows="${Math.max(2, String(p.text ?? '').split('\n').length)}">${esc(p.text)}</textarea>`, 'editor-row')}
      ${row('Text EN', 'The lines of this picture in English, one per row (empty: the same text).', `<textarea data-p="${i}" data-pk="textEn" rows="${Math.max(2, String(p.textEn ?? '').split('\n').length)}">${esc(p.textEn)}</textarea>`, 'editor-row')}
      ${row('Nail at', 'Where its nail is on the wall: across and down, in the sketch\'s own px (the drawing is 1150 wide, 1147 tall). The lines hang under it.', `<input data-p="${i}" data-pk="x" type="number" min="-200" max="1350" step="1" value="${esc(p.x ?? 575)}"><input data-p="${i}" data-pk="y" type="number" min="-200" max="1350" step="1" value="${esc(p.y ?? 570)}">`)}`).join('');
  root.innerHTML = `
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Hang the pictures back on the wall and clear the baggage away">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-sc="restart" data-help="Hang the pictures back on the wall and clear the baggage away">Restart</button>
          <button type="button" data-sc="disable" class="danger-icon-button" data-help="Remove the staircase from this scene">×</button>
        </div>
      </div>
      ${picHtml}
      <div class="editor-actions"><button type="button" data-sc="addPic" data-help="Hang one more picture on the wall, with its own nail">Add picture</button></div>
      ${row('Baggage', `What comes down the stairs, in this order, round and round: ${STAIRS_THINGS.join(', ')}.`, `<input data-k="things" type="text" value="${esc(things)}">`, 'editor-row')}
      ${row('Baggage size', 'How big the baggage is (1 = as it fits the sketch\'s steps).', numIn('thingSize', cfg.thingSize ?? 1, 0.3, 3, 0.05))}
      ${row('Baggage weight', 'How heavy the baggage is (1 = a suitcase weighs 30 and the trunk 55; a letter 0.25).', numIn('thingWeight', cfg.thingWeight ?? 1, 0.1, 10, 0.1))}
      ${row('Grip', 'How much the baggage grips the steps, the floor and each other (0 = ice; more and it gets stuck on the stairs).', numIn('friction', cfg.friction ?? 0.3, 0, 1.5, 0.05))}
      ${row('Air', 'How much of its speed the baggage keeps each tick (1 = nothing slows it; lower and it floats down and stops on the steps).', numIn('thingDrag', cfg.thingDrag ?? 0.998, 0.9, 1, 0.001))}
      ${row('Push', 'How fast the baggage comes in sideways (px a tick when the drawing is 900 px tall).', numIn('push', cfg.push ?? 1.6, 0, 8, 0.1))}
      ${row('Falls after', 'Seconds between a line coming off the wall and the baggage coming in.', numIn('dropDelay', cfg.dropDelay ?? 0.35, 0, 10, 0.05))}
      ${row('Peel at', 'How far (letters) past the loose part you pull before the next letter comes off the wall.', numIn('peelAt', cfg.peelAt ?? 0.5, 0.05, 8, 0.05))}
      ${row('Peel speed', 'The most letters that come off the wall in a second, however hard you pull.', numIn('peelSpeed', cfg.peelSpeed ?? 30, 1, 120, 1))}
      ${row('Hand', 'How much the hand can lift (a suitcase weighs 30, the trunk 55): heavier than this it only drags.', numIn('hand', cfg.hand ?? 90, 5, 1000, 5))}
      ${row('Font size', 'Letter size, px when the drawing is 900 px tall.', numIn('fontSize', cfg.fontSize ?? 12, 6, 48, 1))}
      ${row('Line width', 'Thickness of the staircase and the baggage, px when the drawing is 900 px tall.', numIn('lineWidth', cfg.lineWidth ?? 2.2, 0.5, 12, 0.1))}
      ${row('Wave', 'How uneven the ink lines are (0 = smooth).', numIn('wave', cfg.wave ?? 2.5, 0, 14, 0.5))}
      ${row('Nail size', 'How wide the nails are (× the line width; 0 = no nails).', numIn('nailSize', cfg.nailSize ?? 2.6, 0, 12, 0.1))}
      ${row('Parallax', 'The page sways a little against the cursor (px; 0 = still).', numIn('parallax', cfg.parallax ?? 10, 0, 60, 1))}
      ${row('Gravity', 'How heavy everything is.', numIn('gravity', cfg.gravity ?? 1, 0, 3, 0.05))}
      ${row('Sound', 'The ticks of a line peeling and the knocks of the baggage on the steps.', `<input data-k="sound" type="checkbox" ${cfg.sound !== false ? 'checked' : ''}>`)}
    </div>`;
  root.querySelector('.tw-editor')?.insertAdjacentHTML('beforeend', momentsHtml(cfg, [
    { key: 'peel', label: 'Line peeled', help: 'Each time a whole line comes off the wall.' },
    { key: 'thing', label: 'Baggage falls', help: 'Each time a piece of baggage comes in at the top of the stairs.' },
    { key: 'bare', label: 'Wall bare', help: 'When the last line comes off the wall.' }]));
  let timer = 0;
  const changed = (wait = 0) => { clearTimeout(timer); const go = () => api.onChange(cfg); if (wait) timer = setTimeout(go, wait); else go(); };
  const own = () => { if (!Array.isArray(cfg.paintings)) cfg.paintings = structuredClone(DEFAULT_STAIRS_PAINTINGS); return cfg.paintings; };
  bindMoments(root, cfg, () => changed());
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', e => {
    const k = el.dataset.k, v = el.type === 'checkbox' ? el.checked : el.value;
    if (k === 'things') { const list = String(v).split(/[\s,]+/).map(s => s.trim().toLowerCase()).filter(s => STAIRS_THINGS.includes(s)); if (list.length) cfg.things = list; else delete cfg.things; }
    else if (isNum(el)) { if (v === '') delete cfg[k]; else cfg[k] = Number(v); }
    else cfg[k] = v;
    changed(e.type === 'input' ? 400 : 0);
  }));
  root.querySelectorAll('[data-pk]').forEach(el => el.addEventListener('input', () => {
    const p = own()[Number(el.dataset.p)], k = el.dataset.pk; if (!p) return;
    if (k === 'textEn' && !String(el.value).trim()) delete p.textEn;
    else if (isNum(el)) { if (el.value !== '' && Number.isFinite(Number(el.value))) p[k] = Number(el.value); }
    else p[k] = el.value;
    changed(400);
  }));
  root.querySelectorAll('[data-sc]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.sc;
    if (a === 'restart') api.onRestart?.();
    if (a === 'disable') api.onDisable?.();
    if (a === 'addPic') { own().push({ x: 760, y: 800, text: 'línea uno\nlínea dos', textEn: 'line one\nline two' }); api.onChange(cfg); renderStairsEditor(root, cfg, api); }
    if (a === 'removePic') { own().splice(Number(b.dataset.p), 1); api.onChange(cfg); renderStairsEditor(root, cfg, api); }
  }));
}
