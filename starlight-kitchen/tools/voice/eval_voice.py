#!/usr/bin/env python3
"""Measure a voice pack built by build_voice.py. Nobody has to listen for these numbers to exist.

    python eval_voice.py --lines lines.json --pack ../../assets/voice --report voice-eval [--lang en zh]

For every clip (sliced out of <lang>.mp3 by the offsets in <lang>.json and decoded with ffmpeg):
  * round trip   decoded length vs the index's "d", MP3 framing, no tags
  * loudness     BS.1770 integrated loudness of the speech part, true peak
  * intelligibility  transcripts from up to three recognisers, WER (en) / CER (zh) against the script
  * naturalness  UTMOS22-strong predicted MOS and DNSMOS (P.835 SIG/OVRL, P.808)
  * liveliness   median F0, 5-95 % F0 range in semitones, speaking rate
and per character: the same, pooled, plus how far apart the voices are (median pitch and speaker
embedding), measured on the same audition sentences for every character.

With --baseline the narrator's and Bobo's lines are also rendered as a neutral read (same Kokoro
voice, default settings, no pitch shaping, exclamation marks read as full stops) for comparison.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import sys
import warnings
from collections import defaultdict
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_voice as bv  # noqa: E402

# (path under <home>/models, url, sha256) of the measurement models
EVAL_FILES = [
    ("utmos/utmos22_strong_step7459_v1.pt",
     "https://github.com/tarepan/SpeechMOS/releases/download/v1.0.0/utmos22_strong_step7459_v1.pt",
     "38aa51ab79e2a4e09a1449758a4b37e9cbb2e8235a49662a732d33a9ba1e9bff"),
    ("dnsmos/sig_bak_ovr.onnx",
     "https://raw.githubusercontent.com/microsoft/DNS-Challenge/master/DNSMOS/DNSMOS/sig_bak_ovr.onnx",
     "269fbebdb513aa23cddfbb593542ecc540284a91849ac50516870e1ac78f6edd"),
    ("dnsmos/model_v8.onnx",
     "https://raw.githubusercontent.com/microsoft/DNS-Challenge/master/DNSMOS/DNSMOS/model_v8.onnx",
     "9246480c58567bc6affd4200938e77eef49468c8bc7ed3776d109c07456f6e91"),
    ("spk/campplus_zh_en_advanced.onnx",
     "https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/"
     "3dspeaker_speech_campplus_sv_zh_en_16k-common_advanced.onnx",
     "53cab20ba8f2eb2f6e2d89ecc18e88ef3222169b61b4419cbc13666744a4574b"),
]

AUDITION = {
    "en": ["Hello! I am so happy to see you today.",
           "Would you like some soup? It is warm and yummy.",
           "One, two, three! Let's cook together!",
           "Thank you very much. See you tomorrow!"],
    "zh": ["你好！今天见到你真开心。",
           "你想喝点汤吗？又暖和又好喝。",
           "一、二、三！我们一起做饭吧！",
           "谢谢你。明天见！"],
}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# --------------------------------------------------------------------------------------
# metrics
# --------------------------------------------------------------------------------------

class Metrics:
    def __init__(self, home: Path):
        self.home = home
        self._utmos = None
        self._dns = None
        self._spk = None

    # -- naturalness -------------------------------------------------------------------
    def utmos(self, pcm: np.ndarray, sr: int) -> float:
        """UTMOS22 strong learner (MIT), predicted naturalness MOS 1-5. Trained on English listening tests."""
        import soxr
        import torch
        if self._utmos is None:
            import utmos22_strong
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                self._utmos = utmos22_strong.load(str(self.home / "models" / "utmos" / "utmos22_strong_step7459_v1.pt"))
        a = soxr.resample(pcm.astype(np.float32), sr, 16000, quality="HQ")
        with torch.no_grad():
            return float(self._utmos(torch.from_numpy(a).unsqueeze(0))[0])

    def dnsmos(self, pcm: np.ndarray, sr: int) -> dict:
        """DNSMOS P.835 (SIG, BAK, OVRL) and P.808 MOS, after microsoft/DNS-Challenge dnsmos_local.py."""
        import librosa
        import onnxruntime as ort
        import soxr
        if self._dns is None:
            d = self.home / "models" / "dnsmos"
            so = ort.SessionOptions()
            so.intra_op_num_threads = bv.n_threads()
            so.log_severity_level = 3
            self._dns = (ort.InferenceSession(str(d / "sig_bak_ovr.onnx"), so, providers=["CPUExecutionProvider"]),
                         ort.InferenceSession(str(d / "model_v8.onnx"), so, providers=["CPUExecutionProvider"]))
        fs, need = 16000, int(9.01 * 16000)
        a = soxr.resample(pcm.astype(np.float32), sr, fs, quality="HQ")
        while len(a) < need:
            a = np.append(a, a)
        hops = int(np.floor(len(a) / fs) - 9.01) + 1
        sig, bak, ovr, p808 = [], [], [], []
        for i in range(max(1, hops)):
            seg = a[i * fs:i * fs + need]
            if len(seg) < need:
                continue
            mel = librosa.feature.melspectrogram(y=seg[:-160], sr=fs, n_fft=321, hop_length=160, n_mels=120)
            mel = ((librosa.power_to_db(mel, ref=np.max) + 40) / 40).T.astype(np.float32)[None]
            p808.append(float(self._dns[1].run(None, {"input_1": mel})[0][0][0]))
            s, b, o = self._dns[0].run(None, {"input_1": seg.astype(np.float32)[None]})[0][0]
            sig.append(np.poly1d([-0.08397278, 1.22083953, 0.0052439])(s))
            bak.append(np.poly1d([-0.13166888, 1.60915514, -0.39604546])(b))
            ovr.append(np.poly1d([-0.06766283, 1.11546468, 0.04602535])(o))
        return {"dns_sig": float(np.mean(sig)), "dns_bak": float(np.mean(bak)), "dns_ovr": float(np.mean(ovr)),
                "dns_p808": float(np.mean(p808))}

    # -- pitch ---------------------------------------------------------------------------
    @staticmethod
    def f0_track(pcm: np.ndarray, sr: int) -> np.ndarray:
        """Voiced F0 values (Hz, 10 ms step), Praat autocorrelation, two passes (range adapted to the voice)."""
        import parselmouth
        snd = parselmouth.Sound(pcm.astype(np.float64), sampling_frequency=sr)
        f = snd.to_pitch_ac(time_step=0.01, pitch_floor=60.0, pitch_ceiling=900.0).selected_array["frequency"]
        v = f[f > 0]
        if len(v) < 5:
            return v
        q25, q75 = np.percentile(v, [25, 75])
        floor, ceil = max(50.0, 0.65 * q25), min(1100.0, 2.4 * q75)
        f = snd.to_pitch_ac(time_step=0.01, pitch_floor=floor, pitch_ceiling=ceil).selected_array["frequency"]
        return f[f > 0]

    @staticmethod
    def f0_stats(v: np.ndarray) -> dict:
        if len(v) < 5:
            return {"f0_med": float("nan"), "f0_range_st": float("nan"), "f0_sd_st": float("nan"), "f0_p5": float("nan"), "f0_p95": float("nan")}
        p5, p50, p95 = np.percentile(v, [5, 50, 95])
        return {"f0_med": float(p50), "f0_p5": float(p5), "f0_p95": float(p95),
                "f0_range_st": float(12 * math.log2(p95 / p5)), "f0_sd_st": float(np.std(12 * np.log2(v / p50)))}

    @staticmethod
    def hnr(pcm: np.ndarray, sr: int) -> float:
        """Mean harmonics-to-noise ratio in dB (lower = breathier / rougher voice)."""
        import parselmouth
        h = parselmouth.Sound(pcm.astype(np.float64), sampling_frequency=sr).to_harmonicity_cc(time_step=0.01, minimum_pitch=75.0)
        x = h.values[h.values > -100]
        return float(np.mean(x)) if len(x) else float("nan")

    @staticmethod
    def centroid(pcm: np.ndarray, sr: int) -> float:
        """Energy-weighted spectral centroid in Hz (brightness)."""
        n = 1024
        if len(pcm) < n:
            return float("nan")
        fr = np.lib.stride_tricks.sliding_window_view(pcm.astype(np.float64), n)[::256] * np.hanning(n)
        mag = np.abs(np.fft.rfft(fr, axis=1)) ** 2
        freqs = np.fft.rfftfreq(n, 1 / sr)
        return float((mag * freqs).sum() / max(mag.sum(), 1e-20))

    # -- speaker embedding ---------------------------------------------------------------
    def embed(self, pcm: np.ndarray, sr: int) -> np.ndarray:
        """CAM++ speaker embedding (3D-Speaker, Apache-2.0) through sherpa-onnx; unit length."""
        import sherpa_onnx
        import soxr
        if self._spk is None:
            cfg = sherpa_onnx.SpeakerEmbeddingExtractorConfig(model=str(self.home / "models" / "spk" / "campplus_zh_en_advanced.onnx"),
                                                               num_threads=bv.n_threads())
            self._spk = sherpa_onnx.SpeakerEmbeddingExtractor(cfg)
        a = soxr.resample(pcm.astype(np.float32), sr, 16000, quality="HQ")
        st = self._spk.create_stream()
        st.accept_waveform(16000, a)
        st.input_finished()
        e = np.asarray(self._spk.compute(st), dtype=np.float64)
        return e / max(np.linalg.norm(e), 1e-12)


def count_syllables(text: str, lang: str) -> int:
    if lang == "zh":
        return len(bv.norm_zh(text))
    n = 0
    for w in bv.norm_en(text).split():
        w = re.sub(r"[^a-z]", "", w)
        if not w:
            continue
        c = len(re.findall(r"[aeiouy]+", w))
        if w.endswith("e") and not w.endswith(("le", "ee", "ie", "ye")) and c > 1:
            c -= 1
        if w.endswith("ed") and len(w) > 3 and w[-3] not in "td" and c > 1:
            c -= 1
        n += max(1, c)
    return n


def clip_metrics(M: Metrics, pcm: np.ndarray, sr: int, text: str, lang: str, quality: bool = True) -> dict:
    a, b = bv.speech_span(pcm, sr)
    speech = pcm[a:b]
    f0 = M.f0_track(pcm, sr)
    out = M.f0_stats(f0)
    out["_f0"] = f0
    out["speech_s"] = (b - a) / sr
    out["lead_ms"] = 1000 * a / sr
    out["tail_ms"] = 1000 * (len(pcm) - b) / sr
    out["syl_per_s"] = count_syllables(text, lang) / max(out["speech_s"], 1e-6)
    out["lufs"] = bv.integrated_lufs(speech, sr)
    out["tp_db"] = bv.true_peak_db(pcm, sr)
    out["peak"] = float(np.max(np.abs(pcm))) if len(pcm) else 0.0
    if quality:
        out["utmos"] = M.utmos(pcm, sr)
        out.update(M.dnsmos(pcm, sr))
        out["hnr_db"] = M.hnr(speech, sr)
        out["centroid_hz"] = M.centroid(speech, sr)
    return out


# --------------------------------------------------------------------------------------
# pack reading + checks
# --------------------------------------------------------------------------------------

def mp3_frame_check(data: bytes) -> dict:
    """Walk the MPEG frame headers of one slice: every byte must belong to a frame, no ID3/TAG blocks."""
    BR = {3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],      # MPEG-1 L3
          2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]}          # MPEG-2/2.5 L3
    pos, frames, info = 0, 0, False
    tags = data[:3] == b"ID3" or data[-128:-125] == b"TAG"
    rate = None
    while pos + 4 <= len(data):
        b0, b1, b2 = data[pos], data[pos + 1], data[pos + 2]
        if b0 != 0xFF or (b1 & 0xE0) != 0xE0:
            break
        ver, layer = (b1 >> 3) & 3, (b1 >> 1) & 3
        bri, sri, pad = (b2 >> 4) & 15, (b2 >> 2) & 3, (b2 >> 1) & 1
        if layer != 1 or ver == 1 or bri in (0, 15) or sri == 3:
            break
        sr = [44100, 48000, 32000][sri] // {3: 1, 2: 2, 0: 4}[ver]
        rate = rate or sr
        size = (144 if ver == 3 else 72) * BR[3 if ver == 3 else 2][bri] * 1000 // sr + pad
        if frames == 0 and (b"Info" in data[pos:pos + size] or b"Xing" in data[pos:pos + size]):
            info = True
        pos += size
        frames += 1
    return {"frames": frames, "clean": pos == len(data), "tags": tags, "info_frame": info, "rate": rate, "mono": (data[3] >> 6) == 3}


def read_pack(pack_dir: Path, lang: str):
    idx = json.loads((pack_dir / f"{lang}.json").read_text(encoding="utf-8"))
    blob = (pack_dir / f"{lang}.mp3").read_bytes()
    return idx, blob


def pooled(rows: list[dict]) -> dict:
    f0 = np.concatenate([r["_f0"] for r in rows if len(r["_f0"])]) if rows else np.array([])
    out = Metrics.f0_stats(f0)
    for k in ("utmos", "dns_ovr", "dns_sig", "dns_p808", "syl_per_s", "lufs", "tp_db", "hnr_db", "centroid_hz", "f0_range_st"):
        vals = [r[k] for r in rows if k in r and r[k] is not None and math.isfinite(r[k])]
        out[("line_" + k) if k == "f0_range_st" else k] = float(np.mean(vals)) if vals else float("nan")
    out["n"] = len(rows)
    return out


def fmt(x, nd=2):
    return "–" if x is None or (isinstance(x, float) and not math.isfinite(x)) else f"{x:.{nd}f}"


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--setup", action="store_true", help="download the measurement models into the home directory and exit")
    ap.add_argument("--lines")
    ap.add_argument("--pack", help="directory with <lang>.mp3 / <lang>.json")
    ap.add_argument("--lang", nargs="+", default=["en", "zh"], choices=["en", "zh"])
    ap.add_argument("--casting", default=str(HERE / "casting.json"))
    ap.add_argument("--home", help="work directory (default: $SK_VOICE_HOME, else '<pack>-work' next to the pack)")
    ap.add_argument("--report", help="output prefix: writes <prefix>.json and <prefix>.md")
    ap.add_argument("--baseline", action="store_true", help="also render neutral reads of the narrator's and Bobo's lines")
    ap.add_argument("--no-audition", action="store_true", help="skip the per-character audition used for distinctness")
    ap.add_argument("--no-whisper", action="store_true")
    args = ap.parse_args(argv)

    home = bv.voice_home(args.home, args.pack)
    if args.setup:
        for rel, url, digest in EVAL_FILES:
            bv.fetch(url, home / "models" / rel, digest)
        log("setup done")
        return 0
    if not (args.lines and args.pack and args.report):
        ap.error("--lines, --pack and --report are required")
    casting = bv.load_casting(Path(args.casting))
    script = json.loads(Path(args.lines).read_text(encoding="utf-8"))
    lines = {l["id"]: l for l in script["lines"]}
    M = Metrics(home)
    V = bv.Verifier(home, use_whisper=not args.no_whisper)
    tmp = home / "tmp"
    tmp.mkdir(parents=True, exist_ok=True)
    report = {"langs": {}}
    md = ["# Voice pack measurements", "", f"Pack: `{args.pack}`  ·  script: `{args.lines}`  ·  casting: `{args.casting}`", "",
          "Everything below is computed from the MP3 slices exactly as the game will decode them. Nobody listened.", ""]
    builder = None

    for lang in args.lang:
        idx, blob = read_pack(Path(args.pack), lang)
        rate = idx["rate"]
        rows, problems = {}, []
        covered, order_ok, prev_end = 0, True, 0
        ids = list(idx["clips"])
        if ids != sorted(ids):
            problems.append("clips are not stored in id order")
        log(f"[{lang}] {len(ids)} clips")
        for cid in ids:
            c = idx["clips"][cid]
            if c["o"] != prev_end:
                order_ok = False
            prev_end = c["o"] + c["n"]
            covered += c["n"]
            data = blob[c["o"]:c["o"] + c["n"]]
            fc = mp3_frame_check(data)
            pcm, sr = bv.decode_mp3(data, tmp)
            line = lines.get(cid)
            text = line[lang] if line else ""
            r = clip_metrics(M, pcm, sr, text, lang)
            r["who"] = line["who"] if line else "?"
            r["mood"] = line.get("mood") if line else None
            r["text"] = text
            r["d_index"] = c["d"]
            r["d_decoded"] = len(pcm) / sr
            r["d_err_ms"] = 1000 * (len(pcm) / sr - c["d"])
            r["env_len_ok"] = len(c["e"]) == math.ceil(round(c["d"] * rate) / (rate / casting["output"]["envelope_hz"])) or abs(len(c["e"]) - c["d"] * casting["output"]["envelope_hz"]) <= 1
            r["frames"] = fc
            v = V.check(pcm, sr, lang, text, all_systems=True) if text else {"level": "unchecked", "asr": {}}
            r["asr_level"] = v["level"]
            r["asr"] = {k: {"text": a["text"], "level": a["level"], "err": a["err"], "n": a["n"]} for k, a in v["asr"].items()}
            if not fc["clean"] or fc["tags"] or not fc["mono"] or fc["rate"] != rate or sr != rate:
                problems.append(f"{cid}: MP3 framing problem {fc}")
            if abs(r["d_err_ms"]) > 6:
                problems.append(f"{cid}: decoded duration {r['d_decoded']:.3f}s vs index {c['d']}")
            rows[cid] = r
        if not order_ok or covered != len(blob):
            problems.append(f"offsets do not tile the file exactly (covered {covered} of {len(blob)} bytes)")
        missing = sorted(set(lines) - set(ids))
        if missing:
            problems.append(f"lines missing from the pack: {missing}")

        # per-character table
        by_who = defaultdict(list)
        for cid, r in rows.items():
            by_who[r["who"]].append(r)
        systems = sorted({k for r in rows.values() for k in r["asr"]})
        chars = {}
        for who, rs in by_who.items():
            p = pooled(rs)
            for sname in systems:
                e = sum(r["asr"][sname]["err"] for r in rs if sname in r["asr"])
                n = sum(r["asr"][sname]["n"] for r in rs if sname in r["asr"])
                p[f"err_{sname}"] = e / max(1, n)
            p["flagged"] = [cid for cid, r in rows.items() if r["who"] == who and r["asr_level"] == "miss"]
            p["near"] = [cid for cid, r in rows.items() if r["who"] == who and r["asr_level"] == "near"]
            chars[who] = p
        overall = {s: sum(r["asr"][s]["err"] for r in rows.values() if s in r["asr"]) / max(1, sum(r["asr"][s]["n"] for r in rows.values() if s in r["asr"])) for s in systems}
        lufs = np.array([r["lufs"] for r in rows.values()])
        tps = np.array([r["tp_db"] for r in rows.values()])
        derr = np.array([abs(r["d_err_ms"]) for r in rows.values()])

        metric = "WER" if lang == "en" else "CER"
        md += [f"## {lang}", "",
               f"- clips: {len(rows)}; total {sum(r['d_decoded'] for r in rows.values()):.1f} s; file {len(blob) / 1024:.0f} KiB; {rate} Hz mono",
               f"- round trip: max |decoded − index d| = {derr.max():.1f} ms; byte ranges tile the file: {'yes' if order_ok and covered == len(blob) else 'NO'}; "
               f"every slice is whole MPEG frames with no ID3/TAG: {'yes' if all(r['frames']['clean'] and not r['frames']['tags'] for r in rows.values()) else 'NO'}",
               f"- loudness of the speech part: mean {lufs.mean():.2f} LUFS, min {lufs.min():.2f}, max {lufs.max():.2f} (target {casting['output']['lufs']}); "
               f"true peak max {tps.max():.2f} dBTP (ceiling {casting['output']['true_peak_db']}); clipped samples: {sum(r['peak'] >= 0.999 for r in rows.values())}",
               f"- {metric} over all clips: " + ", ".join(f"{s} {100 * overall[s]:.1f}%" for s in systems),
               f"- clips no recogniser transcribed correctly: {sorted(cid for cid, r in rows.items() if r['asr_level'] == 'miss') or 'none'}",
               f"- clips matched only as homophones / other tone / other particle: {sorted(cid for cid, r in rows.items() if r['asr_level'] == 'near') or 'none'}",
               ""]
        if problems:
            md += ["**Problems:**"] + [f"- {p}" for p in problems] + [""]
        md += [f"| character | lines | {' | '.join(metric + ' ' + s for s in systems)} | UTMOS | DNSMOS OVRL | median F0 Hz | F0 range st (pooled) | F0 range st (per line) | syll/s |",
               "|---|---|" + "---|" * len(systems) + "---|---|---|---|---|---|"]
        for who in sorted(chars, key=lambda w: (w not in ("narrator", "bobo"), w)):
            p = chars[who]
            md.append(f"| {who} | {p['n']} | " + " | ".join(f"{100 * p['err_' + s]:.0f}%" for s in systems) +
                      f" | {fmt(p['utmos'])} | {fmt(p['dns_ovr'])} | {fmt(p['f0_med'], 0)} | {fmt(p['f0_range_st'], 1)} | {fmt(p['line_f0_range_st'], 1)} | {fmt(p['syl_per_s'], 1)} |")
        md.append("")
        lang_rep = {"clips": {cid: {k: v for k, v in r.items() if not k.startswith("_")} for cid, r in rows.items()},
                    "characters": chars, "overall_err": overall, "problems": problems,
                    "loudness": {"mean": float(lufs.mean()), "min": float(lufs.min()), "max": float(lufs.max()), "tp_max": float(tps.max())}}

        # mood check: do excited lines really come out higher / wider / faster than gentle ones?
        by_mood = defaultdict(list)
        for r in rows.values():
            by_mood[r["mood"]].append(r)
        md += ["| mood | lines | median F0 Hz | F0 range st (per line) | syll/s |", "|---|---|---|---|---|"]
        for mood, rs in sorted(by_mood.items(), key=lambda kv: str(kv[0])):
            p = pooled(rs)
            md.append(f"| {mood} | {len(rs)} | {fmt(p['f0_med'], 0)} | {fmt(p['line_f0_range_st'], 1)} | {fmt(p['syl_per_s'], 1)} |")
        md.append("")

        if args.baseline or not args.no_audition:
            if builder is None:
                builder = bv.Builder(casting, home, verify=False)

        if args.baseline:
            md += [f"### {lang}: narrator and Bobo against a neutral read", "",
                   "Neutral read = the same lines and the same Kokoro voice at default settings: speed 1, no tape, no pitch shaping, "
                   "no mood, and with ! and ? replaced by full stops.", "",
                   f"| character | read | lines | {metric} | UTMOS | median F0 Hz | F0 range st (pooled) | F0 range st (per line) | F0 SD st | syll/s |", "|---|---|---|---|---|---|---|---|---|---|"]
            base_rep = {}
            for who in ("narrator", "bobo"):
                ids_w = [cid for cid, r in rows.items() if r["who"] == who]
                if not ids_w:
                    continue
                neutral = []
                for cid in ids_w:
                    line = lines[cid]
                    text = bv.apply_pronounce(line[lang], casting["pronounce"].get(lang, {}))
                    text = re.sub(r"[!?]", ".", text).replace("！", "。").replace("？", "。")
                    s = bv.resolve_settings(casting, who, lang, None)
                    plain = dict(bv.BUILTIN_DEFAULTS)
                    plain.update({"engine": "kokoro", "model": s.get("model") or bv.DEFAULT_KOKORO_MODEL[lang], "lang_code": s.get("lang_code")})
                    v0 = s["voice"] if s["engine"] == "kokoro" else casting.get("neutral_voice", {}).get(lang)
                    plain["voice"] = v0
                    clip = builder.render(text, lang, plain)
                    pcm, sr = bv.decode_mp3(clip["mp3"], tmp)
                    r = clip_metrics(M, pcm, sr, line[lang], lang)
                    v = V.check(pcm, sr, lang, line[lang], all_systems=False)
                    r["err"], r["n_units"] = min(a["err"] for a in v["asr"].values()), next(iter(v["asr"].values()))["n"]
                    neutral.append(r)
                final = [rows[cid] for cid in ids_w]
                for label, rs in (("final", final), ("neutral", neutral)):
                    p = pooled(rs)
                    if label == "final":
                        err = sum(min(a["err"] for a in r["asr"].values()) for r in rs) / max(1, sum(next(iter(r["asr"].values()))["n"] for r in rs))
                    else:
                        err = sum(r["err"] for r in rs) / max(1, sum(r["n_units"] for r in rs))
                    f0 = np.concatenate([r["_f0"] for r in rs])
                    sd = float(np.std(12 * np.log2(f0 / np.median(f0)))) if len(f0) else float("nan")
                    base_rep[f"{who}_{label}"] = {**{k: v for k, v in p.items()}, "err_best": err, "f0_sd_st": sd}
                    md.append(f"| {who} | {label} | {len(rs)} | {100 * err:.0f}% | {fmt(p['utmos'])} | {fmt(p['f0_med'], 0)} | {fmt(p['f0_range_st'], 1)} | {fmt(p['line_f0_range_st'], 1)} | {fmt(sd, 2)} | {fmt(p['syl_per_s'], 1)} |")
            md.append("")
            lang_rep["baseline"] = base_rep

        if not args.no_audition:
            # same sentences for every character -> pitch and timbre differences are the casting's, not the text's
            who_list = sorted(casting["cast"], key=lambda w: (w not in ("narrator", "bobo"), w))
            emb, f0s, aud = {}, {}, {}
            for who in who_list:
                if lang not in casting["cast"][who]:
                    continue
                es, fs, us = [], [], []
                for text in AUDITION[lang]:
                    s = bv.resolve_settings(casting, who, lang, "warm")
                    clip = builder.render(bv.apply_pronounce(text, casting["pronounce"].get(lang, {})), lang, s)
                    pcm, sr = bv.decode_mp3(clip["mp3"], tmp)
                    es.append(M.embed(pcm, sr))
                    fs.append(M.f0_track(pcm, sr))
                    us.append(M.utmos(pcm, sr))
                emb[who] = es
                f0s[who] = np.concatenate(fs)
                aud[who] = {"utmos": float(np.mean(us)), **Metrics.f0_stats(f0s[who])}
            names = list(emb)
            cent = {w: np.mean(emb[w], axis=0) for w in names}
            cent = {w: c / np.linalg.norm(c) for w, c in cent.items()}
            # leave-one-out nearest-centroid identification
            hits = tot = 0
            for w in names:
                for i, e in enumerate(emb[w]):
                    own = np.mean([x for j, x in enumerate(emb[w]) if j != i], axis=0)
                    own /= np.linalg.norm(own)
                    best = max(names, key=lambda o: float(e @ (own if o == w else cent[o])))
                    hits += best == w
                    tot += 1
            md += [f"### {lang}: how different the voices are", "",
                   f"Each character reads the same {len(AUDITION[lang])} audition sentences (mood: warm). "
                   f"Speaker-embedding identification, leave-one-out nearest centroid over {len(names)} voices: **{hits}/{tot} clips assigned to the right character** "
                   f"(chance {100 / len(names):.0f}%).", "",
                   "| character | median F0 Hz | F0 range st | UTMOS | closest other voice | embedding cosine distance | pitch gap st |", "|---|---|---|---|---|---|---|"]
            dist_rep = {}
            for w in names:
                others = [(1 - float(cent[w] @ cent[o]), o) for o in names if o != w]
                d, o = min(others)
                gap = abs(12 * math.log2(aud[w]["f0_med"] / aud[o]["f0_med"]))
                dist_rep[w] = {"nearest": o, "cos_dist": d, "pitch_gap_st": gap, **aud[w]}
                md.append(f"| {w} | {fmt(aud[w]['f0_med'], 0)} | {fmt(aud[w]['f0_range_st'], 1)} | {fmt(aud[w]['utmos'])} | {o} | {d:.2f} | {gap:.1f} |")
            pairs = sorted(((1 - float(cent[a] @ cent[b]), abs(12 * math.log2(aud[a]["f0_med"] / aud[b]["f0_med"])), a, b)
                            for i, a in enumerate(names) for b in names[i + 1:]))
            md += ["", "Closest pairs by timbre: " + "; ".join(f"{a}–{b} (cos dist {d:.2f}, pitch gap {g:.1f} st)" for d, g, a, b in pairs[:5]), ""]
            lang_rep["distinctness"] = {"loo_hits": hits, "loo_total": tot, "characters": dist_rep,
                                        "closest_pairs": [{"a": a, "b": b, "cos_dist": d, "pitch_gap_st": g} for d, g, a, b in pairs[:10]]}
        report["langs"][lang] = lang_rep

        md += [f"### {lang}: per clip", "", f"| id | who | d s | LUFS | dBTP | UTMOS | F0 Hz | range st | syll/s | ASR | heard (first recogniser that differs) |", "|---|---|---|---|---|---|---|---|---|---|---|"]
        for cid, r in rows.items():
            diff = next((f"{k}: {a['text']}" for k, a in r["asr"].items() if a["level"] != "exact"), "")
            md.append(f"| {cid} | {r['who']} | {r['d_decoded']:.2f} | {r['lufs']:.1f} | {r['tp_db']:.1f} | {fmt(r['utmos'])} | {fmt(r['f0_med'], 0)} | {fmt(r['f0_range_st'], 1)} | {fmt(r['syl_per_s'], 1)} | {r['asr_level']} | {diff} |")
        md.append("")

    prefix = Path(args.report)
    prefix.parent.mkdir(parents=True, exist_ok=True)
    Path(str(prefix) + ".json").write_text(json.dumps(report, ensure_ascii=False, indent=1, default=float), encoding="utf-8")
    Path(str(prefix) + ".md").write_text("\n".join(md) + "\n", encoding="utf-8")
    log(f"wrote {prefix}.md and {prefix}.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
