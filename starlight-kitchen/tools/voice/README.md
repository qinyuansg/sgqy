# Voice pipeline

Turns a script of lines into the game's voice packs, offline, on a CPU.
One voice per character, defined in `casting.json`; nothing about a voice is hard-coded.

```
lines.json ──► build_voice.py ──► assets/voice/en.mp3 + en.json
                    │                  assets/voice/zh.mp3 + zh.json
                    └─ casting.json (who → engine, voice, speed, tape, pitch shaping, moods, pronunciations)
```

## Setup (once)

Needs Python 3.12 (Kokoro does not install on 3.13), `ffmpeg` with libmp3lame, and
[uv](https://docs.astral.sh/uv/). Run from the repository root:

```bash
uv venv --python 3.12 ~/.venvs/sk-voice                 # anywhere outside the repo; about 6.5 GB
PY=~/.venvs/sk-voice/bin/python
uv pip install --python $PY -r tools/voice/requirements.lock.txt
$PY tools/voice/build_voice.py --setup --out assets/voice   # model weights for the build, 3.2 GB
$PY tools/voice/eval_voice.py  --setup --pack assets/voice  # only for measuring: UTMOS, DNSMOS, speaker model, 0.4 GB
```

`requirements.lock.txt` is every package at the version the packs were built with (Linux x86-64);
`requirements.txt` lists only the direct dependencies, for other platforms.

**Work directory.** Model weights, the clip cache, temp files and QA reports go to `--home DIR`, else
`$SK_VOICE_HOME`, else a folder next to the output named `<out>-work` (`assets/voice-work` here). The
tool creates it with a `.gitignore` of `*` inside, so it never shows up in git. Use the same
`--home`/`--out` (or the environment variable) for `--setup`, the build and the measurements. With the
default the folder sits inside `assets/` and holds 3.6 GB of models: keep it out of whatever you
deploy, or point `--home` / `SK_VOICE_HOME` somewhere else.

`--setup` is the only step that uses the network: anonymous downloads from huggingface.co and
github.com, with pinned checksums for the Kokoro weights and voices. (PyPI's Linux `torch` wheel
includes the CUDA libraries, hence the venv size; no GPU is used.)

## Build

```bash
$PY tools/voice/build_voice.py --lines src/lines.json --out assets/voice
```

Options: `--lang en zh` (default both), `--only <id-prefix> ...` (rebuild only those lines; the rest
come from the cache or stay as they are in the existing pack), `--no-whisper` (check with the fast
recognisers only), `--no-verify`, `--strict` (exit 1 if any clip is flagged), `--casting <file>`,
`--home <dir>`, `--qa <dir>`. `SK_VOICE_THREADS=2` limits the CPU threads. The two languages can be
built at the same time in two processes (`--lang en` and `--lang zh`).

Speed on 4 shared CPU cores, no GPU: about 2 s of computing per second of speech, checks included
(measured: 2.2 for English, 1.7 for Mandarin, 2 threads each). All 229 lines in both languages are
15 minutes of speech, so allow about half an hour from an empty cache, or about 15 minutes with the
two languages side by side. Afterwards only changed lines are synthesised; a run with nothing
changed takes a few seconds.

What a build does for every line and language:

1. resolve the settings: `defaults` + `cast[who][lang]` + `moods[mood]` (+ per-character mood overrides);
2. apply the `pronounce` table, synthesise the whole line in one pass, apply the tape factor;
3. trim to 20 ms before / 120 ms after the speech, 5 ms fades, normalise the speech part to −18 LUFS
   (BS.1770), hold a −1.5 dBTP ceiling with a look-ahead limiter, encode to MP3, decode it again and
   re-check the peak and the length. LAME scales its input by 0.95, so the decoded clips measure
   −18.45 LUFS, all of them alike. The end-padding field of each clip's Info frame is corrected after
   encoding (ffmpeg writes it up to 46 samples short), so a slice decodes to exactly the encoded length;
4. transcribe the clip and compare with the script. English: Parakeet-TDT, then SenseVoice; Mandarin:
   SenseVoice. Whisper large-v3-turbo is asked only when those did not hear the script, and only for
   the line as cast (it is slow). Result per clip: `exact`, `near` (the syllables are there; a
   Mandarin homophone or tone, a particle, a dropped sound word such as "Woof" or a merged repeat
   differs) or `miss`. On `miss` the variations in `retry` are tried in order and judged by the fast
   recognisers; if none passes, the best attempt is kept and the line is **flagged** in the log;
5. store the clip under `<work>/cache/clips/`, keyed by a hash of text + resolved settings + output
   settings, so the next run only synthesises what changed.

A QA record for every clip (what each recogniser heard, loudness, which retry was used, notes) is
written to `<work>/reports/build-<lang>.json`. A line that cannot be synthesised at all is reported
and left out of the pack instead of stopping the build.

### Output

`<lang>.mp3` is every clip encoded separately (mono MP3, 24 kHz, 64 kbit/s CBR, no ID3 tags, each with
its own Info/LAME header so decoders drop the encoder delay and padding) and concatenated in id order.
`<lang>.json`:

```json
{"rate": 24000, "bytes": 3142848, "adler": 1217356976, "clips": {"b.blech": {"o": 0, "n": 18816, "d": 2.28, "e": "4777775687…"}, "b.bye": {"o": 18816, "n": 12480, "d": 1.49, "e": "2687687654…"}}}
```

`o`/`n` byte offset and length of the clip's slice, `d` duration in seconds, `e` loudness envelope:
one digit per 50 ms (20 Hz), `digit = round(9 · min(1, rms / 0.251)^0.5)`, i.e. 9 at −12 dBFS RMS and
above, 0 for silence. Each slice is a complete MP3 file: `decodeAudioData(buf.slice(o, o + n))`.

`bytes` and `adler` are the size and the Adler-32 checksum of the MP3. The game compares them with
the file it downloaded, because a browser can hold an older copy of one of the two files in its
cache; an index that points into another build's MP3 would play the wrong words. If they do not
match, the game fetches both again past the cache, and shows words only if they still do not match.

## casting.json

| key | meaning |
|---|---|
| `output` | sample rate, bitrate, loudness target, true-peak ceiling, trims, fades, envelope |
| `defaults` | settings every character starts from |
| `cast.<who>.<lang>` | the character's voice in that language (see below); `moods` inside it overrides the global mood for this character |
| `moods.<mood>` | change applied for a line's mood: `speed`, `f0_range`, `f0_range_up` multiply; `f0_shift_st`, `energy_db` add |
| `retry` | variations tried, in order, when no recogniser hears the script |
| `pronounce.<lang>` | text replacements before synthesis. Mandarin: `"呱呱": "{gua1 gua1}"` (numbered pinyin in braces). English: `"Hmm": "[Hmm](/hˈʌm/)"` (misaki phonemes). A whole line as key changes that one line only |

Voice settings (engine `kokoro`):

| setting | effect |
|---|---|
| `voice` | a Kokoro voice name, or a blend `{"af_heart": 0.7, "af_sarah": 0.3}` |
| `model` | `v1.0` (default for en) or `v1.1-zh` (default for zh; also has the English voices `af_maple`, `af_sol`, `bf_vale`) |
| `speed` | speaking rate (the tape factor is compensated, so 1.0 is always the voice's normal rate) |
| `tape` | tape-speed factor: the line is synthesised slower and played back faster. >1 makes a smaller creature (pitch and formants up), <1 a bigger one |
| `f0_shift_st` | extra pitch shift in semitones, applied to the pitch curve inside the model (formants unchanged) |
| `f0_range` / `f0_range_up` | scale pitch movement around the line's median pitch (below / above it); >1 is more animated |
| `energy_db` | offset on the model's energy curve |
| `style_min_len` | Kokoro has one style vector per utterance length; this sets a lower bound (used by `retry`) |
| `prosody_voice` | take the prosody half of the style vector from another voice |
| `seed` | seed for the vocoder's noise source (builds are repeatable) |

Keys starting with `_` are comments.

## Measure

```bash
$PY tools/voice/eval_voice.py --lines src/lines.json --pack assets/voice --report assets/voice-work/reports/voice-eval --no-whisper
```

Slices every clip out of the pack by the index, decodes it with ffmpeg and reports per character:
WER/CER against the script (same recognisers as the build), UTMOS and DNSMOS predicted quality,
median F0, F0 range (5th–95th percentile, semitones), speaking rate, loudness and true peak, MP3
framing, and how far apart the voices are (the same audition sentences for every character: median
pitch and CAM++ speaker-embedding distance). It writes `<report>.md` and `<report>.json`.

Options: `--no-whisper` leaves out the slow third recogniser (without the flag every clip goes
through Whisper, which is many times slower on a CPU), `--no-audition` skips the comparison between
voices, `--baseline` adds a neutral read of every narrator and Bobo line for comparison, `--lang`.
Measured on 2 CPU threads: both full packs with `--no-whisper --no-audition` 12 minutes; an 8-line
sample pack with everything on (Whisper, baseline, and the audition, which is 112 extra clips
whatever the pack size) 9 minutes.

## Known limits

- A Mandarin word of one syllable said on its own (鱼！ 盐！ 五！) gets the same rise-fall melody
  whatever its tone, and second- and third-tone words are then heard as fourth tone. Other
  punctuation or settings do not change that, and neither does a flat pitch range. With a
  neighbour the tone is heard right, so the script says 一条鱼！ 一点盐！ 五个！ instead.
- The Mandarin check compares syllables without their tones, so it cannot tell whether a tone is right.
- "Hmm" and "Mmm" are spoken as the word "hum" (see `pronounce`); "Psst" has no vowel and is not
  really spoken. The script no longer uses them: a thinking friend says "Ooh…", "Let me think…",
  "Not bad… but".
- A short excited Mandarin phrase can have a third tone heard as a fourth (米饭 as 秘饭, 搅一搅 as
  叫一脚). A longer phrase with the same word is heard right (白米饭, 搅拌搅拌), so when the check
  reports another tone, try a rewording before anything else.
- Sound words (Woof, Meow, 喵, 呱) are only checked loosely: recognisers write them their own way.
- The −18 LUFS target is met on the PCM; the MP3s decode 0.45 dB lower (see step 3 above).

## Models and licences

| used for | model | licence |
|---|---|---|
| speech | [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1.0 (English) and [Kokoro-82M-v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) (Mandarin) | Apache-2.0 |
| checking only | NVIDIA Parakeet-TDT 0.6b v2 (sherpa-onnx export) | CC-BY-4.0 |
| checking only | FunAudioLLM SenseVoice-small (sherpa-onnx export) | FunASR model licence |
| checking only | OpenAI Whisper large-v3-turbo (faster-whisper conversion, mobiuslabsgmbh) | MIT |
| measuring only | UTMOS22-strong (`utmos22_strong.py`, after tarepan/SpeechMOS) | MIT |
| measuring only | DNSMOS P.835 / P.808 (microsoft/DNS-Challenge) | CC-BY-4.0 (repository licence) |
| measuring only | CAM++ speaker embedding (3D-Speaker, sherpa-onnx export) | Apache-2.0 |

No voice is cloned from a recording: every voice is a stock Kokoro voice pack, shaped with the
settings above.
