// sound.js — the sounds the blocks make themselves: a note, a hiss of noise, and a tone or a breath that is held.
//
// They go out through the page's own audio (js/audio.js: it starts with the first touch and is muted with the
// rest), the way js/sound-fx.js reaches it. Every sound is made of oscillators and noise as it is asked for:
// no files.
//
//   note({ hz, to, via, viaAt, s, vol, wave, fade, peak, tremble, trembleBy, muffle, after })
//     one note: from hz to `to` over s seconds (by way of `via`, reached at the share `viaAt` of its time)
//     fade: 'out' (full at once, dying away), 'line' (full at once, down in a straight line),
//           'pluck' (a hundredth of a second up, then dying away), 'flat' (the same all along),
//           'swell' (from nothing up to full at the share `peak` of its time, and back to nothing)
//     tremble: its pitch wavers so many times a second, trembleBy Hz up and down
//     muffle: only what is under so many Hz of it gets through
//   hiss({ hz, to, via, viaAt, q, s, vol, kind, fade, peak, after })
//     noise through a filter (kind: band, low, high) that moves from hz to `to`
//     fade: those, and 'drop' (full at once, gone by its end)
//   createVoices() → { hold(key, { hz, vol, wave }), breathe(key, { kind, hz, q, vol, sway, swayHz, drift, driftHz }), release(key), releaseAll() }
//     a tone, or a breath of noise, that sounds until it is let go: one per key (a text's id, or '' for the
//     page; a breath's key is its owner's, then '~' and its own name). A breath's volume comes and goes by `sway`
//     so many times a second (swayHz), its filter by `drift` Hz (driftHz). release(key) lets go of the tone of
//     that key and of its breaths.
//   startAudio(): the page's audio, started (a touch does it; a breath asked for before any touch does too, and
//     is not heard until one comes)      sounding() → can the page be heard now?
// vol: 0 to 1, as the blocks say it (1 is as loud as a block may be).

import { armAudio } from '../audio.js';

export const WAVES = ['sine', 'triangle', 'sawtooth', 'square'];
export const FADES = ['out', 'line', 'pluck', 'flat', 'swell'];
export const HISS_FADES = [...FADES, 'drop'];
export const NOISES = ['band', 'low', 'high'];
const FILTERS = { band: 'bandpass', low: 'lowpass', high: 'highpass' };
const LOUD = 0.4; // the gain of a block at volume 1
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// the page's audio once it has started: { ctx, out } or null (not started yet, muted, or a page with no sound)
function audio() {
  const st = globalThis.__tiritaAudioState;
  if (!st?.audioCtx || !st.soundArmed || st.audioMuted) return null;
  return { ctx: st.audioCtx, out: st.audioMasterGain || st.audioCtx.destination };
}
// The engine's sound comes in slowly after the first touch; a todo tipo page's is there at once, as a web
// page's own is. It is silent while the page is not seen. Asked for before any touch (a breath that a page
// holds from its start), the browser keeps it unheard until one comes, and every touch after that wakes it.
let watched = false;
export function startAudio() {
  if (typeof window === 'undefined') return; // (no page: no sound)
  armAudio();
  const st = globalThis.__tiritaAudioState, ctx = st?.audioCtx;
  if (!ctx) return;
  if (!watched) {
    watched = true;
    try { const g = st.audioMasterGain?.gain; if (g) { g.cancelScheduledValues(0); g.setValueAtTime(st.audioMuted ? 0 : 1, ctx.currentTime); } } catch (_) {}
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { const c = globalThis.__tiritaAudioState?.audioCtx; if (!c) return; if (document.hidden) c.suspend?.(); else c.resume?.(); });
  }
  if (ctx.state !== 'running' && !(typeof document !== 'undefined' && document.hidden)) ctx.resume?.();
}
export const sounding = () => { const st = globalThis.__tiritaAudioState; return Boolean(st?.audioCtx && st.soundArmed && !st.audioMuted && st.audioCtx.state === 'running'); };

// how loud a sound is along its time → when it is over
function envelope(gain, fade, t, s, v, peak = 0.5) {
  const g = gain.gain;
  if (fade === 'line') { g.setValueAtTime(v, t); g.linearRampToValueAtTime(0, t + s); }
  else if (fade === 'pluck') { g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(Math.max(0.0002, v), t + 0.01); g.exponentialRampToValueAtTime(0.0001, t + s); }
  else if (fade === 'flat') { g.setValueAtTime(0, t); g.linearRampToValueAtTime(v, t + 0.004); g.setValueAtTime(v, Math.max(t + 0.004, t + s - 0.008)); g.linearRampToValueAtTime(0, t + s); }
  else if (fade === 'swell') { g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(Math.max(0.0002, v), t + s * peak); g.exponentialRampToValueAtTime(0.0001, t + s); return t + s; }
  else if (fade === 'drop') { g.setValueAtTime(Math.max(0.0002, v), t); g.exponentialRampToValueAtTime(0.0001, t + s); return t + s + 0.01; }
  else { g.setValueAtTime(v, t); g.exponentialRampToValueAtTime(0.001, t + s); }
  return t + s + 0.02;
}
// where a pitch goes along a sound's time: from one to another, by way of a third if it has one
function travel(param, bent, t, s, from, to, via, viaAt) {
  const ramp = bent ? 'exponentialRampToValueAtTime' : 'linearRampToValueAtTime';
  param.setValueAtTime(from, t);
  if (via > 0) { param[ramp](via, t + s * viaAt); param[ramp](to, t + s); }
  else if (to !== from) param[ramp](to, t + s);
}

export function note(o = {}) {
  const a = audio(); if (!a) return false;
  const { ctx } = a, hz = clamp(num(o.hz, 440), 20, 12000), to = clamp(num(o.to, hz), 20, 12000), s = clamp(num(o.s, 0.15), 0.01, 20), t = ctx.currentTime + Math.max(0, num(o.after, 0));
  const via = clamp(num(o.via, 0), 0, 12000), tremble = clamp(num(o.tremble, 0), 0, 60), by = Math.max(0, num(o.trembleBy, 0)), muffle = clamp(num(o.muffle, 0), 0, 20000);
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = WAVES.includes(o.wave) ? o.wave : 'sine';
  travel(osc.frequency, o.fade === 'pluck' || o.fade === 'swell', t, s, hz, to, via, clamp(num(o.viaAt, 0.5), 0, 1));
  const lfo = tremble > 0 && by > 0 ? ctx.createOscillator() : null;
  if (lfo) { const depth = ctx.createGain(); lfo.frequency.value = tremble; depth.gain.value = by; lfo.connect(depth); depth.connect(osc.frequency); }
  const end = envelope(gain, o.fade, t, s, clamp(num(o.vol, 0.5), 0, 1) * LOUD, clamp(num(o.peak, 0.5), 0, 1));
  if (muffle > 0) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = muffle; osc.connect(f); f.connect(gain); } else osc.connect(gain);
  gain.connect(a.out);
  osc.start(t); if (lfo) lfo.start(t);
  osc.stop(end); if (lfo) lfo.stop(end);
  return true;
}

// four seconds of noise, made once: every hiss and breath plays it round and round from a place of its own
let noiseBuffer = null;
function noise(ctx) {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) { noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return noiseBuffer;
}
export function hiss(o = {}) {
  const a = audio(); if (!a) return false;
  const { ctx } = a, now = ctx.currentTime, hz = clamp(num(o.hz, 1500), 20, 16000), to = clamp(num(o.to, hz), 20, 16000), via = clamp(num(o.via, 0), 0, 16000), s = clamp(num(o.s, 0.1), 0.01, 20), t = now + Math.max(0, num(o.after, 0));
  const fade = HISS_FADES.includes(o.fade) ? o.fade : 'out', quiet = fade === 'swell' || fade === 'drop'; // (one that swells or drops runs from now, unheard until its time)
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = noise(ctx); src.loop = true;
  f.type = FILTERS[o.kind] || 'bandpass'; f.frequency.value = hz; f.Q.value = clamp(num(o.q, 1), 0.1, 30);
  if (quiet) gain.gain.value = 0.0001;
  if (via > 0 || to !== hz) travel(f.frequency, true, t, s, hz, to, via, clamp(num(o.viaAt, 0.5), 0, 1));
  const end = envelope(gain, fade, t, s, clamp(num(o.vol, 0.5), 0, 1) * LOUD, clamp(num(o.peak, 0.5), 0, 1));
  src.connect(f); f.connect(gain); gain.connect(a.out);
  src.start(quiet ? now : t, Math.random() * 3); src.stop(end);
  return true;
}

export function createVoices() {
  const voices = new Map(); // key → { ctx, gain, stops: what is to be stopped, osc: a tone's own }
  function drop(key) {
    const v = voices.get(key); if (!v) return;
    voices.delete(key);
    try { const t = v.ctx.currentTime; v.gain.gain.cancelScheduledValues(t); v.gain.gain.setValueAtTime(v.gain.gain.value, t); v.gain.gain.linearRampToValueAtTime(0, t + 0.012); for (const n of v.stops) n.stop(t + 0.03); } catch (_) {}
  }
  // the tone of a key, and its breaths
  const release = key => { drop(key); for (const k of [...voices.keys()]) if (k.startsWith(key + '~')) drop(k); };
  return {
    // starts the tone of `key`, or changes the one it has
    hold(key, o = {}) {
      const a = audio(); if (!a) return false;
      const hz = clamp(num(o.hz, 220), 20, 12000), vol = clamp(num(o.vol, 0.5), 0, 1) * LOUD, wave = WAVES.includes(o.wave) ? o.wave : 'sine';
      let v = voices.get(key);
      const t = a.ctx.currentTime;
      if (!v) {
        v = { ctx: a.ctx, osc: a.ctx.createOscillator(), gain: a.ctx.createGain(), stops: [] };
        v.stops.push(v.osc);
        v.osc.type = wave; v.osc.frequency.setValueAtTime(hz, t);
        v.gain.gain.setValueAtTime(0, t); v.gain.gain.linearRampToValueAtTime(vol, t + 0.008);
        v.osc.connect(v.gain); v.gain.connect(a.out); v.osc.start(t);
        voices.set(key, v);
      } else {
        if (v.osc.type !== wave) v.osc.type = wave;
        v.osc.frequency.setValueAtTime(hz, t);
        v.gain.gain.cancelScheduledValues(t); v.gain.gain.setValueAtTime(vol, t);
      }
      return true;
    },
    // starts the breath of `key` (one that is there already stays as it is)
    breathe(key, o = {}) {
      startAudio();
      const a = audio(); if (!a) return false;
      if (voices.has(key)) return true;
      const { ctx } = a, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gain = ctx.createGain(), stops = [src];
      src.buffer = noise(ctx); src.loop = true;
      f.type = FILTERS[o.kind] || 'bandpass'; f.frequency.value = clamp(num(o.hz, 1000), 20, 16000); f.Q.value = clamp(num(o.q, 1), 0.1, 30);
      gain.gain.value = clamp(num(o.vol, 0.2), 0, 1) * LOUD;
      src.connect(f); f.connect(gain); gain.connect(a.out);
      src.start(0, Math.random() * 3);
      // (something that goes up and down very slowly, so that it does not sound flat)
      const sway = (param, hz, by) => { if (!(hz > 0) || !(by > 0)) return; const osc = ctx.createOscillator(), depth = ctx.createGain(); osc.frequency.value = hz; depth.gain.value = by; osc.connect(depth); depth.connect(param); osc.start(); stops.push(osc); };
      sway(gain.gain, clamp(num(o.swayHz, 0.1), 0, 20), clamp(num(o.sway, 0), 0, 1) * LOUD);
      sway(f.frequency, clamp(num(o.driftHz, 0.1), 0, 20), Math.max(0, num(o.drift, 0)));
      voices.set(key, { ctx, gain, stops, osc: null });
      return true;
    },
    release,
    releaseAll() { for (const k of [...voices.keys()]) drop(k); },
    get size() { return voices.size; }
  };
}
