# Robo Rangers: Monster Islands

A kid-friendly, open-world, first-person 3D shooter that runs in a desktop or phone browser. Built with **three.js and vanilla JavaScript**: no game engine and no build step. Most models, animation, sound effects and music are generated in code; the hero's tool, the robot buddy, the piers, the harbour tower, the Sun Locks and four recorded sounds come from the **Sunwake** asset pack (glTF models and WAV audio in `assets/sunwake/`); the only shipped files besides code are 28 small CC0 ground and surface textures.

You are a Ranger. With your robot buddy **Pip** and a squad of AI teammates you sail, drive and fly across five islands and the Moon, pop elemental goo monsters, free goo nests, break five giant bosses, collect random loot weapons, and find out what happened to Captain Orla.

It is tuned so a 3-year-old can play on **Tiny Hero** (auto-aim, auto-fire, gentle monsters, nobody ever loses) and a 13-year-old still has a fight on **Super Hero**. There are no ads, no purchases, no chat and no free-text input.

## Run locally

Any static file server works (ES modules need `http://`, not `file://`):

```bash
cd robo-rangers
python3 -m http.server 8080     # or: npx serve .
```

Open **http://localhost:8080**. three.js r160 is vendored in `js/vendor/`; the only outside request is for Google Fonts, and the game falls back to system fonts without them.

URL switches: `?q=low|med|high|ultra` forces a graphics level, `?nointro` skips the opening cinematic.

## Controls

| Desktop | Phone / tablet | Action |
| --- | --- | --- |
| `W A S D` / arrows | Left thumb (floating stick) | Walk, drive, sail, fly |
| Mouse (click to capture) | Drag on the right half | Look and aim |
| Left click / `F` | **FIRE** button (drag it to aim too) | Shoot |
| `Space` | Up arrow | Jump · helicopter up · plane bomb |
| `Shift` / `X` | Dash arrow | Dash (brief invincibility) · helicopter down |
| `E` | Green button | Use: ride, sail, exit, beacon, rocket, Workshop |
| `R` / `Tab` / `1` `2` `3` | Swap button | Change weapon |
| `Q` | Atom button | Launch the Mega Nuke |
| `T` | Squad button | Team Strike (when the squad meter is full) |
| `G` | Flag button | Squad order: follow · attack · hold |
| `V` | Car button | Beam your last vehicle to you |
| `B` | Settings | First-person / third-person view |
| `N` | Tap the minimap | Big map |
| `M` / `Esc` | The robot face | Menu |

Gamepads work too.

## What is in the game

**World.** Six seamless places: Monster Island (meadow, forest, desert, snowy peak, goo crater), Thunder Marsh, Scorpion Canyon, Ember Isle (a live volcano), Frostfang and the low-gravity Moon, plus rivers, open sea and small islets. Sail between docks, light travel beacons to fast-travel, and take the rocket to the Moon.

**Weather and hazards.** Twelve weather states roll in per island: rain, fog, thunderstorms with ground-strike warnings, a tornado that hunts you, sandstorms, falling ash and cinder rain, snow, and blizzards with a cold meter. Lava rivers, telegraphed strikes (lightning, meteors, ice spikes, eruptions, geysers) and lingering fire, toxic and ice zones change how each island plays.

**Elements.** Goo, Fire, Ice, Volt, Earth, Toxin and Light. Every monster and weapon has one; each element has a counter and leaves a status effect.

**Monsters and bosses.** Thirteen monster kinds, including swarming Skitters, Stingers, exploding Boomers, Wisps, Sparkjellies, sand Burrowers and Golems with weak points, plus gold elites. Five island bosses (Voltra the Storm Eel, King Skitter, Magmaw the Lava Golem, Glacia the Frost Wraith and NOVA) each have three phases, telegraphed attacks, a weak spot and a break meter. The Goo King still waits under his shield.

**Weapons.** Eleven weapon families (Bubble Caster, Blaster, Zapper, Scatter, Cannon, Railgun, Sunbeam, Seeker, Arc Caster, Dragon, Ricochet), five rarities, a rolled element and perks from a pool of fourteen. Weapons drop from monsters, chests and capsules (pick one of three), level up to 10, and salvage into scrap. Hits have markers, crits, hit-stop, screen shake and haptics.

**Staying alive.** Shield and health, a dash with a short invincible window, and **Second Wind**: when you fall you get a few seconds to pop a monster or be picked up by a teammate before Pip beams you out. Nothing is ever lost.

**Squad.** Four AI rangers join through the story: Blaze (assault), Patch (medic), Anvil (guardian) and Comet (sharpshooter). They fight, revive each other and you, take orders, charge a Team Strike, talk during missions, and grow a bond with you through conversations.

**Story.** A 29-step campaign with skippable cinematics and dialogue scenes that have choices. It is about a lost captain, a lonely machine and a team that looks after each other.

**Make it yours.** Eight suits, twelve colour tints, five helmets, five backpacks, eight hats, trails, Pip paint jobs, a generated call sign, and a third-person view to see it all.

**Reasons to come back.** XP and ranks, three skill trees (Agility, Strength, Intelligence), daily and weekly quests, a 30-tier Star Track, 35 badges, a monster and boss Codex that fills in as you play, 20 tech cards with real science facts and quizzes, 20 robot modules to build, daily gifts, and three replayable challenge modes (Arena Rush, Sky Trial, Boss Rush) with scoreboards.

**Vehicles.** Zoom Buggy, Wave Skipper boat, Boom Tank, Whirly Bird helicopter and Sky Dart plane.

**Saving.** Three save slots on the device, autosave, and an export / import backup code. When the page is hosted somewhere that provides a shared data store (see below), best scores go to a shared scoreboard and a private cloud copy of the save is kept.

## Sunwake assets

The Sunwake pack supplies seven glTF 2.0 models (metres, +Y up, vertex-colour and factor materials, node animation) and four 48 kHz recordings. They are loaded by `js/assets.js`, which merges each model into a few draw calls and keeps its animation clips.

| Asset | Where it is used |
| --- | --- |
| `Pip.glb` (0.61 m) | The robot buddy, at its real size. `Idle_Hover` loops; `Rescue_Cheer` plays when a lock opens, a mission is done, a rare weapon drops or you level up. Hats and paint jobs still apply. |
| `BubbleCaster.glb` (0.55 m) | The first-person tool for every weapon family: the enamel colour, the bell and a small add-on change per family, and the glow takes the weapon's element colour. `BubblePulse` plays on each shot. |
| `SunLock.glb` (1.10 m) | Eighteen Sun Locks, three per island (on the five sea islands one of them floats over the pier). Two hits with any tool open one (`Float` → `Unlock`). Opening all three restores the island's light path: its beacon turns gold, you earn 10% more XP there, and at home the harbour lamp comes on. |
| `Splash.glb` | The water crown when a bubble bursts or a lock is struck (`Splash_Hit`, pooled). |
| `Pier.glb` (4 m segments) | Every dock: nine segments run 36 m out over the sea on piles. You walk on the deck between the handrails. |
| `ShellTower.glb` (15.3 m) | The Sunport tower on a terrace above the home harbour, with a lamp that turns once every twelve seconds. |
| `Beacon.glb` (0.85 m) | A heart-panel kiosk beside each travel beacon (`Heartbeat`). |
| `Launch.wav`, `Impact.wav`, `Unlock.wav`, `Pip.wav` | Bubble Caster shot, bubble / lock impact, lock opening, Pip's cheer. |

The Bubble Caster is a new weapon every ranger starts with. Its bubbles lose speed to air drag, drift with the wind, and burst into a soaking: soaked monsters take 35% more Volt and Ice damage and 30% less Fire damage, and fires on them go out.

Some hosts will not serve `.glb` files to every visitor, so the same seven models are also kept as base64 in `assets/sunwake/models.pack.js`. The game fetches the `.glb` files first and loads that module only if a fetch fails. Regenerate it with `node tools/embed-models.mjs` after changing a model. If a model cannot be loaded either way, the game falls back to its older built-in shape.

## Real-world units

One game unit is one metre, and the numbers are meant to be the real ones (`js/physics.js`).

- **Gravity** is 9.81 m/s² on Earth and 1.62 m/s² on the Moon. A jump leaves the ground at 4.4 m/s: about 1 m high on Earth, about 6 m and five seconds of hang time on the Moon. Falling bodies stop accelerating at 54 m/s in air; there is no such limit on the Moon.
- **You** are about 1.5 m tall with eyes at 1.36 m, and run at 23 km/h. The tool is held at arm's length.
- **Shells, bombs and monster spit** fly true parabolas, and aim-assisted shots solve the arc exactly instead of guessing. A bomb leaves the plane with the plane's own velocity.
- **Zoom Buggy**: 0–90 km/h in about five seconds, 1 g of braking, and tyres that let go at about 1.5 g sideways (2.3 g on Tiny Hero). The body dives, squats, leans and bounces on its springs.
- **Boom Tank**: 40 km/h, a hull that turns at 52° a second, and a gun that rocks it back.
- **Wave Skipper**: thrust against water drag, and a bow that climbs as the hull gets onto the plane.
- **Whirly Bird**: 94 km/h, with a two-blade rotor whose 12.6 beats a second you can hear.
- **Sky Dart**: lifts off at 86 km/h after a 70 m roll, trades height for speed, and turns at g·tan(bank) ÷ v (up to 62° of bank, about 2 g; Tiny Hero gets a tighter turn).
- **Weather**: rain falls at about 9 m/s and snow at about 1.5 m/s. The weather chip shows wind in km/h.
- **Instruments**: while riding you see speed (km/h, knots on the boat), height above ground and compass heading.

Still arcade on purpose: nobody takes fall damage, vehicles cannot roll over or stall, and aim assist stays on for young players.

## Sound

`js/audio.js` is a small spatial engine on WebAudio.

- Every world sound has a position. It is panned from the listener's real position and facing (HRTF on machines with six or more cores, equal-power panning elsewhere).
- Loudness follows the inverse-distance law from a reference distance per source, so a cannon carries further than a footstep. Air absorbs the high frequencies with distance.
- Sound arrives late by distance ÷ 343 m/s. Lightning a kilometre away is heard about three seconds after the flash.
- Doppler shift from the listener's speed, a generated convolution reverb, and a hillside echo that depends on the terrain (strong in the canyon and on the glacier, weak at sea).
- Footsteps depend on the ground: grass, sand, rock, timber pier, metal, snow, shallow water, ash and moon dust.
- Engines are built from firing frequency, gear changes, rotor or propeller blade-pass, track clatter and wind / water rush.
- Ambience: gusting wind, leaves, rain, surf that breaks about every seven seconds near the shore, birds by day, crickets at night, gulls on the coast, lava on the ember isle.
- **The Moon has no air.** World sounds are cut to a low thud that fades within a few metres, your own tool is heard muffled through the suit, there is no reverb or echo, and you hear your suit's fans and your own breathing.

## Multiplayer groundwork

The squad is driven through `js/net.js`: every teammate, local or remote, acts on small "intent" messages (move target, aim, fire, ability, revive). Today the intents come from the built-in AI. A network transport only has to deliver other players' intents into the same seam. No real networking is included yet.

The scoreboard uses an optional host-provided document store (`claude.use("db")`). Without it the game shows friendly NPC rivals only. With it, a player's generated call sign, level and best scores are visible to other people who can open the same page.

## Rendering

- Physically based materials with image-based lighting from the generated sky, and sun shadows. The Sunwake models keep their own metalness, roughness and emission per vertex and get wet in the rain like everything else.
- HDR pipeline: fog, bloom, god rays, ACES tone mapping, colour grading per island and weather, FXAA.
- Splatted terrain with triplanar rock and ground that gets wet in the rain.
- Animated ocean with swell, foam, depth colour and sky reflection; lava and ice surfaces.
- Layered clouds, a day and night cycle, stars, and the Earth hanging over the Moon.
- Instanced, wind-animated grass and trees with distance LOD; far props are culled by distance.

Graphics level is picked automatically (phones start at Low or Medium, desktops at High) and resolution adapts to hold the frame rate. This is real-time WebGL: it aims for a clean, cinematic look, not ray-traced realism.

## Project layout

```
robo-rangers/
├── index.html          page shell and HUD markup
├── css/style.css       visor-style HUD, menus, touch layout
├── assets/tex/         CC0 PBR ground and surface textures
├── assets/sunwake/     Sunwake pack: models/*.glb, audio/*.wav, models.pack.js (embedded copy)
├── tools/              embed-models.mjs, which writes models.pack.js
└── js/
    ├── main.js         boot, game loop, cameras, cinematics, glue
    ├── config.js       every tuning number and content table
    ├── gfx.js          renderer setup, quality tiers, textures, shared uniforms
    ├── assets.js       glTF / WAV loader, draw-call baking, animated instances
    ├── physics.js      real-world constants and ballistics
    ├── sunwake.js      Sun Locks, splash effect, island light paths
    ├── viewmodel.js    the first-person tool built on the Bubble Caster
    ├── post.js         HDR post-processing chain
    ├── sky.js          sky dome, sun and moon, clouds, stars
    ├── terrain.js      height field, islands, zones, ground layers
    ├── water.js        ocean, rivers, lava and ice surfaces
    ├── flora.js        grass, trees, rocks (instanced)
    ├── world.js        scenery, colliders, docks, beacons, minimap
    ├── weather.js      weather fronts, rain / snow / ash, tornado, lightning
    ├── hazards.js      telegraphed strikes and lingering elemental zones
    ├── geo.js          merged-primitive geometry builder and materials
    ├── models.js       v1 models (monsters, vehicles, props)
    ├── models2.js      v2 models (new monsters, bosses, rangers, weapons, boat)
    ├── player.js       first-person controller, dash, aim assist, viewmodel
    ├── avatar.js       the ranger body, suits, third-person view, portraits
    ├── weapons.js      projectiles, beams, chains, explosions, the nuke
    ├── loot.js         weapon rolls, rarity, perks, capsules, salvage
    ├── enemies.js      monster AI, statuses, nests, the Goo King
    ├── bosses.js       multi-phase island bosses
    ├── squad.js        AI teammates, orders, bonds, Team Strike
    ├── net.js          the intent seam for future networked players
    ├── story.js        dialogue scenes and characters
    ├── missions.js     story chain, bounties, badges, daily gift
    ├── meta.js         quests, Star Track, codex, challenge modes, scoreboards
    ├── vehicles.js     buggy, boat, tank, helicopter, plane
    ├── companion.js    Pip, the robot buddy
    ├── pickups.js      coins, parts, chests, crates, tech cards, sky rings
    ├── ui.js           HUD, minimap, menus, dialogue, pop-ups
    ├── fx.js           particles, rings, flashes, floating text
    ├── audio.js        spatial sound engine: effects, engines, ambience, music
    ├── input.js        touch, mouse, keyboard and gamepad
    ├── save.js         save slots, repair, export / import
    ├── util.js         maths helpers, noise, event bus
    └── vendor/         three.module.js, GLTFLoader.js, BufferGeometryUtils.js
```

## Credits

- [three.js](https://threejs.org) r160 with its GLTFLoader and BufferGeometryUtils add-ons, MIT licence.
- Sunwake asset pack (models, animation clips and recordings), supplied by the project owner.
- Ground and surface textures from [Poly Haven](https://polyhaven.com), CC0.
- Fonts: Chakra Petch, Titan One and Nunito (SIL Open Font Licence) from Google Fonts.
