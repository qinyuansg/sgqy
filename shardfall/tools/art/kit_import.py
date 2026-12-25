"""
Direct conversion of the Foldfire kit GLBs into the game's SFA format (vertex colours, node
hierarchy and animation clips kept). Pure numpy: used for first integration and as a reference.

    python3 kit_import.py <Foldfire folder> <out folder>
"""
import json
import os
import struct
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ff import sfa  # noqa: E402

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Glb:
    def __init__(self, path):
        b = open(path, 'rb').read()
        n = struct.unpack('<I', b[12:16])[0]
        self.j = json.loads(b[20:20 + n])
        self.b = b[20 + n + 8:]

    def acc(self, i):
        a = self.j['accessors'][i]
        v = self.j['bufferViews'][a['bufferView']]
        t = np.dtype(CT[a['componentType']])
        c = NC[a['type']]
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        st = v.get('byteStride') or t.itemsize * c
        raw = np.frombuffer(self.b, np.uint8, (a['count'] - 1) * st + t.itemsize * c, off)
        idx = np.arange(a['count'])[:, None] * st + np.arange(t.itemsize * c)[None]
        x = np.frombuffer(raw[idx].tobytes(), t).reshape(a['count'], c)
        if a.get('normalized'):
            x = x.astype(np.float64) / np.iinfo(t).max
        return x


def mat_of(m):
    p = m.get('pbrMetallicRoughness', {})
    e = m.get('emissiveFactor', [0, 0, 0])
    return {'name': m.get('name', ''), 'sh': 'std', 'rough': [0, p.get('roughnessFactor', 1)],
            'metal': p.get('metallicFactor', 1), 'tint': (p.get('baseColorFactor') or [1, 1, 1, 1])[:3],
            'em': e, 'two': 1 if m.get('doubleSided') else 0}


def add_glb_meshes(w, g, mats, mat_index):
    """Store every mesh of a GLB; returns {gltf mesh index: [our mesh indices]} plus descriptors."""
    out, table = [], {}
    for mi, m in enumerate(g.j.get('meshes', [])):
        table[mi] = []
        for p in m['primitives']:
            at = p['attributes']
            pos = g.acc(at['POSITION']).astype(np.float64)
            nrm = g.acc(at['NORMAL']).astype(np.float64)
            uv = g.acc(at['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in at else np.zeros((len(pos), 2))
            uv = np.stack([uv[:, 0], 1 - uv[:, 1]], 1)
            col = g.acc(at['COLOR_0']).astype(np.float64) if 'COLOR_0' in at else np.ones((len(pos), 4))
            if col.shape[1] == 3:
                col = np.concatenate([col, np.ones((len(col), 1))], 1)
            col[:, :3] = np.sqrt(np.clip(col[:, :3], 0, 1))
            tri = g.acc(p['indices']).reshape(-1, 3).astype(np.int64)
            gm = g.j['materials'][p.get('material', 0)]
            key = gm.get('name', '') + str(sorted(mat_of(gm).items(), key=str))
            if key not in mat_index:
                mat_index[key] = len(mats); mats.append(mat_of(gm))
            ds = sfa.add_mesh(w, mat_index[key], tri, pos, nrm, None, uv, None, col, name=m.get('name', ''))
            table[mi] += [len(out) + k for k in range(len(ds))]
            out += ds
    return out, table


def model(w, g, base, mats, mat_index):
    """Nodes, clips and sockets of one GLB as a model entry; mesh indices are offset by base."""
    descs, table = add_glb_meshes(w, g, mats, mat_index)
    nodes, parent = [], {}
    for i, n in enumerate(g.j['nodes']):
        for c in n.get('children', []):
            parent[c] = i
    order = []

    def visit(i):
        order.append(i)
        for c in g.j['nodes'][i].get('children', []):
            visit(c)
    for i in range(len(g.j['nodes'])):
        if i not in parent:
            visit(i)
    new = {o: k for k, o in enumerate(order)}
    for o in order:
        n = g.j['nodes'][o]
        nodes.append({'name': n.get('name', ''), 'p': new[parent[o]] if o in parent else -1,
                      't': [round(x, 5) for x in n.get('translation', [0, 0, 0])],
                      'r': [round(x, 6) for x in n.get('rotation', [0, 0, 0, 1])],
                      's': [round(x, 5) for x in n.get('scale', [1, 1, 1])],
                      'm': [base + k for k in table.get(n['mesh'], [])] if 'mesh' in n else []})
    clips = {}
    for a in g.j.get('animations', []):
        tr, dur = [], 0
        for c in a['channels']:
            s = a['samplers'][c['sampler']]
            t = g.acc(s['input']).reshape(-1)
            v = g.acc(s['output'])
            dur = max(dur, float(t.max()))
            tr.append({'n': new[c['target']['node']], 'k': {'translation': 't', 'rotation': 'r', 'scale': 's'}[c['target']['path']],
                       't': w.add(t, 'f32'), 'v': w.add(v, 'f32')})
        clips[a['name']] = {'dur': round(dur, 4), 'tr': tr}
    sock = {}                                       # socket name -> node index (follows the clips)
    for i, n in enumerate(nodes):
        if not n['m'] and n['name'] in ('Muzzle', 'Support', 'Sight', 'GuardCentre', 'Target', 'RibbonStart', 'Grip.R', 'Grip.L', 'Eyes'):
            sock[n['name']] = i
    return descs, {'nodes': nodes, 'clips': clips, 'sock': sock}


def pack_models(out, items):
    w, mats, index, meshes, models = sfa.Writer(), [], {}, [], {}
    for name, path in items:
        d, m = model(w, Glb(path), len(meshes), mats, index)
        meshes += d
        models[name] = m
    return w.save(out, {'v': 1, 'kind': 'models', 'tex': [], 'mats': mats, 'meshes': meshes, 'models': models})


def main():
    kit, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    A, F, P, V = (os.path.join(kit, d) for d in ('armory', 'fx', 'props', 'avatars'))
    for lid, name in (('court', '01_WhitebellPass'), ('foundry', '02_SaffronWorks'), ('hollow', '03_MoonfallOrchard')):
        w, mats, index = sfa.Writer(), [], {}
        g = Glb(os.path.join(kit, 'levels', name + '.glb'))
        meshes, _ = add_glb_meshes(w, g, mats, index)
        n = w.save(os.path.join(out, 'kit_%s.bin' % lid), {'v': 1, 'kind': 'scene', 'id': lid, 'tex': [], 'mats': mats, 'meshes': meshes})
        print(lid, n, 'bytes', sum(m['ni'] for m in meshes) // 3, 'tris', len(meshes), 'meshes')
    n = pack_models(os.path.join(out, 'kit_models.bin'),
                    [(k, os.path.join(A, k + '.glb')) for k in ('Sunspindle', 'Bellmouth', 'GaleFan', 'Inkneedle')] +
                    [(k, os.path.join(F, k + '.glb')) for k in ('PaperCrane', 'SunDart', 'PaperBurst')] +
                    [('Bell', os.path.join(P, 'Bell.glb'))])
    print('models', n)
    n = pack_models(os.path.join(out, 'kit_avatars.bin'), [(k, os.path.join(V, k + '.glb')) for k in ('Ibis', 'Hart')])
    print('avatars', n)


if __name__ == '__main__':
    main()
