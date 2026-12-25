"""Cycles set-up and rendering into numpy arrays (linear radiance), denoised with Open Image Denoise.

All positions given to the functions here are GAME coordinates (x right, y up, -z forward), metres.
"""
import math, os, tempfile
import numpy as np
import bpy
from mathutils import Matrix, Vector
from . import img

THREADS = int(os.environ.get('FF_THREADS', '4'))


def G(x, y=None, z=None):
    """game (x, y, z) -> Blender Vector"""
    if y is None:
        x, y, z = x
    return Vector((x, -z, y))


def reset():
    """Empty file with Cycles on the CPU."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.device = 'CPU'
    c.use_denoising = False
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.max_bounces = 6
    c.diffuse_bounces = 4
    c.glossy_bounces = 3
    c.transmission_bounces = 6
    c.transparent_max_bounces = 16
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.sample_clamp_indirect = 8
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = THREADS
    sc.render.use_persistent_data = True
    sc.view_settings.view_transform = 'Raw' if 'Raw' in [v.identifier for v in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items] else sc.view_settings.view_transform
    sc.render.film_transparent = False
    return sc


def world_color(color, strength=1.0):
    w = bpy.data.worlds.new('World')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = _bg(w)
    bg.inputs[0].default_value = (*color, 1)
    bg.inputs[1].default_value = strength
    return w


def _bg(w):
    nt = w.node_tree
    for n in nt.nodes:
        if n.type == 'BACKGROUND':
            return n
    bg = nt.nodes.new('ShaderNodeBackground')
    out = [n for n in nt.nodes if n.type == 'OUTPUT_WORLD']
    out = out[0] if out else nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(bg.outputs[0], out.inputs[0])
    return bg


def world_hdri(path, strength=1.0, yaw=0.0, tint=(1, 1, 1), clamp=None):
    """Light the scene with an HDRI. yaw in degrees turns it around the vertical axis. clamp limits the brightest
    values (use it to take the sun out of an outdoor HDRI: the sun is a separate lamp here)."""
    w = world_color((1, 1, 1), strength)
    nt = w.node_tree
    bg = _bg(w)
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(path, check_existing=True)
    if clamp:
        im = env.image
        a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
        im.pixels.foreach_get(a)
        a = a.reshape(-1, 4)
        k = np.minimum(1, clamp / np.maximum(a[:, :3].max(1), 1e-6))
        a[:, :3] *= k[:, None]
        im2 = bpy.data.images.new(im.name + '_c', im.size[0], im.size[1], float_buffer=True)
        im2.pixels.foreach_set(a.ravel())
        im2.update()
        env.image = im2
    tc, mp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (0, 0, math.radians(yaw))
    mul = nt.nodes.new('ShaderNodeMix')
    mul.data_type = 'RGBA'
    mul.blend_type = 'MULTIPLY'
    mul.inputs[0].default_value = 1
    mul.inputs[7].default_value = (*tint, 1)
    nt.links.new(tc.outputs['Generated'], mp.inputs[0])
    nt.links.new(mp.outputs[0], env.inputs[0])
    nt.links.new(env.outputs[0], mul.inputs[6])
    nt.links.new(mul.outputs[2], bg.inputs[0])
    return w


def sun(direction, color, angle=0.53):
    """direction = towards the sun (game coordinates); color = radiance of a white matte wall facing it (env.sunCol)."""
    d = G(direction).normalized()
    l = bpy.data.lights.new('Sun', 'SUN')
    m = max(color)
    l.color = [c / m for c in color]
    l.energy = m * math.pi                       # irradiance; a white matte surface reflects E / pi
    l.angle = math.radians(angle)
    o = bpy.data.objects.new('Sun', l)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    bpy.context.scene.collection.objects.link(o)
    return o


def lamp(pos, color, radius=0.06):
    """Small lamp. color = radiance a white wall would reflect at 1 m distance (scene lights[].c uses the same unit)."""
    l = bpy.data.lights.new('Lamp', 'POINT')
    m = max(color)
    l.color = [c / m for c in color]
    l.energy = m * 4 * math.pi * math.pi         # E(1 m) = I = P / 4 pi (Blender point lamp: radiant flux, lambert E / pi)
    l.shadow_soft_size = radius
    o = bpy.data.objects.new('Lamp', l)
    o.location = G(pos)
    bpy.context.scene.collection.objects.link(o)
    return o


def camera(pos, look, fov=60, ortho=None):
    """fov = vertical, degrees"""
    sc = bpy.context.scene
    c = bpy.data.cameras.new('Cam')
    o = bpy.data.objects.new('Cam', c)
    sc.collection.objects.link(o)
    p, t = G(pos), G(look)
    d = (t - p).normalized()
    up = Vector((0, 0, 1)) if abs(d.z) < 0.999 else Vector((0, 1, 0))
    r = d.cross(up).normalized()
    u = r.cross(d)
    o.matrix_world = Matrix(((r.x, u.x, -d.x, p.x), (r.y, u.y, -d.y, p.y), (r.z, u.z, -d.z, p.z), (0, 0, 0, 1)))
    c.sensor_fit = 'VERTICAL'
    if ortho:
        c.type = 'ORTHO'
        c.ortho_scale = ortho
    else:
        c.angle_y = math.radians(fov)
    c.clip_start = 0.02
    c.clip_end = 20000
    sc.camera = o
    return o


def frame(w, h, spp=32, denoise=True, extra=()):
    """Render the current camera. Returns a dict of arrays: rgb (H, W, 3) linear, alpha, albedo, normal (+ z with 'z' in extra)."""
    import OpenEXR
    sc = bpy.context.scene
    vl = bpy.context.view_layer
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.cycles.samples = spp
    vl.cycles.denoising_store_passes = True
    vl.use_pass_z = 'z' in extra
    vl.update_render_passes()
    s = sc.render.image_settings
    if hasattr(s, 'media_type'):
        s.media_type = 'MULTI_LAYER_IMAGE'
    s.file_format = 'OPEN_EXR_MULTILAYER'
    s.color_depth = '32'
    s.exr_codec = 'ZIP'
    path = tempfile.mktemp(suffix='.exr', dir=os.environ.get('FF_TMP', None))
    sc.render.filepath = path
    sc.render.use_file_extension = False
    bpy.ops.render.render(write_still=True)
    f = OpenEXR.File(path, separate_channels=True)
    ch = {k: c for part in f.parts for k, c in part.channels.items()}      # every pass is its own part of the file
    os.remove(path)

    def get(names, suffix):
        out = []
        for c in suffix:
            k = [n for n in ch if any(n.split('.')[-2:-1] == [m] for m in names) and n.split('.')[-1] == c]
            if not k:
                return None
            out.append(np.asarray(ch[k[0]].pixels, np.float32))
        return np.stack(out, -1)
    rgb = get(['Combined'], 'RGB')
    if rgb is None:
        raise RuntimeError('no Combined pass in ' + ', '.join(ch.keys()))
    out = {'rgb': np.ascontiguousarray(rgb), 'albedo': get(['Denoising Albedo'], 'RGB'), 'normal': get(['Denoising Normal'], 'XYZ')}
    a = get(['Combined'], 'A')
    out['alpha'] = a[..., 0] if a is not None else np.ones((h, w), np.float32)
    if 'z' in extra:
        z = get(['Depth'], 'Z')
        z = get(['Depth'], 'V') if z is None else z
        out['z'] = z[..., 0]
    if denoise:
        import pyoidn
        al, no = out['albedo'], out['normal']
        out['rgb'] = pyoidn.denoise(out['rgb'], None if al is None else np.ascontiguousarray(np.clip(al, 0, 1)),
                                    None if no is None else np.ascontiguousarray(np.clip(no, -1, 1)), hdr=True)
    return out


def shot(path, pos, look, fov=60, w=640, h=360, spp=24, exposure=1.0):
    """Quick look at the scene through the game's display curve; returns the rendered arrays."""
    old = bpy.context.scene.camera
    cam = camera(pos, look, fov)
    f = frame(w, h, spp)
    img.save_jpg(path, img.display(f['rgb'], exposure), 90, 0)
    bpy.data.objects.remove(cam)
    bpy.context.scene.camera = old
    return f


def denoise_map(a):
    """Denoise a baked map (linear, HDR)."""
    import pyoidn
    return pyoidn.denoise(np.ascontiguousarray(a.astype(np.float32)), filter_type='RTLightmap')
