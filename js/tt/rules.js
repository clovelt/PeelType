// rules.js — the blocks: what happens on a page of text, and when.
//
// A rule is { when: { type, … }, do: [{ type, … }, …] }. A part's rules are its `ttBlocks` component
// ({ rules }); a page's own are page.tt.rules (js/tt/doc.js). Four tables say everything there is:
//   EVENTS   when a rule runs          ACTIONS   what a block does
//   PROPS    what `set` changes on a text          PAPER   what `paper` changes on the page
// Every entry carries its own words (es, en: a sentence with its {fields} in place), its fields and its code,
// so the editor that lists and edits blocks is drawn from these tables, and a new block is one entry here.
//
// createRules(io) runs them on a page that is playing. It knows nothing of the screen or the engine: `io` is
// what it may read and touch (js/tt/player.js makes it from a stage; the tests make one by hand):
//   ids() → the page's text parts          part(id) → a part's live components (changed in place)
//   rulesOf(id), pageRules()               spawn(components, like) → id, remove(id)
//   pointers() → [{ x, y, down }] (metres) view() → { x0, x1, y0, y1 } (metres)
//   look() → { bg, ink, shake, cursor }    settings() → { gravity }
//   vars: the game's variables             tone(o), sound(name, o), random(), lang
//   hum(key, o | null): a tone that is held (null lets it go; key null: all of them)
//   pages() → { at, n }: which page this is (from 1) of how many      touch() → was the last press a finger's?
//   size(id) → { w, h, lines }: a text as it is laid out now (metres)
//   reach() → { scroll, end }: how far down a long page is, and where its column of texts ends (metres)
//   original(id) → a part as the document has it (a copy)      log(text, look): a line in the browser's console
//   hiss(o): a hiss of noise      breath(key, o): a breath of noise that is held      sounding() → can the page be heard now?
//   measured(id, text) → how wide the page sets a text in that part's letters (metres)      scrollTo(m): a long page, sent there
//   clock() → the day and the time it is (a Date)      calm() → has the player asked their device for less motion?
//   list(name) → one of the game's long lists of words (js/tt/word-list.js)
//   said(id): a block has just written a text (a text the player writes in is written again, its caret at the end)
//   caret() → in a text that is being written in, how many letters come before the caret
// A part may keep values of its own (its `ttVars` component: { name: value }): the block `var` writes one when
// it says whose, and a sum reads it as it reads anything of a text: de("its name", "the value's name").
// A block's target may be a text with {sums}: "n{i}" is the part n3 while i is 3.
// A part with `ttField` is a text the player writes in: it hears only the keys that go down and come up in it.
// pageRules() gives the rules that run on this page: the game's own (they run on every page), then the page's.
// tick() gives back the page a block asked to go to (or null): whoever runs the page changes it.
// begin() starts a tick by itself (the clock moves on; false: the page is about to change), for whoever has
// something to do between the clock and the blocks; tick() then runs the rest of it.
// A field of a block holds a number, a sum or a text with {sums} (js/tt/expr.js).
//
// Pure: no DOM.

import { value, number, template, truth, toText } from './expr.js';
import { EASES, EASE_NAMES, easeOf } from './ease.js';
import { parseColor, hexColor } from './text-part.js';
import { withBody, withDraggable, BODIES } from './doc.js';

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const RAD = Math.PI / 180;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
// a field's number: what its sum gives, or `d` when the field is empty or gives no number
const numOf = (v, scope, d) => (v == null || v === '' ? d : number(v, scope, d));

// ── where a part is: its box on the page ──
export function boxOf(c) {
  const t = c?.transform, b = c?.box;
  if (!t || !b) return null;
  const s = num(t.scale, 1), turn = num(t.rotation) * RAD, co = Math.cos(turn), si = Math.sin(turn), ox = num(b.offset?.x) * s, oy = num(b.offset?.y) * s;
  const a = turn + num(b.rotation) * RAD;
  return { x: num(t.pos?.x) + co * ox - si * oy, y: num(t.pos?.y) + si * ox + co * oy, hw: Math.abs(num(b.width) * s) / 2, hh: Math.abs(num(b.height) * s) / 2, cos: Math.cos(a), sin: Math.sin(a) };
}
// how far a point is from a box (0: on it)
export function distToBox(B, px, py) {
  const dx = px - B.x, dy = py - B.y, lx = dx * B.cos + dy * B.sin, ly = -dx * B.sin + dy * B.cos;
  return Math.hypot(Math.max(0, Math.abs(lx) - B.hw), Math.max(0, Math.abs(ly) - B.hh));
}
// do two boxes meet, or come within `margin` of it?
export function boxesTouch(A, B, margin = 0) {
  const dx = B.x - A.x, dy = B.y - A.y;
  for (const [nx, ny] of [[A.cos, A.sin], [-A.sin, A.cos], [B.cos, B.sin], [-B.sin, B.cos]]) {
    const ra = A.hw * Math.abs(A.cos * nx + A.sin * ny) + A.hh * Math.abs(-A.sin * nx + A.cos * ny);
    const rb = B.hw * Math.abs(B.cos * nx + B.sin * ny) + B.hh * Math.abs(-B.sin * nx + B.cos * ny);
    if (Math.abs(dx * nx + dy * ny) > ra + rb + margin) return false;
  }
  return true;
}
const TOUCH = 0.08; // metres two solid texts may be apart and still be touching (solids rest a hair apart)
const shown = c => c && c.graphic?.visible !== false;

// ── fields: what a block asks for ──
// kind: number (a sum) · text (with {sums}) · long (text of several lines) · test (a sum that is true or not) ·
// part (which text: '' this one, '@other', '@all' or a part's id) · choice (one of `options`) · color ·
// var (a variable's name) · word (a short name) · page · blocks (a list of blocks inside this one)
export const F = (key, kind, def, more = {}) => ({ key, kind, def, ...more });
const TARGET = F('target', 'part', '');
const SECONDS = F('s', 'number', 0, { min: 0, unit: 's' });
// how a value that takes seconds gets there (js/tt/ease.js)
const CURVE = F('curve', 'choice', 'smooth', { options: Object.keys(EASES), es: EASE_NAMES.es, en: EASE_NAMES.en, name: { es: 'cómo llega', en: 'how it gets there' } });

// ── what `set` changes on a text ──
const fx = c => (c.ttFx ||= {});
export const PROPS = {
  x: { es: 'x', en: 'x', kind: 'number', unit: 'm', get: c => num(c.transform.pos.x), set: (c, v) => { c.transform.pos.x = v; } },
  y: { es: 'y', en: 'y', kind: 'number', unit: 'm', get: c => num(c.transform.pos.y), set: (c, v) => { c.transform.pos.y = v; } },
  rotation: { es: 'giro', en: 'turn', kind: 'number', unit: '°', get: c => num(c.transform.rotation), set: (c, v) => { c.transform.rotation = v; } },
  scale: { es: 'tamaño', en: 'size', kind: 'number', unit: '×', min: 0.01, get: c => num(c.transform.scale, 1), set: (c, v) => { c.transform.scale = Math.max(0.01, v); } },
  opacity: { es: 'opacidad', en: 'opacity', kind: 'number', min: 0, max: 1, get: c => num(c.ttText.opacity, 1), set: (c, v) => { c.ttText.opacity = clamp(v, 0, 1); } },
  color: { es: 'color', en: 'colour', kind: 'color', get: (c, io) => (Array.isArray(c.ttText.color) ? c.ttText.color : parseColor(io.look().ink)), set: (c, v) => { c.ttText.color = v; } },
  size: { es: 'tamaño de letra', en: 'letter size', kind: 'number', min: 0.02, unit: 'm', get: c => num(c.ttText.size, 0.6), set: (c, v) => { c.ttText.size = clamp(v, 0.02, 20); } },
  width: { es: 'ancho de línea', en: 'line width', kind: 'number', min: 0, unit: 'm', get: c => num(c.ttText.width), set: (c, v) => { c.ttText.width = Math.max(0, v); } },
  wrap: { es: 'parte sus líneas', en: 'breaks its lines', kind: 'test', get: c => c.ttText.wrap !== false, set: (c, v) => { c.ttText.wrap = truth(v); } },
  fill: { es: 'ocupa todo su ancho', en: 'takes its whole width', kind: 'test', get: c => c.ttText.fill === true, set: (c, v) => { c.ttText.fill = truth(v); } },
  leading: { es: 'interlineado', en: 'line spacing', kind: 'number', min: 0, max: 4, unit: '×', note: { es: '0: el de la letra, como en una página', en: '0: the face\'s own, as on a page' }, get: c => num(c.ttText.leading, 1.2), set: (c, v) => { c.ttText.leading = v > 0 ? clamp(v, 0.6, 4) : 0; } },
  cols: { es: 'casillas por línea', en: 'cells a line', kind: 'number', min: 0, max: 400, note: { es: '0: un texto corriente; si no, cada letra en su casilla', en: '0: a plain text; else every letter in a cell of its own' }, get: c => num(c.ttText.cols), set: (c, v) => { c.ttText.cols = Math.max(0, Math.round(v)); } },
  rows: { es: 'líneas de casillas', en: 'lines of cells', kind: 'number', min: 0, max: 400, note: { es: 'el texto se repite hasta llenarlas (0: una sola vez)', en: 'the text is said again until they are full (0: once)' }, get: c => num(c.ttText.rows), set: (c, v) => { c.ttText.rows = Math.max(0, Math.round(v)); } },
  seen: { es: 'medida de pantalla', en: 'screen measure', kind: 'number', min: 0, note: { es: 'un texto en una silueta mide sus palabras como la pantalla pinta un dibujo a tantos px por centésima de metro (0: por sus letras, igual en cualquier pantalla)', en: 'a text in an outline measures its words as the screen shows a drawing at so many px a hundredth of a metre (0: by their letters, the same on any screen)' }, get: c => num(c.ttText.seen), set: (c, v) => { c.ttText.seen = Math.max(0, v); } },
  // (a picture of letters: js/tt/char-art.js. A block never changes a picture in place: the text gets a new one)
  first: { es: 'primera línea a la vista', en: 'first line in view', kind: 'number', note: { es: 'de un dibujo de letras del que se ven solo algunas líneas: la de más abajo, contada desde su suelo', en: 'of a picture of letters that shows only some of its lines: the lowest of them, counted from its ground' }, get: c => num(c.ttText.first), set: (c, v) => { c.ttText.first = Math.round(v); } },
  tall: { es: 'altura del dibujo', en: 'height of the picture', kind: 'number', min: 1, note: { es: 'las líneas que mide la columna de un dibujo de letras', en: 'how many lines the column of a picture of letters is' }, get: c => num(c.ttText.art?.tall), set: (c, v) => { if (c.ttText.art) c.ttText.art = { ...c.ttText.art, tall: Math.max(1, Math.round(v)) }; } },
  palette: { es: 'colores del dibujo', en: 'colours of the picture', kind: 'word', note: { es: 'el nombre de uno de los juegos de colores de un dibujo de letras (vacío: los suyos)', en: 'the name of one of the sets of colours of a picture of letters (empty: its own)' }, get: c => c.ttText.art?.palette || '', set: (c, v) => { if (c.ttText.art) c.ttText.art = { ...c.ttText.art, palette: String(v ?? '') }; } },
  hang: { es: 'cuelga de', en: 'hangs from', kind: 'choice', options: ['middle', 'top', 'bottom'], labels: { es: { middle: 'su centro', top: 'su primera línea', bottom: 'su última línea' }, en: { middle: 'its middle', top: 'its first line', bottom: 'its last line' } }, get: c => c.ttText.hang || 'middle', set: (c, v) => { c.ttText.hang = v; } },
  glow: { es: 'resplandor', en: 'glow', kind: 'number', min: 0, unit: 'm', get: c => num(c.ttText.glow), set: (c, v) => { c.ttText.glow = clamp(v, 0, 2); } },
  glowColor: { es: 'color del resplandor', en: 'glow colour', kind: 'color', get: (c, io) => (Array.isArray(c.ttText.glowColor) ? c.ttText.glowColor : PROPS.color.get(c, io)), set: (c, v) => { c.ttText.glowColor = [v[0], v[1], v[2], num(v[3], num(c.ttText.glowColor?.[3], 1))]; } },
  shake: { es: 'temblor', en: 'shake', kind: 'number', min: 0, unit: 'm', get: c => num(c.ttFx?.shake), set: (c, v) => { fx(c).shake = Math.max(0, v); } },
  sway: { es: 'vaivén', en: 'sway', kind: 'number', min: 0, unit: 'm', get: c => num(c.ttFx?.sway), set: (c, v) => { fx(c).sway = Math.max(0, v); } },
  swayHz: { es: 'vaivenes por segundo', en: 'sways a second', kind: 'number', min: 0.1, max: 30, get: c => num(c.ttFx?.swayHz, 10), set: (c, v) => { fx(c).swayHz = clamp(v, 0.1, 30); } },
  scramble: { es: 'revoltijo', en: 'scramble', kind: 'number', min: 0, max: 1, get: c => num(c.ttFx?.scramble), set: (c, v) => { fx(c).scramble = clamp(v, 0, 1); } },
  spacing: { es: 'separación', en: 'spacing', kind: 'number', min: -0.9, get: c => num(c.ttFx?.spacing), set: (c, v) => { fx(c).spacing = Math.max(-0.9, v); } },
  weight: { es: 'grosor', en: 'weight', kind: 'number', min: 100, max: 900, get: c => num(c.ttText.weight, 400), set: (c, v) => { c.ttText.weight = clamp(Math.round(v / 100) * 100, 100, 900); } },
  font: { es: 'letra', en: 'face', kind: 'word', options: ['sans', 'serif', 'mono'], note: { es: 'sans, serif, mono, o familias de letra como las nombra una página web, la primera que haya', en: 'sans, serif, mono, or font families as a web page names them, the first there is' }, get: c => c.ttText.font, set: (c, v) => { if (String(v).trim()) c.ttText.font = String(v).trim(); } },
  dx: { es: 'corrido a la derecha', en: 'seen to the right', kind: 'number', unit: 'm', note: { es: 'se ve tanto más a la derecha de donde está: su sitio no cambia', en: 'it is seen that far to the right of where it is: its place stays' }, get: c => num(c.ttFx?.dx), set: (c, v) => { fx(c).dx = v; } },
  dy: { es: 'corrido hacia abajo', en: 'seen lower', kind: 'number', unit: 'm', note: { es: 'se ve tanto más abajo de donde está: su sitio no cambia', en: 'it is seen that far below where it is: its place stays' }, get: c => num(c.ttFx?.dy), set: (c, v) => { fx(c).dy = v; } },
  italic: { es: 'cursiva', en: 'italic', kind: 'test', get: c => c.ttText.italic === true, set: (c, v) => { c.ttText.italic = truth(v); } }
};
// ── what `paper` changes on the page ──
export const PAPER = {
  bg: { es: 'fondo', en: 'background', kind: 'color', get: io => parseColor(io.look().bg, [1, 1, 1, 1]), set: (io, v) => { io.look().bg = hexColor(v); } },
  ink: { es: 'tinta', en: 'ink', kind: 'color', get: io => parseColor(io.look().ink), set: (io, v) => { io.look().ink = hexColor(v); } },
  gravity: { es: 'gravedad', en: 'gravity', kind: 'number', min: 0, get: io => num(io.settings().gravity, 9.81), set: (io, v) => { io.settings().gravity = Math.max(0, v); } },
  shake: { es: 'temblor', en: 'shake', kind: 'number', min: 0, unit: 'm', get: io => num(io.look().shake), set: (io, v) => { io.look().shake = Math.max(0, v); } },
  cursor: { es: 'puntero', en: 'pointer', kind: 'choice', options: ['show', 'hand', 'hide', 'updown'], labels: { es: { show: 'a la vista', hand: 'una mano', hide: 'escondido', updown: 'una flecha arriba y abajo' }, en: { show: 'shown', hand: 'a hand', hide: 'hidden', updown: 'an arrow up and down' } }, get: io => io.look().cursor || 'show', set: (io, v) => { io.look().cursor = v === 'hide' || v === 'hand' || v === 'updown' ? v : 'show'; } },
  // (a page longer than the screen, that the player scrolls)
  scroll: { es: 'desplazarse', en: 'scrolling', kind: 'choice', options: ['off', 'on', 'bare'], labels: { es: { off: 'no se desplaza', on: 'se desplaza', bare: 'se desplaza, sin barra' }, en: { off: 'it does not scroll', on: 'it scrolls', bare: 'it scrolls, with no scrollbar' } }, get: io => io.look().scroll || 'off', set: (io, v) => { io.look().scroll = v === 'on' || v === 'bare' ? v : 'off'; } },
  long: { es: 'largo', en: 'length', kind: 'number', min: 0, unit: 'm', note: { es: 'lo que mide de alto una página que se desplaza (0: lo que ocupen sus textos)', en: 'how long a page that scrolls is (0: as long as its texts make it)' }, get: io => num(io.look().long), set: (io, v) => { io.look().long = Math.max(0, v); } },
  at: { es: 'bajada', en: 'scrolled to', kind: 'number', min: 0, unit: 'm', note: { es: 'cuánto se ha bajado por una página que se desplaza', en: 'how far down a page that scrolls is' }, get: io => num(io.reach?.().scroll), set: (io, v) => { io.scrollTo?.(Math.max(0, v)); } },
  // (the page seen from somewhere else: the point of it that is in the middle of the screen. From the moment a
  // block says where, the page is a sheet moved under the screen: js/tt/stage.js)
  camx: { es: 'cámara, a lo ancho', en: 'camera, across', kind: 'number', unit: 'm', note: { es: 'el punto de la página que queda en el centro de la pantalla: metros a la derecha del centro de la página', en: 'the point of the page in the middle of the screen: metres to the right of the page\'s middle' }, get: io => num(io.look().camx), set: (io, v) => { const l = io.look(); l.camx = v; l.sheet = true; } },
  camy: { es: 'cámara, a lo alto', en: 'camera, up', kind: 'number', unit: 'm', note: { es: 'el punto de la página que queda en el centro de la pantalla: metros por encima del centro de la página', en: 'the point of the page in the middle of the screen: metres above the page\'s middle' }, get: io => num(io.look().camy), set: (io, v) => { const l = io.look(); l.camy = v; l.sheet = true; } },
  // (a sheet that has been moved lies between the screen's pixels, and its letters are a little soft: a block
  // that sets this to anything but 0 lays it on the screen's pixels again, where it is now. It reads how many
  // times that has been done)
  settle: { es: 'asentar la hoja', en: 'settle the sheet', kind: 'number', min: 0, note: { es: 'una página movida con la cámara queda entre dos píxeles de la pantalla y sus letras se ven algo blandas: con cualquier número que no sea 0, la hoja se asienta donde está ahora y sus letras quedan nítidas ahí', en: 'a page moved with the camera lies between two pixels of the screen and its letters look a little soft: any number but 0 settles the sheet where it is now, and its letters are sharp there' }, get: io => num(io.look().settled), set: (io, v) => { if (v) { const l = io.look(); l.settled = num(l.settled) + 1; } } }
};

// ── names a sum may read besides the game's variables ──
export const BUILTINS = {
  time: { names: ['tiempo', 'time'], es: 'segundos desde que empezó la página', en: 'seconds since the page started', get: (rt) => rt.time },
  held: { names: ['pulsado', 'held'], es: 'segundos que lleva pulsado', en: 'seconds it has been held', get: (rt, owner) => rt.heldFor(owner) },
  step: { names: ['paso', 'step'], es: 'por dónde va de su lista', en: 'how far through its list it is', get: (rt, owner) => rt.seq(owner).i },
  steps: { names: ['pasos', 'steps'], es: 'cuánto mide su lista', en: 'how long its list is', get: (rt, owner) => rt.seq(owner).n },
  width: { names: ['ancho', 'width'], es: 'metros de página que se ven a lo ancho', en: 'metres of page that show across', get: (rt) => rt.span().w },
  height: { names: ['alto', 'height'], es: 'metros de página que se ven a lo alto', en: 'metres of page that show down', get: (rt) => rt.span().h },
  page: { names: ['pagina', 'página', 'page'], es: 'qué página es esta (la primera es 1)', en: 'which page this is (the first is 1)', get: (rt) => rt.pages().at },
  pages: { names: ['paginas', 'páginas', 'pages'], es: 'cuántas páginas tiene el juego', en: 'how many pages the game has', get: (rt) => rt.pages().n },
  dense: { names: ['densidad', 'density'], es: 'cuántos píxeles de la pantalla hay en un px de la página, como la página misma lo dice (1 en casi cualquier mesa, 2 o 3 en un móvil)', en: 'how many of the screen\'s own pixels a px of the page is, as the page itself says (1 on most desks, 2 or 3 on a phone)', get: (rt) => rt.grid() },
  touch: { names: ['tactil', 'táctil', 'touch'], es: '1 si lo último que tocó la página fue un dedo, 0 si fue el ratón', en: '1 when what last pressed the page was a finger, 0 when it was the mouse', get: (rt) => (rt.touch() ? 1 : 0) },
  scroll: { names: ['desplazamiento', 'scroll'], es: 'metros que se ha bajado por la página', en: 'metres the page has been scrolled down', get: (rt) => rt.reach().scroll },
  bottom: { names: ['fondo', 'bottom'], es: 'dónde acaba la columna de textos, en metros desde lo alto de la pantalla antes de bajar', en: 'where the column of texts ends, in metres from the top of the screen before any scrolling', get: (rt) => rt.reach().end },
  texts: { names: ['textos', 'texts'], es: 'cuántos textos se ven en la página', en: 'how many texts show on the page', get: (rt) => rt.count() },
  key: { names: ['tecla', 'key'], es: 'la última tecla que se pulsó', en: 'the key that last went down', get: (rt) => rt.key() },
  year: { names: ['año', 'year'], es: 'el año que es', en: 'what year it is', get: (rt) => rt.date().getFullYear() },
  month: { names: ['mes', 'month'], es: 'el mes que es (enero es 1)', en: 'what month it is (January is 1)', get: (rt) => rt.date().getMonth() + 1 },
  hour: { names: ['hora', 'hour'], es: 'la hora que es, con los minutos en decimales (las nueve y media: 9.5)', en: 'what time it is, the minutes as a fraction (half past nine: 9.5)', get: (rt) => { const d = rt.date(); return d.getHours() + d.getMinutes() / 60; } },
  calm: { names: ['calma', 'calm'], es: '1 si quien juega ha pedido a su aparato menos movimiento', en: '1 when the player has asked their device for less motion', get: (rt) => (rt.calm() ? 1 : 0) },
  sounding: { names: ['suena', 'sounding'], es: '1 si la página ya se oye (antes del primer toque no)', en: '1 when the page can be heard (not before the first touch)', get: (rt) => (rt.sounding() ? 1 : 0) },
  says: { names: ['dice', 'says'], es: 'lo que dice ahora este texto', en: 'what this text says now', get: (rt, owner) => rt.says(owner) },
  pressx: { names: ['toquex', 'pressx'], es: 'dónde se pulsó la página por última vez, a lo ancho: metros a la derecha de su centro', en: 'where the page was last pressed, across: metres to the right of its middle', get: (rt) => rt.pressed().x },
  pressy: { names: ['toquey', 'pressy'], es: 'dónde se pulsó la página por última vez, a lo alto: metros por encima de su centro', en: 'where the page was last pressed, up: metres above its middle', get: (rt) => rt.pressed().y },
  caret: { names: ['cursor', 'caret'], es: 'en un texto en el que se escribe: cuántas letras hay antes del cursor', en: 'in a text that is being written in: how many letters come before the caret', get: (rt) => rt.caret() }
};
const BUILT = new Map(Object.values(BUILTINS).flatMap(b => b.names.map(n => [n, b])));
// what a sum reads of a text with de("its name", "what") — de("", …) is the text the rule is on: anything `set`
// changes that is a number or a word, how it is laid out now, what it says ("dice"), and a value it keeps for itself
export const MEASURES = {
  boxw: { names: ['anchura', 'boxwidth'], es: 'lo que mide de ancho, en metros', en: 'how wide it is, in metres', get: z => z.w },
  boxh: { names: ['altura', 'boxheight'], es: 'lo que mide de alto, en metros', en: 'how tall it is, in metres', get: z => z.h },
  lines: { names: ['lineas', 'líneas', 'lines'], es: 'cuántas líneas ocupa', en: 'how many lines it takes', get: z => z.lines }
};
const MEASURED = new Map(Object.values(MEASURES).flatMap(b => b.names.map(n => [n, b])));
const PROP_BY_NAME = new Map([...Object.values(PROPS).flatMap(P => [[P.es, P], [P.en, P]]), ...Object.entries(PROPS).map(([k, P]) => [k.toLowerCase(), P])]);

// ── when a rule runs ──
// scope: whose rules may use it ('part', 'page' or 'any'). pointer: told by the screen (press, release, tap).
// poll(q, when, memory): asked every tick; true (or { other }) the tick it happens.
const every = (q, w, st) => {
  const gap = Math.max(1 / 60, q.N(w.every, 1));
  st.t = num(st.t) + q.dt;
  if (st.t + 1e-9 < gap) return false;
  st.t -= gap; if (st.t > gap) st.t = 0;
  return true;
};
const edge = (st, now, rising = true) => { const was = st.was === true; st.was = now; return rising ? now && !was : !now && was; };
export const EVENTS = {
  start: { es: 'al empezar', en: 'when the page starts', scope: 'any', fields: [] },
  tap: { es: 'al tocarlo', en: 'when it is tapped', page: { es: 'al tocar la página', en: 'when the page is tapped' }, scope: 'any', pointer: true, fields: [] },
  press: { es: 'al pulsarlo', en: 'when a finger lands on it', page: { es: 'al pulsar la página', en: 'when a finger lands on the page' }, scope: 'any', pointer: true, fields: [] },
  release: { es: 'al soltarlo', en: 'when the finger lifts', page: { es: 'al soltar la página', en: 'when the finger lifts off the page' }, scope: 'any', pointer: true, fields: [] },
  hold: { es: 'mientras se pulsa, cada {every} s', en: 'while it is held, every {every} s', scope: 'any', pointer: true, fields: [F('every', 'number', 0.1, { min: 0.02, unit: 's' })],
    poll: (q, w, st) => { if (q.held() < 0) { st.t = 0; return false; } return every(q, w, st); } },
  timer: { es: 'cada {every} s', en: 'every {every} s', scope: 'any', fields: [F('every', 'number', 1, { min: 0.02, unit: 's' })], poll: every },
  touch: { es: 'al tocar {other}', en: 'when it touches {other}', scope: 'part', fields: [F('other', 'part', '@all')],
    poll: (q, w, st) => { const now = q.touching(w.other), was = st.set || new Set(); st.set = now; for (const id of now) if (!was.has(id)) return { other: id }; return false; } },
  near: { es: 'cuando el dedo se acerca a menos de {dist} m', en: 'when the finger comes within {dist} m', scope: 'part', fields: [F('dist', 'number', 1, { min: 0, unit: 'm' })],
    poll: (q, w, st) => edge(st, q.pointerDist() <= q.N(w.dist, 1)) },
  away: { es: 'cuando el dedo se aleja a más de {dist} m', en: 'when the finger goes further than {dist} m', scope: 'part', fields: [F('dist', 'number', 1, { min: 0, unit: 'm' })],
    poll: (q, w, st) => edge(st, q.pointerDist() <= q.N(w.dist, 1), false) },
  out: { es: 'al salir de la pantalla', en: 'when it leaves the screen', scope: 'part', fields: [], poll: (q, w, st) => edge(st, q.outside()) },
  screen: { es: 'al empezar y cuando cambia la pantalla', en: 'at the start and when the screen changes', scope: 'any', fields: [], first: true,
    poll: (q, w, st) => { const v = q.span(), sig = v.w.toFixed(3) + 'x' + v.h.toFixed(3), changed = st.sig !== sig; st.sig = sig; return changed; } },
  when: { es: 'cuando {test}', en: 'when {test}', scope: 'any', fields: [F('test', 'test', 'puntos >= 10')], poll: (q, w, st) => edge(st, q.T(w.test)) },
  message: { es: 'al oír {name}', en: 'when it hears {name}', scope: 'any', fields: [F('name', 'word', 'aviso')] },
  key: { es: 'al pulsar la tecla {key}', en: 'when the key {key} goes down', scope: 'any', fields: [F('key', 'word', '', { es: 'vacío: cualquiera; espacio, intro', en: 'empty: any key; space, enter' })] },
  keyup: { es: 'al soltar la tecla {key}', en: 'when the key {key} comes up', scope: 'any', fields: [F('key', 'word', '', { es: 'vacío: cualquiera; espacio, intro', en: 'empty: any key; space, enter' })] },
  // (a variable the game opens to the browser's console: doc.settings.tt.console)
  console: { es: 'cuando alguien cambia {name} desde la consola', en: 'when someone changes {name} from the console', scope: 'any', fields: [F('name', 'var', '')] }
};

// ── what a block does ──
// run(ctx, block) → nothing; or a number of seconds the rule waits there; or STOP; or the steps of a list
// of blocks inside it (ctx.list). ctx: { io, self, other, N, S, T, targets, list, rt }.
export const STOP = Symbol('stop');
const BY = { word: /\s+/, line: /\n+/, letter: '' }, JOIN = { word: ' ', line: '\n', letter: '' };
const pieces = (text, by) => (by === 'letter' ? Array.from(text) : String(text).split(BY[by] || BY.word).filter(s => s !== ''));
const WAVES = ['sine', 'triangle', 'sawtooth', 'square'], FADES = ['out', 'line', 'pluck', 'flat', 'swell'], HISS_FADES = [...FADES, 'drop'], NOISES = ['band', 'low', 'high'];
const FADE_ES = { out: 'se apaga', line: 'baja en línea recta', pluck: 'pellizco', flat: 'igual todo el rato', swell: 'crece y se apaga', drop: 'de golpe, y se apaga' }, FADE_EN = { out: 'dies away', line: 'falls in a straight line', pluck: 'plucked', flat: 'the same all along', swell: 'swells and dies away', drop: 'all at once, then gone' };
const NOISE_ES = { band: 'una franja', low: 'lo grave', high: 'lo agudo' }, NOISE_EN = { band: 'a band of it', low: 'its low end', high: 'its high end' };
// where a sound's pitch goes, when it swells, how it trembles: the fields a note and a hiss share
const VOL = F('vol', 'number', 0.5, { min: 0, max: 1, es: 'volumen', en: 'volume' }), AFTER = F('after', 'number', 0, { min: 0, unit: 's', es: 'empieza al cabo de', en: 'starts after' });
const GOES = top => [F('to', 'number', 0, { min: 0, max: top, unit: 'Hz', es: 'acaba en (0: donde empieza)', en: 'ends at (0: where it starts)' }), F('via', 'number', 0, { min: 0, max: top, unit: 'Hz', es: 'pasando por (0: derecho)', en: 'by way of (0: straight there)' }), F('viaAt', 'number', 0.5, { min: 0, max: 1, es: 'a esta parte de su tiempo', en: 'at this share of its time' })];
const PEAK = F('peak', 'number', 0.5, { min: 0, max: 1, es: 'si crece y se apaga: lo más fuerte, a esta parte de su tiempo', en: 'when it swells: loudest at this share of its time' });
const WAVE_ES = { sine: 'suave', triangle: 'hueca', sawtooth: 'áspera', square: 'cuadrada' }, WAVE_EN = { sine: 'soft', triangle: 'hollow', sawtooth: 'rough', square: 'square' };
export const ACTIONS = {
  // — the text itself —
  text: { es: 'que {target} diga {text}', en: 'make {target} say {text}', group: 'text', fields: [TARGET, F('text', 'text', 'hola')],
    run(ctx, a) { const s = ctx.S(a.text); for (const id of ctx.targets(a.target)) { const c = ctx.io.part(id); if (c?.ttText) { c.ttText.text = s; ctx.io.said?.(id); } } } },
  next: { es: '{target} dice lo siguiente de su lista ({by})', en: '{target} says the next of its list ({by})', group: 'text',
    fields: [TARGET, F('by', 'choice', 'word', { options: ['word', 'line', 'letter'], es: { word: 'palabra a palabra', line: 'línea a línea', letter: 'letra a letra' }, en: { word: 'word by word', line: 'line by line', letter: 'letter by letter' } }),
      F('list', 'long', '', { es: 'lista (vacía: el texto que tiene escrito)', en: 'list (empty: the text written on it)' }), F('add', 'test', false, { es: 'se va sumando', en: 'adds up' }), F('loop', 'test', false, { es: 'vuelve a empezar', en: 'starts over' })],
    run(ctx, a) {
      for (const id of ctx.targets(a.target)) {
        const c = ctx.io.part(id); if (!c?.ttText) continue;
        const by = BY[a.by] !== undefined ? a.by : 'word', items = pieces(typeof a.list === 'string' && a.list.trim() ? ctx.S(a.list) : ctx.rt.written(id), by), q = ctx.rt.seq(id);
        q.n = items.length;
        if (q.i >= q.n) { if (!truth(a.loop) || !q.n) continue; q.i = 0; }
        c.ttText.text = truth(a.add) && q.i > 0 ? ctx.rt.str(c.ttText.text) + JOIN[by] + items[q.i] : items[q.i];
        q.i++;
      }
    } },
  rewind: { es: '{target} vuelve al principio de su lista', en: '{target} goes back to the start of its list', group: 'text', fields: [TARGET],
    run(ctx, a) { for (const id of ctx.targets(a.target)) ctx.rt.seq(id).i = 0; } },
  // (The way Gustavo's "Cuántos años. Cuántas cosas" mixes its things into its story, draw for draw: the list in
  // a random order, its first `n`; each put at a random place among the text's words, tried again up to a hundred
  // times while that would leave `run` of them or more around it, and after that put behind the text's first word.)
  scatter: { es: 'meter en {target} {n} palabras de {words}, al azar, nunca más de {run} seguidas', en: 'put {n} words of {words} into {target} at random, never more than {run} in a row', group: 'text',
    fields: [TARGET, F('n', 'number', 5, { min: 1 }), F('words', 'long', '', { es: 'lista de palabras', en: 'list of words' }), F('run', 'number', 3, { min: 1 })],
    run(ctx, a) {
      const rnd = ctx.io.random || Math.random, list = pieces(ctx.S(a.words), 'word'), n = Math.floor(ctx.N(a.n, 5)), most = Math.max(1, Math.floor(ctx.N(a.run, 3)));
      if (!(n >= 1) || !list.length) return;
      for (const id of ctx.targets(a.target)) {
        const c = ctx.io.part(id); if (!c?.ttText) continue;
        const mixed = [...list].sort(() => rnd() - 0.5), had = new Set(), picked = [];
        for (const w of mixed) { if (!had.has(w)) { had.add(w); picked.push(w); } if (picked.length >= n) break; }
        const pool = pieces(ctx.rt.str(c.ttText.text), 'word').map(text => ({ text, own: true }));
        for (const text of picked) {
          let done = false;
          for (let attempt = 0; attempt < 100 && !done; attempt++) {
            const pos = Math.floor(rnd() * (pool.length + 1));
            let streak = 0;
            for (let i = pos - 1; i >= 0 && !pool[i].own; i--) streak++;
            for (let j = pos; j < pool.length && !pool[j].own; j++) streak++;
            if (streak < most) { pool.splice(pos, 0, { text, own: false }); done = true; }
          }
          if (!done) pool.splice(pool.findIndex(w => w.own) + 1, 0, { text, own: false });
        }
        c.ttText.text = pool.map(w => w.text).join(' ');
      }
    } },
  // (a picture of letters: js/tt/char-art.js. The words are one more layer of it, painted over the others)
  letters: { es: 'escribir {text} en la línea {row} del dibujo de {target}', en: 'write {text} on line {row} of the picture of {target}', group: 'text',
    fields: [TARGET, F('text', 'text', ''), F('row', 'number', 0, { es: 'línea, contada desde su suelo', en: 'line, counted from its ground' }), F('tone', 'word', '', { es: 'con el tono (uno de los del dibujo)', en: 'in the tone (one of the picture\'s)' })],
    run(ctx, a) {
      const text = ctx.S(a.text), row = Math.round(ctx.N(a.row)), tone = String(a.tone || '');
      for (const id of ctx.targets(a.target)) { const c = ctx.io.part(id), art = c?.ttText?.art; if (art && Array.isArray(art.layers)) c.ttText.art = { ...art, layers: [...art.layers, { type: 'words', row, text, tone }] }; }
    } },
  // — how it looks and where it is —
  set: { es: 'poner {prop} de {target} a {value} en {s} s', en: 'set {prop} of {target} to {value} over {s} s', group: 'look',
    fields: [F('prop', 'choice', 'x', { options: Object.keys(PROPS), from: 'PROPS' }), TARGET, F('value', 'number', 0, { byProp: true }), SECONDS, CURVE, AFTER],
    run(ctx, a) { const P = PROPS[a.prop]; if (P) for (const id of ctx.targets(a.target)) ctx.rt.tween(id, a.prop, ctx.cast(P, a.value), ctx.N(a.s), a.curve, ctx.N(a.after)); } },
  add: { es: 'sumar {by} a {prop} de {target} en {s} s', en: 'add {by} to {prop} of {target} over {s} s', group: 'look',
    fields: [F('by', 'number', 1), F('prop', 'choice', 'x', { options: Object.keys(PROPS).filter(k => PROPS[k].kind === 'number'), from: 'PROPS' }), TARGET, SECONDS, CURVE],
    run(ctx, a) { const P = PROPS[a.prop]; if (P?.kind === 'number') for (const id of ctx.targets(a.target)) ctx.rt.tween(id, a.prop, ctx.rt.aim(id, a.prop) + ctx.N(a.by), ctx.N(a.s), a.curve); } },
  show: { es: 'mostrar {target}', en: 'show {target}', group: 'look', fields: [TARGET], run(ctx, a) { for (const id of ctx.targets(a.target)) ctx.rt.seen(id, true); } },
  hide: { es: 'esconder {target}', en: 'hide {target}', group: 'look', fields: [TARGET], run(ctx, a) { for (const id of ctx.targets(a.target)) ctx.rt.seen(id, false); } },
  paper: { es: 'poner {prop} de la página a {value} en {s} s', en: 'set the page\'s {prop} to {value} over {s} s', group: 'look',
    fields: [F('prop', 'choice', 'bg', { options: Object.keys(PAPER), from: 'PAPER' }), F('value', 'number', 0, { byProp: true }), SECONDS, CURVE],
    run(ctx, a) { const P = PAPER[a.prop]; if (P) ctx.rt.tween('', a.prop, ctx.cast(P, a.value), ctx.N(a.s), a.curve); } },
  // — what it is: still, solid, with weight —
  body: { es: '{target} pasa a ser {kind}', en: '{target} becomes {kind}', group: 'body',
    fields: [TARGET, F('kind', 'choice', 'falls', { options: BODIES, es: { still: 'quieto', solid: 'sólido', falls: 'con peso' }, en: { still: 'still', solid: 'solid', falls: 'with weight' } })],
    run(ctx, a) { if (BODIES.includes(a.kind)) for (const id of ctx.targets(a.target)) { const c = ctx.io.part(id); if (c) ctx.rt.swap(c, withBody(c, a.kind), ['collision', 'dynamicBody']); } } },
  grab: { es: '{target} {on} cogerse con el dedo', en: '{target} {on} be taken with a finger', group: 'body',
    fields: [TARGET, F('on', 'choice', 'yes', { options: ['yes', 'no'], es: { yes: 'puede', no: 'ya no puede' }, en: { yes: 'can', no: 'can no longer' } })],
    run(ctx, a) { for (const id of ctx.targets(a.target)) { const c = ctx.io.part(id); if (!c) continue; const on = a.on !== 'no'; ctx.rt.swap(c, withDraggable(on && !c.dynamicBody ? withBody(c, 'falls') : c, on), ['collision', 'dynamicBody', 'draggable']); } } },
  push: { es: 'empujar {target} con {x} , {y} m/s', en: 'push {target} at {x} , {y} m/s', group: 'body', fields: [TARGET, F('x', 'number', 0, { unit: 'm/s' }), F('y', 'number', 3, { unit: 'm/s' })],
    run(ctx, a) { const vx = ctx.N(a.x), vy = ctx.N(a.y); for (const id of ctx.targets(a.target)) ctx.rt.push(id, vx, vy); } },
  clone: { es: 'hacer una copia de {target}, a {dx} , {dy} m', en: 'make a copy of {target}, {dx} , {dy} m away', group: 'body',
    fields: [TARGET, F('dx', 'number', 0, { unit: 'm' }), F('dy', 'number', 0, { unit: 'm' }), F('as', 'choice', 'now', { options: ['now', 'start'], es: { now: 'como está ahora', start: 'como era al empezar' }, en: { now: 'as it is now', start: 'as it was at the start' } })],
    run(ctx, a) { const dx = ctx.N(a.dx), dy = ctx.N(a.dy); for (const id of ctx.targets(a.target)) ctx.rt.clone(id, dx, dy, a.as === 'start'); } },
  remove: { es: 'quitar {target}', en: 'remove {target}', group: 'body', fields: [TARGET], run(ctx, a) { for (const id of ctx.targets(a.target)) ctx.rt.remove(id); } },
  // — sound —
  tone: { es: 'sonar a {hz} Hz durante {s} s', en: 'sound {hz} Hz for {s} s', group: 'sound',
    fields: [F('hz', 'number', 440, { min: 20, max: 12000, unit: 'Hz' }), F('s', 'number', 0.15, { min: 0.01, max: 20, unit: 's' }), F('wave', 'choice', 'sine', { options: WAVES, es: WAVE_ES, en: WAVE_EN }),
      VOL, F('slide', 'number', 0, { unit: 'Hz', es: 'sube o baja', en: 'slides by' }),
      F('fade', 'choice', 'out', { options: FADES, es: FADE_ES, en: FADE_EN }), AFTER, ...GOES(12000), PEAK,
      F('tremble', 'number', 0, { min: 0, max: 60, es: 'tiembla tantas veces por segundo', en: 'it trembles so many times a second' }), F('trembleBy', 'number', 0, { min: 0, unit: 'Hz', es: 'subiendo y bajando', en: 'up and down by' }),
      F('muffle', 'number', 0, { min: 0, max: 20000, unit: 'Hz', es: 'apagado: solo pasa lo que hay por debajo de (0: todo)', en: 'muffled: only what is under this gets through (0: all of it)' })],
    run(ctx, a) {
      const o = { hz: clamp(ctx.N(a.hz, 440), 20, 12000), s: clamp(ctx.N(a.s, 0.15), 0.01, 20), wave: WAVES.includes(a.wave) ? a.wave : 'sine', vol: clamp(ctx.N(a.vol, 0.5), 0, 1), slide: ctx.N(a.slide), fade: FADES.includes(a.fade) ? a.fade : 'out', after: Math.max(0, ctx.N(a.after)) };
      // (what only some notes say is told only for them)
      for (const k of ['to', 'via', 'tremble', 'trembleBy', 'muffle']) { const v = Math.max(0, ctx.N(a[k])); if (v > 0) o[k] = v; }
      if (o.via > 0) o.viaAt = clamp(ctx.N(a.viaAt, 0.5), 0, 1);
      if (o.fade === 'swell') o.peak = clamp(ctx.N(a.peak, 0.5), 0, 1);
      ctx.io.tone(o);
    } },
  hiss: { es: 'un soplo de ruido a {hz} Hz durante {s} s', en: 'a hiss of noise at {hz} Hz for {s} s', group: 'sound',
    fields: [F('hz', 'number', 1500, { min: 20, max: 16000, unit: 'Hz' }), F('s', 'number', 0.1, { min: 0.01, max: 20, unit: 's' }), F('kind', 'choice', 'band', { options: NOISES, es: NOISE_ES, en: NOISE_EN }),
      F('q', 'number', 1, { min: 0.1, max: 30, es: 'cuánto se ciñe a ese tono', en: 'how close it keeps to that pitch' }), VOL, F('fade', 'choice', 'out', { options: HISS_FADES, es: FADE_ES, en: FADE_EN }), AFTER, ...GOES(16000), PEAK],
    run(ctx, a) {
      const o = { hz: clamp(ctx.N(a.hz, 1500), 20, 16000), s: clamp(ctx.N(a.s, 0.1), 0.01, 20), kind: NOISES.includes(a.kind) ? a.kind : 'band', q: clamp(ctx.N(a.q, 1), 0.1, 30), vol: clamp(ctx.N(a.vol, 0.5), 0, 1), fade: HISS_FADES.includes(a.fade) ? a.fade : 'out', after: Math.max(0, ctx.N(a.after)) };
      for (const k of ['to', 'via']) { const v = Math.max(0, ctx.N(a[k])); if (v > 0) o[k] = v; }
      if (o.via > 0) o.viaAt = clamp(ctx.N(a.viaAt, 0.5), 0, 1);
      if (o.fade === 'swell') o.peak = clamp(ctx.N(a.peak, 0.5), 0, 1);
      ctx.io.hiss?.(o);
    } },
  breath: { es: 'mantener un soplo de ruido a {hz} Hz', en: 'hold a breath of noise at {hz} Hz', group: 'sound',
    fields: [F('hz', 'number', 1000, { min: 20, max: 16000, unit: 'Hz' }), F('kind', 'choice', 'band', { options: NOISES, es: NOISE_ES, en: NOISE_EN }), F('q', 'number', 1, { min: 0.1, max: 30, es: 'cuánto se ciñe a ese tono', en: 'how close it keeps to that pitch' }),
      F('vol', 'number', 0.2, { min: 0, max: 1, es: 'volumen', en: 'volume' }),
      F('sway', 'number', 0, { min: 0, max: 1, es: 'su volumen va y viene', en: 'its volume comes and goes by' }), F('swayHz', 'number', 0.1, { min: 0, max: 20, es: 'tantas veces por segundo', en: 'so many times a second' }),
      F('drift', 'number', 0, { min: 0, unit: 'Hz', es: 'su tono va y viene', en: 'its pitch comes and goes by' }), F('driftHz', 'number', 0.1, { min: 0, max: 20, es: 'tantas veces por segundo', en: 'so many times a second' }),
      F('as', 'word', '', { es: 'su nombre (para mantener varios)', en: 'its name (to hold several)' })],
    run(ctx, a) {
      ctx.io.breath?.((ctx.self || '') + '~' + String(a.as || ''), { hz: clamp(ctx.N(a.hz, 1000), 20, 16000), kind: NOISES.includes(a.kind) ? a.kind : 'band', q: clamp(ctx.N(a.q, 1), 0.1, 30), vol: clamp(ctx.N(a.vol, 0.2), 0, 1),
        sway: clamp(ctx.N(a.sway), 0, 1), swayHz: clamp(ctx.N(a.swayHz, 0.1), 0, 20), drift: Math.max(0, ctx.N(a.drift)), driftHz: clamp(ctx.N(a.driftHz, 0.1), 0, 20) });
    } },
  hum: { es: 'mantener un tono de {hz} Hz', en: 'hold a tone at {hz} Hz', group: 'sound',
    fields: [F('hz', 'number', 220, { min: 20, max: 12000, unit: 'Hz' }), F('wave', 'choice', 'sine', { options: WAVES, es: WAVE_ES, en: WAVE_EN }), F('vol', 'number', 0.5, { min: 0, max: 1, es: 'volumen', en: 'volume' })],
    run(ctx, a) { ctx.io.hum?.(ctx.self || '', { hz: clamp(ctx.N(a.hz, 220), 20, 12000), wave: WAVES.includes(a.wave) ? a.wave : 'sine', vol: clamp(ctx.N(a.vol, 0.5), 0, 1) }); } },
  hush: { es: 'callar el tono y los soplos', en: 'let the tone and the breaths go', group: 'sound', fields: [], run(ctx) { ctx.io.hum?.(ctx.self || '', null); } },
  sound: { es: 'sonar {name}', en: 'play {name}', group: 'sound', fields: [F('name', 'choice', 'click', { options: [], from: 'SOUNDS' }), F('vol', 'number', 1, { min: 0, max: 1, es: 'volumen', en: 'volume' }), F('pitch', 'number', 0, { unit: 'Hz', es: 'tono', en: 'pitch' })],
    run(ctx, a) { ctx.io.sound(String(a.name || 'click'), { volume: clamp(ctx.N(a.vol, 1), 0, 1), pitch: ctx.N(a.pitch) || undefined }); } },
  // — numbers the game keeps —
  var: { es: '{name} {op} {value}', en: '{name} {op} {value}', group: 'flow',
    fields: [F('name', 'var', 'puntos'), F('op', 'choice', 'add', { options: ['set', 'add'], es: { set: 'pasa a valer', add: 'sube en' }, en: { set: 'becomes', add: 'goes up by' } }), F('value', 'number', 1), F('of', 'part', '', { es: 'de (vacío: del juego; si no, un valor que ese texto guarda)', en: 'of (empty: the game\'s; else a value that text keeps)' })],
    // (the value is worked out once: a sum that throws a die throws it once)
    run(ctx, a) {
      const name = String(a.name || '').trim(); if (!name) return;
      const set = a.op === 'set', v = set ? ctx.V(a.value) : ctx.N(a.value);
      if (a.of) { for (const id of ctx.targets(a.of)) { const mine = (ctx.io.part(id).ttVars ||= {}); mine[name] = set ? v : num(Number(mine[name])) + v; } return; }
      ctx.io.vars[name] = set ? v : num(Number(ctx.io.vars[name])) + v;
    } },
  // — the order of things —
  wait: { es: 'esperar {s} s', en: 'wait {s} s', group: 'flow', fields: [F('s', 'number', 1, { min: 0, unit: 's' })], run: (ctx, a) => Math.max(0, ctx.N(a.s)) },
  if: { es: 'si {test}', en: 'if {test}', group: 'flow', fields: [F('test', 'test', 'puntos >= 10'), F('do', 'blocks', []), F('else', 'blocks', [], { es: 'si no', en: 'else' })],
    run: (ctx, a) => ctx.list(ctx.T(a.test) ? a.do : a.else) },
  repeat: { es: 'repetir {times} veces', en: 'repeat {times} times', group: 'flow', fields: [F('times', 'number', 3, { min: 0, es: '0: sin fin', en: '0: for ever' }), F('do', 'blocks', []), F('while', 'test', '', { es: 'mientras (vacío: siempre)', en: 'while (empty: always)' })],
    run: (ctx, a) => (function* () {
      const n = Math.floor(ctx.N(a.times)), asks = typeof a.while === 'string' ? a.while.trim() !== '' : a.while != null;
      for (let i = 0; n <= 0 || i < n; i++) {
        if (asks && !ctx.T(a.while)) return undefined; // (asked before every turn)
        const before = ctx.rt.time;
        if ((yield* ctx.list(a.do)) === STOP) return STOP;
        if (n <= 0 && ctx.rt.time === before) yield 0; // for ever: once a tick at most
      }
    })() },
  log: { es: 'escribir {text} en la consola', en: 'write {text} in the console', group: 'flow', fields: [F('text', 'text', ''), F('look', 'word', '', { es: 'con este estilo (CSS)', en: 'in this style (CSS)' })],
    run(ctx, a) { ctx.io.log?.(ctx.S(a.text), typeof a.look === 'string' ? a.look : ''); } },
  send: { es: 'avisar {name}', en: 'call out {name}', group: 'flow', fields: [F('name', 'word', 'aviso')], run(ctx, a) { ctx.rt.send(ctx.S(a.name)); } },
  go: { es: 'ir a {to}', en: 'go to {to}', group: 'flow', fields: [F('to', 'page', 'next')], run(ctx, a) { ctx.rt.go(String(a.to || 'next')); return STOP; } },
  stop: { es: 'parar {what}', en: 'stop {what}', group: 'flow',
    fields: [F('what', 'choice', 'this', { options: ['this', 'mine', 'all'], es: { this: 'esta regla', mine: 'todas las de este texto', all: 'todas' }, en: { this: 'this rule', mine: 'all of this text\'s', all: 'all' } })],
    run(ctx, a) { if (a.what === 'all') ctx.rt.halt(null); else if (a.what === 'mine') ctx.rt.halt(ctx.self || ''); return STOP; } }
};
// the pages `go` may name besides a page's own id
export const PAGES = { next: { es: 'la página siguiente', en: 'the next page' }, prev: { es: 'la página anterior', en: 'the page before' }, first: { es: 'la primera página', en: 'the first page' }, again: { es: 'esta página otra vez', en: 'this page again' }, restart: { es: 'el principio del juego', en: 'the start of the game' } };
// the texts a block may name besides a part's own id
export const TARGETS = { '': { es: 'este texto', en: 'this text' }, '@other': { es: 'el otro', en: 'the other' }, '@all': { es: 'todos los textos', en: 'every text' } };

// a new rule and a new block, with every field at its default
export const newBlock = type => { const A = ACTIONS[type]; return A ? { type, ...Object.fromEntries(A.fields.map(f => [f.key, structuredClone(f.def)])) } : null; };
export const newRule = (type = 'tap') => { const E = EVENTS[type]; return E ? { when: { type, ...Object.fromEntries(E.fields.map(f => [f.key, structuredClone(f.def)])) }, do: [] } : null; };

const MAX_OPS = 200000, MAX_PARTS = 20000;
// the keys a rule may call by a word (the others by what they type: a, ñ, 9, or as the browser calls them: ArrowUp)
const KEY_NAMES = { espacio: ' ', space: ' ', intro: 'enter', arriba: 'arrowup', abajo: 'arrowdown', izquierda: 'arrowleft', derecha: 'arrowright', up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright' };

export function createRules(io) {
  const PAGE = '';              // the owner of the page's own rules
  const memory = new Map();     // 'owner|n' → what a rule remembers: its clock, what was true last tick, its run
  const runs = new Set();       // rules under way: { steps, wait, owner }
  const tweens = new Map();     // 'id|prop' → { id, prop, from, to, t, dur }
  const seqs = new Map();       // part → { i, n }: where its `next` is
  const written = new Map();    // part → the text it started with
  const presses = new Map();    // pointer → { part, t }
  let time = 0, dt = 1 / 60, ops = 0, moved = null, tickNo = 0; // tickNo: the tick under way (what starts in it does not also move on in it)
  let parts = 0;                // how many texts the page has (counted each tick, and as copies are made and texts removed)
  let lastKey = '';             // the key that last went down
  const down = new Set();       // the keys that are down now, as a browser names them, capitals aside
  let lastPress = { x: 0, y: 0 }; // where the page was last pressed (metres)
  let begun = false;            // a tick's clock has moved on, and its blocks have not run yet

  let ticking = false;
  const rulesOf = owner => (owner === PAGE ? io.pageRules() : io.rulesOf(owner)) || [];
  const mem = (owner, n) => { const k = owner + '|' + n; let m = memory.get(k); if (!m) memory.set(k, m = {}); return m; };
  const seq = id => { let s = seqs.get(id); if (!s) seqs.set(id, s = { i: 0, n: 0 }); return s; };
  const heldFor = owner => { let best = -1; for (const p of presses.values()) if (owner === PAGE || p.part === owner) best = Math.max(best, time - p.t); return best; };
  const rt = {
    get time() { return time; },
    seq, heldFor: owner => Math.max(0, heldFor(owner)),
    count: () => io.ids().filter(id => shown(io.part(id))).length,
    // how much of the page shows, in its metres
    span: () => { const v = io.view(); return { w: v.x1 - v.x0, h: v.y1 - v.y0 }; },
    pages: () => io.pages?.() || { at: 1, n: 1 }, touch: () => Boolean(io.touch?.()), grid: () => num(io.grid?.(), 1) || 1,
    reach: () => io.reach?.() || { scroll: 0, end: 0 },
    key: () => lastKey, date: () => io.clock?.() || new Date(), calm: () => Boolean(io.calm?.()), sounding: () => Boolean(io.sounding?.()),
    says: owner => rt.str(io.part(owner)?.ttText?.text), caret: () => num(io.caret?.()), pressed: () => lastPress,
    // what a sum reads of a text: de("name", "what")
    of(id, what) {
      const c = io.part(id); if (!c?.ttText) return 0;
      const name = String(what).trim().toLowerCase(), M = MEASURED.get(name);
      if (name === 'dice' || name === 'says') return rt.says(id); // (what it says now)
      if (M) { const z = io.size?.(id) || { w: num(c.box?.width), h: num(c.box?.height), lines: 1 }, k = M === MEASURES.lines ? 1 : num(c.transform?.scale, 1); return M.get(z) * k; }
      const P = PROP_BY_NAME.get(name);
      // (then a value the text keeps for itself)
      if (!P) { const mine = c.ttVars, k = String(what).trim(), w = mine && own(mine, k) ? mine[k] : 0; return typeof w === 'number' || typeof w === 'string' ? w : w === true ? 1 : 0; }
      const v = P.get(c, io);
      return typeof v === 'number' ? v : v === true ? 1 : typeof v === 'string' ? v : 0;
    },
    // a text as it reads in the page's language ({ es, en } texts)
    str: v => (v && typeof v === 'object' ? toText(v[io.lang] ?? v.es ?? v.en ?? '') : toText(v ?? '')),
    written: id => { if (!written.has(id)) written.set(id, rt.str(io.part(id)?.ttText?.text)); return written.get(id); },
    // a value on its way: where it will end (so two `add`s in a row add up)
    aim(id, prop) { const t = tweens.get(id + '|' + prop); if (t) return t.to; const c = io.part(id); return c ? PROPS[prop].get(c, io) : 0; },
    // (after: seconds it waits where it is before it sets off)
    tween(id, prop, to, s, curve, after = 0) {
      const page = id === PAGE, P = page ? PAPER[prop] : PROPS[prop], c = page ? null : io.part(id);
      if (!P || (!page && !c) || to === undefined) return;
      const wait = Math.max(0, num(after)), key = id + '|' + prop, slow = (s > 0 || wait > 0) && (P.kind === 'number' || P.kind === 'color');
      if (!slow) { tweens.delete(key); if (page) P.set(io, to); else P.set(c, to, io); return; }
      tweens.set(key, { id, prop, from: page ? P.get(io) : P.get(c, io), to, t: -wait, dur: Math.max(0, num(s)), ease: easeOf(curve), born: ticking ? tickNo : -1 });
    },
    // shown or not: a hidden text is not drawn, not pressed and not in anybody's way
    seen(id, yes) {
      const c = io.part(id); if (!c) return;
      c.graphic = { ...(c.graphic || {}), visible: yes };
      if (!yes && !c.ttOff) { c.ttOff = {}; for (const k of ['collision', 'dynamicBody', 'draggable']) if (c[k]) { c.ttOff[k] = c[k]; delete c[k]; } }
      else if (yes && c.ttOff) { Object.assign(c, c.ttOff); delete c.ttOff; }
    },
    // a part given other components: written into the live part (it stays the same object the engine holds)
    swap(c, next, names) { for (const k of names) { if (next[k]) c[k] = next[k]; else delete c[k]; } },
    // a shove: that speed added to the one it has (the engine takes a force for one tick: mass × speed ÷ tick)
    push(id, vx, vy) {
      const c = io.part(id); if (!c?.dynamicBody) return;
      const s = num(c.transform?.scale, 1), mass = Math.max(0.001, c.dynamicBody.autoMass === false ? num(c.dynamicBody.mass, 1) : num(c.box?.width) * num(c.box?.height) * s * s * 10);
      const f = c.force && typeof c.force === 'object' ? c.force : (c.force = { force: { x: 0, y: 0 }, torque: 0 });
      f.force = { x: num(f.force?.x) + mass * vx / dt, y: num(f.force?.y) + mass * vy / dt };
    },
    // (as it was at the start: the part the document has, whatever has become of it since)
    clone(id, dx, dy, old = false) {
      const c = io.part(id); if (!c || parts >= MAX_PARTS) return null;
      const copy = (old && io.original?.(id)) || structuredClone(c);
      copy.transform.pos = { x: num(copy.transform.pos.x) + dx, y: num(copy.transform.pos.y) + dy };
      delete copy.force; if (copy.draggable) copy.draggable = { ...copy.draggable, held: false, hands: [] };
      const made = io.spawn(copy, id);
      if (made) { parts++; written.set(made, rt.written(id)); emit('start', [made]); }
      return made;
    },
    remove(id) {
      if (!io.part(id)) return;
      io.remove(id); parts--;
      for (const k of [...tweens.keys()]) if (k.startsWith(id + '|')) tweens.delete(k);
      for (const r of [...runs]) if (r.owner === id) runs.delete(r);
      seqs.delete(id); written.delete(id); io.hum?.(id, null);
    },
    send(name) { if (name) emit('message', [PAGE, ...io.ids()], null, w => String(w.name || '') === name); },
    go(to) { moved = to; runs.clear(); },
    halt(owner) { if (owner === null) runs.clear(); else for (const r of [...runs]) if (r.owner === owner) runs.delete(r); }
  };

  // what a sum reads: the game's variables, then the names every page has
  const scopeOf = owner => ({ get: name => { if (own(io.vars, name)) return io.vars[name]; const b = BUILT.get(name.toLowerCase()); return b ? b.get(rt, owner) : undefined; }, random: io.random || Math.random, held: key => { const low = String(key).trim().toLowerCase(); return down.has(KEY_NAMES[low] ?? low); }, of: (id, what) => rt.of(id === '' || id == null ? owner : String(id), what), wide: (id, text) => num(io.measured?.(id === '' || id == null ? owner : String(id), text)), list: name => io.list?.(name) || null });

  function ctxOf(owner, extra) {
    const scope = scopeOf(owner), self = owner === PAGE ? null : owner;
    const ctx = {
      io, rt, self, other: extra?.other || null,
      V: v => value(v, scope), N: (v, d = 0) => numOf(v, scope, d), S: v => template(rt.str(v), scope), T: v => truth(value(v, scope)),
      // a field's value as the property wants it
      cast(P, v) { if (P.kind === 'number') return numOf(v, scope, undefined); if (P.kind === 'color') return /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(v).trim()) ? parseColor(v) : undefined; if (P.kind === 'test') return truth(value(v, scope)); if (P.kind === 'word') return template(rt.str(v), scope); return P.options?.includes(v) ? v : undefined; },
      targets(t) { if (typeof t === 'string' && t.includes('{')) t = template(t, scope); if (t === '@all') return io.ids(); if (t === '@other') return ctx.other && io.part(ctx.other) ? [ctx.other] : []; if (!t || t === '@self') return self && io.part(self) ? [self] : []; return io.part(t) ? [t] : []; },
      list: blocks => steps(blocks, ctx)
    };
    return ctx;
  }
  // the blocks of a list, one after another; a wait hands the seconds back to whoever runs the rule
  function* steps(blocks, ctx) {
    if (!Array.isArray(blocks)) return undefined;
    for (const a of blocks) {
      const A = ACTIONS[a?.type]; if (!A) continue;
      if (++ops > MAX_OPS) { console.warn('todo tipo: a rule did too much in one tick and was stopped'); return STOP; }
      let r;
      try { r = A.run(ctx, a); } catch (e) { console.warn(`todo tipo: the block "${a.type}" failed:`, e); continue; }
      if (r === STOP) return STOP;
      if (typeof r === 'number') { if (r > 0) yield r; } else if (r && typeof r.next === 'function') { if ((yield* r) === STOP) return STOP; }
    }
    return undefined;
  }
  // runs a rule until it waits or ends
  function advance(run) {
    for (;;) {
      const r = run.steps.next();
      if (r.done) { runs.delete(run); return; }
      if (!(r.value > 0)) { run.wait = 0; return; } // (a turn of an endless repeat: the next tick)
      run.wait += r.value;
      if (run.wait > 1e-9) return;
    }
  }
  // a rule runs once at a time: while it is under way, what would start it again is not heard
  function fire(owner, n, rule, extra) {
    const m = mem(owner, n);
    if (m.run && runs.has(m.run)) return false;
    const run = { steps: steps(rule.do, ctxOf(owner, extra)), wait: 0, owner, born: ticking ? tickNo : -1 };
    m.run = run; runs.add(run);
    advance(run);
    return true;
  }
  function emit(type, owners, extra = null, match = null) {
    let any = false;
    for (const owner of owners) rulesOf(owner).forEach((rule, n) => { if (rule?.when?.type === type && (!match || match(rule.when)) && fire(owner, n, rule, extra)) any = true; });
    return any;
  }
  // does this text answer a finger itself? (then the page's own finger rules leave it alone)
  const answers = id => { const c = io.part(id); return Boolean(c?.draggable) || rulesOf(id).some(r => EVENTS[r?.when?.type]?.pointer); };

  function asker(owner) {
    const scope = scopeOf(owner), c = owner === PAGE ? null : io.part(owner);
    let box;
    const mine = () => (box === undefined ? (box = c ? boxOf(c) : null) : box);
    return {
      dt, time, N: (v, d = 0) => numOf(v, scope, d), T: v => truth(value(v, scope)),
      held: () => heldFor(owner), span: () => rt.span(),
      pointerDist() { const B = mine(); if (!B || !shown(c)) return Infinity; let d = Infinity; for (const p of io.pointers()) d = Math.min(d, distToBox(B, p.x, p.y)); return d; },
      touching(which) {
        const B = mine(), out = new Set();
        if (!B || !shown(c)) return out;
        for (const id of which && which !== '@all' ? [which] : io.ids()) { if (id === owner) continue; const o = io.part(id); if (!shown(o)) continue; const O = boxOf(o); if (O && boxesTouch(B, O, TOUCH)) out.add(id); }
        return out;
      },
      outside() { const B = mine(), v = io.view(); if (!B) return false; const r = Math.hypot(B.hw, B.hh); return B.x + r < v.x0 || B.x - r > v.x1 || B.y + r < v.y0 || B.y - r > v.y1; }
    };
  }

  function start() {
    memory.clear(); runs.clear(); tweens.clear(); seqs.clear(); written.clear(); presses.clear();
    time = 0; moved = null; ticking = false; begun = false; lastKey = ''; down.clear(); lastPress = { x: 0, y: 0 };
    io.hum?.(null, null); // (a page that starts is silent)
    const ids = io.ids();
    parts = ids.length;
    for (const id of ids) rt.written(id);
    ops = 0;
    emit('start', [PAGE, ...ids]);
    // what a page sets by its screen is set before the page is first seen
    for (const owner of [PAGE, ...io.ids()]) rulesOf(owner).forEach((rule, n) => { const E = EVENTS[rule?.when?.type]; if (E?.first && E.poll(asker(owner), rule.when, mem(owner, n))) fire(owner, n, rule, null); });
  }
  // a tick starts: its clock (false: a tap has asked for another page since the last one, and tick() will say which)
  function begin(step = 1 / 60) {
    if (moved) return false;
    dt = step; time = Math.round((time + dt) * 1e9) / 1e9; ops = 0; tickNo++; ticking = true; begun = true; // (132 ticks are 2.2 s, not a hair less)
    return true;
  }
  function tick(step = 1 / 60) {
    if (moved) { const to = moved; moved = null; begun = false; ticking = false; return to; } // asked by a tap since the last tick
    if (!begun) begin(step);
    begun = false;
    // what happens by itself: clocks, a finger near, texts that meet, sums that come true
    const ids = io.ids();
    parts = ids.length;
    for (const owner of [PAGE, ...ids]) {
      const rules = rulesOf(owner);
      let q = null;
      for (let n = 0; n < rules.length; n++) {
        const E = EVENTS[rules[n]?.when?.type];
        if (!E?.poll || (owner === PAGE && E.scope === 'part')) continue;
        const got = E.poll(q ||= asker(owner), rules[n].when, mem(owner, n));
        if (got) fire(owner, n, rules[n], got === true ? null : got);
      }
    }
    // rules that were waiting
    // (a rule that began in this tick has waited nothing yet; a value sent on its way in it has not moved yet:
    // what a tick leaves is the page at that instant)
    for (const run of [...runs]) { if (!runs.has(run) || run.born === tickNo) continue; run.wait -= dt; if (run.wait <= 1e-9) advance(run); }
    // values on their way
    for (const [key, t] of tweens) {
      const page = t.id === PAGE, P = page ? PAPER[t.prop] : PROPS[t.prop], c = page ? null : io.part(t.id);
      if (!page && !c) { tweens.delete(key); continue; }
      if (t.born === tickNo) continue;
      t.t += dt;
      if (t.t < -1e-9) continue; // (it has not set off yet)
      const u = t.dur > 0 ? t.ease(Math.min(1, Math.max(0, t.t) / t.dur)) : 1, v = P.kind === 'color' ? t.from.map((f, i) => f + (num(t.to[i], 1) - f) * u) : t.from + (t.to - t.from) * u;
      if (page) P.set(io, v); else P.set(c, v, io);
      if (t.t >= t.dur) tweens.delete(key);
    }
    ticking = false;
    const to = moved; moved = null;
    return to; // a page to go to, or null
  }
  // the screen tells: a finger landed, lifted, tapped ({ part, pointer })
  const told = (type, e) => {
    ops = 0;
    if (e.part) emit(type, [e.part]);
    if (!e.part || !answers(e.part)) emit(type, [PAGE]);
  };
  // (a text the player writes in hears only its own keys; the page and every other text, all of them)
  const keyed = (type, e) => {
    const low = String(e?.key ?? '').toLowerCase(), at = e?.field ?? null;
    ops = 0;
    emit(type, [PAGE, ...io.ids().filter(id => id === at || !io.part(id)?.ttField)], null, w => { const want = String(w.key ?? '').toLowerCase(); return !want || (KEY_NAMES[want] ?? want) === low; });
  };
  return {
    start, begin, tick,
    press(e) { presses.set(e.pointer, { part: e.part || null, t: time }); if (typeof e.x === 'number' && typeof e.y === 'number') lastPress = { x: e.x, y: e.y }; told('press', e); },
    release(e) { told('release', e); presses.delete(e.pointer); },
    tap(e) { told('tap', e); },
    send: name => rt.send(name),
    // a key went down, or came up ({ key, field: the text it was typed in, if any }): the rules that wait for it, or for any
    key(e) { lastKey = String(e?.key ?? ''); down.add(lastKey.toLowerCase()); keyed('key', e); },
    keyup(e) { down.delete(String(e?.key ?? '').toLowerCase()); keyed('keyup', e); },
    // someone changed a variable from the browser's console
    typed(name) { ops = 0; emit('console', [PAGE, ...io.ids()], null, w => String(w.name || '') === name); },
    // what a sum reads on this page, for a text (or the page: '') — a text written with {sums} shows them live
    scope: scopeOf,
    // does this text answer a finger? (the pointer says so over it)
    answers,
    debug: () => ({ time: +time.toFixed(3), runs: runs.size, tweens: tweens.size, presses: presses.size, seqs: Object.fromEntries(seqs), vars: { ...io.vars } })
  };
}
