"""Pictures of the exported files for checks: couriers in poses, in the light of the three courts, first-person arms with a handle in the hand.

    python looks.py courier <ibis|hart> <name> [preset] [pose] [light] [spp]
    python looks.py arms    <ibis|hart> <name> [grip] [light] [spp]
    python looks.py sheet   <ibis|hart> <name> [light] [spp]          all test poses
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if __name__ == '__main__':
    sys.path[0] = os.path.dirname(HERE)
import numpy as np                                                                       # noqa: E402
import couriers                                                                          # noqa: E402,F401  (sets the folders)
from cour import native, pose, strips                                                    # noqa: E402
from ff import gear, geo, img, mat, rend                                                 # noqa: E402

LOOK = os.path.join(native.TMP, 'look')
PRE = dict(full=dict(views=((25, 6), (-60, 6), (180, 6)), center=(0, 1.0, 0), size=1.78, w=460, h=800), head=dict(views=((25, 4), (-70, 4), (180, 8)), center=(0, 1.70, 0), size=.60, w=520, h=520),
           torso=dict(views=((20, 4), (-50, 6), (180, 6)), center=(0, 1.25, 0), size=.80, w=520, h=560), legs=dict(views=((20, 4), (-70, 6), (180, 6)), center=(0, .62, 0), size=.86, w=520, h=560),
           feet=dict(views=((35, 12), (-60, 12), (180, 10)), center=(0, .20, 0), size=.44, w=520, h=400), front=dict(views=((12, 4),), center=(0, 1.0, 0), size=1.80, w=760, h=1300),
           pair=dict(views=((14, 5), (166, 8)), center=(0, 1.0, 0), size=1.80, w=620, h=900), paint=dict(views=((10, -2),), center=(0, 1.02, 0), size=1.98, w=760, h=900),
           big=dict(views=((10, -2),), center=(0, 1.02, 0), size=1.98, w=1040, h=1240), back=dict(views=((190, 6),), center=(0, 1.0, 0), size=1.90, w=700, h=900),
           paintup=dict(views=((10, -1),), center=(0, 1.50, 0), size=.95, w=900, h=900), paintlow=dict(views=((10, -1),), center=(0, .55, 0), size=1.05, w=900, h=900))
# towards the sun, its colour, colour of the sky, ground, exposure, lamps
COURT = dict(snow=((-.55, .62, -.62), (3.5, 3.1, 2.6), (.52, .66, .92), (.78, .80, .84), .62, ()),
             canyon=((.72, .42, -.55), (3.7, 2.35, 1.30), (.42, .46, .56), (.46, .28, .15), .80, ()),
             studio=((.62, .74, -.70), (2.9, 2.70, 2.50), (.085, .088, .100), (.045, .045, .050), 1.0, (((-1.9, 2.3, 1.3), (1.7, 1.45, 1.25)), ((2.3, 1.5, 1.3), (.75, .72, .75)), ((-2.6, 1.2, -1.6), (.32, .33, .38)))),
             moon=((-.60, .70, .30), (.18, .24, .40), (.020, .028, .055), (.045, .045, .055), 4.2, (((1.5, 1.5, -1.3), (.32, .145, .045)), ((-1.8, .5, 1.4), (.07, .028, .13)))))

# free tails for the pictures: path from the socket, how far the cloth is turned out of the picture (deg), width
TAILS = dict(ibis=[([(0, 0, 0), (.07, .0, .05), (.17, -.07, .07), (.29, -.20, .03), (.42, -.36, .08), (.55, -.50, .02), (.70, -.62, .07), (.86, -.72, .02)], (60, 45, 25, -12, 18, -24, 14, -10), (.06, .11, .17, .21, .23, .24, .24, .22)),
                   ([(0, 0, 0), (.00, -.07, .06), (.03, -.20, .10), (.10, -.35, .08), (.19, -.49, .13), (.26, -.65, .08), (.36, -.80, .12), (.45, -.95, .09)], (-50, -35, -15, 20, -18, 25, -10, 15), (.06, .11, .17, .21, .23, .24, .24, .22))],
             hart=[([(0, 0, 0), (-.08, -.03, .04), (-.20, -.06, .06), (-.36, -.055, .02), (-.52, -.03, .06), (-.70, -.06, .02), (-.88, -.11, .06), (-1.04, -.10, .02)], (40, 25, 10, -18, 16, -22, 12, -8), (.05, .08, .12, .155, .17, .17, .17, .15)),
                   ([(0, 0, 0), (-.07, -.07, .05), (-.18, -.16, .08), (-.32, -.25, .05), (-.45, -.36, .09), (-.55, -.50, .05), (-.64, -.62, .08), (-.76, -.70, .05)], (-40, -25, -8, 20, -16, 22, -12, 8), (.05, .08, .12, .155, .17, .17, .17, .15))])


def tails(who, skin, turns=None, root=(0, 0, 0)):
    """The two free tails as strips that blow to the side"""
    base = 'sub/core/scarf_' + who
    if not os.path.exists(os.path.join(mat.OUT, base + '_a.jpg')):
        return
    m = mat.make('tail', base, rough=(1.0, 0.0), two=1)
    R, P = skin.world(turns, root)
    for i, (path, tilt, wd) in enumerate(TAILS[who]):
        q = skin.doc['sock']['scarf' + 'AB'[i]]
        o = R[q['j']] @ (np.array(q['p']) - skin.pos[q['j']]) + P[q['j']]
        V, F, uv, _ = strips.ribbon(np.array(path) + o, tilt, wd)
        geo.mesh('tail%d' % i, V, F, m, uv=uv[F], smooth=180)


def ground(color):
    m = mat.make('ground', None, tint=color, rough=(0, .85))
    n = 24
    x, z = np.meshgrid(np.linspace(-6, 6, n), np.linspace(-6, 6, n))
    V = np.stack([x.ravel(), 0 * x.ravel(), z.ravel()], 1)
    i = np.arange((n - 1) * n).reshape(-1, n)[:, :-1].ravel()
    geo.mesh('ground', V, np.concatenate([np.stack([i, i + n, i + 1], 1), np.stack([i + 1, i + n, i + n + 1], 1)]), m)


def backdrop(z=3.4, tint=(.0095, .0090, .0105)):
    """Dark wall behind the figure that only the camera sees"""
    m = mat.make('backdrop', None, tint=tint, rough=(0, .95))
    geo.mesh('backdrop', np.array([(-9, -3, z), (9, -3, z), (9, 9, z), (-9, 9, z)], float), np.array([(0, 2, 1), (0, 3, 2)]), m)
    import bpy
    o = bpy.data.objects['backdrop']
    o.visible_diffuse = o.visible_glossy = o.visible_shadow = False


def court(name, floor=True):
    d, sun, sky, gr, ex, lamps = COURT[name]
    rend.world_color(sky, 1.0)
    rend.sun(d, sun, 16 if name == 'studio' else .53)                                    # the line-up is lit by a large soft lamp
    for p, c in lamps:
        rend.lamp(p, c, .08)
    if floor:
        ground(gr)
    return ex


def shots(path, cams, w, h, spp, exposure, fov=28):
    import bpy
    from PIL import Image
    ims = []
    for eye, to in cams:
        cam = rend.camera(eye, to, fov)
        f = rend.frame(w, h, spp)
        ims.append(Image.fromarray((img.display(f['rgb'], exposure) * 255).astype(np.uint8)))
        bpy.data.objects.remove(cam)
    o = Image.new('RGB', (w * len(ims), h))
    for i, m in enumerate(ims):
        o.paste(m, (w * i, 0))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    o.save(path, quality=90)
    return path


def courier(who, name, preset='full', stance=None, light=None, spp=14, exposure=1.25, tail=True, **kw):
    rend.reset()
    s = pose.Skin(os.path.join(mat.OUT, 'sub/core/%s.bin' % who))
    p = pose.poses(s)[stance] if stance else pose.Poser(s)
    V, N = s.pose(p.t, p.root)
    if stance and abs(V[:, 1].min()) < .06:                                              # both soles on the ground
        p.root = np.asarray(p.root, float) - (0, V[:, 1].min(), 0)
        V, N = s.pose(p.t, p.root)
    pose.blender(s, V, N)
    if tail:
        tails(who, s, p.t, p.root)
    k = dict(PRE[preset], **kw)
    c = np.array(k['center'], float)
    if stance and preset in ('full', 'pair'):
        c = np.array([(V[:, 0].min() + V[:, 0].max()) / 2, (V[:, 1].min() + V[:, 1].max()) / 2, (V[:, 2].min() + V[:, 2].max()) / 2])
        k['size'] = max(1.5, np.ptp(V[:, 1]) * 1.05)
    f = os.path.join(LOOK, name + '.jpg')
    if not light:
        return gear.studio(f, c, k['size'], views=k['views'], w=k['w'], h=k['h'], spp=spp, exposure=exposure)
    ex = court(light)
    if light == 'studio' and all(abs(y) < 40 for y, _ in k['views']):
        backdrop()
    cams = []
    for y, e in k['views']:
        a, b = math.radians(y), math.radians(e)
        d = np.array([-math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)])
        cams.append((c + d * k['size'] * 2.6, c))
    return shots(f, cams, k['w'], k['h'], spp, ex)


def sheet(who, name, light='snow', spp=8, w=300, h=390, only=''):
    """All test poses from two sides, the robe moved by the game's own cloth (js/cloth.js) if it is there"""
    from PIL import Image
    s = pose.Skin(os.path.join(mat.OUT, 'sub/core/%s.bin' % who))
    ps = {k: v for k, v in pose.poses(s).items() if k[-2:] != '05' and (not only or k in only.split(','))}
    js = os.environ.get('COURIERS_CLOTH') or os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(HERE))), 'minigame/js/cloth.js')
    if os.path.exists(js):
        pose.drape(ps, js, back=s.doc.get('scarf', {}).get('back'))
    ims = []
    for k, p in ps.items():
        rend.reset()
        V, N = s.pose(p.t, p.root)
        if abs(V[:, 1].min()) < .12:
            p.root = np.asarray(p.root, float) - (0, V[:, 1].min(), 0)
            V, N = s.pose(p.t, p.root)
        pose.blender(s, V, N)
        tails(who, s, p.t, p.root)
        ex = court(light)
        lo, hi = V.min(0), V.max(0)
        c = (lo + hi) / 2
        z = max(1.25, np.ptp(V[:, 1]) * 1.12, np.ptp(V[:, 0]) * 1.12 * h / w)
        cams = []
        for y, e in ((28, 7), (212, 9)):
            a, b = math.radians(y), math.radians(e)
            cams.append((c + np.array([-math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)]) * z * 2.35, c))
        f = shots(os.path.join(LOOK, '%s_%s.jpg' % (name, k)), cams, w, h, spp, ex)
        ims.append(Image.open(f).convert('RGB'))
        print(k, flush=True)
    n = 4
    r = (len(ims) + n - 1) // n
    o = Image.new('RGB', (n * w * 2, r * h))
    for i, m in enumerate(ims):
        o.paste(m, (i % n * w * 2, i // n * h))
    o.save(os.path.join(LOOK, name + '.jpg'), quality=88)
    return os.path.join(LOOK, name + '.jpg')


def arms(who, name, grip='handle', light='snow', spp=20, w=960, h=540, fov=55, near=0):
    """Both arms as the player sees them, a bamboo handle in each hand"""
    rend.reset()
    s = pose.Skin(os.path.join(mat.OUT, 'sub/arms/hands_%s.bin' % who))
    from scipy.spatial.transform import Rotation
    t, root = {j: Rotation.from_quat(q).as_matrix() for j, q in s.doc['grips'][grip].items()}, {}
    ex = court(light, False)
    p = pose.Poser(s)
    p.t = t
    p.root = root
    # both arms come from below: right hand nearer, left hand further forward
    for sd, wrist, elbow in (('R', (.115, -.150, -.40), (.215, -.300, -.19)), ('L', (-.075, -.135, -.52), (-.205, -.300, -.33))):
        root['fore' + sd] = np.array(elbow) - s.pos[s.names.index('fore' + sd)]
        p.at('fore' + sd, np.array(wrist) - np.array(elbow))
        p.hold('hand' + sd, pose.rot('y', 8 if sd == 'R' else -10) @ pose.rot('x', -2))
    V, N = s.pose(t, root)
    pose.blender(s, V, N)
    R, P = s.world(t, root)
    if grip in ('thin', 'handle', 'thick', 'pistol'):
        from .surf import tube
        r = dict(thin=.012, thick=.024).get(grip, .017)
        mt = mat.make('handle', None, tint=(.23, .035, .026), rough=(0, .45))
        for sd in 'LR':
            q = s.doc['sock']['grip' + sd]
            j = q['j']
            c = R[j] @ (np.array(q['p']) - s.pos[j]) + P[j]
            a = R[j] @ np.array([0, .97, -.24])
            m = tube(c + np.outer(np.linspace(-.075, .075, 10), a), r, 24, 'x')
            geo.mesh('handle' + sd, m.V, m.F, mt, smooth=60)
    if near:                                                                             # close-up of both hands
        cams, fov = [((0, 0, 0), (.015, -.150, -.46))], 34
    else:
        cams = [((0, 0, 0), (0, -.10, -1.0))]
    return shots(os.path.join(LOOK, name + '.jpg'), cams, w, h, spp, ex, fov)


def number(x):
    try:
        return int(x)
    except ValueError:
        try:
            return float(x)
        except ValueError:
            return x


if __name__ == '__main__':
    from cour import looks as me                                                         # the package version, so that relative imports work
    a = [number(x) for x in sys.argv[1:]]
    kw = {x.split('=')[0]: number(x.split('=')[1]) for x in a if isinstance(x, str) and '=' in x}
    a = [x for x in a if not (isinstance(x, str) and '=' in x)]
    print(dict(courier=me.courier, arms=me.arms, sheet=me.sheet)[a[0]](a[1], a[2], *a[3:], **kw))
