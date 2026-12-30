'use strict';
/**
 * What the ears tell, for the eyes: whenever a rival outside the picture makes a sound that carries as far as the player, a stroke
 * on the ring around the sights shows roughly where it came from. It is the sound a player with headphones hears anyway, and it
 * obeys the same distances by which the rivals hear the player (Actor.noise, see bot.js). It gives a direction, a little blurred, and
 * nothing else: no distance, no place, nothing through walls that could not be heard through them.
 *
 * At the start of a round it points to the side the rivals start from, which whoever knows the court knows. When for a while nobody
 * has seen anybody, the cloth of the nearest rival is heard once in a while; the rivals have such a hunch too (Bot._nextPost).
 *
 * Each entry of `list` is read by HUD._ears(): { yaw, t: seconds left, len, kind: 'step' | 'shot' | 'start' | 'lost', k: 0..1 how near }
 */
var M = require('./math');
var Audio = require('./audio');

var LOST = 9, AGAIN = 4.5;                   // seconds without contact until the first hint, and between the following ones
var MOST = 3;                                // strokes at the same time
var LEN = { step: 1.1, shot: 1.5, start: 3.4, lost: 2.2 };

function Ears(match) { this.m = match; this.list = []; this.quiet = 0; this.next = LOST; }

Ears.prototype.off = function () { var s = this.m.settings; return s.ears === false || s.classic === true; };

Ears.prototype.round = function () { this.list.length = 0; this.quiet = 0; this.next = LOST; };

/** Could the player see him right now? Whoever stands in the picture needs no sign. */
Ears.prototype.inPicture = function (o) {
  var m = this.m, p = m.player, dx = o.x - p.x, dz = o.z - p.z, d = Math.sqrt(dx * dx + dz * dz), half;
  if (d > (m.sight || 1e9)) return false;
  if (d > 0.8) {
    half = Math.atan(Math.tan((m.cam.fovY || 1.047) / 2) * (m.cam.aspect || m.ui.W / m.ui.H || 1.78));
    if (Math.abs(M.angleDiff(p.yaw, M.yawTo(dx, dz))) > half) return false;
  }
  return m.world.clear(p.x, p.eyeY(), p.z, o.x, o.y + o.h * 0.9, o.z) || m.world.clear(p.x, p.eyeY(), p.z, o.x, o.y + o.h * 0.6, o.z);
};

/** A rival has made a sound that carries `reach` metres. */
Ears.prototype.hear = function (o, kind, reach) {
  var m = this.m, p = m.player, dx, dz, d;
  if (m.phase !== 'live' || !p || !p.alive || !o.alive || o.team === p.team || this.off()) return;
  dx = o.x - p.x; dz = o.z - p.z; d = Math.sqrt(dx * dx + dz * dz);
  if (d > reach || d < 0.8 || this.inPicture(o)) return;
  this._add(kind, M.yawTo(dx, dz), 0.1 + 0.009 * d, 1 - d / reach, o);
};

Ears.prototype._add = function (kind, yaw, blur, k, from) {
  var L = this.list, i, e;
  yaw = M.wrapAngle(yaw + M.rand(-1, 1) * Math.min(0.27, blur));
  for (i = 0; i < L.length; i++) {
    e = L[i];
    if (e.from !== from) continue;
    if (e.kind === 'shot' && kind === 'step' && e.t > 0.4) return;                 // the louder one is still on the ring
    if (kind === 'step' && e.kind === 'step' && e.t > 0.55) return;                // one stroke for several steps, or it trembles
    L.splice(i, 1); break;
  }
  if (L.length >= MOST) L.shift();
  L.push({ kind: kind, yaw: yaw, t: LEN[kind], len: LEN[kind], k: M.clamp01(k), from: from, asked: false });
};

/** The round begins: where the others start is no secret. */
Ears.prototype.go = function () {
  var m = this.m, p = m.player, l = m.teams.b, x = 0, z = 0, n = 0, i;
  if (this.off() || !p.alive || m.trek || m.yard) return;
  for (i = 0; i < l.length; i++) if (l[i].alive) { x += l[i].x; z += l[i].z; n++; }
  if (n) this._add('start', M.yawTo(x / n - p.x, z / n - p.z), 0, 1, null);
};

Ears.prototype.update = function (dt) {
  var m = this.m, p = m.player, L = this.list, i, o, best = null, bd = 1e9, d;
  for (i = L.length - 1; i >= 0; i--) if ((L[i].t -= dt) <= 0) L.splice(i, 1);
  if (m.phase !== 'live' || !p.alive || m.trek || m.yard || this.off()) return;
  this.quiet += dt;
  if (this.quiet < this.next) return;
  for (i = 0; i < m.teams.b.length; i++) {
    o = m.teams.b[i];
    if (!o.alive) continue;
    d = M.len(o.x - p.x, 0, o.z - p.z);
    if (d < bd) { bd = d; best = o; }
  }
  this.next = this.quiet + AGAIN;
  if (!best) return;
  Audio.play3d('hit_cloth', best.x, best.y + 1, best.z, 1, 0.82);
  this._add('lost', M.yawTo(best.x - p.x, best.z - p.z), 0.27, 0.5, best);
};

/** Somebody has been seen or somebody has been hit: nobody is lost. */
Ears.prototype.contact = function () { this.quiet = 0; this.next = LOST; };

module.exports = Ears;
