#!/usr/bin/env python3
"""Offline voice-acting pipeline for Starlight Kitchen.

    python build_voice.py --lines lines.json --out ../../assets/voice [--lang en zh] [--only <id-prefix>]

Reads a script ({"cast": {...}, "lines": [{"id", "who", "mood", "en", "zh"}]}) and writes, per language,

    <out>/<lang>.mp3   every clip encoded separately as a mono MP3, concatenated in id order
    <out>/<lang>.json  {"rate": hz, "bytes": size of the MP3, "adler": Adler-32 of the MP3,
                        "clips": {id: {"o": byte offset, "n": byte length,
                                       "d": seconds, "e": "loudness envelope, one digit per 50 ms"}}}

Each character's voice is defined in casting.json (next to this file); nothing about a voice is
hard-coded here. Clips are cached by a hash of text + settings, so a re-run only synthesises what changed.
Every new clip is transcribed by speech recognisers and compared with the script; clips that do not
match are retried with the fallback settings in casting.json and, failing that, flagged.

See README.md for setup. Model weights, the clip cache and QA reports live in a work directory:
--home, else $SK_VOICE_HOME, else "<out>-work" next to the output directory.
"""
from __future__ import annotations

import argparse
import atexit
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import warnings
import zlib
from pathlib import Path

import numpy as np

PIPELINE_VERSION = 1  # bump to invalidate every cached clip
HERE = Path(__file__).resolve().parent

KOKORO_REPOS = {
    "v1.0": ("hexgrad/Kokoro-82M", "kokoro-v1_0.pth"),
    "v1.1-zh": ("hexgrad/Kokoro-82M-v1.1-zh", "kokoro-v1_1-zh.pth"),
}
# sha256 of the weights as published on the model cards
KOKORO_SHA256 = {
    "v1.0": "496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4",
    "v1.1-zh": "b1d8410fa44dfb5c15471fd6c4225ea6b4e9ac7fa03c98e8bea47a9928476e2b",
}
# All voice packs of a model in one file (numpy .npz), as republished by the kokoro-onnx project on GitHub.
# Same tensors as voices/*.pt on Hugging Face; one download instead of ~160 rate-limited ones.
KOKORO_VOICE_BUNDLES = {
    "v1.0": ("voices-v1.0.bin", "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/voices-v1.0.bin",
             "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d"),
    "v1.1-zh": ("voices-v1.1-zh.bin", "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/voices-v1.1-zh.bin",
                "14cb6186c99e4f6016871405f62046c5df863ae27465cbdc4ee08be7dd703acd"),
}
DEFAULT_KOKORO_MODEL = {"en": "v1.0", "zh": "v1.1-zh"}
SHERPA_ASR = {
    "parakeet": "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8",
    "sensevoice": "sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17",
}
SHERPA_URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/{name}.tar.bz2"
WHISPER_MODEL = "large-v3-turbo"


def voice_home(arg: str | None = None, out: str | None = None) -> Path:
    """The work directory: model weights, the clip cache, temp files and QA reports.

    --home, else $SK_VOICE_HOME, else "<out>-work" next to the output directory
    (assets/voice -> assets/voice-work). It is created with a .gitignore of "*" inside.
    """
    if arg:
        home = Path(arg).expanduser().resolve()
    elif os.environ.get("SK_VOICE_HOME"):
        home = Path(os.environ["SK_VOICE_HOME"]).expanduser().resolve()
    elif out:
        o = Path(out).expanduser().resolve()
        home = o.parent / (o.name + "-work")
    else:
        raise SystemExit("error: no work directory. Pass --home DIR, set SK_VOICE_HOME, or pass --out (default: '<out>-work' next to it)")
    if not home.exists():
        home.mkdir(parents=True)
        (home / ".gitignore").write_text("*\n", encoding="utf-8")
    return home


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def n_threads() -> int:
    """CPU threads for torch / onnxruntime / ctranslate2 ($SK_VOICE_THREADS, default: all cores)."""
    try:
        return max(1, int(os.environ.get("SK_VOICE_THREADS", "")))
    except ValueError:
        return max(1, os.cpu_count() or 1)


# --------------------------------------------------------------------------------------
# casting
# --------------------------------------------------------------------------------------

BUILTIN_DEFAULTS = {
    "engine": "kokoro",
    "model": None,            # kokoro: "v1.0" | "v1.1-zh"; default depends on the language
    "voice": None,            # "af_heart" or a blend {"af_heart": 0.7, "af_bella": 0.3}
    "prosody_voice": None,    # optional: take the prosody half of the style vector from this voice/blend
    "lang_code": None,        # kokoro G2P flavour: a (US English), b (British English), z (Mandarin)
    "speed": 1.0,             # final speaking-rate multiplier, after the tape trick has been compensated
    "tape": 1.0,              # tape-speed factor: >1 = smaller creature (pitch and formants up), <1 = bigger
    "f0_shift_st": 0.0,       # extra pitch shift in semitones, applied inside the model (formants unchanged)
    "f0_range": 1.0,          # scales pitch movement around the line's median pitch (1 = as predicted)
    "f0_range_up": None,      # optional separate scale for movement above the median
    "f0_floor_hz": 55.0,      # safety clamps for the pitch curve handed to the vocoder (before tape)
    "f0_ceil_hz": 620.0,
    "energy_db": 0.0,         # offset on the model's energy curve (vocal effort), in its log units * 8.69
    "style_min_len": 0,       # kokoro picks a style vector by phoneme count; this sets a lower bound
    "seed": 0,                # the vocoder's noise source is seeded with this + crc32(phonemes): builds are repeatable
}
MOOD_KEYS_MUL = ("speed", "f0_range", "f0_range_up")
MOOD_KEYS_ADD = ("f0_shift_st", "energy_db")


def load_casting(path: Path) -> dict:
    with open(path, encoding="utf-8") as f:
        c = json.load(f)
    c.setdefault("output", {})
    out = {"rate": 24000, "bitrate_kbps": 64, "lufs": -18.0, "true_peak_db": -1.5, "lead_ms": 20,
           "tail_ms": 120, "fade_ms": 5, "envelope_hz": 20, "envelope_ref_db": -12.0, "envelope_gamma": 0.5}
    out.update(c["output"])
    c["output"] = out
    c.setdefault("defaults", {})
    c.setdefault("moods", {})
    c.setdefault("retry", [])
    c.setdefault("pronounce", {})
    c.setdefault("cast", {})
    return c


def resolve_settings(casting: dict, who: str, lang: str, mood: str | None) -> dict:
    """Flatten defaults + character + mood into the exact numbers used for one line."""
    cast = casting["cast"]
    if who not in cast or lang not in cast[who]:
        raise KeyError(f"casting.json has no entry for who={who!r} lang={lang!r}")
    s = dict(BUILTIN_DEFAULTS)
    s.update({k: v for k, v in casting["defaults"].items() if not k.startswith("_")})
    entry = {k: v for k, v in cast[who][lang].items() if not k.startswith("_")}
    char_moods = entry.pop("moods", {})
    s.update(entry)
    m = dict(casting["moods"].get(mood or "", {}))
    m.update(char_moods.get(mood or "", {}))
    apply_delta(s, m)
    s.pop("moods", None)
    if s["engine"] == "kokoro" and not s.get("model"):
        s["model"] = DEFAULT_KOKORO_MODEL[lang]
    return s


def apply_delta(s: dict, delta: dict) -> dict:
    """Mood / retry deltas: multiplicative for rates and ranges, additive for offsets, else override."""
    for k, v in delta.items():
        if k.startswith("_"):
            continue
        if k in MOOD_KEYS_MUL:
            base = s.get(k)
            if base is None:
                base = s.get("f0_range", 1.0) if k == "f0_range_up" else 1.0
            s[k] = base * v
        elif k in MOOD_KEYS_ADD:
            s[k] = (s.get(k) or 0.0) + v
        else:
            s[k] = v
    return s


def apply_pronounce(text: str, table: dict) -> str:
    """Whole-word (Latin) or substring (CJK) replacements from casting.json 'pronounce'."""
    for key in sorted((k for k in table if not k.startswith("_")), key=len, reverse=True):
        rep = table[key]
        if re.fullmatch(r"[A-Za-z' -]+", key):
            text = re.sub(r"(?<![A-Za-z\[/])" + re.escape(key) + r"(?![A-Za-z\]])", lambda m: rep, text)
        else:
            text = text.replace(key, rep)
    return text


# --------------------------------------------------------------------------------------
# Kokoro engine (hexgrad/Kokoro-82M, Apache-2.0) with prosody controls
# --------------------------------------------------------------------------------------

_PINYIN_BLOCK = re.compile(r"\{([^{}]+)\}")


class KokoroEngine:
    name = "kokoro"

    def __init__(self, home: Path):
        import torch
        self.torch = torch
        torch.set_num_threads(n_threads())
        self.home = home
        self.models = {}     # model tag -> KModel
        self.pipes = {}      # (model tag, lang_code) -> KPipeline
        self.packs = {}      # (model tag, voice) -> tensor (510, 1, 256)
        self.bundles = {}    # model tag -> npz of all voices

    # -- loading -----------------------------------------------------------------------
    def model_dir(self, tag: str) -> Path:
        return self.home / "models" / "kokoro" / KOKORO_REPOS[tag][0].split("/")[-1]

    def model(self, tag: str):
        if tag not in self.models:
            from kokoro import KModel
            repo, weights = KOKORO_REPOS[tag]
            d = self.model_dir(tag)
            if not (d / weights).exists():
                raise FileNotFoundError(f"{d / weights} is missing: run  build_voice.py --setup  with the same --home / --out")
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                self.models[tag] = KModel(repo_id=repo, config=str(d / "config.json"), model=str(d / weights)).eval()
        return self.models[tag]

    def pipe(self, tag: str, lang_code: str):
        key = (tag, lang_code)
        if key not in self.pipes:
            from kokoro import KPipeline
            repo = KOKORO_REPOS[tag][0]
            kw = {}
            if lang_code == "z":
                import jieba
                jieba.dt.tmp_dir = str(self.home / "tmp")   # keep jieba's dictionary cache out of /tmp
                (self.home / "tmp").mkdir(parents=True, exist_ok=True)
                en_pipe = self.pipe(tag, "a")

                def en_callable(text, _p=en_pipe):
                    return "".join(r.phonemes for r in _p(text))
                kw["en_callable"] = en_callable
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                self.pipes[key] = KPipeline(lang_code=lang_code, repo_id=repo, model=False, **kw)
        return self.pipes[key]

    def pack(self, tag: str, voice: str):
        """Style pack (510, 1, 256) for one voice: voices/<name>.pt if present, else the bundled voices-*.bin."""
        key = (tag, voice)
        if key not in self.packs:
            d = self.model_dir(tag)
            f = d / "voices" / f"{voice}.pt"
            if f.exists():
                self.packs[key] = self.torch.load(str(f), map_location="cpu", weights_only=True).float()
            else:
                if tag not in self.bundles:
                    b = d / KOKORO_VOICE_BUNDLES[tag][0]
                    if not b.exists():
                        raise FileNotFoundError(f"{b} is missing: run  build_voice.py --setup")
                    self.bundles[tag] = np.load(str(b), allow_pickle=False)
                if voice not in self.bundles[tag].files:
                    raise KeyError(f"unknown voice {voice!r} for kokoro {tag}; available: {', '.join(sorted(self.bundles[tag].files))}")
                self.packs[key] = self.torch.from_numpy(self.bundles[tag][voice]).float()
        return self.packs[key]

    def voices(self, tag: str) -> list[str]:
        d = self.model_dir(tag)
        names = {f.stem for f in (d / "voices").glob("*.pt")}
        b = d / KOKORO_VOICE_BUNDLES[tag][0]
        if b.exists():
            names |= set(np.load(str(b), allow_pickle=False).files)
        return sorted(names)

    def blend(self, tag: str, spec):
        """spec: 'af_heart' | {'af_heart': 0.7, 'af_bella': 0.3} -> (510, 1, 256)"""
        if isinstance(spec, str):
            return self.pack(tag, spec)
        total = float(sum(spec.values()))
        out = None
        for name, w in spec.items():
            p = self.pack(tag, name) * (w / total)
            out = p if out is None else out + p
        return out

    @staticmethod
    def first_voice(spec) -> str:
        return spec if isinstance(spec, str) else next(iter(spec))

    # -- text -> phonemes --------------------------------------------------------------
    def phonemize(self, text: str, tag: str, lang_code: str) -> list[str]:
        """Returns one phoneme string per chunk (each within the model's 510-token window)."""
        pipe = self.pipe(tag, lang_code)
        if lang_code in "ab":
            _, tokens = pipe.g2p(text)
            return [ps for _, ps, _ in pipe.en_tokenize(tokens) if ps]
        if lang_code == "z":
            ps = self._zh_phonemes(pipe, text)
            if len(ps) <= 510:
                return [ps] if ps else []
            chunks, cur = [], ""
            for sent in re.findall(r"[^.!?…]+[.!?…]*\s*", ps):
                if len(cur) + len(sent) > 510 and cur:
                    chunks.append(cur.strip())
                    cur = ""
                cur += sent
            if cur.strip():
                chunks.append(cur.strip())
            return [c[:510] for c in chunks]
        raise ValueError(f"unsupported lang_code {lang_code!r}")

    def _zh_phonemes(self, pipe, text: str) -> str:
        """Mandarin G2P with inline pinyin overrides: 我的{du4 zi5}咕咕叫."""
        parts, pos = [], 0
        for m in _PINYIN_BLOCK.finditer(text):
            if m.start() > pos:
                parts.append(("zh", text[pos:m.start()]))
            parts.append(("py", m.group(1)))
            pos = m.end()
        if pos < len(text):
            parts.append(("zh", text[pos:]))
        out = ""
        for kind, seg in parts:
            if kind == "zh":
                if not seg.strip():
                    continue
                ps, _ = pipe.g2p(seg)
            else:
                ps = pinyin_to_kokoro(seg)
            if not ps:
                continue
            if out and out[-1] not in " /" and ps[0] not in " /":
                glue_l = out[-1] in ".!?…,;:—"
                glue_r = ps[0] in ".!?…,;:—"
                out += " " if glue_l else ("" if glue_r else "/")
            out += ps
        return out.strip()

    # -- synthesis ---------------------------------------------------------------------
    def synth(self, text: str, lang: str, s: dict) -> tuple[np.ndarray, int, dict]:
        """text -> float32 mono at 24 kHz *before* the tape resample. Returns (audio, rate, info).

        A line is always spoken in one pass. Speaking each sentence separately and joining them with
        silence was measured and was worse (isolated one-word sentences are this model's weak spot).
        """
        tag = s["model"]
        voice = s["voice"]
        lang_code = s.get("lang_code") or self.first_voice(voice)[0]
        if lang_code not in "abz":
            lang_code = "z" if lang == "zh" else "a"
        model = self.model(tag)
        pack = self.blend(tag, voice)
        ppack = self.blend(tag, s["prosody_voice"]) if s.get("prosody_voice") else None
        tape = float(s.get("tape") or 1.0)
        synth_speed = float(s["speed"]) / tape          # the tape trick changes tempo too: compensate here
        chunks = self.phonemize(text, tag, lang_code)
        if not chunks:
            raise ValueError(f"no phonemes for {text!r}")
        audio, dropped = [], []
        for ps in chunks:
            ids, kept = [], []
            for ch in ps:
                i = model.vocab.get(ch)
                if i is None:
                    dropped.append(ch)
                else:
                    ids.append(i)
                    kept.append(ch)
            # kokoro stores one style vector per utterance length (in phonemes)
            n = max(len(ps), int(s.get("style_min_len") or 0), 1)
            idx = min(n, pack.shape[0]) - 1
            ref_s = pack[idx].clone()
            if ppack is not None:
                ref_s[:, 128:] = ppack[idx][:, 128:]
            seed = (int(s.get("seed") or 0) + zlib.crc32(ps.encode("utf-8"))) & 0x7FFFFFFF
            audio.append(self._forward(model, ids, ref_s, synth_speed, s, seed))
        wav = np.concatenate(audio) if len(audio) > 1 else audio[0]
        return wav, 24000, {"phonemes": " | ".join(chunks), "dropped": "".join(dropped), "lang_code": lang_code}

    def _forward(self, model, ids, ref_s, speed, s, seed):
        """KModel.forward_with_tokens, re-stated so that durations, pitch and energy can be shaped."""
        torch = self.torch
        with torch.no_grad():
            input_ids = torch.LongTensor([[0, *ids, 0]])
            input_lengths = torch.full((1,), input_ids.shape[-1], dtype=torch.long)
            text_mask = torch.arange(input_lengths.max()).unsqueeze(0).expand(1, -1).type_as(input_lengths)
            text_mask = torch.gt(text_mask + 1, input_lengths.unsqueeze(1))
            bert_dur = model.bert(input_ids, attention_mask=(~text_mask).int())
            d_en = model.bert_encoder(bert_dur).transpose(-1, -2)
            sty = ref_s[:, 128:]
            d = model.predictor.text_encoder(d_en, sty, input_lengths, text_mask)
            x, _ = model.predictor.lstm(d)
            duration = model.predictor.duration_proj(x)
            duration = torch.sigmoid(duration).sum(axis=-1) / speed
            pred_dur = torch.round(duration).clamp(min=1).long().reshape(-1)
            indices = torch.repeat_interleave(torch.arange(input_ids.shape[1]), pred_dur)
            aln = torch.zeros((input_ids.shape[1], indices.shape[0]))
            aln[indices, torch.arange(indices.shape[0])] = 1
            aln = aln.unsqueeze(0)
            en = d.transpose(-1, -2) @ aln
            F0, N = model.predictor.F0Ntrain(en, sty)
            F0 = shape_f0(torch, F0, s)
            if s.get("energy_db"):
                N = N + float(s["energy_db"]) / 8.686
            t_en = model.text_encoder(input_ids, input_lengths, text_mask)
            asr = t_en @ aln
            torch.manual_seed(seed)
            audio = model.decoder(asr, F0, N, ref_s[:, :128]).squeeze()
        return audio.cpu().numpy().astype(np.float32)


def shape_f0(torch, F0, s: dict):
    """Scale pitch movement around the line's median (in log-frequency) and shift it, voiced frames only."""
    shift = float(s.get("f0_shift_st") or 0.0)
    rng = float(s.get("f0_range") or 1.0)
    rng_up = s.get("f0_range_up")
    rng_up = rng if rng_up is None else float(rng_up)
    if shift == 0.0 and rng == 1.0 and rng_up == 1.0:
        return F0
    f = F0.clone()
    voiced = f > 40.0
    if int(voiced.sum()) < 3:
        return f
    med = f[voiced].median()
    core = f > 0.55 * med                       # proper voiced frames; lower values are on/off ramps
    lf = torch.log2(f[core] / med)
    lf = torch.where(lf > 0, lf * rng_up, lf * rng) + shift / 12.0
    lo = float(s.get("f0_floor_hz") or 0.0)
    hi = float(s.get("f0_ceil_hz") or 1e9)
    f[core] = (med * torch.pow(2.0, lf)).clamp(min=lo, max=hi)
    ramp = (~core) & (f > 1.0)
    f[ramp] = f[ramp] * (2.0 ** (shift / 12.0))
    return f


_ZH_MAP = None


def pinyin_to_kokoro(seg: str) -> str:
    """'gua1 gua1' -> Kokoro v1.1-zh phoneme string (same symbols misaki's ZHFrontend emits)."""
    global _ZH_MAP
    from pypinyin.contrib.tone_convert import to_finals_tone3, to_initials
    if _ZH_MAP is None:
        from misaki.zh_frontend import ZH_MAP
        _ZH_MAP = ZH_MAP
    out = []
    for syl in seg.replace(",", " ").split():
        syl = syl.strip().lower()
        if not re.fullmatch(r"[a-zü:]+[1-5]?", syl):
            raise ValueError(f"bad pinyin syllable {syl!r} in {{{seg}}} (use numbered tones, e.g. zhuan4, de5)")
        if not syl[-1].isdigit():
            syl += "5"
        syl = syl.replace("u:", "v").replace("ü", "v")
        ini = to_initials(syl, strict=True)
        fin = to_finals_tone3(syl, strict=True, neutral_tone_with_five=True, v_to_u=False)
        fin = fin.replace("ü", "v")
        if not fin or not fin[-1].isdigit():
            raise ValueError(f"cannot split pinyin {syl!r}")
        body, tone = fin[:-1], fin[-1]
        if body == "i" and ini in ("z", "c", "s"):
            body = "ii"
        elif body == "i" and ini in ("zh", "ch", "sh", "r"):
            body = "iii"
        for p in ([ini] if ini else []) + [body]:
            if p not in _ZH_MAP:
                raise ValueError(f"pinyin {syl!r}: no Kokoro symbol for {p!r}")
        out.append((_ZH_MAP[ini] if ini else "") + _ZH_MAP[body] + tone)
    return "".join(out)


ENGINES = {"kokoro": KokoroEngine}


# --------------------------------------------------------------------------------------
# DSP: tape trick, trimming, loudness, limiter, envelope, MP3
# --------------------------------------------------------------------------------------

def tape_resample(x: np.ndarray, sr: int, tape: float) -> np.ndarray:
    """Play the recording `tape` times faster: pitch, formants and tempo all scale together."""
    if abs(tape - 1.0) < 1e-6:
        return x
    import soxr
    return soxr.resample(x.astype(np.float32), sr * tape, sr, quality="VHQ").astype(np.float32)


def frame_rms(x: np.ndarray, win: int, hop: int) -> np.ndarray:
    if len(x) < win:
        x = np.pad(x, (0, win - len(x)))
    n = 1 + (len(x) - win) // hop
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    return np.sqrt(np.mean(x[idx].astype(np.float64) ** 2, axis=1) + 1e-20)


def speech_span(x: np.ndarray, sr: int, rel_db: float = -42.0, abs_db: float = -62.0) -> tuple[int, int]:
    """First and last sample of speech, by short-time level relative to the clip's loudest 10 ms."""
    win, hop = int(sr * 0.010), int(sr * 0.0025)
    r = frame_rms(x, win, hop)
    thr = max(r.max() * 10 ** (rel_db / 20), 10 ** (abs_db / 20))
    act = np.nonzero(r > thr)[0]
    if len(act) == 0:
        return 0, len(x)
    return int(act[0] * hop), int(min(len(x), act[-1] * hop + win))


def trim_and_fade(x: np.ndarray, sr: int, lead_ms: float, tail_ms: float, fade_ms: float):
    """Leave ~lead_ms before the first sound and ~tail_ms after the last; returns (clip, speech_start, speech_end)."""
    a, b = speech_span(x, sr)
    lead, tail = int(sr * lead_ms / 1000), int(sr * tail_ms / 1000)
    s0, s1 = a - lead, b + tail
    seg = x[max(0, s0):min(len(x), s1)]
    seg = np.pad(seg, (max(0, -s0), max(0, s1 - len(x)))).astype(np.float32)
    nf = max(1, int(sr * fade_ms / 1000))
    ramp = 0.5 - 0.5 * np.cos(np.pi * np.arange(nf) / nf)
    seg[:nf] *= ramp
    seg[-nf:] *= ramp[::-1]
    return seg, lead, lead + (b - a)


_METERS = {}


def integrated_lufs(x: np.ndarray, sr: int) -> float:
    """ITU-R BS.1770-4 integrated loudness. Short clips are tiled so the 400 ms gating blocks are filled."""
    import pyloudnorm as pyln
    if sr not in _METERS:
        _METERS[sr] = pyln.Meter(sr)
    x = np.asarray(x, dtype=np.float64)
    if len(x) == 0 or not np.any(x):
        return -math.inf
    need = int(sr * 3.0)
    if len(x) < need:
        x = np.tile(x, int(math.ceil(need / len(x))))
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return float(_METERS[sr].integrated_loudness(x))


def true_peak_db(x: np.ndarray, sr: int) -> float:
    import soxr
    if len(x) == 0:
        return -math.inf
    xo = soxr.resample(np.asarray(x, dtype=np.float32), sr, sr * 4, quality="VHQ")
    return 20 * math.log10(max(float(np.max(np.abs(xo))), float(np.max(np.abs(x))), 1e-9))


def limit_true_peak(x: np.ndarray, sr: int, ceiling_db: float, window_ms: float = 4.0) -> np.ndarray:
    """Transparent look-ahead limiter: a smoothed gain dip under each over-ceiling peak, nothing else touched."""
    import soxr
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    c = 10 ** (ceiling_db / 20)
    y = np.asarray(x, dtype=np.float32)
    for _ in range(4):
        xo = soxr.resample(y, sr, sr * 4, quality="VHQ")
        pk = np.abs(xo)
        if pk.max() <= c:
            break
        g = np.minimum(1.0, (c * 0.985) / np.maximum(pk, 1e-9))
        w = int(window_ms / 1000 * sr * 4) | 1
        g = uniform_filter1d(minimum_filter1d(g, size=w, mode="nearest"), size=w, mode="nearest")
        y = soxr.resample((xo * g).astype(np.float32), sr * 4, sr, quality="VHQ")[:len(x)]
        if len(y) < len(x):
            y = np.pad(y, (0, len(x) - len(y)))
    return y.astype(np.float32)


def normalise_loudness(clip: np.ndarray, sr: int, sp0: int, sp1: int, target_lufs: float, ceiling_db: float):
    """Gain to target loudness (measured on the speech part only), then hold the true-peak ceiling."""
    y = clip.astype(np.float32)
    info = {}
    for it in range(3):
        l = integrated_lufs(y[sp0:sp1], sr)
        if not math.isfinite(l):
            break
        gain = target_lufs - l
        if it and abs(gain) < 0.05:
            break
        y = y * (10 ** (gain / 20))
        tp = true_peak_db(y, sr)
        if it == 0:
            info["limited_db"] = max(0.0, tp - ceiling_db)
        if tp > ceiling_db:
            y = limit_true_peak(y, sr, ceiling_db)
    info["lufs"] = integrated_lufs(y[sp0:sp1], sr)
    info["tp_db"] = true_peak_db(y, sr)
    return y, info


def envelope_digits(x: np.ndarray, sr: int, hz: int, ref_db: float, gamma: float) -> str:
    """One digit (0-9) per 1/hz seconds: 9 * (window RMS / reference) ** gamma, clipped."""
    hop = int(round(sr / hz))
    n = int(math.ceil(len(x) / hop))
    xp = np.pad(x.astype(np.float64), (0, n * hop - len(x)))
    rms = np.sqrt(np.mean(xp.reshape(n, hop) ** 2, axis=1))
    v = np.clip(rms / (10 ** (ref_db / 20)), 0.0, 1.0) ** gamma
    return "".join(str(int(round(9 * t))) for t in v)


def encode_mp3(x: np.ndarray, sr: int, kbps: int, tmpdir: Path) -> bytes:
    """One self-contained MP3: no ID3v2/ID3v1, starts with the Info (LAME gapless) frame."""
    raw = tmpdir / f"enc-{os.getpid()}.f32"
    out = tmpdir / f"enc-{os.getpid()}.mp3"
    np.asarray(x, dtype="<f4").tofile(raw)
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(sr), "-ac", "1",
           "-i", str(raw), "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
           "-c:a", "libmp3lame", "-b:a", f"{kbps}k", "-ar", str(sr), "-ac", "1",
           "-id3v2_version", "0", "-write_id3v1", "0", "-write_xing", "1", "-f", "mp3", str(out)]
    subprocess.run(cmd, check=True)
    data = out.read_bytes()
    raw.unlink(missing_ok=True)
    out.unlink(missing_ok=True)
    if data[:3] == b"ID3" or data[-128:-125] == b"TAG" or not (data[0] == 0xFF and (data[1] & 0xE0) == 0xE0):
        raise RuntimeError("encoder produced an MP3 with tags or without a leading frame sync")
    return fix_end_padding(data, len(x))


def _crc16_arc(data: bytes) -> int:
    crc = 0
    for byte in data:
        crc ^= byte
        for _ in range(8):
            crc = (crc >> 1) ^ 0xA001 if crc & 1 else crc >> 1
    return crc


def fix_end_padding(data: bytes, n_samples: int) -> bytes:
    """Make the end-padding field of the Info frame exact, so that a decoder returns exactly n_samples.

    ffmpeg's MP3 muxer takes the padding from the last packet alone. When LAME flushes one frame more than
    ffmpeg's bookkeeping expects (at 24 kHz: 1 <= n_samples % 576 <= 46) the field comes out up to 46
    samples short, and a decoder that honours it returns that many extra samples. The true value follows
    from the frame count and the PCM length. The tag checksum is rewritten the way ffmpeg computes it.
    """
    b = bytearray(data)
    lsf = ((b[1] >> 3) & 3) != 3  # MPEG-2 / 2.5: 576 samples per frame
    mono = ((b[3] >> 6) & 3) == 3
    spf = 576 if lsf else 1152
    off = 4 + {(False, False): 32, (False, True): 17, (True, False): 17, (True, True): 9}[(lsf, mono)]
    if bytes(b[off:off + 4]) not in (b"Info", b"Xing") or (int.from_bytes(b[off + 4:off + 8], "big") & 0x0F) != 0x0F:
        raise RuntimeError("encoder produced an MP3 without a complete Info frame")
    frames = int.from_bytes(b[off + 8:off + 12], "big")
    v = int.from_bytes(b[off + 141:off + 144], "big")
    delay, pad = v >> 12, v & 0xFFF
    true_pad = frames * spf - delay - n_samples
    if true_pad == pad:
        return data
    if not 0 <= true_pad < 4096:
        raise RuntimeError(f"implausible MP3 end padding {true_pad} (frames {frames}, samples {n_samples})")
    crc_at = off + 154

    def tag_crc(buf: bytearray) -> int:  # ffmpeg: CRC-16 of the first 190 bytes, checksum field still zero
        z = bytearray(buf[:190])
        if crc_at + 2 <= len(z):
            z[crc_at:crc_at + 2] = b"\0\0"
        return _crc16_arc(bytes(z))

    crc_was_valid = int.from_bytes(b[crc_at:crc_at + 2], "big") == tag_crc(b)
    b[off + 141:off + 144] = ((delay << 12) | true_pad).to_bytes(3, "big")
    if crc_was_valid:
        b[crc_at:crc_at + 2] = tag_crc(b).to_bytes(2, "big")
    return bytes(b)


def decode_mp3(data: bytes, tmpdir: Path | None = None) -> tuple[np.ndarray, int]:
    """Decode one MP3 byte slice with ffmpeg, the way the game decodes one slice with decodeAudioData.

    The slice is written to a real file first: on a pipe ffmpeg cannot apply the end-padding trim.
    """
    d = Path(tmpdir) if tmpdir else Path(tempfile.gettempdir())
    f = d / f"dec-{os.getpid()}.mp3"
    f.write_bytes(data)
    try:
        p = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(f), "-f", "f32le", "-ac", "1", "pipe:1"],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    finally:
        f.unlink(missing_ok=True)
    if p.returncode != 0:
        raise RuntimeError("ffmpeg could not decode clip: " + p.stderr.decode("utf-8", "replace")[-300:])
    return np.frombuffer(p.stdout, dtype="<f4").copy(), probe_rate(data)


def probe_rate(data: bytes) -> int:
    """Sample rate from the first MPEG audio frame header."""
    b1, b2 = data[1], data[2]
    ver = (b1 >> 3) & 3
    idx = (b2 >> 2) & 3
    base = [44100, 48000, 32000][idx]
    return {3: base, 2: base // 2, 0: base // 4}[ver]


def finish_clip(raw: np.ndarray, sr: int, s: dict, out_cfg: dict, tmpdir: Path, encode: bool = True) -> dict:
    """raw engine audio -> final PCM (+ MP3) + metadata."""
    import soxr
    x = tape_resample(raw, sr, float(s.get("tape") or 1.0))
    rate = int(out_cfg["rate"])
    if sr != rate:
        x = soxr.resample(x, sr, rate, quality="VHQ").astype(np.float32)
    a, b = speech_span(x, rate)
    clip, sp0, sp1 = trim_and_fade(x, rate, out_cfg["lead_ms"], out_cfg["tail_ms"], out_cfg["fade_ms"])
    margin = 1.0  # headroom for MP3 overshoot; verified on the decoded clip below
    pcm, info = normalise_loudness(clip, rate, sp0, sp1, out_cfg["lufs"], out_cfg["true_peak_db"] - margin)
    mp3, dec, tp = None, pcm, info["tp_db"]
    if encode:
        for attempt in range(4):
            mp3 = encode_mp3(pcm, rate, int(out_cfg["bitrate_kbps"]), tmpdir)
            dec, _ = decode_mp3(mp3, tmpdir)
            tp = true_peak_db(dec, rate)
            if tp <= out_cfg["true_peak_db"] + 1e-6:
                break
            pcm = limit_true_peak(pcm, rate, out_cfg["true_peak_db"] - margin - (tp - out_cfg["true_peak_db"]) - 0.3 * (attempt + 1))
    info.update({
        "mp3": mp3, "pcm": pcm, "rate": rate,
        "d": round(len(pcm) / rate, 2), "samples": len(pcm), "decoded_samples": len(dec),
        "e": envelope_digits(pcm, rate, int(out_cfg["envelope_hz"]), float(out_cfg["envelope_ref_db"]), float(out_cfg["envelope_gamma"])),
        "mp3_lufs": integrated_lufs(dec[sp0:sp1], rate) if encode else info["lufs"], "mp3_tp_db": tp,
        "raw_lead_ms": round(1000 * a / rate, 1), "raw_tail_ms": round(1000 * (len(x) - b) / rate, 1),
        "speech_s": round((sp1 - sp0) / rate, 3),
    })
    return info


# --------------------------------------------------------------------------------------
# intelligibility check (ASR)
# --------------------------------------------------------------------------------------

_EN_INTERJ = [
    (r"\b(o+h+|o{2,}|ou+h*|u+h+)\b", "ooh"),
    (r"\b(h+m+|m{2,}|u+m+|h+u+m+|e+r*m+)\b", "hmm"),
    (r"\bta\s*da+h?\b", "tada"),
    (r"\boops(ie|y|ies)\b", "oopsie"),
    (r"\bw+h?oops\b", "whoops"),
    (r"\b(meow|miaow|miaou|mew)\b", "meow"),
    (r"\b(ribbit|ribit|ribbet|ribbid)\b", "ribbit"),
    (r"\byum+(y|ie)\b", "yummy"),
    (r"\bb+u?r{2,}\b", "brr"),
    (r"\bp+s+t+\b", "psst"),
    (r"\ba+h+\b", "ah"),
    (r"\bhe{2,}\b", "he"),
    (r"\b(hurray|hooray|hurrah|hoorah)\b", "hooray"),
    (r"\bpurr+\s*fect\b", "perfect"),
    (r"\bcosy\b", "cozy"),
    (r"\bfavourite\b", "favorite"),
    (r"\b(veggy|vegie|vegi)\b", "veggie"),
    (r"\bfroggie\b", "froggy"),
    (r"\bpiggie\b", "piggy"),
    (r"\b(elly|ely|elli)\b", "ellie"),
]


def norm_en(t: str) -> str:
    from num2words import num2words
    t = t.lower().replace("’", "'")
    t = re.sub(r"\d+", lambda m: " " + num2words(int(m.group())) + " ", t)
    t = re.sub(r"[-–—_/]", " ", t)
    t = re.sub(r"[^a-z' ]", " ", t)
    t = re.sub(r"(?<![a-z])'|'(?![a-z])", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    for pat, rep in _EN_INTERJ:
        t = re.sub(pat, rep, t)
    return re.sub(r"\s+", " ", t).strip()


_ZH_PARTICLES = set("啦了啊呀哇吧呢嘛哦喔噢哟嘞咯喽呐哪啰耶呗哈")
_ZH_FILLERS = set("嗯呃唔")
# sound words: recognisers write them with other characters, merge repeats or leave them out
_ZH_SOUNDS = set("嗯呃唔啊哦噢喔哇哎呀哟嘿嗨哈呵嘻喵呜呱汪哼嘘哔啵咚叮耶")
_ZH_READ = {"呱": "gua1"}                 # readings pypinyin gets wrong for this script's sound words
_EN_FILLERS = {"hmm"}
_EN_SOUNDS = {"hmm", "ooh", "ah", "brr", "psst", "he", "ha", "ho", "woof", "oink", "meow", "ribbit", "purr"}


def _dedupe(seq):
    """Drop immediate repeats: 'woof woof woof' and 'woof woof' compare equal."""
    out = []
    for x in seq:
        if not out or out[-1] != x:
            out.append(x)
    return out


def norm_zh(t: str) -> str:
    import cn2an
    try:
        import zhconv
        t = zhconv.convert(t, "zh-cn")
    except ImportError:
        pass
    t = re.sub(r"\{[^{}]*\}", "", t)
    try:
        t = cn2an.transform(t, "an2cn")
    except Exception:
        pass
    return "".join(ch for ch in t if "\u4e00" <= ch <= "\u9fff")


def edit_distance(a, b, sub_free=None) -> int:
    n, m = len(a), len(b)
    prev = list(range(m + 1))
    for i in range(1, n + 1):
        cur = [i] + [0] * m
        for j in range(1, m + 1):
            same = a[i - 1] == b[j - 1] or (sub_free is not None and sub_free(a[i - 1], b[j - 1]))
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (0 if same else 1))
        prev = cur
    return prev[m]


def compare(ref: str, hyp: str, lang: str) -> dict:
    """Script vs transcript.

    level 'exact': same words (en) / same characters (zh) after normalisation.
    level 'near':  the words are there, the difference is one a recogniser makes on good speech:
                   en - same letters with different word breaks; a sound word (hmm, ooh, woof ...) left out;
                        an immediate repeat merged ("pizza, pizza, pizza" heard as two);
                   zh - same syllables written with other characters (homophones; the tone may differ),
                        a sentence particle heard as another particle (啦/了), a sound word (嗯, 喵, 哇 ...)
                        left out, or an immediate repeat merged.
    level 'miss':  anything else.
    'rate' is the plain WER / CER. Both 'near' and 'miss' clips are listed in the QA report with what was heard.
    """
    if lang == "en":
        r, h = norm_en(ref), norm_en(hyp)
        rw, hw = r.split(), h.split()
        err = edit_distance(rw, hw)
        if err == 0:
            level = "exact"
        elif (r.replace(" ", "") == h.replace(" ", "")
              or [w for w in rw if w not in _EN_FILLERS] == [w for w in hw if w not in _EN_FILLERS]
              or _dedupe([w for w in rw if w not in _EN_SOUNDS]) == _dedupe([w for w in hw if w not in _EN_SOUNDS])):
            level = "near"
        else:
            level = "miss"
        return {"ref": r, "hyp": h, "err": err, "n": len(rw), "rate": err / max(1, len(rw)), "level": level}
    from pypinyin import Style, lazy_pinyin
    r, h = norm_zh(ref), norm_zh(hyp)
    err = edit_distance(r, h)
    if err == 0:
        level, syll_err, tone_diff = "exact", 0, False
    else:
        def syl(t, drop):
            py = lazy_pinyin(t, style=Style.TONE3, neutral_tone_with_five=True)
            py = [_ZH_READ.get(c, p) for c, p in zip(t, py)]
            return [(c, re.sub(r"\d", "", p), p) for c, p in zip(t, py) if c not in drop]
        sr_, sh_ = syl(r, _ZH_FILLERS), syl(h, _ZH_FILLERS)
        loose = lambda x, y: x[1] == y[1] or (x[0] in _ZH_PARTICLES and y[0] in _ZH_PARTICLES)
        syll_err = edit_distance(sr_, sh_, sub_free=loose)
        tone_diff = syll_err == 0 and [x[2] for x in sr_] != [y[2] for y in sh_]
        if syll_err == 0:
            level = "near"
        else:
            a = _dedupe([x[1] for x in syl(r, _ZH_SOUNDS | _ZH_PARTICLES)])
            b = _dedupe([x[1] for x in syl(h, _ZH_SOUNDS | _ZH_PARTICLES)])
            level = "near" if a == b and a else "miss"
        if not h:
            level = "miss"                      # nothing recognised at all is never a pass
    return {"ref": r, "hyp": h, "err": err, "n": len(r), "rate": err / max(1, len(r)), "syll_err": syll_err,
            "tone_or_particle_differs": bool(tone_diff), "level": level}


class Verifier:
    """Transcribes a clip with up to three recognisers; a clip passes if any of them returns the script."""

    def __init__(self, home: Path, use_whisper: bool = True):
        self.home = home
        self.use_whisper = use_whisper
        self._sherpa = {}
        self._whisper = None

    def available(self) -> bool:
        try:
            import sherpa_onnx  # noqa: F401
        except ImportError:
            return False
        return (self.home / "models" / "asr" / SHERPA_ASR["sensevoice"] / "model.int8.onnx").exists()

    def _rec(self, name: str, lang: str):
        import sherpa_onnx
        key = (name, lang if name == "sensevoice" else "")
        if key not in self._sherpa:
            d = self.home / "models" / "asr" / SHERPA_ASR[name]
            n = n_threads()
            if name == "sensevoice":
                self._sherpa[key] = sherpa_onnx.OfflineRecognizer.from_sense_voice(
                    model=str(d / "model.int8.onnx"), tokens=str(d / "tokens.txt"), num_threads=n, use_itn=False, language=lang)
            else:
                self._sherpa[key] = sherpa_onnx.OfflineRecognizer.from_transducer(
                    encoder=str(d / "encoder.int8.onnx"), decoder=str(d / "decoder.int8.onnx"), joiner=str(d / "joiner.int8.onnx"),
                    tokens=str(d / "tokens.txt"), num_threads=n, model_type="nemo_transducer")
        return self._sherpa[key]

    def _sherpa_text(self, name: str, lang: str, a16: np.ndarray) -> str:
        rec = self._rec(name, lang)
        st = rec.create_stream()
        st.accept_waveform(16000, a16)
        rec.decode_stream(st)
        return st.result.text.strip()

    def _whisper_text(self, lang: str, a16: np.ndarray) -> str:
        if self._whisper is None:
            from faster_whisper import WhisperModel
            self._whisper = WhisperModel(WHISPER_MODEL, device="cpu", compute_type="int8", cpu_threads=n_threads(),
                                         download_root=str(self.home / "models" / "whisper"), local_files_only=True)
        prompt = "以下是普通话的句子。" if lang == "zh" else None
        segs, _ = self._whisper.transcribe(a16, language=lang, beam_size=5, condition_on_previous_text=False,
                                           without_timestamps=True, initial_prompt=prompt)
        return "".join(s.text for s in segs).strip()

    def systems(self, lang: str) -> list[str]:
        base = ["parakeet", "sensevoice"] if lang == "en" else ["sensevoice"]
        base = [b for b in base if (self.home / "models" / "asr" / SHERPA_ASR[b]).exists()]
        if self.use_whisper and (self.home / "models" / "whisper").exists():
            base.append("whisper")
        return base

    def transcribe(self, pcm: np.ndarray, sr: int, lang: str, systems: list[str] | None = None) -> dict:
        import soxr
        a16 = soxr.resample(pcm.astype(np.float32), sr, 16000, quality="HQ")
        a16 = np.concatenate([np.zeros(3200, np.float32), a16, np.zeros(4800, np.float32)])
        out = {}
        for name in systems or self.systems(lang):
            out[name] = self._whisper_text(lang, a16) if name == "whisper" else self._sherpa_text(name, lang, a16)
        return out

    def check(self, pcm: np.ndarray, sr: int, lang: str, ref: str, all_systems: bool = False, slow: bool = True) -> dict:
        """Stops at the first recogniser that returns the script exactly, and does not wake Whisper (slow on a
        CPU) when a fast recogniser already got at least 'near' - unless all_systems is set.
        slow=False leaves Whisper out altogether."""
        import soxr
        a16 = soxr.resample(pcm.astype(np.float32), sr, 16000, quality="HQ")
        a16 = np.concatenate([np.zeros(3200, np.float32), a16, np.zeros(4800, np.float32)])
        res, best = {}, None
        order = {"exact": 0, "near": 1, "miss": 2}
        for name in self.systems(lang):
            if name == "whisper" and not all_systems and (not slow or (best is not None and best["level"] != "miss")):
                break
            hyp = self._whisper_text(lang, a16) if name == "whisper" else self._sherpa_text(name, lang, a16)
            c = compare(ref, hyp, lang)
            c["text"] = hyp
            res[name] = c
            if best is None or (order[c["level"]], c["rate"]) < (order[best["level"]], best["rate"]):
                best = c
            if c["level"] == "exact" and not all_systems:
                break
        return {"level": best["level"] if best else "unchecked", "rate": best["rate"] if best else None, "asr": res}


# --------------------------------------------------------------------------------------
# cache + build
# --------------------------------------------------------------------------------------

def clip_key(lang: str, text: str, settings: dict, out_cfg: dict, retry: list) -> str:
    blob = json.dumps({"v": PIPELINE_VERSION, "lang": lang, "text": text, "s": settings, "o": out_cfg, "retry": retry},
                      sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()


class ClipCache:
    def __init__(self, root: Path):
        self.root = root

    def paths(self, key: str):
        d = self.root / key[:2]
        return d / f"{key}.mp3", d / f"{key}.json"

    def get(self, key: str):
        mp3, meta = self.paths(key)
        if mp3.exists() and meta.exists():
            try:
                return mp3.read_bytes(), json.loads(meta.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                return None
        return None

    def put(self, key: str, mp3: bytes, meta: dict):
        p_mp3, p_meta = self.paths(key)
        p_mp3.parent.mkdir(parents=True, exist_ok=True)
        tmp = p_mp3.with_suffix(".tmp")
        tmp.write_bytes(mp3)
        tmp.replace(p_mp3)
        p_meta.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")


class Builder:
    def __init__(self, casting: dict, home: Path, verify: bool = True, use_whisper: bool = True):
        self.casting = casting
        self.home = home
        self.engines = {}
        self.cache = ClipCache(home / "cache" / "clips")
        self.tmp = Path(tempfile.mkdtemp(prefix="sk-voice-", dir=str(self._tmp_root())))
        atexit.register(shutil.rmtree, str(self.tmp), ignore_errors=True)
        self.verifier = Verifier(home, use_whisper=use_whisper) if verify else None
        if self.verifier is not None and not self.verifier.available():
            log("! ASR models not found: clips will NOT be checked (run --setup, or pass --no-verify to silence this)")
            self.verifier = None

    def _tmp_root(self) -> Path:
        d = self.home / "tmp"
        d.mkdir(parents=True, exist_ok=True)
        return d

    def engine(self, name: str):
        if name not in self.engines:
            if name not in ENGINES:
                raise KeyError(f"unknown engine {name!r} (have: {', '.join(ENGINES)})")
            self.engines[name] = ENGINES[name](self.home)
        return self.engines[name]

    def render(self, text: str, lang: str, settings: dict, encode: bool = True) -> dict:
        """One synthesis + finishing pass, no cache, no ASR. Used by the build and by eval scripts."""
        t0 = time.time()
        raw, sr, info = self.engine(settings["engine"]).synth(text, lang, settings)
        clip = finish_clip(raw, sr, settings, self.casting["output"], self.tmp, encode=encode)
        clip.update(info)
        clip["compute_s"] = round(time.time() - t0, 3)
        return clip

    def build_clip(self, line: dict, lang: str) -> tuple[bytes, dict, bool]:
        """Returns (mp3 bytes, meta, from_cache)."""
        casting = self.casting
        script_text = line[lang]
        text = apply_pronounce(script_text, casting["pronounce"].get(lang, {}))
        settings = resolve_settings(casting, line["who"], lang, line.get("mood"))
        key = clip_key(lang, text, settings, casting["output"], casting["retry"] if self.verifier else [])
        hit = self.cache.get(key)
        if hit and (self.verifier is None or hit[1].get("verdict", "unchecked") != "unchecked"):
            return hit[0], hit[1], True
        t0 = time.time()
        variants = [{}] + (list(casting["retry"]) if self.verifier else [])
        best = None
        tried = []
        for vi, delta in enumerate(variants):
            s = apply_delta(dict(settings), delta)
            try:
                clip = self.render(text, lang, s)
            except Exception as e:  # a variant that cannot be rendered is skipped, the line is still built
                if vi == 0:
                    raise
                tried.append({"variant": vi, "error": str(e)})
                continue
            if self.verifier is not None:
                # Whisper gets one say, on the line as cast; the retry variations are judged by the fast recognisers
                v = self.verifier.check(clip["pcm"], clip["rate"], lang, script_text, slow=(vi == 0))
            else:
                v = {"level": "unchecked", "rate": None, "asr": {}}
            tried.append({"variant": vi, "level": v["level"], "rate": v["rate"]})
            rank = ({"exact": 0, "near": 1, "unchecked": 1, "miss": 2}[v["level"]], v["rate"] or 0.0, vi)
            if best is None or rank < best[0]:
                best = (rank, clip, v, vi, delta)
            if v["level"] in ("exact", "near", "unchecked"):
                break
        _, clip, v, vi, delta = best
        meta = {
            "id": line["id"], "who": line["who"], "mood": line.get("mood"), "lang": lang, "text": script_text,
            "spoken": text, "phonemes": clip.get("phonemes"), "dropped": clip.get("dropped", ""),
            "d": clip["d"], "e": clip["e"], "samples": clip["samples"], "decoded_samples": clip["decoded_samples"],
            "rate": clip["rate"], "bytes": len(clip["mp3"]),
            "lufs": round(clip["lufs"], 2), "tp_db": round(clip["tp_db"], 2),
            "mp3_lufs": round(clip["mp3_lufs"], 2), "mp3_tp_db": round(clip["mp3_tp_db"], 2),
            "limited_db": round(clip.get("limited_db", 0.0), 2),
            "raw_lead_ms": clip["raw_lead_ms"], "raw_tail_ms": clip["raw_tail_ms"], "speech_s": clip["speech_s"],
            "verdict": v["level"], "err_rate": v["rate"], "asr": {k: {"text": c["text"], "level": c["level"], "rate": round(c["rate"], 3)} for k, c in v["asr"].items()},
            "variant": vi, "variant_delta": delta, "tried": tried,
            "compute_s": round(time.time() - t0, 3), "key": key,
        }
        notes = []
        if clip.get("dropped"):
            notes.append(f"phonemes not in the model's vocabulary were dropped: {clip['dropped']!r}")
        if clip["raw_lead_ms"] < 5:
            notes.append("no silence before the first sound in the raw synthesis (possible clipped onset)")
        if clip["raw_tail_ms"] < 5:
            notes.append("no silence after the last sound in the raw synthesis (possible clipped ending)")
        if clip["samples"] != clip["decoded_samples"]:
            notes.append(f"decoded length differs from encoded length by {clip['decoded_samples'] - clip['samples']} samples")
        meta["notes"] = notes
        self.cache.put(key, clip["mp3"], meta)
        return clip["mp3"], meta, False


def load_existing_pack(out_dir: Path, lang: str):
    j, m = out_dir / f"{lang}.json", out_dir / f"{lang}.mp3"
    if not (j.exists() and m.exists()):
        return None
    try:
        idx = json.loads(j.read_text(encoding="utf-8"))
        return idx, m.read_bytes()
    except (OSError, json.JSONDecodeError):
        return None


def write_pack(out_dir: Path, lang: str, rate: int, clips: dict):
    """clips: id -> (mp3 bytes, d, e). Concatenate in id order and write the index."""
    out_dir.mkdir(parents=True, exist_ok=True)
    blob = bytearray()
    index = {}
    for cid in sorted(clips):
        mp3, d, e = clips[cid]
        index[cid] = {"o": len(blob), "n": len(mp3), "d": d, "e": e}
        blob += mp3
    tmp = out_dir / f".{lang}.mp3.tmp"
    tmp.write_bytes(bytes(blob))
    tmp.replace(out_dir / f"{lang}.mp3")
    body = ",\n".join(f"{json.dumps(k, ensure_ascii=False)}:{json.dumps(v, ensure_ascii=False, separators=(',', ':'))}" for k, v in index.items())
    # "bytes" and "adler" (Adler-32 of the MP3) let the game see that it holds the index and the sound file of
    # the same build: a browser may have an older copy of one of them in its cache
    tmp = out_dir / f".{lang}.json.tmp"
    tmp.write_text('{"rate":%d,"bytes":%d,"adler":%d,"clips":{\n%s\n}}\n' % (rate, len(blob), zlib.adler32(bytes(blob)) & 0xFFFFFFFF, body),
                   encoding="utf-8")
    tmp.replace(out_dir / f"{lang}.json")
    return index, len(blob)


def build(args) -> int:
    home = voice_home(args.home, args.out)
    casting = load_casting(Path(args.casting))
    with open(args.lines, encoding="utf-8") as f:
        script = json.load(f)
    lines = script["lines"]
    ids = [l["id"] for l in lines]
    dup = sorted({i for i in ids if ids.count(i) > 1})
    if dup:
        log(f"error: duplicate line ids: {dup}")
        return 2
    missing = sorted({l["who"] for l in lines} - set(casting["cast"]))
    if missing:
        log(f"error: casting.json has no voice for: {missing}")
        return 2
    out_dir = Path(args.out)
    builder = Builder(casting, home, verify=not args.no_verify, use_whisper=not args.no_whisper)
    rate = int(casting["output"]["rate"])
    qa_dir = Path(args.qa) if args.qa else home / "reports"
    qa_dir.mkdir(parents=True, exist_ok=True)
    rc = 0
    for lang in args.lang:
        t_lang = time.time()
        clips, metas, flagged, carried, skipped, failed = {}, {}, [], [], [], {}
        n_new = n_cached = 0
        new_audio = new_compute = 0.0
        old = load_existing_pack(out_dir, lang)
        for line in sorted(lines, key=lambda l: l["id"]):
            cid = line["id"]
            if not str(line.get(lang, "")).strip():
                skipped.append(cid)
                continue
            selected = not args.only or any(cid.startswith(p) for p in args.only)
            if not selected:
                # outside --only: use the cache if it is current, else keep whatever the existing pack has
                text = apply_pronounce(line[lang], casting["pronounce"].get(lang, {}))
                settings = resolve_settings(casting, line["who"], lang, line.get("mood"))
                key = clip_key(lang, text, settings, casting["output"], casting["retry"] if builder.verifier else [])
                hit = builder.cache.get(key)
                if hit:
                    clips[cid] = (hit[0], hit[1]["d"], hit[1]["e"])
                    metas[cid] = hit[1]
                    n_cached += 1
                elif old and cid in old[0].get("clips", {}):
                    c = old[0]["clips"][cid]
                    clips[cid] = (old[1][c["o"]:c["o"] + c["n"]], c["d"], c["e"])
                    carried.append(cid)
                else:
                    skipped.append(cid)
                continue
            try:
                mp3, meta, cached = builder.build_clip(line, lang)
            except Exception as e:  # one bad line must not cost the whole pack
                log(f"  {lang} {cid:30s} ERROR {type(e).__name__}: {e}")
                failed[cid] = f"{type(e).__name__}: {e}"
                skipped.append(cid)
                rc = 1
                continue
            clips[cid] = (mp3, meta["d"], meta["e"])
            metas[cid] = meta
            if cached:
                n_cached += 1
            else:
                n_new += 1
                new_audio += meta["d"]
                new_compute += meta["compute_s"]
            bad = meta["verdict"] == "miss"
            if bad or meta.get("notes"):
                flagged.append(cid)
            if not args.quiet:
                heard = "; ".join(f"{k}: {v['text']!r}" for k, v in meta.get("asr", {}).items()) if bad else ""
                log(f"  {lang} {cid:30s} {'cache' if cached else 'synth'} {meta['d']:5.2f}s {meta['verdict']:9s}"
                    + (f" variant#{meta['variant']}" if meta.get("variant") else "")
                    + (f"  heard {heard}" if heard else "")
                    + ("  NOTE " + " | ".join(meta["notes"]) if meta.get("notes") else ""))
        index, nbytes = write_pack(out_dir, lang, rate, clips)
        total_d = sum(c[1] for c in clips.values())
        qa = {"lang": lang, "lines": str(args.lines), "clips": metas, "flagged": flagged, "carried_over": carried,
              "skipped": skipped, "errors": failed, "new": n_new, "cached": n_cached, "new_audio_s": round(new_audio, 2),
              "new_compute_s": round(new_compute, 2)}
        (qa_dir / f"build-{lang}.json").write_text(json.dumps(qa, ensure_ascii=False, indent=1), encoding="utf-8")
        log(f"{lang}: {len(clips)} clips, {total_d:.1f} s of audio, {nbytes / 1024:.0f} KiB -> {out_dir / (lang + '.mp3')}")
        log(f"{lang}: {n_new} synthesised, {n_cached} from cache"
            + (f", {len(carried)} carried over from the previous pack" if carried else "")
            + (f"; {new_compute:.1f} s compute for {new_audio:.1f} s audio = {new_compute / max(new_audio, 1e-9):.2f} s per s" if n_new else "")
            + f"; wall {time.time() - t_lang:.1f} s")
        if skipped:
            log(f"{lang}: NOT IN PACK ({len(skipped)}): {', '.join(skipped)}")
        if flagged:
            log(f"{lang}: FLAGGED ({len(flagged)}): {', '.join(flagged)}   details: {qa_dir / f'build-{lang}.json'}")
            if args.strict:
                rc = 1
    return rc


# --------------------------------------------------------------------------------------
# setup: fetch model weights into $SK_VOICE_HOME (the only step that needs the network)
# --------------------------------------------------------------------------------------

def fetch(url: str, dest: Path, sha256: str | None = None) -> Path:
    """Download one file over HTTPS (honours HTTPS_PROXY / SSL_CERT_FILE); skipped if it is already there."""
    import urllib.request
    dest = Path(dest)
    if dest.exists() and dest.stat().st_size > 0 and (sha256 is None or file_sha256(dest) == sha256):
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_name(dest.name + ".part")
    log(f"  get {url}")
    req = urllib.request.Request(url, headers={"User-Agent": "python-urllib"})
    with urllib.request.urlopen(req, timeout=120) as r, open(part, "wb") as f:
        while True:
            buf = r.read(1 << 20)
            if not buf:
                break
            f.write(buf)
    if sha256 is not None and file_sha256(part) != sha256:
        part.unlink()
        raise RuntimeError(f"checksum mismatch for {url}")
    part.replace(dest)
    return dest


def file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for buf in iter(lambda: f.read(1 << 20), b""):
            h.update(buf)
    return h.hexdigest()


def setup(args) -> int:
    """Fetch everything the build needs. Files that are already present (and match their checksum) are kept."""
    home = voice_home(args.home, args.out)
    log(f"home: {home}")
    for tag, (repo, weights) in KOKORO_REPOS.items():
        d = home / "models" / "kokoro" / repo.split("/")[-1]
        log(f"kokoro {tag}: {repo}")
        fetch(f"https://huggingface.co/{repo}/resolve/main/config.json", d / "config.json")
        fetch(f"https://huggingface.co/{repo}/resolve/main/{weights}", d / weights, KOKORO_SHA256[tag])
        name, url, digest = KOKORO_VOICE_BUNDLES[tag]
        fetch(url, d / name, digest)
    if not args.no_verify:
        import tarfile
        for name in SHERPA_ASR.values():
            d = home / "models" / "asr" / name
            if d.exists():
                continue
            log(f"asr: {name}")
            tgz = fetch(SHERPA_URL.format(name=name), d.parent / f"{name}.tar.bz2")
            with tarfile.open(tgz) as tf:
                tf.extractall(d.parent, filter="data")
            tgz.unlink()
        if not args.no_whisper:
            os.environ.setdefault("HF_HOME", str(home / "hf"))
            os.environ.setdefault("HF_HUB_DISABLE_XET", "1")   # plain HTTPS; the xet CAS host is often blocked by proxies
            try:
                from faster_whisper import WhisperModel
                log(f"asr: faster-whisper {WHISPER_MODEL}")
                WhisperModel(WHISPER_MODEL, device="cpu", compute_type="int8", download_root=str(home / "models" / "whisper"))
            except Exception as e:  # the build works without it (two recognisers instead of three for English)
                log(f"! could not fetch faster-whisper {WHISPER_MODEL}: {e}\n  re-run --setup later, or build with --no-whisper")
    log("setup done")
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--lines", help="script JSON ({cast, lines})")
    ap.add_argument("--out", help="output directory for <lang>.mp3 and <lang>.json")
    ap.add_argument("--lang", nargs="+", default=["en", "zh"], choices=["en", "zh"])
    ap.add_argument("--only", nargs="+", metavar="ID_PREFIX", help="only (re)build lines whose id starts with one of these; "
                    "other lines are taken from the cache or kept from the existing pack")
    ap.add_argument("--casting", default=str(HERE / "casting.json"))
    ap.add_argument("--home", help="work directory for models, clip cache and reports "
                    "(default: $SK_VOICE_HOME, else '<out>-work' next to the output directory)")
    ap.add_argument("--qa", help="directory for the per-language QA report (default: <home>/reports)")
    ap.add_argument("--no-verify", action="store_true", help="skip the speech-recognition check")
    ap.add_argument("--no-whisper", action="store_true", help="check with the fast recognisers only")
    ap.add_argument("--strict", action="store_true", help="exit 1 if any clip is flagged")
    ap.add_argument("--quiet", action="store_true")
    ap.add_argument("--setup", action="store_true", help="download model weights into the home directory and exit")
    args = ap.parse_args(argv)
    if args.setup:
        return setup(args)
    if not args.lines or not args.out:
        ap.error("--lines and --out are required")
    return build(args)


if __name__ == "__main__":
    sys.exit(main())
