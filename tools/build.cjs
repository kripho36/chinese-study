#!/usr/bin/env node
// Builds a single self-contained index.html (+ sw.js) from src/ and vendor/. No npm install, no bundler.
//
// How it works
//   vendor/modules.json   every ES module of react, react-dom, htm, @astryxdesign/core, theme-matcha and lucide-react,
//                         downloaded once from esm.sh, keyed by relative path.
//   vendor/bare-imports.json   bare specifier -> module path (react, react-dom/client, htm, @astryxdesign/*, lucide-react).
//   src/*.mjs, src/data.json   the app.
// The build walks the import graph from src/app.mjs, keeps only reachable modules, rewrites every import to a
// "@m/<path>" specifier, and inlines them as JSON. At runtime a tiny loader turns each module into a Blob URL and
// registers an import map, so the browser's own ES module loader links everything. Works offline from one file.
//
// Usage: node tools/build.cjs            (writes index.html and sw.js in the repo root)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = process.env.APP_ROOT || path.resolve(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const vendor = JSON.parse(rd('vendor/modules.json'));
const bare = JSON.parse(rd('vendor/bare-imports.json'));

// ---- 1. app modules ----
const mods = new Map(); // key -> code (keys: "app/..." or "v/...")
const appFiles = fs.readdirSync(path.join(ROOT, 'src')).filter(f => f.endsWith('.mjs'));
for (const f of appFiles) mods.set('app/' + f, rd('src/' + f));
mods.set('app/data.mjs', 'export default ' + JSON.stringify(JSON.parse(rd('src/data.json'))) + ';');

// ---- 2. tree-shaken shim for @astryxdesign/core: import only the component entry files the app uses ----
const CORE_DIR = Object.keys(vendor).find(k => /^@astryxdesign\/core@[^/]+\/X-[^/]+\/es2022\/Button\.mjs$/.test(k)).replace(/Button\.mjs$/, '');
const exportOwner = {};
for (const k of Object.keys(vendor)) {
  if (!k.startsWith(CORE_DIR) || k.slice(CORE_DIR.length).includes('/') || k.endsWith('/core.mjs')) continue;
  for (const m of vendor[k].matchAll(/export\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) { const name = part.split(' as ').pop().trim(); if (name && !exportOwner[name]) exportOwner[name] = k; }
  }
}
const wanted = new Set();
for (const [k, code] of mods) {
  if (!k.startsWith('app/')) continue;
  for (const m of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]@astryxdesign\/core['"]/g)) {
    m[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0]).filter(Boolean).forEach(n => wanted.add(n));
  }
}
const byFile = {};
for (const n of wanted) {
  const owner = exportOwner[n];
  if (!owner) throw new Error(`@astryxdesign/core has no component entry exporting "${n}"`);
  (byFile[owner] ||= []).push(n);
}
mods.set('app/astryx-core.mjs', Object.entries(byFile).map(([f, names]) => `export {${names.join(', ')}} from "@m/v/${f}";`).join('\n'));
const bareMap = {...Object.fromEntries(Object.entries(bare).map(([k, v]) => [k, 'v/' + v])), '@astryxdesign/core': 'app/astryx-core.mjs'};

// ---- 3. walk the graph, rewrite specifiers ----
// `from "x"`, `import "x"`, `import("x")` - not when glued to an identifier, dot, dash or quote (e.g. an icon named "file-import").
const SPEC = /((?<![\w$.\-"'])from\s*|(?<![\w$.\-"'])import\s*\(?\s*)(["'])([^"'\n]+)\2/g;
const looksLikeModule = s => s.startsWith('./') || s.startsWith('../') || s.startsWith('@m/') || s in bareMap;
const skipped = new Set();
const out = {};
const queue = ['app/app.mjs'];
const resolve = (from, spec) => {
  if (spec.startsWith('@m/')) return spec.slice(3);
  if (spec.startsWith('./') || spec.startsWith('../')) {
    return path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  }
  if (bareMap[spec]) return bareMap[spec];
  throw new Error(`unresolved import "${spec}" in ${from}`);
};
const source = key => (mods.has(key) ? mods.get(key) : key.startsWith('v/') ? vendor[key.slice(2)] : undefined);
while (queue.length) {
  const key = queue.shift();
  if (key in out) continue;
  const code = source(key);
  if (code == null) throw new Error('missing module ' + key);
  out[key] = code.replace(SPEC, (all, pre, q, spec) => {
    if (!looksLikeModule(spec)) { skipped.add(key + ' :: ' + spec); return all; }
    const target = resolve(key, spec);
    if (!(target in out)) queue.push(target);
    return pre + q + '@m/' + target + q;
  });
}

// ---- 4. assemble ----
const css = rd('vendor/astryx-matcha.css') + '\n/* ---- app ---- */\n' + rd('src/app.css');
const modulesJson = JSON.stringify(out).replace(/</g, '\\u003c');
const version = crypto.createHash('sha256').update(css).update(modulesJson).digest('hex').slice(0, 10);
const fill = (tpl, vars) => Object.entries(vars).reduce((s, [k, v]) => s.split(`/*__${k}__*/`).join(v), tpl);
const indexHtml = fill(rd('src/shell.html'), {CSS: css, MODULES: modulesJson, VERSION: version, BARE: JSON.stringify(bareMap), ENTRY: 'app/app.mjs'});
const swJs = fill(rd('src/sw.js'), {VERSION: version});
fs.writeFileSync(path.join(ROOT, 'index.html'), indexHtml);
fs.writeFileSync(path.join(ROOT, 'sw.js'), swJs);
const kb = n => (n / 1024).toFixed(0) + ' KB';
if (skipped.size) console.log('left unchanged (not module specifiers):\n  ' + [...skipped].slice(0, 20).join('\n  '));
console.log(`built index.html ${kb(Buffer.byteLength(indexHtml))} | modules ${Object.keys(out).length}/${Object.keys(vendor).length + mods.size} | astryx components ${[...wanted].length} | version ${version}`);
