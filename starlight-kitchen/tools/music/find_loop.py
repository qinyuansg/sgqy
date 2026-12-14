"""Find a passage of a track that loops cleanly: bar-aligned start and length where the music at the end leads back
   into the music at the start. Prints the best candidates. Usage: python3 -I loopfind.py file.mp3 [min_s max_s]"""
import subprocess, sys
import numpy as np

def load(f, sr=11025):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32), sr

f = sys.argv[1]; lo_s = float(sys.argv[2]) if len(sys.argv) > 2 else 55; hi_s = float(sys.argv[3]) if len(sys.argv) > 3 else 80
x, sr = load(f)
n, hop = 1024, 128
frames = 1 + (len(x) - n) // hop
fr = sr / hop
w = np.hanning(n).astype(np.float32)
# band energies, computed in chunks to keep memory small
edges = np.unique(np.round(np.geomspace(2, n // 2, 41)).astype(int))
B = np.zeros((frames, len(edges) - 1), dtype=np.float32)
for a in range(0, frames, 4000):
    b = min(frames, a + 4000)
    idx = np.arange(n)[None, :] + hop * np.arange(a, b)[:, None]
    S = np.abs(np.fft.rfft(x[idx] * w, axis=1)).astype(np.float32)
    for k in range(len(edges) - 1): B[a:b, k] = S[:, edges[k]:edges[k + 1]].mean(axis=1)
L = np.log1p(40 * B)
flux = np.maximum(0, np.diff(L, axis=0)).sum(axis=1)
flux = np.maximum(0, flux - np.convolve(flux, np.ones(87) / 87, mode='same'))
flux = flux / (flux.std() + 1e-9)

def ac_at(lag):                      # normalised autocorrelation at a (fractional) lag in frames
    l0 = int(np.floor(lag)); t = lag - l0
    a = flux[:len(flux) - l0 - 1]; b = flux[l0:l0 + len(a)] * (1 - t) + flux[l0 + 1:l0 + 1 + len(a)] * t
    return float((a * b).mean())

# beat period: coarse from short lags, then refined on long multiples
lags = np.arange(int(fr * 60 / 210), int(fr * 60 / 60))
ac = np.array([ac_at(l) for l in lags])
pref = np.exp(-0.5 * (np.log2((60 * fr / lags) / 110) / 0.8) ** 2)
T = float(lags[np.argmax(ac * pref)])
for mult in (4, 16, 64):
    cand = np.linspace(T * mult * (1 - 0.6 / mult / 4), T * mult * (1 + 0.6 / mult / 4), 121) if mult > 4 else np.linspace(T * 4 - 3, T * 4 + 3, 121)
    if cand[-1] >= len(flux) - 10: break
    sc = [ac_at(c) for c in cand]; T = float(cand[int(np.argmax(sc))]) / mult
bpm = 60 * fr / T
# phase of the beat grid
ph = np.arange(0, T, 0.25)
phase = float(ph[int(np.argmax([flux[np.round(p + T * np.arange(int((len(flux) - p - 1) / T))).astype(int)].sum() for p in ph]))])
first = np.argmax(np.abs(x) > 0.02) / sr
print(f"{f.split('/')[-1]}: {len(x)/sr:.1f}s  beat {T/fr*1000:.1f} ms = {bpm:.2f} bpm  phase {phase/fr:.3f}s  first sound {first:.3f}s")

# loop search: start on a beat, length a whole number of 4-beat bars; compare the bar after the end with the bar at the start
Ln = L / (np.linalg.norm(L, axis=1, keepdims=True) + 1e-9)
bar = 4 * T; X = int(round(bar))
res = []
for bars in range(int(np.ceil(lo_s * fr / bar)), int(hi_s * fr / bar) + 1):
    if bars % 4: continue
    Lf = bars * bar
    j = 0
    while True:
        t0 = phase + j * T; j += 1
        if t0 + Lf + X + 2 >= frames: break
        a = int(round(t0)); b = int(round(t0 + Lf))
        sim = float((Ln[a:a + X] * Ln[b:b + X]).sum(axis=1).mean())
        # loudness match, and avoid starting in near-silence
        la = float(L[a:a + X].mean()); lb = float(L[b:b + X].mean())
        res.append((sim - 0.15 * abs(la - lb) / (la + lb + 1e-9), sim, t0 / fr, Lf / fr, bars, la, lb))
res.sort(reverse=True)
seen = []
for r in res:
    if any(abs(r[2] - s[2]) < 1.0 and r[4] == s[4] for s in seen): continue
    seen.append(r)
    if len(seen) >= 12: break
for r in seen: print(f"   score {r[0]:.4f} sim {r[1]:.4f}  start {r[2]:8.3f}s  len {r[3]:7.3f}s ({r[4]} bars)  level {r[5]:.2f}/{r[6]:.2f}")
