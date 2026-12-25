'use strict';
/**
 * Props: the physical set pieces of a court (hanging bell and gongs, waterwheel, leaking vats,
 * swaying lanterns). Simulation here; the meshes belong to the loaded scene.
 */

function Props(world) {
  this.w = world;
  this.items = [];
}

Props.prototype.update = function (dt, game) { void dt; void game; };
Props.prototype.draw = function (r, time) { void r; void time; };

module.exports = Props;
