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
uv pip install --python $PY -r tools/voice/requirements.txt
$PY tools/voice/build_voice.py --setup --out assets/voice   # model weights for the build, 3.2 GB
$PY tools/voice/eval_voice.py  --setup --pack assets/voice  # only for measuring: UTMOS, DNSMOS, speaker model, 0.4 GB
```

**Work directory.** Model weights, the clip cache, temp files and QA reports go to `--home DIR`, else
`$SK_VOICE_HOME`, else a folder next to the output named `<out>-work` (`assets/voice-work` here). The
tool creates it with a `.gitignore` of `*` inside, so it never shows up in git. Use the same
`--home`/`--out` (or the environment variable) for `--setup`, the build and the measurements.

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

What a build does for every line and language:

1. resolve the settings: `defaults` + `cast[who][lang]` + `moods[mood]` (+ per-character mood overrides);
2. apply the `pronounce` table, synthesise the whole line in one pass, apply the tape factor;
3. trim to 20 ms before / 120 ms after the speech, 5 ms fades, normalise the speech part to −18 LUFS
   (BS.1770), hold a −1.5 dBTP ceiling with a look-ahead limiter, encode to MP3, decode it again and
   re-check the peak and the length;
4. transcribe the clip and compare with the script. English: Parakeet-TDT, then SenseVoice; Mandarin:
   SenseVoice. Whisper large-v3-turbo is asked only when those did not hear the script. Result per
   clip: `exact`, `near` (the words are there; a homophone, a particle, a sound word such as "Mmm"
   or a merged repeat differs) or `miss`. On `miss` the variations in `retry` are tried in order;
   if none passes, the best attempt is kept and the line is **flagged** in the log;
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
{"rate": 24000, "clips": {"n.title": {"o": 0, "n": 12096, "d": 1.49, "e": "0478875…"}}}
```

`o`/`n` byte offset and length of the clip's slice, `d` duration in seconds, `e` loudness envelope:
one digit per 50 ms (20 Hz), `digit = round(9 · min(1, rms / 0.251)^0.5)`, i.e. 9 at −12 dBFS RMS and
above, 0 for silence. Each slice is a complete MP3 file: `decodeAudioData(buf.slice(o, o + n))`.

## casting.json

| key | meaning |
|---|---|
| `output` | sample rate, bitrate, loudness target, true-peak ceiling, trims, fades, envelope |
| `defaults` | settings every character starts from |
| `cast.<who>.<lang>` | the character's voice in that language (see below); `moods` inside it overrides the global mood for this character |
| `moods.<mood>` | change applied for a line's mood: `speed`, `f0_range`, `f0_range_up` multiply; `f0_shift_st`, `energy_db` add |
| `retry` | variations tried, in order, when no recogniser hears the script |
| `pronounce.<lang>` | text replacements before synthesis. Mandarin: `"呱呱": "{gua1 gua1}"` (numbered pinyin in braces). English: `"Bobo": "[Bobo](/bˈObO/)"` (misaki phonemes) |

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
$PY tools/voice/eval_voice.py --lines src/lines.json --pack assets/voice --report assets/voice-work/reports/voice-eval --baseline
```

Slices every clip out of the pack by the index, decodes it with ffmpeg and reports per character:
WER/CER against the script (same recognisers as the build), UTMOS and DNSMOS predicted quality,
median F0, F0 range (5th–95th percentile, semitones), speaking rate, loudness and true peak, MP3
framing, and how far apart the voices are (same audition sentences for every character: median
pitch and CAM++ speaker-embedding distance). `--baseline` adds a neutral read of the narrator's and
Bobo's lines for comparison.

## Models and licences

| used for | model | licence |
|---|---|---|
| speech | [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1.0 (English) and [Kokoro-82M-v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) (Mandarin) | Apache-2.0 |
| checking only | NVIDIA Parakeet-TDT 0.6b v2 (sherpa-onnx export) | CC-BY-4.0 |
| checking only | FunAudioLLM SenseVoice-small (sherpa-onnx export) | FunASR model licence |
| checking only | Whisper large-v3-turbo (faster-whisper) | MIT |
| measuring only | UTMOS22-strong (`utmos22_strong.py`, after tarepan/SpeechMOS) | MIT |
| measuring only | DNSMOS P.835 / P.808 (microsoft/DNS-Challenge) | CC-BY-4.0 (repository licence) |
| measuring only | CAM++ speaker embedding (3D-Speaker, sherpa-onnx export) | Apache-2.0 |

No voice is cloned from a recording: every voice is a stock Kokoro voice pack, shaped with the
settings above.
