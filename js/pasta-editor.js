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
const MAT_FIELD_LABEL = { grab: 'Grab', hand: 'Hand', mass: 'Mass', weight: 'Weight', stiffness: 'Stiffness', cooked: 'Cooked', bend: 'Bend', tear: 'Tear', toughness: 'Toughness', friction: 'Friction', buoyancy: 'Buoyancy', flow: 'Flow', slosh: 'Slosh', viscosity: 'Viscosity', drag: 'Drag', evaporate: 'Evaporate', clump: 'Clump', snap: 'Snap' };

// The panel's number rows, by group: [key, label, help, default, min, max, step]. Keys never change
// (they will move into the pot / faucet / knob prefabs as they are).
const GROUPS = [
  ['heat', 'Water & heat', 'How the faucet fills the pot and how the knob heats it.', true, [
    ['flow', 'Water flow', 'How fast the water runs from the faucet (×).', 1, 0.2, 4, 0.1],
    ['fillLetters', 'Letters to fill', 'How many letters of water fill the pot (more letters: it fills slower).', 360, 10, 2000, 10],
    ['fullAt', 'Full at', 'How full the letters to fill make the pot (× its depth); more water spills over the rim.', 0.74, 0.1, 0.95, 0.01],
    ['drips', 'Drips', 'How many drops the faucet lets go after you close it.', 4, 0, 20, 1],
    ['heatTime', 'Heat time', 'Seconds for a full pot to warm up (or cool down) to where the knob is; less water is quicker, and cold water from the tap cools it.', 11, 0.2, 60, 0.5],
    ['boilAt', 'Boils at', 'Knob position (0 off … 1 full) where the water boils.', 0.5, 0.05, 1, 0.05],
    ['cookTime', 'Cook time', 'Seconds in boiling water for a strand to cook.', 12, 1, 120, 1],
    ['knobClicks', 'Knob clicks', 'How many clicks the knob makes over its whole turn (0 = it turns silently).', 12, 0, 48, 1]
  ]],
  ['boil', 'Bubbles & steam', 'How hard the water boils: its bubbles, its waves and its steam.', false, [
    ['boilOver', 'Boil strength', 'How much harder the water boils at full heat than just past the boiling point.', 0.5, 0.05, 2, 0.05],
    ['bubbleRate', 'Bubbles a second', 'How many bubbles form a second at a full boil (as many as fit).', 72, 0, 300, 1],
    ['bubbleRoom', 'Bubbles that fit', 'How many bubbles fit at a full boil, per letter of the pot\'s width.', 2.4, 0.1, 8, 0.1],
    ['bubbleGrow', 'Bubble grows', 'Seconds a bubble takes to spread out of its point.', 1.4, 0.1, 5, 0.05],
    ['bubblePop', 'Bubble pops', 'Seconds a bubble takes to fold back into its point when it reaches the surface.', 0.07, 0.01, 1, 0.01],
    ['bubbleRise', 'Bubble speed', 'How fast the bubbles rise (×).', 1, 0.1, 5, 0.05],
    ['waves', 'Waves', 'How high the surface rolls, and how much it churns when it boils (×).', 1, 0, 4, 0.05],
    ['waveSpeed', 'Wave speed', 'How quickly the surface rolls (×).', 1, 0, 4, 0.05],
    ['steam', 'Steam', 'Letters of steam a second at a full boil (hot water lets off a few wisps too).', 30, 0, 150, 1],
    ['steamLife', 'Steam lasts', 'Seconds a letter of steam lasts as it rises and fades.', 3, 0.5, 10, 0.1]
  ]],
  ['stream', 'Stream & spill', 'How the water leaves the faucet and runs over the rim.', false, [
    ['streamSpeed', 'Stream speed', 'How fast the water falls with the tap fully open, where it runs as one column of text (× the tap\'s pour).', 2, 0.3, 6, 0.1],
    ['spillSpeed', 'Spill speed', 'How fast water from a full pot runs over the rim before it falls (×).', 1, 0.2, 5, 0.05]
  ]],
  ['world', 'World', 'Things that apply to the whole kitchen.', false, [
    ['gravity', 'Gravity', 'How heavy everything is.', 1, 0, 3, 0.05],
    ['hand', 'Hand strength', 'How much one hand can hold up; each material multiplies it with its own Hand.', 60, 5, 500, 1],
    ['fontSize', 'Font size', 'Letter size, px when the drawing is 900px tall (it scales with the screen).', 13, 6, 40, 1],
    ['lineWidth', 'Line width', 'Thickness of the ink lines, px when the drawing is 900px tall.', 1.2, 0.3, 10, 0.1],
    ['parallax', 'Parallax', 'The scene sways a little with the cursor (px when the drawing is 900px tall; 0 = still).', 0, 0, 60, 1]
  ]]
];
const OPEN_KEY = 'tirita.pastaGroups';
const openGroups = () => { try { return JSON.parse(localStorage.getItem(OPEN_KEY) || '{}'); } catch { return {}; } };
const group = (id, title, help, open, body) => `<details class="editor-subgroup" data-pg="${id}" ${(openGroups()[id] ?? open) ? 'open' : ''}><summary data-help="${esc(help)}">${title}</summary>${body}</details>`;

export function renderPastaEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-pa="enable" data-help="A kitchen in text: fill the pot, turn up the heat, rip the packet, cook the spaghetti, plate them.">Add spaghetti</button></div>`;
    root.querySelector('[data-pa=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  const mats = cfg.materials || {};
  // one row per material (its name first), one small field per property it has
  const matRows = Object.entries(PASTA_MATERIALS).map(([name, d]) => {
    const m = mats[name] || {};
    const cells = Object.keys(d).map(f => { const [lo, hi, st, help] = PASTA_MATERIAL_FIELDS[f];
      return `<label class="pa-mat-cell" data-help="${esc(help)}">${MAT_FIELD_LABEL[f] || f}${numIn(`m.${name}.${f}`, m[f] ?? d[f], lo, hi, st)}</label>`; }).join('');
    return `<div class="editor-row"><label class="pa-mat-name" data-help="${esc('How the ' + MAT_LABEL[name].toLowerCase() + ' behaves.')}">${MAT_LABEL[name]}</label><div class="pa-mat-row">${cells}</div></div>`;
  }).join('');
  const numRows = rows => rows.map(([key, label, help, def, lo, hi, st]) => row(label, help, numIn(key, cfg[key] ?? def, lo, hi, st))).join('');
  root.innerHTML = `
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Put everything back: empty pot, closed packet, knob off">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-pa="restart" data-help="Put everything back: empty pot, closed packet, knob off">Restart</button>
          <button type="button" data-pa="disable" class="danger-icon-button" data-help="Remove the spaghetti kitchen from this scene">×</button>
        </div>
      </div>
      ${group('texts', 'Texts', 'Every text in the kitchen, in Spanish and in English.', true, TEXTS.map(([k, label, help, rows]) => `
        ${row(label, help, `<textarea data-k="${k}" data-list="${rows > 1 ? 1 : ''}" rows="${rows}">${esc(asLines(cfg[k]))}</textarea>`, 'editor-row')}
        ${row(label + ' EN', 'In English (empty: the same text).', `<textarea data-k="${k}En" data-list="${rows > 1 ? 1 : ''}" rows="${rows}">${esc(asLines(cfg[k + 'En']))}</textarea>`, 'editor-row')}`).join(''))}
      ${GROUPS.map(([id, title, help, open, rows]) => group(id, title, help, open, numRows(rows) + (id === 'world' ? row('Sound', 'Water, bubbles, knob clicks, the tear.', `<input data-k="sound" type="checkbox" ${cfg.sound !== false ? 'checked' : ''}>`) : ''))).join('')}
      ${group('materials', 'Materials', 'How each thing in the kitchen behaves when you handle it.', false, matRows)}
    </div>`;
  root.querySelectorAll('details[data-pg]').forEach(d => d.addEventListener('toggle', () => { const o = openGroups(); o[d.dataset.pg] = d.open; try { localStorage.setItem(OPEN_KEY, JSON.stringify(o)); } catch {} }));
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
