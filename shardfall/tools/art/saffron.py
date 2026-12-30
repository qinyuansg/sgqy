"""Saffron Works 番红染坊, court 'foundry': a dye works in a red sandstone canyon in late golden sun.

    python -I saffron.py tiles [name ...]      picture sets (scans, prints, dye, brass, plants)
    python -I saffron.py build                 all geometry -> temporary .blend; parts=floor,wheel builds only some parts
    python -I saffron.py far                   far scenery -> temporary .blend
    python -I saffron.py sky [w=1024 spp=8]    panorama from the far scenery
    python -I saffron.py look [view ...]       quick path-traced pictures of the built scene with panorama, air and grade (views: see VIEWS)
    python -I saffron.py check                 compare the built scene with the frozen collision
    python -I saffron.py prep                  drop what no player can see, occlusion for moving pieces
    python -I saffron.py bake [size=512 spp=16]    light map, sun mask, probes -> temporary file
    python -I saffron.py export [size=512]     write minigame/sub/foundry/ and the licence list from the last bake
    python -I saffron.py draft                 bake (512) + export;   final = prep + bake (1024) + export
    python -I saffron.py preview [view ...]    the packed light on the real geometry, to find leaks and black spots
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glob, hashlib, json, math, pickle, time
import numpy as np
import bpy
from ff import rend, mat, geo, img, ph, bake, check, sfa
import ff_saffron as fs
import saffron_parts as parts
import saffron_tiles as tiles

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(os.path.dirname(HERE))
mat.OUT = os.path.join(GAME, 'minigame')
TMP = fs.TMP
os.environ.setdefault('FF_TMP', TMP)
B = 'sub/foundry/'
SUN = np.array([0.66, 0.60, 0.46]) / np.linalg.norm([0.66, 0.60, 0.46])
SUNC = (3.6, 2.6, 1.6)
SKY = ('kloofendal_48d_partly_cloudy_puresky', 1.15, 0.0, (0.86, 0.98, 1.20), 5)       # sky picture, strength, turn, tint, limit
ENV = dict(sunDir=[round(float(x), 5) for x in SUN], sunCol=list(SUNC), sky=[0.62, 0.68, 0.86], ground=[0.52, 0.31, 0.20],
           fog=dict(col=[0.74, 0.60, 0.52], sunCol=[1.45, 1.05, 0.70], den=0.0030, h0=0.0, hf=0.035), exposure=0.54, grade=dict(sat=1.08, con=1.10, tint=[1.0, 0.99, 0.975], vig=0.22))
VIEWS = {
    'a': ((0.25, 1.62, 12.6), (-2.0, 3.2, -5.0)), 'b': ((0.0, 1.62, -13.0), (0.4, 3.0, 5.0)), 'm': ((0.6, 1.62, 0.4), (-9.6, 3.1, -5.2)),
    'p1': ((-6.0, 1.62, 0.6), (3.0, 3.4, -14.0)), 'p2': ((6.4, 1.62, 0.0), (-7.0, 2.4, 8.0)), 'p3': ((0.0, 1.62, -6.0), (12.0, 3.2, 5.0)), 'p4': ((0.0, 1.62, 7.4), (-10.0, 3.0, -4.0)),
    'n': ((1.0, 1.62, -8.0), (2.4, 4.6, -30.0)), 's': ((-2.0, 1.62, 9.5), (3.0, 3.4, 18.0)), 'e': ((2.0, 1.62, 1.0), (14.0, 3.6, -7.0)), 'd': ((10.6, 2.73, 9.0), (-6.0, 1.6, -4.0)),
    'wheel': ((-4.2, 1.62, 1.2), (-10.0, 3.7, -4.6)), 'vat': ((2.7, 1.62, 5.9), (4.5, 0.9, 4.0)), 'crates': ((-8.6, 1.62, 5.4), (-11.4, 0.8, 3.4)), 'west': ((-3.0, 1.62, 2.0), (-15.0, 4.5, 5.0)),
    'up': ((-2.0, 1.62, 3.0), (5.0, 8.0, -1.0)), 'floor': ((-2.0, 1.62, 6.0), (-4.0, 0.0, 2.6)), 'paint': ((-4.2, 1.9, 3.7), (-5.2, 3.8, -12.0)), 'far': ((1.0, 1.62, -15.0), (2.2, 6.0, -34.0))}
FLAT = ('floor', 'terrace', 'plaza', 'canal', 'ground', 'platforms', 'steps', 'props', 'rolls', 'timber_n', 'vats_n', 'dyes', 'foam', 'inlay', 'bed', 'panes')
GROUPS = ('floor', 'platforms', 'basin', 'pools', 'wheel', 'supports', 'vats', 'goods', 'frames', 'canyon', 'arcade', 'ledges', 'north', 'dyehouse', 'canopies', 'east', 'props', 'plants', 'stains', 'ground')
LAMPS = [((x, 2.30, 16.14), (1.5, 0.85, 0.36), 0.12) for x in (-7.571, -1.514, 1.514, 7.571)] + [((15.05, 2.30, z), (0.90, 0.50, 0.21), 0.12) for z in (-10.4, -0.4, 9.6)] + [((0.0, 2.55, 20.1), (3.4, 1.8, 0.75), 0.15)] + [
    ((12.62, 3.22, z), (1.5, 0.85, 0.36), 0.12) for z, _, k in parts.ARMS if k]


def sky_light(sun=True):
    id, k, yaw, tint, lim = SKY
    rend.world_hdri(ph.hdri(id, '2k'), k, yaw=yaw, tint=tint, clamp=lim)
    ph.used_for(id, 'sky light and clouds')
    if sun:
        for o in [o for o in bpy.data.objects if o.type == 'LIGHT']:
            bpy.data.objects.remove(o)
        rend.sun(tuple(SUN), SUNC, 1.2)


def lamps():
    for p, c, r in LAMPS:
        rend.lamp(p, c, r)


def build(only=None):
    t0 = time.time()
    parts.macro_picture(os.path.join(mat.OUT, B, 'macro.jpg'))
    parts.materials()
    O = {}
    for g in GROUPS:
        if only and g not in only:
            continue
        t = time.time()
        O[g] = [o for o in getattr(parts, g)() if o is not None]
        for o in O[g]:
            o['grp'] = g
            if o.name.startswith(FLAT) and o.get('fl', 2) & 2:   # what lies flat or far off is never seen in a puddle
                o['fl'] = o.get('fl', 2) & ~2
        fs.log('%-10s %3d objects %6d tris %5.1f s' % (g, len(O[g]), sum(geo.tris(o) for o in O[g]), time.time() - t))
    fs.log('built %d tris in %.1f s' % (sum(geo.tris(o) for g in O.values() for o in g), time.time() - t0))
    return O


# ------------------------------------------------------------------ pictures: path-traced scene + panorama + air + grade, as the game shows it

def rays(pos, look, fov, w, h):
    p, t = np.asarray(pos, float), np.asarray(look, float)
    d = (t - p) / np.linalg.norm(t - p)
    r = np.cross(d, [0, 1.0, 0])
    r /= np.linalg.norm(r)
    u = np.cross(r, d)
    k = math.tan(math.radians(fov) / 2)
    x = ((np.arange(w) + 0.5) / w * 2 - 1) * k * w / h
    y = (1 - (np.arange(h) + 0.5) / h * 2) * k
    v = d + x[None, :, None] * r + y[:, None, None] * u
    n = np.linalg.norm(v, axis=2)
    return v / n[..., None], n


def compose(f, pos, look, fov, sky=None):
    h, w = f['rgb'].shape[:2]
    d, n = rays(pos, look, fov, w, h)
    a = np.clip(f['alpha'], 0, 1).reshape(h, w)
    c = f['rgb'] / np.maximum(a, 1e-3)[..., None]
    g, E = ENV['fog'], ENV['exposure']
    l = np.where(a > 0.02, np.minimum(f['z'].reshape(h, w), 1e4), 0) * n
    k = d[..., 1] * l * g['hf']
    k = np.where(np.abs(k) > 0.002, (1 - np.exp(-k)) / np.where(np.abs(k) > 0.002, k, 1), 1)
    s = np.maximum(d @ SUN, 0) ** 4
    m = (s * (0.35 + 0.65 * s))[..., None]
    fa = (1 - np.exp(-g['den'] * math.exp(-(pos[1] - g['h0']) * g['hf']) * l * np.minimum(k, 24)))[..., None]
    c = c * (1 - fa) + (np.array(g['col']) * (1 - m) + np.array(g['sunCol']) * m) * fa
    out = img.display(c, E)
    if sky is not None:
        p, el0, el1 = sky
        H, W = p.shape[:2]
        u = (np.arctan2(d[..., 0], -d[..., 2]) / (2 * np.pi)) % 1 * W
        v = np.clip((math.radians(el1) - np.arcsin(np.clip(d[..., 1], -1, 1))) / math.radians(el1 - el0), 0.002, 0.998) * H
        i, j = np.clip(v.astype(int), 0, H - 1), u.astype(int) % W
        out = out * a[..., None] + p[i, j] * (1 - a[..., None])
    q = ENV['grade']
    y = out @ np.array([0.299, 0.587, 0.114])
    out = (y[..., None] * (1 - q['sat']) + out * q['sat'] - 0.5) * q['con'] + 0.5
    out = out * np.array(q['tint'])
    e = np.hypot((np.arange(w) + 0.5) / w - 0.5, 0.82 * ((np.arange(h) + 0.5) / h - 0.5)[:, None]) * 1.42
    return np.clip(out * (1 - np.clip((e - 0.42) / 0.66, 0, 1)[..., None] ** 2 * (3 - 2 * np.clip((e - 0.42) / 0.66, 0, 1)[..., None]) * q['vig']), 0, 1)


def pano_picture():
    from PIL import Image
    p = os.path.join(mat.OUT, B, 'sky.jpg')
    j = os.path.join(TMP, 'sky.json')
    if not (os.path.exists(p) and os.path.exists(j)):
        return None
    s = json.load(open(j))
    return np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255, s['el0'], s['el1']


def look(names, w=640, h=360, spp=16, pre='look_', q=90):
    sky = pano_picture()
    bpy.context.scene.render.film_transparent = sky is not None
    for n in names:
        t = time.time()
        if n == 'top':
            rend.camera((0, 60, 0.001), (0, 0, 0), ortho=34)
            f = rend.frame(620, 680, spp)
            img.save_jpg(os.path.join(TMP, pre + 'top.jpg'), img.display(f['rgb'], ENV['exposure']), 88, 0)
        else:
            p, l = VIEWS[n]
            rend.camera(p, l, 60)
            f = rend.frame(w, h, spp, extra=('z',))
            img.save_jpg(os.path.join(TMP, pre + n + '.jpg'), compose(f, p, l, 60, sky), q, 0)
        fs.log('view %s %.1f s' % (n, time.time() - t))


# ------------------------------------------------------------------ files between the steps

def save(path):
    """Keep the scene, so that pictures and bakes need not build it again"""
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=False, copy=True)
    json.dump(mat.REG, open(path + '.json', 'w'))


def load(path):
    bpy.ops.wm.open_mainfile(filepath=path)
    mat.REG.clear()
    mat.REG.update(json.load(open(path + '.json')))
    sc = bpy.context.scene
    sc.render.threads_mode, sc.render.threads = 'FIXED', rend.THREADS
    return [o for o in bpy.data.objects if o.type == 'MESH']


def eyes(more=0):
    """Where players' eyes can be: on the ground, on the platforms, on vats and crates. more = that many random places instead of a grid"""
    e = [(x, 1.62, z) for x in np.linspace(-13.4, 13.4, 9) for z in np.linspace(-15.4, 15.4, 11)]
    e += [(x, 2.95, z) for x in np.linspace(-13.0, 13.0, 6) for z in np.linspace(-15.0, 15.0, 7)]
    if more:
        r = np.random.default_rng(more)
        e = np.stack([r.uniform(-13.7, 13.7, more), r.choice([1.0, 1.35, 1.62, 1.62, 2.7, 3.0], more), r.uniform(-15.7, 15.7, more)], 1)
    bp = bake.blueprint('foundry')
    P = np.array(e, float)
    return [tuple(p) for p in P[~bake.inside(P, bp['solids'])]]


def prep():
    O = load(os.path.join(TMP, 'scene.blend'))
    t = time.time()
    dyn = [o for o in O if o.get('kind', '').startswith('dyn')]
    still = [o for o in O if o.name.split('.')[0] in ('trestle', 'flumes')]
    for o in dyn:
        if not o.name.startswith('wheel_iron'):
            fs.ao_tint(o, [q for q in dyn if q is not o] + still, 40, 0.9, 0.38)
    fs.log('occlusion of the wheel %.1f s' % (time.time() - t))
    t = time.time()
    keep = fs.cull(O, eyes(), skip=lambda o: o.get('ride') or o.get('keep') or o.get('lm') in ('none', 'point') or o['grp'] in ('floor', 'stains', 'plants'), more=eyes(700))
    fs.log('hidden triangles %.1f s' % (time.time() - t))
    save(os.path.join(TMP, 'scene_c.blend'))
    return keep


def light(size=512, spp=16, sun_spp=6, file=None):
    file = file or os.path.join(TMP, 'scene_c.blend')
    O = load(file)
    sky_light()
    lamps()
    for o in O:
        if o.get('ride') or o['grp'] == 'stains':
            o.hide_render = True
        if o.name.startswith('lotus'):                       # folded paper lets the light of its lamp out
            o.visible_shadow = False
    lay = fs.Lay(O, size)
    bp = bake.blueprint('foundry')
    key = hashlib.md5(json.dumps([os.path.getmtime(file), os.path.getsize(file), size, list(SUN), SUNC, SKY, LAMPS]).encode()).hexdigest()[:10]
    for q in glob.glob(os.path.join(TMP, 'step%d_*.npz' % size)):
        if key not in q:
            os.remove(q)
    r = lay.light(steps=os.path.join(TMP, 'step%d_%s' % (size, key)), sun=(tuple(SUN), SUNC), spp=spp, sun_spp=sun_spp, grid=dict(o=[-14, 0.35, -16], d=[2.0, 1.55, 2.0], n=[15, 6, 17]), solids=bp['solids'])
    r['S'] = np.clip(rend.denoise_map(np.repeat(np.clip(r['S'], 0, 1)[..., None], 3, 2)), 0, 1).mean(2)
    pickle.dump(r, open(os.path.join(TMP, 'light_%d.pkl' % size), 'wb'))
    L = r['L'] / max(np.percentile(r['L'], 99.5), 1e-6)
    img.save_jpg(os.path.join(TMP, 'lm_%d.jpg' % size), np.clip(L, 0, 1) ** (1 / 2.2), 88, 0)
    img.save_jpg(os.path.join(TMP, 'sun_%d.jpg' % size), r['S'], 85, 0)
    return O, lay, r


def previews(lay, r, names=('a', 'b', 'm', 'p1', 'p2')):
    """The packed light on the real geometry, without any path tracing of light: shows leaks, seams and black spots"""
    objs = bake.preview(lay, r, (tuple(SUN), SUNC))
    look(names, 640, 360, 6, 'draft_')
    return objs


SCANS = [('tex', 'cliff_side', 'canyon rock'), ('tex', 'sandstone_cracks', 'paving, steps, vats, masonry'), ('tex', 'rock_05', 'pits and grain of the paving'),
         ('tex', 'rough_wood', 'all timber'), ('tex', 'red_plaster_weathered', 'mud plaster'), ('tex', 'clay_block_wall', 'cracks in the mud plaster'),
         ('tex', 'gravelly_sand', 'drifted sand'), ('tex', 'hessian_230', 'weave of canopies and hanging cloth'),
         ('hdri', SKY[0], 'clouds of the far picture, light of the sky')]


def licences():
    for kind, id, text in SCANS:
        getattr(ph, kind)(id, '2k' if kind == 'hdri' else '1k')
        ph.used_for(id, 'Saffron Works court: ' + text)
    ph._used['ma-shan-zheng'] = dict(asset='Ma Shan Zheng (typeface)', author='The MaShanZheng Project Authors', licence='SIL Open Font License 1.1', url='https://github.com/googlefonts/mashanzheng',
                                     used_for='Saffron Works court: outline of one character printed on a yellow cloth, drawn into a picture; the font itself is not shipped')
    ph.licence(os.path.join(GAME, 'docs', 'licences', 'saffron.json'))


LIMIT = 1.17 * 1048576
FILL = {'': 1.35, 'rock_e': 1.8, 'rock_ne': 1.5, 'rock_s': 1.5, 'house_core': 1.6, 'steps': 1.5, 'plat_sides': 1.6,   # the painting's shadows are full of reflected light
        'falls': (1.35, 1.65, 1.85), 'foam': (1.35, 1.65, 1.8), 'wheelwater': (1.35, 1.75, 2.5)}   # water shows more of the sky than of the red rock
FILL.update(('en%d%d' % (i, j), (6.0, 9.0, 11.0)) for i in range(3) for j in range(3))   # cloth in the niches: measured on its back, the lamp hangs before it


def export(lay, r):
    """scene.bin with everything but the rock, scene2.bin with the rock and whatever else keeps both below the limit"""
    parts.materials()                                        # colours changed after the bake count at once
    r = dict(r, L=lay.gain(r['L'], FILL), probes=np.asarray(r['probes']) * FILL[''])
    b = 'sub/foundry'
    env = json.loads(json.dumps(ENV))
    j = os.path.join(TMP, 'sky.json')
    sky = json.load(open(j)) if os.path.exists(j) else None
    every = lay.parts
    size = lambda p: len(p['pos']) // 3
    mats = {}
    for p in every:
        if p['kind'] == 'static':
            mats[p['mat']] = mats.get(p['mat'], 0) + size(p)
    total, second, n = sum(size(p) for p in every), [], 0
    for m in sorted(mats, key=lambda m: (m != 'cliff', -mats[m])):
        if n + mats[m] < total * 0.52:
            second.append(m)
            n += mats[m]
    if n < total * 0.35:
        second = ['cliff']
    lay.parts = [p for p in every if p['kind'] != 'static' or p['mat'] not in second]
    doc = bake.export('foundry', lay, r, env, macro=dict(img=b + '/macro.jpg', rect=parts.RECT), sky=sky,
                      lights=[dict(p=list(p), c=list(c), r=6.0, fl=0.25) for p, c, _ in LAMPS], glows=[dict(p=list(p), size=0.55, c=[1.0, 0.55, 0.2]) for p, c, _ in LAMPS],
                      pivots={'wheel': [-9.62, 4.02, -4.63]}, emit=EMIT, water=WATER, cells=2)
    w, used = sfa.Writer(), []
    meshes = bake.add_parts(w, [p for p in every if p['kind'] == 'static' and p['mat'] in second], used, cells=2)
    tex, md = bake.tex_doc(used)
    n2 = w.save(os.path.join(mat.OUT, b, 'scene2.bin'), dict(v=1, kind='scene', id='foundry', tex=tex, mats=md, meshes=meshes))
    lay.parts = every
    d = os.path.join(mat.OUT, b)
    n1 = os.path.getsize(os.path.join(d, 'scene.bin'))
    all_ = sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d))
    fs.log('scene.bin %d KB, scene2.bin %d KB (%s); %d + %d meshes; %d tris; folder %.3f MB' % (
        n1 // 1024, n2 // 1024, ', '.join(second), len(doc['meshes']) + sum(len(q['meshes']) for q in doc['dyn']), len(meshes), total, all_ / 1048576))
    if max(n1, n2) > LIMIT:
        fs.log('WARNING: a scene file is above its limit')
    licences()
    return doc


EMIT = [dict(kind='dust', rate=1.0), dict(kind='spray', p=[-10.55, 0.55, -3.55], r=0.7, rate=1.0), dict(kind='spray', p=[-13.0, 0.5, -4.6], r=0.9, rate=0.8), dict(kind='spray', p=[-13.7, 0.7, -5.2], r=0.8, rate=0.5), dict(kind='spray', p=[-15.9, 1.1, -5.1], r=1.1, rate=0.4),
        dict(kind='drip', p=[-9.62, 1.2, -4.63], r=2.4, rate=0.8), dict(kind='steam', p=[-3.44, 1.25, 6.44], r=0.8, rate=0.5), dict(kind='steam', p=[3.76, 1.25, -9.74], r=0.8, rate=0.5),
        dict(kind='steam', p=[4.23, 1.25, 4.14], r=0.8, rate=0.35), dict(kind='drip', p=[-1.1, 0.7, 1.4], r=1.4, rate=0.25)]
WATER = [dict(y=0.42, flow=[0.35, 0.0]), dict(y=0.90, flow=[0.5, 0.0]), dict(y=1.93, flow=[0.6, 0.0]), dict(y=3.08, flow=[0.6, 0.0]), dict(y=-0.30, flow=[0.45, 0.0])]


def main():
    a = [x for x in sys.argv[1:] if '=' not in x]
    kw = dict(x.split('=', 1) for x in sys.argv[1:] if '=' in x)
    mode = a[0] if a else 'look'
    sub = '_' + kw['parts'].replace(',', '_') if 'parts' in kw else ''
    blend = os.path.join(TMP, 'scene%s.blend' % sub)
    if mode == 'tiles':
        rend.reset()
        tiles.ensure(a[1:] or ['all'])
        tiles.sheet(os.path.join(TMP, 'tiles.jpg'))
    elif mode == 'build':
        rend.reset()
        tiles.ensure()
        build(kw['parts'].split(',') if 'parts' in kw else None)
        save(blend)
    elif mode == 'far':
        import saffron_far as far
        rend.reset()
        far.build()
        save(os.path.join(TMP, 'far.blend'))
    elif mode == 'sky':
        import saffron_far as far
        load(os.path.join(TMP, 'far.blend'))
        sky_light()
        s = far.panorama(B + 'sky.jpg', int(kw.get('w', 1024)), int(kw.get('spp', 8)), ENV['exposure'], SUN, q=int(kw.get('q', 82)), over=int(kw.get('over', 2)), keep=os.path.join(TMP, 'pano%s_%d' % (kw.get('w', '1024'), int(os.path.getmtime(os.path.join(TMP, 'far.blend'))))))
        json.dump(s, open(os.path.join(TMP, 'sky.json'), 'w'))
    elif mode == 'look':
        load(kw.get('file') or blend)
        sky_light()
        lamps()
        look(a[1:] or ['a', 'b', 'm', 'p1', 'p2'], int(kw.get('w', 640)), int(kw.get('h', 360)), int(kw.get('spp', 14)), kw.get('pre', 'look_'))
    elif mode == 'check':
        O = load(blend)
        check.solids(O, bake.blueprint('foundry'))
    elif mode == 'prep':
        prep()
    elif mode in ('bake', 'export', 'draft', 'final', 'preview'):
        size = int(kw.get('size', 1024 if mode == 'final' else 512))
        if mode == 'final':
            prep()
        if mode in ('export', 'preview'):
            O = load(kw.get('file') or os.path.join(TMP, 'scene_c.blend'))
            lay, r = fs.Lay(O, size), pickle.load(open(os.path.join(TMP, 'light_%d.pkl' % size), 'rb'))
        else:
            O, lay, r = light(size, int(kw.get('spp', 16 if size < 1024 else 110)), int(kw.get('sun', 6 if size < 1024 else 16)), kw.get('file'))
        if mode in ('export', 'draft', 'final'):
            export(lay, r)
        if mode == 'preview':
            previews(lay, r, a[1:] or ('a', 'b', 'm', 'p1', 'p2'))


if __name__ == '__main__':
    main()
