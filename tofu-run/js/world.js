// ─────────────────────────────────────────────────────────────
// World — the orchestrator. It streams the mountain in 100 m
// chunks, works out the look of the hour once a frame, and hands
// both to the modules that own what you see:
//
//   ground.js    the snow               sky.js      light, sky, panorama, snowfall
//   forest.js    the trees              props.js    poles, nets, floodlights, rocks
//   village.js   the houses             lift.js     the gondola
//   course.js    gates, drop points
//   shade.js     the shadows of all that stands still
//
// Every module is a class built with the scene. It owns its meshes and
// materials and exposes
//   apply(look)        every frame: take on the blended zone look (see look.js)
//   update(dt, ctx)    every frame: animate; ctx = { player, camera, time, dist, height }
//   fill(chunk)        put up what stands in a chunk that has come into range
//   free(chunk)        … and take it down again when it is left behind
//   near(z, out)       if it has things one can run into: add those around z to `out`
//
// chunk = {
//   index                   0 starts at the start gate, −1 lies behind it
//   z0, z1                  uphill and downhill edge (z0 > z1, CFG.chunkLen apart)
//   look                    a look of its own: the zone as it is at the chunk's middle
//   shade                   where to report what throws a shadow (shade.js)
//   keepOut                 circles {x, z, r} where no tree may stand
// }
// Chunk records and looks are reused: read them, do not keep them. A module
// keeps what it built for a chunk under chunk.index.
// ─────────────────────────────────────────────────────────────
import { CFG } from './config.js';
import { newLook, lookAt } from './look.js';
import { Shade } from './shade.js';
import { Sky } from './sky.js';
import { Ground } from './ground.js';
import { Forest } from './forest.js';
import { Props } from './props.js';
import { Village } from './village.js';
import { Lift } from './lift.js';
import { Course } from './course.js';

export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.chunks = new Map();          // index → chunk
    this.spare = [];                  // chunk records waiting to be reused
    this.half = null;                 // the one being built
    this.time = 0;
    // what the rest of the game reads about the current light
    this.env = { lamps: 0.3, night: 0, flood: 0 };
    this.look = newLook();
    this.renderer = renderer;
    this.ctx = { player: null, camera: null, time: 0, dist: 0, height: 0 };
    this._near = [];                  // scratch list handed out by sceneryCollidables()

    this.shade = new Shade(renderer);
    this.sky = new Sky(scene);
    this.ground = new Ground(scene);
    this.forest = new Forest(scene);
    this.props = new Props(scene);
    this.village = new Village(scene);
    this.lift = new Lift(scene);
    this.course = new Course(scene);
    this.modules = [this.sky, this.ground, this.lift, this.village, this.props, this.course, this.forest];   // trees last: they make room for the rest
    // resolves when the pictures the world is painted with have arrived
    this.ready = Promise.all(this.modules.map(m => m.ready));

    this.applyZone(0);
  }

  // ---------- the light of the hour: blended once, handed to every module ----------
  applyZone(dist) {
    const look = lookAt(dist, this.look);
    for (const m of this.modules) m.apply(look);
    this.env.lamps = look.lamps;
    this.env.night = look.night;
    this.env.flood = look.flood;
    return look;
  }

  // ---------- chunks ----------
  // Built module by module. On the way down that is one module a frame, far ahead
  // of the rider, so that no single frame has to carry the whole of it.
  _makeChunk(index, atOnce) {
    if (this.half && this.half.chunk.index !== index) this._build(this.half, true);
    if (!this.half) {
      const chunk = this.spare.pop() || { index: 0, z0: 0, z1: 0, look: newLook(), shade: this.shade, keepOut: [] };
      chunk.index = index;
      chunk.z0 = -index * CFG.chunkLen;
      chunk.z1 = chunk.z0 - CFG.chunkLen;
      chunk.keepOut.length = 0;
      lookAt((index + 0.5) * CFG.chunkLen, chunk.look);
      this.shade.begin(index, !this.chunks.has(index - 1));
      this.half = { chunk, next: 0 };
    }
    this._build(this.half, atOnce);
  }

  _build(h, atOnce) {
    do this.modules[h.next++].fill(h.chunk); while (atOnce && h.next < this.modules.length);
    if (h.next < this.modules.length) return;
    this.half = null;
    this.shade.end();
    this.chunks.set(h.chunk.index, h.chunk);
  }

  _dropChunk(chunk) {
    for (const m of this.modules) m.free(chunk);
    this.chunks.delete(chunk.index);
    this.spare.push(chunk);
  }

  // trees near (x, z) that a rider could hit: { x, z, r, top, nm }
  nearTrees(x, z) { return this.forest.near(x, z); }

  // buildings, masts, towers and rocks close enough to hit: { x, z, r, top, label }.
  // The list is reused from call to call — read it, do not keep it.
  sceneryCollidables(z) {
    this._near.length = 0;
    for (const m of this.modules) if (m !== this.forest) m.near?.(z, this._near);
    return this._near;
  }

  // ---------- per-frame ----------
  update(dt, player, camera) {
    this.time += dt;
    const pz = player.z;

    // chunks: the one the rider is in, a little behind, a long way ahead
    const ci = Math.floor(-pz / CFG.chunkLen);
    const lo = ci - CFG.chunksBehind, hi = ci + CFG.chunksAhead;
    for (const chunk of this.chunks.values()) {
      if (chunk.index < lo || chunk.index > hi) this._dropChunk(chunk);
    }
    for (let i = lo; i <= hi; i++) if (!this.chunks.has(i)) this._makeChunk(i, i < hi);

    this.applyZone(-pz);

    const ctx = this.ctx;
    ctx.player = player; ctx.camera = camera; ctx.time = this.time; ctx.dist = -pz;
    ctx.height = this.renderer.domElement.height;
    for (const m of this.modules) m.update(dt, ctx);
  }

  reset() {
    if (this.half) this._build(this.half, true);
    for (const chunk of this.chunks.values()) this._dropChunk(chunk);
  }
}
