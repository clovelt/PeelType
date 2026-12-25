// games.js — the games that come with todo tipo: Gustavo's own text games, made again here part by part and
// block by block, to play as the originals do (the same words, sizes, times and sounds).
//   todotipo.html?juego=000000
// Each is a function of a measure (js/tt/text-part.js measurer) that returns a game document (js/tt/doc.js),
// written with the words of js/tt/make.js. Nothing here is code that runs while a game plays: every game is
// only parts and blocks, so each can be opened in the editor and changed like any other.
// Their pages are of real size (page.tt.fit 'px': a metre is a hundred px on every screen), as the web pages
// they come from: 0.48 m is 48 px.
import { newGame, textPart, withTitle, withVars, withPageLook, withPageRules, withGameRules, withConsole } from './doc.js';
import { put, when, B, pages } from './make.js';

const PX = 0.01; // a px of the original page, in metres

// ── #000000 ──
// A word in the dark. Held, the text goes by a word every tenth of a second under a tone that climbs, and the
// word sways more and more. Let go early and it starts over; let go late, or get to the end: morning.
const NEGRO = 'Otra vez me acuesto a la hora que me toca (23:30) sabiendo que será lo mismo que ayer. Tanto logro y no consigo algo tan sencillo como descansar. Mi cerebro, del que ya hablo como si no fuera parte de mí, parece no importarle ninguno de mis esfuerzos. Está esperando el momento de silencio para bombardearme con imágenes ideas miedos inseguridades quizáses y no encuentro un hueco por el que salirme. Antes tenía la luz, con ella me alejaba de enfrentarme a mí. Pero mi hermano no podía conciliar el sueño con ella encendida. Necesitaba oscuridad. Yo tuve que aprender a vivir con ella y ahora también la necesito. Otra idea. Otro pensamiento. Y si me levanto? Cuánto tiempo ha pasado ya? Qué hora es? Lucho por no mirar el móvil, lucho por no responder ese mensaje que sé que me acaba de llegar, lucho por no aferrarme a anotar esa idea que ahora parece mucho más importante que conseguir lo que llevo horas intentando Y si me rindo? Debería medicarme? No pido tanto. Jaquecas, miedos, otra idea. Esta es demasiado buena debería anotarla. No soy suficiente. Qué estoy haciendo? Respira medita haz algo. Noto sangre de apretar los dientes, la férula en el cajón del baño. Soy inmune a los ansíoliticos. Tengo ganas de hacer pis. Si me levanto será volver al punto uno, pero no quiero volver a mearme. Tenía 16 y aún me pasaba. Que vergüenza. Otra idea. Otro trauma. Otra cosa que había conseguido olvidar que vuelve. Exhala. Inhala. Exhala. Inhala. No sirve me rindo. Necesito que pare yo creo que no pido tanto por favor solo quiero dormirme';

function negro(measure) {
  let doc = withVars(withTitle(newGame(), '#000000'), { texto: NEGRO, leyendo: 0, fin: 0 });
  doc = withPageLook(doc, 'p1', { bg: '#000000', ink: '#ffffff', fit: 'px' });
  const word = B('next', { by: 'word', list: '{texto}' });
  const still = [B('var', { name: 'leyendo', op: 'set', value: 0 }), B('hush'), B('set', { prop: 'sway', value: 0 }), B('paper', { prop: 'cursor', value: 'show' })];
  const morning = text => [B('var', { name: 'fin', op: 'set', value: 1 }), B('paper', { prop: 'bg', value: '#ffffff' }), B('set', { prop: 'color', value: '#000000', s: 0.3, curve: 'out' }), B('set', { prop: 'glow', value: 0 }), B('text', { text })];
  return put(doc, 'p1', measure, [['palabra', textPart({ text: 'Otra', size: 48 * PX, leading: 0, color: [1, 1, 1, 1], glow: 10 * PX, glowColor: [1, 1, 1, 0.8] }), [
    when('start', word),
    when('press', B('if', { test: 'fin',
      do: [B('var', { name: 'fin', op: 'set', value: 0 }), B('paper', { prop: 'bg', value: '#000000' }), B('set', { prop: 'color', value: '#ffffff', s: 0.3, curve: 'out' }), B('set', { prop: 'glow', value: 10 * PX }), B('rewind'), word],
      else: [B('var', { name: 'leyendo', op: 'set', value: 1 }), B('paper', { prop: 'cursor', value: 'hide' }), B('hum', { hz: '200 + 20 * (paso - 1)', vol: 0.5 })] })),
    when({ type: 'hold', every: 0.1 }, B('if', { test: 'leyendo', do: [
      word, B('hum', { hz: '200 + 20 * (paso - 1)', vol: 0.5 }), B('set', { prop: 'sway', value: '0.08 * (paso - 1) / (pasos - 1)' }),
      B('if', { test: 'paso >= pasos', do: [...still, B('var', { name: 'fin', op: 'set', value: 1 }), B('wait', { s: 0.2 }), ...morning('Buenos días')] })
    ] })),
    when('release', B('if', { test: 'leyendo', do: [
      ...still,
      B('if', { test: 'paso - 1 < suelo(pasos * 0.25)', do: [B('rewind'), word], else: morning('¿Buenos días?') })
    ] }))
  ]]]);
}

// ── TODO LO QUE PASÓ MIENTRAS TÚ NO ESTABAS AQUÍ ──
// A week, a screen a day: the day comes up, then what happened; a touch goes on to the next under a beep
// that is higher each time. Nothing goes back.
const SEMANA = [
  ['', 'TODO LO QUE PASÓ MIENTRAS TÚ NO ESTABAS AQUÍ'],
  ['14 DE MARZO DE 1998', 'Nazco yo y se lanza en Europa el videojuego Resident Evil 2 para PlayStation.'],
  ['15 MARZO DE 1998', 'Suharto (dictador indonesio) formaliza su nuevo gabinete en Yakarta en plena crisis financiera asiática.'],
  ['16 MARZO DE 1998', 'El Vaticano publica un documento oficial sobre la memoria del Holocausto titulado "Nosotros recordamos: una reflexión sobre la Shoá".'],
  ['17 MARZO DE 1998', 'Microsoft lanza la versión beta de Windows 98 para pruebas públicas.'],
  ['18 MARZO DE 1998', 'Se celebra una reunión clave de la OTAN para discutir la expansión hacia Europa del Este.'],
  ['19 MARZO DE 1998', 'El Parlamento del Reino Unido aprueba legislación relacionada con el proceso de paz en Irlanda del Norte, en el contexto previo al Acuerdo de Viernes Santo.'],
  ['20 MARZO DE 1998', 'En Japón se lanza oficialmente el videojuego Yoshi\'s Story para Nintendo 64.'],
  ['', 'Menos mal que ya naciste, qué semana más aburrida :(']
];

function semana(measure) {
  let doc = withVars(withTitle(pages(SEMANA.length), 'TODO LO QUE PASÓ MIENTRAS TÚ NO ESTABAS AQUÍ'), { letra: 0.24, bloque: 1 });
  SEMANA.forEach(([day, text], i) => {
    const id = `p${i + 1}`;
    doc = withPageLook(doc, id, { fit: 'px', cursor: 'hand' });
    doc = put(doc, id, measure, [
      ['dia', textPart({ text: day, size: 0.24, weight: 700, leading: 0, hang: 'top', width: 8 })],
      ['texto', textPart({ text, size: 0.24, leading: 0, hang: 'top', width: 8 })]
    ]);
  });
  const both = (prop, value) => ['dia', 'texto'].map(target => B('set', { prop, target, value }));
  const on = [B('tone', { hz: '300 + 700 * pagina / (paginas - 1)', s: 0.2, vol: 0.5 }), B('go', { to: 'next' })];
  return withGameRules(doc, [
    // the page's own measures: letters of 3% of the screen's width, between 16 and 24 px; lines of 800 px at
    // most, 20 px from each edge; the day on top (two lines' room), 20 px, then the text (four lines' room),
    // all of it in the middle of the screen
    when('screen',
      B('var', { name: 'letra', op: 'set', value: 'entre(ancho * 0.03, 0.16, 0.24)' }),
      ...both('size', 'letra'), ...both('width', 'min(8, ancho - 0.4)'),
      B('var', { name: 'bloque', op: 'set', value: 'max(2 * letra, de("dia", "altura")) + 0.2 + max(4 * letra, de("texto", "altura"))' }),
      B('set', { prop: 'y', target: 'dia', value: 'bloque / 2' }),
      B('set', { prop: 'y', target: 'texto', value: 'bloque / 2 - max(2 * letra, de("dia", "altura")) - 0.2' })),
    when('start',
      ...both('opacity', 0),
      B('set', { prop: 'opacity', target: 'dia', value: 1, s: 0.6, curve: 'ease' }),
      B('wait', { s: 1.2 }),
      B('set', { prop: 'opacity', target: 'texto', value: 1, s: 0.8, curve: 'ease' })),
    // a finger goes on as it lands, the mouse as it lets go; not before 2.2 s on a page, never past the last
    when('press', B('if', { test: 'tactil y tiempo >= 2.2 y pagina < paginas', do: on })),
    when('release', B('if', { test: 'no tactil y tiempo >= 2.2 y pagina < paginas', do: on }))
  ]);
}

// ── While_Inseguirdad=True ──
// A flower with many petals, one under another down a long page: "Me quiere." "No me quiere." A petal is
// pulled off with a finger and blows away; its place stays empty, and there are always more further down.
// Typed in the browser's console, `inseguridad = false` leaves only the ones that say yes.
function flor(measure) {
  let doc = withConsole(withVars(withTitle(newGame(), 'While_Inseguirdad=True'), { inseguridad: true }), ['inseguridad']);
  // a column 420 px wide at most (92% of the screen), 12 px in from each of its sides, that starts half a screen
  // down; under its last petal, a mark 1 px tall, 4 px below; then three screens of empty page
  doc = withPageLook(doc, 'p1', { bg: '#ffffff', ink: '#111111', fit: 'px', scroll: { past: 3, after: 0.05 } });
  const line = { size: 20 * PX, leading: 1.4, hang: 'top', align: 'left', width: 3.96, fill: true };
  const petal = text => ({ ...textPart({ text, ...line }), ttFlow: { above: 0.04, below: 0.04 }, ttDoes: [{ type: 'pluck' }] });
  doc = put(doc, 'p1', measure, [
    ['titulo', { ...textPart({ text: 'Era una flor con muchos pétalos', ...line, wrap: false }), ttFlow: { above: 0, below: 0.06 } }],
    ['me', petal('Me quiere.')],
    // without the doubt the petals that say no are not there: each leaves its room, a little less tall
    ['no', petal('No me quiere.'), [
      when({ type: 'message', name: 'calma' }, B('hide'), B('set', { prop: 'leading', value: 1.3 })),
      when({ type: 'message', name: 'duda' }, B('show'), B('set', { prop: 'leading', value: 1.4 }))
    ]]
  ]);
  const fit = B('set', { prop: 'width', target: '@all', value: 'min(4.2, ancho * 0.92) - 0.24' });
  const more = pairs => [
    B('repeat', { times: pairs, do: [B('clone', { target: 'me', as: 'start' }), B('clone', { target: 'no', as: 'start' })] }),
    fit, B('if', { test: 'no inseguridad', do: [B('send', { name: 'calma' })] })
  ];
  const said = 'background:#222;color:#bada55;padding:2px 6px;border-radius:3px;font-family:monospace';
  return withPageRules(doc, 'p1', [
    when('screen', fit),
    // twenty-four pairs to begin with; twenty more each time the mark under the last comes within 600 px of the screen
    when('start', ...more(23)),
    when({ type: 'when', test: 'fondo - desplazamiento - 0.01 <= alto + 6 y fondo - desplazamiento >= -6' }, ...more(20)),
    when({ type: 'console', name: 'inseguridad' }, B('if', { test: 'inseguridad',
      do: [B('send', { name: 'duda' }), B('log', { text: 'inseguridad == True', look: said })],
      else: [B('send', { name: 'calma' }), B('log', { text: 'inseguridad == False', look: said })] }))
  ]);
}

export const GAMES = {
  '000000': { title: '#000000', make: negro },
  'todo-lo-que-paso': { title: 'TODO LO QUE PASÓ MIENTRAS TÚ NO ESTABAS AQUÍ', make: semana },
  'while-inseguirdad': { title: 'While_Inseguirdad=True', make: flor }
};
