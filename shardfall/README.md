# SHARDFALL · 碎星对决

An original 3D first-person arena-duel shooter for **WeChat Mini Games (微信小游戏)**.
Blocky "Striker" robots fight short, round-based duels on floating sky arenas: 1v1, 2v2 and 3v3,
plus a daily Arcade rule twist and an eight-chapter story.

SHARDFALL is its own game: the name, characters, weapons, arenas, story, UI, sound and music are all original
and generated in code. It belongs to the same genre as popular arena-duel shooters (short rounds,
loadouts, ranked ladder, cosmetics), but it does not copy any existing title's assets or content.

- Zero dependencies, zero binary assets: about 500 KB of plain JavaScript (WebGL 1).
- Every sound effect and music track is synthesized at start-up.
- English and 简体中文, picked from the system language (switchable in Settings).
- Opponents and teammates are computer-controlled and labelled as such in game. There is no server and no network traffic.

**Publishing to WeChat:** the full step-by-step procedure (accounts, filing, review, release) is in
[`docs/wechat-publish-sop.md`](docs/wechat-publish-sop.md) (Chinese).

## What changed in version 2

**Look**

- Full-screen post-processing: bloom on everything that glows, FXAA, per-arena colour grade, vignette and film grain,
  plus hit chromatic aberration, low-health desaturation and speed blur.
- Baked ambient occlusion and baked local lighting in the arena meshes, so corners, ledges and glowing strips read as real surfaces.
- Up to four dynamic lights: muzzle flashes, explosions, launch pads, the star shard and Overdrive light the scene around them.
- Soft 9-tap shadows, sun-scatter and height fog, layered clouds lit by the sun, an aurora at night.
- Three quality tiers; "Auto" steps between them from the measured frame rate.

**Play**

- **Double jump**: tap jump again in mid-air to change direction.
- **The Shardfall**: once a round a star shard drops on the centre line. Whoever grabs it gets **Overdrive**
  (more damage and speed for 8 seconds, a small heal). Bots fight for it too.
- **Medals**: 18 feats (Skyshot, Longshot, Clutch, Comeback ...) pop up during a match and pay bonus XP.
- **Mutators and Arcade**: seven rule twists (Low Gravity, Glass Cannon, Shard Storm, Turbo, Leech, Rocket Rumble, Headhunter).
  Arcade plays one per day in a quick 2v2.
- **The Ascent**: a story of eight Warden duels with their own loadouts, arenas, rules, intro lines and first-clear rewards,
  opened by a short prologue.
- **Season Road**: 30 free reward tiers fed by XP from any mode. It never expires and has nothing to buy.

**Sound**

- Rebuilt mix: master compressor, reverb send, stereo positioning for 3D sounds, punchier weapons.
- Adaptive music: a second layer fades in with the tension of the round; Warden duels have their own track.

**WeChat readiness**

- Chinese title screen with the game name, age-rating mark and the healthy-gaming advice on one screen.
- No privacy-sensitive or network APIs; `tools/preflight.js` checks this before every upload.

## Run it in WeChat

1. Install [WeChat DevTools](https://developers.weixin.qq.com/miniprogram/dev/devtools/stable.html).
2. Put your **Mini Game (小游戏)** AppID into the project: `node tools/set-appid.js wx...`
   (a normal Mini Program AppID cannot run or upload game code).
3. In DevTools choose 小游戏 → 导入 → the **`shardfall/minigame`** folder.
4. Compile. Use 预览 to play on a phone, then 上传 to send a build.

Everything after that (experience version, filing, review, release) is covered in the SOP.

## Tools

```bash
node tools/preflight.js                    # checks size, syntax, forbidden APIs, wording, name and age mark
node tools/set-appid.js wx1234567890abcdef # writes the AppID into minigame/project.config.json
node tools/set-listing.js --name 碎星对决   # keeps the in-game Chinese name / age mark equal to the WeChat console
node tools/set-listing.js --age 16+
node tools/upload.js --key /path/private.key --ver 1.0.0 --desc "首次提审"   # optional miniprogram-ci upload
node tools/build-preview.js                # bundles minigame/ into preview/game.bundle.js
```

## Browser preview

The game also runs in a desktop or phone browser through a small `wx` shim, which is how it is tested here.
Build the bundle, then open `preview/index.html` (works from `file://` or any static server).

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
| Jump / double jump | jump button, again in mid-air | Space, again in mid-air |
| Slide / crouch | button | Shift, Ctrl or C |
| Reload | button | R |
| Utility | button | Q, E, G or F |
| Weapons | tap a slot | 1, 2, 3 |
| Pause | top-left button | Esc or P |

Auto-fire, aim assist, look sensitivity, haptics, volumes, graphics quality and language are in Settings.

## What is in the game

- **Modes**: Duel 1v1 (first to 5), Doubles 2v2 and Trios 3v3 (first to 4), each ranked or casual; daily Arcade; the Ascent story.
  Rounds last up to 90 seconds; on the clock the side with more health takes the round.
- **Arenas**: Crystal Court (day), Sunset Foundry (dusk), Neon Hollow (night), each with launch pads,
  high ground and its own lighting and colour grade.
- **Loadout**: 6 primaries, 3 secondaries, 3 melee weapons and 4 utilities (frag, stun, heal, dash),
  unlocked with Cores earned from levelling up.
- **Movement**: sprint, jump, double jump, crouch, slide, launch pads, dash.
- **Progression**: XP levels, a ranked rating across seven tiers, win streaks, weapon mastery, medals,
  daily missions with a bonus Capsule, a 7-day login calendar, the Season Road.
- **Cosmetics**: weapon finishes from Capsules, Striker colourways bought with Shards, and
  finishes and colourways that can only be earned in the story or on the Season Road.
  Capsules are opened only with currency earned by playing, and the drop rates
  (60 / 28 / 10 / 2 %) are shown in game. There are no purchases and no ads.

## Project layout

```
shardfall/
  minigame/            the WeChat Mini Game project (import this folder)
    game.js            entry: boot, main loop, quality control, state machine
    game.json          landscape orientation
    project.config.json
    js/
      platform.js      every wx.* call lives here (canvas, input, storage, audio, haptics)
      renderer.js      WebGL 1 renderer: baked + dynamic lighting, shadows, sky, fog, post-processing
      ui.js            GPU immediate-mode UI: shapes, text atlas, icons, widgets
      geom.js models.js assets.js   procedural meshes for arenas, Strikers and weapons
      world.js nav.js  arenas, AO / light baking, collision, navigation graph
      actor.js combat.js bot.js     characters, weapons, projectiles, bots
      events.js        the Shardfall, Overdrive, medals, mutators, screen effects, music tension
      match.js view.js hud.js       match flow, first-person camera / viewmodel, touch HUD
      screens.js screens2.js        lobby, loadout, missions, capsules, style, settings, results, story, season
      save.js data.js i18n.js audio.js fx.js math.js
  docs/
    wechat-publish-sop.md           step-by-step publishing procedure (Chinese)
    assets/                         store icon and listing screenshots
  preview/             browser harness (wx shim + generated bundle)
  tools/               preflight, AppID / listing helpers, upload, preview bundler
```

The code is conservative ES5-style JavaScript with CommonJS modules, so it runs
with or without the DevTools ES6 transform.

## Testing status

Tested in headless Chromium through the `wx` shim: full matches on all three arenas and every mode,
bot-vs-bot soak runs with and without mutators, multi-touch controls, every menu screen,
story and season progression, rewards and economy rules, both languages, several screen sizes,
the three quality tiers, the audio fallback path, window resize, backgrounding,
recovery from an injected runtime error, and corrupted save data.

It has **not** been run inside WeChat DevTools or on physical phones from this repository's test
environment. A first pass on real devices (frame rate with post-processing on, audio start-up, safe areas)
is still needed; section E of the SOP is the checklist for it.
