// Named game sounds, playable from any scene as a 'sound' action:
//   { type: 'sound', name: 'twang' | 'snap' | 'click' | 'ring' | 'static' | 'whip' | 'grunt' | 'scream'
//                     | 'sounds/anything.mp3', volume: 1, seconds?, rings?, pitch? }
// They go through the page's audio (muted with the rest, started on the first touch).
const audioState = globalThis.__tiritaAudioState || (globalThis.__tiritaAudioState = {
  soundArmed: false, audioCtx: null, audioMasterGain: null,
  audioMuted: localStorage.getItem('tirita.audioMuted') === '1', lastPeelSoundTime: 0, ambientLayers: new Map()
});
export const SOUND_FX = ['twang', 'snap', 'click', 'ring', 'static', 'whip', 'grunt', 'scream'];
const FILES = { whip: 'sounds/tapeworm-whip.mp3', grunt: 'sounds/tapeworm-grunt.mp3', scream: 'sounds/tapeworm-pain.mp3' };
const buffers = new Map(); // url → Promise<AudioBuffer>

export const isSoundFx = name => SOUND_FX.includes(name) || /\.(mp3|wav|ogg|m4a)$/i.test(String(name || ''));

function out(volume) {
  const ctx = audioState.audioCtx;
  if (!ctx || !audioState.soundArmed || audioState.audioMuted) return null;
  const gn = ctx.createGain(); gn.gain.value = Math.max(0, Number(volume ?? 1));
  gn.connect(audioState.audioMasterGain || ctx.destination);
  return { ctx, gn };
}
function noise(ctx, seconds) { const n = Math.max(1, Math.floor(ctx.sampleRate * seconds)), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
function burst(o, freq, dur, vol, q = 1.4, delay = 0) {
  const { ctx, gn } = o, t = ctx.currentTime + delay, s = ctx.createBufferSource(); s.buffer = noise(ctx, dur + 0.05);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const e = ctx.createGain(); e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(e); e.connect(gn); s.start(t); s.stop(t + dur + 0.05);
}
function beep(o, f0, f1, dur, type = 'sine', vol = 0.2, delay = 0) {
  const { ctx, gn } = o, t = ctx.currentTime + delay, osc = ctx.createOscillator(); osc.type = type;
  osc.frequency.setValueAtTime(f0, t); osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const e = ctx.createGain(); e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(e); e.connect(gn); osc.start(t); osc.stop(t + dur + 0.03);
}
function file(o, url) {
  const { ctx, gn } = o;
  if (!buffers.has(url)) buffers.set(url, fetch(url).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).catch(() => null));
  buffers.get(url).then(buf => { if (!buf) return; const s = ctx.createBufferSource(); s.buffer = buf; s.connect(gn); s.start(); });
}

// play a named sound (see SOUND_FX) or a sound file path
export function playSoundFx(name, opts = {}) {
  const o = out(opts.volume ?? 1); if (!o) return;
  const { ctx, gn } = o;
  if (name === 'twang') { // a plucked string (Karplus-Strong)
    const freq = Number(opts.pitch) || 196, sr = ctx.sampleRate, n = Math.floor(sr * 1.6), N = Math.max(2, Math.round(sr / freq));
    const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
    for (let i = N; i < n; i++) d[i] = (d[i - N] + d[i - N + 1]) * 0.4975;
    const s = ctx.createBufferSource(), e = ctx.createGain(); e.gain.value = 0.45; s.buffer = buf; s.connect(e); e.connect(gn); s.start();
  } else if (name === 'snap') { burst(o, 3200, 0.03, 0.55, 3); beep(o, 150, 62, 0.55, 'triangle', 0.16, 0.01); }
  else if (name === 'click') { burst(o, 3200, 0.02, 0.5, 3); beep(o, 140, 70, 0.07, 'square', 0.12, 0.01); }
  else if (name === 'ring') { // an old double ring
    const rings = Math.max(1, Math.round(Number(opts.rings) || 3)), t0 = ctx.currentTime + 0.05, on = 0.4, gap = 0.2;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; const v = ctx.createGain(); v.gain.value = 0.16; v.connect(lp); lp.connect(gn);
    for (let k = 0; k < rings; k++) for (const off of [0, on + gap]) {
      const t = t0 + k * 3 + off, env = ctx.createGain(); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1, t + 0.01); env.gain.setValueAtTime(1, t + on - 0.02); env.gain.linearRampToValueAtTime(0, t + on); env.connect(v);
      const trem = ctx.createGain(); trem.gain.value = 0.5; trem.connect(env);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 20; lg.gain.value = 0.5; lfo.connect(lg); lg.connect(trem.gain);
      for (const o2 of [lfo, ...[400, 450].map(f => { const x = ctx.createOscillator(); x.frequency.value = f; x.connect(trem); return x; })]) { o2.start(t); o2.stop(t + on + 0.02); }
    }
  } else if (name === 'static') { // TV static, on and off with no fade
    const secs = Number(opts.seconds) || 1, s = ctx.createBufferSource(), e = ctx.createGain(); e.gain.value = 0.1;
    s.buffer = noise(ctx, 1); s.loop = true; s.connect(e); e.connect(gn); s.start(); s.stop(ctx.currentTime + secs);
  } else if (FILES[name]) file(o, FILES[name]);
  else if (isSoundFx(name)) file(o, name);
}
