# SHARDFALL

An original 3D first-person arena-duel shooter for **WeChat Mini Games (微信小游戏)**.
Blocky "Striker" robots fight short, round-based duels on floating sky arenas: 1v1, 2v2 and 3v3,
first to 5 (duel) or 4 (team) rounds.

SHARDFALL is its own game: the name, characters, weapons, arenas, UI, sound and music are all original
and generated in code. It belongs to the same genre as popular arena-duel shooters (short rounds,
loadouts, ranked ladder, cosmetics), but it does not copy any existing title's assets or content.

- Zero dependencies, zero binary assets: about 450 KB of plain JavaScript (WebGL 1).
- Every sound effect and both music tracks are synthesized at start-up.
- English and 简体中文, picked from the system language (switchable in Settings).
- Opponents and teammates are AI and are labelled "AI" in game. There is no server.

## Run it in WeChat

1. Install [WeChat DevTools](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html).
2. Import project → choose the **`shardfall/minigame`** folder.
3. Use a **Mini Game (小游戏)** AppID. A normal Mini Program AppID cannot run or upload game code;
   register the account in the Mini Game category, or pick the DevTools test account (测试号) while trying it out.
   Replace the placeholder `appid` in `minigame/project.config.json` (`wx0000000000000000`) with yours.
4. Compile. Use Preview / 真机调试 to play on a phone, then Upload to submit a build.

Notes for publishing:

- The game is landscape only (`game.json`).
- It makes no network requests and needs no domain allow-list, plugins, or user permissions.
  Progress is stored on the device with `wx.setStorageSync`.
- On iOS, enabling 高性能模式 (high-performance mode) for the Mini Game in the WeChat admin console
  improves WebGL frame rate noticeably.
- WeChat's review requirements for games change over time; check the current rules for your region
  before submitting.

## Browser preview

The game also runs in a desktop or phone browser through a small `wx` shim, which is how it is tested here.

```bash
node shardfall/tools/build-preview.js     # bundles minigame/ into preview/game.bundle.js
# then open shardfall/preview/index.html (works from file:// or any static server)
```

Preview-only URL switches: `?capsule=1` (reserve the WeChat menu-capsule area),
`?inneraudio=1` (force the audio fallback used by old WeChat clients).
On a phone held in portrait the preview turns the picture sideways, so it still fills the screen when you tilt the phone.

## Controls

| Action | Phone | PC client / browser |
| --- | --- | --- |
| Move | drag the left side (push far to sprint) | WASD / arrows |
| Look | drag the right side | mouse (click to lock the pointer) |
| Fire | fire button, or auto-fire when the crosshair rests on a rival | left mouse |
| Aim | aim button | right mouse |
| Jump / Slide / Crouch | buttons | Space / Shift, Ctrl or C |
| Reload | button | R |
| Utility | button | Q, E, G or F |
| Weapons | tap a slot | 1, 2, 3 |
| Pause | top-left button | Esc or P |

Auto-fire, aim assist, look sensitivity, haptics, volumes, graphics quality and language are in Settings.
Graphics "Auto" adapts resolution and shadows to the device's frame rate.

## What is in the game

- **Modes**: Duel 1v1, Doubles 2v2, Trios 3v3 (AI teammates), each ranked or casual.
  Rounds last up to 90 seconds; on the clock the side with more health takes the round.
- **Arenas**: Crystal Court (day), Sunset Foundry (dusk), Neon Hollow (night), each with launch pads,
  high ground and its own lighting.
- **Loadout**: 6 primaries, 3 secondaries, 3 melee weapons and 4 utilities (frag, stun, heal, dash),
  unlocked with Cores earned from levelling up.
- **Movement**: sprint, jump, crouch, slide, launch pads, dash.
- **Progression**: XP levels with rewards, a ranked rating across seven tiers, win streaks,
  weapon mastery, three daily missions with a bonus Capsule, a 7-day login calendar.
- **Cosmetics**: 14 weapon finishes from Capsules and 6 Striker colourways.
  Capsules are opened only with currency earned by playing, and the drop rates
  (60 / 28 / 10 / 2 %) are shown in game. There are no purchases.
- **Presentation**: arena fly-by intro and versus card, kill-cam, slow-motion round finish,
  victory scene, dynamic shadows, particles, synthesized soundtrack.

## Project layout

```
shardfall/
  minigame/            the WeChat Mini Game project (import this folder)
    game.js            entry: boot, main loop, quality control, state machine
    game.json          landscape orientation
    project.config.json
    js/
      platform.js      every wx.* call lives here (canvas, input, storage, audio, haptics)
      renderer.js      WebGL 1 renderer: lit flat-shaded meshes, shadow map, sky, fog, particles
      ui.js            GPU immediate-mode UI: shapes, text atlas, icons, widgets
      geom.js models.js assets.js   procedural meshes for arenas, Strikers and weapons
      world.js nav.js  arenas, collision, navigation graph
      actor.js combat.js bot.js     characters, weapons, projectiles, AI
      match.js view.js hud.js       match flow, first-person camera/viewmodel, touch HUD
      screens.js       lobby, loadout, missions, capsules, style, settings, results
      save.js data.js i18n.js audio.js fx.js math.js
  preview/             browser harness (wx shim + generated bundle)
  tools/build-preview.js
```

The code is written in conservative ES5-style JavaScript with CommonJS modules, so it runs
with or without the DevTools ES6 transform.

## Testing status

Tested in headless Chromium through the `wx` shim: full matches on all three arenas and all three modes,
AI-vs-AI soak runs, multi-touch controls, every menu screen, rewards and economy rules,
both languages, several screen sizes, the audio fallback path, window resize, backgrounding,
recovery from an injected runtime error, and corrupted save data.

It has not been run inside WeChat DevTools or on physical phones from this repository's test
environment, so a first pass on real devices (frame rate, audio start-up, safe areas) is still needed.
