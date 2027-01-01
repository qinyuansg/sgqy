// Twelve drawings as small children make them: each one gets a body, a line that closes (or nearly closes) something in is filled with paper, and the eyes stand on the body. node pal.js   picture: out/pal.png
const L = require('./lib.js'); let bad = 0; const T = (ok, s, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', s, more); };
(async () => {
  const { b, p, errs } = await L.open({ save: L.save({ stars: { sun: 2 } }), w: 1200, h: 460 }); await p.waitForSelector('#title.on');
  const out = await p.evaluate(async () => {
    game.app.manual = true; const THREE = await import('three'), { palMesh } = await import('./js/pal.js'), { photo } = await import('./js/things.js'), ray = new THREE.Raycaster(), box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:999;background:#cfe4f2;display:flex;flex-wrap:wrap'; document.body.append(box);
    const draw = f => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.lineWidth = 26; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#f2453d'; f(g); return c; }, line = (g, ...P) => { g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }, ring = (g, x, y, r, a = 0, e = 6.3) => { g.beginPath(); g.arc(x, y, r, a, e); g.stroke(); }, dot = (g, x, y) => line(g, [x, y], [x + 1, y + 1]);
    // name: [drawing, a place inside it, is there paper at this place?]
    const D = {
      face: [g => { ring(g, 256, 256, 170); g.strokeStyle = '#3b7de0'; dot(g, 200, 210); dot(g, 312, 210); g.beginPath(); g.arc(256, 280, 70, .4, 2.7); g.stroke(); }, [256, 250], true],
      square: [g => { line(g, [110, 110], [400, 110], [400, 400], [110, 400], [110, 110]); line(g, [190, 200], [205, 215]); line(g, [310, 200], [325, 215]); line(g, [190, 320], [320, 320]); }, [256, 260], true],
      'not quite closed': [g => { ring(g, 256, 256, 160, .3, 6.1); g.strokeStyle = '#35a853'; dot(g, 210, 220); dot(g, 300, 220); }, [256, 290], true],
      person: [g => { ring(g, 256, 130, 80); line(g, [256, 215], [256, 360]); line(g, [150, 260], [360, 260]); line(g, [256, 360], [180, 470]); line(g, [256, 360], [330, 470]); }, [256, 130], true],
      'between the legs': [g => { ring(g, 256, 130, 80); line(g, [256, 215], [256, 360]); line(g, [150, 260], [360, 260]); line(g, [256, 360], [180, 470]); line(g, [256, 360], [330, 470]); }, [256, 460], false],
      sun: [g => { g.strokeStyle = '#f7b500'; ring(g, 256, 256, 95); for (let i = 0; i < 9; i++) { const a = i * .698; line(g, [256 + 120 * Math.cos(a), 256 + 120 * Math.sin(a)], [256 + 200 * Math.cos(a), 256 + 200 * Math.sin(a)]); } }, [256, 256], true],
      scribble: [g => { g.beginPath(); g.moveTo(90, 250); for (let i = 0; i < 90; i++) g.lineTo(256 + 170 * Math.cos(i * .9) * (.5 + .5 * Math.sin(i * .37)), 256 + 150 * Math.sin(i * 1.1)); g.stroke(); }, [256, 256], true],
      house: [g => { line(g, [130, 250], [130, 440], [380, 440], [380, 250], [130, 250], [256, 100], [380, 250]); line(g, [230, 440], [230, 340], [290, 340], [290, 440]); }, [180, 340], true],
      'to the edge of the paper': [g => ring(g, 256, 256, 250), [256, 256], true], 'letter C': [g => ring(g, 256, 256, 160, 1, 5.3), [300, 256], false], smile: [g => { g.beginPath(); g.arc(256, 200, 170, .3, 2.8); g.stroke(); }, [256, 220], false], zigzag: [g => line(g, [90, 300], [180, 220], [280, 310], [420, 190]), [135, 262], true],
    }, res = [];
    for (const [k, [f, at, full]] of Object.entries(D)) {
      const c = draw(f), t = performance.now(), o = await palMesh({ canvas: c }), ms = performance.now() - t; if (!o) { res.push([k, null]); continue; } o.updateMatrixWorld(true); const body = o.children[0], hit = (x, y) => { ray.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1)); return ray.intersectObject(body).length > 0; };
      // the place on the drawing, found again on the body by its picture coordinates
      const P = body.geometry.attributes.position, U = body.geometry.attributes.uv; let a = 0, z = 0; for (let i = 0; i < U.count; i++) { if (U.getX(i) < U.getX(a)) a = i; if (U.getX(i) > U.getX(z)) z = i; } const s = (P.getX(z) - P.getX(a)) / (U.getX(z) - U.getX(a)), x = P.getX(a) + (at[0] / 512 - U.getX(a)) * s, y = P.getY(a) + (1 - at[1] / 512 - U.getY(a)) * s, e = o.userData.eyes;
      res.push([k, { full, is: hit(x, y), eyes: hit(e.position.x, e.position.y), ms: Math.round(ms), high: +(e.position.y / o.userData.h).toFixed(2) }]); const i = new Image(); i.src = photo(game.R, o, 200, 200, { yaw: .25, size: 2.3, y: .85 }).toDataURL(); c.style.cssText = 'width:95px;height:95px;align-self:end'; i.style.cssText = 'width:100px;height:100px;align-self:end'; box.append(c, i);
    } return res;
  });
  for (const [k, r] of out) T(r && r.is === r.full && r.eyes && r.high > .45, k.padEnd(26), r ? `${r.full ? 'paper' : 'nothing'} there, eyes at ${Math.round(r.high * 100)} % of its height, ${r.ms} ms` : 'no body'); await p.waitForTimeout(200); await p.screenshot({ path: 'out/pal.png' });
  console.log('errors:', errs.join('\n') || 'none'); console.log(`${bad + errs.length} bad`); await b.close(); process.exit(bad + errs.length ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message.slice(0, 500)); process.exit(1); });
