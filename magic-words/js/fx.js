/* Rainbow Rose — sparkle, confetti and firework particles on one overlay canvas. */
const FX = (() => {
  const cv = document.getElementById('fx'), c = cv.getContext('2d');
  const P = []; let W = 0, H = 0, dpr = 1, running = false, last = 0;
  const RAINBOW = ['#ff4f9a', '#ffc531', '#38b6ff', '#22c58b', '#8b5cf6', '#ff5a4d', '#ffffff'];
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
  }
  window.addEventListener('resize', resize); resize();

  function add(p) { if (P.length < 520) P.push(p); if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }

  function star(x, y, r, rot) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = rot + i * Math.PI / 4, rr = i % 2 ? r * 0.38 : r;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath(); c.fill();
  }
  function heart(x, y, r) {
    c.beginPath(); c.moveTo(x, y + r * 0.9);
    c.bezierCurveTo(x - r * 1.6, y - r * 0.3, x - r * 0.6, y - r * 1.3, x, y - r * 0.45);
    c.bezierCurveTo(x + r * 0.6, y - r * 1.3, x + r * 1.6, y - r * 0.3, x, y + r * 0.9);
    c.fill();
  }

  function tick(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.life -= dt; if (p.life <= 0) { P.splice(i, 1); continue; }
      p.vy += p.g * dt; p.vx *= p.drag; p.vy *= p.drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const k = Math.min(1, p.life / p.fade);
      c.globalAlpha = k; c.fillStyle = p.col;
      if (p.kind === 'star') star(p.x, p.y, p.r * (0.5 + 0.5 * k), p.rot);
      else if (p.kind === 'heart') heart(p.x, p.y, p.r);
      else if (p.kind === 'dot') { c.beginPath(); c.arc(p.x, p.y, p.r * k, 0, 7); c.fill(); }
      else if (p.kind === 'ring') {
        c.strokeStyle = p.col; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, p.r * (2 - k), 0, 7); c.stroke();
      } else {
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
        c.fillRect(-p.r, -p.r * 0.5 * Math.cos(p.rot * 2), p.r * 2, p.r * Math.cos(p.rot * 2));
        c.restore();
      }
    }
    c.globalAlpha = 1;
    if (P.length) requestAnimationFrame(tick); else running = false;
  }

  function burst(x, y, { n = 14, kind = 'star', colors = RAINBOW, speed = 260, g = 300, size = 8, life = 0.9 } = {}) {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, s = speed * (0.35 + Math.random() * 0.65);
      add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.25, g, drag: 0.97, r: size * (0.5 + Math.random() * 0.7),
        rot: Math.random() * 7, vr: (Math.random() - 0.5) * 8, life: life * (0.6 + Math.random() * 0.6), fade: 0.4,
        col: colors[(Math.random() * colors.length) | 0], kind });
    }
  }

  const at = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  return {
    burst,
    at(el, opts) { const [x, y] = at(el); burst(x, y, opts); },
    trail(x, y) {
      if (calm) return;
      add({ x, y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, g: 80, drag: 0.96, r: 3 + Math.random() * 5,
        rot: Math.random() * 7, vr: 4, life: 0.5, fade: 0.5, col: RAINBOW[(Math.random() * RAINBOW.length) | 0], kind: 'star' });
    },
    ring(x, y, col = '#fff') { add({ x, y, vx: 0, vy: 0, g: 0, drag: 1, r: 16, rot: 0, vr: 0, life: 0.45, fade: 0.45, col, kind: 'ring' }); },
    confetti(n = 90) {
      if (calm) n = 20;
      for (let i = 0; i < n; i++) add({ x: Math.random() * W, y: -20 - Math.random() * H * 0.3, vx: (Math.random() - 0.5) * 120,
        vy: 120 + Math.random() * 220, g: 120, drag: 0.995, r: 5 + Math.random() * 5, rot: Math.random() * 7, vr: (Math.random() - 0.5) * 12,
        life: 2.6 + Math.random() * 1.2, fade: 0.6, col: RAINBOW[(Math.random() * 6) | 0], kind: 'conf' });
    },
    firework(x, y) {
      const col = [RAINBOW[(Math.random() * 6) | 0], '#ffffff', RAINBOW[(Math.random() * 6) | 0]];
      burst(x == null ? W * (0.15 + Math.random() * 0.7) : x, y == null ? H * (0.12 + Math.random() * 0.4) : y,
        { n: 34, kind: Math.random() < 0.5 ? 'star' : 'dot', colors: col, speed: 380, g: 160, size: 7, life: 1.3 });
    },
    hearts(el) { const [x, y] = at(el); burst(x, y, { n: 10, kind: 'heart', colors: ['#ff4f9a', '#ff8fc7', '#ff5a4d'], speed: 200, g: -60, size: 9, life: 1.1 }); }
  };
})();
