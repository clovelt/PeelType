// expr.js — the small sums a block's field may hold, and the {…} of a text.
//
// A number field of a block takes a number or a sum: "puntos + 1", "azar(1, 6)", "pulsado > 2 y no listo".
// A text field takes text with sums in braces: "llevas {puntos} de {total}".
//   value(src, scope)      → what the sum gives (a number, a text, true/false); 0 when it cannot be read
//   template(text, scope)  → the text with every {sum} worked out
//   check(src)             → null, or why it cannot be read (the editor shows it under the field)
// scope: { get(name) → value | undefined, random() → 0…1, of(text, what) → value, wide(text, words) → metres,
// list(name) → one of the game's long lists (js/tt/word-list.js), held(key) → is that key down? }. A name nobody knows is 0.
// Words: y / o / no (and / or / not), the comparisons = != < > <= >=, + - * / %, brackets, and FUNCTIONS.
// Nothing here runs code: a sum is read into a small tree and the tree is walked.
//
// Pure: no DOM.

const isNum = v => typeof v === 'number' && Number.isFinite(v);
// a text that is a number ("3", "0,5", " -2.5 ") is that number
export function toNumber(v, d = 0) {
  if (isNum(v)) return v;
  if (v === true) return 1;
  if (typeof v !== 'string') return d;
  const s = v.trim().replace(',', '.');
  if (s === '' || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return d;
  return Number(s);
}
const numeric = v => isNum(v) || v === true || v === false || (typeof v === 'string' && Number.isFinite(toNumber(v, NaN)));
export const truth = v => (typeof v === 'string' ? v !== '' && toNumber(v, 1) !== 0 : Boolean(v));
// a value as people read it: 3 not 3.0000000001, sí/no never shown
export function toText(v) {
  if (isNum(v)) return String(Math.round(v * 1000) / 1000);
  if (v === true) return '1';
  if (v === false || v == null) return '0';
  return String(v);
}

// what a sum may call. es/en: its names; n: how many values it takes (null: any number)
export const FUNCTIONS = {
  random: { names: ['azar', 'random'], n: 2, es: 'un número al azar entre dos', en: 'a random number between two',
    fn: (s, a, b) => { const lo = Math.min(toNumber(a), toNumber(b)), hi = Math.max(toNumber(a), toNumber(b)), r = s.random(); return Number.isInteger(lo) && Number.isInteger(hi) ? Math.min(hi, lo + Math.floor(r * (hi - lo + 1))) : lo + r * (hi - lo); } },
  pick: { names: ['elegir', 'pick'], n: null, es: 'uno de varios, al azar', en: 'one of several, at random', fn: (s, ...a) => (a.length ? a[Math.min(a.length - 1, Math.floor(s.random() * a.length))] : 0) },
  if: { names: ['si', 'if'], n: 3, es: 'si se cumple lo primero, lo segundo; si no, lo tercero', en: 'the second when the first holds, else the third', fn: (s, c, a, b) => (truth(c) ? a : b) },
  min: { names: ['min', 'menor'], n: null, es: 'el menor', en: 'the smallest', fn: (s, ...a) => Math.min(...a.map(v => toNumber(v))) },
  max: { names: ['max', 'mayor'], n: null, es: 'el mayor', en: 'the largest', fn: (s, ...a) => Math.max(...a.map(v => toNumber(v))) },
  clamp: { names: ['entre', 'clamp'], n: 3, es: 'un número, sin salir de dos límites', en: 'a number kept between two limits', fn: (s, v, a, b) => Math.min(Math.max(toNumber(v), Math.min(toNumber(a), toNumber(b))), Math.max(toNumber(a), toNumber(b))) },
  abs: { names: ['abs'], n: 1, es: 'sin signo', en: 'without its sign', fn: (s, v) => Math.abs(toNumber(v)) },
  round: { names: ['redondear', 'round'], n: 1, es: 'el entero más cercano', en: 'the nearest whole number', fn: (s, v) => Math.round(toNumber(v)) },
  floor: { names: ['suelo', 'floor'], n: 1, es: 'el entero de abajo', en: 'the whole number below', fn: (s, v) => Math.floor(toNumber(v)) },
  ceil: { names: ['techo', 'ceil'], n: 1, es: 'el entero de arriba', en: 'the whole number above', fn: (s, v) => Math.ceil(toNumber(v)) },
  sqrt: { names: ['raiz', 'raíz', 'sqrt'], n: 1, es: 'la raíz cuadrada', en: 'the square root', fn: (s, v) => Math.sqrt(Math.max(0, toNumber(v))) },
  sin: { names: ['sen', 'sin'], n: 1, es: 'el seno (en grados)', en: 'the sine (degrees)', fn: (s, v) => Math.sin(toNumber(v) * Math.PI / 180) },
  cos: { names: ['cos'], n: 1, es: 'el coseno (en grados)', en: 'the cosine (degrees)', fn: (s, v) => Math.cos(toNumber(v) * Math.PI / 180) },
  of: { names: ['de', 'of'], n: 2, es: 'algo de un texto: de("su nombre", "altura")', en: 'something of a text: of("its name", "boxheight")', fn: (s, id, what) => (s.of ? s.of(typeof id === 'string' ? id : toText(id), toText(what)) : 0) },
  len: { names: ['largo', 'len'], n: 1, es: 'cuántas letras tiene un texto', en: 'how many letters a text has', fn: (s, v) => Array.from(toText(v)).length },
  chance: { names: ['suerte', 'chance'], n: 0, es: 'un número al azar desde 0, sin llegar a 1', en: 'a random number from 0 up to, never, 1', fn: s => s.random() },
  hypot: { names: ['hipot', 'hypot'], n: 2, es: 'lo que mide la línea recta entre dos puntos que distan tanto a lo ancho y tanto a lo alto', en: 'how long the straight line is between two points so far apart across and so far apart down', fn: (s, a, b) => Math.hypot(toNumber(a), toNumber(b)) },
  // (a key by the name a browser gives it, capitals aside: "w", "arrowup"; or one of the blocks' own: js/tt/rules.js KEY_NAMES)
  keydown: { names: ['pulsada', 'keydown'], n: 1, es: '1 mientras una tecla está pulsada: pulsada("w"), pulsada("arriba")', en: '1 while a key is down: keydown("w"), keydown("up")', fn: (s, k) => (s.held?.(toText(k)) ? 1 : 0) },
  pow: { names: ['potencia', 'pow'], n: 2, es: 'el primero elevado al segundo', en: 'the first to the power of the second', fn: (s, a, b) => Math.pow(toNumber(a), toNumber(b)) },
  // a list is a text: its words, with spaces between them
  word: { names: ['palabra', 'word'], n: 2, es: 'la palabra que hace tantas de una lista (la primera es 1)', en: 'the word of a list at a place (the first is 1)', fn: (s, l, n) => words(l)[Math.round(toNumber(n)) - 1] ?? '' },
  words: { names: ['palabras', 'words'], n: 1, es: 'cuántas palabras tiene una lista', en: 'how many words a list has', fn: (s, l) => words(l).length },
  slice: { names: ['trozo', 'slice'], n: 3, es: 'las palabras de una lista desde una hasta otra, las dos incluidas', en: 'the words of a list from one place to another, both included', fn: (s, l, a, b) => words(l).slice(Math.max(0, Math.round(toNumber(a)) - 1), Math.max(0, Math.round(toNumber(b)))).join(' ') },
  join: { names: ['juntar', 'join'], n: null, es: 'una lista con las palabras de varias, unas tras otras', en: 'a list with the words of several, one after another', fn: (s, ...a) => a.flatMap(words).join(' ') },
  reverse: { names: ['alreves', 'alrevés', 'reverse'], n: 1, es: 'una lista con sus palabras al revés', en: 'a list with its words the other way round', fn: (s, l) => [...words(l)].reverse().join(' ') },
  // (each word draws a number, in order, and they are put in the order of their numbers)
  shuffle: { names: ['barajar', 'shuffle'], n: 1, es: 'una lista con sus palabras en un orden al azar', en: 'a list with its words in a random order', fn: (s, l) => words(l).map(w => [w, s.random()]).sort((a, b) => a[1] - b[1]).map(p => p[0]).join(' ') },
  // (as a pack of cards is shuffled by hand: from the last word to the second, each changes places with one drawn
  // from those up to it, itself among them: one number a word but the first)
  deal: { names: ['mezclar', 'deal'], n: 1, es: 'una lista con sus palabras mezcladas: de la última a la segunda, cada una cambia de sitio con una al azar de las que hay hasta ella', en: 'a list with its words mixed: from the last to the second, each changes places with one at random of those up to it', fn: (s, l) => { const a = [...words(l)]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(s.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.join(' '); } },
  swap: { names: ['cambiar', 'swap'], n: 3, es: 'una lista con dos de sus palabras cambiadas de sitio: cambiar(lista, 1, 3)', en: 'a list with two of its words in each other\'s place: swap(list, 1, 3)', fn: (s, l, a, b) => { const w = [...words(l)], i = Math.round(toNumber(a)) - 1, j = Math.round(toNumber(b)) - 1; if (i >= 0 && j >= 0 && i < w.length && j < w.length) [w[i], w[j]] = [w[j], w[i]]; return w.join(' '); } },
  without: { names: ['quitar', 'without'], n: 2, es: 'una lista sin las palabras que también están en otra', en: 'a list without the words that are in another too', fn: (s, l, x) => { const no = new Set(words(x)); return words(l).filter(w => !no.has(w)).join(' '); } },
  integers: { names: ['enteros', 'integers'], n: 1, es: 'las palabras de una lista que son números enteros, con su signo menos o sin él', en: 'the words of a list that are whole numbers, with a minus sign or without', fn: (s, l) => words(l).filter(w => /^-?\d+$/.test(w)).join(' ') },
  madeof: { names: ['formadas', 'madeof'], n: 2, es: 'las palabras de una lista formadas solo por ciertas letras: formadas(lista, "0123456789")', en: 'the words of a list made of certain letters only: madeof(list, "0123456789")', fn: (s, l, letters) => { const ok = new Set(toText(letters)); return words(l).filter(w => Array.from(w).every(ch => ok.has(ch))).join(' '); } },
  // texts by their letters
  trailing: { names: ['coletilla', 'trailing'], n: 2, es: 'lo que un texto lleva al final que no es ninguna de ciertas letras: coletilla("casa...", "acs") es "..."', en: 'what a text ends in that is none of certain letters: trailing("house...", "ehosu") is "..."', fn: (s, t, letters) => { const ok = new Set(toText(letters)), all = Array.from(toText(t)); let n = all.length; while (n > 0 && !ok.has(all[n - 1])) n--; return all.slice(n).join(''); } },
  same: { names: ['mismo', 'same'], n: 2, es: '1 si dos textos son el mismo letra por letra, mayúsculas y acentos incluidos (= no mira las mayúsculas)', en: '1 when two texts are the same letter for letter, capitals and accents too (= does not mind capitals)', fn: (s, a, b) => toText(a) === toText(b) },
  glue: { names: ['unir', 'glue'], n: null, es: 'varios textos, uno pegado al otro', en: 'several texts, one right after the other', fn: (s, ...a) => a.map(toText).join('') },
  // a long list of words the game brings (js/tt/word-list.js), by its name
  place: { names: ['lugar', 'place'], n: 2, es: 'el lugar de una palabra en una lista larga del juego: lugar("su nombre", "palabra"). La primera es 1; si no está, el que le tocaría', en: 'the place of a word in one of the game\'s long lists: place("its name", "word"). The first is 1; when it is not there, the place it would go', fn: (s, l, w) => s.list?.(toText(l))?.place(toText(w)) ?? 0 },
  entry: { names: ['entrada', 'entry'], n: 2, es: 'la palabra que ocupa un lugar de una lista larga del juego', en: 'the word at a place of one of the game\'s long lists', fn: (s, l, n) => s.list?.(toText(l))?.at(Math.round(toNumber(n))) ?? '' },
  entries: { names: ['entradas', 'entries'], n: 1, es: 'cuántas palabras tiene una lista larga del juego', en: 'how many words one of the game\'s long lists has', fn: (s, l) => s.list?.(toText(l))?.size ?? 0 },
  measure: { names: ['medir', 'measure'], n: 2, es: 'lo que mide de ancho un texto escrito con la letra de otro: medir("su nombre", "texto"), en metros', en: 'how wide a text is in the letters of a text: measure("its name", "text"), in metres', fn: (s, id, text) => (s.wide ? s.wide(typeof id === 'string' ? id : toText(id), toText(text)) : 0) }
};
// (the last lists asked for are kept split: a rule that goes through a long list asks for the same one again and again)
const split = new Map();
const words = l => { const s = toText(l); let w = split.get(s); if (!w) { if (split.size >= 24) split.clear(); split.set(s, w = s.trim().split(/\s+/).filter(x => x !== '')); } return w; };
const CALLS = new Map(Object.values(FUNCTIONS).flatMap(f => f.names.map(n => [n, f])));
// words a variable cannot be called
export const WORDS = new Set(['y', 'o', 'no', 'and', 'or', 'not', 'sí', 'si', 'true', 'false', 'verdad', 'falso', ...CALLS.keys()]);
export const isName = s => typeof s === 'string' && /^[\p{L}_][\p{L}\p{N}_]*$/u.test(s) && !WORDS.has(s.toLowerCase());

// ── reading ──
const TOKEN = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|([\p{L}_][\p{L}\p{N}_]*)|(<=|>=|!=|<>|==|&&|\|\||[-+*/%()<>=,!]))/uy;
function tokens(src) {
  const out = [];
  let at = 0;
  while (at < src.length) {
    if (/^\s*$/.test(src.slice(at))) break;
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(src);
    if (!m) throw new Error(`no se entiende «${src.slice(at).trim().slice(0, 12)}»`);
    at = TOKEN.lastIndex;
    if (m[1] !== undefined) out.push({ k: 'n', v: Number(m[1]) });
    else if (m[2] !== undefined) out.push({ k: 's', v: m[2].slice(1, -1).replace(/\\(.)/g, '$1') });
    else if (m[3] !== undefined) out.push({ k: 'w', v: m[3] });
    else out.push({ k: 'o', v: m[4] });
  }
  return out;
}
const OR = new Set(['o', 'or', '||']), AND = new Set(['y', 'and', '&&']), NOT = new Set(['no', 'not', '!']);
const CMP = { '=': 'eq', '==': 'eq', '!=': 'ne', '<>': 'ne', '<': 'lt', '>': 'gt', '<=': 'le', '>=': 'ge' };
const CONST = { si: true, 'sí': true, true: true, verdad: true, false: false, falso: false };

function parse(src) {
  const t = tokens(src);
  let i = 0;
  const peek = () => t[i], is = set => { const p = t[i]; return p && (p.k === 'o' || p.k === 'w') && set.has(p.k === 'w' ? p.v.toLowerCase() : p.v); };
  const op = v => { const p = t[i]; return p && p.k === 'o' && p.v === v; };
  const or = () => { let a = and(); while (is(OR)) { i++; a = { t: 'or', a, b: and() }; } return a; };
  const and = () => { let a = not(); while (is(AND)) { i++; a = { t: 'and', a, b: not() }; } return a; };
  const not = () => { if (is(NOT)) { i++; return { t: 'not', a: not() }; } return cmp(); };
  const cmp = () => { let a = add(); for (;;) { const p = peek(); if (!p || p.k !== 'o' || !CMP[p.v]) return a; i++; a = { t: CMP[p.v], a, b: add() }; } };
  const add = () => { let a = mul(); for (;;) { if (op('+')) { i++; a = { t: 'add', a, b: mul() }; } else if (op('-')) { i++; a = { t: 'sub', a, b: mul() }; } else return a; } };
  const mul = () => { let a = neg(); for (;;) { if (op('*')) { i++; a = { t: 'mul', a, b: neg() }; } else if (op('/')) { i++; a = { t: 'div', a, b: neg() }; } else if (op('%')) { i++; a = { t: 'mod', a, b: neg() }; } else return a; } };
  const neg = () => { if (op('-')) { i++; return { t: 'neg', a: neg() }; } if (op('+')) { i++; return neg(); } return atom(); };
  const atom = () => {
    const p = t[i++];
    if (!p) throw new Error('falta algo al final');
    if (p.k === 'n' || p.k === 's') return { t: 'lit', v: p.v };
    if (p.k === 'o' && p.v === '(') { const a = or(); if (!op(')')) throw new Error('falta un )'); i++; return a; }
    if (p.k !== 'w') throw new Error(`sobra «${p.v}»`);
    const low = p.v.toLowerCase();
    if (op('(')) {
      const f = CALLS.get(low);
      if (!f) throw new Error(`no hay ninguna función «${p.v}»`);
      i++;
      const args = [];
      if (!op(')')) for (;;) { args.push(or()); if (op(',')) { i++; continue; } break; }
      if (!op(')')) throw new Error('falta un )');
      i++;
      if (f.n !== null && args.length !== f.n) throw new Error(`«${p.v}» lleva ${f.n} ${f.n === 1 ? 'valor' : 'valores'}`);
      return { t: 'call', f, args };
    }
    if (low in CONST && low !== 'si') return { t: 'lit', v: CONST[low] };
    return { t: 'var', name: p.v };
  };
  const tree = or();
  if (i < t.length) throw new Error(`sobra «${t[i].v}»`);
  return tree;
}

// ── working it out ──
const same = (a, b) => (numeric(a) && numeric(b) ? toNumber(a) === toNumber(b) : toText(a).trim().toLowerCase() === toText(b).trim().toLowerCase());
function run(n, s) {
  switch (n.t) {
    case 'lit': return n.v;
    case 'var': { const v = s.get(n.name); return v === undefined ? 0 : v; }
    case 'or': { const a = run(n.a, s); return truth(a) ? a : run(n.b, s); }
    case 'and': { const a = run(n.a, s); return truth(a) ? run(n.b, s) : a; }
    case 'not': return !truth(run(n.a, s));
    case 'neg': return -toNumber(run(n.a, s));
    case 'add': { const a = run(n.a, s), b = run(n.b, s); return numeric(a) && numeric(b) ? toNumber(a) + toNumber(b) : toText(a) + toText(b); }
    case 'sub': return toNumber(run(n.a, s)) - toNumber(run(n.b, s));
    case 'mul': return toNumber(run(n.a, s)) * toNumber(run(n.b, s));
    case 'div': { const b = toNumber(run(n.b, s)); return b === 0 ? 0 : toNumber(run(n.a, s)) / b; }
    case 'mod': { const b = toNumber(run(n.b, s)); return b === 0 ? 0 : ((toNumber(run(n.a, s)) % b) + b) % b; }
    case 'eq': return same(run(n.a, s), run(n.b, s));
    case 'ne': return !same(run(n.a, s), run(n.b, s));
    case 'lt': return toNumber(run(n.a, s)) < toNumber(run(n.b, s));
    case 'gt': return toNumber(run(n.a, s)) > toNumber(run(n.b, s));
    case 'le': return toNumber(run(n.a, s)) <= toNumber(run(n.b, s));
    case 'ge': return toNumber(run(n.a, s)) >= toNumber(run(n.b, s));
    case 'call': return n.f.fn(s, ...n.args.map(a => run(a, s)));
    default: return 0;
  }
}

const kept = new Map(); // a sum is read once
function compiled(src) {
  let c = kept.get(src);
  if (c) return c;
  try { c = { tree: parse(src), error: null }; } catch (e) { c = { tree: null, error: e.message }; }
  if (kept.size > 2000) kept.clear();
  kept.set(src, c);
  return c;
}
const NO_SCOPE = { get: () => undefined, random: Math.random };

// null, or why a sum cannot be read
export const check = src => (typeof src === 'string' && src.trim() !== '' ? compiled(src.trim()).error : null);
// every name a sum reads (the editor offers to make the ones nobody has made)
export function namesIn(src) {
  const out = new Set(), walk = n => { if (!n || typeof n !== 'object') return; if (n.t === 'var') out.add(n.name); for (const k of ['a', 'b']) walk(n[k]); n.args?.forEach(walk); };
  if (typeof src === 'string') walk(compiled(src.trim()).tree);
  return out;
}
export function value(src, scope = NO_SCOPE) {
  if (typeof src !== 'string') return src == null ? 0 : src;
  const s = src.trim();
  if (s === '') return 0;
  const plain = toNumber(s, NaN);
  if (Number.isFinite(plain)) return plain;
  const c = compiled(s);
  return c.tree ? run(c.tree, scope) : 0;
}
export const number = (src, scope, d = 0) => { const v = toNumber(value(src, scope), NaN); return Number.isFinite(v) ? v : d; };
// "llevas {puntos}": every {sum} worked out; a brace that cannot be read stays as written
export function template(text, scope = NO_SCOPE) {
  if (typeof text !== 'string' || !text.includes('{')) return typeof text === 'string' ? text : toText(text);
  return text.replace(/\{([^{}]*)\}/g, (all, src) => { const c = compiled(src.trim()); return c.tree ? toText(run(c.tree, scope)) : all; });
}
