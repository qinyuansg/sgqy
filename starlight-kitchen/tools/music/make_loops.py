#!/usr/bin/env python3
"""Cut the two background-music loops for Starlight Kitchen out of the full tracks.

    python3 tools/music/make_loops.py <folder with the downloaded tracks> assets/music

Each loop is a whole number of bars. The last moments of the loop are blended into the audio that comes just before
the loop's first bar, so the end leads straight back into the start. A little of the end is repeated before the loop
and a little of the start after it; the game plays between the two marks (start, start + len), which keeps the loop
seamless even where a browser's MP3 decoder leaves a few milliseconds of silence at the edges of a file.

Music: Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0.
"Carefree" and "Life of Riley" are downloaded from https://incompetech.com/music/royalty-free/mp3-royaltyfree/
Needs ffmpeg (with libmp3lame) and numpy. tools/music/find_loop.py suggests start and length for another track.
"""
import os, subprocess, sys
import numpy as np

SR = 44100
PAD = 0.15           # seconds repeated before and after the loop
BLEND = 0.20         # seconds of blending at the end of the loop
TRACKS = {
    #  name      source file            first bar (s)  length (s)  beat (s)   kbps
    'kitchen': ('Carefree.mp3',          5.275,        59.994,     0.62494,   96),     # 24 bars at 96 bpm
    'party':   ('Life_of_Riley.mp3',   129.374,        37.650,     0.58828,   96),     # 16 bars at 102 bpm
}

def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)

def main(src_dir, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    for name, (file, start, length, beat, kbps) in TRACKS.items():
        x = decode(os.path.join(src_dir, file))
        s, n, b, p = round(start * SR), round(length * SR), round(BLEND * SR), round(PAD * SR)
        assert s - b >= 0 and s + n <= len(x), f'{name}: the loop does not fit in the track'
        body = x[s:s + n].copy()
        f = np.linspace(0, 1, b)[:, None]
        body[n - b:] = body[n - b:] * (1 - f) + x[s - b:s] * f           # the end turns into "just before the first bar"
        out = np.concatenate([body[n - p:], body, body[:p]])
        rms = np.sqrt((out ** 2).mean())
        out *= min(10 ** (-21 / 20) / rms, 10 ** (-1.5 / 20) / np.abs(out).max())      # even loudness, never clipping
        edge = round(.004 * SR); ramp = np.linspace(0, 1, edge)[:, None]
        out[:edge] *= ramp; out[-edge:] *= ramp[::-1]
        dst = os.path.join(out_dir, name + '.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k',
                        '-map_metadata', '-1', '-metadata', f'title=Starlight Kitchen: {name} loop', '-metadata', 'artist=Kevin MacLeod (incompetech.com)',
                        '-metadata', 'copyright=Licensed under Creative Commons: By Attribution 4.0', dst], input=out.astype(np.float32).tobytes(), check=True)
        print(f"{name}: {{ file: '{name}.mp3', start: {PAD}, len: {n / SR:.4f}, beat: {beat} }}   ({os.path.getsize(dst) / 1024:.0f} KB)")

if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
