// ─────────────────────────────────────────────────────────────
// Props — what a piste crew puts out: marker poles, nets and
// fences on the outside of bends, floodlight masts with their
// padded feet, the dye and flags at a jump — and the rocks that
// were there before them. Everything at its real size.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CFG, hash, clamp } from './config.js';
import {
  courseX, courseCurv, pisteHalf, heightAt, knollInfo, knollNear, LIFT, MAST, hasMast, mastAt,
  BARRIER, barrierSide, barrierKind, barrierOut, barrierAt, taken,
} from './terrain.js';
import { lit, m4 } from './kit.js';
import { Builder, builtMaterial, facadeReady, burn, Flock, WOOD, FLOOD } from './build.js';
import { dye } from './dye.js';
import { boulders } from './rocks.js';

const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _p = new THREE.Vector3();

export class Props {
  constructor(scene) {
    this.scene = scene;
    this.ready = facadeReady();
    this.live = new Map();            // chunk index → what stands in that chunk
    this.hard = [];                   // everything a rider can hit: { x, z, r, top, label }
    const built = this.built = builtMaterial({ shade: true });

    // piste markers (NF S 52-102): 1.9 m out of the snow, 48 mm; the orange top is longer on the right
    const marker = top => new Builder()
      .tube([0, -0.3, 0], [0, 1.9 - top, 0], 0.024, { c: 0xa01d18, f: 0.03 }, 8)
      .tube([0, 1.9 - top, 0], [0, 1.9, 0], 0.0242, { c: 0xf16117, f: 0.03 }, 8)
      .tube([0, 1.78 - top, 0], [0, 1.86 - top, 0], 0.0255, { c: 0xe8e8e8, f: 0.05 }, 8, 0.0255, false).geometry();
    this.markR = new Flock(scene, marker(0.8), built, 40);
    this.markL = new Flock(scene, marker(0.3), built, 40);

    this._barriers(built);
    this._masts(built);

    // a small orange flag on a 1.5 m pole; the cloth flies toward +x
    const flag = new Builder().tube([0, -0.2, 0], [0, 1.5, 0], 0.011, { c: 0x23262b }, 6);
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (let i = 0; i < 4; i++) {
      const w = k => 0.035 * Math.sin(k * 1.9), a = V(i * 0.11, 1.18, w(i)), b = V(i * 0.11 + 0.11, 1.18, w(i + 1)), c = V(b.x, 1.48, b.z), d = V(a.x, 1.48, a.z);
      flag.quad(a, b, c, d, { c: 0xf2601c }).quad(b, a, d, c, { c: 0xf2601c });
    }
    this.flags = new Flock(scene, flag.geometry(), built, 16);

    // two stones, deep in snow, and two blocks
    this.rocks = boulders([
      { seed: 3, flat: 0.74, lift: 0.10, cap: 0.32, steep: 0.46, n: 22, rows: 6 },
      { seed: 8, flat: 0.62, lift: 0.12, cap: 0.27, steep: 0.50, n: 22, rows: 6 },
      { seed: 21, flat: 0.86, lift: 0.14, cap: 0.15, steep: 0.62, n: 40, rows: 12 },
      { seed: 34, flat: 1.02, lift: 0.06, cap: 0.13, steep: 0.66, n: 40, rows: 12 },
    ]).map(o => ({ ...o, flock: new Flock(scene, o.geometry, o.material, 60) }));
  }

  // ---------- nets, palings, rails: bays set end to end ----------
  // A bay reaches from its post at the origin one unit along +x; the matrix stretches it to the next post.
  _barriers(built) {
    const cloth = (w, h, bottom, k) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, bottom, 0, 1, bottom, 0, 1, bottom + h, 0, 0, bottom + h, 0], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, k, 0, k, 1, 0, 1], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      return g;
    };
    // the net: 5 cm meshes of 4 mm cord, hung on the diagonal, 40 cm to the picture
    const net = picture(128, 128, (u, v) => {
      const a = Math.abs(((u + v) * 8) % 1 - 0.5) * 2, b = Math.abs((((u - v) * 8) % 1 + 1) % 1 - 0.5) * 2;
      return [226, 74, 26, Math.max(a, b) > 0.86 ? 255 : 0];
    });
    // chestnut paling: split pales, no two alike, held by two rows of wire; 1.6 m to the picture
    const pale = Array.from({ length: 16 }, (_, i) => ({ x: (i + 0.5 + (hash(i * 3.1) - 0.5) * 0.35) / 16, w: 0.32 + 0.22 * hash(i * 5.7), h: 0.90 + 0.10 * hash(i * 7.9), t: (hash(i * 9.3) - 0.5) * 0.03, k: 0.72 + 0.5 * hash(i * 2.3) }));
    const paling = picture(512, 256, (u, v) => {
      for (const p of pale) {
        const d = Math.abs(u - p.x - p.t * (v - 0.5)) * 16;
        if (d < p.w && v < p.h - Math.max(0, d - p.w * 0.4) * 0.06) {
          const g = p.k * (0.86 + 0.28 * hash(Math.floor(u * 512) * 0.77 + Math.floor(v * 9) * 13.1)) * (1 - 0.35 * (d / p.w) ** 4);
          return [140 * g, 126 * g, 110 * g, 255];
        }
      }
      const wire = Math.min(Math.abs(v - 0.30), Math.abs(v - 0.78)) < 0.012;
      return [104, 98, 92, wire ? 255 : 0];
    });
    const mat = map => lit({
      key: 'cloth', shade: true, map, side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.NoBlending,
      patch: sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
          vec4 cl = texture2D( map, vMapUv );
          vec2 cp = vMapUv * vec2( textureSize( map, 0 ) );
          float cw = max( length( dFdx( cp ) ), length( dFdy( cp ) ) );
          float ca = cw > 1.2 ? cl.a : clamp( ( cl.a - 0.5 ) / max( fwidth( cl.a ), 0.02 ) + 0.5, 0.0, 1.0 );
          if ( ca < 0.06 ) discard;
          diffuseColor = vec4( cl.rgb, ca );`);
      },
    });
    const S = this.scene, post = b => b.geometry();
    this.bays = {
      net: {
        len: 1.8, lean: 0.21, shade: 0.34, h: BARRIER.height.net,
        flocks: [
          new Flock(S, cloth(1, 1.95, 0.02, 4.5), mat(net), 260),
          new Flock(S, post(new Builder().tube([0, -0.4, 0], [0, 2.08, 0], 0.0175, { c: 0x1f4fa8, f: 0.04 }, 6)), built, 260),
        ],
      },
      paling: {
        len: 2.0, lean: 0.03, shade: 0.55, h: BARRIER.height.paling,
        flocks: [
          new Flock(S, cloth(1, 1.2, 0.03, 1.25), mat(paling), 160),
          new Flock(S, post(new Builder().tube([0, -0.4, 0.05], [0, 1.32, 0.05], 0.042, { c: 0x9d8c7c, l: WOOD }, 7, 0.036)), built, 160),
        ],
      },
      // heavy rails round the village, each with its loaf of snow
      rail: {
        len: 2.5, lean: 0, shade: 0.3, h: BARRIER.height.rail,
        flocks: [
          new Flock(S, new Builder()
            .box(0.17, 1.55, 0.17, 0, -0.5, 0, { c: 0x6f5b4b, l: WOOD })
            .box(1, 0.13, 0.09, 0.5, 0.42, 0.02, { c: 0x7c6756, l: WOOD }).box(1, 0.13, 0.09, 0.5, 0.80, 0.02, { c: 0x7c6756, l: WOOD })
            .at(new THREE.Matrix4().makeRotationY(Math.PI / 2))
            .extrude([[-0.12, 0.92], [0.10, 0.92], [0.11, 1.00], [0.07, 1.06], [0, 1.09], [-0.08, 1.07], [-0.13, 1.0]], 0, 1, { c: 0xf2f4f7 }, true)
            .geometry(), built, 90),
        ],
      },
    };
  }

  _bays(chunk, rec) {
    const j0 = Math.round(-chunk.z0 / BARRIER.gap), j1 = Math.round(-chunk.z1 / BARRIER.gap);
    for (let j = j0; j < j1; j++) {
      const side = barrierSide(j);
      if (!side) continue;
      const kind = this.bays[barrierKind(j)], n = Math.round(BARRIER.gap / kind.len);
      const foot = (k, out) => {
        const z = -(j + k / n) * BARRIER.gap, x = courseX(z) + side * (pisteHalf(z) + barrierOut(j));
        return out.set(x, heightAt(x, z), z);
      };
      for (let k = 0; k < n; k++) {
        foot(k, _p); foot(k + 1, _z);
        chunk.shade.screen(_p.x, _p.z, _z.x, _z.z, kind.h, kind.shade);
        _x.subVectors(_z, _p);
        _z.set(-_x.z, 0, _x.x).normalize();                           // level, to the right
        _y.set(0, 1, 0).addScaledVector(_z, side * kind.lean);        // the top leans away from the piste
        _m.makeBasis(_x, _y, _z).setPosition(_p);
        for (const f of kind.flocks) { const h = f.add(_m); if (h) rec.push([f, h]); }
      }
    }
  }

  // ---------- floodlights: 12 m masts, three LED heads, a padded foot ----------
  _masts(built) {
    const steel = { c: 0x8d9298, f: 0.22 }, dark = { c: 0x2a2d31, f: 0.08 };
    const B = new Builder()
      .tube([0, -1, 0], [0, MAST.height, 0], 0.10, steel, 12, 0.06)
      .box(0.09, 0.09, 1.9, 0.02, MAST.height - 0.32, 0, steel)
      .tube([0, -0.4, 0], [0, 2.0, 0], 0.275, { c: 0xd4521a, f: 0.05 }, 14, 0.27)
      .tube([0, 0.42, 0], [0, 0.50, 0], 0.281, dark, 14, 0.281, false).tube([0, 1.50, 0], [0, 1.58, 0], 0.278, dark, 14, 0.278, false)
      .box(0.22, 0.42, 0.16, 0.10, 2.5, 0, { c: 0x6d7277, f: 0.1 });
    // the heads look across the piste (+x) and 40° down
    for (const z of [-0.72, 0, 0.72]) {
      const M = m4(0.26, MAST.lampH, z, 1, 1, 1, z * 0.35, 0, -40 * Math.PI / 180);
      B.at(M).box(0.10, 0.45, 0.60, 0, -0.22, 0, dark);
      B.quad(new THREE.Vector3(0.056, -0.18, 0.27), new THREE.Vector3(0.056, -0.18, -0.27), new THREE.Vector3(0.056, 0.18, -0.27), new THREE.Vector3(0.056, 0.18, 0.27), { c: 0xfff4e4, l: FLOOD });
      for (let k = 0; k < 6; k++) B.box(0.10, 0.012, 0.56, -0.08, -0.18 + k * 0.07, 0, dark);
      B.at(null);
    }
    this.masts = new Flock(this.scene, B.geometry(), built, 20);

    // the shaft of light each throws into the falling snow
    const cone = new THREE.ConeGeometry(7.5, 15, 28, 1, true).translate(0, -7.5, 0).rotateZ(48 * Math.PI / 180);
    this.shaftU = { uK: { value: 0 } };
    this.shafts = new Flock(this.scene, cone, new THREE.ShaderMaterial({
      uniforms: this.shaftU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `varying float vL, vF; void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        vF = abs(dot(n, normalize(cameraPosition - w.xyz))); vL = length(position) / 16.8;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uK; varying float vL, vF; void main(){
        float k = pow(max(1.0 - vL, 0.0), 1.7) * vF * vF * (0.25 + 0.75 * smoothstep(0.0, 0.10, vL));
        gl_FragColor = vec4(vec3(1.0, 0.97, 0.92) * k * uK, 1.0); }`,
    }), 20);
  }

  // ---------- zone light ----------
  apply(look) {
    burn(look.lamps, look.flood);
    this.shaftU.uK.value = look.flood * 0.16;
    this.shafts.mesh.visible = look.flood > 0.01 && this.shafts.who.length > 0;
  }

  update() { /* nothing here moves */ }

  // ---------- what stands in a chunk ----------
  fill(chunk) {
    const rec = { put: [], dye: [], hard: [] };
    const put = (flock, m) => { const h = flock.add(m); if (h) rec.put.push([flock, h]); return h; };
    this._bays(chunk, rec.put);

    // marker poles: every 40 m, every 20 m where the piste bends
    for (let z = chunk.z0 - 10; z > chunk.z1; z -= 20) {
      if (Math.round(-z / 20 - 0.5) % 2 && Math.abs(courseCurv(z)) < 1 / 500) continue;
      for (const side of [-1, 1]) {
        if (barrierAt(z, side) < 9) continue;
        const e = 1.05 + 0.25 * hash(z * 0.37 + side), x = courseX(z) + side * (pisteHalf(z) + e);
        put(side > 0 ? this.markR : this.markL, m4(x, heightAt(x, z), z, 1, 1, 1, hash(z) * 6, (hash(z * 1.3 + side) - 0.5) * 0.09, (hash(z * 1.7 + side) - 0.5) * 0.09));
        chunk.shade.pole(x, z, 1.9, 0.03);
      }
    }

    // floodlight masts
    if (chunk.look.flood > 0) {
      for (let i = Math.ceil(-chunk.z0 / MAST.gap); i * MAST.gap < -chunk.z1; i++) {
        if (!hasMast(i)) continue;
        const p = mastAt(i, _p), y = p.y - MAST.lampH;
        put(this.masts, _m.makeTranslation(p.x, y, p.z));
        put(this.shafts, _m.makeTranslation(p.x + 0.3, p.y, p.z));
        chunk.shade.pole(p.x, p.z, 12, 0.12); chunk.shade.well(p.x, p.z, 0.9, 0.5);
        rec.hard.push({ x: p.x, z: p.z, r: 0.45, top: y + 12, label: 'a floodlight mast' });
        chunk.keepOut.push({ x: p.x, z: p.z, r: 5 });
      }
    }
    this._rocks(chunk, rec, put);
    this._knolls(chunk, rec, put);
    this.hard.push(...rec.hard);
    this.live.set(chunk.index, rec);
  }

  free(chunk) {
    const rec = this.live.get(chunk.index);
    if (!rec) return;
    for (const [flock, h] of rec.put) flock.remove(h);
    for (const d of rec.dye) { this.scene.remove(d); d.geometry.dispose(); }
    for (const h of rec.hard) this.hard.splice(this.hard.indexOf(h), 1);
    this.live.delete(chunk.index);
  }

  // Boulders lie where they rolled: beside the high pistes and among the trees; now and
  // then blocks break through the slope the piste was cut into, two or three together.
  _rocks(chunk, rec, put) {
    const Z = chunk.look.zone.ia, many = [0.9, 1.5, 1.6, 0.35, 0.7][Z];
    const n = Math.floor(many * 4 + hash(chunk.index * 5.3) * 2), built = chunk.keepOut.slice();
    for (let i = 0; i < n; i++) {
      const q = k => hash(chunk.index * 61.7 + i * 11.3 + k * 3.7);
      const big = q(1) < 0.16, z = chunk.z0 - q(2) * CFG.chunkLen, side = q(3) < 0.5 ? -1 : 1;
      const r = big ? 2.2 + q(4) * 1.8 : 0.45 + q(4) * q(5) * 1.7;
      const e = (big ? 5 : 3) + r * 1.4 + q(6) * q(6) * 34, x = courseX(z) + side * (pisteHalf(z) + e);
      this._rock(chunk, rec, put, built, x, z, r, big ? 2 + (q(7) < 0.5) : +(q(7) < 0.5), q(8), q(9));
      // what broke off lies beside it, away from the piste
      if (big) for (let k = 0; k < 2; k++) {
        const a = (q(10 + k) - 0.5) * 2.4 + (k ? 1.1 : -1.1), r2 = r * (0.34 + 0.24 * q(12 + k)), far = (r + r2) * 0.86;
        this._rock(chunk, rec, put, built, x + side * Math.cos(a) * far, z + Math.sin(a) * far, r2, r2 > 1.3 ? 2 + k : k, q(14 + k), q(16 + k));
      }
    }
  }

  // one rock of radius r at (x, z), bedded in the slope
  _rock(chunk, rec, put, built, x, z, r, kind, tall, turn) {
    const side = x > courseX(z) ? 1 : -1, e = (x - courseX(z)) * side - pisteHalf(z);
    if (e < r + 2 || Math.abs(x - LIFT.x) < 5 || barrierAt(z, side) < 9 && e < 6 || taken(built, x, z, r)) return;
    // the snow round it, as a plane; where it is too uneven for a drift to lie on, no rock
    const ring = [], far = r * 1.5;
    let y = 0, sx = 0, sz = 0, off = 0;
    for (let k = 0; k < 8; k++) { const c = Math.cos(k * Math.PI / 4), s = Math.sin(k * Math.PI / 4), h = heightAt(x + c * far, z + s * far); ring.push([c, s, h]); y += h / 8; sx += h * c / 4 / far; sz += h * s / 4 / far; }
    for (const [c, s, h] of ring) off = Math.max(off, Math.abs(h - y - (sx * c + sz * s) * far));
    if (off > r * 0.17) return;
    const { flock, wide, high } = this.rocks[kind], up = r * (0.88 + 0.3 * tall);
    _y.set(-sx, 1, -sz).normalize(); _x.set(Math.cos(turn * 6.28), 0, Math.sin(turn * 6.28)); _z.crossVectors(_x, _y).normalize(); _x.crossVectors(_y, _z);
    put(flock, _m.makeBasis(_x.multiplyScalar(r), _y.multiplyScalar(up), _z.multiplyScalar(r)).setPosition(x, y, z));
    chunk.shade.mound(x, z, up * high * 0.94, r * wide);
    chunk.keepOut.push({ x, z, r: r + 1.5 });
    // knee-high ones are only bumps in the snow
    if (r > 0.7) rec.hard.push({ x, z, r: r * wide, top: y + up * high, label: 'a rock' });
  }

  // ---------- knolls ----------
  // Marked as jumps are: a line of dye across the break, one down each side of the
  // run-in, two arrows between them, and a flag at each end.
  _knolls(chunk, rec, put) {
    for (let i = Math.max(0, knollNear(chunk.z0) - 1); i <= knollNear(chunk.z1) + 1; i++) {
      const k = knollInfo(i);
      if (k.z > chunk.z0 || k.z <= chunk.z1) continue;
      const s = -k.z, L = k.d0 - k.hitHalf, R = k.d0 + k.hitHalf, strips = [
        { pts: [[L, s], [R, s]], half: 0.24 },
        { pts: [[L - 0.8, s - 32], [L, s]], half: 0.15 }, { pts: [[R + 0.8, s - 32], [R, s]], half: 0.15 },
      ];
      for (const b of [26, 15]) strips.push({ pts: [[k.d0 - 1.5, s - b - 2.4], [k.d0, s - b], [k.d0 + 1.5, s - b - 2.4]], half: 0.20 });
      const mesh = dye(strips);
      this.scene.add(mesh); rec.dye.push(mesh);
      for (const side of [-1, 1]) {
        const x = courseX(k.z) + k.d0 + side * (k.hitHalf + 0.3);
        put(this.flags, m4(x, heightAt(x, k.z), k.z, 1, 1, 1, side < 0 ? Math.PI : 0));
        chunk.shade.pole(x, k.z, 1.5, 0.02);
      }
    }
  }

  // Masts and rocks close enough to z to be hit, added to `out`.
  near(z, out) {
    for (const h of this.hard) if (Math.abs(h.z - z) < 20) out.push(h);
  }
}

// a small picture painted by the texel: f(u, v) → [r, g, b, a] in 0 … 255, v upward
function picture(w, h, f) {
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set(f((x + 0.5) / w, (y + 0.5) / h).map(v => clamp(v, 0, 255)), (y * w + x) * 4);
  const t = new THREE.DataTexture(px, w, h);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
