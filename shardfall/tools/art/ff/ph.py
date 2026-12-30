"""Poly Haven (CC0) scans: download, cache, licence log.

    ph.tex('slate_floor_02')             -> {'diff': path, 'nor': path, 'arm': path, 'disp': path, 'm': 2.0 (metres covered)}
    ph.hdri('snow_field_puresky', '2k')  -> path of the .hdr
    ph.model('rock_07', '1k')            -> path of the .gltf (textures beside it)
    ph.licence('path.json')              -> writes what was used in this run
"""
import tempfile
import json, os, subprocess, time

CACHE = os.environ.get('FF_PH', os.path.join(tempfile.gettempdir(), 'ph'))
AGENT = 'art-pipeline/1.0'
_used = {}


def _get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + '.part%d' % os.getpid()
    for i in range(4):
        r = subprocess.run(['curl', '-sS', '-f', '-L', '-A', AGENT, '--max-time', '170', '-o', tmp, url], capture_output=True, text=True)
        if r.returncode == 0:
            os.replace(tmp, path)
            return path
        time.sleep(1.5 * (i + 1))
    raise RuntimeError('download failed: %s: %s' % (url, r.stderr.strip()[:200]))


def _json(kind, id):
    return json.load(open(_get('https://api.polyhaven.com/%s/%s' % (kind, id), '%s/api/%s_%s.json' % (CACHE, kind, id))))


def _log(id, what):
    info = _json('info', id)
    _used[id] = {'asset': '%s (Poly Haven %s)' % (info.get('name', id), what), 'author': ', '.join(info.get('authors', {}).keys()),
                 'licence': 'CC0 1.0', 'url': 'https://polyhaven.com/a/' + id, 'used_for': ''}
    return info


def tex(id, res='1k'):
    f = _json('files', id)
    info = _log(id, 'texture')
    out = {'m': info.get('dimensions', [2000, 2000])[0] / 1000.0}
    for key, name in (('diff', ('Diffuse', 'diffuse', 'col_01', 'Color')), ('nor', ('nor_gl',)), ('arm', ('arm',)), ('disp', ('Displacement',)), ('rough', ('Rough',)), ('ao', ('AO',))):
        for n in name:
            if n in f:
                r = res if res in f[n] else sorted(f[n].keys())[0]
                fmt = 'jpg' if 'jpg' in f[n][r] else sorted(f[n][r].keys())[0]
                u = f[n][r][fmt]['url']
                out[key] = _get(u, '%s/tex/%s/%s' % (CACHE, id, u.split('/')[-1]))
                break
    return out


def hdri(id, res='1k'):
    f = _json('files', id)
    _log(id, 'HDRI')
    u = f['hdri'][res]['hdr']['url']
    return _get(u, '%s/hdri/%s' % (CACHE, u.split('/')[-1]))


def model(id, res='1k'):
    f = _json('files', id)
    _log(id, 'model')
    g = f['gltf'][res]['gltf']
    d = '%s/model/%s_%s' % (CACHE, id, res)
    for rel, inc in g.get('include', {}).items():
        _get(inc['url'], os.path.join(d, rel))
    return _get(g['url'], os.path.join(d, g['url'].split('/')[-1]))


def used_for(id, text):
    if id in _used:
        _used[id]['used_for'] = text


def licence(path):
    """Merge this run's downloads into a licence inventory file."""
    old = json.load(open(path)) if os.path.exists(path) else []
    rows = {r['url']: r for r in old}
    for r in _used.values():
        if r['url'] in rows and not r['used_for']:
            r['used_for'] = rows[r['url']].get('used_for', '')
        rows[r['url']] = r
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    json.dump([rows[k] for k in sorted(rows)], open(path, 'w'), indent=1, ensure_ascii=False)
