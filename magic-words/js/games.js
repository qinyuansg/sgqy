/* Rainbow Rose — eight mini-games. Each lets the child DO the idea and feel what it causes;
   the big word is only named afterwards. Narration never blocks play (g.tell); the few
   lines that pause (g.say) are the "aha" moments, and any tap skips them.
   Nothing can be lost: a poor choice plays out its small consequence, then she tries again. */
const Games = {};

/* 1. NEUROPLASTICITY — the first try is wobbly and hard; every repeat is easier and faster. */
Games.neuro = async g => {
  const svg = svgLayer(), start = [15, 70];
  const brain = g.obj('🧠', 15, 22, 12, 'brain');
  let power = 0;
  const grow = () => { power = Math.min(power + 1, 14); brain.style.scale = 1 + power * 0.07; brain.style.filter = `drop-shadow(0 0 ${3 + power * 2}px #fff3a0)`; pop(brain); };
  const mk = (pts, goal, prize) => ({ pts, goal, prize: g.obj(prize, goal[0], goal[1], 13, 'float'), stars: pts.map(([x, y]) => g.box('pstar', x, y)), lines: [], level: 0 });
  const A = mk([[38, 60], [62, 47], [42, 33]], [76, 20], '🥕');
  const bunny = g.pet(g.spr('bunny', start[0], start[1], 30));
  const STYLE = [
    'stroke:#fff;stroke-width:calc(var(--u)*1);stroke-dasharray:calc(var(--u)*1.5) calc(var(--u)*3);opacity:.85',
    'stroke:#ff8fc7;stroke-width:calc(var(--u)*2.6);opacity:1',
    'stroke:url(#rb);stroke-width:calc(var(--u)*4.6);opacity:1;filter:drop-shadow(0 0 6px #fff)'
  ];
  const seg = (P, i, a, b) => { if (!P.lines[i]) P.lines[i] = svg.line(a, b); P.lines[i].style.cssText = STYLE[P.level]; };
  const hop = (p, ms, arc) => { Sound.boing(); return g.guard(moveTo(bunny, p[0], p[1] - 3, ms, 'ease-in-out', arc)); };

  /* One run along a path. Level 0: small wiggling stars, slow hops. 1: bigger, steadier. 2: one tap, zoom. */
  async function run(P) {
    const lv = P.level, all = [...P.pts, [P.goal[0] - 8, P.goal[1] + 6]];
    P.stars.forEach(s => { s.className = 'box pstar' + (lv === 0 ? ' wob' : lv === 1 ? ' wob2' : ''); s.style.setProperty('--z', [10, 13, 16][lv]); });
    P.prize.style.scale = ''; popIn(P.prize, 250);
    let prev = start;
    if (lv === 2) {
      P.stars[0].classList.add('next'); g.hint(P.stars[0]);
      await g.tap(P.stars[0]); g.hint(null); Sound.gliss();
      for (let i = 0; i < all.length; i++) {
        if (P.stars[i]) { P.stars[i].classList.remove('next'); P.stars[i].classList.add('lit'); FX.at(P.stars[i], { n: 8 }); }
        seg(P, i, prev, i < P.pts.length ? P.pts[i] : P.goal); prev = all[i];
        await hop(all[i], 150, 3);
      }
    } else {
      for (let i = 0; i < P.pts.length; i++) {
        const s = P.stars[i];
        s.classList.add('next'); g.hint(s);
        await g.tap(s);
        s.classList.remove('next', 'wob', 'wob2'); s.classList.add('lit');
        Sound.note(i + lv * 2); FX.at(s, { n: 10 }); grow();
        seg(P, i, prev, P.pts[i]); prev = P.pts[i];
        await hop(P.pts[i], [520, 300][lv], [9, 6][lv]);
        if (lv === 0) g.emote('💦', bunny, 7);
      }
      g.hint(null); seg(P, P.pts.length, prev, P.goal);
      await hop(all[all.length - 1], [520, 300][lv], 6);
    }
    g.yay(P.prize); g.emote(['😅', '💪', '⚡'][lv], bunny); grow();
    await g.guard(tween(P.prize, [{ scale: 1 }, { scale: 0 }], 220, 'ease-in')); P.prize.style.scale = 0;
    if (P.level < 2) P.level++;
  }
  const home = async () => {
    await g.guard(tween(bunny, [{ opacity: 1 }, { opacity: 0 }], 140, 'ease-in'));
    bunny.style.left = start[0] + '%'; bunny.style.top = start[1] + '%'; popIn(bunny, 220);
  };

  g.tell('Help Bunny hop to the carrot! Catch the wiggly stars.');
  await run(A); g.tell('Phew, that was hard! New things are hard the first time.'); await home();
  g.tell('Do it again. Practice makes it easier!');
  await run(A); await home(); await g.star();
  g.tell('Feel that? Easier already! Now just one tap.');
  await run(A); g.tell('Zoom! You practised, so now it is easy.'); await home(); await g.star();

  const B = mk([[40, 84], [64, 80], [84, 66]], [86, 46], '🍓');
  B.stars.forEach(s => popIn(s));
  g.tell('A new trick, the strawberry path! New paths start wobbly again.');
  await run(B); await home();
  g.tell('Practise it once more!');
  await run(B); await home();
  [A, B].forEach(P => { P.level = 2; P.prize.style.scale = ''; popIn(P.prize); P.stars.forEach(s => { s.className = 'box pstar lit'; }); P.lines.forEach(l => { l.style.cssText = STYLE[2]; }); });
  g.tell('Now Bunny knows both paths by heart. Tap a treat!');
  let left = [A, B];
  while (left.length) {
    g.hint(left[0].prize);
    const pz = await g.choose(left.map(P => P.prize)), P = left.find(x => x.prize === pz);
    left = left.filter(x => x !== P); g.hint(null); Sound.gliss();
    for (const p of [...P.pts, [P.goal[0] - 8, P.goal[1] + 6]]) await hop(p, 140, 3);
    g.yay(pz); g.emote('⚡', bunny); popOut(pz);
    if (left.length) await home();
  }
  await g.star();
  await g.say('The more you practise, the stronger your brain paths grow.');
};

/* 2. FINANCIAL EDUCATION — work to earn; each coin is a choice: candy now, or the scooter later. */
Games.fin = async g => {
  const GOAL = 5;
  const piggy = g.pet(g.spr('piggy', 20, 27, 28));
  const dream = g.box('dream', 70, 23, '<span class="ware">🛴</span><span class="price">' + '<i class="coin mini off"></i>'.repeat(GOAL) + '</span>');
  const jar = g.box('jar', 76, 62, '');
  const candy = g.box('card candy', 24, 64, '🍭<span class="price"><i class="coin mini"></i></span>');
  const tray = g.box('tray', 50, 90);
  const slots = [0, 1, 2].map(() => el('div', 'slot', tray));
  [dream, jar, candy, tray].forEach((n, i) => popIn(n, 300 + i * 80));
  let saved = 0, spent = 0, day = 0, stars = 0, firstSave = true, firstSpend = true;
  const star = async () => { stars++; await g.star(); };

  g.tell('Piggy dreams of a scooter! It costs five coins. Water the thirsty flowers to earn coins.');
  while (saved < GOAL) {
    day++;
    // work: every flower watered pays one coin
    if (day > 1) g.tell(saved >= 3 ? 'Almost there! Water the flowers.' : 'A new day, new work! Water the flowers.');
    let flowers = [0, 1, 2].map(i => { const f = g.obj('🥀', 34 + i * 16 + rnd(-3, 3), rnd(40, 48), 11); popIn(f, 250 + i * 90); return f; });
    const hand = [];
    while (flowers.length) {
      g.hint(flowers[0]);
      const f = await g.choose(flowers);
      flowers = flowers.filter(x => x !== f);
      f.textContent = '🌷'; pop(f); Sound.bubble(); FX.at(f, { n: 8, kind: 'dot', colors: ['#7fd4ff', '#fff'] });
      const [fx, fy] = posOf(f), c = el('div', 'coin', field);
      c.style.left = fx + '%'; c.style.top = fy + '%'; c.style.zIndex = 3;
      const [sx, sy] = posOf(slots[hand.length]);
      hand.push(c); Sound.coin(); moveTo(c, sx, sy, 420, 'ease-in-out', 10);
      setTimeout(() => popOut(f), T(700));
    }
    g.hint(null);
    if (day === 1) { await star(); g.tell('Three coins! Now choose. Save in the jar for the scooter, or buy a candy now?'); }
    else g.tell('Save, or spend?');
    // choose, one coin at a time
    while (hand.length && saved < GOAL) {
      g.hint(jar);
      const where = await g.choose(candy.isConnected ? [jar, candy] : [jar]);
      const c = hand.pop();
      if (where === jar) {
        await g.guard(moveTo(c, 76, 60, 320, 'ease-in', 9));
        c.remove(); saved++; Sound.coin(); pop(jar); jar.style.setProperty('--fill', saved * 19 + '%');
        const lamp = $$('.coin', dream)[saved - 1]; lamp.classList.remove('off'); pop(dream); FX.at(lamp, { n: 6, colors: ['#ffd84a', '#fff'] });
        if (firstSave) { firstSave = false; g.tell('Saved! One step closer to the scooter.'); }
        if (saved === 3 && stars < 2) await star();
      } else {
        await g.guard(moveTo(c, 24, 64, 320, 'ease-in', 6));
        c.remove(); spent++; Sound.pop();
        const pop1 = g.obj('🍭', 24, 60, 11);
        await g.guard(moveTo(pop1, 22, 30, 420, 'ease-in-out', 8));
        g.emote('😋', piggy); Sound.bubble(); popOut(pop1);
        g.tell(firstSpend ? 'Yum! But the candy is gone now, and the coin too.' : 'Yum! Gone again. The scooter has to wait.');
        firstSpend = false;
        if (spent >= 4) { popOut(candy); g.tell('The candy shop is closed. Time to save!'); }
      }
    }
    g.hint(null);
    hand.forEach(c => popOut(c));
    await g.wait(250);
  }
  while (stars < 2) await star();
  popOut(candy); Sound.gliss();
  g.tell('Five coins saved! Tap the scooter to buy it.');
  g.hint(dream);
  await g.tap(dream); g.hint(null);
  for (let i = 0; i < GOAL; i++) {
    const c = el('div', 'coin', field); c.style.left = '76%'; c.style.top = '62%';
    moveTo(c, 70, 24, 300 + i * 70, 'ease-in', 8).then(() => { Sound.coin(); c.remove(); });
  }
  jar.style.setProperty('--fill', '0%');
  await g.wait(700);
  const [wx, wy] = posOf($('.ware', dream));
  const ride = g.obj('🛴', wx, wy, 15); popOut(dream); popOut(jar); popOut(tray);
  g.yay(ride); FX.confetti(50);
  await g.guard(moveTo(ride, 24, 46, 520, 'ease-in-out', 8));
  // a victory lap
  const lap = [[80, 60], [20, 78], [50, 46]];
  for (const [x, y] of lap) {
    Sound.whoosh();
    await Promise.all([g.guard(moveTo(piggy, x, y - 17, 620, 'ease-in-out')), moveTo(ride, x + 3, y, 620, 'ease-in-out')]);
    FX.at(ride, { n: 10 });
  }
  await star();
  await g.say('You worked, you saved little by little, and you got the big thing!');
};

/* 3. DECISION-MAKING — tap an idea once to imagine what would happen, tap again to choose it. */
Games.decide = async g => {
  const POOL = [
    { scene: '🌧️', q: 'It is raining!', opts: [['☂️', 'With the umbrella, she stays dry.'], ['🕶️', 'Sunglasses? She would get all wet!', '💦'], ['🍦', 'Ice cream in the rain? All soggy!', '💦']] },
    { scene: '🌙', q: 'It is night time, and Princess is sleepy.', opts: [['🛏️', 'In bed, she sleeps well.'], ['🥁', 'Drums at night? Too noisy to sleep!', '🙉'], ['⚽', 'Football in the dark? She cannot see!', '🙈']] },
    { scene: '❄️', q: 'It is snowing!', opts: [['🧥', 'A coat keeps her warm.'], ['👙', 'A swimsuit in the snow? Brrr, so cold!', '🥶'], ['🍦', 'Ice cream in the snow? Even colder!', '🥶']] },
    { scene: '☀️', q: 'The sun is very hot!', opts: [['👒', 'A hat keeps the sun off.'], ['🧣', 'A scarf? Much too hot!', '🥵'], ['🧤', 'Gloves? Far too hot!', '🥵']] },
    { scene: '🍽️', q: 'Princess is hungry.', opts: [['🍎', 'An apple fills her tummy.'], ['🧦', 'A sock? Yuck, that is not food!', '🤢'], ['👟', 'A shoe? Nobody eats shoes!', '🤢']] }
  ];
  const pool = shuffle(POOL).slice(0, 3);
  const princess = g.pet(g.spr('princess', 22, 31, 32));
  const pane = g.box('windowpane', 68, 29, '');
  const lamps = g.box('lamps', 50, 53, '<i class="lamp" style="--c:#ff5a4d"></i><i class="lamp" style="--c:#ffc531"></i><i class="lamp" style="--c:#22c58b"></i>');
  const L = $$('.lamp', lamps);
  for (let r = 0; r < 3; r++) {
    const sc = pool[r], n = r < 2 ? 2 : 3;
    pane.textContent = sc.scene; pop(pane); Sound.gliss();
    L.forEach((l, i) => l.classList.toggle('on', i === 0));
    g.tell(sc.q + (r === 0 ? ' Stop! Tap each idea to think what would happen.' : ' Stop, and think first.'));
    const opts = shuffle(sc.opts.slice(0, n).map((o, i) => ({ e: o[0], line: o[1], out: o[2] || '😊', good: i === 0 })));
    const xs = n === 2 ? [30, 70] : [18, 50, 82];
    const cards = opts.map((o, i) => {
      const c = g.box('card', xs[i], 77, `${o.e}<span class="thought">${o.out}</span>`);
      c.o = o; popIn(c, 280 + i * 70); return c;
    });
    let live = cards.slice();
    while (true) {
      g.hint(live.find(c => !c.seen) || cards.find(c => c.o.good));
      const c = await g.choose(live);
      if (!c.seen) { // think ahead
        c.seen = true; c.classList.add('seen'); Sound.pop(); pop(c);
        L[1].classList.add('on');
        if (live.every(x => x.seen)) { L[2].classList.add('on'); Sound.note(4); }
        g.tell(c.o.line + (live.every(x => x.seen) ? ' Now choose! Tap your pick.' : ''));
        continue;
      }
      if (c.o.good) {
        g.hint(null); L[2].classList.add('on'); c.classList.add('right'); g.yay(c);
        pane.textContent = '😊';
        await g.guard(moveTo(c, 36, 38, 420, 'ease-in-out', 8));
        g.emote('💖', princess);
        break;
      }
      // the consequence plays out, then she picks again
      Sound.oops(); shake(c); shake(princess); g.emote(c.o.out, princess, 11);
      pane.textContent = c.o.out; pop(pane);
      c.classList.add('dim'); live = live.filter(x => x !== c);
      g.tell('Oh no! ' + c.o.line + ' Pick another one.');
      setTimeout(() => { if (pane.isConnected && pane.textContent === c.o.out) pane.textContent = sc.scene; }, T(1400));
    }
    await g.star();
    g.tell(r === 2 ? 'You thought ahead every time!' : 'Good choice! ' + cards.find(c => c.o.good).o.line);
    await g.wait(r === 2 ? 300 : 900);
    cards.forEach(c => popOut(c));
  }
  await g.say('Good choosers stop, think what would happen, and then choose.');
};

/* 4. PROCRASTINATION — the mess grows while she waits; "now" keeps the job small and frees playtime. */
Games.pro = async g => {
  const TOYS = ['🐚', '🧸', '📚', '🧦', '👟', '🎀', '🧩', '⚽', '🎈', '🥄'];
  const mer = g.pet(g.spr('mermaid', 24, 29, 31));
  const basket = g.obj('🧺', 84, 82, 17);
  let items = [];
  const drop = n => {
    for (let i = 0; i < n && items.length < 14; i++) {
      const it = g.obj(pick(TOYS), rnd(10, 66), rnd(52, 88), 11);
      tween(it, [{ translate: '0 -300%', opacity: 0 }, { translate: '0 0', opacity: 1 }], 450, 'cubic-bezier(.3,1.4,.5,1)', { delay: T(i * 70) });
      items.push(it);
    }
    Sound.boing();
  };
  const tidy = it => {
    items = items.filter(x => x !== it);
    Sound.pop(); FX.at(it, { n: 6 });
    moveTo(it, 84, 80, 380, 'ease-in', 8).then(() => { it.remove(); pop(basket); });
  };

  drop(3);
  const nowBtn = g.box('bigbtn jelly now', 68, 20, '<i>⭐</i>Now!');
  const laterBtn = g.box('bigbtn jelly later', 68, 37, '<i>😴</i>Later');
  g.tell('Toys on the floor! Tidy now? Tap the star. Or later? Tap the sleepy face.');
  // waiting is itself a choice: the pile keeps growing
  let waited = 0, laters = 0;
  const stopGrow = g.every(2600, () => { drop(1); if (++waited === 2) { g.emote('😟', mer); g.tell('The longer we wait, the bigger the mess!'); } });
  while (true) {
    g.hint(nowBtn);
    const c = await g.choose(laterBtn.isConnected ? [nowBtn, laterBtn] : [nowBtn]);
    if (c === nowBtn) break;
    laters++; Sound.yawn(); drop(3); g.emote('😟', mer);
    if (laters >= 2) popOut(laterBtn);
    g.tell(laters === 1 ? 'Later made the mess bigger! Now, or later?' : 'Even bigger! Later does not make it go away.');
  }
  stopGrow(); popOut(nowBtn); if (laterBtn.isConnected) popOut(laterBtn);
  const big = items.length > 5;
  Sound.gliss(); g.tell('Yes, now! Tap the toys into the basket.');
  while (items.length) { g.hint(() => items[0]); tidy(await g.choose(items)); }
  g.hint(null); await g.wait(350);
  await g.star();
  g.tell(big ? 'Done! That was a big job, because we waited.' : 'Done! A small job, because we did not wait.');
  await g.wait(1200);

  drop(9);
  g.tell('Oh my, so many! It looks too big. Just start with one.');
  g.hint(() => items[0]);
  tidy(await g.choose(items));
  const fish = g.obj('🐠', 88, 46, 12); popIn(fish); Sound.bubble();
  g.tell('You started! That is the hardest part. Here comes a helper.');
  while (items.length) {
    g.hint(() => items[0]);
    tidy(await g.choose(items));
    if (items.length) {
      const other = items[0], [x, y] = posOf(other);
      items = items.filter(i => i !== other);
      moveTo(fish, x, y, 260).then(() => { Sound.bubble(); FX.at(other, { n: 6 }); moveTo(other, 84, 80, 360, 'ease-in', 8).then(() => { other.remove(); pop(basket); }); });
    }
  }
  g.hint(null); await g.wait(450);
  popOut(fish, 400);
  await g.star();

  g.tell('All done, so now it is play time! Pop the bubbles!');
  g.emote('🥳', mer);
  let bubs = [];
  for (let i = 0; i < 10; i++) {
    const b = el('div', 'bub', field);
    b.style.left = 8 + i * 9.4 + '%'; b.style.top = '96%';
    b.animate([{ top: '96%', translate: '0 0' }, { top: '50%', translate: '18% 0' }, { top: '4%', translate: '-18% 0' }],
      { duration: Math.max(60, T(rnd(3600, 5600))), delay: T(rnd(0, 1500)), iterations: Infinity, easing: 'linear' });
    bubs.push(b);
  }
  g.hint(() => bubs[0]);
  let popped = 0;
  while (popped < 8) {
    const b = await g.choose(bubs);
    bubs = bubs.filter(x => x !== b);
    Sound.bubble(); Sound.note(popped); FX.at(b, { n: 12, kind: 'dot', colors: ['#fff', '#bfe9ff', '#ff8fc7'] }); b.remove(); popped++;
  }
  g.hint(null); bubs.forEach(b => popOut(b));
  await g.star();
  await g.say('Doing it now keeps the job small, and leaves more time to play.');
};

/* 5. COGNITIVE BIAS — guess, get surprised, then learn the fix: peek and count before deciding. */
Games.bias = async g => {
  const kitty = g.pet(g.spr('kitty', 23, 27, 29));
  const gift = (kind, x, y, s) => {
    const b = g.box('gift ' + kind, x, y, '<div class="loot"></div><div class="body"></div><div class="lid"></div>');
    b.style.setProperty('--s', s); popIn(b); return b;
  };
  const open = (b, n) => {
    if (b.classList.contains('open')) return;
    b.classList.add('open'); Sound.pop();
    $('.loot', b).innerHTML = Array.from({ length: n }, (_, i) => `<span style="animation-delay:${i * 0.08}s">🍬</span>`).join('');
  };

  // the trick: a fast guess
  let swap = Math.random() < 0.5;
  const big = gift('fancy', swap ? 70 : 30, 66, 30), small = gift('plain', swap ? 28 : 72, 71, 15);
  g.tell('Quick! Which box has more sweets? Tap one!');
  g.hint(big);
  const first = await g.choose([big, small]); g.hint(null);
  open(big, 1); await g.wait(350); open(small, 5); Sound.gliss();
  g.emote(first === big ? '😮' : '😎', kitty, 11);
  await g.say(first === big
    ? 'Surprise! The big box has only one. Your brain guessed that big means more. That was a brain trick!'
    : 'You were not tricked! Many brains guess that big means more.');
  await g.star();
  popOut(big); popOut(small);

  // the fix: look first
  swap = Math.random() < 0.5;
  const gold = gift('gold', swap ? 72 : 28, 70, 22), plain = gift('plain', swap ? 28 : 72, 70, 22);
  const glass = g.obj('🔍', 50, 46, 13, 'float');
  g.tell('Here is the trick beater: look first! Tap each box to peek inside.');
  let closed = [gold, plain];
  while (closed.length) {
    g.hint(closed[0]);
    const b = await g.choose(closed);
    closed = closed.filter(x => x !== b);
    const [bx, by] = posOf(b); moveTo(glass, bx, by - 14, 250);
    open(b, b === gold ? 2 : 6);
    g.tell(b === gold ? 'The shiny box: only two.' : 'The plain box: six!');
  }
  await g.wait(500);
  g.tell('Now you know. Which box has more?');
  while (true) {
    g.hint(plain);
    const b = await g.choose([gold, plain]);
    if (b === plain) break;
    Sound.oops(); shake(gold); g.tell('Shiny, but only two. Look again!');
  }
  g.hint(null); g.yay(plain); g.emote('😎', kitty, 11);
  await g.star();
  popOut(gold); popOut(plain); popOut(glass);

  // long row, short row: she counts with her own finger
  const rowA = g.box('rowhit', 50, 54), rowB = g.box('rowhit', 50, 76);
  const A = [14, 38, 62, 86].map(x => g.obj('🎈', x, 54, 9.5));
  const B = [0, 1, 2, 3, 4, 5].map(i => g.obj('🎈', 31 + i * 7.6, 76, 9.5));
  [...A, ...B].forEach((b, i) => popIn(b, 250 + i * 35));
  g.tell('One more trick! Which row has more balloons? Tap a row.');
  const guess = await g.choose([rowA, rowB]);
  rowA.style.pointerEvents = rowB.style.pointerEvents = 'none';
  g.tell('Do not just guess. Check! Tap every balloon to count it.');
  const tally = { a: 0, b: 0 };
  let left = [...A, ...B];
  while (left.length) {
    g.hint(() => left[0]);
    const b = await g.choose(left);
    left = left.filter(x => x !== b);
    const k = A.includes(b) ? 'a' : 'b', n = ++tally[k];
    b.innerHTML = `🎈<b class="num">${n}</b>`; pop(b); Sound.note(n - 1);
    Voice.say(String(n), { hold: false, rate: 1.1 });
  }
  g.hint(null);
  rowB.classList.add('best'); g.yay(rowB); g.emote('😎', kitty, 11);
  await g.star();
  await g.say(guess === rowA
    ? 'Six is more than four! The long row tricked our eyes. Counting found the truth.'
    : 'Six is more than four! You were right, and counting proved it.');
};

/* 6. METACOGNITION — a memory game where she checks her own thinking: "Do I know it, or do I
   need another look?" and "Was that easy or tricky?" Her answers change what happens next. */
Games.meta = async g => {
  const car = g.pet(g.spr('carousel', 50, 20, 22));
  const FACES = ['bunny', 'kitty', 'piggy', 'mermaid', 'princess', 'castle', 'rose'];
  let look = 1700;
  const ask = async (a, b, line) => {
    const A = g.box('bigbtn jelly now', 28, 93, a), B = g.box('bigbtn jelly later', 72, 93, b);
    popIn(A, 250); popIn(B, 250); g.tell(line);
    const c = await g.choose([A, B]);
    pop(c); popOut(A, 200); popOut(B, 200);
    return c === A;
  };
  for (let r = 0; r < 3; r++) {
    const pairs = r === 0 ? 2 : 3, cols = pairs === 2 ? 2 : 3;
    const faces = shuffle(FACES).slice(0, pairs), deck = shuffle([...faces, ...faces]);
    const cards = deck.map((face, i) => {
      const c = el('div', 'box mcard open', field, `<div class="in"><div class="f"></div><div class="b"><img src="${ASSET}${face}.webp" alt=""></div></div>`);
      const col = i % cols, rw = (i / cols) | 0;
      c.style.left = `calc(50% + var(--u) * ${(col - (cols - 1) / 2) * 29})`;
      c.style.top = `calc(56% + var(--u) * ${(rw - 0.5) * 33})`;
      c.face = face; popIn(c, 250 + i * 50);
      return c;
    });
    Sound.gliss();
    g.tell(r === 0 ? 'Look! Where are our friends hiding?' : 'New cards. Look carefully!');
    await g.wait(look);
    cards.forEach(c => c.classList.remove('open')); Sound.flip();
    await g.wait(300);
    // self-check before playing
    let looks = 0;
    while (looks < 2) {
      const ready = await ask('<i>👍</i>I know', '<i>👀</i>Look', looks ? 'And now? Do you know, or look once more?' : 'Ask your brain: do I know where they are? Thumb up if you know. Eyes to look again.');
      if (ready) break;
      looks++;
      cards.forEach(c => c.classList.add('open')); Sound.flip(); g.emote('🧠', car);
      g.tell('Good thinking! You knew you needed another look.');
      await g.wait(1900);
      cards.forEach(c => c.classList.remove('open')); Sound.flip();
      await g.wait(250);
    }
    g.tell('Find two that match!');
    let open = [], found = 0, misses = 0;
    while (found < pairs) {
      const avail = cards.filter(c => !c.done && !open.includes(c));
      g.hint(open.length ? avail.find(c => c.face === open[0].face) : avail[0]);
      const c = await g.choose(avail);
      c.classList.add('open'); Sound.flip(); open.push(c);
      if (open.length < 2) continue;
      g.hint(null);
      await g.wait(420);
      if (open[0].face === open[1].face) {
        open.forEach(x => { x.done = true; x.classList.add('done'); FX.at(x, { n: 10 }); });
        Sound.star(); found++;
      } else {
        misses++; Sound.oops(); g.emote('🤔', car);
        if (misses === 1) g.tell('Hmm. Stop and think. Where did you see it?');
        await g.wait(650);
        open.forEach(x => x.classList.remove('open')); Sound.flip();
      }
      open = [];
    }
    g.yay(car); pop(car);
    await g.star();
    if (r < 2) {
      // self-check after playing: her answer sets up the next round
      const easy = await ask('<i>😀</i>Easy', '<i>😵</i>Tricky', 'Ask your brain: was that easy, or tricky?');
      look = easy ? 1300 : 3200;
      g.tell(easy ? 'Easy! Then a quicker look next time.' : 'Tricky! Then we take a longer look next time. Good plan.');
      await g.wait(500);
    }
    cards.forEach(c => popOut(c));
    await g.wait(250);
  }
  await g.say('You asked your own brain what it knows, and what would help. So clever!');
};

/* 7. GEOPOLITICS — three kingdoms trade what they have, share treasure fairly, and build together. */
Games.geo = async g => {
  const K = [
    { name: 'Apple Kingdom', icon: '🍎', goods: 'apples', part: '🌲', x: 27, y: 25, hue: 0 },
    { name: 'Fish Kingdom', icon: '🐟', goods: 'fish', part: '🧱', x: 72, y: 46, hue: 150 },
    { name: 'Corn Kingdom', icon: '🌽', goods: 'corn', part: '🔨', x: 29, y: 72, hue: 265 }
  ];
  const svg = svgLayer();
  K.forEach((k, i) => {
    k.el = g.box('island', k.x, k.y, `<img src="${ASSET}castle.webp" alt="" style="filter:hue-rotate(${k.hue}deg)"><div class="goods">${k.icon}${k.icon}${k.icon}</div><div class="mood"></div>`);
    k.el.k = k; k.mood = $('.mood', k.el); popIn(k.el, 350 + i * 100);
  });
  const face = (k, f) => { k.mood.textContent = f; if (f) pop(k.mood); };
  const link = (a, b) => { const l = svg.line([a.x, a.y + 4], [b.x, b.y + 4]); l.style.cssText = 'stroke:url(#rb);stroke-width:calc(var(--u)*2.6);opacity:.95'; tween(l, [{ opacity: 0 }, { opacity: 0.95 }], 400, 'ease-out'); };
  Sound.gliss();

  // trade
  let told = false;
  for (const [n, v] of shuffle([[1, 0], [2, 1], [0, 2]]).slice(0, 2)) {
    const needy = K[n], giver = K[v];
    const want = el('div', 'want', needy.el, giver.icon); popIn(want); Sound.pop(); face(needy, '😢');
    g.tell(`The ${needy.name} has no ${giver.goods}. Who can help? Tap the kingdom that has ${giver.goods}!`);
    while (true) {
      g.hint(giver.el);
      const c = await g.choose(K.map(k => k.el));
      if (c === giver.el) break;
      Sound.oops(); shake(c);
      g.tell(c === needy.el ? `They are the ones who need ${giver.goods}. Who has some?` : `That kingdom has ${c.k.goods}. Find the ${giver.goods}!`);
    }
    g.hint(null);
    const boat = g.obj(`⛵<b>${giver.icon}</b>`, giver.x, giver.y + 6, 12, 'boat');
    Sound.whoosh();
    await g.guard(moveTo(boat, needy.x, needy.y + 6, 900, 'ease-in-out'));
    want.remove(); $('.goods', needy.el).append(giver.icon); pop(needy.el); FX.hearts(needy.el); Sound.coin(); face(needy, '😊');
    g.tell(told ? 'And a gift goes back. Everyone gets something!' : `Thank you! Now they send ${needy.goods} back. That is trading!`); told = true;
    $('b', boat).textContent = needy.icon; Sound.whoosh();
    await g.guard(moveTo(boat, giver.x, giver.y + 6, 800, 'ease-in-out'));
    $('.goods', giver.el).append(needy.icon); pop(giver.el); FX.hearts(giver.el); Sound.coin(); face(giver, '😊');
    popOut(boat);
  }
  await g.star();
  K.forEach(k => face(k, ''));

  // share fairly: six gems, three kingdoms
  const pile = g.box('pile', 52, 50, '');
  popIn(pile); Sound.sparkle();
  g.tell('Treasure! Six gems, and every kingdom wants them. Tap a kingdom to give it a gem.');
  let guided = false;
  while (true) {
    pile.textContent = '💎'.repeat(6);
    K.forEach(k => { k.gems = 0; face(k, ''); });
    let left = 6;
    while (left > 0) {
      const fewest = K.slice().sort((a, b) => a.gems - b.gems)[0];
      g.hint(fewest.el);
      const c = await g.choose(K.map(k => k.el)), k = c.k;
      if (guided && k.gems >= 2) { Sound.oops(); shake(c); g.tell('They have two already. Who has fewer?'); continue; }
      left--; k.gems++; pile.textContent = '💎'.repeat(left);
      const gem = g.obj('💎', 52, 50, 8);
      Sound.coin(); moveTo(gem, k.x, k.y - 4, 380, 'ease-in-out', 6).then(() => { gem.remove(); face(k, '💎'.repeat(k.gems)); });
      await g.wait(200);
    }
    g.hint(null); await g.wait(450);
    if (K.every(k => k.gems === 2)) break;
    Sound.oops();
    K.forEach(k => { if (k.gems < 2) { face(k, k.gems ? '😢' : '😭'); shake(k.el); } });
    await g.say('Oh! That is not fair. Some kingdoms are sad. Let us share again, the same for everyone.');
    guided = true;
  }
  K.forEach(k => { face(k, '😊'); FX.hearts(k.el); pop(k.el); }); Sound.win(); popOut(pile);
  g.tell('Two, two and two. Fair! Everyone is happy.');
  await g.star();
  await g.wait(900);

  // build together
  K.forEach(k => face(k, ''));
  const storm = g.obj('⛈️', 52, 48, 22); popIn(storm); Sound.whoosh(); K.forEach(k => shake(k.el));
  g.tell('A storm broke all the bridges! No kingdom can fix them alone. Tap each kingdom to bring its piece.');
  K.forEach(k => { const w = el('div', 'want part', k.el, k.part); popIn(w); k.partEl = w; });
  let todo = K.slice(), built = 0;
  while (todo.length) {
    g.hint(todo[0].el);
    const c = await g.choose(todo.map(k => k.el)), k = c.k;
    todo = todo.filter(x => x !== k); k.partEl.remove();
    const p = g.obj(k.part, k.x, k.y, 10);
    Sound.pop(); await g.guard(moveTo(p, 52, 48, 420, 'ease-in-out', 8));
    p.remove(); built++; Sound.note(built * 2); FX.at(storm, { n: 10 });
    if (built === 1) { storm.textContent = '🌧️'; g.tell('One piece. Not enough yet!'); }
    if (built === 2) { storm.textContent = '🌤️'; link(K[0], K[1]); }
    if (built === 3) { storm.textContent = '🌈'; link(K[1], K[2]); link(K[2], K[0]); }
    pop(storm);
  }
  g.hint(null);
  K.forEach(k => { face(k, '😊'); pop(k.el); FX.at(k.el, { n: 14 }); }); Sound.win(); FX.confetti(40);
  await g.star();
  await g.say('Together they built what no one could build alone.');
};

/* 8. EPIGENETICS — twin roses from the same seed: care flips the sleeping switches on,
   bad things flip them off again. Then the same switches, on a girl. */
Games.epi = async g => {
  const sw = g.box('switches', 50, 20, '<i class="sw"></i><i class="sw"></i><i class="sw"></i><i class="sw"></i>');
  const S = $$('.sw', sw);
  const grey = (node, k) => { node.style.filter = `grayscale(${k}) brightness(${1 - k * 0.1})`; };
  const roseA = g.pet(g.spr('rose', 42, 58, 36, 'grow'));
  const roseB = g.spr('rose', 85, 42, 36, 'grow'); roseB.style.scale = 0.42; grey(roseB, 1);
  const shade = g.obj('☁️', 85, 30, 13);
  const same = g.obj('🌱', 66, 40, 8);

  async function round(target, goods, bads, badRate, line) {
    let lit = 0, warned = false, n = 0, risers = [];
    const show = () => { S.forEach((s, i) => s.classList.toggle('on', i < lit)); grey(target, 1 - lit / 4); target.style.scale = 0.86 + lit * 0.045; };
    show(); g.tell(line);
    await new Promise((done, fail) => {
      g.guard(new Promise(() => { })).catch(fail); // leave cleanly if the player goes home
      let stop = () => { };
      const spawn = () => {
        if (lit >= 4 || risers.length > 6) return;
        const good = bads.length === 0 || n < 2 || Math.random() > badRate; n++;
        const it = g.obj(pick(good ? goods : bads), rnd(10, 90), 96, 12, 'riser tapme');
        it.good = good; risers.push(it);
        const a = it.animate([{ top: '96%', translate: '0 0' }, { top: '55%', translate: '14% 0' }, { top: '8%', translate: '-10% 0' }], { duration: Math.max(60, T(rnd(4600, 6200))), easing: 'linear' });
        a.finished.then(() => { risers = risers.filter(x => x !== it); it.remove(); }).catch(() => { });
        it.addEventListener('pointerdown', e => {
          e.preventDefault(); if (it.used || lit >= 4) return; it.used = true;
          risers = risers.filter(x => x !== it); freeze(it); it.classList.remove('tapme');
          const [tx, ty] = posOf(target);
          if (!it.good) { // a bad thing flips a switch back OFF
            Sound.oops();
            moveTo(it, tx, ty, 320, 'ease-in').then(() => {
              popOut(it, 200); shake(target);
              if (lit > 0) { lit--; show(); }
              if (!warned) { warned = true; g.tell('Oh! That switched one off. Good things switch it back on.'); }
            });
            return;
          }
          Sound.pop(); FX.at(it, { n: 8 });
          moveTo(it, tx, ty, 320, 'ease-in').then(() => {
            it.remove(); if (lit >= 4) return;
            lit++; show(); Sound.note(lit * 2); FX.at(target, { n: 12 }); pop(S[lit - 1]);
            if (lit === 4) { stop(); done(); }
          });
        }, { once: true });
      };
      spawn();
      stop = g.every(700, spawn);
      g.hint(() => risers.find(r => r.good && !r.used));
    });
    g.hint(null);
    risers.forEach(r => popOut(r));
    target.style.filter = 'drop-shadow(0 0 14px #fff3a0)'; target.style.scale = 1.06;
    g.yay(target); FX.confetti(30);
    await g.star();
  }

  await round(roseA, ['☀️', '💧', '💗'], [], 0, 'Two roses from the same seed, both asleep. Give this one sun, water and love!');
  pop(roseB); pop(same); shake(shade);
  await g.say('Look at her twin in the shade. The very same seed, but no sun and no water, so her switches stay asleep.');
  // now wake the twin
  popOut(shade); popOut(same);
  moveTo(roseA, 14, 40, 500); roseA.style.scale = 0.42;
  moveTo(roseB, 50, 58, 500);
  await round(roseB, ['☀️', '💧', '💗'], ['🗑️', '🔥', '⛈️'], 0.4, 'Now wake the twin! But careful: bad things switch her off again.');
  g.tell('Both bloom now. Same seeds, and care made the difference!');
  await g.wait(1300);
  // the same switches, in a girl
  moveTo(roseB, 86, 40, 500); roseB.style.scale = 0.42;
  const girl = g.pet(g.spr('princess', 50, 58, 38, 'grow')); popIn(girl);
  await round(girl, ['🥦', '🍎', '😴', '🤸', '🤗', '💧'], ['🍭', '📺', '🍟'], 0.4,
    'You have tiny switches inside you too! What helps a girl grow strong?');
  await g.say('Good food, sleep, play and hugs switch on the helpers inside you.');
};

/* CLEVER PARTY — "what would you do?" Each idea comes back as a little situation to act on. */
Games.party = async g => {
  const car = g.pet(g.spr('carousel', 50, 20, 24));
  const qs = shuffle(WORDS).slice(0, 6);
  for (let i = 0; i < qs.length; i++) {
    const w = qs[i], q = w.quiz;
    const friend = g.spr(w.host, 50, 46, 22); popIn(friend, 250); Sound.gliss();
    const flip = Math.random() < 0.5;
    const mkc = (o, x, good) => { const c = g.box('card act', x, 78, o[0]); c.good = good; c.line = o[1]; popIn(c, 300); return c; };
    const good = mkc(q.good, flip ? 72 : 28, true), bad = mkc(q.bad, flip ? 28 : 72, false);
    g.tell(`${q.q} ${flip ? q.bad[1] : q.good[1]} Or, ${(flip ? q.good[1] : q.bad[1]).toLowerCase()}`);
    let live = [good, bad];
    while (true) {
      g.hint(live.length === 1 ? good : null);
      const c = await g.choose(live);
      if (c.good) break;
      Sound.oops(); shake(c); shake(friend); g.emote('😟', friend); c.classList.add('dim'); live = [good];
      g.tell('Hmm, that would not help. Try the other one!');
    }
    g.hint(null); good.classList.add('right'); g.yay(good); g.emote('💖', friend); pop(friend); pop(car);
    if (i % 2 === 1) await g.star();
    await g.say(q.why);
    popOut(good); popOut(bad); popOut(friend);
    await g.wait(150);
  }
  FX.confetti(120); Sound.bigWin();
  await g.say('You know what to do! What a clever superstar!');
};
