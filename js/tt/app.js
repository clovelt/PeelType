// app.js — todo tipo's page: which game, played or edited.
//   todotipo.html                     the editor, on the game last worked on
//   todotipo.html?play                the same game, only played
//   todotipo.html?juego=000000        one of the games it comes with (js/tt/games.js)
//   todotipo.html?ejemplo=hola        a small page that shows one thing (js/tt/examples.js: what the tests play)
import { createPlayer } from './player.js';
import { measurer } from './text-part.js';
import { title, pageLook, entitiesOf, fontSheets } from './doc.js';
import { loadLists } from './word-list.js';
import { EXAMPLES } from './examples.js';
import { GAMES } from './games.js';

const params = new URLSearchParams(location.search);
const root = document.getElementById('tt');
const measure = measurer(document.createElement('canvas').getContext('2d'));

const host = document.createElement('div');
host.className = 'tt-stage';
root.appendChild(host);

const game = GAMES[params.get('juego')] || (params.has('ejemplo') ? null : Object.values(GAMES)[0]);
const doc = game ? game.make(measure) : (EXAMPLES[params.get('ejemplo')] || EXAMPLES.hola)(measure);
if (game) document.title = title(doc) || document.title;
const order = { gpu: ['gpu', 'gl', '2d'], gl: ['gl', '2d'], '2d': ['2d'] }[params.get('letras')] || undefined; // tests: which drawer first
// What a page asks of the window itself. One that a phone lays out as wide as a desk shows it (page.tt.desk)
// gets what a web page that says nothing of phones gets: 980 px across, seen small and zoomed by hand. One
// with texts that are written in scrolls as a web page does, the window itself (css/todotipo.css).
const viewport = document.querySelector('meta[name="viewport"]'), ownViewport = viewport?.content || '';
function fitWindow(id) {
  const desk = pageLook(doc, id).desk === true, written = Object.values(entitiesOf(doc, id)).some(e => e?.components?.ttField);
  if (viewport) viewport.content = desk ? 'width=980' : ownViewport;
  host.classList.toggle('tt-desk', desk);
  document.documentElement.classList.toggle('tt-written', written);
}
fitWindow(doc.root);
// The families of letters a game brings from the web: its stylesheets are put in the page, and the game starts
// once they are read (or have failed, or three seconds have gone by), as a web page's own script waits for the
// stylesheets above it. The letters themselves come later, each when a text first needs it (js/tt/stage.js).
function bringFonts(urls) {
  const hosts = new Set(urls.map(u => new URL(u).origin));
  for (const h of hosts) { const l = document.createElement('link'); l.rel = 'preconnect'; l.href = h; document.head.appendChild(l); }
  return Promise.all(urls.map(u => new Promise(done => {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = u; l.onload = l.onerror = done;
    setTimeout(done, 3000);
    document.head.appendChild(l);
  })));
}
const [lists] = await Promise.all([loadLists(doc), bringFonts(fontSheets(doc))]); // (the long lists of words the game brings are read before it starts)
const player = createPlayer(host, { doc, lists, playing: true, order, on: { page: fitWindow } });
globalThis.__tt = { player, stage: player.stage };
