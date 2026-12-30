"""Baseline JPEG files, block by block: some blocks get a new picture, all others keep their coefficients bit for bit.
A file that is read and written without a change comes out with the same bytes (as Pillow writes it with optimize=True)."""
import numpy as np

ZZ = np.array([0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63])
_x = np.arange(8)
DCT = np.sqrt(2 / 8) * np.cos((2 * _x[None] + 1) * _x[:, None] * np.pi / 16) * np.where(_x[:, None] == 0, np.sqrt(0.5), 1)


def _codes(bits, vals):
    """(length, code) -> symbol of one table"""
    out, c, k = {}, 0, 0
    for l in range(1, 17):
        for _ in range(bits[l - 1]):
            out[(l, c)] = vals[k]
            c, k = c + 1, k + 1
        c <<= 1
    return out


class Jpeg:
    """Coefficients of a file without subsampling: q[component] = (rows, columns, 64) in zigzag order"""

    def __init__(self, path):
        d = open(path, 'rb').read()
        self.head, i, self.dqt, dht = [], 2, {}, {}
        while True:
            m, n = d[i + 1], (d[i + 2] << 8) + d[i + 3]
            s = d[i + 4:i + 2 + n]
            if m == 0xDB:
                while s:
                    self.dqt[s[0] & 15] = np.frombuffer(s[1:65], np.uint8).astype(int)
                    s = s[65:]
            if m == 0xC4:
                while s:
                    b = list(s[1:17])
                    dht[s[0]] = _codes(b, s[17:17 + sum(b)])
                    s = s[17 + sum(b):]
            else:
                self.head.append(d[i:i + 2 + n])
            if m == 0xC0:
                f = d[i + 4:i + 2 + n]
                self.h, self.w = (f[1] << 8) + f[2], (f[3] << 8) + f[4]
                self.comp = [(f[6 + 3 * k], f[8 + 3 * k]) for k in range(f[5])]
                if any(f[7 + 3 * k] != 0x11 for k in range(f[5])) or self.w % 8 or self.h % 8:
                    raise ValueError('only whole blocks without subsampling')
            i += 2 + n
            if m == 0xDA:
                self.sel = [s[2 + 2 * k] for k in range(s[0])]
                break
        self.bits(d[i:d.rindex(b'\xff\xd9')].replace(b'\xff\x00', b'\xff'), dht)

    def bits(self, d, dht):
        """Huffman decoding with a table look-up of 16 bits"""
        look = {}
        for k, t in dht.items():
            L, S = np.zeros(65536, np.uint8), np.zeros(65536, np.uint8)
            for (l, c), v in t.items():
                a = c << (16 - l)
                L[a:a + (1 << (16 - l))], S[a:a + (1 << (16 - l))] = l, v
            look[k] = (L.tolist(), S.tolist())
        rows, cols, n = self.h // 8, self.w // 8, len(self.comp)
        q = np.zeros((n, rows * cols, 64), np.int32)
        acc, have, p, last = 0, 0, 0, [0] * n
        d = d + b'\xff' * 8
        tabs = [(look[s >> 4], look[16 + (s & 15)]) for s in self.sel]
        for b in range(rows * cols):
            for c in range(n):
                (dl, ds), (al, as_) = tabs[c]
                k = 0
                row = q[c, b]
                while k < 64:
                    while have < 32:
                        acc = ((acc & 0xFFFFFFFF) << 8) | d[p]
                        p += 1
                        have += 8
                    w = (acc >> (have - 16)) & 65535
                    if k == 0:
                        have -= dl[w]
                        r, s = 0, ds[w]
                    else:
                        have -= al[w]
                        r, s = as_[w] >> 4, as_[w] & 15
                        if s == 0:
                            if r == 15:
                                k += 16
                                continue
                            break
                    k += r
                    v = 0
                    if s:
                        have -= s
                        v = (acc >> have) & ((1 << s) - 1)
                        if v < 1 << (s - 1):
                            v -= (1 << s) - 1
                    if k == 0:
                        last[c] += v
                        v = last[c]
                    row[k] = v
                    k += 1
        self.q = q.reshape(n, rows, cols, 64)

    def put(self, x, y, a):
        """New picture a (uint8, whole blocks) at x, y"""
        a = np.asarray(a, float)
        if len(self.comp) == 3:
            r, g, b = a[..., 0], a[..., 1], a[..., 2]
            a = np.stack([0.299 * r + 0.587 * g + 0.114 * b, 128 - 0.168735892 * r - 0.331264108 * g + 0.5 * b, 128 + 0.5 * r - 0.418687589 * g - 0.081312411 * b], -1)
        a = a.reshape(a.shape[0], a.shape[1], -1) - 128
        for c, (_, t) in enumerate(self.comp):
            for j in range(0, a.shape[0], 8):
                for i in range(0, a.shape[1], 8):
                    f = (DCT @ a[j:j + 8, i:i + 8, c] @ DCT.T).ravel()[ZZ]
                    self.q[c, (y + j) // 8, (x + i) // 8] = np.round(f / self.dqt[t])

    def save(self, path):
        n, rows, cols, _ = self.q.shape
        sym = {}                                             # table -> list of (symbol, extra bits, number of extra bits) in file order
        seq, count = [], {}
        last = [0] * n
        Q = self.q.reshape(n, -1, 64)
        for b in range(rows * cols):
            for c in range(n):
                z = Q[c, b]
                dc, ac = self.sel[c] >> 4, 16 + (self.sel[c] & 15)
                v = int(z[0]) - last[c]
                last[c] = int(z[0])
                s = abs(v).bit_length()
                seq.append((dc, s, v if v >= 0 else v + (1 << s) - 1, s))
                k0 = 0
                for k in np.nonzero(z[1:])[0].tolist():
                    k += 1
                    r = k - k0 - 1
                    while r > 15:
                        seq.append((ac, 0xF0, 0, 0))
                        r -= 16
                    v = int(z[k])
                    s = abs(v).bit_length()
                    seq.append((ac, r << 4 | s, v if v >= 0 else v + (1 << s) - 1, s))
                    k0 = k
                if k0 < 63:
                    seq.append((ac, 0, 0, 0))
        for t, s, _, _ in seq:
            count.setdefault(t, np.zeros(257, int))[s] += 1
        tabs, dht = {}, b''
        for t in sorted(count, key=lambda t: (t & 15, t)):
            bits, vals = _optimal(count[t])
            tabs[t] = {v: lc for lc, v in _codes(bits, vals).items()}
            s = bytes([t]) + bytes(bits) + bytes(vals)
            dht += b'\xff\xc4' + (len(s) + 2).to_bytes(2, 'big') + s
        acc, have, out = 0, 0, bytearray()
        for t, s, v, m in seq:
            l, c = tabs[t][s]
            acc = (acc << l | c) << m | v
            have += l + m
            while have >= 8:
                have -= 8
                e = acc >> have & 255
                out.append(e)
                if e == 255:
                    out.append(0)
            acc &= (1 << have) - 1
        if have:
            e = (acc << (8 - have) | (1 << (8 - have)) - 1) & 255
            out.append(e)
            if e == 255:
                out.append(0)
        with open(path, 'wb') as f:
            f.write(b'\xff\xd8' + b''.join(self.head[:-1]) + dht + self.head[-1] + bytes(out) + b'\xff\xd9')


def _optimal(f):
    """Best code lengths of at most 16 bits (Annex K of the standard) -> (numbers per length, symbols)"""
    f = f.copy()
    f[256] = 1                                               # no code may consist of ones only
    size, other = np.zeros(257, int), np.full(257, -1)
    while True:
        nz = np.nonzero(f)[0]
        if len(nz) < 2:
            break
        o = nz[np.lexsort((-nz, f[nz]))]
        a, b = o[0], o[1]
        f[a] += f[b]
        f[b] = 0
        size[a] += 1
        while other[a] >= 0:
            a = other[a]
            size[a] += 1
        other[a] = b
        size[b] += 1
        while other[b] >= 0:
            b = other[b]
            size[b] += 1
    n = np.bincount(size, minlength=64)[:64]
    n[0] = 0
    for i in range(63, 16, -1):
        while n[i] > 0:
            j = i - 2
            while n[j] == 0:
                j -= 1
            n[i] -= 2
            n[i - 1] += 1
            n[j + 1] += 2
            n[j] -= 1
    i = 16
    while n[i] == 0:
        i -= 1
    n[i] -= 1
    v = [s for l in range(1, 64) for s in range(256) if size[s] == l]
    return n[1:17].tolist(), v
