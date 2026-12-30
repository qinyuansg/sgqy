'use strict';
/**
 * Whole bot matches of the real simulation with the real bodies: vaults, slides, throws, doubles, falls and comebacks in their natural
 * order, on the floors, stairs and water of every court. Every frame is updated and drawn as match.js does it, into a renderer that only
 * takes notes. Needs harness.js of the simulation tests; every match runs in a process of its own because the harness replaces modules.
 *
 *   ARMS=<folder with weapon .bin> BODIES=<folder with ibis.bin, hart.bin> node tools/tests/anim_test_match.js court duel 200 1
 *                                                                          (map, mode, seconds of play, seed) prints what was measured
 */
var fs = require('fs'), path = require('path');
var HARNESS = path.join(__dirname, 'harness.js');

/** Run one match for so many seconds (or to its end) and measure. */
function run(map, mode, seconds, seed) {
  var q = seed * 7919 + 17;
  Math.random = function () { q = (q * 16807) % 2147483647; return q / 2147483647; };
  var G = require(HARNESS).load(), js = function (n) { return require.resolve(path.join(G.dir, n + '.js')); };
  /* the harness has put a silent view in the place of ours: ours goes back, with models from files */
  var S = require('./anim_stage'), K = require('./anim_kit'), A = require(js('assets')), bodies = {};
  var C = S.assets({ models: S.files('models', process.env.ARMS) });
  S.files('skin', process.env.BODIES).forEach(function (f) { var id = (/[\/\\](ibis|hart)\.bin$/.exec(f) || [])[1]; if (id) bodies[id] = K.open(f).doc; });
  var plain = A.skin, made = {};
  A.skin = function (id) {
    var d = bodies[id];
    if (!d) return plain(id);
    return made[id] || (made[id] = { id: id, skel: d.skel, sock: d.sock || {}, scarf: d.scarf, joints: d.skel.names.length, hip: d.skel.pos[0] });
  };
  A.weapon = function (id) { var md = A.model(A.MODEL[id]); return { count: 0, bounds: md ? md.bounds : [-0.05, -0.1, -0.6, 0.05, 0.1, 0.2], model: md, tint: null, metalTint: null, em: null, gloss: 0 }; };
  ['actor_view', 'actor', 'ballistics', 'bot', 'match'].forEach(function (n) { delete require.cache[js(n)]; });
  var AV = require(js('actor_view')), Anim = require(js('anim'));
  G.Actor = require(js('actor')); G.Bot = require(js('bot')); G.Match = require(js('match'));

  var out = { map: map, mode: mode, t: 0, frames: 0, bad: [], played: {}, thrown: 0, falls: 0, ended: 0, back: 0, doubles: 0, plain: 0, states: {}, ms: 0, kits: 0, actors: 0 };
  var play = Anim.prototype.play, letGo = G.Match.prototype.letGo, defeat = AV.prototype.defeat, end = AV.Fall.prototype.end;
  Anim.prototype.play = function (n, o) { out.played[n] = (out.played[n] || 0) + 1; return play.call(this, n, o); };
  G.Match.prototype.letGo = function () { out.thrown++; return letGo.apply(this, arguments); };
  AV.prototype.defeat = function () { out.falls++; return defeat.apply(this, arguments); };
  AV.Fall.prototype.end = function (v) { out.ended++; return end.call(this, v); };

  var m = G.match({ mode: mode, map: map, skill: 0.7, player: 0.7 }), w = m.world, r = S.recorder(), vp = r._vp = new Float32Array(16), kits = [], seen = {}, p = [0, 0, 0], h = [0, 0, 0], e = [0, 0, 0], i, k, a, v, st, dt, cpu, last = null;
  m.actors.forEach(function (a, i) { a.courier = i % 2 ? 'hart' : 'ibis'; });
  m.introT = 0;
  function bad(s) { if (out.bad.length < 12) out.bad.push(m.time.toFixed(2) + ' s: ' + s); }
  function finite(x, what) { for (var j = 0; j < x.length; j++) if (!isFinite(x[j])) { bad(what + ' ' + x[j]); return false; } return true; }
  function note(s, key, x) { var o = out.states[s] || (out.states[s] = { n: 0 }); if (!(o[key] >= x)) o[key] = x; }
  function kit(k) { if (k && kits.indexOf(k) < 0) kits.push(k); }
  while (!m.done && out.t < seconds) {
    dt = Math.random() < 0.004 ? 0.1 : 1 / (30 + Math.random() * 30);
    m.update(dt); out.t += dt; out.frames++;
    a = m.player; st = Math.cos(a.pitch);
    vp[3] = -Math.sin(a.yaw) * st; vp[7] = Math.sin(a.pitch); vp[11] = -Math.cos(a.yaw) * st; vp[15] = -(vp[3] * a.x + vp[7] * a.eyeY() + vp[11] * a.z);
    r.log.length = 0;
    cpu = process.cpuUsage();
    for (i = 0; i < m.actors.length; i++) if (m.actors[i].alive) m.actors[i].view.draw(r, m.time, m.actors[i] === m.player ? { shadowOnly: true } : (m.phase === 'victory' ? { emote: 1 } : null));
    cpu = process.cpuUsage(cpu); out.ms += (cpu.user + cpu.system) / 1000;
    out.plain += r.log.filter(function (l) { return l.k === 'plain'; }).length;
    for (i = 0; i < m.actors.length; i++) {
      a = m.actors[i]; v = a.view; k = v.kit; kit(k);
      if (!k) { bad('no body for ' + a.courier); continue; }
      if (k.owner !== v) bad('body in other hands');
      finite(k.anim.bones, 'bones'); finite(k.cloth.tails[0].strip.pos, 'scarf'); finite(k.cloth.tails[1].strip.pos, 'scarf');
      if (v.ghost) { kit(v.ghost.kit); finite(v.ghost.kit.anim.bones, 'double'); if (seen[a.id] !== v.ghost.id) { seen[a.id] = v.ghost.id; out.doubles++; } }
      if (!a.alive) { if (k.fall.on) { v.socket('hips', p); if (p[1] < w.support(p[0], p[2], 0.05, p[1] + 1) - 0.15) bad('fallen body ' + (p[1]).toFixed(2) + ' under the floor'); } continue; }
      finite(k.anim.weapon, 'weapon');
      if (m.phase !== 'live' || v.skip || a.lastSeen === undefined && a.spawnT < 0.2) { a.lastSeen = 1; continue; }
      // where the simulation has him: hips over the feet, head at eye height
      st = a.mantle ? 'vault' : (a.sliding ? 'slide' : (!a.onGround ? 'air' : (a.stun > 0 ? 'stunned' : (a.meleeT > 0 ? 'blow' : (a.crouching ? 'crouch' : (a.wade ? 'wade' : 'floor'))))));
      v.socket('hips', h); v.socket('eyes', e);
      note(st, 'hips', Math.sqrt((h[0] - a.x) * (h[0] - a.x) + (h[2] - a.z) * (h[2] - a.z)));
      note(st, 'eyes', Math.sqrt((e[0] - a.x) * (e[0] - a.x) + (e[2] - a.z) * (e[2] - a.z)));
      note(st, 'high', e[1] - a.eyeY()); note(st, 'low', a.eyeY() - e[1]);
      out.states[st].n++;
      if (a.onGround && !a.mantle && !a.sliding) for (var f = 0; f < 2; f++) {
        v.socket(f ? 'footR' : 'footL', p);
        note(st, 'sunk', w.support(p[0], p[2], 0.02, p[1] + 0.25) - p[1]);
      }
    }
    if (last && last !== 'live' && m.phase === 'live') out.back++;
    last = m.phase;
  }
  out.kits = kits.length; out.actors = m.actors.length; out.score = m.score; out.ms /= out.frames * m.actors.length;
  if (m.dispose) m.dispose();
  return out;
}

if (require.main === module) {
  console.log(JSON.stringify(run(process.argv[2] || 'court', process.argv[3] || 'duel', +process.argv[4] || 120, +process.argv[5] || 1)));
} else module.exports = function (T) {
  if (!fs.existsSync(HARNESS)) { T.test('whole matches with real bodies', function () { T.info('skipped, no harness.js here'); }); return; }
  [['court', 'duel', 90, 1], ['foundry', 'trios', 60, 2], ['hollow', 'doubles', 75, 3]].forEach(function (c) {
    T.test('a match with real bodies: ' + c.slice(0, 2).join(', '), function () {
      var o = require('child_process').spawnSync(process.execPath, [__filename].concat(c.map(String)), { encoding: 'utf8', maxBuffer: 1 << 24 }), s, k;
      if (o.status) { T.ok(false, (o.stderr || '').slice(0, 1500)); return; }
      o = JSON.parse(o.stdout.trim().split('\n').pop());
      o.bad.forEach(function (b) { T.ok(false, b); });
      T.near(o.plain, 0, 0, 'stand-ins drawn');
      T.less(o.kits, o.actors * 2, 'bodies in use');
      T.ok(o.falls - o.ended <= o.actors, 'every fall comes to an end');
      T.info(o.t.toFixed(0) + ' s, ' + o.frames + ' frames, ' + o.falls + ' falls, ' + o.thrown + ' throws, ' + o.doubles + ' doubles, ' + o.kits + ' bodies for ' + o.actors + '; drawing ' + o.ms.toFixed(3) + ' ms each');
      for (k in o.states) { s = o.states[k]; T.info(k + ' ' + s.n + ': hips ' + s.hips.toFixed(2) + ' eyes ' + s.eyes.toFixed(2) + ' high ' + s.high.toFixed(2) + ' low ' + s.low.toFixed(2) + (s.sunk === undefined ? '' : ' sunk ' + s.sunk.toFixed(2))); }
    });
  });
};
