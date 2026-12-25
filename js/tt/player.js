// player.js — a game being played: its page on a stage (js/tt/stage.js) and its blocks run on it (js/tt/rules.js).
//
//   const player = createPlayer(host, { doc, page, playing, lang, order, on: { fresh, built, page } });
//   player.stage · player.rules · setDoc(doc, page) · setPlaying(bool) · restart() · vars() · destroy()
// createGame(opts, makeStage) is the same game on any stage: makeStage(options) gives it one (the tests give
// one with no screen).
// The game's variables start as the document has them (doc.settings.tt.vars) and live as long as the game is
// played: a change of page keeps them; play pressed again, or the block "go to the start of the game", starts
// them over. Sound is the page's (js/audio.js): it starts with the first touch. A block's own notes and held
// tones are made by js/tt/sound.js, the named sounds by js/sound-fx.js.

import { createStage } from './stage.js';
import { createRules } from './rules.js';
import { pageIds, partRules, pageRules, gameRules, vars as startVars } from './doc.js';
import { template } from './expr.js';
import { note, createVoices, startAudio } from './sound.js';
import { playSoundFx, SOUND_FX } from '../sound-fx.js';

// the named sounds the block "play …" offers
export const SOUNDS = SOUND_FX;

export const createPlayer = (host, opts = {}) => createGame(opts, options => createStage(host, options));

export function createGame(opts, makeStage) {
  const on = opts.on || {};
  let vars = { ...startVars(opts.doc) }, stage = null;
  const heard = { tones: 0, sounds: 0, last: null, hums: {} }; // (tests: what was asked to sound; nobody hears a headless page)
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
    tone(o) { heard.tones++; heard.last = o; note({ hz: o.hz, to: o.hz + (o.slide || 0), s: o.s, vol: o.vol, wave: o.wave, fade: o.fade, after: o.after }); },
    // a tone that is held: one per text (and one for the page); null lets it go, a null key lets them all go
    hum(key, o) { if (key === null) { voices.releaseAll(); heard.hums = {}; } else if (o) { voices.hold(key, o); heard.hums[key] = o; } else { voices.release(key); delete heard.hums[key]; } },
    sound(name, o) { heard.sounds++; heard.last = { name, ...o }; playSoundFx(name, o); },
    random: Math.random
  };
  const rules = createRules(io);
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
    answers: id => rules.answers(id),
    say: (id, text) => template(text, rules.scope(id)),
    on: {
      built: () => on.built?.(),
      page: id => on.page?.(id),
      fresh: () => { if (stage.playing()) rules.start(); on.fresh?.(); },
      before: dt => { const to = rules.tick(dt); if (to) go(to); },
      gesture: () => startAudio(),
      press: e => { rules.press(e); on.press?.(e); },
      release: e => { rules.release(e); on.release?.(e); },
      tap: e => { rules.tap(e); on.tap?.(e); }
    }
  });

  return {
    stage, rules, go,
    vars: () => vars,
    setDoc(doc, page) { vars = { ...startVars(doc) }; stage.setDoc(doc, page); },
    setPlaying(yes) { if (yes && !stage.playing()) vars = { ...startVars(stage.doc()) }; if (!yes) io.hum(null, null); stage.setPlaying(yes); },
    restart() { go('restart'); },
    destroy: () => { io.hum(null, null); stage.destroy(); },
    debug: () => ({ ...stage.debug(), rules: rules.debug(), heard: { ...heard, hums: { ...heard.hums } }, look: { ...stage.look() }, texts: Object.fromEntries(stage.textIds().map(id => [id, stage.scene().entities[id].components.ttText.text])) })
  };
}
