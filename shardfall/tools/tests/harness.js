'use strict';
/**
 * Headless harness: runs the real simulation modules in Node. Everything that needs a screen, a speaker or
 * the wx API is replaced by a recording stub, so whole matches run many times faster than real time.
 *
 *   var H = require('./harness'), G = H.load();          // G.Match, G.Bot, G.D, G.audio.calls ...
 *   var m = G.match({ mode: 'duel', map: 'court', skill: 0.5, player: 0.5 });
 *   G.play(m);                                            // runs to the end, returns statistics
 */
var path = require('path'), Module = require('module');

var NOOP = function () {};

function methods(names, count) {
  var o = {};
  names.split(' ').forEach(function (n) {
    o[n] = count ? function () { count[n] = (count[n] || 0) + 1; } : NOOP;
  });
  return o;
}

function put(file, exp) {
  var m = new Module(file, null);
  m.filename = file; m.loaded = true; m.exports = exp;
  require.cache[file] = m;
}

exports.load = function (dir) {
  dir = path.resolve(dir || path.join(__dirname, '..', '..', 'minigame', 'js'));
  var f = function (n) { return path.join(dir, n + '.js'); };
  Object.keys(require.cache).forEach(function (k) { if (k.indexOf(dir + path.sep) === 0) delete require.cache[k]; });

  /* ---- stubs ---- */
  put(f('platform'), {
    W: 812, H: 375, dpr: 2, scale: 1, safe: { l: 0, r: 0, t: 0, b: 0 }, events: [], keys: {}, keyPresses: [], hasKeyboard: false,
    mouse: { dx: 0, dy: 0, left: false, right: false, locked: false }, vibrate: NOOP, exitPointerLock: NOOP, requestPointerLock: NOOP
  });
  var audio = { calls: {}, last: {}, loops: {}, intensity: 0 };
  function heard(name, vol) { audio.calls[name] = (audio.calls[name] || 0) + 1; audio.last[name] = vol; }
  audio.play = function (n, v) { heard(n, v); };
  audio.play3d = function (n, x, y, z, v) { if (!(x === x && y === y && z === z)) throw new Error('NaN position for sound ' + n); heard(n, v); };
  audio.fly = function (n, x, y, z, vx, vy, vz, v) { audio.play3d(n, x, y, z, v); };
  audio.setWind = function (v) { audio.wind = v; };
  audio.loop = function (id, n, x, y, z, v) { audio.loops[id] = { name: n, x: x, y: y, z: z, vol: v }; heard(n, v); };
  audio.loopStop = function (id) { delete audio.loops[id]; };
  audio.setIntensity = function (v) { audio.intensity = v; };
  audio.mood = function (m) { for (var k in m) if (!(m[k] >= 0 && m[k] <= 1)) throw new Error('mood ' + k + ' = ' + m[k]); audio.intensity = m.heat; };
  audio.stings = {}; audio.sting = function (n) { audio.stings[n] = (audio.stings[n] || 0) + 1; };
  audio.storm = function (k) { audio.storming = k; };
  audio.prepare = NOOP;
  ['music', 'duck', 'setListener', 'space', 'setOcclusion', 'suspend', 'resume', 'setVolumes'].forEach(function (n) { audio[n] = NOOP; });
  put(f('audio'), audio);
  var assets = { r: null, props: {}, fpArm: null, weapon: function () { return { count: 0, bounds: [0, 0, 0, 0, 0, 0] }; }, striker: function () { return {}; }, model: function () { return null; } };
  put(f('assets'), assets);
  put(f('i18n'), function (s) { return s; });
  function View() { this.shake = 0; this.fovKick = 0; this.kick = 0; this.hitK = 0; this.vmProj = new Float32Array(16); }
  View.prototype = methods('strike reset fire swing update applyCamera drawViewmodel drawOverlay land');
  put(f('view'), View);
  var hudCalls = {};
  function HUD() {
    this.inp = { mx: 0, my: 0, lookX: 0, lookY: 0, fire: false, ads: false, jump: false, crouch: false, reload: false, slot: -1, util: false, pause: false, skip: false };
    this.hurtA = 0;
  }
  HUD.prototype = methods('readInput update draw hitMarker damageNumber hurt killBanner medal flash announce onRoundStart onGo onRoundEnd onDeath onVictory releaseAll', hudCalls);
  put(f('hud'), HUD);
  function AV(a) { this.a = a; }
  AV.prototype = methods('update draw defeat');
  AV.prototype.socket = function (n, o) { o[0] = this.a.x; o[1] = this.a.y + 1.4; o[2] = this.a.z; return o; };
  AV.RIM = {}; put(f('actor_view'), AV);
  // a court without pictures; counts how often its cloth is pushed
  var pokes = { poke: 0, blast: 0 };
  put(f('scene'), { create: function (r, id, world) {
    var s = methods('poke blast', pokes);
    s.id = id; s.world = world; s.env = { wind: [2.4, 1.2] }; s.dyn = {}; s.lights = []; s.glows = []; s.water = []; s.emit = []; s.props = null;
    s.release = s.free = NOOP; s.probe = function (o) { return o; }; s.sunVis = function () { return 1; };
    return s;
  }, freeAll: NOOP, prepare: NOOP, ready: function () { return true; } });
  var fxCalls = {};
  var fx = methods('clear spawn light pushLights impact hitSparks explosion pulse dust motes confetti beam addDebris update drawSolids build draw drawVm sprite column spriteVm ' +
    'surfaceHit bodyHit muzzle blast footstep splash stick jet attach drawProjectiles gold heal echo fold unfold celebrate setTier setCalm', fxCalls);
  fx.halos = [];

  /* ---- the real thing ---- */
  var G = { dir: dir, audio: audio, assets: assets, fx: fx, fxCalls: fxCalls, hudCalls: hudCalls, pokes: pokes };
  G.M = require(f('math')); G.D = require(f('data')); G.World = require(f('world')); G.Nav = require(f('nav'));
  G.Actor = require(f('actor')); G.Bot = require(f('bot')); G.Match = require(f('match'));
  ['ballistics', 'props', 'maps', 'arms'].forEach(function (n) { try { G[n] = require(f(n)); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; } });
  G.game = {
    r: { screenFx: { tint: [0, 0, 0, 0] }, createMesh: function (d) { return { count: d.indices.length }; }, deleteMesh: NOOP, setScene: NOOP },
    ui: {}, fx: fx, scene: null
  };
  G.profile = function (o) {
    var d = { name: 'Tester', matches: 20, rating: 600, streak: 0, palette: 'glacier', courier: 'ibis', finishes: { stock: 1 }, equipFinish: {},
      loadout: { primary: 'pulsar', secondary: 'sidekick', melee: 'shiv', utility: 'frag' } };
    for (var k in o) d[k] = o[k];
    return d;
  };

  /** cfg: { mode, map, mut, skill, player: skill of the bot that plays for the local player, loadout, random: random loadouts } */
  G.match = function (cfg) {
    var D = G.D, prof = G.profile(cfg.profile || {});
    if (cfg.random !== false) ['primary', 'secondary', 'melee', 'utility'].forEach(function (s) {
      var pool = D.WEAPON_IDS.filter(function (id) { return D.WEAPONS[id].slot === s; });
      prof.loadout[s] = pool[Math.floor(Math.random() * pool.length)];
    });
    if (cfg.loadout) for (var k in cfg.loadout) prof.loadout[k] = cfg.loadout[k];
    var roster = G.Match.makeRoster(prof, cfg.mode || 'duel', true, { mut: cfg.mut || '' });
    roster.a.concat(roster.b).forEach(function (o) { if (!o.isPlayer && cfg.skill !== undefined) o.skill = cfg.skill; });
    if (cfg.mates !== undefined) roster.a.forEach(function (o) { if (!o.isPlayer) o.skill = cfg.mates; });
    if (cfg.enemy) for (k in cfg.enemy) roster.b.forEach(function (o) { o.loadout[k] = cfg.enemy[k]; });
    var m = new G.Match(G.game, { mode: cfg.mode || 'duel', ranked: true, map: cfg.map || 'court', mut: cfg.mut || '', roster: roster,
      settings: { sens: 0.5, autoFire: true, aimAssist: true, haptics: false }, firstMatch: false });
    if (cfg.player !== undefined) {
      new G.Bot(m.player, m, cfg.player);
      m._playerInput = NOOP;
    }
    m.introT = 999;
    while (m.nav.survey && !m.nav.survey(500));
    return m;
  };

  /** Run a match to its end. Returns round times, stuck time, NaN count, eliminations by weapon ... */
  G.play = function (m, o) {
    o = o || {};
    var dt = o.dt || 1 / 30, t = 0, st = { rounds: [], wins: { a: 0, b: 0 }, draws: 0, nan: 0, still: 0, minY: 99, kills: {}, util: {}, err: null, live: 0 }, last = '', i, a;
    var pos = m.actors.map(function (x) { return [x.x, x.z, 0]; });
    try {
      while (!m.done && t < (o.max || 1500)) {
        m.update(dt); t += dt;
        if (o.step) o.step(m, t);
        if (m.phase === 'victory') m.phaseT = 0;
        if (m.phase === 'roundEnd' && last === 'live') {
          st.rounds.push(90 - m.roundTime);
          if (m.roundWinner) st.wins[m.roundWinner]++; else st.draws++;
        }
        if (m.phase === 'live') st.live += dt;
        last = m.phase;
        for (i = 0; i < m.actors.length; i++) {
          a = m.actors[i];
          if (!(a.x === a.x && a.y === a.y && a.z === a.z && a.vx === a.vx && a.vy === a.vy && a.yaw === a.yaw && a.pitch === a.pitch && a.hp === a.hp)) st.nan++;
          if (!a.alive) { pos[i][2] = 0; continue; }
          if (a.y < st.minY) st.minY = a.y;
          var q = pos[i], d = Math.abs(a.x - q[0]) + Math.abs(a.z - q[1]);
          if (m.phase !== 'live' || d > 1.2) { q[0] = a.x; q[1] = a.z; q[2] = 0; } else { q[2] += dt; if (q[2] > st.still) st.still = q[2]; }
        }
      }
    } catch (e) { st.err = e.stack || String(e); }
    m.actors.forEach(function (x) {
      for (var k in x.stats.byWeapon) st.kills[k] = (st.kills[k] || 0) + x.stats.byWeapon[k];
      st.util[x.util.id] = (st.util[x.util.id] || 0) + x.stats.utility;
    });
    st.t = t; st.score = m.score; st.winner = m.matchWinner;
    if (m.dispose) m.dispose();
    return st;
  };
  return G;
};
