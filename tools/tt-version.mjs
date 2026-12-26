// Writes js/tt/version.json: the number todotipo.html asks every module under, and the list of those modules.
// The number is a hash of their contents (and of css/todotipo.css and the lists of words in js/tt/lists), so it changes when, and only when, one
// of them does. Run it before committing a change to anything todo tipo loads:  node tools/tt-version.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), js = path.join(root, 'js');
const seen = new Set();
function walk(file) {
  if (seen.has(file) || !fs.existsSync(file)) return;
  seen.add(file);
  const src = fs.readFileSync(file, 'utf8');
  // every './x.js' or '../x.js' the file names: static imports, dynamic ones, and ones picked at run time
  for (const m of src.matchAll(/['"`](\.{1,2}\/[\w./-]+\.js)(?:\?[^'"`]*)?['"`]/g)) walk(path.resolve(path.dirname(file), m[1]));
}
// the pages' own entry points, and what they load only when asked (the editor, the games' parts)
for (const entry of ['tt/app.js']) walk(path.join(js, entry));
for (const f of fs.readdirSync(path.join(js, 'tt'), { recursive: true })) if (String(f).endsWith('.js')) walk(path.join(js, 'tt', String(f)));

const modules = [...seen].filter(f => f.startsWith(js + path.sep)).map(f => path.relative(js, f).split(path.sep).join('/')).sort();
const hash = crypto.createHash('sha1');
for (const m of modules) hash.update(m).update(fs.readFileSync(path.join(js, m)));
for (const css of ['css/todotipo.css']) if (fs.existsSync(path.join(root, css))) hash.update(css).update(fs.readFileSync(path.join(root, css)));
// (and of the lists of words the games bring: js/tt/lists/)
const lists = path.join(js, 'tt', 'lists');
if (fs.existsSync(lists)) for (const f of fs.readdirSync(lists).sort()) hash.update('tt/lists/' + f).update(fs.readFileSync(path.join(lists, f)));
const out = { v: hash.digest('hex').slice(0, 10), modules };
const file = path.join(js, 'tt', 'version.json'), text = JSON.stringify(out, null, 1) + '\n';
if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { fs.writeFileSync(file, text); console.log(`version ${out.v}: ${modules.length} modules`); }
else console.log(`unchanged (${out.v})`);
