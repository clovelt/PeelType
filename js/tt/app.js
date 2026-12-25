// app.js — todo tipo's page: which game, played or edited.
//   todotipo.html                     the editor, on the game last worked on
//   todotipo.html?play                the same game, only played
//   todotipo.html?juego=000000        one of the games it comes with (js/tt/games.js)
//   todotipo.html?ejemplo=hola        a small page that shows one thing (js/tt/examples.js: what the tests play)
import { createPlayer } from './player.js';
import { measurer } from './text-part.js';
import { title } from './doc.js';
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
const player = createPlayer(host, { doc, playing: true, order });
globalThis.__tt = { player, stage: player.stage };
