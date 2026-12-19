#!/usr/bin/env python3
"""Hannah — The Little Wonder · voice pack generator.

Synthesises every line Hannah can say with Kokoro-82M (Apache-2.0, the ONNX exports published by
the sherpa-onnx project), gives the clips one gentle "little character" treatment, and writes them
as base64 MP3s into js/snd/voice-zh.js and js/snd/voice-en.js, which the game loads on demand.

    pip install onnxruntime numpy scipy            (ffmpeg on PATH)
    # models: https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models
    #   kokoro-multi-lang-v1_1.tar.bz2   (Mandarin speakers)
    #   kokoro-multi-lang-v1_0.tar.bz2   (English speakers)
    python3 tools/snd/make_voice.py --models /path/to/models

    # optional check of the finished MP3s by speech recognition:
    #   pip install sherpa-onnx pypinyin
    #   asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17.tar.bz2 unpacked next to the others
    python3 tools/snd/make_voice.py --models /path/to/models --verify

Extra, personal lines (kept out of the repository) can be rendered in the same voice:
    python3 tools/snd/make_voice.py --models … --only-extra --extra my-lines.json
    my-lines.json:  {"pack": "voice-zh", "lang": "zh", "out": "/somewhere/voice-name.js",
                     "lines": {"iam": {"say": "the words to speak"}}}

How a line is spoken.  The model is run directly (one pass per piece, our own tokens), because it
needs a little care with very short calls: asked for one or two syllables on their own, the Mandarin
voices babble a stray syllable first.  So a piece may be given a lead-in that is spoken in the same
breath and then cut away, at the quiet moment before the real words:
    '(^)嗨！'                  say the language's lead-in sentence and "嗨！", keep only "嗨！"
    '(你好呀。)嗨！'            the same with a lead-in of your own
    '(^)嘘！ |300| (^)你听！'   two pieces with 300 ms of quiet between them
"""
import argparse, base64, json, os, re, subprocess, sys, tempfile
from fractions import Fraction

import numpy as np
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '..', '..'))

# key, Mandarin, English — the same table as LINES in js/audio.js (checked against it on every run)
LINES = [
    ('iam', '你好呀，我是 Hannah！', 'Hello, I am Hannah!'),
    ('hello', '你好呀！', 'Hello!'),
    ('adventure', '我们一起去探险吧！', "Let's go exploring together!"),
    ('what', '咦？那是什么？', "Ooh, what's that?"),
    ('letsSee', '我们去看看！', "Let's go and see!"),
    ('tryit', '我想试试看！', 'I want to try!'),
    ('wow', '哇，好漂亮呀！', 'Wow, so pretty!'),
    ('found', '你发现了！', 'You found it!'),
    ('together', '我们一起吧！', "Let's do it together!"),
    ('again', '没关系，再试一次。', "It's okay, let's try again."),
    ('yours', '这是你画的吗？', 'Did you draw this?'),
    ('idea', '我喜欢你的想法！', 'I love your idea!'),
    ('thanks', '谢谢你帮助我。', 'Thank you for helping me.'),
    ('scared', '我有一点点害怕。', "I'm a little bit scared."),
    ('slowly', '我们慢慢来。', "Let's take our time."),
    ('ican', '原来我也可以！', 'I can do it too!'),
    ('likeme', '我喜欢现在的我。', 'I like being me.'),
    ('happy', '今天真开心！', 'What a happy day!'),
    ('rest', '我们休息一下吧。', "Let's have a little rest."),
    ('weDrew', '你看，是我们一起画的！', 'Look, we drew it together!'),
    ('ourWorld', '这是我们一起创造的世界！', 'This is the world we made together!'),
    ('listen', '嘘……你听！', 'Shh… listen!'),
    ('home', '欢迎回家！', 'Welcome home!'),
    ('night', '晚安。', 'Good night.'),
    ('fly', '飞起来啦！', "We're flying!"),
    ('hehe', '嘻嘻！', 'Hee hee!'),
    ('hi', '嗨！', 'Hi!'),
]

# What the synthesiser is asked to say when that differs from the subtitle (the subtitle never changes).
SAY = {
    'zh': {
        'listen': '(^)嘘！ |300| (^)你听！',
        'night': '(^)晚安。',
        'hehe': '(^)嘻嘻！',
        'hi': '(^)嗨！',
    },
    'en': {'listen': '(^)Shh! |140| (^)Listen!'},
}
# per-line speaking speed (multiplies --speed); short calls are taken a little slower so they are not swallowed
PACE = {
    'zh': {},
    'en': {},
}

# little touches after synthesis: ('shh', seconds) holds the hiss that opens the line for a real, soft shhh
FX = {
    'zh': {'listen': ('shh', .26)},
    'en': {'listen': ('shh', .5)},
}

# words the model's lexicon does not know, in its phoneme alphabet — and Mandarin phrases whose tones
# change in running speech (the lexicon falls back to single characters there, with dictionary tones)
EXTRA_LEXICON = """hannah h ˈ æ n ə
what's w ˌ ʌ t s
hee h ˈ i
shh ʃ ː
一次 ㄧ 2 ㄘ ㄭ 4
一下 ㄧ 2 ㄒ 压 4
一点点 ㄧ 4 ㄉ 言 2 ㄉ 言 3
想法 ㄒ 阳 2 ㄈ ㄚ 3
我想 我 2 ㄒ 阳 3
我有 我 2 又 3
我喜欢 我 2 ㄒ ㄧ 3 ㄏ 万 5
我也可以 我 2 ㄝ 3 ㄎ ㄜ 2 ㄧ 3
谢谢 ㄒ ㄝ 4 ㄒ ㄝ 5
哇 穵 1
嗨 ㄏ ㄞ 1
"""

# speed: pace as heard (1 = the model's own) · smaller: pitch-and-formant lift · kbps: average MP3 bitrate
DEFAULTS = {
    'zh': {'model': 'kokoro-multi-lang-v1_1', 'speaker': 'zf_083', 'lead_in': '我们一起去看看吧。',
           'speed': .9, 'smaller': 1.05, 'kbps': 44},
    'en': {'model': 'kokoro-multi-lang-v1_0', 'speaker': 'af_heart', 'lead_in': "Let's go and see.",
           'speed': .91, 'smaller': 1.06, 'kbps': 48},
}
SR_OUT = 32000


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# ---------------------------------------------------------------------------------- synthesis
PUNCT = {'，': ',', '、': ',', '：': ',', '。': '.', '！': '!', '？': '?', '；': ';', '…': '…', '—': '—', '’': "'"}
PIECES = re.compile(r'\s*\|(\d+)\|\s*')


def is_cjk(c):
    return '\u4e00' <= c <= '\u9fff'


HISS = set('ㄈㄏㄒㄕㄙ') | set('fsʃhθ')
STEP = .005


def onset_kind(toks):
    for t in toks:
        if t not in ' ,.!?;:…—ˈˌ':
            return 'hiss' if t in HISS else 'other'
    return 'other'


def classes(x, sr, i0, i1, win=.02):
    """per 5 ms between two sample positions: 'v' voiced, 'h' hiss, '-' neither"""
    w = int(sr * win); out = []
    lo, hi = int(sr / 500), int(sr / 120)
    for i in range(i0, i1, int(sr * STEP)):
        a = x[i:i + w]
        if len(a) < w:
            break
        a = a - a.mean()
        ac = np.correlate(a, a, 'full')[w - 1:]
        v = ac[lo:hi].max() / (ac[0] + 1e-12)
        sp = np.abs(np.fft.rfft(a * np.hanning(w))); fr = np.fft.rfftfreq(w, 1 / sr)
        cen = (sp * fr).sum() / (sp.sum() + 1e-9)
        out.append('h' if cen > 2800 and v < .5 else ('v' if v >= .5 else '-'))
    return ''.join(out)


class Voice:
    """One Kokoro speaker, run through onnxruntime with our own tokens."""

    def __init__(self, model_dir, speaker, threads=2, lead_in=None, seed=1):
        import onnxruntime as ort
        ort.set_seed(seed)                              # the model adds a little noise of its own: same seed, same takes
        so = ort.SessionOptions()
        so.intra_op_num_threads = threads
        so.log_severity_level = 3
        self.sess = ort.InferenceSession(os.path.join(model_dir, 'model.onnx'), so, providers=['CPUExecutionProvider'])
        meta = self.sess.get_modelmeta().custom_metadata_map
        names = meta.get('speaker_names', '').split(',')
        self.sr = int(meta.get('sample_rate', 24000))
        if str(speaker).isdigit():
            self.sid = int(speaker)
        elif speaker in names:
            self.sid = names.index(speaker)
        else:
            raise SystemExit('speaker %s is not in %s' % (speaker, model_dir))
        self.styles = np.fromfile(os.path.join(model_dir, 'voices.bin'), dtype=np.float32).reshape(len(names), -1, 256)
        self.tok = {}
        for l in open(os.path.join(model_dir, 'tokens.txt'), encoding='utf8'):
            l = l.rstrip('\n')
            if l:
                k, i = l.rsplit(' ', 1)
                self.tok[k] = int(i)
        self.lex = {}
        for f in ('lexicon-us-en.txt', 'lexicon-zh.txt'):
            f = os.path.join(model_dir, f)
            if os.path.exists(f):
                for l in open(f, encoding='utf8'):
                    p = l.split()
                    if len(p) > 1 and p[0] not in self.lex:
                        self.lex[p[0]] = p[1:]
        for l in EXTRA_LEXICON.strip().split('\n'):
            p = l.split()
            if all(t in self.tok for t in p[1:]):       # an entry in another model's alphabet is simply not offered
                self.lex[p[0]] = p[1:]
        self.lead_in = lead_in or 'hello.'
        self.name = os.path.basename(model_dir.rstrip('/')) + ' / ' + str(speaker)

    def tokens(self, text):
        text = re.sub(r'…+', '…', re.sub(r'—+', '—', text.strip()))
        words, cur = [], ''
        for c in text:
            c = PUNCT.get(c, c)
            if c.isspace() or c in ',.!?;:…—' or is_cjk(c):
                if cur:
                    words.append(cur)
                    cur = ''
                words.append(' ' if c.isspace() else c)
            else:
                cur += c.lower()
        if cur:
            words.append(cur)
        out, i = [], 0
        while i < len(words):
            w = words[i]
            if w == ' ' or w in ',.!?;:…—':
                if w in self.tok and not (w == ' ' and (not out or out[-1] == ' ')):
                    out.append(w)
                i += 1
                continue
            n = 1
            if is_cjk(w):                               # longest run of characters the lexicon knows as one phrase
                while i + n < len(words) and n < 8 and is_cjk(words[i + n]):
                    n += 1
                while n > 1 and ''.join(words[i:i + n]) not in self.lex:
                    n -= 1
            key = ''.join(words[i:i + n])
            if key not in self.lex:
                raise SystemExit('"%s" is not in the lexicon — add it to EXTRA_LEXICON' % key)
            out += self.lex[key]
            i += n
        return out

    def run(self, toks, speed):
        """→ samples, and how many 25 ms frames each token (padding included) was given"""
        ids = [self.tok[t] for t in toks]
        x = np.array([[0] + ids + [0]], dtype=np.int64)
        style = self.styles[self.sid, min(len(ids), self.styles.shape[1] - 1)][None, :]
        out = self.sess.run(None, {'tokens': x, 'style': style, 'speed': np.array([speed], dtype=np.float32)})
        return np.asarray(out[0], dtype=np.float64).reshape(-1), np.asarray(out[1], dtype=np.float64).reshape(-1)

    def take(self, lead, body, speed):
        """One pass.  With a lead-in, keep only what follows it."""
        sr = self.sr
        tb = self.tokens(body)
        tl = self.tokens(self.lead_in if lead == '^' else lead) if lead else []
        x, d = self.run(tl + tb, speed)
        if not tl:
            return x
        # The model says where the words begin, but its sound runs some 70–200 ms ahead of its own timing,
        # so the exact place is found by ear: where the hiss sets in, or the quietest moment before the words.
        b = int(d[:1 + len(tl)].sum() * len(x) / d.sum())
        hiss = onset_kind(tb) == 'hiss'
        cut = None
        if hiss:
            i0 = max(0, b - int(.3 * sr))
            cls = classes(x, sr, i0, min(len(x), b + int(.06 * sr)))
            runs = [m.start() for m in re.finditer(r'h(?:h|.(?=h))*', cls) if m.end() - m.start() >= 6 and i0 + m.start() * STEP * sr < b]
            if runs:
                cut = max(0, i0 + int(runs[-1] * STEP * sr) - int(.012 * sr))
        if cut is None:
            env = envelope(x, sr, 20)
            lo, hi = max(0, b - int(.21 * sr)), max(1, b - int(.07 * sr))
            cut = lo + int(np.argmin(env[lo:hi]))
        y = x[cut:].copy()
        n = min(len(y), int(sr * (.02 if hiss else .035)))
        y[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
        return y

    def piece(self, text, speed):
        m = re.match(r'^\((.*?)\)(.*)$', text.strip())
        lead, body = (m.group(1), m.group(2)) if m else ('', text)
        return self.take(lead, body, speed)

    def say(self, markup, speed):
        """→ the pieces, and the pauses (ms) between them"""
        parts = PIECES.split(markup)
        return [self.piece(t, speed) for t in parts[0::2]], [int(g) for g in parts[1::2]]


# ---------------------------------------------------------------------------------- treatment
def smaller(x, ratio):
    """Play the take a touch faster: pitch and formants rise together, like a smaller speaker.
    (The take is synthesised that much slower, so the pace heard is unchanged.)"""
    if abs(ratio - 1) < 1e-3:
        return x
    f = Fraction(1 / ratio).limit_denominator(200)
    return resample_poly(x, f.numerator, f.denominator)


def envelope(x, sr, ms=8.0):
    n = max(1, int(sr * ms / 1000))
    return np.sqrt(np.convolve(x * x, np.ones(n) / n, mode='same'))


def trim(x, sr, lead_ms=10, tail_ms=60, floor_db=-42):
    env = envelope(x, sr)
    thr = env.max() * 10 ** (floor_db / 20)
    on = np.nonzero(env > thr)[0]
    if not len(on):
        return x
    a = max(0, on[0] - int(sr * lead_ms / 1000))
    b = min(len(x), on[-1] + int(sr * tail_ms / 1000))
    y = x[a:b].copy()
    fi = min(len(y), int(sr * .004))
    fo = min(len(y), int(sr * .045))
    y[:fi] *= np.linspace(0, 1, fi)
    y[-fo:] *= np.linspace(1, 0, fo) ** 1.5
    return y


def voiced_rms(x, sr):
    env = envelope(x, sr, 20)
    act = env > env.max() * 10 ** (-30 / 20)
    return float(np.sqrt(np.mean(x[act] ** 2))) if act.any() else 0.0


def level(x, sr, rms_db=-20.0, peak_db=-2.0, ref=None):     # the MP3 coder may add a few tenths to a peak
    r = voiced_rms(x if ref is None else ref, sr)
    if r <= 0:
        return x
    y = x * (10 ** (rms_db / 20) / r)
    top = 10 ** (peak_db / 20)
    pk = np.abs(y).max()
    if pk > top:                                   # rare: round the few loudest peaks instead of turning the whole line down
        knee = top * .7
        over = np.abs(y) > knee
        y[over] = np.sign(y[over]) * (knee + (top - knee) * np.tanh((np.abs(y[over]) - knee) / (top - knee)))
    return y


def tidy(x, sr):
    from scipy.signal import butter, sosfiltfilt
    x = x - np.mean(x)
    return sosfiltfilt(butter(2, 70, 'hp', fs=sr, output='sos'), x)     # nothing useful lives under 70 Hz in a small voice


def to_mp3(x, sr, kbps):
    g = Fraction(SR_OUT, sr)
    y = resample_poly(x, g.numerator, g.denominator) if sr != SR_OUT else x
    y = np.clip(y, -1, 1).astype('<f4').tobytes()
    # written to a real file, not a pipe: only then can the header say how many samples of coder delay
    # a player should skip, and the clip starts on time
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, 'clip.mp3')
        cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR_OUT), '-ac', '1', '-i', 'pipe:0',
               '-c:a', 'libmp3lame', '-abr', '1', '-b:a', '%dk' % kbps, '-ar', str(SR_OUT), '-ac', '1',
               '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', '-f', 'mp3', out]
        subprocess.run(cmd, input=y, check=True)
        return open(out, 'rb').read()


def from_mp3(blob, sr=SR_OUT):
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, 'clip.mp3')
        open(src, 'wb').write(blob)
        cmd = ['ffmpeg', '-v', 'error', '-i', src, '-f', 'f32le', '-ar', str(sr), '-ac', '1', 'pipe:1']
        return np.frombuffer(subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout, dtype='<f4').astype(np.float64)


def frames(x, sr, step=.01, win=.03):
    """per 10 ms: '.' silence, 'V' voiced, 'S' hissy and unvoiced, 'u' other unvoiced"""
    w = int(sr * win); out = []
    lo, hi = int(sr / 500), int(sr / 110)
    for i in range(0, max(1, len(x) - w), int(sr * step)):
        a = x[i:i + w]
        if np.sqrt(np.mean(a * a)) < 10 ** (-48 / 20):
            out.append('.'); continue
        a0 = a - a.mean()
        ac = np.correlate(a0, a0, 'full')[len(a0) - 1:]
        ac = ac / (ac[0] + 1e-12)
        sp = np.abs(np.fft.rfft(a0 * np.hanning(len(a0)))); fr = np.fft.rfftfreq(len(a0), 1 / sr)
        cen = (sp * fr).sum() / (sp.sum() + 1e-9)
        out.append('V' if ac[lo:hi].max() > .55 else ('S' if cen > 1800 else 'u'))
    return ''.join(out)


def hold_shh(x, sr, hold=.5, seed=7):
    """The piece starts with a short hiss ("sh", "x"): hold it, from grains of the speaker's own hiss.
    A piece that is all hiss becomes one soft shhh; otherwise the held hiss runs on into its vowel."""
    f = frames(x, sr)
    on = len(f) - len(f.lstrip('.'))
    m = re.search(r'V{3,}', f[on:])
    end = on + m.start() if m else len(f)
    runs = sorted(re.finditer(r'S+', f[on:end]), key=lambda r: r.end() - r.start())
    if not runs or (m and m.start() < 4):
        return x
    r = runs[-1]                                   # the longest stretch of pure hiss is the material
    c0 = int((on + r.start()) * .01 * sr) + int(sr * .005)
    core = x[c0:int((on + r.end()) * .01 * sr) + int(sr * .015)]
    g = int(sr * .04)
    if len(core) < g * 2:
        return x
    rng = np.random.default_rng(seed)
    n = int(sr * hold); out = np.zeros(n + g); win = np.hanning(g)
    for i in range(0, n, g // 4):
        k = rng.integers(0, len(core) - g)
        out[i:i + g] += core[k:k + g] * win
    out = out[:n] * (np.sqrt(np.mean(core ** 2)) / (np.sqrt(np.mean(out[g:n - g] ** 2)) + 1e-12))
    t = np.arange(n) / sr
    out *= np.minimum(1, t / .09) ** 1.2             # breathe in
    if not m:
        return out * np.minimum(1, (hold - t) / .22) ** 1.4      # … and fade away
    xf = min(int(sr * .02), n, len(x) - c0)         # slide into the speaker's own hiss and on into the vowel
    rest = x[c0:].copy()
    w = np.linspace(0, 1, xf)
    rest[:xf] = rest[:xf] * w + out[n - xf:] * (1 - w)
    return np.concatenate([out[:n - xf], rest])


def render(voice, markup, speed, ratio, kbps, fx=None):
    sr = voice.sr
    pieces, gaps = voice.say(markup, speed / ratio)
    pieces = [tidy(p, sr) for p in pieces]
    plain = np.concatenate([trim(p, sr) for p in pieces])      # loudness is judged on the words as spoken
    if fx and fx[0] == 'shh':
        pieces[0] = hold_shh(pieces[0], sr, fx[1])
    out = []
    for i, p in enumerate(pieces):
        out.append(trim(p, sr))
        if i < len(gaps):
            out.append(np.zeros(int(sr * gaps[i] / 1000 * ratio)))
    x = smaller(np.concatenate(out), ratio)
    x = level(x, sr, ref=plain)
    return to_mp3(x, sr, kbps)


# ---------------------------------------------------------------------------------- packs
def write_pack(path, pack, voice_name, clips, note):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, 'w', encoding='utf8') as f:
        f.write('/* Hannah — The Little Wonder · %s\n   generated by tools/snd/make_voice.py — do not edit by hand.\n'
                '   Voice model: Kokoro-82M (Apache-2.0). */\n' % note)
        f.write("H.A.pack('%s', { fmt: 'mp3', %sclips: {\n" % (pack, "voice: '%s', " % voice_name if voice_name else ''))
        keys = list(clips)
        for i, k in enumerate(keys):
            f.write("%s: '%s'%s\n" % (k, base64.b64encode(clips[k]).decode('ascii'), ',' if i < len(keys) - 1 else ''))
        f.write('} });\n')
    return os.path.getsize(path)


def check_table():
    """warn when js/audio.js no longer agrees with the table above"""
    try:
        src = open(os.path.join(GAME, 'js', 'audio.js'), encoding='utf8').read()
    except OSError:
        return
    block = re.search(r'\bLINES\s*=\s*\{(.*?)\n\s*\};', src, re.S)
    if not block:
        return
    one = r"""'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)\""""
    seen = {}
    for m in re.finditer(r'^\s*(\w+):\s*\[\s*(?:%s)\s*,\s*(?:%s)\s*\]' % (one, one), block.group(1), re.M):
        zh = m.group(2) if m.group(2) is not None else m.group(3)
        en = m.group(4) if m.group(4) is not None else m.group(5)
        seen[m.group(1)] = (zh.replace("\\'", "'"), en.replace("\\'", "'"))
    mine = dict((l[0], (l[1], l[2])) for l in LINES)
    for k in mine:
        if k not in seen:
            log('note: js/audio.js has no line "%s"' % k)
        elif seen[k] != mine[k]:
            log('note: line "%s" differs from js/audio.js: %r' % (k, seen[k]))
    for k in seen:
        if k not in mine:
            log('note: js/audio.js has a line "%s" that this script does not render' % k)


# ---------------------------------------------------------------------------------- checking
def pinyin(s):
    from pypinyin import lazy_pinyin
    return [p for p in lazy_pinyin(re.sub(r'[^\u4e00-\u9fffA-Za-z]', '', s)) if p]


def norm_en(s):
    return re.sub(r"[^a-z ]", '', s.lower().replace('’', "'")).split()


def verify(packs, asr_dir):
    rec = {}
    if asr_dir:
        import sherpa_onnx
        for lang in ('zh', 'en'):
            rec[lang] = sherpa_onnx.OfflineRecognizer.from_sense_voice(
                model=os.path.join(asr_dir, 'model.int8.onnx'), tokens=os.path.join(asr_dir, 'tokens.txt'),
                use_itn=True, language=lang, num_threads=2)
    rows = []
    for lang, clips, texts in packs:
        for k, blob in clips.items():
            x = from_mp3(blob)
            env = envelope(x, SR_OUT)
            on = np.nonzero(env > env.max() * 10 ** (-42 / 20))[0]
            row = {'lang': lang, 'key': k, 'text': texts.get(k, ''), 'dur': round(len(x) / SR_OUT, 2), 'bytes': len(blob),
                   'lead_ms': round(1000 * on[0] / SR_OUT) if len(on) else None,
                   'peak_db': round(20 * np.log10(np.abs(x).max() + 1e-9), 1),
                   'rms_db': round(20 * np.log10(voiced_rms(x, SR_OUT) + 1e-9), 1)}
            if lang in rec:
                st = rec[lang].create_stream()
                quiet = np.zeros(int(SR_OUT * .3))            # a listener hears quiet around the clip too
                st.accept_waveform(SR_OUT, np.concatenate([quiet, x, quiet]).astype(np.float32))
                rec[lang].decode_stream(st)
                row['heard'] = st.result.text
            rows.append(row)
    return rows


# ---------------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--models', default=os.environ.get('HANNAH_MODELS', '.'), help='folder holding the unpacked kokoro-multi-lang-* (and, for --verify, sense-voice) folders')
    ap.add_argument('--out', default=os.path.join(GAME, 'js', 'snd'))
    ap.add_argument('--zh-model', default=DEFAULTS['zh']['model'])
    ap.add_argument('--zh-speaker', default=DEFAULTS['zh']['speaker'])
    ap.add_argument('--en-model', default=DEFAULTS['en']['model'])
    ap.add_argument('--en-speaker', default=DEFAULTS['en']['speaker'])
    ap.add_argument('--zh-speed', type=float, default=DEFAULTS['zh']['speed'], help='speaking pace as heard (1 = the model\'s own pace)')
    ap.add_argument('--en-speed', type=float, default=DEFAULTS['en']['speed'])
    ap.add_argument('--zh-smaller', type=float, default=DEFAULTS['zh']['smaller'], help='pitch-and-formant lift, 1 = none')
    ap.add_argument('--en-smaller', type=float, default=DEFAULTS['en']['smaller'])
    ap.add_argument('--zh-kbps', type=int, default=DEFAULTS['zh']['kbps'], help='average MP3 bitrate')
    ap.add_argument('--en-kbps', type=int, default=DEFAULTS['en']['kbps'])
    ap.add_argument('--threads', type=int, default=2)
    ap.add_argument('--seed', type=int, default=1, help='the model varies its takes a little; a seed keeps a run repeatable')
    ap.add_argument('--langs', default='zh,en')
    ap.add_argument('--extra', help='JSON file with personal lines to render into their own pack (see the top of this file)')
    ap.add_argument('--only-extra', action='store_true')
    ap.add_argument('--verify', action='store_true', help='decode the finished MP3s again and report (with speech recognition when the sense-voice model is there)')
    ap.add_argument('--asr', default='sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17')
    ap.add_argument('--report', help='write the verification table here as JSON')
    a = ap.parse_args()

    check_table()
    extra = json.load(open(a.extra, encoding='utf8')) if a.extra else None
    langs = [l for l in a.langs.split(',') if l in ('zh', 'en')]
    if a.only_extra:
        langs = [extra['lang']] if extra else []
    done = []
    for lang in langs:
        mdir = os.path.join(a.models, a.zh_model if lang == 'zh' else a.en_model)
        v = Voice(mdir, a.zh_speaker if lang == 'zh' else a.en_speaker, a.threads, DEFAULTS[lang]['lead_in'], a.seed)
        speed, ratio, kbps = (a.zh_speed, a.zh_smaller, a.zh_kbps) if lang == 'zh' else (a.en_speed, a.en_smaller, a.en_kbps)
        col = 1 if lang == 'zh' else 2
        if not a.only_extra:
            clips, texts = {}, {}
            for row in LINES:
                k, text = row[0], row[col]
                clips[k] = render(v, SAY[lang].get(k, text), speed * PACE[lang].get(k, 1), ratio, kbps, FX[lang].get(k))
                texts[k] = text
                log('%s %-9s %5.1f KB  %s' % (lang, k, len(clips[k]) / 1024, text))
            path = os.path.join(a.out, 'voice-%s.js' % lang)
            size = write_pack(path, 'voice-' + lang, v.name, clips,
                              "Hannah's voice, %s" % ('Mandarin' if lang == 'zh' else 'English'))
            log('wrote %s (%.0f KB)' % (path, size / 1024))
            done.append((lang, clips, texts))
        if extra and extra.get('lang', 'zh') == lang:
            clips, texts = {}, {}
            for k, spec in extra['lines'].items():
                say = spec['say'] if isinstance(spec, dict) else spec
                pace = spec.get('pace', 1) if isinstance(spec, dict) else 1
                clips[k] = render(v, say, speed * pace, ratio, kbps, tuple(spec['fx']) if isinstance(spec, dict) and spec.get('fx') else None)
                texts[k] = '(personal line)'
            size = write_pack(extra['out'], extra.get('pack', 'voice-' + lang), '', clips, 'personal voice lines')
            log('wrote the extra pack (%.0f KB)' % (size / 1024))
            done.append((lang, clips, texts))

    if a.verify:
        asr_dir = os.path.join(a.models, a.asr)
        rows = verify(done, asr_dir if os.path.exists(os.path.join(asr_dir, 'tokens.txt')) else None)
        for r in rows:
            ok = ''
            if 'heard' in r and r['text'] and r['text'][0] != '(':
                if r['lang'] == 'zh':
                    try:
                        want, got = pinyin(r['text'].replace('Hannah', '')), pinyin(re.sub(r'[A-Za-z]+', '', r['heard']))
                        ok = 'ok' if want == got else ('~' if set(want) <= set(got) or set(got) <= set(want) else '??')
                    except ImportError:
                        ok = ''
                else:
                    ok = 'ok' if norm_en(r['text']) == norm_en(r['heard']) else '??'
            r['match'] = ok
            print('%s %-9s %4.2fs lead %3sms peak %5.1f rms %5.1f %2s  %s  →  %s' % (
                r['lang'], r['key'], r['dur'], r['lead_ms'], r['peak_db'], r['rms_db'], ok, r['text'], r.get('heard', '')))
        if a.report:                                   # personal lines stay out of the written report
            json.dump([r for r in rows if r['text'][:1] != '('], open(a.report, 'w', encoding='utf8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
