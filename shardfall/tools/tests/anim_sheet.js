'use strict';
/**
 * Contact sheets of animation clips (no browser needed).
 *   node tools/tests/anim_sheet.js out.png [--file clips.bin] [--skin ibis.bin] [--n 8] [--views side,front,q] [--size 150x230] [--h 1.05] [--at 0.92] [--t 0.2,0.8] clip clip ...
 *   h = half the height of the picture in metres, at = height of its middle
 * Every clip gives one row per view: n evenly spaced samples (loops: phase 0..1), root travel added underneath by the moving floor.
 */
var fs = require('fs'), path = require('path');
var D = require('./anim_draw'), K = require('./anim_kit');

var a = process.argv.slice(2), out = null, o = { file: path.join(__dirname, '../../minigame/sub/core/clips.bin'), skin: '', n: 8, views: 'side,front', size: '150x230', h: 1.02, at: 0.92, t: '' }, names = [];
for (var i = 0; i < a.length; i++) { if (a[i].slice(0, 2) === '--') { o[a[i].slice(2)] = a[++i]; } else if (!out) out = a[i]; else names.push(a[i]); }
var C = K.loadClips(o.file), views = o.views.split(','), n = +o.n, w = +o.size.split('x')[0], h = +o.size.split('x')[1];
if (!names.length) names = Object.keys(C.clips);
var skin = o.skin ? D.loadSkin(o.skin) : D.dummy(C.joints, C.pos), rows = names.length * views.length, cv = new D.Canvas(w * n, h * rows, null, 2), row = 0;
var EYE = { side: [-4, 0.25, 0], right: [4, 0.25, 0], front: [0, 0.25, -4], back: [0, 0.25, 4], q: [-2.6, 1.2, -3], q2: [2.6, 1.2, -3], top: [0, 5, 0.01] };

names.forEach(function (nm) {
  var c = C.clips[nm], k0 = 0, k1 = 1;
  if (!c) { console.log('no clip ' + nm); return; }
  if (o.t) { k0 = +o.t.split(',')[0] / c.dur; k1 = +o.t.split(',')[1] / c.dur; }
  views.forEach(function (v) {
    for (var i = 0; i < n; i++) {
      var u = k0 + (k1 - k0) * (c.loop ? i / n : i / (n - 1)), p = K.sample(C, nm, u), b = K.bones(C, p), m = D.pose(skin, b), t = u * c.dur, e = EYE[v];
      var hx = p.h[0] + C.pos[0][0], hz = p.h[2] + C.pos[0][2], tx = c.vel[0] * t, tz = c.vel[1] * t;
      cv.port(i * w, row * h, w - 1, h - 1);
      cv.view([hx + e[0], e[1] + +o.at, hz + e[2]], [hx, +o.at, hz], { ortho: +o.h });
      // the floor slides back below the figure
      cv.ground(hx, hz, 1.6, 0.25, 0, tx, tz);
      cv.shadow(m.pos, skin.idx, 0);
      cv.mesh(m.pos, m.nrm, skin.idx, function (q) { return skin.col[q]; });
      cv.text(i ? t.toFixed(2) : nm + ' ' + v, i * w + 4, row * h + 4);
    }
    row++;
  });
});
cv.save(out);
console.log(out + ' ' + cv.w + 'x' + cv.h);
