# Starlight Kitchen · 星光厨房

A pixel-art cooking game for a three-year-old. The child and **Bobo**, a small golden robot, cook for hungry animal friends in a night-time kitchen. Everything is done by tapping, nothing can be failed, and no reading is needed: every hint is a picture, a pointing hand and a spoken line, in English or Chinese.

Under the play sits one idea, taken from an infographic about what a school for the AI era should teach. Its thinking loop (start from a real need, model it from parts, work with AI, validate, then automate and amplify) is turned into five kitchen steps that repeat for every dish until they become a habit.

## Play

Open `index.html` in any modern browser. It is one self-contained file, so it also works from a phone's Files app or sent as an attachment. Sound starts on the first tap.

- **Portrait or landscape**, phone, tablet or desktop. The stage is laid out on a pixel grid and scales to the screen.
- **English / 中文** on the title screen. Spoken hints use the device's own voices and can be switched off.
- **Grown-ups panel**: press and hold the gear (a quick toddler tap does nothing). It explains each step, suggests three questions to ask afterwards, and holds the settings.

## The five steps

Each dish follows the same five steps, shown as a row of tiles that turn gold one by one.

| Step | What the child does | The idea behind it |
| --- | --- | --- |
| **Ask** 问 | Taps the hungry friend to hear what it would like | Start from a real need. Defining the problem comes first. |
| **Pick** 选 | Matches foods to the recipe picture. The same foods come back in new dishes, and a sock or a rubber duck in the tray is always good for a laugh. | Break a problem into parts. Skills are blocks that recombine. |
| **Stir** 搅 | Taps the pot eight times, one note of a nursery tune per stir, while Bobo heats the stove | People and AI do the work together. |
| **Taste** 尝 | One friend tastes first and something is missing, so the child adds it and the friend tastes again | Test with one real user before scaling. Feedback beats guessing. |
| **Share** 分 | Three more friends arrive. Three taps send three bowls (one, two, three), then Bobo has learned the recipe and feeds the whole town. | Automate, then amplify. One good result becomes many. |

After the fifth step comes a dance party where every friend is an instrument, then a sticker for the dish. The town outside the window gains lights with every dish, and six stickers make a Star Chef.

## Build

The game is written as separate files in `src/` and bundled into the single `index.html`:

```bash
python3 starlight-kitchen/build.py
```

During development `src/index.html` can also be opened directly.

```
starlight-kitchen/
├── index.html      # built single-file game (generated; edit src/ instead)
├── build.py        # inlines src/ into index.html
└── src/
    ├── index.html  # page shell
    ├── style.css   # layout on the art-pixel grid, pixel buttons, overlays
    ├── pixel.js    # tiny pixel-art toolkit: grid drawing, palette, sprite sheets
    ├── sprites.js  # every character, food, dish and icon, drawn in code
    ├── data.js     # friends, foods, recipes, and all text in both languages
    ├── audio.js    # synthesised sound effects, two chiptune loops, spoken hints
    ├── fx.js       # pixel particles and the animated kitchen backdrop
    └── game.js     # the round: ask, pick, stir, taste, share, party, sticker
```

There are no image or audio files and no dependencies. All art is drawn procedurally to canvas at start-up, and all sound is synthesised with Web Audio. The only network request is for web fonts, and the game falls back to system fonts without them.

## Design notes for a three-year-old

- **No fail states.** A wrong food wobbles and Bobo shakes its head; after two misses the right one glows. Nothing is ever lost.
- **Big targets, tap only.** No dragging, no timing, no text to read. Taps register on touch-down, so a finger that slides still counts.
- **A hint is never far away.** If nothing happens for a few seconds, a pointing hand shows what to tap next.
- **Short loops.** One dish takes about a minute. Progress is saved on the device.
- **Everything answers.** Every character can be poked at any time and reacts with a wiggle and a sound.
