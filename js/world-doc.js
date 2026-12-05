// world-doc.js — reads a prefab document (docs/prefabs-schema.md): which layout a screen gets, how
// sketch units reach the screen, and the flat list of entities a game builds its bodies from, with
// instances unfolded, overrides merged, materials and texts resolved, and connections checked.
//
// It knows nothing about physics or drawing. A game does:
//   const layout = pickLayout(doc.scenes[doc.root].stage, W, VH);
//   const fit = stageFit(stage, layout, W, VH);              // k, ox, oy, textPx(size), linePx, toScreen
//   const { entities, connections, errors } = resolveWorld(doc, { layout, lang });
//   for (const e of entities) … e.path, e.components, e.m (sketch matrix), e.material, e.texts …
//   each tick: runConnections(connections, getValue, setValue)
// Pure functions, no DOM: node can test it.

export const WORLD_FORMAT = 1;
const SEP = '/';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const finite = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ── Texts: { es, en } or a plain string (both); lists are arrays or one line per item ──
export function pickText(v, lang = 'es') {
  if (Array.isArray(v)) return v.map(x => pickText(x, lang));
  if (isObj(v)) { const o = v[lang] ?? v.es ?? v.en ?? ''; return Array.isArray(o) ? o.map(x => pickText(x, lang)) : String(o); }
  return v == null ? '' : String(v);
}
export const textList = v => (Array.isArray(v) ? v : String(v ?? '').split('\n')).map(s => String(s)).filter(s => s.trim());

// ── Points: [x, y] or { x, y } ──
export const pt = (p, d = { x: 0, y: 0 }) => Array.isArray(p) ? { x: finite(p[0], d.x), y: finite(p[1], d.y) } : isObj(p) ? { x: finite(p.x, d.x), y: finite(p.y, d.y) } : { ...d };
const scaleXY = s => typeof s === 'number' && Number.isFinite(s) ? { x: s, y: s } : isObj(s) ? { x: finite(s.x, 1), y: finite(s.y, 1) } : { x: 1, y: 1 };

// ── 2×3 matrices [a, b, c, d, e, f]: x' = a·x + c·y + e, y' = b·x + d·y + f (canvas order) ──
export const IDENTITY = [1, 0, 0, 1, 0, 0];
export function matFrom(pos, rotationDeg, scale) {
  const p = pt(pos), s = scaleXY(scale), r = finite(rotationDeg, 0) * Math.PI / 180, c = Math.cos(r), n = Math.sin(r);
  return [c * s.x, n * s.x, -n * s.y, c * s.y, p.x, p.y]; // translate · rotate · scale
}
export const matMul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
export const matApply = (m, x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });

// ── Stage: which layout, and sketch units → CSS px ──
// pick rules: first match wins; aspect = W / VH; maxHeight / minHeight on VH (CSS px)
export function pickLayout(stage, W, VH) {
  const names = Object.keys(stage?.layouts || {});
  const rules = Array.isArray(stage?.pick) ? stage.pick : [];
  const a = W / Math.max(1, VH);
  for (const r of rules) {
    if (!names.includes(r?.layout)) continue;
    const w = r.when || {};
    if (w.maxAspect != null && !(a < w.maxAspect)) continue;
    if (w.minAspect != null && !(a > w.minAspect)) continue;
    if (w.maxHeight != null && !(VH < w.maxHeight)) continue;
    if (w.minHeight != null && !(VH >= w.minHeight)) continue;
    return r.layout;
  }
  return names.includes('wide') ? 'wide' : names[0] || 'wide';
}
// the span of the sketch this layout shows, fitted to W × VH (pasta.js resize() rule)
export function stageFit(stage, layout, W, VH) {
  const L = stage?.layouts?.[layout] || {}, sk = Array.isArray(stage?.sketch) ? stage.sketch : [W, VH];
  const [x0, y0, x1, y1] = Array.isArray(L.span) && L.span.length === 4 ? L.span : [0, 0, sk[0], sk[1]];
  const fit = stage?.fit || {}, mg = Array.isArray(fit.margin) ? fit.margin : [1, 1], alignY = finite(fit.alignY, 0.5);
  const k = Math.min(W * finite(mg[0], 1) / Math.max(1e-6, x1 - x0), VH * finite(mg[1], 1) / Math.max(1e-6, y1 - y0));
  const ox = (W - (x1 - x0) * k) / 2 - x0 * k, oy = (VH - (y1 - y0) * k) * alignY - y0 * k;
  const t = stage?.text || {}, line = stage?.line || {};
  return {
    layout, k, ox, oy, span: [x0, y0, x1, y1],
    textPx: (size = finite(t.size, 13)) => size * Math.max(finite(t.min, 0.75), finite(t.mul, 1.15) * k),
    linePx: (width = finite(line.width, 1.2)) => width * k,
    toScreen: (x, y) => ({ x: ox + x * k, y: oy + y * k })
  };
}

// ── Overrides: path → component → props, merged per component (outer last) ──
function mergeComponents(base, over) {
  if (!isObj(over)) return base;
  const out = { ...base };
  for (const [c, props] of Object.entries(over)) if (isObj(props)) out[c] = { ...(out[c] || {}), ...props };
  return out;
}
// the overrides an instance passes to the scene inside it, re-keyed relative to that scene
function childOverrides(list, name) {
  const pre = name + SEP, out = [];
  for (const o of list) {
    const sub = {};
    for (const [k, v] of Object.entries(o)) if (k.startsWith(pre)) sub[k.slice(pre.length)] = v;
    out.push(sub);
  }
  return out;
}

// ── Resolve: unfold the root scene into a flat list of entities ──
// entities: { path, id, scenePath, name, components, m (sketch-unit matrix), order, material, texts }
export function resolveWorld(doc, { layout = 'wide', lang = 'es', root } = {}) {
  const errors = [], entities = [], connections = [];
  const scenes = isObj(doc?.scenes) ? doc.scenes : {}, assets = isObj(doc?.assets) ? doc.assets : {};
  const rootId = root || doc?.root;
  if (!scenes[rootId]) return { entities, connections, errors: [`root scene "${rootId}" not found`] };

  const material = (comp, path) => {
    if (!comp) return null;
    const a = assets[comp.asset];
    if (comp.asset != null && (!a || a.kind !== 'material')) errors.push(`${path}: material asset "${comp.asset}" not found`);
    return { ...(a?.values || {}), ...(isObj(comp.overrides) ? comp.overrides : {}) };
  };
  const texts = comp => {
    const out = {};
    if (isObj(comp?.slots)) for (const [k, v] of Object.entries(comp.slots)) out[k] = pickText(v, lang);
    return out;
  };

  // overrides: list of { relPath: { component: props } }, innermost instance first, outermost last
  function walk(sceneId, prefix, m, overrides, stack, orderBase) {
    if (stack.includes(sceneId)) { errors.push(`instance cycle: ${[...stack, sceneId].join(' → ')}`); return; }
    const sc = scenes[sceneId];
    if (!sc) { errors.push(`${prefix || '(root)'}: scene "${sceneId}" not found`); return; }
    const ents = isObj(sc.entities) ? sc.entities : {};
    for (const [id, ent] of Object.entries(ents)) {
      const path = prefix ? prefix + SEP + id : id;
      let comps = isObj(ent?.components) ? ent.components : {};
      for (const o of overrides) comps = mergeComponents(comps, o[id]);
      const inst = comps.instance;
      if (inst) {
        const lay = isObj(inst.layouts?.[layout]) ? inst.layouts[layout] : {};
        if (lay.hidden ?? inst.hidden) continue; // hidden: the instance's default, a layout can say otherwise
        const im = matMul(m, matFrom(lay.at ?? inst.at, lay.rotation ?? inst.rotation, lay.scale ?? inst.scale));
        // this instance's own overrides (and its layout's), then everything from further out, re-keyed
        const own = [isObj(inst.overrides) ? inst.overrides : {}, isObj(lay.overrides) ? lay.overrides : {}];
        const outer = childOverrides(overrides, id);
        walk(inst.scene, path, im, [...own, ...outer], [...stack, sceneId], orderBase + finite(lay.order ?? inst.order, 0));
        continue;
      }
      const t = comps.transform || {};
      entities.push({
        path, id, scenePath: prefix, sceneId,
        name: ent?.name != null ? pickText(ent.name, lang) : id,
        components: comps,
        m: matMul(m, matFrom(t.pos, t.rotation, t.scale)),
        order: orderBase + finite(comps.drawing?.order, 0),
        material: material(comps.material, path),
        texts: texts(comps.text)
      });
    }
    // connections of this scene, with paths made absolute; a path into an instance must be exposed there
    for (const c of Array.isArray(sc.connections) ? sc.connections : []) {
      const ends = [c?.from, c?.to];
      if (!ends.every(e => isObj(e) && e.entity && e.component && e.prop)) { errors.push(`${prefix || '(root)'}: connection needs from/to { entity, component, prop }`); continue; }
      let ok = true;
      for (const e of ends) { const why = reachable(scenes, sceneId, e); if (why) { errors.push(`${prefix || '(root)'}: ${why}`); ok = false; } }
      if (!ok) continue;
      const abs = e => ({ path: prefix ? prefix + SEP + e.entity : e.entity, component: e.component, prop: e.prop });
      connections.push({ from: abs(c.from), to: abs(c.to), map: isObj(c.map) ? c.map : null });
    }
  }
  walk(rootId, '', IDENTITY, [], [], 0);
  entities.sort((a, b) => a.order - b.order); // stable: equal orders keep document order
  return { entities, connections, errors };
}

// a connection end inside this scene: either an entity of it, or a path through instances whose
// prefabs expose that component.prop
function reachable(scenes, sceneId, end) {
  const parts = String(end.entity).split(SEP);
  let sc = scenes[sceneId];
  for (let i = 0; i < parts.length; i++) {
    const ent = sc?.entities?.[parts[i]];
    if (!ent) return `connection: "${end.entity}" not found`;
    if (i === parts.length - 1) return ent.components?.instance ? `connection: "${end.entity}" is an instance, name an entity inside it` : null;
    const inner = ent.components?.instance?.scene;
    if (!inner || !scenes[inner]) return `connection: "${parts.slice(0, i + 1).join(SEP)}" is not an instance`;
    const rest = parts.slice(i + 1).join(SEP);
    const ex = Array.isArray(scenes[inner].exposed) ? scenes[inner].exposed : [];
    if (!ex.some(x => x?.path === rest && x.component === end.component && x.prop === end.prop))
      return `connection: ${end.entity}.${end.component}.${end.prop} is not exposed by "${inner}"`;
    sc = scenes[inner];
  }
  return null;
}

// ── Connections at run time ──
export function applyMap(v, map) {
  if (!map) return v;
  const [i0, i1] = Array.isArray(map.in) ? map.in : [0, 1], [o0, o1] = Array.isArray(map.out) ? map.out : [0, 1];
  let t = clamp((v - i0) / ((i1 - i0) || 1), 0, 1);
  if (map.curve === 'ease') t = t * t * (3 - 2 * t);
  else if (map.curve === 'steps') { const n = Math.max(1, Math.round(finite(map.n, 2)) - 1); t = Math.round(t * n) / n; }
  return o0 + (o1 - o0) * t;
}
// get(path, component, prop) / set(path, component, prop, value): the game's own state
export function runConnections(connections, get, set) {
  for (const c of connections) {
    const v = get(c.from.path, c.from.component, c.from.prop);
    if (typeof v === 'number' && Number.isFinite(v)) set(c.to.path, c.to.component, c.to.prop, applyMap(v, c.map));
  }
}

// a stroke as points: polylines as they are, an ellipse sampled (n points, closed)
export function strokePoints(stroke, n = 48) {
  if (Array.isArray(stroke?.ellipse)) {
    const [cx, cy, rx, ry] = stroke.ellipse.map(v => finite(v, 0)), out = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; out.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }); }
    return out;
  }
  return (Array.isArray(stroke?.points) ? stroke.points : []).map(p => pt(p));
}

// a prop by dotted name ('slots.steps')
export function getProp(obj, name) {
  let o = obj;
  for (const k of String(name).split('.')) { if (!isObj(o) && !Array.isArray(o)) return undefined; o = o[k]; }
  return o;
}

// ── Checks the editor and the loaders run (numbers saved as strings are the usual mistake) ──
export function validateWorld(doc) {
  const errors = [];
  if (!isObj(doc)) return ['not a document'];
  if (doc.format !== WORLD_FORMAT) errors.push(`format ${doc.format} (this reader knows ${WORLD_FORMAT})`);
  const idOk = id => /^[a-z0-9_-]+$/.test(id);
  const num = (v, where) => { if (v != null && typeof v !== 'number') errors.push(`${where}: ${JSON.stringify(v)} should be a number`); };
  for (const [sid, sc] of Object.entries(doc.scenes || {})) {
    if (!idOk(sid)) errors.push(`scene id "${sid}": use a-z 0-9 _ -`);
    for (const [eid, ent] of Object.entries(sc?.entities || {})) {
      const w = `${sid}/${eid}`, c = ent?.components || {};
      if (!idOk(eid)) errors.push(`entity id "${w}": use a-z 0-9 _ -`);
      if (c.transform) { num(c.transform.rotation, `${w}.transform.rotation`); if (typeof c.transform.scale !== 'object') num(c.transform.scale, `${w}.transform.scale`); }
      if (c.instance) {
        if (!doc.scenes?.[c.instance.scene]) errors.push(`${w}: instance of missing scene "${c.instance.scene}"`);
        num(c.instance.rotation, `${w}.instance.rotation`); num(c.instance.order, `${w}.instance.order`);
        for (const [ln, lay] of Object.entries(c.instance.layouts || {})) if (!doc.scenes?.[doc.root]?.stage?.layouts?.[ln]) errors.push(`${w}: layout "${ln}" is not one of the stage's`);
      }
      if (c.drawing && doc.assets?.[c.drawing.asset]?.kind !== 'drawing') errors.push(`${w}: drawing asset "${c.drawing.asset}" not found`);
    }
    for (const x of sc?.exposed || []) if (!x?.label || !x?.help) errors.push(`${sid}: exposed ${x?.path}.${x?.component}.${x?.prop} needs a label and a help sentence`);
  }
  for (const [aid, a] of Object.entries(doc.assets || {})) {
    if (a?.kind === 'drawing') for (const [i, s] of (a.content?.strokes || []).entries()) {
      if (Array.isArray(s?.ellipse)) { if (s.ellipse.length !== 4 || s.ellipse.some(v => typeof v !== 'number')) errors.push(`drawing ${aid} stroke ${i}: ellipse is [cx, cy, rx, ry] (numbers)`); }
      else if (!Array.isArray(s?.points) || s.points.length < 2) errors.push(`drawing ${aid} stroke ${i}: needs 2+ points, or an ellipse [cx, cy, rx, ry]`);
    }
    if (a?.kind === 'material') for (const [f, v] of Object.entries(a.values || {})) num(v, `material ${aid}.${f}`);
  }
  errors.push(...resolveWorld(doc).errors.filter(e => !errors.includes(e)));
  return errors;
}
