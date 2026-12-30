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
if (game.iOSHighPerformance) ok('iOS high-performance mode asked for (works once it is switched on in the WeChat console)'); else warn('game.json has no "iOSHighPerformance": WebGL is slow on iPhones without it');
if (game.deviceOrientation === 'landscape') ok('deviceOrientation is landscape'); else warn('game.json deviceOrientation is not "landscape"');
if (/^wx[0-9a-f]{16}$/.test(cfg.appid || '') && cfg.appid !== 'wx0000000000000000') ok('AppID set: ' + cfg.appid);
else warn('AppID is still the placeholder. Run: node tools/set-appid.js <your Mini Game AppID>');

// 3. package sizes: every sub-package folder is uploaded separately, the rest is the main package
var MB = 1024 * 1024, MAIN_LIMIT = 4 * MB, TOTAL_LIMIT = 28 * MB;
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
if (total <= TOTAL_LIMIT) ok('all packages together ' + mb(total) + ' (our limit 26 MB, official 30 MB)'); else fail('all packages together are ' + mb(total) + ', over 26 MB');

// 3a. WeChat leaves files of other types out of an upload without a word (list for mini games in miniprogram-ci 2.1.31)
var TYPES = ('png jpg jpeg gif svg js json cer obj dae fbx mtl stl 3ds mp3 pvr wav plist ttf fnt gz ccz m4a mp4 bmp atlas swf ani part proto bin sk mipmaps txt zip ogg silk dbbin dbmv etc ' +
  'lmat lm ls lh lani lav lsani ltc csv scene prefab lml lmani ktx dds xml aac pkm skel cur ico wasm br gltf glb astc dat tt').split(' ');
var odd = files.filter(function (f) { return TYPES.indexOf(path.extname(f.path).slice(1).toLowerCase()) < 0; });
if (odd.length) odd.forEach(function (f) { fail('WeChat does not upload files of this type: ' + path.relative(ROOT, f.path)); }); else ok('all ' + files.length + ' files are of types WeChat accepts');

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

// 3c. what the renderer needs from the art files
function picture(file) {       // width and height of a jpg or png
  var b = fs.readFileSync(file), i = 2;
  if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  while (i < b.length - 9 && b[i] === 0xff) {
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xcf && b[i + 1] !== 0xc4 && b[i + 1] !== 0xc8 && b[i + 1] !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return [0, 0];
}
var SFA = require(path.join(ROOT, 'js', 'sfa.js')), art = 0, artBad = 0, sized = {};
function artFail(msg) { artBad++; fail(msg); }
files.forEach(function (f) {
  var rel = path.relative(ROOT, f.path).replace(/\\/g, '/'), b, sf, d;
  if (!/^sub\/.*\.bin$/.test(rel)) return;
  b = fs.readFileSync(f.path);
  if (b.toString('latin1', 0, 4) !== 'SFA1') return;
  try { sf = new SFA.File(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); sf.step(0); d = sf.doc; } catch (e) { artFail(rel + ' cannot be unpacked: ' + e.message); return; }
  art++;
  var pics = (d.tex || []).concat(d.lm ? d.lm.img : [], d.sun ? d.sun.img : [], d.macro ? d.macro.img : [], d.sky && d.sky.img ? d.sky.img : []);
  pics.forEach(function (t) {
    if (!t || sized[t]) return;
    var abs = path.join(ROOT, t), q;
    if (!fs.existsSync(abs)) { artFail(rel + ' needs the picture ' + t + ', which is missing'); return; }
    q = sized[t] = picture(abs);
    if (q[0] > 4096 || q[1] > 4096) artFail(t + ' is ' + q.join(' x ') + ': many phones stop at 4096');
    // tiles that are no power of two would neither repeat nor get smaller versions
    if (!/\/(lm|sun|macro|sky|ui|key|icon)[^\/]*$/.test(t) && ((q[0] & (q[0] - 1)) || (q[1] & (q[1] - 1)))) artFail(t + ' is ' + q.join(' x ') + ': a repeating picture must be a power of two');
  });
  (d.mats || []).forEach(function (m) { ['a', 'n'].forEach(function (k) { if (m[k] >= (d.tex || []).length) artFail(rel + ': material ' + m.name + ' points to a picture that does not exist'); }); });
  if (d.kind !== 'scene') return;
  var tris = 0, lamps = (d.lights || []).length;
  (d.meshes || []).forEach(function (m) { tris += m.ni / 3; });
  if (tris > 110000) warn(rel + ' has ' + tris + ' triangles (budget 110000)');
  if (d.meshes.length > 60) warn(rel + ' needs ' + d.meshes.length + ' draw calls before culling (budget 60)');
  if (lamps > 12) warn(rel + ' has ' + lamps + ' lamps (budget 12)');
});
if (!artBad) ok(art + ' asset files unpack, pictures present and of usable size');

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
var data = fs.readFileSync(path.join(ROOT, 'js', 'data.js'), 'utf8'), age = (data.match(/AGE_RATING = '([^']*)'/) || [])[1];
if (age) ok('age rating mark in the build: ' + age + ' (must equal the 适龄提示 chosen in the WeChat console)');
else if (age === '') warn('no 适龄提示 mark in the game (the owner took it out). WeChat asks for one on the title screen: node tools/set-listing.js --age 12+ before an upload there');
else fail('AGE_RATING is not defined in js/data.js');
var ct = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'ui', 'check-texts.js')], { encoding: 'utf8' });
if (ct.status === 0) ct.stdout.trim().split('\n').forEach(function (l) { if (/^\s*note: /.test(l)) warn(l.replace(/^\s*note: /, '')); else ok(l.trim()); });
else fail('tools/ui/check-texts.js: ' + (ct.stdout || ct.stderr).trim());
var name = (zh.match(/'SHARDFALL': '([^']+)'/) || [])[1];
if (name && !/[A-Za-z]/.test(name) && name.indexOf('软件') < 0) ok('Chinese game name in the build: ' + name + ' (must equal the name registered in the WeChat console)');
else warn('Chinese game name is missing or contains Latin letters: a name with English needs a 软著 certificate');

// 7. the icon and the pictures that the guide uploads by name. They are not part of the package, so a gap is a warning, no stop
var ASSETS = path.join(__dirname, '..', 'docs', 'assets'), gaps = 0;
var PICTURES = ['icon-512.png'].concat('01-title 02-lobby 03-battle 04-crane 05-loadout 06-missions 07-cases 08-story 09-season 10-results'.split(' ')
  .map(function (n) { return 'screenshots/' + n + '.jpg'; }));
// nine pictures of the robot edition had names that are still in use: they are known by the start of their MD5
var ROBOTS = '476b26bc 837bcf5d 92ecf5ad 8fcd39df b884b17b 975a68a8 90bd1e37 b1fa2ab2 c520fa2e'.split(' ');
function gap(msg) { gaps++; warn(msg); }
PICTURES.forEach(function (n) {
  var f = path.join(ASSETS, n);
  if (!fs.existsSync(f)) gap('docs/assets/' + n + ' is missing: the guide uploads it to the WeChat console');
  else if (ROBOTS.indexOf(require('crypto').createHash('md5').update(fs.readFileSync(f)).digest('hex').slice(0, 8)) >= 0) gap('docs/assets/' + n + ' still shows the old robot edition: replace it');
});
(fs.existsSync(path.join(ASSETS, 'screenshots')) ? fs.readdirSync(path.join(ASSETS, 'screenshots')) : []).forEach(function (n) {
  if (PICTURES.indexOf('screenshots/' + n) < 0) gap('docs/assets/screenshots/' + n + ' is not one of the ten pictures of this edition: delete it');
});
if (!gaps) ok('icon and ten pictures for the WeChat console are in docs/assets');

console.log('\n' + (fails ? 'RESULT: FAIL (' + fails + ' blocking, ' + warns + ' warnings)' : 'RESULT: PASS' + (warns ? ' with ' + warns + ' warning(s)' : '')));
process.exitCode = fails ? 1 : 0;            // no exit(): behind a pipe it can swallow the last lines
