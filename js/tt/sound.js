// sound.js — the sounds the blocks make themselves: a note, a tone that is held, a hiss.
//
// They go out through the page's own audio (js/audio.js: it starts with the first touch and is muted with the
// rest), the way js/sound-fx.js reaches it. Every sound is made of oscillators and noise as it is asked for:
// no files.
//
//   note({ hz, to, s, vol, wave, fade, after })   one note: from hz to `to` over s seconds
//     fade: 'out' (full at once, dying away), 'line' (full at once, down in a straight line),
//           'pluck' (a hundredth of a second up, then dying away), 'flat' (the same all along)
//   hiss({ hz, to, q, s, vol, kind, fade, after }) noise through a filter (kind: band, low, high), moving from hz to `to`
//   createVoices() → { hold(key, { hz, vol, wave }), tune(key, hz), release(key), releaseAll() }
//     a tone that sounds until it is let go: one per key (a text's id, or '' for the page)
// vol: 0 to 1, as the blocks say it (1 is as loud as a block may be).

import { armAudio } from '../audio.js';

export const WAVES = ['sine', 'triangle', 'sawtooth', 'square'];
export const FADES = ['out', 'line', 'pluck', 'flat'];
const LOUD = 0.4; // the gain of a block at volume 1
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// the page's audio once it has started: { ctx, out } or null (not started yet, muted, or a page with no sound)
function audio() {
  const st = globalThis.__tiritaAudioState;
  if (!st?.audioCtx || !st.soundArmed || st.audioMuted) return null;
  return { ctx: st.audioCtx, out: st.audioMasterGain || st.audioCtx.destination };
}
export const startAudio = () => armAudio();

function envelope(gain, fade, t, s, v) {
  const g = gain.gain;
  if (fade === 'line') { g.setValueAtTime(v, t); g.linearRampToValueAtTime(0, t + s); }
  else if (fade === 'pluck') { g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(Math.max(0.0002, v), t + 0.01); g.exponentialRampToValueAtTime(0.0001, t + s); }
  else if (fade === 'flat') { g.setValueAtTime(0, t); g.linearRampToValueAtTime(v, t + 0.004); g.setValueAtTime(v, Math.max(t + 0.004, t + s - 0.008)); g.linearRampToValueAtTime(0, t + s); }
  else { g.setValueAtTime(v, t); g.exponentialRampToValueAtTime(0.001, t + s); }
}

export function note(o = {}) {
  const a = audio(); if (!a) return false;
  const { ctx } = a, hz = clamp(num(o.hz, 440), 20, 12000), to = clamp(num(o.to, hz), 20, 12000), s = clamp(num(o.s, 0.15), 0.01, 20), t = ctx.currentTime + Math.max(0, num(o.after, 0));
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = WAVES.includes(o.wave) ? o.wave : 'sine';
  osc.frequency.setValueAtTime(hz, t);
  if (to !== hz) { if (o.fade === 'pluck') osc.frequency.exponentialRampToValueAtTime(to, t + s); else osc.frequency.linearRampToValueAtTime(to, t + s); }
  envelope(gain, o.fade, t, s, clamp(num(o.vol, 0.5), 0, 1) * LOUD);
  osc.connect(gain); gain.connect(a.out);
  osc.start(t); osc.stop(t + s + 0.02);
  return true;
}

let noiseBuffer = null;
export function hiss(o = {}) {
  const a = audio(); if (!a) return false;
  const { ctx } = a, hz = clamp(num(o.hz, 1500), 20, 16000), to = clamp(num(o.to, hz), 20, 16000), s = clamp(num(o.s, 0.1), 0.01, 20), t = ctx.currentTime + Math.max(0, num(o.after, 0));
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) { noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = noiseBuffer; src.loop = true;
  f.type = o.kind === 'low' ? 'lowpass' : o.kind === 'high' ? 'highpass' : 'bandpass'; f.Q.value = clamp(num(o.q, 1), 0.1, 30);
  f.frequency.setValueAtTime(hz, t); if (to !== hz) f.frequency.exponentialRampToValueAtTime(to, t + s);
  envelope(gain, o.fade, t, s, clamp(num(o.vol, 0.5), 0, 1) * LOUD);
  src.connect(f); f.connect(gain); gain.connect(a.out);
  src.start(t, Math.random() * 1.5); src.stop(t + s + 0.02);
  return true;
}

export function createVoices() {
  const voices = new Map(); // key → { osc, gain }
  function release(key) {
    const v = voices.get(key); if (!v) return;
    voices.delete(key);
    try { const t = v.ctx.currentTime; v.gain.gain.cancelScheduledValues(t); v.gain.gain.setValueAtTime(v.gain.gain.value, t); v.gain.gain.linearRampToValueAtTime(0, t + 0.012); v.osc.stop(t + 0.03); } catch (_) {}
  }
  return {
    // starts the tone of `key`, or changes the one it has
    hold(key, o = {}) {
      const a = audio(); if (!a) return false;
      const hz = clamp(num(o.hz, 220), 20, 12000), vol = clamp(num(o.vol, 0.5), 0, 1) * LOUD, wave = WAVES.includes(o.wave) ? o.wave : 'sine';
      let v = voices.get(key);
      const t = a.ctx.currentTime;
      if (!v) {
        v = { ctx: a.ctx, osc: a.ctx.createOscillator(), gain: a.ctx.createGain() };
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
    release,
    releaseAll() { for (const k of [...voices.keys()]) release(k); },
    get size() { return voices.size; }
  };
}
