// draw-arrange.js — arranging parts on the page: what a dragged part snaps to, and how chosen parts are lined
// up or spread out. Pure: boxes are { x0, y0, x1, y1 } in CSS px of the page, as the editor sees it.

const middle = b => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
export function union(boxes) {
  const list = boxes.filter(Boolean);
  if (!list.length) return null;
  return { x0: Math.min(...list.map(b => b.x0)), y0: Math.min(...list.map(b => b.y0)), x1: Math.max(...list.map(b => b.x1)), y1: Math.max(...list.map(b => b.y1)) };
}

// the lines of a box along one axis, its middle first (so that of two equally near, middles meet)
const lines = (b, a) => {
  const lo = b[`${a}0`], hi = b[`${a}1`];
  return lo === hi ? [lo] : [(lo + hi) / 2, lo, hi];
};

// `box`: what is being dragged, where the pointer alone would put it. targets: boxes to snap to ({ …, page: true }:
// the page, only its middle counts). tol: how near is near, px. axes: { x, y } the directions that may move.
// Gives { dx, dy, guides: [{ axis, at, from, to }] } — a guide is the line of `axis` = at, from..to the other way.
export function snapMove(box, targets, tol, axes = { x: true, y: true }) {
  const aims = a => targets.flatMap(t => (t.page ? [{ at: middle(t)[a], t }] : lines(t, a).map(at => ({ at, t }))));
  const shift = {}, guides = [];
  for (const a of ['x', 'y']) {
    shift[a] = 0;
    if (!axes[a]) continue;
    let best = null;
    for (const m of lines(box, a)) for (const { at } of aims(a)) {
      const d = at - m;
      if (Math.abs(d) <= tol && (best === null || Math.abs(d) < Math.abs(best) - 1e-9)) best = d;
    }
    if (best !== null) shift[a] = best;
  }
  const moved = { x0: box.x0 + shift.x, x1: box.x1 + shift.x, y0: box.y0 + shift.y, y1: box.y1 + shift.y };
  for (const a of ['x', 'y']) {
    if (!axes[a]) continue;
    const o = a === 'x' ? 'y' : 'x', mine = lines(moved, a), found = [];
    for (const { at, t } of aims(a)) {
      if (!mine.some(m => Math.abs(m - at) < 0.5)) continue;
      const from = t.page ? t[`${o}0`] : Math.min(t[`${o}0`], moved[`${o}0`]), to = t.page ? t[`${o}1`] : Math.max(t[`${o}1`], moved[`${o}1`]);
      const same = found.find(g => Math.abs(g.at - at) < 0.5);
      if (same) { same.from = Math.min(same.from, from); same.to = Math.max(same.to, to); } else found.push({ axis: a, at, from, to });
    }
    guides.push(...found);
  }
  return { dx: shift.x, dy: shift.y, guides };
}

export const ALIGNS = [
  // [how, menu words, icon, help]
  ['left', 'Align left', 'alignLeft', 'Moves the chosen parts so their left edges are on one line.'],
  ['center', 'Align centre', 'alignCenter', 'Moves the chosen parts so their middles are one above another.'],
  ['right', 'Align right', 'alignRight', 'Moves the chosen parts so their right edges are on one line.'],
  ['top', 'Align top', 'alignTop', 'Moves the chosen parts so their tops are level.'],
  ['middle', 'Align middle', 'alignMiddle', 'Moves the chosen parts so their middles are level.'],
  ['bottom', 'Align bottom', 'alignBottom', 'Moves the chosen parts so their bottoms are level.'],
  ['across', 'Distribute across', 'distributeH', 'Spaces the chosen parts evenly from left to right; the two at the ends stay. Needs three parts.'],
  ['down', 'Distribute down', 'distributeV', 'Spaces the chosen parts evenly from top to bottom; the two at the ends stay. Needs three parts.']
];
export const needs = how => (how === 'across' || how === 'down' ? 3 : 2);

// items: [{ id, box }]. Gives [{ id, dx, dy }] (px) for those that have to move.
export function arrange(items, how) {
  if (items.length < needs(how)) return [];
  const all = union(items.map(i => i.box)), mid = middle(all);
  let out;
  if (how === 'across' || how === 'down') {
    const a = how === 'across' ? 'x' : 'y';
    const seq = [...items].sort((p, q) => middle(p.box)[a] - middle(q.box)[a]);
    const size = b => b[`${a}1`] - b[`${a}0`], first = seq[0].box, last = seq[seq.length - 1].box;
    // the room between the first and the last, shared out as equal gaps
    const gap = (last[`${a}0`] - first[`${a}1`] - seq.slice(1, -1).reduce((n, i) => n + size(i.box), 0)) / (seq.length - 1);
    let at = first[`${a}1`];
    out = seq.slice(1, -1).map(i => {
      const d = at + gap - i.box[`${a}0`];
      at += gap + size(i.box);
      return { id: i.id, dx: a === 'x' ? d : 0, dy: a === 'y' ? d : 0 };
    });
  } else {
    out = items.map(({ id, box }) => ({
      id,
      dx: how === 'left' ? all.x0 - box.x0 : how === 'right' ? all.x1 - box.x1 : how === 'center' ? mid.x - middle(box).x : 0,
      dy: how === 'top' ? all.y0 - box.y0 : how === 'bottom' ? all.y1 - box.y1 : how === 'middle' ? mid.y - middle(box).y : 0
    }));
  }
  return out.filter(m => Math.abs(m.dx) > 1e-6 || Math.abs(m.dy) > 1e-6);
}
