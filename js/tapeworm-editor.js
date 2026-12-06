// Editor panel for the tapeworm (pieceConfig.tapeworm, js/tapeworm.js).
// Edits a plain config object in place and reports changes through api.onChange.
//
//   renderTapewormEditor(root, cfg | null, {
//     ui,                       // { tool, hairIdx } — persists across renders
//     lang,                     // 'es' | 'en': which text the status lines check
//     blockIds,
//     onEnable(), onDisable(), onChange(cfg, { remount }), onTool(tool), onRestart(), onStage(k)
// Several tapeworms can follow one another: the first is cfg itself (text, textEn, hairs), the
// next ones are cfg.then[] ({ text, textEn, hairs }). ui.stage picks which one the text and hairs
// fields edit (and which one the page shows while editing).
//   })
import { momentsHtml, bindMoments } from './moment-actions.js';
import { DEFAULT_TAPEWORM_CURVE } from './tapeworm.js';
// the editor turns number inputs into text inputs (for drag-to-change), marked data-number-input
const isNum = el => el.type === 'number' || el.dataset?.numberInput === 'true';

const ACTIONS = ['none', 'revealBlock', 'hideBlock', 'skipBlock', 'setFlag', 'sound', 'particles', 'bgColor'];
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function defaultTapewormConfig() {
  return {
    text: '', fontSize: 18, hairScale: 0.92, gravity: 1, sound: true,
    curve: DEFAULT_TAPEWORM_CURVE.map(p => p.slice()),
    hairs: [
      { text: 'ups', textEn: 'oops', at: 0.12, side: 'below' }, { text: 'lento', textEn: 'slow', at: 0.3, side: 'below' },
      { text: 'chao', textEn: 'bye', at: 0.7, side: 'below' }, { text: 'olé', textEn: 'yay', at: 0.88, side: 'below' }
    ]
  };
}
function actionOf(v) {
  const a = Array.isArray(v) ? v[0] : v;
  if (!a) return { action: 'none', target: '' };
  const action = a.type || 'none';
  return { action: ACTIONS.includes(action) ? action : 'none', target: a.blockId || a.name || a.preset || a.color || '' };
}
function actionTo(action, target) {
  if (!action || action === 'none') return undefined;
  if (action === 'revealBlock' || action === 'hideBlock' || action === 'skipBlock') return { type: action, blockId: target };
  if (action === 'setFlag' || action === 'sound') return { type: action, name: target };
  if (action === 'particles') return { type: 'particles', preset: target || 'spark' };
  if (action === 'bgColor') return { type: 'bgColor', color: target };
  return undefined;
}
const row = (label, help, input, cls = 'editor-row inline') => `<div class="${cls}"><label data-help="${esc(help)}">${label}</label>${input}</div>`;
const numIn = (k, v, min, max, step, ph = '') => `<input data-k="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(v)}" placeholder="${esc(ph)}">`;

export function renderTapewormEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-tw="enable" data-help="A line with a strand of text hidden inside it, the tapeworm. Each hair you pluck joins the tapeworm and lets it out further; pluck them all and the whole piece comes down.">Add tapeworm</button></div>`;
    root.querySelector('[data-tw=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  const ui = api.ui, en = api.lang === 'en';
  cfg.hairs = Array.isArray(cfg.hairs) ? cfg.hairs : [];
  if (cfg.then !== undefined && !Array.isArray(cfg.then)) delete cfg.then;
  const nStages = 1 + (cfg.then?.length || 0);
  ui.stage = Math.max(0, Math.min(nStages - 1, ui.stage || 0));
  const so = ui.stage === 0 ? cfg : cfg.then[ui.stage - 1]; // the tapeworm whose text is being edited
  cfg.curve = Array.isArray(cfg.curve) && cfg.curve.length >= 2 ? cfg.curve : DEFAULT_TAPEWORM_CURVE.map(p => p.slice());
  const nHairs = cfg.hairs.filter(h => String((en && h.textEn) ? h.textEn : (h.text || '')).trim()).length;
  const complete = actionOf(cfg.onCollapse), dl = 'tapewormBlockIds';
  const tool = (k, label, help) => `<button type="button" data-tw-tool="${k}" class="${ui.tool === k ? 'active' : ''}" aria-pressed="${ui.tool === k}" data-help="${esc(help)}">${label}</button>`;

  root.innerHTML = `
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Canvas tools">Canvas tool</label>
        <div class="lineart-draw-tools tw-tools">
          ${tool('curve', 'Curve', 'Drag the line\'s points. Click the line to add a point; double-click a point to remove it.')}
          ${tool('hairs', 'Hairs', 'Slide hairs along the line. Click one to select it here.')}
          ${tool('anchor', 'Anchor', 'Click the line where the tapeworm should hang from.')}
          <button type="button" data-tw="restart" data-help="Put everything back as it was">Restart</button>
          <button type="button" data-tw="disable" class="danger-icon-button" data-help="Remove the tapeworm from this scene">×</button>
        </div>
      </div>
      <div class="editor-row">
        <label data-help="One tapeworm after another, sharing the hairs: the plucks are split evenly between them; when one is all out it falls and the next starts inside. Pick whose text to edit (the page shows it).">Tapeworm</label>
        <div class="lineart-draw-tools tw-stages">
          ${Array.from({ length: nStages }, (_, k) => `<button type="button" data-tw-stage="${k}" class="${k === ui.stage ? 'active' : ''}" aria-pressed="${k === ui.stage}" data-help="Edit this tapeworm's text (the page shows it)">${k + 1}</button>`).join('')}
          <button type="button" data-tw="stageAdd" data-help="Add a tapeworm that starts once this last one has fallen">+ Next</button>
          ${ui.stage > 0 ? `<button type="button" data-tw="stageDel" class="danger-icon-button" data-help="Remove this tapeworm">×</button>` : ''}
        </div>
      </div>
      ${row('Text', 'This tapeworm\'s own text, hidden inside at first and let out a share per plucked hair. Can be empty: then the tapeworm is only what you pluck.', `<textarea data-k="text" rows="2">${esc(so.text || '')}</textarea>`, 'editor-row')}
      ${row('Text EN', 'English version (shown when the page is in English). Empty = the main text.', `<textarea data-k="textEn" rows="2" placeholder="(same as main)">${esc(so.textEn || '')}</textarea>`, 'editor-row')}
      <div class="editor-grid-2">
        ${row('Collapse after', `How many hairs must be plucked before everything comes down (with several tapeworms, the plucks are split evenly between them). Empty = all of them (${nHairs} here).`, numIn('collapseAfter', cfg.collapseAfter ?? '', 1, 99, 1, 'all'))}
        ${row('All out with', 'How many hairs are still left when the tapeworm has slid all the way out (each pluck before that lets out an equal share).', numIn('outWithLeft', cfg.outWithLeft ?? 2, 0, 50, 1))}
        ${row('Font', 'Font of the tapeworm and its hairs: a family name, or a CSS stack like ui-monospace, Menlo, monospace. Empty = the page font.', `<input data-k="fontFamily" type="text" value="${esc(cfg.fontFamily || '')}" placeholder="page font">`)}
        ${row('Font size', 'Size of the tapeworm\'s letters (px, adapts to the screen).', numIn('fontSize', cfg.fontSize ?? 20, 8, 48, 1))}
        ${row('Hair size', 'Hair letters relative to the tapeworm\'s (×).', numIn('hairScale', cfg.hairScale ?? 0.85, 0.4, 1.5, 0.05))}
        ${row('Gravity', 'Gravity on the letters (× PeelType letters).', numIn('gravity', cfg.gravity ?? 1, 0, 3, 0.1))}
        ${row('Area height', 'Height of the area in px. 0 = one screen.', numIn('height', cfg.height ?? 0, 0, 6000, 10))}
        ${row('Hole', 'A hole in the floor under the crack: whatever falls over it drops in.', `<input data-k="hole" type="checkbox" ${cfg.hole ? 'checked' : ''}>`)}
        ${row('Hole width', 'Width of the hole (× the page width).', numIn('holeWidth', cfg.holeWidth ?? 0.34, 0.08, 0.9, 0.01))}
        ${row('Grow to fit', 'Make the area taller than the screen so the whole tapeworm hangs free (page scrolls). Off: one screen.', `<input data-k="fitHeight" type="checkbox" ${cfg.fitHeight !== false ? 'checked' : ''}>`)}
        ${row('Bold', 'Bold letters for the tapeworm and the hairs.', `<input data-k="bold" type="checkbox" ${cfg.bold ? 'checked' : ''}>`)}
        ${row('Face left', 'Mirror the tapeworm: its letters face left and it reads from the bottom up, so its text comes out of the crack in reading order.', `<input data-k="faceLeft" type="checkbox" ${cfg.faceLeft ? 'checked' : ''}>`)}
        ${row('Tracking', 'Letter spacing of the tapeworm and the hairs (× normal; lower = tighter).', numIn('tracking', cfg.tracking ?? 1, 0.6, 1.4, 0.02))}
        ${row('Add plucked', 'Plucked words join the tapeworm at the crack (so it ends up a remix of everything you plucked). Off: plucking only lets more of its own text out.', `<input data-k="addPlucked" type="checkbox" ${cfg.addPlucked !== false ? 'checked' : ''}>`)}
        ${row('Pointy crack', 'The line comes to a sharp point where the tapeworm comes out (the highest point in the middle, or the control point at the anchor).', `<input data-k="pointy" type="checkbox" ${cfg.pointy !== false ? 'checked' : ''}>`)}
        ${row('Wave', 'A slight cartoon wave along the line, in px (0 = smooth).', numIn('wave', cfg.wave ?? 3, 0, 14, 0.5))}
        ${row('Gape', 'How far the line parts (× the letter size), like the crack opening or lips swallowing. 0 = never.', numIn('gape', cfg.gape ?? 0.55, 0, 3, 0.05))}
        ${row('Gape width', 'How far along the line the crack opens (line samples).', numIn('gapeWidth', cfg.gapeWidth ?? 9, 1, 200, 1))}
        ${row('Tremble', 'How strongly it trembles when hit (0 = never).', numIn('tremble', cfg.tremble ?? 1, 0, 6, 0.1))}
        ${row('Tremble speed', 'Shivers per second.', numIn('trembleSpeed', cfg.trembleSpeed ?? 3, 0.2, 20, 0.1))}
        ${row('Tremble time', 'Seconds until a tremble calms down.', numIn('trembleTime', cfg.trembleTime ?? 1.9, 0.1, 20, 0.1))}
        ${row('Line width', 'How thick the butt line is, in px.', numIn('lineWidth', cfg.lineWidth ?? 1.8, 0.5, 12, 0.1))}
        ${row('Sound', 'Plucks, knocks and the collapse.', `<input data-k="sound" type="checkbox" ${cfg.sound !== false ? 'checked' : ''}>`)}
        ${row('Whip fail', 'Pull the tapeworm hard and let go: it whips the butt and a scream plays.', `<input data-k="whipFail" type="checkbox" ${cfg.whipFail ? 'checked' : ''}>`)}
        ${row('Static after whip', 'After the whip: a second of static snow, and the poem starts over.', `<input data-k="whipStatic" type="checkbox" ${cfg.whipStatic !== false ? 'checked' : ''}>`)}
        ${row('Scream sound', 'The sound file played after the whip (path from the page, e.g. sounds/tapeworm-grunt.mp3).', `<input data-k="painSound" type="text" value="${esc(cfg.painSound ?? 'sounds/tapeworm-pain.mp3')}">`)}
        ${row('On collapse', 'What happens when everything comes down.', `<select data-k="collapseAction">${ACTIONS.map(a => `<option value="${a}" ${a === complete.action ? 'selected' : ''}>${a}</option>`).join('')}</select>`)}
        <div class="editor-row inline" style="display:${complete.action === 'none' ? 'none' : 'grid'}"><label>Target</label><input data-k="collapseTarget" type="text" list="${dl}" value="${esc(complete.target)}"></div>
      </div>
      <div class="tw-hairs tie-list">
        ${cfg.hairs.map((h, i) => {
          return `<div class="tie-item tw-hair${i === ui.hairIdx ? ' is-selected' : ''}" data-hi="${i}">
            <div class="tie-top">
              <input data-hk="text" type="text" value="${esc(h.text || '')}" placeholder="words" data-help="A few words. Plucking the hair adds them to the tapeworm, at the crack, so they come out next.">
              <input data-hk="textEn" type="text" value="${esc(h.textEn || '')}" placeholder="EN" data-help="The same in English. Empty = the main words.">
              <button type="button" class="tw-hair-del danger-icon-button" data-help="Remove this hair">×</button>
            </div>
            <div class="editor-grid-2">
              ${row('Along', 'Where on the line it grows (0 = left end, 1 = right end). Or drag it with the Hairs tool.', `<input data-hk="at" type="number" min="0" max="1" step="0.01" value="${h.at ?? 0.5}">`)}
              ${row('Side', 'Which side of the line it grows from.', `<select data-hk="side"><option value="below" ${h.side !== 'above' ? 'selected' : ''}>below</option><option value="above" ${h.side === 'above' ? 'selected' : ''}>above</option></select>`)}
              ${row('Lean', 'How far the hair leans away from standing straight out of the line, in degrees (−80…80). Empty = almost straight out.', `<input data-hk="lean" type="number" min="-80" max="80" step="5" value="${h.lean ?? ''}" placeholder="auto">`)}
              ${row('Sink', 'Positive: how much of the hair starts past the line (0.5 = half), so its word crosses it. Negative: it sits that much away from the line, on the skin.', `<input data-hk="sink" type="number" min="-3" max="3" step="0.05" value="${h.sink ?? ''}" placeholder="0">`)}
              ${row('Angle', 'A fixed direction on the page, in degrees (-90 = straight up, 0 = right, 90 = down), for hairs on the skin away from the line. Empty = straight out of the line (plus Lean).', `<input data-hk="angle" type="number" min="-360" max="360" step="5" value="${h.angle ?? ''}" placeholder="auto">`)}
              ${row('Curl', 'How much the hair bends along its length, in degrees (negative = the other way, 0 = straight). Empty = a little curl of its own.', `<input data-hk="curl" type="number" min="-180" max="180" step="5" value="${h.curl ?? ''}" placeholder="auto">`)}
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="editor-actions">
        <button type="button" data-tw="hairAdd" data-help="Add a hair">+ Hair</button>
        <button type="button" data-tw="curveReset" data-help="Put the line back to its default shape">Reset curve</button>
      </div>
      <datalist id="${dl}">${(api.blockIds || []).map(id => `<option value="${esc(id)}"></option>`).join('')}</datalist>
    </div>`;

  root.querySelector('.tw-editor')?.insertAdjacentHTML('beforeend', momentsHtml(cfg, [{ key: 'pluck', label: 'Hair plucked', help: 'Each time a hair is plucked.' }, { key: 'lastPluck', label: 'Last hair', help: 'When the last hair is plucked.' }, { key: 'whip', label: 'Whip', help: 'When a hard pull makes the tapeworm whip the butt.' }, { key: 'collapse', label: 'Collapse', help: 'When the butt comes down.' }]));
  let timer = 0;
  const changed = (remount = true, rerender = false, wait = 0) => {
    clearTimeout(timer);
    const go = () => { api.onChange(cfg, { remount }); if (rerender) renderTapewormEditor(root, cfg, api); };
    if (wait) timer = setTimeout(go, wait); else go();
  };
  bindMoments(root, cfg, () => changed(true));
  const evName = el => (el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input');
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener(evName(el), e => {
    const k = el.dataset.k, v = el.type === 'checkbox' ? el.checked : el.value;
    if (k === 'collapseAction' || k === 'collapseTarget') {
      const a = root.querySelector('[data-k="collapseAction"]').value, t = root.querySelector('[data-k="collapseTarget"]').value.trim(), act = actionTo(a, t);
      if (act) cfg.onCollapse = act; else delete cfg.onCollapse;
      changed(true, k === 'collapseAction'); return;
    }
    if (k === 'text' || k === 'textEn') { if (k === 'textEn' && !String(v).trim()) delete so[k]; else so[k] = v; }
    else if (isNum(el)) { if (v === '') delete cfg[k]; else cfg[k] = Number(v); }
    else cfg[k] = v;
    changed(true, k === 'text' || k === 'textEn', e.type === 'input' ? 500 : 0);
  }));
  root.querySelectorAll('.tw-hair').forEach(item => {
    const i = Number(item.dataset.hi), h = cfg.hairs[i];
    item.addEventListener('focusin', () => { if (ui.hairIdx !== i) { ui.hairIdx = i; root.querySelectorAll('.tw-hair').forEach(x => x.classList.toggle('is-selected', x === item)); } });
    item.querySelectorAll('[data-hk]').forEach(el => el.addEventListener(evName(el), e => {
      const k = el.dataset.hk, v = el.value;
      if (k === 'at') h.at = Math.max(0, Math.min(1, Number(v) || 0));
      else if (k === 'lean') { if (v === '') delete h.lean; else h.lean = Math.max(-80, Math.min(80, Number(v) || 0)); }
      else if (k === 'angle') { if (v === '') delete h.angle; else h.angle = Math.max(-360, Math.min(360, Number(v) || 0)); }
      else if (k === 'sink') { if (v === '') delete h.sink; else h.sink = Math.max(-3, Math.min(3, Number(v) || 0)); }
      else if (k === 'curl') { if (v === '') delete h.curl; else h.curl = Math.max(-180, Math.min(180, Number(v) || 0)); }
      else if (k === 'textEn' && !v.trim()) delete h.textEn;
      else h[k] = k === 'side' ? v : v.replace(/\s+/g, ' ');
      changed(true, !['at', 'lean', 'curl', 'sink', 'angle'].includes(k), e.type === 'input' ? 500 : 0);
    }));
    item.querySelector('.tw-hair-del').addEventListener('click', () => { cfg.hairs.splice(i, 1); ui.hairIdx = -1; changed(true, true); });
  });
  root.querySelectorAll('[data-tw-tool]').forEach(b => b.addEventListener('click', () => {
    ui.tool = ui.tool === b.dataset.twTool ? 'off' : b.dataset.twTool;
    api.onTool?.(ui.tool); renderTapewormEditor(root, cfg, api);
  }));
  root.querySelectorAll('[data-tw-stage]').forEach(b => b.addEventListener('click', () => {
    ui.stage = Number(b.dataset.twStage); ui.hairIdx = -1;
    api.onStage?.(ui.stage); renderTapewormEditor(root, cfg, api);
  }));
  root.querySelectorAll('[data-tw]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.tw;
    if (a === 'restart') { api.onRestart?.(); return; }
    if (a === 'disable') { api.onDisable?.(); return; }
    if (a === 'curveReset') { cfg.curve = DEFAULT_TAPEWORM_CURVE.map(p => p.slice()); delete cfg.anchor; changed(true, true); return; }
    if (a === 'hairAdd') { cfg.hairs.push({ text: '', at: 0.5, side: 'below' }); ui.hairIdx = cfg.hairs.length - 1; changed(true, true); return; }
    if (a === 'stageAdd') {
      cfg.then = [...(cfg.then || []), { text: '' }];
      ui.stage = cfg.then.length; ui.hairIdx = -1; api.onStage?.(ui.stage); changed(true, true); return;
    }
    if (a === 'stageDel' && ui.stage > 0) {
      cfg.then.splice(ui.stage - 1, 1); if (!cfg.then.length) delete cfg.then;
      ui.stage -= 1; ui.hairIdx = -1; api.onStage?.(ui.stage); changed(true, true);
    }
  }));
}
