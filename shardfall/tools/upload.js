#!/usr/bin/env node
/**
 * Optional command-line upload with Tencent's miniprogram-ci (the WeChat DevTools "上传" button does the same job).
 *
 * One-time setup:
 *   1. npm install --no-save miniprogram-ci          (inside the shardfall folder)
 *   2. mp.weixin.qq.com → 开发管理 → 开发设置 → 小程序代码上传: download the upload key (代码上传密钥)
 *      and either add this computer's public IP to the IP 白名单 or switch the whitelist off.
 *   3. Keep the key file OUTSIDE the repository.
 *
 * Upload a development version:
 *   node tools/upload.js --key /absolute/path/private.wx1234.key --ver 1.0.0 --desc "首次提审"
 * Only produce a preview QR code (no version is uploaded):
 *   node tools/upload.js --key /absolute/path/private.wx1234.key --preview
 */
'use strict';
var fs = require('fs');
var path = require('path');

function arg(name, def) {
  var i = process.argv.indexOf('--' + name);
  if (i < 0) return def;
  var v = process.argv[i + 1];
  return v === undefined || v.indexOf('--') === 0 ? true : v;
}

var projectPath = path.join(__dirname, '..', 'minigame');
var cfg = JSON.parse(fs.readFileSync(path.join(projectPath, 'project.config.json'), 'utf8'));
var appid = arg('appid', cfg.appid), key = arg('key', ''), version = arg('ver', '1.0.0');
var desc = arg('desc', 'SHARDFALL ' + version), robot = parseInt(arg('robot', '1'), 10) || 1, preview = !!arg('preview', false);

if (!/^wx[0-9a-f]{16}$/.test(appid) || appid === 'wx0000000000000000') { console.error('Set the real AppID first: node tools/set-appid.js <AppID>'); process.exit(1); }
if (!key || key === true || !fs.existsSync(key)) { console.error('Pass the upload key file: --key /absolute/path/private.' + appid + '.key'); process.exit(1); }

var ci;
try { ci = require('miniprogram-ci'); } catch (e) { console.error('miniprogram-ci is not installed. Run: npm install --no-save miniprogram-ci'); process.exit(1); }

var project = new ci.Project({ appid: appid, type: 'miniGame', projectPath: projectPath, privateKeyPath: path.resolve(key), ignores: ['node_modules/**/*'] });
var setting = { es6: true, minify: true };
var job = preview
  ? ci.preview({ project: project, desc: desc, setting: setting, robot: robot, qrcodeFormat: 'image', qrcodeOutputDest: path.join(__dirname, '..', 'preview-qrcode.jpg') })
  : ci.upload({ project: project, version: version, desc: desc, setting: setting, robot: robot });

job.then(function (res) {
  console.log(preview ? 'Preview QR code saved to shardfall/preview-qrcode.jpg. Scan it with the admin WeChat account.' : 'Uploaded version ' + version + '. Find it in mp.weixin.qq.com → 版本管理 → 开发版本 (submitted by "ci机器人' + robot + '").');
  if (res && res.subPackageInfo) console.log(JSON.stringify(res.subPackageInfo));
}, function (err) {
  console.error('Upload failed: ' + (err && err.message ? err.message : err));
  console.error('Common causes: IP not in the 白名单, wrong key file, AppID is not a Mini Game, or no network access to servicewechat.com.');
  process.exit(1);
});
