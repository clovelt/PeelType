// make.js — writing a game down in code: the few words the games that come with todo tipo are written in
// (js/tt/games.js). A game made in the editor never passes through here: these only build a document
// (js/tt/doc.js) the way a person would, a part and a rule at a time.
import { newGame, addPage, withPart } from './doc.js';
import { fitBox } from './text-part.js';

// a rule: when('tap', block, block…) or when({ type: 'hold', every: 0.1 }, …)
export const when = (type, ...blocks) => ({ when: typeof type === 'string' ? { type } : type, do: blocks });
// a block: B('set', { prop: 'x', value: 1 })
export const B = (type, fields = {}) => ({ type, ...fields });
// parts on a page: [id, components, rules?], each with its box fitted to its text
export const put = (doc, page, measure, parts) => parts.reduce((d, [id, c, rules]) => withPart(d, page, id, fitBox(rules?.length ? { ...c, ttBlocks: { rules } } : c, measure)), doc);
// a new game with pages p1…pn
export const pages = n => { let doc = newGame(); for (let i = 1; i < n; i++) doc = addPage(doc).doc; return doc; };
