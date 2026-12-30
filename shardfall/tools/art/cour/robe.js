'use strict';
/**
 * Lets the game's own cloth hang on given poses, to check the skin with it:   node robe.js <cloth.js>  < in.json  > out.json
 * in   {pos: [[x, y, z] per joint], poses: {name: [frame, ...]}, dt, hold, wind: [x, z], back}   frame = 3 x 4 rows (bind -> world) of all joints, flat;
 *      the frames are played at dt seconds each, the last one is held for `hold` seconds
 * out  {name: 8 x 12 numbers}   matrices of the robe joints skF skB skL skR skF2 skB2 skL2 skR2 at the end
 */
var Cloth = require(require('path').resolve(process.argv[2])), q = JSON.parse(require('fs').readFileSync(0, 'utf8')), out = {}, n, t = 0;
for (n in q.poses) {
  var c = new Cloth({ pos: q.pos }, [], q.back), F = q.poses[n], dt = q.dt || 1 / 60, k, m = new Float64Array(q.pos.length * 12), N = F.length + Math.round((q.hold || 1.5) / dt);
  for (k = 0; k < N; k++) { Cloth.wind(q.wind ? q.wind[0] : 0, q.wind ? q.wind[1] : 0, t += dt); m.set(F[Math.min(k, F.length - 1)]); c.update(dt, m, 0, null, 0); }
  out[n] = Array.from(m.slice(21 * 12, 29 * 12));
}
process.stdout.write(JSON.stringify(out));
