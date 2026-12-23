// Editor panel for an object scene (pieceConfig.objects, js/objects.js).
// Edits a plain config object in place and reports changes through api.onChange.
//
//   renderObjectsEditor(root, cfg | null, { onEnable(), onDisable(), onChange(cfg), onRestart(), onOpen(file), local? })
//   local: [{ name, url }] scene files kept beside the page on this computer (listed only when there are any)
const isNum = el => el.type === 'number' || el.dataset?.numberInput === 'true';
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const row = (label, help, input, cls = 'editor-row inline') => `<div class="${cls}"><label data-help="${esc(help)}">${label}</label>${input}</div>`;
const numIn = (k, v, min, max, step) => `<input data-k="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(v)}">`;

export function defaultObjectsConfig() {
  return { rev: 1, look: 'ink', lineWidth: 1.2, sound: true, source: null };
}

export function renderObjectsEditor(root, cfg, api) {
  if (!cfg) {
    root.innerHTML = `<div class="editor-actions"><button type="button" data-ob="enable" data-help="A page for solid objects with joints, motors and controls. Empty until you open a scene file or place objects on it.">Add object scene</button></div>`;
    root.querySelector('[data-ob=enable]').addEventListener('click', () => api.onEnable());
    return;
  }
  const src = cfg.source, fileName = src?.name || (src?.url ? String(src.url).split('/').slice(-2).join('/') : '');
  const local = Array.isArray(api.local) ? api.local : [];
  root.innerHTML = `
    <div class="tw-editor">
      <div class="editor-row">
        <label data-help="Put every object back where it starts">Scene</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-ob="restart" data-help="Put every object back where it starts">Restart</button>
          <button type="button" data-ob="disable" class="danger-icon-button" data-help="Remove the object scene from this scene">×</button>
        </div>
      </div>
      <div class="editor-row">
        <label data-help="The scene file this page plays: a scene.json from the draw editor, or one of its pictures (a PNG with the scene inside). You can also drop the file anywhere on the page.">Scene file</label>
        <div class="lineart-draw-tools tw-tools">
          <button type="button" data-ob="open" data-help="Choose a scene file from this computer: a scene.json from the draw editor, or one of its pictures (a PNG with the scene inside).">Open a file</button>
          ${src ? `<button type="button" data-ob="close" data-help="Close the file and go back to an empty page">Close</button>` : ''}
          <input type="file" data-ob-file accept=".json,.png,application/json,image/png" hidden>
        </div>
        <div class="editor-hint" data-ob-name>${src ? esc(fileName) : 'Empty page'}</div>
        <div class="editor-hint" data-ob-missing hidden></div>
      </div>
      ${local.length ? row('On this computer', 'Scene files kept beside the page on this computer. They are not part of the published site.', `<select data-ob-local data-help="Scene files kept beside the page on this computer. They are not part of the published site."><option value="">Choose…</option>${local.map(l => `<option value="${esc(l.url)}" ${src?.url === l.url ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>`) : ''}
      ${row('Look', 'Original: the file’s own colours, fills and background. Ink: the page’s ink, each shape as one line.', `<select data-k="look" data-help="Original: the file’s own colours, fills and background. Ink: the page’s ink, each shape as one line."><option value="original" ${cfg.look !== 'ink' ? 'selected' : ''}>Original</option><option value="ink" ${cfg.look === 'ink' ? 'selected' : ''}>Ink</option></select>`)}
      ${row('Line width', 'Thickness of the lines in the Ink look, px when the drawing is 900 px tall.', numIn('lineWidth', cfg.lineWidth ?? 1.2, 0.3, 8, 0.1))}
      ${row('Sound', 'The sounds the scene file carries (hits, loops).', `<input data-k="sound" type="checkbox" ${cfg.sound !== false ? 'checked' : ''}>`)}
    </div>`;
  // a file the settings name but this browser does not hold (the scene's JSON opened on another computer)
  const gone = root.querySelector('[data-ob-missing]');
  if (src?.store && gone && api.fileThere) api.fileThere(src.store).then(there => {
    if (there || !gone.isConnected) return;
    gone.textContent = 'This file is not in this browser. Open it again: the changes made to it are kept.';
    gone.hidden = false;
  });
  let timer = 0;
  const changed = (wait = 0) => { clearTimeout(timer); const go = () => api.onChange(cfg); if (wait) timer = setTimeout(go, wait); else go(); };
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', e => {
    const k = el.dataset.k, v = el.type === 'checkbox' ? el.checked : el.value;
    if (isNum(el)) { if (v === '') delete cfg[k]; else cfg[k] = Number(v); }
    else cfg[k] = v;
    changed(e.type === 'input' ? 400 : 0);
  }));
  const file = root.querySelector('[data-ob-file]');
  file?.addEventListener('change', () => { const f = file.files?.[0]; file.value = ''; if (f) api.onOpen?.(f); });
  root.querySelector('[data-ob-local]')?.addEventListener('change', e => { const url = e.target.value; if (!url) return; cfg.source = { url }; cfg.look = 'original'; delete cfg.world; changed(); });
  root.querySelectorAll('[data-ob]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.ob === 'restart') api.onRestart?.();
    if (b.dataset.ob === 'disable') api.onDisable?.();
    if (b.dataset.ob === 'open') file?.click();
    if (b.dataset.ob === 'close') { cfg.source = null; delete cfg.world; changed(); }
  }));
}
