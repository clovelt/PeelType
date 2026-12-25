// app.js — todo tipo's page: which game, played or edited.
//   todotipo.html                 the editor, on the game last worked on
//   todotipo.html?play            the same game, only played
//   todotipo.html?ejemplo=hola    one of the games it comes with (js/tt/examples.js)
import { createPlayer } from './player.js';
import { measurer } from './text-part.js';
import { EXAMPLES } from './examples.js';

const params = new URLSearchParams(location.search);
const root = document.getElementById('tt');
const measure = measurer(document.createElement('canvas').getContext('2d'));

const host = document.createElement('div');
host.className = 'tt-stage';
root.appendChild(host);

const example = EXAMPLES[params.get('ejemplo')] || EXAMPLES.hola;
const order = { gpu: ['gpu', 'gl', '2d'], gl: ['gl', '2d'], '2d': ['2d'] }[params.get('letras')] || undefined; // tests: which drawer first
const player = createPlayer(host, { doc: example(measure), playing: true, order });
globalThis.__tt = { player, stage: player.stage };
