// mario-import.js — turns a scene document from Mario von Rickenbach's draw engine (Playables; we have
// his permission to remix) into a PeelType prefab document (docs/prefabs-schema.md, §9).
//
//   const { doc, notes } = importMarioDoc(marioJson, { height: 1000 });
//
// His world is metres with y up and angles counter-clockwise; ours is sketch units with y down. A
// point (x, y) becomes (x·U, −y·U) and every angle changes sign. U is chosen so the root viewport is
// `height` sketch units tall. His transform is pos + scale · rotate(local), the same composition as
// ours (world-doc.js matFrom), so positions, rotations and scales map one to one.
// Drawings: each face's outline becomes a closed ink stroke and its colour is dropped (house style:
// single ink lines, no fills). Bodies become rigidShell + material overrides; joints, bends and
// groups keep his names; input mappings become a `control` plus connections. Whatever has no
// equivalent is listed in `notes` instead of being kept half-working.

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const r6 = v => Math.round(v * 1e6) / 1e6; // keeps the JSON readable; far below a pixel

// a readable, unique id from a name or a fallback word
function idMaker() {
  const used = new Set();
  return (name, word) => {
    const base = slug(name) || word;
    let id = base, n = 2;
    while (used.has(id)) id = `${base}-${n++}`;
    used.add(id); return id;
  };
}
// the component that says what an entity is, for its id when it has no name
const WORDS = [['instance', 'instance'], ['viewport', 'view'], ['pinJoint', 'joint'], ['bend', 'bend'], ['drawing', 'shape'], ['graphic', 'shape'], ['polygonCollider', 'body'], ['polygon', 'body'], ['group', 'group'], ['collisionGroup', 'set'], ['boundary', 'bounds']];
const wordFor = comps => (WORDS.find(([c]) => comps[c]) || [null, 'entity'])[1];

export function importMarioDoc(src, { height = 1000 } = {}) {
  const notes = [];
  const note = s => { if (!notes.includes(s)) notes.push(s); };
  if (!isObj(src) || !isObj(src.scenes)) return { doc: null, notes: ['not a Mario scene document (no scenes)'] };

  // ── units: the root viewport fixes U and where sketch (0, 0) is ──
  const rootSrc = src.scenes[src.root];
  if (!rootSrc) return { doc: null, notes: [`root scene "${src.root}" not found`] };
  const vp = Object.values(rootSrc.entities || {}).map(e => e?.components?.viewport).find(Boolean);
  const rect = vp?.rect;
  const vw = num(rect?.size?.x, 3), vh = num(rect?.size?.y, 3), cx = num(rect?.center?.x, 0), cy = num(rect?.center?.y, 0);
  const U = height / (vh || 1);
  if (!vp) note('no viewport in the root scene: assumed 3 × 3 m around (0, 0)');
  const FIT = { fit: 'contain', fill: 'cover', height: 'height', width: 'width' };
  if (vp?.mode && !FIT[vp.mode]) note(`viewport mode "${vp.mode}" read as "fit"`);
  if (vp?.background) note('background colour dropped (the page keeps its own colour)');

  const P = p => { const x = num(p?.x), y = num(p?.y); return { x: r6(x * U), y: r6(-y * U) }; };        // a local point / offset
  const PA = p => { const q = P(p); return [q.x, q.y]; };
  const ROOT = p => ({ x: r6((num(p?.x) - (cx - vw / 2)) * U), y: r6(((cy + vh / 2) - num(p?.y)) * U) }); // a root-scene position
  const ANG = a => r6(-num(a));

  // ── ids: scenes, then entities per scene ──
  const sceneId = idMaker(), sceneIds = {};
  for (const [sid, sc] of Object.entries(src.scenes)) sceneIds[sid] = sceneId(sc?.name || (sid === src.root ? 'root' : ''), 'scene');
  const entIds = {}; // scene → old id → new id
  for (const [sid, sc] of Object.entries(src.scenes)) {
    const mk = idMaker(); entIds[sid] = {};
    for (const [eid, e] of Object.entries(sc?.entities || {})) entIds[sid][eid] = mk(e?.name, wordFor(e?.components || {}));
  }
  // a path through instances ("a/b/c" of old ids) → new ids, scene by scene
  const remapPath = (sid, path) => {
    const parts = String(path).split('/'), out = [];
    let s = sid;
    for (const p of parts) {
      out.push(entIds[s]?.[p] ?? p);
      s = src.scenes[s]?.entities?.[p]?.components?.instance?.scene;
    }
    return out.join('/');
  };

  // ── drawings: faces → closed strokes (contours are start indices into points) ──
  const assets = {}, drawingId = idMaker(), drawingOf = {};
  const strokesOf = asset => {
    const strokes = [];
    for (const L of asset?.content?.layers || []) for (const f of L?.faces || []) {
      const pts = f?.area?.points || [], starts = Array.isArray(f?.area?.contours) && f.area.contours.length ? f.area.contours : [0];
      for (let i = 0; i < starts.length; i++) {
        const seg = pts.slice(starts[i], i + 1 < starts.length ? starts[i + 1] : pts.length);
        if (seg.length >= 2) strokes.push({ points: seg.map(PA), closed: true });
      }
    }
    return strokes;
  };
  const useDrawing = (oldId, owner) => {
    if (drawingOf[oldId]) return drawingOf[oldId];
    const a = src.assets?.[oldId];
    if (!a || a.kind !== 'drawing') { note(`drawing asset "${oldId}" missing: dropped`); return null; }
    const strokes = strokesOf(a);
    if (!strokes.length) return null;
    const id = drawingId(owner + '-shape', 'shape');
    assets[id] = { kind: 'drawing', content: { strokes } };
    return (drawingOf[oldId] = id);
  };
  const skippedKinds = new Set(Object.values(src.assets || {}).map(a => a?.kind).filter(k => k && k !== 'drawing'));
  if (skippedKinds.size) note(`assets not imported: ${[...skippedKinds].join(', ')} (sounds come later)`);

  // ── entities ──
  const scenes = {};
  for (const [sid, sc] of Object.entries(src.scenes)) {
    const isRoot = sid === src.root, ids = entIds[sid], entities = {}, connections = [];
    for (const [eid, e] of Object.entries(sc?.entities || {})) {
      const c = e?.components || {}, id = ids[eid], out = {};
      if (c.transform) out.transform = { pos: isRoot ? ROOT(c.transform.pos) : P(c.transform.pos), rotation: ANG(c.transform.rotation), scale: num(c.transform.scale, 1) };
      const draw = c.drawing?.asset ? useDrawing(c.drawing.asset, id) : null;
      if (draw) out.drawing = { asset: draw, order: num(c.graphic?.order ?? c.drawing.order, 0) };
      if (c.graphic && c.graphic.visible === false) out.hidden = true; // (component-level flag; the editor shows it)
      if (c.graphic && (num(c.graphic.opacity, 1) !== 1 || (c.graphic.tint || []).some(v => v !== 1))) note('tints and opacity dropped (one ink, house style)');
      const col = c.polygonCollider || c.polygon, body = c.physicsBody || c.dynamicBody;
      if (col || body) {
        const ov = {};
        if (body && body.autoMass === false) ov.mass = num(body.mass, 1);
        if (body) { ov.drag = num(body.drag, 0.3); ov.angularDrag = num(body.angularDrag, 0.1); }
        if (c.collision) { ov.friction = num(c.collision.friction, 0.5); ov.bounce = num(c.collision.bounce, 0); ov.softness = num(c.collision.softness, 0); }
        out.rigidShell = {
          ...(col?.points?.length >= 2 ? { points: col.points.map(PA) } : draw ? { stroke: 0 } : {}),
          // his `collision` component: "let things run into this shape — off, it is still drawn, still weighs
          // and still swings". Layers: two shapes touch when their layers pair in settings.layerMasks (bit
          // per layer, 0–7); with no table, only equal numbers touch (everything defaults to 0).
          // collisionGroup members "pass through each other"; pinned bodies otherwise do touch (his Bird
          // lists its own pinned parts in a set for exactly that reason).
          solid: c.collision ? 'both' : 'none', // no collision in his file: it passes through other parts (still rests on floors)
          fixed: !body || body.lockPosition === true,
          ...(body?.lockRotation ? { lockRotation: true } : {}),
          ...(c.collision?.layer ? { layer: c.collision.layer } : {})
        };
        out.material = { overrides: ov };
        if (!col) note('a body without a collider uses its drawing\'s first stroke as its outline');
      }
      // a part with no body is pinned to the world: its point is then in the scene's frame
      if (c.pinJoint) out.pinJoint = { ...c.pinJoint, parts: (c.pinJoint.parts || []).map(p => p?.body ? { body: ids[p.body] ?? p.body, at: P(p.at), angle: ANG(p.angle) } : { body: null, at: isRoot ? ROOT(p?.at) : P(p?.at), angle: ANG(p?.angle) }) };
      if (c.bend) {
        const b = c.bend; // angles flip sign, so min and max swap
        out.bend = { ...b, joint: ids[b.joint] ?? b.joint, a: ids[b.a] ?? b.a, b: ids[b.b] ?? b.b, min: ANG(b.max), max: ANG(b.min), offset: ANG(b.offset) };
      }
      if (c.inputMapping) {
        // flat form (with scene connections) or drives; either way the value goes out through connections
        out.control = { kind: 'press', ...(c.inputMapping.speed != null ? { speed: num(c.inputMapping.speed) } : {}) };
        for (const d of c.inputMapping.drives || []) {
          const angle = d.component === 'bend' && /offset|min|max/.test(d.prop);
          connections.push({ from: { entity: id, component: 'control', prop: 'value' }, to: { entity: id, component: d.component, prop: d.prop },
            map: { in: [0, 1], out: angle ? [ANG(d.off), ANG(d.on)] : [num(d.off), num(d.on)] } });
        }
        if (!c.inputMapping.drives) out.control.range = [ANG(c.inputMapping.off), ANG(c.inputMapping.on)];
        note('input mappings became `control` (kind "press"); which key or touch drives each is not in his file and is set in the editor');
      }
      if (c.instance) {
        const i = c.instance, ovs = {};
        for (const [path, comps] of Object.entries(i.overrides || {})) {
          const conv = { ...comps };
          if (conv.transform) conv.transform = { ...conv.transform, ...(conv.transform.pos ? { pos: P(conv.transform.pos) } : {}), ...(conv.transform.rotation != null ? { rotation: ANG(conv.transform.rotation) } : {}) };
          ovs[remapPath(i.scene, path)] = conv;
        }
        out.instance = { scene: sceneIds[i.scene] ?? i.scene, at: isRoot ? ROOT(i.at) : P(i.at), rotation: ANG(i.rotation), order: num(i.order, 0), ...(Object.keys(ovs).length ? { overrides: ovs } : {}) };
      }
      for (const k of ['group', 'collisionGroup']) if (c[k]) out[k] = { ...c[k], members: (c[k].members || []).map(m => ids[m] ?? m) };
      if (c.boundary) out.boundary = { ...c.boundary };
      if (c.collisionSound) note('collision sounds dropped (sounds come later)');
      for (const k of Object.keys(c)) if (!['transform', 'drawing', 'graphic', 'polygonCollider', 'polygon', 'physicsBody', 'dynamicBody', 'collision', 'pinJoint', 'bend', 'inputMapping', 'instance', 'group', 'collisionGroup', 'boundary', 'collisionSound', 'viewport'].includes(k)) note(`component "${k}" has no equivalent yet: dropped`);
      if (!Object.keys(out).length) continue; // the viewport entity: it became the stage
      entities[id] = { ...(e?.name ? { name: e.name } : {}), components: out };
    }
    // his scene connections: from inputMapping.value (becomes control.value) to a prop
    for (const k of sc?.connections || []) {
      const from = { entity: remapPath(sid, k.from?.entity), component: k.from?.component === 'inputMapping' ? 'control' : k.from?.component, prop: k.from?.prop };
      const to = { entity: remapPath(sid, k.to?.entity), component: k.to?.component, prop: k.to?.prop };
      const fromEnt = entities[from.entity]?.components?.control, angle = to.component === 'bend' && /offset|min|max/.test(to.prop);
      // his value is already the angle (off → on); ours is 0–1, so the map carries off → on
      const map = fromEnt?.range ? { in: [0, 1], out: fromEnt.range } : angle ? { in: [-3600, 3600], out: [3600, -3600] } : undefined;
      connections.push({ from, to, ...(map ? { map } : {}) });
    }
    if ((sc?.exposed || []).length) note('exposed handles (for his scripts) dropped; choose exposed props in the editor');
    scenes[sceneIds[sid]] = {
      name: sc?.name || sceneIds[sid], rev: 1, entities, connections, exposed: [],
      ...(isRoot ? { stage: {
        sketch: [r6(vw * U), r6(height)],
        layouts: { wide: { span: [0, 0, r6(vw * U), r6(height)] } },
        pick: [{ layout: 'wide' }],
        fit: { margin: [1, 1], alignY: 0.5, mode: FIT[vp?.mode] || 'contain' },
        text: { size: 13, mul: 1.15, min: 0.75 },
        line: { width: 1.2 }
      } } : {})
    };
  }
  if (src.scriptBundle || src.scripts) note('scripts not imported');

  return {
    doc: { format: 1, id: 'mario-' + (slug(src.name) || 'scene'), name: src.name || 'Imported', rev: 1, root: sceneIds[src.root], scenes, assets, settings: { gravity: num(src.settings?.gravity, 9.81), unitsPerMetre: r6(U), ...(isObj(src.settings?.layerMasks) ? { layerMasks: { ...src.settings.layerMasks } } : {}) } },
    notes, unitsPerMetre: U
  };
}
