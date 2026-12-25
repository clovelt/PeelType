// script-editor.js — writing the scripts of a scene (docs/prefabs-schema.md §9, "Scripts written in the editor"): the code field, what is checked
// before a script is applied, and how the scripts are put together into the one module a scene file carries
// (`scriptBundle`, js/body-scripts.js says what runs it). Loaded at the first use of the Scripts section.
import { patchMany, patchScene, patchWithScene, readPatch } from './draw-edits.js';
import { DRAW_COMPONENTS } from './draw-components.js';
import { scriptDefault } from './draw-upgrade.js';
import { addComponent } from './draw-wire.js';
import { compileScripts } from './body-scripts.js';

export const MARK = 'js-1'; // entry.editor: this script's `source` is what runs, as written here
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// an error for the person: a sentence (the key of its translation), what goes in it, and the line
const fail = (line, message, vars = {}) => Object.assign(new Error(message), { said: { line, message, vars } });
const say = (T, { message, vars }) => Object.entries(vars || {}).reduce((s, [k, v]) => s.replace(`{${k}}`, v), T(message));

/* ────────────── reading the code (not parsing it: the browser does that) ────────────── */

const BEFORE_REGEX = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'yield', 'await', 'case', 'default']);
// [{ t: 'word'|'str'|'num'|'punct'|'other', v, s, e, line, depth }] — comments left out
export function tokens(src) {
  const out = [], templates = [];
  let i = 0, line = 1, depth = 0, last = null;
  const count = (a, b) => { for (let k = a; k < b; k++) if (src[k] === '\n') line++; };
  const push = (t, s, e, d = depth) => { last = { t, v: src.slice(s, e), s, e, line, depth: d }; out.push(last); count(s, e); };
  const quoted = (from, q) => { let k = from; while (k < src.length && src[k] !== q && src[k] !== '\n') k += src[k] === '\\' ? 2 : 1; return Math.min(src.length, k + 1); };
  // inside a template from `from`: up to its end, or to a ${
  const template = from => {
    let k = from;
    while (k < src.length) {
      if (src[k] === '\\') k += 2;
      else if (src[k] === '`') return k + 1;
      else if (src[k] === '$' && src[k + 1] === '{') { templates.push(depth); depth++; return k + 2; }
      else k++;
    }
    return src.length;
  };
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c <= ' ') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { const n = src.indexOf('\n', i); i = n < 0 ? src.length : n; continue; }
    if (c === '/' && src[i + 1] === '*') { const n = src.indexOf('*/', i + 2), e = n < 0 ? src.length : n + 2; count(i, e); i = e; continue; }
    if (c === '"' || c === '\'') { const e = quoted(i + 1, c); push('str', i, e); i = e; continue; }
    if (c === '`') { const e = template(i + 1); push('other', i, e); i = e; continue; }
    if (c === '}' && templates.length && templates.at(-1) === depth - 1) { templates.pop(); depth--; const e = template(i + 1); push('other', i, e); i = e; continue; }
    const word = /^[\p{L}\p{N}_$#]+/u.exec(src.slice(i, i + 200));
    if (word) {
      const num = /^\d/.test(c);
      const e = num ? i + /^(?:[\w.]|(?<=[eE])[+-])+/.exec(src.slice(i, i + 100))[0].length : i + word[0].length;
      push(num ? 'num' : 'word', i, e); i = e; continue;
    }
    if (c === '/') {
      const division = last && (last.t === 'num' || last.t === 'str' || last.t === 'other' || (last.t === 'word' && !BEFORE_REGEX.has(last.v)) || [')', ']', '}'].includes(last.v));
      if (!division) {
        let k = i + 1, cls = false;
        while (k < src.length && src[k] !== '\n' && (cls || src[k] !== '/')) { if (src[k] === '\\') k++; else if (src[k] === '[') cls = true; else if (src[k] === ']') cls = false; k++; }
        k++;
        while (/[a-z]/.test(src[k] || '')) k++;
        push('other', i, k); i = k; continue;
      }
    }
    if (c === '.' && src[i + 1] === '.' && src[i + 2] === '.') { push('punct', i, i + 3); i += 3; continue; }
    if (c === '{' || c === '(' || c === '[') { push('punct', i, i + 1); depth++; }
    else if (c === '}' || c === ')' || c === ']') { depth--; push('punct', i, i + 1); }
    else push('punct', i, i + 1);
    i++;
  }
  return out;
}
const word = (toks, i) => toks[i]?.t === 'word' && toks[i - 1]?.v !== '.' && toks[i + 1]?.v !== ':';
const closerOf = (toks, i) => toks.findIndex((t, k) => k > i && t.depth === toks[i].depth && ['}', ')', ']'].includes(t.v));
// the tokens of `export default {` … `}`, or why there is not exactly that
function exportedObject(toks) {
  const imp = toks.findIndex((t, i) => t.v === 'import' && word(toks, i));
  if (imp >= 0) throw fail(toks[imp].line, 'Imports cannot be used in a script.');
  const exports = toks.map((t, i) => i).filter(i => toks[i].v === 'export' && word(toks, i) && toks[i].depth === 0);
  const at = exports.find(i => toks[i + 1]?.v === 'default');
  const other = exports.find(i => i !== at);
  if (other !== undefined && at !== undefined) throw fail(toks[other].line, 'Only one export: export default { … }.');
  if (at === undefined || toks[at + 2]?.v !== '{') throw fail(toks[at ?? other ?? 0]?.line || 1, 'The script must export one object: export default { … }.');
  return { at, open: at + 2, close: closerOf(toks, at + 2) };
}
// the value written after `key:` among the direct members of the braces at `open`: the index of its first token
function member(toks, open, close, key) {
  for (let i = open + 1; i < (close < 0 ? toks.length : close); i++) {
    const t = toks[i];
    if (t.depth === toks[open].depth + 1 && toks[i + 1]?.v === ':' && (t.v === key || (t.t === 'str' && t.v.slice(1, -1) === key)) && ['{', ','].includes(toks[i - 1].v)) return i + 2;
  }
  return -1;
}
// the line a field of `props` is written on (a.b: inside its group), else the line of `props`
function fieldLine(toks, obj, path) {
  let open = obj.open, close = obj.close, line = toks[open].line;
  for (const [n, key] of ['props', ...path.split('.')].entries()) {
    const i = member(toks, open, close, key);
    if (i < 0) break;
    line = toks[i - 2].line;
    if (toks[i].v !== '{') break;
    open = i; close = closerOf(toks, i);
    if (n > 30) break;
  }
  return line;
}
const memberLine = (toks, obj, key) => { const i = member(toks, obj.open, obj.close, key); return i < 0 ? toks[obj.open].line : toks[i].line; };

/* ────────────── the source as it goes into the bundle ────────────── */

const splice = (src, edits) => edits.sort((a, b) => b[0] - a[0]).reduce((s, [from, to, text]) => s.slice(0, from) + text + s.slice(to), src);
const lines = s => '\n'.repeat(s.split('\n').length - 1);
// a module's own `export default …` (or `export { x as default }`) turned into an assignment, its line numbers
// kept. null: it cannot be done (an import, no default export)
export function inScope(src) {
  const toks = tokens(src), edits = [];
  if (toks.some((t, i) => t.v === 'import' && word(toks, i) && !['(', '.'].includes(toks[i + 1]?.v))) return null;
  let found = false;
  for (let i = 0; i < toks.length; i++) {
    if (toks[i].v !== 'export' || toks[i].depth !== 0 || !word(toks, i)) continue;
    const next = toks[i + 1];
    if (next?.v === 'default') {
      found = true;
      edits.push([toks[i].s, next.e, `__sceneExport =${lines(src.slice(toks[i].s, next.e))}`]);
      const open = i + 2;
      if (toks[open]?.v === '{') { const close = closerOf(toks, open); if (close > 0 && toks[close + 1]?.v !== ';') edits.push([toks[close].e, toks[close].e, ';']); }
    } else if (next?.v === '{') {
      const close = closerOf(toks, i + 1);
      if (close < 0) return null;
      let text = '';
      for (let k = i + 2; k < close; k++) if (toks[k].v === 'as' && toks[k + 1]?.v === 'default') { text = `__sceneExport = ${toks[k - 1].v};`; found = true; }
      const end = toks[close + 1]?.v === ';' ? toks[close + 1].e : toks[close].e;
      edits.push([toks[i].s, end, text + lines(src.slice(toks[i].s, end))]);
    } else edits.push([toks[i].s, toks[i].e, '']);
  }
  return found ? splice(src, edits) : null;
}

/* ────────────── the kinds of the fields ────────────── */

const SIMPLE = { number: v => Number.isFinite(v), bool: v => typeof v === 'boolean', text: v => typeof v === 'string', entity: v => v === null || v === undefined || typeof v === 'string',
  color: v => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite), vec2: v => isObj(v) && Number.isFinite(v.x) && Number.isFinite(v.y) };
const KIND_WORDS = 'number, bool, text, entity, color, vec2, struct';
// one starting value and what is said about it (kinds: { 'path': 'kind' | [kind] | { field: kind } }) → its
// declaration in the form a scene file keeps: { kind, value } · { kind: 'struct', fields } · { kind: 'list', item, value }
function declare(value, said, kinds, path, line, used) {
  const bad = (message, vars) => fail(line(path), message, { f: path, ...vars });
  if (said === undefined && Object.hasOwn(kinds, path)) { said = kinds[path]; used.add(path); }
  if (typeof value === 'number' && !Number.isFinite(value)) throw bad('The starting value of “{f}” is not a number that can be kept.');
  if (said === undefined) {
    if (typeof value === 'number') said = 'number';
    else if (typeof value === 'boolean') said = 'bool';
    else if (typeof value === 'string') said = 'text';
    else if (Array.isArray(value)) {
      if (!value.length) throw bad('The list “{f}” is empty: say its kind in kinds.');
      if (value.length === 4 && value.every(v => Number.isFinite(v) && v >= 0 && v <= 1)) said = 'color';
    } else if (isObj(value)) { if (Object.keys(value).sort().join() === 'x,y' && SIMPLE.vec2(value)) said = 'vec2'; }
    else throw bad('The field “{f}” has no starting value: say its kind in kinds.');
  }
  if (typeof said === 'string' && said !== 'struct') {
    if (!SIMPLE[said]) throw bad('There is no field kind “{k}”. The kinds are: {all}, and lists.', { k: said, all: KIND_WORDS });
    const empty = { number: 0, bool: false, text: '', color: [1, 1, 1, 1], vec2: { x: 0, y: 0 } }[said];
    const v = value === null || value === undefined ? empty : value;
    if (!SIMPLE[said](v)) throw bad('The starting value of “{f}” does not fit the kind “{k}”.', { k: said });
    if (said === 'entity') return typeof v === 'string' && v ? { kind: said, value: v } : { kind: said };
    return { kind: said, value: structuredClone(said === 'vec2' ? { x: v.x, y: v.y } : v) };
  }
  if (Array.isArray(said) || (said === undefined && Array.isArray(value))) {
    const items = value === null || value === undefined ? [] : value;
    if (!Array.isArray(items)) throw bad('The starting value of “{f}” does not fit the kind “{k}”.', { k: 'list' });
    const of = v => declare(v, said?.[0], kinds, `${path}[]`, () => line(path), used);
    const all = items.map(of);
    const shape = d => JSON.stringify(d, (k, x) => (k === 'value' ? undefined : x));
    if (!all.length && said[0] === undefined) throw bad('The list “{f}” is empty: say its kind in kinds.');
    if (all.some(d => shape(d) !== shape(all[0]))) throw bad('The items of the list “{f}” are not all of one kind.');
    const item = all[0] ?? declare(undefined, said[0], kinds, `${path}[]`, () => line(path), used);
    const kept = all.map(d => (d.kind === 'struct' ? Object.fromEntries(Object.entries(d.fields).filter(([, f]) => f.value !== undefined).map(([k, f]) => [k, f.value])) : d.value));
    return { kind: 'list', item, value: kept.map((v, i) => (v === undefined ? structuredClone(items[i]) ?? '' : v)) };
  }
  if (said !== undefined && said !== 'struct' && !isObj(said)) throw bad('There is no field kind “{k}”. The kinds are: {all}, and lists.', { k: String(said), all: KIND_WORDS });
  const group = value === null || value === undefined ? {} : value;
  if (!isObj(group)) throw bad('The starting value of “{f}” does not fit the kind “{k}”.', { k: 'struct' });
  const of = isObj(said) ? said : {};
  const names = [...new Set([...Object.keys(group), ...Object.keys(of)])];
  return { kind: 'struct', fields: Object.fromEntries(names.map(k => {
    const at = path ? `${path}.${k}` : k;
    if (/[.[\]]/.test(k) || k === '__proto__') throw fail(line(at), 'A field name cannot hold “.” or “[”.');
    return [k, declare(group[k], of[k], kinds, at, line, used)];
  })) };
}
export function manifestOf(props, kinds, line = () => 1) {
  if (props === undefined) props = {};
  if (!isObj(props)) throw fail(line(''), 'props must be a group of fields: { … }.');
  if (kinds !== undefined && !isObj(kinds)) throw fail(line(''), 'kinds must be a group: { field: \'kind\' }.');
  const used = new Set(), said = kinds || {};
  const shape = declare(props, 'struct', said, '', line, used);
  // (a name in kinds for a field that props does not give a value to is a field all the same)
  for (const [path, kind] of Object.entries(said)) {
    if (used.has(path)) continue;
    const keys = path.split('.'), key = keys.pop();
    const holder = keys.reduce((s, k) => s?.fields?.[k], shape);
    if (holder?.kind !== 'struct' || /[[\]]/.test(key) || Object.hasOwn(holder.fields, key)) throw fail(line(path), 'kinds names “{f}”, which is not a field.', { f: path });
    holder.fields[key] = declare(undefined, kind, said, path, line, used);
  }
  return shape;
}

/* ────────────── checking one script ────────────── */

const blobUrl = code => URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
// the browser's own reading of the code, without running it: an ordinary script whose only statement is a
// function nobody calls. Its parse error names the line. Read in a frame of its own: what it says is an answer
// about the person's code, not a fault of this page (tirita.html logs those).
function syntaxError(body) {
  return new Promise(done => {
    const url = blobUrl(`'use strict';(function () { let __sceneExport;\n${body}\n});`);
    const frame = document.createElement('iframe');
    frame.hidden = true;
    document.body.appendChild(frame);
    const tag = frame.contentDocument.createElement('script');
    let found = null;
    frame.contentWindow.addEventListener('error', e => { found = { line: Math.max(1, e.lineno - 1), message: e.message.replace(/^Uncaught\s+/, '') }; e.preventDefault(); });
    tag.onload = tag.onerror = () => { frame.remove(); URL.revokeObjectURL(url); done(found); };
    tag.src = url;
    frame.contentDocument.head.appendChild(tag);
  });
}
export const stackLine = stack => { const m = /blob:[^\s()]+:(\d+):\d+/.exec(String(stack || '')); return m ? Number(m[1]) : 0; };
// is `name` a name a component can have?
export const goodName = name => typeof name === 'string' && name === name.trim() && /^[\p{L}_$][\p{L}\p{N}_$ -]*$/u.test(name) && !['__proto__', 'constructor', 'prototype'].includes(name);
function checkName(name, was, scripts, line) {
  if (!goodName(name)) throw fail(line, 'A name can hold letters, numbers, spaces, _ and -, and begins with a letter.');
  if (name === was) return;
  if (Object.hasOwn(scripts, name)) throw fail(line, 'Another script already has the name “{n}”.', { n: name });
  if (builtIn(name)) throw fail(line, '“{n}” is a built-in component: choose another name.', { n: name });
}
const builtIn = name => Object.hasOwn(DRAW_COMPONENTS, name) && !DRAW_COMPONENTS[name].script;

// source → { entry, name } as it would be kept, or a thrown error with `said`. THE SCRIPT'S TOP LEVEL RUNS:
// called only for what the person is applying.
export async function checkScript(source, was, scripts) {
  const toks = tokens(source);
  const obj = exportedObject(toks);
  const wrapped = inScope(source);
  const syntax = await syntaxError(wrapped ?? source);
  if (syntax) throw fail(syntax.line, 'The code cannot be read here: {m}', { m: syntax.message });
  let def;
  const url = blobUrl(source);
  try { def = (await import(url)).default; }
  catch (e) { throw fail(stackLine(e?.stack) || 1, 'The script stopped while being read: {m}', { m: e?.message || String(e) }); }
  finally { URL.revokeObjectURL(url); }
  if (!isObj(def)) throw fail(toks[obj.at].line, 'The script must export one object: export default { … }.');
  const nameAt = member(toks, obj.open, obj.close, 'name');
  if (nameAt < 0 || toks[nameAt].t !== 'str' || typeof def.name !== 'string') throw fail(memberLine(toks, obj, 'name'), 'The name must be written as plain text: name: \'spin\'.');
  checkName(def.name, was, scripts, toks[nameAt].line);
  for (const k of ['start', 'update']) if (def[k] !== undefined && typeof def[k] !== 'function') throw fail(memberLine(toks, obj, k), '{k} must be a function.', { k });
  if (def.systems !== undefined && (!Array.isArray(def.systems) || def.systems.some(s => typeof s?.run !== 'function'))) throw fail(memberLine(toks, obj, 'systems'), 'systems must be a list of passes, each with a run.');
  if (def.systems?.some(s => s.impacts !== undefined && typeof s.impacts !== 'boolean')) throw fail(memberLine(toks, obj, 'systems'), 'impacts must be true or false.');
  for (const k of ['requires', 'before', 'after']) if (def[k] !== undefined && (!Array.isArray(def[k]) || def[k].some(n => typeof n !== 'string'))) throw fail(memberLine(toks, obj, k), '{k} must be a list of names.', { k });
  const requires = def.requires || [];
  const unknown = requires.find(n => !builtIn(n) && n !== def.name && !(Object.hasOwn(scripts, n) && n !== was));
  if (unknown !== undefined) throw fail(memberLine(toks, obj, 'requires'), 'requires names “{n}”, which is not a component.', { n: unknown });
  const props = manifestOf(def.props, def.kinds, path => (path ? fieldLine(toks, obj, path.replace(/\[\]/g, '')) : memberLine(toks, obj, 'props')));
  return { name: def.name, entry: { name: def.name, manifest: { props }, source, editor: MARK, ...(requires.length ? { requires: [...requires] } : {}) } };
}

/* ────────────── putting them together ────────────── */

const HEADER = '// The scripts of this scene, put together by the scene editor: each in a scope of its own.';
const CARRIED = '//@@carried', CARRIED_END = '//@@carried-end';
const UNREADABLE = 'The built code this file came with cannot be read, so it cannot be kept beside yours. Delete the file’s scripts first.';
// the built code of scripts written elsewhere, as a block that assigns __sceneExport; null: not to be had
function carriedText(bundle) {
  if (!bundle) return null;
  if (!bundle.startsWith(HEADER)) return inScope(bundle);
  const from = bundle.indexOf(`\n${CARRIED}\n`), to = bundle.indexOf(`\n${CARRIED_END}\n`);
  return from < 0 || to < 0 ? null : bundle.slice(from + CARRIED.length + 2, to);
}
// scripts (in their order) and the bundle they had → { bundle, carried }. Entries without MARK keep their built
// code, taken from the old bundle; `from` is the name they have in it.
export function buildBundle(scripts, old) {
  const names = Object.keys(scripts);
  if (!names.length) return { bundle: '' };
  const foreign = names.filter(n => scripts[n].editor !== MARK);
  const carried = foreign.length ? carriedText(old) : '';
  // (a script with no built code anywhere was never run: a file may name one; it stays as it is)
  if (foreign.length && carried === null && old) throw fail(0, UNREADABLE);
  const parts = [HEADER];
  if (carried) parts.push('const __carried = (() => { let __sceneExport;', CARRIED, carried, CARRIED_END, 'return __sceneExport; })();',
    'const __from = (name, as) => { const found = (Array.isArray(__carried) ? __carried : []).filter(d => d?.name === name).pop(); return found && as !== name ? { ...found, name: as } : found; };');
  const list = [];
  names.forEach((name, i) => {
    const s = scripts[name];
    if (s.editor !== MARK) { if (carried) list.push(`  __from(${JSON.stringify(s.from ?? name)}, ${JSON.stringify(name)})`); return; }
    const body = inScope(s.source);
    if (body === null) throw fail(0, 'The script “{n}” cannot be read.', { n: name });
    parts.push(`//@@script ${JSON.stringify(name)}`, `const __s${i} = (() => { let __sceneExport;`, body, 'return __sceneExport; })();');
    list.push(`  { ...__s${i}, name: ${JSON.stringify(name)}, props: ${JSON.stringify(s.manifest.props)} }`);
  });
  parts.push('//@@end', `export default [\n${list.join(',\n')}\n].filter(Boolean);`, '');
  return { bundle: parts.join('\n'), carried };
}
// a line of the bundle → { name, line } of the script's source, or null
export function whereIn(bundle, at) {
  const rows = String(bundle || '').split('\n');
  if (!at || !rows[0]?.startsWith(HEADER)) return null;
  for (let i = Math.min(at, rows.length) - 1; i >= 0; i--) {
    if (rows[i] === '//@@end' || rows[i] === CARRIED_END) return null;
    const m = /^\/\/@@script (".*")$/.exec(rows[i]);
    if (m) return { name: JSON.parse(m[1]), line: at - i - 2 };
  }
  return null;
}
// would these run together? (only for content the person has said yes to: it is imported)
async function cannotRun(scripts, bundle, names) {
  const said = [];
  const program = await compileScripts({ scripts, bundle }, { log() {}, warn: (...a) => said.push(a.map(x => x?.message || String(x)).join(' ')) });
  if (!program) return fail(0, 'These scripts cannot run together: {m}', { m: said.pop()?.replace(/^scene scripts could not be run:\s*/, '') || '' });
  const why = said.find(s => names.some(n => s.startsWith(`scene script ${n}:`)));
  return why ? fail(0, 'These scripts cannot run together: {m}', { m: why.replace(/^scene script /, '') }) : null;
}

/* ────────────── the parts that use them ────────────── */

const fits = (s, v) => {
  if (v === undefined) return true;
  if (s.kind === 'list') return Array.isArray(v) && v.every(x => fits(s.item, x));
  if (s.kind === 'struct') return isObj(v) && Object.entries(s.fields).every(([k, f]) => fits(f, v[k]));
  return SIMPLE[s.kind] ? (s.kind === 'entity' ? typeof v === 'string' : SIMPLE[s.kind](v)) : true;
};
// a part's values under a changed declaration: a value nobody changed follows the new starting value
function refit(data, old, next) {
  const out = { ...data };
  for (const k of Object.keys(old?.fields || {})) if (!Object.hasOwn(next.fields, k)) delete out[k];
  for (const [k, shape] of Object.entries(next.fields)) {
    const was = old?.fields?.[k];
    if (shape.kind === 'struct' && isObj(out[k])) { out[k] = refit(out[k], was, shape); continue; }
    const untouched = was && same(out[k], scriptDefault(was)) && !same(scriptDefault(was), scriptDefault(shape));
    if (out[k] !== undefined && fits(shape, out[k]) && !untouched) continue;
    const def = scriptDefault(shape);
    if (def === undefined) delete out[k]; else out[k] = def;
  }
  return out;
}
// the parts that have a script, in every scene of the page's own
function usersOf(item, name) {
  return Object.entries(item.scenes).flatMap(([sid, sc]) => Object.entries(sid === item.root ? item.entities : sc.entities || {})
    .filter(([id, e]) => !id.includes('/') && Object.hasOwn(e.components, name)).map(([id]) => id));
}
// change(components) over every part of every scene (and over what copies set, with `sets`) → the new patch
function changeParts(item, patch, change, sets = false) {
  let out = patch, elsewhere = false;
  const order = Object.keys(item.scenes).sort((a, b) => (a === item.root ? 1 : 0) - (b === item.root ? 1 : 0));
  for (const sid of order) {
    const root = sid === item.root, ents = root ? item.entities : item.scenes[sid].entities || {};
    const made = {};
    for (const [id, e] of Object.entries(ents)) {
      // (a copy's own parts are made again when a scene they come from changes)
      if (id.includes('/') && (elsewhere || out.scenes || out.unfold)) continue;
      const C = structuredClone(e.components);
      change(C);
      if (sets) for (const set of Object.values(C.instance?.overrides || {})) change(set);
      if (!same(C, e.components)) made[id] = C;
    }
    if (!Object.keys(made).length) continue;
    if (root) out = patchMany(out, made, item.fileEntities);
    else {
      elsewhere = true;
      const sc = patchScene(out, sid);
      sc.entities = { ...sc.entities };
      for (const [id, components] of Object.entries(made)) sc.entities[id] = { id, components };
      out = patchWithScene(out, sid, sc);
    }
  }
  return out;
}
// the key `from` of an object, moved to `to` in the same place
const renameKey = (obj, from, to) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k === from ? to : k, v]));
// the name written in the source (and the names in a `requires`) changed, and nothing else
export function renameInSource(source, from, to, own) {
  const toks = tokens(source);
  let obj;
  try { obj = exportedObject(toks); } catch { return source; }
  const edits = [], put = t => edits.push([t.s, t.e, `${t.v[0]}${to}${t.v[0]}`]);
  const at = own ? member(toks, obj.open, obj.close, 'name') : -1;
  if (at >= 0 && toks[at].t === 'str') put(toks[at]);
  const needs = member(toks, obj.open, obj.close, 'requires');
  if (needs >= 0 && toks[needs].v === '[') for (let i = needs + 1; i < closerOf(toks, needs); i++) if (toks[i].t === 'str' && toks[i].v.slice(1, -1) === from) put(toks[i]);
  return splice(source, edits);
}

/* ────────────── the operations: each one an undo step ────────────── */

// host: { T, icon, toast(message), confirm(message, label), prompt(message, value), es, key (of this scene),
//   info() → { scripts, bundle, trusted, errors, fileHas }, item() → the page's own scene as edited (editScenes),
//   commit(label, patch, { trust, play }), refresh() }

// the scripts as they are to be → one change to the scene. parts: (components) => void, over every part
async function put(host, scripts, label, { parts = null, sets = false, check = [], play = false } = {}) {
  const info = host.info(), item = host.item();
  if (!info || !item) throw fail(0, 'The scene is not ready: try again.');
  const { bundle, carried } = buildBundle(scripts, info.bundle);
  // what was here already and never got a yes is not said yes to by writing beside it: the game asks
  const trust = info.trusted;
  if (carried && !bundle.startsWith(HEADER)) throw fail(0, UNREADABLE);
  if (carried) { const bad = await syntaxError(carried); if (bad) throw fail(0, UNREADABLE); }
  if (trust && bundle) { const bad = await cannotRun(scripts, bundle, check); if (bad) throw bad; }
  let patch = readPatch(item.patch);
  if (parts) patch = changeParts(item, patch, parts, sets);
  if (bundle || info.fileHas) patch = { ...patch, scripts, scriptBundle: bundle };
  else { delete patch.scripts; delete patch.scriptBundle; }
  host.commit(label, patch, { trust: trust && Boolean(bundle), play });
}

// write `source` as the script `was` → { name } (throws with `said`)
export async function applyScript(host, was, source) {
  const info = host.info();
  if (!info || !Object.hasOwn(info.scripts, was)) throw fail(0, 'That script is not in the scene any more.');
  const old = info.scripts[was];
  const { name, entry } = await checkScript(source, was, info.scripts);
  let scripts = renameKey(info.scripts, was, name);
  scripts[name] = entry;
  const others = n => n !== name && scripts[n].editor === MARK;
  if (name !== was) for (const n of Object.keys(scripts).filter(others)) scripts[n] = { ...scripts[n], source: renameInSource(scripts[n].source, was, name, false), ...(scripts[n].requires ? { requires: scripts[n].requires.map(r => (r === was ? name : r)) } : {}) };
  const before = old.manifest?.props, after = entry.manifest.props;
  const needed = (entry.requires || []).filter(r => r !== name);
  await put(host, scripts, `${host.T('Apply script')} · ${name}`, {
    check: [name], play: true, sets: name !== was,
    parts: C => {
      if (!Object.hasOwn(C, was)) return;
      const data = C[was];
      if (name !== was) { delete C[was]; }
      C[name] = refit(data, before, after);
      if (Object.hasOwn(C, 'transform')) for (const r of needed) addComponent(C, r);
    }
  });
  return { name };
}
export async function renameScript(host, was) {
  const info = host.info();
  const typed = await host.prompt(host.T('A new name for the script “{n}”:').replace('{n}', was), was);
  const name = typeof typed === 'string' ? typed.trim() : '';
  if (!name || name === was) return null;
  checkName(name, was, info.scripts, 0);
  let scripts = renameKey(info.scripts, was, name);
  for (const [n, s] of Object.entries(scripts)) {
    const own = n === name;
    scripts[n] = s.editor === MARK
      ? { ...s, ...(own ? { name } : {}), source: renameInSource(s.source, was, name, own), ...(s.requires ? { requires: s.requires.map(r => (r === was ? name : r)) } : {}) }
      : own ? { ...s, name, from: s.from ?? was } : s;
  }
  await put(host, scripts, `${host.T('Rename script')} · ${name}`, { sets: true, check: [name], parts: C => { if (Object.hasOwn(C, was)) { C[name] = C[was]; delete C[was]; } } });
  return name;
}
const freeName = (base, scripts) => {
  for (let n = 1; ; n++) { const name = n === 1 ? base : `${base} ${n}`; if (!Object.hasOwn(scripts, name) && !builtIn(name)) return name; }
};
export async function duplicateScript(host, was) {
  const info = host.info(), s = info.scripts[was];
  const name = freeName(`${was} ${host.es ? 'copia' : 'copy'}`, info.scripts);
  const copy = s.editor === MARK ? { ...s, name, source: renameInSource(s.source, was, name, true) } : { ...s, name, from: s.from ?? was };
  const list = Object.entries(info.scripts);
  list.splice(list.findIndex(([n]) => n === was) + 1, 0, [name, copy]);
  await put(host, Object.fromEntries(list), `${host.T('Duplicate script')} · ${name}`, { check: [name] });
  return name;
}
export async function removeScript(host, name) {
  const info = host.info(), item = host.item();
  const needs = Object.keys(info.scripts).find(n => n !== name && info.scripts[n].requires?.includes(name));
  if (needs) throw fail(0, 'The script “{n}” needs this one: change that first.', { n: needs });
  const users = usersOf(item, name).length;
  if (users) {
    const message = users === 1 ? '1 part uses the script “{n}”. Delete it? It comes off that part.' : '{c} parts use the script “{n}”. Delete it? It comes off those parts.';
    if (await host.confirm(host.T(message).replace('{c}', users).replace('{n}', name), host.T('Delete script')) !== true) return false;
  }
  const scripts = { ...host.info().scripts };
  delete scripts[name];
  await put(host, scripts, `${host.T('Delete script')} · ${name}`, { sets: true, parts: builtIn(name) ? null : C => { delete C[name]; } });
  localStorage.removeItem(draftKey(host, name));
  if (panel?.name === name) shutPanel();
  return true;
}

const TEMPLATE = {
  en: name => `// A script is one component: its name, its fields and what it does.
// Put it on a part with that part's "Add…" list. Its fields are edited there.
export default {
  name: '${name}',
  // Each field and its starting value. The value tells its kind: 12 a number,
  // true a switch, 'hi' a text, { x: 0, y: 0 } a point, [1, 0, 0, 1] a colour,
  // { a: 1 } a group, [1, 2] a list. Where that is not enough, say it in kinds:
  // kinds: { target: 'entity', targets: ['entity'], weights: ['number'] },
  props: { speed: 90 },
  requires: ['transform'],
  // Runs every tick, for each part that has the script. p holds the fields
  // (not the lists: ctx.read('${name}', 'weights') reads one). Do not use "this".
  // A part that falls is moved by physics as well: to see it turn in place,
  // switch on "Lock position" in its Dynamic body.
  update(p, ctx) {
    const turned = ctx.read('transform', 'rotation');
    ctx.write('transform', 'rotation', turned + p.speed * ctx.dt);
  }
  // Also: start(p, ctx) on the first tick, and systems: [{ run(ctx) { … } }] once a tick.
};
`,
  es: name => `// Un script es un componente: su nombre, sus campos y lo que hace.
// Se pone en una pieza desde su lista «Añadir…». Sus campos se editan allí.
export default {
  name: '${name}',
  // Cada campo y su valor inicial. El valor dice de qué tipo es: 12 un número,
  // true un interruptor, 'hola' un texto, { x: 0, y: 0 } un punto, [1, 0, 0, 1]
  // un color, { a: 1 } un grupo, [1, 2] una lista. Si no basta, se dice en kinds:
  // kinds: { target: 'entity', targets: ['entity'], weights: ['number'] },
  props: { speed: 90 },
  requires: ['transform'],
  // Se ejecuta en cada paso, para cada pieza que tiene el script. p tiene los
  // campos (no las listas: ctx.read('${name}', 'weights') lee una). No uses "this".
  // A una pieza que cae también la mueve la física: para verla girar en su
  // sitio, activa «Fijar posición» en su Cuerpo móvil.
  update(p, ctx) {
    const turned = ctx.read('transform', 'rotation');
    ctx.write('transform', 'rotation', turned + p.speed * ctx.dt);
  }
  // Además: start(p, ctx) en el primer paso, y systems: [{ run(ctx) { … } }] una vez por paso.
};
`
};
export async function addScript(host) {
  const info = host.info(), name = freeName('spin', info.scripts);
  const source = TEMPLATE[host.es ? 'es' : 'en'](name);
  const { entry } = await checkScript(source, null, info.scripts);
  await put(host, { ...info.scripts, [name]: entry }, `${host.T('Add script')} · ${name}`, { check: [name] });
  openCode(host, name, { source });
  return name;
}

// from the list (js/draw-scripts.js): what was asked, and what it says when it cannot be done
export async function runOp(host, op, name, line = 0) {
  try {
    if (op === 'add') await addScript(host);
    else if (op === 'edit') openCode(host, name);
    else if (op === 'jump') openCode(host, name, { line });
    else if (op === 'rename') { const to = await renameScript(host, name); if (to) renamed(host, name, to); }
    else if (op === 'duplicate') await duplicateScript(host, name);
    else if (op === 'remove') await removeScript(host, name);
  } catch (e) {
    console.warn('scripts:', e);
    host.toast(e.said ? say(host.T, e.said) : String(e.message || e));
  }
}
export const errorLine = (info, name, stack) => { const at = whereIn(info?.bundle, stackLine(stack)); return at && at.name === name ? at.line : 0; };

/* ────────────── the code field ────────────── */

const LINE = 18; // px a line: the numbers and the text share it
const CSS = `
.sx-panel { position: fixed; z-index: 1900; display: flex; flex-direction: column; box-sizing: border-box; min-width: 320px; min-height: 220px; max-width: 100vw; max-height: 100vh; resize: both; overflow: hidden;
  background: var(--ux-bg-solid, #f5f0e8); color: var(--ux-ink, #4a4a4a); border: 1px solid var(--ux-line, rgba(74,74,74,.3)); box-shadow: var(--ux-shadow, 0 10px 30px rgba(40,40,40,.25)); border-radius: var(--ux-radius, 6px); font: var(--ux-fs, 12px) var(--ux-font, sans-serif); }
body:not(.editor-open) .sx-panel, body.ui-hidden .sx-panel { display: none; }
.sx-head { display: flex; align-items: center; gap: 8px; padding: 6px 8px 6px 12px; border-bottom: 1px solid var(--ux-line); cursor: move; user-select: none; touch-action: none; }
.sx-head svg { width: 14px; height: 14px; flex: none; }
.sx-head b { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sx-head em { opacity: .65; margin-right: auto; white-space: nowrap; }
.sx-head button, .sx-msg button { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border: 1px solid var(--ux-line); background: var(--ux-field, transparent); color: inherit; font: inherit; cursor: pointer; border-radius: 4px; white-space: nowrap; }
.sx-head button:disabled { opacity: .45; cursor: default; }
.sx-note { padding: 4px 12px; border-bottom: 1px solid var(--ux-line); opacity: .7; font-style: italic; }
.sx-body { flex: 1; min-height: 0; display: flex; position: relative; background: var(--ux-field, #fffcf6); }
.sx-gutter { flex: none; position: relative; overflow: hidden; width: 46px; border-right: 1px solid var(--ux-line); }
.sx-nums { margin: 0; padding: 6px 7px 40px 0; text-align: right; opacity: .5; white-space: pre; }
.sx-mark { position: absolute; left: 0; right: 0; background: rgba(190, 60, 40, .28); pointer-events: none; }
.sx-nums, .sx-code { font: 12px/${LINE}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; tab-size: 2; }
.sx-panel textarea.sx-code { flex: 1; min-width: 0; margin: 0; padding: 6px 10px; border: 0; border-radius: 0; outline: none; resize: none; background: transparent; color: inherit; white-space: pre; overflow: auto; width: auto; height: auto; max-height: none; box-shadow: none; }
.sx-msg { display: flex; align-items: flex-start; gap: 8px; padding: 6px 12px; border-top: 1px solid var(--ux-line); color: #a2352a; max-height: 30%; overflow: auto; }
.sx-msg span { flex: 1; overflow-wrap: anywhere; }
body[data-ux-theme=night] .sx-msg, body.dark .sx-msg { color: #ff9a8a; }
.sx-msg[hidden], .sx-note[hidden] { display: none; }
@media (max-width: 600px) {
  .sx-panel { left: 0 !important; right: 0; top: auto !important; bottom: 0; width: 100% !important; height: 62vh !important; min-width: 0; resize: none; border-radius: 10px 10px 0 0; }
  .sx-panel textarea.sx-code { font-size: 16px; } .sx-nums { font-size: 16px; }
}
`;
let panel = null, css = null;
const draftKey = (host, name) => `tirita.scriptDraft:${host.key}:${name}`;
const readDraft = (host, name) => { try { return localStorage.getItem(draftKey(host, name)); } catch { return null; } };
const WHERE = 'tirita.scriptPanel';

function shutPanel() {
  if (!panel) return;
  panel.watch.disconnect();
  clearTimeout(panel.timer);
  panel.el.remove();
  panel = null;
}
const stored = () => panel.host.info()?.scripts[panel.name]?.source ?? null;
const dirty = () => panel && panel.area.value !== panel.base;
// what is typed and not applied is kept in this browser, so nothing is lost by a reload or an undo
function keepDraft() {
  if (!panel) return;
  clearTimeout(panel.timer);
  try { if (dirty()) localStorage.setItem(draftKey(panel.host, panel.name), panel.area.value); else localStorage.removeItem(draftKey(panel.host, panel.name)); } catch (e) { console.warn('script draft not kept', e); }
}
window.addEventListener('pagehide', keepDraft);
function renamed(host, from, to) {
  const draft = readDraft(host, from);
  if (draft !== null) { localStorage.setItem(draftKey(host, to), renameInSource(draft, from, to, true)); localStorage.removeItem(draftKey(host, from)); }
  if (panel?.name === from) { const at = panel.area.selectionStart; shutPanel(); openCode(host, to); panel?.area.setSelectionRange(at, at); }
}
async function leave() {
  if (!panel || panel.asking) return;
  if (dirty()) {
    panel.asking = true;
    const mine = panel;
    const yes = await mine.host.confirm(mine.host.T('This script has changes that are not applied. Discard them?'), mine.host.T('Discard changes'));
    mine.asking = false;
    if (panel !== mine) return;
    if (yes !== true) { mine.area.focus(); return; }
    mine.area.value = mine.base;
  }
  keepDraft();
  shutPanel();
}
function drawNumbers() {
  const n = panel.area.value.split('\n').length;
  if (n === panel.count) return;
  panel.count = n;
  let s = '';
  for (let i = 1; i <= n; i++) s += `${i}\n`;
  panel.nums.textContent = s;
}
function follow() {
  panel.nums.style.transform = `translateY(${-panel.area.scrollTop}px)`;
  if (panel.markAt) panel.mark.style.top = `${6 + (panel.markAt - 1) * panel.line() - panel.area.scrollTop}px`;
  panel.mark.hidden = !panel.markAt;
}
function goTo(line) {
  const { area } = panel, rows = area.value.split('\n'), n = Math.min(Math.max(1, line), rows.length);
  const from = rows.slice(0, n - 1).reduce((a, r) => a + r.length + 1, 0);
  area.focus();
  area.setSelectionRange(from, from);
  area.scrollTop = Math.max(0, (n - 1) * panel.line() - area.clientHeight / 2);
  area.scrollLeft = 0;
  panel.markAt = n;
  follow();
}
function message(text, line = 0) {
  panel.msg.hidden = !text;
  panel.msg.innerHTML = text ? `<span role="alert">${line ? `${esc(panel.host.T('Line {n}').replace('{n}', line))}: ` : ''}${esc(text)}</span>${line ? `<button type="button" data-sx="goto" data-help="${esc(panel.host.T('Opens the code at the line that stopped.'))}">${esc(panel.host.T('Go to the line'))}</button>` : ''}` : '';
  panel.errorAt = line;
  panel.markAt = line;
  follow();
}
// the script's error while running, if it has one
function running() {
  const info = panel.host.info(), err = info?.errors.get(panel.name);
  if (!err) { if (panel.fromRun) message(''); panel.fromRun = false; return; }
  message(err.message, errorLine(info, panel.name, err.stack));
  panel.fromRun = true;
}
function state() {
  const changed = dirty();
  panel.state.textContent = changed ? panel.host.T('not applied') : '';
  panel.applyButton.disabled = !changed || panel.busy;
}
async function apply() {
  if (!panel || panel.busy) return;
  const mine = panel, source = mine.area.value;
  if (!dirty()) return;
  mine.busy = true; state();
  try {
    const { name } = await applyScript(mine.host, mine.name, source);
    localStorage.removeItem(draftKey(mine.host, mine.name));
    if (panel !== mine) return;
    mine.name = name; mine.base = source; mine.title.textContent = name; mine.note.hidden = true; mine.fromRun = false;
    message('');
  } catch (e) {
    if (!e.said) console.warn('scripts:', e);
    if (panel !== mine) return;
    message(e.said ? say(mine.host.T, e.said) : String(e.message || e), e.said?.line || 0);
    mine.fromRun = false;
  } finally {
    mine.busy = false;
    if (panel === mine) { state(); keepDraft(); }
  }
}
// Tab and Shift+Tab; Enter keeps the indent. Typed through the browser, so its own undo knows them
function type(area, text) { if (!document.execCommand('insertText', false, text)) area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end'); }
function indent(area, back) {
  const v = area.value, a = area.selectionStart, b = area.selectionEnd;
  if (!back && !v.slice(a, b).includes('\n')) { type(area, '  '); return; }
  const from = v.lastIndexOf('\n', a - 1) + 1;
  let to = v.indexOf('\n', b > a && v[b - 1] === '\n' ? b - 1 : b);
  if (to < 0) to = v.length;
  const before = v.slice(from, to).split('\n');
  const after = before.map(row => (back ? row.replace(/^( {1,2}|\t)/, '') : `  ${row}`));
  const text = after.join('\n');
  if (text === before.join('\n')) return;
  area.setSelectionRange(from, to);
  type(area, text);
  if (a === b) { const at = Math.max(from, a - (before[0].length - after[0].length)); area.setSelectionRange(at, at); }
  else area.setSelectionRange(from, from + text.length);
}
function keys(e) {
  e.stopPropagation(); // nothing typed here reaches the page or the editor
  if (e.isComposing) return;
  const mod = e.metaKey || e.ctrlKey;
  if (e.key === 'Escape') { e.preventDefault(); leave(); return; }
  if (mod && e.key === 'Enter') { e.preventDefault(); apply(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); return; }
  if (e.target !== panel.area || mod || e.altKey) return;
  if (e.key === 'Tab') { e.preventDefault(); indent(panel.area, e.shiftKey); }
  else if (e.key === 'Enter') {
    const v = panel.area.value, a = panel.area.selectionStart, lead = /^[ \t]*/.exec(v.slice(v.lastIndexOf('\n', a - 1) + 1, a))[0];
    if (lead) { e.preventDefault(); type(panel.area, `\n${lead}`); }
  }
}
function place(el) {
  let at = null;
  try { at = JSON.parse(localStorage.getItem(WHERE)); } catch {}
  const w = Math.min(at?.w || 700, innerWidth - 16), h = Math.min(at?.h || 480, innerHeight - 90);
  const x = Math.min(Math.max(0, at?.x ?? 64), Math.max(0, innerWidth - w)), y = Math.min(Math.max(0, at?.y ?? innerHeight - h - 16), Math.max(0, innerHeight - 40));
  Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
}
const keepPlace = el => { if (innerWidth > 600 && el.offsetWidth) localStorage.setItem(WHERE, JSON.stringify({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight })); };

export function openCode(host, name, { line = 0, source = null } = {}) {
  const entry = host.info()?.scripts[name];
  const kept = source ?? entry?.source;
  if (kept === undefined && !entry) return;
  if (panel && panel.name === name && panel.host.key === host.key) { panel.host = host; panel.area.focus(); running(); if (line) goTo(line); return; }
  if (panel) { keepDraft(); shutPanel(); } // (its changes stay as a draft, and come back when it is opened again)
  if (!css) { css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css); }
  const { T } = host, I = host.icon;
  const el = document.createElement('div');
  el.className = 'sx-panel';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', T('Script code'));
  el.innerHTML = `<div class="sx-head" data-help="${esc(T('Drag to move. The corner below changes the size.'))}">${I('code')}<b></b><em></em><button type="button" data-sx="apply" data-help="${esc(T('Checks the code, keeps it in the scene and starts the scene again with it (Ctrl or Cmd + Enter).'))}">${I('play')}<span>${esc(T('Apply'))}</span></button><button type="button" data-sx="close" data-help="${esc(T('Close the code (Esc).'))}" aria-label="${esc(T('Close'))}">${I('x')}</button></div><div class="sx-note" hidden></div><div class="sx-body"><div class="sx-gutter"><div class="sx-mark" hidden></div><pre class="sx-nums"></pre></div><textarea class="sx-code" wrap="off" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" aria-label="${esc(T('Script code'))}"></textarea></div><div class="sx-msg" hidden></div>`;
  document.body.appendChild(el);
  place(el);
  const q = s => el.querySelector(s);
  panel = { el, host, name, area: q('textarea'), nums: q('.sx-nums'), mark: q('.sx-mark'), msg: q('.sx-msg'), note: q('.sx-note'), title: q('.sx-head b'), state: q('.sx-head em'), applyButton: q('[data-sx=apply]'), count: 0, markAt: 0, timer: 0 };
  panel.line = () => parseFloat(getComputedStyle(panel.area).lineHeight) || LINE;
  const draft = readDraft(host, name);
  panel.base = kept || TEMPLATE[host.es ? 'es' : 'en'](name);
  panel.area.value = draft ?? panel.base;
  if (!kept) panel.base = '';
  panel.mark.style.height = `${panel.line()}px`;
  panel.title.textContent = name;
  const notes = [];
  if (entry && entry.editor !== MARK) notes.push(T('This script was built elsewhere: what runs is its built code. Applying replaces it with what is written here.'));
  if (draft !== null && draft !== panel.base) notes.push(T('Your changes that were not applied are back.'));
  panel.note.textContent = notes.join(' ');
  panel.note.hidden = !notes.length;
  drawNumbers();
  state();
  const mine = panel;
  mine.area.addEventListener('input', () => {
    drawNumbers();
    if (mine.markAt) { mine.markAt = 0; mine.mark.hidden = true; }
    if (!mine.busy) { mine.state.textContent = mine.host.T('not applied'); mine.applyButton.disabled = false; }
    clearTimeout(mine.timer);
    mine.timer = setTimeout(() => { if (panel === mine) { keepDraft(); state(); } }, 400);
  });
  mine.area.addEventListener('scroll', follow, { passive: true });
  el.addEventListener('keydown', keys);
  for (const type of ['keyup', 'keypress', 'pointerdown', 'click', 'dblclick', 'wheel']) el.addEventListener(type, e => e.stopPropagation(), { passive: true });
  el.addEventListener('contextmenu', e => e.stopPropagation()); // the field's own menu: copy and paste
  el.addEventListener('click', e => {
    const b = e.target.closest('button[data-sx]');
    if (!b) return;
    if (b.dataset.sx === 'apply') apply();
    else if (b.dataset.sx === 'goto') goTo(mine.errorAt);
    else leave();
  });
  const head = q('.sx-head');
  head.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || e.button !== 0 || innerWidth <= 600) return;
    const dx = e.clientX - el.offsetLeft, dy = e.clientY - el.offsetTop;
    head.setPointerCapture(e.pointerId);
    const move = ev => Object.assign(el.style, { left: `${Math.min(Math.max(60 - el.offsetWidth, ev.clientX - dx), innerWidth - 60)}px`, top: `${Math.min(Math.max(0, ev.clientY - dy), innerHeight - 40)}px` });
    const end = () => { head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', end); head.removeEventListener('pointercancel', end); keepPlace(el); };
    head.addEventListener('pointermove', move);
    head.addEventListener('pointerup', end);
    head.addEventListener('pointercancel', end);
  });
  mine.watch = new ResizeObserver(() => keepPlace(el));
  mine.watch.observe(el);
  mine.area.focus();
  mine.area.setSelectionRange(0, 0);
  running();
  if (line) goTo(line);
}
window.addEventListener('tirita:scripts', () => setTimeout(() => { if (panel && !panel.busy) running(); }, 0));
