/* Rainbow Rose — the eight mini-games, one per magic word, plus the Word Party quiz.
   Each is three short rounds: introduce the idea, repeat it, then add one twist.
   Nothing can be lost; a wrong tap gets a gentle nudge and another try. */
const Games = {};

/* 1. NEUROPLASTICITY — the same star path, practised three times, grows thick and fast. */
Games.neuro = async g => {
  const pts = [[36, 63], [62, 53], [38, 41], [64, 30]], start = [15, 73], goal = [84, 19];
  const svg = svgLayer();
  const brain = g.obj('🧠', 17, 22, 12, 'brain');
  const carrot = g.obj('🥕', goal[0], goal[1], 13, 'float');
  const stars = pts.map(([x, y]) => g.box('pstar', x, y));
  const bunny = g.spr('bunny', start[0], start[1], 31);
  const lines = [];
  const STYLE = [
    'stroke:#fff;stroke-width:calc(var(--u)*1);stroke-dasharray:calc(var(--u)*1.5) calc(var(--u)*3);opacity:.85',
    'stroke:#ff8fc7;stroke-width:calc(var(--u)*2.6);opacity:1',
    'stroke:url(#rb);stroke-width:calc(var(--u)*4.6);opacity:1;filter:drop-shadow(0 0 6px #fff)'
  ];
  const LINES = [
    ['Tap the glowing stars to make a path for Bunny!', 'Bunny made it! But the path is thin and wobbly.'],
    ['Let us practice again. Practice makes the path stronger!', 'Faster! The path is growing thick.'],
    ['One more time. Go, go, go!', 'Zoom! Practice made a super strong path in Bunny\'s brain!']
  ];
  const seg = (r, i, a, b) => {
    if (!lines[i]) { lines[i] = svg.line(a, b); tween(lines[i], [{ opacity: 0 }, { opacity: 1 }], 300, 'ease-out'); }
    lines[i].style.cssText = STYLE[r];
  };
  for (let r = 0; r < 3; r++) {
    stars.forEach(s => s.classList.remove('lit'));
    await g.say(LINES[r][0]);
    let prev = start;
    for (let i = 0; i < pts.length; i++) {
      stars[i].classList.add('next'); g.hint(stars[i]);
      await g.tap(stars[i]);
      stars[i].classList.remove('next'); stars[i].classList.add('lit');
      Sound.note(i + r * 2); FX.at(stars[i], { n: 10 }); pop(stars[i]);
      seg(r, i, prev, pts[i]); prev = pts[i];
    }
    g.hint(null);
    seg(r, pts.length, prev, goal);
    await g.wait(250);
    const hopMs = [640, 400, 190][r];
    for (const p of [...pts, [goal[0] - 9, goal[1] + 5]]) {
      Sound.boing();
      await g.guard(moveTo(bunny, p[0], p[1] - 4, hopMs, 'ease-in-out', r === 0 ? 8 : 5));
      if (r === 0) await g.wait(140);
    }
    g.yay(carrot); await g.guard(tween(carrot, [{ scale: 1 }, { scale: 0 }], 300, 'ease-in')); carrot.style.scale = 0;
    brain.style.scale = 1 + (r + 1) * 0.28;
    brain.style.filter = `drop-shadow(0 0 ${6 + r * 6}px #fff3a0)`;
    await g.star();
    await g.say(LINES[r][1]);
    if (r < 2) {
      await g.guard(tween(bunny, [{ opacity: 1 }, { opacity: 0 }], 200, 'ease-in'));
      bunny.style.left = start[0] + '%'; bunny.style.top = start[1] + '%';
      carrot.style.scale = '';
      popIn(bunny); popIn(carrot);
    }
  }
};

/* 2. FINANCIAL EDUCATION — earn five coins, spend two on a balloon, save three. */
Games.fin = async g => {
  const piggy = g.spr('piggy', 23, 33, 30);
  const tray = g.box('tray', 50, 77);
  const slots = [0, 1, 2, 3, 4].map(() => el('div', 'slot', tray));
  const slotPos = i => posOf(slots[i]);
  popIn(tray);

  // earn
  await g.say('Piggy helped at the fair, and coins are falling! Tap five coins to earn them.');
  let falling = [];
  for (let i = 0; i < 7; i++) {
    const c = el('div', 'coin', field);
    c.style.left = 10 + i * 13.3 + rnd(-3, 3) + '%'; c.style.top = '-8%';
    c.animate([{ top: '-8%' }, { top: '70%' }], { duration: Math.max(60, T(rnd(4800, 7200))), delay: T(i * 420 * Math.random() * 2), iterations: Infinity, easing: 'linear' });
    falling.push(c);
  }
  const coins = [];
  g.hint(() => falling[0]);
  while (coins.length < 5) {
    const c = await g.choose(falling);
    falling = falling.filter(x => x !== c);
    freeze(c); Sound.coin(); FX.at(c, { n: 8, colors: ['#ffd84a', '#fff'] });
    const [x, y] = slotPos(coins.length);
    coins.push(c);
    moveTo(c, x, y, 420);
    g.tell(String(coins.length), { rate: 1.05 });
    await g.wait(260);
  }
  g.hint(null);
  falling.forEach(c => popOut(c));
  await g.wait(400);
  await g.star();
  await g.say('You earned five coins! We earn money by working and helping.');

  // spend
  const shop = g.box('shopstall', 71, 29,
    '<div class="awn"></div><div class="desk"><span class="ware">🎈</span><span class="price"><i class="coin mini"></i><i class="coin mini"></i></span></div>');
  popIn(shop); Sound.gliss();
  await g.say('Here is the balloon shop. A balloon costs two coins. Tap two coins to pay!');
  for (let n = 1; n <= 2; n++) {
    g.hint(coins[coins.length - 1]);
    const c = await g.choose(coins);
    coins.splice(coins.indexOf(c), 1);
    Sound.coin();
    await g.guard(moveTo(c, 71, 33, 450));
    popOut(c);
    await g.count(n);
  }
  g.hint(null);
  const ware = $('.ware', shop), [bx, by] = posOf(ware);
  ware.style.visibility = 'hidden';
  const balloon = g.obj('🎈', bx, by, 11);
  g.yay(shop);
  await g.guard(moveTo(balloon, 30, 12, 800, 'ease-in-out', 6));
  balloon.classList.add('float');
  await g.star();
  await g.say('You spent two coins. Piggy loves the balloon! Three coins are left.');

  // save
  popOut(shop);
  const jar = g.box('jar', 72, 40, '');
  popIn(jar);
  await g.say('Let us save the other coins in the jar, for something special later.');
  let saved = 0;
  while (coins.length) {
    g.hint(coins[0]);
    const c = await g.choose(coins);
    coins.splice(coins.indexOf(c), 1);
    await g.guard(moveTo(c, 72, 41, 450, 'ease-in', 10));
    c.remove(); saved++; Sound.coin(); pop(jar);
    jar.style.setProperty('--fill', saved * 30 + '%');
    await g.count(saved);
  }
  g.hint(null);
  jar.textContent = '🎁'; g.yay(jar); FX.hearts(jar);
  await g.star();
  await g.say('Saving means keeping money for later. One day it becomes something big!');
};

/* 3. DECISION-MAKING — stop, think, choose. */
Games.decide = async g => {
  const POOL = [
    { scene: '🌧️', q: 'It is raining! What should Princess take?', good: '☂️', bad: ['🕶️', '🍦'], yay: 'The umbrella keeps her dry. Good choice!' },
    { scene: '🌙', q: 'It is night time. What does Princess need?', good: '🛏️', bad: ['🥁', '⚽'], yay: 'A cosy bed for sleeping. Good choice!' },
    { scene: '❄️', q: 'It is snowing! What should Princess wear?', good: '🧥', bad: ['👙', '🕶️'], yay: 'A warm coat for the snow. Good choice!' },
    { scene: '☀️', q: 'The sun is very hot! What should Princess take?', good: '👒', bad: ['🧣', '🧤'], yay: 'A hat keeps the sun away. Good choice!' },
    { scene: '🍽️', q: 'Princess is hungry. What is good to eat?', good: '🍎', bad: ['🧦', '👟'], yay: 'A yummy apple. Good choice!' }
  ];
  const pool = shuffle(POOL).slice(0, 3);
  g.spr('princess', 22, 31, 32);
  const pane = g.box('windowpane', 68, 29, '');
  const lamps = g.box('lamps', 50, 52, '<i class="lamp" style="--c:#ff5a4d"></i><i class="lamp" style="--c:#ffc531"></i><i class="lamp" style="--c:#22c58b"></i>');
  const L = $$('.lamp', lamps), WORDS3 = ['Stop.', 'Think.', 'Choose!'];
  for (let r = 0; r < 3; r++) {
    const sc = pool[r];
    pane.textContent = sc.scene; pop(pane); Sound.gliss();
    await g.say(sc.q);
    for (let i = 0; i < 3; i++) { L[i].classList.add('on'); Sound.note(i * 2); await g.say(WORDS3[i], { rate: 1 }); }
    const opts = shuffle([sc.good, ...sc.bad.slice(0, r < 2 ? 1 : 2)]);
    const xs = opts.length === 2 ? [30, 70] : [18, 50, 82];
    const cards = opts.map((o, i) => { const c = g.box('card', xs[i], 70, o); c.good = o === sc.good; popIn(c); return c; });
    Sound.pop();
    let live = cards.slice();
    while (true) {
      g.hint(cards.find(c => c.good));
      const c = await g.choose(live);
      if (c.good) {
        g.hint(null); c.classList.add('right'); g.yay(c);
        await g.guard(moveTo(c, 34, 36, 500, 'ease-in-out', 8));
        break;
      }
      Sound.oops(); shake(c); c.classList.add('dim'); live = live.filter(x => x !== c);
      await g.say('Hmm, would that help? Let us think again.');
    }
    await g.star();
    await g.say(sc.yay);
    cards.forEach(c => popOut(c)); L.forEach(l => l.classList.remove('on'));
    await g.wait(300);
  }
};

/* 4. PROCRASTINATION — "later" makes the mess bigger; "now" (one toy at a time) earns playtime. */
Games.pro = async g => {
  const TOYS = ['🐚', '🧸', '📚', '🧦', '👟', '🎀', '🧩', '⚽', '🎈', '🥄'];
  g.spr('mermaid', 24, 29, 31);
  const basket = g.obj('🧺', 83, 75, 17);
  let items = [];
  const drop = n => {
    for (let i = 0; i < n; i++) {
      const it = g.obj(pick(TOYS), rnd(10, 66), rnd(50, 77), 11);
      tween(it, [{ translate: '0 -300%', opacity: 0 }, { translate: '0 0', opacity: 1 }], 500, 'cubic-bezier(.3,1.4,.5,1)', { delay: T(i * 70) });
      items.push(it);
    }
    Sound.boing();
  };
  const tidy = it => {
    items = items.filter(x => x !== it);
    Sound.pop(); FX.at(it, { n: 6 });
    moveTo(it, 83, 73, 420, 'ease-in', 8).then(() => { it.remove(); pop(basket); });
  };

  drop(4);
  const nowBtn = g.box('bigbtn jelly now', 68, 20, '<i>⭐</i>Now!');
  const laterBtn = g.box('bigbtn jelly later', 68, 36, '<i>😴</i>Later');
  await g.say('Oh no, Mermaid\'s room is messy! Tidy up now, or later? Tap the star for now. Tap the sleepy face for later.');
  let laters = 0;
  while (true) {
    g.hint(nowBtn);
    const c = await g.choose(laterBtn.isConnected ? [nowBtn, laterBtn] : [nowBtn]);
    if (c === nowBtn) break;
    laters++; Sound.yawn(); drop(2);
    if (laters >= 2) popOut(laterBtn);
    await g.say(laters === 1 ? 'Later made the mess bigger! Let us try now.' : 'Uh oh, even bigger! Let us do it now.');
  }
  popOut(nowBtn); if (laterBtn.isConnected) popOut(laterBtn);
  Sound.gliss();
  await g.say('Yes, now! Tap the toys to put them away.');
  while (items.length) { g.hint(() => items[0]); tidy(await g.choose(items)); }
  g.hint(null); await g.wait(500);
  await g.star();
  await g.say('All tidy! That was quick.');

  drop(8);
  await g.say('Wow, so many! It looks too big. Just start with one.');
  g.hint(() => items[0]);
  tidy(await g.choose(items));
  const fish = g.obj('🐠', 88, 50, 12); popIn(fish); Sound.bubble();
  await g.say('Great start! Starting is the hardest part. Here comes a helper!');
  while (items.length) {
    g.hint(() => items[0]);
    tidy(await g.choose(items));
    if (items.length) {
      const other = items[0], [x, y] = posOf(other);
      items = items.filter(i => i !== other);
      moveTo(fish, x, y, 300).then(() => { Sound.bubble(); FX.at(other, { n: 6 }); moveTo(other, 83, 73, 400, 'ease-in', 8).then(() => { other.remove(); pop(basket); }); });
    }
  }
  g.hint(null); await g.wait(600);
  popOut(fish, 400);
  await g.star();
  await g.say('Finished! Little by little, the big job is done.');

  await g.say('We did it now, so now it is play time! Pop the bubbles!');
  let bubs = [];
  for (let i = 0; i < 9; i++) {
    const b = el('div', 'bub', field);
    b.style.left = 8 + i * 10.5 + '%'; b.style.top = '86%';
    b.animate([{ top: '86%', translate: '0 0' }, { top: '45%', translate: '18% 0' }, { top: '4%', translate: '-18% 0' }],
      { duration: Math.max(60, T(rnd(4200, 6500))), delay: T(rnd(0, 1800)), iterations: Infinity, easing: 'linear' });
    bubs.push(b);
  }
  g.hint(() => bubs[0]);
  let popped = 0;
  while (popped < 7) {
    const b = await g.choose(bubs);
    bubs = bubs.filter(x => x !== b);
    Sound.bubble(); FX.at(b, { n: 12, kind: 'dot', colors: ['#fff', '#bfe9ff', '#ff8fc7'] }); b.remove(); popped++;
  }
  g.hint(null); bubs.forEach(b => popOut(b));
  await g.star();
};

/* 5. COGNITIVE BIAS — big is not always more, long is not always more: look before you guess. */
Games.bias = async g => {
  g.spr('kitty', 23, 27, 29);
  const gift = (kind, x, y, s) => {
    const b = g.box('gift ' + kind, x, y, '<div class="loot"></div><div class="body"></div><div class="lid"></div>');
    b.style.setProperty('--s', s); popIn(b); return b;
  };
  const open = (b, n) => {
    if (b.classList.contains('open')) return;
    b.classList.add('open'); Sound.pop();
    $('.loot', b).innerHTML = Array.from({ length: n }, (_, i) => `<span style="animation-delay:${i * 0.08}s">🍬</span>`).join('');
  };

  // the trick
  let swap = Math.random() < 0.5;
  const big = gift('fancy', swap ? 70 : 30, 62, 30), small = gift('plain', swap ? 28 : 72, 67, 15);
  await g.say('Kitty has two boxes. Which one has more sweets? Tap one!');
  const first = await g.choose([big, small]);
  await g.wait(200); open(big, 1); await g.wait(500); open(small, 5); Sound.gliss();
  await g.wait(700);
  await g.say(first === big
    ? 'Surprise! The big box has only one. Your brain guessed that big means more. That is a brain trick!'
    : 'Wow, you were not tricked! Big does not always mean more.');
  await g.star();
  popOut(big); popOut(small); await g.wait(350);

  // look first
  swap = Math.random() < 0.5;
  const gold = gift('gold', swap ? 72 : 28, 66, 22), plain = gift('plain', swap ? 28 : 72, 66, 22);
  await g.say('This time, look first! Tap each box to peek inside.');
  let closed = [gold, plain];
  while (closed.length) {
    g.hint(closed[0]);
    const b = await g.choose(closed);
    closed = closed.filter(x => x !== b);
    open(b, b === gold ? 2 : 6);
    await g.say(b === gold ? 'Two sweets.' : 'Six sweets!');
  }
  await g.say('Now, which box has more sweets?');
  while (true) {
    g.hint(plain);
    const b = await g.choose([gold, plain]);
    if (b === plain) break;
    Sound.oops(); shake(gold);
    await g.say('The shiny box has only two. Look again!');
  }
  g.hint(null); g.yay(plain);
  await g.star();
  await g.say('Yes! You looked carefully, so your brain was not tricked.');
  popOut(gold); popOut(plain); await g.wait(350);

  // long row, short row
  const rowA = g.box('rowhit', 50, 50), rowB = g.box('rowhit', 50, 68);
  const A = [14, 38, 62, 86].map(x => g.obj('🎈', x, 50, 9.5));
  const B = [0, 1, 2, 3, 4, 5].map(i => g.obj('🎈', 31 + i * 7.6, 68, 9.5));
  [...A, ...B].forEach((b, i) => popIn(b, 300 + i * 40));
  await g.say('Last trick! Which row has more balloons? Tap a row.');
  g.hint(rowB);
  const row = await g.choose([rowA, rowB]);
  g.hint(null);
  await g.say('Let us count to check!');
  for (let i = 0; i < A.length; i++) { pop(A[i]); await g.count(i + 1); }
  await g.wait(250);
  for (let i = 0; i < B.length; i++) { pop(B[i]); await g.count(i + 1); }
  rowB.classList.add('best'); g.yay(rowB);
  await g.star();
  await g.say(row === rowA ? 'Six is more than four! The long row tricked our eyes.' : 'Six is more than four! You looked carefully.');
};

/* 6. METACOGNITION — a memory game that keeps asking "how did you remember?" */
Games.meta = async g => {
  const car = g.spr('carousel', 50, 22, 22);
  const think = g.obj('🤔', 72, 16, 10); think.style.opacity = 0;
  const FACES = ['bunny', 'kitty', 'piggy', 'mermaid', 'princess', 'castle', 'rose'];
  const START = ['Look carefully! Remember where our friends are.', 'More cards now. Look, and remember.', 'Last one. Use your thinking!'];
  const END = ['You found them! How did you remember?', 'You looked, and you remembered. You are thinking about your thinking!', 'Your brain watched itself think. So clever!'];
  for (let r = 0; r < 3; r++) {
    const pairs = r === 0 ? 2 : 3, cols = pairs === 2 ? 2 : 3;
    const faces = shuffle(FACES).slice(0, pairs), deck = shuffle([...faces, ...faces]);
    const cards = deck.map((face, i) => {
      const c = el('div', 'box mcard open', field, `<div class="in"><div class="f"></div><div class="b"><img src="${ASSET}${face}.webp" alt=""></div></div>`);
      const col = i % cols, rw = (i / cols) | 0;
      c.style.left = `calc(50% + var(--u) * ${(col - (cols - 1) / 2) * 29})`;
      c.style.top = `calc(58% + var(--u) * ${(rw - 0.5) * 33})`;
      c.face = face; popIn(c, 300 + i * 60);
      return c;
    });
    Sound.gliss();
    await g.say(START[r]);
    await g.wait(r === 0 ? 1500 : 2400);
    cards.forEach(c => c.classList.remove('open')); Sound.flip();
    await g.wait(450);
    if (r === 0) g.tell('Now find two that match!');
    let open = [], found = 0, misses = 0;
    while (found < pairs) {
      const avail = cards.filter(c => !c.done && !open.includes(c));
      g.hint(open.length ? avail.find(c => c.face === open[0].face) : avail[0]);
      const c = await g.choose(avail);
      c.classList.add('open'); Sound.flip(); open.push(c);
      if (open.length < 2) continue;
      g.hint(null);
      await g.wait(520);
      if (open[0].face === open[1].face) {
        open.forEach(x => { x.done = true; x.classList.add('done'); FX.at(x, { n: 10 }); });
        Sound.star(); found++; think.style.opacity = 0;
      } else {
        misses++; Sound.oops(); think.style.opacity = 1; pop(think);
        if (misses === 1) await g.say('Hmm. Stop and think. Where did you see it?'); else await g.wait(650);
        open.forEach(x => x.classList.remove('open')); Sound.flip();
      }
      open = [];
    }
    g.yay(car); pop(car);
    await g.star();
    await g.say(END[r]);
    cards.forEach(c => popOut(c));
    await g.wait(350);
  }
};

/* 7. GEOPOLITICS — three kingdoms, each with something the others need. */
Games.geo = async g => {
  const K = [
    { name: 'Apple Kingdom', icon: '🍎', goods: 'apples', x: 27, y: 27, hue: 0 },
    { name: 'Fish Kingdom', icon: '🐟', goods: 'fish', x: 72, y: 46, hue: 150 },
    { name: 'Corn Kingdom', icon: '🌽', goods: 'corn', x: 29, y: 68, hue: 265 }
  ];
  const svg = svgLayer();
  K.forEach((k, i) => {
    k.el = g.box('island', k.x, k.y, `<img src="${ASSET}castle.webp" alt="" style="filter:hue-rotate(${k.hue}deg)"><div class="goods">${k.icon}${k.icon}${k.icon}</div>`);
    k.el.k = k; popIn(k.el, 400 + i * 120);
  });
  Sound.gliss();
  await g.say('Three kingdoms. One grows apples. One catches fish. One grows corn.');
  const deals = shuffle([[1, 0], [2, 1], [0, 2]]);
  for (const [n, v] of deals) {
    const needy = K[n], giver = K[v];
    const want = el('div', 'want', needy.el, giver.icon); popIn(want); Sound.pop();
    await g.say(`The ${needy.name} has no ${giver.goods}. Who can share? Tap the kingdom with ${giver.goods}!`);
    while (true) {
      g.hint(giver.el);
      const c = await g.choose(K.map(k => k.el));
      if (c === giver.el) break;
      Sound.oops(); shake(c);
      await g.say(c === needy.el ? `They are the ones who need ${giver.goods}. Who has some?` : `That kingdom has ${c.k.goods}. Look for the ${giver.goods}!`);
    }
    g.hint(null);
    const boat = g.obj(`⛵<b>${giver.icon}</b>`, giver.x, giver.y + 6, 12, 'boat');
    Sound.whoosh(); popIn(boat, 250);
    await g.guard(moveTo(boat, needy.x, needy.y + 6, 1300, 'ease-in-out'));
    want.remove(); $('.goods', needy.el).append(giver.icon); pop(needy.el); FX.hearts(needy.el); Sound.coin();
    await g.say(`Thank you! The ${needy.name} sends ${needy.goods} back. That is trading!`);
    $('b', boat).textContent = needy.icon;
    Sound.whoosh();
    await g.guard(moveTo(boat, giver.x, giver.y + 6, 1100, 'ease-in-out'));
    $('.goods', giver.el).append(needy.icon); pop(giver.el); FX.hearts(giver.el); Sound.coin();
    popOut(boat);
    const l = svg.line([needy.x, needy.y + 4], [giver.x, giver.y + 4]);
    l.style.cssText = 'stroke:url(#rb);stroke-width:calc(var(--u)*2.4);stroke-dasharray:calc(var(--u)*1) calc(var(--u)*4);opacity:.95';
    await g.star();
  }
  K.forEach(k => { pop(k.el); FX.at(k.el, { n: 14 }); }); Sound.win();
  await g.say('Now every kingdom has everything. Sharing and trading makes everyone happy!');
};

/* 8. EPIGENETICS — good things flip the sleeping switches on; first for the rose, then for a girl. */
Games.epi = async g => {
  const sw = g.box('switches', 50, 20, '<i class="sw"></i><i class="sw"></i><i class="sw"></i><i class="sw"></i>');
  const S = $$('.sw', sw);
  const rose = g.spr('rose', 50, 56, 36, 'grow');
  const grey = (node, k) => { node.style.filter = `grayscale(${k}) brightness(${1 - k * 0.1})`; };

  async function round(target, goods, bads, badRate, line) {
    S.forEach(s => s.classList.remove('on')); grey(target, 1); target.style.scale = 0.86;
    await g.say(line);
    let lit = 0, warned = false, n = 0, risers = [];
    await new Promise((done, fail) => {
      g.guard(new Promise(() => { })).catch(fail); // leave cleanly if the player goes home
      const spawn = () => {
        if (lit >= 4 || risers.length > 6) return;
        const good = bads.length === 0 || n < 2 || Math.random() > badRate; n++;
        const it = g.obj(pick(good ? goods : bads), rnd(10, 90), 86, 12, 'riser tapme');
        it.good = good; risers.push(it);
        const a = it.animate([{ top: '86%', translate: '0 0' }, { top: '50%', translate: '14% 0' }, { top: '9%', translate: '-10% 0' }], { duration: Math.max(60, T(rnd(5200, 6800))), easing: 'linear' });
        a.finished.then(() => { risers = risers.filter(x => x !== it); it.remove(); }).catch(() => { });
        it.addEventListener('pointerdown', e => {
          e.preventDefault(); if (it.used || lit >= 4) return; it.used = true;
          risers = risers.filter(x => x !== it); freeze(it); it.classList.remove('tapme');
          if (!it.good) {
            Sound.oops(); shake(target); popOut(it, 350);
            if (!warned) { warned = true; g.tell('Oops, that does not help. Find the good things!'); }
            return;
          }
          Sound.pop(); FX.at(it, { n: 8 });
          const [tx, ty] = posOf(target);
          lit++; const mine = lit;
          moveTo(it, tx, ty, 380, 'ease-in').then(() => {
            it.remove(); S[mine - 1].classList.add('on'); Sound.note(mine * 2);
            grey(target, 1 - mine / 4); target.style.scale = 0.86 + mine * 0.045; FX.at(target, { n: 12 });
            if (mine === 4) done();
          });
        }, { once: true });
      };
      spawn();
      const stop = g.every(820, spawn);
      g.hint(() => risers.find(r => r.good && !r.used));
      const end = done; done = () => { stop(); end(); };
    });
    g.hint(null);
    risers.forEach(r => popOut(r));
    target.style.filter = 'drop-shadow(0 0 14px #fff3a0)'; target.style.scale = 1.08;
    g.yay(target); FX.confetti(30);
    await g.star();
  }

  await round(rose, ['☀️', '💧', '💗'], [], 0, 'The rose is grey and sleepy. Tap the sun, the water and the love to wake her switches!');
  await g.say('The switches are on! Look at her colours!');
  await round(rose, ['☀️', '💧', '💗'], ['🗑️', '🔥', '⛈️'], 0.45, 'Again! But careful. Some things do not help the rose.');
  await g.say('You chose the good things, and her switches are bright!');
  moveTo(rose, 85, 38, 600); rose.style.scale = 0.5;
  const girl = g.spr('princess', 50, 57, 38, 'grow'); popIn(girl);
  await round(girl, ['🥦', '🍎', '😴', '🤸', '🤗', '💧'], ['🍭', '📺', '🍟'], 0.4,
    'You have tiny switches inside you too! They are called genes. What helps a girl grow strong?');
  await g.say('Good food, sleep, play and hugs switch on your helpers!');
};

/* WORD PARTY — hear a word, find the friend who taught it. */
Games.party = async g => {
  const car = g.spr('carousel', 50, 22, 27);
  const tag = g.box('wordtag qword', 50, 45, '');
  const qs = shuffle(WORDS).slice(0, 6);
  for (let i = 0; i < qs.length; i++) {
    const w = qs[i];
    const opts = shuffle([w, ...shuffle(WORDS.filter(x => x !== w)).slice(0, 2)]);
    tag.textContent = w.word; tag.style.setProperty('--c', w.color);
    tag.style.fontSize = `calc(var(--u) * ${w.word.length > 16 ? 6 : 7.6})`;
    pop(tag); Sound.gliss(); pop(car);
    const cards = opts.map((o, k) => { const c = g.box('card', [18, 50, 82][k], 68, `<img src="${ASSET}${o.host}.webp" alt="">`); c.good = o === w; popIn(c, 300 + k * 80); return c; });
    await g.say(`Who taught us the word, ${w.word}?`);
    let live = cards.slice(), tries = 0;
    while (true) {
      g.hint(tries ? cards.find(c => c.good) : null);
      const c = await g.choose(live);
      if (c.good) { c.classList.add('right'); g.yay(c); break; }
      tries++; Sound.oops(); shake(c); c.classList.add('dim'); live = live.filter(x => x !== c);
      await g.say(w.clue);
    }
    g.hint(null);
    await g.say(`Yes! ${w.word}. ${w.meaning}`);
    if (i % 2 === 1) await g.star();
    cards.forEach(c => popOut(c));
    await g.wait(300);
  }
  FX.confetti(120); Sound.bigWin();
  await g.say('You remembered the magic words! What a superstar!');
};
