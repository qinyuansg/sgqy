'use strict';
/**
 * ActorView: everything visible about a fighter (skeleton, animation, cloth, held weapon).
 * Actor holds the simulation state and knows nothing about drawing.
 */

function ActorView(actor) {
  this.a = actor;
}

/** Advance the animation. world may be null (menu scene). */
ActorView.prototype.update = function (dt, world) { void dt; void world; };

/** Queue the model. opts: { shadowOnly, emote, relax } */
ActorView.prototype.draw = function (r, time, opts) { this.a.draw(r, time, opts); };

/** World position of a named socket: 'muzzle', 'handR', 'handL', 'head', 'chest'. Returns out. */
ActorView.prototype.socket = function (name, out) {
  var a = this.a, h = name === 'head' ? a.h - 0.16 : (name === 'chest' ? a.h * 0.72 : a.h * 0.75);
  out[0] = a.x; out[1] = a.y + h; out[2] = a.z;
  return out;
};

/** The fighter was defeated: fall apart. (dx, dz) = direction of the final hit. */
ActorView.prototype.defeat = function (fx, dx, dz, power) { this.a.shatter(fx, dx, dz, power); };

module.exports = ActorView;
