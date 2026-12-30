'use strict';
/** The lamp of a vigil and the hollow of sand: built from numbers, given back afterwards. */
var Stands = require('../../minigame/js/stands');

module.exports = function (T) {
  function renderer(tier) {
    var r = { tier: tier, live: 0, tris: 0 };
    r.createMesh = function (d) { r.live++; r.tris += d.indices.length / 3; var f = new Float32Array(d.vertices.slice(0)), i, bad = 0, n = d.vertices.byteLength / 28; for (i = 0; i < n; i++) { var l = Math.sqrt(f[i * 7 + 3] * f[i * 7 + 3] + f[i * 7 + 4] * f[i * 7 + 4] + f[i * 7 + 5] * f[i * 7 + 5]); if (!(Math.abs(l - 1) < 0.01) || !isFinite(f[i * 7] + f[i * 7 + 1] + f[i * 7 + 2])) bad++; }
      for (i = 0; i < d.indices.length; i++) if (d.indices[i] >= n) bad++; r.bad = (r.bad || 0) + bad; return { vbo: 1, bounds: d.bounds }; };
    r.deleteMesh = function (m) { if (m.vbo) { m.vbo = null; r.live--; } };
    r.material = function (d) { return d; };
    return r;
  }
  T.test('the lamp stands on uneven ground with a candle for every step of the vigil, and is given back', function () {
    [0, 1].forEach(function (tier) {
      var r = renderer(tier), l = { x: 3, y: 1, z: -4, r: 3.2 }, s = Stands.lamp(r, l, function (x) { return x > 4 ? 1.3 : (x < 0 ? -20 : 1); }), i;
      T.ok(!r.bad, r.bad + ' broken corners'); T.ok(s.at.length === Stands.CANDLES[tier] * 3, 'candles'); T.less(r.tris, 5500, 'triangles');
      for (i = 0; i < s.at.length; i += 3) T.ok(s.at[i + 1] > 0.05 && s.at[i + 1] < 0.6, 'a candle hangs at ' + s.at[i + 1]);
      Stands.drop(r, s); T.ok(r.live === 0, r.live + ' meshes left');
      Stands.drop(renderer(1), s);
    });
  });
  T.test('the hollow is low enough to walk over and dark in the middle', function () {
    var r = renderer(1), s = Stands.hollow(r), b = s.sand.bounds;
    T.ok(!r.bad, r.bad + ' broken corners'); T.less(b[4], 0.08, 'height'); T.less(r.tris, 3200, 'triangles'); T.ok(b[1] < 0 && b[3] > 1, 'the rim ends in the ground');
  });
};
