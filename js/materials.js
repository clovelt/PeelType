// materials.js — the shared material library (docs/prefabs-schema.md §5.2). A material is what an
// object is made of: how far a touch grabs it, how hard a hand can push it, how heavy, stiff, grippy,
// floaty or tearable it is. Prefab documents carry them as assets; each entity names one and may
// override fields. Every field is optional in a config; the editor lists those a material has.
//
//   MATERIALS        the built-in materials and their default values
//   MATERIAL_FIELDS  field → [min, max, step, one-sentence help]
//   normalizeMaterials(raw) → every built-in material with each field clamped to its range

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const num = (v, d) => { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? d : n; };

export const MATERIALS = {
  spaghetti: { grab: 2.2, mass: 0.15, weight: 1, stiffness: 1, cooked: 0.45, friction: 0.35, buoyancy: 0.7, snap: 5 },
  packet: { grab: 1.2, hand: 1, mass: 0.04, weight: 1, stiffness: 1, bend: 0.12, friction: 0.25, buoyancy: 0.9 },
  strip: { grab: 1.4, mass: 0.04, weight: 0.6, stiffness: 0.6, tear: 0.08, toughness: 6, friction: 0.5 },
  water: { grab: 2.5, mass: 0.2, weight: 1, friction: 0.2, flow: 0.1, slosh: 0.99, viscosity: 0.03, drag: 0.3, evaporate: 0.6, clump: 4 },
  pot: { grab: 1.2, hand: 1.8, mass: 200, friction: 0.3 },
  plate: { grab: 1.2, hand: 1, mass: 8, friction: 0.6 },
  faucet: { grab: 1.2 },
  knob: { grab: 1.2 }
};
export const MATERIAL_FIELDS = {
  grab: [0.2, 6, 0.1, 'How far from it a touch still grabs it (letters). Spaghetti: every strand within it comes along, a handful.'],
  hand: [0.1, 5, 0.05, 'How hard you can push or pull it while you hold it (× a hand; the pot takes both hands).'],
  mass: [0.05, 500, 0.05, 'How heavy it is to move (spaghetti, packet, water: per letter / point; pot, plate: all of it, empty).'],
  weight: [0, 4, 0.05, 'How heavy it falls (× gravity).'],
  stiffness: [0, 1, 0.01, 'How stiff it is, 0–1 (spaghetti: raw, 1 = a rigid rod; packet: how little the film stretches).'],
  cooked: [0, 1, 0.01, 'How much cooked spaghetti resist bending, 0–1 (low = limp).'],
  bend: [0, 1, 0.01, 'How much the film resists bending, 0–1 (low = a loose bag).'],
  tear: [0.005, 1, 0.005, 'How much pull each stitch of the strip holds before it tears (× the full packet\'s weight).'],
  toughness: [0, 60, 1, 'How long a row of stitches holds under too much pull before it tears (0 = at once; a harder pull tears faster).'],
  friction: [0, 1, 0.01, 'How much it grips what it touches, 0–1.'],
  buoyancy: [0, 1.5, 0.05, 'How much the water holds it up (1 = weightless in water).'],
  flow: [0.02, 0.5, 0.01, 'How fast the water levels out and how quick its waves are.'],
  slosh: [0.9, 0.9999, 0.0005, 'How long its waves keep going (closer to 1 = longer).'],
  viscosity: [0, 0.2, 0.005, 'How thick it is: how fast bumps in the surface even out.'],
  drag: [0, 5, 0.1, 'How much a thin layer drags on the pot\'s bottom (px).'],
  evaporate: [0, 10, 0.1, 'Letters of water that boil off as steam per second, at full boil.'],
  clump: [1, 8, 1, 'Most letters of water that hold together in one drop (they split when they hit something hard).'],
  snap: [1, 40, 1, 'Knocks (clicks in quick succession on one spot) that snap a raw strand in two.']
};

export function normalizeMaterials(raw = {}) {
  const m = raw || {}, mat = {};
  for (const [name, d] of Object.entries(MATERIALS)) {
    const r = m[name] || {}, o = {};
    for (const [f, def] of Object.entries(d)) { const [lo, hi] = MATERIAL_FIELDS[f]; o[f] = clamp(num(r[f], def), lo, hi); }
    mat[name] = o;
  }
  return mat;
}
