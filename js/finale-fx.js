// Scene finales, playable from any scene as actions:
//   { type: 'lightsOut', color: '#000', fade: 0 }    the whole page turns black (or `color`)
//   { type: 'lightsOn' }                             back again
//   { type: 'staticSnow', seconds: 1 }               a burst of TV static over everything (with its hiss)
//   { type: 'shake', strength: 1, seconds: 0.5 }     the page jolts
//   { type: 'nextScene', scene: '' }                 go to a scene (empty: the next one in its group)
// They sit over the scene, under the interface; a new scene, a soft reload or a game's Restart starts
// without them (clearFinales).
import { playSoundFx } from './sound-fx.js';

const state = globalThis.__tiritaState || (globalThis.__tiritaState = {});
let overlay = null, snow = null;

function layer() {
  if (overlay?.isConnected) return overlay;
  overlay = document.createElement('div');
  overlay.className = 'finale-overlay';
  Object.assign(overlay.style, { position: 'fixed', inset: '0', zIndex: '25', pointerEvents: 'none', background: 'transparent', opacity: '0', transition: 'none' });
  document.body.appendChild(overlay);
  return overlay;
}
export function lightsOut({ color = '#000', fade = 0 } = {}) {
  const el = layer();
  el.style.transition = fade > 0 ? `opacity ${fade}s linear` : 'none';
  el.style.background = color || '#000';
  requestAnimationFrame(() => { el.style.opacity = '1'; });
}
export function lightsOn({ fade = 0 } = {}) { const el = layer(); el.style.transition = fade > 0 ? `opacity ${fade}s linear` : 'none'; el.style.opacity = '0'; }

export function staticSnow({ seconds = 1, sound = true } = {}) {
  snow?.stop();
  const cv = document.createElement('canvas');
  Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: '26', pointerEvents: 'none', imageRendering: 'pixelated' });
  document.body.appendChild(cv);
  const g = cv.getContext('2d'); let raf = 0, n = 0, img = null, px = null;
  const size = () => { cv.width = Math.max(1, Math.ceil(innerWidth / 3)); cv.height = Math.max(1, Math.ceil(innerHeight / 3)); img = g.createImageData(cv.width, cv.height); px = new Uint32Array(img.data.buffer); };
  size();
  const frame = () => { // sharp grain, a new frame every second frame, greys from 45 to 210
    if (n++ % 2 === 0) { for (let i = 0; i < px.length; i++) { const v = 45 + ((Math.random() * 166) | 0); px[i] = 0xff000000 | (v << 16) | (v << 8) | v; } g.putImageData(img, 0, 0); }
    raf = requestAnimationFrame(frame);
  };
  frame();
  if (sound) playSoundFx('static', { seconds });
  const stop = () => { cancelAnimationFrame(raf); cv.remove(); if (snow?.cv === cv) snow = null; };
  snow = { cv, stop };
  setTimeout(stop, Math.max(50, seconds * 1000));
}

export function shake({ strength = 1, seconds = 0.5 } = {}) {
  const el = document.getElementById('container'); if (!el?.animate) return;
  const a = 9 * strength, frames = [];
  for (let i = 0; i <= 12; i++) { const k = 1 - i / 12; frames.push({ transform: `translate(${(Math.sin(i * 2.7) * a * k).toFixed(2)}px, ${(Math.cos(i * 3.3) * a * 0.7 * k).toFixed(2)}px)` }); }
  el.animate(frames, { duration: seconds * 1000, composite: 'add' }); // on top of the camera's own transform
}

export function nextScene({ scene = '' } = {}) {
  const key = scene || state.nextSceneKey?.();
  if (key && state.loadScene) state.loadScene(key);
}

// a restart: the lights back on, no static (soft reloads and the games' Restart call this)
export function clearFinales() {
  snow?.stop();
  if (overlay) { overlay.style.transition = 'none'; overlay.style.opacity = '0'; }
}
state.clearFinales = clearFinales;

// run one finale action; true if it was one
export function runFinaleAction(action = {}) {
  if (action.type === 'lightsOut') { lightsOut(action); return true; }
  if (action.type === 'lightsOn') { lightsOn(action); return true; }
  if (action.type === 'staticSnow') { staticSnow(action); return true; }
  if (action.type === 'shake') { shake(action); return true; }
  if (action.type === 'nextScene') { nextScene(action); return true; }
  return false;
}
