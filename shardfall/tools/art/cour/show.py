"""Quick pictures of raw meshes while building."""
import os
import numpy as np
from ff import gear, geo, mat, rend
from . import native

LOOK = os.path.join(native.TMP, 'look')
CLOTH = dict(char=(.045, .043, .048), red=(.30, .03, .022), ivory=(.55, .5, .4), gold=(.75, .5, .2), indigo=(.035, .04, .085), skin=(.45, .28, .2), violet=(.12, .04, .22),
             tan=(.33, .2, .09), grey=(.25, .25, .25), black=(.02, .02, .022))


def studio(name, parts, center=(0, .9, 0), size=1.5, views=((25, 8), (-60, 8), (180, 8)), w=400, h=520, spp=12, exposure=1.0, reset=True, smooth=180):
    """parts = [(V, F, colour name or rgb or (rgb, rough, metal))]"""
    os.environ.setdefault('FF_TMP', native.TMP)
    if reset:
        rend.reset()
    ms = {}
    for i, p in enumerate(parts):
        V, F, c = p[:3]
        c = CLOTH.get(c, c) if isinstance(c, str) else c
        r, m = 0.62, 0.0
        if len(c) == 3 and not np.isscalar(c[0]):
            c, r, m = c
        elif isinstance(p[2], str) and p[2] == 'gold':
            r, m = 0.35, 1.0
        k = (tuple(c), r, m)
        if k not in ms:
            ms[k] = mat.make('look%d' % len(ms), None, tint=c, rough=(0, r), metal=m, two=1)
        geo.mesh('p%d' % i, V, F, ms[k], smooth=p[3] if len(p) > 3 else smooth)
    os.makedirs(LOOK, exist_ok=True)
    return gear.studio(os.path.join(LOOK, name + '.jpg'), center, size, views=views, w=w, h=h, spp=spp, exposure=exposure)


def tri(F):
    """any faces -> triangles"""
    if isinstance(F, np.ndarray) and F.shape[1] == 3:
        return F
    if isinstance(F, np.ndarray) and F.shape[1] == 4:
        return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    return np.array([[f[0], f[i], f[i + 1]] for f in F for i in range(1, len(f) - 1)])


def fast(name, parts, center=(0, .9, 0), size=1.5, views=((25, 8), (-60, 8), (180, 8)), w=400, h=520, ao=12, flat=False, sun=(-.6, 1.0, -.9), exposure=1.0, back=(.32, .3, .28)):
    """Small ray cast picture (no Cycles): sun with shadow, sky with occlusion. parts as in studio(); a colour may be an array per vertex."""
    from PIL import Image
    from ff import img
    from .tailor import normals
    V, F, N, C, S = [], [], [], [], []
    n = 0
    for p in parts:
        v, f, c = np.asarray(p[0], float), tri(p[1]), p[2]
        c = CLOTH.get(c, c) if isinstance(c, str) else c
        sp = 0.04
        if isinstance(c, tuple) and len(c) == 3 and not np.isscalar(c[0]):
            sp = 0.25 if c[2] else 0.04
            c = c[0]
        if isinstance(p[2], str) and p[2] == 'gold':
            sp = 0.3
        c = np.broadcast_to(np.asarray(c, float), (len(v), 3))
        nr = normals(v, f)
        if flat or (len(p) > 3 and p[3] == 0):
            v, c = v[f].reshape(-1, 3), c[f].reshape(-1, 3)
            f = np.arange(len(v)).reshape(-1, 3)
            nr = normals(v, f)
        V.append(v)
        N.append(nr)
        C.append(c)
        S.append(np.full(len(v), sp))
        F.append(f + n)
        n += len(v)
    V, F, N, C, S = np.concatenate(V), np.concatenate(F), np.concatenate(N), np.concatenate(C), np.concatenate(S)
    m = native.Mesh(V, F)
    sun = np.asarray(sun, float) / np.linalg.norm(sun)
    out = Image.new('RGB', (w * len(views), h))
    cen = np.asarray(center, float)
    for i, (yaw, el) in enumerate(views):
        a, b = np.radians(yaw), np.radians(el)
        d = np.array([-np.sin(a) * np.cos(b), np.sin(b), -np.cos(a) * np.cos(b)])
        eye = cen + d * size * 2.6
        fw = -d
        r = np.cross(fw, [0, 1, 0])
        r /= np.linalg.norm(r)
        u = np.cross(r, fw)
        t = np.tan(np.radians(14))
        X, Y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, 1 - (np.arange(h) + .5) / h * 2)
        R = fw + X[..., None] * t * w / h * r + Y[..., None] * t * u
        R = (R / np.linalg.norm(R, axis=-1, keepdims=True)).reshape(-1, 3)
        T, k, q = m.ray(np.broadcast_to(eye, R.shape), R, 50)
        ok = k >= 0
        P = eye + R[ok] * T[ok][:, None]
        nn = m.lerp(k[ok], q[ok], N)
        nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
        g = m.N[k[ok]]
        fl = np.sign(-(g * R[ok]).sum(1))[:, None]
        g = g * fl
        nn = np.where(((nn * g).sum(1) < 0)[:, None], -nn, nn)
        col, sp = m.lerp(k[ok], q[ok], C), m.lerp(k[ok], q[ok], S)
        occ = m.ao(P, nn, ao, .25, .002) if ao else np.ones(len(P))
        _, sh, _ = m.ray(P + g * .002, np.broadcast_to(sun, P.shape), 5)
        nl = np.clip((nn * sun).sum(1), 0, 1) * (sh < 0)
        hv = sun - R[ok]
        hv /= np.linalg.norm(hv, axis=1, keepdims=True)
        spec = sp * 6 * np.clip((nn * hv).sum(1), 0, 1) ** 40 * (sh < 0)
        L = 1.5 * nl[:, None] * np.array([1, .96, .9]) + occ[:, None] * (.42 + .25 * nn[:, 1:2]) * np.array([.92, .98, 1.1]) + .12 * occ[:, None] * np.clip((nn * r).sum(1), 0, 1)[:, None]
        rgb = np.tile(np.asarray(back, float), (w * h, 1))
        rgb[ok] = col * L + spec[:, None]
        out.paste(Image.fromarray((img.display(rgb.reshape(h, w, 3), exposure) * 255).astype(np.uint8)), (w * i, 0))
    os.makedirs(LOOK, exist_ok=True)
    out.save(os.path.join(LOOK, name + '.jpg'), quality=90)
