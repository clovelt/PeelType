// upgrades a scene file written by the draw editor to its newest layout (version 46)
export const DRAW_VERSION = 46;
const OLDEST = 25;
const GRAVITY = 9.81, DRAG = 0.3, ANGULAR_DRAG = 0.1, FRICTION = 0.5, DAMPING = 0.2, BEND_SOFTNESS = 0.8, GRAB_SOFTNESS = 0.35;
const SOFTEST = 0.1, HARDEST = 5e-6, SOFTNESS_CURVE = 1.2;
const INK = [0.0667, 0.0667, 0.0667, 1], WHITE = [1, 1, 1, 1];

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (obj, key, fallback) => (typeof obj[key] === 'number' ? obj[key] : fallback);
const scenesOf = (scenes) => Object.values(scenes);
const entitiesOf = (scene) => Object.values(scene.entities);
const newId = (prefix) => `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 10) + Date.now().toString(36)}`;
const addEntity = (scene, components, name) => {
  const entity = { id: newId('e'), components };
  if (name !== undefined) entity.name = name;
  return (scene.entities[entity.id] = entity);
};

// softness slider (0…1) <-> the compliance the solver used
const sliderToCompliance = (s) => {
  const t = Math.max(0, Math.min(1, s));
  return t <= 0 ? 0 : HARDEST * (SOFTEST / HARDEST) ** t ** SOFTNESS_CURVE;
};
const complianceToSlider = (c) => (c <= HARDEST ? 0 : Math.max(0, Math.min(1, (Math.log(Math.min(c, SOFTEST) / HARDEST) / Math.log(SOFTEST / HARDEST)) ** (1 / SOFTNESS_CURVE))));
const volumeToDecibels = (v) => (v <= 0 ? -60 : Math.max(-60, Math.round(2000 * Math.log10(Math.min(v, 1))) / 100));

// ---- the values a component holds when the file leaves them out ----
const xy = (x = 0, y = 0) => ({ x, y });
const DEFAULTS = {
  transform: () => ({ pos: xy(), rotation: 0, scale: 1 }),
  viewport: () => ({ mode: 'fit', rect: { center: xy(), size: xy(1, 1) }, background: [...WHITE] }),
  dynamicBody: () => ({ lockPosition: false, lockRotation: false, autoMass: true, mass: 1, drag: DRAG, angularDrag: ANGULAR_DRAG }),
  worldFriction: () => ({ force: 5, turn: 0.2 }),
  collision: () => ({ friction: FRICTION, bounce: 0, softness: 0, layers: 1, groups: [] }),
  collisionSound: () => ({ asset: '', quiet: 0.3, loud: 4, volume: 0, gap: 60, at: 0 }),
  sensor: () => ({ watches: 1, inside: false, entered: false }),
  restart: () => ({}),
  circle: () => ({ radius: 0.1, offset: xy() }),
  box: () => ({ width: 0.2, height: 0.2, offset: xy(), rotation: 0 }),
  capsule: () => ({ length: 0.1, radius: 0.05, offset: xy(), rotation: 0 }),
  line: () => ({ points: [xy(-0.2 / 2, 0), xy(0.2 / 2, 0)], closed: false, width: 0.008 }),
  polygon: () => {
    const h = 0.2 * Math.sqrt(3) / 2;
    return { points: [xy(-0.2 / 2, -h / 3), xy(0.2 / 2, -h / 3), xy(0, h * 2 / 3)] };
  },
  boundary: () => ({ bottom: true, top: true, left: true, right: true }),
  filled: () => ({ color: [...INK] }),
  rope: () => ({ points: [xy(-0.5, 0), xy(0.5, 0)], segment: 0.1, radius: 0.01, softness: 0, damping: DAMPING, stiff: true, bendSoftness: BEND_SOFTNESS, bendTo: 'straight', selfCollide: false, bendDamping: DAMPING, drag: DRAG, angularDrag: ANGULAR_DRAG, pose: [] }),
  ropeLine: () => ({ color: [...INK], padding: 0, smooth: 1 }),
  pinJoint: () => ({ parts: [], softness: 0, damping: DAMPING, oneWay: false, turnFriction: 0, slideFriction: 0 }),
  bend: () => ({ limit: true, min: 0, max: 180, offset: 0, mode: 'dynamic', softness: 0, damping: DAMPING }),
  motor: () => ({ speed: 360, torque: 1 }),
  force: () => ({ force: xy(), torque: 0, applied: xy(), appliedTorque: 0 }),
  forceSource: () => ({ at: xy(), force: xy(0, GRAVITY), space: 'world' }),
  forceOnPress: () => ({ force: xy(0, GRAVITY) }),
  inputMapping: () => ({ drives: [] }),
  onPress: () => ({ held: false, fired: false }),
  instantiator: () => ({ scene: '', offset: xy() }),
  avoidsPointer: () => ({ radius: 0.2, center: xy() }),
  link: () => ({ length: 0, softness: 0, damping: DAMPING, mode: 'dynamic', useMin: true, min: 0, useMax: true, max: 0 }),
  linkDrive: () => ({ speed: 0.2, force: 10 }),
  linkFriction: () => ({ force: 1 }),
  pointOnLine: () => ({ t: 0.5 }),
  angle: () => ({}),
  graphic: () => ({ visible: true, opacity: 1, tint: [...WHITE] }),
  drawing: () => ({ asset: '' }),
  deformable: () => ({ anchors: [] }),
  instance: () => ({ scene: '', at: xy(), rotation: 0 }),
  group: () => ({ members: [] }),
  collisionGroup: () => ({ name: '' }),
  followsMouse: () => ({}),
  follow: () => ({ at: xy(), frameAt: xy(0.5, 0.5), frequency: 2, damping: 1, vel: xy() }),
  draggable: () => ({ holdFacing: false, facingSoftness: sliderToCompliance(GRAB_SOFTNESS), facingDamping: 1, held: false, hands: [] }),
  copyPosition: () => ({ from: xy(), offset: xy() }),
  lerpToTarget: () => ({ t: 0.1 }),
  soundPlayer: () => ({ asset: '', volume: 0, rate: 1, loop: false, playing: 0, sounding: false }),
  nestedDemo: () => ({ strength: 1, spring: { stiffness: 0.5, rest: { length: 10, locked: false } }, offset: xy(), label: '', weights: [], targets: [], stops: [] }),
};

// where a component names another entity ('*' = every item of a list)
const REFS = {
  restart: ['source'],
  instantiator: ['source'],
  collision: ['groups.*'],
  pinJoint: ['parts.*.body'],
  deformable: ['anchors.*.pointId'],
  follow: ['target'],
  lerpToTarget: ['target'],
  forceSource: ['target'],
  forceOnPress: ['target', 'source'],
  inputMapping: ['drives.*.source'],
  link: ['a', 'b'],
  angle: ['p', 'a', 'b'],
  pointOnLine: ['p', 'a', 'b'],
  group: ['members.*'],
  nestedDemo: ['target', 'targets.*'],
};

// a pin holds at most two parts, at most one of them the world
const isBodyPart = (part) => part.body !== '' && part.body !== undefined;
const pinnedParts = (joint) => {
  const out = [];
  for (const part of joint?.parts ?? []) {
    if (out.length >= 2) break;
    if (!(isBodyPart(part) ? out.some((p) => p.body === part.body) : out.some((p) => !isBodyPart(p)))) out.push(part);
  }
  return out;
};
const NEEDS_REFS = {
  link: () => true,
  angle: () => true,
  pointOnLine: () => true,
  pinJoint: (joint) => !pinnedParts(joint).some(isBodyPart),
  group: (group) => (group.members ?? []).filter((id) => typeof id === 'string' && id !== '').length < 2,
};

// script components describe their own fields; these read such a description
const KIND_DEFAULTS = { number: () => 0, bool: () => false, text: () => '', color: () => [...WHITE], vec2: () => xy(), entity: () => undefined };
const shapeDefault = (shape) => {
  if (shape.value !== undefined) return structuredClone(shape.value);
  if (shape.kind === 'number') return shape.min ?? 0;
  if (shape.kind === 'list') return [];
  if (shape.kind === 'map') return {};
  if (shape.kind === 'struct') {
    const fields = Object.entries(shape.fields).filter(([, f]) => !f.optional).map(([k, f]) => [k, shapeDefault(f)]);
    return Object.fromEntries(fields.filter(([, v]) => v !== undefined));
  }
  return KIND_DEFAULTS[shape.kind]?.();
};
export const scriptDefault = shapeDefault; // a script field's starting value (js/script-editor.js)
const shapeRefs = (shape, path) => {
  if (shape.kind === 'entity') return [path.join('.')];
  if (shape.kind === 'struct') return Object.entries(shape.fields).flatMap(([k, f]) => shapeRefs(f, [...path, k]));
  if (shape.kind === 'list' || shape.kind === 'map') return shapeRefs(shape.item, [...path, '*']);
  return [];
};

const componentTypes = (doc) => {
  const types = {};
  for (const [name, create] of Object.entries(DEFAULTS)) types[name] = { create, refs: REFS[name] ?? [], needsRefs: NEEDS_REFS[name], trim: name === 'pinJoint' };
  for (const script of Object.values(doc.scripts ?? {})) {
    const props = script.manifest?.props;
    if (!props?.fields) continue;
    types[script.name] = { create: () => shapeDefault(props), refs: shapeRefs(props, []) };
  }
  return types;
};

// runs `change` on every entity id a component names; returns the component
const mapComponentRefs = (type, data, change) => {
  const walk = (node, keys) => {
    if (!node || typeof node !== 'object') return;
    const [key, ...rest] = keys;
    for (const k of key === '*' ? Object.keys(node) : [key]) {
      if (rest.length) walk(node[k], rest);
      else if (typeof node[k] === 'string') {
        const next = change(node[k]);
        if (next !== undefined) node[k] = next;
        else if (Array.isArray(node)) node[k] = null;
        else delete node[k];
      }
    }
  };
  for (const path of type.refs) walk(data, path.split('.'));
  if (type.trim) {
    const parts = pinnedParts(data);
    if (parts.length !== (data.parts ?? []).length) return { ...data, parts };
  }
  return data;
};

// gives every entity of a scene a new id, and every component that names one of them the new name
// (two of his scenes on one page: js/body-host.js)
export function renameDrawEntities(entities, mapId) {
  const types = componentTypes({}), out = {};
  const map = (id) => (entities[id] ? mapId(id) : id);
  for (const entity of Object.values(entities)) {
    const components = {};
    for (const [name, data] of Object.entries(entity.components)) components[name] = types[name] ? mapComponentRefs(types[name], structuredClone(data), map) : data;
    out[map(entity.id)] = { ...entity, id: map(entity.id), components };
  }
  return out;
}

// ---- the upgrade steps ----

const renameInComponents = (scenes, names) => {
  const rename = (components) => Object.fromEntries(Object.entries(components).map(([k, v]) => [names[k] ?? k, v]));
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      entity.components = rename(entity.components);
      for (const data of Object.values(entity.components)) {
        const overrides = data.overrides;
        if (overrides && typeof overrides === 'object') {
          for (const [id, o] of Object.entries(overrides)) if (o && typeof o === 'object') overrides[id] = rename(o);
        }
        if (Array.isArray(data.drives)) for (const d of data.drives) if (names[d.component] !== undefined) d.component = names[d.component];
      }
    }
  }
};

// versions <= 39: the "…Collider" components are now plain shape names
const collidersBecomeShapes = (scenes) => renameInComponents(scenes, { boxCollider: 'box', circleCollider: 'circle', capsuleCollider: 'capsule', polygonCollider: 'polygon', edgeCollider: 'line', boundaryCollider: 'boundary' });

// versions <= 42: several components got new names
const renameBehaviours = (scenes) => renameInComponents(scenes, { physicsBody: 'dynamicBody', deformableDrawing: 'deformable', shapeFill: 'filled', pressForce: 'forceOnPress', avoidPointer: 'avoidsPointer', followMouse: 'followsMouse' });

// version 25 only: joint and link anchors were in scaled units; divide them by the body's scale
const unscaleAnchors = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    const scaleOf = (id) => {
      const s = id === undefined ? 1 : scene.entities[id]?.components.transform?.scale;
      return typeof s === 'number' && s > 0 ? s : 1;
    };
    const unscale = (at, s) => (at === undefined || s === 1 ? at : xy(at.x / s, at.y / s));
    for (const entity of entitiesOf(scene)) {
      for (const part of entity.components.pinJoint?.parts ?? []) {
        if (!part.body) continue;
        const at = unscale(part.at, scaleOf(part.body));
        if (at) part.at = at;
      }
      const link = entity.components.link;
      if (!link) continue;
      const a = unscale(link.aAt, scaleOf(link.a)), b = unscale(link.bAt, scaleOf(link.b));
      if (a) link.aAt = a;
      if (b) link.bAt = b;
    }
  }
};

// versions <= 38: drawings, instances and rope lines move their draw order into a "graphic" component
const drawOrderToGraphic = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      const drawn = ['drawing', 'instance', 'ropeLine'].filter((n) => entity.components[n] !== undefined);
      if (drawn.length === 0) continue;
      const order = drawn.map((n) => entity.components[n].order).find((o) => typeof o === 'number');
      entity.components.graphic = order === undefined ? {} : { order };
    }
  }
};

// versions <= 26: joint parts are listed world first, then by the body's draw order
const sortJointPartsByDrawOrder = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      const joint = entity.components.pinJoint;
      if (!joint?.parts || joint.parts.length < 2) continue;
      const rank = (part) => {
        if (part.body === undefined || part.body === '') return -Infinity;
        const order = scene.entities[part.body]?.components.graphic?.order;
        return typeof order === 'number' ? order : Infinity;
      };
      joint.parts = [...joint.parts].sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) < rank(b) ? -1 : 1));
    }
  }
};

// versions <= 27: drawing face colours become clean RGBA and same-coloured faces are listed together
// (his editor also welds touching faces of one colour into one outline; that geometry union is not ported: it looks the same)
const tidyDrawingColors = (assets) => {
  const byte = (v) => (Number.isFinite(v) ? Math.round(Math.round(Math.max(0, Math.min(1, v)) * 255) / 255 * 10000) / 10000 : 0);
  const clean = (c) => (Array.isArray(c) && c.length === 4 && c.every((v) => typeof v === 'number') ? c.map(byte) : [...WHITE]);
  for (const asset of Object.values(assets ?? {})) {
    if (asset.kind !== 'drawing') continue;
    for (const layer of asset.content.layers ?? []) {
      const byColor = new Map();
      for (const face of layer.faces ?? []) {
        face.color = clean(face.color);
        const key = face.color.join(',');
        if (!byColor.has(key)) byColor.set(key, []);
        byColor.get(key).push(face);
      }
      layer.faces = [...byColor.values()].flat();
    }
  }
};

// versions <= 28: shapes carried friction and layer themselves; they become a "collision" component (layer -1 = none)
const shapesGetCollision = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      const name = ['line', 'polygon', 'box', 'capsule', 'circle', 'rope'].find((n) => entity.components[n] !== undefined);
      if (name === undefined) continue;
      const shape = entity.components[name];
      const layer = num(shape, 'layer', name === 'rope' ? -1 : 0);
      if (layer !== -1) entity.components.collision = { friction: num(shape, 'friction', FRICTION), bounce: num(shape, 'bounce', 0), softness: num(shape, 'softness', 0), layer };
    }
  }
};

const sameTarget = (a, b) => a.entity === b.entity && a.component === b.component && a.prop === b.prop;
const wiresOf = (scene) => scene.connections ?? [];

// versions <= 29: "pressBend" and "pressMotor" become an input mapping wired to the bend or motor
const pressComponentsToWires = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    const wire = (to, press, on, extra) => {
      if (wiresOf(scene).some((c) => sameTarget(c.to, to))) return;
      const source = typeof press.source === 'string' ? { source: press.source } : {};
      const mapping = addEntity(scene, { inputMapping: { ...source, off: 0, on, ...extra } });
      scene.connections = [...wiresOf(scene).filter((c) => !sameTarget(c.to, to)), { to, from: { entity: mapping.id, component: 'inputMapping', prop: 'value' } }];
    };
    for (const entity of entitiesOf(scene)) {
      const parts = entity.components;
      const bend = parts.pressBend, motor = parts.pressMotor;
      if (bend && parts.bend) wire({ entity: entity.id, component: 'bend', prop: 'offset' }, bend, num(bend, 'offset', -30), { travel: 'move', speed: num(bend, 'speed', 360) });
      if (motor && parts.motor) wire({ entity: entity.id, component: 'motor', prop: 'torque' }, motor, num(parts.motor, 'torque', 1), { travel: 'jump' });
      delete parts.pressBend;
      delete parts.pressMotor;
    }
  }
};

// versions <= 30: a "constantForce" on a body becomes its own "forceSource" entity aimed at it
const constantForceToForceSource = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      const push = entity.components.constantForce;
      if (!push) continue;
      const data = { target: entity.id };
      if (push.force !== undefined) data.force = push.force;
      if (push.offset !== undefined) data.at = push.offset;
      if (push.space !== undefined) data.space = push.space;
      const source = addEntity(scene, { forceSource: data }, `push on ${entity.name ?? entity.id}`);
      delete entity.components.constantForce;
      for (const c of wiresOf(scene)) {
        if (c.to.entity === entity.id && c.to.component === 'constantForce') c.to = { entity: source.id, component: 'forceSource', prop: c.to.prop };
      }
    }
  }
};

// versions <= 31: "compliance" values become 0…1 "softness" sliders, including wires that drive them
const complianceToSoftnessSlider = (scenes) => {
  const spring = [['compliance', 'softness']];
  const renamed = { link: spring, angle: spring, bend: spring, pinJoint: spring, rope: [...spring, ['bendCompliance', 'bendSoftness']] };
  const convert = (obj, from, to) => {
    const value = obj[from];
    if (from !== to) delete obj[from];
    if (typeof value === 'number') obj[to] = Math.round(complianceToSlider(value) * 10000) / 10000;
  };
  const newName = (to) => renamed[to.component]?.find(([from]) => from === to.prop);
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      for (const [name, pairs] of Object.entries(renamed)) {
        const data = entity.components[name];
        if (data) for (const [from, to] of pairs) convert(data, from, to);
      }
    }
    // a mapping's own off/on values are converted only when everything it drives is a softness
    const uses = new Map();
    for (const c of wiresOf(scene)) {
      if (c.from.component !== 'inputMapping' || c.from.prop !== 'value') continue;
      const use = uses.get(c.from.entity) ?? { all: 0, softened: 0 };
      use.all += 1;
      if (newName(c.to)) use.softened += 1;
      uses.set(c.from.entity, use);
    }
    for (const c of wiresOf(scene)) {
      const pair = newName(c.to);
      if (pair) c.to = { ...c.to, prop: pair[1] };
    }
    for (const [id, use] of uses) {
      if (use.softened < use.all) continue;
      const mapping = scene.entities[id]?.components.inputMapping;
      if (mapping) for (const key of ['off', 'on']) convert(mapping, key, key);
    }
  }
};

// versions <= 32: every sound file gets an "audio event" asset, and components point at the event instead
const soundsGetAudioEvents = (doc) => {
  const assets = doc.assets;
  if (!assets) return;
  const eventFor = new Map(), events = [];
  for (const id of [...(doc.sounds ?? []), ...Object.keys(assets)]) {
    const asset = assets[id];
    if (asset?.kind !== 'sound' || eventFor.has(id)) continue;
    const eventId = `${id}-event`;
    eventFor.set(id, eventId);
    events.push(eventId);
    const name = asset.content.name.replace(/\.[^.]+$/, '');
    assets[eventId] = { kind: 'audioEvent', content: { name, clips: [id], volume: 0, rate: 1, volumeRange: 0, rateRange: 0 } };
  }
  if (events.length === 0) return;
  doc.audioEvents = events;
  for (const scene of scenesOf(doc.scenes)) {
    for (const entity of entitiesOf(scene)) {
      for (const data of Object.values(entity.components)) {
        if (typeof data.asset === 'string' && eventFor.has(data.asset)) data.asset = eventFor.get(data.asset);
      }
    }
  }
};

// versions <= 33: entity names are dropped
const dropEntityNames = (scenes) => {
  for (const scene of scenesOf(scenes)) for (const entity of entitiesOf(scene)) delete entity.name;
};

const mappingSettings = (mapping) => Object.fromEntries(Object.entries(mapping).filter(([k]) => !['value', 'point', 'flag', 'held', 'component', 'prop'].includes(k)));

// versions <= 34: wires from separate input-mapping entities become a "drives" list on the driven entity
const wiresToDrives = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    const mappings = new Map();
    for (const entity of entitiesOf(scene)) if (entity.components.inputMapping) mappings.set(entity.id, entity.components.inputMapping);
    const drivesFor = new Map();
    for (const c of wiresOf(scene)) {
      if (c.from.component !== 'inputMapping') continue;
      const mapping = mappings.get(c.from.entity);
      if (!mapping || !scene.entities[c.to.entity]) continue;
      if (!drivesFor.has(c.to.entity)) drivesFor.set(c.to.entity, []);
      const drives = drivesFor.get(c.to.entity);
      if (!drives.some((d) => d.component === c.to.component && d.prop === c.to.prop)) drives.push({ ...mappingSettings(mapping), component: c.to.component, prop: c.to.prop });
    }
    for (const id of mappings.keys()) {
      const entity = scene.entities[id];
      if (entity === undefined) continue;
      delete entity.components.inputMapping;
      if (Object.keys(entity.components).length > 0 || drivesFor.has(id)) continue;
      delete scene.entities[id];
      if (scene.exposed) scene.exposed = scene.exposed.filter((e) => e !== id);
    }
    for (const [id, drives] of drivesFor) {
      const entity = scene.entities[id];
      if (entity !== undefined && drives.length > 0) entity.components.inputMapping = { drives };
    }
    delete scene.connections;
  }
};

// every version: a single-target input mapping becomes a one-item "drives" list (or is dropped if it drives nothing)
const singleMappingToDrives = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      const mapping = entity.components.inputMapping;
      if (!mapping || Array.isArray(mapping.drives)) continue;
      const { component, prop } = mapping;
      if (typeof component === 'string' && component !== '' && typeof prop === 'string' && prop !== '') entity.components.inputMapping = { drives: [{ ...mappingSettings(mapping), component, prop }] };
      else delete entity.components.inputMapping;
    }
  }
};

// versions <= 35: the "jointFriction" component becomes the pin joint's turnFriction
const jointFrictionIntoPin = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      const friction = entity.components.jointFriction;
      if (!friction) continue;
      delete entity.components.jointFriction;
      const joint = entity.components.pinJoint;
      if (joint && typeof friction.torque === 'number') joint.turnFriction = friction.torque;
    }
    for (const entity of entitiesOf(scene)) {
      const drives = entity.components.inputMapping?.drives;
      if (!Array.isArray(drives)) continue;
      for (const d of drives) {
        if (d.component !== 'jointFriction' || d.prop !== 'torque') continue;
        d.component = 'pinJoint';
        d.prop = 'turnFriction';
      }
    }
  }
};

// versions <= 36: softness sliders become compliance-scaled numbers, volumes (0…1) become decibels
const softnessSliderToCompliance = (doc) => {
  const soft = [['softness', sliderToCompliance]], loud = [['volume', volumeToDecibels]];
  const table = { link: soft, angle: soft, bend: soft, pinJoint: soft, rope: [...soft, ['bendSoftness', sliderToCompliance]], soundPlayer: loud, collisionSound: loud };
  const convert = (obj, key, fn) => {
    if (typeof obj[key] === 'number') obj[key] = fn(obj[key]);
  };
  for (const scene of scenesOf(doc.scenes)) {
    for (const entity of entitiesOf(scene)) {
      for (const [name, rules] of Object.entries(table)) {
        const data = entity.components[name];
        if (data) for (const [key, fn] of rules) convert(data, key, fn);
      }
      const drives = entity.components.inputMapping?.drives;
      if (!Array.isArray(drives)) continue;
      for (const d of drives) {
        const rule = table[d.component]?.find(([key]) => key === d.prop);
        if (rule) for (const end of ['off', 'on']) convert(d, end, rule[1]);
      }
    }
  }
  for (const asset of Object.values(doc.assets ?? {})) if (asset?.kind === 'audioEvent') convert(asset.content, 'volume', volumeToDecibels);
};

// versions <= 37: a collision's single "layer" number becomes a "layers" bit mask
const layerToLayerMask = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      const collision = entity.components.collision;
      if (!collision) continue;
      const layer = num(collision, 'layer', 0);
      delete collision.layer;
      collision.layers = layer >= 0 && layer < 32 ? 1 << layer : 0;
    }
  }
};

// versions <= 37: the layer-mask table leaves the settings
const dropLayerMaskSettings = (doc) => {
  if (doc.settings) delete doc.settings.layerMasks;
};

// applies `change` to every copy of one component's data: the component itself and instance overrides of it
const eachComponentData = (entity, name, change) => {
  if (entity.components[name] !== undefined) change(entity.components[name]);
  for (const data of Object.values(entity.components)) {
    const overrides = data.overrides;
    if (!overrides || typeof overrides !== 'object') continue;
    for (const o of Object.values(overrides)) if (o?.[name] && typeof o[name] === 'object') change(o[name]);
  }
};

// versions <= 40: a line's "radius" becomes its "width" (twice as much)
const lineRadiusToWidth = (scenes) => {
  const double = (obj, from, to) => {
    const value = obj[from];
    if (typeof value !== 'number') return;
    obj[to] = value * 2;
    if (from !== to) delete obj[from];
  };
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      eachComponentData(entity, 'line', (line) => double(line, 'radius', 'width'));
      const drives = entity.components.inputMapping?.drives;
      if (!Array.isArray(drives)) continue;
      for (const d of drives) {
        if (d.component !== 'line' || d.prop !== 'radius') continue;
        d.prop = 'width';
        double(d, 'off', 'off');
        double(d, 'on', 'on');
      }
    }
  }
};

// versions <= 41: a circle's "center" is renamed "offset"
const circleCenterToOffset = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      eachComponentData(entity, 'circle', (circle) => {
        if (circle.center === undefined) return;
        circle.offset = circle.center;
        delete circle.center;
      });
      const drives = entity.components.inputMapping?.drives;
      if (Array.isArray(drives)) for (const d of drives) if (d.component === 'circle' && d.prop === 'center') d.prop = 'offset';
    }
  }
};

// versions <= 43: a pin holding three or more parts is split into pins of two
const splitPinsIntoPairs = (scenes) => {
  const body = (b) => b ?? '';
  const pairKey = (a, b) => (a < b ? `${a}\n${b}` : `${b}\n${a}`);
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      const joint = entity.components.pinJoint;
      if (!joint?.parts) continue;
      const parts = joint.parts.filter((p, i) => joint.parts.findIndex((q) => body(q.body) === body(p.body)) === i);
      if (parts.length <= 2) continue;
      const bends = entitiesOf(scene).map((e) => e.components.bend).filter((b) => b !== undefined && b.joint === entity.id);
      const motor = entity.components.motor;
      // the part every pair is built on: with a motor the first one, else the one the most bends use
      let hub = 0;
      if (!motor) {
        hub = parts.findIndex((p) => body(p.body) !== '');
        let most = 0;
        parts.forEach((p, i) => {
          const id = body(p.body);
          if (id === '') return;
          const uses = bends.filter((b) => body(b.a) === id || body(b.b) === id).length;
          if (uses > most) [hub, most] = [i, uses];
        });
      }
      const pairs = parts.filter((p, i) => i !== hub).map((p) => [parts[hub], p]);
      const fromHub = pairs.length;
      const keys = new Set(pairs.map(([a, b]) => pairKey(body(a.body), body(b.body))));
      for (const bend of bends) {
        const key = pairKey(body(bend.a), body(bend.b));
        if (keys.has(key)) continue;
        const a = parts.find((p) => body(p.body) === body(bend.a)), b = parts.find((p) => body(p.body) === body(bend.b));
        if (!a || !b) continue;
        pairs.push([a, b]);
        keys.add(key);
      }
      const settings = Object.fromEntries(Object.entries(joint).filter(([k]) => k !== 'parts'));
      const worldFirst = (pair) => (!entity.components.motor && body(pair[1].body) === '' ? [pair[1], pair[0]] : pair);
      const ids = new Map();
      pairs.forEach((pair, i) => {
        const fresh = motor && i < fromHub ? { motor: { ...motor } } : {};
        const components = i === 0 ? entity.components : fresh;
        components.pinJoint = { ...settings, parts: worldFirst(pair) };
        ids.set(pairKey(body(pair[0].body), body(pair[1].body)), i === 0 ? entity.id : addEntity(scene, components).id);
      });
      for (const bend of bends) {
        const id = ids.get(pairKey(body(bend.a), body(bend.b)));
        if (id !== undefined) bend.joint = id;
      }
    }
  }
};

// versions <= 44: a bend moves from its own entity onto the pin it bends (mirrored if the pin lists the parts the other way)
const bendsOntoPins = (scenes) => {
  const world = '\0world';
  const body = (b) => (b === undefined || b === '' ? world : b);
  const or = (v, fallback) => (typeof v === 'number' ? v : fallback);
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene).filter((e) => e.components.bend !== undefined && e.components.pinJoint === undefined)) {
      const bend = entity.components.bend;
      delete scene.entities[entity.id];
      const pin = scene.entities[bend.joint ?? ''];
      const joint = pin?.components.pinJoint;
      if (!pin || !joint || pin.components.bend) continue;
      const held = (joint.parts ?? []).map((p) => p.body).filter((b) => !!b);
      const first = body(held[0]), second = held.length > 1 ? body(held[1]) : world;
      const mirrored = body(bend.a) === second && body(bend.b) === first && first !== second;
      const { joint: _joint, a: _a, b: _b, ...kept } = bend;
      pin.components.bend = mirrored ? { ...kept, min: -or(bend.max, 180), max: -or(bend.min, 0), offset: -or(bend.offset, 0) } : kept;
      const drives = entity.components.inputMapping?.drives;
      const moved = (Array.isArray(drives) ? drives : [])
        .filter((d) => d.component === 'bend')
        .map((d) => (mirrored && d.prop === 'offset' ? { ...d, off: -or(d.off, 0), on: -or(d.on, 0) } : d));
      if (moved.length === 0) continue;
      const own = pin.components.inputMapping;
      pin.components.inputMapping = { ...own, drives: [...(Array.isArray(own?.drives) ? own.drives : []), ...moved] };
    }
  }
};

// versions <= 45: collision groups listed their members; now each member lists its groups
const groupMembersOntoCollisions = (scenes) => {
  for (const scene of scenesOf(scenes)) {
    for (const entity of entitiesOf(scene)) {
      const set = entity.components.collisionGroup;
      if (set === undefined) continue;
      const members = set.members;
      delete set.members;
      if (!Array.isArray(members)) continue;
      for (const id of members) {
        const collision = scene.entities[id]?.components.collision;
        if (collision !== undefined) collision.groups = [...(Array.isArray(collision.groups) ? collision.groups : []), entity.id];
      }
    }
  }
};

// ---- what his reader does after the upgrades: fill in defaults, unfold instances, drop dead references ----

const mergeDefaults = (fallback, value) => {
  if (value === undefined) return fallback;
  if (!isObject(fallback) || !isObject(value)) return value;
  for (const [k, v] of Object.entries(fallback)) value[k] = mergeDefaults(v, value[k]);
  return value;
};
const fillDefaults = (scene, types) => {
  for (const entity of entitiesOf(scene)) {
    for (const [name, data] of Object.entries(entity.components)) {
      if (types[name]) entity.components[name] = mergeDefaults(types[name].create(), data);
    }
  }
};

// moves what a component holds in world coordinates into an instance's place
const placeComponent = (name, data, frame, components) => {
  const turn = Math.atan2(frame.sin, frame.cos) * 180 / Math.PI;
  const move = (p, f = frame) => xy(f.x + f.cos * p.x - f.sin * p.y, f.y + f.sin * p.x + f.cos * p.y);
  const spin = { ...frame, x: 0, y: 0 };
  if (name === 'transform') return { ...data, pos: move(data.pos), rotation: data.rotation + turn };
  if (name === 'instance') return { ...data, at: move(xy(data.at?.x ?? 0, data.at?.y ?? 0)), rotation: (data.rotation ?? 0) + turn };
  if (name === 'line') return !data.points || components.transform ? data : { ...data, points: data.points.map((p) => move(p)) };
  if (name === 'rope') {
    const f = components.transform ? spin : frame;
    const out = { ...data };
    if (data.points) out.points = data.points.map((p) => move(p, f));
    if (data.pose) out.pose = data.pose.map((s) => ({ ...s, pos: move(s.pos, f), rotation: s.rotation + turn }));
    return out;
  }
  if (name === 'pinJoint') {
    return pinnedParts(data).some((p) => !isBodyPart(p)) ? { ...data, parts: data.parts.map((p) => (isBodyPart(p) ? p : { ...p, at: move(p.at) })) } : data;
  }
  if (name === 'forceSource') {
    const out = { ...data };
    if (data.target === undefined) out.at = move(data.at);
    if (data.space !== 'local') out.force = move(data.force, spin);
    return out;
  }
  return data;
};

// copies the entities of every placed scene into the scene, as "instanceId/memberId"
const expandInstances = (scene, types, scenes) => {
  const instancesIn = (s) => entitiesOf(s).filter((e) => e.components.instance !== undefined);
  const expand = (placed) => {
    const instance = scene.entities[placed.id]?.components.instance;
    const source = instance && scenes[instance.scene];
    if (!instance || !source) return;
    const angle = (instance.rotation ?? 0) * Math.PI / 180;
    const frame = { cos: Math.cos(angle), sin: Math.sin(angle), x: instance.at?.x ?? 0, y: instance.at?.y ?? 0 };
    const mapId = (id) => (source.entities[id] ? `${placed.id}/${id}` : id);
    for (const original of entitiesOf(source)) {
      const id = mapId(original.id);
      // overrides from every enclosing instance, the outermost winning
      let overrides;
      for (let at = id.lastIndexOf('/'); at > 0; at = id.lastIndexOf('/', at - 1)) {
        const set = scene.entities[id.slice(0, at)]?.components.instance?.overrides?.[id.slice(at + 1)];
        if (!set) continue;
        overrides ??= {};
        for (const [name, props] of Object.entries(set)) overrides[name] = { ...overrides[name], ...props };
      }
      const names = new Set([...Object.keys(original.components), ...Object.keys(overrides ?? {})]);
      const merged = {};
      for (const name of names) merged[name] = structuredClone({ ...original.components[name], ...overrides?.[name] });
      const components = {};
      for (const name of names) {
        let data = { ...merged[name] };
        if (types[name]) data = mapComponentRefs(types[name], structuredClone(data), mapId);
        components[name] = placeComponent(name, data, frame, merged);
      }
      const entity = { id, components };
      if (original.name !== undefined) entity.name = original.name;
      scene.entities[id] = entity;
    }
    return instancesIn(source).map((e) => scene.entities[mapId(e.id)]).filter((e) => e !== undefined);
  };
  const done = new Set();
  for (let depth = 0; depth < 8; depth++) {
    const waiting = instancesIn(scene).filter((e) => !done.has(e.id));
    if (waiting.length === 0) return;
    for (const entity of waiting) {
      done.add(entity.id);
      expand(entity);
    }
  }
};

// clears references to entities that are gone, and removes what cannot live without them
const dropDeadReferences = (scene, types) => {
  for (;;) {
    const dead = [];
    for (const entity of entitiesOf(scene)) {
      for (const [name, data] of Object.entries(entity.components)) {
        const type = types[name];
        if (!type) continue;
        let lost = false;
        entity.components[name] = mapComponentRefs(type, data, (id) => {
          if (scene.entities[id] !== undefined) return id;
          lost = true;
          return undefined;
        });
        if (lost && type.needsRefs?.(entity.components[name])) dead.push(entity.id);
      }
    }
    if (dead.length === 0) return;
    for (const id of dead) delete scene.entities[id];
  }
};

const finish = (doc) => {
  for (const script of Object.values(doc.scripts ?? {})) {
    const props = script.manifest?.props;
    if (!(props?.kind === 'struct' && props.fields && typeof props.fields === 'object')) script.manifest = { props: { kind: 'struct', fields: {} } };
  }
  const types = componentTypes(doc);
  for (const scene of scenesOf(doc.scenes)) {
    for (const id of Object.keys(scene.entities)) {
      const slash = id.indexOf('/');
      if (slash > 0 && slash < id.length - 1) delete scene.entities[id];
    }
  }
  for (const scene of scenesOf(doc.scenes)) fillDefaults(scene, types);
  for (const scene of scenesOf(doc.scenes)) expandInstances(scene, types, doc.scenes);
  for (const scene of scenesOf(doc.scenes)) dropDeadReferences(scene, types);
  return doc;
};

// ---- for the editor (js/draw-edits.js): the same care his loader takes, on a scene that was edited ----
// a component as his editor makes it: every value at its default (undefined: not one of his)
export const drawComponentDefault = (name) => (DEFAULTS[name] ? DEFAULTS[name]() : undefined);
export const drawComponentNames = () => Object.keys(DEFAULTS);
// where each component names other entities ('*': every item of a list)
export const DRAW_REFS = REFS;
// entities as a file's would be after loading: values left out are filled in, references to entities that
// are gone are cleared, and what cannot live without them (a link with one end) is removed. A new object.
export function tidyDrawEntities(entities, scripts) {
  const types = componentTypes({ scripts }), scene = { entities: structuredClone(entities) };
  for (const [id, e] of Object.entries(scene.entities)) { if (!e || typeof e !== 'object' || !e.components || typeof e.components !== 'object') delete scene.entities[id]; else e.id = id; }
  fillDefaults(scene, types);
  dropDeadReferences(scene, types);
  return scene.entities;
}

// the optional parts of a file that are carried over, each only if it looks right
const isText = (v) => typeof v === 'string' && v !== '';
const isBag = (v) => !!v && typeof v === 'object';
const CARRIED = { scripts: isBag, scriptBundle: isText, scriptPackage: isBag, scriptBuildId: isText, scriptHistory: Array.isArray, assets: isBag, sounds: Array.isArray, audioEvents: Array.isArray, settings: isBag };

// takes the parsed JSON of a scene file (any version 25…46); returns a new version-46 object, or null if it is not one of his
export function upgradeDrawDoc(json) {
  if (!json || typeof json !== 'object') return null;
  const version = json.version;
  if (!Number.isInteger(version) || version < OLDEST || version > DRAW_VERSION) return null;
  if (!json.scenes || typeof json.scenes !== 'object') return null;
  const file = structuredClone(json);
  const scenes = {};
  for (const [key, scene] of Object.entries(file.scenes)) scenes[key] = { entities: {}, ...scene };
  const root = file.root && scenes[file.root] ? file.root : Object.keys(scenes)[0];
  if (!root) return null;
  const doc = { id: file.id || newId('doc'), name: file.name || 'Untitled', updatedAt: file.updatedAt ?? Date.now(), version: DRAW_VERSION, scenes, root };
  for (const [key, ok] of Object.entries(CARRIED)) if (ok(file[key])) doc[key] = file[key];

  // his order, which is not the order of the version numbers
  if (version <= 39) collidersBecomeShapes(scenes);
  if (version <= 42) renameBehaviours(scenes);
  if (version === 25) unscaleAnchors(scenes);
  if (version <= 38) drawOrderToGraphic(scenes);
  if (version <= 26) sortJointPartsByDrawOrder(scenes);
  if (version <= 27) tidyDrawingColors(doc.assets);
  if (version <= 28) shapesGetCollision(scenes);
  if (version <= 29) pressComponentsToWires(scenes);
  if (version <= 30) constantForceToForceSource(scenes);
  if (version <= 31) complianceToSoftnessSlider(scenes);
  if (version <= 32) soundsGetAudioEvents(doc);
  if (version <= 33) dropEntityNames(scenes);
  if (version <= 34) wiresToDrives(scenes);
  singleMappingToDrives(scenes);
  if (version <= 35) jointFrictionIntoPin(scenes);
  if (version <= 36) softnessSliderToCompliance(doc);
  if (version <= 37) {
    layerToLayerMask(scenes);
    dropLayerMaskSettings(doc);
  }
  if (version <= 40) lineRadiusToWidth(scenes);
  if (version <= 41) circleCenterToOffset(scenes);
  if (version <= 43) splitPinsIntoPairs(scenes);
  if (version <= 44) bendsOntoPins(scenes);
  if (version <= 45) groupMembersOntoCollisions(scenes);
  return finish(doc);
}
