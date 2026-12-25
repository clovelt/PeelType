// char-art.js — pictures drawn with letters.
//
// A text part may show, in place of a text, a picture made of letters: its `ttText.art` (js/tt/text-part.js sets
// it line by line as a page sets a <pre>, js/tt/stage.js draws it). A picture is a sheet of cells, `cols` of them
// across; its lines are counted up from its ground line, line 0: `below` lines under it, `tall` lines of column
// on it, `above` lines over that. It is painted by its `layers` in turn, each by one brush of BRUSHES, a later
// layer over an earlier one. A layer with at: 'tall' counts its lines from the top of the column, so a picture
// grows by one number. Columns are counted from the middle one. A cell holds a letter and a tone: a name that
// the picture's `tones` give a colour and a weight (`palettes`: other colours for the same names, under a name
// of their own; `palette` says which is on).
//
//   art: { below, tall, above, tones: { name: '#rrggbb' | { color, weight } }, palettes: { name: { … } }, palette, layers: [{ type, … }] }
//   pictureOf(art, cols) → { cols, low, rows, chars, tones, names, tone(name) → its number, at(h) → where line h starts in chars and tones (-1: no such line) }
//   toneLook(art, name) → { color: '#rrggbb' | '', weight: number | 0 } ('' and 0: the text's own)
//
// The brushes are Gustavo's own, from "¿Qué hace un chicle dando la vuelta a un árbol?", number for number:
// what a layer says is where, how big, with which letters and tones; how a brush scatters them is the brush's.
// Like the blocks' tables, every brush carries its own words, so an editor lists them from here.
//
// Pure: no DOM.

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// the same number for the same two numbers, between 0 and 1: what makes a picture look hand-made and stay the same
export const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

// the first of [[limit, what]…] whose limit `v` is under (a limit of null: whatever is left)
const under = (list, v, d) => { for (const [limit, what] of list) if (limit === null || v < limit) return what; return d; };

// ── the brushes ──
// paint(sheet, layer): sheet = { cols, mid (the middle column), tall, base (the line the layer counts from),
// set(x, line, ch, tone), put(x, line, text, tone) }; x: a column of the sheet, from 0.
export const BRUSHES = {
  // a band of bark up the middle: rough below, smooth above (how far up it turns: `turn`, as shares of `tall`)
  bark: {
    es: 'una columna de corteza', en: 'a column of bark',
    paint(s, l) {
      const half = num(l.half, 4), from = num(l.from, 0), lines = l.lines === 'tall' ? s.tall : num(l.lines, s.tall);
      for (let n = 0; n < lines; n++) { const h = s.base + from + n; for (let dx = -half; dx <= half; dx++) { const [ch, tone] = barkAt(s, l, dx, h, half); s.set(s.mid + dx, h, ch, tone); } }
    }
  },
  // short dry twigs on the sides of the column, on one line in every so many
  stubs: {
    es: 'ramitas secas a los lados', en: 'dry twigs on its sides',
    paint(s, l) {
      const half = num(l.half, 4), every = Math.max(1, num(l.every, 7)), on = num(l.on, 3), from = s.tall * num(l.from, 0.5), end = s.tall - num(l.stop, 2), left = l.left || ['`-.', '`-.__'], right = l.right || [".-'", "__.-'"];
      for (let h = 0; h < s.tall; h++) {
        if (h < from || h >= end || h % every !== on) continue;
        const r = noise(h, 5), long = noise(h, 9) > num(l.long, 0.6) ? 1 : 0;
        if (r < 0.5) s.put(s.mid - half - left[long].length, h, left[long], l.tone || '');
        else s.put(s.mid + half + 1, h, right[long], l.tone || '');
      }
    }
  },
  // clumps of leaves: each of `pads` is [x, y, half its width, half its height]
  clump: {
    es: 'manchas de hojas', en: 'clumps of leaves',
    paint(s, l) {
      const chars = Array.from(l.chars || '#'), tones = l.tones || [''], N = narrowing(s, l.narrow);
      for (const pad of l.pads || []) {
        const px = N ? N.x(pad[0]) : pad[0], py = pad[1], rx = N ? Math.max(N.least, pad[2] * N.k) : pad[2], ry = pad[3];
        for (let y = Math.floor(py - ry); y <= py + ry; y++) for (let x = Math.floor(px - rx); x <= px + rx; x++) {
          const d = ((x - px) / rx) ** 2 + ((y - py) / ry) ** 2, r = noise(x + 25, y + 7);
          if (d > 1.25 || r < (d > 0.65 ? 0.48 : y < py ? 0.28 : 0.1)) continue;
          const tone = clamp(Math.round(2.4 + (y - py) / ry * 1.3 + (noise(y, x + 22) - 0.5) * 2), 1, tones.length);
          s.set(s.mid + x, s.base + y, chars[Math.floor(noise(x + 22, y + 9) * chars.length)], tones[tone - 1]);
        }
      }
    }
  },
  // branches: each of `paths` goes through [x, y, how thick]…; it is drawn with / \ | or level strokes by its slope
  limb: {
    es: 'ramas', en: 'branches',
    paint(s, l) {
      const tip = num(l.tip, 2), T = l.tones || {}, C = l.chars || {}, thin = C.thin || '~-~_', N = narrowing(s, l.narrow);
      for (const raw of l.paths || []) {
        const path = N ? raw.map(([x, y, w]) => [N.x(x), y, w]) : raw, cells = [];
        for (let k = 1; k < path.length; k++) {
          const [x0, y0, w0 = 1] = path[k - 1], [x1, y1, w1 = 1] = path[k], dx = x1 - x0, dy = y1 - y0;
          const flat = Math.abs(dx) > Math.abs(dy) * 1.8, steep = Math.abs(dy) > Math.abs(dx) * 1.6;
          const steps = Math.max(1, Math.round(flat ? Math.abs(dx) : Math.max(Math.abs(dy), steep ? 0 : Math.abs(dx))));
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            cells.push({ x: x0 + dx * t, y: Math.round(y0 + dy * t), w: Math.round(w0 + (w1 - w0) * t), flat, ch: flat ? (w0 > 1 ? C.thick || '=' : thin[(i + k) % thin.length]) : steep ? C.up || '|' : dx * dy > 0 ? C.rise || '/' : C.fall || '\\' });
          }
        }
        cells.slice(0, cells.length - tip).forEach(({ x, y, w, ch, flat }, i) => {
          if (flat) { s.set(Math.round(s.mid + x), s.base + y, ch, i % 3 ? T.mid || '' : T.shade || ''); return; } // nearly level: one stroke
          const left = Math.round(s.mid + x - (w - 1) / 2); // upright: two rims and what is between
          for (let k = 0; k < w; k++) s.set(left + k, s.base + y, k === 0 || k === w - 1 || noise(k, y) < 0.2 ? ch : ' ', w === 1 ? T.mid || '' : k === 0 ? T.lit || '' : k === w - 1 ? T.shade || '' : T.mid || '');
        });
      }
    }
  },
  // one line of grass: a letter in every cell, or in a share of them, leaving `gap` cells free on each side of the middle
  strip: {
    es: 'una línea de hierba', en: 'a line of grass',
    paint(s, l) {
      const chars = Array.from(l.chars || 'w'), tones = l.tones || [''], h = s.base + num(l.row, 0), [gate, pick, shade] = l.seeds || [null, 0, 0], share = num(l.share, 1), gap = num(l.gap, -1);
      for (let x = 0; x < s.cols; x++) {
        if (Math.abs(x - s.mid) <= gap || (gate !== null && share < 1 && !(noise(x, gate) < share))) continue;
        s.set(x, h, chars[Math.floor(noise(x, pick) * chars.length)], tones[Math.floor(noise(x, shade) * tones.length)]);
      }
    }
  },
  // words on a line: in the middle of it, or starting `col` cells from the middle; `tints`: [[word, tone]…] of them in another tone
  words: {
    es: 'unas palabras', en: 'some words',
    paint(s, l) {
      const text = String(l.text ?? ''), h = s.base + num(l.row, 0), x0 = typeof l.col === 'number' ? s.mid + l.col : Math.round(s.mid - (text.length - 1) / 2);
      s.put(x0, h, text, l.tone || '');
      for (const [word, tone] of l.tints || []) { const at = text.indexOf(word); if (at >= 0) s.put(x0 + at, h, word, tone); }
    }
  }
};
// one cell of bark: `dx` columns from the middle, on line `h`
function barkAt(s, l, dx, h, half) {
  const R = l.rough || {}, S = l.smooth || {}, r = noise(dx + 22, h), q = noise(h, dx + 22);
  const turn = l.turn || [0.35, 0.4], t = clamp((h / s.tall - turn[0]) / turn[1], 0, 1), smooth = noise(dx + 63, h + 13) < t;
  if (Math.abs(dx) === half) return [!smooth && r < num(R.nick, 0.12) ? (dx > 0 ? '}' : '{') : '|', smooth ? S.rim || '' : R.rim || ''];
  if (!smooth) return [under(R.chars || [], q, ' '), under(R.tones || [], r, '')];
  return [under(S.chars || [], q, ' '), under(S.tones || [], dx, '')]; // (the light comes from one side: its tone goes by the column)
}
// a picture on a narrow sheet: what lies further than `keep` cells from the middle is drawn in, and clumps get
// narrower (never under `least`); on a sheet with `full` cells or more on each side, nothing changes
function narrowing(s, n) {
  if (!n) return null;
  const keep = num(n.keep, 8), full = num(n.full, 45), f = Math.min(1, (s.mid - keep - 1) / (full - keep - 1));
  return { k: Math.min(1, (s.mid - 1) / full), least: num(n.least, 2.5), x: x => (Math.abs(x) <= keep ? x : Math.sign(x) * (keep + (Math.abs(x) - keep) * f)) };
}

// ── a picture, painted ──
const kept = new WeakMap(); // a picture's own description → the last sheet painted from it
export const artLines = art => ({ below: Math.max(0, Math.round(num(art?.below, 0))), tall: Math.max(1, Math.round(num(art?.tall, 1))), above: Math.max(0, Math.round(num(art?.above, 0))) });
export function pictureOf(art, cols) {
  const { below, tall, above } = artLines(art), key = cols + '|' + below + '|' + tall + '|' + above, was = kept.get(art);
  if (was && was.key === key) return was.pic;
  const rows = below + tall + above + 1, chars = new Array(rows * cols).fill(' '), tones = new Uint8Array(rows * cols), names = [''], ids = new Map([['', 0]]);
  const tone = name => { const n = name || ''; let id = ids.get(n); if (id === undefined) { id = names.length; names.push(n); ids.set(n, id); } return id; };
  const sheet = {
    cols, mid: Math.floor((cols - 1) / 2), tall, base: 0,
    set(x, h, ch, name) { if (x >= 0 && x < cols && h >= -below && h <= tall + above && Number.isInteger(x) && Number.isInteger(h)) { const at = (h + below) * cols + x; chars[at] = ch; tones[at] = tone(name); } },
    put(x, h, text, name) { let i = 0; for (const ch of text) sheet.set(x + i++, h, ch, name); }
  };
  for (const l of Array.isArray(art?.layers) ? art.layers : []) {
    const B = BRUSHES[l?.type]; if (!B) continue;
    sheet.base = l.at === 'tall' ? tall : 0;
    B.paint(sheet, l);
  }
  const pic = { cols, low: -below, rows, chars, tones, names, tone, at: h => (h >= -below && h <= tall + above ? (h + below) * cols : -1) };
  kept.set(art, { key, pic });
  return pic;
}
// what a tone looks like: its colour and weight ('' and 0: the text's own), under the palette that is on
export function toneLook(art, name) {
  const own = art?.tones?.[name], over = art?.palette ? art?.palettes?.[art.palette]?.[name] : undefined;
  const of = v => (typeof v === 'string' ? { color: v } : v && typeof v === 'object' ? v : {}), a = of(own), b = of(over);
  return { color: typeof b.color === 'string' ? b.color : typeof a.color === 'string' ? a.color : '', weight: num(b.weight, num(a.weight, 0)) };
}
