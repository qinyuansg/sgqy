# Credits

## Voice

Hannah's spoken lines were rendered once, offline, with the open **Kokoro-82M** text-to-speech model
(hexgrad, Apache-2.0 licence; the ONNX exports published by the sherpa-onnx project), and are shipped
as audio inside `js/snd/voice-zh.js` (speaker `zf_083`) and `js/snd/voice-en.js` (speaker `af_heart`).
No speech service is contacted when the game runs. `tools/snd/make_voice.py` rebuilds them.

## Instruments

The notes in `js/snd/inst.js` were rendered with FluidSynth from the **FluidR3_GM** soundfont by
Frank Wen and contributors (MIT licence). The melodies themselves are original and are composed live
by the game around the four-note Hannah theme.

## Sound effects

Every recording in `js/snd/sfx.js` was released by its author on Freesound under
**CC0 1.0 (public domain)** and was taken from the FSD50K dataset. Thank you to:

| Used for | Recording | Author | Source |
| --- | --- | --- | --- |
| giggle | giggle10.wav | Reitanna | https://freesound.org/s/343984/ |
| giggle | minkielaugh1.wav | Reitanna | https://freesound.org/s/344022/ |
| giggle | quick giggle.wav | Reitanna | https://freesound.org/s/351170/ |
| meow | kitten10.wav | Department64 | https://freesound.org/s/64005/ |
| meow | kitten20.wav | Department64 | https://freesound.org/s/64015/ |
| quack | Duck - Chatter 1 - 96kHz.wav | JarredGibb | https://freesound.org/s/233103/ |
| peep | birt_17.wav | penetrermind | https://freesound.org/s/405483/ |
| peep | ''' 7.wav | ReadeOnly | https://freesound.org/s/47609/ |
| tweet | ''' 6.wav | ReadeOnly | https://freesound.org/s/47608/ |
| tweet | ~'_.wav | ReadeOnly | https://freesound.org/s/47613/ |
| tweet | !_!.wav | ReadeOnly | https://freesound.org/s/47601/ |
| ribbit | Frog croaking sound effect | betterchinese | https://freesound.org/s/354132/ |
| ribbit | frog.mp3 | BinaryMonkFlint | https://freesound.org/s/251938/ |
| splash | Water Splash | alegemaate | https://freesound.org/s/364700/ |
| splash | Splash-eau-goudron1.wav | rombart | https://freesound.org/s/186748/ |
| drop | Goccia_02.wav | melarancida | https://freesound.org/s/47385/ |
| ripple | Water_Paddle_soft_022.wav | EpicWizard | https://freesound.org/s/316578/ |
| ripple | Water_Paddle_med_004.wav | EpicWizard | https://freesound.org/s/316589/ |
| rain | Warm October Rain.flac | cwhite841 | https://freesound.org/s/167828/ |
| pop | Water_drop_7.wav | Adam_N | https://freesound.org/s/166319/ |
| pop | Water_drop_4.wav | Adam_N | https://freesound.org/s/166318/ |
| pop | Water_drop_6.wav | Adam_N | https://freesound.org/s/166320/ |
| whoosh | Simple Swoosh_16.wav | s-cheremisinov | https://freesound.org/s/402196/ |
| whoosh | Simple Swoosh_30.wav | s-cheremisinov | https://freesound.org/s/402209/ |
| page | PageRustle | Tomoyo Ichijouji | https://freesound.org/s/211246/ |
| knock | Knocking on wooden door | grizzlypwn | https://freesound.org/s/347944/ |
| knock | Knock on door | jankooiker | https://freesound.org/s/237937/ |
| clap | Simple Clap | LordMelchior | https://freesound.org/s/213919/ |
| clap | hands clapping | NatalieTre | https://freesound.org/s/425909/ |
| munch | Eating Crisps | Sethroph | https://freesound.org/s/334209/ |
| yawn | long yawn2.wav | Reitanna | https://freesound.org/s/252239/ |
| sneeze | Female Sneeze | domvoice | https://freesound.org/s/150231/ |

The remaining little sounds (boing, heartbeat, footsteps, whale song and a few chirps of the
interface) are synthesised by the game itself.

## Tools

The scripts that built these packs are in `tools/snd/`.
