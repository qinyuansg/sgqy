# TOFU RUN — Alpine Delivery ❄️

A 3D downhill snowboarding game for phones and browsers, built with **three.js and vanilla JavaScript only** — no game engine, no build step, and **every asset (art, sound and music) is generated at runtime**.

Oma Greta's tofu shop sits at the summit; the village of Sankt Lorenz is five zones below. Carry the tofu down the mountain: carve the corduroy, pop ollies, spin and grab off the kickers, grind the rails, thread the delivery gates — and stay ahead of Rook, the courier REDLINE Logistics sent to take the route from you.

## Run locally

Any static file server works (ES modules require `http://`, not `file://`):

```bash
cd tofu-run
python3 -m http.server 8080     # or: npx serve .
```

Then open **http://localhost:8080** in a modern browser. three.js is vendored in `js/vendor/`, so nothing is fetched.

URL switches for testing: `?q=0…3` pins the picture quality (0 = best), `?ghost` turns crashes off.

## Controls

| Touch | Keyboard | Action |
| --- | --- | --- |
| Hold the left / right side | `A` `D` or `←` `→` | Carve · spin in the air |
| Hold both sides | `S` or `↓` | Tuck · let go to ollie · grab in the air |
| Double-tap a side, or tap the meter | `SPACE` ×2 or `SHIFT` | Boost (needs 25% meter) |
| Pause button | `P` / `Esc` | Pause |
| | `R` · `M` | Restart · mute |

Menus and results are driven by buttons only, so a stray tap never starts or restarts a run. The run pauses and goes silent when the app moves to the background.

## How it plays

**One run** is a descent through five zones of 1 km each — Summit Ridge at dawn, Glacier Bowl at midday, Pine Forest at golden hour, Lantern Village at dusk, Moonlight Valley under the aurora — after which the mountain loops, faster and busier.

- **Score = distance + style.** Every style move (landed trick, grind, close call, linked carves, fresh tracks, delivery) adds to a chain, and the chain multiplies the next move, up to ×6. The chain only runs down while the board is on the snow.
- **Tricks.** Tuck and release to ollie; in the air hold a side to spin and both to grab. Let go and the board settles onto the nearest clean half-turn. Land square for the points, a bit off for a sketchy landing that drops the chain, sideways for a wipeout that costs speed and lets Rook close in. Odd half-spins leave you riding switch.
- **Rails.** Ride onto the run-up, or drop onto the steel from the air. Lean while grinding for a boardslide.
- **Deliveries.** Each gate is a lit lane between two pylons. Ride through it to make the drop; the dead centre is a perfect drop. Miss it and Rook gains ground.
- **Rook.** He follows your line and gets quicker in every zone. Speed, boosts and deliveries keep him back; he surges every half minute.
- **Hazards.** Skiers — alone or in ski-school snakes, some drifting onto your line — trees, chalets and lift towers end the run. A helmet from the gear shop saves you once or twice.

**The ladder** is what a run is for:

- **Missions.** Three at a time, set by your rank. Some are single-run feats ("land a 360"), some add up across runs ("ride 2,500 m in total"). Finish all three to rank up.
- **Ranks.** 24 levels in six chapters — Trainee, Courier, Piste Runner, Freerider, Mountain Ace, Route Legend. Each chapter opens a story dispatch and a new board. After level 24 the missions keep coming, generated and steeper.
- **Coins and gear.** Runs pay coins for score, deliveries, missions, a daily first-run bonus and every rank. Coins buy wax (top speed), edges (turning), a bigger boost flask, an orb magnet and helmets.

Everything is saved on the device (`localStorage`). There are no accounts, ads, purchases or network calls.

## Project structure

```
tofu-run/
├── index.html          # HUD, screens and sheets, import map
├── css/style.css       # glass HUD, menus, responsive layouts
└── js/
    ├── main.js         # states, loop, camera, input, scoring, quality tiers
    ├── config.js       # physics and scoring constants, math helpers
    ├── zones.js        # the five zones: sky, light, fog, hazards
    ├── progress.js     # save file, missions, ranks, story, coins, gear
    ├── world.js        # terrain, kickers, trees and their shadows, chairlift,
    │                   #   village, sky shader, zone lighting, snowfall
    ├── player.js       # carve / tuck / ollie / spin / grab / grind physics, rider
    ├── rival.js        # Rook: follows your recorded line, paced by zone
    ├── entities.js     # orbs, skiers, delivery gates, rails, collisions
    ├── particles.js    # snow spray and sparks, speed lines, board track
    ├── post.js         # HDR bloom + filmic tone mapping + vignette
    ├── audio.js        # WebAudio: generative soundtrack, wind, edge, all SFX
    ├── hud.js          # DOM bindings for the HUD and every screen
    └── vendor/three.module.js   # three.js r160
```

## Technical notes

- The slope is an **analytic height field**. Physics queries it exactly, and terrain, kickers, rails and trees are generated from it deterministically as you descend and recycled behind you. Kickers are part of the field, so launches come from real vertical velocity.
- **Rendering** goes to a half-float multisampled target; a bright pass is blurred at quarter and eighth resolution and composited with ACES tone mapping. Lights that should glow (lanterns, windows, orbs, rails) are simply brighter than 1.0. Four quality tiers; the game steps down by itself when the frame rate cannot be held.
- **Snow** gets its corduroy and sun glints in the standard material's shader; trees cast instanced, zone-aware sun shadows without a shadow map.
- **Music** is a 16-step sequencer over two four-bar chord phrases; pluck, bass, kick, hat and clap layers come in with speed and the style chain.
- Haptics use the Capacitor Haptics plugin when the game runs inside the iOS app and `navigator.vibrate` elsewhere.
