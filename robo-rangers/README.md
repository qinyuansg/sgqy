# Robo Rangers: Monster Island

A kid-friendly, open-world, first-person 3D shooter that runs in a phone browser. Built with **three.js and vanilla JavaScript only**: no game engine, no build step, and **every model, texture, sound effect and music note is generated in code** at runtime.

You are a Ranger. With your robot buddy **Bolt** you explore a 1 km island, pop goo monsters, free goo nests, drive and fly four vehicles, collect tech cards that teach how real robots work, build robot modules at the Workshop, and finally launch a Mega Nuke at the Goo King's shield.

It is tuned so a 3-year-old can play on **Tiny Hero** (auto-aim, auto-fire, gentle monsters, nobody ever loses) and a 13-year-old still has a fight on **Super Hero**.

## Run locally

Any static file server works (ES modules need `http://`, not `file://`):

```bash
cd robo-rangers
python3 -m http.server 8080     # or: npx serve .
```

Open **http://localhost:8080** on a phone or desktop browser. three.js r160 is vendored in `js/vendor/`; the only network request is for two Google Fonts, and the game falls back to system fonts without them.

Useful URL switches: `?q=low|med|high` forces a graphics level, `?nointro` skips the opening cinematic.

## Controls

| Phone / tablet | Desktop | Action |
| --- | --- | --- |
| Left thumb (floating stick) | `W A S D` / arrows | Walk, drive, fly |
| Drag anywhere on the right | Mouse (click to capture) or right-drag | Look and aim |
| **FIRE** button (drag it to aim too) | Left click / `F` | Zap |
| Up arrow | `Space` | Jump · helicopter up · plane bomb |
| Down arrow (helicopter) | `Shift` | Helicopter down |
| Green button | `E` | Ride / exit / open the Workshop |
| Swap button | `R`, `Tab`, `1`–`4` | Change blaster |
| Atom button | `Q` | Launch the Mega Nuke |
| Car button | `V` | Beam your last vehicle to you |
| Bolt's face | `M` / `Esc` | Menu |

## What is in the game

- **Open world**: one seamless island with five biomes (meadow, forest, desert, snowy peak, goo crater), a day and night cycle, lakes, a lighthouse, radio towers, 26 treasure chests and 14 sky rings.
- **Robotics theme**: Bolt follows you, talks you through every step, and gains abilities from 12 modules you build (laser eye, monster radar, coin magnet, bubble shield, jet boots, vehicle beamer and more). Glitch Bots are good robots covered in goo; zap the goo to rescue them and they move in at Robo Base.
- **Vehicles**: Zoom Buggy, Boom Tank, Whirly Bird helicopter and Sky Dart plane. Each unlocks as you free nests. Nothing stalls or crashes.
- **Weapons**: Spark Blaster, Rapid Zapper, Star Scatter, Boom Cannon (each with 5 upgrade levels), vehicle guns, tank shells, plane bombs and the Mega Nuke.
- **Monsters**: Gloop, Chomper, Spitter, Flapper, Brute, gold elites, and the Goo King boss. They pop into confetti and coins.
- **Progression**: XP and ranks, three skill trees (Agility, Strength, Intelligence) with perks at levels 3, 6 and 10, a 15-step story, rotating bounties, 22 badges, combo chains, daily gifts and streaks, hats and paint jobs for Bolt.
- **Knowledge**: 12 tech cards (sensors, motors, batteries, magnets, gears, code, AI, lasers, solar power, rockets, wings, atoms), each with a short fact and an optional one-question quiz.
- **Cinematics**: an opening fly-over, a boss reveal and a letterboxed nuke shot, all skippable.

Progress saves to `localStorage` on the device.

## Project layout

```
robo-rangers/
├── index.html         page shell and HUD markup
├── css/style.css      "sticker sheet" HUD, menus, touch buttons
└── js/
    ├── main.js        boot, game loop, cameras, cinematics, progression glue
    ├── config.js      every tuning number and content table
    ├── world.js       terrain, water, sky, scenery, colliders, minimap
    ├── models.js      all low-poly models (monsters, vehicles, Bolt, props)
    ├── geo.js         merged-primitive geometry builder and shared materials
    ├── player.js      first-person controller, aim assist, weapon viewmodel
    ├── weapons.js     projectiles, explosions, the nuke
    ├── enemies.js     monster AI, nests, the Goo King, rescued robots
    ├── vehicles.js    buggy, tank, helicopter, plane
    ├── companion.js   Bolt
    ├── pickups.js     coins, parts, chests, tech cards, sky rings
    ├── missions.js    story chain, bounties, badges, daily gift
    ├── ui.js          HUD, minimap, objective marker, menus, pop-ups
    ├── fx.js          particles, rings, flashes, floating text
    ├── audio.js       synthesised sound effects, engines and music
    ├── input.js       touch, mouse and keyboard
    ├── save.js        guarded localStorage profile
    ├── util.js        maths helpers, noise, event bus
    └── vendor/three.module.js
```

## Performance notes

Graphics level is picked automatically (phones start at Low or Medium, desktops at High) and the render resolution adapts to hold the frame rate. Scenery, particles, loot and projectiles are instanced; a typical frame is 100 to 160 draw calls. The game has been exercised with automated playthroughs in headless Chromium at phone sizes in both orientations; it has not been profiled on a wide range of physical devices.
