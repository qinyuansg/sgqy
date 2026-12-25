#!/usr/bin/env node
'use strict';
/**
 * Serves the browser preview at http://127.0.0.1:8123 (only on this computer).
 * The preview loads its assets with fetch, which browsers do not allow for pages opened from disk.
 * Usage: node tools/serve-preview.js [port]
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const base = path.join(__dirname, '..');
const port = +process.argv[2] || 8123;
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', wav: 'audio/wav' };

http.createServer((req, res) => {
  const url = path.posix.normalize(decodeURIComponent(req.url.split('?')[0]));
  const file = /^\/(sub|art)\//.test(url) ? path.join(base, 'minigame', url) : path.join(base, 'preview', url === '/' ? 'index.html' : url);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[file.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log('SHARDFALL preview: http://127.0.0.1:' + port + '/'));
