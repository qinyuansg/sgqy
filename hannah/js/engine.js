/* Hannah — The Little Wonder · engine: canvas, loop, input, scenes, save, particles */
(function () {
  'use strict';
  var H = window.H, U = H.U, TAU = U.TAU;

  // ------------------------------------------------------------------ save
  var SAVE_KEY = 'hannah.littlewonder.v1';
  function freshSave() {
    return {
      v: 1,
      opened: false,          // has the full opening been seen
      settings: { sound: true, music: true, voice: 'zh', subtitles: true, reduced: false },
      visits: {},             // world id → count
      found: {},              // animal friends discovered
      flowers: [],            // bloomed flowers {k:type, c:colour, d:drawingId?}
      drawings: [],           // child's doodles {id, pts, c, kind, w}
      melodies: [],           // arrays of pentatonic indices
      flights: [],            // flight path artworks {pts}
      stars: 0,
      constellations: [],     // {pts:[[x,y]..], links:[[a,b]..]}
      hannaStars: false,
      home: { items: [], outfit: 0, lights: false },
      book: [],               // chronological wonder-book entries {k, id, t, ...}
      secrets: {},            // discovered playful secrets
      blooms: 0,
      nextId: 1,
      sfix: 1                 // made after the sound was fixed (see Save.load)
    };
  }
  var Save = H.Save = {
    data: freshSave(),
    ok: true,
    _t: 0,
    load: function () {
      var raw = null;
      try { raw = window.localStorage.getItem(SAVE_KEY) || window.localStorage.getItem('han' + 'na.littlewonder.v1'); } catch (e) { Save.ok = false; }   // (second key: saves made before she was spelled Hannah)
      var hot = null;
      try { hot = window.claude && window.claude.hot && window.claude.hot.data; } catch (e2) { /* none */ }
      var d = null;
      if (raw) { try { d = JSON.parse(raw); } catch (e3) { d = null; } }
      if (!d && hot && hot.v) d = hot;
      if (d && d.v === 1) {
        var f = freshSave();
        // a save from before the sound was fixed may carry a "mute" that was only somebody hunting for the sound:
        // start audible once (the note button still turns it off)
        if (!d.sfix && d.settings) { d.settings.sound = true; d.settings.music = true; }
        for (var k in f) if (d[k] === undefined) d[k] = f[k];
        for (var s in f.settings) if (d.settings[s] === undefined) d.settings[s] = f.settings[s];
        for (var hk in f.home) if (d.home[hk] === undefined) d.home[hk] = f.home[hk];
        Save.data = d;
      }
      try {
        if (window.claude && window.claude.hot && window.claude.hot.snapshot) {
          window.claude.hot.snapshot(function () { return Save.data; });
        }
      } catch (e4) { /* optional */ }
      return Save.data;
    },
    // debounced write
    save: function () { Save._t = 0.6; },
    flush: function () {
      Save._t = 0;
      try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(Save.data)); } catch (e) { Save.ok = false; }
    },
    reset: function () {
      var keep = Save.data.settings;
      Save.data = freshSave();
      Save.data.settings = keep;
      Save.flush();
    },
    id: function () { return Save.data.nextId++; },
    // add a picture to the Wonder Book (never shows empty slots, only what exists)
    book: function (entry) {
      var b = Save.data.book;
      entry.t = Date.now();
      if (entry.uid) {
        for (var i = 0; i < b.length; i++) if (b[i].uid === entry.uid) return false;
      }
      b.push(entry);
      // keep the album varied: only the newest few of each repeatable kind are kept
      var cap = { flower: 12, draw: 24, flight: 6, melody: 8, constellation: 8, bloom: 6 }[entry.k], n = 0, j;
      if (cap) {
        for (j = b.length - 1; j >= 0; j--) if (b[j].k === entry.k && ++n > cap) b.splice(j, 1);
      }
      if (b.length > 90) b.splice(0, b.length - 90);
      Save.save();
      return true;
    },
    secret: function (id) {
      if (Save.data.secrets[id]) return false;
      Save.data.secrets[id] = 1; Save.save();
      return true;
    }
  };

  // ------------------------------------------------------------------ core
  var canvas, ctx;
  var G = H.G = {
    W: 390, H: 844, px: 1, cssScale: 1,
    t: 0, dt: 0, frameN: 0,
    scenes: {}, scene: null, sceneName: '',
    safe: { t: 0, b: 0 },
    quality: 1, lockQuality: false,
    paused: false, locked: false, idle: 0,
    timers: [], tweens: [],
    trans: null,
    wonderE: 0, wonderNeed: 12, bloomReady: false,
    params: {}
  };

  G.init = function () {
    canvas = G.canvas = document.getElementById('game');
    ctx = G.ctx = canvas.getContext('2d', { alpha: false });
    var q = window.location.search.slice(1).split('&');
    for (var i = 0; i < q.length; i++) { var kv = q[i].split('='); if (kv[0]) G.params[kv[0]] = decodeURIComponent(kv[1] || '1'); }
    if (G.params.q) { G.lockQuality = true; G.quality = parseFloat(G.params.q) || 1; }
    Save.load();
    if (G.params.rm) Save.data.settings.reduced = true;
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches && !Save.data.opened) {
        Save.data.settings.reduced = true;
      }
    } catch (e) { /* ignore */ }
    G.resize();
    window.addEventListener('resize', function () { G.resize(); });
    window.addEventListener('orientationchange', function () { setTimeout(G.resize, 250); });
    bindInput();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) G.pause(true); else G.pause(false);
    });
    window.addEventListener('pagehide', function () { Save.flush(); });
    last = performance.now();
    requestAnimationFrame(frame);
  };

  G.reduced = function () { return !!Save.data.settings.reduced; };

  // mode: undefined = automatic · 'swap' = full re-layout while the scene is being changed anyway
  G.resize = function (mode) {
    var cw = window.innerWidth || 390, ch = window.innerHeight || 844;
    var scale = Math.min(cw / 390, ch / 640);
    var vh = Math.min(ch / scale, 900);
    // While a scene is being played, small viewport changes (browser toolbars sliding away, a quality
    // change) must never rebuild it: a little gardener's flowers should not vanish. Keep the layout,
    // fit it into the window, and re-layout quietly at the next scene change.
    var keep = !!G.scene && !mode && G.H > 0 && Math.abs(vh - G.H) / G.H < .22;
    if (keep) { G.relayout = Math.abs(vh - G.H) > .5; vh = G.H; scale = Math.min(cw / 390, ch / vh); }
    else G.relayout = false;
    var oldPx = G.px;
    var dw = 390 * scale, dh = vh * scale;
    var dpr = Math.min(window.devicePixelRatio || 1, 2) * G.quality;
    if (G.params.dpr) dpr = parseFloat(G.params.dpr);
    G.W = 390; G.H = vh; G.cssScale = scale;
    canvas.style.width = dw + 'px'; canvas.style.height = dh + 'px';
    canvas.width = Math.max(2, Math.round(dw * dpr));
    canvas.height = Math.max(2, Math.round(dh * dpr));
    G.px = canvas.width / 390;
    // safe areas (notch / home indicator), only relevant when the column touches the screen edge
    var probe = document.getElementById('safe-probe');
    var st = 0, sb = 0;
    if (probe) {
      var cs = window.getComputedStyle(probe);
      st = parseFloat(cs.paddingTop) || 0; sb = parseFloat(cs.paddingBottom) || 0;
    }
    var slackV = (ch - dh) / 2;
    G.safe.t = Math.max(0, st - slackV) / scale;
    G.safe.b = Math.max(0, sb - slackV) / scale;
    if (H.Art && (!keep || Math.abs(G.px - oldPx) > .01)) H.Art.flush();
    if (!keep && !mode && G.scene && G.scene.resize) G.scene.resize();
  };

  G.pause = function (p) {
    if (G.paused === p) return;
    G.paused = p;
    if (H.A) H.A.suspend(p);
    if (p) Save.flush();
    else { last = performance.now(); }
  };

  // ---------- timers & tweens (cleared on scene change)
  G.after = function (sec, fn) {
    var tm = { t: sec, fn: fn, dead: false, cancel: function () { this.dead = true; } };
    G.timers.push(tm);
    return tm;
  };
  // run a list of [time, fn] cues
  G.cues = function (list) {
    var hs = [];
    for (var i = 0; i < list.length; i++) hs.push(G.after(list[i][0], list[i][1]));
    return { cancel: function () { for (var j = 0; j < hs.length; j++) hs[j].cancel(); } };
  };
  G.tween = function (obj, to, dur, ease, done, delay) {
    var tw = { o: obj, to: to, from: null, t: -(delay || 0), d: Math.max(0.0001, dur), e: ease || U.ease.io2, done: done, dead: false, cancel: function () { this.dead = true; } };
    G.tweens.push(tw);
    return tw;
  };
  function stepTimers(dt) {
    var i, tm;
    for (i = 0; i < G.timers.length; i++) {
      tm = G.timers[i];
      if (tm.dead) continue;
      tm.t -= dt;
      if (tm.t <= 0) { tm.dead = true; try { tm.fn(); } catch (e) { console.error(e); } }
    }
    for (i = G.timers.length - 1; i >= 0; i--) if (G.timers[i].dead) G.timers.splice(i, 1);
    for (i = 0; i < G.tweens.length; i++) {
      var tw = G.tweens[i];
      if (tw.dead) continue;
      tw.t += dt;
      if (tw.t < 0) continue;
      var k;
      if (!tw.from) { tw.from = {}; for (k in tw.to) tw.from[k] = tw.o[k]; }
      var u = U.clamp(tw.t / tw.d, 0, 1), e = tw.e(u);
      for (k in tw.to) tw.o[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e;
      if (u >= 1) { tw.dead = true; if (tw.done) { try { tw.done(); } catch (e2) { console.error(e2); } } }
    }
    for (i = G.tweens.length - 1; i >= 0; i--) if (G.tweens[i].dead) G.tweens.splice(i, 1);
  }

  // ---------- scenes
  G.goto = function (name, opts) {
    if (G.trans) return;
    opts = opts || {};
    G.trans = { to: name, opts: opts, t: 0, phase: G.scene ? 'out' : 'swap', cx: opts.cx === undefined ? G.W / 2 : opts.cx, cy: opts.cy === undefined ? G.H / 2 : opts.cy };
    G.locked = true;
    if (G.scene && H.A) H.A.sfx('whoosh', { vol: .35 });
  };
  function swapScene(tr) {
    var old = G.scene, k;
    if (old && old.exit) { try { old.exit(); } catch (e) { console.error(e); } }
    // Phones have little picture memory: when a world is left for good (not just for the Heart Bloom,
    // which returns to it), let go of everything it painted so the next world starts light.
    if (tr.to !== 'bloom' && G.sceneName !== 'bloom') {
      if (old && old.isWorld) { for (k in old) if (Object.prototype.hasOwnProperty.call(old, k) && k !== 'id') delete old[k]; }
      if (H.Art) H.Art.flush();
    }
    G.timers.length = 0; G.tweens.length = 0;
    H.P.clear();
    if (H.UI) H.UI.reset();
    if (G.relayout) G.resize('swap');
    var sc = G.scenes[tr.to];
    if (!sc) { tr.to = 'map'; sc = G.scenes.map; }          // never strand the child on a missing scene
    if (typeof sc === 'function') sc = G.scenes[tr.to] = new sc();
    G.scene = sc; G.sceneName = tr.to;
    G.idle = 0;
    try { sc.enter(tr.opts || {}); } catch (e2) { console.error(e2); }
    if (sc.focus) { tr.cx = sc.focus[0]; tr.cy = sc.focus[1]; }
    else { tr.cx = G.W / 2; tr.cy = G.H * .55; }
  }
  var T_OUT = 0.55, T_IN = 0.7;
  function stepTrans(dt) {
    var tr = G.trans;
    if (!tr) return;
    tr.t += dt;
    if (tr.phase === 'out' && tr.t >= T_OUT) { tr.phase = 'swap'; }
    if (tr.phase === 'swap') { swapScene(tr); tr.phase = 'in'; tr.t = 0; return; }
    if (tr.phase === 'in' && tr.t >= T_IN) { G.trans = null; G.locked = false; }
  }
  function drawTrans() {
    var tr = G.trans;
    if (!tr) return;
    var u = tr.phase === 'out' ? U.ease.in2(U.clamp(tr.t / T_OUT, 0, 1)) : tr.phase === 'swap' ? 1 : 1 - U.ease.out2(U.clamp(tr.t / T_IN, 0, 1));
    if (u <= 0) return;
    var W = G.W, Hh = G.H;
    if (G.reduced()) {
      ctx.fillStyle = U.rgba(U.C.paper, u);
      ctx.fillRect(0, 0, W, Hh);
      return;
    }
    // diamond-shaped iris in storybook paper
    var maxR = Math.sqrt(W * W + Hh * Hh) * 1.05;
    var r = maxR * (1 - u);
    var cx = tr.cx, cy = tr.cy;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-2, -2, W + 4, Hh + 4);
    ctx.moveTo(cx, cy - r * 1.15); ctx.lineTo(cx - r, cy); ctx.lineTo(cx, cy + r * 1.15); ctx.lineTo(cx + r, cy); ctx.closePath();
    ctx.fillStyle = U.C.paper;
    ctx.fill('evenodd');
    if (r > 2) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.15); ctx.lineTo(cx - r, cy); ctx.lineTo(cx, cy + r * 1.15); ctx.lineTo(cx + r, cy); ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = U.C.blush; ctx.lineWidth = 9; ctx.stroke();
      ctx.strokeStyle = U.C.pink; ctx.lineWidth = 3.5; ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- wonder energy → Rainbow Heart Bloom availability
  G.wonder = function (n) {
    if (G.bloomReady) return;
    G.wonderE += (n === undefined ? 1 : n);
    if (G.wonderE >= G.wonderNeed) {
      G.bloomReady = true;
      if (H.A) H.A.sfx('bloomReady');
    }
  };
  G.bloomDone = function () {
    G.bloomReady = false; G.wonderE = 0;
    G.wonderNeed = Math.min(22, G.wonderNeed + 3);
  };

  // ------------------------------------------------------------------ loop
  var last = 0, acc = 0, accN = 0, sceneAge = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (G.paused) return;
    var raw = (now - last) / 1000;
    last = now;
    if (raw <= 0) return;
    var dt = Math.min(raw, 1 / 20);
    G.dt = dt; G.t += dt; G.frameN++;
    G.idle += dt;

    // gentle performance fallback for older devices
    if (!G.lockQuality && !G.trans) {
      sceneAge += dt; acc += raw; accN++;
      if (accN >= 90) {
        var avg = acc / accN; acc = 0; accN = 0;
        if (sceneAge > 4 && avg > 0.026 && G.quality > 0.5) {
          G.quality = Math.max(0.5, G.quality - 0.25);
          G.lowFx = true;
          G.resize(); sceneAge = 0;
        }
      }
    } else { sceneAge = 0; acc = 0; accN = 0; }

    if (Save._t > 0) { Save._t -= dt; if (Save._t <= 0) Save.flush(); }

    stepTrans(dt);
    stepTimers(dt);
    if (H.A) H.A.update(dt);
    var sc = G.scene;
    if (sc) { try { sc.update(dt); } catch (e) { if (!G._err) { console.error(e); G._err = 1; } } }
    H.P.update(dt);
    if (H.UI) H.UI.update(dt);

    ctx.setTransform(G.px, 0, 0, G.px, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (sc) {
      ctx.fillStyle = U.C.paper; ctx.fillRect(0, 0, G.W, G.H);
      ctx.save();
      try { sc.draw(ctx); } catch (e2) { if (!G._err2) { console.error(e2); G._err2 = 1; } }
      ctx.restore();
      if (!sc.ownParticles) H.P.draw(ctx);
    } else {
      ctx.fillStyle = U.C.paper; ctx.fillRect(0, 0, G.W, G.H);
    }
    if (H.UI) { ctx.save(); H.UI.draw(ctx); ctx.restore(); }
    drawTrans();
  }

  // ------------------------------------------------------------------ input
  var ptr = null;
  var DRAG_PX = 9;
  function toV(e) {
    var r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / G.cssScale, (e.clientY - r.top) / G.cssScale];
  }
  function bindInput() {
    var opts = { passive: false };
    canvas.addEventListener('pointerdown', function (e) {
      // (only for a mouse: on a touch screen the stylesheet already stops scrolling and selecting, and a
      //  cancelled touch must never cost us the click that lets the sound start)
      if (e.pointerType === 'mouse') e.preventDefault();
      if (H.A) H.A.unlock();
      if (ptr) return;                     // one finger is all the game ever needs
      var p = toV(e);
      ptr = { id: e.pointerId, x: p[0], y: p[1], sx: p[0], sy: p[1], drag: false, ui: false, t: G.t };
      G.idle = 0;
      try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* ok */ }
      if (H.UI && H.UI.down(p[0], p[1])) { ptr.ui = true; return; }
      if (G.locked || !G.scene) return;
      if (G.scene.onDown) G.scene.onDown(p[0], p[1]);
    }, opts);
    canvas.addEventListener('pointermove', function (e) {
      if (!ptr || e.pointerId !== ptr.id) return;
      e.preventDefault();
      var p = toV(e);
      G.idle = 0;
      ptr.x = p[0]; ptr.y = p[1];
      if (ptr.ui) { if (H.UI) H.UI.move(p[0], p[1]); return; }
      if (G.locked || !G.scene) return;
      if (!ptr.drag && U.dist(ptr.sx, ptr.sy, p[0], p[1]) > DRAG_PX) {
        ptr.drag = true;
        if (G.scene.onDragStart) G.scene.onDragStart(ptr.sx, ptr.sy);
      }
      if (ptr.drag && G.scene.onDragMove) G.scene.onDragMove(p[0], p[1]);
    }, opts);
    function up(e) {
      if (!ptr || e.pointerId !== ptr.id) return;
      e.preventDefault();
      if (H.A) H.A.unlock();
      var p = ptr; ptr = null;
      G.idle = 0;
      if (p.ui) { if (H.UI) H.UI.up(p.x, p.y); return; }
      if (G.locked || !G.scene) return;
      if (p.drag) { if (G.scene.onDragEnd) G.scene.onDragEnd(p.x, p.y); }
      else if (G.scene.onTap) G.scene.onTap(p.x, p.y);
      if (G.scene.onUp) G.scene.onUp(p.x, p.y);
    }
    canvas.addEventListener('pointerup', up, opts);
    canvas.addEventListener('pointercancel', up, opts);
    // Sound may only start inside a "real" gesture, and which event counts differs by browser: a click everywhere,
    // touchend on iPhones, pointerup/mouseup/keydown elsewhere. So every one of them tries, until it is running.
    function wake() { if (H.A) H.A.unlock(true); }
    canvas.addEventListener('click', wake);          // (a listener on the element itself: iOS only sends clicks to those)
    ['click', 'touchend', 'pointerup', 'mouseup', 'keydown'].forEach(function (n) {
      window.addEventListener(n, wake, { passive: true, capture: true });
    });
    // no scrolling, zooming, selecting or context menus inside the play area
    // (touchstart is left alone on purpose: cancelling it would also cancel the click that sound needs;
    //  touch-action: none in the stylesheet already keeps the page still)
    ['touchmove', 'gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart', 'dragstart'].forEach(function (n) {
      document.addEventListener(n, function (e) {
        if (e.target && e.target.closest && e.target.closest('#parent')) return;
        e.preventDefault();
      }, { passive: false });
    });
  }
  G.pointer = function () { return ptr; };

  // ------------------------------------------------------------------ particles
  var MAXP = 280;
  var P = H.P = {
    list: [],
    clear: function () { P.list.length = 0; },
    spawn: function (o) {
      if (P.list.length >= MAXP) P.list.shift();
      var p = {
        type: o.type || 'spark', x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0,
        g: o.g || 0, drag: o.drag === undefined ? 1.2 : o.drag,
        life: 0, max: o.life || 1, size: o.size || 6, color: o.color || '#fff',
        rot: o.rot === undefined ? U.rand(TAU) : o.rot, vr: o.vr === undefined ? U.rand(-2, 2) : o.vr,
        wob: o.wob || 0, wph: U.rand(TAU), delay: o.delay || 0, grow: o.grow || 0,
        alpha: o.alpha === undefined ? 1 : o.alpha, add: !!o.add, lw: o.lw || 2, data: o.data
      };
      P.list.push(p);
      return p;
    },
    // radial burst helper
    burst: function (type, x, y, n, o) {
      o = o || {};
      if (G.reduced() || G.lowFx) n = Math.ceil(n * .5);
      var a0 = o.a0 === undefined ? 0 : o.a0, a1 = o.a1 === undefined ? TAU : o.a1;
      var s0 = o.s0 === undefined ? 30 : o.s0, s1 = o.s1 === undefined ? 120 : o.s1;
      for (var i = 0; i < n; i++) {
        var a = U.rand(a0, a1), s = U.rand(s0, s1);
        P.spawn({
          type: Array.isArray(type) ? U.pick(type) : type,
          x: x + U.rand(-(o.spread || 0), o.spread || 0), y: y + U.rand(-(o.spread || 0), o.spread || 0),
          vx: Math.cos(a) * s, vy: Math.sin(a) * s + (o.vy || 0),
          g: o.g === undefined ? 60 : o.g, drag: o.drag,
          life: U.rand(o.l0 || .6, o.l1 || 1.2),
          size: U.rand(o.z0 || 4, o.z1 || 9),
          color: o.colors ? U.pick(o.colors) : (o.color || '#FFE9A8'),
          wob: o.wob, vr: o.vr, delay: o.delay ? U.rand(0, o.delay) : 0, add: o.add, grow: o.grow, alpha: o.alpha
        });
      }
    },
    ring: function (x, y, color, size, life, lw) {
      P.spawn({ type: 'ring', x: x, y: y, color: color || '#fff', size: 6, grow: size || 60, life: life || .7, drag: 0, vr: 0, lw: lw || 3 });
    },
    update: function (dt) {
      var L = P.list;
      for (var i = L.length - 1; i >= 0; i--) {
        var p = L[i];
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.life += dt;
        if (p.life >= p.max) { L.splice(i, 1); continue; }
        var dr = Math.exp(-p.drag * dt);
        p.vx *= dr; p.vy *= dr;
        p.vy += p.g * dt;
        p.x += p.vx * dt + (p.wob ? Math.sin(p.life * 5 + p.wph) * p.wob * dt : 0);
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
      }
    },
    draw: function (c) {
      var L = P.list;
      for (var i = 0; i < L.length; i++) {
        var p = L[i];
        if (p.delay > 0) continue;
        var u = p.life / p.max;
        var k = u < .15 ? U.ease.outBack(u / .15) : u > .6 ? 1 - U.ease.in2((u - .6) / .4) : 1;
        var s = p.size * (p.type === 'ring' ? 1 : k) + p.grow * U.ease.out3(u);
        if (s <= 0.2) continue;
        var al = p.alpha * (p.type === 'ring' || p.type === 'bubble' ? (1 - u) : Math.min(1, (1 - u) * 2.2));
        c.save();
        c.globalAlpha = al;
        if (p.add) c.globalCompositeOperation = 'lighter';
        c.translate(p.x, p.y);
        drawShape(c, p.type, s, p.color, p.rot, p);
        c.restore();
      }
    }
  };

  // little reusable vector shapes (also used by scenes for icons)
  function drawShape(c, type, s, color, rot, p) {
    var i;
    switch (type) {
      case 'spark':
        c.rotate(rot || 0);
        c.fillStyle = color;
        c.beginPath();
        for (i = 0; i < 8; i++) { var r = i % 2 ? s * .32 : s; var a = i / 8 * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,.9)';
        c.beginPath(); c.arc(0, 0, s * .22, 0, TAU); c.fill();
        break;
      case 'dot':
        c.fillStyle = color; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill();
        break;
      case 'glow':
        var gr = c.createRadialGradient(0, 0, 0, 0, 0, s);
        gr.addColorStop(0, color); gr.addColorStop(1, U.rgba(color.charAt(0) === '#' ? color : '#ffffff', 0));
        c.fillStyle = gr; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill();
        break;
      case 'heart':
        c.rotate((rot || 0) * .25);
        c.fillStyle = color; heartPath(c, s); c.fill();
        c.fillStyle = 'rgba(255,255,255,.45)';
        c.beginPath(); c.ellipse(-s * .4, -s * .35, s * .2, s * .13, -.6, 0, TAU); c.fill();
        break;
      case 'petal':
        c.rotate(rot || 0);
        c.fillStyle = color; c.beginPath(); c.ellipse(0, 0, s, s * .5, 0, 0, TAU); c.fill();
        break;
      case 'leaf':
        c.rotate(rot || 0);
        c.fillStyle = color; c.beginPath();
        c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * .8, s, 0); c.quadraticCurveTo(0, s * .8, -s, 0); c.fill();
        break;
      case 'note':
        c.rotate(Math.sin((rot || 0)) * .3);
        c.fillStyle = color; c.strokeStyle = color; c.lineWidth = Math.max(1.4, s * .16); c.lineCap = 'round';
        c.beginPath(); c.ellipse(-s * .25, s * .5, s * .42, s * .3, -.4, 0, TAU); c.fill();
        c.beginPath(); c.moveTo(s * .12, s * .45); c.lineTo(s * .12, -s * .8); c.quadraticCurveTo(s * .7, -s * .6, s * .6, -s * .1); c.stroke();
        break;
      case 'bubble':
        c.strokeStyle = color; c.lineWidth = 1.6;
        c.beginPath(); c.arc(0, 0, s, 0, TAU); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.16)'; c.fill();
        c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.4; c.lineCap = 'round';
        c.beginPath(); c.arc(0, 0, s * .62, -2.4, -1.5); c.stroke();
        break;
      case 'ring':
        c.strokeStyle = color; c.lineWidth = (p && p.lw) || 3;
        c.beginPath(); c.arc(0, 0, s, 0, TAU); c.stroke();
        break;
      case 'star':
        c.rotate(rot || 0);
        c.fillStyle = color; starPath(c, s, s * .5, 5); c.fill();
        break;
      case 'drop':
        c.fillStyle = color; c.beginPath();
        c.moveTo(0, -s * 1.3); c.quadraticCurveTo(s, s * .2, 0, s); c.quadraticCurveTo(-s, s * .2, 0, -s * 1.3); c.fill();
        break;
      case 'z':
        c.strokeStyle = color; c.lineWidth = Math.max(1.5, s * .22); c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-s * .6, -s * .6); c.lineTo(s * .6, -s * .6); c.lineTo(-s * .6, s * .6); c.lineTo(s * .6, s * .6); c.stroke();
        break;
      case 'butter':
        var fl = Math.abs(Math.sin((p ? p.life : 0) * 16 + (p ? p.wph : 0)));
        c.rotate(Math.sin(rot || 0) * .4);
        c.fillStyle = color;
        c.beginPath(); c.ellipse(-s * .55 * fl, -s * .2, s * .6 * fl + .4, s * .7, -.3, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(s * .55 * fl, -s * .2, s * .6 * fl + .4, s * .7, .3, 0, TAU); c.fill();
        c.fillStyle = 'rgba(90,58,46,.8)';
        c.beginPath(); c.ellipse(0, 0, s * .14, s * .6, 0, 0, TAU); c.fill();
        break;
      case 'flower':
        c.rotate(rot || 0);
        c.fillStyle = color;
        for (i = 0; i < 5; i++) { var fa = i / 5 * TAU; c.beginPath(); c.arc(Math.cos(fa) * s * .55, Math.sin(fa) * s * .55, s * .45, 0, TAU); c.fill(); }
        c.fillStyle = '#FFE08A'; c.beginPath(); c.arc(0, 0, s * .35, 0, TAU); c.fill();
        break;
      default:
        c.fillStyle = color; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill();
    }
  }
  function heartPath(c, s) {
    c.beginPath();
    c.moveTo(0, s * .9);
    c.bezierCurveTo(-s * 1.5, -s * .1, -s * .8, -s * 1.2, 0, -s * .4);
    c.bezierCurveTo(s * .8, -s * 1.2, s * 1.5, -s * .1, 0, s * .9);
    c.closePath();
  }
  function starPath(c, R, r, n) {
    c.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var rr = i % 2 ? r : R, a = -Math.PI / 2 + i / (n * 2) * TAU;
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
  }
  H.shape = drawShape; H.heartPath = heartPath; H.starPath = starPath;
})();
