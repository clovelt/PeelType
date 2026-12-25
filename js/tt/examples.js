// examples.js — small games that come with todo tipo: what a new person opens first, and what the tests play.
// Each is a function of a measure (js/tt/text-part.js measurer) that returns a game document (js/tt/doc.js).
import { newGame, withPart, textPart, withBody, withDraggable, withTitle } from './doc.js';
import { fitBox } from './text-part.js';

// a page of parts: [id, components] pairs with their boxes fitted
const put = (doc, page, measure, parts) => parts.reduce((d, [id, c]) => withPart(d, page, id, fitBox(c, measure)), doc);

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
  }
};
