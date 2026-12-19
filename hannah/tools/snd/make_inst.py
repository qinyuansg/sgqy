#!/usr/bin/env python3
"""Hannah — The Little Wonder · builds js/snd/inst.js, the sampled-instrument pack.

Every note is rendered from the FluidR3_GM soundfont (MIT licence) with FluidSynth, with the
synth's own reverb and chorus switched off (the game adds its own little room), then

  * trimmed so the attack sits at the very start of the clip,
  * measured: the key in the pack is the pitch that is actually HEARD (A4 = 69 = 440 Hz); anything
    more than a few cents out is retuned by a tiny resampling,
  * cleaned of sub-sonic rumble, cut where the natural decay has fallen about 50 dB (or at a
    per-instrument maximum) and faded,
  * levelled so that one game velocity sounds about equally loud on every note of every instrument,
  * resampled to 32 kHz mono and encoded as MP3 (ffmpeg / libmp3lame), base64 in a plain JS file,
  * and finally checked again from the encoded MP3s (pitch, length, peak, silence).

Needs:  apt-get install fluidsynth fluid-soundfont-gm ffmpeg ;  pip install numpy scipy soundfile
Usage:  python3 make_inst.py [--work DIR] [--out FILE] [--sf2 FILE] [--dry]
"""
import argparse, base64, json, math, os, struct, subprocess, tempfile, warnings
from fractions import Fraction
import numpy as np
import soundfile as sf
from scipy import signal

warnings.filterwarnings('ignore', category=RuntimeWarning)

SR = 44100            # render rate
OUT_SR = 32000        # rate of the clips in the pack
SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
FONT = 'FluidR3_GM soundfont by Frank Wen and contributors (MIT licence), rendered with FluidSynth'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'js', 'snd', 'inst.js'))

def grid(lo, hi, step):
    g = list(range(lo, hi + 1, step))
    if hi - g[-1] > 2: g.append(hi)
    return g

# game instrument -> General MIDI patches (0-based program numbers) and the SOUNDING pitches sampled.
# The game repitches the nearest sample by at most two semitones.
INSTRUMENTS = [
    dict(name='box',   zones=[(10, 'Music Box', grid(55, 100, 5))],            max=2.2, vel=86, kbps=64),
    dict(name='cel',   zones=[(8, 'Celesta', grid(48, 108, 5))],               max=1.6, vel=86, kbps=64),
    # a child's xylophone, played softly so the mallet does not clack
    dict(name='toy',   zones=[(13, 'Xylophone', grid(55, 96, 5))],             max=1.2, vel=72, kbps=56),
    dict(name='mar',   zones=[(12, 'Marimba', grid(43, 100, 5))],              max=1.0, vel=88, kbps=56),
    dict(name='pizz',  zones=[(45, 'Pizzicato Strings', grid(50, 90, 5))],     max=0.8, vel=88, kbps=56),
    dict(name='uke',   zones=[(24, 'Nylon String Guitar', grid(50, 90, 5))],   max=1.6, vel=86, kbps=56),
    # the flute's notes are picked one per recorded zone of the soundfont, skipping the two zones
    # with the heaviest vibrato (63-65 and 72-75), so every note in 60-96 is within two semitones
    dict(name='flute', zones=[(73, 'Flute', [61, 66, 71, 76, 80, 84, 88, 92, 96])], max=3.3, hold=3.0, vel=80, kbps=56, sustain=True),
    # low chimes are a vibraphone, high ones a glockenspiel: below about G5 the glockenspiel is
    # outside its real range and its overtones drown the note (see README of this pack in the report)
    dict(name='chime', zones=[(11, 'Vibraphone', [60, 65, 70, 75, 79]),
                              (9, 'Glockenspiel', [84, 88, 92, 96, 100, 104, 108, 112])], max=2.4, vel=84, kbps=64),
    dict(name='bass',  zones=[(32, 'Acoustic Bass', grid(36, 72, 5))],         max=1.3, vel=90, kbps=56),
]
# percussion one-shots from the standard kit (MIDI channel 10)
#   pitch: resampling factor (the kit's bass drum rings at 38-40 Hz, far below any phone speaker; it is
#          brought up to a normal 57-60 Hz).  hp: rumble filter in Hz.
PERCUSSION = [
    dict(name='shaker', key=70, what='Maracas',        max=0.30, vel=72, kbps=64, hp=400),
    dict(name='kick',   key=36, what='Bass Drum 1',    max=0.40, vel=90, kbps=56, hp=28, pitch=1.5),
    dict(name='wood',   key=76, what='Hi Wood Block',  max=0.25, vel=80, kbps=56, hp=150),
    dict(name='tri',    key=81, what='Open Triangle',  max=1.20, vel=70, kbps=64, hp=400),
    dict(name='drum',   key=64, what='Low Conga',      max=0.45, vel=80, kbps=56, hp=80),   # a soft hand drum that small speakers can play
]
SLOT = 5.0            # seconds between notes inside one render (longer than any tail)
TARGET_LUFS = -19.0   # loudness every note is brought to ...
PERC_LUFS = -24.0     # ... and the percussion, which sits under the notes
PEAK_CAP_DB = -3.0    # no clip may peak above this


# ----------------------------------------------------------------- MIDI + render
def vlq(n):
    b = [n & 0x7F]
    n >>= 7
    while n:
        b.append((n & 0x7F) | 0x80)
        n >>= 7
    return bytes(reversed(b))

def write_midi(path, events):
    """events: list of (time_seconds, bytes). 480 ticks per beat at 120 bpm -> 960 ticks a second."""
    events = sorted(events, key=lambda e: e[0])
    trk = bytearray(b'\x00\xff\x51\x03\x07\xa1\x20')        # tempo 500000 us per beat
    last = 0
    for t, data in events:
        tick = int(round(t * 960))
        trk += vlq(tick - last) + data
        last = tick
    trk += b'\x00\xff\x2f\x00'
    with open(path, 'wb') as f:
        f.write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480))
        f.write(b'MTrk' + struct.pack('>I', len(trk)) + bytes(trk))

def render(work, tag, events, total, sf2):
    mid = os.path.join(work, tag + '.mid'); wav = os.path.join(work, tag + '.wav')
    write_midi(mid, events + [(total, bytes([0xB0, 123, 0]))])
    subprocess.run(['fluidsynth', '-ni', '-q', '-F', wav, '-T', 'wav', '-O', 'float', '-r', str(SR), '-g', '0.5',
                    '-o', 'synth.reverb.active=0', '-o', 'synth.chorus.active=0', sf2, mid],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    x, sr = sf.read(wav, dtype='float64', always_2d=True)
    assert sr == SR
    return x.mean(axis=1)                                   # mono

def render_notes(work, tag, program, notes, vel, hold, length, sf2, channel=0):
    """one render with every note in its own slot; returns one array per note"""
    ev = []
    if channel != 9:
        ev.append((0.0, bytes([0xC0 | channel, program])))
    ev += [(0.0, bytes([0xB0 | channel, 91, 0])), (0.0, bytes([0xB0 | channel, 93, 0])),
           (0.0, bytes([0xB0 | channel, 7, 110])), (0.0, bytes([0xB0 | channel, 10, 64]))]
    t0 = 0.25
    for i, n in enumerate(notes):
        t = t0 + i * SLOT
        ev.append((t, bytes([0x90 | channel, n, vel])))
        ev.append((t + (hold if hold else length + 0.15), bytes([0x80 | channel, n, 0])))
    x = render(work, tag, ev, t0 + len(notes) * SLOT, sf2)
    out = []
    for i in range(len(notes)):
        a = int((t0 + i * SLOT - 0.02) * SR); b = int((t0 + (i + 1) * SLOT - 0.05) * SR)
        out.append(x[a:b].copy())
    return out


# ----------------------------------------------------------------- shaping
def envelope(x, ms=8.0, sr=SR):
    n = max(1, int(sr * ms / 1000))
    return np.sqrt(np.maximum(signal.convolve(x * x, np.ones(n) / n, mode='same'), 0.0))

def highpass(x, fc):
    """causal rumble filter (no pre-ringing in front of the attack)"""
    b, a = signal.butter(2, fc / (SR / 2), 'high')
    return signal.lfilter(b, a, x)

def trim_start(x, lead_ms=1.0, rel=0.012, held=None):
    """put the attack at the start: keep lead_ms before the first sample that reaches the threshold
    (rel x peak, or for a blown note 10 % of its held level so a slow breath does not make it late)"""
    pk = np.max(np.abs(x))
    if pk <= 0: return x
    if held is not None:
        env = envelope(x, 6.0)
        i = int(np.argmax(env >= 0.10 * held)); fade = 0.004
    else:
        i = int(np.argmax(np.abs(x) >= rel * pk)); fade = 0.0007
    i = max(0, i - int(SR * lead_ms / 1000))
    y = x[i:].copy()
    n = min(len(y), int(SR * fade))
    if n > 1: y[:n] *= np.linspace(0.0, 1.0, n)
    return y

def trim_end(x, max_len, floor_db=-50.0):
    """cut where the decay has fallen floor_db under the peak, or at max_len; fade out"""
    env = envelope(x)
    pk = env.max()
    if pk <= 0: return x[:1]
    above = np.nonzero(env > pk * 10 ** (floor_db / 20))[0]
    end = min(len(x), above[-1] + int(0.02 * SR), int(max_len * SR))
    y = x[:end].copy()
    still = env[min(end, len(env)) - 1] / pk                # how loud it still is where we cut
    fade = 0.03 if still < 0.02 else min(0.35, 0.3 * end / SR)   # a still-ringing note gets a long musical fade
    n = min(len(y), int(fade * SR))
    if n > 1: y[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    return y

def retune(x, cents):
    """resample so the pitch moves by `cents` (positive = up)"""
    fr = Fraction(2.0 ** (-cents / 1200.0)).limit_denominator(1500)
    return signal.resample_poly(x, fr.numerator, fr.denominator)


# ----------------------------------------------------------------- measuring
def spectrum(x, t0, t1, sr=SR):
    seg = x[int(t0 * sr): int(min(t1, len(x) / sr) * sr)]
    if len(seg) < 1024: seg = x
    seg = (seg - seg.mean()) * np.hanning(len(seg))
    nfft = 1 << int(np.ceil(np.log2(len(seg) * 8)))
    return np.abs(np.fft.rfft(seg, nfft)), np.fft.rfftfreq(nfft, 1 / sr)

def peak_near(spec, freqs, f, semis=0.6):
    m = (freqs >= f * 2 ** (-semis / 12)) & (freqs <= f * 2 ** (semis / 12))
    if not m.any(): return None
    idx = np.nonzero(m)[0][np.argmax(spec[m])]
    d = 0.0
    if 0 < idx < len(spec) - 1:                             # parabolic refinement
        a, b, c = (math.log(spec[idx + k] + 1e-20) for k in (-1, 0, 1))
        if a - 2 * b + c != 0: d = 0.5 * (a - c) / (a - 2 * b + c)
    return (idx + d) * freqs[1], spec[idx]

def f0_estimate(x, hint, sr=SR, sustain=False):
    """the heard fundamental in Hz. The patch may sound whole octaves away from the key that was
    pressed, so every octave around the hint is tried and the lowest one that carries real energy wins."""
    spec, freqs = spectrum(x, 0.8 if sustain else 0.03, 2.0 if sustain else 0.9, sr)
    cands = []
    for octv in (-2, -1, 0, 1, 2):
        f = hint * 2.0 ** octv
        if f < 25 or f > sr * 0.45: continue
        p = peak_near(spec, freqs, f)
        if p: cands.append((octv, p[0], p[1]))
    top = max(c[2] for c in cands)
    real = [c for c in cands if c[2] >= top * 10 ** (-22 / 20)]
    return min(real, key=lambda c: c[0])[1]

def dominance(x, f, sr=SR, sustain=False):
    """level of the fundamental against the strongest partial of the ringing note, in dB (0 = it is the strongest)"""
    spec, freqs = spectrum(x, 0.8 if sustain else 0.15, 2.0 if sustain else 0.6, sr)
    p = peak_near(spec, freqs, f, 0.4)
    return 20 * math.log10((p[1] if p else 1e-12) / spec[freqs > 40].max())

def k_weight(x, sr=SR):
    """ITU-R BS.1770 K-weighting (shelf + high-pass) for any sample rate"""
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    K = math.tan(math.pi * f0 / sr); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416
    a0 = 1 + K / Q + K * K
    y = signal.lfilter([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0],
                       [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x)
    f0, Q = 38.13547087602444, 0.5003270373238773
    K = math.tan(math.pi * f0 / sr)
    a0 = 1 + K / Q + K * K
    return signal.lfilter([1 / a0, -2 / a0, 1 / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], y)

def loudness(x, sustain=False, sr=SR):
    """LUFS-style loudness of the part heard as 'the note': its loudest 300 ms (struck and plucked
    notes) or its loudest second (a held flute note)"""
    p = k_weight(np.concatenate([x, np.zeros(int(0.05 * sr))]), sr) ** 2
    n = int((1.0 if sustain else 0.3) * sr)
    if len(p) <= n: ms = p.sum() / n
    else:
        c = np.cumsum(np.concatenate([[0.0], p]))
        ms = ((c[n:] - c[:-n]) / n).max()
    return -0.691 + 10 * math.log10(ms + 1e-20)

def midi_of(f): return 69 + 12 * math.log2(f / 440.0)
def hz_of(m): return 440.0 * 2 ** ((m - 69) / 12.0)
def db(v): return 20 * math.log10(max(v, 1e-12))


# ----------------------------------------------------------------- encode / decode
def to_mp3(x, kbps, work, tag):
    y = np.clip(signal.resample_poly(x, OUT_SR // 100, SR // 100), -1.0, 1.0)   # 44.1k -> 32k, band-limited
    wav = os.path.join(work, tag + '.out.wav'); mp3 = os.path.join(work, tag + '.mp3')
    sf.write(wav, y, OUT_SR, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', str(OUT_SR), '-c:a', 'libmp3lame',
                    '-b:a', '%dk' % kbps, '-write_xing', '1', '-id3v2_version', '0', '-map_metadata', '-1', mp3], check=True)
    with open(mp3, 'rb') as f: data = f.read()
    return base64.b64encode(data).decode('ascii'), len(data), mp3

def from_mp3(mp3, work):
    wav = mp3 + '.check.wav'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mp3, '-c:a', 'pcm_f32le', wav], check=True)
    x, sr = sf.read(wav, dtype='float64', always_2d=True)
    return x.mean(axis=1), sr


# ----------------------------------------------------------------- build
def patch_offset(work, tag, program, vel, sf2):
    """how many semitones above the pressed key this patch really sounds (0, +12, -12 ...)"""
    keys = [48, 60, 72, 84, 96]
    offs = []
    for k, x in zip(keys, render_notes(work, 'probe-' + tag, program, keys, vel, None, 1.5, sf2)):
        x = trim_start(x)
        if np.max(np.abs(x)) < 1e-5: continue
        offs.append(midi_of(f0_estimate(x, hz_of(k))) - k)
    return int(round(float(np.median(offs)) / 12.0)) * 12, offs

def build(work, out, sf2, dry=False):
    clips, info, rows, table = [], {}, [], []
    cap = 10 ** (PEAK_CAP_DB / 20)
    for ins in INSTRUMENTS:
        name, sustain, max_len = ins['name'], ins.get('sustain', False), ins['max']
        made = []
        for zi, (program, patch, targets) in enumerate(ins['zones']):
            off, offs = patch_offset(work, '%s%d' % (name, zi), program, ins['vel'], sf2)
            pressed = [t - off for t in targets]
            assert all(0 <= p <= 127 for p in pressed), (name, pressed)
            raw = render_notes(work, '%s%d' % (name, zi), program, pressed, ins['vel'], ins.get('hold'), max_len, sf2)
            for tgt, x in zip(targets, raw):
                x = highpass(x, min(160.0, max(22.0, 0.45 * hz_of(tgt))))
                held = float(np.median(envelope(x, 12)[int(0.8 * SR): int(2.6 * SR)])) if sustain else None
                x = trim_start(x, held=held)
                m = midi_of(f0_estimate(x, hz_of(tgt), sustain=sustain)); label = int(round(m)); cents_raw = (m - label) * 100
                cents = cents_raw
                if abs(cents_raw) > 4.0:                       # bring it onto the note
                    x = retune(x, -cents_raw)
                    cents = (midi_of(f0_estimate(x, hz_of(label), sustain=sustain)) - label) * 100
                x = trim_end(x, max_len)
                made.append(dict(label=label, x=x, cents_raw=cents_raw, cents=cents, patch=patch))
            table.append((name, patch, program, off, len(targets), offs))
        # level: every note of the instrument to one loudness, then keep the peaks under the cap
        for d in made:
            d['x'] = d['x'] * 10 ** ((TARGET_LUFS - loudness(d['x'], sustain)) / 20)
        over = max(np.max(np.abs(d['x'])) for d in made) / cap
        if over > 1:                                           # keep the balance inside the instrument
            for d in made: d['x'] = d['x'] / over
        info[name] = {'sustain': bool(sustain)}
        for d in made:
            key = '%s:%d' % (name, d['label'])
            b64, nbytes, mp3 = to_mp3(d['x'], ins['kbps'], work, key.replace(':', '-'))
            clips.append((key, b64))
            rows.append(dict(key=key, inst=name, label=d['label'], patch=d['patch'], mp3=mp3, bytes=nbytes, sustain=sustain,
                             cents_raw=d['cents_raw']))
    for pc in PERCUSSION:
        x = render_notes(work, 'perc-' + pc['name'], 0, [pc['key']], pc['vel'], None, pc['max'] * 2, sf2, channel=9)[0]
        if pc.get('pitch'):
            fr = Fraction(1.0 / pc['pitch']).limit_denominator(200)
            x = signal.resample_poly(x, fr.numerator, fr.denominator)
        x = trim_end(trim_start(highpass(x, pc['hp'])), pc['max'])
        x = x * 10 ** ((PERC_LUFS - loudness(x)) / 20)
        pk = np.max(np.abs(x))
        if pk > cap: x = x * cap / pk
        key = 'perc:' + pc['name']
        b64, nbytes, mp3 = to_mp3(x, pc['kbps'], work, key.replace(':', '-'))
        clips.append((key, b64))
        info['perc'] = {'sustain': False}
        rows.append(dict(key=key, inst='perc', label=None, patch=pc['what'], mp3=mp3, bytes=nbytes, sustain=False, cents_raw=0.0))
    if not dry:
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, 'w') as f:
            f.write('/* Hannah — The Little Wonder · sampled instruments (generated by tools/snd/make_inst.py — do not edit).\n')
            f.write('   Notes rendered from the FluidR3_GM soundfont (Frank Wen and contributors, MIT licence) with FluidSynth,\n')
            f.write('   without reverb or chorus. Key = instrument:sounding MIDI pitch (A4 = 69). Mono 32 kHz MP3, base64. */\n')
            f.write("H.A.pack('inst', { fmt: 'mp3', font: %s, info: %s, clips: {\n" % (json.dumps(FONT), json.dumps(info)))
            f.write(',\n'.join("'%s': '%s'" % (k, b) for k, b in clips))
            f.write('\n} });\n')
    return rows, table

def verify(rows, work):
    """measure the encoded MP3s again, exactly as a player would decode them"""
    bad = []
    for r in rows:
        x, sr = from_mp3(r['mp3'], work)
        pk = float(np.max(np.abs(x)))
        r['dur'] = len(x) / sr; r['peak'] = db(pk); r['rms'] = db(float(np.sqrt(np.mean(x * x))))
        r['lufs'] = loudness(x, r['sustain'], sr)
        r['lead_ms'] = 1000.0 * int(np.argmax(np.abs(x) >= 0.012 * pk)) / sr if pk > 0 else -1
        if r['label'] is not None:
            f = hz_of(r['label'])
            r['cents'] = (midi_of(f0_estimate(x, f, sr, r['sustain'])) - r['label']) * 100
            r['dom'] = dominance(x, f, sr, r['sustain'])
            spec, freqs = spectrum(x, 0.8 if r['sustain'] else 0.15, 2.0 if r['sustain'] else 0.6, sr)
            here = peak_near(spec, freqs, f, 0.4)[1]
            sub = [peak_near(spec, freqs, f / k, 0.4) for k in (2, 3, 4) if f / k > 30]
            r['sub'] = max([db(s[1] / here) for s in sub if s] or [-99.0])      # anything an octave (or more) below?
        else:
            r['cents'] = 0.0; r['dom'] = 0.0; r['sub'] = -99.0
        why = []
        if pk < 0.05: why.append('nearly silent')
        if pk > 0.99: why.append('clipping')
        if abs(r['cents']) > 15: why.append('%.0f cents off' % r['cents'])
        if r['sub'] > -12: why.append('strong sub-octave %.0f dB' % r['sub'])
        if r['dom'] < -8: why.append('fundamental %.0f dB under the strongest partial' % r['dom'])
        if r['lead_ms'] > 4: why.append('lead-in %.1f ms' % r['lead_ms'])
        if why: bad.append((r['key'], why))
    return bad

def report(rows, table, bad):
    print('patches (offset = heard pitch minus pressed key, in semitones; probes at keys 48 60 72 84 96):')
    for name, patch, program, off, n, offs in table:
        print('  %-6s %-20s GM %3d  offset %+3d  notes %2d  probes %s' % (name, patch, program + 1, off, n, ' '.join('%+.2f' % o for o in offs)))
    print('per instrument:  clips  seconds    kB    peak dB min..max   rms dB   loudness  worst cents  weakest fundamental dB')
    insts, tot_b, tot_s = [], 0, 0.0
    for r in rows:
        if r['inst'] not in insts: insts.append(r['inst'])
    for i in insts:
        rs = [r for r in rows if r['inst'] == i]
        tot_b += sum(r['bytes'] for r in rs); tot_s += sum(r['dur'] for r in rs)
        print('  %-6s        %3d  %7.1f  %5.0f    %6.1f .. %5.1f   %6.1f    %6.1f      %5.1f        %6.1f' % (
            i, len(rs), sum(r['dur'] for r in rs), sum(r['bytes'] for r in rs) / 1024, min(r['peak'] for r in rs),
            max(r['peak'] for r in rs), float(np.mean([r['rms'] for r in rs])), float(np.mean([r['lufs'] for r in rs])),
            max(abs(r['cents']) for r in rs), min(r['dom'] for r in rs)))
    print('total: %d clips, %.1f s, %.0f kB mp3 (%.0f kB as base64)' % (len(rows), tot_s, tot_b / 1024, tot_b / 1024 * 4 / 3))
    print('checks on the encoded clips:', 'all passed' if not bad else '')
    for k, why in bad: print('  !!', k, '; '.join(why))

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--work', default=None); ap.add_argument('--out', default=OUT)
    ap.add_argument('--sf2', default=SF2); ap.add_argument('--dry', action='store_true', help='measure only, write nothing')
    a = ap.parse_args()
    work = a.work or tempfile.mkdtemp(prefix='hannah-inst-')
    os.makedirs(work, exist_ok=True)
    rows, table = build(work, a.out, a.sf2, a.dry)
    bad = verify(rows, work)
    report(rows, table, bad)
    with open(os.path.join(work, 'rows.json'), 'w') as f: json.dump(rows, f, indent=1)
    if not a.dry: print('wrote %s (%.0f kB)' % (a.out, os.path.getsize(a.out) / 1024))
