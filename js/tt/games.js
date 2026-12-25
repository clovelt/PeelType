// games.js — the games that come with todo tipo: Gustavo's own text games, made again here part by part and
// block by block, to play as the originals do (the same words, sizes, times and sounds).
//   todotipo.html?juego=000000
// Each is a function of a measure (js/tt/text-part.js measurer) that returns a game document (js/tt/doc.js),
// written with the words of js/tt/make.js. Nothing here is code that runs while a game plays: every game is
// only parts, blocks and what a part does in a hand, so each can be opened in the editor and changed like any other.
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

// ── Cambiaremos el mundo empezando por las cortinas ──
// A curtain of text hangs over four windows of text, one in each corner. The mouse going by stirs it, a finger
// takes it by a letter and draws it aside, and behind it is what the windows say.
const CORTINA = 'Hace unos meses acompañé a Sabela a una tienda de telas al peso. Sus cortinas ya eran más parches que cortinas y el apaño con trece pinzas que hice en uno de los agujeros no servía de gran cosa más allá del particular interés estético. Ella quería hacer unas nuevas. Desde que le conozco ha ido cuidando y moldeando su casa en medida de sus posibilidades. Haciéndola hogar. Cualquier persona que va lo nota. Sin que ella haga nada, que lo hace, el espacio te arropa y te da la bienvenida. Una tela a cuadros verde oscuro es la escogida. Encaja con los tonos terrosos que invaden la casa como las plantas que pueblan cada esquina. Como los distintos muebles de madera con barniz oscuro; algunos heredados, otros encontrados, otros construidos. Me sigue pasando el quedarme mirando. Los cuadros, lámparas, libros, discos los “trinkets”; Algunos heredados, otros encontrados, otros construidos. Me sigo quedando mirando porque para mi son gestos de cuidado y de cariño a los que no termino de acostumbrarme. Me dan esperanza y envidia. Cómo arreglar hasta que toca dejar ir. Que bonito y que triste. Pienso en las cosas de este lugar que con el tiempo he aceptado como propias que nunca pensé que serían parte de mi. Fuera sale el sol. Abro las cortinas.';
const VENTANAS = [
  'En casa de mi madre, donde me crié, todo eran ventanas. Hace tiempo ya que la humedad se comió las cortinas. Ahora el sol tiene carta blanca y desgasta el color de los lomos de los libros, de los cuadros y madura la fruta y seca el pan y la piel de mi mamá.',
  'En mi primer piso no teníamos ventanas (Legalmente no era un piso). Solo una entrada de luz desde las puertas verde oscuro de la terraza. Nunca pensé que se podría echar de menos tener ventanas. Ahí aprendí a la fuerza, junto a mis plantas, que la luz es vida.',
  'En mi segundo piso teníamos ventanas con vistas al horizonte por un lado y unos tejados llenos de musgo donde veíamos criar a las gaviotas en el otro. En los casi dos años que viví allí no llegamos a colgar unas cortinas en aquellos tubos tan oxidados.',
  'Donde vivo ahora no hay cortinas. Ni las habrá. Estoy de paso. He tratado de hacer esto un hogar pero es difícil sabiendo que en unos meses ya me habré ido. No puedo pagarlo. Por primera vez tengo mi espacio y viene con mucha más soledad de la que soy capaz de gestionar.'
];

function cortinas(measure) {
  let doc = withVars(withTitle(newGame(), 'Cambiaremos el mundo empezando por las cortinas'), { pantalla: 1200, margen: 100, lado: 600, letra: 25, alza: 0 });
  doc = withPageLook(doc, 'p1', { bg: '#ffffff', ink: '#333333', fit: 'px' });
  // letters in cells, bold: the curtain 45 by 29, each window 21 by 13 of the same cells, a little paler and faint
  const cells = (text, cols, rows, more) => textPart({ text, cols, rows, weight: 700, size: 25 * PX, width: cols * 600 / 44 * PX, leading: 600 / 28 / 25, ...more });
  const grey = v => [v / 255, v / 255, v / 255, 1];
  doc = put(doc, 'p1', measure, [
    ...VENTANAS.map((text, i) => ['ventana' + (i + 1), cells(text, 21, 13, { color: grey(0x44), opacity: 0.22 })]),
    ['cortina', { ...cells(CORTINA, 45, 29, { color: grey(0x33) }), ttDoes: [{ type: 'cloth' }] }]
  ]);
  const all = (prop, value) => B('set', { prop, target: '@all', value });
  return withPageRules(doc, 'p1', [
    // The page's own measures, in px: a square as big as the screen lets it be less a margin (60 px on a screen
    // under 650 px wide, where it also sits 80 px higher; 100 on a wider one), 600 at most; 44 cells across it
    // and 28 down; letters of 1.9 cells, in whole px. The windows: the 21 cells on each side of the middle
    // and the 13 above and below it. A screen that changes size starts the page again.
    when('screen',
      B('if', { test: 'tiempo > 0', do: [B('go', { to: 'again' })] }),
      B('var', { name: 'pantalla', op: 'set', value: 'redondear(ancho * 100)' }),
      B('var', { name: 'margen', op: 'set', value: 'si(pantalla < 650, 60, 100)' }),
      B('var', { name: 'lado', op: 'set', value: 'min(pantalla - margen, redondear(alto * 100) - margen, 600)' }),
      B('var', { name: 'letra', op: 'set', value: 'suelo(lado / 44 * 1.9)' }),
      B('var', { name: 'alza', op: 'set', value: 'si(pantalla < 650, 0.8, 0)' }),
      all('size', 'letra / 100'), all('leading', 'lado / 28 / letra'), all('width', '21 * lado / 44 / 100'), all('y', 'alza'),
      B('set', { prop: 'width', target: 'cortina', value: '45 * lado / 44 / 100' }),
      ...[1, 2, 3, 4].flatMap(i => [
        B('set', { prop: 'x', target: 'ventana' + i, value: (i % 2 ? '-' : '') + '12 * lado / 44 / 100' }),
        B('set', { prop: 'y', target: 'ventana' + i, value: 'alza ' + (i < 3 ? '+' : '-') + ' 8 * lado / 28 / 100' })
      ])),
    // half a second of empty page, then all of it at once
    when('start', B('hide', { target: '@all' }), B('wait', { s: 0.5 }), B('show', { target: '@all' }))
  ]);
}

// ── Cuántos años. Cuántas cosas ──
// A house drawn with a story: what a mother keeps and will not throw away. Among its words, eighty-three of a
// hundred of her things, somewhere else every time the page starts. A thing is taken out with a finger; let go
// outside the house it is gone, let go inside it is back where it was.
const CASA = 'Cuando alguna de las cosas que dijimos que tirase se le da uso se reafirma: “¿Ves?” dice. Si fuese inmortal probablemente tendría razón y a ver quien le decía algo…Que jaleo. Junto a todo eso que sobra una etiqueta en un cofre que pone “Corales y Caracolas”. Cientos de piedras y conchas traídas de distintos lugares apliadas en el jardín, en los alféizar, en las mesas, en las estanterías. Ubicuas. La nevera llena de imanes de todos los museos que visitó. Decenas de libros que no sé si se habrá leído. Y fotos de toda una vida que, supuestamente, tuvo antes de que existiéramos. De cuando no tenía que cuidarnos. O de cuando sí pero que ni yo ni mis hermanos recordamos. Todo eso también eres tú. Todo eso sí guárdalo mamá. Ya lo tiro yo cuando no estés.';
const COSAS = 'botes espiralizadora yogurtera cargadores heladera cables vhs bolsas tazas parrilla manteles cajas estuches catálogos sobres folios bolígrafos tapas gomas cubiteras túpers exprimidor botellas cartas velas tarros sellos copas sillas telas bombillas hdmi cestas tickets pinzas fuelle zapatos espátulas cinta tornillos especias tijeras enciclopedias retales botones mantas revistas publicidad grapas cáscaras cartón palillos pajitas agujas macetas bicis infusiones fundas carpetas fruteros bolsos cepillos jabones detergentes dvds notas sartenes coladores bandejas juguetes canicas cordones tiritas medicamentos azucareros fuentes salvamanteles ralladores plancha pilas recibos toallas abrigos sombreros palos piñas esculturas figuritas esterillas flautas móviles alambres jarrones varilla termos cortinas relojes calendarios mandos marcos';
// the house: its corners in px of its own drawing, 1129.3 by 787.1
const PLANO = [[618.2, 0.5], [618.2, 71.8], [643.8, 71.8], [643.8, 96.5], [710.9, 96.5], [710.9, 49.7], [1072.2, 49.7], [1072.2, 393.5], [1128.8, 393.5], [1128.8, 599.2], [1035.1, 654], [778.1, 654], [743.6, 615.1], [743.6, 357.2], [714.5, 357.2], [714.5, 305.9], [390.2, 305.9], [390.2, 526.8], [407.9, 651.3], [314.3, 786.5], [238.5, 764.5], [87.5, 764.5], [87.5, 418.5], [0.5, 418.5], [0.5, 0.5]];

function casa(measure) {
  let doc = withVars(withTitle(newGame(), 'Cuántos años.Cuántas cosas'), { cosas: COSAS, hueco: 565 });
  doc = withPageLook(doc, 'p1', { bg: '#ffffff', ink: '#000000', fit: 'px' });
  // The page's own measures, in px. The drawing is shown as big as the screen lets it be with empty room all
  // round it: `hueco` on every side, 565 px of the drawing's own on a screen wider than tall and 30 on one
  // taller than wide, settled when the page starts. Letters of 22 px of the drawing, lines 1.6 of that apart.
  // (A browser keeps the sides of a drawing's frame in numbers of seven digits: 1129.300048828125 and
  // 787.0999755859375 are 1129.3 and 787.1 as it has them, and what it shows the drawing with.)
  const ANCHO = 1129.300048828125, ALTO = 787.0999755859375;
  const escala = `min(redondear(ancho * 100) / (${ANCHO} + 2 * hueco), redondear(alto * 100) / (${ALTO} + 2 * hueco))`;
  // let go, a thing stays if the hand is inside the house with its corners drawn in 30 px; the page it comes
  // from reads the hand as if the drawing filled the screen both ways, which stretches the house one way
  const estirada = (lado, de) => `redondear(${lado} * 100) / ((${de} + 2 * hueco) * de("", "tamaño"))`;
  doc = put(doc, 'p1', measure, [['casa', {
    ...textPart({ text: CASA, size: 22 * PX, leading: 1.6, outline: { points: PLANO, width: ANCHO, height: ALTO } }),
    ttDoes: [{ type: 'pull', words: '{cosas}', margin: 30 * PX, wide: estirada('ancho', 1129.3), tall: estirada('alto', 787.1), fade: 0.35, taken: 'coger', gone: 'tirar' }]
  }]]);
  return withPageRules(doc, 'p1', [
    // the room round the drawing, the size its words are measured at, and the things among them: once, as the page starts
    when('start',
      B('var', { name: 'hueco', op: 'set', value: 'redondear(1129.3 * (1 / si(redondear(ancho * 100) < redondear(alto * 100), 0.95, 0.5) - 1) * 0.5)' }),
      B('set', { prop: 'seen', target: 'casa', value: escala }),
      B('scatter', { target: 'casa', n: 83, words: '{cosas}', run: 3 })),
    // (a screen that changes size shows the same drawing bigger or smaller: nothing is set again)
    when('screen', B('set', { prop: 'scale', target: 'casa', value: escala })),
    // a note that climbs when a thing is taken, one that falls when it is thrown away
    when({ type: 'message', name: 'coger' }, B('tone', { hz: 320, slide: 160, s: 0.12, vol: 0.45, fade: 'line' })),
    when({ type: 'message', name: 'tirar' }, B('tone', { hz: 280, slide: -120, s: 0.18, vol: 0.45, fade: 'line' }))
  ]);
}

export const GAMES = {
  '000000': { title: '#000000', make: negro },
  'todo-lo-que-paso': { title: 'TODO LO QUE PASÓ MIENTRAS TÚ NO ESTABAS AQUÍ', make: semana },
  'while-inseguirdad': { title: 'While_Inseguirdad=True', make: flor },
  'cambiaremos-el-mundo': { title: 'Cambiaremos el mundo empezando por las cortinas', make: cortinas },
  'cuantos-anos': { title: 'Cuántos años.Cuántas cosas', make: casa }
};
