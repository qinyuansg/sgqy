"""
Builds every sound file of the game from the Foldfire kit and the models in this folder.

    python tools/audio/build.py <kit folder> [--only sfx,ir,amb,score] [--keep] [--rooms sunken,lobby] [--sub minigame/sub] [--report file.json]

Needs numpy, scipy and ffmpeg (with libmp3lame). The result is the same on every run. `sfx` traces the courts as well,
because the pack holds their acoustics; --keep takes those from the pack that is there (as long as no court has changed).

sfx.bin   'SND1', u32 length of the directory, directory (JSON, padded to 4 bytes), then the mp3 clips. Directory:
            clips   [offset, bytes, seconds, 1 if loop, sample rate, [moment, ...] if it has parts]   offsets count from the first clip
            sounds  name -> layers [hardness, loudness dB, [clip, ...]]; the clips of a layer are equally loud
            cal     sample rate -> clip that holds one click at 0.1 s, to measure what the device's decoder adds in front
            margin  seconds a loop is repeated before and after itself
            rooms   per place: gain that turns its ir.mp3 back into physical level, seconds of it, net = the delay network
                    that replaces it on phones (net.py), figures for people
tail.bin  the same container with `tails`: kind -> [loudness below the event in dB, loudness dB, [clip, ...]] (tails.py)
amb.mp3   28 s loop with the same margin; ir.mp3 stereo impulse response
score/    the pieces of the music as loops with margin (score.py), `fold` and `mix` without; stings.bin is a container (stings.py)
"""
import argparse
import json
import multiprocessing as mp
import os
import struct
import sys
import time
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np

import dsp
import look
from dsp import KIT, N, SOUNDS, SR, hp, lin, lp, norm

GAME = os.path.dirname(os.path.dirname(HERE))
MARGIN = .08
PEAK = -1.5                                       # dBFS; leaves room for what mp3 adds
BUDGET = {'core/sfx.bin': 2228e3, 'amb.mp3': 350e3, 'ir.mp3': 45e3, 'tail.bin': 200e3, 'score': 2400e3}
COURTS = ('court', 'foundry', 'hollow', 'sunken')


def rng(name):
    return np.random.default_rng(zlib.crc32(name.encode()))


def load():
    import arms, blows, desert, desk, journey, world                      # noqa: F401  (they fill SOUNDS)


def synth(job):
    """One layer of one sound: all variations, brought to the same loudness, encoded."""
    kit, name, li = job
    KIT['path'] = kit
    if not SOUNDS:
        load()
    l = SOUNDS[name][li]
    xs = [l['f'](rng('%s/%d/%d' % (name, li, i)), i) for i in range(l['n'])]
    loud = [look.loudest(x, SR) for x in xs]
    top = [look.db(np.abs(x).max()) for x in xs]
    level = min(a + PEAK - b for a, b in zip(loud, top))
    out = []
    for x, a in zip(xs, loud):
        x = x * lin(level - a)
        sec = len(x) / SR
        if l['loop']:
            assert len(x) == N(l['loop']), name
            sec = l['loop']
            x = dsp.wrap(x, MARGIN)
            m = N(.012)                           # soft ends: some players loop the whole file
            x[:m] *= np.linspace(0, 1, m)
            x[-m:] *= np.linspace(1, 0, m)
        parts = dsp.onsets(x) if l['parts'] is True else [p for p in l['parts'] or [] if p < sec - .08]
        out.append((dsp.mp3(x, l['kbps'], l['sr']), round(sec, 4), int(bool(l['loop'])), l['sr'], parts))
    return name, li, l['hard'], round(float(level), 2), out


def click(sr):
    x = np.zeros(N(.25))
    x[N(.1)] = .9
    return dsp.mp3(norm(hp(lp(x, 9000), 200), .9), 48, sr)


class Bank:
    """The container that js/audio.js opens."""

    def __init__(self):
        self.clips, self.blob, self.pos = [], [], 0

    def put(self, data, sec, loop=0, rate=SR, parts=None):
        self.clips.append([self.pos, len(data), sec, loop, rate] + ([parts] if parts else []))
        self.blob.append(data)
        self.pos += len(data)
        return len(self.clips) - 1

    def bytes(self, **directory):
        head = json.dumps(dict(directory, v=1, clips=self.clips), separators=(',', ':')).encode()
        head += b' ' * (-(8 + len(head)) % 4)
        return b'SND1' + struct.pack('<I', len(head)) + head + b''.join(self.blob)


def open_rooms(path):
    """The table of rooms of a pack."""
    with open(path, 'rb') as f:
        assert f.read(4) == b'SND1'
        return json.loads(f.read(struct.unpack('<I', f.read(4))[0]))['rooms']


def pack(kit, rooms, pool):
    load()
    bank, sounds = Bank(), {}
    put = bank.put
    cal = {str(sr): put(click(sr), .2, 0, sr) for sr in (44100, 32000, 24000)}
    jobs = [(kit, n, i) for n in SOUNDS for i in range(len(SOUNDS[n]))]
    weight = {}
    for name, li, hard, level, out in pool.imap(synth, jobs, 4):
        ids = [put(*o) for o in out]
        sounds.setdefault(name, []).append([hard, level, ids])
        weight[name] = weight.get(name, 0) + sum(len(o[0]) for o in out)
    return bank.bytes(margin=MARGIN, cal=cal, sounds=sounds, rooms=rooms), weight, bank.clips


def room(job):
    """Trace a place: its entry in the room table, and for courts the impulse response and the tails of the loud events."""
    import net
    import rooms
    import tails
    kit, name, rays, levels = job
    KIT['path'] = kit
    if not SOUNDS:
        load()
    r = rng('room/' + name)
    avg, one, sec = rooms.measure(name, levels, r, rays)
    meta = rooms.summary(avg)
    meta['net'] = net.fit(avg) if meta['level'] > -40 else None           # the crest of a dune does not answer
    if name not in COURTS:
        return name, meta, None, None
    y = rooms.render(one, r, sec)
    y[-N(.25):] *= np.linspace(1, 0, N(.25))[:, None] ** 2
    peak = np.abs(y).max() / lin(-3)
    # y is physical: a click of height 1 gives the direct sound one metre away. The file is stored at -3 dBFS, the gain undoes that
    meta.update(gain=round(float(peak), 5), sec=sec)
    bank, table = Bank(), {}
    for kind, (rel, takes) in tails.build(name, one, rng).items():
        ids, loud = [], [look.loudest(x, SR) for x in takes]
        level = min(a + PEAK - look.db(np.abs(x).max()) for a, x in zip(loud, takes))
        for x, a in zip(takes, loud):
            ids.append(bank.put(dsp.mp3(x * lin(level - a), tails.KBPS, tails.RATE), round(len(x) / SR, 4), 0, tails.RATE))
        table[kind] = [round(rel, 2), round(float(level), 2), ids]
    return name, meta, y / peak, bank.bytes(tails=table)


def bed(job):
    import places
    kit, name = job
    KIT['path'] = kit
    y = places.bed(name, rng('bed/' + name))
    y = y * lin(-20 - look.lufs(y, SR))
    peak = np.abs(y).max()
    assert peak < .9, (name, peak)
    # the lobby's bed travels in the package that everybody waits for
    return name, dsp.mp3(dsp.wrap(y, MARGIN), 56 if name == 'lobby' else 96, SR, None, 11500 if name == 'lobby' else 15000), look.figures(y.mean(1))


def stem(job):
    """One piece of the score."""
    import score
    kit, name = job
    KIT['path'] = kit
    f, loud, ch, kbps, top = score.STEMS[name]
    y = score.stem(name, rng('score/' + name))
    return name, y, dsp.mp3(dsp.wrap(y if ch == 2 else y.mean(1), MARGIN), kbps, SR, None, top)


def gesture(job):
    import stings
    KIT['path'] = job[0]
    f, sec, kbps, sr = stings.STINGS[job[1]]
    y = stings.render(job[1], rng('sting/' + job[1])) * lin(PEAK)
    return job[1], look.loudest(y, SR), (dsp.mp3(y, kbps, sr), round(len(y) / SR, 4), 0, sr)


def stings(kit, pool):
    import stings as s
    bank, sounds = Bank(), {}
    for name, loud, clip in pool.imap(gesture, [(kit, n) for n in s.STINGS]):
        sounds[name] = [[0, round(float(loud), 2), [bank.put(*clip)]]]
    return bank.bytes(sounds=sounds)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('kit')
    a.add_argument('--only', default='sfx,ir,amb,score')
    a.add_argument('--sub', default=os.path.join(GAME, 'minigame/sub'))
    a.add_argument('--keep', action='store_true', help='with --only sfx: keep the acoustics of the pack that is there')
    a.add_argument('--rooms', help='trace only these places, comma-separated; the pack keeps the acoustics of the others')
    a.add_argument('--levels', default=os.path.join(GAME, 'tools/art/levels'), help='where the blueprints are')
    a.add_argument('--rays', type=int, default=30000)
    a.add_argument('--jobs', type=int, default=3)
    a.add_argument('--report')
    o = a.parse_args()
    kit = os.path.join(os.path.abspath(o.kit), 'sound') if os.path.isdir(os.path.join(o.kit, 'sound')) else os.path.abspath(o.kit)
    KIT['path'] = kit
    want = o.only.split(',')
    if o.keep and 'ir' in want:
        a.error('--keep goes with --only sfx')
    t0 = time.time()
    done = {}

    def save(path, data, limit):
        p = os.path.join(o.sub, path)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'wb') as f:
            f.write(data)
        done[path] = len(data)
        print('%-22s %8.1f KB of %6.0f  %5.0fs' % (path, len(data) / 1e3, limit / 1e3, time.time() - t0), flush=True)
        assert len(data) <= limit, path + ' is over its budget'

    with mp.Pool(o.jobs) as pool:
        if 'ir' in want or 'sfx' in want:
            cache = open_rooms(os.path.join(o.sub, 'core/sfx.bin')) if o.keep or o.rooms else {}
            traced = o.rooms.split(',') if o.rooms else () if o.keep else COURTS + ('lobby',)
            for name, meta, y, tail in pool.imap(room, [(kit, n, o.rays, o.levels) for n in traced]):
                cache[name] = meta
                if tail:
                    save(name + '/ir.mp3', dsp.mp3(y, 128), BUDGET['ir.mp3'])
                    save(name + '/tail.bin', tail, BUDGET['tail.bin'])
            if 'sfx' in want:
                data, weight, clips = pack(kit, cache, pool)
                if o.report:
                    with open(o.report, 'w') as f:
                        json.dump(dict(weight=weight, seconds=sum(c[2] for c in clips), rooms=cache), f, indent=1)
                print('%d clips, %d sounds, %.0f s of sound' % (len(clips), len(weight), sum(c[2] for c in clips)))
                save('core/sfx.bin', data, BUDGET['core/sfx.bin'])
        if 'amb' in want:
            for name, data, g in pool.imap(bed, [(kit, n) for n in COURTS + ('lobby',) if not o.rooms or n in o.rooms.split(',')]):
                save(('core' if name == 'lobby' else name) + '/amb.mp3', data, BUDGET['amb.mp3'])
        if 'score' in want:
            import score
            stems, files = {}, []
            for name, y, data in pool.imap_unordered(stem, [(kit, n) for n in score.STEMS]):
                stems[name] = y
                files.append((name, data))
            KIT['path'] = kit
            # the kit's own two pieces, and the ready mix for players without WebAudio
            files.append(('veil', dsp.mp3(dsp.wrap(score.veil(), MARGIN), 96, SR, None, 14500)))
            files.append(('fold', dsp.mp3(score.fold(), 96, SR, None, 15000)))
            x = score.mix(stems).mean(1)
            m = N(.02)
            x[:m] *= np.linspace(0, 1, m)
            x[-m:] *= np.linspace(1, 0, m)
            files.append(('mix', dsp.mp3(x, 48, 32000, None, 13000)))
            for name, data in sorted(files):
                save('score/%s.mp3' % name, data, 380e3)
            save('score/stings.bin', stings(kit, pool), 260e3)
            assert sum(v for k, v in done.items() if k.startswith('score')) <= BUDGET['score']
    print('all done in %.0f s, %.2f MB' % (time.time() - t0, sum(done.values()) / 1e6))


if __name__ == '__main__':
    main()
