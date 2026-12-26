// the pilot: runs in the page, steers like a decent player. window.__pilot(T, C, opt) → function that sets the input before a step
window.__pilot = (T, C, opt = {}) => {
  let last = T.player.heading,
    rate = 0,
    beat = 1;
  return () => {
    const P = T.player,
      s = -P.z,
      v = Math.max(P.speed, 3),
      I = T.input;
    rate += ((P.heading - last) * 60 - rate) * 0.3;
    last = P.heading;
    const look = Math.min(Math.max(v * 0.85, 9), 27),
      sl = s + look;
    let d = 0,
      why = 'free';
    const k0 = Math.max(0, Math.floor(s / 470) - 1);
    for (let k = k0; k <= k0 + 2; k++) {
      const g = C.gateSet(k),
        end = g.s + g.gap * (g.n - 1);
      if (sl > g.s - (opt.rhythm ? 12 : 45) && sl < end + (opt.rhythm ? -4 : 6)) {
        d = C.lineAt(g, Math.max(sl, g.s - 4)) * 1.0 + (C.lineAt(g, Math.max(sl, g.s - 4)) - g.c) * 0.35;
        why = 'gates';
        break;
      }
      const dr = C.dropAt(k);
      if (sl > dr.s - (opt.rhythm ? 38 : 85) && s < dr.s) {
        d = dr.d;
        why = 'drop';
        break;
      }
    }
    const n = Math.max(0, Math.round((s - 310) / 330)),
      K = T.knollInfo(n),
      toLip = K.s - s;
    if (why === 'free' && opt.jump && toLip > -2 && toLip < 110) {
      d = K.d0;
      why = 'jump';
    }
    if (why === 'free' && opt.turns) d = (opt.amp ?? 6) * Math.sin(s / (opt.len ?? 19));
    // people in the way: of all lanes, the nearest to the wanted one that stays clear of everybody
    const half = T.pisteHalf(-sl),
      men = [];
    for (const q of T.entities.people.live) {
      const ds = -q.z - s;
      if (ds < -2 || ds > 65) continue;
      const t = Math.min(ds / Math.max(v - q.v, 4), 2.5),
        vx = q.v * Math.sin((q.heading || 0) - Math.atan(T.courseSlope(q.z)));
      men.push([q.x - T.courseX(q.z) + vx * Math.min(t, 1.1), Math.min(ds / look, 1)]);
    }
    if (men.length) {
      let best = 1e9,
        bd = d;
      for (let c = -half + 1.5; c <= half - 1.5; c += 0.5) {
        let cost = Math.abs(c - d);
        for (const [x, f] of men) {
          const gap = Math.abs(P.d + (c - P.d) * f - x);
          if (gap < 3.4) cost += (3.4 - gap) * 12;
        }
        if (cost < best) {
          best = cost;
          bd = c;
        }
      }
      d = bd;
    }
    d = Math.max(-half + 1.5, Math.min(half - 1.5, d));
    const want = Math.atan2(T.courseX(-sl) + d - P.x, look),
      e = want - (P.heading + rate * 0.33);
    I.right = e > 0.055;
    I.left = e < -0.055;
    I.down = false;
    if (opt.rhythm && why === 'free' && !men.length && P.grounded) {
      // turn after turn, like somebody who enjoys it
      const rel = P.heading - Math.atan(T.courseSlope(P.z)),
        lean = Math.max(-1, Math.min(1, P.d / (half - 4))) * opt.rhythm * 0.7;
      if (beat > 0 && rel > opt.rhythm - lean) beat = -1;
      else if (beat < 0 && rel < -opt.rhythm - lean) beat = 1;
      I.right = beat > 0;
      I.left = beat < 0;
    }
    if (opt.tuck && why === 'free' && Math.abs(e) < 0.12 && P.grounded) {
      I.left = I.right = false;
      I.down = true;
    }
    if (opt.jump && Math.abs(P.d - K.d0) < 5 && toLip > 1.2 && toLip < v * 1.2 && Math.abs(e) < 0.2) {
      I.down = true;
      I.left = I.right = false;
    }
    if (!P.grounded && opt.spin && P.airTime < opt.spin) ((I.right = true), (I.left = false));
    else if (!P.grounded && opt.grab && P.airTime > (opt.spin || 0.1) + 0.03 && P.airTotal - P.airTime > 0.2) I.left = I.right = true;
    if (opt.flow && T.G.meter > 45 && T.G.boostT <= 0 && P.grounded && why !== 'drop' && why !== 'gates')
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }));
  };
};
