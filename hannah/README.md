# Hannah — The Little Wonder

A gentle, wordless, one-finger adventure for a three-year-old, built around a child's own
crayon drawing of **Hannah**, a little puppy superhero with enormous floppy ears, a pink bow,
purple eyes and a diamond on her chest.

The drawing wakes up, waves, and takes the child through six small worlds where every touch
makes something lovely happen. There is no reading, no score, no timer and no way to lose.

## Play it

The game is plain HTML, CSS and JavaScript with no build step and no dependencies.

| How | What to do |
| --- | --- |
| Quickest | Open `hannah/index.html` in any modern browser (double-click works). |
| On a phone | Serve the folder and open it on the phone, e.g. `cd hannah && python3 -m http.server 8080`, then visit `http://<your-computer>:8080`. |
| As an app | Host the `hannah/` folder on any static host (GitHub Pages, Netlify …), open it in iPhone Safari or Android Chrome and choose **Add to Home Screen**. It then runs full-screen and works offline. |

Designed for portrait phones (iPhone Safari, Android Chrome); it also runs on tablets and desktop.

## How a child plays

Only three gestures exist, and each has a simpler alternative:

* **Tap** anything — flowers, clouds, friends, the grass, Hannah herself.
* **Drag** things — a cloud over thirsty sprouts, a duckling to its family (tapping works too).
* **Draw** anywhere with a finger — every mark becomes something: a flower, a sun, a dancing
  scribble, a rainbow bridge, a flock of butterflies.

The very first time, Hannah is still a drawing on paper: touch the diamond on her chest (or
touch the paper a few times) and she wakes up.

If nothing is touched for a while, Hannah looks at something interesting, then it wiggles,
then she points to it.

### Hannah's seven superpowers

| Power | How it shows up |
| --- | --- |
| Listening Ears | Tap an ear: her ears lift, sound waves go out, hidden friends answer. |
| Wonder Vision | Tap a mysterious, softly shimmering thing: a purple lens reveals its secret. |
| Heart Diamond | Tap the diamond on her chest: a warm glow spreads through the world. |
| Rainbow Flight | On the map and in the sky she follows the finger and paints a rainbow trail. |
| Magic Smile | Friends with big feelings get a choice of comforts — a flower, sitting together, a wave, a hug, a little time. Nothing is a wrong answer. |
| Creative Paws | The finger is a crayon. |
| Brave Little Steps | Tap the ground and she walks there; flowers bloom under her paws. |

### The six worlds (all open from the start)

1. **The Whispering Garden** — grow giant flowers with personalities, water them with a cloud, find baby animals.
2. **The Rainbow Sky** — fly anywhere; the flight path becomes a rainbow painting.
3. **The Little Friends Forest** — help a bunny, a duckling, a bear and a nervous hedgehog; share a picnic.
4. **The Musical Ocean** — every bubble, shell, jellyfish and whale is a note; a giant whale plays the child's music back.
5. **Moonlight Island** — light the stars, draw constellations, and draw Hannah's own face in the sky.
6. **Hannah's Dream Home** — a treehouse decorated with everything the child has made.

When the child has explored, made things or helped a friend, Hannah's diamond begins to glow.
Tapping it starts the **Rainbow Heart Bloom**, a short celebration of the whole world.

The **Wonder Book** (bottom-right on the map, and the bookshelf at home) is a picture album of
everything found, grown and drawn. It only ever shows what exists.

## Sound

* **Hannah's voice** is a set of pre-recorded lines in Mandarin and in English (rendered once with an
  open neural voice model and shipped with the game), so she sounds the same on every phone and
  needs no internet. Her mouth follows the loudness of each line.
* **The music** is composed live around a four-note Hannah theme and played on sampled instruments:
  music box, celesta, marimba, xylophone, nylon guitar, pizzicato strings, flute, vibraphone and
  glockenspiel, acoustic bass and a little hand percussion.
* **The sound effects** — giggles, ducks, birds, frogs, water, bubbles, pages, footsteps — are real
  recordings from the public domain (CC0). See [CREDITS.md](CREDITS.md).
* Browsers only let sound start after a real touch, so the game is silent until the first tap.
* On an iPhone, web games are normally muted by the ring/silent switch. The game works around that
  (it asks for the "playback" audio session and keeps one silent audio element looping), but this has
  not been tried on a real phone here. The note button in the top-right corner is the game's own mute.
* If a sound pack cannot load, the game falls back to a synthesised version of the same sound, so
  it is never silent. `index.html?snd=0` forces that fallback.

## The name on the drawing

`js/name.js` holds the name the drawing is signed with. `en` is "Hannah"; `zh` is an optional
Chinese name written beside it on the opening page and on the cover of the Wonder Book.

## For grown-ups

Press and hold the small gear in the top-left corner of the map for about a second.

* Voice: 中文 / English / off
* Speech bubbles, music, sound effects
* Calmer motion (also softens transitions and particle effects)
* Sound check: a Test button that plays a few notes and Hannah's hello, with a line underneath
  saying what the sound is doing on this device
* Replay the opening
* Erase everything and start fresh

The note button in the top-right corner mutes and un-mutes all sound at any time.

### No sound?

1. Tap Hannah once: nothing can play before the first touch.
2. Look at the note button (top right). Crossed out means sound is off: tap it.
3. Turn the phone's **media** volume up. On an iPhone, also try flipping the side switch to ring and
   disconnecting Bluetooth headphones.
4. Hold the gear on the map, press **Test**, and read the line under it. "audio running" means the game
   is producing sound and the device is not letting it out; anything else is the browser holding it back.

## Privacy and safety

* No accounts, no ads, no purchases, no links out of the game.
* No analytics, tracking or network requests of any kind after the files have loaded.
* No microphone, camera or location.
* Progress (flowers, drawings, friends, settings) is stored only in the browser's local storage on the device.

## Project layout

```
hannah/
  index.html              entry point
  manifest.webmanifest    install metadata
  sw.js                   offline cache
  css/hannah.css           page shell and the grown-ups panel
  icons/                  app icons (rendered from the in-game character by tools/make_icons.js)
  js/
    util.js               maths, easing, colour, palette
    name.js               the name the drawing is signed with
    engine.js             canvas, loop, one-finger input, scenes, save, particles
    art.js                the crayon-and-watercolour drawing kit
    audio.js              music, sound effects and voice (recorded packs, synthesised fallback)
    snd/                  the recorded packs: voice-zh.js, voice-en.js, sfx.js, inst.js
    hannah.js              Hannah: articulated, spring-animated character rig
    creatures.js          animal friends and butterflies
    ui.js                 picture buttons, speech bubble, grown-ups panel
    world.js              shared world behaviour: superpowers, the crayon, hints
    opening.js            the drawing comes alive
    map.js                the floating-island map
    garden.js sky.js forest.js ocean.js moon.js home.js    the six worlds
    bloom.js              the Rainbow Heart Bloom
    book.js               the Wonder Book
    main.js               start-up
  tools/
    make_icons.js         renders the app icons from the in-game character
    snd/                  the scripts that built the sound packs (voice, instruments, effects)
```

All artwork is drawn in code at run time (canvas). The sound packs are plain script files with the
audio embedded, so the game still runs by double-clicking `index.html` and makes no requests to
anywhere but its own folder.

Handy while developing: `index.html?scene=garden` (or `sky`, `forest`, `ocean`, `moon`, `home`,
`map`, `book`) starts in that scene, and `?rm=1` forces calmer motion.
