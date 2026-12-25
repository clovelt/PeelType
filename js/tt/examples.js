// examples.js — small games that come with todo tipo: what a new person opens first, and what the tests play.
// Each is a function of a measure (js/tt/text-part.js measurer) that returns a game document (js/tt/doc.js).
// Between them they use every kind of part and most of the blocks (js/tt/rules.js).
import { newGame, withPart, textPart, withBody, withDraggable, withDrag, withTitle, withPageRules, withGravity, withWalls, withVars, withPageLook, addPage } from './doc.js';
import { fitBox } from './text-part.js';

// a page of parts: [id, components, rules?] with their boxes fitted
const put = (doc, page, measure, parts) => parts.reduce((d, [id, c, rules]) => withPart(d, page, id, fitBox(rules?.length ? { ...c, ttBlocks: { rules } } : c, measure)), doc);
const when = (type, ...blocks) => ({ when: typeof type === 'string' ? { type } : type, do: blocks });
const B = (type, fields = {}) => ({ type, ...fields });
// pages p1…pn of a new game
const pages = n => { let doc = newGame(); for (let i = 1; i < n; i++) doc = addPage(doc).doc; return doc; };

export const EXAMPLES = {
  // every kind of part once: still, solid, falling, taken with a finger
  hola(measure) {
    const doc = withTitle(newGame(), 'hola');
    return put(doc, 'p1', measure, [
      ['titulo', textPart({ text: 'todo tipo', x: 0, y: 3.4, size: 1.3, weight: 700 })],
      ['suelo', withBody(textPart({ text: 'esto es suelo', x: -1.2, y: -1.5, size: 0.6, rotation: -6 }), 'solid')],
      ['cae', withBody(textPart({ text: 'cae', x: -2, y: 1.6, size: 0.9, weight: 700 }), 'falls')],
      ['coge', withDraggable(withBody(textPart({ text: 'cógeme', x: 2.4, y: 1, size: 0.7, rotation: 12 }), 'falls'), true)],
      ['nota', textPart({ text: 'las letras son todo\nlo que hay', x: 0, y: -3.6, size: 0.36, font: 'serif', italic: true })]
    ]);
  },

  // held to be read: a word every instant the finger stays, a tone that climbs, a tremble that grows;
  // let go before the end and it is forgotten
  leer(measure) {
    let doc = withTitle(pages(3), 'leer');
    const poem = 'no me sueltes todavía que si me sueltas se me olvida lo que te estaba contando y era importante era algo sobre una casa con las ventanas abiertas y alguien dentro que decía tu nombre despacio como quien cuenta monedas';
    doc = put(doc, 'p1', measure, [['poema', textPart({ text: poem, y: 0.4, size: 1.1, weight: 700 }), [
      when('start', B('next')),
      when({ type: 'hold', every: 0.13 }, B('next'), B('tone', { hz: '200 + paso * 12', s: 0.12, vol: 0.4 }), B('set', { prop: 'shake', value: 'paso / pasos * 0.1' })),
      when('release', B('set', { prop: 'shake', value: 0 }), B('if', { test: 'paso >= pasos', do: [B('go', { to: 'p3' })], else: [B('go', { to: 'p2' })] }))
    ]]]);
    const back = [when('start', B('set', { prop: 'opacity', value: 0, target: '@all' }), B('set', { prop: 'opacity', value: 1, s: 0.8, target: '@all' })), when('tap', B('go', { to: 'restart' }))];
    doc = withPageRules(put(doc, 'p2', measure, [['fin', textPart({ text: 'se me olvidó', size: 0.8, font: 'serif', italic: true })]]), 'p2', back);
    doc = withPageRules(put(doc, 'p3', measure, [['fin', textPart({ text: 'gracias\npor quedarte', size: 0.8, font: 'serif', italic: true })]]), 'p3', back);
    return doc;
  },

  // pages turned with a touch: each fades in, a touch fades it out under a beep that is higher every time
  pasar(measure) {
    const lines = ['ayer llovió\ndentro de casa', 'pusimos cubos\nen todas las sillas', 'nadie dijo nada\ndel techo', 'hoy hace sol\ny lo echamos de menos'];
    let doc = withVars(withTitle(pages(lines.length), 'pasar'), { vuelta: 0 });
    lines.forEach((text, i) => {
      const id = `p${i + 1}`, last = i === lines.length - 1;
      doc = put(doc, id, measure, [['linea', textPart({ text, size: 0.75, font: 'serif', leading: 1.35 })]]);
      doc = withPageRules(doc, id, [
        when('start', B('set', { prop: 'opacity', value: 0, target: 'linea' }), B('set', { prop: 'opacity', value: 1, s: 0.7, target: 'linea' })),
        when('tap', B('var', { name: 'vuelta', op: 'add', value: 1 }), B('tone', { hz: '260 + vuelta * 90', s: 0.5, slide: 240, vol: 0.35, wave: 'triangle' }),
          B('set', { prop: 'opacity', value: 0, s: 0.5, target: 'linea' }), B('wait', { s: 0.55 }), B('go', { to: last ? 'restart' : 'next' }))
      ]);
    });
    return doc;
  },

  // a list on a table seen from above: each line is taken and thrown off the page; when none is left, what was under them shows
  lista(measure) {
    const things = ['contestar aquel correo', 'llamar a mi madre', 'arreglar la persiana', 'dormir ocho horas', 'devolver el libro', 'pedir perdón'];
    let doc = withVars(withTitle(newGame(), 'lista'), { fuera: 0 });
    doc = withWalls(withGravity(doc, 'p1', 0), 'p1', { bottom: false, left: false, right: false, top: false });
    const line = text => withDrag(withDraggable(withBody(textPart({ text, size: 0.52 }), 'falls'), true), 0.9, 2);
    doc = put(doc, 'p1', measure, [
      ['debajo', textPart({ text: 'ya está', size: 1.1, font: 'serif', italic: true, opacity: 0 })],
      ...things.map((text, i) => [`cosa${i + 1}`, { ...line(text), transform: { pos: { x: (i % 2 ? 0.25 : -0.25), y: 2.6 - i * 1.02 }, rotation: (i % 3 - 1) * 1.5, scale: 1 } },
        [when('out', B('var', { name: 'fuera', op: 'add', value: 1 }), B('sound', { name: 'click', vol: 0.6 }), B('remove'))]])
    ]);
    return withPageRules(doc, 'p1', [when({ type: 'when', test: `fuera >= ${things.length}` }, B('set', { prop: 'opacity', value: 1, s: 1.2, target: 'debajo' }))]);
  },

  // a number the game keeps: a text that shows it as it changes, and what happens when it gets there
  contar(measure) {
    let doc = withVars(withTitle(newGame(), 'contar'), { puntos: 0 });
    doc = put(doc, 'p1', measure, [
      ['marca', textPart({ text: '{puntos}', y: 1.6, size: 2.6, weight: 700 })],
      ['boton', withBody(textPart({ text: 'toca aquí', y: -1.6, size: 0.8 }), 'solid'), [
        when('tap', B('var', { name: 'puntos', op: 'add', value: 1 }), B('sound', { name: 'click', vol: 0.5 }), B('set', { prop: 'scale', value: 1.15 }), B('set', { prop: 'scale', value: 1, s: 0.15 }))]],
      ['meta', textPart({ text: 'hasta diez', y: -3.4, size: 0.4, font: 'serif', italic: true })]
    ]);
    return withPageRules(doc, 'p1', [when({ type: 'when', test: 'puntos >= 10' }, B('text', { target: 'meta', text: 'ya' }), B('body', { target: '@all', kind: 'falls' }), B('push', { target: 'marca', x: 'azar(-2, 2)', y: 4 }), B('tone', { hz: 660, s: 0.4, slide: -400, vol: 0.4 }))]);
  },

  // words that lose their letters' order when the finger comes near, and find it again when it goes
  cerca(measure) {
    const words = [['memoria', -2.2, 2.6], ['frontera', 2, 1.4], ['domingo', -1.6, 0], ['ceniza', 2.3, -1.3], ['quizá', -2.3, -2.6]];
    const doc = withPageLook(withTitle(newGame(), 'cerca'), 'p1', { bg: '#111111', ink: '#f2f2f2' });
    return put(doc, 'p1', measure, words.map(([text, x, y], i) => [`w${i + 1}`, textPart({ text, x, y, size: 0.95, weight: 700, font: 'mono' }), [
      when({ type: 'near', dist: 0.7 }, B('set', { prop: 'scramble', value: 1, s: 0.25 }), B('set', { prop: 'spacing', value: 0.35, s: 0.4 })),
      when({ type: 'away', dist: 0.7 }, B('set', { prop: 'scramble', value: 0, s: 0.6 }), B('set', { prop: 'spacing', value: 0, s: 0.6 }))
    ]]));
  }
};
