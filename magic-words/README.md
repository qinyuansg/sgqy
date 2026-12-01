# Rainbow Rose and the 8 Magic Words

A tap-only learning game for a four-year-old. The Rainbow Rose has lost her colours; each of
eight friends teaches one big word through a one-minute game, and every word learned gives the
rose a colour back.

The characters are the child's own paintings (window-cling paint and crayon), cut out of the
photos and turned into stickers: `assets/*.webp`.

| # | Magic word | Friend | The game | Child-size meaning |
|---|---|---|---|---|
| 1 | Neuroplasticity | Bunny | Tap a star path three times; it grows thick and Bunny gets fast | My brain grows stronger every time I practice |
| 2 | Financial Education | Piggy | Earn five coins, spend two on a balloon, save three | Learning how to earn, save and spend money |
| 3 | Decision-Making | Princess | Traffic light: stop, think, choose the helpful thing | I stop, I think, and then I choose |
| 4 | Procrastination | Mermaid | "Later" makes the mess bigger; "now" earns bubble playtime | Saying later, later, later. Do it now, then play |
| 5 | Cognitive Bias | Kitty | The big box has one sweet, the small box five; peek and count | My brain guesses too fast, so I look carefully |
| 6 | Metacognition | Carousel | Memory cards, with "how did you remember?" | Thinking about my own thinking |
| 7 | Geopolitics | Castle | Three kingdoms trade apples, fish and corn by boat | How countries share, trade and get along |
| 8 | Epigenetics | Rainbow Rose | Sun, water and love flip the rose's sleeping switches on | Good food, sleep, play and love switch on tiny helpers inside me |

After each game the child taps the word's syllable bubbles to say it, hears what it means, and
wins that friend's sticker. Finishing all eight opens the Word Party quiz (hear a word, find the
friend who taught it). The Sticker Book replays any word.

## How it is built

- Plain HTML, CSS and JavaScript. No build step, no dependencies, no audio files.
- `js/audio.js` synthesises the music-box waltz and every sound effect with WebAudio, and speaks
  each line with the device's own voice (Web Speech). Every line also shows as a caption.
- `js/games.js` holds the eight mini-games; `js/core.js` is the small engine they share;
  `js/main.js` is the map, level flow, sticker book and grown-ups page.
- Progress is saved on the device (`localStorage`).

## Run it

Open `index.html` in a browser, or serve the folder (for example with GitHub Pages) and open it
on a tablet or phone. Tap the green Play button; sound starts on that first tap.

Design choices for a four-year-old: no reading needed, tap only, nothing can be lost, a hand
points at the next thing after a few idle seconds, and a wrong tap gets a kind nudge and another go.
