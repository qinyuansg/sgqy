#!/usr/bin/env node
'use strict';
/**
 * Merge docs/licences/*.json (written by the asset scripts) into docs/LICENCES.md.
 * Entries: { asset, author, licence, url, used_for }. Fails when a licence is not on the allowed list,
 * so that nothing with unclear rights can slip into a release.
 */
var fs = require('fs'), path = require('path');
var dir = path.join(__dirname, '..', 'docs', 'licences'), out = path.join(__dirname, '..', 'docs', 'LICENCES.md');
var OWN = /^Own material, AI-(generated|assisted)$/;                 // nobody's licence, but it has to be declared
var ALLOWED = [/^CC0/i, /^CC BY 4\.0/i, /^(SIL )?OFL/i, /^SIL Open Font/i, /^MIT/i, /^Apache-2\.0/i, /^Public Domain/i, OWN];
// the declaration has one wording everywhere: that of the credits in the game
var SAID = require('../minigame/js/texts.js').CREDITS.filter(function (c) { return /\bAI\b/.test(c.head[1]); })[0].text;

var rows = {}, bad = [];
fs.readdirSync(dir).filter(function (f) { return /\.json$/.test(f); }).sort().forEach(function (f) {
  JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).forEach(function (e) {
    var lic = String(e.licence || e.license || '').trim(), key = e.asset + '|' + lic;
    if (!ALLOWED.some(function (r) { return r.test(lic); })) bad.push(f + ': ' + e.asset + ' (' + (lic || 'no licence') + ')');
    var r = rows[key] || (rows[key] = { asset: e.asset, author: e.author || '', lic: lic, url: e.url || '', use: [] });
    [].concat(e.used_for || []).forEach(function (u) { if (u && r.use.indexOf(u) < 0) r.use.push(u); });
  });
});

var list = Object.keys(rows).map(function (k) { return rows[k]; });
function cell(s) { return String(s).replace(/\|/g, '/').replace(/\s+/g, ' ').trim(); }
function table(title, note, filter) {
  var l = list.filter(filter).sort(function (a, b) { return a.asset < b.asset ? -1 : 1; });
  if (!l.length) return '';
  return '## ' + title + '\n\n' + note + '\n\n| 素材 Asset | 作者 Author | 许可 Licence | 用途 Used for |\n|---|---|---|---|\n' + l.map(function (r) {
    return '| ' + (r.url ? '[' + cell(r.asset) + '](' + r.url + ')' : cell(r.asset)) + ' | ' + cell(r.author) + ' | ' + cell(r.lic) + ' | ' + cell(r.use.join('; ')) + ' |';
  }).join('\n') + '\n\n';
}
var md = '# 第三方素材与许可 / Third-party material and licences\n\n' +
  '游戏的美术设计、场景布局、武器、角色设计、音乐与大部分音效来自项目所有者自己的 Foldfire 素材包；其余全部由本仓库的脚本制作。' +
  '下面先说明 AI 参与的部分，再列出制作过程中使用过的第三方素材。由 `node tools/build-licences.js` 根据 `docs/licences/*.json` 生成，请勿手改。\n\n' +
  table('AI 生成与 AI 协助 / Made by or with AI', SAID.join('\n\n'), function (r) { return OWN.test(r.lic); }) +
  table('须署名 / Attribution required', '以下素材要求署名，游戏内「设置 → 致谢」同样列出。', function (r) { return /^CC BY/i.test(r.lic); }) +
  table('字体 / Fonts', 'SIL Open Font License：可嵌入、可子集化，不可单独出售字体本身。', function (r) { return /OFL|Open Font/i.test(r.lic); }) +
  table('CC0 与宽松许可 / CC0 and permissive', '无须署名，出于尊重在此列出。', function (r) { return !OWN.test(r.lic) && !/^CC BY/i.test(r.lic) && !/OFL|Open Font/i.test(r.lic); });
fs.writeFileSync(out, md);
console.log('LICENCES.md: ' + list.length + ' entries');
if (bad.length) { console.error('Not on the allowed list:\n  ' + bad.join('\n  ')); process.exit(1); }
