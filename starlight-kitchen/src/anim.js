/* Starlight Kitchen: one clock for everything that moves. Tweens, waits and per-frame updates all run
   from step(), so the whole game pauses together and tests can speed it up with one number. */

export class Cancel extends Error {
  constructor() { super('cancelled'); this.name = 'Cancel'; }
}

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const irand = (a, b) => Math.floor(rand(a, b + 1));
export const pick = arr => arr[(Math.random() * arr.length) | 0];
export const shuffle = arr => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const TAU = Math.PI * 2;

export const E = {
  lin: t => t,
  in2: t => t * t,
  out2: t => 1 - (1 - t) * (1 - t),
  io2: t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  in3: t => t * t * t,
  out3: t => 1 - Math.pow(1 - t, 3),
  io3: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out5: t => 1 - Math.pow(1 - t, 5),
  outBack: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  inBack: t => { const c = 1.70158; return (c + 1) * t * t * t - c * t * t; },
  outElastic: t => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (TAU / 3)) + 1),
  outBounce: t => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375;
    return n * (t -= 2.625 / d) * t + .984375;
  },
  /* 0 -> 1 -> 0, for hops and pulses */
  arc: t => Math.sin(t * Math.PI),
};

export const TIME = { now: 0, dt: 0, speed: 1, frame: 0 };

const flow = new Set();     // the game script's own steps: rejected by cancelAll()
const deco = new Set();     // decoration: never rejects, just stops
const frameFns = new Set();

function run(set, dt) {
  for (const k of [...set]) {
    if (!set.has(k)) continue;
    k.t += dt;
    const u = k.dur > 0 ? Math.min(1, k.t / k.dur) : 1;
    if (k.fn) k.fn(k.ease(u), u);
    if (u >= 1) { set.delete(k); k.res(); }
  }
}

export function step(realDt) {
  const dt = realDt * TIME.speed;
  TIME.dt = dt; TIME.now += dt; TIME.frame++;
  run(flow, dt);
  run(deco, dt);
  for (const f of [...frameFns]) f(dt, TIME.now);
}

/* a step of the game script: await it; it throws Cancel if the round is abandoned */
export function tween(dur, fn, ease = E.io2) {
  return new Promise((res, rej) => flow.add({ t: 0, dur, fn, ease, res, rej }));
}
export const sleep = s => tween(s, null, E.lin);

/* decoration that nobody has to wait for; safe to leave un-awaited */
export function anim(dur, fn, ease = E.io2) {
  let k;
  const p = new Promise(res => { k = { t: 0, dur, fn, ease, res }; deco.add(k); });
  p.stop = () => { if (deco.delete(k)) k.res(); };
  return p;
}
export const wait = s => anim(s, null, E.lin);

export function cancelAll() {
  const gone = [...flow];
  flow.clear();
  for (const k of gone) k.rej(new Cancel());
}
export function stopDeco() {
  const gone = [...deco];
  deco.clear();
  for (const k of gone) k.res();
}

export function onFrame(fn) { frameFns.add(fn); return () => frameFns.delete(fn); }

/* a damped spring, for squash-and-stretch and anything that should wobble into place */
export class Spring {
  constructor(x = 0, k = 180, d = 14) { this.x = x; this.v = 0; this.to = x; this.k = k; this.d = d; }
  kick(v) { this.v += v; }
  set(x) { this.x = this.to = x; this.v = 0; }
  update(dt) {
    let left = Math.min(dt, .1);
    while (left > 0) {                         // small fixed steps keep a stiff spring stable on slow frames
      const h = Math.min(left, 1 / 120);
      this.v += (-this.k * (this.x - this.to) - this.d * this.v) * h;
      this.x += this.v * h;
      left -= h;
    }
    return this.x;
  }
}

/* swallow the Cancel of a script that was abandoned on purpose; let real errors through */
export const quiet = p => p.catch(e => { if (!(e instanceof Cancel)) throw e; });
