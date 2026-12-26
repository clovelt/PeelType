// games.js — the games that come with todo tipo: Gustavo's own text games, made again here part by part and
// block by block, to play as the originals do (the same words, sizes, times and sounds).
//   todotipo.html?juego=000000
// Each is a function of a measure (js/tt/text-part.js measurer) that returns a game document (js/tt/doc.js),
// written with the words of js/tt/make.js. Nothing here is code that runs while a game plays: every game is
// only parts, blocks and what a part does in a hand, so each can be opened in the editor and changed like any other.
// Their pages are of real size (page.tt.fit 'px': a metre is a hundred px on every screen), as the web pages
// they come from: 0.48 m is 48 px.
import { newGame, textPart, withTitle, withVars, withPageLook, withPageRules, withGameRules, withConsole, withLists, withFonts } from './doc.js';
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

// ── ¿Qué hace un chicle dando la vuelta a un árbol? ──
// A tree drawn with letters, a turn of it tall for every year since 1960 (sixty-six at least), and a piece of
// gum at its foot. Pressed, the gum goes once round the trunk and four lines up, leaving its trail; pressed
// while it turns, the turn is kept for after. The page follows it up. At the top: the title, a run of notes,
// and the whole tree to scroll up and down. Wind, leaves and a bird now and then; at night the page is black.
const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace';
const TONOS = {
  b1: '#43342a', b2: '#6a5140', b3: '#8c6c54', o1: '#9c4f1c', o2: '#c96f24', o3: '#e39545', o4: '#efb877',
  l1: '#244c33', l2: '#3a6b3a', l3: '#5c8a36', l4: '#8aab45', h1: '#138a1e', h2: '#22b52a', h3: '#5cc92e',
  g: { color: '#e0338a', weight: 700 }, a: { color: '#6b5a1e', weight: 700 }, s: '#f09bc6', t: { weight: 700 }
};
const NOCHE = {
  b1: '#8f7462', b2: '#ab8a72', b3: '#c8a488', o1: '#c4712f', o2: '#e08a3a', o3: '#f2a956', o4: '#ffd092',
  l1: '#3f7d55', l2: '#559a52', l3: '#7db348', l4: '#abd062', h1: '#1f8f2c', h2: '#2fbf37', h3: '#72dd3c',
  g: '#ff5fae', a: '#c4ab4e', s: '#a34a78'
};
// The tree, layer by layer (js/tt/char-art.js): the trunk, rough below and smooth above; dry twigs; its foot;
// the crown, placed by eye (x from the middle, y from the top of the trunk): pads of leaves, the tufts at the
// ends of the two long branches (drawn in on a narrow screen), twigs, six more lines of trunk, the two long
// branches, the two thick ones; three lines of grass; the question.
const HOJAS = { chars: '#*"%^&*#', tones: ['l1', 'l2', 'l3', 'l4'] }, RAMA = { tones: { lit: 'o3', mid: 'o2', shade: 'o1' } }, ESTRECHO = { keep: 8, full: 45, least: 2.5 };
const CORTEZA = { half: 4, turn: [0.35, 0.4],
  rough: { chars: [[0.3, '|'], [0.45, ';'], [0.57, ':'], [0.67, '#'], [0.74, '('], [0.81, ')'], [0.87, '=']], tones: [[0.25, 'b1'], [0.7, 'b2'], [null, 'b3']], rim: 'b1', nick: 0.12 },
  smooth: { chars: [[0.2, '|'], [0.25, ':'], [0.29, '.']], tones: [[-1, 'o4'], [2, 'o3'], [null, 'o2']], rim: 'o1' } };
const HIERBA = ['h1', 'h2', 'h3'];
const ARBOL = { below: 9, tall: 264, above: 43, tones: TONOS, palettes: { noche: NOCHE }, palette: '', layers: [
  { type: 'bark', ...CORTEZA, lines: 'tall' },
  { type: 'stubs', half: 4, every: 7, on: 3, from: 0.5, stop: 2, long: 0.6, left: ['`-.', '`-.__'], right: [".-'", "__.-'"], tone: 'b2' },
  { type: 'words', row: 0, col: -6, text: '_/', tone: 'b1' }, { type: 'words', row: 0, col: 5, text: '\\_', tone: 'b1' },
  { type: 'clump', at: 'tall', ...HOJAS, pads: [[2, 35, 8, 3.4], [-7, 32.5, 7, 2.8], [11, 33, 7, 3], [-15, 31, 7, 3], [16, 29, 7, 3.2], [-7, 27, 5.5, 2.4], [6, 28.5, 5, 2], [-17, 22, 6.5, 2.8], [-11, 24.5, 5, 2], [17, 24.5, 6, 2.4], [9, 22, 4, 1.8], [-4, 20, 3.5, 1.6], [-13, 15.5, 5, 2], [14, 13, 5.5, 2.2], [-9, 6, 5, 2], [11, 5, 5, 2], [12, -2, 3.5, 1.6], [-12, -3, 3.5, 1.5]] },
  { type: 'clump', at: 'tall', ...HOJAS, narrow: ESTRECHO, pads: [[-39, 18.3, 4.5, 1.8], [-33, 16.5, 3.5, 1.4], [-27, 14, 4, 1.6], [41, 23.8, 4.5, 1.8], [33, 22.5, 3.5, 1.5], [24, 21.8, 4, 1.7]] },
  { type: 'limb', at: 'tall', ...RAMA, paths: [[[4, 21], [2, 25], [3, 28], [0, 31], [2, 35]], [[-12, 18], [-11, 16], [-13, 15]], [[5, 11], [10, 11], [14, 13]], [[-8, 26], [-6, 27]], [[3, 16], [0, 18], [-4, 20]], [[-3, 7], [-6, 6], [-9, 6]], [[3, 6], [7, 4], [11, 5]], [[4, -5], [8, -3], [12, -2]], [[-4, -6], [-8, -4], [-12, -3]]] },
  { type: 'bark', at: 'tall', ...CORTEZA, lines: 6 },
  { type: 'limb', at: 'tall', ...RAMA, narrow: ESTRECHO, paths: [[[-4, 7, 3], [-11, 10.6, 2], [-16, 11, 2], [-23, 11.5, 2], [-28, 12.3, 1], [-35, 13.2, 1], [-31, 14.6, 1], [-36, 15.2, 1], [-40, 17, 1]], [[4, 9, 3], [7, 14, 2], [12, 16.5, 2], [17, 18, 2], [22, 20, 2], [29, 20, 1], [32, 21, 1], [38, 21.3, 1], [42, 22.5, 1]]] },
  { type: 'limb', at: 'tall', ...RAMA, paths: [[[-2.5, 5, 4], [-3, 10, 3], [-6, 15, 3], [-12, 18, 3], [-16, 20.5, 2], [-13, 22, 2], [-9, 23.5, 2], [-8, 26, 2], [-10, 29, 1], [-15, 31, 1]], [[2.5, 5, 4], [5, 11, 3], [3, 16, 3], [4, 22, 3], [7, 24, 2], [12, 25.5, 2], [15, 27, 2], [14, 29.5, 1], [10, 32, 1]]] },
  { type: 'strip', row: 0, chars: ",'\"vw", tones: HIERBA, share: 0.55, gap: 6, seeds: [2, 5, 8] },
  { type: 'strip', row: -1, chars: 'wWvV"w', tones: HIERBA, seeds: [null, -1, 10] },
  { type: 'strip', row: -2, chars: '",\'.v"', tones: HIERBA, share: 0.6, seeds: [4, -2, 9] },
  { type: 'words', row: -4, text: '¿QUÉ HACE UN CHICLE DANDO LA', tone: 't', tints: [['CHICLE', 'g']] },
  { type: 'words', row: -5, text: 'VUELTA A UN ÁRBOL?', tone: 't', tints: [['ÁRBOL', 'a']] }
] };

function vuelta(measure) {
  const V = (name, value) => B('var', { name, op: 'set', value }), mas = (name, value = 1) => B('var', { name, op: 'add', value });
  const say = name => B('send', { name }), hear = (name, ...blocks) => when({ type: 'message', name }, ...blocks);
  // prog: the turns it has gone, the one under way counted by what is done of it. camara: the lowest line of
  // the tree that shows, eased; sincam: it has none yet (the page has just started, or the screen has changed).
  let doc = withVars(withTitle(newGame(), '¿Qué hace un chicle dando la vuelta a un árbol?'), { vueltas: 66, hechas: 0, prog: 0, girando: 0, cola: 0, t0: 0, dur: 0.62, camara: 0, sincam: 1, libre: 0, noche: false, ene: -10 });
  doc = withPageLook(doc, 'p1', { bg: '#ffffff', ink: '#222222', fit: 'px' });
  doc = put(doc, 'p1', measure, [
    ['arbol', {
      ...textPart({ size: 22 * PX, font: MONO, leading: 1.15, hang: 'top', cols: 49, rows: 36, first: -7, seen: 1, art: ARBOL }),
      ttDoes: [{ type: 'coil', at: 'prog', radius: 7, rise: 4, half: 4, step: 48, head: '(@)', headTone: 'g', front: '~', frontTone: 'g', back: '.', backTone: 's' }]
    }],
    // the gum is pressed as a button is: a round place 72 px across that goes with it
    ['chicle', { ...textPart({ text: '', color: [0xe0 / 255, 0x33 / 255, 0x8a / 255, 1] }), ttSpot: { r: 36 * PX, label: 'Chicle: dar una vuelta' } }, [
      when('tap', B('if', { test: 'hechas < vueltas', do: [B('if', { test: 'girando',
        do: [V('cola', 'min(cola + 1, vueltas - hechas - 1)')],
        else: [V('t0', 'redondear(tiempo * 60)'), V('girando', 1), say('chicle')] })] }))
    ]]
  ]);
  return withPageRules(doc, 'p1', [
    // a turn a year; a turn takes 0.62 s (0.18 for whoever has asked for less motion); night by the clock: about
    // when the sun rises and sets in Spain, month by month; and the air: wind, and leaves over it
    when('start',
      V('vueltas', 'max(66, año - 1960)'),
      B('set', { prop: 'tall', target: 'arbol', value: 'vueltas * 4' }),
      V('dur', 'si(calma, 0.18, 0.62)'),
      V('noche', 'hora < palabra("8.6 8.2 7.5 7.6 7 6.8 7 7.4 7.9 8.3 7.8 8.5", mes) o hora >= palabra("18.2 18.8 19.6 20.8 21.3 21.8 21.7 21.2 20.3 19.3 18 17.9", mes)'),
      B('if', { test: 'noche', do: [say('luz')] }),
      B('breath', { as: 'viento', kind: 'low', hz: 420, q: 0.5, vol: '0.07 / 0.4', sway: '0.035 / 0.4', swayHz: 0.09, drift: 160, driftHz: 0.06 }),
      B('breath', { as: 'hojas', kind: 'band', hz: 4200, q: 0.7, vol: '0.012 / 0.4', sway: '0.009 / 0.4', swayHz: 0.17 })),
    // a bird, now and then: two to five quick notes that climb, once the page can be heard
    when('start', B('wait', { s: 0.7 }), B('repeat', { times: 0, do: [
      B('if', { test: 'suena', do: [
        V('trino', '2200 + suerte() * 1600'), V('notas', 'suelo(2 + suerte() * 4)'), V('fuerza', 'azar(0.015, 0.045)'), V('nota', 0),
        B('repeat', { times: 'notas', do: [
          V('f0', 'trino * azar(0.9, 1.1)'), V('f1', 'trino * azar(1.15, 1.5)'), V('dura', 'azar(0.06, 0.11)'),
          B('tone', { hz: 'f0', to: 'f1', s: 'dura', vol: 'fuerza / 0.4', fade: 'pluck', after: 'nota * 0.13' }), mas('nota')] })] }),
      B('wait', { s: '(1500 + suerte() * 4500) / 1000' })] })),
    // The page's own measures, in px. Letters as big as let 49 of them into the screen less 16 px on each side
    // (9 to 22 px); as many columns as fit, 49 to 93, an odd number; lines 1.15 letters apart; as many lines as
    // the screen holds, and one more if the last is cut. Once the tree is let loose, the page stays on the same line.
    when('screen',
      B('if', { test: 'libre', do: [V('fila', 'desplazamiento * 100 / linea')] }),
      V('hueco', 'redondear(ancho * 100) - 32'),
      V('letra', 'entre(hueco / (49 * 0.62), 9, 22)'),
      B('set', { prop: 'size', target: 'arbol', value: 'letra / 100' }),
      V('celda', `medir("arbol", "${'M'.repeat(49)}") * 100 / 49`),
      V('columnas', 'entre(suelo(hueco / celda), 49, 93)'),
      V('columnas', 'columnas - si(columnas % 2 == 0, 1, 0)'),
      B('set', { prop: 'cols', target: 'arbol', value: 'columnas' }),
      B('set', { prop: 'y', target: 'arbol', value: 'alto / 2' }),
      V('linea', 'letra * 1.15'),
      V('filas', 'techo(redondear(alto * 100) / linea)'),
      V('sincam', 1),
      B('if', { test: 'libre', do: [B('paper', { prop: 'long', value: 'de("arbol", "altura")' }), B('paper', { prop: 'at', value: 'fila * linea / 100' })] }),
      B('if', { test: 'tiempo == 0', do: [say('mirar')] })),
    // sixty times a second: the turn under way goes on, and when it is done the next one kept starts; at the
    // last one the gum is gone, the title is written over the tree and the notes sound
    when({ type: 'timer', every: 1 / 60 },
      B('if', { test: 'girando', do: [
        V('t', 'entre((redondear(tiempo * 60) - t0) / (dur * 60), 0, 1)'),
        V('prog', 'hechas + t'),
        B('if', { test: 't >= 1', do: [
          mas('hechas'), V('prog', 'hechas'), V('girando', 0),
          B('if', { test: 'hechas == vueltas', do: [B('hide', { target: 'chicle' }), B('letters', { target: 'arbol', text: 'LA VUELTA CHICLISTA', row: 'vueltas * 4 + 41', tone: 'g' }), say('remate')] }),
          B('if', { test: 'cola > 0 y hechas < vueltas', do: [mas('cola', -1), V('t0', 'redondear(tiempo * 60)'), V('girando', 1), say('chicle')] })] })] }),
      say('mirar')),
    // Where the page looks: at the start, so that the whole question reads at the bottom; then with the gum a
    // little over a third of the way up the screen; at the end, the title at the top. It gets there a little at
    // a time (at once for whoever has asked for less motion). The tree shows from that line up, the gum's
    // button goes where the gum is, and when the page has got to the top the whole tree is let loose to scroll.
    hear('mirar',
      V('visible', 'redondear(alto * 100) / linea'),
      V('meta', 'si(hechas == vueltas y no girando, vueltas * 4 + 44 - filas, max(-6 - (filas - visible), prog * 4 - visible * 0.38 - (filas - visible)))'),
      V('camara', 'si(sincam o calma, meta, camara + (meta - camara) * 0.12)'),
      V('sincam', 0),
      B('if', { test: 'abs(meta - camara) < 0.05', do: [V('camara', 'meta')] }),
      B('if', { test: 'no libre', do: [
        B('set', { prop: 'first', target: 'arbol', value: 'suelo(camara)' }),
        B('set', { prop: 'rows', target: 'arbol', value: 'filas' }),
        V('columna', '(columnas - 1) / 2 + redondear(7 * sen(prog * 360))'),
        V('piso', 'redondear(prog * 4)'),
        B('set', { prop: 'x', target: 'chicle', value: '(16 + (hueco - celda * columnas) / 2 + (columna + 0.5) * celda) / 100 - ancho / 2' }),
        B('set', { prop: 'y', target: 'chicle', value: 'alto / 2 - (filas - 1 - (piso - suelo(camara)) + 0.5) * linea / 100' }),
        B('if', { test: 'hechas == vueltas y no girando y camara == meta', do: [
          V('libre', 1),
          B('set', { prop: 'rows', target: 'arbol', value: 0 }),
          B('paper', { prop: 'scroll', value: 'bare' }),
          B('paper', { prop: 'long', value: 'de("arbol", "altura")' }),
          B('paper', { prop: 'cursor', value: 'updown' })] })] })),
    // the gum: a sticky "ñac" and a pop, a little higher every turn; a smack; and while it turns, the stretch
    // (rough, trembling more and more, from very low to tight) and the air it moves
    hear('chicle',
      V('sube', '1 + hechas / vueltas * 0.6'),
      B('tone', { hz: '170 * sube', to: '90 * sube', s: 0.09, vol: '0.25 / 0.4', fade: 'pluck' }),
      B('tone', { hz: '260 * sube', to: '900 * sube', s: 0.07, vol: '0.3 / 0.4', fade: 'pluck', after: 0.08 }),
      B('hiss', { kind: 'band', hz: 1500, q: 2, s: 0.05, vol: '0.18 / 0.4', fade: 'drop', after: 0.14 }),
      V('esfuerzo', 'hechas / (vueltas - 1)'),
      V('tira', '0.34 * potencia(2, esfuerzo * 2.3)'),
      B('tone', { wave: 'sawtooth', hz: '190 * tira', via: '520 * tira', viaAt: 0.8, to: '420 * tira', s: 'dur', vol: '0.11 / 0.4', fade: 'swell', peak: 0.6, tremble: '8 + esfuerzo * 7', trembleBy: '10 + esfuerzo * 22', muffle: '500 + 2200 * esfuerzo', after: 0.12 }),
      B('hiss', { kind: 'band', q: 3, hz: '350 * tira', via: '1500 * tira', viaAt: 0.55, to: '400 * tira', s: 'dur', vol: '0.22 / 0.4', fade: 'swell', peak: 0.5, after: 0.12 })),
    // the end: a run of notes made of the gum's own pop, another every time. A chord and a note to start from,
    // taken at random; the chord over three octaves; in one of four orders (up; in zigzag; down and up; any old
    // how); it always ends at the top
    hear('remate',
      V('acorde', 'elegir("0 4 7", "0 4 7 11", "0 4 7 9", "0 2 4 7", "0 5 7 10")'),
      V('tono', '440 * potencia(2, elegir(-7, -5, -2, 0, 2, 3) / 12)'),
      V('escalera', '""'), V('octava', 0),
      B('repeat', { times: 3, do: [V('j', 1), B('repeat', { times: 'palabras(acorde)', do: [V('escalera', 'juntar(escalera, palabra(acorde, j) + 12 * octava)'), mas('j')] }), mas('octava')] }),
      V('modo', 'elegir(1, 2, 3, 4)'),
      V('orden', 'escalera'),
      B('if', { test: 'modo == 2', do: [V('orden', '""'), V('j', 1), B('repeat', { times: 'palabras(escalera)', do: [
        V('orden', 'juntar(orden, palabra(escalera, si(j % 2 == 1, si(j < palabras(escalera), j + 1, j), j - 1)))'), mas('j')] })] }),
      B('if', { test: 'modo == 3', do: [V('orden', 'juntar(alreves(trozo(escalera, 1, 5)), trozo(escalera, 2, palabras(escalera)))')] }),
      B('if', { test: 'modo == 4', do: [V('orden', 'barajar(escalera)')] }),
      V('orden', 'juntar(orden, 36)'), V('cuando', 0.15), V('j', 1),
      B('repeat', { times: 'palabras(orden)', do: [
        V('f', 'tono * potencia(2, palabra(orden, j) / 12)'),
        B('tone', { hz: 'f * 0.29', to: 'f', s: 0.11, vol: '0.3 / 0.4', fade: 'pluck', after: 'cuando' }),
        mas('cuando', 'elegir(0.09, 0.11, 0.11, 0.16)'), mas('j')] })),
    // to try the night: ñ and then, within two seconds, 9
    when({ type: 'key' }, B('if', { test: 'tecla == "ñ"', do: [V('ene', 'tiempo')], else: [
      B('if', { test: 'tecla == "9" y tiempo - ene < 2', do: [V('noche', 'no noche'), say('luz')] }),
      V('ene', -10)] })),
    hear('luz', B('if', { test: 'noche',
      do: [B('paper', { prop: 'bg', value: '#000000' }), B('paper', { prop: 'ink', value: '#eeeeee' }), B('set', { prop: 'palette', target: 'arbol', value: 'noche' }), B('set', { prop: 'color', target: 'chicle', value: '#ff5fae' })],
      else: [B('paper', { prop: 'bg', value: '#ffffff' }), B('paper', { prop: 'ink', value: '#222222' }), B('set', { prop: 'palette', target: 'arbol', value: '' }), B('set', { prop: 'color', target: 'chicle', value: '#e0338a' })] }))
  ]);
}

// ── Hay mucha distancia entre tu casa y la mía ──
// A sentence that is written in. Between every two of its words stands the number of words a dictionary has
// between them. A space, and the sentence is measured again; Enter with the caret on one of the numbers, and
// the word after it becomes the one that is that far from the word before it.
// The page is the web page it comes from: a text of 1.6 rem in the browser's own sans-serif, its lines 1.6
// apart and 80 letters long at most, in the middle of the screen and 20 px from its edges; on a phone it is as
// wide as a desk shows it. Its dictionary is a list of the game's (js/tt/lists/lexico-es.txt).
const LETRAS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZñáéíóúÁÉÍÓÚ';
function distancia(measure) {
  let doc = withVars(withTitle(newGame(), 'Hay mucha distancia entre tu casa y la mía'), { texto: 'Hay mucha distancia entre tu casa y la mía', medido: '', partes: '', i: 0, en: 0, pos: 0, fin: 0, busca: 0, nuevo: 0 });
  doc = withPageLook(withLists(doc, { lexico: 'lexico-es' }), 'p1', { fit: 'px', desk: true });
  const V = (name, value) => B('var', { name, op: 'set', value });
  const say = name => B('send', { name }), hear = (name, ...blocks) => when({ type: 'message', name }, ...blocks);
  return put(doc, 'p1', measure, [['frase', { ...textPart({ text: '', size: 25.6 * PX, font: 'sans-serif', leading: 1.6 }), ttField: { cols: 80, margin: 20 * PX, enter: false, focus: true } }, [
    when('start', say('medir')),
    // `texto`, a list of words, is written with the distance between each two of them, and a space after it
    hear('medir',
      V('medido', 'palabra(texto, 1)'), V('i', 2),
      B('if', { test: 'palabras(texto) > 1', do: [B('repeat', { times: 'palabras(texto) - 1', do: [
        V('medido', 'unir(medido, " ", abs(lugar("lexico", palabra(texto, i - 1)) - lugar("lexico", palabra(texto, i))) - 1, " ", palabra(texto, i))'),
        V('i', 'i + 1')] })] }),
      B('text', { text: '{medido} ' })),
    // a space: what is written, without its numbers, its ? and its ..., is measured again
    when({ type: 'keyup', key: 'espacio' }, V('texto', 'quitar(dice, juntar(enteros(dice), "? ..."))'), say('medir')),
    // Enter: which of its words the caret is on, counting a space after each (`en`, when it is a number between two words)
    when({ type: 'key', key: 'intro' },
      V('partes', 'trozo(dice, 1, palabras(dice))'), V('en', 0), V('pos', 0), V('i', 1), V('busca', 'palabras(partes) > 0'),
      B('if', { test: 'busca', do: [B('repeat', { times: 'palabras(partes)', do: [B('if', { test: 'busca', do: [
        V('fin', 'pos + largo(palabra(partes, i))'),
        B('if', { test: 'cursor >= pos y cursor <= fin',
          do: [B('if', { test: 'i % 2 == 0 y palabras(formadas(palabra(partes, i), "0123456789")) == 1', do: [V('en', 'i')] }), V('busca', 0)],
          else: [V('pos', 'fin + 1'), V('i', 'i + 1')] })] })] })] }),
      // the word after the number becomes the one that far from the word before it, with whatever it ended in
      B('if', { test: 'en > 1 y en < palabras(partes)', do: [
        V('nuevo', 'lugar("lexico", palabra(partes, en - 1)) + palabra(partes, en) + 1'),
        B('if', { test: 'nuevo >= 1 y nuevo <= entradas("lexico")', do: [
          V('partes', `juntar(trozo(partes, 1, en), unir(entrada("lexico", nuevo), coletilla(palabra(partes, en + 1), "${LETRAS}")), trozo(partes, en + 2, palabras(partes)))`)] }),
        V('texto', 'quitar(partes, juntar(enteros(partes), "? ..."))'), say('medir')] }))
  ]]]);
}

// ── Yo ──
// A name in the middle of a wide sheet, "Yo", and around it the names of thirty-six people, the dearest
// nearest, each in a face of its own. The arrows or W A S D walk the name about (a press sends it there, the
// space bar back to the middle) and the sheet goes with it. Near someone, the name takes that person's face and
// turns, through a jumble of letters, into one of the things that person calls him; away from everyone, back to "Yo".
// The sums are in the px of the original's sheet, 4000 by 2800 with the name starting at 2000, 1400; a text's
// place is that, in metres from the page's middle. Every person keeps for itself (ttVars) where its middle is
// (px, py), what it calls him (motes), in what order it has them still to say (cola) and what it said last (dijo).
const YO_FACES = {
  comic: "'Comic Sans MS', 'Comic Sans', cursive, sans-serif",
  impact: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif",
  jacquard24GF: "'Jacquard 24', cursive",
  antonGF: "'Anton', sans-serif",
  unifrakturGF: "'UnifrakturMaguntia', cursive",
  silkscreenGF: "'Silkscreen', monospace",
  kablammoGF: "'Kablammo', cursive",
  princessSofiaGF: "'Princess Sofia', cursive",
  dynaPuffGF: "'DynaPuff', cursive",
  italiannoGF: "'Italianno', cursive",
  momoSignature: "'Momo Signature', cursive",
  creepsterGF: "'Creepster', cursive",
  ribeyeMarrowGF: "'Ribeye Marrow', cursive",
  allertaStencilGF: "'Allerta Stencil', sans-serif",
  irishGroverGF: "'Irish Grover', cursive",
  cinzelGF: "'Cinzel', serif",
  workbenchGF: "'Workbench', sans-serif",
  slackeyGF: "'Slackey', cursive",
  tradeWindsGF: "'Trade Winds', cursive",
  times: "'Times New Roman', 'DM Serif Display', Times, serif",
  audiowideGF: "'Audiowide', cursive",
  century: "'Century Gothic', 'Quicksand', 'Futura', sans-serif",
  rubikBeastlyGF: "'Rubik Beastly', cursive",
  trajan: "Trajan Pro, 'DM Serif Display', 'Times New Roman', serif",
  tourneyGF: "'Tourney', cursive",
  supermercadoOneGF: "'Supermercado One', cursive",
  megrimGF: "'Megrim', cursive",
  lato: "Lato, Arial, sans-serif",
  fingerPaintGF: "'Finger Paint', cursive",
  merriweather: "Merriweather, Georgia, serif",
  playfair: "'Playfair Display', Georgia, serif",
  codystarGF: "'Codystar', cursive",
  montserratAltGF: "'Montserrat Alternates', sans-serif",
  caesarDressingGF: "'Caesar Dressing', cursive",
  stackSansNotchGF: "'Stack Sans Notch', sans-serif"
};
const YO_PEOPLE = [
  ["Mamá", 1, "comic", "hijo Ro Roquiño Marcos Antón"],
  ["Papa", 1, "impact", "hijo Ro Roquiño Marcos Antón"],
  ["Sabela", 1, "jacquard24GF", "Flor cariño Roke Roque amor"],
  ["Antón", 1, "antonGF", "Ro Roque Marcos"],
  ["Marcos", 1, "unifrakturGF", "Ro Roque Antón"],
  ["Félix", 1, "silkscreenGF", "Roque Roquekes"],
  ["Carmen", 1, "kablammoGF", "Roque Bro"],
  ["Moncha", 1, "princessSofiaGF", "... hnmhmmmm ....."],
  ["Lúa", 1, "dynaPuffGF", "Guau GuauGuau GuauGuauGuau"],
  ["Corleone", 1, "italiannoGF", "Guaui GuauGuaui GuauGuauGuauino"],
  ["Julia", 1, "momoSignature", "Ro Roque primo primito"],
  ["Abuela", 1, "creepsterGF", "Roque"],
  ["Izán", 2, "ribeyeMarrowGF", "Ro Roque Roquito Roquetito"],
  ["Miguel", 2, "allertaStencilGF", "amigo Roque Socio Joven"],
  ["Guille", 2, "irishGroverGF", "meu Roque bro Roquekes Ekor"],
  ["Santi", 2, "cinzelGF", "meu Roque bro Roquekes Ekor"],
  ["Noé", 2, "workbenchGF", "Roque Roquekes"],
  ["April", 2, "slackeyGF", "Roque Roquekes"],
  ["Hakima", 2, "tradeWindsGF", "Roque"],
  ["Alma", 2, "times", "Roque"],
  ["Carlos", 2, "audiowideGF", "Roque Bro"],
  ["Xoana", 3, "century", "Roque"],
  ["Pilar", 3, "rubikBeastlyGF", "Roque ahijado"],
  ["Fran", 3, "trajan", "Roque capullo"],
  ["Eloy", 3, "tourneyGF", "Roque primo tonto"],
  ["Martina", 3, "supermercadoOneGF", "Roque primo tonto"],
  ["Xoan", 4, "megrimGF", "Roque"],
  ["Gael", 4, "lato", "Roque"],
  ["Eufrasio", 4, "fingerPaintGF", "Roque"],
  ["Astor", 4, "merriweather", "Roque"],
  ["Jimena", 4, "playfair", "Roque"],
  ["Tomás", 4, "codystarGF", "Roque"],
  ["Sara", 4, "montserratAltGF", "Roque"],
  ["Diego", 4, "caesarDressingGF", "Roque"],
  ["Gustavo", 4, "stackSansNotchGF", "Roque"],
  ["Ángel", 4, "", "Roque"]
];
const YO_FONTS = [
  'https://fonts.googleapis.com/css2?family=Inter:wght@400&family=Roboto:wght@400&family=Open+Sans:wght@400&family=Lato:wght@400&family=Montserrat:wght@400&family=Merriweather:wght@400&family=Playfair+Display:wght@400&family=Source+Sans+3:wght@400&family=PT+Serif:wght@400&family=Work+Sans:wght@400&family=Raleway:wght@400&family=Nunito:wght@400&family=Fira+Sans:wght@400&family=Inconsolata:wght@400&family=IBM+Plex+Sans:wght@400&family=IBM+Plex+Serif:wght@400&family=Poppins:wght@400&family=Karla:wght@400&family=Libre+Baskerville:wght@400&family=Noto+Serif:wght@400&family=Noto+Sans:wght@400&family=Quicksand:wght@400&family=Rubik:wght@400&family=Cabin:wght@400&family=Oxygen:wght@400&family=Josefin+Sans:wght@400&family=DM+Sans:wght@400&family=DM+Serif+Display:wght@400&family=Archivo:wght@400&family=Asap:wght@400&display=swap',
  'https://fonts.googleapis.com/css2?family=Momo+Signature&family=Oswald&family=Nunito&family=Bebas+Neue&family=Anton&family=Cinzel&family=Are+You+Serious&family=Bodoni+Moda&family=Permanent+Marker&family=Smooch+Sans&family=Press+Start+2P&family=Sawarabi+Mincho&family=Gruppo&family=Sacramento&family=VT323&family=Unica+One&family=Audiowide&family=Tourney&family=Slackey&family=Nixie+One&family=Allerta+Stencil&family=Silkscreen&family=Arizonia&family=Sigmar+One&family=Irish+Grover&family=UnifrakturMaguntia&family=DynaPuff&family=Megrim&family=Supermercado+One&family=Kelly+Slab&family=Codystar&family=Finger+Paint&family=Trade+Winds&family=Stack+Sans+Notch&family=Kablammo&family=Caesar+Dressing&family=Creepster&family=Ribeye+Marrow&family=Jacquard+24&family=Rubik+Beastly&family=Foldit&family=Workbench&family=Montserrat+Alternates&family=Unbounded&family=Princess+Sofia&family=Italianno&display=swap'
];

function yo(measure) {
  const N = YO_PEOPLE.length, ARIAL = 'Arial, sans-serif';
  const V = (name, value) => B('var', { name, op: 'set', value }), up = (name, value) => B('var', { name, op: 'add', value });
  const keeps = (who, name, value, op = 'set') => B('var', { name, op, value, of: who }); // a value one of the names keeps
  const of = (who, what) => `de(unir("n", ${who}), "${what}")`;                           // and what it has there
  let doc = withVars(withTitle(newGame(), 'Yo'), { rx: 2000, ry: 1400, vx: 0, vy: 0, cx: 0, cy: 0, gx: 0, gy: 0, ir: 0, antes: 0, ultima: 0, texto: 'Yo', revuelto: 0, ultimo: 0, cerca: 0, halo: 0 });
  doc = withPageLook(withFonts(doc, YO_FONTS), 'p1', { fit: 'px' });
  // the camera: where it would be with the name in the middle of the screen, never past the sheet's edges
  const aim = [V('tx', 'entre(rx - ancho * 50, 0, max(0, 4000 - ancho * 100))'), V('ty', 'entre(ry - alto * 50, 0, max(0, 2800 - alto * 100))')];
  const camera = [B('paper', { prop: 'camx', value: '(cx + ancho * 50 - 2000) / 100' }), B('paper', { prop: 'camy', value: '(1400 - cy - alto * 50) / 100' })];
  // a ring of people: from an angle drawn at random, each a golden angle on from the one before and somewhere in
  // the middle half of the ring's width, tried again while it is within 120 px of anyone already there
  const ring = (count, min) => [
    V('ang', 'suerte() * 360'),
    B('repeat', { times: count, do: [
      up('n', 1), V('ok', 0),
      B('repeat', { times: 15000, while: 'no ok', do: [
        up('ang', 137.50776405003785),
        V('rad', `${min} + 246 * (0.25 + 0.5 * suerte())`),
        V('wx', 'entre(2000 + cos(ang) * rad, 10, 3990)'), V('wy', 'entre(1400 + sen(ang) * rad, 10, 2790)'),
        V('ok', 'hipot(wx - 2000, wy - 1400) > 280'), V('j', 0),
        B('repeat', { times: N, while: 'ok y j < n - 1', do: [
          up('j', 1),
          V('ok', `hipot(${of('j', 'px')} - wx, ${of('j', 'py')} - wy) > max(120, (${of('j', 'width')} * 50 + 10) / 2)`)
        ] })
      ] }),
      keeps('n{n}', 'px', 'wx'), keeps('n{n}', 'py', 'wy'),
      keeps('n{n}', 'cola', `mezclar(${of('n', 'motes')})`)
    ] })
  ];
  // the next thing the one nearby calls him: through its list in an order drawn at random, drawn again when it
  // runs out (never starting with what it said last)
  const nextName = [
    B('if', { test: `palabras(${of('cerca', 'cola')}) == 0`, do: [
      keeps('n{cerca}', 'cola', `mezclar(${of('cerca', 'motes')})`),
      B('if', { test: `no mismo(${of('cerca', 'dijo')}, "") y palabras(${of('cerca', 'cola')}) > 1 y mismo(palabra(${of('cerca', 'cola')}, 1), ${of('cerca', 'dijo')})`, do: [
        keeps('n{cerca}', 'cola', `cambiar(${of('cerca', 'cola')}, 1, suelo(suerte() * (palabras(${of('cerca', 'cola')}) - 1)) + 2)`)
      ] })
    ] }),
    V('quiere', `palabra(${of('cerca', 'cola')}, 1)`),
    keeps('n{cerca}', 'cola', `trozo(${of('cerca', 'cola')}, 2, palabras(${of('cerca', 'cola')}))`),
    keeps('n{cerca}', 'dijo', 'quiere')
  ];
  // the name sets off to say something else, unless it says it already
  const turnInto = what => B('if', { test: `no mismo(${what}, texto)`, do: [V('texto', what), V('revuelto', 1)] });
  const rules = [
    when('start',
      ...aim, V('cx', 'tx'), V('cy', 'ty'), ...camera,
      // every name: as wide as the page sets it now (its face may not have arrived), and when it comes up
      V('i', 0),
      B('repeat', { times: N, do: [
        up('i', 1), V('r', 0),
        B('if', { test: 'no calma', do: [V('r', 'suelo(suerte() * 1200)')] }),
        B('set', { prop: 'width', target: 'n{i}', value: `medir(unir("n", i), ${of('i', 'dice')})` }),
        B('set', { prop: 'width', target: 'h{i}', value: of('i', 'width') }),
        B('set', { prop: 'opacity', target: 'n{i}', value: 1, s: 0.42, curve: 'ease', after: 'r / 1000 + 1 / 60' }),
        B('set', { prop: 'dy', target: 'n{i}', value: 0, s: 0.42, curve: 'ease', after: 'r / 1000 + 1 / 60' })
      ] }),
      // where each is: ring by ring
      V('n', 0), ...ring(12, 360), ...ring(9, 606), ...ring(5, 852), ...ring(10, 1098),
      // six times over, any two closer than 120 px are pushed apart, half the way each
      B('repeat', { times: 6, do: [
        V('i', 0),
        B('repeat', { times: N - 1, do: [
          up('i', 1), V('j', 'i'),
          B('repeat', { times: N, while: `j < ${N}`, do: [
            up('j', 1),
            V('dx', `${of('j', 'px')} - ${of('i', 'px')}`), V('dy', `${of('j', 'py')} - ${of('i', 'py')}`), V('d', 'hipot(dx, dy)'),
            B('if', { test: 'd == 0', do: [V('d', 0.000001)] }),
            B('if', { test: 'd < 120', do: [
              V('push', '(120 - d) * 0.5'), V('ux', 'dx / d'), V('uy', 'dy / d'),
              keeps('n{i}', 'px', '-(ux * push)', 'add'), keeps('n{i}', 'py', '-(uy * push)', 'add'),
              keeps('n{j}', 'px', 'ux * push', 'add'), keeps('n{j}', 'py', 'uy * push', 'add')
            ] })
          ] })
        ] })
      ] }),
      // each text where its person is: its left and its top on a sixty-fourth of a pixel of the screen, as a page
      // puts a box, and then its top on a whole one, as a page draws a text (and a hair to the right: a letter
      // that starts just between two quarters of a pixel goes to the right one)
      V('q', '64 * densidad'), V('i', 0),
      B('repeat', { times: N, do: [
        up('i', 1),
        V('hw', `${of('i', 'width')} * 50`),
        V('wx', `(suelo((${of('i', 'px')} - hw) * q) / q + hw - 2000) / 100 + 0.00000001`), V('wy', `(1400 - suelo(suelo((${of('i', 'py')} - 10) * q) / q * densidad + 0.5) / densidad - 10) / 100`),
        B('set', { prop: 'x', target: 'n{i}', value: 'wx' }), B('set', { prop: 'y', target: 'n{i}', value: 'wy' }),
        B('set', { prop: 'x', target: 'h{i}', value: 'wx' }), B('set', { prop: 'y', target: 'h{i}', value: 'wy' })
      ] })),
    // a press sends the name there; the space bar, back to the middle
    when('press', V('gx', 'entre(2000 + toquex * 100, 0, 4000)'), V('gy', 'entre(1400 - toquey * 100, 0, 2800)'), V('ir', 1)),
    when({ type: 'key', key: 'espacio' }, V('gx', 2000), V('gy', 1400), V('ir', 1)),
    // the name has turned into the other: and there the sheet is laid on the screen's pixels again, where the
    // camera is in this very tick (the original's page makes its sheet's layer again when it writes the name's last letters)
    when({ type: 'message', name: 'listo' }, V('revuelto', 0), B('paper', { prop: 'settle', value: '1' })),
    // a window that changes size: the camera a step nearer to where it belongs
    when('screen', B('if', { test: 'antes > 0', do: [...aim, up('cx', '(tx - cx) * 0.14'), up('cy', '(ty - cy) * 0.14'), ...camera] })),
    when({ type: 'timer', every: 1 / 60 },
      // (a tick is a sixtieth of a second; the first one counts as 16.7 ms, as the original's first frame does)
      V('dt', 'si(antes == 0, 0.0167, 1 / 60)'), V('antes', 'tiempo'),
      // the keys
      V('ix', '(pulsada("derecha") o pulsada("d")) - (pulsada("izquierda") o pulsada("a"))'),
      V('iy', '(pulsada("abajo") o pulsada("s")) - (pulsada("arriba") o pulsada("w"))'),
      V('hay', 'ix != 0 o iy != 0'),
      B('if', { test: 'hay', do: [V('ultima', 'tiempo'), V('ir', 0)] }),
      // somewhere to go
      V('ag', 0),
      B('if', { test: 'ir', do: [
        V('d', 'hipot(gx - rx, gy - ry)'),
        B('if', { test: 'd <= 14', do: [V('ir', 0), V('vx', 0), V('vy', 0)], else: [V('ux', '(gx - rx) / d'), V('uy', '(gy - ry) / d'), V('ag', 1)] })
      ] }),
      // it speeds up towards where the keys or the press say; left alone it slows down, and more after a second
      // (more than a second: sixty ticks are just a second, whatever the last bit of the sum says)
      V('fr', '0.28 + si(no hay y no ag y tiempo - ultima > 1.000001, 1.1, 0)'),
      B('if', { test: 'hay', do: [V('d', 'hipot(ix, iy)'), up('vx', 'ix / d * 850 * dt'), up('vy', 'iy / d * 850 * dt')], else: [
        B('if', { test: 'ag', do: [up('vx', 'ux * 850 * dt'), up('vy', 'uy * 850 * dt')], else: [
          up('vx', '-(vx * fr * dt)'), up('vy', '-(vy * fr * dt)'),
          B('if', { test: 'hipot(vx, vy) < 6', do: [V('vx', 0), V('vy', 0)] })
        ] })
      ] }),
      V('d', 'hipot(vx, vy)'),
      B('if', { test: 'd > 300', do: [V('vx', 'vx * (300 / d)'), V('vy', 'vy * (300 / d)')] }),
      V('rx', 'entre(rx + vx * dt, 0, 4000)'), V('ry', 'entre(ry + vy * dt, 0, 2800)'),
      B('set', { prop: 'x', target: 'yo', value: '(rx - 2000) / 100' }), B('set', { prop: 'y', target: 'yo', value: '(1400 - ry) / 100' }),
      // the camera follows a little behind while it moves, and is there at once when it does not
      ...aim,
      B('if', { test: 'hipot(vx, vy) > 0.1 o hay o ag', do: [up('cx', '(tx - cx) * 0.14'), up('cy', '(ty - cy) * 0.14')], else: [V('cx', 'tx'), V('cy', 'ty')] }),
      ...camera,
      // who is nearest
      V('cerca', 0), V('lejos', 1000000000), V('i', 0),
      B('repeat', { times: N, do: [
        up('i', 1), V('d', `hipot(${of('i', 'px')} - rx, ${of('i', 'py')} - ry)`),
        B('if', { test: 'd < lejos', do: [V('lejos', 'd'), V('cerca', 'i')] })
      ] }),
      B('if', { test: 'lejos < 110', do: [
        V('halo', 'cerca'),
        B('set', { prop: 'font', target: 'yo', value: `{${of('cerca', 'font')}}` }),
        B('if', { test: 'ultimo != cerca y no revuelto', do: [...nextName, turnInto('quiere'), V('ultimo', 'cerca')] })
      ], else: [
        V('halo', 0),
        B('if', { test: 'ultimo != 0 y no revuelto', do: [turnInto('"Yo"')] }),
        B('set', { prop: 'font', target: 'yo', value: ARIAL }),
        V('ultimo', 0)
      ] }))
  ];
  doc = withPageRules(doc, 'p1', rules);
  const name = (text, face) => textPart({ text, size: 20 * PX, font: face, leading: 1, align: 'left', wrap: false, fill: true, width: 0.6, opacity: 0 });
  return put(doc, 'p1', measure, [
    ['yo', { ...textPart({ text: 'Yo', size: 20 * PX, font: ARIAL, weight: 700, leading: 0, wrap: false, apart: true }), ttFx: { sharp: true }, ttDoes: [{ type: 'jumble', to: '{texto}', done: 'listo' }] }],
    ...YO_PEOPLE.flatMap(([who, , face, calls], k) => {
      const f = YO_FACES[face] || ARIAL, i = k + 1;
      return [
        [`n${i}`, { ...name(who, f), ttFx: { dy: 4 * PX }, ttVars: { px: 0, py: 0, motes: calls, cola: '', dijo: '' } }],
        // (its halo when the name is near: the same word laid on it, with a faint shadow three times over)
        [`h${i}`, { ...name(who, f), ttText: { ...name(who, f).ttText, glow: 0.6 * PX, glowColor: [0, 0, 0, 0.7], glows: 3 }, ttFx: { on: `n${i}` }, ttDoes: [{ type: 'follow', prop: 'opacity', to: `si(halo == ${i}, 0.9, 0)`, s: 0.22, curve: 'ease' }] }]
      ];
    })
  ]);
}

export const GAMES = {
  '000000': { title: '#000000', make: negro },
  'todo-lo-que-paso': { title: 'TODO LO QUE PASÓ MIENTRAS TÚ NO ESTABAS AQUÍ', make: semana },
  'while-inseguirdad': { title: 'While_Inseguirdad=True', make: flor },
  'cambiaremos-el-mundo': { title: 'Cambiaremos el mundo empezando por las cortinas', make: cortinas },
  'cuantos-anos': { title: 'Cuántos años.Cuántas cosas', make: casa },
  'la-vuelta': { title: '¿Qué hace un chicle dando la vuelta a un árbol?', make: vuelta },
  'hay-mucha-distancia': { title: 'Hay mucha distancia entre tu casa y la mía', make: distancia },
  yo: { title: 'Yo', make: yo }
};
