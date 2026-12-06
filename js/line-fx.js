// Line effects shared by the canvas scenes (tapeworm, One strand, …): ways an ink line can move.
//
//   gape    — a line parts around a point, like the crack opening while the tapeworm inches down
//             or lips opening to swallow. gapeWeight() is how much a point takes part (1 at the
//             centre, fading with distance); offset = direction × amount × weight.
//   tremble — a stretch of line shivers, strongest around where it was hit, the ends held still,
//             and calms down by itself (the cheek trembling when a hair is plucked).
//
// The numbers each scene exposes in its editor panel (and their defaults, which keep the tapeworm
// exactly as it was):
//   gape        how far the line parts (× the letter size)            tapeworm 0.55
//   gapeWidth   how far along the line the parting reaches             tapeworm 9 samples
//   tremble     how strong a tremble is (× 0.15 letter)                 1
//   trembleSpeed shivers per second                                    3
//   trembleTime seconds until it has calmed down (to a tenth)          ~1.9
export const gauss = (d, r) => Math.exp(-((d / Math.max(1e-6, r)) ** 2));

// how much a point takes part in a gape, by its distance (px, or samples along the line) to the centre
export const gapeWeight = (d, width) => gauss(d, width);

// per-tick decay that brings a level down to a tenth in `seconds` at `hz` ticks a second
export const decayFor = (seconds, hz = 120) => Math.pow(0.1, 1 / Math.max(1, seconds * hz));

// One trembling stretch of line (e.g. a cheek). kick() starts or adds to it; tick() calms it down;
// offset() is the displacement along the line's normal for point i (u = 0…1 along the stretch,
// so both ends stay put; root = where it was hit).
export function createTremble({ amplitude = 1, speed = 3, seconds = 1.9, spread = 14, hz = 120 } = {}) {
  let level = 0, root = 0, decay = decayFor(seconds, hz);
  return {
    get level() { return level; },
    get root() { return root; },
    set(v, at = root) { level = v; root = at; },
    kick(at, strength = 1, max = 1.4) { level = Math.min(max, level + strength); root = at; },
    tick() { if (level > 0) { level *= decay; if (level < 0.01) level = 0; } },
    offset(i, u, t) {
      if (level <= 0) return 0;
      const env = Math.sin(Math.PI * u) * (0.5 + 0.9 * gauss(i - root, spread));
      return amplitude * level * env * Math.sin(t * Math.PI * 2 * speed + i * 0.12);
    },
    configure(o = {}) { if (o.amplitude !== undefined) amplitude = o.amplitude; if (o.speed !== undefined) speed = o.speed; if (o.seconds !== undefined) decay = decayFor(o.seconds, hz); if (o.spread !== undefined) spread = o.spread; }
  };
}
