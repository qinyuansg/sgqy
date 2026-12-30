'use strict';
/**
 * Plays whole Crossings without a screen: a bot of a given strength stands in for the player and picks cards and roads by
 * itself. Prints how far it gets, for balancing.
 *
 *   node tools/tests/crossing_sim.js [runs 40] [skill 0.5] [wind 0]
 *
 * As a module: sim(G, C, { seed, skill, wind, pick }) -> { stage, won, time, stages: [{ kind, time, hp, won }], err }
 */
var H = require('./harness');

/** What a player does about the task of a stage and a bot would not think of. */
function errand(m) {
  var b = m.player.bot, l = m.trek.lamp, a = m.player, c = m.crane;
  if (m.phase !== 'live' || !a.alive) return;
  if (l && Math.sqrt((a.x - l.x) * (a.x - l.x) + (a.z - l.z) * (a.z - l.z)) > l.r * 0.6) {
    b.holdT = b.standT = 0;
    if (b.plan === 'hide') b.plan = 'hunt';
    if (b.pi >= b.path.length || b.repathT <= 0.2) { b._go(m.nav.nearest(l.x, l.y, l.z), true); b.repathT = b.moveT = 1; }
  } else if (l) b.repathT = Math.max(b.repathT, 0.3);
  if (c && m.trek.kind === 'flock') { b.craneWant = true; b.craneT = 0; }
}

function sim(G, C, o) {
  var run = C.begin({ seed: o.seed, wind: o.wind || 0, day: 0 }), out = { stages: [], err: null, run: run, matches: 0 }, m, t, dt = o.dt || 1 / 30, r, last, i, guard = 0, soldiers = 0;
  function rnd() { r = Math.imul(r ^ (r >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((r ^ (r >>> 13)) >>> 0) / 4294967296; }
  r = o.seed | 1;
  try {
    while (run.step !== 'end' && out.matches++ < 4) {
      m = new G.Match(G.game, { mode: 'crossing', ranked: false, map: C.mapOf(run), mut: '', run: run, roster: G.Match.makeRoster(G.profile(o.profile || {}), 'crossing', false, { run: run }),
        settings: { sens: 0.5, autoFire: true, aimAssist: true, haptics: false }, firstMatch: false });
      new G.Bot(m.player, m, o.skill === undefined ? 0.5 : o.skill);
      m._playerInput = function () {};
      m.introT = 99;
      while (m.nav.survey && !m.nav.survey(500));
      t = 0; last = '';
      while (!m.done && t < 900) {
        if (m.phase === 'camp') {
          i = 0;
          if (run.step === 'fold') { i = Math.floor(rnd() * run.cards.length); if (run.cards[i].none) i = 0; m.trek.take(i); }
          else if (run.step === 'road') m.trek.choose(Math.floor(rnd() * run.roads.length));
          if (++guard > 200) throw new Error('camp does not end');
          continue;
        }
        if (m.phase === 'victory') m.phaseT = 0;
        errand(m, C);
        m.update(dt); t += dt;
        for (i = 0; i < m.actors.length; i++) {
          var a = m.actors[i];
          if (!(a.x === a.x && a.y === a.y && a.hp === a.hp && a.vx === a.vx && a.yaw === a.yaw)) throw new Error('NaN in ' + a.name + ' at stage ' + run.stage + ' ' + run.at.kind);
          if (a.alive && a.folded) soldiers = Math.max(soldiers, i);
        }
        if (o.step) o.step(m, t);
        if (m.phase === 'roundEnd' && last === 'live') out.stages.push({ n: run.stage, kind: run.at.kind + (run.at.kind === 'warden' ? ' ' + run.at.who + '@' + run.stage : ''), omen: run.at.omen, time: m.trek.clock, hp: Math.round(m.player.hp), max: m.player.maxHp, won: m.trek.won, left: run.refolds });
        last = m.phase;
      }
      if (t >= 900) throw new Error('stage ' + run.stage + ' (' + run.at.kind + ') never ends');
      m.dispose();
    }
  } catch (e) { out.err = e; }
  out.stage = run.stage; out.won = run.won; out.time = run.time; out.score = run.score; out.most = soldiers;
  return out;
}
module.exports = sim; sim.sim = sim;

if (require.main === module) {
  var n = +process.argv[2] || 40, skill = process.argv[3] === undefined ? 0.5 : +process.argv[3], wind = +process.argv[4] || 0, G = H.load(), C = require(G.dir + '/crossing'), i, res, all = [], by = {}, reach = [];
  for (i = 0; i < n; i++) {
    res = sim(G, C, { seed: (+process.argv[5] || 1000) + i * 77, skill: skill, wind: wind });
    if (res.err) console.log('ERR', res.err.stack.split('\n').slice(0, 5).join('\n'));
    all.push(res); reach[res.stage] = (reach[res.stage] || 0) + 1;
    res.stages.forEach(function (s) { var b = by[s.kind] = by[s.kind] || { n: 0, t: 0, lost: 0 }; b.n++; b.t += s.time; if (!s.won) b.lost++; });
  }
  console.log('won ' + all.filter(function (x) { return x.won; }).length + '/' + n + '  time of won runs ' + Math.round(all.filter(function (x) { return x.won; }).reduce(function (s, x) { return s + x.time; }, 0) / Math.max(1, all.filter(function (x) { return x.won; }).length)) + ' s');
  console.log('ended at stage ' + reach.map(function (c, k) { return c ? k + ':' + c : ''; }).filter(Boolean).join(' '));
  for (i in by) console.log(i + '  n ' + by[i].n + '  mean ' + (by[i].t / by[i].n).toFixed(1) + ' s  lost ' + by[i].lost);
}
