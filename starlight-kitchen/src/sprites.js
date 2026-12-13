/* Starlight Kitchen: every sprite, drawn in code with the PX toolkit. */
'use strict';
(() => {
  const { Grid, reg, inEll, PAL } = PX;
  const G = (w, h) => new Grid(w, h);
  PAL.u = '#4b3b8f'; PAL.U = '#3a2d72';           // dusk tiles for steps still to come

  /* ---------- faces, shared by friends, Bobo and the pot ---------- */
  const FACES = {
    idle:   ['open', 'open', 'smile'],
    blink:  ['line', 'line', 'smile'],
    happy:  ['arc', 'arc', 'grin'],
    hungry: ['spark', 'spark', 'frown'],
    open:   ['arc', 'arc', 'open'],
    chew:   ['arc', 'arc', 'flat'],
    hmm:    ['open', 'line', 'side'],
    yum:    ['arc', 'arc', 'yum'],
    wow:    ['big', 'big', 'o'],
    work:   ['line', 'line', 'o'],
  };
  function face(g, expr, o = {}) {
    const cx = o.cx ?? 12, ey = o.ey ?? 14, my = o.my ?? 19;
    const ink = o.ink || 'k', eyeInk = o.dot ? 'w' : (o.eye || ink), gl = (o.dot || o.mono) ? null : 'w';
    const red = o.mono ? ink : 'R', pink = o.mono ? ink : 'P';
    const [le, re, mouth] = FACES[expr];
    const eye = (x, kind, left) => {
      if (o.dot && (kind === 'open' || kind === 'spark' || kind === 'big')) {
        g.rect(x, ey, 2, 2, 'w');
        if (kind !== 'open') g.set(left ? x : x + 1, ey - 1, 'w');
        return;
      }
      if (kind === 'open') { g.rect(x, ey, 2, 3, eyeInk); if (gl) g.set(x, ey, gl); }
      else if (kind === 'spark') { g.rect(x, ey, 2, 3, eyeInk); if (gl) g.set(x, ey, gl).set(x + 1, ey + 2, gl); }
      else if (kind === 'big') { g.rect(x, ey - 1, 2, 4, eyeInk); if (gl) g.set(x, ey - 1, gl).set(x, ey, gl); }
      else if (kind === 'line') g.rect(left ? x - 1 : x, ey + 1, 3, 1, eyeInk);
      else if (kind === 'arc') g.rect(x, ey, 2, 1, eyeInk).set(x - 1, ey + 1, eyeInk).set(x + 2, ey + 1, eyeInk);
    };
    eye(cx - 5, le, true); eye(cx + 3, re, false);
    if (!o.noBlush) { const b = o.blush || 'P', by = o.by ?? ey + 3; g.rect(cx - 7, by, 2, 1, b).rect(cx + 5, by, 2, 1, b); }
    const x = cx - 2;
    if (mouth === 'smile') g.set(x, my, ink).set(x + 3, my, ink).rect(x + 1, my + 1, 2, 1, ink);
    else if (mouth === 'grin') g.rect(x - 1, my, 6, 1, ink).rect(x, my + 1, 4, 1, red).rect(x + 1, my + 2, 2, 1, pink);
    else if (mouth === 'frown') { g.rect(x + 1, my, 2, 1, ink).set(x, my + 1, ink).set(x + 3, my + 1, ink); if (!o.mono) g.set(x + 4, my + 1, 'b').set(x + 4, my + 2, 'b'); }
    else if (mouth === 'open') g.rect(x, my - 1, 4, 1, ink).rect(x, my + 2, 4, 1, ink).rect(x - 1, my, 1, 2, ink).rect(x + 4, my, 1, 2, ink).rect(x, my, 4, 2, red).rect(x + 1, my + 1, 2, 1, pink);
    else if (mouth === 'flat') g.rect(x, my, 4, 1, ink);
    else if (mouth === 'side') g.rect(x + 1, my, 3, 1, ink).set(x + 4, my - 1, ink);
    else if (mouth === 'yum') g.rect(x - 1, my, 6, 1, ink).rect(x, my + 1, 2, 1, red).rect(x + 2, my + 1, 2, 2, pink);
    else if (mouth === 'o') g.rect(x + 1, my, 2, 2, ink);
    return g;
  }

  /* ---------- animal friends: 24 x 30, big head, tiny body ---------- */
  const EXPR = ['idle', 'blink', 'happy', 'hungry', 'open', 'chew', 'hmm', 'yum', 'wow'];
  function critter(o) {
    const g = G(24, 30), c = o.c, s = o.s;
    if (o.back) o.back(g);
    g.ball(6.2, 24.2, 1.9, 2.3, o.arm || c, o.armS || s);
    g.ell(9.2, 27.8, 2.5, 1.5, o.foot || s);
    g.mirror();
    if (o.tail) o.tail(g);
    g.ball(12, 24.2, 5.6, 4.4, o.body || c, o.bodyS || s);
    if (o.tummy) g.ell(12, 25, 3.3, 2.8, o.tummy);
    g.ball(12, 15, o.rx || 9.6, 7.7, c, s);
    if (o.front) o.front(g);
    g.outline();
    return EXPR.map(e => face(g.clone(), e, o.face));
  }
  const FRIENDS = {
    bunny: critter({ c: 'w', s: 'g',
      back: g => g.ball(8, 6.6, 2.4, 5.6, 'w', 'g').ell(8, 7.2, 1.1, 3.9, 'p'),
      front: g => g.rect(11, 18, 2, 1, 'P'),
      face: { my: 19 } }),
    monkey: critter({ c: 'm', s: 'M', rx: 8.8, tummy: 's',
      back: g => g.ball(3.2, 15.4, 2.7, 2.9, 'm', 'M').ell(3.5, 15.5, 1.3, 1.6, 's'),
      tail: g => g.line(19, 25, 21, 22, 'm', 2).line(21, 22, 20, 19, 'm', 2),
      front: g => g.ell(8.6, 14.8, 3.8, 3.7, 's').ell(15.4, 14.8, 3.8, 3.7, 's').ell(12, 18.9, 5.8, 3.2, 's')
        .rect(11, 5, 2, 2, 'm').set(13, 5, 'm').set(11, 18, 'T').set(12, 18, 'T'),
      face: { my: 19 } }),
    pig: critter({ c: 'p', s: 'P',
      back: g => g.poly([[2.6, 11.5], [3.8, 5], [10.4, 8.4]], 'P'),
      front: g => g.ell(12, 17.2, 3.7, 2.3, 'P').set(10, 17, 'R').set(13, 17, 'R'),
      face: { ey: 13, my: 20, blush: 'r' } }),
    panda: critter({ c: 'w', s: 'g', arm: 'K', armS: 'K', foot: 'K', body: 'K', bodyS: 'K', tummy: 'w',
      back: g => g.ell(5.2, 9.4, 3.2, 3.2, 'K'),
      front: g => g.ell(8, 15.3, 2.7, 3.1, 'K').ell(16, 15.3, 2.7, 3.1, 'K').rect(11, 18, 2, 1, 'K'),
      face: { dot: true, ink: 'K', my: 19, by: 19 } }),
    cat: critter({ c: 'o', s: 'O', tummy: 'W',
      back: g => g.poly([[2.2, 13], [3.6, 4.2], [10.6, 8.6]], 'o').poly([[4.4, 10.8], [5, 6.8], [8.4, 9]], 'p'),
      tail: g => g.line(19, 26, 21, 23, 'o', 2).line(21, 23, 21, 20, 'o', 2).rect(21, 19, 2, 2, 'O'),
      front: g => g.ell(12, 19.2, 3.7, 2.5, 'W').rect(11, 17, 2, 1, 'P')
        .rect(11, 8, 2, 2, 'O').rect(8, 9, 1, 2, 'O').rect(15, 9, 1, 2, 'O').rect(3, 15, 2, 1, 'O').rect(19, 15, 2, 1, 'O'),
      face: { my: 19 } }),
    bear: critter({ c: 'h', s: 'H', tummy: 'c',
      back: g => g.ball(5.4, 9.6, 3.3, 3.3, 'h', 'H').ell(5.7, 9.9, 1.6, 1.6, 'c'),
      front: g => g.ell(12, 19.2, 4.2, 2.9, 'c').rect(11, 17, 2, 1, 'k'),
      face: { my: 19 } }),
  };
  Object.entries(FRIENDS).forEach(([k, frames]) => reg(k, frames, EXPR));

  /* ---------- Bobo the robot: golden, with a screen for a face ---------- */
  (() => {
    const g = G(24, 30);
    g.rect(1, 10, 2, 5, 'G');                                           // ear bolts
    g.rr(3, 21, 3, 5, 1.2, 'G');                                        // arms
    g.mirror();
    g.rect(10, 19, 4, 1, 'q');                                          // neck
    g.rr(6, 20, 12, 7, 2.6, '~').tone('~', 'Y', (x, y) => x >= 16 || y >= 25).tone('~', 'y');   // body
    g.ball(12, 23.4, 2, 2, 'P', 'R', -.6, -.6).set(11, 22, 'p');        // chest button
    g.rect(9, 27, 6, 1, 'q');                                           // thruster ring
    g.rr(3, 6, 18, 13, 4.6, '~').tone('~', 'Y', (x, y) => x >= 19 || y >= 17).tone('~', 'y');    // head
    g.rect(6, 7, 3, 1, 'c').set(5, 8, 'c').set(4, 9, 'c');              // shine
    g.rr(5, 8, 14, 9, 2.6, 'D');                                        // screen
    g.rect(11, 4, 2, 2, 'G');                                           // antenna
    g.ball(12, 2.6, 1.7, 1.7, 'r', 'R', -.6, -.6).set(11, 2, 'p');
    g.outline();
    const f = (e, ink = 'a') => face(g.clone(), e, { ey: 10, my: 13, ink, mono: true, noBlush: true });
    reg('bobo', [f('idle'), f('blink'), f('happy'), f('hmm'), f('wow'), f('work'), f('happy', 'y')],
      ['idle', 'blink', 'happy', 'hmm', 'wow', 'work', 'star']);
    reg('jet', [G(6, 3).put(0, 0, ['.bbbb.', '..aa..', '..a...']), G(6, 3).put(0, 0, ['.baab.', '.bbbb.', '...a..'])]);
  })();

  /* ---------- the pot, with a face of its own ---------- */
  (() => {
    const g = G(30, 24);
    g.rr(1, 9, 3, 4, 1.2, 'E'); g.mirror();                             // handles
    g.rr(3, 8, 24, 14, 7, '~').rect(3, 7, 24, 8, '~');                  // straight sides, round bottom
    g.tone('~', 'E', (x, y) => !inEll(x, y, 13.6, 11.2, 12, 9.4)).tone('~', 'e');
    g.rect(5, 10, 1, 4, 'a').set(6, 9, 'a');                            // shine
    g.rect(8, 22, 3, 1, 'E').rect(19, 22, 3, 1, 'E');                   // feet
    g.ell(15, 5.2, 13, 3.3, 'y').tone('y', 'Y', (x, y) => y >= 7);      // golden rim
    g.ell(15, 4.6, 11, 2.1, 'D');                                       // inside
    g.outline();
    const names = ['idle', 'blink', 'happy', 'wow'];
    reg('pot', names.map(e => face(g.clone(), e, { cx: 15, ey: 12, my: 17 })), names);

    const SOUP = { water: ['b', 'a'], o: ['o', 'c'], p: ['p', 'w'], r: ['r', 'p'], y: ['y', 'c'], W: ['W', 'w'], h: ['h', 'c'] };
    reg('soup', Object.values(SOUP).map(([c, hi]) => G(22, 4).ell(11, 2.1, 11, 2.1, c).rect(4, 1, 3, 1, hi).set(15, 2, hi)), Object.keys(SOUP));

    const flame = k => {
      const f = G(18, 7);
      for (let x = 1; x < 17; x++) {
        const hgt = 2 + ((x * 7 + k * 5) % 5 > 2 ? 2 : 0) + ((x + k) % 3 === 0 ? 1 : 0);
        for (let j = 0; j < hgt; j++) f.set(x, 6 - j, j < hgt - 2 ? 'y' : 'o');
      }
      return f;
    };
    reg('flame', [flame(0), flame(1), flame(2)]);
    reg('stove', G(26, 5).rr(1, 1, 24, 3, 1.2, 'q').rect(3, 1, 20, 1, 'G').outline());
    reg('spoon', G(9, 22).rect(4, 1, 2, 13, 'T').ball(4.5, 16.5, 3.2, 3.8, 't', 'T').outline());
  })();

  /* ---------- food: 16 x 16 ---------- */
  const FOOD = {
    carrot() {
      const g = G(16, 16);
      g.ell(12.4, 3.2, 1.3, 2.1, 'n').ell(13.6, 5.4, 1.9, 1.2, 'n').ell(10.4, 2.9, 1.3, 1.5, 'l');
      g.poly([[8, 4], [12.4, 8.2], [2.2, 14.4]], '~').ell(10.2, 6.1, 2.5, 2.5, '~');
      g.tone('~', 'O', (x, y) => 8.4 * (x + .5 - 2.2) + 8.1 * (y + .5 - 14.4) > 15).tone('~', 'o');
      return g.pts([[8, 7], [6, 9], [5, 12]], 'O');
    },
    tomato() {
      const g = G(16, 16).ball(8, 9.4, 6.2, 5.2, 'r', 'R');
      g.pts([[4, 7], [5, 6], [4, 8]], 'p');
      return g.rect(7, 2, 2, 1, 'N').rect(5, 3, 6, 1, 'n').pts([[4, 4], [6, 4], [7, 4], [8, 4], [9, 4], [11, 4], [7, 5], [8, 5]], 'n');
    },
    banana() {
      const g = G(16, 16);
      g.ell(8, 4.4, 7.2, 9.2, '~', (x, y) => !inEll(x, y, 8.4, 1.4, 7.4, 8.4) && y >= 5);
      g.tone('~', 'Y', (x, y) => !inEll(x, y, 8, 3.2, 7.2, 9.2)).tone('~', 'y');
      return g.rect(1, 5, 1, 1, 'm').rect(14, 5, 1, 1, 'm').pts([[1, 6], [14, 6]], 'M');
    },
    strawberry() {
      const g = G(16, 16).ell(8, 7.6, 5.6, 4.4, '~').poly([[2.6, 8.2], [13.4, 8.2], [8, 15.2]], '~');
      g.tone('~', 'R', (x, y) => x + y > 19).tone('~', 'r');
      g.pts([[5, 8], [8, 7], [11, 8], [6, 10], [9, 10], [8, 12]], 'c').pts([[4, 6], [5, 5]], 'p');
      return g.rect(8, 1, 1, 1, 'N').rect(6, 2, 4, 1, 'n').rect(4, 3, 8, 1, 'n').pts([[5, 4], [7, 4], [8, 4], [10, 4]], 'n');
    },
    milk() {
      const g = G(16, 16).rect(4, 6, 8, 9, 'w').poly([[4, 6.5], [8, 2.4], [12, 6.5]], 'w').rect(7, 1, 2, 2, 'g');
      g.rect(4, 9, 8, 3, 'b').rect(11, 6, 1, 9, 'g').rect(11, 9, 1, 3, 'B');
      return g.pts([[6, 10], [7, 10], [8, 10]], 'w').pts([[5, 5], [6, 4]], 'g');
    },
    bread() {
      const g = G(16, 16).ell(5.4, 5.6, 3.3, 2.9, 'T').ell(10.6, 5.6, 3.3, 2.9, 'T').rect(3, 6, 10, 8, 'T');
      g.ell(5.6, 6, 2.2, 1.9, 'c').ell(10.4, 6, 2.2, 1.9, 'c').rect(4, 6, 8, 7, 'c');
      return g.pts([[6, 9], [9, 11], [10, 8], [5, 11]], 't');
    },
    cheese() {
      const g = G(16, 16).poly([[1.5, 9.2], [13.6, 3.4], [14.6, 6], [14.6, 12.6], [1.5, 13.6]], 'y');
      g.poly([[1.5, 9.2], [13.6, 3.4], [14.6, 6], [2.4, 10.8]], 'c');
      return g.ell(6, 12, 1.3, 1.1, 'Y').ell(11, 9.8, 1.5, 1.4, 'Y').pts([[12, 12], [3, 12]], 'Y');
    },
    rice() {
      const g = G(16, 16).ball(8, 7.4, 5.4, 3.8, 'w', 'g');
      g.ell(8, 8.4, 6.8, 5.8, '~', (x, y) => y >= 8).tone('~', 'B', (x, y) => x >= 11 || y >= 13).tone('~', 'b');
      return g.rect(2, 8, 12, 1, 'a').rect(6, 14, 4, 1, 'B').pts([[6, 6], [9, 5], [10, 7]], 'g');
    },
    egg() {
      const g = G(16, 16).ell(8, 9, 6.4, 4.8, 'w').ell(4.6, 7, 2.6, 2.4, 'w').ell(11.6, 11.4, 3, 2.4, 'w').ell(11.4, 6.6, 2.4, 2, 'w');
      g.tone('w', 'g', (x, y) => y >= 13 || (y >= 12 && x >= 12));
      return g.ball(8.2, 8.8, 2.9, 2.7, 'y', 'Y').set(7, 7, 'c');
    },
    corn() {
      const g = G(16, 16).ball(8, 7.2, 3.7, 6, 'y', 'Y');
      g.each((x, y, c) => { if (c === 'y' && (x + y) % 2 === 0) g.set(x, y, 'c'); });
      return g.poly([[2.2, 8], [7.8, 14.8], [4.2, 14.8], [1.8, 11.4]], 'n').poly([[13.8, 8], [8.2, 14.8], [11.8, 14.8], [14.2, 11.4]], 'n')
        .poly([[6.4, 11.6], [9.6, 11.6], [8, 15]], 'N');
    },
    noodles() {
      const g = G(16, 16).ell(8, 9, 6.4, 5, '~');
      g.each((x, y, c) => { if (c === '~') g.set(x, y, (y + Math.round(Math.sin(x * 1.25) * 1.1)) % 2 ? 'c' : 'Y'); });
      return g.pts([[13, 4], [14, 3]], 'c');
    },
    fish() {
      const g = G(16, 16).poly([[10.4, 8.6], [14.6, 4.6], [14.6, 12.6]], 'B').poly([[5.4, 5.6], [8.8, 2.8], [9.8, 5.8]], 'B');
      g.ball(6.8, 8.6, 5.6, 3.8, 'b', null).tone('b', 'a', (x, y) => y >= 10);
      return g.set(4, 7, 'k').set(4, 6, 'w').pts([[7, 7], [7, 8], [7, 9]], 'B').set(1, 9, 'B');
    },
    mushroom() {
      const g = G(16, 16);
      g.ell(8, 8.4, 6.6, 5.8, '~', (x, y) => y <= 8).tone('~', 'm', (x, y) => x >= 11).tone('~', 'T');
      g.rect(3, 9, 10, 1, 'M').rr(6, 9, 4, 6, 1.4, 'W').rect(9, 10, 1, 4, 't');
      return g.rect(5, 5, 2, 1, 'c').pts([[9, 4], [7, 7]], 'c').rect(10, 6, 2, 1, 'c');
    },
    honey() {
      const g = G(16, 16).rr(3, 5, 10, 10, 2.4, 'y').tone('y', 'Y', (x, y) => x >= 11 || y >= 13);
      g.rect(4, 3, 8, 2, 'T').rect(4, 3, 8, 1, 't').rr(5, 8, 6, 4, 1, 'W');
      return g.put(6, 9, ['Y.Y.', '.Y.Y']).pts([[4, 7], [4, 8]], 'c');
    },
    salt() {
      const g = G(16, 16).rr(5, 6, 6, 9, 1.6, 'w').rect(10, 7, 1, 7, 'g');
      g.rr(5, 2, 6, 5, 2.2, 'G').rect(5, 5, 6, 1, 'q').pts([[7, 3], [9, 3]], 'q');
      return g.put(7, 8, ['.BB', 'B..', '.B.', '..B', 'BB.']);
    },
    herb() {
      const g = G(16, 16).ell(10.8, 3.8, 2.4, 2.6, 'n').ell(5, 7.6, 3, 1.9, 'n').ell(11.4, 9.8, 2.8, 1.8, 'n');
      g.line(5, 14, 10, 5, 'N');
      return g.pts([[4, 7], [12, 9], [11, 3]], 'l');
    },
    lemon() {
      const g = G(16, 16).ball(7.5, 9, 5.4, 4.2, 'y', 'Y');
      g.pts([[1, 8], [1, 9]], 'y').pts([[13, 8], [13, 9]], 'Y').pts([[4, 7], [5, 6], [6, 6]], 'c');
      return g.poly([[8, 5], [11.6, 1.8], [12.6, 4.8]], 'n');
    },
    ice() {
      const g = G(16, 16).rr(3, 4, 10, 10, 2.2, 'a').tone('a', 'b', (x, y) => x >= 11 || y >= 12);
      return g.rect(5, 6, 1, 4, 'w').rect(5, 6, 4, 1, 'w').set(9, 10, 'w');
    },
    cherry() {
      const g = G(16, 16).line(5, 8, 9, 3, 'N').line(11, 9, 9, 3, 'N').ell(11.8, 3.2, 2.3, 1.3, 'n');
      g.ball(5, 11, 3.1, 3.1, 'r', 'R').ball(11.2, 11.4, 3.1, 3.1, 'r', 'R');
      return g.pts([[4, 10], [10, 10]], 'p');
    },
    sock() {
      const g = G(16, 16).rect(7, 2, 5, 8, 'v').rr(2, 8, 10, 6, 2.6, 'v');
      g.rect(7, 2, 5, 2, 'P').rect(7, 5, 5, 1, 'w').rect(7, 7, 5, 1, 'w');
      return g.ell(3.4, 11, 1.7, 2.5, 'P').ell(11, 9.6, 1.3, 1.6, 'P');
    },
    duck() {
      const g = G(16, 16).poly([[11, 9.4], [14.6, 6.4], [14.2, 10.4]], 'y');
      g.ball(9, 11, 5.4, 3.6, 'y', 'Y').ball(5.6, 6, 3.3, 3.1, 'y', 'Y');
      return g.rect(1, 6, 2, 2, 'o').set(1, 7, 'O').set(2, 7, 'O').set(5, 5, 'k').pts([[8, 11], [9, 12], [10, 12], [11, 11]], 'Y');
    },
  };
  Object.entries(FOOD).forEach(([k, fn]) => reg(k, fn().outline()));

  /* ---------- finished dishes: 16 x 16 ---------- */
  const bowl = (g, c, s, fill) => {
    g.ell(8, 8.4, 6.8, 5.8, '~', (x, y) => y >= 8).tone('~', s, (x, y) => x >= 11 || y >= 13).tone('~', c);
    return g.ell(8, 7.4, 6.8, 2.5, c).ell(8, 7.2, 5.7, 1.8, fill).rect(6, 14, 4, 1, s);
  };
  const DISH = {
    soup() {
      const g = bowl(G(16, 16), 'w', 'g', 'o');
      return g.tone('w', 'P', (x, y) => y === 11).pts([[5, 7], [6, 6]], 'c').pts([[9, 7], [11, 7]], 'O').set(8, 6, 'n');
    },
    smoothie() {
      const g = G(16, 16).line(9, 4, 12, 1, 'b').line(10, 4, 13, 1, 'B');
      g.poly([[3.6, 4], [12.4, 4], [11.2, 14.6], [4.8, 14.6]], 'p').tone('p', 'P', (x, y) => x >= 10);
      g.rect(5, 6, 1, 6, 'w').ell(8, 4.4, 4.4, 1.5, 'W');
      return g.ball(4.2, 3.6, 1.9, 1.9, 'r', 'R', -.5, -.5).set(4, 1, 'n');
    },
    pizza() {
      const g = G(16, 16).ball(8, 8.4, 6.8, 6.2, 't', 'T').ell(8, 8.4, 5.4, 4.9, 'r').ell(8, 8.4, 4.7, 4.2, 'y');
      g.rect(5, 6, 2, 2, 'r').rect(10, 7, 2, 2, 'r').rect(7, 10, 2, 2, 'r');
      return g.pts([[8, 6], [10, 10], [5, 9]], 'n').pts([[7, 8], [9, 9], [11, 6]], 'c');
    },
    rice() {
      const g = G(16, 16).ball(8, 6.8, 5.4, 4, 'c', 'y');
      bowl(g, 'r', 'R', 'c');
      return g.pts([[5, 6], [10, 5], [8, 4]], 'y').pts([[7, 5], [8, 7], [11, 6]], 'n').pts([[9, 6], [6, 7], [6, 4]], 'o');
    },
    noodles() {
      const g = G(16, 16).line(9, 5, 13, 1, 'T').line(11, 6, 14, 2, 'T');
      bowl(g, 'b', 'B', 'c');
      g.pts([[4, 7], [6, 6], [8, 7], [10, 6], [12, 7], [5, 8], [9, 8]], 'Y');
      return g.rect(6, 6, 2, 2, 'w').set(6, 6, 'P').pts([[10, 7], [11, 8]], 'n');
    },
    pancakes() {
      const g = G(16, 16).ell(8, 13.2, 7, 1.7, 'w').tone('w', 'g', (x, y) => y >= 14);
      [9, 6, 3].forEach(y => g.rr(3, y, 10, 3, 1.4, 't').rect(4, y + 2, 8, 1, 'T'));
      g.rect(4, 3, 8, 1, 'y').pts([[4, 4], [4, 5], [8, 4], [11, 4], [11, 5], [11, 6]], 'y');
      return g.rect(7, 2, 2, 1, 'c');
    },
  };
  Object.entries(DISH).forEach(([k, fn]) => reg('dish-' + k, fn().outline()));

  /* ---------- the five step tiles: to do, now, done ---------- */
  const ICON = {
    ask:   ['..VVVV..', '.VV..VV.', '.....VV.', '....VV..', '...VV...', '...VV...', '........', '...VV...'],
    pick:  ['.....n.n', '....nnn.', '...ooon.', '..oooo..', '.oooO...', '.ooO....', 'ooO.....', 'oO......'],
    stir:  ['.....TT.', '....TT..', '.yyyyyy.', 'eeeeeeee', 'eeeeeeEE', 'eeeeeeEE', '.eeeeEE.', '........'],
    taste: ['.yyyyyy.', 'yyyyyyyy', 'ykyyyyky', 'yyyyyyyy', 'ykkkkkky', 'yyyyPPyy', '.yyyPPy.', '........'],
    share: ['.PP..PP.', 'PpPPPPPP', 'PPPPPPPP', 'PPPPPPPP', '.PPPPPR.', '..PPPR..', '...PR...', '........'],
  };
  const mono = c => Object.fromEntries([...'kVonNyYeETPpR'].map(ch => [ch, c]));
  Object.entries(ICON).forEach(([k, rows]) => {
    const tile = (bg, sh, map) => G(12, 12).rr(1, 1, 10, 10, 2.6, bg).tone(bg, sh, (x, y) => y >= 9).put(2, 2, rows, map).outline();
    const gold = G(12, 12).rr(1, 1, 10, 10, 2.6, 'y').tone('y', 'Y', (x, y) => y >= 10).rr(2, 2, 8, 8, 1.6, 'W').put(2, 2, rows).outline();
    reg('step-' + k, [tile('u', 'U', mono('v')), tile('W', 't'), gold], ['todo', 'now', 'done']);
  });

  /* ---------- small things ---------- */
  reg('star', G(13, 13).put(1, 1, ['.....y.....', '.....y.....', '....yyy....', '....yyy....', 'yyyyyyyyyyy', '.yyyyyyyyy.', '..yyyyyyy..', '...yyyyy...', '..yyyyyyy..', '..yyy.yyy..', '.yy.....yy.'])
    .tone('y', 'Y', (x, y) => x + y > 15).pts([[6, 5], [5, 6], [6, 4]], 'c').outline());
  reg('heart', G(11, 10).put(1, 1, ['.PP...PP.', 'PPPP.PPPP', 'PPPPPPPPP', 'PPPPPPPPP', '.PPPPPPP.', '..PPPPP..', '...PPP...', '....P....'])
    .tone('P', 'R', (x, y) => x + y > 12).set(2, 2, 'p').set(3, 2, 'p').outline());
  reg('hand', G(12, 16).rr(4, 1, 3, 8, 1.5, 'w').rr(2, 7, 9, 8, 2.6, 'w').ell(2.2, 9.6, 1.4, 2, 'w')
    .tone('w', 'g', (x, y) => x >= 9 || y >= 13).outline());
  reg('book', G(12, 12).rr(1, 2, 10, 9, 1.6, 'V').rect(2, 2, 1, 9, 'v').put(5, 4, ['.y.', 'yyy', 'yyy', 'y.y']).outline());
  reg('gear', G(12, 12).rect(5, 1, 2, 2, 'G').rect(5, 9, 2, 2, 'G').rect(1, 5, 2, 2, 'G').rect(9, 5, 2, 2, 'G')
    .rect(2, 2, 2, 2, 'G').rect(8, 2, 2, 2, 'G').rect(2, 8, 2, 2, 'G').rect(8, 8, 2, 2, 'G').ell(6, 6, 3.6, 3.6, 'G').rect(5, 5, 2, 2, 'q').outline());
  reg('play', G(10, 12).poly([[2, 1], [9, 6], [2, 11]], 'w').outline());
  reg('hat', G(20, 18).ball(5.6, 6.4, 4, 4, 'w', 'g').ball(14.4, 6.4, 4, 4, 'w', 'g').ball(10, 5, 4.8, 4, 'w', 'g').rect(5, 8, 10, 5, 'w')
    .rect(4, 12, 12, 4, 'y').tone('y', 'Y', (x, y) => y >= 15).put(9, 13, ['.c.', 'ccc']).outline());
  reg('shadow', G(18, 4).ell(9, 2, 9, 2, 'rgba(10,6,30,.4)'));
  const tail = G(9, 6).poly([[1, 0], [8, 0], [2, 5.5]], 'W').outline();
  for (let x = 1; x < 8; x++) tail.set(x, 0, 'W');
  reg('tail', tail);

  /* ---------- kitchen furniture, painted into the background ---------- */
  reg('lamp', G(14, 9).poly([[4, 1], [10, 1], [13, 7], [1, 7]], 'y').tone('y', 'Y', (x, y) => y >= 5).rect(5, 7, 4, 1, 'c').outline());
  reg('jar-a', G(8, 10).rr(1, 3, 6, 6, 1.5, 'r').rect(2, 1, 4, 2, 'T').rect(2, 5, 4, 2, 'W').outline());
  reg('jar-b', G(8, 10).rr(1, 3, 6, 6, 1.5, 'e').rect(2, 1, 4, 2, 'T').rect(2, 5, 4, 2, 'W').outline());
  reg('plant', G(10, 12).ell(3.4, 4.6, 2.2, 2.6, 'n').ell(6.8, 4.2, 2.2, 3, 'N').ell(5, 2.8, 1.6, 1.8, 'l')
    .poly([[2, 7], [8, 7], [7, 11], [3, 11]], 'o').rect(2, 7, 6, 1, 'O').outline());
  reg('mug', G(8, 7).rr(1, 1, 4, 5, 1, 'P').rect(5, 2, 2, 1, 'P').rect(6, 3, 1, 1, 'P').rect(5, 4, 2, 1, 'P').outline());
})();
