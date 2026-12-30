'use strict';
/**
 * Pictures for the search results of the App Store: 3 : 2, 3840 x 2560, no controls and no words. Drawn by the game itself in a browser
 * without a window (needs Playwright), with the two fighters and the camera put in place. Everything that matters lies inside the field
 * Apple keeps free: 2168 x 1030 at 836, 765.
 *
 *   sh ios/copy-game.sh <new folder> && node tools/playtest/search.js <that folder> <folder for the pictures>
 */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = path.resolve(process.argv[3]), T = { js: 'text/javascript', html: 'text/html', jpg: 'image/jpeg', ttf: 'font/ttf' };
const SCALE = 4, SAVE = '{"name":"Courier2046","settings":{"quality":2,"lang":"en"},"lvl":6,"xp":210,"shards":1480,"cores":3,"capsules":2,"rating":465,"peak":465,"matches":14,"wins":9,"kills":61,"deaths":33,"streak":2,"bestStreak":4,"tutorial":2,"owned":{"pulsar":1,"sidekick":1,"shiv":1,"frag":1,"hornet":1,"breaker":1,"medi":1,"farsight":1},"finishes":{"stock":1,"ember":1,"tide":1,"rust":1,"nebula":1},"story":{"done":3,"seen":1},"season":{"xp":3100,"claimed":5}}';
const SHOTS = {
  hollow: [
    { n: '1-moon-gate', p: [-1.9, -2.7], f: [1.1, -2.9], c: [-0.5, 0.9, 3.6], t: [-0.4, 1, -3], fov: 48, aim: 1 },
    { n: '3-first-person', p: [-2.6, -2.3], f: [-2.1, -6.2], fp: 1, fire: 1, pitch: -0.03, yaw: -0.12 }
  ],
  sunken: [{ n: '2-sunken-bell', p: [-2.1, 5.5], f: [1.2, 4.5], c: [0.1, 1, 11.6], t: [-0.45, 0.85, 4.8], fov: 46, aim: 1 }]
};
http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0]); if (/saved\.js$/.test(f)) { r.setHeader('Content-Type', T.js); return r.end('window.__saved = ' + JSON.stringify({ shardfall_save_v1: SAVE }) + ';'); } fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', T[f.split('.').pop()] || 'application/octet-stream'); r.end(d); }); }).listen(0, async function () {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const court of Object.keys(SHOTS)) {
  const p = await b.newPage({ viewport: { width: 960, height: 640 }, deviceScaleFactor: SCALE }); p.setDefaultTimeout(200000);
  p.on('pageerror', e => console.log('[pageerror]', e.message));
  await p.goto('http://localhost:' + this.address().port + '/index.html');
  const ev = c => p.evaluate(c), until = async (c, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(c)) return; await p.waitForTimeout(100); } console.log('TIMEOUT', c); };
  await until("window.__game && __game.state === 'menu'", 60000);
  await ev(`(function(){var C=__req('js/crossing.js'),r=C.begin({seed:77,wind:2,primary:'pulsar'});r.maps[0]='${court}';C.take(r,0);r.at.kind='duel';r.stage=2;r.step='fight';__game.screens.popups.length=0;__game.screens.cards=null;__game.startMatch({run:r});})()`);
  await until('__game.match', 60000);
  await ev(`(function(){var m=window.M=__game.match,u=m.update.bind(m),i;window.__go=function(s){for(var n=Math.max(1,Math.round(s*60));n>0;n--)u(1/60);};m.update=function(){};__game.fade=0;
    __go(1);for(i=0;m.phase!=='live'&&i<400;i++)__go(0.05);window.P=m.player;window.F=m.teams.b[0];F.bot.update=function(){};P.guardT=F.guardT=1e9;m._playerInput=function(){};m.hud.draw=function(){};m._setup0=m._setupCamera;
    m._setupCamera=function(){var c=window.__cam;if(!c||c.fp){this._setup0();return;}this.fpView=false;this.camMode='spec';this.cam.pos[0]=c.c[0];this.cam.pos[1]=c.c[1];this.cam.pos[2]=c.c[2];this.cam.roll=0;this.cam.fovY=(c.fov||40)*Math.PI/180;this.cam.lookAt(c.t[0],c.t[1],c.t[2]);};
    window.__stand=function(a,q,o){a.x=q[0];a.z=q[1];a.y=m.world.support?Math.max(-9,m.world.support(a.x,a.z,0.3,q[2]===undefined?3:q[2])||0):0;a.vx=a.vy=a.vz=0;a.yaw=Math.atan2(-(o[0]-a.x),-(o[1]-a.z));a.pitch=0;};})()`);
  for (const s of SHOTS[court]) {
    await ev(`(function(){var s=${JSON.stringify(s)};window.__cam=s;M.roundTime=80;if(s.omen){M.hud.title=null;M.callOmen(s.omen,60);__go(4);}
      function hold(){__stand(P,s.p,s.f);__stand(F,s.f,s.p);if(s.yaw)P.yaw+=s.yaw;if(s.pitch)P.pitch=s.pitch;}
      hold();P.input.ads=!!s.aim;F.input.ads=!!s.aim;for(var i=0;i<(s.settle||40);i++){__go(1/60);hold();}
      if(s.run){P.input.mz=s.run;F.input.mx=s.run;__go(0.35);}
      if(s.fire){P.input.fire=true;F.input.fire=s.fire>1;__go(0.02);__go(s.fly||0.05);P.input.fire=F.input.fire=false;}})()`);
    await ev("(function(){var Q=__req('js/platform.js');Q.setResolution(" + SCALE + ");__game.r.res=1;__game.ui.resize();})()");
    await ev('new Promise(function(r){var n=3;(function f(){if(n--<=0)r();else requestAnimationFrame(f);})();})');
    await p.screenshot({ path: path.join(OUT, s.n + '.jpg'), type: 'jpeg', quality: 94 });
    if (s.omen) await ev('M.endOmen(false);__go(4)');
  }
  await p.close();
  }
  await b.close(); process.exit(0);
});
