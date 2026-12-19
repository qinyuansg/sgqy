#!/usr/bin/env python3
"""Hannah — The Little Wonder · builds js/snd/sfx.js, the recorded sound-effect pack.

Every clip is a real recording that its uploader released on Freesound under CC0 1.0 (public domain
dedication), taken from the FSD50K research dataset, which redistributes the original 44.1 kHz files
together with each clip's Freesound id, title, uploader and licence.  For each clip this script

  * downloads the original recording (kept in a cache folder),
  * cuts out one clean event (the cut points below were chosen from loudness profiles and checked
    with an audio tagger, see --tag below),
  * removes sub-sonic rumble, starts the clip at most 5 ms before the sound, and fades it in and out,
  * resamples to 32 kHz mono, levels the peak to -3 dBFS, and encodes MP3 at 64 kbit/s
    (ffmpeg / libmp3lame), base64 in a plain JS file,
  * and finally decodes every MP3 again and prints its length, peak, lead-in and loudness.

Clip key = '<game sound name>#<variant>'.  GAIN is the playback level the game applies to all the
variants of one name (the clips themselves are all peak-levelled, so a naturally quiet thing such as
rain or a footstep gets a smaller gain than a giggle).

Not in the pack, because no clean CC0 recording was found that the checks agreed on: boing, heartbeat,
step, snuffle, bear, whalesong.  The game keeps its synthesised sound for those.

Needs:  apt-get install ffmpeg ;  pip install numpy scipy soundfile
Usage:  python3 make_sfx.py [--cache DIR] [--out FILE] [--tag MODEL_DIR]
        --tag runs the optional listening check on the encoded clips with sherpa-onnx and the
        CED-mini AudioSet tagger (folder with model.int8.onnx and class_labels_indices.csv).
"""
import argparse, base64, json, os, subprocess, sys, tempfile, urllib.request
from math import gcd
import numpy as np
import soundfile as sf
from scipy import signal

OUT_SR = 32000
PEAK = 10 ** (-3 / 20.0)
KBPS = 64
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'js', 'snd', 'sfx.js'))
CLIP_URL = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/%s/%s.wav'
SOURCE_URL = 'https://freesound.org/s/%d/'
LICENSE = 'CC0 1.0'

# playback gain per game sound (applied by the game; 1 when missing)
GAIN = {
    'giggle': 0.8, 'meow': 0.65, 'quack': 0.8, 'peep': 0.55, 'tweet': 0.55, 'ribbit': 0.75,
    'splash': 0.8, 'drop': 0.7, 'ripple': 0.6, 'rain': 0.55, 'pop': 0.75, 'whoosh': 0.5,
    'page': 0.6, 'knock': 0.75, 'clap': 0.7, 'munch': 0.75, 'yawn': 0.45, 'sneeze': 0.6,
}

# key, Freesound id, FSD50K split, start s, end s, title, uploader, options
#   on:   onset threshold in dB below the peak; the clip starts 4 ms before the first sample above it
#         (None = start exactly at 'start', for sounds that swell in)
#   fin / fout: fade-in / fade-out in ms        hp: rumble filter in Hz
SOURCES = [
    ('giggle#0', 343984, 'dev', 0.02, 0.42, 'giggle10.wav', 'Reitanna', dict(fout=40)),
    ('giggle#1', 344022, 'dev', 0.15, 0.92, 'minkielaugh1.wav', 'Reitanna', dict(fout=40)),
    ('giggle#2', 351170, 'dev', 0.00, 0.54, 'quick giggle.wav', 'Reitanna', dict(fout=40)),
    ('meow#0', 64005, 'dev', 0.00, 0.58, 'kitten10.wav', 'Department64', dict(fout=60)),
    ('meow#1', 64015, 'dev', 0.02, 0.80, 'kitten20.wav', 'Department64', dict(fout=70)),
    ('quack#0', 233103, 'dev', 2.23, 2.97, 'Duck - Chatter 1 - 96kHz.wav', 'JarredGibb', dict(on=None, fin=12, fout=50, hp=180)),
    ('quack#1', 233103, 'dev', 1.49, 1.90, 'Duck - Chatter 1 - 96kHz.wav', 'JarredGibb', dict(on=None, fin=12, fout=40, hp=180)),
    ('peep#0', 405483, 'dev', 0.00, 0.43, 'birt_17.wav', 'penetrermind', dict(fout=30, hp=300)),
    ('peep#1', 47609, 'dev', 0.00, 0.45, "''' 7.wav", 'ReadeOnly', dict(fout=30, hp=300)),
    ('tweet#0', 47608, 'dev', 0.02, 0.45, "''' 6.wav", 'ReadeOnly', dict(fout=30, hp=300)),
    ('tweet#1', 47613, 'dev', 0.00, 0.60, "~'_.wav", 'ReadeOnly', dict(fout=40, hp=300)),
    ('tweet#2', 47601, 'dev', 0.00, 1.11, '!_!.wav', 'ReadeOnly', dict(on=None, fin=8, fout=40, hp=300)),
    ('ribbit#0', 354132, 'dev', 0.58, 0.97, 'Frog croaking sound effect', 'betterchinese', dict(fout=40)),
    ('ribbit#1', 251938, 'dev', 0.00, 0.50, 'frog.mp3', 'BinaryMonkFlint', dict(on=None, fin=8, fout=30)),
    ('splash#0', 364700, 'eval', 0.00, 0.82, 'Water Splash', 'alegemaate', dict(fout=180)),
    ('splash#1', 186748, 'dev', 0.00, 0.56, 'Splash-eau-goudron1.wav', 'rombart', dict(on=None, fin=3, fout=120)),
    ('drop#0', 47385, 'dev', 0.00, 0.30, 'Goccia_02.wav', 'melarancida', dict(on=None, fin=2, fout=50)),
    ('drop#1', 47385, 'dev', 0.095, 0.30, 'Goccia_02.wav', 'melarancida', dict(fout=50)),      # its last drop alone
    ('ripple#0', 316578, 'dev', 0.035, 0.64, 'Water_Paddle_soft_022.wav', 'EpicWizard', dict(on=None, fin=10, fout=120)),
    ('ripple#1', 316589, 'dev', 0.02, 0.94, 'Water_Paddle_med_004.wav', 'EpicWizard', dict(on=None, fin=15, fout=150)),
    ('rain#0', 167828, 'dev', 5.00, 6.30, 'Warm October Rain.flac', 'cwhite841', dict(on=None, fin=180, fout=380, hp=120)),
    # "that thing where you flick your cheek and push your tongue up" (uploader's description)
    ('pop#0', 166319, 'dev', 0.25, 0.52, 'Water_drop_7.wav', 'Adam_N', dict(fout=40)),
    ('pop#1', 166318, 'dev', 0.18, 0.45, 'Water_drop_4.wav', 'Adam_N', dict(fout=40)),
    ('pop#2', 166320, 'dev', 0.22, 0.48, 'Water_drop_6.wav', 'Adam_N', dict(fout=40)),
    ('whoosh#0', 402196, 'dev', 0.05, 0.40, 'Simple Swoosh_16.wav', 's-cheremisinov', dict(on=None, fin=15, fout=70)),
    ('whoosh#1', 402209, 'dev', 0.09, 0.47, 'Simple Swoosh_30.wav', 's-cheremisinov', dict(on=None, fin=15, fout=50)),
    ('page#0', 211246, 'dev', 0.31, 1.10, 'PageRustle', 'Tomoyo Ichijouji', dict(on=None, fin=15, fout=80, hp=150)),
    ('knock#0', 347944, 'eval', 0.00, 0.80, 'Knocking on wooden door', 'grizzlypwn', dict(fout=60)),
    ('knock#1', 237937, 'dev', 0.02, 0.72, 'Knock on door', 'jankooiker', dict(fout=60)),
    ('clap#0', 213919, 'dev', 0.07, 0.28, 'Simple Clap', 'LordMelchior', dict(fout=40)),
    ('clap#1', 425909, 'eval', 0.03, 0.42, 'hands clapping', 'NatalieTre', dict(on=None, fin=3, fout=60)),
    ('munch#0', 334209, 'dev', 0.06, 0.95, 'Eating Crisps', 'Sethroph', dict(on=None, fin=10, fout=60)),   # a bite and one chew
    ('yawn#0', 252239, 'dev', 0.055, 2.34, 'long yawn2.wav', 'Reitanna', dict(on=None, fin=20, fout=120)),
    ('sneeze#0', 150231, 'eval', 0.15, 1.28, 'Female Sneeze', 'domvoice', dict(fout=150)),
]


def fetch(fid, split, cache):
    path = os.path.join(cache, '%d.wav' % fid)
    if not os.path.exists(path) or os.path.getsize(path) < 1000:
        url = CLIP_URL % (split, fid)
        req = urllib.request.Request(url, headers={'User-Agent': 'make_sfx'})
        with urllib.request.urlopen(req, timeout=120) as r, open(path + '.part', 'wb') as f:
            f.write(r.read())
        os.replace(path + '.part', path)
    return path


def cut(path, t0, t1, on=-30, fin=2, fout=30, hp=70):
    """One event from the original recording -> float32 mono at OUT_SR, peak at PEAK."""
    x, sr = sf.read(path, dtype='float64', always_2d=True)
    x = x.mean(axis=1)
    x = signal.sosfiltfilt(signal.butter(2, hp, 'highpass', fs=sr, output='sos'), x)
    x = x[int(round(t0 * sr)):int(round(t1 * sr))].copy()
    if on is not None:                       # start at most 5 ms before the sound
        thr = np.abs(x).max() * 10 ** (on / 20.0)
        first = int(np.argmax(np.abs(x) > thr))
        x = x[max(0, first - int(0.004 * sr)):]
    n = int(fin * sr / 1000.0)
    if n > 1: x[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    n = min(len(x), int(fout * sr / 1000.0))
    if n > 1: x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    g = gcd(OUT_SR, sr)
    y = signal.resample_poly(x, OUT_SR // g, sr // g)
    return (y * (PEAK / np.abs(y).max())).astype('float32')


def encode(y, tmp):
    wav, mp3 = os.path.join(tmp, 'c.wav'), os.path.join(tmp, 'c.mp3')
    sf.write(wav, y, OUT_SR, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-ar', str(OUT_SR),
                    '-c:a', 'libmp3lame', '-b:a', '%dk' % KBPS, mp3], check=True)
    with open(mp3, 'rb') as f: return f.read()


def decode(mp3, tmp):
    p = os.path.join(tmp, 'd.mp3')
    with open(p, 'wb') as f: f.write(mp3)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(OUT_SR), '-'],
                         check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype='<f4')


def measure(y):
    """length s, peak dBFS, lead-in ms (to -30 dB below the peak), loudest 200 ms RMS in dBFS."""
    pk = float(np.abs(y).max())
    lead = int(np.argmax(np.abs(y) > pk * 10 ** (-30 / 20.0))) / OUT_SR * 1000
    w = min(len(y), int(0.2 * OUT_SR))
    c = np.cumsum(np.concatenate([[0.0], y.astype('float64') ** 2]))
    loud = 10 * np.log10(((c[w:] - c[:-w]).max() / w) + 1e-12)
    return len(y) / OUT_SR, 20 * np.log10(pk + 1e-9), lead, loud


def make_tagger(model_dir):
    import sherpa_onnx
    cfg = sherpa_onnx.AudioTaggingConfig(
        model=sherpa_onnx.AudioTaggingModelConfig(ced=os.path.join(model_dir, 'model.int8.onnx'), num_threads=2, provider='cpu'),
        labels=os.path.join(model_dir, 'class_labels_indices.csv'), top_k=4)
    t = sherpa_onnx.AudioTagging(cfg)

    def tags(y):
        z = signal.resample_poly(y, 1, 2).astype('float32')          # 32 kHz -> 16 kHz
        z = z / (np.abs(z).max() + 1e-9) * 0.5
        if len(z) < 32000:                   # the tagger is unreliable on a bare sub-second clip:
            pad = np.zeros(32000, 'float32')  # put it in the middle of two seconds of silence
            pad[(32000 - len(z)) // 2:][:len(z)] = z
            z = pad
        s = t.create_stream(); s.accept_waveform(16000, z)
        return ', '.join('%s %.2f' % (e.name, e.prob) for e in t.compute(s))
    return tags


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=os.path.join(tempfile.gettempdir(), 'hannah-sfx-cache'))
    ap.add_argument('--out', default=OUT)
    ap.add_argument('--tag', default='', help='folder of the CED-mini audio tagging model (optional check)')
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    tags = make_tagger(a.tag) if a.tag else None
    clips, credits, total = [], [], 0
    with tempfile.TemporaryDirectory() as tmp:
        for key, fid, split, t0, t1, title, author, opt in SOURCES:
            name = key.split('#')[0]
            assert key not in [c[0] for c in clips], key
            y = cut(fetch(fid, split, a.cache), t0, t1, **opt)
            mp3 = encode(y, tmp)
            d, pk, lead, loud = measure(decode(mp3, tmp))
            total += len(mp3)
            print('%-9s %7d  %.2fs  peak %5.1f dB  lead %3.0f ms  loud %5.1f dB  x%.2f -> %5.1f dB  %5.1f KB  %s'
                  % (key, fid, d, pk, lead, loud, GAIN.get(name, 1), loud + 20 * np.log10(GAIN.get(name, 1)),
                     len(mp3) / 1024.0, tags(decode(mp3, tmp)) if tags else ''))
            clips.append((key, base64.b64encode(mp3).decode('ascii')))
            credits.append(dict(name=key, title=title, author=author, source=SOURCE_URL % fid, license=LICENSE))
    names = []
    for key, _ in clips:
        if key.split('#')[0] not in names: names.append(key.split('#')[0])
    info = dict((n, dict(gain=GAIN.get(n, 1))) for n in names)
    head = ('/* Hannah — The Little Wonder · recorded sound effects (generated by tools/snd/make_sfx.py — do not edit).\n'
            '   Real recordings released by their uploaders on Freesound under CC0 1.0 (public domain), taken from the\n'
            '   FSD50K dataset; see "credits" for every clip. Key = sound name#variant. Mono 32 kHz MP3, base64. */\n')
    body = ("H.A.pack('sfx', { fmt: 'mp3', info: %s, credits: %s, clips: {\n%s\n} });\n"
            % (json.dumps(info), json.dumps(credits, ensure_ascii=True),
               ',\n'.join("'%s': '%s'" % c for c in clips)))
    with open(a.out, 'w', encoding='utf-8') as f: f.write(head + body)
    print('%d clips, %d sounds, %.0f KB of MP3, %s is %.0f KB'
          % (len(clips), len(names), total / 1024.0, a.out, os.path.getsize(a.out) / 1024.0))


if __name__ == '__main__':
    main()
