#!/usr/bin/env node
'use strict';
/**
 * Puts the browser preview and all its assets into one folder, ready for any static web host.
 * Usage: node tools/pack-preview.js <empty or new folder> [--json]
 * --json: for hosts that refuse .bin and .ttf files or hundreds of files: every folder becomes one .json file, {name: bytes in base64}
 */
const fs = require('fs');
const path = require('path');

const out = process.argv[2] && path.resolve(process.argv[2]), json = process.argv.includes('--json');
if (!out || process.argv[2].startsWith('--')) { console.error('Usage: node tools/pack-preview.js <folder> [--json]'); process.exit(1); }
if (fs.existsSync(out) && fs.readdirSync(out).length) { console.error(out + ' is not empty'); process.exit(1); }
const base = path.join(__dirname, '..');
let count = 0, size = 0;
const packs = {};

function put(name, data) {
  fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true });
  fs.writeFileSync(path.join(out, name), data);
  count++; size += data.length;
}
function walk(dir) {
  for (const e of fs.readdirSync(path.join(base, 'minigame', dir), { withFileTypes: true })) {
    const name = dir + '/' + e.name;
    if (e.isDirectory()) { walk(name); continue; }
    if (/\.js$/.test(name)) continue;                  // entry files of the WeChat packages, not used in a browser
    const data = fs.readFileSync(path.join(base, 'minigame', name));
    if (json) (packs[dir] = packs[dir] || {})[e.name] = data.toString('base64');
    else put(name, data);
  }
}
for (const f of ['index.html', 'game.bundle.js']) put(f, fs.readFileSync(path.join(base, 'preview', f)));
put('wx-shim.js', (json ? 'window.__assetPacks = true;\n' : '') + fs.readFileSync(path.join(base, 'preview', 'wx-shim.js'), 'utf8'));
walk('art');
walk('sub');
for (const dir in packs) put(dir + '.json', Buffer.from(JSON.stringify(packs[dir])));
console.log(count + ' files, ' + (size / 1048576).toFixed(1) + ' MB -> ' + out);
