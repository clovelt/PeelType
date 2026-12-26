// player.js — a game being played: its page on a stage (js/tt/stage.js) and its blocks run on it (js/tt/rules.js).
//
//   const player = createPlayer(host, { doc, page, playing, lang, order, lists, on: { fresh, built, page } });
// lists: the long lists of words the game names, already read ({ name: word list }: js/tt/word-list.js loadLists).
//   player.stage · player.rules · setDoc(doc, page) · setPlaying(bool) · restart() · vars() · destroy()
// createGame(opts, makeStage) is the same game on any stage: makeStage(options) gives it one (the tests give
// one with no screen).
// The game's variables start as the document has them (doc.settings.tt.vars) and live as long as the game is
// played: a change of page keeps them; play pressed again, or the block "go to the start of the game", starts
// them over. Sound is the page's (js/audio.js): it starts with the first touch. A block's own notes, hisses and
// held tones and breaths are made by js/tt/sound.js, the named sounds by js/sound-fx.js.
// What a text does in a hand beyond its blocks (its `ttDoes`) is run beside them (js/tt/mechanics.js).
// A variable the game opens to the browser's console (doc.settings.tt.console) can be read and changed by its
// name there while the game is on the page: `inseguridad = false`. One that starts as true or false takes
// true, false, "true" or "false", and has a twin that reads a sentence: evalInseguridad("inseguridad == false").

import { createStage } from './stage.js';
import { createRules } from './rules.js';
import { createMechanics } from './mechanics.js';
import { pageIds, partRules, pageRules, gameRules, consoleVars, vars as startVars } from './doc.js';
import { template, number } from './expr.js';
import { note, hiss, createVoices, startAudio, sounding } from './sound.js';
import { playSoundFx, SOUND_FX } from '../sound-fx.js';

// the named sounds the block "play …" offers
export const SOUNDS = SOUND_FX;

export const createPlayer = (host, opts = {}) => createGame(opts, options => createStage(host, options));

export function createGame(opts, makeStage) {
  const on = opts.on || {};
  let vars = { ...startVars(opts.doc) }, stage = null, lists = opts.lists || {};
  const heard = { tones: 0, sounds: 0, hisses: 0, last: null, hums: {}, breaths: {}, logs: [] }; // (tests: what was asked to sound or be written; nobody hears a headless page)
  const voices = createVoices();

  const io = {
    get vars() { return vars; }, get lang() { return stage.lang(); },
    ids: () => stage.textIds(),
    part: id => stage.scene().entities[id]?.components,
    rulesOf: id => partRules(stage.scene().entities[id]?.components),
    pageRules: () => rulesHere(),
    spawn: (components, like) => stage.spawn(components, like), remove: id => stage.remove(id),
    pointers: () => stage.pointersWorld(), view: () => stage.visible(),
    look: () => stage.look(), settings: () => stage.bodies().settings,
    pages: () => { const ids = pageIds(stage.doc()); return { at: ids.indexOf(stage.page()) + 1, n: ids.length }; },
    touch: () => stage.touch?.() === true,
    size: id => { const L = stage.layoutOf?.(id); return L ? { w: L.width, h: L.height, lines: L.lines } : null; },
    // how wide the page itself sets a text in the letters of a part, at the size they have now (metres)
    measured(id, text) {
      const c = io.part(id), L = c?.ttText ? stage.layoutOf?.(id) : null; if (!L) return 0;
      const ppm = stage.bodies().pxPerMetre || 100, px = c.ttText.size * Math.abs(typeof c.transform?.scale === 'number' ? c.transform.scale : 1) * ppm, w = stage.wide?.(L.font, px, text);
      if (typeof w === 'number') return w / ppm;
      let sum = 0; for (const ch of text) sum += stage.measure(L.font, ch); // (no page to ask: by its letters)
      return sum * px / ppm;
    },
    scrollTo: m => stage.scrollTo?.(m),
    // one of the game's long lists of words; a text a block has just written; the caret of a text being written in
    list: name => (Object.prototype.hasOwnProperty.call(lists, name) ? lists[name] : null),
    said: id => stage.said?.(id), caret: () => stage.caret?.() ?? 0,
    clock: () => new Date(), calm: () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    tone(o) { heard.tones++; heard.last = o; note({ ...o, to: o.to > 0 ? o.to : o.hz + (o.slide || 0) }); },
    hiss(o) { heard.hisses++; heard.last = o; hiss(o); },
    // a tone that is held: one per text (and one for the page); null lets it go (and that text's breaths), a null key lets them all go
    hum(key, o) {
      if (key === null) { voices.releaseAll(); heard.hums = {}; heard.breaths = {}; }
      else if (o) { voices.hold(key, o); heard.hums[key] = o; }
      else { voices.release(key); delete heard.hums[key]; for (const k of Object.keys(heard.breaths)) if (k.startsWith(key + '~')) delete heard.breaths[k]; }
    },
    // a breath of noise that is held, under a name of its own
    breath(key, o) { heard.breaths[key] = o; voices.breathe(key, o); },
    sounding: () => sounding(),
    sound(name, o) { heard.sounds++; heard.last = { name, ...o }; playSoundFx(name, o); },
    random: () => Math.random(),
    // a long page: how far down it is and where its column of texts ends; a part as the document has it
    reach: () => stage.reach?.() || { scroll: 0, end: 0 }, column: () => stage.column?.() || null,
    original: id => stage.original?.(id) || null,
    // a line in the browser's console, in a look of its own if it has one
    log(text, look) { heard.logs.push(text); if (look) console.log('%c' + text, look); else console.log(text); },
    // for what a text does in a hand (js/tt/mechanics.js): a finger on the screen, and the screen and the page in each other's measures
    pointer: id => stage.pointer?.(id) || null, scale: () => stage.bodies().pxPerMetre,
    toScreen: (x, y) => stage.toScreen(x, y), fromScreen: (x, y) => stage.fromScreen(x, y),
    // a sum, or a text with {sums}, worked out as one of that text's own blocks would; a name called out to the
    // blocks; a text as it is laid out now; and what the page itself says of a font at a size, of how wide its
    // own box of a text is, and of how many of its own pixels a CSS px has
    sum: (id, src, d = 0) => number(src, rules.scope(id), d), say: (id, text) => template(text, rules.scope(id)), send: name => rules.send(name),
    layout: id => stage.layoutOf?.(id) || null,
    face: (font, px) => stage.face?.(font, px) || null, wide: (font, px, text) => stage.wide?.(font, px, text) ?? null, grid: () => stage.grid?.() || 1
  };
  const rules = createRules(io), mech = createMechanics(io);

  // ── the variables a player may change from the browser's console ──
  const opened = [];
  function closeConsole() { for (const n of opened.splice(0)) { try { delete globalThis[n]; } catch (_) {} } }
  function openConsole(doc) {
    closeConsole();
    for (const name of consoleVars(doc)) {
      const kind = typeof startVars(doc)[name];
      const cast = v => (kind === 'boolean' ? (typeof v === 'string' ? (v.toLowerCase() === 'false' ? false : v.toLowerCase() === 'true' ? true : Boolean(v)) : Boolean(v)) : kind === 'number' ? (Number.isFinite(Number(v)) ? Number(v) : vars[name]) : v);
      try {
        Object.defineProperty(globalThis, name, { configurable: true, enumerable: true, get: () => vars[name], set(v) { vars[name] = cast(v); rules.typed(name); } });
        opened.push(name);
        if (kind !== 'boolean') continue;
        const twin = 'eval' + name[0].toUpperCase() + name.slice(1), read = new RegExp(name + '\\s*(==|=)\\s*(true|false)', 'i');
        Object.defineProperty(globalThis, twin, { configurable: true, enumerable: true, writable: true, value(expr) {
          if (typeof expr !== 'string') return console.warn(`${twin} expects a string like "${name} == false"`);
          const m = expr.match(read);
          if (!m) return console.warn(`expresión no reconocida. Usa "${name} = false" o "${name} == false"`);
          const val = m[2].toLowerCase() === 'true';
          globalThis[name] = val;
          return val;
        } });
        opened.push(twin);
      } catch (_) {}
    }
  }
  // the rules of the page that is playing: the game's own first, then the page's (kept while the page is the same)
  let here = null, hereOf = null, hereDoc = null;
  function rulesHere() {
    const doc = stage.doc(), page = stage.page();
    if (hereOf !== page || hereDoc !== doc) { hereOf = page; hereDoc = doc; const g = gameRules(doc), p = pageRules(doc, page); here = g.length ? [...g, ...p] : p; }
    return here;
  }

  // the page a block names: one of the game's, or a place among them
  function go(to) {
    const doc = stage.doc(), ids = pageIds(doc), at = ids.indexOf(stage.page());
    if (to === 'restart') vars = { ...startVars(doc) };
    const id = to === 'next' ? ids[at + 1] : to === 'prev' ? ids[at - 1] : to === 'first' || to === 'restart' ? doc.root : to === 'again' ? stage.page() : to;
    if (!id || !doc.scenes[id]) return false;
    if (id === stage.page()) stage.restart(); else stage.setPage(id);
    return true;
  }

  stage = makeStage({
    doc: opts.doc, page: opts.page, playing: opts.playing, lang: opts.lang, order: opts.order,
    answers: (id, at) => rules.answers(id) || mech.answers(id, at),
    say: (id, text) => template(text, rules.scope(id)),
    on: {
      built: () => on.built?.(),
      page: id => on.page?.(id),
      fresh: () => { if (stage.playing()) { mech.start(); rules.start(); mech.settle(); } on.fresh?.(); },
      // a tick: the clock, what a text does before the blocks, the blocks, what it does after them
      before: dt => { if (rules.begin(dt)) mech.ahead(dt); const to = rules.tick(dt); if (to) { go(to); return; } mech.tick(dt); },
      gesture: () => startAudio(),
      press: e => { rules.press(e); mech.press(e); on.press?.(e); },
      move: e => mech.move(e),
      release: e => { mech.release(e); rules.release(e); on.release?.(e); },
      tap: e => { rules.tap(e); on.tap?.(e); },
      key: e => { rules.key(e); on.key?.(e); },
      keyup: e => { rules.keyup(e); on.keyup?.(e); }
    }
  });

  openConsole(opts.doc);

  return {
    stage, rules, mech, go,
    vars: () => vars,
    setDoc(doc, page, read = lists) { vars = { ...startVars(doc) }; lists = read || {}; openConsole(doc); stage.setDoc(doc, page); },
    setPlaying(yes) { if (yes && !stage.playing()) vars = { ...startVars(stage.doc()) }; if (!yes) io.hum(null, null); stage.setPlaying(yes); },
    restart() { go('restart'); },
    destroy: () => { io.hum(null, null); closeConsole(); stage.destroy(); },
    debug: () => ({ ...stage.debug(), rules: rules.debug(), does: mech.debug(), heard: { ...heard, hums: { ...heard.hums }, breaths: { ...heard.breaths }, logs: heard.logs.slice(-20) }, look: { ...stage.look() }, texts: Object.fromEntries(stage.textIds().map(id => [id, stage.scene().entities[id].components.ttText.text])) })
  };
}
