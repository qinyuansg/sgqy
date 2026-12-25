"""Materials: one call defines both the Blender material (for previews, bounce light) and the game material.

    mat.OUT = '<GAME>/minigame'                       folder that holds the picture files
    m = mat.make('slate', 'sub/court/slate', tint=(1, 1, 1), rough=(1, 0), top=('sub/court/snow', 0.5, 1.0), wet=1)

The first argument is unique per file; the second is the base path of the pictures (<base>_a.jpg, <base>_n.jpg) or None
for a plain colour. See CONTRACT section 5 for the meaning of every field.
"""
import os
import bpy

OUT = '.'
REG = {}            # name -> game material (dict with file names; the exporter turns them into indices)


def _img(path, data):
    p = os.path.join(OUT, path)
    im = bpy.data.images.load(p, check_existing=True)
    im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    return im


def make(name, base=None, tint=(1, 1, 1), rough=(1.0, 0.0), metal=0.0, em=(0, 0, 0), top=None, sh='std', two=0, gear=0, wet=0.0, wind=0.0,
         cut=0.5, trans=0.0, bump=1.0, macro=None):
    """tint = linear rgb. top = (base path, uv scale, amount). trans = share of light passing through (cloth, petals, paper).
    macro = (picture, [x0, z0, x1, z1]) shows the floor masks (R water, G snow/sand/petals, B dirt) in Blender previews; the game applies them
    to every material with wet > 0. Save the mask picture before calling make()."""
    g = {'name': name, 'sh': sh, 'a': base + '_a.jpg' if base else None, 'n': base + '_n.jpg' if base else None, 'tint': [round(float(c), 4) for c in tint],
         'rough': [round(float(rough[0]), 3), round(float(rough[1]), 3)], 'metal': round(float(metal), 3), 'em': [round(float(c), 4) for c in em],
         'two': int(two), 'gear': int(gear), 'wet': wet, 'wind': wind, 'cut': cut, 'trans': trans}
    if top:
        g['top'] = {'a': top[0] + '_a.jpg', 'n': top[0] + '_n.jpg', 's': top[1], 'amt': top[2]}
    REG[name] = g

    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    out = N('ShaderNodeOutputMaterial')
    bs = N('ShaderNodeBsdfPrincipled')
    L(bs.outputs[0], out.inputs[0])

    def math_(op, a, b, c=None, clamp=False):
        n = N('ShaderNodeMath')
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[0]

    def mixc(kind, f, a, b):
        n = N('ShaderNodeMix')
        n.data_type = 'RGBA'
        n.blend_type = kind
        n.clamp_result = False
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            elif isinstance(v, tuple):
                n.inputs[i].default_value = (*v, 1)[:4]
            else:
                L(v, n.inputs[i])
        return n.outputs[2]

    def picture(path, data, scale=1.0):
        uv = N('ShaderNodeUVMap')
        uv.uv_map = 'UV'
        src = uv.outputs[0]
        if scale != 1.0:
            v = N('ShaderNodeVectorMath')
            v.operation = 'SCALE'
            v.inputs['Scale'].default_value = scale
            L(src, v.inputs[0])
            src = v.outputs[0]
        t = N('ShaderNodeTexImage')
        t.image = _img(path, data)
        L(src, t.inputs[0])
        return t.outputs[0], t.outputs[1]

    def packed(path, scale=1.0):
        """normal + roughness from the packed picture"""
        c, _ = picture(path, True, scale)
        s = N('ShaderNodeSeparateColor')
        L(c, s.inputs[0])
        x, y = math_('MULTIPLY_ADD', s.outputs[0], 2.0, -1.0), math_('MULTIPLY_ADD', s.outputs[1], 2.0, -1.0)
        z2 = math_('SUBTRACT', math_('SUBTRACT', 1.0, math_('MULTIPLY', x, x)), math_('MULTIPLY', y, y), clamp=True)
        z = math_('SQRT', z2, None)
        cb = N('ShaderNodeCombineColor')
        L(s.outputs[0], cb.inputs[0])
        L(s.outputs[1], cb.inputs[1])
        L(math_('MULTIPLY_ADD', z, 0.5, 0.5), cb.inputs[2])
        return cb.outputs[0], s.outputs[2], s

    at = N('ShaderNodeAttribute')
    at.attribute_name = 'tint'
    col, rgh, nrm, alpha = tuple(float(c) for c in tint), float(rough[0] + rough[1]) if not base else None, None, None
    if base:
        c, _ = picture(g['a'], False)
        col = mixc('MULTIPLY', 1.0, c, tuple(float(x) for x in tint))
        if sh == 'leaf':
            c2, _ = picture(g['n'], True)
            s = N('ShaderNodeSeparateColor')
            L(c2, s.inputs[0])
            alpha = math_('GREATER_THAN', s.outputs[0], cut)
            rgh = math_('MULTIPLY_ADD', s.outputs[2], float(rough[0]), float(rough[1]))
        else:
            nc, r, _ = packed(g['n'])
            nrm = nc
            rgh = math_('MULTIPLY_ADD', r, float(rough[0]), float(rough[1]))
    if not gear:
        col = mixc('MULTIPLY', 1.0, col, at.outputs[0])
    mw = ms = None
    if macro:
        geo = N('ShaderNodeNewGeometry')
        sp = N('ShaderNodeSeparateXYZ')
        L(geo.outputs['Position'], sp.inputs[0])
        x0, z0, x1, z1 = macro[1]
        cb = N('ShaderNodeCombineXYZ')
        L(math_('MULTIPLY_ADD', sp.outputs[0], 1 / (x1 - x0), -x0 / (x1 - x0)), cb.inputs[0])
        L(math_('MULTIPLY_ADD', sp.outputs[1], 1 / (z1 - z0), 1 + z0 / (z1 - z0)), cb.inputs[1])
        t = N('ShaderNodeTexImage')
        t.image = _img(macro[0], True)
        t.extension = 'EXTEND'
        L(cb.outputs[0], t.inputs[0])
        s = N('ShaderNodeSeparateColor')
        L(t.outputs[0], s.inputs[0])
        mw, ms = math_('MULTIPLY', s.outputs[0], float(wet), clamp=True), s.outputs[1]
        col = mixc('MIX', math_('MULTIPLY', s.outputs[2], 0.35), col, mixc('MULTIPLY', 1.0, col, (0.6, 0.62, 0.45)))
        col = mixc('MIX', mw, col, mixc('MULTIPLY', 1.0, col, (0.55, 0.55, 0.55)))
        r2 = N('ShaderNodeMix')
        r2.data_type = 'FLOAT'
        L(mw, r2.inputs[0])
        if isinstance(rgh, float):
            r2.inputs[2].default_value = rgh
        else:
            L(rgh, r2.inputs[2])
        r2.inputs[3].default_value = 0.07
        rgh = r2.outputs[0]
    if top:
        tc, _ = picture(g['top']['a'], False, top[1])
        geo = N('ShaderNodeNewGeometry')
        sep = N('ShaderNodeSeparateXYZ')
        L(geo.outputs['Normal'], sep.inputs[0])
        f = math_('MULTIPLY', at.outputs[3] if ms is None else math_('MAXIMUM', at.outputs[3], ms), float(top[2]))
        f = math_('MULTIPLY', f, math_('MULTIPLY_ADD', sep.outputs[2], 2.2, -0.9, clamp=True), clamp=True)
        col = mixc('MIX', f, col, tc)
        mr = N('ShaderNodeMix')
        mr.data_type = 'FLOAT'
        L(f, mr.inputs[0])
        if isinstance(rgh, float):
            mr.inputs[2].default_value = rgh
        else:
            L(rgh, mr.inputs[2])
        mr.inputs[3].default_value = 0.6
        rgh = mr.outputs[0]
    if isinstance(col, tuple):
        bs.inputs['Base Color'].default_value = (*col, 1)
    else:
        L(col, bs.inputs['Base Color'])
    if isinstance(rgh, float):
        bs.inputs['Roughness'].default_value = min(1, max(0.02, rgh))
    else:
        L(rgh, bs.inputs['Roughness'])
    if nrm is not None:
        nm = N('ShaderNodeNormalMap')
        nm.uv_map = 'UV'
        nm.inputs[0].default_value = bump
        if mw is not None:
            L(math_('MULTIPLY_ADD', mw, -0.92 * bump, bump), nm.inputs[0])       # standing water is flat
        L(nrm, nm.inputs[1])
        L(nm.outputs[0], bs.inputs['Normal'])
    bs.inputs['Metallic'].default_value = metal
    if any(em):
        k = max(em)
        bs.inputs['Emission Color'].default_value = (*[c / k for c in em], 1)
        bs.inputs['Emission Strength'].default_value = k
    surf = bs.outputs[0]
    if trans:
        tr = N('ShaderNodeBsdfTranslucent')
        if isinstance(col, tuple):
            tr.inputs[0].default_value = (*col, 1)
        else:
            L(col, tr.inputs[0])
        mx = N('ShaderNodeMixShader')
        mx.inputs[0].default_value = trans
        L(surf, mx.inputs[1])
        L(tr.outputs[0], mx.inputs[2])
        surf = mx.outputs[0]
    if alpha is not None:
        tp, mx = N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader')
        L(alpha, mx.inputs[0])
        L(tp.outputs[0], mx.inputs[1])
        L(surf, mx.inputs[2])
        surf = mx.outputs[0]
    if surf is not bs.outputs[0]:
        L(surf, out.inputs[0])
    m.use_backface_culling = False
    return m
