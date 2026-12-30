"""Prop workshop: detailed models with real materials in, light game models with baked pictures out.

A Kit is one weapon (or a set of small props) sharing one pair of pictures. Parts are added as pairs of builders:

    k = Kit('Swallowtail', 512)
    k.node('Mag', pivot=(0, .07, -.1))
    k.part('box', lambda hi: box_model(hi), node='Mag', metal=0, mask=1, mirror=1)

The builder is called twice: hi=True returns the detailed objects (any shader), hi=False the light ones. mirror=1 keeps only the left half of the
light model (x <= 0) and mirrors it, copies=[...] repeats it: mirrored and repeated pieces share their place in the picture, which is
what gives a 512 pixel picture enough detail at arm's length. Strips (cords) all read one small, very detailed length of cord.

All coordinates are GAME coordinates (x right, y up, -z forward), metres.
"""
import json, math, os, tempfile, time
import numpy as np
import bpy, bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from ff import bake, geo, img, mat, ph, rend, sfa

TMP = os.environ.get('FF_ARMS', os.path.join(tempfile.gettempdir(), 'arms2'))      # work in progress: drawings, recoloured scans, finished bakes
for d_ in ('tmp', 'decal', 'scan', 'cache'):
    os.makedirs(os.path.join(TMP, d_), exist_ok=True)


# ================================================================== shader expressions

VOPS = {'ADD', 'SUBTRACT', 'MULTIPLY', 'DIVIDE', 'MINIMUM', 'MAXIMUM', 'ABSOLUTE', 'FLOOR', 'FRACTION', 'SINE'}


class X:
    """A node output that can be calculated with"""
    __slots__ = ('t', 's', 'v')

    def __init__(self, t, s, v=False):
        self.t, self.s, self.v = t, s, v

    def op(self, op, b=None, c=None, rev=False, clamp=False):
        t = self.t
        if self.v or (isinstance(b, X) and b.v) or isinstance(b, (tuple, list, np.ndarray)):
            n = t.n('VectorMath', operation=op)
            a, b = (b, self) if rev else (self, b)
            t.put(n.inputs[0], a)
            if b is not None:
                t.put(n.inputs[1], b)
            return X(t, n.outputs[0], True)
        n = t.n('Math', operation='FRACT' if op == 'FRACTION' else op, use_clamp=clamp)
        a, b = (b, self) if rev else (self, b)
        for i, q in enumerate((a, b, c)):
            if q is not None:
                t.put(n.inputs[i], q)
        return X(t, n.outputs[0])

    def __add__(self, b): return self.op('ADD', b)
    def __radd__(self, b): return self.op('ADD', b)
    def __sub__(self, b): return self.op('SUBTRACT', b)
    def __rsub__(self, b): return self.op('SUBTRACT', b, rev=True)
    def __mul__(self, b): return self.op('MULTIPLY', b)
    def __rmul__(self, b): return self.op('MULTIPLY', b)
    def __truediv__(self, b): return self.op('DIVIDE', b)
    def __rtruediv__(self, b): return self.op('DIVIDE', b, rev=True)
    def __pow__(self, b): return self.op('POWER', b)
    def __neg__(self): return self * -1.0
    def abs(self): return self.op('ABSOLUTE')
    def fract(self): return self.op('FRACTION')
    def floor(self): return self.op('FLOOR')
    def sin(self): return self.op('SINE')
    def cos(self): return self.op('COSINE')
    def sqrt(self): return self.op('SQRT')
    def max(self, b): return self.op('MAXIMUM', b)
    def min(self, b): return self.op('MINIMUM', b)
    def lt(self, b): return self.op('LESS_THAN', b)
    def gt(self, b): return self.op('GREATER_THAN', b)
    def mod(self, b): return self.op('FLOORED_MODULO', b)
    def atan2(self, b): return self.op('ARCTAN2', b)
    def clamp(self): return self.op('ADD', 0.0, clamp=True)

    def smooth(self, a, b):
        """smoothstep from a to b (b may be smaller than a)"""
        if b < a:
            return 1.0 - self.smooth(b, a)
        n = self.t.n('MapRange', interpolation_type='SMOOTHSTEP')
        self.t.put(n.inputs[0], self)
        n.inputs[1].default_value, n.inputs[2].default_value, n.inputs[3].default_value, n.inputs[4].default_value = a, b, 0, 1
        return X(self.t, n.outputs[0])

    def lum(self):
        n = self.t.n('RGBToBW')
        self.t.put(n.inputs[0], self)
        return X(self.t, n.outputs[0])

    def xyz(self):
        n = self.t.n('SeparateXYZ')
        self.t.put(n.inputs[0], self)
        return [X(self.t, o) for o in n.outputs]


class T:
    """Material under construction"""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.nt = self.m.node_tree
        self.nt.nodes.clear()
        c = self.n('TexCoord')
        b = X(self, c.outputs['Object'], True).xyz()
        self.x, self.y, self.z = b[0], b[2], -b[1]
        self.p = self.vec(self.x, self.y, self.z)
        u = self.n('UVMap', uv_map='UV')
        self.u, self.w, _ = X(self, u.outputs[0], True).xyz()
        g = self.n('NewGeometry')
        nn = X(self, g.outputs['Normal'], True).xyz()
        self.nx, self.ny, self.nz = nn[0], nn[2], -nn[1]
        self.island = X(self, g.outputs['Random Per Island'])
        o = self.n('ObjectInfo')
        self.rnd = X(self, o.outputs['Random'])

    def n(self, typ, **k):
        x = self.nt.nodes.new('ShaderNode' + typ)
        for a, b in k.items():
            setattr(x, a, b)
        return x

    def put(self, s, v):
        if isinstance(v, X):
            self.nt.links.new(v.s, s)
        elif isinstance(v, (tuple, list, np.ndarray)):
            d = len(s.default_value)
            s.default_value = (tuple(float(q) for q in v) + (1.0,))[:d]
        elif hasattr(s.default_value, '__len__'):
            s.default_value = (float(v),) * len(s.default_value)
        else:
            s.default_value = float(v)

    def vec(self, a, b, c=0.0):
        n = self.n('CombineXYZ')
        for i, v in enumerate((a, b, c)):
            self.put(n.inputs[i], v)
        return X(self, n.outputs[0], True)

    def mix(self, a, b, f):
        col = any(isinstance(q, (tuple, list, np.ndarray)) or (isinstance(q, X) and q.v) for q in (a, b))
        if col:
            n = self.n('Mix', data_type='RGBA', clamp_factor=True)
            self.put(n.inputs[0], f)
            self.put(n.inputs[6], a)
            self.put(n.inputs[7], b)
            return X(self, n.outputs[2], True)
        n = self.n('Mix', data_type='FLOAT', clamp_factor=True)
        self.put(n.inputs[0], f)
        self.put(n.inputs[2], a)
        self.put(n.inputs[3], b)
        return X(self, n.outputs[0])

    def noise(self, p, scale=1.0, detail=4, rough=0.55, dist=0.0, seed=0.0):
        n = self.n('TexNoise', noise_dimensions='4D')
        self.put(n.inputs['Vector'], p)
        for a, b in (('W', seed), ('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', dist)):
            n.inputs[a].default_value = b
        return X(self, n.outputs[0])

    def noise3(self, p, scale=1.0, detail=3, seed=0.0):
        n = self.n('TexNoise', noise_dimensions='4D')
        self.put(n.inputs['Vector'], p)
        for a, b in (('W', seed), ('Scale', scale), ('Detail', detail)):
            n.inputs[a].default_value = b
        return X(self, n.outputs[1], True) - (0.5, 0.5, 0.5)

    def vor(self, p, scale=1.0, feature='F1', rand=1.0, out=0):
        n = self.n('TexVoronoi', feature=feature)
        self.put(n.inputs['Vector'], p)
        n.inputs['Scale'].default_value = scale
        n.inputs['Randomness'].default_value = rand
        return X(self, n.outputs[out], out == 1)

    def edge(self, r=0.0008, samples=3):
        """1 on convex and concave edges within r metres"""
        b = self.n('Bevel', samples=samples)
        b.inputs[0].default_value = r
        g = self.n('NewGeometry')
        d = self.n('VectorMath', operation='DOT_PRODUCT')
        self.nt.links.new(b.outputs[0], d.inputs[0])
        self.nt.links.new(g.outputs['Normal'], d.inputs[1])
        return 1.0 - X(self, d.outputs['Value'])

    def ao(self, d=0.006, samples=3, inside=False, local=False):
        a = self.n('AmbientOcclusion', samples=samples, inside=inside, only_local=local)
        a.inputs['Distance'].default_value = d
        return X(self, a.outputs['AO'])

    def convex(self, d=0.0025, samples=4):
        """1 on outward edges fading to 0 at distance d: rays into the body leave it soon near an edge. d must stay below the wall thickness."""
        return (1.0 - self.ao(d, samples, True, True)) * 2.1

    def image(self, path, u, v, data=True, ext='REPEAT', interp='Cubic'):
        n = self.n('TexImage', extension=ext, interpolation=interp)
        im = bpy.data.images.load(path, check_existing=True)
        im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        n.image = im
        self.put(n.inputs[0], self.vec(u, v))
        return X(self, n.outputs[0], True)

    def boxtex(self, path, m, grain='z', data=False, off=(0.0, 0.0), warp=None):
        """Picture projected along the three axes, its horizontal direction laid along the grain axis; m = metres per tile"""
        q = dict(x=self.x, y=self.y, z=self.z)
        n = dict(x=self.nx, y=self.ny, z=self.nz)
        o = [a for a in 'xyz' if a != grain]
        g = q[grain] / m + off[0]
        if warp is not None:
            g = g + warp
        a = self.image(path, g, q[o[1]] / m + off[1], data)
        b = self.image(path, g, q[o[0]] / m + off[1] + 0.37, data)
        c = self.image(path, q[o[0]] / m + off[0], q[o[1]] / m + off[1], data)
        wa, wb, wc = (n[o[0]].abs() ** 3.0), (n[o[1]].abs() ** 3.0), (n[grain].abs() ** 3.0)
        s = wa + wb + wc + 1e-4
        return a * (wa / s) + b * (wb / s) + c * (wc / s)

    def decal(self, d, u, v, at=(0.0, 0.0)):
        """Drawn picture placed with its lower left corner at `at` (metres in the u, v plane)"""
        return self.image(d.path, (u - at[0]) / d.w, (v - at[1]) / d.h, True, 'CLIP').lum()

    def side(self, d, z0, y0):
        """Decal on the flanks: drawn as seen from the left (muzzle on the left), lower left corner at z0, y0"""
        return self.decal(d, self.z, self.y, (z0, y0))

    def top(self, d, x0, z0):
        """Decal seen from above, muzzle up; z0 = z of its lower edge"""
        return self.decal(d, self.x, -self.z, (x0, -z0))

    def around(self, d, a0=0.0, s0=0.0, c=(0.0, 0.0), axis='z', rep=1):
        """Decal wound around an axis; its width is stretched to the full turn / rep. s0 = start along the axis (towards -z for axis z, up for y)"""
        if axis == 'z':
            a = (self.x - c[0]).atan2(self.y - c[1])
            s = -self.z
        elif axis == 'y':
            a = (self.x - c[0]).atan2(self.z - c[1])
            s = self.y
        else:
            a = (self.z - c[0]).atan2(self.y - c[1])
            s = self.x
        n = self.n('TexImage', extension='REPEAT', interpolation='Cubic')
        im = bpy.data.images.load(d.path, check_existing=True)
        im.colorspace_settings.name = 'Non-Color'
        n.image = im
        q = (s - s0) / d.h
        self.put(n.inputs[0], self.vec((a / (2 * math.pi) + a0) * rep, q))
        return X(self, n.outputs[0], True).lum() * q.gt(0.0) * q.lt(1.0)

    def done(self, col, rough, metal=0.0, height=None, em=None, trans=None):
        """Principled surface; height in metres"""
        bs, out = self.n('BsdfPrincipled'), self.n('OutputMaterial')
        self.put(bs.inputs['Base Color'], col)
        self.put(bs.inputs['Roughness'], rough.clamp() if isinstance(rough, X) else rough)
        self.put(bs.inputs['Metallic'], metal)
        if em is not None:
            self.put(bs.inputs['Emission Color'], em)
            bs.inputs['Emission Strength'].default_value = 1
        if height is not None:
            b = self.n('Bump')
            b.inputs['Strength'].default_value = 1.0
            b.inputs['Distance'].default_value = 1.0
            self.put(b.inputs['Height'], height)
            self.nt.links.new(b.outputs[0], bs.inputs['Normal'])
        self.nt.links.new(bs.outputs[0], out.inputs[0])
        self.m.use_backface_culling = False
        return self.m


class Decal:
    def __init__(self, path, w, h):
        self.path, self.w, self.h = path, w, h


def draw(name, w, h, fn, ppm=8, post=None):
    """Draw a decoration once per run: w, h in mm, fn(ink) paints, post(array) changes the picture"""
    from ff_motif import Ink
    k = Ink(w, h, ppm)
    fn(k)
    a = k.get()
    if post:
        a = post(a)
    p = os.path.join(TMP, 'decal', name + '.png')
    img.save_png(p, a)
    for im in [i for i in bpy.data.images if bpy.path.abspath(i.filepath) == p]:
        bpy.data.images.remove(im)
    return Decal(p, w / 1000.0, h / 1000.0)


def border(a, profile, z0, y0, h, ppm, lines=((4.5, 0.75), (6.4, 0.30)), keep=None):
    """Adds gilt lines that follow the outline of a sawn piece at a fixed distance inside it. a = drawing (row 0 on top), profile = [(z, y)] in metres,
    z0, y0 = lower left corner of the drawing, h = its height in mm, lines = [(distance, width)] in mm, keep(z, y) in metres -> where they are drawn.
    The drawing itself ends at the innermost line."""
    from PIL import Image
    H, W_ = a.shape
    s = 3
    x, y = np.meshgrid(z0 + (np.arange(0, W_ + s, s) + 0.5) / ppm / 1000, y0 + (h - (np.arange(0, H + s, s) + 0.5) / ppm) / 1000)
    d = -d_poly(profile)(x, y) * 1000
    n = d.shape
    d = np.asarray(Image.fromarray(d.astype(np.float32)).resize((n[1] * s, n[0] * s), Image.BICUBIC))[s // 2:, s // 2:][:H, :W_]
    d = np.pad(d, ((0, H - d.shape[0]), (0, W_ - d.shape[1])), mode='edge')
    m = np.zeros_like(a)
    for q, w in lines:
        m = np.maximum(m, np.clip((w / 2 - np.abs(d - q)) * ppm + 0.5, 0, 1))
    if keep:
        x, y = np.meshgrid(z0 + (np.arange(W_) + 0.5) / ppm / 1000, y0 + (h - (np.arange(H) + 0.5) / ppm) / 1000)
        m = m * keep(x, y)
    return np.maximum(a * np.clip((d - max(q + w for q, w in lines)) * ppm, 0, 1), m)


def draw_array(name, a, w, h):
    p = os.path.join(TMP, 'decal', name + '.png')
    img.save_png(p, a)
    return Decal(p, w / 1000.0, h / 1000.0)


# ================================================================== materials

GOLD, BRASS, BRONZE = (0.88, 0.555, 0.190), (0.69, 0.410, 0.130), (0.47, 0.272, 0.112)
RED, REDDK, BLACK = (0.335, 0.023, 0.015), (0.110, 0.008, 0.007), (0.016, 0.0125, 0.0125)
IVORY = (0.66, 0.585, 0.46)


def gold(name='gold', base=GOLD, dark=(0.072, 0.043, 0.021), tarnish=0.5, polish=0.27, dents=0.0, scale=1.0, relief=None, depth=0.0006, seed=0.0, wear=0.0016, cav=0.005, patina=None,
         patina_amt=0.0, scratch=1.0):
    """Aged gold, brass or bronze. relief = function(T) -> height 0..1 (1 = raised and rubbed bright, 0 = ground, dark). patina = colour of the
    green or black crust that sits in hollows and in patches."""
    t = T(name)
    p = t.p
    big, mid, fine = t.noise(p, 38 * scale, 5, 0.6, 0.6, seed), t.noise(p, 170 * scale, 5, 0.65, 0.3, seed + 3), t.noise(p, 1300, 3, 0.6, 0, seed + 5)
    e = t.convex(wear)
    a = t.ao(cav)
    h = relief(t) if relief else None
    lo = (1.0 - a) * 1.35 + (big - 0.5) * 1.5 + (mid - 0.5) * 0.9 + (tarnish - 0.5) * 0.9
    if h is not None:
        lo = lo + (0.62 - h) * 0.95
    lo = lo - e * 0.55
    dk = lo.smooth(0.02, 0.62)
    b = np.array(base)
    col = t.mix(tuple(b * 1.08), tuple(b * np.array([0.80, 0.72, 0.60])), mid.smooth(0.35, 0.68))
    col = t.mix(col, tuple(b * np.array([0.46, 0.40, 0.33])), dk.smooth(0.0, 0.62))
    col = t.mix(col, dark, dk.smooth(0.45, 1.0) * 0.92)
    rough = polish + dk * 0.33 + (fine - 0.5) * 0.12 + (mid - 0.5) * 0.14
    # fine scratches in two directions
    s1 = t.noise(t.vec(t.x * 900 + t.z * 500, t.y * 1200, t.z * 70 - t.x * 40), 1.0, 2, 0.5, 0, seed + 9)
    s2 = t.noise(t.vec(t.x * 60 + t.y * 45, t.y * 60 - t.z * 900, t.z * 700 + t.x * 700), 1.0, 2, 0.5, 0, seed + 11)
    sc = (s1.smooth(0.63, 0.72) + s2.smooth(0.64, 0.73)) * scratch
    rough = rough + sc * 0.10
    hh = (fine - 0.5) * 0.00004 + (mid - 0.5) * 0.00012 - sc * 0.000035
    if dents:
        hh = hh + t.vor(p + t.noise3(p, 120) * 0.004, 95 * scale, 'SMOOTH_F1') * dents
    if h is not None:
        hh = hh + h * depth
    metal = 1.0
    if patina is not None:
        g = (lo * 0.62 + (t.noise(p, 26 * scale, 6, 0.68, 0.8, seed + 21) - 0.5) * 2.3 + patina_amt - e * 0.5).smooth(0.16, 0.62)
        pc = t.mix(patina, tuple(np.array(patina) * np.array([0.35, 0.42, 0.42])), t.noise(p, 230 * scale, 5, 0.7, 0, seed + 23).smooth(0.36, 0.62))
        pc = t.mix(pc, tuple(np.array(patina) * 1.7 + 0.03), t.noise(p, 420 * scale, 4, 0.6, 0, seed + 25).smooth(0.60, 0.74) * 0.7)
        col = t.mix(col, pc, g)
        rough = t.mix(rough, 0.72, g)
        hh = hh + g * 0.00010 + g * (fine - 0.5) * 0.00012
        metal = 1.0 - g * 0.85
    return t.done(col, rough, metal, hh)


MAKIE = (0.66, 0.385, 0.115)


def gild(t, col, rough, h, m, seed=0.0, tone=MAKIE, raise_=0.00009, wear=0.55):
    """Lay gold lacquer (maki-e) over a surface where m = 1; it is rubbed thin in places"""
    w = t.noise(t.p, 60, 5, 0.65, 0.4, seed + 31)
    m = m * (w * 1.0 + t.noise(t.p, 420, 3, 0.6, 0, seed + 33) * 0.55).smooth(wear - 0.16, wear + 0.16)
    b = np.array(tone)
    g = t.mix(tuple(b * np.array([1.12, 1.18, 1.35])), tuple(b * np.array([0.52, 0.44, 0.34])), (t.noise(t.p, 300, 4, 0.6, 0, seed + 35) * 0.6 + t.noise(t.p, 70, 4, 0.6, 0, seed + 37) * 0.4).smooth(0.38, 0.64))
    return t.mix(col, g, m), t.mix(rough, 0.36, m), h + m * raise_, m


def lacquer(name='lacquer', base=RED, dark=REDDK, art=(), veins=None, trim=0.0024, trim_amt=1.0, polish=0.20, under=(0.02, 0.013, 0.010), seed=0.0, wear=0.5, grain=None, sheen=0.0):
    """Hand-rubbed lacquer: several coats of slightly different colour, brush marks, gilt edges rubbed through, gold drawings (art = list of functions(T) -> mask),
    gold-filled hairline cracks (veins = function(T) -> mask) and dust in the corners."""
    t = T(name)
    p = t.p
    big, mid, fine = t.noise(p, 24, 5, 0.6, 0.5, seed), t.noise(p, 110, 5, 0.62, 0.2, seed + 3), t.noise(p, 900, 3, 0.6, 0, seed + 5)
    b = np.array(base)
    col = t.mix(tuple(b * 1.12), tuple(b * 0.74), big.smooth(0.34, 0.66))
    col = t.mix(col, dark, (mid * 0.6 + big * 0.4).smooth(0.49, 0.71) * 0.66)
    br = t.noise(t.vec(t.z * 14, t.y * 420, t.x * 420) if grain != 'x' else t.vec(t.x * 14, t.y * 420, t.z * 420), 1.0, 4, 0.6, 0, seed + 7)
    col = col * (0.86 + br * 0.28)
    # old wipes and rubs: dark smears with ragged ends, thin pale scratches
    q = t.noise(p, 9, 2, 0.5, 0, seed + 41) * 0.05
    wp = t.noise(t.vec(t.x * 120 + t.z * 34, t.y * 120 - t.z * 26, t.z * 46 + t.y * 22) + q, 1.0, 6, 0.70, 0.5, seed + 43)
    col = t.mix(col, tuple(np.array(dark) * 0.42), wp.smooth(0.57, 0.72) * 0.50)
    s1 = t.noise(t.vec(t.x * 820 + t.z * 260, t.y * 900 - t.z * 330, t.z * 36 + t.y * 14), 1.0, 2, 0.5, 0, seed + 45).smooth(0.685, 0.735)
    s2 = t.noise(t.vec(t.x * 640 - t.z * 520, t.y * 700 + t.z * 610, t.z * 52 - t.y * 40), 1.0, 2, 0.5, 0, seed + 47).smooth(0.70, 0.75)
    scr = (s1 + s2) * t.noise(p, 40, 3, 0.6, 0, seed + 49).smooth(0.40, 0.62)
    col = t.mix(col, tuple(b * 1.5 + 0.045), scr * 0.42)
    rough = polish + (mid - 0.5) * 0.16 + (fine - 0.5) * 0.06 + br.smooth(0.55, 0.8) * 0.05 + wp.smooth(0.52, 0.72) * 0.12 + scr * 0.12
    h = (br - 0.5) * 0.00005 + (mid - 0.5) * 0.00010 - scr * 0.00003
    a = t.ao(0.005)
    e = t.convex(trim)
    # scuffs: matt, slightly lighter spots, and nicks down to the black ground coat
    sc = (t.noise(p, 75, 6, 0.72, 1.2, seed + 13) * 0.8 + e * 0.16).smooth(0.52, 0.64)
    col = t.mix(col, tuple(b * 1.25 + 0.012), sc * 0.22)
    rough = rough + sc * 0.20
    nick = (t.noise(p, 210, 5, 0.7, 0.6, seed + 15) + e * 0.20 + (wear - 0.5) * 0.2).smooth(0.70, 0.76)
    col = t.mix(col, under, nick * 0.85)
    rough = rough + nick * 0.2
    h = h - nick * 0.00008
    gm = None
    for f in art:
        m = f(t)
        gm = m if gm is None else gm.max(m)
    if gm is not None:
        col, rough, h, _ = gild(t, col, rough, h, gm, seed, wear=0.50)
    if veins:
        col, rough, h, _ = gild(t, col, rough, h, veins(t), seed + 2, raise_=-0.00003, wear=0.36)
    if trim_amt:
        m = (e + (t.noise(p, 130, 5, 0.7, 0.3, seed + 17) - 0.5) * 0.95 - 0.12 + (trim_amt - 1)).smooth(0.06, 0.26) * a.smooth(0.25, 0.6)
        col, rough, h, _ = gild(t, col, rough, h, m, seed + 4, raise_=0.00003, wear=0.40)
    d = (1.0 - a).smooth(0.25, 0.95)
    col = t.mix(col, (0.030, 0.019, 0.012), d * 0.75)
    rough = rough + d * 0.3
    return t.done(col, rough, 0.0, h)


def wood(name='ebony', scan='smoke_speckled_veneer', mean=(0.030, 0.0185, 0.0125), con=1.5, sat=1.0, m=0.42, grain='z', polish=0.34, art=(), trim=0.0, worn=(0.085, 0.046, 0.024), seed=0.0, off=(0.13, 0.41), pores=1.0,
         worn_amt=0.55, veins=None):
    """Polished hardwood from a scanned veneer, recoloured. art/trim as for lacquer()."""
    tx = ph.tex(scan, '1k')
    f = recolored(scan, tx, mean, con, sat)
    t = T(name)
    p = t.p
    wob = t.noise(p, 7, 2, 0.5, 0, seed) * 0.10
    col = t.boxtex(f, m, grain, False, (off[0] + seed * 0.17, off[1] + seed * 0.29), wob)
    big, mid, fine = t.noise(p, 30, 5, 0.6, 0.4, seed + 1), t.noise(p, 140, 4, 0.6, 0.2, seed + 3), t.noise(p, 1000, 3, 0.6, 0, seed + 5)
    col = col * (0.72 + big * 0.56)
    q = dict(x=t.vec(t.x * 60, t.y * 1500, t.z * 1500), y=t.vec(t.x * 1500, t.y * 60, t.z * 1500), z=t.vec(t.x * 1500, t.y * 1500, t.z * 60))[grain]
    po = t.noise(q, 1.0, 2, 0.5, 0, seed + 6).smooth(0.60, 0.72) * pores
    col = col * (1.0 - po * 0.45)
    a, e = t.ao(0.005), t.convex(0.0024)
    w = (e * 0.9 + (mid - 0.5) * 1.1 + (big - 0.5) * 0.7 - 0.55 + worn_amt).smooth(0.25, 0.75)
    col = t.mix(col, worn, w * 0.75)
    rough = polish + (mid - 0.5) * 0.20 + po * 0.22 + (fine - 0.5) * 0.06 - w * 0.05
    h = -po * 0.00006 + (mid - 0.5) * 0.00006
    gm = None
    for fn in art:
        m_ = fn(t)
        gm = m_ if gm is None else gm.max(m_)
    if gm is not None:
        col, rough, h, _ = gild(t, col, rough, h, gm, seed, wear=0.50)
    if veins:
        col, rough, h, _ = gild(t, col, rough, h, veins(t), seed + 2, raise_=-0.00004, wear=0.50)
    if trim:
        m_ = (e + (t.noise(p, 130, 5, 0.7, 0.3, seed + 17) - 0.5) * 0.95 - 0.12 + (trim - 1)).smooth(0.06, 0.26) * a.smooth(0.25, 0.6)
        col, rough, h, _ = gild(t, col, rough, h, m_, seed + 4, raise_=0.00003, wear=0.42)
    d = (1.0 - a).smooth(0.25, 0.95)
    col = t.mix(col, (0.012, 0.008, 0.006), d * 0.75)
    rough = rough + d * 0.25
    return t.done(col, rough, 0.0, h)


def recolored(scan, tx, mean, con=1.0, sat=1.0, size=1024):
    """Scan with a new mean colour, saved as an sRGB png in the work folder"""
    f = os.path.join(TMP, 'scan', '%s_%s.png' % (scan, '_'.join('%d' % round(c * 1000) for c in tuple(mean) + (con, sat))))
    if not os.path.exists(f):
        a = img.recolor(img.load(tx['diff'], size), mean, sat, con)
        img.save_png(f, img.to_srgb(a))
    return f


def cord(name='cord', col=(0.30, 0.018, 0.016), seed=0.0, fibre=1.0, dark=0.30, twist=0.0):
    """Silk cord: hi-model strands carry their own UV (u around, w along, metres); every strand differs a little"""
    t = T(name)
    b = np.array(col)
    c = t.mix(tuple(b * 1.18 + 0.006), tuple(b * 0.66), t.island)
    f = t.noise(t.vec(t.u * 5200 + t.w * (900 + twist), t.w * 330, t.island * 40), 1.0, 3, 0.6, 0, seed)
    c = c * (0.62 + f * 0.76)
    a = t.ao(0.0022, 8)
    c = t.mix(tuple(b * dark * 0.35), c, a.smooth(0.05, 0.85))
    big = t.noise(t.p, 45, 4, 0.6, 0, seed + 2)
    c = c * (0.78 + big * 0.44)
    return t.done(c, 0.62 + (f - 0.5) * 0.3, 0.0, (f - 0.5) * 0.00014 * fibre)


def bamboo(name='bamboo', mean=(0.40, 0.255, 0.115), nodes=(), axis='z', smoke=0.35, seed=0.0, polish=0.36, r=0.015, art=()):
    """Bamboo culm: vertical fibre streaks, waxy skin, pale rings and dark scars at the nodes (positions along the axis)"""
    tx = ph.tex('bamboo_veneer', '1k')
    f = recolored('bamboo_veneer', tx, mean, 1.6, 1.0)
    t = T(name)
    p = t.p
    s = dict(x=t.x, y=t.y, z=t.z)[axis]
    col = t.boxtex(f, 0.16, axis, False, (0.2 + seed * 0.1, 0.3 + seed * 0.21))
    q = dict(x=t.vec(t.x * 9, t.y * 700, t.z * 700), y=t.vec(t.x * 700, t.y * 9, t.z * 700), z=t.vec(t.x * 700, t.y * 700, t.z * 9))[axis]
    st = t.noise(q, 1.0, 4, 0.65, 0, seed)
    q2 = dict(x=t.vec(t.x * 5, t.y * 120, t.z * 120), y=t.vec(t.x * 120, t.y * 5, t.z * 120), z=t.vec(t.x * 120, t.y * 120, t.z * 5))[axis]
    st2 = t.noise(q2, 1.0, 4, 0.6, 0.6, seed + 4)
    col = col * (0.70 + st * 0.6)
    b = np.array(mean)
    big = t.noise(p, 20, 5, 0.65, 0.8, seed + 2)
    col = t.mix(col, tuple(b * np.array([0.42, 0.33, 0.25])), (st2 * 0.6 + big * 0.5 + smoke - 0.35).smooth(0.45, 0.85) * 0.85)
    spots = t.noise(p, 160, 5, 0.7, 0.5, seed + 6).smooth(0.64, 0.74)
    col = t.mix(col, (0.055, 0.030, 0.016), spots * 0.6)
    h = (st - 0.5) * 0.00010
    rough = polish + (st - 0.5) * 0.16 + (big - 0.5) * 0.2
    for zc in nodes:
        d = (s - zc) + (t.noise(p, 90, 3, 0.5, 0, seed + 8) - 0.5) * 0.0022
        ring = (d.abs()).smooth(0.0030, 0.0010)
        dust = (d - 0.004).abs().smooth(0.011, 0.002) * 0.55
        col = t.mix(col, tuple(b * 1.35 + 0.06), dust * (0.5 + st * 0.7))
        col = t.mix(col, (0.045, 0.024, 0.013), ring * (0.55 + st * 0.6))
        rough = rough + ring * 0.25 + dust * 0.15
    gm = None
    for fn in art:
        m_ = fn(t)
        gm = m_ if gm is None else gm.max(m_)
    if gm is not None:
        col, rough, h, _ = gild(t, col, rough, h, gm, seed)
    a = t.ao(0.006)
    d = (1.0 - a).smooth(0.2, 0.95)
    col = t.mix(col, (0.020, 0.012, 0.007), d * 0.85)
    return t.done(col, rough, 0.0, h)


def paper(name='paper', base=IVORY, art=(), ink=(), fleck=0.35, seed=0.0, rough=0.74, trim=0.0, stain=0.35, wash=None, crease=1.0):
    """Handmade paper: long fibres, cloudy thickness, gold flecks. art = gold drawings, ink = list of (function(T) -> mask, colour), trim = gilt edge,
    wash = (function(T) -> amount, colour) for a watery tint."""
    t = T(name)
    p = t.p
    b = np.array(base)
    w = t.noise3(p, 60, 3, seed) * 0.010
    f1 = t.noise((p + w) * (420.0, 60.0, 420.0), 1.0, 3, 0.55, 0, seed + 1)
    f2 = t.noise((p + w) * (70.0, 420.0, 130.0), 1.0, 3, 0.55, 0, seed + 2)
    f3 = t.noise((p + w) * (300.0, 300.0, 45.0), 1.0, 3, 0.55, 0, seed + 3)
    fib = f1.smooth(0.60, 0.72).max(f2.smooth(0.60, 0.72)).max(f3.smooth(0.60, 0.72))
    big, mid, fine = t.noise(p, 26, 5, 0.6, 0.5, seed + 4), t.noise(p, 150, 5, 0.65, 0.2, seed + 5), t.noise(p, 1500, 3, 0.6, 0, seed + 6)
    col = t.mix(tuple(b * 1.10), tuple(b * np.array([0.84, 0.78, 0.68])), (big * 0.55 + mid * 0.45).smooth(0.36, 0.64))
    col = t.mix(col, tuple(np.minimum(b * 1.30 + 0.03, 0.86)), fib * 0.38)
    col = t.mix(col, tuple(b * np.array([0.62, 0.50, 0.36])), (t.noise(p, 40, 6, 0.7, 1.0, seed + 7).smooth(0.56, 0.72)) * stain)
    h = fib * 0.00005 + (mid - 0.5) * 0.00012 * crease + (fine - 0.5) * 0.00005
    r = rough + (mid - 0.5) * 0.12
    if wash:
        a = (wash[0](t) + (mid - 0.5) * 0.30 + (big - 0.5) * 0.24).clamp()
        col = t.mix(col, wash[1], a)
    for fn, c in ink:
        m = fn(t) * (0.80 + (mid - 0.5) * 1.1).clamp()
        col = t.mix(col, c, m)
    gm = None
    for fn in art:
        m = fn(t)
        gm = m if gm is None else gm.max(m)
    if gm is not None:
        col, r, h, _ = gild(t, col, r, h, gm, seed)
    e = t.edge(0.0007) * 3.2 if trim else None
    if fleck:
        g = t.vor(p + w * 0.5, 260, 'F1').smooth(0.20, 0.12) * t.noise(p, 90, 2, 0.5, 0, seed + 9).smooth(0.60 - fleck * 0.1, 0.66)
        col, r, h, _ = gild(t, col, r, h, g * fleck * 1.6, seed, raise_=0.00002, wear=0.4)
    if trim:
        m = (e + (t.noise(p, 130, 5, 0.7, 0.3, seed + 17) - 0.5) * 0.9 - 0.12 + (trim - 1)).smooth(0.10, 0.36)
        col, r, h, _ = gild(t, col, r, h, m, seed + 4, raise_=0.00002, wear=0.40)
    a = t.ao(0.005)
    col = t.mix(col, tuple(b * np.array([0.30, 0.22, 0.15])), (1.0 - a).smooth(0.25, 1.0) * 0.7)
    return t.done(col, r, 0.0, h)


def plain(name, col, rough=0.5, metal=0.0, em=None):
    t = T(name)
    return t.done(col, rough, metal, None, em)


# ================================================================== modelling

def obj(name, V, F, m, uv=None, smooth=40, fix=True):
    """Mesh object from arrays (game coordinates). uv per corner in metres or None"""
    o = geo.mesh(name, np.asarray(V, float), F, m, uv=uv if uv is not None else np.zeros((sum(len(f) for f in F), 2)))
    if fix:
        geo.fix_outside(o)
    if smooth is not None:
        geo.shade(o, smooth)
    o['uvok'] = uv is not None
    return o


def loft(name, R, m, closed=True, caps=(True, True), smooth=40, fix=True, flip=False, cut=None, gores=1):
    """Skin over rings R (n, k, 3). uv: across = length around each ring (centred), along = distance travelled. Caps are separate islands.
    gores = so many strips side by side, each centred on its own: bulbous bodies would be sheared a lot in one piece."""
    R = np.asarray(R, float)
    n, k, _ = R.shape
    if flip:
        R = R[:, ::-1]
    kk = k + 1 if closed else k
    Q = np.concatenate([R, R[:, :1]], 1) if closed else R
    c = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(Q, axis=1), axis=2), 1)], 1)
    c = c - c[:, -1:] / 2
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=2).mean(1))])
    F, U = [], []
    for i in range(n - 1):
        for j in range(kk - 1):
            a, b = j, (j + 1) % k
            q = [i * k + a, i * k + b, (i + 1) * k + b, (i + 1) * k + a]
            u = [(c[i, j], s[i]), (c[i, j + 1], s[i]), (c[i + 1, j + 1], s[i + 1]), (c[i + 1, j], s[i + 1])]
            if gores > 1:
                g = j * gores // (kk - 1)
                g0, g1 = [-(-e * (kk - 1) // gores) for e in (g, g + 1)]
                u = [(x - (c[w, g0] + c[w, g1]) / 2 + g * 0.7, y) for (x, y), w in zip(u, (i, i, i + 1, i + 1))]
            for e, (j0, j1, sc) in enumerate(cut or ()):                         # segments j0..j1 become an island of their own, scaled by sc
                if j0 <= j < j1:
                    u = [(x * sc + 5 + e * 2, y * sc) for x, y in u]
            if np.linalg.norm(R[i, a] - R[i, b]) < 1e-7:
                q, u = [q[0], q[2], q[3]], [u[0], u[2], u[3]]
            elif np.linalg.norm(R[i + 1, a] - R[i + 1, b]) < 1e-7:
                q, u = q[:3], u[:3]
            F.append(q)
            U += u
    for e, on in ((0, caps[0]), (n - 1, caps[1])):
        if not on or k < 3:
            continue
        P = R[e]
        o_ = P.mean(0)
        nn = np.zeros(3)
        for j in range(k):
            nn += np.cross(P[j] - o_, P[(j + 1) % k] - o_)
        nn /= max(np.linalg.norm(nn), 1e-12)
        x = np.cross([0, 1.0, 0], nn) if abs(nn[1]) < 0.9 else np.cross([0, 0, 1.0], nn)
        x /= np.linalg.norm(x)
        y = np.cross(nn, x)
        idx = [e * k + j for j in range(k)]
        uv = [((P[j] - o_) @ x + 9 + e, (P[j] - o_) @ y) for j in range(k)]
        if e == 0:
            idx, uv = idx[::-1], uv[::-1]
        F.append(idx)
        U += uv
    o = obj(name, R.reshape(-1, 3), F, m, U, None, False)
    geo.edit(o, lambda bm: bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-7))
    if fix:
        geo.fix_outside(o)
    if smooth is not None:
        geo.shade(o, smooth)
    o['uvok'] = True
    return o


def ring(w, h, p=2.0, n=24, a0=0.0, a1=None, c=(0.0, 0.0)):
    """Superellipse cross-section (n, 2): half sizes w, h; p = 2 ellipse, 4+ rounded box. Angles run from the top (0) over the left side (-x)."""
    a = np.linspace(a0, a1, n) if a1 is not None else a0 + np.arange(n) / n * 2 * np.pi
    s, q = np.sin(a), np.cos(a)
    f = (np.abs(s) ** p + np.abs(q) ** p) ** (-1.0 / p)
    return np.stack([c[0] - s * f * w, c[1] + q * f * h], 1)


def rbox(w, h, r, seg=3, half=False):
    """Rounded rectangle cross-section from the top centre over the left side; half sizes w, h, corner radius r. half = left half only."""
    P = [(0.0, h)]
    for cx, cy, a in ((-w + r, h - r, 90), (-w + r, -h + r, 180)):
        for t in (np.linspace(0, 90, seg + 1) if seg else [45]):
            b = math.radians(a + t)
            k = 1.0 if seg else math.sqrt(2) * 1.0
            P.append((cx + math.cos(b) * r * k, cy + math.sin(b) * r * k))
    P.append((0.0, -h))
    if half:
        return np.array(P)
    q = [(-x, y) for x, y in P[1:-1]][::-1]
    return np.array(P + q)


def along(sec, path, up=(0, 1, 0), scale=None, twist=None):
    """Rings from a 2D section (k, 2) or one section per path point, carried along a path; section x = right, y = up when looking along the path"""
    p = np.asarray(path, float)
    n = len(p)
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    R = []
    u = np.asarray(up, float)
    for i in range(n):
        s = np.asarray(sec[i] if np.ndim(sec) == 3 or isinstance(sec, list) else sec, float)
        if scale is not None:
            s = s * scale[i]
        r = np.cross(t[i], u)
        r /= max(np.linalg.norm(r), 1e-9)
        w = np.cross(r, t[i])
        if twist is not None:
            c, q = math.cos(twist[i]), math.sin(twist[i])
            r, w = r * c + w * q, w * c - r * q
        R.append(p[i] + s[:, :1] * r + s[:, 1:] * w)
    return np.array(R)


def fillet(prof, r, seg=4):
    """Round the corners of an open 2D polyline (list of (a, b)); r in metres"""
    p = [np.asarray(q, float) for q in prof]
    out = [p[0]]
    for i in range(1, len(p) - 1):
        a, b, c = p[i - 1], p[i], p[i + 1]
        u, v = a - b, c - b
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        if lu < 1e-9 or lv < 1e-9:
            continue
        cs = float(np.clip(u @ v / lu / lv, -1, 1))
        if cs < -0.985:
            out.append(b)
            continue
        q = min(r, 0.45 * lu, 0.45 * lv)
        e, f = b + u / lu * q, b + v / lv * q
        for t in np.linspace(0, 1, seg + 1):
            out.append(e * (1 - t) ** 2 + b * 2 * t * (1 - t) + f * t * t)
    out.append(p[-1])
    return np.array(out)


AX = {'z': lambda c, s, h: (c, s, -h), 'y': lambda c, s, h: (c, h, s), 'x': lambda c, s, h: (h, c, -s)}


def turned(name, prof, m, seg=24, axis='z', at=(0, 0, 0), arc=None, r=None, smooth=40, caps=(False, False), wob=None, a0=0.0, gores=1):
    """Turned shape: prof = [(radius, position)...] along the axis (towards -z / up / right), r = corner rounding. Solids (both ends on the axis) face outwards;
    for open profiles the outside lies to the right of the direction of travel (radius to the right, position up).
    arc = (from, to) degrees around the axis for open pieces: 0 = top (axis z) and positive over the left side."""
    pr = fillet(prof, r) if r else np.asarray(prof, float)
    if pr[0][0] < 1e-7 and pr[-1][0] < 1e-7 and (pr[:-1, 0] * pr[1:, 1] - pr[1:, 0] * pr[:-1, 1]).sum() < 0:
        pr = pr[::-1]
    if arc:
        a = np.radians(np.linspace(arc[0], arc[1], seg + 1))
    else:
        a = np.radians(a0) + np.arange(seg) / seg * 2 * np.pi
    R = []
    for q, h in pr:
        rr = np.full(len(a), q) if wob is None else wob(a, q, h)
        c, s = -np.sin(a) * rr, np.cos(a) * rr
        if axis == 'z':
            P = np.stack([c, s, np.full(len(a), -h)], 1)
        elif axis == 'y':
            P = np.stack([c, np.full(len(a), h), s], 1)
        else:
            P = np.stack([np.full(len(a), h), s, c], 1)
        R.append(P + np.asarray(at, float))
    o = loft(name, R, m, closed=not arc, caps=caps, smooth=None, fix=False, gores=gores)
    o.data.flip_normals()                                                        # loft() winds inwards for a profile that travels up
    if smooth is not None:
        geo.shade(o, smooth)
    return o


def shape(name, loops, th, m, plane='x', at=(0, 0, 0), bev=0.0, seg=2, smooth=40, res=None):
    """Flat piece cut from sheet: loops = [outline, hole, hole...] of 2D points; th = thickness, bev = rounded edge.
    plane 'x': points are (z, y), the sheet stands along the flank; 'y': (x, -z), seen from above; 'z': (x, y), seen from behind."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude = max(th / 2 - bev, 1e-5)
    cu.bevel_depth = bev
    cu.bevel_resolution = seg
    cu.offset = -bev
    for lp in loops:
        s = cu.splines.new('POLY')
        s.points.add(len(lp) - 1)
        for i, q in enumerate(lp):
            s.points[i].co = (q[0], q[1], 0, 1)
        s.use_cyclic_u = True
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
    bpy.data.objects.remove(ob)
    co = np.array([v.co[:] for v in me.vertices])
    F = [list(p.vertices) for p in me.polygons]
    bpy.data.meshes.remove(me)
    a, b, h = co[:, 0], co[:, 1], co[:, 2]
    V = {'x': np.stack([h, b, a], 1), 'y': np.stack([a, h, -b], 1), 'z': np.stack([a, b, h], 1)}[plane] + np.asarray(at, float)
    o = obj(name, V, F, m, None, None, False)
    geo.edit(o, lambda bm: bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6))
    geo.fix_outside(o)
    geo.shade(o, smooth)
    o['uvok'] = False
    return o


def plate(name, A, B, m, uv, out, smooth=60, k=0.6):
    """Thin closed sheet from two grids of points A (face) and B (reverse), both (a, b, 3); uv = function(points) -> (n, 2) metres; out = where the face looks.
    The reverse gets k times the picture detail, the narrow edge repeats the border of the face."""
    A, B = np.asarray(A, float), np.asarray(B, float)
    a, b = A.shape[:2]
    n = a * b
    V = np.concatenate([A.reshape(-1, 3), B.reshape(-1, 3)])
    i, j = np.meshgrid(np.arange(a - 1), np.arange(b - 1), indexing='ij')
    q = np.stack([i * b + j, (i + 1) * b + j, (i + 1) * b + j + 1, i * b + j + 1], -1).reshape(-1, 4)
    nr = np.cross(V[q[:, 1]] - V[q[:, 0]], V[q[:, 3]] - V[q[:, 0]]).sum(0)
    if nr @ np.asarray(out, float) < 0:
        q = q[:, ::-1]
    e = {}
    for f in q:
        for x, y in zip(f, np.roll(f, -1)):
            e[(int(x), int(y))] = 1
    rim = [(x, y) for x, y in e if (y, x) not in e]
    W_ = np.asarray(uv(V[:n]), float)
    F = q.tolist() + (q[:, ::-1] + n).tolist() + [[y, x, x + n, y + n] for x, y in rim]
    U = np.concatenate([W_[q].reshape(-1, 2), W_[q[:, ::-1]].reshape(-1, 2) * k + [7.0, 0]] + [W_[[y, x, x, y]] for x, y in rim])
    o = obj(name, V, F, m, U.tolist(), smooth, False)
    o['uvok'] = True
    return o


def gear_outline(r, teeth, depth, frac=0.5, n=1, a0=0.0):
    """Cog outline: root radius r - depth, tooth flanks slightly tapered"""
    P = []
    for i in range(teeth):
        c = (i + a0) * 2 * math.pi / teeth
        w = math.pi / teeth
        for f, q in ((-frac * 1.18, r - depth), (-frac * 0.78, r), (frac * 0.78, r), (frac * 1.18, r - depth)):
            P.append((math.cos(c + w * f) * q, math.sin(c + w * f) * q))
    return P


def circle(r, n=24, c=(0, 0), a0=0.0):
    a = a0 + np.arange(n) / n * 2 * np.pi
    return [(c[0] + math.cos(x) * r, c[1] + math.sin(x) * r) for x in a]


def spoke_holes(r0, r1, n, w, seg=8, a0=0.0):
    """Openings between n straight spokes of width w"""
    out = []
    for i in range(n):
        c = a0 + (i + 0.5) * 2 * math.pi / n
        h = math.pi / n
        o1, o0 = h - math.asin(min(0.95, w / 2 / r1)), h - math.asin(min(0.95, w / 2 / r0))
        a = np.linspace(c - o1, c + o1, seg)
        b = np.linspace(c + o0, c - o0, max(3, seg // 2))
        out.append([(math.cos(x) * r1, math.sin(x) * r1) for x in a] + [(math.cos(x) * r0, math.sin(x) * r0) for x in b])
    return out


def tube(name, pts, r, m, seg=10, caps=True, smooth=60):
    """Round bar along a path; r = radius or one per point"""
    p = np.asarray(pts, float)
    r = np.broadcast_to(np.asarray(r, float), (len(p),))
    a = np.arange(seg) / seg * 2 * np.pi
    R = frames(p)
    return loft(name, [p[i] + r[i] * (np.cos(a)[:, None] * R[i][0] + np.sin(a)[:, None] * R[i][1]) for i in range(len(p))], m, True, (caps, caps), smooth)


def frames(p, ref=None):
    """Two unit vectors across the path at every point, without twist"""
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    ref = np.array(ref if ref is not None else ([0, 1.0, 0] if abs(t[0][1]) < 0.9 else [1.0, 0, 0]), float)
    s = np.cross(t[0], ref)
    s /= np.linalg.norm(s)
    out = []
    for i in range(len(p)):
        s = s - t[i] * (s @ t[i])
        s /= max(np.linalg.norm(s), 1e-9)
        out.append((s.copy(), np.cross(t[i], s)))
    return out


def rope(name, pts, r, m, kind='twist', pitch=None, seg=7, step=None, strands=3):
    """Detailed cord along a path: kind 'twist' (laid strands) or 'braid' (eight strands crossing over and under)"""
    p = resample(pts, step or r * 0.55)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    fr = frames(p)
    S, B = np.array([f[0] for f in fr]), np.array([f[1] for f in fr])
    objs = []
    if kind == 'twist':
        pitch = pitch or r * 7.5
        for k in range(strands):
            a = s / pitch * 2 * np.pi + k * 2 * np.pi / strands
            q = p + (np.cos(a)[:, None] * S + np.sin(a)[:, None] * B) * r * 0.50
            objs.append(tube(name, q, r * 0.54, m, seg))
    else:
        pitch = pitch or r * 9.0
        for d in (-1, 1):
            for k in range(4):
                a = d * s / pitch * 2 * np.pi + k * np.pi / 2 + (np.pi / 4 if d < 0 else 0)
                w = np.cos(4 * s / pitch * 2 * np.pi + (0 if d > 0 else np.pi) + k * np.pi)
                q = p + (np.cos(a)[:, None] * S + np.sin(a)[:, None] * B) * (r * (0.66 + 0.13 * w))[:, None]
                objs.append(tube(name, q, r * 0.36, m, seg))
    return geo.join(objs, name)


def resample(pts, step=None, n=None):
    """Even spacing along a smooth curve through the points"""
    from ff_motif import curve
    p = np.asarray(pts, float)
    if len(p) > 2:
        q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
        u = np.linspace(0, len(p) - 1 - 1e-9, 40 * (len(p) - 1) + 1)
        i = u.astype(int)
        f = (u - i)[:, None]
        a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
        p = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    n = n or max(2, int(round(s[-1] / step)) + 1)
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, p[:, i]) for i in range(3)], 1)


def length(p):
    p = np.asarray(p, float)
    return float(np.linalg.norm(np.diff(p, axis=0), axis=1).sum())


def dome(name, at, r, h, m, axis='x', side=-1, seg=12, rings=4, base=0.0):
    """Rivet or button head on a surface: at = foot centre, axis with side = direction it points to"""
    prof = [(r, -base)] + [(r * math.cos(t), h * math.sin(t)) for t in np.linspace(0, math.pi / 2, rings + 1)]
    prof[-1] = (0.0, h)
    ax = {'x': 'x', 'y': 'y', 'z': 'z'}[axis]
    o = turned(name, prof, m, seg, ax, (0, 0, 0), smooth=60)
    if (axis == 'z' and side > 0) or (axis != 'z' and side < 0):
        i = 'xyz'.index(axis)
        geo.edit(o, lambda bm: [setattr(v, 'co', Vector([(-c if j == {0: 0, 1: 2, 2: 1}[i] else c) for j, c in enumerate(v.co)])) for v in bm.verts])
        o.data.flip_normals()
        geo.shade(o, 60)
    move(o, at)
    o['uvok'] = True
    return o


def move(o, d):
    o.data.transform(Matrix.Translation(rend.G(d)))
    return o


def turn(o, axis, deg, at=(0, 0, 0)):
    """Rotate mesh data about a game axis through a point"""
    q = {'x': (1, 0, 0), 'y': (0, 0, 1), 'z': (0, -1, 0)}[axis] if isinstance(axis, str) else tuple(rend.G(axis))
    c = rend.G(at)
    o.data.transform(Matrix.Translation(c) @ Matrix.Rotation(math.radians(deg), 4, Vector(q)) @ Matrix.Translation(-c))
    o.data.update()
    return o


def sdf(name, f, lo, hi, step, m, smooth=60):
    """Surface of f(x, y, z) < 0 (arrays in game coordinates) as an even mesh: naive surface nets"""
    lo, hi = np.asarray(lo, float) - step, np.asarray(hi, float) + step
    n = np.ceil((hi - lo) / step).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * step for i in range(3)]
    G = np.empty(tuple(n), np.float32)
    for a in range(0, n[0], 24):                                                 # slabs keep memory low
        x, y, z = np.meshgrid(ax[0][a:a + 24], ax[1], ax[2], indexing='ij')
        G[a:a + 24] = f(x, y, z)
    s = G < 0
    c = np.zeros(tuple(n - 1), np.uint8)
    for i in range(8):
        a, b, d = i & 1, i >> 1 & 1, i >> 2 & 1
        c += s[a:n[0] - 1 + a, b:n[1] - 1 + b, d:n[2] - 1 + d]
    act = (c > 0) & (c < 8)
    idx = np.full(act.shape, -1, np.int64)
    I = np.argwhere(act)
    idx[act] = np.arange(len(I))
    P, W = np.zeros((len(I), 3)), np.zeros(len(I))
    for axis in range(3):
        o1, o2 = [q for q in range(3) if q != axis]
        for u in (0, 1):
            for v in (0, 1):
                a = I.copy()
                a[:, o1] += u
                a[:, o2] += v
                b = a.copy()
                b[:, axis] += 1
                ga, gb = G[tuple(a.T)], G[tuple(b.T)]
                k = (ga < 0) != (gb < 0)
                t = np.where(k, ga / np.where(k, ga - gb, 1), 0)
                q = a.astype(float)
                q[:, axis] += t
                P[k] += q[k]
                W[k] += 1
    P = P / W[:, None] * step + lo
    F = []
    for axis in range(3):
        o1, o2 = (axis + 1) % 3, (axis + 2) % 3
        sl0, sl1 = [slice(None)] * 3, [slice(None)] * 3
        sl0[axis], sl1[axis] = slice(0, -1), slice(1, None)
        for q in (o1, o2):
            sl0[q] = sl1[q] = slice(1, -1)
        a, b = s[tuple(sl0)], s[tuple(sl1)]
        for flip, k in ((False, a & ~b), (True, ~a & b)):
            e = np.argwhere(k)
            if not len(e):
                continue
            e[:, o1] += 1
            e[:, o2] += 1
            q = []
            for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)):
                w = e.copy()
                w[:, o1] -= 1 - u
                w[:, o2] -= 1 - v
                q.append(idx[tuple(w.T)])
            q = np.stack(q, 1)
            F.append(q[:, ::-1] if flip else q)
    F = np.concatenate(F)
    F = F[(F >= 0).all(1)]
    o = obj(name, P, F.tolist(), m, None, None, False)
    # numpy axes x, y, z of the grid are game axes: the winding above is right-handed there
    geo.shade(o, smooth)
    o['uvok'] = False
    return o


def d_poly(pts):
    """Signed distance function of a closed 2D polygon: returns f(a, b) for arrays"""
    P = np.asarray(pts, float)
    Q = np.roll(P, -1, 0)

    def f(a, b):
        sh = np.shape(a)
        a, b = np.ravel(a), np.ravel(b)
        d = np.full(a.shape, 1e9)
        w = np.zeros(a.shape, bool)
        for (px, py), (qx, qy) in zip(P, Q):
            ex, ey = qx - px, qy - py
            wx, wy = a - px, b - py
            t = np.clip((wx * ex + wy * ey) / max(ex * ex + ey * ey, 1e-18), 0, 1)
            d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
            c = (py <= b) != (qy <= b)
            if ey != 0:
                w ^= c & (a < px + (b - py) * ex / ey)
        return (np.sqrt(d) * np.where(w, -1, 1)).reshape(sh)
    return f


def grid2(f, lo, hi, step):
    """Pre-computed f(a, b) on a grid with bilinear lookup: makes extruded outlines cheap in 3D"""
    from scipy.ndimage import map_coordinates
    a, b = np.arange(lo[0], hi[0] + step, step), np.arange(lo[1], hi[1] + step, step)
    A, B = np.meshgrid(a, b, indexing='ij')
    G = f(A, B)
    return lambda x, y: map_coordinates(G, [(np.ravel(x) - lo[0]) / step, (np.ravel(y) - lo[1]) / step], order=1, mode='nearest').reshape(np.shape(x))


def rmax(a, b, r):
    """Intersection with a rounded edge of radius r"""
    u, v = np.maximum(a + r, 0), np.maximum(b + r, 0)
    return np.minimum(np.maximum(a, b), -r) + np.sqrt(u * u + v * v)


def smin(a, b, k):
    """Union with a soft fillet of about k"""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def spline(pts, n=10, closed=True):
    """Smooth closed outline through 2D points; points given as (a, b, 0) stay sharp corners"""
    P = [tuple(q) for q in pts]
    m = len(P)
    out = []
    for i in range(m if closed else m - 1):
        p1, p2 = P[i], P[(i + 1) % m]
        p0 = P[i - 1] if closed or i else P[i]
        p3 = P[(i + 2) % m] if closed or i + 2 < m else p2
        a, b = np.array(p1[:2], float), np.array(p2[:2], float)
        t1 = (b - np.array(p0[:2], float)) / 2 if len(p1) < 3 else (b - a)
        t2 = (np.array(p3[:2], float) - a) / 2 if len(p2) < 3 else (b - a)
        L = np.linalg.norm(b - a)
        for t, q in ((t1, 0), (t2, 1)):
            l = np.linalg.norm(t)
            if l > 1e-9:
                t *= min(1.0, 1.2 * L / l)
        for t in np.arange(n) / n:
            h = (2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2)
            out.append(tuple(h[0] * a + h[1] * t1 + h[2] * b + h[3] * t2))
    if not closed:
        out.append(P[-1][:2])
    return out


def skin(f, C, X_, Y_, k, top=0.07, a0=0.0, a1=None, shrink=0.0):
    """Rings on the surface of a solid f(x, y, z) < 0: from every centre C[i] rays go out at k angles in the plane of X_[i] and Y_[i] (one vector for all is fine).
    a1 = last angle for open rings (half bodies: a0 = -90, a1 = 90 around the left side), degrees."""
    C = np.asarray(C, float)
    n = len(C)
    X_, Y_ = np.broadcast_to(np.asarray(X_, float), (n, 3)), np.broadcast_to(np.asarray(Y_, float), (n, 3))
    a = np.radians(np.linspace(a0, a1, k)) if a1 is not None else np.radians(a0) + np.arange(k) / k * 2 * np.pi
    D = np.cos(a)[None, :, None] * X_[:, None] + np.sin(a)[None, :, None] * Y_[:, None]
    P = np.repeat(C[:, None], k, 1)
    top = np.broadcast_to(np.asarray(top, float), (n,))
    lo, hi = np.zeros((n, k)), np.repeat(top[:, None], k, 1).astype(float)
    for _ in range(24):
        m = (lo + hi) / 2
        q = P + D * m[..., None]
        i = f(q[..., 0].ravel(), q[..., 1].ravel(), q[..., 2].ravel()).reshape(n, k) < 0
        lo, hi = np.where(i, m, lo), np.where(i, hi, m)
    return P + D * (lo - shrink)[..., None]


def face_out(o, C):
    """Make an open skin face away from the line of points C"""
    C = np.asarray(C, float)
    s = 0.0
    for p in o.data.polygons:
        c = np.array([p.center[0], p.center[2], -p.center[1]])
        n = np.array([p.normal[0], p.normal[2], -p.normal[1]])
        s += float(n @ (c - C[np.linalg.norm(C - c, axis=1).argmin()])) * p.area
    if s < 0:
        o.data.flip_normals()
        geo.shade(o, 60)
    return o


def half(o, keep=-1):
    """Keep only the left half of a light model; the cut lies exactly in the plane x = 0"""
    def f(bm):
        g = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=g, dist=2e-5, plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_outer=keep < 0, clear_inner=keep > 0)
        for v in bm.verts:
            if abs(v.co.x) < 3e-5:
                v.co.x = 0
    geo.edit(o, f)
    return o


def lower(o, tris, sym=True, smooth=50, planar=0):
    """Light version of a detailed mesh"""
    c = geo.copy(o)
    n = geo.tris(c)
    md = c.modifiers.new('d', 'DECIMATE')
    md.ratio = min(1.0, tris / n)
    md.use_symmetry = sym
    md.symmetry_axis = 'X'
    geo.apply_mods(c)
    geo.shade(c, smooth)
    c['uvok'] = False
    return c


def subdiv(o, n=2):
    md = o.modifiers.new('s', 'SUBSURF')
    md.levels = md.render_levels = n
    geo.apply_mods(o)
    return o


def rounded(o, w, seg=3, angle=30):
    """Bevel every sharp edge of a detailed model"""
    md = o.modifiers.new('b', 'BEVEL')
    md.width, md.segments, md.limit_method, md.angle_limit = w, seg, 'ANGLE', math.radians(angle)
    md.use_clamp_overlap = True
    md.profile = 0.6
    geo.apply_mods(o)
    geo.shade(o, 40)
    return o


def thick(o, w):
    """Give a detailed sheet a thickness, inwards from its face"""
    md = o.modifiers.new('t', 'SOLIDIFY')
    md.thickness, md.offset, md.use_even_offset = w, -1, False
    geo.apply_mods(o)
    return o


def tassel(name, at, L, r, m, seed=0, n=260, d=(0, -1, 0), flare=1.45, seg=12, thread=1.0):
    """Detailed silk tassel: threads fall from a neck of radius r; at = lower rim of the cap"""
    rng = np.random.default_rng(seed)
    at, d = np.asarray(at, float), np.asarray(d, float)
    a = np.cross(d, [0, 0, 1.0] if abs(d[2]) < 0.9 else [1.0, 0, 0])
    a /= np.linalg.norm(a)
    b = np.cross(d, a)
    V, F, U, k = [], [], [], 0
    bun = np.arange(13) / 13 * 2 * math.pi + rng.normal(0, 0.06, 13)               # threads gather in strands, so that they still read at a distance
    for i in range(n):
        q = math.sqrt(rng.random())
        w = bun[i % 13] + rng.normal(0, 0.085) if i % 9 else rng.uniform(0, 2 * math.pi)
        l = L * rng.uniform(0.90, 1.03) * (1 - 0.05 * q)
        s = np.linspace(0, 1, seg)
        q = max(q, 0.55) if i % 3 else q
        g = q * r * (0.62 + (flare - 0.62) * np.clip(s * 2.6, 0, 1) ** 0.8 * (0.86 + 0.24 * s))
        wob = rng.normal(0, r * 0.10, (4, 2))
        tt = s * 3
        ii = np.minimum(tt.astype(int), 2)
        ff = (tt - ii)[:, None]
        o = (wob[ii] * (1 - ff) + wob[ii + 1] * ff) * s[:, None]
        w2 = w + rng.normal(0, 0.05 if i % 9 else 0.12) * s
        p = at + d * (l * s)[:, None] + a * (np.cos(w2) * g + o[:, 0])[:, None] + b * (np.sin(w2) * g + o[:, 1])[:, None]
        tr = r * 0.055 * thread * rng.uniform(0.8, 1.25)
        ang = np.arange(4) / 4 * 2 * math.pi + rng.uniform(0, 1.5)
        off = np.cos(ang)[:, None] * a + np.sin(ang)[:, None] * b
        V.append((p[:, None] + off[None] * tr).reshape(-1, 3))
        for j in range(seg - 1):
            for e in range(4):
                f = (e + 1) % 4
                F.append([k + j * 4 + e, k + j * 4 + f, k + (j + 1) * 4 + f, k + (j + 1) * 4 + e])
                y0, y1 = s[j] * l, s[j + 1] * l
                U += [(e * tr, y0), ((e + 1) * tr, y0), ((e + 1) * tr, y1), (e * tr, y1)]
        F.append([k + (seg - 1) * 4 + e for e in range(4)])
        U += [(0, 0)] * 4
        k += seg * 4
    return obj(name, np.concatenate(V), F, m, U, 60, True)


# ================================================================== the kit

def covered(uv, S):
    """Pixels of a square picture that the triangles lie on"""
    from PIL import Image, ImageDraw
    m = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(m)
    for t in np.asarray(uv).reshape(-1, 3, 2) * [S, -S] + [0, S]:
        d.polygon([tuple(v) for v in t], fill=255)
    return np.asarray(m) > 0


class Kit:
    def __init__(self, name, size=512, pad=3, pic=None):
        self.name, self.size, self.pad = name, size, pad
        self.pic = pic or name.lower()
        self.nodes = [dict(name=name, parent=None, pivot=(0, 0, 0))]
        self.parts, self.clips, self.sock, self.strips = [], {}, [], {}
        self.cur, self.alias = None, None                                          # several models may share one picture, see model()
        self.scale = {}                                                            # final size of single models: {model: factor}, applied when the kit is saved
        self.eye = (-0.17, 0.185, 0.34)                                            # camera of the first-person view

    def model(self, name):
        """Everything that follows belongs to the model `name`; all models of a kit share its picture"""
        if self.cur is None:
            self.nodes = []
        self.cur = name
        self.nodes.append(dict(name=name, parent=None, pivot=(0, 0, 0), rot=(0, 0, 0, 1)))

    def full(self, name):
        """Node name inside the kit: 'Model/Node' if several models share it"""
        if self.cur is None:
            return name or self.nodes[0]['name']
        return self.cur if name in (None, self.cur) else self.cur + '/' + name

    def node(self, name, pivot=(0, 0, 0), parent=None, rot=(0, 0, 0, 1)):
        self.nodes.append(dict(name=self.full(name), parent=self.full(parent), pivot=tuple(float(x) for x in pivot), rot=rot))
        return name

    def socket(self, name, at, parent=None, rot=(0, 0, 0, 1)):
        self.node(name, at, parent, rot)
        self.sock.append(self.full(name))

    def part(self, name, fn, node=None, metal=0.0, mask=0.0, em=0.0, mirror=0, copies=(), cage=0.003, dens=1.0, own=None, two=0, cost=6.0, ao=1.0, base=1, zones=None, zdens=None, rim=0, alone=False, fold=False, skip=''):
        """fn(hi) -> object or list of objects. metal, mask, em: number or function(pos, nrm). copies = list of (node, function(pos, dir) -> (pos, dir), mirrored)
        or use turned copies made with rot(). own = the light model's UV is already a good unwrapping in metres. dens = share of picture detail.
        rim = so many pixels at the border of the piece are taken from further in (thin edges, where the bake catches the side wall).
        alone = no shadow of the neighbours in the picture (piece whose copies stand in other surroundings).
        fold = fn(False) builds the front half (z >= 0) of a body, the back half shows the same picture mirrored.
        skip = names of neighbours that throw no shadow on it (things that hang on one side of a folded body)."""
        lo, hi = fn(False), fn(True)
        self.parts.append(dict(name=name, node=self.full(node), lo=lo if isinstance(lo, list) else [lo], hi=list(hi) if isinstance(hi, list) else [hi], metal=metal, mask=mask, em=em,
                               mirror=mirror, copies=list(copies), cage=cage, dens=dens, own=own, two=two, cost=cost, ao=ao, base=base, zones=zones, zdens=zdens, rim=rim, alone=alone, fold=fold, skip=skip))
        if fold:
            self.parts[-1]['copies'].insert(0, behind_z)

    def paint(self, names, v=1.0):
        """Parts that a cosmetic finish recolours; v = amount or function(pos, nrm)"""
        for n in names.split():
            L = [p for p in self.parts if p['name'] in (n, n + '_wall')]
            assert L, 'no part ' + n
            for p in L:
                p['mask'] = v

    def fittings(self, keep=''):
        """Metal fittings take the accent colour of a cosmetic finish. keep = blades, barrels, steel: parts that stay as they are"""
        keep = keep.split()
        assert not set(keep) - {p['name'] for p in self.parts}, keep
        for p in self.parts:
            p['accent'] = not callable(p['metal']) and p['metal'] >= 0.5 and p['name'].replace('_wall', '') not in keep

    def sculpt(self, name, make, tris, extra=None, angle=50, **k):
        """Organic part: make() builds the detailed body, the light one is reduced from it (tris = whole body). extra = further detailed objects lying on it."""
        o = make()
        self.part(name, lambda hi: ([o] + (extra() if extra else [])) if hi else lower(o, tris, bool(k.get('mirror')), angle), **k)
        return o

    def look(self, path, views, w=720, h=405, spp=20, hi=True):
        """Quick picture of the detailed model (before baking) on parchment. Cords show the light mesh in silk colour."""
        ids = {id(o) for p in self.parts for o in p['lo']}
        for p in self.parts:
            for o in p['lo']:
                o.hide_render = not p.get('use')
            if p.get('strip'):
                for o in p['hi']:
                    o.hide_render = True
            if p.get('use'):
                for o in p['lo']:
                    o.data.materials.clear()
                    o.data.materials.append(next(q for q in self.parts if q['name'] == p['use'])['hi'][0].data.materials[0])
        extra = []
        for p in self.parts:
            if p.get('strip') or p.get('use'):
                continue
            for o in p['hi'] if p['copies'] else []:
                f = bake._faces(o, bpy.context.evaluated_depsgraph_get())[0]
                for c in p['copies']:
                    r = c(dict(pos=f['pos'], nrm=f['nrm'], uv=f['uv'], node=None, tan=None))
                    n = array_object('copy', r['pos'], r['nrm'], r['uv'])
                    n.data.materials.append(o.material_slots[0].material)
                    extra.append(n)
        fs = stage(path, views, w, h, spp)
        for o in extra:
            geo.remove(o)
        return fs

    def strip(self, name, hi, r, P, dens=3.2, seg=8, margin=0.12, metal=0.0, mask=0.0):
        """Reference length of cord along -z, radius r, one repeat = P metres; hi(z0, z1) builds the detailed cord over that length."""
        m = P * margin
        lo = turned(name, [(r, 0), (r, P / 2 + m), (r, P + 2 * m)], None, seg, 'z')
        h = hi(m * 3, -(P + m * 5))
        self.strips[name] = dict(r=r, P=P, m=m)
        self.parts.append(dict(name=name, node=None, lo=[lo], hi=h if isinstance(h, list) else [h], metal=metal, mask=mask, em=0, mirror=0, copies=[], cage=r * 0.6, dens=dens, own=True, two=0, cost=6,
                               ao=1.0, base=0, strip=1))

    def trim(self, name, m, w=0.005, P=0.030, r=0.0007, dens=1.0, metal=1.0):
        """Reference strip for the narrow side walls of everything cut from sheet: a bar with rounded edges, w wide, P long"""
        e = P * 0.08
        lo = obj(name, [(0, 0, 0), (w, 0, 0), (w, 0, -(P + 2 * e)), (0, 0, -(P + 2 * e))], [[0, 1, 2, 3]], None, [(0, 0), (w, 0), (w, P + 2 * e), (0, P + 2 * e)], None, False)
        if lo.data.polygons[0].normal.z < 0:
            lo.data.flip_normals()
        sec = [(0.0, -0.004)] + [(r - math.cos(t) * r, r * math.sin(t) - r) for t in np.linspace(0, math.pi / 2, 6)] + [(w - r + math.sin(t) * r, r * math.cos(t) - r) for t in np.linspace(0, math.pi / 2, 6)] + [(w, -0.004)]
        h = loft(name, [[(x, y, z) for x, y in sec] for z in np.linspace(0.006, -(P + 2 * e) - 0.006, 40)], m, True, (True, True), 50)
        self.strips[name] = dict(P=P, m=e, r=w)
        self.parts.append(dict(name=name, node=None, lo=[lo], hi=[h], metal=metal, mask=0, em=0, mirror=0, copies=[], cage=0.0012, dens=dens, own=True, two=0, cost=6, ao=1.0, base=0, strip=1))

    def sheet(self, name, lo, hi, th, m, trim, plane='x', at=(0, 0, 0), front=-1, bev=0.0005, extra=None, back=0, node=None, metal=1.0, mask=0.0, em=0.0, dens=1.0, copies=(), mirror=0, cage=0.0012, wall=1,
              wmask=None, wmetal=None, seg=2):
        """Piece cut from sheet: lo, hi = loops (outline, holes) of the light and detailed shape. Only the front is baked; the side walls read a trim strip, the back (if back=1)
        shows the front again; back = an outline of its own: a plain back with few corners. front = side of the plane's axis that faces the viewer."""
        ax = {'x': 0, 'y': 1, 'z': 2}[plane]
        h = [shape(name, hi, th, m, plane, at, bev, seg)] if m else []
        if extra:
            h += extra()
        o = shape(name, lo, th, None, plane, at)
        bpy.context.view_layer.update()
        f = bake._faces(o, bpy.context.evaluated_depsgraph_get())[0]
        geo.remove(o)
        t = f['pos'].reshape(-1, 3, 3)
        n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        ia, ib = {0: (2, 1), 1: (0, 2), 2: (0, 1)}[ax]
        k = n[:, ax] * front > 0.9
        e = np.zeros(3)
        e[ax] = front
        a = dict(pos=t[k].reshape(-1, 3), nrm=np.tile(e, (k.sum() * 3, 1)), uv=np.stack([t[k][:, :, ia].ravel(), t[k][:, :, ib].ravel()], 1).astype(float))
        base = dict(name=name, node=self.full(node), lo=[], hi=h, metal=metal, mask=mask, em=em, mirror=mirror, copies=list(copies), cage=cage, dens=dens, own=True, two=0, cost=6, ao=1.0, base=1)
        c0 = np.asarray(at, float)[ax]
        if isinstance(back, (list, np.ndarray)):
            b3 = np.empty((len(back), 3))
            b3[:, ax], b3[:, ia], b3[:, ib] = c0 - front * th / 2, [q[0] for q in back], [q[1] * (-1 if ax == 1 else 1) for q in back]
            f_ = plain_back(b3, e)
            base['copies'] = [f_] + base['copies'] + [(lambda q, c=c: c(f_(q))) for c in base['copies']]
        elif back:
            def other(q, side=ax):
                s_ = np.ones(3)
                s_[side] = -1
                g = np.arange(len(q['pos'])).reshape(-1, 3)[:, ::-1].ravel()
                w = np.zeros(3)
                w[side] = 2 * c0
                r = dict(q, first=False, pos=(q['pos'] * s_ + w)[g], nrm=(q['nrm'] * s_)[g])
                r['uv'] = q['uv'][g] if q.get('uv') is not None else None
                if q.get('tan') is not None:
                    r['tan'] = (q['tan'] * np.append(s_, -1))[g]
                return r
            base['copies'] = [other] + base['copies'] + [(lambda q, c=c: c(other(q))) for c in base['copies']]
        self.parts.append(dict(base, arr=a))
        k = np.abs(n[:, ax]) < 0.5
        if not wall or not k.any():
            return
        t, n = t[k], n[k]
        al = np.cross(np.eye(3)[ax], n)
        al /= np.linalg.norm(al, axis=1, keepdims=True)
        P = self.strips[trim]['P']
        u = (t * al[:, None]).sum(2)
        key = np.round(np.concatenate([n * 50, (t[:, :1] * n[:, None]).sum(2) * 2000], 1)).astype(int)
        _, g = np.unique(key, axis=0, return_inverse=True)
        g = g.ravel()
        rng = np.random.default_rng(len(t))
        for i in range(g.max() + 1):
            q = u[g == i]
            L = np.ptp(q)
            q = (q - q.min()) / max(L, 1e-9)
            u[g == i] = q if L > P else rng.uniform(0, 1 - L / P) + q * L / P
        v = np.clip((t[:, :, ax] * front - (c0 * front - th / 2)) / th, 0, 1)
        sm = f['nrm'].reshape(-1, 3, 3)[k]
        a = dict(pos=t.reshape(-1, 3), nrm=sm.reshape(-1, 3), uv=np.stack([v.ravel(), u.ravel()], 1).astype(float))
        self.parts.append(dict(base, name=name + '_wall', arr=a, hi=[], copies=[c for c in copies], use=trim, metal=metal if wmetal is None else wmetal, mask=mask if wmask is None else wmask))

    def cord(self, name, pts, strip, node=None, r=None, seg=5, per=3, caps=False, mask=0.0, spin=0.0):
        """Light cord along a path that reads a strip"""
        s = self.strips[strip]
        r = r or s['r']
        k = r / s['r']                                                            # thicker cords show the same strip, scaled
        L = length(resample(pts, n=200))
        n = max(2, int(round(L / (s['P'] * k / per))) + 1)
        p = resample(pts, n=n)
        fr = frames(p)
        V, F, U = [], [], []
        a = np.arange(seg) / seg * 2 * np.pi
        for i in range(n):
            V.append(p[i] + r * (np.cos(a)[:, None] * fr[i][0] + np.sin(a)[:, None] * fr[i][1]))
        for i in range(n - 1):
            v0 = (i % per) / per
            for j in range(seg):
                q = (j + 1) % seg
                F.append([i * seg + j, i * seg + q, (i + 1) * seg + q, (i + 1) * seg + j])
                U += [(j / seg, v0), ((j + 1) / seg, v0), ((j + 1) / seg, v0 + 1 / per), (j / seg, v0 + 1 / per)]
        if caps:
            for e in (0, n - 1):
                f = [e * seg + j for j in range(seg)]
                F.append(f if e else f[::-1])
                U += [(j / seg * 0.2, 0.02) for j in range(seg)]
        o = obj(name, np.concatenate(V), F, None, U, 70, True)
        self.parts.append(dict(name=name, node=self.full(node), lo=[o], hi=[], metal=0.0, mask=mask, em=0, mirror=0, copies=[], cage=0, dens=0, own=True, two=0, cost=6, ao=1.0, base=1,
                               use=strip))
        return p

    def clip(self, name, dur, tracks):
        """tracks = [(node, 't' offset m | 'r' (axis, degrees) list or quaternions | 's', times, values)]"""
        out = []
        for node, kind, t, v in tracks:
            if kind == 'r' and np.ndim(v[0]) == 0 or (kind == 'r' and isinstance(v, tuple) and isinstance(v[0], str)):
                raise ValueError('rotation tracks: use rot(axis, degrees list)')
            out.append((self.full(node), kind, [float(x) for x in t], v))
        self.clips[name if self.cur is None else self.cur + '/' + name] = dict(dur=dur, tr=out)

    # ------------------------------------------------------------------ light model -> arrays

    def arrays(self):
        none = bpy.data.materials.get('none') or bpy.data.materials.new('none')
        for p in self.parts:
            for o in p['lo']:
                o.data.materials.clear()
                o.data.materials.append(none)
                geo.edit(o, lambda bm: [setattr(f, 'material_index', 0) for f in bm.faces] and bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method='BEAUTY', ngon_method='BEAUTY'))
                if p['mirror'] and not o.get('half'):
                    half(o)
                    o['half'] = 1
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        for p in self.parts:
            if p.get('arr'):
                p['a'], p['uvok'] = p['arr'], True
                if p['mirror']:
                    p['mirror'] = 0
                    p['copies'] = [mirrored] + p['copies'] + [(lambda q, c=c: mirrored(c(q))) for c in p['copies']]
                continue
            fs = [f for o in p['lo'] for f in bake._faces(o, dg)]
            a = {k: np.concatenate([f[k] for f in fs]) for k in ('pos', 'nrm', 'uv')}
            if p['mirror']:
                e = np.abs(a['pos'][:, 0]) < 1e-6
                n = a['nrm'].copy()
                flat = e & (np.abs(n[:, 0]) < 0.90)
                n[flat, 0] = 0
                a['nrm'] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            if p.get('fold'):
                e = np.abs(a['pos'][:, 2]) < 1e-6
                a['pos'][e, 2] = 0
                a['nrm'][e & (np.abs(a['nrm'][:, 2]) < 0.90), 2] = 0
                a['nrm'] = a['nrm'] / np.maximum(np.linalg.norm(a['nrm'], axis=1, keepdims=True), 1e-9)
            p['uvok'] = p['own'] if p['own'] is not None else all(o.get('uvok') for o in p['lo'])
            p['a'] = a
        return self

    def seen(self, p, pos, nrm):
        """Detail factor of an island: high where the first-person camera looks at it from nearby, low for undersides and fronts"""
        t = pos.reshape(-1, 3, 3)
        c, n = t.mean(1), nrm.reshape(-1, 3, 3).mean(1)
        ar = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) + 1e-12
        best = 0.0
        sides = [1] + ([-1] if p['mirror'] or p['copies'] else [])
        for s in sides:
            cs, ns = c * [s, 1, 1], n * [s, 1, 1]
            v = np.array(self.eye) - cs
            d = np.linalg.norm(v, axis=1)
            f = np.clip((ns * v).sum(1) / d, 0, 1) ** 0.5 * np.clip(0.50 / d, 0.55, 1.35)
            best = max(best, float((f * ar).sum() / ar.sum()))
        return 0.55 + 0.75 * best

    def pack(self):
        """One picture layout for all unique parts"""
        import xatlas
        S = self.size
        P = [p for p in self.parts if not p.get('use')]
        chunks = []
        for p in P:
            pos, nrm, uv = p['a']['pos'], p['a']['nrm'], p['a']['uv']
            nt = len(pos) // 3
            zone = np.array([p['zones'](c) for c in pos.reshape(-1, 3, 3).mean(1)]) if p.get('zones') else np.zeros(nt, int)
            if p['uvok']:
                lab = islands(pos, uv + np.repeat(zone, 3)[:, None] * 50.0)
                w = uv
            else:
                w, lab = np.zeros((len(pos), 2)), np.zeros(nt, int)
                for z in np.unique(zone):
                    m = np.repeat(zone == z, 3)
                    at = xatlas.Atlas()
                    first, inv = bake.weld(pos[m], nrm[m], 1e-6)
                    at.add_mesh(pos[m][first].astype(np.float32), inv.reshape(-1, 3).astype(np.uint32), nrm[m][first].astype(np.float32))
                    c, k = xatlas.ChartOptions(), xatlas.PackOptions()
                    c.max_iterations, c.normal_deviation_weight, c.max_cost, c.normal_seam_weight = 4, 1.2, p['cost'], 1.0
                    k.resolution, k.texels_per_unit, k.padding = 0, 2000.0, 2
                    at.generate(c, k)
                    vm, ix, q = at.get_mesh(0)
                    w[m] = (q * np.array([at.width, at.height]) / 2000.0)[ix.ravel()]
                    lab[zone == z] = islands(pos[m], w[m]) + lab.max() + 1
                _, lab = np.unique(lab, return_inverse=True)
            # share of the picture per island: what lies near the eye in the first-person view gets more
            g = np.ones(lab.max() + 1)
            for i in range(len(g)):
                m = np.repeat(lab == i, 3)
                g[i] = p['dens'] * (p['zdens'][zone[lab == i][0]] if p.get('zdens') else 1.0) * (self.seen(p, pos[m], nrm[m]) if not p.get('strip') else 1.0)
            w = w * np.repeat(g[lab], 3)[:, None]
            p['m'] = w
            chunks.append((p, lab, w))
        area = sum(tri_area(uv).sum() for p, lab, uv in chunks)
        if os.environ.get('FF_VERBOSE'):
            for p, lab, uv in sorted(chunks, key=lambda c: -tri_area(c[2]).sum()):
                n = len(p['a']['pos']) // 3 * (2 if p['mirror'] else 1) * (p['base'] + len(p['copies']))
                print('    %-18s %4.1f %% of the picture, %3d islands, %4d triangles' % (p['name'], 100 * tri_area(uv).sum() / area, lab.max() + 1, n))
            for p in self.parts:
                if p.get('use'):
                    print('    %-18s cord, %4d triangles' % (p['name'], len(p['a']['pos']) // 3))
        tpm = math.sqrt(S * S * 0.88 / area)
        for it in range(40):
            at = xatlas.Atlas()
            meta, alive = [], []                                                   # xatlas takes an island for a copy of another one when both lie at the same address: keep all arrays
            for p, lab, uv in chunks:
                for i in range(lab.max() + 1):
                    k = np.repeat(lab == i, 3)
                    q = uv[k] - uv[k].min(0)
                    alive.append((np.ascontiguousarray(q * tpm, np.float32), np.arange(len(q), dtype=np.uint32).reshape(-1, 3)))
                    at.add_uv_mesh(*alive[-1])
                    meta.append((p, k))
            c, k = xatlas.ChartOptions(), xatlas.PackOptions()
            k.resolution, k.texels_per_unit, k.padding, k.bilinear, k.rotate_charts, k.rotate_charts_to_axis = S, 1.0, self.pad, True, True, True
            k.bruteForce = len(meta) < 260
            k.max_chart_size = S - 2 * self.pad
            at.generate(c, k)
            if at.atlas_count == 1 and at.width <= S and at.height <= S and all(at.get_mesh_chart_count(i) for i in range(len(meta))):
                break
            if os.environ.get('FF_VERBOSE') and it % 4 == 3:
                print('      %.0f px/m: %d x %d, %d pages, empty %d of %d' % (tpm, at.width, at.height, at.atlas_count, sum(at.get_mesh_chart_count(i) == 0 for i in range(len(meta))), len(meta)))
            tpm *= 0.975
        else:
            raise RuntimeError(self.name + ': pictures do not fit')
        for p, _, _ in chunks:
            p['auv'] = np.full((len(p['a']['pos']), 2), np.nan)
        for i, (p, k) in enumerate(meta):
            vm, ix, uv = at.get_mesh(i)
            w = np.empty((k.sum(), 2))
            w[vm[ix.ravel()]] = (uv * np.array([at.width, at.height]) / S)[ix.ravel()]
            p['auv'][k] = w
            e = lambda q: np.linalg.norm(q.reshape(-1, 3, 2) - np.roll(q.reshape(-1, 3, 2), 1, 1), axis=2)
            a, b = e(w * S), e(p['m'][k] * tpm)
            r = a.sum() / b.sum()                                                  # islands longer than the picture come back smaller, but in shape
            assert np.abs(a - b * r).max() < 2.5 and (r > 0.6 or b.max() < 6), '%s: island of %s changed its shape (%.2f)' % (self.name, p['name'], r)
        self.tpm = tpm
        # strips: where does (u, v) of the reference cord lie in the picture?
        for p in self.parts:
            if p.get('strip'):
                s = self.strips[p['name']]
                m, a = p['a']['uv'], p['auv']
                A = np.concatenate([m, np.ones((len(m), 1))], 1)
                M, *_ = np.linalg.lstsq(A, a, rcond=None)
                s['M'], s['u0'], s['u1'] = M, m[:, 0].min(), m[:, 0].max()
        for p in self.parts:
            if p.get('use'):
                s = self.strips[p['use']]
                q = p['a']['uv']
                m = np.stack([s['u0'] + q[:, 0] * (s['u1'] - s['u0']), s['m'] + q[:, 1] * s['P'], np.ones(len(q))], 1)
                p['auv'] = m @ s['M']
        nt = sum(len(p['a']['pos']) // 3 * (1 + (1 if p['mirror'] else 0)) * (p['base'] + len(p['copies'])) for p in self.parts if not p.get('strip'))
        print('[kit] %s: %d parts, %d islands, %.0f px/m, use %.0f %%, about %d triangles' % (self.name, len(self.parts), len(meta), tpm, 100 * at.utilization, nt), flush=True)
        return self

    # ------------------------------------------------------------------ baking

    def bake(self, ss=2, spp=12, ao_spp=48, ao_dist=0.02, qa=80, qn=80, ao_mix=0.52, asm_mix=0.48):
        t0 = time.time()
        sc = bpy.context.scene
        P = [p for p in self.parts if not p.get('use')]
        # a detailed body that serves two light parts (stock and grip) needs a second instance, each part is moved to its own place
        used = set()
        for p in P:
            for j, h in enumerate(p['hi']):
                if h.name in used:
                    c = h.copy()
                    sc.collection.objects.link(c)
                    p['hi'][j] = h = c
                used.add(h.name)
        off = {}
        for i, p in enumerate(P):
            off[id(p)] = np.array([(i % 6) * 1.6 - 4, (i // 6) * 1.6 + 3, 0.0])
            for h in p['hi']:
                h.matrix_world = Matrix.Translation(rend.G(off[id(p)])) @ h.matrix_world
        S = int(self.size * ss)
        keep = {o: o.hide_render for o in bpy.data.objects}
        for o in bpy.data.objects:
            o.hide_render = True
        # all parts at once: rays start on a second mesh that lies outside the light one by the distance each part asks for
        cat = lambda f: np.concatenate([f(p) for p in P])
        pos, nrm, uv = cat(lambda p: p['a']['pos'] + off[id(p)]), cat(lambda p: p['a']['nrm']), cat(lambda p: p['auv'])
        low, cage = array_object('low', pos, nrm, uv), array_object('cage', pos + nrm * cat(lambda p: np.full((len(p['a']['pos']), 1), p['cage'])), nrm, uv)
        highs = [h for p in P for h in p['hi']]
        for h in highs + [low, cage]:
            h.hide_render = False
        res = _maps(low, highs, S, cage, spp, ao_spp, ao_dist)
        ok = res.pop('ok')
        tn = corner_tangents(low)                                                  # exact tangents of the baked triangles
        j = 0
        for p in P:
            n = len(p['a']['pos'])
            p['tan'] = tn[j:j + n]
            j += n
        for h in highs:
            h.hide_render = True
        geo.remove(low)
        geo.remove(cage)
        self.miss = {}
        rng = np.random.default_rng(1)
        for p in P:                                                                # share of the light surface that found no detailed surface
            t = p['auv'].reshape(-1, 3, 2)
            w = tri_area(p['auv'])
            j = rng.choice(len(t), 3000, p=w / w.sum())
            b = rng.random((3000, 2))
            b = np.where(b.sum(1, keepdims=True) > 1, 1 - b, b)
            q = t[j, 0] + (t[j, 1] - t[j, 0]) * b[:, :1] + (t[j, 2] - t[j, 0]) * b[:, 1:]
            hit = ok[np.clip(((1 - q[:, 1]) * S).astype(int), 0, S - 1), np.clip((q[:, 0] * S).astype(int), 0, S - 1)].mean()
            if hit < 0.985:
                self.miss[p['name']] = round(100 * (1 - float(hit)), 1)
        print('[kit] %s: surface without detail, percent: %s' % (self.name, self.miss or 'none'), flush=True)
        from scipy.ndimage import binary_dilation, binary_erosion
        for p in P:
            if p.get('rim'):
                m = covered(p['auv'], S)
                ok = ok & ~(m & ~binary_erosion(m, iterations=p['rim']))
        asm, aok = self.assembled_ao(S, ao_spp)
        for o, v in keep.items():
            try:
                o.hide_render = v
            except ReferenceError:
                pass
        for p in P:
            for h in p['hi']:
                h.matrix_world = Matrix.Translation(-rend.G(off[id(p)])) @ h.matrix_world
        asm = np.where(aok, asm, 1.0)
        for p in P:
            if p.get('alone'):
                asm[binary_dilation(covered(p['auv'], S), iterations=max(1, int(2 * ss)))] = 1.0
        f = lambda a: img.resize(bake.fill(np.where(ok[..., None] if a.ndim == 3 else ok, a, 0).astype(np.float32).reshape(S, S, -1), ok), self.size)
        nrm = f(res['normal'])
        nrm = nrm / np.maximum(np.linalg.norm(nrm, axis=-1, keepdims=True), 1e-6)
        ao, asm = f(res['ao'][..., None])[..., 0], f(asm[..., None])[..., 0]
        rough = f(res['rough'][..., None])[..., 0]
        al = f(res['albedo'])
        met = f(res['metal'][..., None])[..., 0]
        self.img = dict(albedo=al, normal=nrm, rough=rough, ao=ao, asm=asm, metal=met)
        al = al * img.mix(1, ao, ao_mix)[..., None] * img.mix(1, asm, asm_mix)[..., None]
        self.final = dict(a=al, n=nrm, r=rough)
        n = img.save_set(os.path.join(mat.OUT, 'sub/arms/%s' % self.pic), al, nrm, rough, qa, qn)
        print('[kit] %s baked in %.0f s, pictures %.0f KB' % (self.name, time.time() - t0, n / 1024), flush=True)
        self.finish_vertices()
        return self

    def assembled_ao(self, S, spp):
        """Soft shadow of the parts on each other in the rest pose, measured on the light model"""
        P = [p for p in self.parts if not p.get('use') and not p.get('strip')]
        roots = [n['name'] for n in self.nodes if n['parent'] is None]
        apart = lambda node: np.array([roots.index(node.split('/')[0]) * 1.5 if self.cur else 0.0, 0, 0])
        low = array_object('asm', np.concatenate([p['a']['pos'] + apart(p['node']) for p in P]), np.concatenate([p['a']['nrm'] for p in P]), np.concatenate([p['auv'] for p in P]))
        others = []
        for p in self.parts:
            if p.get('strip'):
                continue
            for q in self.placed(p):
                if q.get('first') and not p.get('use'):
                    continue
                others.append(array_object('oth', q['pos'] + apart(q['node']), q['nrm'], None))
        for o in others + [low]:
            o.hide_render = False
        a, ok = _run(low, [], S, 'AO', spp, 0.045)
        for o in others + [low]:
            geo.remove(o)
        a, ok = a.copy(), ok.copy()
        for p in P:
            if not p.get('skip'):
                continue
            no = p['skip'].split()
            assert not set(no) - {q['name'] for q in self.parts}, no
            low = array_object('asm', p['a']['pos'] + apart(p['node']), p['a']['nrm'], p['auv'])
            others = [array_object('oth', q['pos'] + apart(q['node']), q['nrm'], None) for r in self.parts if not r.get('strip') and r['name'] not in no for q in self.placed(r) if not (r is p and q.get('first'))]
            for o in others + [low]:
                o.hide_render = False
            b, okb = _run(low, [], S, 'AO', spp, 0.045)
            for o in others + [low]:
                geo.remove(o)
            a[okb], ok = b[okb], ok | okb
        return a[..., 0], ok

    def placed(self, p):
        """All instances of a part in the assembled model: dicts of arrays"""
        a = p['a']
        tn = p.get('tan')
        if tn is None and p.get('auv') is not None:
            low = array_object('t', a['pos'], a['nrm'], p['auv'])
            tn = p['tan'] = corner_tangents(low)
            geo.remove(low)
        base = dict(pos=a['pos'], nrm=a['nrm'], uv=p.get('auv'), tan=tn, node=p['node'], part=p)
        L = [dict(base, first=True)] if p['base'] else []
        if p['mirror'] and p['base']:
            L.append(mirrored(base))
        for c in p['copies']:
            q = c(base)
            L.append(q)
            if p['mirror']:
                L.append(mirrored(q) if not q.get('nomirror') else c(mirrored(base)))
        return L

    def finish_vertices(self):
        """Vertex data: soft occlusion, metal, finish mask, glow"""
        self.out = []
        asm = getattr(self, 'img', {}).get('asm')
        S = self.size
        lo = None
        if asm is not None:
            from scipy.ndimage import gaussian_filter
            lo = gaussian_filter(asm * img.mix(1, self.img['ao'], 0.5), 2.0)
            me = gaussian_filter(self.img['metal'], 2.0)
        for p in self.parts:
            if p.get('strip'):
                continue
            for q in self.placed(p):
                n = len(q['pos'])
                ev = lambda v: np.broadcast_to(np.asarray(v(q['pos'], q['nrm']) if callable(v) else v, np.float32), (n,))
                ao = np.ones(n, np.float32)
                metal = ev(p['metal'])
                if lo is not None and not p.get('use'):
                    t = q['uv'].reshape(-1, 3, 2)
                    t = (t * 0.80 + t.mean(1, keepdims=True) * 0.20).reshape(-1, 2)
                    x = np.clip((t[:, 0] * S).astype(int), 0, S - 1)
                    y = np.clip(((1 - t[:, 1]) * S).astype(int), 0, S - 1)
                    ao = lo[y, x]
                    ao = weld_mean(q['pos'], q['nrm'], ao)
                    if metal.min() == 1:
                        metal = np.clip(weld_mean(q['pos'], q['nrm'], me[y, x]) * 1.05, 0, 1)
                ao = np.clip(0.30 + 0.75 * ao, 0, 1) if p['ao'] else np.ones(n)
                mask = np.maximum(ev(p['mask']), metal) if p.get('accent') else ev(p['mask'])
                self.out.append(dict(node=q['node'], pos=q['pos'], nrm=q['nrm'], uv=q['uv'], tan=q['tan'], two=p['two'], tint=np.stack([ao, metal, mask, ev(p['em'])], 1)))
        return self

    def save(self):
        """Keep the finished model for export and preview"""
        d = os.path.join(TMP, 'cache')
        os.makedirs(d, exist_ok=True)
        f = lambda s: self.scale.get(s.split('/')[0], 1.0)
        doc = dict(name=self.name, pic=self.pic, nodes=[dict(n, pivot=[float(x) * f(n['name']) for x in n['pivot']]) for n in self.nodes], sock=self.sock, alias=self.alias,
                   clips={c: dict(dur=k['dur'], tr=[[a, b, t, (np.asarray(v, float) * (f(a) if b == 't' else 1.0)).tolist()] for a, b, t, v in k['tr']]) for c, k in self.clips.items()},
                   n=len(self.out), node=[o['node'] for o in self.out], two=[o['two'] for o in self.out])
        np.savez_compressed(os.path.join(d, self.name + '.npz'), doc=json.dumps(doc), **{'%s%d' % (k, i): np.asarray(o[k] * f(o['node']) if k == 'pos' else o[k], np.float32) for i, o in enumerate(self.out) for k in ('pos', 'nrm', 'uv', 'tan', 'tint')})
        if getattr(self, 'final', None):                                           # the pictures without JPEG loss: pack() picks the quality that fits the budget
            f = self.final
            np.savez_compressed(os.path.join(d, self.pic + '_img.npz'), **{k: np.round(np.clip(v, 0, 1) * 65535).astype(np.uint16) for k, v in (('a', np.maximum(f['a'], 0) ** (1 / 2.2)), ('n', f['n'] * 0.5 + 0.5), ('r', f['r']))})
        print('[kit] %s saved, %d triangles' % (self.name, sum(len(o['pos']) for o in self.out) // 3), flush=True)
        return self


def write_pictures(pics, room, best=90, least=50):
    """JPEG files of all pictures at the highest common quality that stays below `room` bytes"""
    d = {}
    for p in pics:
        z = np.load(os.path.join(TMP, 'cache', p + '_img.npz'))
        n = z['n'] / 65535.0 * 2 - 1
        d[p] = ((z['a'] / 65535.0) ** 2.2, n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6), z['r'] / 65535.0)
    for q in range(best, least - 1, -1):
        s = {p: img.save_set(os.path.join(mat.OUT, 'sub/arms', p), *v, q, q - 4) for p, v in d.items()}
        if sum(s.values()) <= room:
            break
    print('[pack] pictures at quality %d and %d: %s, together %.0f KB' % (q, q - 4, ' '.join('%s %.0f' % (p, n / 1024) for p, n in s.items()), sum(s.values()) / 1024), flush=True)
    return sum(s.values())


def tri_area(uv):
    q = uv.reshape(-1, 3, 2)
    return 0.5 * np.abs((q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 2, 0] - q[:, 0, 0]) * (q[:, 1, 1] - q[:, 0, 1]))


def weld_mean(pos, nrm, v):
    _, inv = bake.weld(pos, nrm, 1e-5)
    n = inv.max() + 1
    return (np.bincount(inv, v, n) / np.maximum(np.bincount(inv, minlength=n), 1))[inv].astype(np.float32)


def islands(pos, uv):
    """Island number per triangle: corners connected through equal position and uv"""
    k = np.concatenate([np.round(pos / 1e-6), np.round(uv / 1e-6)], 1).astype(np.int64)
    _, inv = np.unique(k, axis=0, return_inverse=True)
    return bake._loose(inv.ravel().reshape(-1, 3))


def mirrored(q):
    r = dict(q)
    s = np.array([-1.0, 1, 1])
    f = np.arange(len(q['pos'])).reshape(-1, 3)[:, ::-1].ravel()
    r['pos'], r['nrm'] = (q['pos'] * s)[f], (q['nrm'] * s)[f]
    if q.get('uv') is not None:
        r['uv'] = q['uv'][f]
    if q.get('tan') is not None:
        r['tan'] = (q['tan'] * np.array([-1.0, 1, 1, -1]))[f]
    r['first'] = False
    r['node'] = MIRROR.get(q['node'], q['node'])
    return r


MIRROR = {}                     # node of a left piece -> node of its mirrored twin (limbs, strings)


def behind_z(q):
    """Back half of a body whose front half was modelled"""
    s = np.array([1.0, 1, -1])
    f = np.arange(len(q['pos'])).reshape(-1, 3)[:, ::-1].ravel()
    r = dict(q, first=False, pos=(q['pos'] * s)[f], nrm=(q['nrm'] * s)[f])
    if q.get('uv') is not None:
        r['uv'] = q['uv'][f]
    if q.get('tan') is not None:
        r['tan'] = (q['tan'] * np.array([1.0, 1, -1, -1]))[f]
    return r


def rot3(axis, deg):
    a = np.asarray({'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis] if isinstance(axis, str) else axis, float)
    a = a / np.linalg.norm(a)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) * c + s * K + (1 - c) * np.outer(a, a)


def plain_back(loop, n):
    """Back of a piece of which only the front is modelled: a flat fan inside the outline `loop` (points in game coordinates) that looks along -n. It shows the picture of the front, so the
    front's texture coordinates must be a flat projection along n. For copies= of part()."""
    P, n = np.asarray(loop, float), np.asarray(n, float) / np.linalg.norm(n)
    c = P.mean(0)
    if sum(np.cross(P[i] - c, P[(i + 1) % len(P)] - c) @ n for i in range(len(P))) > 0:
        P = P[::-1]
    e0 = np.cross(n, [0, 0, 1.0] if abs(n[2]) < 0.9 else [0, 1.0, 0])
    e0 /= np.linalg.norm(e0)
    e1 = np.cross(n, e0)
    T = np.array([(c, P[i], P[(i + 1) % len(P)]) for i in range(len(P))]).reshape(-1, 3)

    def f(q):
        r = dict(q, first=False, pos=T, nrm=np.tile(-n, (len(T), 1)))
        if q.get('uv') is None:
            if q.get('tan') is not None:
                r['tan'] = np.zeros((len(T), 4))
            return r
        flat = lambda p: np.stack([p @ e0, p @ e1, np.ones(len(p))], 1)
        M = np.linalg.lstsq(flat(q['pos']), q['uv'], rcond=None)[0]
        d = np.linalg.svd(M[:2], compute_uv=False)
        if d[0] > 6 * d[1]:                                                        # a turned piece has no flat picture: a calm spot of it, enlarged
            f_ = np.asarray(q['pos']).reshape(-1, 3, 3)
            i = np.argmax(np.linalg.norm(np.cross(f_[:, 1] - f_[:, 0], f_[:, 2] - f_[:, 0]), axis=1) * (np.asarray(q['nrm']).reshape(-1, 3, 3).mean(1) @ n > 0.9))
            M = np.array([[0.05, 0], [0, 0.05], [0, 0]])
            M[2] = np.asarray(q['uv']).reshape(-1, 3, 2)[i].mean(0) - flat(c[None])[0, :2] @ M[:2]
        r['uv'] = flat(T) @ M
        if q.get('tan') is not None:
            J = np.linalg.inv(M[:2])                                               # metres per picture width along e0, e1
            u, v = e0 * J[0, 0] + e1 * J[0, 1], e0 * J[1, 0] + e1 * J[1, 1]
            s = np.sign((np.cross(q['nrm'], q['tan'][:, :3]) @ v) * q['tan'][:, 3]).sum()
            r['tan'] = np.tile(np.append(u / np.linalg.norm(u), (1 if s >= 0 else -1) * np.sign(np.cross(-n, u) @ v)), (len(T), 1))
        return r
    return f


def copy_of(node=None, axis='y', deg=0.0, at=(0, 0, 0), d=(0, 0, 0), scale=1.0):
    """Repeated piece: turned about an axis through `at`, then moved by d"""
    M = rot3(axis, deg)

    def f(q):
        r = dict(q, first=False)
        c = np.asarray(at, float)
        r['pos'] = ((q['pos'] - c) * scale) @ M.T + c + np.asarray(d, float)
        r['nrm'] = q['nrm'] @ M.T
        if q.get('tan') is not None:
            r['tan'] = np.concatenate([q['tan'][:, :3] @ M.T, q['tan'][:, 3:]], 1)
        r['node'] = node or q['node']
        return r
    return f


def quat(axis, deg):
    a = np.asarray({'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis] if isinstance(axis, str) else axis, float)
    a = a / np.linalg.norm(a) * math.sin(math.radians(deg) / 2)
    return [float(a[0]), float(a[1]), float(a[2]), math.cos(math.radians(deg) / 2)]


def qmul(a, b):
    x, y, z, w = a
    X_, Y_, Z_, W_ = b
    return [w * X_ + x * W_ + y * Z_ - z * Y_, w * Y_ - x * Z_ + y * W_ + z * X_, w * Z_ + x * Y_ - y * X_ + z * W_, w * W_ - x * X_ - y * Y_ - z * Z_]


def qmat(q):
    x, y, z, w = (float(v) for v in q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def qaim(a, b):
    """Shortest turn that brings direction a to b"""
    a, b = np.asarray(a, float) / np.linalg.norm(a), np.asarray(b, float) / np.linalg.norm(b)
    v, w = np.cross(a, b), 1 + float(a @ b)
    q = np.array([v[0], v[1], v[2], w])
    return tuple((q / np.linalg.norm(q)).tolist())


def rot(axis, degs):
    """Rotation track values"""
    return [quat(axis, d) for d in degs]


def array_object(name, pos, nrm, uv):
    """Mesh from corner arrays with exact normals"""
    me = bpy.data.meshes.new(name)
    n = len(pos)
    # weld equal positions so that tangents and smoothing see one surface
    k = np.round(np.asarray(pos) / 1e-7).astype(np.int64)
    _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    v = np.asarray(pos)[first]
    me.vertices.add(len(v))
    me.vertices.foreach_set('co', np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).astype(np.float32).ravel())
    me.loops.add(n)
    me.loops.foreach_set('vertex_index', inv.astype(np.int32))
    me.polygons.add(n // 3)
    me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32))
    me.polygons.foreach_set('loop_total', np.full(n // 3, 3, np.int32))
    me.update(calc_edges=True)
    if uv is not None:
        l = me.uv_layers.new(name='UV')
        l.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    me.polygons.foreach_set('use_smooth', np.ones(n // 3, bool))
    q = np.asarray(nrm)
    me.normals_split_custom_set(np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def corner_tangents(o):
    """MikkTSpace tangents per corner (xyz, sign) in game coordinates, in the corner order of array_object()"""
    me = o.data
    me.calc_tangents(uvmap='UV')
    n = len(me.loops)
    t, s = np.empty(n * 3, np.float32), np.empty(n, np.float32)
    me.loops.foreach_get('tangent', t)
    me.loops.foreach_get('bitangent_sign', s)
    t = t.reshape(-1, 3)
    t = np.stack([t[:, 0], t[:, 2], -t[:, 1]], 1)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    return np.concatenate([t, s[:, None]], 1)


def _target_mat(im):
    m = bpy.data.materials.new('bake_low')
    m.use_nodes = True
    nt = m.node_tree
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = im
    nt.nodes.active = t
    return m


def _run(low, highs, S, typ, spp, dist=0.02, cage=None, **k):
    sc = bpy.context.scene
    im = bpy.data.images.new('hilo', S, S, float_buffer=True, alpha=True)
    im.colorspace_settings.name = 'Non-Color'
    low.data.materials.clear()
    m = _target_mat(im)
    low.data.materials.append(m)
    im.pixels.foreach_set(np.full(S * S * 4, -9, np.float32))
    im.update()
    sc.cycles.samples = spp
    sc.cycles.use_adaptive_sampling = False
    sc.render.use_persistent_data = False
    w = sc.world
    if typ == 'AO':
        rend.world_color((1, 1, 1), 1)
        sc.world.light_settings.distance = dist
    bpy.context.view_layer.update()
    c0, t0 = time.process_time(), time.time()
    bpy.ops.object.select_all(action='DESELECT')
    for h in highs:
        h.select_set(True)
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    if highs:
        bpy.ops.object.bake(type=typ, use_selected_to_active=True, use_cage=True, cage_object=cage.name, cage_extrusion=0.0, max_ray_distance=0.0, margin=0, use_clear=False, **k)
    else:
        bpy.ops.object.bake(type=typ, use_selected_to_active=False, margin=0, use_clear=False, **k)
    a = bake._read(im)
    print('[bake] %s %d² × %d: %.0f s, processor %.0f s' % (typ, S, spp, time.time() - t0, time.process_time() - c0), flush=True)
    sc.world = w
    bpy.data.images.remove(im)
    bpy.data.materials.remove(m)
    sc.cycles.use_adaptive_sampling = True
    return a[..., :3].copy(), a[..., 3] > -8


def _glow(ms, socks):
    """Let Principled materials glow with one colour input or with two or three scalar inputs packed as R, G, B; returns an undo list"""
    undo = []
    for m in ms:
        nt = m.node_tree
        bs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
        out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
        old = out.inputs[0].links[0].from_socket
        new = [nt.nodes.new('ShaderNodeEmission')]
        dst = [new[0].inputs[0]]
        if len(socks) > 1:
            new.append(nt.nodes.new('ShaderNodeCombineColor'))
            nt.links.new(new[1].outputs[0], new[0].inputs[0])
            dst = [new[1].inputs[i] for i in range(len(socks))]
        for d, k in zip(dst, socks):
            i = bs.inputs[k]
            if i.links:
                nt.links.new(i.links[0].from_socket, d)
            elif len(socks) > 1:
                d.default_value = i.default_value
            else:
                d.default_value = tuple(i.default_value)[:3] + (1,)
        nt.links.new(new[0].outputs[0], out.inputs[0])
        undo.append((nt, out, old, new))
    return undo


def _maps(low, highs, S, cage, spp, ao_spp, ao_dist):
    ms = {s.material for h in highs for s in h.material_slots if s.material}
    for m in ms:
        m.cycles.emission_sampling = 'NONE'                                        # glowing colours are only read, nothing needs to be lit by a million little lamps
    r = {}
    a, ok = _run(low, highs, S, 'NORMAL', max(4, spp // 2), cage=cage, normal_space='TANGENT')
    r['normal'] = a * 2 - 1
    r['ok'] = ok
    for key, socks in (('albedo', ['Base Color']), ('rm', ['Roughness', 'Metallic'])):
        undo = _glow(ms, socks)
        a, _ = _run(low, highs, S, 'EMIT', spp if key == 'albedo' else max(2, spp // 2), cage=cage)
        for nt, out, old, new in undo:
            nt.links.new(old, out.inputs[0])
            for n in new:
                nt.nodes.remove(n)
        if key == 'albedo':
            r[key] = np.maximum(a, 0)
        else:
            r['rough'], r['metal'] = np.clip(a[..., 0], 0, 1), np.clip(a[..., 1], 0, 1)
    undo = []                                                                      # occlusion does not need the paint: a plain surface is ten times cheaper
    for m in ms:
        nt = m.node_tree
        out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
        d = nt.nodes.new('ShaderNodeBsdfDiffuse')
        undo.append((nt, out, out.inputs[0].links[0].from_socket, d))
        nt.links.new(d.outputs[0], out.inputs[0])
    a, _ = _run(low, highs, S, 'AO', ao_spp, ao_dist, cage)
    for nt, out, old, d in undo:
        nt.links.new(old, out.inputs[0])
        nt.nodes.remove(d)
    r['ao'] = np.clip(a[..., 0], 0, 1)
    return r


# ================================================================== export

def load_kit(name):
    z = np.load(os.path.join(TMP, 'cache', name + '.npz'), allow_pickle=False)
    d = json.loads(str(z['doc']))
    d['out'] = [dict(node=d['node'][i], two=d['two'][i], **{k: z['%s%d' % (k, i)] for k in ('pos', 'nrm', 'uv', 'tan', 'tint')}) for i in range(d['n'])]
    return d


def game_material(pic, two=0, em=(0, 0, 0)):
    b = 'sub/arms/' + pic
    return {'name': pic + ('_2' if two else ''), 'sh': 'std', 'a': b + '_a.jpg', 'n': b + '_n.jpg', 'tint': [1, 1, 1], 'rough': [1, 0], 'metal': 1, 'em': list(em), 'two': int(bool(two)), 'gear': 1,
            'wet': 0, 'wind': 0, 'cut': 0.5, 'trans': 0}


def _walk(inv):
    """Order of the triangles that follows shared edges, so that indices and vertices change little from one to the next. inv = vertex number per corner (t, 3)"""
    edge = {}
    for t, q in enumerate(inv.tolist()):
        for a, b in zip(q, q[1:] + q[:1]):
            edge.setdefault((min(a, b), max(a, b)), []).append(t)
    near = [[] for _ in range(len(inv))]
    for l in edge.values():
        for t in l:
            near[t] += [u for u in l if u != t]
    done, out = np.zeros(len(inv), bool), []
    for s in range(len(inv)):
        stack = [s]
        while stack:
            t = stack.pop()
            if done[t]:
                continue
            done[t] = True
            out.append(t)
            free = [u for u in near[t] if not done[u]]
            stack += sorted(free, key=lambda u: -sum(1 for v in near[u] if not done[v]))
    return np.array(out)


def store(w, m, parts, pv, Q, name):
    """One node as one mesh of the container. Positions in steps of 0.02 mm, texture coordinates in 1/32 pixel; mirrored and repeated pieces keep the vertex order of the
    first one, so the packer finds them again and they cost next to nothing."""
    seen, V, I, base = {}, [], [], 0
    pos = np.concatenate([(o['pos'] - pv) @ Q for o in parts])
    lo, ext = pos.min(0), float(max(np.ptp(pos, axis=0).max(), 1e-6))
    uv = np.concatenate([o['uv'] for o in parts]) * [1, -1] + [0, 1]
    uo = np.floor((uv.min(0) + uv.max(0)) / 2)
    us = float(max(np.abs(uv - uo).max(), 1e-6))
    N, K = int(np.clip(math.ceil(ext / 0.00002), 255, 16383)), int(np.clip(math.ceil(us * 16384), 255, 8191))
    for o in parts:
        n = len(o['pos'])
        k = np.round(o['uv'] * 65536).astype(np.int32)
        rev = k.reshape(-1, 3, 2)[:, ::-1].tobytes()
        turned_ = rev in seen and k.tobytes() not in seen                          # a mirrored piece lists its corners the other way round
        f = np.arange(n).reshape(-1, 3)[:, ::-1].ravel() if turned_ else np.arange(n)
        t = np.clip(np.asarray(o['tint'], float)[f], 0, 1)
        A = [np.round(((o['pos'][f] - pv) @ Q - lo) / ext * N).astype(np.uint16), sfa.oct_encode(o['nrm'][f] @ Q),
             np.concatenate([(np.round(sfa.oct_encode(o['tan'][f][:, :3] @ Q) / 4.0) * 4).clip(-124, 124).astype(np.int8), (o['tan'][f][:, 3:4] < 0).astype(np.int8)], 1),
             np.round((o['uv'][f] * [1, -1] + [0, 1] - uo) / us * K).astype(np.int16), np.round(t * [51, 15, 255, 255] * [5, 17, 1, 1]).astype(np.uint8)]
        A[4][:, 0], A[4][:, 1] = np.round(t[:, 0] * 51) * 5, np.round(t[:, 1] * 15) * 17
        key = np.concatenate([a.reshape(n, -1).view(np.uint8).reshape(n, -1) for a in A], 1)
        c = seen.get(rev if turned_ else k.tobytes())
        if c is None or (key != key[c[1][c[0]]]).any():
            _, first, inv = np.unique(np.ascontiguousarray(key).view(np.dtype((np.void, key.shape[1]))).ravel(), return_index=True, return_inverse=True)
            c = seen[k.tobytes()] = [inv.ravel(), first, None]
        inv, first = c[0].reshape(-1, 3), c[1]
        if c[2] is None:
            g = (inv[:, 0] != inv[:, 1]) & (inv[:, 1] != inv[:, 2]) & (inv[:, 0] != inv[:, 2])
            g = np.flatnonzero(g)
            g = g[_walk(inv[g])]
            u, fi = np.unique(inv[g].ravel(), return_index=True)
            c[2] = (g, u[np.argsort(fi)])
        g, u = c[2]
        rank = np.zeros(len(first), np.int64)
        rank[u] = np.arange(len(u))
        T_ = rank[inv[g]]
        I.append((T_[:, [0, 2, 1]] if turned_ else T_) + base)
        V.append([a[first[u]] for a in A])
        base += len(u)
    I = np.concatenate(I).ravel()
    A = [np.concatenate([v[i] for v in V]) for i in range(5)]
    assert base < 65536
    q = lo + A[0] * (ext / N)
    d = {'mat': m, 'nv': int(base), 'ni': int(len(I)), 'fl': 0, 'q': [round(float(x), 7) for x in lo] + [ext / N], 'us': us * 32767.0 / K, 'uo': [float(uo[0]), float(uo[1])],
         'bb': [round(float(x), 4) for x in list(q.min(0)) + list(q.max(0))], 'name': name}
    d['p'], d['nr'], d['tn'], d['uv'], d['c'], d['i'] = w.add(A[0], 'u16'), w.add(A[1], 'i8'), w.add(A[2], 'i8'), w.add(A[3], 'i16'), w.add(A[4], 'u8'), w.add(I.astype(np.uint16), 'u16')
    return [d]


def export(path, kits, share=None, em=(1.0, 0.55, 0.2)):
    """Write kits (load_kit dicts) as one 'models' file. share = {model: {node: other model}}: that node shows the other model's meshes without storing them twice."""
    w, mats, doc = sfa.Writer(), [], {}
    one = []
    for d in kits:                                                                 # a kit with several models counts as several
        roots = [n['name'] for n in d['nodes'] if n['parent'] is None]
        if len(roots) == 1 and roots[0] == d['name']:
            one.append(d)
            continue
        cut = lambda s, r: s if s in (r, None) else s[len(r) + 1:]
        for r in roots:
            mine = lambda s, r=r: s == r or s.startswith(r + '/')
            one.append(dict(name=r, pic=d['pic'], nodes=[dict(n, name=cut(n['name'], r), parent=cut(n['parent'], r)) for n in d['nodes'] if mine(n['name'])], sock=[cut(x, r) for x in d['sock'] if mine(x)],
                            clips={cut(c, r): dict(dur=k['dur'], tr=[[cut(a, r), b, t, v] for a, b, t, v in k['tr']]) for c, k in d['clips'].items() if mine(c)},
                            out=[dict(o, node=cut(o['node'], r)) for o in d['out'] if mine(o['node'])]))
    for d in one:
        idx = {n['name']: i for i, n in enumerate(d['nodes'])}
        nodes = []
        for i, n in enumerate(d['nodes']):
            pv = np.asarray(n['pivot'], float)
            pa = idx[n['parent']] if n.get('parent') else -1
            assert pa < i, 'parents first: ' + n['name']
            base = np.asarray(d['nodes'][pa]['pivot'], float) if pa >= 0 else np.zeros(3)
            Q = qmat(n.get('rot', (0, 0, 0, 1)))                                                   # rest rotation in the model; only leaf nodes may have one
            assert pa < 0 or tuple(d['nodes'][pa].get('rot', (0, 0, 0, 1))) == (0, 0, 0, 1), 'turned nodes cannot have children'
            ms = []
            for two in (0, 1):
                os_ = [o for o in d['out'] if o['node'] == n['name'] and bool(o['two']) == bool(two)]
                if not os_:
                    continue
                g = game_material(d['pic'], two, em)
                k = [m['name'] for m in mats]
                if g['name'] not in k:
                    mats.append(g)
                    k.append(g['name'])
                ms += store(w, k.index(g['name']), os_, pv, Q, d['name'] + '.' + n['name'])
            nodes.append({'name': n['name'], 'p': pa, 't': [round(float(x), 5) for x in pv - base], 'r': [round(float(x), 6) for x in n.get('rot', (0, 0, 0, 1))], 's': [1, 1, 1], 'm': ms})
        clips = {}
        for c, k in d['clips'].items():
            tr = []
            for node, kind, t, v in k['tr']:
                v = np.asarray(v, np.float32).reshape(len(t), -1)
                if kind == 't':
                    v = v + np.asarray(nodes[idx[node]]['t'], np.float32)
                if kind == 'r':
                    v = np.array([qmul(q, nodes[idx[node]]['r']) for q in v / np.linalg.norm(v, axis=1, keepdims=True)], np.float32)
                    for i in range(1, len(v)):
                        if (v[i] * v[i - 1]).sum() < 0:
                            v[i] = -v[i]
                tr.append({'n': idx[node], 'k': kind, 't': w.add(np.asarray(t, np.float32), 'f32'), 'v': w.add(v, 'f32')})
            clips[c] = {'dur': k['dur'], 'tr': tr}
        doc[d['name']] = {'nodes': nodes, 'clips': clips, 'sock': {s: idx[s] for s in d['sock']}}
        a = d.get('alias')
        if a:                                                                      # one node of the model is also a model of its own, without storing its meshes twice
            e = {'name': '', 'p': 0, 't': [0, 0, 0], 'r': [0, 0, 0, 1], 's': [1, 1, 1], 'm': []}
            doc[a['name']] = {'nodes': [dict(e, name=a['name'], p=-1, m=nodes[idx[a['node']]]['m'])] + [dict(e, name=s, t=[round(float(x), 5) for x in p]) for s, p in a['sock'].items()], 'clips': {},
                              'sock': {s: i + 1 for i, s in enumerate(a['sock'])}}
    for a, m in (share or {}).items():
        for node, b in m.items():
            i = [n['name'] for n in doc[a]['nodes']].index(node)
            doc[a]['nodes'][i]['m'] = [q for n in doc[b]['nodes'] for q in n['m']]
    tex = []
    for g in mats:
        for s in 'an':
            if g[s] not in tex:
                tex.append(g[s])
            g[s] = tex.index(g[s])
    out = {'v': 1, 'kind': 'models', 'tex': tex, 'mats': mats, 'meshes': [], 'models': doc}
    p = os.path.join(mat.OUT, path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    w.save(p, out)
    for name, d in doc.items():
        print('[export] %-16s %6d tris, %5d verts, %2d nodes, %d meshes, clips %s' % (name, sum(m['ni'] // 3 for n in d['nodes'] for m in n['m']), sum(m['nv'] for n in d['nodes'] for m in n['m']), len(d['nodes']),
                                                                          sum(len(n['m']) for n in d['nodes']), ' '.join('%s %.2f' % (c, k['dur']) for c, k in d['clips'].items())))
    a, b = os.path.getsize(p), sum(os.path.getsize(os.path.join(mat.OUT, t)) for t in tex)
    print('[export] %s %.0f KB, pictures %.0f KB, together %.0f KB' % (path, a / 1024, b / 1024, (a + b) / 1024), flush=True)
    return out


# ================================================================== looking at the finished file

def _pose(d, blob, clip, t):
    """World matrix of every node at time t (rest pose without a clip)"""
    M = []
    ov = {}
    if clip:
        for tr in d['clips'][clip]['tr']:
            tt, v = sfa.stream(blob, tr['t'])[:, 0], sfa.stream(blob, tr['v'])
            i = int(np.clip(np.searchsorted(tt, t) - 1, 0, max(len(tt) - 2, 0)))
            f = 0 if len(tt) < 2 else float(np.clip((t - tt[i]) / max(tt[i + 1] - tt[i], 1e-9), 0, 1))
            q = v[i] * (1 - f) + (v[min(i + 1, len(v) - 1)]) * f
            ov[(tr['n'], tr['k'])] = q / np.linalg.norm(q) if tr['k'] == 'r' else q
    for i, n in enumerate(d['nodes']):
        T_, Q, S_ = np.array(ov.get((i, 't'), n['t']), float), ov.get((i, 'r'), n['r']), np.array(ov.get((i, 's'), n['s']), float)
        A = np.eye(4)
        A[:3, :3] = qmat(Q) * S_
        A[:3, 3] = T_
        M.append(M[n['p']] @ A if n['p'] >= 0 else A)
    return M


def view_material(g, tex, name):
    """The game's gear material for Cycles: metal and glow from the vertices"""
    t = T(name)
    a = t.n('Attribute', attribute_name='tint')
    s = t.n('SeparateColor')
    t.nt.links.new(a.outputs[0], s.inputs[0])
    c = t.image(os.path.join(mat.OUT, tex[g['a']]), t.u, t.w, False, 'REPEAT', 'Linear')
    n = t.image(os.path.join(mat.OUT, tex[g['n']]), t.u, t.w, True, 'REPEAT', 'Linear')
    x, y, r = n.xyz()
    x, y = x * 2.0 - 1.0, y * 2.0 - 1.0
    z = (1.0 - x * x - y * y).max(0.06).sqrt()
    bs, out, nm = t.n('BsdfPrincipled'), t.n('OutputMaterial'), t.n('NormalMap', uv_map='UV')
    t.put(nm.inputs[1], t.vec(x * 0.5 + 0.5, y * 0.5 + 0.5, z * 0.5 + 0.5))
    t.put(bs.inputs['Base Color'], c)
    t.put(bs.inputs['Roughness'], (r * g['rough'][0] + g['rough'][1]).max(0.045))
    t.put(bs.inputs['Metallic'], X(t, s.outputs[1]) * g['metal'])
    t.nt.links.new(nm.outputs[0], bs.inputs['Normal'])
    if any(g['em']):
        t.put(bs.inputs['Emission Color'], X(t, a.outputs[3]) * tuple(g['em']))
        bs.inputs['Emission Strength'].default_value = 1
    t.nt.links.new(bs.outputs[0], out.inputs[0])
    return t.m


def place(path, name, at=(0, 0, 0), R=None, clip=None, t=0.0, finish=None):
    """Put a model from a finished file into the Blender scene; returns its objects"""
    doc, blob = sfa.load(os.path.join(mat.OUT, path))
    d = doc['models'][name]
    M = _pose(d, blob, clip, t)
    mm = {}
    out = []
    for i, n in enumerate(d['nodes']):
        for me in n['m']:
            g = doc['mats'][me['mat']]
            if me['mat'] not in mm:
                mm[me['mat']] = view_material(g, doc['tex'], 'view_' + g['name'])
            p = me['q'][:3] + sfa.stream(blob, me['p']) * me['q'][3]
            nr = _oct(sfa.stream(blob, me['nr']))
            uv = sfa.stream(blob, me['uv']) / 32767.0 * me['us'] + np.array(me['uo'])
            uv = np.stack([uv[:, 0], 1 - uv[:, 1]], 1)
            c = sfa.stream(blob, me['c']) / 255.0
            ix = sfa.stream(blob, me['i'])[:, 0].astype(int)
            A = M[i]
            p = p @ A[:3, :3].T + A[:3, 3]
            nr = nr @ np.linalg.inv(A[:3, :3])
            if np.linalg.det(A[:3, :3]) < 0:
                ix = ix.reshape(-1, 3)[:, ::-1].ravel()
            nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9)
            if R is not None:
                p, nr = p @ np.asarray(R).T, nr @ np.asarray(R).T
            if np.abs(A[:3, :3]).max() < 1e-4:
                continue
            o = array_object(name, p[ix] + np.asarray(at), nr[ix], uv[ix])
            at_ = o.data.attributes.new('tint', 'FLOAT_COLOR', 'CORNER')
            at_.data.foreach_set('color', c[ix].astype(np.float32).ravel())
            o.data.materials.append(mm[me['mat']])
            out.append(o)
    return out


def _oct(e):
    f = e / 127.0
    z = 1 - np.abs(f).sum(1)
    t = np.clip(-z, 0, 1)
    x = f[:, 0] - np.where(f[:, 0] >= 0, t, -t)
    y = f[:, 1] - np.where(f[:, 1] >= 0, t, -t)
    n = np.stack([x, y, z], 1)
    return n / np.linalg.norm(n, axis=1, keepdims=True)


LIGHTS = {'snow': ('snowy_hillside_02', 1.0, 0, (-0.45, 0.62, 0.42), (2.4, 2.2, 1.9), 0.62), 'canyon': ('goegap', 0.75, 120, (-0.70, 0.42, 0.35), (3.0, 2.0, 1.15), 0.62),
          'moon': ('moonlit_golf', 0.55, 0, (0.35, 0.65, -0.45), (0.16, 0.21, 0.33), 1.7)}


def light(kind):
    """Court-like light: surroundings from a panorama, sun or moon as a lamp; returns the exposure"""
    h, k, yaw, d, c, ex = LIGHTS[kind]
    rend.world_hdri(ph.hdri(h, '1k'), k, yaw, clamp=12)
    s = rend.sun(d, c, 0.6)
    L = [s]
    if kind == 'moon':
        L += [rend.lamp((-0.9, 0.5, -0.7), (0.55, 0.26, 0.09), 0.08), rend.lamp((0.8, 0.7, 0.9), (0.40, 0.19, 0.07), 0.08)]
    return ex, L


def parchment():
    """Warm paper like the ground of the armoury painting"""
    return plain('ground', (0.50, 0.36, 0.215), 0.9)


def stage(path, views, w=720, h=405, spp=20, ex=0.62):
    """Pictures of whatever stands in the scene in front of a parchment backdrop. views = [(name, camera, look, fov)]; the light turns with the camera."""
    out = []
    for name, cam, look, fov in views:
        cam, look = np.asarray(cam, float), np.asarray(look, float)
        d = look - cam
        yaw = math.atan2(d[0], -d[2])
        f = np.array([math.sin(yaw), 0, -math.cos(yaw)])
        r = np.array([math.cos(yaw), 0, math.sin(yaw)])
        s = np.linalg.norm(d)
        up = np.array([0, 1.0, 0])
        bd = geo.grid('backdrop', lambda u, v: tuple(look[i] + r[i] * (u - 0.5) * s * 5 + f[i] * s * (np.clip(v, 0, 0.5) * 2.4 - 0.7) + up[i] * s * (-0.36 + np.clip(v - 0.40, 0, 1) ** 1.5 * 5) for i in range(3)), 24, 40, parchment())
        rend.world_hdri(ph.hdri('brown_photostudio_02', '1k'), 0.8, math.degrees(-yaw) + 60)
        L = [rend.sun(tuple(-r * 0.55 + up * 1.0 - f * 0.65), (1.75, 1.6, 1.4), 9)]
        p = path % name
        shot(p, tuple(cam), tuple(look), fov, w, h, spp, ex)
        out.append(p)
        for o in L + [bd]:
            bpy.data.objects.remove(o)
    return out


def shot(path, cam, look, fov=56, w=640, h=360, spp=24, ex=0.62, roll=0):
    f = None
    c = rend.camera(cam, look, fov)
    f = rend.frame(w, h, spp)
    img.save_jpg(path, img.display(f['rgb'], ex), 92, 0)
    bpy.data.objects.remove(c)
    return f


def sheet(path, files, cols=2):
    from PIL import Image
    I = [Image.open(f) for f in files]
    w, h = I[0].size
    r = Image.new('RGB', (w * cols, h * ((len(I) + cols - 1) // cols)), (20, 20, 20))
    for i, m in enumerate(I):
        r.paste(m, ((i % cols) * w, (i // cols) * h))
    r.save(path, quality=92)
    return path
