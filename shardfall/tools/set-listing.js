#!/usr/bin/env node
/**
 * Keeps the in-game Chinese name and age-rating mark in step with what is registered in the WeChat console.
 * Reviewers compare the title screen with the console, so the two must match exactly.
 *
 *   node tools/set-listing.js --name 碎星竞技场      (change the Chinese game name)
 *   node tools/set-listing.js --age 16+              (show an age mark on title and lobby: 8+, 12+ or 16+; "off" takes it away, as it is by default)
 *   node tools/set-listing.js                        (just print the current values)
 */
'use strict';
var fs = require('fs');
var path = require('path');

function arg(name) { var i = process.argv.indexOf('--' + name); return i < 0 ? '' : (process.argv[i + 1] || ''); }
var name = arg('name'), age = arg('age');
var i18n = path.join(__dirname, '..', 'minigame', 'js', 'i18n.js'), data = path.join(__dirname, '..', 'minigame', 'js', 'data.js');
var zh = fs.readFileSync(i18n, 'utf8'), d = fs.readFileSync(data, 'utf8');

if (name) {
  if (/[A-Za-z']/.test(name) || name.indexOf('软件') >= 0 || name.length < 2 || name.length > 10) {
    console.error('Use a pure Chinese name of 2-10 characters without "软件" (a name with English letters needs a 软著 certificate).');
    process.exit(1);
  }
  var oldName = (zh.match(/'SHARDFALL': '([^']+)'/) || [])[1];
  zh = zh.replace(/'SHARDFALL': '[^']+'/, "'SHARDFALL': '" + name + "'");
  if (oldName) zh = zh.split('《' + oldName + '》').join('《' + name + '》');
  fs.writeFileSync(i18n, zh);
}
if (age === 'off') {
  d = d.replace(/AGE_RATING = '[^']*'/, "AGE_RATING = ''");
  fs.writeFileSync(data, d);
} else if (age) {
  if (['8+', '12+', '16+'].indexOf(age) < 0) { console.error('Age rating must be 8+, 12+, 16+ or off.'); process.exit(1); }
  var n = age.replace('+', '');
  d = d.replace(/AGE_RATING = '[^']*'/, "AGE_RATING = '" + age + "'");
  zh = zh.replace(/年满 \d+ 周岁/g, '年满 ' + n + ' 周岁').replace(/ages \d+ and up/g, 'ages ' + n + ' and up');
  fs.writeFileSync(data, d);
  fs.writeFileSync(i18n, zh);
  var scr = path.join(__dirname, '..', 'minigame', 'js', 'screens.js');
  fs.writeFileSync(scr, fs.readFileSync(scr, 'utf8').replace(/ages \d+ and up/g, 'ages ' + n + ' and up'));
}
console.log('Chinese game name : ' + (zh.match(/'SHARDFALL': '([^']+)'/) || [])[1]);
console.log('Age rating mark   : ' + ((d.match(/AGE_RATING = '([^']*)'/) || [])[1] || 'none shown'));
if (name || age) console.log('Saved. Rebuild the browser preview with: node tools/build-preview.js');
