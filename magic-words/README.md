# Rainbow Rose and the 8 Big Ideas

A tap-only game for a four-year-old. The Rainbow Rose has lost her colours; eight friends each
let her *play* one big idea, and every idea played gives the rose a colour back.

The point is not vocabulary. In every level she does the thing, sees what it causes, and only
afterwards hears what it is called.

The characters are the child's own paintings (window-cling paint and crayon), cut out of the
photos and turned into stickers: `assets/*.webp`.

| # | Idea | Friend | What she does, and what it causes |
|---|---|---|---|
| 1 | Neuroplasticity | Bunny | The star path wiggles and is hard the first time. Each repeat is steadier and faster, until one tap does it. A new path starts wobbly again. |
| 2 | Financial Education | Piggy | Waters flowers to earn coins, then chooses coin by coin: candy now (gone in a second) or the jar, one step closer to the scooter. Spending is allowed; the scooter just takes longer. |
| 3 | Decision-Making | Princess | Taps an option once to see what would happen, taps again to choose it. A poor choice plays out (wet, cold, noisy) and she picks again. |
| 4 | Procrastination | Mermaid | The mess keeps growing while she waits, and "later" makes it bigger. A job that looks too big shrinks once she starts with one toy. Then bubble playtime. |
| 5 | Cognitive Bias | Kitty | Guesses that the big box has more and is surprised. Learns the fix: peek inside, and count the balloons with her own finger. |
| 6 | Metacognition | Carousel | A memory game with self-checks: "do I know it, or do I need another look?" and "was that easy or tricky?" Her answers change the next round. |
| 7 | Geopolitics | Castle | Three kingdoms trade what they have, split six gems fairly (an unfair split makes someone sad and is redone), and rebuild a bridge none could fix alone. |
| 8 | Epigenetics | Rainbow Rose | Twin roses from the same seed: only the one given sun, water and love blooms. Bad things flip a switch off again. Then the same switches on a girl. |

After the eighth, the Clever Party opens: each idea returns as a small "what would you do?"
situation. The Sticker Book replays what each friend taught.

## Pacing

- Play never waits for the narrator. Lines are spoken while she plays, and any tap skips the
  few that pause.
- There is no intro screen per level and one short finish card; finishing a level rolls
  straight into the next friend. The map is always one tap away (home button).
- Nothing can be lost. A hand points at the next thing after a few idle seconds.

## Voice-over

A four-year-old cannot read the instructions, so every line is spoken: instructions, the
consequence of each choice, and praise. The voice-over is recorded, in English and Mandarin,
and the title screen (or the EN / 中 button on the map) switches between English, 中文, or
one after the other. Captions show the same words. If she is idle for a while the last
instruction is said again.

- `js/lines.js` is the single table of every spoken line, English → Mandarin.
- `tools/build_voice.py` records every line with the open Kokoro text-to-speech model, run
  locally, into one small MP3 per level and language (`audio/<level>.<lang>.mp3`) and writes
  `js/clips.js` (where each line sits). Re-run it after changing `lines.js`.
- To use your own voice instead, record the lines and replace the MP3s, keeping the timings in
  `js/clips.js` in step.
- If a recording cannot load (for example the page was opened straight from disk rather than
  served), the device's built-in voice reads the line instead.

## How it is built

- Plain HTML, CSS and JavaScript. No dependencies and no build step for the game itself.
- `js/audio.js` synthesises the music-box waltz and every sound effect with WebAudio, and plays
  the recorded voice-over.
- `js/games.js` holds the eight mini-games; `js/core.js` is the small engine they share;
  `js/main.js` is the map, level flow, sticker book and grown-ups page.
- Progress is saved on the device (`localStorage`).

## Run it

Serve the folder (for example with GitHub Pages, or `python3 -m http.server`) and open it on a
tablet or phone. Opening `index.html` straight from disk also works, with the device voice. Tap the green Play button; sound starts on that first tap.
