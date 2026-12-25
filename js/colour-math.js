// Colour arithmetic for the advanced picker (js/colour-picker.js): no DOM in the numbers, so node can test them.
// A colour is kept as gamma-encoded sRGB that may go outside 0..1 (a wide-gamut colour), and an alpha.
// Spaces and conversions follow CSS Color 4; `parseColour` reads every notation it describes.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mul = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
function inverse(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [A / det, (c * h - b * i) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, (c * d - a * f) / det, C / det, (b * g - a * h) / det, (a * e - b * d) / det];
}

// transfer curves (mirrored for negative values, as CSS does)
const signed = (fn) => (v) => (v < 0 ? -fn(-v) : fn(v));
const decode = signed((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
const encode = signed((v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

// linear RGB → XYZ (D65)
const SRGB_XYZ = [506752 / 1228815, 87881 / 245763, 12673 / 70218, 87098 / 409605, 175762 / 245763, 12673 / 175545, 7918 / 409605, 87881 / 737289, 1001167 / 1053270];
const P3_XYZ = [608311 / 1250200, 189793 / 714400, 198249 / 1000160, 35783 / 156275, 247089 / 357200, 198249 / 2500400, 0, 32229 / 714400, 5220557 / 5000800];
const A98_XYZ = [573536 / 994567, 263643 / 1420810, 187206 / 994567, 591459 / 1989134, 6239551 / 9945670, 374412 / 4972835, 53769 / 1989134, 351524 / 4972835, 4929758 / 4972835];
const REC2020_XYZ = [63426534 / 99577255, 20160776 / 139408157, 47086771 / 278816314, 26158966 / 99577255, 472592308 / 697040785, 8267143 / 139408157, 0, 19567812 / 697040785, 295819943 / 278816314];
const PROPHOTO_XYZ50 = [0.7977666449006423, 0.13518129740053308, 0.0313477341283922, 0.2880748288194013, 0.711835234241873, 0.00008993693872564, 0, 0, 0.8251046025104602];
const D50_D65 = [0.955473421488075, -0.02309845494876471, 0.06325924320057072, -0.0283697093338637, 1.0099953980813041, 0.021041441191917323, 0.012314014864481998, -0.020507649298898964, 1.330365926242124];
const XYZ_SRGB = inverse(SRGB_XYZ), XYZ_P3 = inverse(P3_XYZ);

const linearOf = (rgb) => rgb.map(decode);
const fromLinear = (lin) => lin.map(encode);
export const xyzToSrgb = (xyz) => fromLinear(mul(XYZ_SRGB, xyz));
export const srgbToXyz = (rgb) => mul(SRGB_XYZ, linearOf(rgb));
export const srgbToP3 = (rgb) => fromLinear(mul(XYZ_P3, srgbToXyz(rgb)));
export const p3ToSrgb = (p3) => xyzToSrgb(mul(P3_XYZ, linearOf(p3)));
/** The same colour as the numbers of a space ('srgb' | 'p3'), and back. */
export const toSpace = (rgb, space) => (space === 'p3' ? srgbToP3(rgb) : [...rgb]);
export const fromSpace = (v, space) => (space === 'p3' ? p3ToSrgb(v) : [...v]);

// OKLab
export function srgbToOklab(rgb) {
  const [r, g, b] = linearOf(rgb);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function oklabToSrgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return fromLinear([4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]);
}
export const labToLch = ([L, a, b]) => { const C = Math.hypot(a, b); return [L, C, C < 1e-5 ? NaN : (Math.atan2(b, a) * 180 / Math.PI + 360) % 360]; };
export const lchToLab = ([L, C, H]) => [L, C * Math.cos((H || 0) * Math.PI / 180), C * Math.sin((H || 0) * Math.PI / 180)];
export const srgbToOklch = (rgb) => labToLch(srgbToOklab(rgb));
export const oklchToSrgb = (lch) => oklabToSrgb(lchToLab(lch));

// CIE Lab (D50)
const D50 = [0.3457 / 0.3585, 1, (1 - 0.3457 - 0.3585) / 0.3585];
function labToSrgb([L, a, b]) {
  const k = 24389 / 27, e = 216 / 24389, fy = (L + 16) / 116, fx = a / 500 + fy, fz = fy - b / 200;
  const xyz = [fx ** 3 > e ? fx ** 3 : (116 * fx - 16) / k, L > k * e ? fy ** 3 : L / k, fz ** 3 > e ? fz ** 3 : (116 * fz - 16) / k].map((v, i) => v * D50[i]);
  return xyzToSrgb(mul(D50_D65, xyz));
}

// HSV / HSL / HWB, on any RGB space's gamma values
export function rgbToHsv([r, g, b]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = NaN;
  if (d > 1e-7) h = ((max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) % 360;
  return [h, max > 0 ? d / max : 0, max];
}
export function hsvToRgb([h, s, v]) {
  const f = (n) => { const k = (n + (h || 0) / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)];
}
export function rgbToHsl(rgb) {
  const [h] = rgbToHsv(rgb), max = Math.max(...rgb), min = Math.min(...rgb), l = (max + min) / 2, d = max - min;
  return [h, d < 1e-7 ? 0 : d / (1 - Math.abs(2 * l - 1)), l];
}
export function hslToRgb([h, s, l]) {
  const f = (n) => { const k = (n + (h || 0) / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}
function hwbToRgb([h, w, b]) {
  if (w + b >= 1) { const g = w / (w + b); return [g, g, g]; }
  return hsvToRgb([h, 1, 1]).map((c) => c * (1 - w - b) + w);
}

// ── Gamuts ──
export const inGamut = (rgb, space = 'srgb', eps = 0.0005) => toSpace(rgb, space).every((v) => v >= -eps && v <= 1 + eps);
export const clipTo = (rgb, space = 'srgb') => fromSpace(toSpace(rgb, space).map((v) => clamp(v)), space);
const deltaOK = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** CSS Color 4's gamut mapping: less chroma at the same lightness and hue, until clipping is not to be seen. */
export function mapToGamut(rgb, space = 'srgb') {
  if (inGamut(rgb, space, 0.00002)) return [...rgb];
  const [L, C, H] = srgbToOklch(rgb);
  if (L >= 1) return [1, 1, 1];
  if (L <= 0) return [0, 0, 0];
  const near = (lch) => { const c = oklchToSrgb(lch), cl = clipTo(c, space); return [cl, deltaOK(srgbToOklab(cl), lchToLab(lch))]; };
  let [clipped, e] = near([L, C, H]);
  if (e < 0.02) return clipped;
  let lo = 0, hi = C, loIn = true;
  while (hi - lo > 0.0001) {
    const mid = (lo + hi) / 2, lch = [L, mid, H];
    if (loIn && inGamut(oklchToSrgb(lch), space, 0.00002)) { lo = mid; continue; }
    [clipped, e] = near(lch);
    if (e < 0.02) {
      if (0.02 - e < 0.0001) return clipped;
      loIn = false; lo = mid;
    } else hi = mid;
  }
  return clipped;
}
/** The most chroma a space holds at this lightness and hue. */
export function maxChroma(L, H, space = 'srgb') {
  let lo = 0, hi = 0.5;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (inGamut(oklchToSrgb([L, mid, H]), space, 0.00002)) lo = mid; else hi = mid; }
  return lo;
}
/**
 * A new hue for a colour of lightness L and chroma C, inside a space: 'closest' is the nearest colour of that
 * hue (lightness and chroma may both give), 'chroma' keeps C and moves L, 'lightness' keeps L and gives up C.
 */
export function fitHue(L, C, H, mode, space = 'srgb') {
  const max = maxChroma(L, H, space);
  if (C <= max + 1e-4) return oklchToSrgb([L, Math.min(C, max), H]);
  if (mode === 'lightness') return oklchToSrgb([L, max, H]);
  let best = null;
  for (let i = 1; i < 400; i++) {
    const l = i / 400, m = maxChroma(l, H, space);
    // by distance in (L, C); or, keeping the chroma, only the lightnesses that hold it (else the most there is)
    const score = mode === 'chroma' ? (m >= C ? Math.abs(l - L) : 10 + (C - m)) : (l - L) ** 2 + (Math.min(C, m) - C) ** 2;
    if (!best || score < best.score) best = { score, l, c: Math.min(C, m) };
  }
  return oklchToSrgb([best.l, best.c, H]);
}

// ── Reading what is typed or pasted ──
const ANGLE = { deg: 1, grad: 0.9, rad: 180 / Math.PI, turn: 360 };
function num(token, full = 1) {
  if (token === undefined) return NaN;
  if (token === 'none') return 0;
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|deg|grad|rad|turn)?$/.exec(token);
  if (!m) return NaN;
  const v = Number(m[1]);
  return m[2] === '%' ? v * full / 100 : m[2] ? v * ANGLE[m[2]] : v;
}
// numbers of a function: "a, b, c[, alpha]" or "a b c [/ alpha]"
function parts(body) {
  const [main, slash, extra] = body.split('/');
  if (extra !== undefined) return null;
  const list = main.split(/[\s,]+/).filter(Boolean);
  const alpha = slash !== undefined ? slash.trim() : list.length === 4 ? list.pop() : undefined;
  return list.length === 3 ? { list, alpha } : null;
}
const HEX = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/;
/**
 * {rgb, a, notation, kind} or null. `kind` says how to treat what is outside a gamut: 'perceptual' notations
 * (oklch, oklab, lch, lab) give up chroma, the others keep their numbers and are clipped. `names` turns a
 * colour's English name into #rrggbb (the browser does).
 */
export function parseColour(text, names = null) {
  const s = String(text ?? '').trim().toLowerCase().replace(/;$/, '').trim();
  if (!s) return null;
  const out = (rgb, a, notation, kind = 'direct') => (rgb.every(Number.isFinite) && Number.isFinite(a) ? { rgb, a: clamp(a), notation, kind } : null);
  const hex = HEX.exec(s);
  if (hex && (s[0] === '#' || hex[1].length !== 4)) {
    let h = hex[1];
    if (h.length < 5) h = [...h].map((c) => c + c).join('');
    const v = [0, 2, 4, 6].map((i) => (i < h.length ? parseInt(h.slice(i, i + 2), 16) / 255 : 1));
    return out(v.slice(0, 3), v[3], 'hex');
  }
  if (s === 'transparent') return out([0, 0, 0], 0, 'hex');
  const fn = /^([a-z0-9-]+)\(\s*([^()]*?)\s*\)?$/.exec(s); // a missing last bracket is forgiven
  if (!fn) {
    const named = /^[a-z]+$/.test(s) && names?.(s);
    return named ? parseColour(named) : null;
  }
  const name = fn[1];
  let body = fn[2];
  if (name === 'color') {
    const m = /^([a-z0-9-]+)\s+(.*)$/.exec(body);
    if (!m) return null;
    const p = parts(m[2]);
    if (!p) return null;
    const v = p.list.map((t) => num(t, 1)), a = p.alpha === undefined ? 1 : num(p.alpha, 1), space = m[1];
    const rgb = {
      srgb: () => v,
      'srgb-linear': () => fromLinear(v),
      'display-p3': () => p3ToSrgb(v),
      'a98-rgb': () => xyzToSrgb(mul(A98_XYZ, v.map(signed((c) => c ** (563 / 256))))),
      rec2020: () => xyzToSrgb(mul(REC2020_XYZ, v.map(signed((c) => (c < 0.08124285829863229 ? c / 4.5 : ((c + 0.09929682680944) / 1.09929682680944) ** (1 / 0.45)))))),
      'prophoto-rgb': () => xyzToSrgb(mul(D50_D65, mul(PROPHOTO_XYZ50, v.map(signed((c) => (c <= 16 / 512 ? c / 16 : c ** 1.8)))))),
      xyz: () => xyzToSrgb(v), 'xyz-d65': () => xyzToSrgb(v), 'xyz-d50': () => xyzToSrgb(mul(D50_D65, v))
    }[space];
    return rgb ? out(rgb(), a, 'color') : null;
  }
  const p = parts(body);
  if (!p) return null;
  const [x, y, z] = p.list, a = p.alpha === undefined ? 1 : num(p.alpha, 1);
  const hue = (t) => ((num(t, 360) % 360) + 360) % 360;
  const pct = (t) => clamp(num(t, 100) / 100);
  switch (name) {
    case 'rgb': case 'rgba': return out([x, y, z].map((t) => clamp(num(t, 255) / 255)), a, 'rgb');
    case 'hsl': case 'hsla': return out(hslToRgb([hue(x), pct(y), pct(z)]), a, 'hsl');
    case 'hsb': case 'hsv': return out(hsvToRgb([hue(x), pct(y), pct(z)]), a, 'hsb');
    case 'hwb': return out(hwbToRgb([hue(x), pct(y), pct(z)]), a, 'hwb');
    case 'oklab': return out(oklabToSrgb([clamp(num(x, 1)), num(y, 0.4), num(z, 0.4)]), a, 'oklab', 'perceptual');
    case 'oklch': return out(oklchToSrgb([clamp(num(x, 1)), Math.max(0, num(y, 0.4)), hue(z)]), a, 'oklch', 'perceptual');
    case 'lab': return out(labToSrgb([clamp(num(x, 100), 0, 100), num(y, 125), num(z, 125)]), a, 'lab', 'perceptual');
    case 'lch': return out(labToSrgb(lchToLab([clamp(num(x, 100), 0, 100), Math.max(0, num(y, 150)), hue(z)])), a, 'lch', 'perceptual');
    default: return null;
  }
}

// ── Writing ──
export const round = (v, d = 0) => { const k = 10 ** d, r = Math.round(v * k) / k; return Object.is(r, -0) ? 0 : r; };
/** What the editor's fields hold: #rrggbb, lower case. */
export const toHex = (rgb) => `#${rgb.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('')}`;
