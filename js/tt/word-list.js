// word-list.js — a long list of words in their order, and the place a word has in it.
//
// A game may bring long lists of words (doc.settings.tt.lists: a name → one of LISTS below, or the words
// themselves). The sums ask a list for the place of a word, for the word at a place and for how long it is
// (js/tt/expr.js: lugar, entrada, entradas).
//   createWordList(words) → { size, at(n) → the word at place n (the first is 1; '' where there is none), place(word) → its place }
//   readWords(text)       → the words of a file, one a line
//   fold(word)            → a word as it is looked for: no capitals, no accents, nothing that is not a letter
//   loadLists(doc)        → a promise of { name: word list } for a game, before it is played
// place(word): several words of a list may read the same once folded: the place is that of the last of them.
// A word that is not in the list has the place it would be put at: that of the first word that reads the same
// or comes after it (one more than the list is long, when none does). The words are taken to be in the order
// of what they read as.
// This is how Gustavo's "Hay mucha distancia entre tu casa y la mía" counts the words there are between two.

// the lists todo tipo comes with (js/tt/lists/: one word a line)
export const LISTS = {
  'lexico-es': { file: './lists/lexico-es.txt', es: 'palabras del castellano, por orden alfabético', en: 'Spanish words, in alphabetical order' }
};

// (an ñ comes out an n: its tilde goes with the accents)
export const fold = w => String(w ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zñ]/g, '');

export const readWords = text => String(text ?? '').split(/\r?\n/).map(w => w.trim()).filter(w => w !== '');

export function createWordList(words) {
  const list = Array.isArray(words) ? words.map(String) : [], read = list.map(fold);
  const where = new Map(read.map((w, i) => [w, i])); // (of words that read the same, the last)
  return {
    size: list.length,
    at: n => (Number.isInteger(n) && n >= 1 && n <= list.length ? list[n - 1] : ''),
    place(word) {
      const s = fold(word), known = where.get(s);
      if (known !== undefined) return known + 1;
      let lo = 0, hi = list.length - 1;
      while (lo <= hi) { const mid = (lo + hi) >>> 1; if (read[mid] < s) lo = mid + 1; else hi = mid - 1; }
      return lo + 1;
    }
  };
}

// the lists a game names, read (a list that cannot be read is empty). `read(url)` → a promise of a file's text.
const own = new URL(import.meta.url);
const fetched = url => fetch(url).then(r => (r.ok ? r.text() : ''), () => '');
export async function loadLists(doc, read = fetched) {
  const named = doc?.settings?.tt?.lists, out = {};
  if (!named || typeof named !== 'object') return out;
  await Promise.all(Object.entries(named).map(async ([name, from]) => {
    const L = typeof from === 'string' ? LISTS[from] : null;
    out[name] = createWordList(Array.isArray(from) ? from : L ? readWords(await read(new URL(L.file + own.search, own).href)) : []);
  }));
  return out;
}
