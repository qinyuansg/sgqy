# TOFU RUN — Alpine Delivery

A downhill ski game for phones and browsers. You are a courier on skis: Oma Greta's tofu shop sits on the summit, her customers live below, and Rook of REDLINE Logistics — black jacket, snowboard — is behind you and wants the parcel.

One descent is 5 km long and drops about 1,400 m. The mountain, the people, the lift, the forces on the skis and the sound of the snow are built to real measurements in metres, seconds and kilograms. It is written in plain JavaScript on **three.js** (vendored, r160): no game engine, no build step, no recordings, no downloads while playing.

## Run it

Any static file server will do (ES modules need `http://`, not `file://`):

```bash
cd tofu-run
python3 -m http.server 8080     # then open http://localhost:8080
```

`?q=0…3` pins the picture quality (0 is the best), `?ghost` turns crashes off.

## Controls

| Touch | Keyboard | What the skier does |
| --- | --- | --- |
| Hold the left / right side | `A` `D` or `←` `→` | Turns. Held on, the turn becomes a skid and ends in a hockey stop. In the air: spins |
| Hold both sides | `S` or `↓` | Tucks. Let go at the edge of a roll to jump off it. In the air: grabs |
| Tap both sides | tap `S` or `↓` | Hops |
| Double-tap a side | `SHIFT` or `SPACE` twice | Racing tuck, as long as there is flow |
| Pause button | `P` or `Esc` | Pauses |
| Settings › Helmet camera | `C` | Changes between the chase and the helmet camera |
| | `R` · `M` | Starts again · mutes |

There is no brake. One slows down the way a skier does: stand tall, turn across the hill, skid. A carved turn can only be taken as far as the edges can still bring one back on the width of a piste; the faster one goes, the smaller that angle is (its tangent is 12 m/s ÷ speed). Whoever holds on beyond it skids, and from 70 km/h stands after about 70 m.

## How it plays

- **Gates.** Sets of five to seven giant-slalom gates with a blue line sprayed on the snow. Pass on the side the line runs. Every gate gives flow and points; a set without a miss gives a bonus.
- **Drops.** Ride under the red banner and the tofu goes to the stand beside it; through the middle it is a perfect drop. The lane narrows as the mountain gets harder. A drop also puts metres between you and Rook, a missed one lets him come closer.
- **Rook** rides the line you have just ridden, with a pace of his own that rises from zone to zone and a sprint every half minute. If he reaches you, the run is over.
- **Air** comes from the ground alone: every 330 m or so the piste rolls over into a steeper pitch, with a shaped lip on the marked line. How far one flies follows from the speed. Land square; half turned round is ugly and costs the chain, sideways is a fall.
- **Flow** fills with gates, linked turns, drops, tricks and close calls. It buys a few seconds in the tightest tuck there is.
- **The chain.** Style moves in a row multiply each other, up to ×6. Gates and a good rhythm of turns keep it alive.
- **What ends a run:** trees, rocks, lift towers, houses, fences at speed, other people, Rook. Below 16 km/h one only bumps into things, and a safety net catches you at any speed. A helmet from the shop gets you up again, and Rook has to swerve round you.
- **Finding a way round.** Stopped by a wall, a rock or a tree, one looks round for the nearest way past it and shuffles there, to the side the finger asks for. Off the piste, holding toward it means traversing back to it. The nets hold from outside, too; whoever comes slowly ducks through them.
- **Nothing is lost.** Whatever has been ridden counts when a run is started again, or when the phone throws the game out of memory during a call.

**The ladder.** 24 levels with three missions each, in six chapters. Some missions are feats of one run ("fly 35 m", "hold 2 g in a turn"), some add up over days. Every chapter brings a piece of the story and a new pair of skis; after level 24 the missions keep growing. Coins from runs buy wax (less drag), edges (more grip), stronger legs (a longer racing tuck), a cleaner line (gates count from further out) and helmets. Everything is kept on the device. There are no accounts, advertisements, purchases or network calls.

## The mountain

| Distance | Zone | Hour | What is there |
| --- | --- | --- | --- |
| 0–1 km | Summit Ridge | sunrise, sun 7° high | wind-scoured ridge, low cloud in the valley, gondola station |
| 1–2 km | Glacier Bowl | midday, clear | wide fresh corduroy, the lake far below, busiest with skiers |
| 2–3 km | Pine Forest | golden hour | narrow piste between spruces, the deepest powder |
| 3–4 km | Lantern Village | blue hour | chalets, church, lanterns, wooden fences |
| 4–5 km | Moonlight Valley | night | floodlit piste, refrozen and fast |

After 5 km the sun rises again and the descent repeats, harder. The gradient is 16° on average, 4° on the flattest benches and 24° on the steepest pitches: a red run with black stretches.

## Real numbers

### Forces (`js/config.js`, `js/skier.js`)

Speed is never set by the game. Gravity along the slope gives it; air, snow and turning take it. `node tools/physics-check.mjs` rides test slopes and compares the results with the closed-form solutions.

| Quantity | In the game | What it was measured against |
| --- | --- | --- |
| Rider with kit | 78 kg | 60 kg and boots, skis, poles, clothes, pack |
| Drag area, standing / normal / tuck / racing tuck | 0.60 / 0.45 / 0.27 / 0.20 m² | skiers in a wind tunnel: 0.3–0.95 m² in everyday postures [1], racers in a tuck about 0.2 [2] |
| Glide friction, groomed / hard / powder | 0.04 / 0.028 / 0.05 | 0.023–0.139 measured on snow [3] |
| Grip in a turn, groomed / hard / powder | 1.3 / 0.95 / 1.0 g | the speeds and turn radii of World Cup giant slalom [4] work out at about 1.4 g; leisure skiers stay well below |
| From one edge to the other | 0.46 s | chosen |
| Hockey stop | 6.4 m/s², 15 m from 50 km/h on the flat | chosen from sliding friction 0.65 |
| Hop / full spring off the legs | 1.3 / 2.4 m/s | chosen; about 3 m/s is the most one gets in ski boots |
| Landing that knocks you down | like a drop of 3.3 m onto the flat | chosen; jumps for learners are advised to stay below 1.5 m [5] |

What comes out: 77 km/h in a normal stance on 10°, 127 km/h in a tuck on 15°, a 22 m turn at 60 km/h, 30 m of flight off a roll at 90 km/h. Ordinary skiers were clocked at about 43 km/h on average [6]; a robot that rides this game well averages 77–95 and touches 130.

### Sizes

| Thing | Metres | From |
| --- | --- | --- |
| Your skis | 1.63 long | a common women's all-mountain length |
| You · Rook · children | 1.68 · 1.80 · 1.16 tall | usual body proportions |
| Rook's snowboard | 1.58 long, 0.255 at the waist | a common all-mountain board |
| Giant-slalom gate | poles 30 mm, 1.83 above the snow; panel 0.75 × 0.50, 1.0 up | FIS specifications [7, 8] |
| Safety net · paling · village fence | 2.0 · 1.2 · 1.1 high | B-nets, chestnut paling |
| Corduroy | ridges 34 mm apart, 5.4 m to a groomer pass | a 5.48 m tiller [9]; the ridge spacing is measured off a picture |
| Gondola | ten seats, 64 mm ropes 6.4 m apart, 6 m/s, towers 15 high every 150 | [10], whose maker allows up to 7 m/s; tower height and spacing chosen |
| Floodlights | 12 m masts every 40 m | usual practice for ski runs |
| Spruces | up to 22 | usual at 1,500–1,800 m |
| Piste | 24–44 wide, up to 24° | blue to 25 %, red to 40 %, black above, as DIN 32912 and ÖNORM S 4611 are widely quoted (the standards themselves are sold and were not read) |

### Sources

The papers were consulted through abstracts and summaries, not read from end to end. Where they give a range the game picks a value inside it; "chosen" marks an estimate.

1. F. Wolfsperger, F. Meyer, M. Gilgien, *J. Sci. Med. Sport* 24 (2021) 1082–1087, [doi:10.1016/j.jsams.2021.05.005](https://doi.org/10.1016/j.jsams.2021.05.005)
2. O. Elfmark, L. M. Bardal, "An Empirical Model of Aerodynamic Drag in Alpine Skiing", *Proceedings* 2 (2018) 310, [doi:10.3390/proceedings2060310](https://doi.org/10.3390/proceedings2060310)
3. F. Wolfsperger, F. Meyer, M. Gilgien, "The Snow-Friction of Freestyle Skis and Snowboards Predicted From Snow Physical Quantities", *Front. Mech. Eng.* 7 (2021) 728722, [doi:10.3389/fmech.2021.728722](https://doi.org/10.3389/fmech.2021.728722)
4. M. Gilgien, J. Spörri, J. Kröll, P. Crivelli, E. Müller, "Mechanics of turning and jumping and skier speed are associated with injury risk in men's World Cup alpine skiing", *Br. J. Sports Med.* 48 (2014) 742–747
5. J. K. Moore, B. Cloud, M. Hubbard, C. A. Brown, preprint [engrXiv 1585](https://engrxiv.org/preprint/view/1585), quoting the Swiss Council for Accident Prevention; the idea of measuring a landing as a drop: N. Petrone, M. Cognolato, J. A. McNeil, M. Hubbard, [arXiv:1611.04448](https://arxiv.org/abs/1611.04448)
6. J. Shealy, C. Ettlinger, R. Johnson, "How Fast Do Winter Sports Participants Travel on Alpine Slopes?", *J. ASTM Int.* 2(7) (2005)
7. FIS, [Specifications for gate panels, alpine courses](https://assets.fis-ski.com/f/252177/a6692fcb69/specifications_for_gate_panels_alpine_courses_2019.pdf)
8. FIS, [Specifications for flex poles, alpine courses](https://assets.fis-ski.com/f/252177/fc0f441715/specifications_for_-flex_-poles_alpine_courses_nov-2020.pdf)
9. PistenBully, [600 Polar data sheet](https://www.pistenbully.com/_Resources/Persistent/8/9/e/4/89e49794c6acc5c0797fc896c32362acdb6ef2ad/Datenblatt_600Polar_EN_AWB_neu.pdf)
10. Doppelmayr, [D-Line brochure](https://doppelmayr.com/wp-content/uploads/2022/11/D-Line_EN.pdf) (10-MGD)

### Where the game is not real

- A run is five kilometres of the right weather, hour after hour of it in four minutes.
- The racing tuck pushes a little (up to 1.9 m/s²) besides cutting the drag. It is the reward for good skiing.
- The skier spins at up to 540° a second, which few people can do in ski boots.
- Rook follows a rule, not the laws of motion: he keeps near you so that there is a chase.
- A skid that would carry her off the piste bites up to half as hard again, so that stopping does not end among the trees.
- Skis are rigid. How they bend, and how the sidecut shapes a turn, is summed up in one number, the grip.

## Sound

Nothing is recorded. `js/sounds.js` works out noise loops and 33 short clips sample by sample while the menu is showing; `js/audio.js` plays them through one permanent set of filters. Wind grows with the speed of the air at each ear and with the posture. Each ski has its own voice: hiss, carve, scrape, ice, powder. Crossing groomed snow at an angle makes the buzz of the ridges, whose pitch is speed × sine of the angle ÷ 3.4 cm. Other skiers, the gondola, trees and the church bell come from where they are. The band steps back as one gets faster and comes forward in the air. There is one mix for headphones and one for the speaker of a phone.

On an iPhone the sound follows the silent switch, and stops when the app goes into the background.

## Picture

- The snow is a mesh cut from a formula (`js/terrain.js`), and everything else — physics, trees, cameras, sound — asks the same formula where the snow is.
- `js/zones.js` holds the colours that snow, sky and peaks should have on the screen at that hour. `js/look.js` runs them backwards through the film curve to find the sun and sky light that give them.
- Groomed snow is lit ridge by ridge: the corduroy, 3.4 cm apart, is a formula in the shader, and the sun does not reach the bottom of its grooves. What the comb leaves between the ridges and the tracks of 22 skiers are worked out once at the start as one picture, 21.6 m wide and 100 m long (`js/piste.js`).
- At sunrise cloud lies in the valley. Each line of sight is led through it step by step (`js/sky.js`), so hills look out of it and its edges are soft.
- The far mountains were grown and eroded offline, then stored as light, land and distance (`tools/panorama.c`), so one picture serves every hour. The same goes for the spruces (`tools/spruce.c`): photographs in the distance, real boughs on a stem with bark, its foot in a heap of snow, from 36 m (from less where the forest is dense). Boughs that come between the camera and the skier dissolve. Below the summit the piste was cut through a wood: tall trees stand right beside it for a few dozen metres at a time, and their shade lies across the snow.
- The panels of the gates are cloth: the folds are in the mesh, the wind fills them more and less, and the sun shines through the weave. Up to 170 m away a gondola cabin has real panes; behind them sit the people going up, and their skis stand in the racks outside.
- Boulders are blocks cut along joints (`js/rocks.js`); breaks, bands, lichen and the snow on their ledges are worked out for every pixel.
- Near shadows are drawn every frame around the rider; the long shade of trees, houses and masts, and the light of lanterns and lit windows on the snow, are drawn once per 100 m.
- Float target, multisampling, bloom, a motion blur worked out from depth and shutter time, filmic tone curve. Four levels of quality; during a run the game steps down when it cannot hold the frame rate. At the start it checks that the graphics driver really delivers a picture, and does without the effects if it does not.

## Files

```
index.html            HUD, menus, sheets, import map
css/style.css
js/
  main.js             states, input, scoring, main loop, quality levels
  config.js           physical constants, tuning, small maths
  terrain.js          the mountain as a formula: height, piste, snow, rolls, lift line
  zones.js  look.js   the five hours of the day, and the light that makes them
  skier.js  player.js forces on a skier; what a finger means
  stance.js figure.js how a body answers forces; people, skis, clothes
  rival.js people.js  Rook; everyone else on the piste
  course.js entities.js  gates and drops; passing, missing, hitting
  progress.js hud.js  save file, ladder, story, shop; everything written on the screen
  world.js            streams the mountain in pieces of 100 m
  ground.js piste.js forest.js rocks.js village.js props.js lift.js dye.js build.js kit.js
                      snow, what groomer and skiers leave in it, trees, boulders, houses, nets and lamps, gondola, paint on snow, building blocks, the one lit material
  sky.js shade.js particles.js post.js camera.js
  audio.js sounds.js
  tex/                pictures made by tools/
  vendor/three.module.js
tools/                not part of the app
  physics-check.mjs   rides test slopes and compares with theory
  play-check.cjs      plays the game in a headless browser: 218 checks, from double taps to saved games
  pilot.js            the rider for it
  panorama.c .py  spruce.c .py  facade.py    make js/tex
```

## Checking a change

`node tools/physics-check.mjs` takes a second. `node tools/play-check.cjs` needs [Playwright](https://playwright.dev) and about eight minutes; name one or more suites (`touch gear mech hits desk save thumbs phone free loop`) to run them side by side. Neither says anything about how fast the game is on a phone, how it sounds, or how it feels.

## Putting it into an iPhone app

Copy `index.html`, `css/` and `js/` (6 MB) into the web folder of a [Capacitor](https://capacitorjs.com) project; `tools/` stays behind. Vibration uses the Capacitor Haptics plugin when it is there and `navigator.vibrate` elsewhere. The layout keeps clear of the notch and the home bar in both orientations. The game needs WebGL 2.
