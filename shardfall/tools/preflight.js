#!/usr/bin/env node
/**
 * Pre-upload checks for the WeChat Mini Game package in ./minigame.
 * Run:  node tools/preflight.js
 * Exits with code 1 when something would block an upload or a review.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..', 'minigame');
var fails = 0, warns = 0;
function ok(msg) { console.log('  PASS  ' + msg); }
function warn(msg) { warns++; console.log('  WARN  ' + msg); }
function fail(msg) { fails++; console.log('  FAIL  ' + msg); }

function walk(dir, out) {
  fs.readdirSync(dir).forEach(function (n) {
    var p = path.join(dir, n), st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out); else out.push({ path: p, size: st.size });
  });
  return out;
}

console.log('SHARDFALL / 碎星对决 - preflight\n');

// 1. required files
['game.js', 'game.json', 'project.config.json'].forEach(function (f) {
  if (fs.existsSync(path.join(ROOT, f))) ok('found minigame/' + f); else fail('missing minigame/' + f);
});

// 2. configuration
var cfg = {}, game = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'project.config.json'), 'utf8')); ok('project.config.json is valid JSON'); } catch (e) { fail('project.config.json does not parse: ' + e.message); }
try { game = JSON.parse(fs.readFileSync(path.join(ROOT, 'game.json'), 'utf8')); ok('game.json is valid JSON'); } catch (e) { fail('game.json does not parse: ' + e.message); }
if (cfg.compileType === 'game') ok('compileType is "game" (Mini Game project)'); else fail('project.config.json compileType must be "game"');
if (game.deviceOrientation === 'landscape') ok('deviceOrientation is landscape'); else warn('game.json deviceOrientation is not "landscape"');
if (/^wx[0-9a-f]{16}$/.test(cfg.appid || '') && cfg.appid !== 'wx0000000000000000') ok('AppID set: ' + cfg.appid);
else warn('AppID is still the placeholder. Run: node tools/set-appid.js <your Mini Game AppID>');

// 3. package sizes: every sub-package folder is uploaded separately, the rest is the main package
var MB = 1024 * 1024, MAIN_LIMIT = 4 * MB, TOTAL_LIMIT = 20 * MB;
var files = walk(ROOT, []), subs = (game.subpackages || game.subPackages || []), sizes = {}, mainSize = 0, total = 0;
subs.forEach(function (p) {
  sizes[p.name] = 0;
  if (!fs.existsSync(path.join(ROOT, p.root, 'game.js'))) fail('sub-package "' + p.name + '" has no game.js in ' + p.root);
});
files.forEach(function (f) {
  var rel = path.relative(ROOT, f.path).replace(/\\/g, '/'), sub = subs.filter(function (p) { return rel.indexOf(p.root.replace(/\/?$/, '/')) === 0; })[0];
  total += f.size;
  if (sub) sizes[sub.name] += f.size; else mainSize += f.size;
});
function mb(n) { return (n / MB).toFixed(2) + ' MB'; }
if (mainSize <= MAIN_LIMIT) ok('main package ' + mb(mainSize) + ' (limit 4 MB)'); else fail('main package is ' + mb(mainSize) + ', over the 4 MB limit');
subs.forEach(function (p) { console.log('        sub-package ' + p.name + ' ' + mb(sizes[p.name])); });
if (total <= TOTAL_LIMIT) ok('all packages together ' + mb(total) + ' (our limit 20 MB)'); else fail('all packages together are ' + mb(total) + ', over 20 MB');

// 3b. the asset list the loader uses must match the files on disk
var manifest = {}, missing = 0, listed = {};
try { manifest = require(path.join(ROOT, 'js', 'manifest.js')); } catch (e) { fail('js/manifest.js does not load: ' + e.message); }
Object.keys(manifest).forEach(function (g) {
  manifest[g].files.forEach(function (f) {
    listed[f[0]] = 1;
    var abs = path.join(ROOT, f[0]);
    if (!fs.existsSync(abs) || fs.statSync(abs).size !== f[1]) { missing++; fail('manifest.js is out of date for ' + f[0] + ' (run node tools/build-manifest.js)'); }
  });
});
files.forEach(function (f) {
  var rel = path.relative(ROOT, f.path).replace(/\\/g, '/');
  if (/^(sub|art)\//.test(rel) && /\.(bin|jpg|png|mp3|wav)$/.test(rel) && !listed[rel]) { missing++; fail('asset not in manifest.js: ' + rel + ' (run node tools/build-manifest.js)'); }
});
if (!missing) ok('asset list matches the files (' + Object.keys(listed).length + ' files)');

// 4. every script parses, and uses only ES5 syntax
var js = files.filter(function (f) { return /\.js$/.test(f.path); });
var badSyntax = 0, es6 = 0;
js.forEach(function (f) {
  var src = fs.readFileSync(f.path, 'utf8'), rel = path.relative(ROOT, f.path);
  try { new vm.Script(src, { filename: rel }); } catch (e) { badSyntax++; fail('syntax error in ' + rel + ': ' + e.message); }
  // strip strings and comments before looking for newer syntax
  var bare = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "''");
  var m = bare.match(/=>|`|\blet\s+[a-zA-Z_$]|\bconst\s+[a-zA-Z_$]|\bclass\s+[A-Z]|\basync\s+function|\.\.\.[a-zA-Z_$]/);
  if (m) { es6++; warn(rel + ' uses newer syntax ("' + m[0].trim() + '"). Keep "ES6 转 ES5" switched on in WeChat DevTools.'); }
});
if (!badSyntax) ok(js.length + ' scripts parse');
if (!es6) ok('scripts are plain ES5 (no transpiling needed)');

// 5. APIs that would break the "no personal data" promise or the offline (单机) filing
var all = js.map(function (f) { return fs.readFileSync(f.path, 'utf8'); }).join('\n');
var PRIVACY = ['getUserInfo', 'getUserProfile', 'createUserInfoButton', 'getLocation', 'getFuzzyLocation', 'chooseImage', 'chooseMedia', 'chooseMessageFile',
  'startRecord', 'getRecorderManager', 'setClipboardData', 'getClipboardData', 'startAccelerometer', 'onAccelerometerChange', 'startGyroscope', 'onGyroscopeChange',
  'startCompass', 'onCompassChange', 'startDeviceMotionListening', 'onDeviceMotionChange', 'openBluetoothAdapter', 'getWeRunData', 'getFriendCloudStorage',
  'getUserCloudStorage', 'createCamera', 'chooseAddress', 'getPhoneNumber', 'saveImageToPhotosAlbum', 'getGroupEnterInfo', 'createOpenDataContext', 'getOpenDataContext'];
var NETWORK = ['request', 'downloadFile', 'uploadFile', 'connectSocket', 'createUDPSocket', 'createTCPSocket', 'login', 'cloud'];
function used(list) { return list.filter(function (n) { return new RegExp('wx\\.' + n + '\\b').test(all); }); }
var p = used(PRIVACY), n = used(NETWORK);
if (!p.length) ok('no privacy-sensitive wx APIs (safe to declare "未处理用户任何信息")'); else fail('privacy-sensitive APIs found: wx.' + p.join(', wx.'));
if (!n.length) ok('no network / login APIs (safe to file as 单机 / offline)'); else fail('network APIs found: wx.' + n.join(', wx.'));
if (/XMLHttpRequest|fetch\(|WebSocket\(/.test(all)) fail('browser networking (XMLHttpRequest / fetch / WebSocket) found'); else ok('no browser networking calls');

// 6. wording that reviewers reject, and the notices they expect
var zh = fs.readFileSync(path.join(ROOT, 'js', 'i18n.js'), 'utf8');
['抽奖', '赌', '首充', '充值', '博彩', '开奖', '骷髅', '杀'].forEach(function (w) {
  if (zh.indexOf(w) >= 0) warn('Chinese text contains "' + w + '": reviewers may flag it');
});
if (zh.indexOf('抵制不良游戏') >= 0 && zh.indexOf('享受健康生活') >= 0) ok('健康游戏忠告 text is in the build'); else fail('健康游戏忠告 text is missing');
var data = fs.readFileSync(path.join(ROOT, 'js', 'data.js'), 'utf8'), age = (data.match(/AGE_RATING = '([^']+)'/) || [])[1];
if (age) ok('age rating mark in the build: ' + age + ' (must equal the 适龄提示 chosen in the WeChat console)'); else fail('AGE_RATING is not defined in js/data.js');
var name = (zh.match(/'SHARDFALL': '([^']+)'/) || [])[1];
if (name && !/[A-Za-z]/.test(name) && name.indexOf('软件') < 0) ok('Chinese game name in the build: ' + name + ' (must equal the name registered in the WeChat console)');
else warn('Chinese game name is missing or contains Latin letters: a name with English needs a 软著 certificate');

console.log('\n' + (fails ? 'RESULT: FAIL (' + fails + ' blocking, ' + warns + ' warnings)' : 'RESULT: PASS' + (warns ? ' with ' + warns + ' warning(s)' : '')));
process.exit(fails ? 1 : 0);
