"""Export of node-animated models (weapons, props) and skinned couriers, and a small photo studio to judge them.

Model space: origin where the right hand holds the piece (props: their natural centre or foot), -z forward, +y up, metres.
"""
import math, os
import numpy as np
import bpy
from mathutils import Matrix, Quaternion, Vector
from . import bake, geo, img, mat, rend, sfa

JOINTS = ('hips spine chest neck head clavL armL foreL handL clavR armR foreR handR thighL shinL footL toeL thighR shinR footR toeR '
          'skF skB skL skR skF2 skB2 skL2 skR2').split()
HAND_JOINTS = [j + s for s in 'LR' for j in 'fore hand th1 th2 th3 in1 in2 in3 mi1 mi2 ri1 ri2 pi1 pi2'.split()]


def quat(axis, deg):
    """Rotation about a game axis as [x, y, z, w]"""
    a = np.asarray(axis, float)
    a = a / np.linalg.norm(a) * math.sin(math.radians(deg) / 2)
    return [float(a[0]), float(a[1]), float(a[2]), math.cos(math.radians(deg) / 2)]


def _arrays(objs, unique_tangents):
    from . import hilo
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for o in objs:
        fs = bake._faces(o, dg)
        use = unique_tangents and len(fs) == 1 and all(len(p.vertices) == 3 for p in o.data.polygons) and not o.modifiers
        for f in fs:
            f['tan'] = hilo.tangents(o) if use and len(o.data.loop_triangles or o.data.polygons) * 3 >= 0 else None
            if f['tan'] is None or len(f['tan']) != len(f['pos']):
                f['tan'] = bake.tangents(f['pos'], f['nrm'], f['uv'])
            out.append(f)
    return out


def _pack(w, mats, parts, pivot, name):
    by, out = {}, []
    for p in parts:
        if p['mat'] not in mats:
            mats.append(p['mat'])
        by.setdefault(p['mat'], []).append(p)
    for m, ps in by.items():
        c = {k: np.concatenate([p[k] for p in ps]) for k in ('pos', 'nrm', 'uv', 'tint', 'tan', 'wind')}
        out += sfa.add_mesh(w, mats.index(m), np.arange(len(c['pos'])).reshape(-1, 3), c['pos'] - pivot, c['nrm'], c['tan'], c['uv'], None, np.clip(c['tint'], 0, 1),
                            extra=c['wind'] if c['wind'].any() else None, name=name)
    return out


def export_models(path, models, extra=None):
    """models = {Name: {'nodes': [dict(name, parent (name or None), pivot (x, y, z) in model space, objs [Blender objects in rest pose, model space], rot optional quaternion)],
                        'clips': {Clip: {'dur': s, 'tr': [(node name, 't' | 'r' | 's', times, values)]}}, 'sock': [node names] }}
    Track values: 't' = offset from the rest position (m), 'r' = quaternion [x, y, z, w] turning around the pivot, 's' = scale.
    Every material used must have been made with gear=1. path is relative to mat.OUT."""
    w, mats, doc = sfa.Writer(), [], {}
    for name, d in models.items():
        idx = {n['name']: i for i, n in enumerate(d['nodes'])}
        nodes = []
        for n in d['nodes']:
            pv = np.asarray(n.get('pivot', (0, 0, 0)), float)
            pa = idx[n['parent']] if n.get('parent') else -1
            base = np.asarray(d['nodes'][pa].get('pivot', (0, 0, 0)), float) if pa >= 0 else np.zeros(3)
            assert pa < len(nodes), 'parents first: ' + n['name']
            objs = n.get('objs', [])
            nodes.append({'name': n['name'], 'p': pa, 't': [round(float(x), 5) for x in pv - base], 'r': [round(float(x), 5) for x in n.get('rot', (0, 0, 0, 1))],
                          's': [1, 1, 1], 'm': _pack(w, mats, _arrays(objs, True), pv, name + '.' + n['name']) if objs else []})
        clips = {}
        for c, k in d.get('clips', {}).items():
            tr = []
            for node, kind, t, v in k['tr']:
                v = np.asarray(v, np.float32).reshape(len(t), -1)
                if kind == 't':
                    v = v + np.asarray(nodes[idx[node]]['t'], np.float32)
                if kind == 'r':
                    v = v / np.linalg.norm(v, axis=1, keepdims=True)
                    for i in range(1, len(v)):
                        if (v[i] * v[i - 1]).sum() < 0:
                            v[i] = -v[i]
                tr.append({'n': idx[node], 'k': kind, 't': w.add(np.asarray(t, np.float32), 'f32'), 'v': w.add(v, 'f32')})
            clips[c] = {'dur': k['dur'], 'tr': tr}
        doc[name] = {'nodes': nodes, 'clips': clips, 'sock': {s: idx[s] for s in d.get('sock', [])}}
    tex, md = bake.tex_doc(mats)
    out = {'v': 1, 'kind': 'models', 'tex': tex, 'mats': md, 'meshes': [], 'models': doc}
    out.update(extra or {})
    p = os.path.join(mat.OUT, path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    w.save(p, out)
    for name, d in doc.items():
        print('[gear] %-12s %6d tris, %d nodes, clips %s' % (name, sum(m['ni'] // 3 for n in d['nodes'] for m in n['m']), len(d['nodes']), ', '.join(d['clips'])))
    print('[gear] %s %.0f KB, pictures %.0f KB' % (path, os.path.getsize(p) / 1024, sum(os.path.getsize(os.path.join(mat.OUT, t)) for t in tex) / 1024))
    return out


def export_skin(path, objs, names, parent, pos, sock=None, extra=None):
    """Skinned model. objs carry vertex groups named like the joints. pos = joint positions in the bind pose (game coordinates, model space),
    parent = index per joint (-1 for the root). At most 4 weights per vertex are kept. Materials with gear=1."""
    w, mats, out = sfa.Writer(), [], []
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        nv = len(me.vertices)
        W = np.zeros((nv, len(names)), np.float32)
        gi = {g.index: names.index(g.name) for g in o.vertex_groups if g.name in names}
        for v in me.vertices:
            for g in v.groups:
                if g.group in gi:
                    W[v.index, gi[g.group]] += g.weight
        me.calc_loop_triangles()
        vi = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', vi)
        ev.to_mesh_clear()
        s = W.sum(1)
        if (s < 1e-4).any():
            raise RuntimeError('%s: %d vertices without weights' % (o.name, int((s < 1e-4).sum())))
        J = np.argsort(-W, 1)[:, :4]
        K = np.take_along_axis(W, J, 1)
        K /= K.sum(1, keepdims=True)
        fs = _arrays([o], True)
        # corner -> vertex through positions (same evaluated mesh, same order of loop triangles)
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        li = np.empty(len(me.loop_triangles) * 3, np.int32)
        me.loop_triangles.foreach_get('loops', li)
        mi = np.empty(len(me.loop_triangles), np.int32)
        me.loop_triangles.foreach_get('material_index', mi)
        co = np.empty(nv * 3, np.float32)
        me.vertices.foreach_get('co', co)
        ev.to_mesh_clear()
        co = co.reshape(-1, 3)
        tri = vi[li].reshape(-1, 3)
        a, b, c = co[tri[:, 0]], co[tri[:, 1]], co[tri[:, 2]]
        keep = np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-10
        for f, k in zip(fs, np.unique(mi)):
            v = tri[(mi == k) & keep].ravel()
            if len(v) != len(f['pos']):
                raise RuntimeError('%s: corner count mismatch' % o.name)
            if f['mat'] not in mats:
                mats.append(f['mat'])
            out += sfa.add_mesh(w, mats.index(f['mat']), np.arange(len(v)).reshape(-1, 3), f['pos'], f['nrm'], f['tan'], f['uv'], None, np.clip(f['tint'], 0, 1),
                                joints=J[v], weights=K[v], name=o.name)
    tex, md = bake.tex_doc(mats)
    doc = {'v': 1, 'kind': 'skin', 'tex': tex, 'mats': md, 'skel': {'names': list(names), 'parent': [int(p) for p in parent], 'pos': [[round(float(x), 5) for x in p] for p in pos]},
           'meshes': out, 'sock': sock or {}}
    doc.update(extra or {})
    p = os.path.join(mat.OUT, path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    w.save(p, doc)
    print('[gear] %s %.0f KB, %d tris, pictures %.0f KB' % (path, os.path.getsize(p) / 1024, sum(m['ni'] // 3 for m in out), sum(os.path.getsize(os.path.join(mat.OUT, t)) for t in tex) / 1024))
    return doc


def studio(path, center, size, views=((35, 12), (-60, 20), (180, 10)), w=640, h=420, spp=32, exposure=1.0, back=(0.32, 0.3, 0.28)):
    """Neutral three-light photo of whatever is in the scene: one picture per (yaw, elevation in degrees), side by side."""
    from PIL import Image
    tmp = [rend.world_color(back, 0.55)]
    L = []
    c = np.asarray(center, float)
    for d, e, s in (((-1.2, 1.6, -1.0), 5.0, 0.8), ((1.6, 0.6, -0.6), 1.6, 1.4), ((0.4, 1.2, 1.8), 3.2, 0.6)):
        l = bpy.data.lights.new('Studio', 'AREA')
        l.size = s * size * 1.2
        l.energy = e * size * size * 14
        o = bpy.data.objects.new('Studio', l)
        o.location = rend.G(*(c + np.array(d) * size * 1.6))
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = (rend.G(*c) - o.location).to_track_quat('-Z', 'Y')
        bpy.context.scene.collection.objects.link(o)
        L.append(o)
    ims = []
    for y, e in views:
        a, b = math.radians(y), math.radians(e)
        d = np.array([-math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)])
        cam = rend.camera(c + d * size * 2.6, c, 28)
        f = rend.frame(w, h, spp)
        ims.append(Image.fromarray((img.display(f['rgb'], exposure) * 255).astype(np.uint8)))
        bpy.data.objects.remove(cam)
    r = Image.new('RGB', (w * len(ims), h))
    for i, m in enumerate(ims):
        r.paste(m, (w * i, 0))
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    r.save(path, quality=90)
    for o in L:
        bpy.data.objects.remove(o)
    return path
