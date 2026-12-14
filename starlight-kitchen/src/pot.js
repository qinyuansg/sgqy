/* Starlight Kitchen: the cooking pot. Enamel outside, cream inside, a glossy soup that changes colour,
   chunks that float round when you stir, bubbles when Bobo heats it, a wooden spoon and a lid for the big reveal. */
import * as THREE from 'three';
import { M, G, mesh, group, normalFromHeight, tint } from './mats.js';
import { anim, E, Spring, rand, TAU, clamp, damp } from './anim.js';

const RIM = .362, SURF = .275, SOUP_R = .3;

export function buildPot(color = 0xe5483f) {
  const P = { group: new THREE.Group(), heat: 0, spin: 0, angle: 0, bits: [], bubbles: [], t: 0, stirring: 0, level: 1 };
  P.group.name = 'pot';
  P.body = new THREE.Group();                         // everything that wobbles together
  P.group.add(P.body);

  P.enamel = new THREE.MeshPhysicalMaterial({ color, roughness: .3, clearcoat: 1, clearcoatRoughness: .1 });
  const inner = M.gloss(0xfff3dc, { rough: .4, coat: .6, coatRough: .2 });
  const outer = G.lathe([[0, .005], [.2, .005], [.265, .02], [.31, .07], [.335, .17], [.338, .28], [.345, .335], [.356, .352], [.356, .362], [.345, .37]], 48);
  const inside = G.lathe([[.345, .37], [.328, .362], [.322, .33], [.318, .2], [.3, .09], [.25, .045], [0, .04]], 48);
  P.body.add(mesh(outer, P.enamel, { receive: true }), mesh(inside, inner, { shadow: false, receive: true }));
  P.body.add(mesh(G.torus(.351, .012, 48, 8), M.gloss(0xfff3dc, { rough: .35 }), { y: .366, rx: Math.PI / 2, shadow: false }));     // cream rim
  for (const s of [-1, 1]) {
    P.body.add(mesh(G.torus(.075, .02, 20, 10, Math.PI), P.enamel, { x: s * .345, y: .27, rz: -s * Math.PI / 2, ry: 0 }));
  }

  /* soup: a glossy disc whose ripples drift; the colour eases toward whatever is cooking */
  const ripple = normalFromHeight(128, 128, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 8 + Math.random() * 22;
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        const v = Math.random() < .5 ? 255 : 0;
        gr.addColorStop(0, `rgba(${v},${v},${v},.5)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }, 2.2);
  ripple.repeat.set(1.6, 1.6);
  P.soupMat = new THREE.MeshPhysicalMaterial({ color: 0x9fd8f2, roughness: .16, clearcoat: 1, clearcoatRoughness: .06, normalMap: ripple, normalScale: new THREE.Vector2(.25, .25) });
  P.soup = mesh(G.disc(SOUP_R + .02, 40), P.soupMat, { y: SURF, rx: -Math.PI / 2, shadow: false, receive: true });
  P.body.add(P.soup);
  P.color = new THREE.Color(0x9fd8f2); P.target = new THREE.Color(0x9fd8f2);
  P.swirl = new THREE.Group(); P.swirl.position.y = SURF;      // floating things ride on this and turn with the stirring
  P.body.add(P.swirl);

  for (let i = 0; i < 8; i++) {
    const b = mesh(G.ball(.03, .03, .03, 12), P.soupMat, { shadow: false });
    b.visible = false; P.swirl.add(b);
    P.bubbles.push({ m: b, life: 0, dur: 1 });
  }

  /* wooden spoon */
  const wood = M.matte(0xc9965a, .55);
  P.spoon = group([
    mesh(G.capsule(.017, .52, 10), wood, { y: .33 }),
    mesh(G.ball(.062, .022, .05, 16), wood, { y: .03 }),
  ], { name: 'spoon' });
  P.body.add(P.spoon);
  P.spoonPos = new THREE.Vector3(); P.spoonTop = new THREE.Vector3();

  /* lid */
  P.lid = group([
    mesh(G.lathe([[0, .075], [.12, .068], [.25, .04], [.34, .008], [.362, 0], [.34, -.006], [0, -.006]], 48), P.enamel, {}),
    mesh(G.ball(.045, .035, .045), M.gloss(0xfff3dc, { rough: .35 }), { y: .1 }),
    mesh(G.cyl(.018, .024, .03, 12), M.gloss(0xfff3dc, { rough: .35 }), { y: .075 }),
  ], { y: 1.6, name: 'lid' });
  P.lid.visible = false;
  P.group.add(P.lid);

  P.squash = new Spring(0, 260, 11);                 // a wobble for plops and taps
  P.tiltX = new Spring(0, 200, 10); P.tiltZ = new Spring(0, 200, 10);

  /* ---------- actions ---------- */
  P.setColor = hex => { P.enamel.color.set(hex); };
  P.setSoup = (hex, now = false) => { P.target.set(hex); if (now) { P.color.set(hex); P.soupMat.color.set(hex); } };
  /* mix the soup part of the way toward a colour (each ingredient nudges it) */
  P.mix = (hex, amount = .5) => { P.target.lerp(new THREE.Color(hex), amount); };
  P.plop = (power = 1) => { P.squash.kick(-2.2 * power); P.tiltX.kick(rand(-1, 1) * power); P.tiltZ.kick(rand(-1, 1) * power); };
  P.addBits = (hex, n = 3, kind = 'chunk') => {
    for (let i = 0; i < n; i++) {
      if (P.bits.length >= 16) { const old = P.bits.shift(); P.swirl.remove(old.m); }
      const r = rand(.028, .045);
      const geo = kind === 'leaf' ? G.ball(.03, .006, .018, 10) : kind === 'cube' ? G.box(.045, .03, .045) : G.ball(r, r * .55, r * .8, 12);
      const m = mesh(geo, M.skin(hex, { rough: .45 }), { shadow: false });
      const a = rand(TAU), d = rand(.05, SOUP_R - .06);
      const bit = { m, a, d, bob: rand(TAU), sink: -.07, spin: rand(-1, 1) };
      m.rotation.y = rand(TAU);
      P.swirl.add(m); P.bits.push(bit);
    }
  };
  P.clear = () => {
    for (const b of P.bits) P.swirl.remove(b.m);
    P.bits.length = 0; P.spin = 0; P.heat = 0; P.level = 1; P.soup.visible = true; P.swirl.visible = true;
    P.setSoup(0x9fd8f2, true); P.restSpoon(); P.lid.visible = false; P.spoon.visible = true;
  };
  P.restSpoon = () => { P.stirring = 0; };
  /* point the spoon at an angle round the pot; the tip stays in the soup */
  P.stirTo = a => { P.angle = a; P.stirring = 1; };
  P.push = v => { P.spin = clamp(P.spin + v, -9, 9); };
  P.lidOn = () => {
    P.lid.visible = true; P.spoon.visible = false;
    return anim(.5, k => { P.lid.position.y = 1.7 + (RIM + .006 - 1.7) * k; P.lid.rotation.z = (1 - k) * .5; }, E.outBounce);
  };
  P.lidOff = () => anim(.55, k => {
    P.lid.position.set(k * .9, RIM + .006 + Math.sin(k * Math.PI) * .9 + k * .5, -k * .6);
    P.lid.rotation.z = -k * 2.4; P.lid.rotation.x = -k * 1.2;
    if (k >= 1) P.lid.visible = false;
  }, E.out2).then(() => { P.lid.position.set(0, 1.6, 0); P.lid.rotation.set(0, 0, 0); });
  P.rattle = (dur = 1.1) => anim(dur, (k, u) => {
    const a = Math.sin(u * Math.PI);
    P.body.rotation.z = Math.sin(u * 60) * .05 * a; P.body.position.y = Math.abs(Math.sin(u * 44)) * .03 * a;
    P.lid.position.y = RIM + .006 + Math.abs(Math.sin(u * 52)) * .05 * a; P.lid.rotation.z = Math.sin(u * 47) * .09 * a;
  }, E.lin).then(() => { P.body.position.y = 0; });
  /* empty the pot for the reveal (the dish takes its place) */
  P.empty = () => { P.soup.visible = false; P.swirl.visible = false; };

  /* world position of the pot's mouth, for things flying in */
  const _w = new THREE.Vector3();
  P.mouth = (out = new THREE.Vector3()) => P.group.localToWorld(out.set(0, RIM + .04, 0));
  P.surface = (out = new THREE.Vector3(), r = 0, a = 0) => P.group.localToWorld(out.set(Math.cos(a) * r, SURF + .01, Math.sin(a) * r));

  P.update = (dt, t) => {
    P.t = t;
    P.color.lerp(P.target, 1 - Math.exp(-dt * 2.2));
    P.soupMat.color.copy(P.color);
    P.spin *= Math.exp(-dt * .9);
    P.swirl.rotation.y -= P.spin * dt;
    const rp = P.soupMat.normalMap;
    rp.offset.x += dt * (.02 + P.heat * .05); rp.offset.y += dt * .013; rp.rotation -= P.spin * dt * .4;
    P.soupMat.normalScale.setScalar(.22 + P.heat * .25 + Math.min(.5, Math.abs(P.spin) * .08));
    const sq = P.squash.update(dt);
    P.body.scale.set(1 - sq * .05, 1 + sq * .08, 1 - sq * .05);
    P.body.rotation.x = P.tiltX.update(dt) * .03; if (!P.lid.visible) P.body.rotation.z = P.tiltZ.update(dt) * .03;
    for (const b of P.bits) {
      b.sink = damp(b.sink, 0, 4, dt);
      b.m.position.set(Math.cos(b.a) * b.d, b.sink + Math.sin(t * 2.1 + b.bob) * .006 + .004, Math.sin(b.a) * b.d);
      b.m.rotation.y += b.spin * dt * (.3 + Math.abs(P.spin) * .3);
    }
    for (const b of P.bubbles) {
      if (b.life > 0) {
        b.life -= dt;
        const k = 1 - b.life / b.dur, s = Math.sin(Math.min(1, k * 1.15) * Math.PI * .5);
        b.m.scale.setScalar(k > .92 ? 0.001 : s * b.size);
        if (b.life <= 0) b.m.visible = false;
      } else if (P.heat > .15 && Math.random() < dt * P.heat * 7 && P.soup.visible) {
        const a = rand(TAU), d = Math.sqrt(Math.random()) * (SOUP_R - .04);
        b.m.position.set(Math.cos(a) * d, -.004, Math.sin(a) * d);
        b.size = rand(.5, 1.3); b.dur = b.life = rand(.5, 1.1); b.m.visible = true; b.m.scale.setScalar(.001);
      }
    }
    /* spoon: either resting on the rim or stirring */
    const s = P.spoon;
    if (P.stirring > 0) {
      const a = P.angle, r = .17;
      P.spoonPos.set(Math.cos(a) * r, SURF - .03, Math.sin(a) * r);
      P.spoonTop.set(-Math.cos(a) * .1, 1.05, -Math.sin(a) * .1 + .25);
    } else {
      P.spoonPos.set(.16, SURF - .02, -.1); P.spoonTop.set(.62, .78, -.32);
    }
    s.position.lerp(P.spoonPos, 1 - Math.exp(-dt * 16));
    _w.copy(P.spoonTop).sub(s.position).normalize();
    _q.setFromUnitVectors(_up, _w);
    s.quaternion.slerp(_q, 1 - Math.exp(-dt * 16));
  };
  P.clear();
  return P;
}
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
export const POT = { RIM, SURF, SOUP_R };
