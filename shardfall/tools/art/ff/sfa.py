"""
SFA container: the packed asset format read by minigame/js/sfa.js.

File    = b'SFA1' + u32 rawLength + raw-deflate(payload)
Payload = u32 jsonLength + ASCII JSON (space padded to 4 bytes) + blob
The JSON describes meshes, materials, nodes, clips...; every numeric array lives in the blob as a
"stream" {o: byte offset, n: element count, t: type, d: components, f: filter}.
Filter 1 = per-component delta + zigzag + byte planes, which makes geometry deflate well.

Space: metres, +Y up, -Z forward, +X right (right-handed), counter-clockwise front faces.
Blender (Z up) converts with b2g(): (x, y, z) -> (x, z, -y).
"""
import json
import struct
import zlib

import numpy as np

TYPES = {'u8': np.uint8, 'i8': np.int8, 'u16': np.uint16, 'i16': np.int16, 'f32': np.float32}
MAX_VERTS = 65535


def b2g(v):
    """Blender coordinates -> game coordinates (last axis = xyz)."""
    v = np.asarray(v, np.float64)
    return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)


def oct_encode(n):
    """Unit vectors -> two signed bytes (octahedral)."""
    n = np.asarray(n, np.float64)
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    s = np.abs(n).sum(1, keepdims=True)
    p = n[:, :2] / s
    neg = n[:, 2] < 0
    sg = np.where(p >= 0, 1.0, -1.0)
    q = (1 - np.abs(p[:, ::-1])) * sg
    p[neg] = q[neg]
    return np.clip(np.round(p * 127), -127, 127).astype(np.int8)


class Writer:
    """Collects streams, then writes the document and the blob as one SFA file."""

    def __init__(self):
        self.parts = []
        self.size = 0

    def add(self, arr, typ, filt=1):
        a = np.ascontiguousarray(np.asarray(arr).astype(TYPES[typ]))
        d = 1 if a.ndim == 1 else a.shape[1]
        n = a.shape[0]
        a = a.reshape(n, d)
        if typ == 'f32':
            filt = 0
        if filt == 0 or n == 0:
            raw = a.tobytes()
            filt = 0
        elif typ in ('u16', 'i16'):
            v = a.astype(np.int64) & 0xFFFF
            dv = np.diff(v, axis=0, prepend=np.zeros((1, d), np.int64))
            dv = ((dv + 0x8000) & 0xFFFF) - 0x8000
            z = ((dv << 1) ^ (dv >> 15)) & 0xFFFF
            raw = b''.join((z[:, c] & 255).astype(np.uint8).tobytes() + (z[:, c] >> 8).astype(np.uint8).tobytes()
                           for c in range(d))
        else:
            v = a.astype(np.int64) & 255
            dv = np.diff(v, axis=0, prepend=np.zeros((1, d), np.int64))
            dv = ((dv + 128) & 255) - 128
            z = ((dv << 1) ^ (dv >> 7)) & 255
            raw = b''.join(z[:, c].astype(np.uint8).tobytes() for c in range(d))
        off = self.size
        pad = (-len(raw)) % 4
        self.parts.append(raw + b'\0' * pad)
        self.size += len(raw) + pad
        return {'o': off, 'n': int(n), 't': typ, 'd': int(d), 'f': filt}

    def save(self, path, doc):
        js = json.dumps(doc, separators=(',', ':'), ensure_ascii=True).encode('ascii')
        js += b' ' * ((-(len(js) + 4)) % 4)
        payload = struct.pack('<I', len(js)) + js + b''.join(self.parts)
        c = zlib.compressobj(9, zlib.DEFLATED, -15, 9)
        z = c.compress(payload) + c.flush()
        with open(path, 'wb') as f:
            f.write(b'SFA1' + struct.pack('<I', len(payload)) + z)
        return 8 + len(z)


def _morton(p):
    lo, hi = p.min(0), p.max(0)
    q = ((p - lo) / np.maximum(hi - lo, 1e-9) * 1023).astype(np.int64)
    r = np.zeros(len(p), np.int64)
    for b in range(10):
        for c in range(3):
            r |= ((q[:, c] >> b) & 1) << (3 * b + c)
    return r


def optimise(tri, attrs):
    """Weld identical vertices, order triangles spatially and vertices by first use."""
    n = len(attrs[0])
    keys = np.concatenate([np.ascontiguousarray(a).reshape(n, -1).view(np.uint8).reshape(n, -1) for a in attrs], 1)
    void = np.ascontiguousarray(keys).view(np.dtype((np.void, keys.shape[1]))).ravel()
    _, first, inv = np.unique(void, return_index=True, return_inverse=True)
    tri = inv.reshape(-1)[tri]
    attrs = [a[first] for a in attrs]
    bad = (tri[:, 0] == tri[:, 1]) | (tri[:, 1] == tri[:, 2]) | (tri[:, 0] == tri[:, 2])
    tri = tri[~bad]
    order = np.argsort(_morton(attrs[0][tri].mean(1)), kind='stable')
    tri = tri[order]
    return tri, attrs


def split(tri, attrs):
    """Yield (tri, attrs) pieces that fit 16-bit indices, vertices in first-use order."""
    start = 0
    while start < len(tri):
        flat = tri[start:].reshape(-1)
        _, fi = np.unique(flat, return_index=True)
        fi = np.sort(fi)
        end = len(tri) - start if len(fi) <= MAX_VERTS else int(fi[MAX_VERTS] // 3)
        flat = flat[:end * 3]
        u, fi, inv = np.unique(flat, return_index=True, return_inverse=True)
        rank = np.empty(len(u), np.int64)
        o = np.argsort(fi)
        rank[o] = np.arange(len(u))
        yield rank[inv].reshape(-1, 3), [a[u[o]] for a in attrs]
        start += end


def add_mesh(w, mat, tri, pos, nrm, tan=None, uv=None, luv=None, col=None, joints=None, weights=None,
             extra=None, name='', flags=0):
    """
    Quantise and store one mesh; returns a list of mesh descriptors (split at 65535 vertices).
      tri (T,3) int; pos (V,3) metres; nrm (V,3); tan (V,4) xyz + handedness sign (Blender's
      convention: bitangent = sign * cross(normal, tangent), pointing up in the image);
      uv (V,2) and luv (V,2, lightmap, 0..1) with V up as in Blender and OpenGL: they are stored
      flipped (V down) because the game uploads images unflipped, first row = v 0;
      col (V,4) 0..1; joints (V,4) int; weights (V,4) 0..1;
      extra (V,) 0..1 free per-vertex value (wind weight).
    """
    tri = np.asarray(tri, np.int64).reshape(-1, 3)
    pos = np.asarray(pos, np.float64)
    V = len(pos)
    lo, hi = pos.min(0), pos.max(0)
    ext = float(max((hi - lo).max(), 1e-6))
    qp = np.clip(np.round((pos - lo) / ext * 65535), 0, 65535).astype(np.uint16)
    qn = oct_encode(nrm)
    if tan is None:
        a = np.zeros((V, 3)); a[:, 0] = 1
        tan = np.concatenate([a, np.ones((V, 1))], 1)
    tan = np.asarray(tan, np.float64)
    qt = np.concatenate([oct_encode(tan[:, :3]), (tan[:, 3:4] < 0).astype(np.int8)], 1)
    uv = np.zeros((V, 2)) if uv is None else np.array(uv, np.float64)
    uv[:, 1] = 1 - uv[:, 1]
    if luv is not None:
        luv = np.array(luv, np.float64)
        luv[:, 1] = 1 - luv[:, 1]
    uo = np.floor((uv.min(0) + uv.max(0)) / 2)
    us = float(max(np.abs(uv - uo).max(), 1e-6))
    qu = np.clip(np.round((uv - uo) / us * 32767), -32767, 32767).astype(np.int16)
    ql = np.clip(np.round((np.zeros((V, 2)) if luv is None else np.asarray(luv)) * 65535), 0, 65535).astype(np.uint16)
    qc = np.clip(np.round((np.ones((V, 4)) if col is None else np.asarray(col)) * 255), 0, 255).astype(np.uint8)
    qe = np.clip(np.round((np.zeros(V) if extra is None else np.asarray(extra)) * 65535), 0, 65535).astype(np.uint16).reshape(-1, 1)
    attrs = [qp, qn, qt, qu, ql, qc, qe]
    skinned = joints is not None
    if skinned:
        jw = np.asarray(weights, np.float64)
        jj = np.asarray(joints, np.int64)
        o = np.argsort(-jw, 1)[:, :4]
        jw = np.take_along_axis(jw, o, 1); jj = np.take_along_axis(jj, o, 1)
        jw = jw / np.maximum(jw.sum(1, keepdims=True), 1e-9)
        q = np.floor(jw * 255 + 0.5).astype(np.int64)
        q[:, 0] += 255 - q.sum(1)
        jj = np.where(q > 0, jj, 0)
        attrs += [jj.astype(np.uint8), q.astype(np.uint8)]
    tri, attrs = optimise(tri, attrs)
    out = []
    for t, a in split(tri, attrs):
        d = {'mat': mat, 'nv': int(len(a[0])), 'ni': int(t.size), 'fl': int(flags),
             'q': [float(x) for x in lo] + [ext / 65535.0], 'us': us, 'uo': [float(uo[0]), float(uo[1])]}
        pp = lo + a[0] * (ext / 65535.0)
        d['bb'] = [round(float(x), 4) for x in list(pp.min(0)) + list(pp.max(0))]
        if name:
            d['name'] = name
        d['p'] = w.add(a[0], 'u16'); d['nr'] = w.add(a[1], 'i8'); d['tn'] = w.add(a[2], 'i8')
        d['uv'] = w.add(a[3], 'i16')
        if luv is not None:
            d['lu'] = w.add(a[4], 'u16')
        d['c'] = w.add(a[5], 'u8')
        if extra is not None:
            d['e'] = w.add(a[6], 'u16')
        if skinned:
            d['j'] = w.add(a[7], 'u8'); d['w'] = w.add(a[8], 'u8')
        d['i'] = w.add(t.reshape(-1).astype(np.uint16), 'u16')
        out.append(d)
    return out


def load(path):
    """Read a file back (checks and tools): returns (doc, blob)."""
    b = open(path, 'rb').read()
    assert b[:4] == b'SFA1', 'not an SFA file'
    raw = zlib.decompress(b[8:], -15)
    assert len(raw) == struct.unpack('<I', b[4:8])[0]
    n = struct.unpack('<I', raw[:4])[0]
    return json.loads(raw[4:4 + n].decode('ascii')), raw[4 + n:]


def stream(blob, s):
    """Decode one stream descriptor to an (n, d) array."""
    n, d, t = s['n'], s['d'], TYPES[s['t']]
    size = np.dtype(t).itemsize
    raw = np.frombuffer(blob, np.uint8, n * d * size, s['o'])
    if not s['f']:
        return np.frombuffer(raw.tobytes(), t).reshape(n, d)
    if size == 2:
        r = raw.reshape(d, 2, n).astype(np.int64)
        z = r[:, 0] | (r[:, 1] << 8)
        dv = (z >> 1) ^ -(z & 1)
        return (np.cumsum(dv, 1) & 0xFFFF).astype(np.uint16).view(t).reshape(d, n).T
    z = raw.reshape(d, n).astype(np.int64)
    dv = (z >> 1) ^ -(z & 1)
    return (np.cumsum(dv, 1) & 255).astype(np.uint8).view(t).reshape(d, n).T
