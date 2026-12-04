// Editor panel for the spaghetti kitchen (pieceConfig.pasta, js/pasta.js).
// Edits a plain config object in place and reports changes through api.onChange.
//
//   renderPastaEditor(root, cfg | null, { onEnable(), onDisable(), onChange(cfg), onRestart() })
//
// Every field applies live (the layer is remounted). Lists (knob steps, spaghetti) are one per line.
import { PASTA_TEXT, PASTA_MATERIALS, PASTA_MATERIAL_FIELDS } from './pasta.js';

const isNum = el => el.type === 'number' || el.dataset?.numberInput === 'true';
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const row = (label, help, input, cls = 'editor-row inline') => `<div class="${cls}"><label data-help="${esc(help)}">${label}</label>${input}</div>`;
const numIn = (k, v, min, max, step, extra = '') => `<input data-k="${k}" ${extra} type="number" min="${min}" max="${max}" step="${step}" value="${esc(v)}">`;
const asLines = v => (Array.isArray(v) ? v.join('\n') : String(v ?? ''));

export function defaultPastaConfig() {
  const es = PASTA_TEXT.es, en = PASTA_TEXT.en, o = {};
  for (const key of Object.keys(es)) { o[key] = structuredClone(es[key]); o[key + 'En'] = structuredClone(en[key]); }
  return o;
}

const TEXTS = [
  ['waterText', 'Water', 'The stream from the faucet: these letters, over and over.', 1],
  ['surfaceText', 'Surface', 'The water\'s surface: a line of text across the pot (as much as fits).', 1],
  ['bubbleText', 'Bubbles', 'Words for the boiling bubbles, one word per bubble.', 1],
  ['knobTexts', 'Knob', 'The knob\'s ring, one line per position from off to full heat; it changes letter by letter as it turns.', 4],
  ['stripText', 'Easy rip', 'The tear strip across the packet (a column of text, about 16 letters).', 1],
  ['raw', 'Spaghetti', 'One line per strand, as they come out of the packet (up to ~32 letters).', 6],
  ['cooked', 'Cooked', 'The same strands once cooked, line for line (same length as the raw line reads best).', 6]
];
const MAT_LABEL = { spaghetti: 'Spaghetti', packet: 'Packet', strip: 'Easy rip', water: 'Water', pot: 'Pot', plate: 'Plate', faucet: 'Faucet', knob: 'Knob' };

export function renderPastaEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-pa="enable" data-help="A kitchen in text: fill the pot, turn up the heat, rip the packet, cook the spaghetti, plate them.">Add spaghetti</button></div>`;
    root.querySelector('[data-pa=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  const mats = cfg.materials || {};
  // one row per material, one small field per property it has (PASTA_MATERIALS / PASTA_MATERIAL_FIELDS)
  const matRows = Object.entries(PASTA_MATERIALS).map(([name, d]) => {
    const m = mats[name] || {};
    const cells = Object.keys(d).map(f => { const [lo, hi, st, help] = PASTA_MATERIAL_FIELDS[f];
      return `<label class="pa-mat-cell" data-help="${esc(MAT_LABEL[name] + ': ' + help)}">${f}${numIn(`m.${name}.${f}`, m[f] ?? d[f], lo, hi, st)}</label>`; }).join('');
    return `<div class="editor-row"><label data-help="${esc('How the ' + MAT_LABEL[name].toLowerCase() + ' behaves.')}">${MAT_LABEL[name]}</label><div class="pa-mat-row">${cells}</div></div>`;
  }).join('');
  root.innerHTML = `
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Put everything back: empty pot, closed packet, knob off">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-pa="restart" data-help="Put everything back: empty pot, closed packet, knob off">Restart</button>
          <button type="button" data-pa="disable" class="danger-icon-button" data-help="Remove the spaghetti kitchen from this scene">×</button>
        </div>
      </div>
      ${TEXTS.map(([k, label, help, rows]) => `
        ${row(label, help, `<textarea data-k="${k}" data-list="${rows > 1 ? 1 : ''}" rows="${rows}">${esc(asLines(cfg[k]))}</textarea>`, 'editor-row')}
        ${row(label + ' EN', 'In English (empty: the same text).', `<textarea data-k="${k}En" data-list="${rows > 1 ? 1 : ''}" rows="${rows}">${esc(asLines(cfg[k + 'En']))}</textarea>`, 'editor-row')}`).join('')}
      ${row('Font size', 'Letter size, px when the drawing is 900px tall (it scales with the screen).', numIn('fontSize', cfg.fontSize ?? 13, 6, 40, 1))}
      ${row('Line width', 'Thickness of the ink lines, px when the drawing is 900px tall.', numIn('lineWidth', cfg.lineWidth ?? 1.2, 0.3, 10, 0.1))}
      ${row('Water flow', 'How fast the water runs from the faucet (×).', numIn('flow', cfg.flow ?? 1, 0.2, 4, 0.1))}
      ${row('Letters to fill', 'How many letters of water fill the pot (more letters: it fills slower).', numIn('fillLetters', cfg.fillLetters ?? 360, 10, 2000, 10))}
      ${row('Full at', 'How full the letters to fill make the pot (× its depth); more water spills over the rim.', numIn('fullAt', cfg.fullAt ?? 0.74, 0.1, 0.95, 0.01))}
      ${row('Drips', 'How many drops the faucet lets go after you close it.', numIn('drips', cfg.drips ?? 4, 0, 20, 1))}
      ${row('Heat time', 'Seconds for a full pot to warm up (or cool down) to where the knob is; less water is quicker, and cold water from the tap cools it.', numIn('heatTime', cfg.heatTime ?? 11, 0.2, 60, 0.5))}
      ${row('Boils at', 'Knob position (0 off … 1 full) where the water boils.', numIn('boilAt', cfg.boilAt ?? 0.5, 0.05, 1, 0.05))}
      ${row('Cook time', 'Seconds in boiling water for a strand to cook.', numIn('cookTime', cfg.cookTime ?? 12, 1, 120, 1))}
      ${row('Gravity', 'How heavy everything is.', numIn('gravity', cfg.gravity ?? 1, 0, 3, 0.05))}
      ${row('Parallax', 'The scene sways a little with the cursor (px when the drawing is 900px tall; 0 = still).', numIn('parallax', cfg.parallax ?? 0, 0, 60, 1))}
      ${row('Sound', 'Water, bubbles, knob clicks, the tear.', `<input data-k="sound" type="checkbox" ${cfg.sound !== false ? 'checked' : ''}>`)}
      ${matRows}
    </div>`;
  let timer = 0;
  const changed = (wait = 0) => { clearTimeout(timer); const go = () => api.onChange(cfg); if (wait) timer = setTimeout(go, wait); else go(); };
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', e => {
    const k = el.dataset.k, v = el.type === 'checkbox' ? el.checked : el.value;
    if (k.startsWith('m.')) {
      const [, name, f] = k.split('.');
      cfg.materials = cfg.materials || {}; cfg.materials[name] = cfg.materials[name] || {};
      if (v === '') delete cfg.materials[name][f]; else cfg.materials[name][f] = Number(v);
    } else if (k.endsWith('En') && !String(v).trim()) delete cfg[k];
    else if (el.dataset.list) cfg[k] = String(v).split('\n').filter(s => s.trim());
    else if (isNum(el)) { if (v === '') delete cfg[k]; else cfg[k] = Number(v); }
    else cfg[k] = v;
    changed(e.type === 'input' ? 400 : 0);
  }));
  root.querySelectorAll('[data-pa]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.pa === 'restart') api.onRestart?.();
    if (b.dataset.pa === 'disable') api.onDisable?.();
  }));
}
