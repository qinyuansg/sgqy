/* Starlight Kitchen: start-up. Loads the save, the surfaces and the voices, builds the kitchen and shows the title. */
import { createEngine, ENG, start, setTier, rig, thumb } from './engine.js';
import { loadTextures } from './mats.js';
import { load, save, S, SESSION } from './meta.js';
import { UI, IMG, tr } from './ui.js';
import { SND, VO, MUSIC } from './audio.js';
import { buildStage, ST, applyLook, syncToys } from './stage.js';
import { G, initGame, showTitle, play, home, peek, awake, pauseGame } from './game.js';
import { TIME } from './anim.js';
import { HIT } from './hit.js';
import * as PROPS from './props.js';

function applyQuality() {
  if (window.__SK_TIER !== undefined) return;
  if (S.quality === 'low') { ENG.auto = false; setTier(0); }
  else if (S.quality === 'high') { ENG.auto = false; setTier(2); }
  else { ENG.auto = true; if (ENG.baseTier != null) setTier(ENG.baseTier); }
}
async function setLang(l) {
  if (l !== 'en' && l !== 'zh') return;
  S.lang = l; save(); UI.lang();
  await VO.load(l, 'assets/voice/');
}

async function boot() {
  load(window.__SK_SAVE);
  UI.init({
    play, home, peek, awake, lang: setLang, pause: pauseGame, wear: what => { applyLook(); if (what === 'hat') VO.say('n.wear'); }, quality: applyQuality,
    resetAll: () => { applyLook(); syncToys(); ST.city.setLit(0, true); UI.jar(); UI.lang(); home(); },
  });
  UI.loader.progress(.04, tr('loading'));
  try { createEngine(document.getElementById('c')); } catch (e) { UI.loader.fail(tr('noGl'), tr('noGl2')); return; }
  ENG.baseTier = ENG.tier;
  /* the graphics chip took the picture away and has not given it back for a while: say so; and if it does come back, carry on */
  ENG.onGone = gone => { if (gone) { SND.pause(true); UI.loader.fail(tr('gone'), tr('gone2')); } else { UI.loader.clear(); SND.pause(document.hidden); } };
  applyQuality();
  await loadTextures('assets/tex/', k => UI.loader.progress(.04 + k * .3));
  buildStage();
  initGame();
  MUSIC.setFiles('assets/music/', { kitchen: { file: 'kitchen.mp3', start: .15, len: 59.994, beat: .62494 }, party: { file: 'party.mp3', start: .15, len: 37.65, beat: .58828 } });   // numbers from tools/music/make_loops.py
  SND.setMusic(S.music); SND.setVoice(S.voice);
  UI.loader.progress(.4);
  /* the voices are the biggest download: wait for them, but on a slow line start without them (they join in when they arrive) */
  await Promise.race([VO.load(S.lang, 'assets/voice/', k => UI.loader.progress(.4 + k * .55)), new Promise(r => setTimeout(r, 20000))]);
  showTitle();
  if (window.__SK_SPEED) TIME.speed = window.__SK_SPEED;
  start();
  window.__game = { G, S, SESSION, ST, ENG, TIME, UI, IMG, HIT, VO, SND, MUSIC, rig, PROPS, thumb };          // for the tools in tools/
  UI.loader.progress(1);
  await new Promise(r => setTimeout(r, 350));
  UI.loader.done();
  window.__ready = true;
}

/* keep the page still under small fingers: no pinch, no pull-to-refresh, no long-press menu */
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('#bookBody, #grownBody')) e.preventDefault(); }, { passive: false });
document.addEventListener('visibilitychange', () => SND.pause(document.hidden));
window.addEventListener('pagehide', () => { try { save(); } catch (e) { /* nothing to do */ } });

boot().catch(err => { console.error(err); try { UI.loader.fail(String(err && err.message || err), ''); } catch (e) { /* the page failed before the loader existed */ } });
