#!/usr/bin/env node
/**
 * Writes your Mini Game AppID into minigame/project.config.json.
 * Run:  node tools/set-appid.js wx1234567890abcdef
 */
'use strict';
var fs = require('fs');
var path = require('path');
var id = process.argv[2] || '';
if (!/^wx[0-9a-f]{16}$/.test(id)) {
  console.error('Usage: node tools/set-appid.js <AppID>\nThe AppID starts with "wx" followed by 16 characters (0-9, a-f). Copy it from\nmp.weixin.qq.com: 开发 / 开发管理 → 开发设置 → 开发者ID(AppID).');
  process.exit(1);
}
var file = path.join(__dirname, '..', 'minigame', 'project.config.json');
var cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
var old = cfg.appid;
cfg.appid = id;
fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
console.log('AppID ' + old + ' -> ' + id + '\nSaved ' + file);
