// "When …" rows for the canvas games' editor panels: each moment of a game (a hair plucked, the line
// ripped, the cord pulled…) can run an action, the same actions text scenes have plus the game
// sounds and finales (js/sound-fx.js, js/finale-fx.js). Stored as cfg.on[moment] = [action, …];
// the panel edits the first action of each moment and keeps any others.
//
//   html = momentsHtml(cfg, [{ key: 'rip', label: 'Line ripped', help: '…' }, …])
//   bindMoments(root, cfg, () => changed())
import { SOUND_FX } from './sound-fx.js';

export const MOMENT_ACTIONS = [
  { type: 'none', label: 'nothing' },
  { type: 'sound', label: 'play a sound', field: 'name', list: SOUND_FX, ph: 'twang, snap, ring… or sounds/file.mp3' },
  { type: 'lightsOut', label: 'lights out (page goes black)' },
  { type: 'lightsOn', label: 'lights back on' },
  { type: 'staticSnow', label: 'static snow', field: 'seconds', number: true, ph: 'seconds (1)' },
  { type: 'shake', label: 'shake the page', field: 'strength', number: true, ph: 'strength (1)' },
  { type: 'nextScene', label: 'go to the next scene', field: 'scene', ph: 'scene key (empty: next in its group)' },
  { type: 'revealBlock', label: 'reveal a paragraph', field: 'blockId', ph: 'paragraph id' },
  { type: 'hideBlock', label: 'hide a paragraph', field: 'blockId', ph: 'paragraph id' },
  { type: 'bgColor', label: 'page colour', field: 'color', ph: '#000000' },
  { type: 'particles', label: 'particles', field: 'preset', ph: 'spark' },
  { type: 'setFlag', label: 'set a flag', field: 'name', ph: 'flag name' }
];
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const first = (cfg, key) => { const v = cfg.on?.[key]; return Array.isArray(v) ? v[0] : v?.type ? v : null; };

export function momentsHtml(cfg, moments) {
  const rows = moments.map(m => {
    const a = first(cfg, m.key), type = a?.type || 'none', def = MOMENT_ACTIONS.find(d => d.type === type) || MOMENT_ACTIONS[0];
    const value = def.field ? (a?.[def.field] ?? '') : '';
    return `<div class="editor-row inline moment-row" data-moment="${esc(m.key)}">
      <label data-help="${esc(m.help || '')}">${esc(m.label)}</label>
      <div class="moment-pick">
        <select data-mk="type">${MOMENT_ACTIONS.map(d => `<option value="${d.type}" ${d.type === type ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}</select>
        <input data-mk="value" type="text" value="${esc(value)}" placeholder="${esc(def.ph || '')}" list="momentSoundList" style="display:${def.field ? 'block' : 'none'}">
      </div>
    </div>`;
  }).join('');
  return `<div class="moment-actions"><div class="editor-row"><label data-help="What happens at each moment of this scene: the same actions as paragraph events, plus the game sounds and finales.">When…</label></div>${rows}
    <datalist id="momentSoundList">${SOUND_FX.map(n => `<option value="${n}"></option>`).join('')}</datalist></div>`;
}

export function bindMoments(root, cfg, onChange) {
  root.querySelectorAll('.moment-row').forEach(row => {
    const key = row.dataset.moment, sel = row.querySelector('[data-mk=type]'), inp = row.querySelector('[data-mk=value]');
    const save = () => {
      const def = MOMENT_ACTIONS.find(d => d.type === sel.value) || MOMENT_ACTIONS[0];
      inp.style.display = def.field ? 'block' : 'none'; inp.placeholder = def.ph || '';
      const rest = [].concat(cfg.on?.[key] || []).slice(1);
      if (def.type === 'none') { if (rest.length) cfg.on[key] = rest; else if (cfg.on) delete cfg.on[key]; }
      else {
        const a = { type: def.type };
        if (def.field && inp.value.trim() !== '') a[def.field] = def.number ? Number(inp.value) || 0 : inp.value.trim();
        cfg.on = { ...(cfg.on || {}), [key]: [a, ...rest] };
      }
      if (cfg.on && !Object.keys(cfg.on).length) delete cfg.on;
      onChange();
    };
    sel.addEventListener('change', save);
    inp.addEventListener('change', save);
  });
}
