#!/usr/bin/env node
'use strict';
/**
 * Writes minigame/js/manifest.js: which asset files belong to which package, with their sizes.
 * Run it after adding, removing or changing any file under minigame/sub or minigame/art.
 * Usage: node tools/build-manifest.js
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'minigame');
const KEEP = /\.(bin|jpg|png|mp3|wav)$/;

function walk(dir) {
  const out = [];
  for (const n of fs.readdirSync(path.join(root, dir)).sort()) {
    const rel = dir + '/' + n, st = fs.statSync(path.join(root, rel));
    if (st.isDirectory()) out.push(...walk(rel)); else if (KEEP.test(n)) out.push([rel, st.size]);
  }
  return out;
}

const groups = {};
if (fs.existsSync(path.join(root, 'art'))) groups.art = { main: true, files: walk('art') };
if (fs.existsSync(path.join(root, 'sub'))) {
  for (const n of fs.readdirSync(path.join(root, 'sub')).sort()) if (fs.statSync(path.join(root, 'sub', n)).isDirectory()) groups[n] = { files: walk('sub/' + n) };
}
let js = "'use strict';\n/** Asset files per package: [path, bytes]. Written by tools/build-manifest.js, do not edit. */\nmodule.exports = {\n";
const names = Object.keys(groups);
names.forEach((g, i) => {
  js += '  ' + g + ': {' + (groups[g].main ? ' main: true,' : '') + ' files: [' + (groups[g].files.length ? '\n' + groups[g].files.map(f => "    ['" + f[0] + "', " + f[1] + ']').join(',\n') + '\n  ' : '') + '] }' + (i < names.length - 1 ? ',' : '') + '\n';
});
js += '};\n';
fs.writeFileSync(path.join(root, 'js', 'manifest.js'), js);
for (const g of names) console.log(g.padEnd(8), groups[g].files.length + ' files', (groups[g].files.reduce((s, f) => s + f[1], 0) / 1048576).toFixed(2) + ' MB');
