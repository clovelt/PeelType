// Editor settings, looks and keys (eval'd after editor.js and editor-ux.js, same scope).
// - Settings window: a section list on the left, rows with icons, switches and choices, and
//   tooltips (some with a tiny moving picture). Themes, accent, font, size, density…
// - Line icons for the editor and the top bar; Freeze / Auto update as icon toggles.
// - Every <select> opens the project's own dropdown, never the browser's.
// - Keyboard shortcuts (a lot of them, re-assignable, never while you type) and a command palette.
// The editor is a tool, not the art: none of this ever shows inside a scene.
try {

const X = state.ux || {};
const esc = X.esc || (s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
const editorIsOpen = () => document.body.classList.contains('editor-open');
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const T = (s) => state.uxT ? state.uxT(s) : s; // editor-i18n.js translates when the editor is in Spanish

// ── Icons (line icons, one stroke) ───────────────────────────────────────────
const UXI = {
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
  pause: '<circle cx="12" cy="12" r="9.5"/><path d="M10 8.5v7M14 8.5v7"/>',
  droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  bug: '<path d="m8 2 1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3 3 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4"/>',
  lockOpen: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.900-1"/>',
  reverse: '<path d="m17 2 4 4-4 4"/><path d="M3 11V10a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  closePath: '<path d="M12 3 21 19H3z"/>',
  openPath: '<path d="M9 8.3 3 19h18L12 3"/>',
  overlap: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  bold: '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>',
  italic: '<path d="M19 4h-9M14 20H5M15 4 9 20"/>',
  underline: '<path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16"/>',
  strike: '<path d="M16 4H9a3 3 0 0 0-2.83 4M14 12a4 4 0 0 1 0 8H6M4 12h16"/>',
  gradient: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M11 3v18" opacity=".35"/><path d="M15 3v18" opacity=".7"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  less: '<path d="M5 12h14"/>',
  shake: '<path d="M2 12h2l2-5 3 10 3-10 3 10 3-10 2 5h2"/>',
  arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  arrowRight: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  shrink: '<path d="m15 15 6 6m-6-6v4.8m0-4.8h4.8M9 19.8V15m0 0H4.2M9 15l-6 6M15 4.2V9m0 0h4.8M15 9l6-6M9 4.2V9m0 0H4.2M9 9 3 3"/>',
  ghost: '<path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z"/>',
  orbit: '<circle cx="12" cy="12" r="3"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><path d="M10.4 21.9a10 10 0 0 0 9.94-15.42M13.5 2.1a10 10 0 0 0-9.84 15.42"/>',
  balloon: '<path d="M12 15a5.5 6 0 1 0 0-12 5.5 6 0 0 0 0 12z"/><path d="M12 15l-1 1.5h2zM12 16.5c0 1.5-1.5 2.5-1 4.5"/>',
  lineLock: '<path d="M3 12h18"/><path d="m8 8-3 4 3 4M16 8l3 4-3 4"/>',
  drain: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v6.5M12 14.5V21M3 12h6.5M14.5 12H21"/>',
  curve: '<path d="M3 17c3-8 6-12 9-6s6 2 9-6"/>',
  bow: '<path d="M12 12 4 7v10zM12 12l8-5v10z"/><circle cx="12" cy="12" r="1.6"/>',
  cable: '<path d="M4 6c0 9 16 3 16 12"/><circle cx="4" cy="5" r="1.5"/><circle cx="20" cy="19" r="1.5"/>',
  snowflake: '<path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07 19.07 4.93"/><path d="m9 4 3 3 3-3M9 20l3-3 3 3M4 9l3 3-3 3M20 9l-3 3 3 3"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  export: '<path d="M12 3v12"/><path d="m8 7 4-4 4 4"/><path d="M8 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-2"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  chevronUp: '<path d="m18 15-6-6-6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  clipboard: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  restart: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  volume: '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6M19.4 18.4a9 9 0 0 0 0-12.8"/>',
  volumeX: '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="m22 9-6 6M16 9l6 6"/>',
  skip: '<path d="m5 4 10 8-10 8z"/><path d="M19 5v14"/>',
  eye: UI_EYES.eye,
  eyeOff: UI_EYES.eyeOff,
  grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.13-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.55-2.5 5.55-5.55C21.97 6.01 17.46 2 12 2z"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>',
  wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2M17.5 8a2.5 2.5 0 1 1 2 4H2M9.8 4.4A2 2 0 1 1 11 8H2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  shuffle: '<path d="m18 14 4 4-4 4M18 2l4 4-4 4"/><path d="M2 18h1.97a4 4 0 0 0 3.3-1.7l5.45-8.6a4 4 0 0 1 3.3-1.7H22M2 6h1.97a4 4 0 0 1 3.3 1.7l.68 1.08M22 18h-5.97a4 4 0 0 1-3.3-1.7l-.68-1.08"/>',
  sprout: '<path d="M7 20h10M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>',
  worm: '<path d="M2 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/><path d="M21 12h.01"/>',
  tower: '<path d="M4.9 16.1C1 12.2 1 5.8 4.9 1.9M7.8 4.7a6.14 6.14 0 0 0-.8 7.5"/><circle cx="12" cy="9" r="2"/><path d="M16.2 4.8c2 2 2.26 5.11.8 7.47M19.1 1.9a9.96 9.96 0 0 1 0 14.1M9.5 18h5M8 22l4-11 4 11"/>',
  stairs: '<path d="M3 20h4v-4h4v-4h4V8h4V4h2"/>',
  zipper: '<path d="M12 2v5"/><rect x="10" y="7" width="4" height="7" rx="1"/><path d="M10 9 5 22M14 9l5 13"/>',
  pot: '<path d="M2 12h20"/><path d="M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="m4 8 16-4"/><path d="m8.86 6.78-.45-1.81a2 2 0 0 1 1.45-2.43l1.94-.48a2 2 0 0 1 2.43 1.46l.45 1.8"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  move: '<path d="M12 2v20M2 12h20M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3"/>',
  play: '<path d="m6 3 14 9-14 9z"/>',
  list: '<path d="M3 12h.01M3 18h.01M3 6h.01M8 12h13M8 18h13M8 6h13"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  keyboard: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  theme: '<path d="M12 8a2.83 2.83 0 0 0 4 4 4 4 0 1 1-4-4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  dice: '<rect width="18" height="18" x="3" y="3" rx="3"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
  phone: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
  unfold: '<path d="m8 15 4 4 4-4M8 9l4-4 4 4"/>',
  note: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5z"/><path d="M15 3v6h6"/>',
  video: '<path d="m16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 11"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  fitPage: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/><rect x="8" y="9" width="8" height="6" rx="1"/>',
  alignLeft: '<path d="M4 3v18"/><rect x="7" y="6" width="13" height="4" rx="1"/><rect x="7" y="14" width="8" height="4" rx="1"/>',
  alignCenter: '<path d="M12 3v3M12 10v4M12 18v3"/><rect x="4" y="6" width="16" height="4" rx="1"/><rect x="7" y="14" width="10" height="4" rx="1"/>',
  alignRight: '<path d="M20 3v18"/><rect x="4" y="6" width="13" height="4" rx="1"/><rect x="9" y="14" width="8" height="4" rx="1"/>',
  alignTop: '<path d="M3 4h18"/><rect x="6" y="7" width="4" height="13" rx="1"/><rect x="14" y="7" width="4" height="8" rx="1"/>',
  alignMiddle: '<path d="M3 12h3M10 12h4M18 12h3"/><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="7" width="4" height="10" rx="1"/>',
  alignBottom: '<path d="M3 20h18"/><rect x="6" y="4" width="4" height="13" rx="1"/><rect x="14" y="9" width="4" height="8" rx="1"/>',
  distributeH: '<path d="M4 3v18M20 3v18"/><rect x="10" y="7" width="4" height="10" rx="1"/>',
  distributeV: '<path d="M3 4h18M3 20h18"/><rect x="7" y="10" width="10" height="4" rx="1"/>',
  magnet: '<path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3z"/><path d="m5 8 4 4M12 15l4 4"/>',
  pointer: '<path d="M4.04 4.65a.5.5 0 0 1 .61-.61l15.6 5.53a.5.5 0 0 1 .03.93l-6.3 2.68a2 2 0 0 0-1.06 1.06l-2.68 6.3a.5.5 0 0 1-.93-.03z"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  butterfly: '<path d="M12 8v12"/><path d="M12 10C10 6 6 3.5 4 4.5S2.5 10 6 11c-3 1-3 5 0 6s5-2 6-5c1 3 3 6 6 5s3-5 0-6c3.5-1 4-5.5 2-6.5S14 6 12 10z"/>',
  save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7M7 3v4a1 1 0 0 0 1 1h7"/>',
  command: '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18M3 7.5h4M3 12h18M3 16.5h4M17 3v18M17 7.5h4M17 16.5h4"/>',
  shapes: '<circle cx="7" cy="7" r="3"/><path d="M13 7h8M13 17h8"/><rect x="4" y="14" width="6" height="6" rx="1"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  langs: '<path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
  size: '<path d="M21 14h-5M16 16v-3.5a2.5 2.5 0 0 1 5 0V16M4.5 13h6M3 16l4.5-9 4.5 9"/>',
  rows: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  dashed: '<path d="M5 3a2 2 0 0 0-2 2M19 3a2 2 0 0 1 2 2M21 19a2 2 0 0 1-2 2M5 21a2 2 0 0 1-2-2M9 3h1M9 21h1M14 3h1M14 21h1M3 9v1M21 9v1M3 14v1M21 14v1"/>',
  corner: '<path d="M3 21V9a6 6 0 0 1 6-6h12"/>',
  dot: '<circle cx="12" cy="12" r="4"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.33 2q2 0 3.67-.67a1 1 0 0 1 1.33.95v10.5a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a8 8 0 0 0-4 1"/>',
  wholeOut: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m9 9 6 6m0-6-6 6"/>',
  bucket: '<path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0z"/><path d="m5 2 5 5"/><path d="M2 13h15"/><path d="M22 20a2 2 0 1 1-4 0c0-1.600 1.700-2.400 2-4 .3 1.600 2 2.400 2 4"/>',
  pipette: '<path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.400-3.400a2.100 2.100 0 1 1 3 3L18 9l.4.4a2.100 2.100 0 1 1-3 3l-3.800-3.800a2.100 2.100 0 1 1 3-3z"/>',
  merge: '<path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3a1 1 0 0 0 1 1h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-3a1 1 0 0 0-1-1z"/>',
  eraser: '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
  // the paint brush: its kinds as the stroke each makes, its ends and its pressure
  kindMarker: '<path d="M5 15c4-6 10 0 14-6" stroke-width="5"/>',
  kindNib: '<path d="M3 17c5-1 7-11 12-10s2 5 6 3c-3 4-6 3-6 0s-4 7-12 7z" fill="currentColor"/>',
  kindLong: '<path d="M4 6c5-3 9 1 8 5s2 7 9 7c-7 3-12 0-12-4s0-5-5-8z" fill="currentColor"/>',
  kindChalk: '<path d="M4 17 8 7l4 6 3-7 5 3-2 6-3-3-3 7-5-5-1 5z" fill="currentColor"/>',
  kindLeaf: '<path d="M3 20C5 9 11 4 21 4c-2 11-8 16-18 16z" fill="currentColor"/>',
  taperWhole: '<path d="M3 6c8 1 14 3 18 6-4 3-10 5-18 6z"/>',
  capRound: '<path d="M3 6h11a6 6 0 0 1 0 12H3"/>',
  penPressure: '<path d="m12 19 7-7 3 3-7 7z"/><path d="m18 13-1.500-7.500L2 2l3.500 14.500L13 18z"/><path d="m2 2 7.600 7.600"/><circle cx="11" cy="11" r="2"/>',
  brush: '<path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  cursor: '<path d="M17 22h-1a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4h1M7 22h1a4 4 0 0 0 4-4v-1M7 2h1a4 4 0 0 1 4 4v1"/>',
  timeline: '<path d="M3 12h18"/><circle cx="7" cy="12" r="2"/><circle cx="14" cy="12" r="2"/><path d="M7 6v4M14 14v4M19 8v8"/>',
  rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  ruler: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2"/>',
  mouse: '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  // the parts of an object scene and what is done with them (js/draw-edit.js)
  circle: '<circle cx="12" cy="12" r="8.5"/>',
  box: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
  capsule: '<rect x="2.5" y="7.5" width="19" height="9" rx="4.5"/>',
  polygon: '<path d="m12 3 8.5 6.5L17 20H7L3.5 9.500z"/>',
  line: '<path d="M5.5 18.5 18.5 5.5"/><circle cx="4" cy="20" r="1.8"/><circle cx="20" cy="4" r="1.8"/>',
  point: '<circle cx="12" cy="12" r="5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  pin: '<circle cx="12" cy="12" r="2.5"/><path d="M12 3.500a8.5 8.5 0 0 1 8.5 8.500M12 20.500A8.5 8.5 0 0 1 3.5 12"/>',
  rope: '<path d="M4 4c0 8 7 3 8 8s8 0 8 8"/>',
  rod: '<circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="12" r="2.5"/><path d="M7.5 12h9"/>',
  motor: '<circle cx="12" cy="12" r="2"/><path d="M19.5 9A8 8 0 1 0 20 12"/><path d="M20 4v5h-5"/>',
  force: '<path d="M4 20 19 5M10 5h9v9"/>',
  sensor: '<circle cx="12" cy="12" r="2"/><path d="M7.8 16.200a6 6 0 0 1 0-8.400M16.2 7.800a6 6 0 0 1 0 8.400M4.9 19.100a10 10 0 0 1 0-14.200M19.1 4.900a10 10 0 0 1 0 14.2"/>',
  weight: '<circle cx="12" cy="5" r="2.5"/><path d="M7 9h10l3 12H4z"/>',
  wire: '<circle cx="5" cy="6" r="2.5"/><path d="M7.5 6H12a3 3 0 0 1 3 3v6a3 3 0 0 0 3 3h3"/><path d="m18 15 3 3-3 3"/>',
  wires: '<circle cx="5" cy="6" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="12" r="2.5"/><path d="M7.5 6h2.5l6.6 5M7.5 18h2.5l6.6-5"/>',
  wireOff: '<circle cx="5" cy="6" r="2.5"/><path d="M7.5 6H12a3 3 0 0 1 3 3v3M14 16l6 6M20 16l-6 6"/>',
  copyPlus: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M15 12v6M12 15h6"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  selectAll: '<path d="M4 7V5a1 1 0 0 1 1-1h2M11 4h2M17 4h2a1 1 0 0 1 1 1v2M20 11v2M20 17v2a1 1 0 0 1-1 1h-2M13 20h-2M7 20H5a1 1 0 0 1-1-1v-2M4 13v-2"/><rect x="8.5" y="8.5" width="7" height="7"/>',
  toFront: '<path d="M4 3h16M12 21V8M6.5 13.5 12 8l5.5 5.5"/>',
  forward: '<path d="M12 20V5M6 11l6-6 6 6"/>',
  backward: '<path d="M12 4v15M6 13l6 6 6-6"/>',
  toBack: '<path d="M4 21h16M12 3v13M6.5 10.5 12 16l5.5-5.5"/>',
  apart: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><path d="M14 10l5-5M15 5h4v4M10 14l-5 5M9 19H5v-4"/>',
  folder: '<path d="M4 20h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1h-8L9.5 4H4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1z"/>',
  cornerAdd: '<path d="M4 20 12 6l8 14"/><circle cx="12" cy="6" r="2"/><path d="M12 13v6M9 16h6"/>',
  cornerOff: '<path d="M4 20 12 6l8 14"/><circle cx="12" cy="6" r="2"/><path d="M9 16h6"/>',
  // the Objects panel (js/draw-inspector.js, js/objects-editor.js)
  angle: '<path d="M20 20H4L16 5"/><path d="M12.5 20a8.500 8.500 0 0 0-3.200-6.600"/>',
  onLine: '<path d="M2 12h7M15 12h7"/><circle cx="12" cy="12" r="3"/>',
  friction: '<rect x="6" y="5" width="12" height="9" rx="1"/><path d="M2 18l3-3 3 3 3-3 3 3 3-3 3 3 2-2"/>',
  impact: '<circle cx="9" cy="9" r="5.500"/><path d="M3 21h18M17 12l3-2M18 16h3M15 8l1-3"/>',
  deform: '<path d="M4 8c5-5 11 5 16 0v8c-5 5-11-5-16 0z"/>',
  press: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>'
};
function uxIcon(name, cls = '') { return uxIconSvg(UXI[name] || UXI.dot, cls); }
state.uxIcon = uxIcon;

// ── Settings store ───────────────────────────────────────────────────────────
const UX_SETTINGS_KEY = 'tirita.uiSettings';
const UX_DEFAULTS = {
  theme: 'paper', accent: 'theme', uiFont: 'serif', uiSize: 'm', density: 'comfortable', solid: false, rounded: false, anim: true, icons: true,
  toggleStyle: 'icons', barButtons: 'icons', searchInBar: true, debugBadge: true,
  clickPick: true, dblEdit: true, handles: true, snap: true, bbColour: true, numFill: true, collapseUnused: true, multiSelect: true,
  colourMode: 'normal', colourFormat: 'hex', colourHue: 'closest', colourSpace: 'srgb',
  sectionDots: true, changedDots: true, restartMarks: true, healthBadge: true, noteMarks: true, peelOrder: false, peelPreviewHover: true,
  tips: 'delay', tipDemos: true, helpButton: true,
  lang: 'en',
  shortcuts: true, singleKeys: true, keys: {},
  confirmOriginal: true, backupReminder: 'weekly', trashDays: 30,
  phoneWidth: 390, phoneFrame: false, recordFps: 30, recordHideUI: true
};
let uxS = { ...UX_DEFAULTS };
try { uxS = { ...UX_DEFAULTS, ...JSON.parse(localStorage.getItem(UX_SETTINGS_KEY) || '{}') }; } catch {}
const uxSettingListeners = [];
function uxSet(key, value) {
  uxS[key] = value;
  try { localStorage.setItem(UX_SETTINGS_KEY, JSON.stringify(uxS)); } catch {}
  uxApplySettings();
  for (const fn of uxSettingListeners) { try { fn(key, value); } catch (e) { console.warn('setting listener', e); } }
}
Object.defineProperty(state, 'uxSettings', { configurable: true, get: () => uxS });
state.uxSet = uxSet;
state.uxOnSetting = (fn) => uxSettingListeners.push(fn);

const UX_THEMES = {
  paper: { label: 'Paper', help: 'The page itself: beige, ink and green (the default).' },
  night: { label: 'Night', help: 'Dark panels, easy on the eyes late at night. The scene keeps its own colours.' },
  ink: { label: 'Ink', help: 'Plain white and black, the most contrast.' },
  sepia: { label: 'Sepia', help: 'Warmer, browner paper.' },
  fog: { label: 'Fog', help: 'Cool grey-blue.' }
};
const UX_ACCENTS = { theme: null, green: '#1f6f52', blue: '#2f5f8f', rust: '#a0522d', violet: '#6a4c93', rose: '#a3475f', graphite: '#4a4a4a' };
function uxApplySettings() {
  const b = document.body;
  b.dataset.uxTheme = uxS.theme;
  b.classList.toggle('ux-themed', uxS.theme !== 'paper');
  const accent = UX_ACCENTS[uxS.accent];
  if (accent) b.style.setProperty('--ux-accent', accent); else b.style.removeProperty('--ux-accent');
  for (const f of ['serif', 'sans', 'mono']) b.classList.toggle(`ux-font-${f}`, uxS.uiFont === f);
  for (const z of ['s', 'm', 'l', 'xl']) b.classList.toggle(`ux-size-${z}`, uxS.uiSize === z);
  b.classList.toggle('ux-compact', uxS.density === 'compact');
  b.classList.toggle('ux-solid', !!uxS.solid);
  b.classList.toggle('ux-rounded', !!uxS.rounded);
  b.classList.toggle('ux-noanim', !uxS.anim);
  b.classList.toggle('ux-noicons', !uxS.icons);
  for (const t of ['icons', 'text', 'both']) b.classList.toggle(`ux-toggles-${t}`, uxS.toggleStyle === t);
  for (const t of ['icons', 'text', 'both']) b.classList.toggle(`ux-bar-${t}`, uxS.barButtons === t);
  b.classList.toggle('ux-no-debug-badge', !uxS.debugBadge);
  b.classList.toggle('ux-no-section-dots', !uxS.sectionDots);
  b.classList.toggle('ux-no-changed-dots', !uxS.changedDots);
  b.classList.toggle('ux-no-restart-marks', !uxS.restartMarks);
  b.classList.toggle('ux-no-numfill', !uxS.numFill);
  b.classList.toggle('ux-no-bbcolour', !uxS.bbColour);
  b.classList.toggle('ux-no-health', !uxS.healthBadge);
  b.classList.toggle('ux-no-note-marks', !uxS.noteMarks);
  b.classList.toggle('ux-no-help-button', !uxS.helpButton);
  if (X.searchRow) uxPlaceSearch();
}

// ── Tooltips: after a short rest, below the thing, sometimes with a tiny moving picture ─
const uxTip = document.createElement('div');
uxTip.id = 'uxTip';
uxTip.hidden = true;
document.body.appendChild(uxTip);
const UX_TIP_DEMOS = {
  theme: () => `<div class="ux-td ux-td-theme">${Object.keys(UX_THEMES).map(t => `<i data-t="${t}"></i>`).join('')}</div>`,
  toggles: () => `<div class="ux-td ux-td-toggles"><span class="a">${uxIcon('pause')}</span><span class="b">${uxIcon('refresh')}</span><span class="c">Freeze</span></div>`,
  handles: () => '<div class="ux-td ux-td-handles"><i></i><b></b></div>',
  dots: () => '<div class="ux-td ux-td-dots"><span>PEEL</span><b></b></div>',
  changed: () => '<div class="ux-td ux-td-changed"><span>Peel mode</span><b></b><em>Spiral</em></div>',
  restart: () => '<div class="ux-td ux-td-restart"><span>Loose at start</span><b>↻</b></div>',
  numfill: () => '<div class="ux-td ux-td-numfill"><i></i><span>0.35</span></div>',
  bbcode: () => '<div class="ux-td ux-td-bb">Hola <b>[b]</b>mundo<b>[/b]</b></div>',
  pick: () => '<div class="ux-td ux-td-pick"><i></i><i></i><i></i><b></b></div>',
  dbl: () => '<div class="ux-td ux-td-dbl"><i></i><b></b></div>',
  snap: () => '<div class="ux-td ux-td-snap"><i></i><b></b><em></em></div>',
  order: () => '<div class="ux-td ux-td-order">' + [5, 4, 3, 2, 1].map((n, k) => `<span style="--k:${k}">${n}</span>`).join('') + '</div>',
  compact: () => '<div class="ux-td ux-td-compact"><i></i><i></i><i></i><i></i></div>',
  tips: () => '<div class="ux-td ux-td-tips"><b></b><i></i></div>',
  keys: () => `<div class="ux-td ux-td-keys"><kbd>${isMac ? '⌘' : 'Ctrl'}</kbd><kbd>K</kbd></div>`,
  phone: () => '<div class="ux-td ux-td-phone"><i></i></div>',
  multi: () => '<div class="ux-td ux-td-multi"><i></i><i></i><i></i></div>'
};
let uxTipTimer = null, uxTipEl = null, uxTipAt = null;
function uxHideTip() { clearTimeout(uxTipTimer); uxTip.hidden = true; uxTipEl = null; }
function uxShowTip(el, src = el) {
  const text = src.getAttribute('data-help') || '';
  if (!text) return;
  const keys = src.dataset.keys || '';
  const demo = uxS.tipDemos && src.dataset.helpDemo ? (UX_TIP_DEMOS[src.dataset.helpDemo]?.() || '') : '';
  uxTip.innerHTML = `${demo}<span>${esc(T(text))}</span>${keys ? `<kbd>${esc(keys)}</kbd>` : ''}`;
  uxTip.classList.toggle('wide', text.length > 44 || !!demo);
  uxTip.hidden = false;
  const w = uxTip.offsetWidth, h = uxTip.offsetHeight;
  let r = el.getBoundingClientRect();
  // something on the page as long as an edge of it (a wall): the tip goes where the pointer is
  if (uxTipAt && el.closest('.dx-edit') && Math.max(r.width, r.height) > 200) r = new DOMRect(uxTipAt.x, uxTipAt.y - 12, 0, 24);
  uxTip.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2))}px`;
  uxTip.style.top = `${r.bottom + 6 + h < innerHeight ? r.bottom + 6 : Math.max(6, r.top - h - 6)}px`;
}
// a field with no help of its own shows its row label's sentence (hover the slider, read the label)
function uxHelpOfField(t) {
  const c = t?.closest?.('input, select, textarea, button');
  const P = c?.closest('#editorPanel, #editorUtilityPanel, .ux-modal');
  if (!P) return null;
  if (c.id) { const l = P.querySelector(`label[for="${CSS.escape(c.id)}"][data-help]`); if (l) return l; }
  return c.closest('.editor-row, .property-field')?.querySelector(':scope > label[data-help], :scope > span[data-help]') || null;
}
document.addEventListener('mouseover', (e) => {
  let el = e.target.closest?.('[data-help]'), src = el;
  if (!el) { src = uxHelpOfField(e.target); el = src && e.target.closest('input, select, textarea, button'); }
  if (el === uxTipEl) return;
  uxHideTip();
  if (!el || uxS.tips === 'off' || (e.buttons && el.closest('.dx-edit'))) return; // no tip in the middle of a drag on the page
  uxTipEl = el;
  uxTipAt = { x: e.clientX, y: e.clientY };
  uxTipTimer = setTimeout(() => { if (uxTipEl === el && el.isConnected) uxShowTip(el, src); }, uxS.tips === 'instant' ? 60 : 450);
});
document.addEventListener('pointerdown', uxHideTip, true);
document.addEventListener('keydown', uxHideTip, true);
document.addEventListener('scroll', uxHideTip, true);
// titles become our tooltips (one look, no browser tooltip on top of ours)
function uxTipify(root) {
  if (root.nodeType !== 1) return;
  const list = root.matches?.('[title]') ? [root, ...root.querySelectorAll('[title]')] : root.querySelectorAll('[title]');
  for (const el of list) {
    if (el.closest('#container') || el.tagName === 'SELECT' && el.id === 'sceneSelect' || el.tagName === 'IFRAME') continue;
    const t = el.getAttribute('title');
    if (!t) continue;
    if (!el.getAttribute('data-help')) el.setAttribute('data-help', t);
    else if (el.dataset.uxTitleSync) el.setAttribute('data-help', t);
    el.dataset.uxTitleSync = '1';
    if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', t);
    el.removeAttribute('title');
  }
}
uxTipify(document.body);
new MutationObserver((muts) => {
  for (const m of muts) {
    if (m.type === 'attributes') { if (m.target.getAttribute('title')) uxTipify(m.target); continue; }
    for (const n of m.addedNodes) uxTipify(n);
  }
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['title'] });

// ── The project's own dropdown for every <select> (never the browser's list) ──
const uxCs = document.createElement('div');
uxCs.className = 'ux-cs-list';
uxCs.hidden = true;
uxCs.setAttribute('role', 'listbox');
document.body.appendChild(uxCs);
let uxCsSelect = null, uxCsActive = -1, uxCsItems = [];
const uxCsSkip = (sel) => !sel || sel.multiple || sel.size > 1 || sel.id === 'sceneSelect' || sel.classList.contains('peel-mode-native') || sel.classList.contains('ux-add-native') || sel.dataset.uxNative === '1' || sel.disabled;
function uxCsClose(refocus = false) {
  if (uxCs.hidden) return;
  uxCs.hidden = true;
  uxCsSelect?.classList.remove('ux-cs-open');
  if (refocus) uxCsSelect?.focus({ preventScroll: true });
  uxCsSelect = null;
}
function uxCsRender(filter = '') {
  const q = filter.trim().toLowerCase();
  const list = uxCs.querySelector('.ux-cs-items');
  let html = '', lastGroup = null;
  uxCsItems = [];
  for (const opt of uxCsSelect.options) {
    if (opt.hidden) continue;
    const text = opt.textContent.trim();
    if (q && !text.toLowerCase().includes(q)) continue;
    const group = opt.parentElement?.tagName === 'OPTGROUP' ? opt.parentElement.label : '';
    if (group !== lastGroup) { lastGroup = group; if (group) html += `<div class="ux-cs-group">${esc(group)}</div>`; }
    const k = uxCsItems.length;
    uxCsItems.push(opt);
    const on = opt.selected;
    html += `<button type="button" role="option" class="ux-cs-option${on ? ' on' : ''}${k === uxCsActive ? ' active' : ''}" data-k="${k}"${opt.disabled ? ' disabled' : ''}>${esc(T(text) || ' ')}${on ? uxIcon('check', 'ux-cs-check') : ''}</button>`;
  }
  list.innerHTML = html || `<em>${esc(T('Nothing matches.'))}</em>`;
}
function uxCsOpen(sel) {
  if (uxCsSelect === sel && !uxCs.hidden) { uxCsClose(true); return; }
  uxCsClose();
  uxHideTip();
  uxCsSelect = sel;
  sel.classList.add('ux-cs-open');
  const many = sel.options.length > 9;
  uxCs.innerHTML = `${many ? `<input type="search" class="ux-cs-filter" placeholder="${esc(T('Type to filter…'))}" autocomplete="off" spellcheck="false">` : ''}<div class="ux-cs-items"></div>`;
  uxCsActive = Math.max(0, sel.selectedIndex);
  uxCsRender();
  uxCs.hidden = false;
  const r = sel.getBoundingClientRect();
  const w = Math.max(r.width, 150);
  uxCs.style.minWidth = `${w}px`;
  uxCs.style.maxWidth = `${Math.max(w, 320)}px`;
  const h = Math.min(uxCs.scrollHeight, 320);
  const below = innerHeight - r.bottom - 8, above = r.top - 8;
  uxCs.style.maxHeight = `${Math.max(120, Math.min(320, below >= h || below >= above ? below : above))}px`;
  const realH = uxCs.offsetHeight;
  uxCs.style.left = `${Math.max(6, Math.min(r.left, innerWidth - uxCs.offsetWidth - 6))}px`;
  uxCs.style.top = `${below >= realH || below >= above ? r.bottom + 2 : r.top - realH - 2}px`;
  uxCs.querySelector('.ux-cs-option.on, .ux-cs-option.active')?.scrollIntoView({ block: 'nearest' });
  const filter = uxCs.querySelector('.ux-cs-filter');
  if (filter) {
    filter.addEventListener('input', () => { uxCsActive = 0; uxCsRender(filter.value); });
    filter.addEventListener('keydown', uxCsKeys);
    requestAnimationFrame(() => filter.focus({ preventScroll: true }));
  }
}
function uxCsChoose(k) {
  const opt = uxCsItems[k], sel = uxCsSelect;
  if (!opt || opt.disabled || !sel) return;
  uxCsClose(true);
  if (sel.value === opt.value && opt.selected) return;
  sel.value = opt.value;
  sel.dispatchEvent(new Event('input', { bubbles: true }));
  sel.dispatchEvent(new Event('change', { bubbles: true }));
}
function uxCsKeys(e) {
  if (uxCs.hidden) return;
  const n = uxCsItems.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); e.stopPropagation();
    uxCsActive = n ? (uxCsActive + (e.key === 'ArrowDown' ? 1 : -1) + n) % n : -1;
    uxCs.querySelectorAll('.ux-cs-option').forEach(b => b.classList.toggle('active', Number(b.dataset.k) === uxCsActive));
    uxCs.querySelector('.ux-cs-option.active')?.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); uxCsChoose(uxCsActive); }
  else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); uxCsClose(true); }
}
uxCs.addEventListener('mousedown', (e) => { if (!e.target.closest('.ux-cs-filter')) e.preventDefault(); });
// a press anywhere else closes the list (pointerdown in capture: the scene may swallow the mouse events)
document.addEventListener('pointerdown', (e) => { if (!uxCs.hidden && !uxCs.contains(e.target) && !(uxCsSelect && uxCsSelect.contains(e.target))) uxCsClose(); }, true);
uxCs.addEventListener('click', (e) => { const b = e.target.closest('.ux-cs-option'); if (b) uxCsChoose(Number(b.dataset.k)); });
// open ours instead of the browser's (the select itself stays: its look, its value, everything that reads it)
document.addEventListener('mousedown', (e) => {
  const sel = e.target.closest?.('select');
  if (!sel) { if (!uxCs.contains(e.target)) uxCsClose(); return; }
  if (uxCsSkip(sel) || e.button !== 0) return;
  e.preventDefault();
  sel.focus({ preventScroll: true });
  uxCsOpen(sel);
}, true);
document.addEventListener('touchend', (e) => {
  const sel = e.target.closest?.('select');
  if (!sel || uxCsSkip(sel)) return;
  e.preventDefault();
  uxCsOpen(sel);
}, { capture: true, passive: false });
document.addEventListener('keydown', (e) => {
  if (!uxCs.hidden && uxCsSelect && document.activeElement === uxCsSelect) { uxCsKeys(e); if (e.defaultPrevented) return; }
  const sel = e.target;
  if (sel?.tagName !== 'SELECT' || uxCsSkip(sel) || !uxCs.hidden) return;
  if (e.key === ' ' || e.key === 'Enter' || (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp'))) { e.preventDefault(); uxCsOpen(sel); }
}, true);
window.addEventListener('resize', () => uxCsClose());
document.addEventListener('scroll', (e) => { if (!uxCs.contains(e.target)) uxCsClose(); }, true);

// ── The project's own suggestion list for text fields with a <datalist> (fonts, block ids…) ──
// The field's `list` moves to data-ux-list, so the browser never shows its own popup.
const uxDl = document.createElement('div');
uxDl.className = 'ux-cs-list ux-dl-list';
uxDl.hidden = true;
uxDl.setAttribute('role', 'listbox');
uxDl.innerHTML = '<div class="ux-cs-items"></div>';
document.body.appendChild(uxDl);
let uxDlInput = null, uxDlActive = -1, uxDlValues = [];
function uxDlConvert(root = document) {
  const els = root.matches?.('input[list]') ? [root] : [...(root.querySelectorAll?.('input[list]') || [])];
  for (const el of els) { el.dataset.uxList = el.getAttribute('list'); el.removeAttribute('list'); el.setAttribute('autocomplete', 'off'); }
}
uxDlConvert();
new MutationObserver((muts) => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) uxDlConvert(n); })
  .observe(document.body, { childList: true, subtree: true });
function uxDlClose() { if (uxDl.hidden) return; uxDl.hidden = true; uxDlInput = null; }
function uxDlRender(filter) {
  const dl = uxDlInput && document.getElementById(uxDlInput.dataset.uxList);
  const q = String(filter || '').trim().toLowerCase();
  const all = dl ? [...dl.options].map(o => o.value).filter(Boolean) : [];
  uxDlValues = all.filter(v => !q || v.toLowerCase().includes(q));
  const cur = uxDlInput?.value.trim();
  uxDl.querySelector('.ux-cs-items').innerHTML = uxDlValues.map((v, k) => `<button type="button" role="option" class="ux-cs-option${v === cur ? ' on' : ''}${k === uxDlActive ? ' active' : ''}" data-k="${k}">${esc(v)}${v === cur ? uxIcon('check', 'ux-cs-check') : ''}</button>`).join('');
  return uxDlValues.length;
}
function uxDlOpen(input, filter = '') {
  uxCsClose();
  uxDlInput = input;
  uxDlActive = -1;
  if (!uxDlRender(filter)) { uxDl.hidden = true; return; }
  uxDl.hidden = false;
  const r = input.getBoundingClientRect();
  const w = Math.max(r.width, 150);
  uxDl.style.minWidth = `${w}px`;
  uxDl.style.maxWidth = `${Math.max(w, 320)}px`;
  const below = innerHeight - r.bottom - 8, above = r.top - 8;
  uxDl.style.maxHeight = `${Math.max(120, Math.min(280, below >= 160 || below >= above ? below : above))}px`;
  const h = uxDl.offsetHeight;
  uxDl.style.left = `${Math.max(6, Math.min(r.left, innerWidth - uxDl.offsetWidth - 6))}px`;
  uxDl.style.top = `${below >= h || below >= above ? r.bottom + 2 : r.top - h - 2}px`;
  uxDl.querySelector('.ux-cs-option.on')?.scrollIntoView({ block: 'nearest' });
}
function uxDlChoose(k) {
  const v = uxDlValues[k], input = uxDlInput;
  if (v == null || !input) return;
  uxDlClose();
  if (input.value === v) return;
  input.value = v;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
const uxDlField = (el) => el?.tagName === 'INPUT' && el.dataset?.uxList ? el : null;
// a click on the field shows every choice; typing narrows them down
document.addEventListener('mousedown', (e) => { const f = uxDlField(e.target); if (f && e.button === 0) uxDlOpen(f); else if (!uxDl.contains(e.target)) uxDlClose(); }, true);
document.addEventListener('input', (e) => { const f = uxDlField(e.target); if (f && e.isTrusted) uxDlOpen(f, f.value); }, true);
document.addEventListener('focusout', (e) => { if (uxDlField(e.target) === uxDlInput) uxDlClose(); }, true);
uxDl.addEventListener('mousedown', (e) => e.preventDefault()); // the field keeps its focus
uxDl.addEventListener('click', (e) => { const b = e.target.closest('.ux-cs-option'); if (b) uxDlChoose(Number(b.dataset.k)); });
document.addEventListener('keydown', (e) => {
  const f = uxDlField(e.target);
  if (!f) return;
  const n = uxDlValues.length;
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && (uxDl.hidden || uxDlInput !== f)) { e.preventDefault(); uxDlOpen(f); return; }
  if (uxDl.hidden || uxDlInput !== f) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); e.stopPropagation();
    uxDlActive = n ? (uxDlActive + (e.key === 'ArrowDown' ? 1 : -1) + n) % n : -1;
    uxDl.querySelectorAll('.ux-cs-option').forEach(b => b.classList.toggle('active', Number(b.dataset.k) === uxDlActive));
    uxDl.querySelector('.ux-cs-option.active')?.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && uxDlActive >= 0) { e.preventDefault(); e.stopPropagation(); uxDlChoose(uxDlActive); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); uxDlClose(); }
  else if (e.key === 'Tab' || e.key === 'Enter') uxDlClose();
}, true);
window.addEventListener('resize', () => uxDlClose());
document.addEventListener('scroll', (e) => { if (!uxDl.contains(e.target)) uxDlClose(); }, true);

// ── Top bar and editor header: icons ─────────────────────────────────────────
// A button keeps its words (screen readers, the tooltip, "icons + text"); the icon follows them.
function uxIconize(btn, iconFor, labelFor = (t) => t) {
  if (!btn || btn.dataset.uxIconized) return;
  btn.dataset.uxIconized = '1';
  let rendering = false;
  const render = () => {
    const raw = btn.dataset.uxRaw ?? btn.textContent.trim();
    const label = labelFor(raw);
    rendering = true;
    btn.innerHTML = `${uxIcon(iconFor(raw))}<span class="ux-btn-label">${esc(T(label))}</span>`;
    btn.setAttribute('aria-label', T(label));
    if (!btn.getAttribute('data-help')) btn.setAttribute('data-help', T(label));
    rendering = false;
  };
  btn.dataset.uxRaw = btn.textContent.trim();
  render();
  new MutationObserver(() => {
    if (rendering) return;
    // the page changed the words (Mute → Sound…): take them, put the icon back
    const words = [...btn.childNodes].filter(n => n.nodeType === 3 || !n.classList?.contains('ux-ico')).map(n => n.textContent).join('').trim();
    if (btn.querySelector(':scope > .ux-ico') && btn.querySelector(':scope > .ux-btn-label')?.textContent === T(labelFor(btn.dataset.uxRaw))) return;
    btn.dataset.uxRaw = words || btn.dataset.uxRaw;
    render();
  }).observe(btn, { childList: true, characterData: true, subtree: true });
  btn.classList.add('ux-iconized');
}
const $id = (id) => document.getElementById(id);
uxIconize($id('editorToggle'), () => 'pencil', () => 'Editor');
uxIconize($id('reloadButton'), () => 'restart');
uxIconize($id('muteButton'), (t) => (/sound|sonido/i.test(t) ? 'volumeX' : 'volume'), (t) => (/sound/i.test(t) ? 'Sound off (click for sound)' : 'Mute'));
uxIconize($id('skipButton'), () => 'skip');
uxIconize($id('sceneNewBtn'), () => 'plus', () => 'New');
uxIconize($id('sceneGalleryBtn'), () => 'grid', () => 'All scenes');
uxIconize($id('atmosphereBtn'), () => 'butterfly', () => 'Atmosphere');
for (const id of ['reloadButton', 'muteButton', 'skipButton', 'sceneNewBtn', 'sceneGalleryBtn', 'atmosphereBtn', 'editorToggle']) $id(id)?.classList.add('ux-bar-btn');
// the page language: a flag button instead of a dropdown (its menu is the project's own list)
const UX_FLAGS = {
  es: '<rect width="30" height="20" fill="#c60b1e"/><rect y="5" width="30" height="10" fill="#ffc400"/>',
  en: '<rect width="30" height="20" fill="#012169"/><path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.6"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6.5"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="3.6"/>',
  fr: '<rect width="30" height="20" fill="#fff"/><rect width="10" height="20" fill="#0055a4"/><rect x="20" width="10" height="20" fill="#ef4135"/>',
  de: '<rect width="30" height="20" fill="#ffce00"/><rect width="30" height="13.3" fill="#dd0000"/><rect width="30" height="6.7" fill="#000"/>',
  it: '<rect width="30" height="20" fill="#fff"/><rect width="10" height="20" fill="#009246"/><rect x="20" width="10" height="20" fill="#ce2b37"/>',
  pt: '<rect width="30" height="20" fill="#ff0000"/><rect width="12" height="20" fill="#006600"/><circle cx="12" cy="10" r="3.6" fill="#ffcc00"/>',
  ca: '<rect width="30" height="20" fill="#fcdd09"/><path d="M0 3.3h30M0 7.8h30M0 12.2h30M0 16.7h30" stroke="#da121a" stroke-width="2.2"/>'
};
function uxFlag(code) {
  const f = UX_FLAGS[String(code || '').toLowerCase().slice(0, 2)];
  return f ? `<svg class="ux-flag" viewBox="0 0 30 20" aria-hidden="true">${f}</svg>` : `<span class="ux-flag ux-flag-code">${esc(String(code || '?').toUpperCase().slice(0, 2))}</span>`;
}
state.uxFlag = uxFlag;
{
  const sel = $id('languageSelect');
  if (sel) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'languageFlagBtn';
    btn.className = 'ux-bar-btn ux-iconized';
    btn.setAttribute('aria-haspopup', 'listbox');
    sel.after(btn);
    sel.classList.add('ux-lang-native');
    const menu = document.createElement('div');
    menu.className = 'ux-cs-list ux-flag-menu';
    menu.hidden = true;
    document.body.appendChild(menu);
    const sync = () => {
      const opt = sel.selectedOptions?.[0];
      btn.innerHTML = uxFlag(sel.value);
      const name = opt?.textContent?.trim() || sel.value;
      btn.dataset.help = `${T('Language')}: ${name}`;
      btn.setAttribute('aria-label', `${T('Language')}: ${name}`);
    };
    const close = () => { menu.hidden = true; };
    const open = () => {
      menu.innerHTML = `<div class="ux-cs-items">${[...sel.options].map(o => `<button type="button" role="option" class="ux-cs-option${o.value === sel.value ? ' on' : ''}" data-v="${esc(o.value)}">${uxFlag(o.value)}<span>${esc(o.textContent)}</span>${o.value === sel.value ? uxIcon('check', 'ux-cs-check') : ''}</button>`).join('')}</div>`;
      menu.hidden = false;
      const r = btn.getBoundingClientRect();
      menu.style.left = `${Math.max(6, Math.min(r.left, innerWidth - menu.offsetWidth - 6))}px`;
      menu.style.top = `${r.bottom + 4}px`;
    };
    btn.addEventListener('click', (e) => { e.stopPropagation(); if (menu.hidden) open(); else close(); });
    menu.addEventListener('click', (e) => {
      const o = e.target.closest('[data-v]');
      if (!o) return;
      close();
      if (o.dataset.v === sel.value) return;
      sel.value = o.dataset.v;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
    });
    document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== btn && !btn.contains(e.target)) close(); }, true);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { e.stopPropagation(); close(); } }, true);
    sel.addEventListener('change', sync);
    new MutationObserver(sync).observe(sel, { childList: true });
    sync();
  }
}
{
  const icon = document.querySelector('#sceneSelectTrigger .scene-icon');
  if (icon) icon.innerHTML = uxIcon('layers');
  const chev = document.querySelector('#sceneSelectTrigger .scene-select-chevron');
  if (chev) chev.innerHTML = uxIcon('chevronDown');
}
// editor header: Freeze / Auto update as icon toggles (Settings → Top bar), search, export, settings
const uxHeader = editorPanel.querySelector('header');
const uxHeaderTitle = uxHeader.querySelector(':scope > span');
uxHeader.classList.add('ux-header');
function uxMirrorToggle(input, icon, label, help) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ux-hdr-toggle';
  btn.dataset.help = help;
  btn.innerHTML = `${uxIcon(icon)}<span class="ux-btn-label">${esc(T(label))}</span>`;
  const sync = () => { btn.setAttribute('aria-pressed', String(input.checked)); btn.classList.toggle('on', input.checked); };
  btn.addEventListener('click', () => { input.checked = !input.checked; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); sync(); });
  input.addEventListener('change', sync);
  const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked');
  Object.defineProperty(input, 'checked', { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); sync(); } });
  sync();
  input.closest('label')?.classList.add('ux-hdr-text-toggle');
  return btn;
}
const uxFreezeBtn = uxMirrorToggle(pauseInput, 'pause', 'Freeze', 'Freeze: stop the physics while you edit (the letters stay where they are).');
uxFreezeBtn.dataset.helpDemo = 'toggles';
const uxAutoBtn = uxMirrorToggle(autoReloadHeader, 'refresh', 'Auto update', 'Auto update: a change that needs a restart (↻) restarts the piece by itself.');
const uxExportBtn = document.createElement('button');
uxExportBtn.type = 'button';
uxExportBtn.className = 'ux-hdr-btn';
uxExportBtn.innerHTML = `${uxIcon('export')}<span class="ux-btn-label">${esc(T('Export'))}</span>`;
uxExportBtn.dataset.help = 'Export & share: the scene as a file, a link, a backup of everything, the raw JSON…';
uxExportBtn.addEventListener('click', () => (state.uxOpenExport ? state.uxOpenExport() : rawToggle.click()));
const uxSettingsBtn = document.createElement('button');
uxSettingsBtn.type = 'button';
uxSettingsBtn.className = 'ux-hdr-btn ux-hdr-icon';
uxSettingsBtn.innerHTML = uxIcon('settings');
uxSettingsBtn.dataset.help = 'Settings: looks, keys, help, language, saving…';
uxSettingsBtn.addEventListener('click', () => uxOpenSettings());
rawToggle.classList.add('ux-raw-hidden');
editorCollapseToggle.innerHTML = uxIcon('chevronUp');
editorCollapseToggle.classList.add('ux-hdr-btn', 'ux-hdr-icon', 'ux-collapse');
uxHeader.insertBefore(uxFreezeBtn, rawToggle);
uxHeader.insertBefore(uxAutoBtn, rawToggle);
uxHeader.insertBefore(uxExportBtn, rawToggle);
uxHeader.insertBefore(uxSettingsBtn, editorCollapseToggle);
const uxUtilityCollapse = document.getElementById('utilityCollapseToggle');
if (uxUtilityCollapse) { uxUtilityCollapse.innerHTML = uxIcon('chevronUp'); uxUtilityCollapse.classList.add('ux-hdr-btn', 'ux-hdr-icon', 'ux-collapse'); }
function uxPlaceSearch() {
  const row = X.searchRow;
  if (!row) return;
  if (uxS.searchInBar) { if (row.parentElement !== uxHeader) uxHeader.insertBefore(row, uxFreezeBtn); row.classList.add('ux-search-bar'); }
  else if (row.parentElement === uxHeader) { editorTabs.before(row); row.classList.remove('ux-search-bar'); }
}
// tabs, sections and buttons get their icons
const UX_TAB_ICONS = { scene: 'layers', objects: 'shapes', content: 'type', behavior: 'zap' };
for (const b of editorTabs.querySelectorAll('button[data-tab]')) b.insertAdjacentHTML('afterbegin', uxIcon(UX_TAB_ICONS[b.dataset.tab] || 'dot', 'ux-tab-ico'));
const UX_TAB_HELP = {
  content: 'Content: the selected paragraph’s words, its note, and how it peels.',
  design: 'Design: how the selected paragraph looks — colour, font, illustration, shape, text on a path, chat message.',
  behavior: 'Behavior: what the selected paragraph does — dynamics, events, timed button, and everything you can add to it.',
  scene: 'Scene: the whole page (colour, spacing, how paragraphs come in) and scene-wide mechanics.'
};
for (const b of editorTabs.querySelectorAll('button[data-tab]')) if (!b.dataset.help && UX_TAB_HELP[b.dataset.tab]) b.dataset.help = UX_TAB_HELP[b.dataset.tab];
const UX_SECTION_ICONS = {
  peel: 'scissors', dynamics: 'activity', color: 'palette', illustration: 'image', 'chat bubble': 'chat', modifiers: 'sliders',
  'events & effects': 'zap', page: 'file', 'force fields': 'wind', 'ties & knots': 'link', 'tangled lines': 'shuffle',
  'ingrown lines': 'sprout', tapeworm: 'worm', 'telephone mast': 'tower', spaghetti: 'pot', staircase: 'stairs', zipper: 'zipper', 'object scene': 'shapes', 'properties & actions': 'move', 'preview peeling': 'play',
  'steps (undo list)': 'list', options: 'settings', 'procedural generation & bulk import': 'upload', 'history snapshots': 'clock',
  'paragraphs': 'list', 'paragraph styles': 'brush', 'events timeline': 'timeline', 'problems': 'alert', 'author note': 'note'
};
function uxSectionIcons(root = document) {
  for (const s of root.querySelectorAll('.editor-section > summary:not([data-ux-ico])')) {
    const name = (s.textContent || '').trim().toLowerCase();
    const icon = UX_SECTION_ICONS[name];
    if (!icon) continue;
    s.dataset.uxIco = '1';
    s.insertAdjacentHTML('afterbegin', uxIcon(icon, 'ux-sum-ico'));
  }
}
uxSectionIcons();
const UX_BUTTON_ICONS = { editorUndo: 'undo', editorRedo: 'redo', blockAdd: 'plus', blockRemove: 'trash', editorReset: 'history', editorDownload: 'download', editorApply: 'play', copyBlockIdBtn: 'copy', breakPointAdd: 'scissors', peelPointAddLeft: 'plus', peelPointAddRight: 'plus', eventTriggerAdd: 'zap', chatAddIn: 'chat', chatAddOut: 'chat' };
for (const [id, icon] of Object.entries(UX_BUTTON_ICONS)) {
  const b = $id(id);
  if (!b || b.querySelector('.ux-ico')) continue;
  // the icon replaces arrows / symbols that were standing in for one (← Undo, Redo →, ⧉)
  for (const n of [...b.childNodes]) if (n.nodeType === 3) n.textContent = n.textContent.replace(/[←→⧉⎘↶↷]/g, '').replace(/\s+/g, ' ').trim();
  b.insertAdjacentHTML('afterbegin', uxIcon(icon, 'ux-btn-ico'));
  b.classList.add('ux-has-ico');
}
// the text-format row: icons (the name stays in the tooltip)
{
  const bb = { b: 'bold', i: 'italic', u: 'underline', s: 'strike', nopeel: 'lock', censor: 'eyeOff', peel: 'scissors', shake: 'shake', float: 'balloon' };
  const ids = { bbColorBtn: 'palette', bbGradientBtn: 'gradient', bbFontBtn: 'type', bbSizeBtn: 'size', bbUrlBtn: 'link' };
  for (const btn of document.querySelectorAll('.bbcode-toolbar button')) {
    const icon = bb[btn.dataset.bbWrap] || ids[btn.id];
    if (!icon) continue;
    btn.setAttribute('aria-label', btn.textContent.trim());
    btn.innerHTML = uxIcon(icon, 'ux-btn-ico');
    btn.classList.add('ux-icon-only');
  }
  const more = $id('bbMoreToggle');
  if (more) {
    const sync = () => { const open = more.closest('.bbcode-toolbar')?.classList.contains('expanded'); more.dataset.uxOpen = open ? '1' : ''; more.innerHTML = uxIcon(open ? 'less' : 'more', 'ux-btn-ico'); more.setAttribute('aria-label', open ? 'Fewer text tools' : 'More text tools'); };
    sync();
    more.classList.add('ux-icon-only');
    more.addEventListener('click', () => requestAnimationFrame(sync));
  }
}
// the scenes gallery: icons on its header buttons, a real × that sits in the middle
{
  const icons = { sceneGalleryVersions: 'history', sceneGalleryNew: 'plus', sceneGalleryAtmosphere: 'butterfly', sceneGalleryGenerate: 'camera' };
  for (const [id, icon] of Object.entries(icons)) {
    const el = $id(id);
    if (!el || el.querySelector('.ux-ico')) continue;
    el.insertAdjacentHTML('afterbegin', uxIcon(icon, 'ux-btn-ico'));
    el.classList.add('ux-has-ico');
  }
  const close = $id('sceneGalleryClose');
  if (close) { close.innerHTML = uxIcon('x', 'ux-btn-ico'); close.classList.add('ux-icon-only'); }
}
// glyph-only buttons become icon-only buttons (the words stay in the tooltip)
for (const [id, icon] of Object.entries({ saveLocaleBtn: 'save', addLocaleBtn: 'plus', copyBlockIdBtn: 'copy' })) {
  const btn = $id(id);
  if (!btn) continue;
  btn.setAttribute('aria-label', btn.title || btn.dataset.help || id);
  btn.innerHTML = uxIcon(icon, 'ux-btn-ico');
  btn.classList.add('ux-icon-only');
  btn.classList.remove('ux-has-ico');
  btn.dataset.uxAct = '1';
}
// every on/off switch in the editor gets the picture of what it turns on
const UX_CHECK_ICONS = {
  peelFromBeginningInput: 'play', persistPeelInput: 'save', reflowAnchorsInput: 'shrink', shrinkGapsInput: 'shrink', popGridInput: 'grid',
  motionOrbitInput: 'orbit', motionBuoyancyInput: 'balloon', motionLineLockInput: 'lineLock', drainEnabledInput: 'drain',
  drainDropsInput: 'droplet', drainBugsInput: 'bug', dragHintInput: 'hand', eraseCompletedInput: 'ghost', blockHiddenToggle: 'eyeOff',
  groupPeelRevealInput: 'layers', timedBtnEnabled: 'clock', shapeToggle: 'heart', shapeClipOverflow: 'scissors', textPathEnabled: 'curve',
  ringPathReverse: 'arrowLeft', chatEnabled: 'chat', chatTail: 'corner', fadeRevealInput: 'eye', stepParagraphsInput: 'list',
  compactFlowInput: 'rows', cablePullInput: 'move', cablePullLockY: 'lock', cablePullLockOnComplete: 'lock'
};
for (const [id, icon] of Object.entries(UX_CHECK_ICONS)) {
  const input = $id(id);
  if (!input) continue;
  const label = input.closest('label') || document.querySelector(`label[for="${id}"]`);
  if (!label || label.querySelector('.ux-chk-ico')) continue;
  if (input.parentElement === label) input.insertAdjacentHTML('afterend', uxIcon(icon, 'ux-chk-ico'));
  else label.insertAdjacentHTML('afterbegin', uxIcon(icon, 'ux-chk-ico'));
}
// small action buttons (in feature panels too, which re-render): + Add…, ×, Restart, Delete… get their icon
const UX_ACTION_RULES = [
  [/^\s*[×✕✖]\s*$/, 'x', true], [/^\s*\+\s*/, 'plus'], [/^\s*(restart|start again|reset|rebury)/i, 'restart'],
  [/^\s*(delete|remove)/i, 'trash'], [/^\s*duplicate/i, 'copy'], [/^\s*(add|new)\b/i, 'plus'], [/^\s*draw/i, 'pencil'],
  [/^\s*(erase|clear)/i, 'trash'], [/^\s*(download|export)/i, 'download'], [/^\s*(import|upload|load)/i, 'upload'], [/^\s*(generate)/i, 'sparkles'],
  [/^\s*(open)\b/i, 'link'], [/^\s*(copy)/i, 'copy'], [/^\s*(move)/i, 'move']
];
const UX_ACTION_SKIP = '.chat-react-pick, .peel-mode-trigger, .peel-mode-option, .ux-add-open, .ux-add-item, .ux-dice, .ux-hdr-btn, .ux-hdr-toggle, .ux-cs-option, .ux-step, #editorTabs button, .bbcode-toolbar button, .text-toolbar button, [data-bb], .ux-mini-btn, .ux-search-results button';
function uxIconizeActions(root = editorPanel) {
  for (const b of root.querySelectorAll('button:not([data-ux-act])')) {
    if (b.closest(UX_ACTION_SKIP) || b.matches(UX_ACTION_SKIP) || b.querySelector('svg, img')) continue;
    b.dataset.uxAct = '1';
    const text = b.textContent;
    const rule = UX_ACTION_RULES.find(([re]) => re.test(text));
    if (!rule) continue;
    const [re, icon, replace] = rule;
    if (replace) { if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.dataset.help || b.title || 'Remove'); b.innerHTML = uxIcon(icon, 'ux-btn-ico'); b.classList.add('ux-icon-only'); continue; }
    if (icon === 'plus') for (const n of [...b.childNodes]) if (n.nodeType === 3) { n.textContent = n.textContent.replace(/^\s*\+\s*/, ''); break; }
    b.insertAdjacentHTML('afterbegin', uxIcon(icon, 'ux-btn-ico'));
    b.classList.add('ux-has-ico');
  }
}
for (const root of [editorPanel, document.getElementById('editorUtilityPanel')].filter(Boolean)) {
  uxIconizeActions(root);
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; uxIconizeActions(root); }); }).observe(root, { childList: true, subtree: true });
}

// ── Settings window ──────────────────────────────────────────────────────────
// [icon, label, help, control, demo?]. Controls: {sw:key} switch, {seg:key, opts:[[value,label],…]},
// {act:[label, fn]} button, {html:fn} anything.
function uxSettingsSections() {
  const seg = (key, opts) => ({ seg: key, opts });
  return [
    { id: 'look', icon: 'palette', title: 'Appearance', rows: [
      ['theme', 'Theme', 'The colours of the editor (never the scene).', seg('theme', Object.entries(UX_THEMES).map(([k, v]) => [k, v.label])), 'theme'],
      ['brush', 'Accent', 'The colour of the active tab, switches, dots and handles.', { html: uxAccentPicker }],
      ['type', 'Interface font', 'The letters of labels and buttons.', seg('uiFont', [['serif', 'Serif'], ['sans', 'Sans'], ['mono', 'Mono']])],
      ['size', 'Size', 'How big the editor’s text and controls are.', seg('uiSize', [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']])],
      ['rows', 'Density', 'Compact fits more rows on screen.', seg('density', [['comfortable', 'Comfortable'], ['compact', 'Compact']]), 'compact'],
      ['dashed', 'Solid panels', 'Panels you can’t see the scene through.', { sw: 'solid' }],
      ['corner', 'Rounded corners', 'Softer corners on panels and menus.', { sw: 'rounded' }],
      ['sparkles', 'Animations', 'Little movements: menus, flashes, the found-setting glow.', { sw: 'anim' }],
      ['shapes', 'Icons beside names', 'Icons next to tabs, sections and buttons that already have a name.', { sw: 'icons' }]
    ] },
    { id: 'bar', icon: 'monitor', title: 'Top bar', rows: [
      ['snowflake', 'Freeze & Auto update', 'Show them as icons, as words with a box, or both.', seg('toggleStyle', [['icons', 'Icons'], ['both', 'Icons + text'], ['text', 'Text']]), 'toggles'],
      ['restart', 'Restart, Mute, Skip…', 'The buttons at the top of the page: icons, icons with words, or words.', seg('barButtons', [['icons', 'Icons'], ['both', 'Icons + text'], ['text', 'Text']])],
      ['search', 'Search in the bar', 'Put “Find a setting” next to Freeze instead of above the tabs.', { sw: 'searchInBar' }],
      ['activity', 'Debug badge', 'The small fps / memory badge at the bottom left.', { sw: 'debugBadge' }]
    ] },
    { id: 'edit', icon: 'pencil', title: 'Editing', rows: [
      ['pointer', 'Click a paragraph to select it', 'Click any paragraph on the page to edit it.', { sw: 'clickPick' }, 'pick'],
      ['cursor', 'Double-click to type in place', 'Double-click a paragraph to type its text right where it sits.', { sw: 'dblEdit' }, 'dbl'],
      ['target', 'Handles on the page', 'Seams, peel starts, orbit centre, drain hole, magnets: drag them on the page.', { sw: 'handles' }, 'handles'],
      ['ruler', 'Snap when moving', 'Moving a paragraph snaps to the others’ edges and centres (hold Alt to move freely).', { sw: 'snap' }, 'snap'],
      ['layers', 'Shift-click selects several', 'Shift-click paragraphs (on the page or in the list) to change them together.', { sw: 'multiSelect' }, 'multi'],
      ['hash', 'BBCode in colour', 'Tint the [tags] in the Text box.', { sw: 'bbColour' }, 'bbcode'],
      ['sliders', 'Number field fill', 'A faint bar shows where a number sits in its range.', { sw: 'numFill' }, 'numfill'],
      ['chevronUp', 'Fold sections not in use', 'When you pick a paragraph, sections it doesn’t use fold away.', { sw: 'collapseUnused' }],
      ['palette', 'Colour picker', 'What a colour swatch opens: the simple picker, or the one with every notation and wide colours.', seg('colourMode', [['normal', 'Normal picker'], ['advanced', 'Advanced picker']])]
    ] },
    { id: 'marks', icon: 'flag', title: 'Hints & marks', rows: [
      ['dot', 'Dots on section titles', 'A dot when something in the section is on for this paragraph.', { sw: 'sectionDots' }, 'dots'],
      ['dot', 'Changed-field dots', 'A gold dot after a label that differs from the original; right-click to put it back.', { sw: 'changedDots' }, 'changed'],
      ['restart', '↻ restart marks', 'Marks the fields that restart the piece when changed.', { sw: 'restartMarks' }, 'restart'],
      ['hash', 'Peel order on the page', 'Faint numbers show the order the selected paragraph peels in.', { sw: 'peelOrder' }, 'order'],
      ['scissors', 'Preview peel modes on hover', 'Hovering a peel mode draws its path over the paragraph.', { sw: 'peelPreviewHover' }],
      ['alert', 'Problems badge', 'A count of problems found in the scene, in the top bar.', { sw: 'healthBadge' }],
      ['note', 'Note marks on the page', 'A small mark next to paragraphs that have an author note.', { sw: 'noteMarks' }]
    ] },
    { id: 'help', icon: 'help', title: 'Help', rows: [
      ['info', 'Tooltips', 'When the explanations show up.', seg('tips', [['delay', 'After a moment'], ['instant', 'Right away'], ['off', 'Off']]), 'tips'],
      ['film', 'Pictures in tooltips', 'Some tooltips show a tiny moving picture of what the setting does.', { sw: 'tipDemos' }],
      ['help', 'Help button', 'A ? button: click it, then click anything to see what it does.', { sw: 'helpButton' }],
      ['book', 'How it works', 'Open the help mode now.', { act: ['Start', () => { uxCloseSettings(); state.uxHelpMode?.(true); }] }]
    ] },
    { id: 'lang', icon: 'globe', title: 'Language', rows: [
      ['langs', 'Editor language', 'The editor’s own words (the scene’s text has its own language menu).', seg('lang', [['en', 'English'], ['es', 'Español']])]
    ] },
    { id: 'keys', icon: 'keyboard', title: 'Shortcuts', rows: [
      ['keyboard', 'Keyboard shortcuts', 'Turn every shortcut on or off.', { sw: 'shortcuts' }, 'keys'],
      ['type', 'Single-key shortcuts', 'Letters alone (R, M, [, ]…). They never fire while you type in a field.', { sw: 'singleKeys' }],
      ['command', 'Command palette', 'Every action, setting, scene and paragraph, by typing.', { act: [`Open  ${uxKeyLabel('mod+k')}`, () => { uxCloseSettings(); uxOpenPalette(); }] }],
      [null, null, null, { html: uxShortcutList }]
    ] },
    { id: 'data', icon: 'save', title: 'Saving & data', rows: [
      ['history', 'Ask before going back to the original', 'Restart → Back to the original asks first (your version goes to History either way).', { sw: 'confirmOriginal' }],
      ['bell', 'Remind me to back up', 'Everything lives in this browser only. A gentle reminder to download a backup.', seg('backupReminder', [['weekly', 'Weekly'], ['monthly', 'Monthly'], ['never', 'Never']])],
      ['archive', 'Back up everything', 'One file with all your scenes, History and settings.', { act: ['Download backup', () => state.uxBackupAll?.()] }],
      ['upload', 'Restore a backup', 'Bring back a backup file (what’s here now is backed up first).', { act: ['Choose file…', () => state.uxRestoreBackup?.()] }],
      ['trash', 'Recover deleted scenes', 'Scenes and versions you replaced or reset, kept for a while.', { act: ['Open…', () => { uxCloseSettings(); state.uxOpenTrash?.(); }] }],
      ['trash', 'Keep deleted scenes for', 'How long replaced versions stay recoverable.', seg('trashDays', [[7, '7 days'], [30, '30 days'], [365, 'A year']])]
    ] },
    { id: 'preview', icon: 'phone', title: 'Preview & capture', rows: [
      ['phone', 'Phone size', 'The width of the phone preview.', seg('phoneWidth', [[360, '360'], [390, '390'], [430, '430']]), 'phone'],
      ['video', 'Recording', 'Frames per second for “Record a playthrough”.', seg('recordFps', [[24, '24'], [30, '30'], [60, '60']])],
      ['eyeOff', 'Hide the interface while recording', 'Record only the scene, without buttons and panels.', { sw: 'recordHideUI' }]
    ] },
    { id: 'about', icon: 'info', title: 'About', rows: [
      ['info', 'PeelType editor', 'Settings are kept in this browser.', { html: () => `<span class="ux-set-note">v${esc((window.PEELTYPE_MAIN || '').split('v=')[1] || '')}</span>` }],
      ['restart', 'Reset settings', 'Every setting back to how it was (your scenes are not touched).', { act: ['Reset', () => { uxS = { ...UX_DEFAULTS }; try { localStorage.setItem(UX_SETTINGS_KEY, JSON.stringify(uxS)); } catch {} uxApplySettings(); uxRenderSettings(); for (const fn of uxSettingListeners) { try { fn('*'); } catch {} } }] }]
    ] }
  ];
}
function uxAccentPicker() {
  return `<div class="ux-accents">${Object.entries(UX_ACCENTS).map(([k, c]) => `<button type="button" class="ux-accent${uxS.accent === k ? ' on' : ''}" data-accent="${k}" data-help="${k === 'theme' ? T('The theme’s own') : esc(k[0].toUpperCase() + k.slice(1))}" style="--c:${c || 'var(--ux-theme-accent, #1f6f52)'}">${k === 'theme' ? 'A' : ''}</button>`).join('')}</div>`;
}
const uxSettingsEl = document.createElement('div');
uxSettingsEl.className = 'ux-settings-wrap';
uxSettingsEl.hidden = true;
uxSettingsEl.innerHTML = `<div class="ux-settings" role="dialog" aria-modal="true" aria-label="Settings">
  <nav class="ux-set-nav"></nav>
  <div class="ux-set-main"><div class="ux-set-head"><b>${esc(T('Settings'))}</b><input type="search" class="ux-set-filter" placeholder="${esc(T('Find a setting…'))}" autocomplete="off" spellcheck="false"><button type="button" class="ux-set-close" data-help="Close (Esc)">${uxIcon('x')}</button></div><div class="ux-set-body"></div></div>
</div>`;
document.body.appendChild(uxSettingsEl);
const uxSetNav = uxSettingsEl.querySelector('.ux-set-nav');
const uxSetBody = uxSettingsEl.querySelector('.ux-set-body');
const uxSetFilter = uxSettingsEl.querySelector('.ux-set-filter');
let uxSetPicked = null;
function uxRenderSettings() {
  const sections = uxSettingsSections();
  const q = uxSetFilter.value.trim().toLowerCase();
  uxSetNav.innerHTML = sections.map(s => `<button type="button" data-sec="${s.id}">${uxIcon(s.icon)}<span>${esc(T(s.title))}</span></button>`).join('');
  uxSetBody.innerHTML = sections.map(s => {
    const rows = s.rows.filter(r => !q || `${r[1] || ''} ${r[2] || ''} ${T(r[1] || '')} ${T(r[2] || '')} ${s.title}`.toLowerCase().includes(q) || (!r[1] && s.id === 'keys' && q));
    if (!rows.length) return '';
    return `<section data-sec="${s.id}"><div class="ux-set-sec">${esc(T(s.title))}</div>${rows.map(([icon, label, help, ctl, demo]) => {
      if (!label) return ctl.html(q);
      const head = `<span class="ux-set-lab">${uxIcon(icon)}<span>${esc(T(label))}</span></span>`;
      const tip = ` data-help="${esc(help)}"${demo ? ` data-help-demo="${demo}"` : ''}`;
      if (ctl.sw) return `<button type="button" class="ux-set-row ux-set-switch${uxS[ctl.sw] ? ' on' : ''}" data-sw="${ctl.sw}"${tip}>${head}<span class="ux-sw"></span></button>`;
      if (ctl.seg) return `<div class="ux-set-row"${tip}>${head}<span class="ux-seg">${ctl.opts.map(([v, l]) => `<button type="button" data-seg="${ctl.seg}" data-v="${esc(v)}" class="${String(uxS[ctl.seg]) === String(v) ? 'on' : ''}">${esc(T(l))}</button>`).join('')}</span></div>`;
      if (ctl.act) return `<div class="ux-set-row"${tip}>${head}<button type="button" class="ux-set-act" data-act="${esc(label)}">${esc(T(ctl.act[0]))}</button></div>`;
      if (ctl.html) return `<div class="ux-set-row"${tip}>${head}${ctl.html()}</div>`;
      return '';
    }).join('')}</section>`;
  }).join('') || `<p class="ux-set-empty">${esc(T('Nothing matches.'))}</p>`;
  uxSetSpy();
}
function uxSetSpy() {
  const secs = [...uxSetBody.querySelectorAll('section[data-sec]')];
  let on = secs[0]?.dataset.sec;
  if (uxSetPicked) on = uxSetPicked;
  else {
    const top = uxSetBody.scrollTop + 30;
    for (const s of secs) if (s.offsetTop <= top) on = s.dataset.sec;
    if (uxSetBody.scrollTop + uxSetBody.clientHeight >= uxSetBody.scrollHeight - 2) on = secs[secs.length - 1]?.dataset.sec;
  }
  uxSetNav.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.sec === on); b.classList.toggle('dim', !secs.some(s => s.dataset.sec === b.dataset.sec)); });
}
uxSetBody.addEventListener('scroll', uxSetSpy, { passive: true });
for (const ev of ['wheel', 'touchmove']) uxSetBody.addEventListener(ev, () => { uxSetPicked = null; }, { passive: true });
uxSetNav.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sec]');
  if (!b) return;
  const sec = uxSetBody.querySelector(`section[data-sec="${b.dataset.sec}"]`);
  if (!sec) return;
  uxSetPicked = b.dataset.sec;
  uxSetBody.scrollTo({ top: Math.max(0, sec.offsetTop - 4), behavior: uxS.anim ? 'smooth' : 'auto' });
  uxSetSpy();
});
uxSetFilter.addEventListener('input', () => { uxSetPicked = null; uxRenderSettings(); });
uxSettingsEl.addEventListener('click', (e) => {
  if (e.target === uxSettingsEl || e.target.closest('.ux-set-close')) { uxCloseSettings(); return; }
  const sw = e.target.closest('[data-sw]');
  if (sw) { uxSet(sw.dataset.sw, !uxS[sw.dataset.sw]); sw.classList.toggle('on', !!uxS[sw.dataset.sw]); return; }
  const sg = e.target.closest('[data-seg]');
  if (sg) {
    const cur = uxS[sg.dataset.seg];
    const v = typeof cur === 'number' ? Number(sg.dataset.v) : sg.dataset.v;
    uxSet(sg.dataset.seg, v);
    sg.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === sg));
    if (sg.dataset.seg === 'lang') uxRenderSettings();
    return;
  }
  const ac = e.target.closest('[data-accent]');
  if (ac) { uxSet('accent', ac.dataset.accent); uxSettingsEl.querySelectorAll('[data-accent]').forEach(b => b.classList.toggle('on', b === ac)); return; }
  const act = e.target.closest('[data-act]');
  if (act) {
    const row = uxSettingsSections().flatMap(s => s.rows).find(r => r[1] === act.dataset.act);
    row?.[3]?.act?.[1]?.();
    return;
  }
  const key = e.target.closest('[data-key-id]');
  if (key) { uxRebind(key); return; }
  const kreset = e.target.closest('[data-keys-reset]');
  if (kreset) { uxSet('keys', {}); uxRenderSettings(); }
});
function uxOpenSettings(sectionId) {
  uxSettingsEl.hidden = false;
  uxSetFilter.value = '';
  uxSetPicked = null;
  uxRenderSettings();
  if (sectionId) requestAnimationFrame(() => uxSetNav.querySelector(`[data-sec="${sectionId}"]`)?.click());
  requestAnimationFrame(() => uxSetFilter.focus({ preventScroll: true }));
}
function uxCloseSettings() { uxSettingsEl.hidden = true; uxRebindCancel(); }
state.uxOpenSettings = uxOpenSettings;
document.addEventListener('keydown', (e) => {
  if (uxSettingsEl.hidden || e.key !== 'Escape' || uxRebinding) return;
  if (!uxCs.hidden) return;
  e.preventDefault(); e.stopPropagation(); uxCloseSettings();
}, true);

// ── Keyboard shortcuts ───────────────────────────────────────────────────────
// Rules: a shortcut never fires while you type in a field (except a few ⌘ ones that can't
// mean anything there, like the palette); single letters only work with the editor open.
// `builtin` ones belong to older code and are listed only (they can't be moved).
const ux = (fn) => (...a) => { try { return fn(...a); } catch (e) { console.warn('shortcut:', e); } };
const clickId = (id) => ux(() => $id(id)?.click());
const tab = (t) => ux(() => { if (!editorIsOpen()) toggleEditor(true); setEditorTab(t); });
const needEditor = (fn) => ux(() => { if (!editorIsOpen()) toggleEditor(true); fn(); });
function uxSelectRelative(d) {
  const blocks = getEditableBlocks(getMutableConfigFromEditor());
  const next = Math.max(0, Math.min(blocks.length - 1, selectedBlockIdx + d));
  if (next !== selectedBlockIdx) X.selectBlock?.(next);
}
function uxSwitchScene(d) {
  const keys = [...sceneSelect.options].map(o => o.value).filter(Boolean);
  const i = keys.indexOf(sceneSelect.value);
  const next = keys[(i + d + keys.length) % keys.length];
  if (next) loadScene(next);
}
function uxFoldAll(open) { for (const d of editorPanel.querySelectorAll('.editor-section')) if (!d.closest('.editor-tab-hidden') && !d.classList.contains('special-empty')) d.open = open; }
const UX_SHORTCUTS = [
  // anywhere
  { id: 'palette', keys: 'mod+k', group: 'General', label: 'Command palette', inText: true, any: true, run: () => uxOpenPalette() },
  { id: 'settings', keys: 'mod+,', group: 'General', label: 'Settings', inText: true, any: true, run: () => uxOpenSettings() },
  { id: 'shortcutList', keys: 'shift+/', group: 'General', label: 'Keyboard shortcuts', any: true, run: () => uxOpenSettings('keys') },
  { id: 'helpMode', keys: 'i', group: 'General', label: 'Help mode: click anything to see what it does', run: () => state.uxHelpMode?.() },
  { id: 'editor', keys: 'e', group: 'General', label: 'Open / close the editor', builtin: true },
  { id: 'hideUI', keys: 'h', group: 'General', label: 'Hide / show the interface', any: true, run: clickId('uiToggle') },
  { id: 'mute', keys: 'm', group: 'General', label: 'Sound on / off', any: true, run: clickId('muteButton') },
  { id: 'gallery', keys: 'g', group: 'General', label: 'All scenes (gallery)', any: true, run: clickId('sceneGalleryBtn') },
  { id: 'prevScene', keys: 'shift+[', group: 'General', label: 'Previous scene', any: true, run: () => uxSwitchScene(-1) },
  { id: 'nextScene', keys: 'shift+]', group: 'General', label: 'Next scene', any: true, run: () => uxSwitchScene(1) },
  { id: 'newScene', keys: 'alt+n', group: 'General', label: 'New scene…', any: true, run: clickId('sceneNewBtn') },
  { id: 'theme', keys: 'shift+t', group: 'General', label: 'Next editor theme', run: () => { const k = Object.keys(UX_THEMES); uxSet('theme', k[(k.indexOf(uxS.theme) + 1) % k.length]); showToast(`${T('Theme')}: ${T(UX_THEMES[uxS.theme].label)}`); } },
  { id: 'lang', keys: 'shift+l', group: 'General', label: 'Editor in English / Spanish', run: () => uxSet('lang', uxS.lang === 'es' ? 'en' : 'es') },
  // playing
  { id: 'replay', keys: 'r', group: 'Playing', label: 'Replay', any: true, run: () => X.replay?.({}) },
  { id: 'replayForget', keys: 'shift+r', group: 'Playing', label: 'Replay, forget my peeling', any: true, run: () => X.replay?.({ forget: true }) },
  { id: 'original', keys: '', group: 'Playing', label: 'Back to the original…', run: () => state.resetSceneToOriginal?.() },
  { id: 'skip', keys: 's', group: 'Playing', label: 'Skip / peel the next paragraph', any: true, run: clickId('skipButton') },
  { id: 'peelAll', keys: 'shift+p', group: 'Playing', label: 'Peel everything', run: () => $id('uxPreviewSection')?.querySelector('[data-ux-peel=all]')?.click() },
  { id: 'startOver', keys: '0', group: 'Playing', label: 'Start over (every letter back)', run: () => X.rebuildAndPeel?.(0) },
  { id: 'gravity', keys: 'f', group: 'Playing', label: 'Let everything fall', builtin: true },
  { id: 'altSkip', keys: 'alt+arrowright', group: 'Playing', label: 'Peel the current paragraph', builtin: true },
  { id: 'freeze', keys: 'alt+p', group: 'Playing', label: 'Freeze / unfreeze the physics', run: () => uxFreezeBtn.click() },
  { id: 'autoUpdate', keys: 'u', group: 'Playing', label: 'Auto update on / off', run: () => uxAutoBtn.click() },
  // tools (the toolbar on the page)
  { id: 'toolSelect', keys: 'v', group: 'Tools', label: 'Select tool', run: () => state.uxSetTool?.('select') },
  { id: 'toolPlay', keys: 'p', group: 'Tools', label: 'Play tool (use the scene as a reader)', run: () => state.uxSetTool?.('play') },
  { id: 'toolPlace', keys: 'shift+o', group: 'Tools', label: 'Place tool (the object library, in games)', run: () => state.uxSetTool?.('place') },
  { id: 'toolDraw', keys: 'd', group: 'Tools', label: 'Draw tool (parts in the Objects scene, ink lines elsewhere)', run: () => state.uxSetTool?.('draw') },
  { id: 'toolBrush', keys: 'shift+b', group: 'Tools', label: 'Brush tool (paint solid mass in the Objects scene)', run: () => state.uxSetTool?.('brush') },
  { id: 'toolErase', keys: 'shift+e', group: 'Tools', label: 'Erase tool (what was drawn by hand)', run: () => state.uxSetTool?.('erase') },
  { id: 'toolFill', keys: 'b', group: 'Tools', label: 'Fill tool (a drawn shape, or a space closed in)', run: () => state.uxSetTool?.('fill') },
  { id: 'toolPick', keys: 'c', group: 'Tools', label: 'Pick a colour tool (from the page)', run: () => state.uxSetTool?.('pick') },
  { id: 'mergeShapes', keys: 'shift+m', group: 'Tools', label: 'Merge shapes (the chosen drawn parts)', run: () => state.uxDxMerge?.() },
  { id: 'snap', keys: 'shift+s', group: 'Tools', label: 'Snapping on / off (parts in the Objects scene)', run: () => state.uxDxToggleSnap?.() },
  { id: 'allWires', keys: 'shift+w', group: 'Tools', label: 'Show every wire (parts in the Objects scene)', run: () => state.uxDxToggleWires?.() },
  { id: 'fitPage', keys: 'shift+1', group: 'Tools', label: 'Fit the page (after zooming the parts)', run: () => state.uxDxFitPage?.() },
  // editor
  { id: 'tabScene', keys: '1', group: 'Editor', label: 'Scene tab', run: tab('scene') },
  { id: 'tabObjects', keys: '2', group: 'Editor', label: 'Objects tab', run: tab('objects') },
  { id: 'tabContent', keys: '3', group: 'Editor', label: 'Text tab', run: tab('content') },
  { id: 'tabBehavior', keys: '4', group: 'Editor', label: 'Behavior tab', run: tab('behavior') },
  { id: 'search', keys: '/', group: 'Editor', label: 'Find a setting', builtin: true },
  { id: 'foldAll', keys: 'alt+[', group: 'Editor', label: 'Fold every section', run: () => uxFoldAll(false) },
  { id: 'unfoldAll', keys: 'alt+]', group: 'Editor', label: 'Unfold every section', run: () => uxFoldAll(true) },
  { id: 'collapse', keys: 'alt+c', group: 'Editor', label: 'Collapse / expand the editor', run: () => editorCollapseToggle.click() },
  { id: 'export', keys: 'mod+e', group: 'Editor', label: 'Export & share…', inText: true, run: () => uxExportBtn.click() },
  { id: 'save', keys: 'mod+s', group: 'Editor', label: 'Save + replay', inText: true, run: clickId('editorApply') },
  { id: 'undo', keys: 'mod+z', group: 'Editor', label: 'Undo', builtin: true },
  { id: 'redo', keys: 'mod+shift+z', group: 'Editor', label: 'Redo', builtin: true },
  { id: 'steps', keys: 'alt+z', group: 'Editor', label: 'Steps (undo list)', run: () => { const s = X.stepsSection; if (s) { s.open = true; X.revealElement?.(s.querySelector('summary')); } } },
  { id: 'share', keys: 'mod+shift+s', group: 'Editor', label: 'Copy a share link', inText: true, run: () => state.uxCopyShareLink?.() },
  { id: 'backup', keys: 'mod+shift+b', group: 'Editor', label: 'Back up everything', run: () => state.uxBackupAll?.() },
  { id: 'health', keys: 'x', group: 'Editor', label: 'Check the scene for problems', run: () => state.uxOpenHealth?.() },
  { id: 'phone', keys: '.', group: 'Editor', label: 'Phone preview', any: true, run: () => state.uxTogglePhone?.() },
  { id: 'peelOrder', keys: 'o', group: 'Editor', label: 'Show the peel order', run: () => uxSet('peelOrder', !uxS.peelOrder) },
  { id: 'timeline', keys: 't', group: 'Editor', label: 'Events timeline', run: () => state.uxOpenTimeline?.() },
  { id: 'record', keys: 'alt+r', group: 'Editor', label: 'Record a playthrough', any: true, run: () => state.uxRecord?.() },
  { id: 'thumbnail', keys: 'alt+t', group: 'Editor', label: 'Update this scene’s thumbnail', run: () => state.uxUpdateThumbnail?.() },
  // paragraphs
  { id: 'prevPara', keys: '[', group: 'Paragraphs', label: 'Previous paragraph', run: () => uxSelectRelative(-1) },
  { id: 'nextPara', keys: ']', group: 'Paragraphs', label: 'Next paragraph', run: () => uxSelectRelative(1) },
  { id: 'list', keys: 'l', group: 'Paragraphs', label: 'Paragraph list', run: () => state.uxOpenParagraphList?.() },
  { id: 'editText', keys: 'enter', group: 'Paragraphs', label: 'Type this paragraph’s text on the page', run: () => X.openInlineEditor?.(selectedBlockIdx) },
  { id: 'addPara', keys: 'n', group: 'Paragraphs', label: 'New paragraph after this one', run: clickId('blockAdd') },
  { id: 'dupPara', keys: 'mod+d', group: 'Paragraphs', label: 'Duplicate this paragraph', run: () => state.uxDuplicateParagraph?.() },
  { id: 'delPara', keys: 'mod+backspace', group: 'Paragraphs', label: 'Delete this paragraph (undoable)', run: clickId('blockRemove') },
  { id: 'moveUp', keys: 'alt+arrowup', group: 'Paragraphs', label: 'Move paragraph up', run: () => state.uxMoveParagraph?.(-1) },
  { id: 'moveDown', keys: 'alt+arrowdown', group: 'Paragraphs', label: 'Move paragraph down', run: () => state.uxMoveParagraph?.(1) },
  { id: 'addMenu', keys: 'a', group: 'Paragraphs', label: 'Add to this paragraph…', run: () => { tab('behavior')(); requestAnimationFrame(() => document.querySelector('#specialAddRow .ux-add-open')?.click()); } },
  { id: 'addScene', keys: 'shift+a', group: 'Paragraphs', label: 'Add to the scene…', run: () => { tab('scene')(); requestAnimationFrame(() => document.querySelector('#specialAddSceneRow .ux-add-open')?.click()); } },
  { id: 'copySettings', keys: 'mod+shift+c', group: 'Paragraphs', label: 'Copy this paragraph’s settings', run: () => state.uxCopyParagraphSettings?.() },
  { id: 'pasteSettings', keys: 'mod+shift+v', group: 'Paragraphs', label: 'Paste settings onto this paragraph', run: () => state.uxPasteParagraphSettings?.() },
  { id: 'dice', keys: 'shift+d', group: 'Paragraphs', label: 'Surprise me (open sections, undoable)', run: () => state.uxSurprise?.() },
  { id: 'note', keys: 'shift+n', group: 'Paragraphs', label: 'Author note for this paragraph', run: () => state.uxEditNote?.() },
  { id: 'selectAll', keys: 'mod+a', group: 'Paragraphs', label: 'Select every paragraph', run: () => state.uxSelectAllParagraphs?.() },
  { id: 'deselect', keys: 'escape', group: 'Paragraphs', label: 'Clear the selection / close', run: () => state.uxClearMulti?.() },
  // the parts of a draw scene, with the Select tool (js/draw-edit.js takes these itself). Listed only:
  // `info` keeps them out of the dispatcher and out of clashes with the keys above
  ...[
    ['mod+a', 'Select every part'], ['tab', 'Next part'], ['shift+tab', 'Previous part'], ['shift+click', 'Add a part to the selection, or take it out'],
    ['drag', 'Drag on the empty page: select what the box touches (Shift adds)'], ['alt+drag', 'Drag a copy'], ['shift+drag', 'Move straight across or straight down'],
    ['mod+c', 'Copy parts'], ['mod+x', 'Cut parts'], ['mod+v', 'Paste parts'], ['mod+d', 'Duplicate parts'], ['delete', 'Delete parts'],
    ['arrows', 'Move 1 px'], ['shift+arrows', 'Move 10 px'], ['alt+arrows', 'Move a tenth of a px'],
    ['mod+]', 'Bring forward'], ['mod+[', 'Send backward'], ['mod+shift+]', 'Bring to front'], ['mod+shift+[', 'Send to back'],
    ['shift+drag', 'Turn in 15 degree steps (on the turn handle)'], ['escape', 'Cancel a drag, or clear the selection'],
    ['mod+g', 'Group parts'], ['mod+shift+g', 'Ungroup'], ['mod+drag', 'Drag with snapping the other way round'],
    ['mod+wheel', 'Zoom the page at the pointer (or pinch)'], ['space+drag', 'Move the view (or two fingers)']
  ].map(([keys, label], i) => ({ id: `part${i}`, keys, group: 'Objects parts', label, builtin: true, info: true }))
];
function uxKeysOf(s) { return s.builtin ? s.keys : (uxS.keys?.[s.id] ?? s.keys); }
function uxKeyLabel(combo) {
  if (!combo) return '—';
  const names = { mod: isMac ? '⌘' : 'Ctrl', alt: isMac ? '⌥' : 'Alt', shift: '⇧', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', enter: '↵', escape: 'Esc', backspace: '⌫', tab: 'Tab', click: T('click'), drag: uxS.lang === 'es' ? 'arrastrar' : 'drag', /* "drag" alone is the physics' air drag */ arrows: T('arrows'), wheel: T('wheel'), space: 'Space', delete: 'Del' };
  return combo.split('+').map(p => names[p] || (p.length === 1 ? p.toUpperCase() : p)).join(isMac ? '' : '+');
}
function uxShortcutFor(combo) { return combo ? UX_SHORTCUTS.find(s => !s.info && uxKeysOf(s) === combo) : null; }
const uxTyping = (t) => (state.isTypingTarget ? state.isTypingTarget(t) : /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName || ''));
function uxOverlayOpen() { return !uxSettingsEl.hidden || !uxPalette.hidden || !uxCs.hidden || document.getElementById('customDialog')?.style.display !== 'none' || !!document.querySelector('.ux-new-dialog:not([hidden]), .ux-modal:not([hidden])') || document.body.classList.contains('ux-pfe-open'); }
// older handlers (F, E, /) ask this first, so a key the user gave to something else wins
state.shortcutsTakeKey = (e) => {
  if (!uxS.shortcuts) return false;
  const s = uxShortcutFor(uxComboOf(e));
  return Boolean(s && !s.builtin && s.id !== 'search');
};
function uxDispatchKey(e) {
  if (!uxS.shortcuts || e.defaultPrevented || e.isComposing || uxRebinding) return;
  if (state.uxPageKeys?.(e)) return; // a tool on the page takes this key itself (the parts of a draw scene: Delete, arrows, Ctrl+D with a part chosen)
  const combo = uxComboOf(e);
  const s = uxShortcutFor(combo);
  if (!s || s.builtin || !s.run) return;
  const typing = uxTyping(e.target);
  if (typing && !s.inText) return;
  const single = !/mod|alt/.test(combo) && !['escape', 'enter'].includes(combo);
  if (single && !uxS.singleKeys) return;
  if (!s.any && !editorIsOpen() && !s.inText) return;
  if (uxOverlayOpen() && !['palette', 'settings'].includes(s.id)) return;
  if (s.id === 'deselect' && !state.uxHasMulti?.()) return; // Esc keeps closing menus as before
  if (s.id === 'editText' && (e.target.closest?.('button, a, summary'))) return;
  if (s.id === 'selectAll' && (window.getSelection()?.toString() || !editorIsOpen())) return;
  e.preventDefault();
  e.stopPropagation();
  s.run();
}
window.addEventListener('keydown', uxDispatchKey, true);
state.uxDispatchKey = uxDispatchKey; // main.js hands it the keys pressed while these files were on their way
let uxRebinding = null;
function uxRebindCancel() { if (uxRebinding) { uxRebinding.classList.remove('listening'); uxRebinding = null; } }
function uxRebind(kbd) {
  uxRebindCancel();
  uxRebinding = kbd;
  kbd.classList.add('listening');
  kbd.textContent = T('Press keys…');
}
window.addEventListener('keydown', (e) => {
  if (!uxRebinding) return;
  e.preventDefault(); e.stopPropagation();
  const id = uxRebinding.dataset.keyId;
  if (e.key === 'Escape') { uxRebindCancel(); uxRenderSettings(); return; }
  const combo = (e.key === 'Backspace' || e.key === 'Delete') && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey ? '' : uxComboOf(e);
  if (combo === undefined || (combo && !combo.split('+').pop())) return;
  if (!combo && e.key !== 'Backspace' && e.key !== 'Delete') return; // a modifier on its own: keep listening
  const keys = { ...(uxS.keys || {}) };
  const clash = combo && UX_SHORTCUTS.find(s => !s.info && s.id !== id && uxKeysOf(s) === combo);
  if (clash?.builtin) { showToast(`${uxKeyLabel(combo)} ${T('is taken by')} “${T(clash.label)}”`); uxRebindCancel(); uxRenderSettings(); return; }
  if (clash) keys[clash.id] = '';
  keys[id] = combo;
  uxRebindCancel();
  uxSet('keys', keys);
  uxRenderSettings();
  if (clash) showToast(`“${T(clash.label)}” ${T('no longer has a shortcut')}`);
}, true);
function uxShortcutList(q = '') {
  const groups = [...new Set(UX_SHORTCUTS.map(s => s.group))];
  return `<div class="ux-keys">${groups.map(g => {
    const list = UX_SHORTCUTS.filter(s => s.group === g && (!q || `${s.label} ${T(s.label)} ${g}`.toLowerCase().includes(q)));
    if (!list.length) return '';
    return `<div class="ux-keys-group">${esc(T(g))}</div>${list.map(s => `<div class="ux-key-row"><span>${esc(T(s.label))}</span>${s.builtin
      ? `<kbd class="fixed" data-help="${esc(T('Built in: this one can’t be moved.'))}">${esc(uxKeyLabel(s.keys))}</kbd>`
      : `<button type="button" class="ux-kbd${uxS.keys?.[s.id] !== undefined ? ' custom' : ''}" data-key-id="${s.id}" data-help="${esc(T('Click, then press the new keys (Backspace: none, Esc: cancel).'))}">${esc(uxKeyLabel(uxKeysOf(s)))}</button>`}</div>`).join('')}`;
  }).join('')}<div class="ux-key-row"><span></span><button type="button" class="ux-set-act" data-keys-reset="1">${esc(T('Reset all shortcuts'))}</button></div></div>`;
}
// show each button's shortcut in its tooltip
function uxKeyHints() {
  const map = { uxFreeze: ['freeze', uxFreezeBtn], uxAuto: ['autoUpdate', uxAutoBtn], uxExport: ['export', uxExportBtn], uxSettings: ['settings', uxSettingsBtn], mute: ['mute', $id('muteButton')], skip: ['skip', $id('skipButton')], gallery: ['gallery', $id('sceneGalleryBtn')], ui: ['hideUI', $id('uiToggle')], apply: ['save', $id('editorApply')], add: ['addPara', $id('blockAdd')], rem: ['delPara', $id('blockRemove')], editor: ['editor', $id('editorToggle')], restart: ['replay', $id('reloadButton')] };
  for (const [id, el] of Object.values(map)) {
    if (!el) continue;
    const s = UX_SHORTCUTS.find(x => x.id === id);
    const k = s && uxS.shortcuts ? uxKeysOf(s) : '';
    if (k) el.dataset.keys = uxKeyLabel(k); else delete el.dataset.keys;
  }
}
uxSettingListeners.push((k) => { if (k === 'keys' || k === 'shortcuts' || k === '*') uxKeyHints(); });

// ── Command palette ──────────────────────────────────────────────────────────
const uxPalette = document.createElement('div');
uxPalette.className = 'ux-palette-wrap';
uxPalette.hidden = true;
uxPalette.innerHTML = `<div class="ux-palette" role="dialog" aria-modal="true"><div class="ux-pal-in">${uxIcon('command')}<input type="search" placeholder="" autocomplete="off" spellcheck="false"></div><div class="ux-pal-list"></div><div class="ux-pal-foot"></div></div>`;
document.body.appendChild(uxPalette);
const uxPalInput = uxPalette.querySelector('input');
const uxPalList = uxPalette.querySelector('.ux-pal-list');
let uxPalItems = [], uxPalShown = [], uxPalActive = 0;
function uxPaletteItems() {
  const items = [];
  for (const s of UX_SHORTCUTS) if (s.run) items.push({ kind: T('Action'), icon: 'zap', label: T(s.label), keys: uxKeyLabel(uxKeysOf(s)), run: s.run });
  for (const [k, v] of Object.entries(UX_THEMES)) items.push({ kind: T('Setting'), icon: 'theme', label: `${T('Theme')}: ${T(v.label)}`, run: () => uxSet('theme', k) });
  for (const s of uxSettingsSections()) for (const r of s.rows) {
    const ctl = r[3];
    if (ctl?.sw) items.push({ kind: T('Setting'), icon: r[0], label: `${T(r[1])}: ${uxS[ctl.sw] ? T('turn off') : T('turn on')}`, run: () => uxSet(ctl.sw, !uxS[ctl.sw]) });
    if (ctl?.seg && ctl.seg !== 'theme') for (const [v, l] of ctl.opts) items.push({ kind: T('Setting'), icon: r[0], label: `${T(r[1])}: ${T(l)}`, run: () => uxSet(ctl.seg, v) });
  }
  for (const s of uxSettingsSections()) items.push({ kind: T('Settings'), icon: s.icon, label: `${T('Settings')} → ${T(s.title)}`, run: () => uxOpenSettings(s.id) });
  for (const o of sceneSelect.options) if (o.value) items.push({ kind: T('Scene'), icon: 'layers', label: o.textContent, run: () => loadScene(o.value) });
  try {
    const blocks = getEditableBlocks(getMutableConfigFromEditor());
    blocks.forEach((b, i) => items.push({ kind: T('Paragraph'), icon: 'type', label: `¶${i + 1} ${String(b.text || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').slice(0, 60)}`, run: () => { if (!editorIsOpen()) toggleEditor(true); X.selectBlock?.(i); } }));
  } catch {}
  try { for (const c of X.searchCandidates?.() || []) items.push({ kind: T('Field'), icon: 'search', label: T(c.text), run: () => { if (!editorIsOpen()) toggleEditor(true); X.revealElement?.(c.el); } }); } catch {}
  return items;
}
function uxFuzzy(q, text) {
  if (!q) return 1;
  const t = text.toLowerCase();
  const i = t.indexOf(q);
  if (i >= 0) return 1000 - i - t.length * 0.1 + (i === 0 || t[i - 1] === ' ' ? 200 : 0);
  let ti = 0, score = 0, run = 0;
  for (const ch of q) {
    const f = t.indexOf(ch, ti);
    if (f < 0) return 0;
    run = f === ti ? run + 1 : 0;
    score += 1 + run * 2 - Math.min(5, f - ti) * 0.2;
    ti = f + 1;
  }
  return score;
}
function uxRenderPalette() {
  const q = uxPalInput.value.trim().toLowerCase();
  uxPalShown = uxPalItems.map(it => ({ it, s: uxFuzzy(q, `${it.label} ${it.kind}`) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 80).map(x => x.it);
  uxPalActive = Math.min(uxPalActive, Math.max(0, uxPalShown.length - 1));
  uxPalList.innerHTML = uxPalShown.map((it, k) => `<button type="button" class="ux-pal-item${k === uxPalActive ? ' active' : ''}" data-k="${k}">${uxIcon(it.icon)}<span class="l">${esc(it.label)}</span><span class="k">${esc(it.kind)}</span>${it.keys && it.keys !== '—' ? `<kbd>${esc(it.keys)}</kbd>` : ''}</button>`).join('') || `<em>${esc(T('Nothing matches.'))}</em>`;
}
function uxOpenPalette() {
  uxCloseSettings();
  uxPalItems = uxPaletteItems();
  uxPalette.hidden = false;
  uxPalInput.value = '';
  uxPalInput.placeholder = T('Type a command, a setting, a scene, a paragraph…');
  uxPalette.querySelector('.ux-pal-foot').innerHTML = `<span><kbd>↑↓</kbd> ${esc(T('move'))}</span><span><kbd>↵</kbd> ${esc(T('run'))}</span><span><kbd>Esc</kbd> ${esc(T('close'))}</span>`;
  uxPalActive = 0;
  uxRenderPalette();
  requestAnimationFrame(() => uxPalInput.focus());
}
function uxClosePalette() { uxPalette.hidden = true; }
function uxRunPalette(k) { const it = uxPalShown[k]; uxClosePalette(); if (it) setTimeout(() => it.run(), 0); }
state.uxOpenPalette = uxOpenPalette;
uxPalInput.addEventListener('input', () => { uxPalActive = 0; uxRenderPalette(); });
uxPalInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const n = uxPalShown.length;
    uxPalActive = n ? (uxPalActive + (e.key === 'ArrowDown' ? 1 : -1) + n) % n : 0;
    uxPalList.querySelectorAll('.ux-pal-item').forEach(b => b.classList.toggle('active', Number(b.dataset.k) === uxPalActive));
    uxPalList.querySelector('.ux-pal-item.active')?.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') { e.preventDefault(); uxRunPalette(uxPalActive); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); uxClosePalette(); }
});
uxPalette.addEventListener('click', (e) => {
  if (e.target === uxPalette) { uxClosePalette(); return; }
  const b = e.target.closest('.ux-pal-item');
  if (b) uxRunPalette(Number(b.dataset.k));
});

// ── Everything on ────────────────────────────────────────────────────────────
Object.assign(X, { header: uxHeader, exportBtn: uxExportBtn, settingsBtn: uxSettingsBtn, freezeBtn: uxFreezeBtn, autoBtn: uxAutoBtn, icon: uxIcon, iconize: uxIconize, settings: () => uxS, setSetting: uxSet, openSettings: uxOpenSettings, openPalette: uxOpenPalette, keyLabel: uxKeyLabel, shortcuts: UX_SHORTCUTS, keysOf: uxKeysOf, sectionIcons: uxSectionIcons, csOpen: uxCsOpen, tipDemos: UX_TIP_DEMOS, hideTip: uxHideTip });
state.ux = X;
uxApplySettings();
uxKeyHints();
new MutationObserver(() => uxSectionIcons()).observe(editorPanel, { childList: true, subtree: true });
if (editorUtilityPanel) new MutationObserver(() => uxSectionIcons(editorUtilityPanel)).observe(editorUtilityPanel, { childList: true, subtree: true });

} catch (err) {
  console.error('editor-settings failed:', err);
}
