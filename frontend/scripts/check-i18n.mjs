// Verifies every t('key') used in the source exists in all four locale files, and that locales share the same keys.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('src');
const locales = Object.fromEntries(['en', 'am', 'om', 'ti'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(root, 'i18n/locales', `${l}.json`), 'utf8'))]));
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [`${p}${k}`]));
const keys = Object.fromEntries(Object.entries(locales).map(([l, o]) => [l, new Set(flat(o))]));

let bad = 0;
for (const l of ['am', 'om', 'ti']) {
  for (const k of keys.en) if (!keys[l].has(k)) { console.error(`[${l}] missing: ${k}`); bad++; }
  for (const k of keys[l]) if (!keys.en.has(k)) { console.error(`[${l}] extra: ${k}`); bad++; }
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const re = /\bt\(\s*['"]([a-zA-Z0-9_.]+)['"]/g;
for (const f of walk(root).filter((f) => /\.jsx?$/.test(f))) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(re)) if (!keys.en.has(m[1])) { console.error(`${path.relative(root, f)}: unknown key ${m[1]}`); bad++; }
}
console.log(bad ? `\n${bad} i18n problem(s)` : 'i18n OK: all keys present in en, am, om, ti');
process.exit(bad ? 1 : 0);
