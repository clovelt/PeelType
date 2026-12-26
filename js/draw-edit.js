// draw-edit.js — the on-page edit tools for a draw scene (the Objects scene): select, move, turn, resize,
// reshape, delete, duplicate, and create shapes and joints. It lays one SVG over the game's layer, reads the
// parts as they START from game().editScenes(), and writes every change as that scene's patch (draw-edits.js).
// It never touches the running scene: the page builds again from the patch.
// The keys and drags are the ones of drawing programs: Alt drags a copy, Shift keeps to one axis, a drag on the
// empty page is a marquee, Ctrl/Cmd+A, C, X, V, D, [ and ], Tab, arrows (Shift: 10 px, Alt: a tenth of a px).
// A copy of a scene (his `instance`) is one part here: it is picked, moved and turned whole, its parts drawn in
// its place (js/draw-scenes.js). Entered, its scene's own parts are what these tools work on.

import { patchMany, patchSetAsset, patchRemoveAsset, patchRestore, patchState, applyAssets, freshId } from './draw-edits.js';
import { strokeShape, strokeOutline, simplify, simplifyRing, faceFrom, faceContours, colliderFromFace, sameRing, drawingAsset, areaOf, boundsOf as penBounds, readBrush, keepBrush, readEraser, keepEraser, readPaint, paintRing, massSolids, MASS_POINTS } from './draw-pen.js';
import { getStroke } from './vendor/perfect-freehand.js';
import { unite, subtract, windOf, areaOfShape } from './draw-cut.js';
import { matApply, matMul, matInvert, drawEntityMat } from './world-doc.js';
import { drawComponentDefault, renameDrawEntities } from './draw-upgrade.js';
import { shapeFrame, polygonShape, chainShape, boxShape, capsuleShape, discShape, combineShapes } from './body-shapes.js';
import { DRAW_COMPONENTS, DRAW_GROUPS, entityWord, propLabel } from './draw-components.js';
import { topOf, replaceParts, sceneHolds, assetsElsewhere, memberOwn, setMember, renameOutside, outsideRefs } from './draw-scenes.js';
import { snapMove, union, arrange, needs, ALIGNS } from './draw-arrange.js';
import { ropeJoints } from './body-physics.js';
import { WIRE_TAKERS, isSource, wireFields, wiresOf, wired, unwired, wireOffers, addWired, wireLabel, canAdd, addComponent, drivables, aimed } from './draw-wire.js';

const SVG = 'http://www.w3.org/2000/svg';
const DEG = Math.PI / 180, RAD = 180 / Math.PI;
const SNAP_PX = 6, SNAP_TOUCH_PX = 9; // how near is near, in px of the screen (a finger is less exact)
const NO_MARKS = { locked: new Set(), hidden: new Set() };
const GHOST = 0.33; // how strong the picture left where a dragged part was taken is (1: as it is)
const DRAG_PX = 3, DOUBLE_MS = 400, NUDGE_MS = 400, OUTLINE_POINTS = 24, OUTLINE_RINGS = 8;
const SOLIDS = ['circle', 'box', 'capsule', 'polygon'];
const CORNERED = { polygon: 3, line: 2, rope: 2 }; // components with a list of corners, and the fewest they keep
const ENDS = { link: ['a', 'b'], angle: ['p', 'a', 'b'], pointOnLine: ['p', 'a', 'b'] }; // joints between other parts, and their ends
const END_MOVES = { link: 'Move link end', angle: 'Move angle end', pointOnLine: 'Move line end' };
const LOOSE = '~end'; // the stand-in part an end being dragged hangs on, in a preview only
// the handles of a pin, in px from it: where its bend's range is drawn, how far apart two dots stay, the sides' rays
const ARC = 40, APART = 22, RAY = 62, RAY_FAR = 80;
const SIDES = ['bottom', 'top', 'left', 'right'];
// a force's arrow, in px for one newton; a motor's arc: its radius, and the degrees a second one degree of it says
const FORCE_PX = 5, SPIN_R = 28, SPIN_PER = 3;
// the two ends of a range that can be switched off, each [switch, value, while off, while on], menu entries as [label, icon, help]
const STOPS = {
  link: [['useMin', 'min', ['Set a shortest length', 'lineLock', 'Its two ends can then come no closer than that; drag the mark along the link.'], ['No shortest length', 'lockOpen', 'Its two ends may come as close as they like.']],
    ['useMax', 'max', ['Set a longest length', 'lineLock', 'Its two ends can then go no farther apart than that; drag the mark along the link.'], ['No longest length', 'lockOpen', 'Its two ends may go as far apart as they like.']]],
  pointOnLine: [['useMin', 'tMin', ['Stop it at the first end', 'lineLock', 'It can then slide no farther than the mark; drag the mark along the line.'], ['No stop at the first end', 'lockOpen', 'It may slide as far as it likes that way.']],
    ['useMax', 'tMax', ['Stop it at the second end', 'lineLock', 'It can then slide no farther than the mark; drag the mark along the line.'], ['No stop at the second end', 'lockOpen', 'It may slide as far as it likes that way.']]]
};
// what a mark shows inside its ring: held in place, stopped turning, in a collision set, the camera's crosses
const SIGNS = { lockPosition: 'M-3.500 0h7M0-3.500v7', lockRotation: 'M3.300-1.200a3.500 3.500 0 1 0 .2 1.600M3.600-3.800v2.700h-2.700', set: 'M.6 0a2.300 2.300 0 1 1-4.600 0a2.300 2.300 0 1 1 4.600 0M4 0a2.300 2.300 0 1 1-4.600 0a2.300 2.300 0 1 1 4.600 0', cross: 'M-12 0h24M0-12v24' };
const WALLS = { bottom: ['Bottom wall', 'toBack'], top: ['Top wall', 'toFront'], left: ['Left wall', 'arrowLeft'], right: ['Right wall', 'arrowRight'] };
const PEN = ['drawing', 'draw-on', 'erase', 'brush']; // drawing by hand: a new part, on the one drawing chosen, faces away, paint
const HAND = [...PEN, 'fill', 'pick']; // the tools worked by hand over the drawings (right-clicking keeps them)
const KINDS = [...HAND, 'circle', 'box', 'capsule', 'polygon', 'line', 'point', 'pin', 'link', 'rope'];
const ADD_NAMES = {
  circle: 'Add circle', box: 'Add box', capsule: 'Add capsule', polygon: 'Add polygon', line: 'Add line',
  point: 'Add point', pin: 'Add pin', link: 'Add link', rope: 'Add rope'
};

/* ---------- the words and icons of the menus ---------- */

// what the empty page's Add offers: [kind, label, icon, help]
const ADDS = [
  ['Shapes', [
    ['drawing', 'Drawing', 'pencil', 'Takes the Draw tool: what you draw next is a part.'],
    ['circle', 'Circle', 'circle', 'Puts a round solid here.'],
    ['box', 'Box', 'box', 'Puts a rectangle here.'],
    ['capsule', 'Capsule', 'capsule', 'Puts a bar with round ends here.'],
    ['polygon', 'Polygon', 'polygon', 'A solid with corners of your own: the first is here, click the others.'],
    ['line', 'Line', 'line', 'A floor or a wall: it starts here, click its other corners.'],
    ['point', 'Point', 'point', 'Puts a place with nothing on it yet here.']
  ]],
  ['Joints and ropes', [
    ['pin', 'Pin joint', 'pin', 'Then click the spot where two parts meet.'],
    ['link', 'Link', 'rod', 'Then click the two parts it keeps at a distance.'],
    ['rope', 'Rope', 'rope', 'It starts here, click its other corners.']
  ]]
];
const GROUP_ICONS = {
  shapes: 'shapes', bodies: 'weight', joints: 'pin', drives: 'motor', input: 'hand', forces: 'force',
  sensors: 'sensor', graphics: 'palette', sound: 'volume', structure: 'layers', transforms: 'move', scripts: 'code'
};
const COMPONENT_ICONS = { // the panel's own (js/draw-inspector.js)
  transform: 'move', drawing: 'curve', graphic: 'eye', filled: 'palette', ropeLine: 'brush',
  circle: 'circle', box: 'box', capsule: 'capsule', polygon: 'polygon', line: 'line', rope: 'rope',
  dynamicBody: 'weight', worldFriction: 'friction', collision: 'impact', collisionGroup: 'folder', boundary: 'dashed',
  pinJoint: 'pin', link: 'rod', angle: 'angle', pointOnLine: 'onLine', bend: 'angle', deformable: 'deform',
  motor: 'motor', linkDrive: 'motor', linkFriction: 'friction', lerpToTarget: 'target', copyPosition: 'copy', follow: 'video',
  inputMapping: 'sliders', onPress: 'press', draggable: 'hand', followsMouse: 'mouse', avoidsPointer: 'pointer', instantiator: 'copyPlus', restart: 'restart',
  force: 'force', forceSource: 'force', forceOnPress: 'force', sensor: 'sensor',
  soundPlayer: 'volume', collisionSound: 'bell', group: 'shapes', instance: 'layers', viewport: 'camera'
};
// what a component does, for those whose own catalogue entry does not say it
const COMPONENT_HELP = {
  circle: 'Makes it collide as a disc.', box: 'Makes it collide as a rectangle.', capsule: 'Makes it collide as a bar with round ends.',
  polygon: 'Makes it collide as a shape with corners.', line: 'Makes it collide along a run of straight segments.',
  collisionGroup: 'Names a set of layers that other parts can collide with.', dynamicBody: 'Makes it move: it falls, is pushed and bounces.',
  rope: 'Makes it a rope that bends and hangs.', pinJoint: 'Holds two parts together at one spot.', link: 'Keeps two parts at a distance.',
  angle: 'Keeps the angle that three parts make.', pointOnLine: 'Keeps one part on the line between two others.',
  bend: 'Makes the pin spring back to an angle.', deformable: 'Makes the drawing bend with the parts it is tied to.',
  lerpToTarget: 'Makes it glide toward another part.', copyPosition: 'Makes it stay where another part is.',
  inputMapping: 'Changes a value of this part while a button is pressed or a sensor notices something.',
  restart: 'Starts the scene over when the button or sensor wired to it says so.', force: 'Lets this part be pushed by a force.',
  forceSource: 'Pushes a part, all the time.', graphic: 'Says how it is drawn: its order, how solid, its tint.', drawing: 'Shows a drawing of the file on it.',
  ropeLine: 'Draws the rope.', soundPlayer: 'Plays a sound of the scene from here.', group: 'Joins several parts into one body.',
  instance: 'Shows a copy of another scene here.', viewport: 'Makes it the frame the page looks through.',
  nestedDemo: 'A sample part of the draw engine, for trying values.', transform: 'Gives it a place, a turn and a size.'
};
// the marks beside a body that switch what holds it: [value, while off, while on], each [menu, icon, help, on the mark]
const LOCKS = [
  ['lockPosition', ['Hold it in place', 'lock', 'It stays where it is while the scene plays; it can still turn.', 'It is free to move. Click to hold it in place.'],
    ['Let it move', 'lockOpen', 'It moves again while the scene plays.', 'It is held in place. Click to let it move.']],
  ['lockRotation', ['Stop it turning', 'lock', 'It keeps its angle while the scene plays; it can still move.', 'It is free to turn. Click to stop it turning.'],
    ['Let it turn', 'lockOpen', 'It turns again while the scene plays.', 'It cannot turn. Click to let it turn.']]
];
const componentIcon = name => COMPONENT_ICONS[name] || GROUP_ICONS[DRAW_COMPONENTS[name].group] || 'plus';

/* ---------- numbers and geometry ---------- */

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const round = (v, step) => (Number.isFinite(v) ? Math.round(v / step) / Math.round(1 / step) : 0);
const rm = v => round(v, 1e-4);   // metres
const rd = v => round(v, 0.01);   // degrees
const pt = (p, q = { x: 0, y: 0 }) => ({ x: num(p?.x, q.x), y: num(p?.y, q.y) });
const rpt = p => ({ x: rm(p.x), y: rm(p.y) });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rot = (p, deg) => { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG); return { x: c * p.x - s * p.y, y: s * p.x + c * p.y }; };
const wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
const apply = (m, p) => matApply(m, p.x, p.y);

const boundsOf = pts => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  return x0 <= x1 ? { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 } : null;
};
const inRing = (p, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};
// the closest spot of a segment: { d, t }
const onSegment = (p, a, b) => {
  const v = sub(b, a), l2 = v.x * v.x + v.y * v.y;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * v.x + (p.y - a.y) * v.y) / l2)) : 0;
  return { d: dist(p, add(a, mul(v, t))), t };
};
// how far along a polyline (0…1) the closest spot to p is
const alongLine = (p, pts) => {
  let best = Infinity, at = 0, walked = 0;
  for (let i = 1; i < pts.length; i++) {
    const s = onSegment(p, pts[i - 1], pts[i]), l = dist(pts[i - 1], pts[i]);
    if (s.d < best) { best = s.d; at = walked + s.t * l; }
    walked += l;
  }
  return { d: best, along: walked > 0 ? at / walked : 0 };
};
const pointAlong = (pts, along) => {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1], pts[i]);
  let d = Math.max(0, Math.min(1, along)) * total;
  for (let i = 1; i < pts.length; i++) {
    const l = dist(pts[i - 1], pts[i]);
    if (d <= l || i === pts.length - 1) return add(pts[i - 1], mul(sub(pts[i], pts[i - 1]), l > 0 ? d / l : 0));
    d -= l;
  }
  return pts[0] || { x: 0, y: 0 };
};
// the corners that matter most: keeps at most `max` points of a closed ring (Douglas–Peucker, best first)
function thinRing(pts, max) {
  const n = pts.length;
  if (n <= max) return pts;
  let far = 0;
  for (let i = 1; i < n; i++) if (dist(pts[i], pts[0]) > dist(pts[far], pts[0])) far = i;
  const keep = new Set([0, far]);
  const worst = (a, b) => { // the point of the run a..b furthest from its chord
    let best = null;
    for (let i = a + 1; i < b; i++) {
      const d = onSegment(pts[i % n], pts[a % n], pts[b % n]).d;
      if (!best || d > best.d) best = { a, b, i, d };
    }
    return best;
  };
  const open = [worst(0, far), worst(far, n)].filter(Boolean);
  while (keep.size < max && open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i].d > open[k].d) k = i;
    const { a, b, i } = open.splice(k, 1)[0];
    keep.add(i % n);
    for (const part of [worst(a, i), worst(i, b)]) if (part) open.push(part);
  }
  return [...keep].sort((a, b) => a - b).map(i => pts[i]);
}
// a drawing asset as a few light rings in the drawing's own frame (kept per asset)
const outlineCache = new WeakMap();
function drawingRings(asset) {
  if (!asset || typeof asset !== 'object') return [];
  let rings = outlineCache.get(asset);
  if (rings) return rings;
  rings = [];
  let mass = false; // painted mass: every ring, closer to its edge, so it is picked where it is
  for (const layer of asset.content?.layers || []) for (const face of layer?.faces || []) {
    const pts = face?.area?.points || [], starts = face?.area?.contours?.length ? face.area.contours : [0];
    mass ||= Boolean(face?.paint);
    for (let i = 0; i < starts.length; i++) {
      const ring = pts.slice(starts[i], i + 1 < starts.length ? starts[i + 1] : pts.length);
      if (ring.length > 2) { const b = boundsOf(ring); rings.push({ ring, size: (b.x1 - b.x0) * (b.y1 - b.y0) }); }
    }
  }
  rings = rings.sort((a, b) => b.size - a.size).slice(0, mass ? MASS_POINTS : OUTLINE_RINGS).map(r => thinRing(r.ring, mass ? MASS_POINTS : OUTLINE_POINTS));
  outlineCache.set(asset, rings);
  return rings;
}

const f1 = v => (Math.round(v * 10) / 10);
const pathOf = (pts, closed) => (pts.length ? `M${pts.map(p => `${f1(p.x)} ${f1(p.y)}`).join('L')}${closed ? 'Z' : ''}` : '');
const ringD = (c, r) => `M${f1(c.x - r)} ${f1(c.y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const crossD = (c, r) => `M${f1(c.x - r)} ${f1(c.y)}h${2 * r}M${f1(c.x)} ${f1(c.y - r)}v${2 * r}`;
const diamondD = (c, r) => `M${f1(c.x - r)} ${f1(c.y)}l${r} ${-r}l${r} ${r}l${-r} ${r}Z`;
const headD = (tip, angle, size = 5) => {
  const side = s => ({ x: tip.x - size * Math.cos(angle + s), y: tip.y - size * Math.sin(angle + s) });
  return pathOf([side(0.55), tip, side(-0.55)]);
};
// the short arc round c from the direction of a to the direction of b (screen space)
const arcD = (c, a, b, r) => {
  const t0 = Math.atan2(a.y - c.y, a.x - c.x);
  let span = Math.atan2(b.y - c.y, b.x - c.x) - t0;
  span = Math.atan2(Math.sin(span), Math.cos(span));
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push({ x: c.x + r * Math.cos(t0 + span * i / 10), y: c.y + r * Math.sin(t0 + span * i / 10) });
  return pathOf(pts);
};

/* ---------- drives: the values a press moves (js/body-systems.js inputMapping) ---------- */

const getPath = (o, path) => path.split('.').reduce((x, k) => x?.[k], o);
const setPath = (o, path, v) => { const keys = path.split('.'), last = keys.pop(); let x = o; for (const k of keys) x = x[k] ||= {}; x[last] = v; };
const drivesOf = C => (Array.isArray(C?.inputMapping?.drives) ? C.inputMapping.drives : []);
const drivenProp = d => DRAW_COMPONENTS[d?.component]?.props.find(p => p.path === d.prop) || null;
// the drive's own two fields for what it moves: [at rest, while pressed]
const DRIVE_ENDS = { number: ['off', 'on'], point: ['min', 'max'], color: ['from', 'to'] };
// The value as it is stored is the drive's resting end: play writes the drive's end over it. So a change to one
// is a change to the other: the value (a handle, the panel's field) moves the end, the end typed moves the value.
export function followDrives(before, after) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  drivesOf(after).forEach((d, i) => {
    const p = drivenProp(d), end = DRIVE_ENDS[p?.kind]?.[0];
    if (!end || !before?.[d.component] || !after[d.component]) return;
    const a = getPath(before[d.component], d.prop), b = getPath(after[d.component], d.prop), was = drivesOf(before)[i];
    if (!same(a, b)) { if (b !== undefined) d[end] = structuredClone(b); }
    else if (was && was.component === d.component && was.prop === d.prop && !same(was[end], d[end]) && d[end] !== undefined) setPath(after[d.component], d.prop, structuredClone(d[end]));
  });
  return after;
}
// what a driven value is while pressed (undefined: nothing to say)
const onValue = d => {
  const p = drivenProp(d);
  if (!p) return undefined;
  if (p.kind === 'boolean') return d.invert !== true;
  return d[DRIVE_ENDS[p.kind]?.[1]];
};
// the part with a drive's value as it is while pressed (null: the drive moves nothing it has)
function asPressed(C, d) {
  const v = onValue(d);
  if (v === undefined || !C[d.component]) return null;
  const next = structuredClone(C);
  setPath(next[d.component], d.prop, structuredClone(v));
  return next;
}
// which handle sets each value that has one on the page ('@': no handle of its own, the part's place)
const DRIVE_HANDLES = {
  'transform.pos': '@pos', 'transform.rotation': 'turn', 'transform.scale': 'size', 'instance.at': '@at', 'instance.rotation': 'turn',
  'circle.radius': 'circle-radius-', 'circle.offset': 'circle-offset', 'box.width': 'box-width-', 'box.height': 'box-height-', 'box.offset': 'box-offset', 'box.rotation': 'box-turn',
  'capsule.length': 'capsule-length-', 'capsule.radius': 'capsule-radius-', 'capsule.offset': 'capsule-offset', 'capsule.rotation': 'capsule-turn',
  'line.width': 'line-width', 'rope.radius': 'rope-radius', 'rope.segment': 'rope-segment', 'ropeLine.padding': 'ropeLine-padding',
  'bend.offset': '@bend', 'bend.min': 'bend-min', 'bend.max': 'bend-max', 'motor.speed': 'motor-speed', 'linkDrive.speed': 'linkDrive-speed',
  'link.min': 'link-min', 'link.max': 'link-max', 'pointOnLine.tMin': 'pointOnLine-tMin', 'pointOnLine.tMax': 'pointOnLine-tMax', 'angle.min': 'angle-min', 'angle.max': 'angle-max',
  'avoidsPointer.radius': 'avoid-radius', 'avoidsPointer.center': 'avoid-center', 'instantiator.offset': 'spawn', 'copyPosition.from': 'copy-from', 'copyPosition.offset': 'copy-offset',
  'lerpToTarget.t': 'lerp-t', 'forceSource.at': 'force-at', 'forceSource.force': 'force-head', 'forceOnPress.force': 'press-head',
  'follow.at': 'follow-at', 'follow.frameAt': 'follow-frame', 'viewport.rect.size': 'frame-ne', 'viewport.rect.center': '@center'
};

/* ---------- reading a scene's parts ---------- */

const collidersOf = C => SOLIDS.filter(n => C[n]);
const scaleOf = C => (C.transform ? Math.max(num(C.transform.scale, 1), 0) : 1);
// a part's own frame → the scene's metres. A rope is not turned by its transform (body-physics addRope).
const localMat = C => (!C.transform ? [1, 0, 0, 1, 0, 0]
  : drawEntityMat(C.rope ? { pos: C.transform.pos, scale: C.transform.scale } : C.transform));
// where a collider sits inside its part (offset, rotation), and back
const inFrame = (comp, p) => { const f = shapeFrame(comp?.offset, num(comp?.rotation)); return f ? { x: f.x + f.cos * p.x - f.sin * p.y, y: f.y + f.sin * p.x + f.cos * p.y } : p; };
const outFrame = (comp, p) => rot(sub(p, pt(comp?.offset)), -num(comp?.rotation));
const contoursOf = (name, comp) => {
  const n = (comp?.points || []).length;
  const starts = name === 'polygon' ? [0, ...(comp.starts || []).filter(s => s > 0 && s < n)] : [0];
  return starts.map((a, i) => [a, i + 1 < starts.length ? starts[i + 1] : n]);
};

// one collider's rings in its part's frame
function colliderRings(name, comp) {
  if (name === 'circle') {
    const r = Math.max(0, num(comp.radius, 0.1)), pts = [];
    for (let i = 0; i < 24; i++) pts.push({ x: r * Math.cos(i / 12 * Math.PI), y: r * Math.sin(i / 12 * Math.PI) });
    return [{ pts: pts.map(p => add(p, pt(comp.offset))), closed: true }];
  }
  if (name === 'box') {
    const w = num(comp.width, 0.2) / 2, h = num(comp.height, 0.2) / 2;
    return [{ pts: [{ x: -w, y: -h }, { x: w, y: -h }, { x: w, y: h }, { x: -w, y: h }].map(p => inFrame(comp, p)), closed: true }];
  }
  if (name === 'capsule') {
    const l = num(comp.length, 0.1) / 2, r = Math.max(0, num(comp.radius, 0.05)), pts = [];
    for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + Math.PI * i / 10; pts.push({ x: l + r * Math.cos(a), y: r * Math.sin(a) }); }
    for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + Math.PI * i / 10; pts.push({ x: -l + r * Math.cos(a), y: r * Math.sin(a) }); }
    return [{ pts: pts.map(p => inFrame(comp, p)), closed: true }];
  }
  const points = comp.points || [];
  if (name === 'polygon') return contoursOf(name, comp).map(([a, b]) => ({ pts: points.slice(a, b).map(p => inFrame(comp, pt(p))), closed: true }));
  return [{ pts: points.map(p => pt(p)), closed: comp.closed === true }];
}

// a rope's run in the scene's metres, as it is drawn (js/body-host.js): through the ends of its segments, where they
// are now or as it was laid out. Two corners and never played is a straight line: its corners say the same.
function ropeRun(C) {
  const rope = C.rope, o = pt(C.transform?.pos), s = scaleOf(C);
  const corners = (rope.points || []).map(p => add(o, mul(pt(p), s)));
  if (corners.length < 3 && !(rope.pose || []).length) return corners;
  const run = ropeJoints(rope).map(p => add(o, mul(pt(p), s)));
  return run.length > 1 ? run : corners;
}

// where a body's mass is, in its own frame, its scale applied: made as the engine makes it (js/body-physics.js addBody)
function massCentre(C) {
  const s = scaleOf(C), names = ['line', 'polygon', 'box', 'capsule', 'circle'].filter(n => C[n] && (n !== 'line' || C.dynamicBody));
  if (!names.length) return { x: 0, y: 0 };
  return combineShapes(names.map(name => {
    const c = C[name], f = shapeFrame(pt(c.offset), num(c.rotation)), frame = f && { ...f, x: f.x * s, y: f.y * s };
    const skin = name === 'line' ? num(c.width, 0.008) / 2 : name === 'capsule' ? num(c.radius, 0.05) : name === 'circle' ? num(c.radius, 0.1) : num(c.radius);
    const shape = name === 'line' ? chainShape(c.points || [], c.closed === true, s) : name === 'polygon' ? polygonShape(c.points || [], c.starts, s, frame)
      : name === 'box' ? boxShape(num(c.width, 0.2) * s, num(c.height, 0.2) * s, frame) : name === 'capsule' ? capsuleShape(num(c.length, 0.1) * s, frame) : discShape(frame?.x ?? 0, frame?.y ?? 0);
    return { shape, radius: Math.max(0, skin) * s };
  })).com;
}

// is a part (or the copy it is inside) in a set of ids
const within = (set, id) => set.has(id) || set.has(topOf(id));
// what a joint or a force names: the ids of the other parts it hangs on
const refsOf = C => [...(C.pinJoint?.parts || []).map(p => p.body), ...Object.keys(ENDS).flatMap(n => (C[n] ? ENDS[n].map(k => C[n][k]) : [])), C.forceSource?.target].filter(Boolean);
// draw order, as the page draws it (js/body-host.js drawOrder)
const isDrawn = C => Boolean(C.graphic && (C.drawing || C.filled || C.ropeLine));
const orderOf = C => num(C.graphic?.order, num(C.drawing?.order, 0));
const ORDER_NAMES = { front: 'Bring to front', forward: 'Bring forward', backward: 'Send backward', back: 'Send to back' };

// copied parts: { sceneId, items, pastes }. Kept for this tab (not the system's clipboard): the tools are made
// anew with the page, and the editor's Undo loads the whole page again
const CLIP_KEY = 'tirita.partsClipboard';
let clipboard = null;
try { clipboard = JSON.parse(sessionStorage.getItem(CLIP_KEY)); } catch (_) {}
const keepClipboard = c => { clipboard = c; try { sessionStorage.setItem(CLIP_KEY, JSON.stringify(c)); } catch (_) {} };

/* ---------- the tools ---------- */

export function createDrawEdit({ host, game, api }) {
  const T = s => api.T(s);
  const root = document.createElement('div');
  root.className = 'dx-edit';
  root.style.display = 'none';
  const svg = document.createElementNS(SVG, 'svg');
  const layer = cls => { const g = document.createElementNS(SVG, 'g'); g.setAttribute('class', cls); svg.appendChild(g); return g; };
  const shapeLayer = layer('dx-shapes'), markLayer = layer('dx-marks'), memberLayer = layer('dx-members'), handleLayer = layer('dx-handles'), draftLayer = layer('dx-draft'), guideLayer = layer('dx-guides');
  root.appendChild(svg);
  host.appendChild(root);

  let active = false, dead = false, scopeId = null, scopePath = null; // which scene is edited, and on which of its copies
  let data = null;               // the scoped scene as last read: { sceneId, ents, toPx, inv, patch, assets, own, … }
  let selected = [], pending = new Set();
  let nodes = new Map();         // id → { g, hit, line, cls }
  let mates = new Set();         // the parts in a collision set with the chosen one
  let gesture = null, armedKind = null, penId = null, shape = null, picking = null, lastDown = null;
  let draftAssets = null;       // drawings as a drag has them: { asset name: asset }
  let nudge = null, raf = 0, lifted = null; // the wire whose end is being dragged (its handle's key)
  let carry = null;              // a wire that follows the pointer to the part clicked next: { from, end, start, pull }
  let hold = null, heldAt = -1e9; // a finger resting on the page, and when one last opened a menu
  let showing = null;            // the part whose "on" state is held on the page (its id)
  let worn = [];                 // what of the page's own scene wears a preview: [part, component, the real one]

  /* ----- data ----- */

  function readScene() {
    const g = game();
    const all = g?.editScenes?.() || [];
    if (!all.length) return null;
    return (scopeId && (all.find(s => s.sceneId === scopeId && s.path === scopePath) || all.find(s => s.sceneId === scopeId))) || all.find(s => s.own) || all[0];
  }
  // reads the page afresh and draws again only when something changed; false while there is no page
  function sync(force = false) {
    const s = readScene();
    if (!s) return false;
    const marks = api.marks?.(s) || NO_MARKS, markSig = `${[...marks.locked]}|${[...marks.hidden]}`;
    const same = data && !force && data.markSig === markSig && data.sceneId === s.sceneId && data.ents === s.entities && data.patch === s.patch
      && data.toPx.every((v, i) => Math.abs(v - s.toPx[i]) < 1e-6) && data.W === host.clientWidth && data.H === host.clientHeight;
    if (!same) {
      const members = s.members || {};
      data = { sceneId: s.sceneId, own: s.own, prefix: s.prefix || '', chain: s.chain || [], ents: s.entities, members, all: { ...s.entities, ...members }, nested: s.nested || null, scene: s.scene, scenes: s.scenes || {}, elsewhere: s.elsewhere ? assetsElsewhere(s) : new Set(), fileEntities: s.fileEntities, patch: s.patch, toPx: s.toPx.slice(), inv: matInvert(s.toPx), assets: s.assets || {}, fileAssets: s.fileAssets || {}, W: host.clientWidth, H: host.clientHeight, marks, markSig };
      draw();
      prune();
      if (showing) held();
    }
    return true;
  }
  // a part's components as they are, or as a gesture's draft has them; a copy's parts go where the draft puts it
  const comps = (id, draft) => {
    if (draft?.[id]) return draft[id];
    if (data.ents[id]) return data.ents[id].components;
    const C = data.members[id]?.components, top = C && topOf(id), now = C && draft?.[top]?.instance;
    return now ? replaceParts(C, data.ents[top].components.instance, draft[top].instance) : C;
  };
  const membersOf = id => Object.keys(data.members).filter(m => topOf(m) === id);
  // locked or hidden while editing (js/draw-marks.js): not picked, dragged or moved from the page
  const hidden = id => data.marks.hidden.has(id);
  const stuck = id => data.marks.locked.has(id) || data.marks.hidden.has(id);
  // the parts of a copy, placed where C has it: its own, or (one not on the page yet) like another of its scene's
  function partsOfCopy(id, C) {
    const like = data.ents[id] && membersOf(id).length ? id : Object.keys(data.ents).find(x => data.ents[x].components.instance?.scene === C.instance.scene && membersOf(x).length);
    if (!like) return [];
    return membersOf(like).map(m => [m, replaceParts(data.members[m].components, data.ents[like].components.instance, C.instance)]);
  }
  const pxPerMetre = () => Math.sqrt(Math.abs(data.toPx[0] * data.toPx[3] - data.toPx[1] * data.toPx[2])) || 1;
  const toWorld = px => apply(data.inv, px);
  const screen = p => apply(data.toPx, p);
  const partMat = C => matMul(data.toPx, localMat(C));
  const toLocal = (C, px) => apply(matInvert(partMat(C)), px);
  const localPx = e => { const r = root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  // a drawing as it is, or as a gesture's draft has it
  const assetOf = name => draftAssets?.[name] || data.assets[name];

  /* ----- brush lines and outlines: which solid contour is whose ----- */

  // the faces of a part's drawing that still have their middle line
  const linesOf = C => (C.drawing ? facesOfAsset(assetOf(C.drawing.asset)).filter(x => x.face.spine?.length > 1) : []);
  // is this solid contour (in the part's frame) the outline of this face: every point of it on the face's edge
  function owns(face, ring) {
    const edge = faceContours(face)[0];
    if (!edge || ring.length < 3 || Math.abs(areaOf(ring)) < 0.6 * Math.abs(areaOf(edge))) return false;
    return ring.every(p => edge.some((a, i) => onSegment(p, a, edge[(i + 1) % edge.length]).d <= 5e-4));
  }
  // which of these contours is a face's: the one made from it, else one that lies on its edge (-1: none)
  function contourFor(face, rings, free = () => true) {
    const own = colliderFromFace(face), exact = rings.findIndex((r, i) => free(i) && sameRing(r, own));
    return exact >= 0 ? exact : rings.findIndex((r, i) => free(i) && owns(face, r));
  }
  // the contours that belong to brush lines: their points are the line's, not the outline's
  function lineContours(C) {
    if (!C.polygon?.points) return new Set();
    if (paintedPart(C)) return new Set(contoursOf('polygon', C.polygon).map((_, i) => i)); // painted mass: none has corners
    const comp = C.polygon, rings = contoursOf('polygon', comp).map(([a, b]) => comp.points.slice(a, b).map(p => inFrame(comp, pt(p))));
    const out = new Set();
    for (const x of linesOf(C)) { const at = contourFor(x.face, rings, i => !out.has(i)); if (at >= 0) out.add(at); }
    return out;
  }
  // how wide a brush line is: twice how far its outline lies from its middle line
  function widthOf(face) {
    const s = face.spine, d = faceContours(face).flat().map(p => s.reduce((m, a, i) => (i ? Math.min(m, onSegment(p, s[i - 1], a).d) : m), Infinity)).sort((a, b) => a - b);
    return 2 * (d[d.length >> 1] || 0.005);
  }
  // the points of a brush line that show and can be dragged, as places in its middle line: those kept on it, or
  // the ones that matter to its shape (never crowded)
  function nodesOf(face, C) {
    const s = face.spine, kept = face.nodes;
    if (Array.isArray(kept) && kept.length > 1 && kept.every((v, i) => Number.isInteger(v) && v >= 0 && v < s.length && (!i || v > kept[i - 1]))) return kept;
    const k = scaleIn(partMat(C)) / ((api.view?.() || [1])[0] || 1);
    const out = [];
    for (const p of simplify(s, 2.5 / k)) {
      const i = s.indexOf(p);
      if (!out.length || dist(s[out[out.length - 1]], p) >= 16 / k) out.push(i);
    }
    const end = s.length - 1;
    if (out[out.length - 1] !== end) { if (out.length > 1 && dist(s[out[out.length - 1]], s[end]) < 16 / k) out.pop(); out.push(end); }
    return out;
  }
  // a part's colliders (or, with none, its drawing) as rings on screen
  function ringsPx(C, drawingFirst = true) {
    const m = partMat(C);
    let rings = [];
    if (C.drawing && (drawingFirst || !collidersOf(C).length)) rings = drawingRings(assetOf(C.drawing.asset)).map(pts => ({ pts, closed: true }));
    if (!rings.length) rings = [...collidersOf(C), ...(C.line ? ['line'] : [])].flatMap(n => colliderRings(n, C[n]));
    return rings.map(r => ({ pts: r.pts.map(p => apply(m, p)), closed: r.closed }));
  }

  /* ----- joints: where they are ----- */

  // the body parts and the world part a pin really uses (at most two, one of them the world)
  function pinParts(C) {
    const out = [];
    for (const [i, p] of (C.pinJoint?.parts || []).entries()) {
      if (out.length >= 2) break;
      if (p.body ? out.some(q => q.p.body === p.body) : out.some(q => !q.p.body)) continue;
      out.push({ p, i });
    }
    return out;
  }
  // the scene point a pin part stands on
  function partPoint(part, draft) {
    if (!part.body) return pt(part.at);
    const B = comps(part.body, draft);
    if (!B) return null;
    if (part.along !== undefined && B.rope) return pointAlong(ropeRun(B), num(part.along));
    return add(pt(B.transform?.pos), rot(mul(pt(part.at), scaleOf(B)), num(B.transform?.rotation)));
  }
  function pinPoint(C, draft) {
    const parts = pinParts(C);
    const first = parts.find(q => q.p.body && comps(q.p.body, draft)) || parts.find(q => !q.p.body);
    return first ? partPoint(first.p, draft) : null;
  }
  // where a link's end, an angle's corner and the like are
  function endPoint(id, at, draft) {
    const B = id && comps(id, draft);
    if (!B) return null;
    if (B.pinJoint) return pinPoint(B, draft);
    const o = pt(B.transform?.pos);
    return at && collidersOf(B).length ? add(o, rot(mul(pt(at), scaleOf(B)), num(B.transform?.rotation))) : o;
  }

  // where a force acts: on its body, measured from where the mass is and scaled with it; else a place on the page
  function forceTail(fs, draft) {
    const B = fs.target && comps(fs.target, draft);
    return B ? add(pt(B.transform?.pos), rot(add(massCentre(B), mul(pt(fs.at), scaleOf(B))), num(B.transform?.rotation))) : pt(fs.at);
  }

  /* ----- drawing ----- */

  // a copy of a scene: the outlines of all it shows, taken together
  function describeCopy(id, C, draft) {
    const infos = partsOfCopy(id, C).filter(([m, P]) => !P.instance && !hidden(m)).map(([m, P]) => describeParts(m, P, draft)).filter(Boolean);
    if (!infos.length) return null;
    const b = boundsOf(infos.flatMap(i => (i.bounds ? [{ x: i.bounds.x0, y: i.bounds.y0 }, { x: i.bounds.x1, y: i.bounds.y1 }] : [])));
    return { d: infos.map(i => i.d).join(''), solid: true, mark: infos.every(i => i.mark), size: b ? Math.max(2, (b.x1 - b.x0) * (b.y1 - b.y0)) : 2, bounds: b || undefined };
  }
  // what one part looks like in the overlay: { d, solid, mark, cls, size } (null: it has no place)
  function describe(id, draft) {
    const C = comps(id, draft);
    return C ? describeParts(id, C, draft) : null;
  }
  function describeParts(id, C, draft) {
    if (C.pinJoint) {
      const w = pinPoint(C, draft);
      if (!w) return null;
      const c = screen(w);
      let d = ringD(c, 4);
      if (C.motor) {
        const way = (num(C.motor.speed) < 0 ? -1 : 1) * motorSign(C), end = { x: c.x + 8 * way, y: c.y };
        d += ringD(c, 8) + headD({ x: c.x + 2.5 * way, y: c.y - 8 }, way > 0 ? 0 : Math.PI);
      }
      if (C.bend) {
        const ends = pinParts(C).filter(q => q.p.body).map(q => endPoint(q.p.body, null, draft)).filter(Boolean).map(screen);
        d += ends.length === 2 ? arcD(c, ends[0], ends[1], 11) : arcD(c, { x: c.x + 1, y: c.y }, { x: c.x, y: c.y - 1 }, 11);
      }
      return { d, solid: true, mark: true, size: 1 };
    }
    if (C.link) {
      const a = endPoint(C.link.a, C.link.aAt, draft), b = endPoint(C.link.b, C.link.bAt, draft);
      return a && b ? { d: pathOf([screen(a), screen(b)]), solid: false, mark: true, size: 1 } : null;
    }
    if (C.angle) {
      const [p, a, b] = ['p', 'a', 'b'].map(k => endPoint(C.angle[k], null, draft));
      return p && a && b ? { d: arcD(screen(p), screen(a), screen(b), 14), solid: false, mark: true, size: 1 } : null;
    }
    if (C.pointOnLine) {
      const [p, a, b] = ['p', 'a', 'b'].map(k => endPoint(C.pointOnLine[k], null, draft));
      return p && a && b ? { d: pathOf([screen(a), screen(b)]) + diamondD(screen(p), 5), solid: false, mark: true, cls: 'dx-guide', size: 1 } : null;
    }
    if (C.viewport?.rect) return describeFrame(C);
    if (C.forceSource && !isShaped(C)) {
      const { a, tip, angle } = forceArrow(C.forceSource, draft);
      return { d: pathOf([a, tip]) + headD(tip, angle, 8), solid: false, mark: true, size: 1 };
    }
    if (C.instance && !C.transform) return describeCopy(id, C, draft) || { d: crossD(screen(pt(C.instance.at)), 6), solid: true, mark: true, size: 1 };
    if (C.rope) {
      const run = ropeRun(C).map(screen);
      if (run.length < 2) return null;
      // with no saved segments the canvas does not draw it, so it is always shown here
      return { d: pathOf(run), solid: false, mark: !(C.rope.pose?.length && C.ropeLine), size: 1, rings: [run] };
    }
    if (collidersOf(C).length || C.line || C.drawing) {
      const rings = ringsPx(C);
      const all = rings.flatMap(r => r.pts), b = boundsOf(all);
      if (!b) return null;
      const seen = C.graphic && C.graphic.visible !== false && (C.drawing || C.filled);
      let line;
      if (linesOf(C).length) {
        const m = partMat(C), at = p => apply(m, p);
        line = facesOfAsset(assetOf(C.drawing.asset)).map(x => (x.face.spine?.length > 1 ? pathOf(x.face.spine.map(at)) : faceContours(x.face).map(r => pathOf(r.map(at), true)).join(''))).join('');
      }
      return {
        line,
        d: rings.map(r => pathOf(r.pts, r.closed)).join(''), solid: rings.some(r => r.closed), mark: !seen || Boolean(C.sensor),
        cls: C.sensor ? 'dx-sensor' : '', size: (b.x1 - b.x0) * (b.y1 - b.y0), bounds: b
      };
    }
    if (C.transform) return { d: crossD(screen(pt(C.transform.pos)), 5) + ringD(screen(pt(C.transform.pos)), 7), solid: true, mark: true, cls: 'dx-point', size: 1 };
    return null;
  }
  const frameSize = C => ({ x: Math.max(num(C.viewport.rect.size?.x, 1), 0.01), y: Math.max(num(C.viewport.rect.size?.y, 1), 0.01) });
  // a rectangle round the frame's middle, on screen: bottom left, bottom right, top right, top left
  const frameBox = (C, w, h) => {
    const c = pt(C.viewport.rect.center);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => screen({ x: c.x + x * w / 2, y: c.y + y * h / 2 }));
  };
  // the page as it shows: a layer taller than the window ends at the window's foot
  const shownH = () => Math.max(1, Math.min(data.H, window.innerHeight));
  // where the view really puts the four walls: { side: [point, point] } on screen
  function wallLines(C) {
    if (!C.boundary || !data.own) return {};
    const { x: w, y: h } = frameSize(C), aspect = data.W / shownH(), v = C.viewport;
    const mode = ['fit', 'fill', 'width', 'height'].includes(v.mode) ? v.mode : 'fit';
    const bx = aspect / w, by = 1 / h;
    const k = mode === 'width' ? bx : mode === 'height' ? by : mode === 'fill' ? Math.max(bx, by) : Math.min(bx, by);
    // kept a pixel and a half inside the layer, so a wall at the screen's edge can be seen
    const [bl, br, tr, tl] = frameBox(C, aspect / k, 1 / k).map(p => (api.zoomed?.() ? p : { x: Math.max(1.5, Math.min(data.W - 1.5, p.x)), y: Math.max(1.5, Math.min(data.H - 1.5, p.y)) }));
    return { bottom: [bl, br], right: [br, tr], top: [tr, tl], left: [tl, bl] };
  }
  const wallOn = (C, side) => (C.boundary?.[side] ?? true) === true;
  // the camera's frame (dashed), and the walls it switches on
  function describeFrame(C) {
    const { x: w, y: h } = frameSize(C);
    const walls = Object.entries(wallLines(C)).filter(([side]) => wallOn(C, side)).map(([, ends]) => pathOf(ends)).join('');
    return { d: pathOf(frameBox(C, w, h), true), walls, solid: false, mark: true, cls: 'dx-frame', size: 1e12 };
  }

  function el(name, cls) { const n = document.createElementNS(SVG, name); n.setAttribute('class', cls); return n; }
  function makeNode(id, info) {
    const g = el('g', 'dx-part'), hit = el('path', 'dx-hit'), line = el('path', 'dx-line');
    g.dataset.id = id;
    g.append(hit, line);
    const node = { g, hit, line, walls: null };
    paintNode(node, info);
    return node;
  }
  function paintNode(node, info) {
    node.g.setAttribute('class', `dx-part ${info.solid ? 'dx-solid' : 'dx-open'}${info.mark || data.nested ? ' dx-mark' : ''}${info.cls ? ' ' + info.cls : ''}${selected.includes(node.g.dataset.id) ? ' dx-sel' : ''}${data.marks.locked.has(node.g.dataset.id) ? ' dx-locked' : ''}${mates.has(node.g.dataset.id) ? ' dx-mate' : ''}`);
    node.hit.setAttribute('d', info.d + (info.walls || ''));
    node.line.setAttribute('d', info.line ?? info.d);
    if (info.walls !== undefined) {
      if (!node.walls) { node.walls = el('path', 'dx-wall'); node.g.appendChild(node.walls); }
      node.walls.setAttribute('d', info.walls);
    }
  }
  function draw() {
    nodes = new Map();
    const shapes = [], marks = [];
    for (const id of Object.keys(data.ents)) {
      const info = !hidden(id) && describe(id);
      if (!info) continue;
      const node = makeNode(id, info);
      nodes.set(id, node);
      // the frame lies under everything; shapes go large to small, so the smallest under the pointer wins
      if (info.cls === 'dx-frame') shapes.push([node, info.size]);
      else (info.mark && (info.size <= 1) ? marks : shapes).push([node, info.size]);
    }
    shapes.sort((a, b) => b[1] - a[1]);
    shapeLayer.replaceChildren(...shapes.map(s => s[0].g));
    markLayer.replaceChildren(...marks.map(s => s[0].g));
    drawHandles();
  }
  // moves the existing nodes to show parts as they would be (a gesture's preview)
  // all: every part, because the page itself is drawn at another size
  function preview(draft, all = false) {
    draftAssets = draft?.assets || null;
    if (draftAssets) api.drag?.({ faces: new Map(Object.entries(draft).map(([id, C]) => [liveId(id), draftAssets[C?.drawing?.asset]]).filter(x => x[1])) });
    tellPanel(draft);
    for (const [id, node] of nodes) {
      const C = data.ents[id].components;
      if (!all && !draft?.[id] && !(C.pinJoint || C.link || C.angle || C.pointOnLine || C.forceSource)) continue;
      const info = describe(id, draft);
      if (info) paintNode(node, info);
    }
    drawHandles(draft);
    wear(draft);
  }
  // the panel's numbers move with the drag: the chosen part as the preview has it (once a frame; null: as it is)
  let told = null, telling = 0;
  function tellPanel(draft) {
    if (!api.draft) return;
    const id = selected.length === 1 ? selected[0] : null;
    told = id && draft?.[id] && !draft[LOOSE] ? { id, C: draft[id] } : { id, C: null };
    telling ||= requestAnimationFrame(() => { telling = 0; if (!dead && told?.id) api.draft(told.id, told.C); });
  }
  // a part of the scene being edited, as the running page names it
  const liveId = id => data.prefix + data.chain.map(c => `${c.inst}/`).join('') + id;
  // the parts `ids` draw: themselves, and for a copy of a scene all it holds
  const drawnIds = ids => new Set(ids.flatMap(id => (data.ents[id]?.components.instance ? membersOf(id) : [id])).map(liveId));
  // what a drag put on the page is taken off again, and the handles come back
  function endShow() {
    draftAssets = null;
    handleLayer.style.display = '';
    api.drag?.(null);
  }
  function restore(ids) {
    for (const id of ids) { const node = nodes.get(id), info = node && describe(id); if (info) paintNode(node, info); }
    preview({});
  }
  function markSelection() {
    // another part that the same press works (the next joint of the same kick) leaves it shown
    if (showing && !(selected.length === 1 && (selected[0] === showing || sameWorked(selected[0], showing)))) { showing = null; held(); }
    const one = selected.length === 1 && data.ents[selected[0]] ? selected[0] : null;
    mates = new Set(one ? matesOf(one) : []);
    for (const [id, node] of nodes) { node.g.classList.toggle('dx-sel', selected.includes(id)); node.g.classList.toggle('dx-mate', mates.has(id)); }
    drawHandles();
  }

  /* ----- handles ----- */

  // one handle on each end of a joint, where describe() draws it
  function endHandles(name, J, draft) {
    return ENDS[name].flatMap(k => {
      const w = endPoint(J[k], J[`${k}At`], draft);
      return w ? [{ key: `${name}-end-${k}`, name, kind: 'end', look: 'corner', index: k, p: screen(w) }] : [];
    });
  }
  /* a pin: which way it points out of each part it holds, which parts those are, and the range of its bend */

  const unit = v => { const l = Math.hypot(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; };
  // a direction of the scene (degrees) from a point of it, r px long, on screen
  const spoke = (w, deg, r) => { const c = screen(w); return add(c, mul(unit(sub(screen(add(w, rot({ x: 1, y: 0 }, deg))), c)), r)); };
  // how far what a pin's side hangs on is turned: the page is not, a rope is as its run is there
  function turnOf(part, draft) {
    const B = part.body && comps(part.body, draft);
    if (!B) return 0;
    if (part.along === undefined || !B.rope) return num(B.transform?.rotation);
    const run = ropeRun(B), v = sub(pointAlong(run, num(part.along) + 0.005), pointAlong(run, num(part.along) - 0.005));
    return Math.atan2(v.y, v.x) * RAD;
  }
  const pointsTo = (part, draft) => turnOf(part, draft) + num(part.angle);
  // The range as the engine reads it (js/body-physics.js addBend): how far the second body is turned against the
  // first; held by one body to the page, how far the page is against that body, so the body's own side is what moves.
  // Gives { limit, dir(value): where the moving side then points, sign } or null when nothing is held.
  function bendOf(C, draft) {
    const sides = pinParts(C), bodies = sides.filter(q => q.p.body);
    if (!C.bend || sides.length < 2 || !bodies.length) return null;
    const sign = bodies.length > 1 ? 1 : -1;
    const from = pointsTo((sign > 0 ? bodies[0] : sides.find(q => !q.p.body)).p, draft);
    return { limit: C.bend.limit !== false, sign, dir: v => from + sign * v };
  }
  // the arc of a range about a spot, and its two arms. lo, hi: the values at the ends; dir(value): where that points.
  // The two end dots keep apart where they meet, before a narrow range and behind a nearly whole one: the lines stay true
  function rangeArc(w, dir, lo, hi) {
    const c = screen(w), at = (deg, r) => spoke(w, deg, r), span = Math.min(360, Math.max(0, hi - lo)), n = Math.ceil(span / 5) + 1;
    const px = v => v * DEG * ARC, wide = px(span), rest = px(360 - span);
    const run = Array.from({ length: n + 1 }, (_, k) => at(dir(lo + span * k / n), ARC));
    const d = pathOf(run) + [lo, hi].map(v => pathOf([at(dir(v), 6), at(dir(v), ARC + 5)])).join('');
    const pad = (wide < APART ? (APART - wide) / 2 : rest < APART ? (rest - APART) / 2 : 0) / ARC * RAD;
    const dash = pad > 0 ? pathOf(Array.from({ length: 7 }, (_, k) => at(dir(lo - pad + (span + 2 * pad) * k / 6), ARC))) : '';
    return { d, dash, run, pad, wide, min: at(dir(lo - pad), ARC), max: at(dir(hi + pad), ARC) };
  }
  // which way a motor's speed turns what it moves: held to the page by its first part, that part goes the other way
  // (js/body-physics.js addTurners: every other side is turned against the first)
  const motorSign = C => { const s = pinParts(C); return s.length > 1 && s[0].p.body && !s[1].p.body ? -1 : 1; };
  // a motor: an arc arrow round its pin, as long as it is fast, turning the way the part will
  function spinHandle(id, C, w, list) {
    const speed = num(C.motor.speed, 360), sign = motorSign(C), sweep = Math.min(330, Math.abs(speed) / SPIN_PER), way = (speed < 0 ? -1 : 1) * sign;
    const at = v => spoke(w, 90 + way * v, SPIN_R), tip = at(sweep), back = at(sweep - 8);
    const steps = Math.max(1, Math.ceil(sweep / 10));
    const d = sweep > 1 ? pathOf(Array.from({ length: steps + 1 }, (_, k) => at(sweep * k / steps))) + headD(tip, Math.atan2(tip.y - back.y, tip.x - back.x), 7) : '';
    list.push({ key: 'motor-speed', p: tip, step: fieldName('motor', 'speed'), help: 'How fast the motor turns, and which way: drag round the pin, back past the start to turn it the other way. Shift: steps of 90 degrees a second.',
      drag: press => {
        const o = screen(w), angle = q => Math.atan2(o.y - q.y, q.x - o.x) * RAD;
        let last = angle(press), by = 0;
        return (q, ev) => { const now = angle(q); by += wrap(now - last); last = now; return change(id, 'motor', m => { m.speed = Math.round(stepped(speed + sign * by * SPIN_PER, 90, ev)) || 0; }); };
      } });
    return d;
  }

  // the middle of what a pin's side holds, on screen
  const sideMiddle = (q, draft) => { const B = q?.p.body && comps(q.p.body, draft); if (!B) return null; const b = boundsOf(B.rope ? ropeRun(B).map(screen) : ringsPx(B).flatMap(r => r.pts)); return b ? { x: b.cx, y: b.cy } : screen(pt(B.transform?.pos)); };
  // the range is shown where the held part itself goes: a line from the pin through its middle, as it is laid now
  function leaned(C, draft) {
    const bend = bendOf(C, draft), w = bend && pinPoint(C, draft);
    if (!w) return null;
    const swings = pinParts(C).filter(q => q.p.body)[bend.sign > 0 ? 1 : 0], m = sideMiddle(swings, draft), v = m && dist(m, screen(w)) > 4 ? sub(toWorld(m), w) : null, dir = bend.dir;
    if (v) { const lean = Math.atan2(v.y, v.x) * RAD - pointsTo(swings.p, draft); bend.dir = value => dir(value) + lean; }
    return bend;
  }
  function pinHandles(C, draft) {
    const w = pinPoint(C, draft);
    if (!w) return { list: [] };
    const c = screen(w), list = [], sides = pinParts(C), at = (deg, r) => spoke(w, deg, r);
    let d = '', dash = '';
    const free = p => list.every(h => !h.p || dist(h.p, p) >= 20);
    const middle = q => sideMiddle(q, draft);
    if (C.motor) d += spinHandle(selected[0], C, w, list);
    const bend = leaned(C, draft);
    if (bend && !bend.limit) dash += ringD(c, ARC);
    if (bend?.limit) {
      const off = num(C.bend.offset), lo = num(C.bend.min) + off, hi = num(C.bend.max, 180) + off, arc = rangeArc(w, bend.dir, lo, hi);
      const { run, pad, wide } = arc;
      d += arc.d; dash += arc.dash;
      if (wide > 2 * APART) list.push({ key: 'bend-arc', name: 'bend', kind: 'bend', look: 'arc', index: 'offset', line: run, p: null, help: 'Drag to turn the whole range, as wide as it is.' });
      list.push(
        { key: 'bend-offset', name: 'bend', kind: 'bend', index: 'offset', p: at(bend.dir((lo + hi) / 2), wide > 2 * APART ? ARC : ARC - 18), help: 'Drag to turn the whole range, as wide as it is.' },
        { key: 'bend-min', name: 'bend', kind: 'bend', index: 'min', p: at(bend.dir(lo - pad), ARC), help: 'How far it may bend one way: drag it to give more or less. Shift: steps of 15°.' },
        { key: 'bend-max', name: 'bend', kind: 'bend', index: 'max', p: at(bend.dir(hi + pad), ARC), help: 'How far it may bend the other way: drag it to give more or less. Shift: steps of 15°.' });
    }
    // where the pin points out of each part
    const dirs = sides.map(q => pointsTo(q.p, draft)), close = dirs.length > 1 && Math.abs(wrap(dirs[0] - dirs[1])) < 15;
    sides.forEach(({ i }, k) => {
      const p = at(dirs[k], close && !k ? RAY_FAR : RAY);
      d += pathOf([at(dirs[k], 6), p]);
      list.push({ key: `pin-angle-${i}`, kind: 'ray', index: i, p, help: 'Which way the pin points out of this part: the bend is measured from it. Drag to turn it. Shift: steps of 15°.' });
    });
    // the parts it holds: a line to each, the page itself under the pin
    const spots = [0, 1].map(k => middle(sides[k]));
    [0, 1].forEach(k => {
      const q = sides[k], held = spots[k], other = spots[1 - k];
      const way = held && dist(held, c) > 4 ? unit(sub(held, c)) : other && dist(other, c) > 4 ? mul(unit(sub(other, c)), -1) : { x: k ? 0.6 : -0.6, y: 0.8 };
      let r = held ? Math.min(150, Math.max(26, dist(held, c))) : 52, p = add(c, mul(way, r));
      for (let n = 0; n < 8 && !free(p); n++) p = add(c, mul(way, r += 8));
      dash += pathOf([add(c, mul(way, 6)), p]);
      if (!held) dash += pathOf([{ x: p.x - 9, y: p.y + 8 }, { x: p.x + 9, y: p.y + 8 }]); // the ground: the page holds it
      list.push({ key: `pin-part-${k}`, kind: 'side', look: 'wire', index: k, p, centre: c,
        help: held ? 'A part this pin holds. Drag it onto another part to hold that one, or onto the empty page to hold it to the page.' : 'This side is held to the page. Drag it onto a part to hold that one.' });
    });
    return { list, d, dash };
  }
  // a range handle, or a ray, turned about the pin: `by` degrees on from where it was taken
  function bent(id, h, by, step) {
    const C = structuredClone(data.ents[id].components), snap = v => rd(step ? Math.round(v / 15) * 15 : v);
    if (h.kind === 'ray') { const part = C.pinJoint.parts[h.index]; part.angle = rd(wrap(snap(num(part.angle) + by))); return { [id]: C }; }
    const b = C.bend, v = snap(num(b[h.index], h.index === 'max' ? 180 : 0) + bendOf(C).sign * by);
    b[h.index] = Math.max(h.index === 'max' ? num(b.min) : -180, Math.min(h.index === 'min' ? num(b.max, 180) : 180, v));
    return { [id]: C };
  }
  function turnAbout(e, id, h) {
    const o = pinPoint(data.ents[id].components), angle = q => { const v = sub(toWorld(q), o); return Math.atan2(v.y, v.x) * RAD; };
    let last = angle(localPx(e)), by = 0; // (gathered, so a drag can go past half a turn)
    drag(e, [id], (q, ev) => { const now = angle(q); by += wrap(now - last); last = now; return bent(id, h, by, ev.shiftKey); },
      h.kind === 'ray' ? fieldName('pinJoint', 'parts[].angle') : fieldName('bend', h.index));
  }
  // the pin with one side holding another part (hit: { id, along? }), or the page (null); null for no change.
  // It stays where it is and points the same way, so the bend is as it was
  function heldBy(id, k, hit) {
    const C = structuredClone(data.ents[id].components), sides = pinParts(C), side = sides[k], other = sides[1 - k];
    if (hit ? hit.id === other?.p.body || hit.id === side?.p.body : !other?.p.body || (side && !side.p.body)) return null;
    const w = pinPoint(C), dir = side ? pointsTo(side.p) : other ? pointsTo(other.p) : 0, first = () => pinParts(C).findIndex(q => q.p.body), was = first();
    const B = hit && comps(hit.id), part = hit
      ? { body: hit.id, at: rpt(mul(rot(sub(w, pt(B.transform.pos)), -num(B.transform.rotation)), 1 / (scaleOf(B) || 1))), ...(hit.along === undefined ? {} : { along: round(alongLine(w, ropeRun(B)).along, 1e-4) }) }
      : { at: rpt(w) };
    part.angle = rd(wrap(dir - turnOf(part)));
    if (side) C.pinJoint.parts[side.i] = part; else C.pinJoint.parts.push(part);
    // the range is measured from the first body: when that is now the other side, the same range reads the other way
    if (C.bend && side && first() !== was) {
      const { min, max, offset } = C.bend;
      Object.assign(C.bend, { min: rd(-num(max, 180)) || 0, max: rd(-num(min)) || 0, offset: -num(offset) || 0 });
      for (const d of drivesOf(C)) if (d.component === 'bend' && ['offset', 'min', 'max'].includes(d.prop)) {
        Object.assign(d, { off: -num(d.off) || 0, on: -num(d.on) || 0 });
        if (d.prop !== 'offset') d.prop = d.prop === 'min' ? 'max' : 'min';
      }
    }
    return { [id]: C };
  }

  /* values set by dragging: ranges, motors, forces, points and the details of shapes */

  // px for a metre of the scene
  const ppm = () => Math.hypot(data.toPx[0], data.toPx[1]) || 1;
  const along = (a, b) => a.x * b.x + a.y * b.y;
  const square = u => ({ x: -u.y, y: u.x });
  const stepped = (v, step, ev) => (ev?.shiftKey ? Math.round(v / step) * step : v);
  // the chosen part with one of its components changed: { id: components }
  const change = (id, name, fn) => { const C = structuredClone(data.ents[id].components); fn(C[name], C); return { [id]: C }; };
  const isShaped = C => Boolean(collidersOf(C).length || C.drawing || C.line || C.rope);
  // how far a length runs from a spot before it leaves the page
  const reach = (a, u, len) => {
    const side = (p, v, hi) => (v > 1e-6 ? (hi - 8 - p) / v : v < -1e-6 ? (8 - p) / v : Infinity);
    return Math.max(Math.min(len, APART), Math.min(len, side(a.x, u.x, data.W), side(a.y, u.y, shownH())));
  };
  // how near the middle of a part a dot may stand: past a finger's reach (TOUCH_REACH), so the part is still moved by it
  const CLEAR = 24;
  // a dot for a spot: on it when it can be taken there, else beside it with a line to it, so that neither the middle
  // of the part (by which it is moved) nor another dot is covered
  function beside(h, p, mid, list) {
    const free = q => (!mid || dist(q, mid) >= CLEAR - 2) && list.every(x => !x.p || dist(x.p, q) >= 14);
    let q = p;
    for (const r of [CLEAR + 2, 36, 50]) {
      if (free(q)) break;
      q = [135, 45, -135, -45, 180, 90, -90, 0].map(a => add(p, rot({ x: r, y: 0 }, a))).find(free) || q;
    }
    q = inPage(q, 6);
    list.push({ ...h, p: q });
    return dist(q, p) > 3 ? pathOf([p, q]) + ringD(p, 2) : '';
  }

  // a link's shortest and longest length, or the two stops of a point on a line: marks along the line from its first end
  function rangeHandles(id, name, C, draft) {
    const J = C[name], isLink = name === 'link', A = endPoint(J.a, J.aAt, draft), B = endPoint(J.b, J.bAt, draft), list = [];
    let d = '', dash = '';
    if (!A || !B) return { list, d, dash };
    const a = screen(A), b = screen(B), L = dist(a, b), u = L > 1 ? mul(sub(b, a), 1 / L) : { x: 1, y: 0 }, n = square(u);
    const unitPx = isLink ? ppm() : Math.max(1, L);
    STOPS[name].forEach(([use, prop], k) => {
      const on = J[use] === true, stored = num(J[prop], isLink ? 0 : k);
      const shown = on ? stored : isLink ? (k ? L / unitPx : 0) : k;
      const foot = add(a, mul(u, shown * unitPx)), p = inPage(add(foot, mul(n, k ? -15 : 15)), 6);
      d += pathOf([add(foot, mul(n, k ? 5 : -5)), p]);
      dash += pathOf([a, foot]);
      list.push({ key: `${name}-${prop}`, p, off: !on, step: fieldName(name, prop),
        help: isLink ? (k ? (on ? 'The longest the link can get: drag it along the link. Shift: steps of 5 cm.' : 'No longest length: drag this along the link to set one.')
          : (on ? 'The shortest the link can get: drag it along the link. Shift: steps of 5 cm.' : 'No shortest length: drag this along the link to set one.'))
          : (on ? 'It slides no farther than this: drag the stop along the line. Shift: steps of a tenth.' : 'No stop this way: drag this along the line to set one.'),
        drag: press => (q, ev) => change(id, name, J => {
          let v = shown + along(sub(q, press), u) / unitPx;
          v = stepped(v, isLink ? 0.05 : 0.1, ev);
          const other = STOPS[name][1 - k];
          if (J[other[0]] === true) v = k ? Math.max(v, num(J[other[1]])) : Math.min(v, num(J[other[1]], isLink ? 0 : 1));
          J[prop] = isLink ? Math.max(0, rm(v)) : round(v, 1e-3);
          J[use] = true;
        }) });
    });
    // a link that pushes itself longer or shorter: an arrow beside it, as long as it goes in a second
    if (isLink && C.linkDrive) {
      const speed = num(C.linkDrive.speed, 0.2), from = add(mul(add(a, b), 0.5), mul(n, 34));
      const len = speed * ppm(), tip = add(from, mul(u, Math.abs(len) < 1 ? 0 : Math.sign(len) * reach(from, mul(u, Math.sign(len)), Math.max(14, Math.abs(len)))));
      d += pathOf([from, tip]) + (Math.abs(len) < 1 ? ringD(from, 2) : headD(tip, Math.atan2(u.y * len, u.x * len), 7));
      list.push({ key: 'linkDrive-speed', p: inPage(tip, 6), step: fieldName('linkDrive', 'speed'), help: 'How fast the link pushes its ends apart: drag the arrow along the link; pointing back, it pulls them together. Shift: steps of 0.1.',
        drag: press => (q, ev) => change(id, 'linkDrive', m => { m.speed = round(stepped(speed + along(sub(q, press), u) / ppm(), 0.1, ev), 1e-3) || 0; }) });
    }
    return { list, d, dash };
  }

  // the range of the angle at p, from the arm towards a to the arm towards b, as the solver reads it
  function angleHandles(id, C, draft) {
    const J = C.angle, [P, A] = ['p', 'a'].map(k => endPoint(J[k], null, draft)), list = [];
    if (!P || !A) return { list, d: '', dash: '' };
    if (J.limit !== true) return { list, d: '', dash: ringD(screen(P), ARC) };
    const base = Math.atan2(A.y - P.y, A.x - P.x) * RAD, dir = v => base + v;
    const lo = num(J.min), span = num(J.min) === num(J.max) ? 0 : ((num(J.max) - lo) % 360 + 360) % 360 || 360;
    const arc = rangeArc(P, dir, lo, lo + span);
    for (const [prop, p] of [['min', arc.min], ['max', arc.max]]) list.push({ key: `angle-${prop}`, p, step: fieldName('angle', prop),
      help: prop === 'min' ? 'Where the angle starts: drag it round to allow more or less. Shift: steps of 15°.' : 'Where the angle ends: drag it round to allow more or less. Shift: steps of 15°.',
      drag: press => {
        const o = screen(P), angle = q => Math.atan2(o.y - q.y, q.x - o.x) * RAD, was = num(J[prop]);
        let last = angle(press), by = 0;
        return (q, ev) => {
          const now = angle(q); by += wrap(now - last); last = now;
          return change(id, 'angle', J => {
            let v = stepped(was + by, 15, ev);
            // the two ends never pass each other (a range that goes over ±180 is kept as it is written)
            if (num(C.angle.min) <= num(C.angle.max)) v = prop === 'min' ? Math.max(-360, Math.min(num(C.angle.max), Math.max(v, num(C.angle.max) - 360))) : Math.min(360, Math.max(num(C.angle.min), Math.min(v, num(C.angle.min) + 360)));
            else v = wrap(v);
            J[prop] = rd(v) || 0;
          });
        };
      } });
    return { list, d: arc.d, dash: arc.dash };
  }

  /* a force: where it pushes, and its arrow. It does something only on a part that moves and takes forces */

  const pushable = C => Boolean(C?.transform && C.dynamicBody && !C.rope);
  // the part under a spot that a force can push (null: none; false: only parts that cannot move)
  function pushedAt(px) {
    const under = bodiesAt(px).filter(b => data.ents[b.id]);
    return under.find(b => pushable(data.ents[b.id].components))?.id ?? (under.length ? false : null);
  }
  // the engine adds a force only to a part that has somewhere to add it up (js/body-systems.js addForce)
  function takesForces(changes, id) {
    const C = id && (changes[id] || data.ents[id]?.components);
    if (!C || C.force || !pushable(C)) return changes;
    if (!changes[id]) changes[id] = structuredClone(C);
    changes[id].force = drawComponentDefault('force');
    return changes;
  }
  const worldForce = (fs, B) => { const f = pt(fs.force, { x: 0, y: 9.81 }); return B && fs.space === 'local' ? rot(f, num(B.transform?.rotation)) : f; };
  // an arrow from a spot of the scene for a force of the scene, on screen
  function arrowAt(w, f) {
    const a = screen(w), v = sub(screen(add(w, f)), a), u = unit(v), len = Math.hypot(f.x, f.y) * FORCE_PX;
    return { a, u, tip: add(a, mul(u, reach(a, u, Math.max(APART, len)))), angle: Math.atan2(u.y, u.x) };
  }
  const forceArrow = (fs, draft) => arrowAt(forceTail(fs, draft), worldForce(fs, fs.target && comps(fs.target, draft)));
  // a force's newtons as its arrow's head is dragged: was, in the scene's frame
  function pulledForce(was, press, q, ev) {
    let f = add(was, mul(sub(toWorld(q), toWorld(press)), ppm() / FORCE_PX));
    if (ev?.shiftKey) f = rot({ x: Math.round(Math.hypot(f.x, f.y)), y: 0 }, Math.round(Math.atan2(f.y, f.x) * RAD / 15) * 15);
    return { x: round(f.x, 0.01) || 0, y: round(f.y, 0.01) || 0 };
  }
  // the force with its tail at a spot of the screen, on the part it was on or on another: { id: components }
  function forceMoved(id, q, onto) {
    const C = structuredClone(data.ents[id].components), fs = C.forceSource, was = fs.target && comps(fs.target);
    const push = worldForce(fs, was);
    if (onto) fs.target = onto;
    const B = fs.target && comps(fs.target), w = toWorld(q);
    if (!B) { fs.at = rpt(w); return { [id]: C }; }
    fs.at = rpt(mul(sub(rot(sub(w, pt(B.transform?.pos)), -num(B.transform?.rotation)), massCentre(B)), 1 / (scaleOf(B) || 1)));
    if (fs.space === 'local' && fs.force) fs.force = rpt(rot(push, -num(B.transform?.rotation)));
    return takesForces({ [id]: C }, fs.target);
  }
  function forceHandles(id, C, draft, out, mid) {
    const fs = C.forceSource, B = fs.target && comps(fs.target, draft), arrow = forceArrow(fs, draft);
    out.d += pathOf([arrow.a, arrow.tip]) + headD(arrow.tip, arrow.angle, 8);
    out.dash += beside({ key: 'force-at', step: fieldName('forceSource', 'at'),
      help: B ? 'Where the force pushes: drag it to another spot, or onto another part to push that one instead.' : 'This force pushes nothing yet. Drag its tail onto the part it should push.',
      drag: press => {
        const grab = sub(screen(forceTail(C.forceSource)), press);
        const to = q => add(q, grab);
        let named = fieldName('forceSource', 'at');
        return Object.assign(q => forceMoved(id, to(q), pushedAt(to(q)) || null), { step: () => named, settle: q => {
          const onto = pushedAt(to(q));
          if (onto && onto !== C.forceSource.target) named = fieldName('forceSource', 'target');
          if (onto === false && !C.forceSource.target) api.note?.('That part cannot move, so nothing would push it.');
          return forceMoved(id, to(q), onto || null);
        } });
      } }, arrow.a, mid, out.list);
    out.list.push({ key: 'force-head', p: arrow.tip, step: fieldName('forceSource', 'force'), help: 'Which way and how hard it pushes: drag the head of the arrow. Longer is harder. Shift: whole newtons, in steps of 15°.',
      drag: press => (q, ev) => {
        const f = pulledForce(worldForce(fs, B), press, q, ev);
        const changes = change(id, 'forceSource', s => { s.force = B && s.space === 'local' ? rpt(rot(f, -num(B.transform?.rotation))) : f; });
        return takesForces(changes, fs.target);
      } });
  }
  // the push while pressed: from the middle of the mass of what it pushes, in the scene's own directions
  function pressHandles(id, C, draft, out, mid) {
    const fo = C.forceOnPress, target = fo.target || id, B = comps(target, draft);
    if (!B?.transform) return;
    const w = add(pt(B.transform.pos), rot(massCentre(B), num(B.transform.rotation))), f = pt(fo.force, { x: 0, y: 9.81 }), arrow = arrowAt(w, f);
    out.d += pathOf([arrow.a, arrow.tip]) + headD(arrow.tip, arrow.angle, 8);
    out.list.push({ key: 'press-head', p: arrow.tip, step: fieldName('forceOnPress', 'force'), help: 'Which way and how hard it pushes while pressed: drag the head of the arrow. Longer is harder. Shift: whole newtons, in steps of 15°.',
      drag: press => (q, ev) => takesForces(change(id, 'forceOnPress', s => { s.force = pulledForce(f, press, q, ev); }), target) });
    // the tail: on the part pushed; on the part itself, drawn back so that it can still be moved by its middle
    const tail = target === id ? add(arrow.a, mul(arrow.u, -CLEAR - 2)) : arrow.a;
    if (target === id) out.d += pathOf([tail, arrow.a]);
    out.dash += beside({ key: 'press-on', look: 'wire', step: fieldName('forceOnPress', 'target'), help: 'What gets pushed: drag it onto the part that should be pushed.',
      pull: { start: arrow.a, find: q => pushedAt(q) || null, drop: q => {
        const onto = pushedAt(q);
        if (onto === false) return api.note?.('That part cannot move, so nothing would push it.');
        if (!onto || onto === target) return;
        const changes = change(id, 'forceOnPress', s => { if (onto === id) delete s.target; else s.target = onto; });
        write(takesForces(changes, onto), fieldName('forceOnPress', 'target'));
      } } }, tail, mid, out.list);
  }

  /* points: where pointers are kept out, where a copy appears, what a place is copied from, what it moves towards */

  function pointHandles(id, C, draft, out, mid) {
    const pos = pt(C.transform?.pos), turn = num(C.transform?.rotation), s = scaleOf(C) || 1;
    // a spot of the scene dragged by the metres the pointer goes
    const spot = (key, w, step, help, set, cls) => {
      out.dash += beside({ key, step, help, ...cls, drag: press => (q, ev) => set(sub(toWorld(q), toWorld(press)), ev) }, screen(w), mid, out.list);
    };
    const snap = (p, ev) => ({ x: rm(stepped(p.x, 0.05, ev)) || 0, y: rm(stepped(p.y, 0.05, ev)) || 0 });
    if (C.avoidsPointer && C.transform) {
      const A = C.avoidsPointer, center = pt(A.center), w = add(pos, rot(mul(center, s), turn)), r = Math.max(0, num(A.radius, 0.2)), c = screen(w), R = r * s * ppm();
      out.dash += ringD(c, Math.max(2, Math.round(R)));
      spot('avoid-center', w, fieldName('avoidsPointer', 'center'), 'The middle of the ring it keeps the pointer out of: drag it. Shift: steps of 5 cm.',
        (by, ev) => change(id, 'avoidsPointer', v => { v.center = snap(add(center, mul(rot(by, -turn), 1 / s)), ev); }));
      const rim = [180, 135, -135, 90, 45, -90].map(a => add(c, rot({ x: Math.max(APART, R), y: 0 }, a))).find(q => dist(q, inPage(q, 8)) < 1 && out.list.every(h => !h.p || dist(h.p, q) >= 18)) || add(c, { x: -Math.max(APART, R), y: 0 });
      out.list.push({ key: 'avoid-radius', p: inPage(rim, 6), step: fieldName('avoidsPointer', 'radius'), help: 'How close the pointer may come: drag to make the ring wider or narrower. Shift: steps of 5 cm.',
        drag: press => (q, ev) => change(id, 'avoidsPointer', v => { v.radius = Math.max(0.01, rm(stepped(r + (dist(q, c) - dist(press, c)) / (ppm() * s), 0.05, ev))); }) });
    }
    if (C.instantiator && C.transform) { // turned with the part, not scaled with it (js/body-systems.js instantiator)
      const offset = pt(C.instantiator.offset), w = add(pos, rot(offset, turn));
      out.dash += pathOf([screen(pos), screen(w)]) + ringD(screen(w), 9);
      spot('spawn', w, fieldName('instantiator', 'offset'), 'Where the copy appears: drag it. Shift: steps of 5 cm.', (by, ev) => change(id, 'instantiator', v => { v.offset = snap(add(offset, rot(by, -turn)), ev); }));
    }
    if (C.copyPosition && C.transform) {
      const from = pt(C.copyPosition.from), offset = pt(C.copyPosition.offset), end = add(from, offset), a = screen(from), b = screen(end);
      if (dist(a, b) > 4) out.d += pathOf([a, b]) + headD(b, Math.atan2(b.y - a.y, b.x - a.x), 7);
      out.dash += pathOf([screen(pos), b]);
      spot('copy-from', from, fieldName('copyPosition', 'from'), 'The point its place is copied from while the scene plays: drag it. Shift: steps of 5 cm.',
        (by, ev) => change(id, 'copyPosition', v => { v.from = snap(add(from, by), ev); }));
      spot('copy-offset', end, fieldName('copyPosition', 'offset'), 'Where it is put, counted from the other dot: drag the head of the arrow. Shift: steps of 5 cm.',
        (by, ev) => change(id, 'copyPosition', v => { v.offset = snap(add(offset, by), ev); }));
    }
    if (C.lerpToTarget && C.transform) {
      const T_ = C.lerpToTarget.target, B = T_ && T_ !== id && comps(T_, draft), a = screen(pos), aim = B?.transform ? screen(pt(B.transform.pos)) : add(a, { x: 56, y: 0 });
      const L = dist(a, aim), u = L > 1 ? mul(sub(aim, a), 1 / L) : { x: 1, y: 0 }, n = square(u), end = B?.transform && L > 40 ? add(aim, mul(u, -14)) : aim;
      out.dash += pathOf([a, aim]);
      if (B?.transform) out.d += headD(end, Math.atan2(u.y, u.x), 8);
      const find = q => followable(q) && followable(q) !== id && data.ents[followable(q)] ? followable(q) : null;
      out.dash += beside({ key: 'lerp-to', look: 'wire', step: fieldName('lerpToTarget', 'target'), help: B ? 'What it moves towards: drag it onto another part.' : 'It moves towards nothing yet. Drag this onto the part it should move towards.',
        pull: { start: a, find, drop: q => { const onto = find(q); if (onto && onto !== T_) write(change(id, 'lerpToTarget', v => { v.target = onto; }), fieldName('lerpToTarget', 'target')); } } }, end, mid, out.list);
      if (B?.transform) {
        const t = Math.max(0, Math.min(1, num(C.lerpToTarget.t, 0.1))), foot = add(a, mul(u, t * L)), near = dist(foot, a) < CLEAR, p = inPage(add(foot, mul(n, near ? CLEAR + 2 : 15)), 6);
        out.d += pathOf([add(foot, mul(n, -4)), p]);
        out.list.push({ key: 'lerp-t', p, step: fieldName('lerpToTarget', 't'), help: 'How much of the way it goes at each step: near the part is slow, near the target is at once. Drag the bead. Shift: steps of a tenth.',
          drag: press => (q, ev) => change(id, 'lerpToTarget', v => { v.t = round(Math.max(0, Math.min(1, stepped(t + along(sub(q, press), u) / Math.max(1, L), 0.1, ev))), 0.01); }) });
      }
    }
  }

  /* the details of shapes: where a collider sits in its part and how it is turned, a line's and a rope's thickness */

  function shapeHandles(id, C, draft, out, mid) {
    const m = partMat(C), s = scaleOf(C) || 1, k = ppm() * s;
    if (!C.rope && C.transform) for (const name of ['circle', 'box', 'capsule']) {
      const comp = C[name];
      if (!comp) continue;
      const offset = pt(comp.offset), o = apply(m, offset);
      out.dash += beside({ key: `${name}-offset`, step: fieldName(name, 'offset'), help: 'Where the shape sits in its part: drag it off the middle. Shift: steps of 5 cm.',
        drag: press => (q, ev) => change(id, name, v => {
          const to = toLocal(data.ents[id].components, add(o, sub(q, press)));
          v.offset = { x: rm(stepped(to.x, 0.05, ev)) || 0, y: rm(stepped(to.y, 0.05, ev)) || 0 };
        }) }, o, mid, out.list);
      if (name === 'circle') continue;
      const far = name === 'box' ? num(comp.width, 0.2) / 2 : num(comp.length, 0.1) / 2 + num(comp.radius, 0.05);
      let extra = CLEAR, p = apply(m, inFrame(comp, { x: far + extra / k, y: 0 }));
      while (extra < 80 && !out.list.every(h => !h.p || dist(h.p, p) >= 16)) p = apply(m, inFrame(comp, { x: far + (extra += 12) / k, y: 0 }));
      out.dash += pathOf([o, p]);
      out.list.push({ key: `${name}-turn`, look: 'turn', p, step: fieldName(name, 'rotation'), help: 'How the shape is turned inside its part: drag it round. Shift: steps of 15°.',
        drag: press => {
          const angle = q => Math.atan2(o.y - q.y, q.x - o.x) * RAD, was = num(comp.rotation);
          let last = angle(press), by = 0;
          return (q, ev) => { const now = angle(q); by += wrap(now - last); last = now; return change(id, name, v => { v.rotation = rd(wrap(stepped(was + by, 15, ev))) || 0; }); };
        } });
    }
    if (C.line?.points?.length >= 2) {
      const a = apply(m, pt(C.line.points[0])), b = apply(m, pt(C.line.points[1])), u = unit(sub(b, a)), n = square(u), c = mul(add(a, b), 0.5);
      const width = Math.max(0, num(C.line.width, 0.008)), half = width * k / 2, p = inPage(add(c, mul(n, half + CLEAR)), 6);
      out.d += pathOf([add(c, mul(n, half)), p]);
      if (half > 2) out.dash += [1, -1].map(side => pathOf([add(a, mul(n, side * half)), add(b, mul(n, side * half))])).join('');
      out.list.push({ key: 'line-width', p, step: fieldName('line', 'width'), help: 'How thick the line is: drag away from it for thicker. Shift: steps of 5 cm.',
        drag: press => (q, ev) => change(id, 'line', v => { v.width = Math.max(0, rm(stepped(width + 2 * along(sub(q, press), n) / k, 0.05, ev))); }) });
    }
    if (C.rope) {
      const run = ropeRun(C).map(screen);
      if (run.length < 2) return;
      let total = 0;
      for (let i = 1; i < run.length; i++) total += dist(run[i - 1], run[i]);
      const at = share => { const a = pointAlong(run, Math.max(0, share - 0.01)), b = pointAlong(run, Math.min(1, share + 0.01)); return { p: pointAlong(run, share), u: unit(sub(b, a)) }; };
      const radius = Math.max(0, num(C.rope.radius, 0.01)), segment = Math.max(0.01, num(C.rope.segment, 0.1));
      const across = (key, share, side, r, step, help, set) => {
        const { p: c, u } = at(share), n = mul(square(u), side), p = inPage(add(c, mul(n, r + CLEAR)), 6);
        out.d += pathOf([add(c, mul(n, r)), p]);
        out.list.push({ key, p, step, help, drag: press => (q, ev) => set(along(sub(q, press), n), ev) });
      };
      across('rope-radius', 0.5, 1, radius * k, fieldName('rope', 'radius'), 'How thick the rope is for bumping into things: drag away from it for thicker.',
        by => change(id, 'rope', v => { v.radius = Math.max(0.002, rm(radius + by / k)); }));
      // the length of one of its pieces: marked along the rope from its start
      const share = Math.min(1, segment * k / Math.max(1, total)), one = at(share), n = mul(square(one.u), -1), p = inPage(add(one.p, mul(n, CLEAR)), 6);
      for (let i = 1, cuts = Math.min(80, Math.max(1, Math.round(total / (segment * k)))); i < cuts; i++) { const x = at(i / cuts); out.dash += pathOf([add(x.p, mul(square(x.u), 4)), add(x.p, mul(square(x.u), -4))]); }
      out.d += pathOf([one.p, p]);
      out.list.push({ key: 'rope-segment', p, step: fieldName('rope', 'segment'), help: 'How long each piece of the rope is: drag along it. Shorter pieces bend more smoothly.',
        drag: press => q => change(id, 'rope', v => { v.segment = Math.max(0.01, rm(segment + along(sub(q, press), one.u) / k)); if (v.pose?.length) v.pose = []; }) });
      if (C.ropeLine) {
        // drawn as js/body-host.js draws it: its thickness and the padding both grow with the rope's size
        const padding = num(C.ropeLine.padding);
        across('ropeLine-padding', 0.75, -1, Math.max(0, radius + padding) * k, fieldName('ropeLine', 'padding'), 'How much thicker the rope is drawn than it is: drag away from it for more.',
          by => change(id, 'ropeLine', v => { v.padding = Math.max(-radius, rm(padding + by / k)) || 0; }));
      }
    }
  }

  // all of these for the chosen part, added to the handles it has
  function valueHandles(id, C, draft, h) {
    const out = { ...h, list: h.list, d: h.d || '', dash: h.dash || '' };
    const mid = C.transform ? screen(pt(C.transform.pos)) : null;
    shapeHandles(id, C, draft, out, mid);
    if (C.forceSource) forceHandles(id, C, draft, out, isShaped(C) ? mid : null);
    if (C.forceOnPress) pressHandles(id, C, draft, out, mid);
    pointHandles(id, C, draft, out, mid);
    if (C.deformable && C.drawing && C.transform) anchorHandles(id, C, draft, out, mid);
    // a part that is only a place: an arm to turn it by
    if (C.transform && !isShaped(C) && !C.instance) {
      const o = screen(pt(C.transform.pos)), p = screen(add(pt(C.transform.pos), rot({ x: 30 / ppm(), y: 0 }, num(C.transform.rotation) + 90)));
      out.d += pathOf([add(o, mul(unit(sub(p, o)), 8)), p]);
      out.list.push({ key: 'turn', kind: 'turn', p, help: 'Which way this place is turned: what is counted from it turns with it. Shift: steps of 15°.' });
    }
    return out;
  }

  /* bend anchors (his `deformable`, js/body-deform.js): where each grips the drawing, and what holds it there */

  const anchorsOf = C => (Array.isArray(C.deformable?.anchors) ? C.deformable.anchors : []);
  // where an anchor's holder is, as the engine reads it (holderPlace): a part's own place, a pin's or a link end's spot
  function holderSpot(a, draft) {
    const H = a.pointId && comps(a.pointId, draft);
    if (!H) return null;
    if (H.transform) return pt(H.transform.pos);
    if (H.pinJoint) return pinPoint(H, draft);
    const k = a.end === 'b' ? 'b' : a.end === 'a' ? 'a' : null;
    return H.link && k ? endPoint(H.link[k], H.link[`${k}At`], draft) : null;
  }
  // what could hold an anchor at a spot of the screen: a link's end, a pin, a place, else the topmost body
  function holderAt(q, self) {
    for (const [id, e] of Object.entries(data.ents)) {
      const L = e.components.link;
      if (L) for (const end of ['a', 'b']) { const w = endPoint(L[end], L[`${end}At`]); if (w && !e.components.transform && dist(screen(w), q) <= 10) return { id, end }; }
    }
    const pin = Object.keys(data.ents).find(id => { const C = data.ents[id].components; if (!C.pinJoint) return false; const w = pinPoint(C); return w && dist(screen(w), q) <= 14; });
    if (pin) return { id: pin };
    const point = linkable(q);
    if (point && point !== self && data.ents[point]?.components.transform) return { id: point };
    const body = bodiesAt(q).find(b => b.id !== self && data.ents[b.id]?.components.transform);
    return body ? { id: body.id } : null;
  }
  function anchorHandles(id, C, draft, out, mid) {
    const m = partMat(C);
    anchorsOf(C).forEach((a, i) => {
      const rest = pt(a.rest), target = pt(a.target, rest), p = apply(m, rest), holder = holderSpot(a, draft), to = holder ? screen(holder) : apply(m, target);
      out.dash += beside({ key: `anchor-${i}`, kind: 'anchor', index: i, step: fieldName('deformable', 'anchors[].rest'),
        help: 'Where this anchor grips the drawing: drag it over the picture. Right-click to remove it. Shift: steps of 5 cm.',
        drag: press => (q, ev) => change(id, 'deformable', D => {
          const spot = toLocal(data.ents[id].components, add(p, sub(q, press))), at = { x: rm(stepped(spot.x, 0.05, ev)) || 0, y: rm(stepped(spot.y, 0.05, ev)) || 0 };
          const one = D.anchors[i];
          if (dist(target, rest) < 1e-6) one.target = { ...at }; // (held by nothing, it stays put: no bend of its own)
          one.rest = at;
        }) }, p, mid, out.list);
      if (dist(p, to) > 3) out.dash += pathOf([p, to]);
      out.dash += beside({ key: `hold-${i}`, kind: 'hold', look: 'wire', index: i,
        help: holder ? 'What holds this anchor. Drag it onto another part, a pin or a link’s end; onto the empty page to leave it where you put it.'
          : 'Nothing holds this anchor: that spot of the drawing goes here. Drag it onto the part, pin or link’s end that should hold it.' }, to, mid, out.list);
    });
  }
  // the ring pulled onto what should hold the anchor: the drawing bends as it will while it is still in the hand
  function holdDrag(e, id, h) {
    const seen = data, was = data.ents[id].components, from = localPx(e), rest = apply(partMat(was), pt(anchorsOf(was)[h.index].rest));
    let last = null, over = null;
    const mark = x => {
      const node = x ? nodes.get(topOf(x)) : null;
      if (node === over) return;
      over?.g.classList.remove('dx-picked', 'dx-over');
      over = node;
      over?.g.classList.add('dx-picked', 'dx-over');
    };
    const make = q => {
      const on = holderAt(q, id);
      mark(on?.id);
      return change(id, 'deformable', D => {
        const a = D.anchors[h.index];
        delete a.pointId; delete a.end;
        if (on) Object.assign(a, { pointId: on.id }, on.end ? { end: on.end } : {});
        else a.target = rpt(toLocal(was, q));
      });
    };
    const clear = () => { mark(null); showDraft(null); };
    begin(e, {
      move(q) { if (data !== seen) return; last = make(q); preview(last); showDraft(pathOf([rest, q]) + ringD(q, 4.5)); },
      up(q, ev, went) {
        clear();
        if (!went || !last || dist(q, from) < DRAG_PX) return restore([id]);
        if (!(readScene() && sync() && data.ents === seen.ents && write(last, fieldName('deformable', 'anchors[].pointId')))) restore([id]);
      },
      cancel() { clear(); if (data === seen) restore([id]); }
    });
  }
  function addAnchor(id, px) {
    write(change(id, 'deformable', (D, C) => {
      const at = rpt(toLocal(data.ents[id].components, px)), used = new Set(anchorsOf(C).map(a => a.id));
      let n = 1;
      while (used.has(`a${n}`)) n++;
      D.anchors = [...anchorsOf(C), { id: `a${n}`, rest: at, target: { ...at } }];
    }), `${T('Add')} · ${T('Anchor')}`);
  }
  const removeAnchor = (id, i) => write(change(id, 'deformable', D => { D.anchors.splice(i, 1); }), `${T('Remove')} · ${T('Anchor')}`);

  /* drives: where a driven value goes while pressed, shown as a second ring of its own handle */

  // the part with some components of its own for a moment, so a handle's own sums can be run on them
  function asIf(id, C, fn) {
    const e = data.ents[id], was = e.components;
    e.components = C;
    try { return fn(); } finally { e.components = was; }
  }
  // what play can move: a body, and not one held where it is (the ground a foot is pinned to stays)
  const free = id => { const b = data.ents[id]?.components.dynamicBody; return Boolean(b) && b.lockPosition !== true; };
  // the bodies that turn with a pin's side: what hangs from it by other pins. held: the page, or a part that
  // cannot move, holds one of them
  function limb(start, skip) {
    const set = new Set(free(start) ? [start] : []), queue = [start];
    let held = !free(start);
    while (queue.length) {
      const at = queue.shift();
      for (const [pin, e] of Object.entries(data.ents)) {
        if (pin === skip || !e.components.pinJoint) continue;
        const sides = pinParts(e.components), bodies = sides.map(q => q.p.body).filter(Boolean);
        if (!bodies.includes(at)) continue;
        if (sides.length > bodies.length) held = true;
        for (const b of bodies) {
          if (!free(b)) held = true;
          else if (!set.has(b)) { set.add(b); queue.push(b); }
        }
      }
    }
    return { set, held };
  }
  // which side of a bend is seen to move: the one the page does not hold, else the smaller
  function moving(id, C) {
    const bodies = pinParts(C).map(q => q.p.body).filter(Boolean);
    if (bodies.length < 2) return { k: 0, set: limb(bodies[0], id).set };
    if (!bodies.every(free)) { const k = free(bodies[1]) ? 1 : 0; return { k, set: limb(bodies[k], id).set }; }
    const two = bodies.map(b => limb(b, id));
    if (two[0].set.has(bodies[1])) return { k: 1, set: new Set([bodies[1]]) }; // they are tied round another way: only the one
    const area = l => [...l.set].reduce((sum, b) => { const box = boundsOf(ringsPx(data.ents[b].components).flatMap(r => r.pts)); return sum + (box ? (box.x1 - box.x0) * (box.y1 - box.y0) : 0); }, 0);
    const k = two[0].held !== two[1].held ? (two[0].held ? 1 : 0) : area(two[0]) < area(two[1]) ? 0 : 1;
    return { k, set: two[k].set };
  }
  // a bend's offset (or an end of its range) as C has it, seen on the page: how far the moving side turns from
  // where it is drawn. null: nothing to turn
  function swing(id, C, draft) {
    const sides = pinParts(C), bodies = sides.filter(q => q.p.body), bend = bendOf(C, draft), w = bend && pinPoint(C, draft);
    if (!w || C.bend.limit === false) return null;
    const mine = bodies[bend.sign > 0 ? 1 : 0], other = bend.sign > 0 ? bodies[0] : sides.find(q => !q.p.body);
    const now = wrap(bend.sign * (pointsTo(mine.p, draft) - pointsTo(other.p, draft)));
    const to = (num(C.bend.min) + num(C.bend.max, 180)) / 2 + num(C.bend.offset);
    const { k, set } = moving(id, C);
    // `side` +1: the side the range is shown on is the one that moves; -1: the other one is, against it
    const side = bodies.length < 2 || k === 1 ? 1 : -1;
    return { w, set, side, sign: bend.sign, turn: bend.sign * side * wrap(to - now), seen: bodies.length < 2 ? bodies[0] : bodies[k] };
  }
  // parts turned about a spot of the scene: { id: components }
  function turnedAbout(set, w, by, draft) {
    const out = {};
    for (const b of set) {
      const C = structuredClone(comps(b, draft));
      if (!C.transform) continue;
      C.transform.pos = add(w, rot(sub(pt(C.transform.pos), w), by));
      C.transform.rotation = num(C.transform.rotation) + by;
      out[b] = C;
    }
    return out;
  }
  const sourcesOf = id => new Set(drivesOf(data.ents[id]?.components).map(d => d.source || ''));
  const sameWorked = (a, b) => { const of = sourcesOf(b); return [...sourcesOf(a)].some(x => of.has(x)); };
  const BEND_DRIVES = ['offset', 'min', 'max'];
  // the page as it is while what works this part's drives is held: every drive of the scene on those same
  // buttons or sensors, one after another (a limb turned by one carries the joints further out with it)
  function pressedScene(id, draft) {
    const sources = new Set(drivesOf(comps(id, draft)).map(d => d.source || ''));
    let map = { ...draft };
    for (const x of Object.keys(data.ents)) for (const d of drivesOf(comps(x, map))) {
      if (!sources.has(d.source || '')) continue;
      const C = comps(x, map), next = asPressed(C, d);
      if (!next) continue;
      map = { ...map, [x]: next };
      if (d.component !== 'bend' || !BEND_DRIVES.includes(d.prop)) continue;
      const s = swing(x, next, map);
      if (s) map = { ...map, ...turnedAbout(s.set, s.w, s.turn, map) };
    }
    return map;
  }
  // the page's own scene wears a preview (nothing moves while it is being edited): what a press would change,
  // or anchors on their way, so the drawing is bent by the engine's own code. Undone before anything else
  function wear(draft) {
    for (const [e, name, was] of worn.splice(0).reverse()) e.components[name] = was;
    if (!active || !data?.own || data.nested) return;
    const chosen = selected.length === 1 ? selected[0] : null, bending = chosen && draft?.[chosen]?.deformable ? chosen : null;
    const map = showing ? pressedScene(showing, draft || {}) : bending ? { [bending]: draft[bending] } : null;
    const live = map && api.live?.();
    if (!live) return;
    for (const [id, C] of Object.entries(map)) {
      const e = live.entities[data.prefix + id], real = data.ents[id]?.components;
      if (!e || !real) continue;
      for (const name of Object.keys(C)) {
        if (!e.components[name] || JSON.stringify(C[name]) === JSON.stringify(real[name])) continue;
        worn.push([e, name, e.components[name]]);
        e.components[name] = structuredClone(C[name]);
      }
    }
  }
  // the outlines go where the preview has the parts
  function held() {
    wear();
    const map = showing ? pressedScene(showing, {}) : {};
    for (const [id, node] of nodes) { const info = describe(id, map); if (info) paintNode(node, info); }
  }
  function show(id) {
    if (showing === id) return;
    showing = id;
    held();
    drawHandles();
  }

  const GHOST_HELP = 'Where this goes while pressed (or while its wire is on): drag the dashed ring. The solid handle is where it rests.';
  function ghostHandles(id, C, draft, h) {
    let ghost = '';
    const list = [...h.list], mid = C.transform ? screen(pt(C.transform.pos)) : null;
    drivesOf(C).forEach((d, i) => {
      const key = `${d.component}.${d.prop}`, which = DRIVE_HANDLES[key], kind = drivenProp(d)?.kind;
      const next = which && (kind === 'number' || kind === 'point') && asPressed(C, d);
      if (!next) return;
      const base = { key: `on-${i}`, kind: 'ghost', ghost: true, drive: i, prop: key, which, help: GHOST_HELP };
      if (which === '@bend') {
        const s = swing(id, next, { ...draft, [id]: next });
        if (!s) return;
        const c = screen(s.w), m = sideMiddle(s.seen, draft);
        if (!m) return;
        const from = dist(m, c) > 4 ? Math.atan2(sub(toWorld(m), s.w).y, sub(toWorld(m), s.w).x) * RAD : pointsTo(s.seen.p, draft);
        const r = Math.max(96, Math.min(150, dist(m, c))), at = deg => spoke(s.w, deg, r), n = Math.max(2, Math.ceil(Math.abs(s.turn) / 8));
        const tip = at(from + s.turn);
        if (Math.abs(s.turn) > 1) {
          const run = Array.from({ length: n + 1 }, (_, k) => at(from + s.turn * k / n)), back = run[n - 1];
          ghost += pathOf(run) + headD(tip, Math.atan2(tip.y - back.y, tip.x - back.x), 7);
        }
        ghost += pathOf([add(c, mul(unit(sub(tip, c)), 8)), tip]) + pathOf([c, at(from)]);
        // (while the whole of it is shown on the page, the outline of this one joint's share would only mislead)
        if (!showing) for (const [b, B] of Object.entries(turnedAbout(s.set, s.w, s.turn, draft))) ghost += describeParts(b, B, draft)?.d || '';
        ghost += beside({ ...base, help: 'How far it bends while pressed (or while its wire is on): drag it round, past the start to bend the other way. Shift: steps of 15°.' }, tip, mid, list);
        return;
      }
      let spot;
      if (which[0] === '@') spot = screen(pt(getPath(next[d.component], d.prop)));
      else {
        const x = handlesOf(id, { ...draft, [id]: next }).list.find(y => y.key === which);
        spot = x?.p;
      }
      if (!spot) return;
      const was = which[0] === '@' ? screen(pt(getPath(C[d.component], d.prop))) : h.list.find(y => y.key === which)?.p;
      if (was && dist(was, spot) > 3) ghost += pathOf([was, spot]);
      const outline = describeParts(id, next, { ...draft, [id]: next })?.d;
      if (outline && outline !== describeParts(id, C, draft)?.d) ghost += outline;
      ghost += beside(base, spot, mid, list);
    });
    return { ...h, list, ghost };
  }
  // a ghost dragged: the handle's own sums on the part as it is while pressed; what comes out of them is the drive's
  function ghostDrag(e, id, h) {
    const real = data.ents[id].components, d = drivesOf(real)[h.drive], next = asPressed(real, d), px = localPx(e);
    const kind = drivenProp(d).kind, end = DRIVE_ENDS[kind][1];
    const driven = value => {
      const C = structuredClone(real);
      C.inputMapping.drives[h.drive][end] = value;
      return { [id]: C };
    };
    const from = res => res?.[id] && getPath(res[id][d.component], d.prop);
    const round_ = (q, o) => Math.atan2(o.y - q.y, q.x - o.x) * RAD;
    let make;
    if (h.which === '@bend') {
      const s = swing(id, next, { [id]: next }), o = screen(s.w), was = num(d.on);
      let last = round_(px, o), by = 0;
      make = (q, ev) => { const now = round_(q, o); by += wrap(now - last); last = now; const v = was + s.sign * s.side * by; return driven(Math.max(-360, Math.min(360, rd(stepped(v, 15, ev)) || 0))); };
    } else if (h.which[0] === '@') {
      const was = pt(getPath(next[d.component], d.prop));
      make = (q, ev) => { const v = add(was, sub(toWorld(q), toWorld(px))); return driven({ x: rm(stepped(v.x, 0.05, ev)) || 0, y: rm(stepped(v.y, 0.05, ev)) || 0 }); };
    } else {
      const x = asIf(id, next, () => handlesOf(id).list.find(y => y.key === h.which)), grab = sub(x.p, px);
      let run;
      if (h.which === 'force-at') run = q => forceMoved(id, add(q, grab), null);
      else if (x.drag) run = asIf(id, next, () => x.drag(px));
      else if (x.kind === 'bend') {
        const o = screen(pinPoint(next));
        let last = round_(px, o), by = 0;
        run = (q, ev) => { const now = round_(q, o); by += wrap(now - last); last = now; return bent(id, x, by, ev.shiftKey); };
      } else if (x.kind === 'follow') run = q => followed(id, x, add(q, grab));
      else if (x.kind === 'turn') {
        const o = screen(pt(next.transform ? next.transform.pos : next.instance.at)), was = num((next.transform || next.instance).rotation), a0 = round_(px, o);
        run = (q, ev) => { const a = was + wrap(round_(q, o) - a0); return turned(id, ev.shiftKey ? Math.round(a / 15) * 15 : a); };
      } else if (x.kind === 'size') {
        const o = screen(pt(next.transform.pos)), far = Math.max(4, dist(o, px));
        run = q => scaled(id, dist(o, q) / far);
      } else run = q => reshaped(id, x, add(q, grab));
      make = (q, ev) => { const v = from(asIf(id, next, () => run(q, ev))); return v === undefined ? { [id]: real } : driven(v); };
    }
    drag(e, [id], make, fieldName('inputMapping', `drives[].${end}`));
  }

  /* marks: what holds a body, and its collision sets */

  const fieldName = (name, path) => {
    const said = T(propLabel(DRAW_COMPONENTS[name].props.find(p => p.path === path))); // as the panel names the step
    return `${said.charAt(0).toUpperCase()}${said.slice(1)} · ${T(DRAW_COMPONENTS[name].title)}`;
  };
  function toggle(id, name, path) {
    if (!sync() || !data.ents[id]?.components[name]) return;
    const C = structuredClone(data.ents[id].components), p = DRAW_COMPONENTS[name].props.find(x => x.path === path);
    C[name][path] = !(C[name][path] ?? p.def);
    write({ [id]: C }, fieldName(name, path));
  }
  const setsIn = C => (C?.collision?.groups || []).filter(g => data.ents[g]?.components.collisionGroup);
  const matesOf = id => {
    const C = data.ents[id].components, sets = C.collisionGroup ? [id] : setsIn(C);
    return sets.length ? Object.keys(data.ents).filter(x => x !== id && (data.ents[x].components.collision?.groups || []).some(g => sets.includes(g))) : [];
  };
  const allSets = () => Object.keys(data.ents).filter(x => data.ents[x].components.collisionGroup);
  const setName = g => data.ents[g]?.components.collisionGroup?.name || `${T('Collision set')} ${allSets().indexOf(g) + 1}`;
  const touchesThings = C => Boolean(C?.collision && (collidersOf(C).length || C.line || C.rope));
  // puts parts into a set (null: a new one), or takes them out
  function putInSet(ids, set, into = true) {
    if (!sync()) return;
    const changes = {}, g = set ?? freshId(data.ents, 'collision-set');
    if (!set) changes[g] = { collisionGroup: { ...drawComponentDefault('collisionGroup'), name: `Set ${allSets().length + 1}` } };
    for (const id of ids) {
      if (!data.ents[id]?.components.collision) continue;
      const C = structuredClone(data.ents[id].components), rest = (C.collision.groups || []).filter(x => x !== g);
      C.collision.groups = into ? [...rest, g] : rest;
      changes[id] = C;
    }
    write(changes, fieldName('collision', 'groups'));
  }
  // one part let through another: into the set one of them is in, a new one for two that are in none, and when
  // there is more than one way the menu asks which
  function passThrough(id, other, x, y) {
    if (!sync() || !data.ents[id] || !data.ents[other] || id === other) return;
    const A = data.ents[id].components, B = data.ents[other].components;
    if (A.collisionGroup) return touchesThings(B) ? putInSet([other], id) : api.note?.('That part has no collision: it passes through everything already.');
    if (!touchesThings(B)) return api.note?.('That part has no collision: it passes through everything already.');
    const a = setsIn(A), b = setsIn(B), one = [...a, ...b];
    if (a.some(g => b.includes(g))) return api.note?.('Those two are in the same set: they pass through each other already.');
    if (one.length < 2) return putInSet([id, other], one[0] ?? null);
    api.menu(x, y, [{ head: 'Put both in' }, ...one.map(g => ({ label: setName(g), raw: true, icon: 'overlap', help: 'The two pass through each other, and through all the others of this set.', run: () => putInSet([id, other], g) })),
      entry('A new set', 'plus', 'Only these two pass through each other.', () => putInSet([id, other], null))]);
  }
  // what the Collision set menu of a part holds
  function setItems(id) {
    const mine = setsIn(data.ents[id].components), list = allSets();
    return [
      entry('Pass through another part', 'pointer', 'Then click the part it should pass through: both go into one set.', later(id, () => pickMate(id))),
      ...(list.length ? ['-', { head: 'Sets of this scene' }] : []),
      ...list.map(g => ({ label: setName(g), raw: true, icon: mine.includes(g) ? 'check' : 'overlap', help: mine.includes(g) ? 'It is in this set. Click to take it out: it touches the others again.' : 'Puts it in this set: it passes through the others that are in it.',
        run: later(id, () => putInSet([id], g, !mine.includes(g))) }))
    ];
  }
  function pickMate(id) {
    let at = { x: 0, y: 0 };
    const seen = e => { at = { x: e.clientX, y: e.clientY }; };
    window.addEventListener('pointerdown', seen, true);
    pickPart(e => e?.components.collision && e.id !== id, other => { window.removeEventListener('pointerdown', seen, true); if (other) setTimeout(() => { if (active) passThrough(id, topOf(other), at.x, at.y); }, 0); });
  }
  // the marks in a column beside a part's box: drawn where they do not meet the dots it has
  function markHandles(id, C, box) {
    const list = [], marks = [];
    if (C.dynamicBody && !C.rope) for (const [prop, off, on] of LOCKS) {
      const is = C.dynamicBody[prop] === true;
      marks.push({ key: prop, kind: 'lock', index: prop, on: is, help: (is ? on : off)[3] });
    }
    if (touchesThings(C)) {
      const n = setsIn(C).length;
      marks.push({ key: 'set', kind: 'set', on: n > 0, help: n ? 'It is in a collision set: it passes through the parts marked with a dotted line. Click to choose its sets, or drag onto a part to add it.' : 'Drag onto another part to let the two pass through each other. Click to choose a set.' });
    }
    const right = box.x0 < 26 || (isSource(C) && !wireDot({ box }).stem), x = right ? box.x1 + 16 : box.x0 - 16;
    const y = Math.max(12, Math.min(shownH() - 12 - 20 * (marks.length - 1), box.y0 + 8));
    marks.forEach((m, i) => list.push({ ...m, look: 'mark', p: { x, y: y + 20 * i } }));
    return list;
  }

  /* the camera: its size, its walls, what it follows */

  const HOLDS = { w: [-1, 0], e: [1, 0], n: [0, 1], s: [0, -1], nw: [-1, 1], ne: [1, 1], sw: [-1, -1], se: [1, -1] };
  const inPage = (p, m = 12) => ({ x: Math.max(m, Math.min(data.W - m, p.x)), y: Math.max(m, Math.min(shownH() - m, p.y)) });
  const frameSpot = (C, at) => { const c = pt(C.viewport.rect.center), s = frameSize(C); return screen({ x: c.x + (at.x - 0.5) * s.x, y: c.y + (at.y - 0.5) * s.y }); };
  function cameraHandles(C, draft) {
    const list = [], c = pt(C.viewport.rect.center), s = frameSize(C);
    let dash = '';
    for (const [side, ends] of Object.entries(wallLines(C))) {
      if (!wallOn(C, side)) dash += pathOf(ends);
      list.push({ key: `wall-${side}`, kind: 'wall', look: 'wall', index: side, line: ends, p: null, help: wallOn(C, side) ? 'A wall: things stop here. Click to take it away.' : 'No wall here: things leave the page. Click to put one.' });
    }
    if (!C.viewport.rect) return { list, dash };
    // a camera fitted by its height shows as much to the sides as the screen has room for, whatever its width says (and
    // the other way round): only the edges that change something can be taken
    const by = C.viewport.mode, only = by === 'height' ? 'x' : by === 'width' ? 'y' : '';
    for (const [k, [x, y]] of Object.entries(HOLDS)) {
      if (only && (only === 'x' ? x : y)) continue;
      const true_ = screen({ x: c.x + x * s.x / 2, y: c.y + y * s.y / 2 });
      list.push({ key: `frame-${k}`, kind: 'frame', look: `frame-${k}`, index: k, edge: true_, p: inPage(true_), help: only === 'x' ? 'Drag to change how much of the scene the camera shows. It is fitted by its height: the sides follow the screen.'
          : only ? 'Drag to change how much of the scene the camera shows. It is fitted by its width: top and bottom follow the screen.'
            : 'Drag to change how much of the scene the camera shows. At the edge of the page, hold it there to go on growing.' });
    }
    if (C.follow) {
      const here = inPage(frameSpot(C, pt(C.follow.frameAt, { x: 0.5, y: 0.5 }))), B = C.follow.target && comps(C.follow.target, draft);
      const there = B?.transform ? screen(add(pt(B.transform.pos), rot(mul(pt(C.follow.at), scaleOf(B)), num(B.transform.rotation)))) : { x: here.x + 30, y: here.y };
      dash += pathOf([here, there]);
      list.push({ key: 'follow-frame', kind: 'follow', look: 'mark', index: 'frameAt', on: false, p: here, help: 'Where in the frame the followed part is kept. Drag to move it.' },
        { key: 'follow-at', kind: 'follow', look: 'mark', index: 'at', on: Boolean(B), p: there, help: B ? 'What the camera follows. Drag it to another spot of the part, or onto another part.' : 'The camera follows nothing yet. Drag this onto the part it should follow.' });
    }
    return { list, dash };
  }
  function setWall(id, side) { toggle(id, 'boundary', side); }
  // The frame's size, by an edge or a corner; its middle stays. What a person cannot reach (the frame is often as
  // large as the page) comes by holding at the page's edge: it goes on growing, and the page is shown smaller to fit it.
  function sizeFrame(e, id, h) {
    const seen = data, C0 = seen.ents[id].components, c = screen(pt(C0.viewport.rect.center)), px = localPx(e), size = frameSize(C0), [hx, hy] = HOLDS[h.index];
    const grab = sub(h.edge, px), toPx = seen.toPx.slice(), half = { x: Math.abs(h.edge.x - c.x), y: Math.abs(h.edge.y - c.y) };
    const canvases = [...host.querySelectorAll('canvas')].map(n => ({ n, transform: n.style.transform, origin: n.style.transformOrigin }));
    const room = { x: data.W / 2 - 12, y: shownH() / 2 - 12 }, fits = (x, y) => Math.min(1, hx ? room.x / Math.max(x, 1) : 1, hy ? room.y / Math.max(y, 1) : 1), before = fits(half.x, half.y);
    let last = null, q = px, grown = { x: 1, y: 1 }, frame = 0, zoom = 1;
    const show = k => { // the page k times as large, about the frame's middle
      if (k === zoom) return false;
      zoom = k;
      if (data === seen) { data.toPx = toPx.map((v, i) => (i < 4 ? v * k : (i === 4 ? c.x : c.y) * (1 - k) + v * k)); data.inv = matInvert(data.toPx); }
      for (const { n, transform, origin } of canvases) {
        const r = root.getBoundingClientRect(), b = n.offsetParent?.getBoundingClientRect() || r;
        n.style.transformOrigin = k === 1 ? origin : `${c.x + r.left - b.left - n.offsetLeft}px ${c.y + r.top - b.top - n.offsetTop}px`;
        n.style.transform = k === 1 ? transform : `scale(${k})`;
      }
      return true;
    };
    const edge = () => ({ x: hx && (hx < 0 ? q.x <= 8 : q.x >= data.W - 8), y: hy && (hy > 0 ? q.y <= 8 : q.y >= shownH() - 8) });
    const make = () => {
      const C = structuredClone(C0), to = {
        x: hx ? Math.max(4, hx * (q.x + grab.x - c.x)) * grown.x : half.x, y: hy ? Math.max(4, -hy * (q.y + grab.y - c.y)) * grown.y : half.y };
      if (hx) C.viewport.rect.size = { ...C.viewport.rect.size, y: size.y, x: Math.max(0.01, rm(size.x * to.x / Math.max(1e-6, half.x))) };
      if (hy) C.viewport.rect.size = { ...C.viewport.rect.size, x: C.viewport.rect.size.x, y: Math.max(0.01, rm(size.y * to.y / Math.max(1e-6, half.y))) };
      last = { [id]: C };
      const all = show(Math.min(1, fits(to.x, to.y) / before));
      preview(last, all || zoom < 1);
    };
    const grow = () => {
      frame = 0;
      const at = edge();
      if (data !== seen || !(at.x || at.y)) return;
      if (at.x) grown.x *= 1.006;
      if (at.y) grown.y *= 1.006;
      make();
      frame = requestAnimationFrame(grow);
    };
    const end = () => { cancelAnimationFrame(frame); frame = 0; show(1); };
    begin(e, {
      move(to) { if (data !== seen) return; q = to; make(); if (!frame) frame = requestAnimationFrame(grow); },
      up(_, ev, went) {
        end();
        if (!went || !last) return;
        const now = readScene();
        if (!(now && sync() && data.ents === seen.ents && write(last, fieldName('viewport', 'rect.size')))) preview({}, true);
      },
      cancel() { end(); if (data === seen) preview({}, true); }
    });
  }
  // the camera's two crosses
  const followable = q => {
    const id = linkable(q);
    if (id) return id;
    const drawn = Object.keys(data.ents).filter(x => { const C = data.ents[x].components; return C.transform && C.drawing && !hidden(x) && ringsPx(C).some(r => inRing(q, r.pts)); });
    return drawn.sort((a, b) => orderOf(data.ents[b].components) - orderOf(data.ents[a].components))[0] ?? null;
  };
  function followed(id, h, q, dropped) {
    const C = structuredClone(data.ents[id].components), F = C.follow;
    if (h.index === 'frameAt') {
      const [bl, , tr] = frameBox(C, frameSize(C).x, frameSize(C).y), share = (v, a, b) => Math.max(0, Math.min(1, round((v - a) / ((b - a) || 1), 1e-4)));
      F.frameAt = { x: share(q.x, bl.x, tr.x), y: share(q.y, bl.y, tr.y) };
      return { [id]: C };
    }
    // over its own part (or over nothing) it is a spot on that part; over another it is on its way there
    const over = followable(q), onto = over && over !== F.target && !bodiesAt(q).some(b => b.id === F.target) ? over : F.target && comps(F.target) ? F.target : null;
    if (!onto) return dropped ? null : { [id]: Object.assign(C, { follow: { ...F, target: LOOSE, at: { x: 0, y: 0 } } }), [LOOSE]: { transform: { pos: toWorld(q) } } };
    const B = comps(onto).transform;
    F.target = onto;
    F.at = rpt(mul(rot(sub(toWorld(q), pt(B.pos)), -num(B.rotation)), 1 / (scaleOf(comps(onto)) || 1)));
    return { [id]: C };
  }

  // the handles of the one selected part: { key, kind, name, index, p (px), look (kind, unless it borrows another's) }.
  // line: a handle that is a run of px points and no dot (p is then null); on: a mark that is switched on
  function handlesOf(id, draft) {
    const C = comps(id, draft);
    if (!C) return { list: [] };
    if (C.pinJoint) return pinHandles(C, draft);
    const joint = Object.keys(ENDS).find(n => C[n]);
    if (joint) {
      const more = joint === 'angle' ? angleHandles(id, C, draft) : rangeHandles(id, joint, C, draft);
      return { ...more, list: [...endHandles(joint, C[joint], draft), ...more.list] };
    }
    if (C.viewport) return cameraHandles(C, draft);
    if (C.instance && !C.transform) { // a copy is moved and turned, not resized
      const b = describeCopy(id, C, draft)?.bounds;
      if (!b) return { list: [] };
      const box = { x0: b.x0 - 6, y0: b.y0 - 6, x1: b.x1 + 6, y1: b.y1 + 6 }, x = (box.x0 + box.x1) / 2, turn = { x, y: box.y0 - 18 };
      return { list: [{ key: 'turn', kind: 'turn', p: turn }], box, stem: pathOf([{ x, y: box.y0 }, turn]) };
    }
    const list = [], m = partMat(C), at = p => apply(m, p);
    let box = null, stem = '';
    const isShape = C.transform && !C.rope && (collidersOf(C).length || C.drawing || C.line);
    if (isShape) {
      const b = boundsOf(ringsPx(C).flatMap(r => r.pts));
      if (b) {
        box = { x0: b.x0 - 6, y0: b.y0 - 6, x1: b.x1 + 6, y1: b.y1 + 6 };
        const top = { x: b.cx, y: box.y0 }, turn = { x: b.cx, y: box.y0 - 18 };
        stem = pathOf([top, turn]);
        list.push({ key: 'turn', kind: 'turn', p: turn }, { key: 'size', kind: 'size', p: { x: box.x1, y: box.y1 } });
      }
    }
    const dot = (name, kind, p, index) => list.push({ key: `${name}-${kind}-${index ?? ''}`, name, kind, index, p });
    if (C.circle) dot('circle', 'radius', at(add(pt(C.circle.offset), { x: num(C.circle.radius, 0.1), y: 0 })));
    if (C.box) {
      dot('box', 'width', at(inFrame(C.box, { x: num(C.box.width, 0.2) / 2, y: 0 })));
      dot('box', 'height', at(inFrame(C.box, { x: 0, y: num(C.box.height, 0.2) / 2 })));
    }
    if (C.capsule) {
      dot('capsule', 'length', at(inFrame(C.capsule, { x: num(C.capsule.length, 0.1) / 2, y: 0 })));
      dot('capsule', 'radius', at(inFrame(C.capsule, { x: 0, y: num(C.capsule.radius, 0.05) })));
    }
    const lines = lineContours(C);
    for (const name of Object.keys(CORNERED)) {
      if (!C[name]?.points) continue;
      const runs = name === 'polygon' ? contoursOf(name, C[name]) : [];
      C[name].points.forEach((p, i) => {
        if (runs.some(([a, b], c) => lines.has(c) && i >= a && i < b)) return;
        dot(name, 'corner', at(name === 'polygon' ? inFrame(C[name], pt(p)) : pt(p)), i);
        list[list.length - 1].help = T('A corner: drag it to reshape the part. Double-click an edge to add one; right-click a corner to remove it.');
      });
    }
    for (const x of linesOf(C)) nodesOf(x.face, C).forEach((n, i) => list.push({ key: `line-${x.l}.${x.f}-${i}`, kind: 'node', look: 'corner', l: x.l, f: x.f, index: i, p: at(x.face.spine[n]),
      help: T('A point of the line: drag it to reshape the line. Double-click the line to add one; right-click a point to remove it.') }));
    const ring = box || placeOf(id, draft)?.box;
    if (ring) list.push(...markHandles(id, C, ring));
    return valueHandles(id, C, draft, { list, box, stem });
  }
  /* ----- wires (js/draw-wire.js) ----- */

  // where a part is for a wire: { at, box } on screen (null: it has no one place)
  function placeOf(id, draft) {
    const C = comps(id, draft);
    if (!C) return null;
    const spot = (p, r = 7) => ({ at: p, box: { x0: p.x - r, y0: p.y - r, x1: p.x + r, y1: p.y + r } });
    if (C.pinJoint) { const w = pinPoint(C, draft); return w && spot(screen(w), 8); }
    if (C.viewport?.rect) return spot(screen(pt(C.viewport.rect.center)));
    if (C.rope) { const b = boundsOf(ropeRun(C).map(screen)); return b && { at: { x: b.cx, y: b.cy }, box: b }; }
    if (collidersOf(C).length || C.line || C.drawing) {
      const b = boundsOf(ringsPx(C).flatMap(r => r.pts));
      if (b) return { at: C.transform ? screen(pt(C.transform.pos)) : { x: b.cx, y: b.cy }, box: b };
    }
    return C.transform ? spot(screen(pt(C.transform.pos))) : null;
  }
  // the dot a wire is drawn from: under the part (turning's is over it), or beside one at the page's foot
  function wireDot(place) {
    const b = place.box, x = (b.x0 + b.x1) / 2, y = b.y1 + 24;
    const foot = Math.min(data.H, window.innerHeight - root.getBoundingClientRect().top) - 6;
    return y <= foot ? { p: { x, y }, stem: pathOf([{ x, y: b.y1 + 6 }, { x, y }]) }
      : { p: { x: Math.max(6, b.x0 - 24), y: Math.min(foot, (b.y0 + b.y1) / 2) }, stem: '' };
  }
  // the point `out` px past a part's edge, on the way to another point (never more than most of the way there)
  function offEdge({ at, box }, to, out) {
    const d = dist(at, to);
    if (d < 1) return at;
    const u = mul(sub(to, at), 1 / d);
    const side = (v, lo, hi, p) => (v > 1e-6 ? (hi - p) / v : v < -1e-6 ? (lo - p) / v : Infinity);
    const edge = Math.max(0, Math.min(side(u.x, box.x0, box.x1, at.x), side(u.y, box.y0, box.y1, at.y)));
    return add(at, mul(u, Math.min(edge + out, d * 0.7)));
  }
  // the wire dot of the one chosen source, and every wire that has an end chosen: { list: handles, d: lines }
  function wireHandles(draft) {
    const list = [], one = selected.length === 1 ? selected[0] : null;
    let d = '';
    const source = one && comps(one, draft) && isSource(comps(one, draft)) && placeOf(one, draft);
    const own = source ? wireDot(source) : null;
    if (own) { d += own.stem; list.push({ key: 'wire', kind: 'wire', from: one, p: own.p }); }
    const all = Boolean(api.allWires?.()); // every wire of the page, chosen or not
    if (!selected.length && !all) return { list, d };
    const beside = new Map(), taken = []; // several wires between the same two parts lie one behind another
    for (const w of wiresOf(data.all)) {
      // a wire from one part of a copy to another is its scene's own; one that comes in from outside is the page's
      if (!data.ents[w.to] && topOf(w.from) === topOf(w.to)) continue;
      if (hidden(topOf(w.from)) || hidden(topOf(w.to))) continue;
      if (!all && !selected.includes(w.from) && !selected.includes(topOf(w.to))) continue;
      const from = placeOf(w.from, draft), to = placeOf(w.to, draft);
      if (!from || !to) continue;
      const pair = `${w.from} ${w.to}`, n = beside.get(pair) || 0;
      beside.set(pair, n + 1);
      const start = w.from === one && own ? own.p : offEdge(from, to.at, 0);
      let end = offEdge(to, start, 10 + 11 * n);
      // with every wire shown, dots of different wires must not lie on one another
      for (let more = n + 1; all && more < n + 6 && taken.some(p => dist(p, end) < 10); more++) end = offEdge(to, start, 10 + 11 * more);
      const key = `wire-end ${w.to} ${w.field.path.join('.')}`;
      if (key === lifted) continue;
      taken.push(end);
      d += pathOf([start, end]);
      list.push({ key, kind: 'wire-end', from: w.from, to: w.to, field: w.field, start, p: end, help: WIRE_TAKERS[w.field.name] });
    }
    return { list, d };
  }
  // every dot there is to take hold of, and the wires' lines
  function allHandles(draft) {
    const id = selected.length === 1 && data?.ents[selected[0]] ? selected[0] : null;
    if (!data || PEN.includes(armedKind)) return { list: [], wires: '' };
    if (id && stuck(id)) { // a locked part has no handles of its own
      if (!api.allWires?.()) return { list: [], wires: '' };
      const only = wireHandles(draft);
      return { list: only.list.filter(x => x.kind === 'wire-end'), wires: only.d };
    }
    let h = id ? handlesOf(id, draft) : { list: [] };
    const C = id && comps(id, draft);
    if (C && drivesOf(C).length) h = ghostHandles(id, C, draft, h);
    const w = wireHandles(draft);
    return { ...h, list: [...h.list, ...w.list], wires: w.d };
  }
  let handleNodes = new Map(), handleSig = '';
  function drawHandles(draft) {
    const h = allHandles(draft);
    const sig = h.list.length || h.box ? selected.join() + '|' + h.list.map(x => x.key + (x.on ? '+' : '') + (x.off ? '-' : '')).join() : '';
    if (sig !== handleSig || !draft) {
      handleSig = sig;
      handleNodes = new Map();
      const kids = [];
      if (h.box) { const b = el('path', 'dx-box'); handleNodes.set('box', b); kids.push(b); }
      if (h.list.some(x => x.kind?.startsWith('wire'))) { const w = el('path', 'dx-wire'); handleNodes.set('wires', w); kids.push(w); }
      for (const k of ['ghost', 'dash', 'd']) if (h[k] !== undefined) { const n = el('path', k === 'd' ? 'dx-rig' : k === 'dash' ? 'dx-rig dx-rig-dash' : 'dx-rig dx-ghost'); handleNodes.set(k, n); kids.push(n); }
      for (const x of h.list) {
        const cls = `dx-handle dx-h-${x.look || x.kind || 'value'}${x.on ? ' dx-on' : ''}${x.off ? ' dx-off' : ''}`, mark = x.look === 'mark';
        const c = el(x.line ? 'path' : mark ? 'g' : 'circle', cls);
        if (mark) {
          const ring = el('circle', 'dx-mark-ring'), sign = el('path', 'dx-mark-sign');
          ring.setAttribute('r', '7.5');
          sign.setAttribute('d', SIGNS[x.kind === 'follow' ? 'cross' : x.index || x.kind]);
          c.append(ring, sign);
        } else if (!x.line) c.setAttribute('r', '4.5');
        c.dataset.key = x.key;
        if (x.help) c.dataset.help = x.help;
        handleNodes.set(x.key, c);
        kids.push(c);
      }
      handleLayer.replaceChildren(...kids);
    }
    if (h.box) {
      const b = h.box;
      handleNodes.get('box').setAttribute('d', pathOf([{ x: b.x0, y: b.y0 }, { x: b.x1, y: b.y0 }, { x: b.x1, y: b.y1 }, { x: b.x0, y: b.y1 }], true) + h.stem);
    }
    handleNodes.get('wires')?.setAttribute('d', h.wires);
    for (const k of ['ghost', 'dash', 'd']) handleNodes.get(k)?.setAttribute('d', h[k] || '');
    for (const x of h.list) {
      const c = handleNodes.get(x.key);
      if (x.help && c.dataset.help !== x.help) c.dataset.help = x.help;
      if (x.line) c.setAttribute('d', pathOf(x.line));
      else if (x.look === 'mark') c.setAttribute('transform', `translate(${f1(x.p.x)} ${f1(x.p.y)})`);
      else { c.setAttribute('cx', f1(x.p.x)); c.setAttribute('cy', f1(x.p.y)); }
    }
    showMember(draft);
  }
  // a part inside a copy chosen in the panel (or one about to be picked): the copy's parts in dashes, that one whole
  function showMember(draft) {
    const id = !draft && data && api.member?.(), copy = picking?.copy || (id && topOf(id));
    const part = (cls, d) => { const n = el('path', cls); n.setAttribute('d', d); return n; };
    const open = !draft && data?.ents[copy] ? copy : null;
    // (the copy's own solid outline gives way, so the dashes show)
    for (const [key, n] of nodes) n.g.classList.toggle('dx-opened', key === open);
    if (!open) return memberLayer.replaceChildren();
    const chosen = id && data.members[id] && part('dx-line', outlineD(id));
    memberLayer.replaceChildren(part('dx-rig dx-rig-dash', partsIn(copy).filter(m => m !== id).map(outlineD).join('')), ...(chosen ? [chosen] : []));
  }

  /* ----- selection ----- */

  const selection = () => (selected.length && data ? { sceneId: data.sceneId, ids: [...selected] } : null);
  function select(ids, { quiet = false } = {}) {
    flushNudge();
    if (active) sync();
    const next = [...new Set(ids || [])].filter(id => !data || data.ents[id] || pending.has(id));
    const changed = next.join('\n') !== selected.join('\n');
    selected = next;
    if (data) markSelection();
    aimPen(changed);
    if (changed && !quiet) api.onSelect(selection());
  }
  // drops what is no longer there (but keeps what was just written and has not appeared yet)
  function prune() {
    for (const id of [...pending]) if (data.ents[id]) pending.delete(id);
    const next = selected.filter(id => data.ents[id] || pending.has(id));
    const changed = next.length !== selected.length;
    selected = next;
    markSelection();
    aimPen(changed);
    if (changed) api.onSelect(selection());
  }

  /* ----- writing ----- */

  const finite = v => (typeof v === 'number' ? Number.isFinite(v) : v === undefined ? false : !v || typeof v !== 'object' || Object.values(v).every(finite));
  // one undo step: { id: components | null }, and the drawings made or changed with them { id: asset }
  function write(changes, name, ids, assets = {}) {
    const s = readScene();
    if (!s || !data || s.sceneId !== data.sceneId) return false;
    const list = Object.entries(changes).filter(([id, c]) => c === null || JSON.stringify(c) !== JSON.stringify(s.entities[id]?.components));
    const has = applyAssets(s.fileAssets, s.patch); // this scene's own: another scene's are not saved with it
    const drawn = Object.entries(assets).filter(([id, a]) => JSON.stringify(a) !== JSON.stringify(has[id]));
    if (!list.length && !drawn.length) return false;
    const clean = Object.fromEntries(list.map(([id, c]) => [id, c === null ? null : JSON.parse(JSON.stringify(c))]));
    for (const [id, c] of Object.entries(clean)) if (c && s.entities[id]) followDrives(s.entities[id].components, c);
    if (list.some(([, c]) => c !== null && !finite(c))) { console.warn('draw-edit: a number is not finite, nothing written', changes); return false; }
    pending = new Set(Object.keys(clean).filter(id => clean[id] && !s.entities[id]));
    let patch = patchMany(s.patch, clean, s.fileEntities);
    for (const [id, a] of drawn) patch = patchSetAsset(patch, id, a, s.fileAssets);
    // a drawing made here that no part shows any more goes too
    const shown = new Set(Object.entries({ ...s.entities, ...Object.fromEntries(Object.entries(clean).map(([id, c]) => [id, c && { components: c }])) })
      .map(([, e]) => e?.components.drawing?.asset).concat([...data.elsewhere]));
    for (const [id] of list) {
      const was = s.entities[id]?.components.drawing?.asset;
      if (was && !shown.has(was) && !s.fileAssets?.[was] && patch.assets[was]) patch = patchRemoveAsset(patch, was, s.fileAssets);
    }
    // (parts made or deleted here carry no lock or hidden state)
    api.write(s.sceneId, patch, name, [...pending, ...list.filter(([, c]) => c === null).map(([id]) => id)]);
    sync();
    if (ids) select(ids);
    return true;
  }

  /* ----- moving, turning, resizing ----- */

  const bodiesOfPin = C => pinParts(C).filter(q => q.p.body).map(q => q.p.body);
  // pins that hang only on the parts being changed bring their world side along
  function carryPins(changes, moved, map, turn = 0) {
    for (const [id, e] of Object.entries(data.ents)) {
      const C = e.components;
      if (!C.pinJoint || changes[id]) continue;
      const bodies = bodiesOfPin(C);
      if (!bodies.length || !bodies.every(b => within(moved, b)) || !pinParts(C).some(q => !q.p.body)) continue;
      const next = structuredClone(C);
      for (const { p, i } of pinParts(C)) {
        if (p.body) continue;
        next.pinJoint.parts[i].at = rpt(map(pt(p.at)));
        if (turn && p.angle !== undefined) next.pinJoint.parts[i].angle = rd(wrap(p.angle + turn));
      }
      changes[id] = next;
    }
  }
  const movable = C => C.transform || C.instance || C.line || C.viewport?.rect || (C.forceSource && !C.forceSource.target);
  // { id: components } after moving the parts by d (metres). src: { id: components } that stand in for the
  // page's own, or are not on it (parts being pasted)
  function moved(ids, d, src) {
    const of = id => comps(id, src);
    const changes = {}, moving = new Set(ids.filter(id => of(id) && !of(id).pinJoint && movable(of(id))));
    const shift = p => add(p, d);
    for (const id of moving) {
      const C = structuredClone(of(id));
      if (C.transform) C.transform.pos = rpt(shift(pt(C.transform.pos)));
      else if (C.instance) C.instance.at = rpt(shift(pt(C.instance.at)));
      else if (C.line) C.line.points = C.line.points.map(p => rpt(shift(pt(p))));
      else if (C.viewport?.rect) C.viewport.rect.center = rpt(shift(pt(C.viewport.rect.center)));
      else C.forceSource.at = rpt(shift(pt(C.forceSource.at)));
      changes[id] = C;
    }
    carryPins(changes, moving, shift);
    for (const id of ids) {
      const C = of(id);
      if (!C?.pinJoint) continue;
      const from = pinPoint(C, src);
      // a pin whose bodies are all moving with it has nothing of its own to do
      const bodies = bodiesOfPin(C);
      if (!from || (bodies.length && bodies.every(b => within(moving, b)))) { if (bodies.length) carryPins(changes, moving, shift); continue; }
      const to = add(from, d), next = structuredClone(C);
      for (const { p, i } of pinParts(C)) {
        const part = next.pinJoint.parts[i];
        if (!p.body) { part.at = rpt(to); continue; }
        const B = of(p.body);
        if (!B || within(moving, p.body)) continue;
        if (p.along !== undefined && B.rope) part.along = round(alongLine(to, ropeRun(B)).along, 1e-4);
        else part.at = rpt(mul(rot(sub(to, pt(B.transform?.pos)), -num(B.transform?.rotation)), 1 / (scaleOf(B) || 1)));
      }
      changes[id] = next;
    }
    return changes;
  }
  function turned(id, degrees) {
    const C = structuredClone(data.ents[id].components), T_ = C.transform || C.instance, was = num(T_.rotation), o = pt(C.transform ? T_.pos : T_.at);
    T_.rotation = rd(degrees);
    const by = T_.rotation - was, changes = { [id]: C };
    carryPins(changes, new Set([id]), p => add(o, rot(sub(p, o), by)), by);
    return changes;
  }
  function scaled(id, factor) {
    const C = structuredClone(data.ents[id].components), was = scaleOf(C) || 1, o = pt(C.transform.pos);
    C.transform.scale = Math.max(0.01, round(was * factor, 1e-4));
    const k = C.transform.scale / was, changes = { [id]: C };
    carryPins(changes, new Set([id]), p => add(o, mul(sub(p, o), k)));
    return changes;
  }
  // one shape handle dragged to a screen point
  function reshaped(id, h, px) {
    const C = structuredClone(data.ents[id].components), comp = C[h.name];
    const local = toLocal(data.ents[id].components, px);
    if (h.kind === 'corner') {
      comp.points[h.index] = rpt(h.name === 'polygon' ? outFrame(comp, local) : local);
      if (h.name === 'rope') comp.pose = [];
    } else if (h.name === 'circle') comp.radius = Math.max(0.001, rm(dist(local, pt(comp.offset))));
    else {
      const q = outFrame(comp, local);
      if (h.kind === 'width') comp.width = Math.max(0.002, rm(2 * Math.abs(q.x)));
      else if (h.kind === 'height') comp.height = Math.max(0.002, rm(2 * Math.abs(q.y)));
      else if (h.kind === 'length') comp.length = Math.max(0, rm(2 * Math.abs(q.x)));
      else comp.radius = Math.max(0.001, rm(Math.abs(q.y)));
    }
    return { [id]: C };
  }

  /* ----- corners ----- */

  // a rope's corners sit on a curve, so its edge is looked for on the run it is shown by: the two corners the spot lies
  // between (by how far along the rope each one is), and the same spot on the rope as it is laid out
  function ropeEdgeAt(C, px) {
    const rope = C.rope, n = rope.points.length, laid = n > 1 ? ropeJoints({ ...rope, pose: [] }) : [];
    if (laid.length < 2) return undefined; // nothing to show it by: its corners' straight edges, below
    const s = alongLine(px, ropeRun(C).map(screen));
    if (!(s.d <= 8)) return null;
    let after = 0;
    for (let i = 1; i < n - 1; i++) if (alongLine(pt(rope.points[i]), laid).along <= s.along) after = i;
    return { d: s.d, name: 'rope', after, at: apply(partMat(C), pointAlong(laid, s.along)) };
  }
  // the edge of a cornered part nearest a screen point, within 8 px: { name, after, at }
  function edgeAt(C, px) {
    const m = partMat(C), lines = lineContours(C);
    let best = null;
    for (const name of Object.keys(CORNERED)) {
      const comp = C[name];
      if (!comp?.points) continue;
      if (name === 'rope') { const s = ropeEdgeAt(C, px); if (s !== undefined) { if (s && (!best || s.d < best.d)) best = s; continue; } }
      const pts = comp.points.map(p => apply(m, name === 'polygon' ? inFrame(comp, pt(p)) : pt(p)));
      for (const [c, [a, b]] of contoursOf(name, comp).entries()) {
        if (name === 'polygon' && lines.has(c)) continue;
        const closed = name === 'polygon' || (name === 'line' && comp.closed);
        for (let i = a; i < (closed ? b : b - 1); i++) {
          const j = i + 1 < b ? i + 1 : a, s = onSegment(px, pts[i], pts[j]);
          if (s.d <= 8 && (!best || s.d < best.d)) best = { d: s.d, name, after: i, at: add(pts[i], mul(sub(pts[j], pts[i]), s.t)) };
        }
      }
    }
    return best;
  }
  function addCorner(id, edge) {
    const C = structuredClone(data.ents[id].components), comp = C[edge.name];
    let local = toLocal(data.ents[id].components, edge.at), assets = {};
    // on a drawn shape the new corner goes on the drawing's own edge, and into it
    const drawn = edge.name === 'polygon' && drawnUnder(C, edge.after);
    if (drawn) {
      const { ring } = drawn, near = ring.map((a, i) => ({ i, ...onSegment(local, a, ring[(i + 1) % ring.length]) })).sort((a, b) => a.d - b.d)[0];
      local = add(ring[near.i], mul(sub(ring[(near.i + 1) % ring.length], ring[near.i]), near.t));
      vertexAt(ring, local);
      assets = redrawn(id, C, drawn, ring);
    }
    comp.points.splice(edge.after + 1, 0, rpt(edge.name === 'polygon' ? outFrame(comp, local) : local));
    if (comp.starts) comp.starts = comp.starts.map(s => (s > edge.after ? s + 1 : s));
    if (edge.name === 'rope') comp.pose = [];
    write({ [id]: C }, T('Add corner'), undefined, assets);
  }
  function removeCorner(id, name, index) {
    if (!active || !sync() || !data.ents[id]?.components[name]) return;
    const C = structuredClone(data.ents[id].components), comp = C[name];
    const run = contoursOf(name, comp).find(([a, b]) => index >= a && index < b);
    if (!run || run[1] - run[0] <= CORNERED[name]) return;
    // a drawn shape loses the corner too: straight from the one before to the one after
    let assets = {};
    const drawn = name === 'polygon' && drawnUnder(C, index);
    if (drawn) {
      const { before, corner, after, step } = aroundCorner(drawn, index), ring = drawn.ring, gone = new Set([corner]);
      for (const [from, to] of [[before, corner], [corner, after]]) for (let i = (from + step + ring.length) % ring.length; i !== to; i = (i + step + ring.length) % ring.length) gone.add(i);
      assets = redrawn(id, C, drawn, ring.filter((_, i) => !gone.has(i)));
    }
    comp.points.splice(index, 1);
    if (comp.starts) comp.starts = comp.starts.map(s => (s > index ? s - 1 : s));
    if (name === 'rope') comp.pose = [];
    write({ [id]: C }, T('Remove corner'), undefined, assets);
  }

  /* drawn shapes: the drawing goes with the corners of its solid outline */

  // the drawn face whose solid contour holds point `index`: { x, ring (its edge, a copy), from (the contour's
  // first point), corners (the contour, in the part's frame) }, or null
  function drawnUnder(C, index) {
    if (!C.drawing || !C.polygon?.points) return null;
    const comp = C.polygon, run = contoursOf('polygon', comp).find(([a, b]) => index >= a && index < b);
    if (!run) return null;
    const corners = comp.points.slice(...run).map(p => inFrame(comp, pt(p)));
    // (the drawing as it is stored: a drag works from there each time)
    const x = facesOfAsset(data.assets[C.drawing.asset]).find(y => !(y.face.spine?.length > 1) && owns(y.face, corners));
    return x ? { x, ring: faceContours(x.face)[0].map(p => ({ ...p })), from: run[0], corners } : null;
  }
  // the place of p among a ring's points, putting it in on the nearest edge when it is not one of them
  function vertexAt(ring, p) {
    const same = ring.findIndex(a => dist(a, p) <= 5e-4);
    if (same >= 0) return same;
    let best = 0, least = Infinity;
    ring.forEach((a, i) => { const d = onSegment(p, a, ring[(i + 1) % ring.length]).d; if (d < least) { least = d; best = i; } });
    ring.splice(best + 1, 0, { ...p });
    return best + 1;
  }
  // where a corner of the contour and its two neighbours are on the drawn edge, and which way round it goes
  function aroundCorner(drawn, index) {
    const { ring, corners } = drawn, n = corners.length, i = index - drawn.from;
    const three = [corners[(i - 1 + n) % n], corners[i], corners[(i + 1) % n]];
    for (const p of three) vertexAt(ring, p);
    const [before, corner, after] = three.map(p => vertexAt(ring, p)), L = ring.length;
    const step = (corner - before + L) % L < (after - before + L) % L ? 1 : -1;
    return { before, corner, after, step };
  }
  // the face with a new edge, in the part's own copy of the drawing: { asset name: asset }
  function redrawn(id, C, drawn, ring) {
    const { name, asset } = ownDrawing(id, C), face = asset.content.layers[drawn.x.l].faces[drawn.x.f];
    const rings = [ring, ...faceContours(face).slice(1)], made = faceFrom(rings, face.color, face.id);
    face.area = made.area;
    return { [name]: asset };
  }
  // changes that bring drawings with them
  const withAssets = (changes, assets) => Object.defineProperty(changes, 'assets', { value: assets });
  // a corner of a drawn shape dragged: the edge between its neighbours goes along, most where the corner is
  function outlineMoved(id, h, px) {
    const C0 = data.ents[id].components, drawn = drawnUnder(C0, h.index);
    if (!drawn) return null;
    const C = structuredClone(C0), local = toLocal(C0, px), { before, corner, after, step } = aroundCorner(drawn, h.index), ring = drawn.ring, L = ring.length;
    const by = sub(local, ring[corner]), moved_ = ring.map(p => ({ ...p }));
    for (const [from, to] of [[before, corner], [after, corner]]) {
      const way = from === before ? step : -step, path = [from];
      for (let i = from; i !== to;) { i = (i + way + L) % L; path.push(i); }
      let total = 0;
      const far = path.map((i, k) => (k ? (total += dist(ring[path[k - 1]], ring[i])) : 0));
      path.forEach((i, k) => { if (k && i !== corner) moved_[i] = add(ring[i], mul(by, total > 0 ? far[k] / total : 0)); });
    }
    moved_[corner] = local;
    C.polygon.points[h.index] = rpt(outFrame(C.polygon, local));
    return withAssets({ [id]: C }, redrawn(id, C, drawn, moved_));
  }

  /* brush lines: points of the middle line */

  // the face of point h with a new middle line, at the same width: changes with the drawing
  function relined(id, h, spine, nodes) {
    const C0 = data.ents[id].components, C = structuredClone(C0), { name, asset } = ownDrawing(id, C);
    const face = asset.content.layers[h.l].faces[h.f], width = widthOf(face), k = scaleIn(partMat(C0));
    const contours = strokeOutline(spine, width, Math.min(0.45 / k, width * 0.08));
    if (!contours.length) return withAssets({ [id]: C0 }, {});
    const next = { ...face, ...faceFrom(contours, face.color, face.id, undefined, spine), nodes };
    if (C.polygon?.points) {
      const comp = C.polygon, rings = contourList(comp), at = contourFor(face, rings.map(r => inPart(comp, r)));
      const solid = colliderFromFace(next);
      if (at >= 0 && solid.length >= 3) { rings[at] = toComp(comp, solid); putContours(comp, rings); }
      else if (at < 0 && paintedPart(C0)) { // the line is part of a mass: the mass without it, and with it as it is now
        const others = facesOfAsset(data.assets[C0.drawing.asset]).filter(x => x.l !== h.l || x.f !== h.f).map(x => x.face);
        const U = unite(solidAreas(comp, facesOfAsset(data.assets[C0.drawing.asset]).map(x => x.face))).flat();
        const rest = subtract(U, flatOf([face])).flat(), kept = subtract(U, subtract(U, flatOf(others)).flat()).flat();
        putSolid(C, massSolids(unite([...rest, ...kept, ...flatOf([next])]), pageK(partMat(C0))));
      }
    }
    asset.content.layers[h.l].faces[h.f] = next;
    return withAssets({ [id]: C }, { [name]: asset });
  }
  const faceFor = (id, h) => facesOfAsset(data.assets[data.ents[id].components.drawing.asset]).find(x => x.l === h.l && x.f === h.f)?.face;
  // a point dragged to a screen point: the line up to its two neighbours goes along, most where the point is
  function nodeMoved(id, h, px) {
    const C = data.ents[id].components, face = faceFor(id, h), nodes = nodesOf(face, C), spine = face.spine.map(p => ({ ...p }));
    const at = nodes[h.index], by = sub(toLocal(C, px), face.spine[at]);
    for (const end of [nodes[h.index - 1], nodes[h.index + 1]]) {
      if (end === undefined) continue;
      const way = at > end ? 1 : -1;
      let total = 0;
      const run = [{ i: end, d: 0 }];
      for (let i = end; i !== at; i += way) run.push({ i: i + way, d: (total += dist(face.spine[i], face.spine[i + way])) });
      for (const { i, d } of run.slice(1, -1)) spine[i] = add(face.spine[i], mul(by, total > 0 ? d / total : 0));
    }
    spine[at] = add(face.spine[at], by);
    return relined(id, h, spine, [...nodes]);
  }
  // the spot of a brush line under a screen point: { l, f, after, at (in the part's frame) }
  function lineAt(C, px) {
    let best = null;
    const m = partMat(C);
    for (const x of linesOf(C)) {
      const s = x.face.spine.map(p => apply(m, p)), reach_ = Math.max(8, widthOf(x.face) * scaleIn(m) / 2);
      for (let i = 0; i + 1 < s.length; i++) {
        const q = onSegment(px, s[i], s[i + 1]);
        if (q.d <= reach_ && (!best || q.d < best.d)) best = { d: q.d, l: x.l, f: x.f, after: i, at: add(x.face.spine[i], mul(sub(x.face.spine[i + 1], x.face.spine[i]), q.t)) };
      }
    }
    return best;
  }
  function addNode(id, spot) {
    const C = data.ents[id].components, face = faceFor(id, spot), spine = face.spine.map(p => ({ ...p })), k = scaleIn(partMat(C));
    let nodes = [...nodesOf(face, C)], n = [spot.after, spot.after + 1].find(i => dist(spine[i], spot.at) < 4 / k);
    if (n === undefined) {
      n = spot.after + 1;
      spine.splice(n, 0, spot.at);
      nodes = nodes.map(i => (i >= n ? i + 1 : i));
    }
    if (nodes.includes(n)) return;
    const changes = relined(id, spot, spine, [...nodes, n].sort((a, b) => a - b));
    write(changes, T('Add line point'), undefined, changes.assets);
  }
  // takes a point away: its neighbours are joined straight (an end: the line stops at the next point)
  function removeNode(id, h) {
    if (!active || !sync() || !data.ents[id]?.components.drawing) return;
    const C = data.ents[id].components, face = faceFor(id, h);
    if (!face) return;
    const nodes = nodesOf(face, C), before = nodes[h.index - 1], after = nodes[h.index + 1];
    if (nodes.length <= 2) return;
    const from = before ?? after, to = after ?? before;
    const spine = before === undefined ? face.spine.slice(after) : after === undefined ? face.spine.slice(0, before + 1) : [...face.spine.slice(0, before + 1), ...face.spine.slice(after)];
    const gone = face.spine.length - spine.length, left = nodes.filter((_, i) => i !== h.index).map(i => (i >= nodes[h.index] ? i - gone : i));
    const changes = relined(id, h, spine, left);
    write(changes, T('Remove line point'), undefined, changes.assets);
  }

  /* ----- joint ends ----- */

  // a joint with the end under the pointer hanging there
  function looseEnd(id, h, px) {
    const C = structuredClone(data.ents[id].components), J = C[h.name];
    J[h.index] = LOOSE;
    delete J[`${h.index}At`]; // only a link has anchors; the loose end is the pointer itself
    return { [id]: C, [LOOSE]: { transform: { pos: toWorld(px) } } };
  }
  // what letting an end go at a screen point writes: { id: components }, or null for no change
  function droppedEnd(id, h, px) {
    const C = structuredClone(data.ents[id].components), J = C[h.name], k = h.index, was = J[k];
    const others = ENDS[h.name].filter(x => x !== k).map(x => J[x]);
    let under = linkable(px);
    if (h.name !== 'link') {
      if (!under || under === id || others.includes(under)) return null;
      J[k] = under;
      return { [id]: C };
    }
    // where the two bodies of a link overlap, the other end's may lie on top: this end's own body still counts
    if (others.includes(under)) under = bodiesAt(px).some(b => b.id === was) ? was : null;
    if (!under || under === id) return null;
    const rigid = J.length === J.min && J.length === J.max; // as Add → link makes it: held at the placed length
    if (under !== was) { J[k] = under; delete J[`${k}At`]; }
    else {
      const B = comps(was);
      if (!collidersOf(B).length) return null; // without colliders an end has no anchor, only the part's place
      J[`${k}At`] = rpt(mul(rot(sub(toWorld(px), pt(B.transform?.pos)), -num(B.transform?.rotation)), 1 / (scaleOf(B) || 1)));
    }
    const a = endPoint(J.a, J.aAt), b = endPoint(J.b, J.bAt);
    if (rigid && a && b) J.length = J.min = J.max = rm(dist(a, b));
    return { [id]: C };
  }

  /* ----- wires: connecting ----- */

  // a part inside a copy (it runs as 'copy/part'). Wired from outside, the copy's own values say so
  const isInside = id => !data.ents[id] && Boolean(data.members[id]);
  const isCopy = id => Boolean(data.ents[id]?.components.instance);
  // that part in its own scene's terms (I: the copy's `instance`, as it is or as it is about to be)
  const insideOf = (id, I = data.ents[topOf(id)].components.instance) => memberOwn(data.scenes, I, id.slice(topOf(id).length + 1));
  const wireParts = id => (isInside(id) ? insideOf(id).own : data.ents[id].components);
  function wireInto(changes, id, make) {
    if (!isInside(id)) { changes[id] = make(changes[id] || data.ents[id].components); return; }
    const top = topOf(id), C = structuredClone(changes[top] || data.ents[top].components), m = insideOf(id, C.instance);
    C.instance = setMember(C.instance, id.slice(top.length + 1), m.base, make(m.own));
    changes[top] = C;
  }
  const takesWire = id => Boolean(data.all[id]) && wireFields(data.all[id].components).length > 0;
  const partName = id => `${T(entityWord(data.all[id].components))} · ${String(id).split('/').pop()}`;
  const partsIn = copy => membersOf(copy).filter(m => !data.members[m].components.instance && !data.members[m].components.viewport);
  // where a part inside a copy shows: its outline, or a ring where it has none
  function outlineD(id) {
    const rings = ringsPx(data.members[id].components), place = !rings.length && placeOf(id);
    return rings.length ? rings.map(r => pathOf(r.pts, r.closed)).join('') : place ? ringD(place.at, 7) : '';
  }
  // the part inside a copy at a point: a pin or a point before the shape it lies on, one that takes a wire first
  function memberAt(copy, q, reach) {
    const found = [];
    partsIn(copy).forEach((id, i) => {
      const C = data.members[id].components, rings = ringsPx(C);
      if (rings.length) {
        if (rings.some(r => (r.closed && inRing(q, r.pts)) || alongLine(q, r.closed ? [...r.pts, r.pts[0]] : r.pts).d <= reach)) found.push({ id, i, small: 0 });
      } else {
        const place = placeOf(id);
        if (place && dist(place.at, q) <= reach + 4) found.push({ id, i, small: 1 });
      }
    });
    const order = x => num(data.members[x.id].components.graphic?.order, num(data.members[x.id].components.drawing?.order, 0));
    found.sort((a, b) => takesWire(b.id) - takesWire(a.id) || b.small - a.small || order(b) - order(a) || b.i - a.i);
    return found[0]?.id || null;
  }
  // the part a wire let go at a screen point lands on: one that has a field for it before any other on top;
  // on a copy, the part inside it that is under the point
  function wireTarget(q, ev) {
    const r = root.getBoundingClientRect();
    let ids = document.elementsFromPoint(r.left + q.x, r.top + q.y)
      .map(n => (root.contains(n) ? n.closest?.('.dx-part')?.dataset.id : null)).filter(id => data.ents[id])
      .filter(id => !data.ents[id].components.viewport || takesWire(id)); // the frame's line is the page's edge
    if (!ids.length && ev.pointerType !== 'mouse') { // beside a small part, with a finger
      let least = TOUCH_REACH;
      for (const id of nodes.keys()) {
        const place = placeOf(id), d = place ? dist(place.at, q) : Infinity;
        if (d < least) { least = d; ids = [id]; }
      }
    }
    const id = ids.find(takesWire) ?? ids[0] ?? null;
    // (entered into a scene, a copy's own values could not name a part out here)
    if (!id || data.nested || !isCopy(id) || takesWire(id)) return id;
    return memberAt(id, q, ev.pointerType === 'mouse' ? 6 : 14) ?? id;
  }
  // what the page shows while a wire's end is on its way: the parts that can take it, the one under it, the line
  function wirePull(from, end, start, ownToo = false) {
    let seen = data, marked = null, over = null;
    const clear = () => {
      for (const node of marked || []) node.g.classList.remove('dx-picked');
      over?.g.classList.remove('dx-picked', 'dx-over');
      marked = over = null;
      lifted = null;
      showDraft(null);
      if (data) drawHandles();
    };
    return {
      clear,
      move(q, ev) {
        if (data !== seen) { seen = data; marked = over = null; } // the page was drawn again
        if (!marked) {
          marked = [...nodes].filter(([id]) => id !== end?.to && takesWire(id)).map(([, node]) => node);
          for (const node of marked) node.g.classList.add('dx-picked');
          if (end) { lifted = end.key; drawHandles(); }
        }
        const id = wireTarget(q, ev), node = id && id !== end?.to && (id !== from || ownToo || takesWire(id)) ? nodes.get(id) : null;
        // over a copy, its parts show: each one dotted, the one the wire would go to drawn whole
        const copy = id && !data.nested && (isInside(id) ? topOf(id) : isCopy(id) ? id : null);
        if (node !== over) {
          over?.g.classList.remove('dx-over');
          if (over && !marked.includes(over)) over.g.classList.remove('dx-picked');
          over = node;
          over?.g.classList.add('dx-picked', 'dx-over');
        }
        showDraft(pathOf([start, q]) + ringD(q, 4.5));
        if (copy) {
          const part = (cls, d) => { const n = el('path', cls); n.setAttribute('d', d); draftLayer.appendChild(n); return n; };
          while (draftLayer.childElementCount > 1) draftLayer.lastChild.remove();
          part('dx-rig dx-rig-dash', partsIn(copy).filter(m => m !== id).map(outlineD).join(''));
          if (isInside(id) && id !== end?.to) part('dx-line', outlineD(id)).style.strokeWidth = '2.5px';
        } else while (draftLayer.childElementCount > 1) draftLayer.lastChild.remove();
      }
    };
  }
  // a wire from `from` pulled out of its dot, or (end) an existing one taken by its working end
  function dragWire(e, h) {
    const seen = data, from = h.from, end = h.kind === 'wire-end' ? h : null, start = end ? end.start : h.p;
    const pull = wirePull(from, end, start);
    begin(e, {
      move(q, ev) { if (data === seen) pull.move(q, ev); },
      up(q, ev, went) {
        pull.clear();
        if (went && readScene() && sync() && data.ents === seen.ents) dropWire(q, ev, from, end, start);
      },
      cancel: pull.clear
    });
  }
  // the same without holding a button down (from a menu): the next click says which part
  function carryWire(from, end = null) {
    endGesture(); flushNudge(); disarm(); endPick(null); endCarry();
    if (!active || !sync()) return;
    const place = placeOf(from), start = end ? end.start : place && wireDot(place).p;
    if (!start) return;
    carry = { from, end, start, pull: wirePull(from, end, start, true) };
    root.classList.add('dx-carry');
    api.onArm('wire');
  }
  function endCarry(tell = true) {
    const c = carry;
    if (!c) return;
    carry = null;
    c.pull.clear();
    root.classList.remove('dx-carry');
    if (tell) api.onArm(null);
  }
  function dropCarry(e) {
    const { from, end, start } = carry;
    e.preventDefault(); e.stopPropagation();
    if (e.button !== 0) return; // (the right button gives it up: menuAt)
    const q = localPx(e);
    endCarry();
    if (sync()) dropWire(q, e, from, end, start, true);
  }
  // a wire under a point: the line of one that shows
  function wireAt(px, reach) {
    let best = null, least = reach;
    for (const h of allHandles().list) {
      if (h.kind !== 'wire-end') continue;
      const { d } = onSegment(px, h.start, h.p);
      if (d < least) { least = d; best = h; }
    }
    return best;
  }
  // the values a drive on a part can change, a menu for each thing they belong to
  function valueEntries(C, choose, now) {
    return drivables(C).map(({ name, props }) => ({
      label: T(DRAW_COMPONENTS[name].title), raw: true, icon: componentIcon(name), help: 'The values of these that a wire can change.',
      items: props.map(p => {
        const label = T(propLabel(p)), on = now?.component === name && now.prop === p.path;
        return { label: label.charAt(0).toUpperCase() + label.slice(1), raw: true, icon: on ? 'check' : 'dot', help: p.help || 'The wire changes this while it is on.', run: () => choose(name, p.path) };
      })
    }));
  }
  const drivenBy = (C, i) => drivesOf(C)[i]?.component && drivesOf(C)[i].prop;
  // what a wire to a part can do. connect(make): writes make(its components). Gives { run } when there is
  // nothing to choose, else the menu's entries
  function wireChoices(C, from, connect) {
    const fields = wireFields(C), item = (label, name, make) => ({ label, raw: true, icon: componentIcon(name), help: WIRE_TAKERS[name], run: () => connect(make) });
    const values = index => valueEntries(C, (name, path) => connect(now => aimed(now, index, from, name, path)));
    const onlyWire = (label, make) => ({ label: T(label), raw: true, icon: 'wire', help: 'Wires it now; the value it changes is chosen later.', run: () => connect(make) });
    const unaimed = f => f.name === 'inputMapping' && !drivenBy(C, f.index) && drivables(C).length > 0;
    if (fields.length === 1) {
      const [f] = fields, make = now => wired(now, f, from);
      return unaimed(f) ? { head: 'Change a value while held', items: [...values(f.index), '-', onlyWire('Only wire it', make)] } : { run: () => connect(make) };
    }
    if (fields.length) {
      return { head: 'Wire it to', items: fields.map(f => {
        const make = now => wired(now, f, from), label = wireLabel(C, f, T);
        return unaimed(f) ? { ...item(label, f.name, make), run: undefined, items: [...values(f.index), '-', onlyWire('Only wire it', make)] } : item(label, f.name, make);
      }) };
    }
    const offers = wireOffers(C), rest = offers.filter(n => n !== 'inputMapping').map(n => item(T(DRAW_COMPONENTS[n].title), n, now => addWired(now, n, from)));
    const drive = offers.includes('inputMapping') ? values(0) : [];
    const later = offers.includes('inputMapping') ? item(T(DRAW_COMPONENTS.inputMapping.title), 'inputMapping', now => addWired(now, 'inputMapping', from)) : null;
    const items = [...(drive.length ? [{ head: 'Change a value while held' }, ...drive, '-'] : []), { head: 'Add and wire' }, ...(later ? [later] : []), ...rest];
    return { items };
  }
  // meant: a click after choosing it in a menu, so its own part is no slip of the hand, and a miss changes nothing
  function dropWire(q, ev, from, end, start, meant = false) {
    const sceneId = data.sceneId, to = wireTarget(q, ev);
    if (!to) {
      if (meant) return;
      if (end && data.all[end.to]) removeWire(end);
      return;
    }
    if (to === end?.to) return;
    const fields = wireFields(data.all[to].components);
    // back on its own part: only for one that takes a wire, and not by a slip of the hand beside the dot
    if (to === from && !meant && (!fields.length || dist(q, start) < 12)) return;
    const connectTo = target => make => {
      flushNudge(); endGesture();
      if (!active || !sync() || data.sceneId !== sceneId || !data.all[target] || !comps(from)) return;
      const changes = {};
      if (end && data.all[end.to]) wireInto(changes, end.to, now => unwired(now, end.field));
      // a name the copy's scene has too would be read as its part: the page's part then takes a new one
      const as = isInside(target) && insideOf(target).inner[from] ? rename(changes, from, Object.keys(insideOf(target).inner)) : from;
      wireInto(changes, target, now => (as === from ? make(now) : renameSources(make(now), from, as)));
      if (!write(changes, end ? T('Move wire') : T('Wire'), as === from ? undefined : selected.map(x => (x === from ? as : x)))) return;
      if (as !== from) api.note?.('The button or sensor got a new name: the copy has a part of its own with the old one.');
    };
    const choice = wireChoices(wireParts(to), from, connectTo(to));
    if (choice.run) return choice.run();
    const head = choice.head ? [{ head: choice.head }] : [];
    let items = choice.items;
    // a part inside a copy: the menu says which, and the copy as a whole can still be chosen
    if (isInside(to)) {
      const whole = wireChoices(data.ents[topOf(to)].components, from, connectTo(topOf(to)));
      head.unshift({ head: `${T('In the copy')}: ${partName(to)}`, raw: true });
      if (whole.items?.length) items = [...items, '-', { label: T('The whole copy'), raw: true, icon: 'layers', help: 'Works the copy itself, not one of its parts.', items: whole.items }];
    }
    if (items.length) api.menu(ev.clientX, ev.clientY, [...head, ...items]);
  }
  // the page's part `from` under a new name that `taken` does not hold, everywhere it is named
  function rename(changes, from, taken) {
    const name = freshId(data.ents, wordFor(data.ents[from].components), [...taken, ...Object.values(data.scenes).flatMap(s => Object.keys(s?.entities || {}))]);
    const set = Object.fromEntries(Object.entries(data.ents).map(([id, e]) => [id, { id, components: structuredClone(changes[id] || e.components) }]));
    for (const [id, e] of Object.entries(renameDrawEntities(set, x => (x === from ? name : x)))) {
      if (e.components.instance) e.components.instance = renameOutside(data.scenes, e.components.instance, x => (x === from ? name : x));
      if (id === name) { changes[from] = null; changes[name] = e.components; }
      else if (JSON.stringify(e.components) !== JSON.stringify(changes[id] || data.ents[id].components)) changes[id] = e.components;
    }
    return name;
  }
  const renameSources = (C, from, as) => renameDrawEntities({ x: { id: 'x', components: C }, [from]: { id: from, components: {} } }, id => (id === from ? as : id)).x.components;

  function removeWire(w) {
    if (!sync() || !data.all[w.to]) return;
    const changes = {};
    wireInto(changes, w.to, now => unwired(now, w.field));
    write(changes, T('Remove wire'));
  }

  /* ----- delete, duplicate ----- */

  // what hangs on parts that go stays where it was: a pin's side becomes the world, a force stays in place.
  // Gives C itself when nothing of it hangs on them, null when the whole of it goes with them
  function unhooked(C, gone) {
    // a link without an end is nothing: taken out for good, or a new part given the old name would bring it back
    if (C.link && [C.link.a, C.link.b].some(end => gone.has(end))) return null;
    let out = C;
    if (C.pinJoint && bodiesOfPin(C).some(b => gone.has(b))) {
      const parts = pinParts(C), left = parts.filter(q => q.p.body && !gone.has(q.p.body));
      if (!left.length) return null;
      const hasWorld = parts.some(q => !q.p.body);
      out = structuredClone(C);
      out.pinJoint.parts = parts.flatMap(({ p }) => {
        if (!p.body || !gone.has(p.body)) return [structuredClone(p)];
        if (hasWorld) return [];
        const world = { at: rpt(partPoint(p)) };
        if (p.angle !== undefined) world.angle = rd(wrap(p.angle + num(comps(p.body)?.transform?.rotation)));
        return [world];
      });
    }
    const fs = C.forceSource;
    if (fs?.target && gone.has(fs.target) && comps(fs.target)) {
      const B = comps(fs.target).transform;
      out = structuredClone(C);
      out.forceSource.at = rpt(forceTail(fs));
      if (fs.space === 'local' && fs.force) out.forceSource.force = rpt(rot(pt(fs.force), num(B?.rotation)));
      delete out.forceSource.target;
    }
    return out;
  }
  // as: the undo step's name for one and for several ({n})
  function remove(ids, as = ['Delete part', 'Delete {n} parts']) {
    if (!sync()) return;
    const going = new Set(ids.filter(id => data.ents[id]));
    if (!going.size) return;
    const changes = {};
    takeOut(going, changes);
    write(changes, counted(as, going.size), []);
  }
  // adds to `changes` what taking these parts out changes: they go, and what hangs on them lets go
  function takeOut(going, changes) {
    const gone = { has: id => within(going, id) }; // a copy's parts go with it
    for (const id of going) changes[id] = null;
    for (const [id, e] of Object.entries(data.ents)) {
      if (going.has(id)) continue;
      const now = changes[id] || e.components;
      let next = unhooked(now, gone);
      // a copy's own values let go too: a new part given the old name would be wired by them
      if (next?.instance && !data.nested) {
        const I = renameOutside(data.scenes, next.instance, x => (gone.has(x) ? '' : x));
        if (I !== next.instance) next = { ...next, instance: I };
      }
      if (next !== now) changes[id] = next;
    }
  }
  const counted = ([one, many], n) => (n === 1 ? T(one) : T(many).replace('{n}', n));

  const wordFor = C => (C.pinJoint ? 'pin' : C.instance ? 'instance' : C.drawing ? 'drawing' : ['link', 'rope', 'angle', 'circle', 'box', 'capsule', 'line', 'polygon'].find(n => C[n]) || (C.transform ? 'point' : 'part'));
  const newId = (C, also) => freshId(data.ents, wordFor(C), also);
  // copies of parts, `off` metres away, with new names; joints among them hang on the copies.
  // src: as for moved(). Gives { changes: { newId: components }, ids }
  function copies(list, off, src) {
    const of = id => comps(id, src);
    const names = {}, taken = [];
    for (const id of list) { names[id] = newId(of(id), taken); taken.push(names[id]); }
    // what names a part inside a copied copy names it inside the new one
    const inside = list.filter(id => of(id).instance).flatMap(id => membersOf(id).map(m => [m, names[id] + m.slice(id.length)]));
    const shifted = moved(list, off, src), inList = new Set(list);
    // a pin whose bodies are all copied keeps its place on them; its world side moves along
    const whole = C => Boolean(C.pinJoint && bodiesOfPin(C).length && bodiesOfPin(C).every(b => within(inList, b)));
    const set = Object.fromEntries(list.map(id => [id, { id, components: structuredClone((!whole(of(id)) && shifted[id]) || of(id)) }]));
    for (const [m, name] of inside) { names[m] = name; set[m] = { id: m, components: {} }; }
    const out = renameDrawEntities(set, id => names[id]);
    for (const [, name] of inside) delete out[name];
    // what a copy's own values name outside it: the new part where that one is copied too, else the same
    for (const e of Object.values(out)) if (e.components.instance) e.components.instance = renameOutside(data.scenes, e.components.instance, x => names[x] || (data.nested || data.all[x] ? x : ''));
    for (const id of list) {
      const C = of(id);
      if (whole(C)) for (const { p, i } of pinParts(C)) if (!p.body) out[names[id]].components.pinJoint.parts[i].at = rpt(add(pt(p.at), off));
    }
    return { changes: Object.fromEntries(Object.values(out).map(e => [e.id, e.components])), ids: taken };
  }
  // n screen px right and down, in the scene's metres
  const offset = (x, y = x) => sub(toWorld({ x, y }), toWorld({ x: 0, y: 0 }));
  function duplicate(ids) {
    if (!sync()) return;
    const list = ids.filter(id => data.ents[id]);
    if (!list.length) return;
    const c = copies(list, offset(20));
    write(c.changes, T('Duplicate'), c.ids);
  }

  /* ----- copy, cut, paste ----- */

  // keeps the parts as they are now, and how each would be without the parts it names that are not kept
  function copyParts(ids) {
    flushNudge();
    if (!sync()) return false;
    const list = ids.filter(id => data.ents[id]), kept = new Set(list), items = {};
    if (!list.length) return false;
    for (const id of list) {
      const C = data.ents[id].components;
      const refs = refsOf(C).filter(r => !within(kept, r) && comps(r));
      // a link, angle or line guide without one of its ends is nothing
      const loose = !refs.length ? C : Object.keys(ENDS).some(n => C[n]) ? null : unhooked(C, new Set(refs));
      items[id] = structuredClone({ full: C, loose, refs });
    }
    // their drawings as they are now: the page pasted on may not have them, or may have changed them since
    const assets = {};
    for (const id of list) { const a = data.ents[id].components.drawing?.asset; if (a && data.assets[a]) assets[a] = structuredClone(data.assets[a]); }
    keepClipboard({ sceneId: data.sceneId, items, assets, pastes: 0 });
    return true;
  }
  function cut(ids) {
    endGesture();
    if (copyParts(ids)) remove(ids, ['Cut part', 'Cut {n} parts']);
  }
  // (a part with a drawing needs the drawing: the one copied with it, or one the page has)
  const canPaste = () => Boolean(clipboard && data && Object.values(clipboard.items).every(it => (!it.full.drawing?.asset || clipboard.assets?.[it.full.drawing.asset] || data.assets[it.full.drawing.asset])
    && (!it.full.instance || data.scenes[it.full.instance.scene]))); // (a copy of a scene needs the scene)
  // gives the pasted parts (src) their drawings in this scene: { id: asset } to write with them. One whose
  // drawing has changed here since it was copied gets the copied one under a new name
  function pastedDrawings(src) {
    const has = applyAssets(data.fileAssets, data.patch), out = {}, names = new Map();
    for (const [id, C] of Object.entries(src)) {
      const was = C.drawing?.asset, kept = was && clipboard.assets?.[was];
      if (!kept) continue;
      if (!names.has(was)) {
        const same = has[was] && JSON.stringify(has[was]) === JSON.stringify(kept);
        const name = has[was] && !same ? uid('drawing') : was;
        names.set(was, name);
        if (!same) out[name] = kept;
      }
      src[id] = { ...C, drawing: { ...C.drawing, asset: names.get(was) } };
    }
    return out;
  }
  // spot: where on the screen the middle of what is pasted goes (none: a little to one side)
  function paste(spot = null) {
    flushNudge(); endGesture();
    if (!sync() || !canPaste()) return;
    const same = clipboard.sceneId === data.sceneId, src = {};
    // in the scene they came from, joints still hang on the parts that are there
    for (const [id, it] of Object.entries(clipboard.items)) {
      const C = !it.refs.length || (same && it.refs.every(r => comps(r))) ? it.full : it.loose;
      // entered into a scene, a copy of it (or of one that holds it) would hold itself
      if (C?.instance && data.scenes[data.scene] && sceneHolds(data.scenes, C.instance.scene, data.scene)) { api.note?.('A scene cannot hold a copy of itself.'); continue; }
      if (C) src[id] = C;
    }
    const list = Object.keys(src);
    if (!list.length) return;
    const n = clipboard.pastes + 1, drawings = pastedDrawings(src);
    const middle = spot && middleOf(src);
    const c = copies(list, middle ? sub(toWorld(spot), toWorld(middle)) : offset(20 * n), src); // each paste lands further off
    if (write(c.changes, counted(['Paste part', 'Paste {n} parts'], list.length), c.ids, drawings)) keepClipboard({ ...clipboard, pastes: middle ? clipboard.pastes : n });
  }
  // the middle of parts that may not be on the page, on screen
  function middleOf(src) {
    const pts = Object.entries(src).flatMap(([id, C]) => {
      const b = describeParts(id, C, src)?.bounds, at = C.pinJoint ? pinPoint(C, src) : C.transform?.pos || C.instance?.at;
      return b ? [{ x: b.x0, y: b.y0 }, { x: b.x1, y: b.y1 }] : at ? [screen(pt(at))] : [];
    });
    const b = boundsOf(pts);
    return b && { x: b.cx, y: b.cy };
  }

  /* ----- order, selecting all, stepping ----- */

  // { id: components } that puts the chosen parts to the front, one forward, one back or to the back
  function reordered(ids, how) {
    const list = Object.entries(data.all).map(([id, e], i) => ({ id, i, C: e.components })).filter(x => isDrawn(x.C))
      .map(x => ({ ...x, o: orderOf(x.C) })).sort((a, b) => a.o - b.o || a.i - b.i);
    const picked = x => ids.includes(x.id);
    let seq = [...list];
    if (how === 'front') seq = [...seq.filter(x => !picked(x)), ...seq.filter(picked)];
    else if (how === 'back') seq = [...seq.filter(picked), ...seq.filter(x => !picked(x))];
    else if (how === 'forward') { for (let k = seq.length - 2; k >= 0; k--) if (picked(seq[k]) && !picked(seq[k + 1])) [seq[k], seq[k + 1]] = [seq[k + 1], seq[k]]; }
    else for (let k = 1; k < seq.length; k++) if (picked(seq[k]) && !picked(seq[k - 1])) [seq[k], seq[k - 1]] = [seq[k - 1], seq[k]];
    const changes = {};
    if (seq.every((x, k) => x === list[k])) return changes;
    // new `graphic.order` numbers, as few as will do: equal numbers keep the scene's own order of parts
    const after = (o, i, p) => !p || o > p.o || (o === p.o && i > p.i);
    let prev = null;
    seq.forEach((x, k) => {
      let o = x.o;
      if (picked(x)) {
        const next = seq.slice(k + 1).find(y => !picked(y));
        const fits = v => v !== null && after(v, x.i, prev) && (!next || after(next.o, next.i, { o: v, i: x.i }));
        if (!fits(o)) o = (next ? [prev && prev.o, next.o, prev ? (prev.o + next.o) / 2 : next.o - 1] : [prev && prev.o, prev && prev.o + 1]).find(fits) ?? o;
      }
      if (!after(o, x.i, prev)) o = prev.o + (x.i > prev.i ? 0 : 1);
      prev = { o, i: x.i };
      if (o !== x.o && data.ents[x.id]) { const C = structuredClone(x.C); C.graphic.order = o; changes[x.id] = C; }
    });
    return changes;
  }
  function reorder(ids, how) {
    flushNudge(); endGesture();
    if (sync()) write(reordered(ids, how), T(ORDER_NAMES[how]));
  }
  // every part but the camera's frame
  const selectable = () => [...nodes.keys()].filter(id => !data.ents[id]?.components.viewport && !stuck(id));
  function step(by) {
    const all = Object.keys(data.ents).filter(id => nodes.has(id) && !stuck(id)), at = all.indexOf(selected[selected.length - 1]);
    if (all.length) select([all[at < 0 ? 0 : (at + by + all.length) % all.length]]);
  }

  /* ----- marquee ----- */

  // does a part's outline on screen reach into a box? (the frame only when the box holds all of it)
  function touches(id, r) {
    const line = nodes.get(id).line;
    let b;
    try { b = line.getBBox(); } catch (_) { return false; }
    if (b.x > r.x1 || b.x + b.width < r.x0 || b.y > r.y1 || b.y + b.height < r.y0) return false;
    if (b.x >= r.x0 && b.x + b.width <= r.x1 && b.y >= r.y0 && b.y + b.height <= r.y1) return true;
    if (data.ents[id].components.viewport) return false;
    const length = line.getTotalLength();
    for (let d = 0; d <= length; d += 2) { const p = line.getPointAtLength(d); if (p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1) return true; }
    return false;
  }
  // a drag that began on the empty page
  function marquee(e) {
    const from = localPx(e), before = [...selected], more = e.shiftKey;
    const box = q => ({ x0: Math.min(from.x, q.x), y0: Math.min(from.y, q.y), x1: Math.max(from.x, q.x), y1: Math.max(from.y, q.y) });
    begin(e, {
      move(q) { const r = box(q); showDraft(pathOf([{ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y0 }, { x: r.x1, y: r.y1 }, { x: r.x0, y: r.y1 }], true), 'dx-box'); },
      up(q, ev, went) {
        showDraft(null);
        if (!sync()) return;
        if (!went) { if (!more) select([]); return; }
        const hit = [...nodes.keys()].filter(id => !stuck(id) && touches(id, box(q)));
        select(more ? [...before, ...hit] : hit);
      },
      cancel() { showDraft(null); select(before); }
    });
  }

  /* ----- what is under a point ----- */

  const isSolid = C => C.transform && !C.viewport && !C.pinJoint && (C.rope || collidersOf(C).length || (C.drawing && C.dynamicBody));
  // the bodies under a screen point, the topmost first: [{ id, along }]
  function bodiesAt(px) {
    const found = [];
    Object.entries(data.all).forEach(([id, e], i) => {
      const C = e.components;
      if (!isSolid(C) || hidden(id)) return;
      const order = num(C.graphic?.order, num(C.drawing?.order, 0));
      if (C.rope) {
        const s = alongLine(px, ropeRun(C).map(screen));
        if (s.d <= 8) found.push({ id, order, i, along: round(s.along, 1e-4) });
      } else if (ringsPx(C, false).some(r => inRing(px, r.pts))) found.push({ id, order, i });
    });
    return found.sort((a, b) => b.order - a.order || b.i - a.i);
  }

  // a pin at a spot: the two topmost bodies under it, or the one and the world
  function makePin(px, under) {
    if (!under.length) return false;
    const w = toWorld(px), changes = {}, id = newId({ pinJoint: {} });
    const part = h => {
      const B = comps(h.id), turn = num(B.transform.rotation);
      const out = { body: h.id, at: rpt(mul(rot(sub(w, pt(B.transform.pos)), -turn), 1 / (scaleOf(B) || 1))), angle: rd(wrap(-turn)) };
      if (h.along !== undefined) out.along = h.along;
      return out;
    };
    const pair = under.slice(0, 2);
    const parts = pair.length === 2 ? [part(pair[1]), part(pair[0])] : [part(pair[0]), { at: rpt(w), angle: 0 }];
    changes[id] = { pinJoint: { ...drawComponentDefault('pinJoint'), parts } };
    return write(changes, T('Add pin'), [id]);
  }
  /* ----- creating ----- */

  const base = names => Object.fromEntries(names.map(n => [n, drawComponentDefault(n)]));
  const at = p => ({ ...drawComponentDefault('transform'), pos: rpt(p) });
  function finish(C, kind) {
    const id = newId(C);
    disarm();
    write({ [id]: C }, T(ADD_NAMES[kind]), [id]);
  }
  // circle, box and capsule from a press at `a`, released at `b` (screen px)
  function sizedShape(kind, a, b) {
    const k = pxPerMetre(), c = toWorld(a), dragged = dist(a, b) >= DRAG_PX;
    const size = Math.min(data.W, Math.min(data.H, window.innerHeight)) / 12 / k;
    const d = sub(toWorld(b), c);
    const C = { transform: at(c), ...base([kind, 'dynamicBody', 'collision', 'graphic', 'filled']) };
    if (kind === 'circle') C.circle.radius = Math.max(0.005, rm(dragged ? Math.hypot(d.x, d.y) : size / 2));
    if (kind === 'box') {
      C.box.width = Math.max(0.01, rm(dragged ? 2 * Math.abs(d.x) : size));
      C.box.height = Math.max(0.01, rm(dragged ? 2 * Math.abs(d.y) : size));
    }
    if (kind === 'capsule') {
      const half = dragged ? Math.hypot(d.x, d.y) : size / 2;
      C.capsule.length = Math.max(0.01, rm(2 * half));
      C.capsule.radius = Math.max(0.005, rm(half / 2.5));
      if (dragged) C.transform.rotation = rd(Math.atan2(d.y, d.x) * RAD);
    }
    return C;
  }
  // polygon, line, rope from their clicked corners
  function finishRun() {
    if (!shape || !sync()) return;
    const kind = armedKind;
    let pts = shape.pts.filter((p, i, all) => i === 0 || dist(p, all[i - 1]) >= DRAG_PX);
    if (kind === 'polygon' && pts.length > 2 && dist(pts[0], pts[pts.length - 1]) < 8) pts = pts.slice(0, -1);
    if (pts.length < CORNERED[kind]) return;
    const world = pts.map(toWorld), b = boundsOf(world), centre = rpt({ x: b.cx, y: b.cy });
    const points = world.map(p => rpt(sub(p, centre)));
    let C;
    if (kind === 'polygon') {
      let area = 0;
      points.forEach((p, i) => { const q = points[(i + 1) % points.length]; area += p.x * q.y - q.x * p.y; });
      if (Math.abs(area) < 1e-8) return;
      if (area < 0) points.reverse(); // counterclockwise, as his own shapes are
      C = { transform: at(centre), polygon: { points }, ...base(['dynamicBody', 'collision', 'graphic', 'filled']) };
    } else if (kind === 'line') {
      C = { transform: at(centre), line: { ...drawComponentDefault('line'), points }, ...base(['collision', 'graphic', 'filled']) };
    } else {
      C = { transform: at(centre), rope: { ...drawComponentDefault('rope'), points }, ...base(['ropeLine', 'graphic', 'collision']) };
    }
    finish(C, kind);
  }
  // what a link can hold under a screen point: a bare point first (it is small), else the topmost body
  function linkable(px) {
    const point = Object.keys(data.all).find(id => {
      const C = data.all[id].components;
      return C.transform && !hidden(id) && !C.rope && !C.viewport && !collidersOf(C).length && !C.drawing && dist(screen(pt(C.transform.pos)), px) <= 8;
    });
    return point || bodiesAt(px).find(h => h.along === undefined)?.id || null;
  }
  function makeLink(a, b) {
    const A = comps(a), B = comps(b);
    const length = rm(dist(pt(A.transform.pos), pt(B.transform.pos)));
    finish({ link: { ...drawComponentDefault('link'), a, b, length, min: length, max: length } }, 'link');
  }

  function showDraft(d, cls = 'dx-line') {
    let node = draftLayer.firstChild;
    if (!d) { draftLayer.replaceChildren(); return; }
    if (!node) { node = el('path', cls); draftLayer.appendChild(node); }
    node.setAttribute('class', cls);
    node.setAttribute('d', d);
  }
  function runPreview(to) {
    if (!shape?.pts.length) return;
    const pts = to ? [...shape.pts, to] : shape.pts;
    showDraft(pathOf(pts) + shape.pts.map(p => ringD(p, 2.5)).join(''));
  }

  /* ----- drawing by hand (js/draw-pen.js) ----- */

  const uid = word => `${word}-${[...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join('')}`;
  // the brush, and what counts as closed or as a tap, in a frame of k screen px to the unit
  function penOptions(k) {
    const { width } = readBrush();
    return { width: width / k, closeAt: Math.max(18, 2 * width) / k, tolerance: 0.45 / k, minSize: 8 / k };
  }
  // one stroke: a new part, or one face more on the chosen part's drawing
  function penDown(e) {
    if (gesture) return; // a second finger while one draws
    const on = armedKind === 'draw-on' ? penId : null, line = [localPx(e)];
    const take = (q, ev) => {
      for (const c of ev?.getCoalescedEvents?.() || []) line.push(localPx(c));
      line.push(q);
    };
    begin(e, {
      move(q, ev) { take(q, ev); showDraft(pathOf(line)); },
      up(q) { line.push(q); showDraft(null); if (!sync()) return; if (on) drawOn(on, line); else drawPart(line); },
      cancel() { showDraft(null); }
    });
  }
  // the stroke as a part of its own: what is drawn is its body
  function drawPart(line) {
    const made = strokeShape(line.map(toWorld), penOptions(pxPerMetre()));
    if (!made) return;
    const b = penBounds(made.contours.flat()), centre = rpt({ x: b.cx, y: b.cy });
    const face = faceFrom(made.contours, readBrush().color, uid('face'), centre, made.spine), asset = uid('drawing');
    const C = {
      transform: at(centre), drawing: { ...drawComponentDefault('drawing'), asset }, ...base(['graphic']),
      polygon: { points: colliderFromFace(face) }, ...base(['dynamicBody', 'collision'])
    };
    if (faceContours(face).length > 1) { // it goes round a space: that space is empty
      face.paint = true;
      putSolid(C, massSolids(unite(flatOf([face])), pageK(data.toPx)));
    }
    const orders = Object.values(data.all).map(x => x.components).filter(isDrawn).map(orderOf);
    if (orders.length) C.graphic.order = Math.max(...orders) + 1; // over what is there
    write({ [freshId(data.ents, 'drawing')]: C }, T('Draw'), [], { [asset]: drawingAsset(face, uid('layer')) });
  }
  // the chosen part's drawing, ready to change: a copy, under a name of its own if another part shows it too
  function ownDrawing(id, C) {
    let name = C.drawing.asset;
    const asset = structuredClone(data.assets[name] || { kind: 'drawing', content: { layers: [] } });
    if (data.elsewhere.has(name) || Object.entries(data.all).some(([other, x]) => other !== id && x.components.drawing?.asset === name)) C.drawing.asset = name = uid('drawing');
    asset.content = asset.content || {};
    asset.content.layers = asset.content.layers || [];
    return { name, asset };
  }
  const facesOfAsset = asset => (asset?.content?.layers || []).flatMap((layer, l) => (layer?.faces || []).map((face, f) => ({ face, l, f })));
  function drawOn(id, line) {
    const C0 = data.ents[id]?.components;
    if (!C0?.drawing) return;
    const m = partMat(C0), k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
    const made = strokeShape(line.map(q => toLocal(C0, q)), penOptions(k));
    if (!made) return;
    const C = structuredClone(C0), { name, asset } = ownDrawing(id, C);
    const face = faceFrom(made.contours, readBrush().color, uid('face'), undefined, made.spine);
    if (!asset.content.layers.length) asset.content.layers.push({ id: uid('layer'), faces: [] });
    const layer = asset.content.layers[asset.content.layers.length - 1];
    (layer.faces = layer.faces || []).push(face);
    addContour(C, face, facesOfAsset(asset).map(x => x.face), pageK(m));
    write({ [id]: C }, T('Draw'), null, { [name]: asset });
  }
  // takes faces out of drawings, and the collider's contours that are exactly theirs; a drawing's last face takes
  // the part with it. gone: { part's id → the faces' keys }
  function eraseFaces(gone) {
    const changes = {}, drawn = {}, going = new Set();
    for (const [id, keys] of gone) {
      const C0 = data.ents[id]?.components;
      if (!C0?.drawing) continue;
      const faces = facesOfAsset(data.assets[C0.drawing.asset]);
      if (faces.every(x => keys.has(`${x.l}.${x.f}`))) { going.add(id); continue; }
      const C = structuredClone(C0), { name, asset } = ownDrawing(id, C);
      asset.content.layers.forEach((layer, l) => { layer.faces = (layer.faces || []).filter((_, f) => !keys.has(`${l}.${f}`)); });
      if (C.polygon?.points && paintedPart(C0)) { // a mass: what the gone faces alone made solid goes
        const all = faces.map(x => x.face), U = unite(solidAreas(C.polygon, all)).flat(), k = pageK(partMat(C0));
        const lost = faces.filter(x => keys.has(`${x.l}.${x.f}`)).map(x => x.face), kept = faces.filter(x => !keys.has(`${x.l}.${x.f}`)).map(x => x.face);
        const cut = { minArea: (3 / k) ** 2, minWidth: 2 / k };
        const rest = subtract(U, flatOf(lost), cut).flat(), still = subtract(U, subtract(U, flatOf(kept)).flat(), cut).flat();
        putSolid(C, massSolids(unite([...rest, ...still]), k));
      } else if (C.polygon?.points) {
        const comp = C.polygon, rings = contoursOf('polygon', comp).map(([a, b]) => comp.points.slice(a, b));
        for (const x of faces) {
          if (!keys.has(`${x.l}.${x.f}`)) continue;
          const at = contourFor(x.face, rings.map(r => inPart(comp, r)));
          if (at >= 0) rings.splice(at, 1);
        }
        if (!rings.length) delete C.polygon;
        else if (rings.flat().length !== comp.points.length) {
          const starts = [];
          rings.reduce((n, r, i) => { if (i) starts.push(n); return n + r.length; }, 0);
          comp.points = rings.flat();
          if (starts.length) comp.starts = starts; else delete comp.starts;
        }
      }
      changes[id] = C;
      drawn[name] = asset;
    }
    if (going.size) takeOut(going, changes);
    write(changes, T('Erase'), null, drawn);
  }
  // every face on the page as it is on screen, the topmost first (kept while the page stays as it was read)
  let faceCache = null;
  function facesPx() {
    if (faceCache?.data === data) return faceCache.list;
    const parts = Object.entries(data.ents).map(([id, e], i) => ({ id, i, C: e.components })).filter(x => x.C.drawing)
      .sort((a, b) => orderOf(b.C) - orderOf(a.C) || b.i - a.i);
    const list = parts.flatMap(({ id, C }) => {
      const m = partMat(C), hidden = C.graphic?.visible === false;
      return facesOfAsset(data.assets[C.drawing.asset]).reverse().map(x => {
        const rings = faceContours(x.face).map(r => r.map(p => apply(m, p)));
        return { id, l: x.l, f: x.f, face: x.face, key: `${x.l}.${x.f}`, hidden, rings, box: boundsOf(rings.flat()) };
      });
    });
    faceCache = { data, list };
    return list;
  }
  // the face under a screen point, the topmost first; a thin line is caught from a little way off.
  // only: the one part whose faces count
  function faceAt(px, reach, only = null) {
    let near = null, least = reach;
    for (const x of facesPx()) {
      if (!x.box || stuck(x.id) || (only ? x.id !== only : x.hidden)) continue;
      if (px.x < x.box.x0 - reach || px.x > x.box.x1 + reach || px.y < x.box.y0 - reach || px.y > x.box.y1 + reach) continue;
      let wind = 0, d = Infinity;
      for (const r of x.rings) {
        for (let j = 0; j < r.length; j++) {
          const a = r[j], b = r[(j + 1) % r.length];
          if ((a.y > px.y) !== (b.y > px.y) && px.x < (b.x - a.x) * (px.y - a.y) / (b.y - a.y) + a.x) wind += b.y > a.y ? 1 : -1;
          d = Math.min(d, onSegment(px, a, b).d);
        }
      }
      if (wind) return x;
      if (d < least) { least = d; near = x; }
    }
    return near;
  }
  const facesD = list => list.flatMap(x => x.rings).map(r => pathOf(r, true)).join('') || null;
  const oneDrawing = () => (selected.length === 1 && data?.ents[selected[0]]?.components.drawing && !stuck(selected[0]) ? selected[0] : null);
  /* ----- rubbing out part of a shape (js/draw-cut.js) ----- */

  const scaleIn = m => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1; // screen px to the unit
  // the collider's contours, and back
  const contourList = comp => (comp?.points?.length ? contoursOf('polygon', comp).map(([a, b]) => comp.points.slice(a, b)) : []);
  function putContours(comp, rings) {
    const starts = [];
    rings.reduce((n, r, i) => { if (i) starts.push(n); return n + r.length; }, 0);
    comp.points = rings.flat();
    if (starts.length) comp.starts = starts; else delete comp.starts;
  }
  const outlineOf = face => colliderFromFace(face);
  const inPart = (comp, ring) => ring.map(p => inFrame(comp, pt(p)));
  const toComp = (comp, ring) => ring.map(p => rpt(outFrame(comp, p)));
  // a brush line's middle line, for a piece of it: kept only where the piece is still the line at its full
  // width (the ink look draws it in place of the outline, so a notch must not be hidden by it)
  function spineFor(face, piece, gone, k) {
    const spine = face.spine;
    if (!(spine?.length > 1)) return null;
    const toSpine = p => spine.reduce((d, a, i) => (i ? Math.min(d, onSegment(p, spine[i - 1], a).d) : d), Infinity);
    const wide = faceContours(face).flat().map(toSpine).sort((a, b) => a - b), half = wide[wide.length >> 1] || 1 / k;
    const step = Math.max(half / 2, 1 / k), dense = [spine[0]];
    for (let i = 1; i < spine.length; i++) {
      const n = Math.max(1, Math.ceil(dist(spine[i - 1], spine[i]) / step));
      for (let j = 1; j <= n; j++) dense.push(add(spine[i - 1], mul(sub(spine[i], spine[i - 1]), j / n)));
    }
    const runs = [[]];
    for (const p of dense) {
      if (!windOf(gone, p) && windOf(piece, p)) runs[runs.length - 1].push(p);
      else if (runs[runs.length - 1].length) runs.push([]);
    }
    const full = runs.filter(r => r.length > 1);
    // a line that goes right round: its two ends are one run
    if (full.length > 1 && dist(dense[0], dense[dense.length - 1]) < half && full[0][0] === dense[0] && full.at(-1).at(-1) === dense[dense.length - 1]) full[0] = [...full.pop(), ...full[0]];
    const length = r => r.reduce((s, p, i) => (i ? s + dist(r[i - 1], p) : 0), 0);
    const run = full.sort((a, b) => length(b) - length(a))[0];
    if (!run) return null;
    const far = p => run.reduce((d, a, i) => (i ? Math.min(d, onSegment(p, run[i - 1], a).d) : d), Infinity);
    if (piece[0].some(p => far(p) > half * 1.7 + 2 / k)) return null;
    for (let i = 1; i + 1 < run.length; i++) {
      if (dist(run[i], run[0]) < half * 2 || dist(run[i], run[run.length - 1]) < half * 2) continue;
      const d = sub(run[i + 1], run[i - 1]), l = Math.hypot(d.x, d.y) || 1, n = { x: -d.y / l * half * 0.6, y: d.x / l * half * 0.6 };
      if (!windOf(piece, add(run[i], n)) || !windOf(piece, sub(run[i], n))) return null;
    }
    return simplify(run, 0.45 / k);
  }
  // what is left of one face once `gone` is rubbed out of it: its pieces as faces, or null when it was not reached
  function rubbedFace(face, gone, goneBox, k) {
    const rings = faceContours(face);
    if (!rings.length) return null;
    const b = penBounds(rings.flat());
    if (b.x1 < goneBox.x0 || b.x0 > goneBox.x1 || b.y1 < goneBox.y0 || b.y0 > goneBox.y1) return null;
    const left = subtract(rings, gone, { minArea: (3 / k) ** 2, minWidth: 0.8 / k });
    if (areaOfShape(unite(rings)) - areaOfShape(left) < (0.7 / k) ** 2) return null;
    return left.map((piece, i) => {
      const made = faceFrom(piece, face.color, i ? uid('face') : face.id, undefined, spineFor(face, piece, gone, k));
      const out = { ...face, ...made };
      if (piece.length > 1) out.paint = true; // a hole rubbed: mass from now on
      delete out.nodes;
      if (!made.spine) delete out.spine;
      return out;
    });
  }
  /* pieces rubbed apart become parts of their own */

  // do two faces touch: they cross, one holds the other, or they come within `near`
  function touching(a, b, near) {
    const A = faceContours(a), B = faceContours(b);
    if (!A.length || !B.length) return false;
    const p = penBounds(A[0]), q = penBounds(B[0]);
    if (p.x1 + near < q.x0 || q.x1 + near < p.x0 || p.y1 + near < q.y0 || q.y1 + near < p.y0) return false;
    if (windOf(B, A[0][0]) || windOf(A, B[0][0])) return true;
    const side = (o, u, v) => Math.sign((u.x - o.x) * (v.y - o.y) - (u.y - o.y) * (v.x - o.x));
    return A.some(r => r.some((s, i) => {
      const t = r[(i + 1) % r.length];
      return B.some(w => w.some((u, j) => {
        const v = w[(j + 1) % w.length];
        if (side(s, t, u) * side(s, t, v) < 0 && side(u, v, s) * side(u, v, t) < 0) return true;
        return onSegment(u, s, t).d <= near || onSegment(s, u, v).d <= near;
      }));
    }));
  }
  // faces in bunches that touch one another: [[index, …], …]
  function bunches(faces, near) {
    const out = [], seen = new Set();
    faces.forEach((_, first) => {
      if (seen.has(first)) return;
      const bunch = [first];
      seen.add(first);
      for (let k = 0; k < bunch.length; k++) faces.forEach((f, i) => { if (!seen.has(i) && touching(faces[bunch[k]], f, near)) { seen.add(i); bunch.push(i); } });
      out.push(bunch);
    });
    return out;
  }
  // what a part has that only one part can have: such a part stays one whatever is rubbed
  const ONE_PIECE = ['line', 'rope', 'link', 'pinJoint', 'angle', 'pointOnLine', 'deformable', 'instance', 'viewport', 'group', 'collisionGroup', 'box', 'circle', 'capsule'];
  // How the faces left of a part fall into parts. was: the faces before; left: key → the pieces of a rubbed face.
  // What was apart before stays as it was: the biggest piece of each bunch stays with the part. null: one part
  function parting(was, left, k) {
    const near = 0.5 / k, now = was.map(x => left.get(`${x.l}.${x.f}`) || [x.face]);
    const size = list => list.reduce((s, f) => s + faceContours(f).reduce((t, r) => t + areaOf(r), 0), 0);
    const stays = [], others = [];
    for (const bunch of bunches(was.map(x => x.face), near)) {
      const faces = bunch.flatMap(i => now[i]);
      const pieces = bunches(faces, near).map(list => list.map(i => faces[i])).sort((a, b) => size(b) - size(a));
      if (!pieces.length) continue;
      // a crumb too small to be a solid of its own stays with the piece nearest to it
      const big = pieces.filter((list, i) => { const b = penBounds(list.flatMap(f => faceContours(f).flat())); return !i || (Math.hypot(b.x1 - b.x0, b.y1 - b.y0) >= 8 / k && list.some(f => colliderFromFace(f).length >= 3)); });
      for (const crumb of pieces.filter(list => !big.includes(list))) {
        const p = faceContours(crumb[0])[0][0];
        big.map(list => ({ list, d: farFrom(p, list) })).sort((a, b) => a.d - b.d)[0].list.push(...crumb);
      }
      stays.push(...big[0]);
      others.push(...big.slice(1));
    }
    return others.length ? [stays, ...others] : null;
  }
  // how far a point of a part's frame is from some faces (0 on them)
  const farFrom = (p, faces) => Math.min(...faces.map(f => {
    const rings = faceContours(f);
    return windOf(rings, p) ? 0 : Math.min(...rings.flatMap(r => r.map((a, i) => onSegment(p, a, r[(i + 1) % r.length]).d)));
  }));
  // Writes into `changes` and `drawn` the parts a rubbed one falls into. C: the part as rubbed (its drawing
  // `asset` and solid still whole); the biggest keeps its name, each is centred on its own middle
  function takeApart(id, C, asset, pieces, changes, drawn, taken) {
    const C0 = data.ents[id].components, comp = C.polygon, rings = comp ? contourList(comp).map(r => inPart(comp, r)) : [];
    const whose = rings.map(r => pieces.map((list, i) => ({ i, d: r.reduce((s, p) => s + farFrom(p, list), 0) })).sort((a, b) => a.d - b.d)[0].i);
    const o = pt(C0.transform.pos), s = scaleOf(C0) || 1, turn = num(C0.transform.rotation);
    const parts = pieces.map((faces, i) => {
      const b = penBounds(faces.flatMap(f => faceContours(f).flat())), c = rpt({ x: b.cx, y: b.cy }), back = p => rpt(sub(p, c));
      const P = structuredClone(C), name = i ? newId(C0, taken) : id, assetName = i ? uid('drawing') : P.drawing.asset;
      taken.push(name);
      P.transform.pos = rpt(add(o, rot(mul(c, s), turn)));
      P.drawing.asset = assetName;
      // a push it gives another part, or itself through its name, is given once
      if (i) { delete P.forceSource; if (P.forceOnPress?.target) delete P.forceOnPress; }
      const layers = asset.content.layers.map(layer => ({ ...layer, id: i ? uid('layer') : layer.id, faces: faces.filter(f => layer.faces.includes(f)).map(f => ({
        ...f, area: { ...f.area, points: f.area.points.map(back) }, ...(f.spine ? { spine: f.spine.map(back) } : {}) })) })).filter(layer => layer.faces.length);
      drawn[assetName] = { ...asset, content: { ...asset.content, layers } };
      if (comp) {
        let mine = rings.filter((_, j) => whose[j] === i);
        if (!mine.length) mine = faces.some(f => f.paint) ? massSolids(unite(flatOf(faces)), pageK(partMat(C0))) : faces.map(colliderFromFace).filter(r => r.length >= 3);
        if (mine.length) { P.polygon = { ...comp }; delete P.polygon.offset; delete P.polygon.rotation; putContours(P.polygon, mine.map(r => r.map(back))); }
        else delete P.polygon;
      }
      changes[name] = P;
      return { name, faces, C: P };
    });
    // the piece that holds a spot of the scene
    const at = w => { const q = mul(rot(sub(w, o), -turn), 1 / s); return parts.map(x => ({ x, d: farFrom(q, x.faces) })).sort((a, b) => a.d - b.d)[0].x; };
    const spot = p => add(o, rot(mul(pt(p), s), turn));
    const inside = (x, w) => rpt(mul(rot(sub(w, x.C.transform.pos), -turn), 1 / s));
    // what hung on the part hangs on the piece at that place
    for (const [other, e] of Object.entries(data.ents)) {
      if (other === id) continue;
      const O = structuredClone(changes[other] === undefined ? e.components : changes[other]);
      if (!O) continue;
      let changed = false;
      for (const p of O.pinJoint?.parts || []) if (p.body === id) { const w = spot(p.at), x = at(w); p.body = x.name; p.at = inside(x, w); changed = true; }
      if (O.link) for (const end of ['a', 'b']) if (O.link[end] === id) { const w = spot(O.link[`${end}At`]), x = at(w); O.link[end] = x.name; O.link[`${end}At`] = inside(x, w); changed = true; }
      for (const n of ['angle', 'pointOnLine']) if (O[n]) for (const k_ of ENDS[n]) if (O[n][k_] === id) { O[n][k_] = at(o).name; changed = true; }
      if (O.follow?.target === id) { const w = spot(O.follow.at), x = at(w); O.follow.target = x.name; O.follow.at = inside(x, w); changed = true; }
      const fs = O.forceSource;
      if (fs?.target === id) {
        const tail = forceTail(e.components.forceSource), x = at(tail);
        fs.target = x.name;
        fs.at = rpt(mul(sub(rot(sub(tail, x.C.transform.pos), -turn), massCentre(x.C)), 1 / s));
        changed = true;
      }
      if (changed) changes[other] = O;
    }
    // a force of its own that pushes itself goes with the piece it pushed
    if (C0.forceSource?.target === id) {
      const tail = forceTail(C0.forceSource), x = at(tail), keeper = parts[0];
      delete keeper.C.forceSource;
      x.C.forceSource = { ...structuredClone(C0.forceSource), target: x.name, at: rpt(mul(sub(rot(sub(tail, x.C.transform.pos), -turn), massCentre(x.C)), 1 / s)) };
    }
  }
  // the eraser, as wide as it is, along a line of screen points: only: the one part to rub
  function rubOut(line, only, width = readEraser().width) {
    const changes = {}, drawn = {}, going = new Set(), split = [], taken = [];
    for (const [id, e] of Object.entries(data.ents)) {
      const C0 = e.components;
      if (!C0.drawing || stuck(id) || C0.graphic?.visible === false || (only && id !== only)) continue;
      const m = partMat(C0), k = scaleIn(m), path = line.map(q => toLocal(C0, q));
      const gone = strokeOutline(path, width / k, 0.4 / k);
      if (!gone.length) continue;
      const goneBox = penBounds(gone.flat()), faces = facesOfAsset(data.assets[C0.drawing.asset]);
      const left = new Map();
      for (const x of faces) { const pieces = rubbedFace(x.face, gone, goneBox, k); if (pieces) left.set(`${x.l}.${x.f}`, pieces); }
      if (!left.size) continue;
      if (left.size === faces.length && [...left.values()].every(p => !p.length)) { going.add(id); continue; }
      const C = structuredClone(C0), { name, asset } = ownDrawing(id, C);
      // (the copy's own faces: the ones the rub leaves whole are told apart by being these)
      const pieces = C0.transform && !ONE_PIECE.some(n => C0[n]) && parting(facesOfAsset(asset), left, k);
      asset.content.layers.forEach((layer, l) => { layer.faces = (layer.faces || []).flatMap((face, f) => left.get(`${l}.${f}`) || [face]); });
      // the solid outline follows what is left: a face's own contour is made again from its pieces; a contour
      // that was made by hand is rubbed like the faces are
      // a mass, or a hole now rubbed in it: the solid is rubbed as one, and cut round its holes
      let mass = null, unreached = false;
      if (C.polygon?.points) {
        const all = faces.map(x => x.face), U = unite(solidAreas(C.polygon, all)).flat();
        const G = subtract(U, gone, { minArea: (3 / k) ** 2, minWidth: 0.8 / k });
        if (paintedPart(C0) || [...left.values()].some(p => p.some(f => f.paint)) || G.some(x => x.length > 1)) mass = G;
        unreached = areaOfShape(unite(U)) - areaOfShape(G) < (0.7 / k) ** 2; // (only what is not solid was rubbed)
      }
      if (mass) {
        if (mass.some(x => x.length > 1)) for (const f of asset.content.layers.flatMap(layer => layer.faces || [])) f.paint = true;
        if (!unreached) putSolid(C, massSolids(mass, pageK(m)));
      } else if (C.polygon?.points) {
        const comp = C.polygon, rings = contourList(comp), from = rings.map(() => null);
        for (const x of faces) {
          const at = contourFor(x.face, rings.map(r => inPart(comp, r)), i => from[i] === null);
          if (at >= 0) from[at] = `${x.l}.${x.f}`;
        }
        const next = rings.flatMap((r, i) => {
          if (from[i] !== null) return left.has(from[i]) ? left.get(from[i]).map(outlineOf).filter(o => o.length >= 3).map(o => toComp(comp, o)) : [r];
          const ring = inPart(comp, r), rest = subtract([ring], gone, { minArea: (3 / k) ** 2, minWidth: 0.8 / k });
          if (areaOfShape(unite([ring])) - areaOfShape(rest) < (0.7 / k) ** 2) return [r];
          return rest.map(piece => outlineOf(faceFrom(piece, [0, 0, 0, 1], ''))).filter(o => o.length >= 3).map(o => toComp(comp, o));
        });
        if (!next.length) delete C.polygon;
        else if (JSON.stringify(next) !== JSON.stringify(rings)) putContours(comp, next);
      }
      changes[id] = C;
      if (pieces) split.push({ id, C, asset, pieces });
      else drawn[name] = asset;
    }
    if (going.size) takeOut(going, changes);
    for (const x of split) takeApart(x.id, changes[x.id], x.asset, x.pieces, changes, drawn, taken);
    return write(changes, T('Erase'), null, drawn);
  }

  // a click takes the face under it. A drag rubs out what it passes over, or (the eraser's "whole shapes") takes
  // every face it crosses: of the chosen drawing when it begins on that one, else of any
  function eraseDown(e) {
    if (gesture) return;
    const reach = e.pointerType === 'mouse' ? 6 : 14, own = oneDrawing(), gone = new Map();
    let last = localPx(e), far = 0;
    const start = last, only = own && faceAt(last, reach, own) ? own : null;
    const rubber = readEraser(), line = [start], still = e.pointerType === 'mouse' ? DRAG_PX : 10;
    const note = () => { if (bodiesAt(start).length) api.note?.('Erase takes away what is drawn by hand. To take a whole part away, right-click it and choose Delete.'); };
    const sweep = q => {
      const n = Math.max(1, Math.ceil(dist(last, q) / 4));
      for (let i = 0; i <= n; i++) {
        const hit = faceAt(add(last, mul(sub(q, last), i / n)), reach, only);
        if (hit) gone.set(`${hit.id} ${hit.key}`, hit);
      }
      last = q;
      showDraft(facesD([...gone.values()]));
    };
    sweep(last);
    const take = () => {
      if (!gone.size) return note();
      const parts = new Map();
      for (const x of gone.values()) parts.set(x.id, (parts.get(x.id) || new Set()).add(x.key));
      eraseFaces(parts);
    };
    begin(e, {
      move(q, ev) {
        far = Math.max(far, dist(start, q));
        if (rubber.whole) return sweep(q);
        for (const c of ev?.getCoalescedEvents?.() || []) if (ev.pointerId !== undefined) line.push(localPx(c));
        line.push(q);
        if (far >= still) showSwath(line, rubber.width);
      },
      up(q, ev, went) {
        if (rubber.whole) sweep(q);
        showDraft(null); showSwath(null);
        if (!sync()) return;
        if (rubber.whole || !went || Math.max(far, dist(start, q)) < still) return take();
        line.push(q);
        if (!rubOut(line, only)) note();
      },
      cancel() { showDraft(null); showSwath(null); }
    });
  }
  // where the eraser has been, as wide as it is
  let swath = null;
  function showSwath(line, width) {
    if (!line) { swath?.remove(); swath = null; return; }
    showDraft(null);
    if (!swath?.isConnected) { swath = el('path', 'dx-rub'); draftLayer.appendChild(swath); }
    swath.style.strokeWidth = `${width}px`;
    swath.setAttribute('d', pathOf(line.length > 1 ? line : [line[0], add(line[0], { x: 0.1, y: 0 })]));
  }

  /* ----- what is drawn at a point; filling and picking a colour ----- */

  // the topmost thing that shows a colour at a point: { id, kind: 'face' | 'solid', color, l, f }
  function colourAt(px, reach) {
    const seen = Object.entries(data.all).map(([id, e], i) => ({ id, i, C: e.components }))
      .filter(x => isDrawn(x.C) && !hidden(x.id) && x.C.graphic.visible !== false && x.C.transform)
      .sort((a, b) => orderOf(b.C) - orderOf(a.C) || b.i - a.i);
    let near = null, least = reach;
    for (const { id, C } of seen) {
      if (C.drawing) {
        const m = partMat(C), tint = C.graphic.tint;
        for (const x of facesOfAsset(data.assets[C.drawing.asset]).reverse()) {
          const rings = faceContours(x.face).map(r => r.map(p => apply(m, p)));
          const color = (x.face.color || [0, 0, 0, 1]).map((v, i) => (tint ? v * num(tint[i], 1) : v));
          const hit = { id, kind: 'face', color, l: x.l, f: x.f };
          if (windOf(rings, px)) return hit;
          for (const r of rings) for (let j = 0; j < r.length; j++) { const d = onSegment(px, r[j], r[(j + 1) % r.length]).d; if (d < least) { least = d; near = hit; } }
        }
        continue;
      }
      const name = C.filled ? 'filled' : C.ropeLine ? 'ropeLine' : null;
      if (!name) continue;
      const hit = { id, kind: 'solid', color: C[name].color || [0.2, 0.2, 0.2, 1] };
      if (C.rope) { if (alongLine(px, ropeRun(C).map(screen)).d <= Math.max(reach, 6)) return hit; continue; }
      if (ringsPx(C, false).some(r => (r.closed ? inRing(px, r.pts) : alongLine(px, r.pts).d <= Math.max(reach, 6)))) return hit;
    }
    return near;
  }
  // the empty space closed in by one part's shapes that holds a point: { id, ring } (ring in the part's frame)
  function holeAt(px) {
    const parts = Object.entries(data.ents).map(([id, e], i) => ({ id, i, C: e.components }))
      .filter(x => x.C.drawing && x.C.transform && !stuck(x.id) && x.C.graphic?.visible !== false)
      .sort((a, b) => orderOf(b.C) - orderOf(a.C) || b.i - a.i);
    for (const { id, C } of parts) {
      const q = toLocal(C, px);
      const faces = facesOfAsset(data.assets[C.drawing.asset]).map(x => faceContours(x.face)).filter(r => r.length);
      if (!faces.length) continue;
      const b = penBounds(faces.flat(2));
      if (q.x < b.x0 || q.x > b.x1 || q.y < b.y0 || q.y > b.y1) continue;
      // each face made plain first (outline one way round, holes the other), then all of them in one go
      const all = unite(faces.flatMap(rings => unite(rings).flat()));
      if (windOf(all.flat(), q)) continue; // on a shape, not in a space
      const around = all.flatMap(s => s.slice(1)).filter(r => windOf([r], q))
        .sort((a, c) => Math.abs(areaOfShape([[a]])) - Math.abs(areaOfShape([[c]])));
      if (around.length) return { id, ring: [...around[0]].reverse() };
    }
    return null;
  }
  // one more contour of the collider. A part that runs into nothing, or collides as some other shape, stays so
  function addContour(C, face, faces, k) {
    if (faceContours(face).length > 1) face.paint = true;
    const ring = colliderFromFace(face);
    if (ring.length < 3) return;
    if (face.paint || faces.some(f => f.paint)) return addSolid(C, unite(flatOf([face])), faces, k);
    if (C.polygon) {
      const n = (C.polygon.points || []).length;
      C.polygon.points = [...(C.polygon.points || []), ...toComp(C.polygon, ring)];
      if (n) C.polygon.starts = [...(C.polygon.starts || []), n];
    } else if (C.collision && !collidersOf(C).length && !C.line) C.polygon = { points: ring };
  }
  // a new shape that fills an empty space, under the shapes round it
  function fillHole({ id, ring }) {
    const C0 = data.ents[id]?.components;
    if (!C0?.drawing) return false;
    const k = scaleIn(partMat(C0));
    // a px under its walls, so no seam shows between
    const grown = unite([ring], strokeOutline([...ring, ring[0]], 2 / k, 0.3 / k));
    const outer = grown[0] && simplifyRing(grown[0][0], 0.45 / k);
    if (!outer || outer.length < 3) return false;
    const C = structuredClone(C0), { name, asset } = ownDrawing(id, C);
    const face = faceFrom([outer], readBrush().color, uid('face'));
    if (!asset.content.layers.length) asset.content.layers.push({ id: uid('layer'), faces: [] });
    (asset.content.layers[0].faces ||= []).unshift(face);
    addContour(C, face, facesOfAsset(asset).map(x => x.face), pageK(partMat(C0)));
    return write({ [id]: C }, T('Fill a shape'), null, { [name]: asset });
  }
  // the Fill tool: a drawn shape takes the brush colour; an empty space closed in by shapes is filled
  function fillAt(px, reach) {
    flushNudge();
    if (!sync()) return;
    let hit = colourAt(px, 0), hole = null;
    if (!hit) { hole = holeAt(px); if (!hole) hit = colourAt(px, reach); }
    if (hole) { if (fillHole(hole)) api.coloured?.(); return; }
    if (!hit) return;
    if (hit.kind !== 'face') return api.note?.('Fill colours what is drawn by hand. A box or a circle has its colour in its panel.');
    if (!data.ents[hit.id]) return api.note?.('This shape is inside a copy. Go into the copy to change it.');
    if (stuck(hit.id)) return api.note?.('This part is locked while editing.');
    recolor(hit.id, hit.l, hit.f, readBrush().color);
    api.coloured?.();
  }
  // the brush takes the colour at a point, read from the scene itself
  function takeColour(color) {
    keepBrush({ color: color.map(v => Math.max(0, Math.min(1, Math.round(num(v, 0) * 10000) / 10000))) });
    api.brushed?.();
  }
  function pickAt(px, reach) {
    if (!sync()) return;
    const hit = colourAt(px, reach);
    if (!hit) return api.note?.('No colour to pick there: click a drawn shape or a filled part.');
    takeColour(hit.color);
    api.picked?.(hit.color);
  }
  // Fill and Pick: the click is where the pointer is let go
  function pointDown(e, run) {
    if (gesture) return;
    const reach = e.pointerType === 'mouse' ? 6 : 14, px = localPx(e);
    begin(e, { move() {}, up(q) { run(dist(q, px) < 12 ? px : q, reach); } });
  }

  /* ----- painted mass: its solid (js/draw-pen.js massSolids) ----- */

  const zoom = () => (api.view?.() || [1])[0] || 1;
  const pageK = m => scaleIn(m) / zoom(); // px at zoom 1 to the unit of a frame
  const ccw = r => (areaOf(r) < 0 ? [...r].reverse() : r);
  // some faces as rings that wind right: outlines one way round, holes the other
  const flatOf = faces => faces.flatMap(f => unite(faceContours(f)).flat());
  // painted, or left with a hole, at some time (face.paint): its solid is kept as one mass
  const paintedPart = C => Boolean(C.drawing) && facesOfAsset(assetOf(C.drawing.asset)).some(x => x.face.paint);
  // the solid contours as areas, in the part's frame; one made from a face that has not changed is that face's edge
  const solidAreas = (comp, faces) => contourList(comp).map(r => {
    const ring = inPart(comp, r), f = faces.find(f => faceContours(f).length === 1 && sameRing(ring, colliderFromFace(f)));
    return ccw(f ? faceContours(f)[0] : ring);
  });
  function putSolid(C, rings) { // rings in the part's frame
    if (!rings.length) return void delete C.polygon;
    C.polygon = { ...C.polygon };
    putContours(C.polygon, rings.map(r => toComp(C.polygon, r)));
  }
  // more mass into a part's solid (a part that runs into nothing, or collides as some other shape, stays so)
  function addSolid(C, shapes, faces, k) {
    if (!C.polygon && !(C.collision && !collidersOf(C).length && !C.line)) return;
    const was = C.polygon?.points ? solidAreas(C.polygon, faces) : [];
    putSolid(C, massSolids(unite([...was, ...shapes.flat()]), k));
  }

  /* ----- the paint brush ----- */

  let ghost = null; // the live stroke
  // the pointer's path (screen px, with its pressure) → the outline of the stroke, on screen
  function paintedOutline(path, pen) {
    const z = zoom(), o = path[0];
    const ring = paintRing(path.map(p => [(p.x - o.x) / z, (p.y - o.y) / z, p.p]), readPaint(), pen, getStroke);
    return ring && ring.map(p => ({ x: o.x + p.x * z, y: o.y + p.y * z }));
  }
  function showPaint(ring, color, alpha) {
    if (!ring) { ghost?.remove(); ghost = null; return; }
    if (!ghost?.isConnected) { showDraft(null); ghost = el('path', 'dx-paint'); draftLayer.appendChild(ghost); }
    const rgb = `rgb(${color.slice(0, 3).map(v => Math.round(v * 255)).join(' ')})`;
    // (in the ink look a face is drawn as its edge, so the live stroke is too)
    const ink = api.inkLook?.();
    ghost.style.fill = ink ? 'none' : rgb;
    ghost.style.stroke = ink || 'none';
    ghost.style.strokeWidth = ink ? '1.2px' : '0';
    ghost.style.opacity = color[3] * alpha;
    const shapes = ink ? unite([ring], [], { minArea: 4, minWidth: 0.5 }).flat() : [ring];
    ghost.setAttribute('d', shapes.map(r => pathOf(r, true)).join(''));
  }
  // one stroke of the brush; with Shift, or a pen's eraser end, it rubs out with the brush's size
  function paintDown(e) {
    if (gesture) return;
    const pen = e.pointerType === 'pen', rub = e.shiftKey || (pen && (e.button === 5 || (e.buttons & 32) !== 0));
    const press = ev => (pen && ev.pressure > 0 ? ev.pressure : 0.5);
    const path = [{ ...localPx(e), p: press(e) }], set = readPaint(), colour = readBrush().color;
    const own = rub ? oneDrawing() : null, only = own && faceAt(path[0], 6, own) ? own : null;
    // (once a frame: a long stroke's outline is worked out from its start each time)
    let frame = 0;
    const draw_ = () => { frame = 0; if (rub) showSwath(path, set.size * zoom()); else showPaint(paintedOutline(path, pen), colour, 1); };
    const show = () => { frame ||= requestAnimationFrame(draw_); };
    const take = (q, ev) => {
      for (const c of ev?.getCoalescedEvents?.() || []) path.push({ ...localPx(c), p: press(c) });
      path.push({ ...q, p: press(ev) || 0.5 });
    };
    const clear = () => { cancelAnimationFrame(frame); showPaint(null); showSwath(null); };
    begin(e, {
      move(q, ev) { take(q, ev); show(); },
      up(q, ev, went) {
        // (a pen lifting presses nothing: the last point keeps what it had)
        if (went) path.push({ ...q, p: path[path.length - 1].p });
        clear();
        if (!sync()) return;
        if (rub) rubOut(path, only, set.size * zoom());
        else paintStroke(path, pen, colour);
      },
      cancel: clear
    });
    showDraft(null);
    draw_();
  }
  // where a stroke goes: onto the first drawn part it touched, else a part of its own
  function paintStroke(path, pen, colour) {
    const ring = paintedOutline(path, pen);
    if (!ring) return;
    const radius = readPaint().size * zoom() / 2;
    const along = [path[0]];
    for (const p of path) if (dist(p, along[along.length - 1]) >= Math.max(3, radius / 2)) along.push(p);
    const found = [];
    const drawn = Object.entries(data.ents).map(([id, e], i) => ({ id, i, C: e.components }))
      .filter(x => x.C.drawing && x.C.transform && !stuck(x.id) && x.C.graphic?.visible !== false)
      .sort((a, b) => orderOf(b.C) - orderOf(a.C) || b.i - a.i);
    for (const { id, C } of drawn) {
      const m = partMat(C), k = scaleIn(m), back = matInvert(m), local = p => apply(back, p);
      const mass = unite([ring.map(local)], [], { minArea: (2 / k) ** 2, minWidth: 0.5 / k });
      if (!mass.length) continue;
      const stroke = faceFrom(mass.flat(), colour, ''), box = penBounds(mass.flat().flat());
      const hit = facesOfAsset(data.assets[C.drawing.asset]).map(x => x.face).filter(face => {
        const b = penBounds(face.area.points);
        if (b.x1 + 1 / k < box.x0 || b.x0 - 1 / k > box.x1 || b.y1 + 1 / k < box.y0 || b.y0 - 1 / k > box.y1) return false;
        if (sameColour(face.color, colour)) return touching(stroke, face, 1 / k);
        const a = unite(flatOf([face])), u = unite([...mass.flat(), ...a.flat()]); // another colour: over it, not beside it
        return areaOfShape(mass) + areaOfShape(a) - areaOfShape(u) > (3 / k) ** 2;
      });
      if (!hit.length) continue;
      const first = along.findIndex(p => farFrom(local(p), hit) <= (radius + 1) / k);
      found.push({ id, first: first < 0 ? along.length : first });
    }
    found.sort((a, b) => a.first - b.first); // (equal: the topmost)
    return found.length ? paintOn(found[0].id, ring, colour) : paintPart(ring, colour);
  }
  const paintFaces = (shapes, colour, origin) => shapes.map(shape => ({ ...faceFrom(shape, colour, uid('face'), origin), paint: true }));
  function paintPart(ring, colour) {
    const k = pxPerMetre(), shapes = unite([ring.map(toWorld)], [], { minArea: (2 / k) ** 2, minWidth: 0.5 / k });
    if (!shapes.length) return;
    const b = penBounds(shapes.flat(2)), centre = rpt({ x: b.cx, y: b.cy }), asset = uid('drawing');
    const local = shapes.map(shape => shape.map(r => r.map(p => sub(p, centre))));
    const C = { transform: at(centre), drawing: { ...drawComponentDefault('drawing'), asset }, ...base(['graphic', 'dynamicBody', 'collision']) };
    putSolid(C, massSolids(local, k / zoom()));
    const orders = Object.values(data.all).map(x => x.components).filter(isDrawn).map(orderOf);
    if (orders.length) C.graphic.order = Math.max(...orders) + 1;
    const faces = paintFaces(local, colour), made = drawingAsset(faces[0], uid('layer'));
    made.content.layers[0].faces = faces;
    write({ [freshId(data.ents, 'drawing')]: C }, T('Paint'), [], { [asset]: made });
  }
  // onto a part: joined to the shapes of its colour it overlaps, and on top of what it has
  function paintOn(id, ring, colour) {
    const C0 = data.ents[id].components, m = partMat(C0), k = scaleIn(m), back = matInvert(m);
    const mass = unite([ring.map(p => apply(back, p))], [], { minArea: (2 / k) ** 2, minWidth: 0.5 / k });
    const C = structuredClone(C0), { name, asset } = ownDrawing(id, C);
    const faces = facesOfAsset(asset).map(x => x.face), stroke = faceFrom(mass.flat(), colour, '');
    // (not one with another colour over it: joined on top it would hide that)
    const join = faces.filter((face, i) => sameColour(face.color, colour) && touching(stroke, face, 1 / k)
      && !faces.slice(i + 1).some(over => !sameColour(over.color, colour) && touching(face, over, 0)));
    const united = join.length ? unite([...mass.flat(), ...flatOf(join)], [], { minArea: (2 / k) ** 2, minWidth: 0.5 / k }) : mass;
    const made = united.map((shape, i) => {
      const face = { ...(i ? {} : join[0]), ...faceFrom(shape, i || !join.length ? colour : join[0].color, i || !join.length ? uid('face') : join[0].id), paint: true };
      delete face.spine; delete face.nodes;
      return face;
    });
    for (const layer of asset.content.layers) layer.faces = (layer.faces || []).filter(f => !join.includes(f));
    if (!asset.content.layers.length) asset.content.layers.push({ id: uid('layer'), faces: [] });
    asset.content.layers[asset.content.layers.length - 1].faces.push(...made);
    addSolid(C, mass, faces, k / zoom());
    write({ [id]: C }, T('Paint'), null, { [name]: asset });
  }

  /* ----- merging ----- */

  const MERGE_PLAIN = ['transform', 'drawing', 'graphic', 'polygon', 'box', 'capsule', 'circle', 'dynamicBody', 'collision'];
  const sameColour = (a, b) => [0, 1, 2, 3].every(i => Math.abs(num(a?.[i], 1) - num(b?.[i], 1)) < 0.003);
  const stable = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
  const canMerge = ids => Boolean(data && ids.length && ids.every(id => data.ents[id]?.components.drawing && data.ents[id].components.transform));
  // why these parts cannot become one without losing something, or null
  function mergeRefusal(ids, base) {
    const all = data.ents, B = all[base].components;
    const full = (name, c) => stable(c === undefined ? null : { ...drawComponentDefault(name), ...c });
    const solid = C => collidersOf(C).length > 0 || Boolean(C.line);
    if (ids.length > 1 && (B.sensor || B.rope || B.line || B.instance)) return 'These cannot be merged: one of them is a sensor, a rope or a line.';
    for (const id of ids) {
      if (id === base) continue;
      const C = all[id].components;
      if (Object.keys(C).some(n => !MERGE_PLAIN.includes(n))) return 'Only one of them can have things of its own (a button, a sensor, a sound…). Nothing was merged.';
      if (Boolean(C.dynamicBody) !== Boolean(B.dynamicBody)) return 'One of them moves and another stands still. Make them alike first.';
      if (Boolean(C.collision) !== Boolean(B.collision) || solid(C) !== solid(B)) return 'One of them is solid and another is not. Make them alike first.';
      const g = X => stable({ visible: X.graphic?.visible !== false, opacity: num(X.graphic?.opacity, 1), tint: X.graphic?.tint || [1, 1, 1, 1] });
      if (full('dynamicBody', C.dynamicBody) !== full('dynamicBody', B.dynamicBody) || full('collision', C.collision) !== full('collision', B.collision) || g(C) !== g(B)
        || num(C.polygon?.radius) !== num(B.polygon?.radius)) return 'They are not set up alike (weight, grip, layers or see-through). Make them alike first.';
    }
    const chosen = new Set(ids);
    for (const [other, e] of Object.entries(all)) {
      const C = e.components;
      const pinned = (C.pinJoint?.parts || []).filter(p => chosen.has(p.body)).length;
      const ends = Object.keys(ENDS).filter(n => C[n]).map(n => ENDS[n].filter(k => chosen.has(C[n][k])).length);
      if (pinned > 1 || ends.some(n => n > 1)) return 'Two of them are joined to each other. Take that joint away first.';
      for (const id of ids) {
        if (id === base || id === other) continue;
        const swapped = renameDrawEntities(Object.fromEntries(Object.entries(all).map(([k, v]) => [k, { ...v, id: k }])), x => (x === id ? '~gone' : x))[other === id ? '~gone' : other];
        // (joints by their ends, pushes and a camera's follow are carried over; anything else aimed at it cannot be)
        if (Object.keys(C).some(n => !['pinJoint', 'link', 'forceSource', 'follow'].includes(n) && stable(swapped.components[n]) !== stable(C[n]))) return 'Something else in the scene is aimed at one of them, and it would be lost.';
      }
    }
    for (const e of Object.values(all)) if (e.components.instance && outsideRefs(data.scenes, e.components.instance).some(x => x !== base && ids.includes(x))) return 'A wire into a copy comes from one of them, and it would be lost.';
    for (const scene of Object.values(data.scenes)) for (const e of Object.values(scene?.entities || {})) {
      const inst = e.components?.instance;
      if (inst?.scene === data.scene && ids.some(id => id !== base && inst.overrides?.[id])) return 'A copy of this scene changes one of them, and that would be lost.';
    }
    return null;
  }
  // several drawn parts become one, and shapes of one colour that overlap become one shape
  function merge(wanted) {
    flushNudge(); endGesture();
    if (!sync()) return false;
    const ids = wanted.filter(id => data.ents[id]);
    if (!canMerge(ids)) return false;
    if (ids.some(stuck)) { api.note?.('A locked part is among them. Unlock it first.'); return false; }
    const order = Object.keys(data.ents);
    ids.sort((a, b) => orderOf(data.ents[a].components) - orderOf(data.ents[b].components) || order.indexOf(a) - order.indexOf(b));
    const own = id => Object.keys(data.ents[id].components).some(n => !MERGE_PLAIN.includes(n));
    const base = ids.find(own) ?? ids[ids.length - 1], B = data.ents[base].components;
    const why = mergeRefusal(ids, base);
    if (why) { api.note?.(why); return false; }
    const back = matInvert(localMat(B)), into = id => matMul(back, localMat(data.ents[id].components));
    const k = scaleIn(partMat(B)), layers = [], faces = [], rings = [];
    let hasCollider = false;
    for (const id of ids) {
      const C = data.ents[id].components, m = id === base ? null : into(id), at = p => (m ? rpt(apply(m, p)) : p);
      const mine = [];
      for (const layer of data.assets[C.drawing.asset]?.content?.layers || []) {
        const l = { ...structuredClone(layer), faces: [] };
        if (layers.some(x => x.id === l.id)) l.id = uid('layer');
        layers.push(l);
        for (const face of layer.faces || []) {
          const f = structuredClone(face);
          if (faces.some(x => x.face.id === f.id)) f.id = uid('face');
          if (m) { f.area.points = f.area.points.map(at); if (f.spine) f.spine = f.spine.map(at); }
          const x = { face: f, layer: l, own: outlineOf(face), contours: [] };
          faces.push(x); mine.push(x);
        }
      }
      // its solid outlines, in the new frame; each face's own is noted
      for (const name of collidersOf(C)) {
        hasCollider = true;
        for (const r of name === 'polygon' ? contourList(C.polygon).map(r => inPart(C.polygon, r)) : colliderRings(name, C[name]).map(x => x.pts)) {
          const ring = { pts: r.map(at), used: true };
          rings.push(ring);
          const x = name === 'polygon' && (mine.find(x => !x.contours.length && sameRing(r, x.own)) || mine.find(x => !x.contours.length && owns(x.face, r)));
          if (x) x.contours.push(ring);
        }
      }
    }
    // shapes of one colour that overlap become one, where the lowest of them was (what was drawn over stays over)
    let joined = false;
    const opts = { minArea: (2 / k) ** 2, minWidth: 0.5 / k };
    const apart = (p, q) => p.x1 < q.x0 || p.x0 > q.x1 || p.y1 < q.y0 || p.y0 > q.y1;
    const boxOfFace = x => (x.box ||= penBounds(x.face.area.points));
    for (let i = 0; i < faces.length; i++) {
      for (let j = i + 1; j < faces.length; j++) {
        const a = faces[i], b = faces[j];
        if (!sameColour(a.face.color, b.face.color) || apart(boxOfFace(a), boxOfFace(b))) continue;
        const ra = faceContours(a.face), rb = faceContours(b.face), one = unite(ra), two = unite(rb), both = unite(ra, rb, opts);
        if (areaOfShape(one) + areaOfShape(two) - areaOfShape(both) < (1 / k) ** 2 || both.length >= one.length + two.length) continue;
        const pieces = both.map((piece, n) => ({ ...a.face, ...faceFrom(piece, a.face.color, n ? uid('face') : a.face.id), ...(b.face.paint ? { paint: true } : {}), spine: undefined }));
        for (const p of pieces) { delete p.spine; delete p.nodes; }
        const had = a.contours.length || b.contours.length;
        for (const r of [...a.contours, ...b.contours]) r.used = false;
        const made = pieces.map(f => {
          const x = { face: f, layer: a.layer, own: outlineOf(f), contours: [] };
          if (had && x.own.length >= 3) { const ring = { pts: x.own, used: true }; rings.push(ring); x.contours.push(ring); }
          return x;
        });
        faces.splice(j, 1);
        faces.splice(i, 1, ...made);
        joined = true;
        j = i; // the grown shape is tried against all that follow
      }
    }
    if (ids.length === 1 && !joined) { api.note?.('No shapes of one colour overlap here: there is nothing to merge.'); return false; }
    for (const x of faces) x.layer.faces.push(x.face);
    const changes = {}, C = structuredClone(B), { name, asset } = ownDrawing(base, C);
    asset.content.layers = layers.filter(l => l.faces.length);
    let kept = rings.filter(r => r.used);
    if (hasCollider && faces.some(x => x.face.paint || faceContours(x.face).length > 1)) { // a mass: one solid, cut round its holes
      const areas = rings.map(r => { const x = faces.find(x => sameRing(r.pts, x.own)); return ccw(x ? faceContours(x.face)[0] : r.pts); });
      const made = faces.filter(x => x.contours.length).map(x => x.face);
      kept = massSolids(unite([...areas, ...flatOf(made)]), pageK(partMat(B))).map(pts => ({ pts }));
      for (const x of faces) if (faceContours(x.face).length > 1) x.face.paint = true;
    }
    if (hasCollider && kept.length) {
      const comp = { ...(B.polygon || {}) };
      delete comp.offset; delete comp.rotation;
      putContours(comp, kept.map(r => r.pts.map(rpt)));
      for (const n of SOLIDS) delete C[n];
      C.polygon = comp;
    }
    if (C.graphic) C.graphic.order = Math.max(...ids.map(id => orderOf(data.ents[id].components)));
    changes[base] = C;
    for (const id of ids) if (id !== base) changes[id] = null;
    carryJoints(changes, ids, base, into);
    return write(changes, T('Merge shapes'), [base], { [name]: asset });
  }
  // what hung on the parts that went hangs on the one that stays, at the same places
  function carryJoints(changes, ids, base, into) {
    const B = data.ents[base].components, gone = new Set(ids.filter(id => id !== base)), turnOfPart = id => num(data.ents[id].components.transform.rotation);
    const moveAt = (id, at) => rpt(apply(into(id), pt(at)));
    for (const [other, e] of Object.entries(data.ents)) {
      if (gone.has(other)) continue;
      const C = structuredClone(changes[other] || e.components);
      let changed = false;
      for (const p of C.pinJoint?.parts || []) {
        if (!gone.has(p.body)) continue;
        if (p.at !== undefined || p.angle === undefined) p.at = moveAt(p.body, p.at);
        p.angle = rd(wrap(num(p.angle) + turnOfPart(p.body) - turnOfPart(base)));
        p.body = base; changed = true;
      }
      if (C.link) for (const end of ['a', 'b']) if (gone.has(C.link[end])) { C.link[`${end}At`] = moveAt(C.link[end], C.link[`${end}At`]); C.link[end] = base; changed = true; }
      if (C.follow && gone.has(C.follow.target)) { C.follow.at = moveAt(C.follow.target, C.follow.at); C.follow.target = base; changed = true; }
      const fs = C.forceSource;
      if (fs && (gone.has(fs.target) || (fs.target === base && ids.length > 1))) {
        const tail = forceTail(e.components.forceSource), now = changes[base], t = B.transform;
        if (fs.space === 'local' && fs.force) fs.force = rpt(rot(pt(fs.force), turnOfPart(fs.target) - turnOfPart(base)));
        fs.at = rpt(mul(sub(rot(sub(tail, pt(t.pos)), -num(t.rotation)), massCentre(now)), 1 / (scaleOf(now) || 1)));
        fs.target = base; changed = true;
      }
      if (changed) changes[other] = C;
    }
  }

  // one face's colour, from the panel
  function recolor(id, l, f, color) {
    flushNudge(); endGesture();
    if (!sync() || !data.ents[id]?.components.drawing) return;
    const C = structuredClone(data.ents[id].components), { name, asset } = ownDrawing(id, C);
    const face = asset.content.layers[l]?.faces?.[f];
    if (!face || JSON.stringify(face.color) === JSON.stringify(color)) return;
    face.color = [...color];
    write({ [id]: C }, T('Face colour'), null, { [name]: asset });
  }
  // drawing by hand goes onto the one drawing chosen, else it makes a new part: told again when the choice changes
  function aimPen(changed) {
    if (armedKind !== 'drawing' && armedKind !== 'draw-on') return;
    const id = oneDrawing(), on = changed || (armedKind === 'draw-on' && penId !== id) ? Boolean(id) : armedKind === 'draw-on';
    penId = on ? id : null;
    if (on === (armedKind === 'draw-on')) return;
    armedKind = on ? 'draw-on' : 'drawing';
    api.onArm(armedKind);
  }

  function createDown(e) {
    const px = localPx(e), kind = armedKind;
    if (kind === 'erase') return eraseDown(e);
    // Alt (Option) with Draw or Fill: this one click picks a colour
    if (kind === 'pick' || (e.altKey && (kind === 'fill' || kind === 'drawing' || kind === 'draw-on' || kind === 'brush'))) return pointDown(e, pickAt);
    if (kind === 'fill') return pointDown(e, fillAt);
    if (kind === 'brush') return paintDown(e);
    if (PEN.includes(kind)) return penDown(e);
    if (kind === 'point') return finish({ transform: at(toWorld(px)) }, kind);
    if (kind === 'pin') { if (makePin(px, bodiesAt(px))) disarm(); else api.note?.('A pin needs a part under it: click on one, or where two overlap.'); return; }
    if (kind === 'link') {
      const id = linkable(px);
      if (!id) { api.note?.('A link goes from one part to another: click on a part.'); return; }
      if (!shape) {
        shape = { a: id, pts: [screen(pt(comps(id).transform.pos))] };
        nodes.get(topOf(id))?.g.classList.add('dx-picked');
        runPreview(px);
      } else if (id !== shape.a && comps(shape.a)) makeLink(shape.a, id);
      return;
    }
    if (CORNERED[kind]) {
      const double = lastDown && e.timeStamp - lastDown.t < DOUBLE_MS && dist(lastDown.px, px) < 6;
      lastDown = { t: e.timeStamp, px };
      if (!shape) shape = { pts: [] };
      if (kind === 'polygon' && shape.pts.length >= 3 && dist(px, shape.pts[0]) < 8) return finishRun();
      if (double && shape.pts.length >= CORNERED[kind]) return finishRun();
      if (!shape.pts.length || dist(px, shape.pts[shape.pts.length - 1]) >= DRAG_PX) shape.pts.push(px);
      runPreview(px);
      // a drag lays the next corner where it ends; a first one is a whole line or rope (Shift: level or upright)
      // (one begun from the page's menu has its first corner already: a drag then lays a line of its own instead)
      const seed = kind !== 'polygon' && shape.seed && shape.pts.length === 2 ? shape.pts[0] : null;
      const first = shape.pts.length === 1 || Boolean(seed);
      shape.seed = false;
      const end = (q, ev) => (!ev?.shiftKey ? q : Math.abs(q.x - px.x) >= Math.abs(q.y - px.y) ? { x: q.x, y: px.y } : { x: px.x, y: q.y });
      return begin(e, {
        move(q, ev) {
          if (seed && shape) shape.pts = dist(q, px) < 12 ? [seed, px] : [px];
          runPreview(end(q, ev));
        },
        up(q, ev, went) {
          if (!went || !shape || dist(q, px) < 12) return;
          shape.pts.push(end(q, ev));
          if (first && kind !== 'polygon') finishRun(); else runPreview();
        }
      });
    }
    begin(e, {
      move(q) { showDraft(ringsPx(sizedShape(kind, px, q)).map(r => pathOf(r.pts, r.closed)).join('')); },
      up(q) { showDraft(null); if (sync()) finish(sizedShape(kind, px, q), kind); },
      cancel() { showDraft(null); }
    });
  }

  function disarm(tell = true) {
    if (!armedKind) return;
    armedKind = null;
    penId = null;
    shape = null;
    lastDown = null;
    showDraft(null);
    root.classList.remove('dx-armed', 'dx-pen', 'dx-eraser', 'dx-fill', 'dx-pick', 'dx-brush');
    for (const node of nodes.values()) node.g.classList.remove('dx-picked');
    if (data) drawHandles();
    if (tell) api.onArm(null);
  }
  function arm(kind) {
    endGesture();
    flushNudge();
    disarm(false);
    endPick(null);
    endCarry(false);
    if (!kind || !KINDS.includes(kind) || !active) return;
    const there = sync(), on = kind === 'draw-on' && there ? oneDrawing() : null;
    armedKind = kind === 'draw-on' && !on ? 'drawing' : kind;
    penId = on;
    root.classList.add('dx-armed');
    root.classList.toggle('dx-pen', armedKind === 'drawing' || armedKind === 'draw-on');
    root.classList.toggle('dx-eraser', armedKind === 'erase');
    for (const k of ['fill', 'pick', 'brush']) root.classList.toggle(`dx-${k}`, armedKind === k);
    if (there) drawHandles();
    if (armedKind !== kind) api.onArm(armedKind);
  }

  /* ----- picking a part for someone else ----- */

  function endPick(id) {
    const p = picking;
    if (!p) return;
    picking = null;
    root.classList.remove('dx-picking');
    if (p.copy && data) drawHandles();
    p.done(id);
  }
  // copy: the pick is one of that copy's parts (its id, 'copy/part')
  function pickPart(filter, done, copy) {
    api.wake?.(); // these tools are off while the scene plays
    disarm();
    endCarry();
    endPick(null);
    picking = { filter, done, copy };
    root.classList.add('dx-picking');
    if (copy && active && sync()) drawHandles();
  }

  /* ----- pointer ----- */

  // follows one pointer until it lifts; `move` and `up` only hear of it once it has gone 3 px.
  // Shift or Alt going down or up during the drag is heard as a move where the pointer stands.
  function begin(e, g) {
    const start = localPx(e);
    let went = false, at = start;
    const onMove = ev => {
      if (ev.pointerId !== e.pointerId) return;
      const q = localPx(ev);
      if (!went && dist(q, start) < DRAG_PX) return;
      went = true; at = q;
      root.classList.add('dx-dragging');
      if (data) g.move(q, ev);
    };
    const onMods = ev => {
      if (!['Shift', 'Alt', 'Control', 'Meta'].includes(ev.key)) return;
      ev.preventDefault();
      if (went && data) g.move(at, ev);
    };
    const stop = () => {
      root.classList.remove('dx-dragging');
      window.removeEventListener('keydown', onMods, true);
      window.removeEventListener('keyup', onMods, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onCancel, true);
      gesture = null;
      endShow();
    };
    const onUp = ev => {
      if (ev.pointerId !== e.pointerId) return;
      stop();
      const q = localPx(ev);
      g.up(went ? q : start, ev, went); // without a drag it is a click, at the point pressed
    };
    const onCancel = () => { stop(); g.cancel?.(); };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    window.addEventListener('keydown', onMods, true);
    window.addEventListener('keyup', onMods, true);
    gesture = { cancel: onCancel };
  }
  function endGesture() { gesture?.cancel(); }

  // a drag that previews `make(point)` and writes it on release, or what `settle(point)` says instead (null: nothing)
  function drag(e, ids, make, name, settle) {
    const seen = data;
    let last = null;
    begin(e, {
      move(q, ev) { if (data !== seen) return; last = make(q, ev); preview(last); },
      up(q, ev, went) {
        if (!went || !last) return;
        const now = readScene();
        const changes = now && sync() && data.ents === seen.ents && (settle ? settle(q) : last);
        if (!changes || !write(changes, typeof name === 'function' ? name() : name, undefined, changes.assets)) restore(ids);
      },
      cancel() { if (data === seen) restore(ids); }
    });
  }

  // a line pulled from a handle onto a part: find(point) names the part it would land on; click: a press that never moved
  function pullTo(e, start, find, drop, click) {
    const seen = data;
    let over = null;
    const mark = id => {
      const node = id ? nodes.get(topOf(id)) : null;
      if (node === over) return;
      over?.g.classList.remove('dx-picked', 'dx-over');
      over = node;
      over?.g.classList.add('dx-picked', 'dx-over');
    };
    const clear = () => { mark(null); showDraft(null); };
    begin(e, {
      move(q) { if (data !== seen) return; mark(find(q)); showDraft(pathOf([start, q]) + ringD(q, 4.5)); },
      up(q, ev, went) {
        clear();
        if (!went || dist(q, localPx(e)) < 12) return click?.();
        if (readScene() && sync() && data.ents === seen.ents) drop(q, ev);
      },
      cancel: clear
    });
  }

  /* ----- arranging: where parts are, what a drag snaps to, lining up ----- */

  const dotBox = p => ({ x0: p.x, x1: p.x, y0: p.y, y1: p.y });
  // the room a part takes on the page, as it is seen (null: it has none of its own: the camera, joints between parts)
  function boxOf(C) {
    if (!C || C.viewport || C.link || C.angle || C.pointOnLine) return null;
    if (C.pinJoint) { const w = pinPoint(C); return w && dotBox(screen(w)); }
    if (C.rope) return boundsOf(ropeRun(C).map(screen));
    if (C.drawing) {
      const m = partMat(C), b = boundsOf(facesOfAsset(data.assets[C.drawing.asset]).flatMap(x => (x.face.area?.points || []).map(p => apply(m, p))));
      if (b) return b;
    }
    if (collidersOf(C).length || C.line) return boundsOf(ringsPx(C, false).flatMap(r => r.pts));
    if (C.forceSource && !C.transform && !C.forceSource.target) return dotBox(screen(pt(C.forceSource.at)));
    return C.transform ? dotBox(screen(pt(C.transform.pos))) : null;
  }
  function partBox(id) {
    const C = data.ents[id]?.components;
    if (C?.instance && !C.transform) return union(partsOfCopy(id, C).filter(([m, P]) => !P.instance && !hidden(m)).map(([, P]) => boxOf(P))) || dotBox(screen(pt(C.instance.at)));
    return boxOf(C);
  }
  // what a drag of `ids` can snap: their box together, and every other part's (and the page's middle) to snap to.
  // copy: the parts stay and copies are dragged, so they are targets themselves
  function snapPlan(ids, copy) {
    const moving = new Set(copy ? [] : [...ids, ...Object.keys(moved(ids, offset(1)))]);
    const targets = [];
    for (const id of Object.keys(data.ents)) {
      const C = data.ents[id].components;
      // (a pin on a part that is moving moves with it)
      if (moving.has(id) || hidden(id) || (C.pinJoint && bodiesOfPin(C).some(b => within(moving, b)))) continue;
      const b = partBox(id);
      if (b) targets.push(b);
    }
    const camera = data.own && Object.values(data.ents).find(e => e.components.viewport?.rect);
    const [zoom, , , , px, py] = api.view?.() || [1, 0, 0, 1, 0, 0];
    const mid = camera ? screen(pt(camera.components.viewport.rect.center)) : { x: data.W / 2 * zoom + px, y: shownH() / 2 * zoom + py };
    targets.push({ page: true, x0: mid.x - 1e4, x1: mid.x + 1e4, y0: mid.y - 1e4, y1: mid.y + 1e4 });
    const box = union(ids.map(partBox));
    return box && { box, targets };
  }
  function showGuides(guides) {
    if (!guides?.length) { guideLayer.replaceChildren(); return; }
    let node = guideLayer.firstChild;
    if (!node) { node = el('path', 'dx-snap'); guideLayer.appendChild(node); }
    node.setAttribute('d', guides.map(g => pathOf(g.axis === 'x' ? [{ x: g.at, y: g.from }, { x: g.at, y: g.to }] : [{ x: g.from, y: g.at }, { x: g.to, y: g.at }])).join(''));
  }

  // the chosen parts that lining up can move, each with its box
  function arrangeable() {
    const ids = selected.filter(id => data.ents[id] && !stuck(id)), set = new Set(ids);
    return ids.map(id => {
      const C = data.ents[id].components;
      // a pin on a chosen part goes with that part
      if (!(movable(C) || C.pinJoint) || C.viewport || (C.pinJoint && bodiesOfPin(C).some(b => within(set, b)))) return null;
      const box = partBox(id);
      return box && { id, box };
    }).filter(Boolean);
  }
  function line(how) {
    flushNudge(); endGesture();
    if (!sync()) return;
    const changes = {};
    for (const m of arrange(arrangeable(), how)) Object.assign(changes, moved([m.id], sub(toWorld({ x: m.dx, y: m.dy }), toWorld({ x: 0, y: 0 }))));
    write(changes, T(ALIGNS.find(a => a[0] === how)[1]));
  }

  // moving the chosen parts: Shift keeps to the horizontal or the vertical, Alt drags copies and leaves them
  // click: what a press that never moved does
  function dragParts(e, ids, name, click) {
    const seen = data, from = localPx(e), start = toWorld(from), plans = {};
    let last = null;
    begin(e, {
      move(q, ev) {
        if (data !== seen) return;
        let v = sub(q, from);
        const axes = { x: true, y: true };
        if (ev.shiftKey) { axes.x = Math.abs(v.x) >= Math.abs(v.y); axes.y = !axes.x; v = axes.x ? { x: v.x, y: 0 } : { x: 0, y: v.y }; }
        // Ctrl (Cmd) held: the other way round from the toolbar's snapping toggle
        let guides = null;
        if (Boolean(api.snapping?.()) !== Boolean(ev.ctrlKey || ev.metaKey)) {
          const k = ev.altKey ? 'copy' : 'move';
          const plan = k in plans ? plans[k] : (plans[k] = snapPlan(ids, ev.altKey));
          if (plan) {
            const b = plan.box, snap = snapMove({ x0: b.x0 + v.x, x1: b.x1 + v.x, y0: b.y0 + v.y, y1: b.y1 + v.y }, plan.targets, e.pointerType === 'touch' ? SNAP_TOUCH_PX : SNAP_PX, axes);
            v = { x: v.x + snap.dx, y: v.y + snap.dy };
            guides = snap.guides;
          }
        }
        showGuides(guides);
        last = { by: sub(toWorld(add(from, v)), start), copy: ev.altKey };
        handleLayer.style.display = 'none';
        // the picture itself goes with the pointer: a faint one stays where it was taken (with Alt, the part itself)
        const changes = moved(ids, last.by);
        api.drag?.({ move: drawnIds(last.copy ? ids : Object.keys(changes)), by: v, ghost: last.copy ? 1 : GHOST });
        if (!last.copy) { showDraft(null); preview({}); preview(changes); return; }
        restore(ids);
        const c = copies(ids, last.by);
        showDraft(c.ids.map(id => describe(id, c.changes)?.d || '').join(''));
      },
      up(q, ev, went) {
        showDraft(null);
        showGuides(null);
        if (!went) return click?.();
        if (!last) return;
        if (!readScene() || !sync() || data.ents !== seen.ents) return restore(ids);
        if (!last.copy) { if (!write(moved(ids, last.by), name)) restore(ids); return; }
        const c = copies(ids, last.by);
        if (!write(c.changes, T('Duplicate'), c.ids)) restore(ids);
      },
      cancel() { showDraft(null); showGuides(null); if (data === seen) restore(ids); }
    });
  }

  // A finger is wider than a dot, and a touch beside one falls on the part under it or on the page: for
  // anything but a mouse, the nearest dot within reach of the touch is the one meant.
  const TOUCH_REACH = 18;
  function nearHandle(e) {
    if (e.pointerType === 'mouse' || picking || (!selected.length && !api.allWires?.()) || !data) return null;
    const q = localPx(e);
    let best = null, least = TOUCH_REACH;
    // (a line is meant only where no dot is as near)
    for (const h of allHandles().list) { const d = h.p ? dist(h.p, q) + (h.kind === 'node' ? 7 : 0) : alongLine(q, h.line).d + 5; if (d < least) { least = d; best = h.key; } }
    return best;
  }
  // (a touch that misses the overlay altogether never reaches onDown: it is caught on its way to the page)
  // A press on the empty page starts a marquee (with a mouse or a pen: a finger there scrolls). It is left to
  // go on to the page, where a plain click does what it did. api.empty: false where the page has its own thing.
  function onNear(e) {
    watchHold(e);
    if (active && carry && !root.contains(e.target) && host.contains(e.target)) return dropCarry(e);
    // a press that opens a wire's menu: the page below must not let go of the part the wire shows with
    const asks = e.button === 2 || (e.button === 0 && e.ctrlKey), reach = e.pointerType === 'touch' ? 14 : asks ? 6 : 0;
    if (reach && active && !armedKind && !picking && host.contains(e.target) && !e.target.closest?.('.dx-part, .dx-handle') && sync() && (asks || !nearHandle(e)) && wireAt(localPx(e), reach)) {
      if (asks) e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!active || armedKind || e.button !== 0 || root.contains(e.target) || !host.contains(e.target) || !sync()) return;
    const key = e.pointerType === 'mouse' ? null : nearHandle(e);
    if (!key) {
      if (picking || (e.pointerType === 'touch' && (!e.isPrimary || getComputedStyle(e.target).touchAction !== 'none')) || (api.empty && !api.empty(e))) return;
      e.preventDefault(); // no text of the page is taken along
      flushNudge();
      endGesture();
      document.activeElement?.blur?.();
      marquee(e);
      return;
    }
    e.preventDefault(); e.stopPropagation();
    flushNudge();
    endGesture();
    document.activeElement?.blur?.();
    onHandle(e, key);
  }
  function onDown(e) {
    if (!active || !sync()) return;
    if (carry) return dropCarry(e);
    if (armedKind) {
      // (a pen's eraser end has a button of its own: the brush takes it)
      if (e.button !== 0 && !(armedKind === 'brush' && e.pointerType === 'pen' && e.button === 5)) return;
      e.preventDefault(); e.stopPropagation();
      document.activeElement?.blur?.();
      createDown(e);
      return;
    }
    const handle = e.target.closest?.('.dx-handle')?.dataset.key ?? nearHandle(e), part = e.target.closest?.('.dx-part');
    if (!handle && !part) return;
    e.preventDefault(); e.stopPropagation();
    if (e.button !== 0) return;
    flushNudge();
    endGesture();
    document.activeElement?.blur?.();
    if (picking) {
      if (picking.copy) return endPick(memberAt(picking.copy, localPx(e), e.pointerType === 'mouse' ? 6 : 14));
      for (const node of document.elementsFromPoint(e.clientX, e.clientY)) {
        const id = root.contains(node) && node.closest?.('.dx-part')?.dataset.id;
        if (id && !data.ents[id].components.instance && picking.filter(data.ents[id])) return endPick(id);
      }
      for (const { id } of bodiesAt(localPx(e))) if (picking.filter(data.all[id])) return endPick(id); // a part inside a copy
      return;
    }
    const px = localPx(e);
    if (handle) return onHandle(e, handle);
    const id = part.dataset.id;
    const double = lastDown && lastDown.id === id && e.timeStamp - lastDown.t < DOUBLE_MS && dist(lastDown.px, px) < 6;
    lastDown = { id, t: e.timeStamp, px };
    if (double && selected.length === 1 && selected[0] === id) {
      if (data.ents[id].components.instance && api.enter) { lastDown = null; return api.enter(id); }
      const spot = lineAt(data.ents[id].components, px);
      if (spot) { lastDown = null; return addNode(id, spot); }
      const edge = edgeAt(data.ents[id].components, px);
      if (edge) { lastDown = null; return addCorner(id, edge); }
    }
    // Shift adds at once; it takes a chosen part out only if the press never becomes a drag
    let out = false;
    if (e.shiftKey) {
      if (selected.includes(id)) out = true; else select([...selected, id]);
    } else if (!selected.includes(id)) select([id]);
    const ids = selected.filter(x => !stuck(x));
    dragParts(e, ids, ids.length === 1 && data.ents[id].components.pinJoint ? T('Move pin') : T('Move'),
      out ? () => select(selected.filter(x => x !== id)) : null);
  }

  function onHandle(e, key) {
    const id = selected[0];
    const h = allHandles().list.find(x => x.key === key);
    if (!h || (!id && h.kind !== 'wire-end')) return;
    if (h.kind === 'wire' || h.kind === 'wire-end') return dragWire(e, h);
    if (!data.ents[id]) return;
    const C = data.ents[id].components, px = localPx(e);
    if (h.ghost) return ghostDrag(e, id, h);
    if (h.kind === 'hold') return holdDrag(e, id, h);
    if (h.pull) return pullTo(e, h.pull.start, q => h.pull.find(q), h.pull.drop);
    if (h.drag) { // a value (see above): what it makes of the pointer is shown, and written when let go
      const make = h.drag(px);
      return drag(e, [id], make, make.step || h.step, make.settle);
    }
    // (a finger never taps quite still)
    const tap = run => begin(e, { move() {}, up(q) { if (dist(q, px) < 12) run(); } });
    if (h.kind === 'lock') return tap(() => toggle(id, 'dynamicBody', h.index));
    if (h.kind === 'wall' && e.pointerType === 'touch') return tap(() => setWall(id, h.index));
    if (h.kind === 'wall') return dragParts(e, [id], T('Move'), () => setWall(id, h.index));
    if (h.kind === 'bend' || h.kind === 'ray') return turnAbout(e, id, h);
    if (h.kind === 'frame') return sizeFrame(e, id, h);
    if (h.kind === 'side') {
      const other = pinParts(C)[1 - h.index]?.p.body, find = q => bodiesAt(q).find(b => b.id !== other) || null;
      return pullTo(e, h.centre, q => find(q)?.id, q => { const next = heldBy(id, h.index, find(q)); if (next) write(next, fieldName('pinJoint', 'parts[].body')); });
    }
    if (h.kind === 'set') {
      const find = q => bodiesAt(q).map(b => b.id).find(x => x !== id && data.ents[x]) || null, x = e.clientX, y = e.clientY;
      return pullTo(e, h.p, find, (q, ev) => { const to = find(q); if (to) passThrough(id, to, ev.clientX, ev.clientY); }, () => api.menu(x, y, [{ head: 'Collision set' }, ...setItems(id)]));
    }
    // the dot keeps its place under the pointer, however far off its middle it was taken
    const grab = sub(h.p, px);
    if (h.kind === 'follow') return drag(e, [id], q => followed(id, h, add(q, grab)), h.index === 'at' ? fieldName('follow', 'target') : fieldName('follow', 'frameAt'), q => followed(id, h, add(q, grab), true));
    if (h.kind === 'end') return drag(e, [id], q => looseEnd(id, h, add(q, grab)), T(END_MOVES[h.name]), q => droppedEnd(id, h, add(q, grab)));
    if (h.kind === 'turn') {
      const o = screen(pt(C.transform ? C.transform.pos : C.instance.at)), was = num((C.transform || C.instance).rotation);
      const angle = q => Math.atan2(o.y - q.y, q.x - o.x) * RAD, from = angle(px);
      return drag(e, [id], (q, ev) => {
        let a = was + wrap(angle(q) - from);
        if (ev.shiftKey) a = Math.round(a / 15) * 15;
        return turned(id, a);
      }, T('Turn'));
    }
    if (h.kind === 'size') {
      const o = screen(pt(C.transform.pos)), from = Math.max(4, dist(o, px));
      return drag(e, [id], q => scaled(id, dist(o, q) / from), T('Resize'));
    }
    if (h.kind === 'node') return drag(e, [id], q => nodeMoved(id, h, add(q, grab)), T('Move line point'));
    drag(e, [id], q => (h.kind === 'corner' && h.name === 'polygon' && outlineMoved(id, h, add(q, grab))) || reshaped(id, h, add(q, grab)), h.kind === 'corner' ? T('Move corner') : T('Resize'));
  }

  // the preview of an unfinished shape follows the pointer; Erase shows the face a click would take
  function onHover(e) {
    if (!active || gesture || !data) return;
    if (armedKind === 'erase' && e.pointerType === 'mouse') {
      const px = localPx(e), x = faceAt(px, 6), rubber = readEraser();
      showDraft((x ? facesD([x]) || '' : '') + (rubber.whole ? '' : ringD(px, rubber.width / 2)) || null);
    }
    else if (armedKind === 'brush' && e.pointerType === 'mouse') showDraft(ringD(localPx(e), readPaint().size * zoom() / 2));
    else if (armedKind && shape) runPreview(localPx(e));
  }
  const onCarry = e => { if (carry && data) carry.pull.move(localPx(e), e); };

  /* ----- menus: the right button, or a finger that rests ----- */

  // a finger held still on a part, a dot, a wire or the empty page opens what the right button would
  const HOLD_MS = 500, HOLD_SLOP = 8, HELD_MS = 1200;
  function dropHold() {
    if (!hold) return;
    clearTimeout(hold.timer);
    for (const type of ['pointermove', 'pointerup', 'pointercancel']) window.removeEventListener(type, hold.off, true);
    hold = null;
  }
  function watchHold(e) {
    dropHold();
    if (!active || armedKind || carry || picking || e.pointerType !== 'touch' || !e.isPrimary || !host.contains(e.target)) return;
    const { clientX, clientY, target, pointerId } = e;
    const off = ev => { if (ev.type !== 'pointermove' || ev.pointerId !== pointerId || Math.hypot(ev.clientX - clientX, ev.clientY - clientY) > HOLD_SLOP) dropHold(); };
    hold = { off, timer: setTimeout(() => {
      dropHold();
      if (!active || !sync()) return;
      endGesture();
      lastDown = null;
      if (menuAt({ clientX, clientY, target, pointerType: 'touch' })) heldAt = performance.now();
    }, HOLD_MS) };
    for (const type of ['pointermove', 'pointerup', 'pointercancel']) window.addEventListener(type, off, true);
  }
  // (some browsers send a contextmenu for the same held finger: one menu is enough)
  function onContext(e) {
    if (!active || !host.contains(e.target)) return;
    const again = performance.now() - heldAt < HELD_MS;
    if (!again) { dropHold(); endGesture(); if (!sync() || !menuAt(e)) return; }
    e.preventDefault(); e.stopPropagation();
  }
  // opens the menu of what is under the pointer; false when that is not ours (an object placed on the page)
  function menuAt(e) {
    const px = localPx(e), reach = e.pointerType === 'touch' ? 14 : 6;
    let target = e.target;
    flushNudge();
    if (carry) { endCarry(); return true; }
    if (armedKind && shape) {
      const enough = (shape.pts?.length || 0) >= (CORNERED[armedKind] || Infinity);
      api.menu(e.clientX, e.clientY, [
        ...(CORNERED[armedKind] ? [entry('Finish it', 'check', 'Makes the part from the corners clicked so far.', () => finishRun(), { disabled: !enough, keys: key('enter') })] : []),
        entry('Cancel', 'x', 'Drops what was begun.', () => disarm(), { keys: key('escape') })
      ]);
      return true;
    }
    if (armedKind) { // the tool in hand covers the page: look under it
      endGesture();
      root.classList.remove('dx-armed');
      target = document.elementFromPoint(e.clientX, e.clientY) || target;
      root.classList.add('dx-armed');
      if (!HAND.includes(armedKind)) disarm();
    }
    const at = [e.clientX, e.clientY];
    const dot = target.closest?.('.dx-handle')?.dataset.key ?? (e.pointerType === 'touch' ? nearHandle(e) : null), h = dot && allHandles().list.find(x => x.key === dot);
    if (h?.kind === 'wire-end') return wireMenu(h, ...at);
    if (h?.kind === 'corner' && h.name) return cornerMenu(h, px, ...at);
    if (h?.kind === 'node') return nodeMenu(h, px, ...at);
    if (h?.kind === 'anchor' || h?.kind === 'hold') { const id = selected[0]; return partMenu(px, ...at, [entry('Remove this anchor', 'trash', 'The drawing is no longer gripped there.', later(id, () => removeAnchor(id, h.index))), '-']); }
    if (h && selected.length) return partMenu(px, ...at);
    const w = wireAt(px, reach);
    if (w) return wireMenu(w, ...at);
    const id = target.closest?.('.dx-part')?.dataset.id;
    if (id && data.ents[id]) {
      if (!selected.includes(id)) select([id]);
      return partMenu(px, ...at);
    }
    if (api.empty && !api.empty({ clientX: e.clientX, clientY: e.clientY, target })) return false;
    return pageMenu(px, ...at);
  }
  // with the eraser in hand: what a drag of it takes
  const rubberEntry = () => {
    const on = readEraser().whole;
    return entry('Erase whole shapes', on ? 'check' : 'wholeOut', on ? 'On: a drag takes away every shape it crosses. Click to rub out only what the eraser passes over.' : 'Off: a drag rubs out only what it passes over. Click to take away every shape it crosses.',
      () => { keepEraser({ whole: !on }); api.brushed?.(); });
  };
  const key = combo => api.keyLabel?.(combo) || '';
  const entry = (label, icon, help, run, more) => ({ label: T(label), icon, help: T(help), run, ...more });
  // a menu's entry runs later than it was read: only while the part is still there
  const later = (id, run) => () => { if (active && sync() && data.ents[id]) run(); };

  function cornerMenu(h, px, x, y) {
    const id = selected[0], run = contoursOf(h.name, data.ents[id].components[h.name]).find(([a, b]) => h.index >= a && h.index < b);
    return partMenu(px, x, y, [entry('Remove corner', 'cornerOff', 'Takes this corner away, while enough are left', () => removeCorner(id, h.name, h.index), { disabled: !run || run[1] - run[0] <= CORNERED[h.name] }), '-']);
  }
  function nodeMenu(h, px, x, y) {
    const id = selected[0], face = faceFor(id, h);
    return partMenu(px, x, y, [entry('Remove line point', 'cornerOff', 'Takes this point away: the line goes straight past it', () => removeNode(id, h), { disabled: !face || nodesOf(face, data.ents[id].components).length <= 2 }), '-']);
  }
  function wireMenu(w, x, y) {
    const C = wireParts(w.to), sceneId = data.sceneId;
    const aim = (name, path) => {
      if (!active || !sync() || data.sceneId !== sceneId || !data.all[w.to]) return;
      const changes = {};
      wireInto(changes, w.to, now => aimed(now, w.field.index, w.from, name, path));
      write(changes, T('Choose the value'));
    };
    const drive = w.field.name === 'inputMapping' && drivesOf(C)[w.field.index], values = drive ? valueEntries(C, aim, drive) : [];
    api.menu(x, y, [
      { head: `${T('Wire')} · ${isInside(w.to) ? `${partName(w.to)} · ` : ''}${wireLabel(C, w.field, T)}`, raw: true },
      // the values it can be aimed at, one menu for each thing they belong to
      ...(values.length ? [{ head: drivenBy(C, w.field.index) ? 'Change another value' : 'Choose the value it changes' }, ...values, '-'] : []),
      entry('Connect it to another part', 'wire', 'Then click the part this wire should work.', () => carryWire(w.from, w)),
      entry('Remove wire', 'trash', 'Takes the wire away; both parts stay.', () => removeWire(w))
    ]);
    return true;
  }
  // puts one of ADDS at a point of the screen: at once, or with its first corner there
  function addAt(kind, px) {
    if (!active || !sync()) return;
    if (kind === 'point') return finish({ transform: at(toWorld(px)) }, kind);
    if (SOLIDS.includes(kind) && kind !== 'polygon') return finish(sizedShape(kind, px, px), kind);
    arm(kind);
    api.onArm(kind);
    if (CORNERED[kind] && armedKind === kind) { shape = { pts: [px], seed: true }; runPreview(px); }
  }
  function pageMenu(px, x, y) {
    const extra = api.page?.() || [];
    const hit = colourAt(px, 6), hole = !hit && holeAt(px);
    api.menu(x, y, [
      ...(armedKind === 'erase' ? [rubberEntry(), '-'] : []),
      ...(hole ? [entry('Fill this area', 'bucket', 'Makes a new shape of the brush colour in the empty space closed in here.', () => { if (active && sync() && fillHole(hole)) api.coloured?.(); })] : []),
      ...(hit ? [entry('Pick this colour', 'pipette', 'The brush takes the colour that is here.', () => takeColour(hit.color))] : []),
      ...(hole || hit ? ['-'] : []),
      entry('Paste', 'clipboard', 'Puts what was copied here', () => paste(px), { disabled: !canPaste(), keys: key('mod+v') }),
      '-',
      { ...entry('Add', 'plus', 'Puts a new part here'), items: ADDS.flatMap(([head, kinds], i) => [...(i ? ['-'] : []), { head }, ...kinds.map(([kind, label, icon, help]) => entry(label, icon, help, () => addAt(kind, px)))]) },
      entry('Draw here', 'pencil', 'Takes the Draw tool: drag on the page, and what you draw is a new part.', () => addAt('drawing', px), { keys: api.toolKey?.('draw') }),
      entry('Paint here', 'brush', 'Takes the Brush tool: drag on the page to paint solid mass.', () => addAt('brush', px), { keys: api.toolKey?.('brush') }),
      entry('Erase', 'eraser', 'Takes the Erase tool: drag over drawn shapes to rub them out, or click one to take it whole.', () => api.onArm('erase'), { keys: api.toolKey?.('erase') }),
      entry('Fill a shape', 'bucket', 'Takes the Fill tool: click a drawn shape, or an empty space closed in by shapes.', () => api.onArm('fill'), { keys: api.toolKey?.('fill') }),
      entry('Pick a colour', 'pipette', 'Takes the Pick tool: click anything coloured to draw with its colour.', () => api.onArm('pick'), { keys: api.toolKey?.('pick') }),
      entry('Select all', 'selectAll', 'Selects every part on the page', () => { if (sync()) select(selectable()); }, { disabled: !selectable().length, keys: key('mod+a') }),
      ...(data.marks.hidden.size || data.marks.locked.size || api.zoomed?.() ? ['-'] : []),
      ...(data.marks.hidden.size ? [entry('Show all', 'eye', 'Shows every part hidden while editing.', () => api.showAll('hidden'))] : []),
      ...(data.marks.locked.size ? [entry('Unlock all', 'lockOpen', 'Every locked part can be picked and dragged again.', () => api.showAll('locked'))] : []),
      ...(api.zoomed?.() ? [entry('Fit the page', 'fitPage', 'Puts the view back: the whole page, at its own size.', () => api.fitPage(), { keys: api.fitKey?.() })] : []),
      ...(data.nested && api.leave ? ['-', entry('Back out of this scene', 'arrowLeft', 'Goes back to the page this scene is on', () => api.leave(), { keys: key('escape') })] : []),
      ...(extra.length ? ['-', ...extra] : [])
    ]);
    return true;
  }
  // the chosen parts' menu. px: where on the page it was opened (null: from the panel's list)
  // first: entries for the very thing under the pointer, above the part's own
  function partMenu(px, x, y, first = []) {
    const ids = [...selected].filter(id => data.ents[id]);
    if (!ids.length) return false;
    const id = ids.length === 1 ? ids[0] : null, C = id && data.ents[id].components;
    const items = [
      ...(armedKind === 'erase' ? [rubberEntry(), '-'] : []),
      ...first,
      { head: id ? T(entityWord(C)) : T('{n} parts').replace('{n}', ids.length), raw: true },
      entry('Duplicate', 'copyPlus', 'Makes a copy beside it', () => duplicate(ids), { keys: key('mod+d') }),
      entry('Copy', 'copy', 'Keeps a copy of it, ready to paste', () => copyParts(ids), { keys: key('mod+c') }),
      entry('Cut', 'scissors', 'Takes it off the page and keeps it, ready to paste', () => cut(ids), { keys: key('mod+x') }),
      entry('Paste', 'clipboard', 'Puts what was copied a little to one side', () => paste(), { disabled: !canPaste(), keys: key('mod+v') }),
      entry('Delete', 'trash', 'Takes it off the page', () => remove(ids), { keys: key('delete') })
    ];
    const own = id ? ownEntries(id, C, px, x, y, Boolean(first.length)) : [];
    if (canMerge(ids)) own.push(entry('Merge shapes', 'merge', ids.length > 1 ? 'Makes the chosen drawings one part; shapes of one colour that overlap become one shape.' : 'Shapes of one colour that overlap become one shape.', () => { if (active) merge(ids); }, { keys: api.toolKey?.('merge') }));
    if (own.length) items.push('-', ...own);
    const more = [];
    if (ids.some(i => isDrawn(data.ents[i].components))) more.push({ ...entry('Order', 'layers', 'What is drawn over what'), items: [
      ['front', 'toFront', 'Draws it over everything else', 'mod+shift+]'], ['forward', 'forward', 'Draws it one place nearer the front', 'mod+]'],
      ['backward', 'backward', 'Draws it one place nearer the back', 'mod+['], ['back', 'toBack', 'Draws it under everything else', 'mod+shift+[']
    ].map(([how, icon, help, combo]) => entry(ORDER_NAMES[how], icon, help, () => reorder(ids, how), { keys: key(combo), disabled: !Object.keys(reordered(ids, how)).length })) });
    if (api.make) {
      if (id && data.scenes[C.instance?.scene]) more.push(
        entry('Edit its scene', 'pencil', 'Goes into the scene this is a copy of: what changes there shows on every copy', () => api.enter(id)),
        entry('Ungroup', 'apart', 'Puts plain copies of its scene’s parts in its place, each on its own', () => api.apart(id), { keys: key('mod+shift+g') }));
      more.push(id ? entry('Make a scene of these', 'archive', 'Moves them into a new scene and puts one copy of it where they were', () => api.make(ids))
        : entry('Group parts', 'archive', 'Makes them one part, moved, turned and lined up whole (a new scene, with one copy of it where they were).', () => api.make(ids), { keys: key('mod+g') }));
    }
    if (id && patchState(data.patch, id, data.fileEntities) === 'edited') more.push(entry('Back to the file’s own', 'undo', 'Forget every change made to this part and use what the file says.',
      later(id, () => { const s = readScene(); api.write(s.sceneId, patchRestore(s.patch, id), T('Back to the file’s own')); sync(); })));
    const able = id ? 0 : arrangeable().length;
    if (able > 1) more.unshift({ ...entry('Align', 'alignLeft', 'Lines the chosen parts up, or spaces them evenly.'), items: ALIGNS.flatMap(([how, label, icon, help]) => [
      ...(how === 'top' || how === 'across' ? ['-'] : []), entry(label, icon, help, () => line(how), { disabled: able < needs(how) })]) });
    if (api.mark) for (const [kind, on, off] of [['locked', ['Lock while editing', 'lock', 'It cannot be picked or dragged on the page until you unlock it in the parts list. Play is not affected.'], ['Unlock', 'lockOpen', 'It can be picked and dragged on the page again.']],
      ['hidden', ['Hide while editing', 'eyeOff', 'It is not drawn while you edit. Play and saved copies still have it.'], ['Show', 'eye', 'Draws it again while you edit.']]]) {
      const all = ids.every(i => data.marks[kind].has(i)), [label, icon, help] = all ? off : on;
      more.push(entry(label, icon, help, () => api.mark(ids, kind, !all)));
    }
    if (data.marks.hidden.size) more.push(entry('Show all', 'eye', 'Shows every part hidden while editing.', () => api.showAll('hidden')));
    if (data.marks.locked.size) more.push(entry('Unlock all', 'lockOpen', 'Every locked part can be picked and dragged again.', () => api.showAll('locked')));
    if (more.length) items.push('-', ...more);
    api.menu(x, y, items);
    return true;
  }
  // what only this part can do: draw on it, its colour, its wires, a pin, a corner, a new component
  function ownEntries(id, C, px, x, y, onCorner) {
    const out = [];
    if (C.drawing) out.push(
      entry('Draw on it', 'pencil', 'Each stroke on the page adds a face to this drawing.', later(id, () => { select([id]); api.onArm('draw-on'); })),
      entry('Paint here', 'brush', 'Takes the Brush tool: paint that touches this part is joined to it.', later(id, () => { select([id]); api.onArm('brush'); })),
      entry('Erase', 'eraser', 'Click a face to take it away, or drag to rub out what you pass over.', later(id, () => { select([id]); api.onArm('erase'); })));
    const here = px && colourAt(px, 6);
    if (C.drawing && here?.kind === 'face' && here.id === id) out.push(entry('Fill this shape', 'bucket', 'Gives the shape here the brush colour.', later(id, () => { recolor(id, here.l, here.f, readBrush().color); api.coloured?.(); })));
    // (the space inside a ring can still count as the ring's own part)
    if (C.drawing && px && !here && holeAt(px)?.id === id) out.push(entry('Fill this area', 'bucket', 'Makes a new shape of the brush colour in the empty space closed in here.', later(id, () => { const hole = holeAt(px); if (hole && fillHole(hole)) api.coloured?.(); })));
    if (here && here.id === id) out.push(entry('Pick this colour', 'pipette', 'The brush takes the colour that is here.', () => takeColour(here.color)));
    const paint = colourOf(id, C, px);
    if (paint && api.pickColour) out.push(entry('Colour…', 'palette', C.drawing ? 'The colour this face is filled with, in the original look.' : 'The colour it is filled with, in the original look.',
      () => api.pickColour(x, y, paint.color, c => { if (active && sync() && data.ents[id]) paint.set(c); })));
    if (isSource(C)) {
      const connect = make => later(id, () => write({ [id]: make(data.ents[id].components) }, T('Wire')));
      const mine = (label, name, make) => ({ label, raw: true, icon: componentIcon(name), help: WIRE_TAKERS[name], run: connect(make) });
      // (a drive with no value yet: the values are listed, as when the wire is dropped on the part)
      const aimable = (item, index, make) => {
        const values = valueEntries(C, (name, path) => connect(now => aimed(now, index, id, name, path))());
        return values.length ? { ...item, run: undefined, items: [...values, '-', { label: T('Only wire it'), raw: true, icon: 'wire', help: 'Wires it now; the value it changes is chosen later.', run: connect(make) }] } : item;
      };
      const onIt = [...wireFields(C).map(f => {
        const make = now => wired(now, f, id), item = mine(wireLabel(C, f, T), f.name, make);
        return f.name === 'inputMapping' && !drivenBy(C, f.index) ? aimable(item, f.index, make) : item;
      }), ...wireOffers(C).map(n => {
        const make = now => addWired(now, n, id), item = mine(T(DRAW_COMPONENTS[n].title), n, make);
        return n === 'inputMapping' ? aimable(item, 0, make) : item;
      })];
      out.push({ ...entry('Wire', 'wire', 'What pressing it, or something entering it, works'), items: [
        entry('To a part on the page', 'wire', 'Then click the part it should work.', later(id, () => carryWire(id))),
        ...(onIt.length ? ['-', { head: 'On this part' }, ...onIt] : [])
      ] });
    }
    if (drivesOf(C).some(d => asPressed(C, d))) out.push(
      entry('Show it on', 'eye', 'Shows, without playing, how things stand while its button is held or its wire is on.', later(id, () => show(id)), { disabled: Boolean(showing) }),
      entry('Show it off', 'undo', 'Back to how it rests, as it is placed.', later(id, () => show(null)), { disabled: !showing }));
    if (C.deformable && C.drawing && C.transform && px) out.push(entry('Add an anchor here', 'deform', 'One more spot where the drawing is gripped. Then drag its ring onto what should hold it.', later(id, () => addAnchor(id, px))));
    const spot = px && isSolid(C) ? bodiesAt(px) : [], self = spot.find(b => b.id === id);
    const under = !self && pinnable(id);
    if (self) out.push(entry('Pin it here', 'pin', 'Joins it at this spot to the part under it, or to the page when there is none.',
      later(id, () => makePin(px, [self, ...bodiesAt(px).filter(b => b.id !== id)]))));
    else if (under) out.push(entry('Pin to what is under it', 'pin', 'Joins it at its middle to the body below', later(id, () => { const u = pinnable(id); if (u) makePin(u.px, u.pair); })));
    const edge = px && !onCorner && C.transform ? edgeAt(C, px) : null;
    if (edge) out.push(entry('Add a corner here', 'cornerAdd', 'Puts one more corner on this edge, to drag', later(id, () => addCorner(id, edge))));
    if (C.dynamicBody && !C.rope) for (const [prop, off, on] of LOCKS) {
      const [label, icon, help] = C.dynamicBody[prop] === true ? on : off;
      out.push(entry(label, icon, help, later(id, () => toggle(id, 'dynamicBody', prop))));
    }
    if (bendOf(C)) out.push(C.bend.limit === false
      ? entry('Hold the bend in a range', 'angle', 'The two parts turn only so far against each other; drag the range on the page.', later(id, () => toggle(id, 'bend', 'limit')))
      : entry('Let it bend freely', 'angle', 'The two parts turn all the way round; the range is kept for later.', later(id, () => toggle(id, 'bend', 'limit'))));
    if (touchesThings(C) && C.transform) out.push({ ...entry('Collision set', 'overlap', 'Parts in one set pass through each other and still collide with the rest'), items: setItems(id) });
    if (C.motor && C.pinJoint) out.push(entry('Turn the other way', 'reverse', 'The motor turns as fast, the opposite way.', later(id, () => write(change(id, 'motor', m => { m.speed = -num(m.speed, 360) || 0; }), fieldName('motor', 'speed')))));
    if (C.linkDrive && C.link) out.push(entry('Push the other way', 'reverse', 'What pushed its ends apart pulls them together, and the other way round.', later(id, () => write(change(id, 'linkDrive', m => { m.speed = -num(m.speed, 0.2) || 0; }), fieldName('linkDrive', 'speed')))));
    for (const name of Object.keys(STOPS)) if (C[name]) for (const [use, prop, off, on] of STOPS[name]) {
      const [label, icon, help] = C[name][use] === true ? on : off;
      out.push(entry(label, icon, help, later(id, () => write(change(id, name, J => {
        J[use] = J[use] !== true;
        // switched on, it starts where the thing is now
        if (J[use] && J[prop] === undefined) J[prop] = STOPS[name][0][1] === prop ? 0 : 1;
        if (J[use] && name === 'link') { const a = endPoint(J.a, J.aAt), b = endPoint(J.b, J.bAt); if (a && b && (prop === 'max' ? num(J.max) < num(J.min) || !num(J.max) : num(J.min) > num(J.max) && J.useMax === true)) J[prop] = rm(dist(a, b)); }
      }), fieldName(name, use)))));
    }
    if (C.angle) out.push(C.angle.limit === true
      ? entry('Let the angle open freely', 'angle', 'The angle can be anything; the range is kept for later.', later(id, () => toggle(id, 'angle', 'limit')))
      : entry('Hold the angle in a range', 'angle', 'The angle stays between two arms; drag them on the page.', later(id, () => write(change(id, 'angle', J => {
        J.limit = true;
        if (J.min === undefined && J.max === undefined) { // as it is now, and a little either way
          const [p, a, b] = ['p', 'a', 'b'].map(k => endPoint(J[k], null));
          const now = p && a && b ? wrap((Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(a.y - p.y, a.x - p.x)) * RAD) : 0;
          J.min = Math.round(now - 30); J.max = Math.round(now + 30);
        }
      }), fieldName('angle', 'limit')))));
    if (C.line?.points?.length > 2) out.push(C.line.closed === true
      ? entry('Open the line', 'openPath', 'Takes away the stretch from its last corner back to its first.', later(id, () => toggle(id, 'line', 'closed')))
      : entry('Close the line', 'closePath', 'Joins its last corner back to its first.', later(id, () => toggle(id, 'line', 'closed'))));
    if (C.collisionGroup) out.push(entry('Add a part to it', 'pointer', 'Then click the part that should be in this set.', later(id, () => pickMate(id))));
    if (C.boundary) out.push({ ...entry('Walls', 'dashed', 'Which sides of the camera’s frame stop things'), items: SIDES.map(side => {
      const on = wallOn(C, side);
      return entry(WALLS[side][0], on ? 'check' : WALLS[side][1], on ? 'It stops things. Click to take it away.' : 'Things leave the page here. Click to put a wall.', later(id, () => setWall(id, side)));
    }) });
    const groups = DRAW_GROUPS.map(g => ({ g, names: Object.keys(DRAW_COMPONENTS).filter(n => DRAW_COMPONENTS[n].group === g.id && canAdd(n, C)) })).filter(x => x.names.length);
    out.push({ ...entry('Add to it', 'plus', 'Gives this part something new: a motor, a button, a sound… What it needs comes with it.'), items: groups.map(({ g, names }) => ({
      ...entry(g.title, GROUP_ICONS[g.id] || 'plus', 'What can be added of this kind'),
      items: names.map(n => entry(DRAW_COMPONENTS[n].title, componentIcon(n), DRAW_COMPONENTS[n].help || COMPONENT_HELP[n], later(id, () => {
        const next = structuredClone(data.ents[id].components);
        addComponent(next, n);
        // added from the page it starts where the part is: a force pushes the part itself, a copied place is its own
        if (n === 'forceSource' && pushable(next)) { next.forceSource = { ...next.forceSource, target: id, at: { x: 0, y: 0 } }; next.force ||= drawComponentDefault('force'); }
        if (n === 'copyPosition' && next.transform) next.copyPosition = { ...next.copyPosition, from: rpt(pt(next.transform.pos)) };
        write({ [id]: next }, `${T('Add')} · ${T(DRAW_COMPONENTS[n].title)}`);
      })))
    })) });
    return out;
  }
  // the colour of a part at a point: { color, set(color) } (of a drawing, the face there, or its only one)
  function colourOf(id, C, px) {
    if (C.drawing) {
      const faces = facesPx().filter(x => x.id === id), x = faces.length === 1 ? faces[0] : px && faceAt(px, 8, id);
      return x ? { color: x.face.color, set: c => recolor(id, x.l, x.f, c) } : null;
    }
    const name = C.filled ? 'filled' : C.ropeLine ? 'ropeLine' : null;
    return name && { color: C[name].color, set(c) {
      const next = structuredClone(data.ents[id].components);
      next[name].color = c;
      write({ [id]: next }, T('Colour'));
    } };
  }
  // the body under this body's middle, if any: { px, pair: [this, that] }
  function pinnable(id) {
    const C = data.ents[id]?.components;
    if (!C || !isSolid(C) || C.rope) return null;
    const px = screen(pt(C.transform.pos));
    const other = bodiesAt(px).find(h => h.id !== id);
    return other ? { px, pair: [{ id }, other] } : null;
  }

  /* ----- keys ----- */

  const typing = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  // a dialog of the editor is open over the page: the keys are its own
  const covered = () => Boolean(document.querySelector('.ux-modal:not([hidden]), .ux-new-dialog:not([hidden]), .ux-settings-wrap:not([hidden]), .ux-palette-wrap:not([hidden])'));
  // Tab steps through parts only from the page or the parts list; elsewhere it moves the focus as ever
  const tabFree = t => !t || t === document.body || t === document.documentElement || t === window || root.contains(t) || Boolean(t.closest?.('.dx-parts'));
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  function flushNudge() {
    const n = nudge;
    if (!n) return;
    nudge = null;
    clearTimeout(n.timer);
    if (active && !dead && data === n.seen && readScene()) { if (!write(n.changes, T('Nudge'))) restore(n.ids); }
  }
  // what this key does here, or null when it is not ours right now
  function command(e) {
    if (!active || typing(e.target) || e.isComposing || covered()) return null;
    const mod = e.ctrlKey || e.metaKey, k = String(e.key).toLowerCase();
    if (e.key === 'Escape') {
      if (gesture) return () => { endGesture(); if (armedKind) disarm(); };
      if (carry) return () => endCarry();
      if (armedKind) return () => disarm();
      if (picking) return () => endPick(null);
      if (showing) return () => show(null);
      if (api.member?.()) return () => api.choosePart(null);
      if (selected.length) return () => select([]);
      return data?.nested && api.leave ? () => api.leave() : null;
    }
    if (e.key === 'Enter' && armedKind && CORNERED[armedKind]) return () => finishRun();
    if (armedKind || carry || !data) return null;
    const plain = mod && !e.altKey && !e.shiftKey; // Ctrl/Cmd alone
    if (plain && k === 'a') return selectable().length ? () => { flushNudge(); endGesture(); select(selectable()); } : null;
    if (plain && k === 'v') return canPaste() ? () => paste() : null;
    if (!selected.length) return null;
    const chosen = () => [...selected];
    if (mod && !e.altKey && k === 'g') {
      const ids = chosen().filter(id => data.ents[id]);
      if (e.shiftKey) return ids.length === 1 && api.apart && data.scenes[data.ents[ids[0]].components.instance?.scene] ? () => { flushNudge(); endGesture(); api.apart(ids[0]); } : null;
      return ids.length > 1 && api.make ? () => { flushNudge(); endGesture(); api.make(ids); } : null;
    }
    if (plain && (k === 'c' || k === 'x')) {
      if (String(window.getSelection?.() || '')) return null; // text chosen somewhere: that is what is meant
      return k === 'c' ? () => copyParts(chosen()) : () => cut(chosen());
    }
    if (mod && !e.altKey && (e.code === 'BracketRight' || e.code === 'BracketLeft')) {
      const how = e.code === 'BracketRight' ? (e.shiftKey ? 'front' : 'forward') : (e.shiftKey ? 'back' : 'backward');
      return selected.some(id => data.ents[id] && isDrawn(data.ents[id].components)) ? () => reorder(chosen(), how) : null;
    }
    if (e.key === 'Tab' && !mod && !e.altKey) return tabFree(e.target) ? () => { flushNudge(); endGesture(); step(e.shiftKey ? -1 : 1); } : null;
    // (a part inside a copy is shown: the key must not take the whole copy)
    if ((e.key === 'Delete' || e.key === 'Backspace') && !mod && api.member?.()) return () => api.note?.('A copy cannot be without one of its scene’s parts: ungroup the copy, or delete the part inside the scene.');
    if ((e.key === 'Delete' || e.key === 'Backspace') && !mod) return () => { flushNudge(); endGesture(); remove(chosen()); };
    if (mod && k === 'd') return () => { flushNudge(); endGesture(); duplicate(chosen()); };
    const arrow = ARROWS[e.key];
    return arrow && !mod ? () => nudgeBy(arrow, e.altKey ? 0.1 : e.shiftKey ? 10 : 1) : null;
  }
  // arrows: screen px, gathered into one undo step
  function nudgeBy(arrow, size) {
    if (!sync()) return;
    const ids = selected.filter(id => !stuck(id));
    if (!ids.length) return;
    if (nudge && (nudge.seen !== data || nudge.ids.join() !== ids.join())) flushNudge();
    if (!nudge) nudge = { seen: data, ids, dx: 0, dy: 0, changes: {} };
    nudge.dx += arrow[0] * size;
    nudge.dy += arrow[1] * size;
    nudge.changes = moved(nudge.ids, offset(nudge.dx, nudge.dy));
    preview(nudge.changes);
    clearTimeout(nudge.timer);
    nudge.timer = setTimeout(flushNudge, NUDGE_MS);
  }
  // is this key one of ours right now? (the editor asks before it runs a shortcut of its own on the same key)
  const takesKey = e => Boolean(command(e));
  function onKey(e) {
    if (e.defaultPrevented) return; // something of the editor's took it (Escape closing a menu)
    const run = command(e);
    if (!run) return;
    e.preventDefault(); e.stopImmediatePropagation();
    run();
  }

  /* ----- life ----- */

  root.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerdown', onNear, true);
  root.addEventListener('pointermove', onHover);
  root.addEventListener('pointerleave', () => { if ((armedKind === 'erase' || armedKind === 'brush') && !gesture) showDraft(null); });
  window.addEventListener('pointermove', onCarry, true);
  window.addEventListener('contextmenu', onContext, true);
  // a click on the overlay is not a click on what lies under it
  for (const type of ['click', 'dblclick', 'mousedown']) root.addEventListener(type, e => e.stopPropagation());
  window.addEventListener('keydown', onKey, true);
  let sizes = null;
  try {
    sizes = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => requestAnimationFrame(() => { if (active) sync(); })); });
    sizes.observe(host);
  } catch (_) {}

  function setActive(on) {
    if (dead || Boolean(on) === active) return;
    if (!on) { flushNudge(); endGesture(); dropHold(); endCarry(); disarm(); endPick(null); showing = null; }
    active = Boolean(on);
    if (!active) wear();
    root.style.display = active ? '' : 'none';
    if (active) sync(true);
  }
  // path: which copy, when the scene is placed more than once (the same parts, drawn where that copy is)
  function setScope(sceneId, path = null) {
    if (sceneId === (data?.sceneId ?? scopeId)) {
      scopeId = sceneId;
      if (path === scopePath) return;
      scopePath = path;
      flushNudge(); endGesture();
      if (active) sync(); // the same scene and selection, on another copy
      return;
    }
    flushNudge(); endGesture(); endCarry(); disarm();
    select([]);
    scopeId = sceneId;
    scopePath = path;
    data = null;
    if (active) sync(true);
  }

  return {
    refresh() { if (!dead && active) sync(true); },
    setActive,
    setScope,
    scope: () => data?.sceneId ?? scopeId,
    select,
    selection,
    arm,
    armed: () => (carry ? 'wire' : armedKind),
    // ends an outline being clicked out (a line, a rope, a polygon); false when it has too few corners yet
    finish: () => { if (!armedKind || !shape || shape.pts.length < CORNERED[armedKind]) return false; finishRun(); return true; },
    // the menu of a part (or of the chosen ones, when it is one of them) at a point of the window
    openMenu(id, x, y) {
      if (!active || !sync() || !data.ents[id]) return false;
      endGesture(); endCarry();
      if (!selected.includes(id)) select([id]);
      return partMenu(null, x, y);
    },
    takesKey,
    pickPart,
    // lining up the chosen parts (the panel's row); how many of them it can move
    align: how => { if (active) line(how); },
    alignable: () => (active && sync() ? arrangeable().length : 0),
    // drops a drag in progress (a second finger, a pan)
    abort: () => { endGesture(); dropHold(); },
    // for the panel's own buttons: the same care the Delete key takes (a pin on a deleted body stays where it was)
    remove: ids => remove(ids),
    duplicate: ids => duplicate(ids),
    recolor,
    merge: ids => (active ? merge(ids) : false),
    canMerge: ids => active && sync() && canMerge(ids) && !ids.some(stuck),
    destroy() {
      if (dead) return;
      endGesture();
      if (nudge) clearTimeout(nudge.timer);
      dead = true; active = false; showing = null;
      wear();
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onNear, true);
      window.removeEventListener('pointermove', onCarry, true);
      window.removeEventListener('contextmenu', onContext, true);
      dropHold();
      cancelAnimationFrame(raf);
      sizes?.disconnect();
      root.remove();
    }
  };
}
