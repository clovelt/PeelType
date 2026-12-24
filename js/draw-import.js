// draw-import.js — puts a scene file from the draw editor (we have its author's
// permission to remix) into a PeelType prefab document (docs/prefabs-schema.md, §9).
//
//   const { doc, notes, unitsPerMetre } = importDrawDoc(drawJson, { height: 1000 });
//
// Nothing of his is converted. The file is brought to his newest layout (js/draw-upgrade.js, checked
// against his own loader) and kept as it is inside a draw scene: `scene.draw` (see js/world-doc.js,
// drawFrame). His bodies, joints, controls and drawings are read from there by js/body-physics.js and
// js/body-systems.js, ports of his own code, so a scene behaves here as it does in his engine.
// The one thing chosen here is the frame: his viewport becomes the scene's box, `height` sketch units
// tall, so the scene can be the page itself (it carries a stage) or a prefab placed on another page.

import { upgradeDrawDoc } from './draw-upgrade.js';
import { drawOutlines, drawFrame, matInvert, matApply } from './world-doc.js';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const FIT = { fit: 'contain', fill: 'cover', height: 'height', width: 'width' };

export function importDrawDoc(src, { height = 1000 } = {}) {
  const notes = [];
  let up = null;
  try { up = upgradeDrawDoc(src); } catch (e) { return { doc: null, notes: [`not a scene from the draw editor (${e?.message || e})`] }; }
  const root = up?.scenes?.[up.root];
  if (!isObj(root?.entities)) return { doc: null, notes: ['not a scene from the draw editor (no scenes)'] };

  // his viewport: what the scene shows, and how it meets the screen
  const vp = Object.values(root.entities).map(e => e?.components?.viewport).find(Boolean);
  const rect = vp?.rect, vw = num(rect?.size?.x, 3) || 3, vh = num(rect?.size?.y, 3) || 3, cx = num(rect?.center?.x), cy = num(rect?.center?.y);
  if (!vp) notes.push('no viewport in the scene: 3 × 3 m around (0, 0) is shown');
  const unit = height / vh, name = String(up.name || 'Imported'), id = slug(name) || 'scene', sid = `draw-${id}`;
  if (up.scriptBundle || Object.keys(up.scripts || {}).length) notes.push('its scripts are not run');

  const { scenes, root: rootId, assets, settings, version } = up;
  const draw = {
    version, root: rootId, scenes, settings: isObj(settings) ? settings : {},
    box: [cx - vw / 2, cy - vh / 2, cx + vw / 2, cy + vh / 2], unit,
    view: { mode: FIT[vp?.mode] ? vp.mode : 'fit', background: Array.isArray(vp?.background) ? vp.background : [1, 1, 1, 1] }
  };
  const W = vw * unit;
  return {
    doc: {
      format: 1, id: `draw-${id}`, name, rev: 1, root: sid,
      scenes: { [sid]: {
        name, rev: 1, draw, entities: {}, connections: [], exposed: [],
        stage: {
          sketch: [W, height], layouts: { wide: { span: [0, 0, W, height] } }, pick: [{ layout: 'wide' }],
          fit: { margin: [1, 1], alignY: 0.5, mode: FIT[draw.view.mode] },
          text: { size: 13, mul: 1.15, min: 0.75 }, line: { width: 1.2 }
        }
      } },
      assets: isObj(assets) ? assets : {},
      settings: { gravity: num(draw.settings.gravity, 9.81), unitsPerMetre: unit }
    },
    notes, unitsPerMetre: unit
  };
}

// The same document in its light form: the scene names the file that holds its content (src: { store } in
// this browser, js/draw-store.js, or { url } beside the page) and keeps only its frame and a thin outline
// for the editor's handles. The content goes with it, for whoever runs the scene:
//   const { doc, content } = drawStub(importDrawDoc(json).doc, { store: key, name: 'bird.json' });
//   content = { version, root, scenes, settings, assets }
export function drawStub(doc, src, { outlinePoints = 10, outlineRings = 60 } = {}) {
  const sid = doc.root, sc = doc.scenes[sid], d = sc.draw;
  const inv = matInvert(drawFrame(d)), r3 = v => Math.round(v * 1000) / 1000;
  // the biggest outlines first; a scene of many small parts keeps the ones that give its shape
  const rings = drawOutlines(d, doc.assets, outlinePoints).map(ring => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } return { ring, size: (x1 - x0) * (y1 - y0) }; })
    .sort((a, b) => b.size - a.size).slice(0, outlineRings).map(x => x.ring);
  const outline = rings.map(ring => ring.flatMap(p => { const q = matApply(inv, p.x, p.y); return [r3(q.x), r3(q.y)]; }));
  const bodies = Object.values(d.scenes?.[d.root]?.entities || {}).filter(e => e?.components?.dynamicBody).length;
  const light = { version: d.version, src, box: d.box, unit: d.unit, view: d.view, outline, bodies };
  return {
    doc: { ...doc, assets: {}, scenes: { ...doc.scenes, [sid]: { ...sc, draw: light } } },
    content: { version: d.version, root: d.root, scenes: d.scenes, settings: d.settings, assets: doc.assets }
  };
}
