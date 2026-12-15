# Starlight Kitchen · 星光厨房

A 3D cooking game for a four-year-old. The child and **Bobo**, a small golden toy robot, cook for hungry plush animal friends in a night-time kitchen. Everything is done by tapping or stirring with a finger, nothing can be failed, and no reading is needed: every hint is a picture, a pointing hand and a spoken line, in English or Chinese.

Under the play sits one idea, taken from an infographic about what a school for the AI era should teach. Its thinking loop (start from a real need, build from parts, work with an AI helper but keep your own judgment, test, then share widely) is turned into five kitchen steps that repeat for every dish until they become a habit.

## The five steps

| Step | What the child does | The idea behind it |
| --- | --- | --- |
| **Ask** 问 | Taps the hungry friend to hear the wish. Sometimes Bobo guesses first ("A sock?") and is wrong. | Start from a real need. Ask the person; do not assume. |
| **Pick** 选 | Finds the foods on the recipe card. The same fourteen foods come back in twelve dishes. Bobo offers one ingredient, often the wrong one, and the child answers yes or no. | Break a problem into parts that recombine. The helper suggests; the child decides. |
| **Stir** 搅 | Stirs the pot with a finger (or taps it). Every stir plays the next note of a nursery tune while Bobo heats the hob. | People and AI do the work together. |
| **Taste** 尝 | One friend tastes first and something is missing. The child adds it and the friend tastes again. | Test with one real user before sharing. Feedback beats guessing. |
| **Share** 分 | More friends arrive and the child counts out a plate for each. Then Bobo, who has learned the recipe, sends plates to the town and a window lights up. | Automate, then amplify. One good result becomes many. |

After the fifth step there is a dance, a present to unwrap and, every second dish, a treasure chest.

## What brings a child back

- **A star jar.** Three stars per dish (for asking, for tasting and fixing, for sharing). A full jar is a treasure chest.
- **Treasure chests** hold new friends and the dish each new friend loves: twelve friends and twelve recipes in all, always found in the same order.
- **A present after every dish**: seven hats for Bobo, five more pot colours and twelve toys for the windowsill. "My book" keeps the collection and lets the child dress Bobo.
- **The town outside the window** gains one lit window per dish. Twenty-four lights and the child is a Star Chef, with fireworks.
- **Hearts and recipe stars** grow for friends who visit often and dishes cooked often.
- **It grows with the child.** Two dishes in a row without a slip and the next one has more look-alike foods on the tray, more guests to count (up to five) and a recipe card that turns over, to be remembered. Three slips in one dish and it eases off again.
- **A daily hello**: three stars on the first visit of a day. Missing a day costs nothing.

The aim is a game a child wants to come back to, not one that is hard to put down. There are no timers, streaks, lives, adverts or purchases, and nothing is ever taken away. After a set time (15 minutes unless changed) the kitchen "gets sleepy" at the end of a dish and says goodnight; only a grown-up's long press keeps it open.

## Play

The game is a small static site: `index.html`, `app.js`, `manifest.json` and the `assets/` folder. Serve the folder over http(s) (voices, music and textures are fetched, so opening `index.html` straight from disk will not work in most browsers):

```sh
npx serve .            # or: python3 -m http.server
```

- **Portrait or landscape**, phone, tablet or desktop; touch, mouse or keyboard (Tab and Enter; Space or Enter stirs).
- **English / 中文** on the title screen.
- **For grown-ups**: press and hold the button on the title screen. It explains each step, suggests questions to ask afterwards and holds the settings: voices, music, words on screen, bedtime reminder, graphics quality, start over.
- Graphics quality adjusts itself to the device: three levels, chosen at the start, lowered (never raised) when the device cannot hold about 25 pictures a second, and lowered again if the browser takes the graphics context away while the game is in view. A steady 30 pictures a second counts as fine. Without WebGL 2 the page says so instead of starting.
- A steady picture: the screen is drawn again in the same step as every change of size or quality, and pictures for cards and stickers are drawn off screen. Nothing switches between dark and bright: the glow fades in above its threshold instead of cutting in (a lamp that breathed across a hard threshold had a halo that popped on and off), it ignores stray over-bright pixels, every lamp sits clear of the threshold whatever its colour, and lights, the stove and the tap-here ring breathe slowly instead of flashing.

## Build

```sh
npm install
node build.mjs          # bundles src/main.js into app.js and writes index.html (stylesheet and font inlined)
node build.mjs --dev    # unminified, plus model galleries in dev/ (dev/gallery.html#friends:a, #bobo, #scene:main:bunny ...)
```

The only runtime dependency is [three.js](https://threejs.org). All 3D models (kitchen, town, Bobo, twelve friends, 21 foods, 12 dishes, toys, hats) are built in code; there are no model files.

| File | What it holds |
| --- | --- |
| `src/game.js` | the script of a visit: the five steps, the party, presents, the chest, bedtime |
| `src/meta.js` | what is kept between visits (stars, unlocks, difficulty), saved in the browser |
| `src/data.js`, `src/lines.json` | friends, foods, dishes, tunes, on-screen text; every spoken line in both languages |
| `src/stage.js`, `src/layout.js` | the stage and where things stand, with camera shots for wide and tall screens |
| `src/engine.js`, `src/mats.js`, `src/fx3d.js`, `src/anim.js` | renderer, quality tiers, materials, particles, the game clock |
| `src/kitchen.js`, `src/city.js`, `src/pot.js`, `src/bobo.js`, `src/plush.js`, `src/foods.js`, `src/decor.js`, `src/props.js` | the models |
| `src/ui.js`, `src/hit.js`, `src/style.css`, `src/index.html` | everything drawn over the scene, and the tap targets |
| `src/audio.js` | sound effects (synthesised), the music player and the voice player |

## Test

`tools/play.cjs` plays whole visits in headless Chromium through the same targets a child taps, and fails on any page error or on a step that never arrives:

```sh
node tools/play.cjs --orders 2 --shots out/                      # two visits, landscape, with screenshots
node tools/play.cjs --orders 2 --w 430 --h 932 --wrong           # portrait, with wrong answers on purpose
node tools/play.cjs --orders 2 --lang zh --save '{"orders":6,"tier":3,"chests":3,"gifts":6}'
node tools/play.cjs --orders 1 --voice --home --rotate --sleepy  # every line must be spoken; go home, turn the screen, bedtime
```

To look for flicker, keep every picture the browser puts on screen and let `tools/blink.py` (Python 3 with Pillow and NumPy) search them for blank frames, one-frame flashes and sudden jumps in brightness:

```sh
node tools/play.cjs --orders 1 --tier 2 --w 640 --h 360 --frames out/frames   # records every presented frame
python3 tools/blink.py out/frames --sheet out/sheet.png
node tools/play.cjs --orders 1 --tier auto --pace 45        # the game is told every frame took 45 ms: quality must step down, once
node tools/play.cjs --orders 1 --tier auto --pace 33.4      # a steady 30 a second: quality must stay
node tools/play.cjs --orders 1 --jitter 0.7 --frames out/j  # the screen changes size by a few pixels every 0.7 s
```

`tools/steady.cjs` measures the lights instead: it holds five quiet moments (the title, Bobo talking, the pot heating, the party lights, the town with every light on), moves the game clock one sixtieth of a second per frame, and reports how much the glow and each part of the picture change more than once a second, and where on screen the glow jumps:

```sh
node tools/steady.cjs                      # all five moments at the highest quality
node tools/steady.cjs --only heat --secs 12
```

`--tier auto` lets the game choose and adapt as on a real device, `--raf 2` lets it draw only on every second screen refresh, `--pace` also takes a pattern such as `'16.7*150,1300*3'`, and `--inject file.js` runs a diagnostic script in the page and prints what it leaves in `window.__report`. `SK_ROOT=/path/to/another/copy` runs any of these against another build.

`tools/shot.cjs` takes a single screenshot of any page of the game, and `tools/icon.cjs` redraws the app icon from Bobo's model.

## Voices

Every spoken line lives in `src/lines.json` (229 lines, each in English and Chinese). The voice packs in `assets/voice/` are built from it by `tools/voice/build_voice.py`: synthetic speech from the open Kokoro-82M models, with one shaped voice per character (a warm narrator, Bobo, and each of the twelve friends), and every clip checked against the script with speech recognition. No real person's voice is recorded or cloned.

Each pack is one MP3 of all clips plus an index with, for every line, where its clip sits, how long it is and how loud it is over time; the game uses that last part to move mouths in time with the words. The index also carries the size and a checksum of the MP3, so the game notices when a browser pairs an old copy of one file with a new copy of the other, and fetches both again. If a pack is missing or cannot be loaded the game shows the words on screen instead. It never falls back to the browser's robot voice.

To change a line, edit `src/lines.json` and rebuild only that line; to recast a character, edit `tools/voice/casting.json`. `tools/voice/README.md` has the commands.

## Music

`assets/music/kitchen.mp3` and `party.mp3` are seamless loops cut from two tracks by Kevin MacLeod with `tools/music/make_loops.py` (`tools/music/find_loop.py` suggests where another track loops cleanly). The dance at the end of a dish follows the beat of the party loop.

## Credits and licences

- Music: "Carefree" and "Life of Riley" by Kevin MacLeod (incompetech.com), licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). The credit is also shown in the game's grown-ups panel.
- Surface scans (oak, fleece, parquet, plaster): [Poly Haven](https://polyhaven.com), CC0.
- Lettering: Fredoka, SIL Open Font License 1.1.
- 3D engine: three.js, MIT.
- Voices: synthetic speech generated with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0). They are not recordings of people.
- The nursery tunes played while stirring are traditional and in the public domain.

## Putting it in an app store

The game is a web app with a manifest and icons, so it can be installed from the browser ("Add to Home Screen"). An App Store or Google Play listing needs a native wrapper around this folder (for example Capacitor), a developer account, store artwork, a privacy statement (the game collects nothing and makes no network requests beyond loading its own files) and testing on real devices; none of that is in this repository.
