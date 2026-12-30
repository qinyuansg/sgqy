// The stage every ride plays on: one scene, one sun, one bending road.
import * as THREE from 'three';
import { rig } from './mat.js';
import { World } from './world.js';
import { Fx } from './fx.js';
export class Stage {
  constructor() { this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(54, 1, .3, 160); this.light = rig(this.scene); this.world = new World(this.scene); this.fx = new Fx(this.scene); const d = this.light.d; d.target.position.set(0, 0, -3); d.position.set(-4.5, 10, 3.5); }
  /** Daylight or a soft moon. */
  mood(night) { const { h, d } = this.light; h.intensity = night ? 1.75 : 2.35; d.intensity = night ? 1.75 : 2.35; d.color.set(night ? 0xcfe0ff : 0xfff0d6); h.color.set(night ? 0xcfdcff : 0xdff4ff); h.groundColor.set(night ? 0xb7a6d8 : 0xf0cfa6); }
}
