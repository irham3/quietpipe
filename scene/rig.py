"""The tube system for the site pictures. 1 unit is 100 CSS pixels, tubes run along x, the wall is behind (+y)."""
import math
import os

import bpy
from mathutils import Matrix, Vector

TILT = math.radians(12)
YAW = math.radians(17)
WALL = 1.32
FORWARD = Vector((math.sin(YAW) * math.cos(TILT), math.cos(YAW) * math.cos(TILT), -math.sin(TILT)))
#: Screen length of one unit along the tube.
ALONG = math.sqrt(1 - FORWARD.x ** 2)


def reset(samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type != 'CPU'
    c = scene.cycles
    c.device = 'GPU'
    c.samples = samples
    c.use_denoising = True
    c.caustics_reflective = c.caustics_refractive = False
    c.max_bounces = 16
    c.transmission_bounces = 14
    c.transparent_max_bounces = 24
    c.sample_clamp_indirect = 6
    scene.view_settings.view_transform = 'Khronos PBR Neutral'
    scene.view_settings.exposure = -0.25
    return scene


def nodes(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    return mat, tree, bsdf


def noise(tree, stretch, scale, detail=4, coords='Object'):
    at = tree.nodes.new('ShaderNodeTexCoord')
    mapping = tree.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = stretch
    tex = tree.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = scale
    tex.inputs['Detail'].default_value = detail
    tree.links.new(at.outputs[coords], mapping.inputs['Vector'])
    tree.links.new(mapping.outputs['Vector'], tex.inputs['Vector'])
    return tex.outputs['Fac']


def ramp(tree, value, low, high, start=0.3, stop=0.7):
    node = tree.nodes.new('ShaderNodeMapRange')
    for key, v in {'From Min': start, 'From Max': stop, 'To Min': low, 'To Max': high}.items():
        node.inputs[key].default_value = v
    tree.links.new(value, node.inputs['Value'])
    return node.outputs['Result']


def add(tree, a, b):
    node = tree.nodes.new('ShaderNodeMath')
    tree.links.new(a, node.inputs[0])
    tree.links.new(b, node.inputs[1])
    return node.outputs[0]


def bump(tree, bsdf, value, strength, distance):
    node = tree.nodes.new('ShaderNodeBump')
    node.inputs['Strength'].default_value = strength
    node.inputs['Distance'].default_value = distance
    tree.links.new(value, node.inputs['Height'])
    tree.links.new(node.outputs['Normal'], bsdf.inputs['Normal'])


def metal(name, color, low, high, grain, strength=0.25):
    """Machined metal: tool marks along `grain`, handling marks in the roughness."""
    mat, tree, bsdf = nodes(name)
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Metallic'].default_value = 1
    marks = noise(tree, grain, 1, 6)
    touch = noise(tree, (1, 1, 1), 2.3, 6)
    rough = add(tree, ramp(tree, marks, 0, (high - low) * 0.5), ramp(tree, touch, low, low + (high - low) * 0.5))
    tree.links.new(rough, bsdf.inputs['Roughness'])
    bump(tree, bsdf, marks, strength, 0.004)
    return mat


def matte(name, color, rough, metallic=0.0, coat=0.0):
    mat, tree, bsdf = nodes(name)
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Coat Weight'].default_value = coat
    bsdf.inputs['Coat Roughness'].default_value = 0.12
    touch = noise(tree, (1, 1, 1), 5, 6)
    tree.links.new(ramp(tree, touch, rough - 0.08, rough + 0.1), bsdf.inputs['Roughness'])
    bump(tree, bsdf, noise(tree, (1, 1, 1), 90, 3), 0.12, 0.004)
    return mat


def glass():
    """Cast acrylic. Shadow and diffuse rays pass through, so the parts inside stay lit."""
    mat, tree, bsdf = nodes('acrylic')
    bsdf.inputs['Base Color'].default_value = (0.93, 0.975, 0.97, 1)
    bsdf.inputs['Transmission Weight'].default_value = 1
    bsdf.inputs['IOR'].default_value = 1.49
    touch = noise(tree, (0.5, 1, 1), 2.2, 6)
    tree.links.new(ramp(tree, touch, 0.0, 0.045, 0.45, 0.8), bsdf.inputs['Roughness'])
    path = tree.nodes.new('ShaderNodeLightPath')
    either = tree.nodes.new('ShaderNodeMath')
    either.operation = 'MAXIMUM'
    tree.links.new(path.outputs['Is Shadow Ray'], either.inputs[0])
    tree.links.new(path.outputs['Is Diffuse Ray'], either.inputs[1])
    clear = tree.nodes.new('ShaderNodeBsdfTransparent')
    clear.inputs['Color'].default_value = (0.9, 0.93, 0.93, 1)
    mix = tree.nodes.new('ShaderNodeMixShader')
    out = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
    tree.links.new(either.outputs[0], mix.inputs[0])
    tree.links.new(bsdf.outputs[0], mix.inputs[1])
    tree.links.new(clear.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], out.inputs['Surface'])
    return mat


def materials():
    turned = (55, 0.6, 0.6)
    wall, tree, bsdf = nodes('wall')
    bsdf.inputs['Base Color'].default_value = (0.72, 0.737, 0.742, 1)
    bsdf.inputs['Roughness'].default_value = 0.62
    bump(tree, bsdf, noise(tree, (1, 1, 1), 26, 4), 0.1, 0.01)
    return {
        'alu': metal('aluminium', (0.66, 0.675, 0.69), 0.17, 0.42, turned),
        'plate': metal('plate', (0.64, 0.655, 0.67), 0.24, 0.46, (0.7, 0.7, 60), 0.18),
        'steel': metal('steel', (0.5, 0.515, 0.53), 0.09, 0.26, turned, 0.1),
        'dark': matte('black oxide', (0.035, 0.038, 0.042), 0.38, 0.6),
        'rubber': matte('rubber', (0.018, 0.019, 0.02), 0.62),
        'nym': matte('green', (0.002, 0.694, 0.223), 0.3, 0, 0.5),
        'direct': matte('graphite', (0.075, 0.09, 0.1), 0.36, 0.3, 0.3),
        'other': matte('shell', (0.66, 0.68, 0.69), 0.34, 0, 0.4),
        'card': matte('faceplate', (0.68, 0.695, 0.705), 0.45),
        'glass': glass(),
        'wall': wall,
    }


def finish(obj, mat, bevel=0.0, smooth=True):
    if mat:
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('edge', 'BEVEL')
        mod.width = bevel
        mod.segments = 4
        mod.limit_method = 'ANGLE'
        mod.harden_normals = False
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
        mod = obj.modifiers.new('normals', 'WEIGHTED_NORMAL')
        mod.keep_sharp = True
    return obj


def lathe(name, profile, mat, at=(0, 0, 0), sides=128):
    """Turns (x, radius) points around the x axis. A closed outline gives a solid ring."""
    verts, faces = [], []
    n = len(profile)
    for i in range(sides):
        a = i / sides * math.tau
        verts += [(x, r * math.cos(a), r * math.sin(a)) for x, r in profile]
    for i in range(sides):
        j = (i + 1) % sides
        faces += [(i * n + k, i * n + (k + 1) % n, j * n + (k + 1) % n, j * n + k) for k in range(n)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = at
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)
    return finish(obj, mat)


def ring(name, half, inner, outer, mat, at=(0, 0, 0), edge=0.018):
    """A turned ring with rounded edges."""
    pts = []
    for cx, cr, start in ((half - edge, outer - edge, 0), (half - edge, inner + edge, -90), (-half + edge, inner + edge, 180), (-half + edge, outer - edge, 90)):
        arc = [start + 90 * k / 5 for k in range(6)]
        if start != 0:
            arc = [start + 90 * k / 5 for k in range(6)]
        pts.append([(cx + edge * math.cos(math.radians(a)), cr + edge * math.sin(math.radians(a))) for a in arc])
    outline = pts[0] + pts[3] + pts[2] + pts[1]
    return lathe(name, outline, mat, at)


def rod(name, radius, length, mat, at=(0, 0, 0), axis='x', bevel=0.012, sides=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=radius, depth=length, location=at)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = {'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0), 'z': (0, 0, 0)}[axis]
    return finish(obj, mat, bevel)


def box(name, size, mat, at=(0, 0, 0), bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, mat, bevel)


def group(name, children, at=(0, 0, 0)):
    empty = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(empty)
    for child in children:
        child.parent = empty
    empty.location = at
    return empty


def bolt(radius, m, at, axis='y'):
    """Socket head cap screw."""
    depth = radius * 1.1
    toward = Vector({'y': (0, -1, 0), 'x': (1, 0, 0), '-x': (-1, 0, 0)}[axis])
    line = axis[-1]
    head = rod('bolt', radius, depth, m['dark'], Vector(at) + toward * depth / 2, line, radius * 0.14)
    socket = rod('socket', radius * 0.52, depth * 0.1, m['rubber'], Vector(at) + toward * depth * 0.98, line, 0, 6)
    return [head, socket]


def tube(m, start, stop, radius):
    wall = radius * 0.1
    half = (stop - start) / 2
    return ring('tube', half, radius - wall, radius, m['glass'], ((start + stop) / 2, 0, 0), 0.012)


def clamp(m, x, radius):
    """Split pipe clamp on a stand-off that is bolted to the wall."""
    s = radius / 0.4
    parts = [ring('clamp', 0.15 * s, radius + 0.004, radius + 0.1 * s, m['alu'], edge=0.02 * s)]
    parts.append(ring('liner', 0.158 * s, radius + 0.001, radius + 0.03 * s, m['rubber'], edge=0.006))
    for side in (-1, 1):
        z = side * (radius + 0.17 * s)
        for y in (-0.062 * s, 0.062 * s):
            parts.append(box('ear', (0.26 * s, 0.112 * s, 0.2 * s), m['alu'], (0, y, z), 0.018 * s))
        parts += bolt(0.055 * s, m, (0, -0.118 * s, z + side * 0.012 * s))
    back = WALL - radius
    parts.append(rod('post', 0.075 * s, back, m['steel'], (0, radius + back / 2, 0), 'y'))
    parts.append(rod('foot', 0.24 * s, 0.05 * s, m['alu'], (0, WALL - 0.025 * s, 0), 'y', 0.012))
    return group('clamp', parts, (x, 0, 0))


def capsule(m, kind, radius):
    """Carrier: painted shell, two felt-black seals, turned end caps with a bumper."""
    r = radius
    parts = [rod('shell', r * 0.8, r * 1.9, m[kind], bevel=0.01, sides=96)]
    for side in (-1, 1):
        parts.append(ring('seal', r * 0.2, r * 0.5, r * 0.985, m['rubber'], (side * r * 1.0, 0, 0), r * 0.05))
        parts.append(ring('collar', r * 0.09, r * 0.5, r * 0.88, m['steel'], (side * r * 1.29, 0, 0), r * 0.025))
        dome = [(math.sin(t) * r * 0.4, math.cos(t) * r * 0.8) for t in [k / 14 * math.pi / 2 for k in range(15)]]
        dome = [(side * (x + r * 1.36), max(rr, 0.002)) for x, rr in dome] + [(side * r * 1.3, 0.002)]
        parts.append(lathe('cap', dome, m['steel']))
        for at in (0.24, 0.31):
            parts.append(ring('groove', r * 0.016, r * 0.7, r * 0.812, m['dark'], (side * r * at * 1.6, 0, 0), r * 0.006))
    return group(kind, parts)


def carousel(m, radius, length, hole, slots):
    """Two drilled discs on a shaft. The capsules sit in the holes."""
    parts = [rod('shaft', 0.085 * radius, length, m['steel'])]
    orbit = radius * 0.6
    for x in (-0.36, 0.36):
        disc = rod('disc', radius * 0.9, 0.075 * radius, m['plate'], (x * length, 0, 0), bevel=0, sides=128)
        disc.modifiers.clear()
        for i in range(slots):
            a = i / slots * math.tau
            cutter = rod('cut', hole, 1, None, (x * length, orbit * math.cos(a), orbit * math.sin(a)), bevel=0, sides=64)
            cutter.modifiers.clear()
            cutter.hide_render = True
            cutter.display_type = 'WIRE'
            mod = disc.modifiers.new('hole', 'BOOLEAN')
            mod.object = cutter
            mod.solver = 'EXACT'
            bpy.context.view_layer.objects.active = disc
            bpy.ops.object.modifier_apply(modifier=mod.name)
            bpy.data.objects.remove(cutter)
        finish(disc, m['plate'], 0.008)
        parts.append(disc)
        parts.append(ring('hub', 0.09 * radius, 0.05 * radius, 0.17 * radius, m['alu'], (x * length, 0, 0), 0.006))
    return parts, orbit


def mixer(m, x, radius, length, bore):
    """A clear barrel between two turned end plates, held by tie rods."""
    parts = [ring('barrel', length / 2, radius * 0.9, radius * 0.95, m['glass'], edge=0.006)]
    k = radius
    for side in (-1, 1):
        at = side * (length / 2 + 0.1 * k)
        parts.append(ring('end', 0.11 * k, bore, k, m['alu'], (at, 0, 0), 0.022 * k))
        parts.append(ring('step', 0.05 * k, bore, 0.86 * k, m['steel'], (at + side * 0.15 * k, 0, 0), 0.014 * k))
        parts.append(ring('neck', 0.17 * k, bore, bore + 0.16 * k, m['alu'], (at + side * 0.34 * k, 0, 0), 0.02 * k))
        parts.append(ring('gland', 0.05 * k, bore, bore + 0.09 * k, m['rubber'], (at + side * 0.55 * k, 0, 0), 0.012 * k))
        for i in range(8):
            a = (i + 0.5) / 8 * math.tau
            parts += bolt(0.05 * k, m, (at + side * 0.2 * k, 0.74 * k * math.cos(a), 0.74 * k * math.sin(a)), 'x' if side > 0 else '-x')
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        y, z = 0.975 * k * math.cos(a), 0.975 * k * math.sin(a)
        parts.append(rod('tie', 0.038 * k, length + 0.02, m['steel'], (0, y, z)))
    for side in (-1, 1):
        at = side * (length / 2 + 0.1 * k)
        parts.append(rod('post', 0.1 * k, WALL - 0.9 * k, m['steel'], (at, (WALL + 0.9 * k) / 2, 0), 'y'))
        parts.append(rod('foot', 0.26 * k, 0.05, m['alu'], (at, WALL - 0.025, 0), 'y'))
    return group('mixer', parts, (x, 0, 0))


def wall(m, width):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, WALL, 0), rotation=(math.pi / 2, 0, 0))
    obj = bpy.context.object
    obj.name = 'wall'
    obj.scale = (width * 3, 60, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(m['wall'])
    return obj


def light(scene):
    """One key from the upper left, a long softbox and a studio HDR. All look the same from any x."""
    world = bpy.data.worlds.new('studio')
    scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    tree.nodes.clear()
    env = tree.nodes.new('ShaderNodeTexEnvironment')
    root = bpy.utils.resource_path('LOCAL')
    env.image = bpy.data.images.load(os.path.join(root, 'datafiles/studiolights/world/studio.exr'))
    coords = tree.nodes.new('ShaderNodeTexCoord')
    mapping = tree.nodes.new('ShaderNodeMapping')
    mapping.inputs['Rotation'].default_value = (0, 0, math.radians(200))
    back = tree.nodes.new('ShaderNodeBackground')
    back.inputs['Strength'].default_value = 0.38
    out = tree.nodes.new('ShaderNodeOutputWorld')
    tree.links.new(coords.outputs['Generated'], mapping.inputs['Vector'])
    tree.links.new(mapping.outputs['Vector'], env.inputs['Vector'])
    calm = tree.nodes.new('ShaderNodeHueSaturation')
    calm.inputs['Saturation'].default_value = 0.35
    tree.links.new(env.outputs['Color'], calm.inputs['Color'])
    tree.links.new(calm.outputs['Color'], back.inputs['Color'])
    tree.links.new(back.outputs['Background'], out.inputs['Surface'])

    sun = bpy.data.objects.new('key', bpy.data.lights.new('key', 'SUN'))
    sun.data.energy = 2.7
    sun.data.angle = math.radians(7)
    sun.rotation_euler = Vector((0.5, 1, -0.8)).to_track_quat('-Z', 'Y').to_euler()
    strip = bpy.data.objects.new('softbox', bpy.data.lights.new('softbox', 'AREA'))
    strip.data.shape = 'RECTANGLE'
    strip.data.size, strip.data.size_y = 160, 1.6
    strip.data.energy = 9000
    strip.location = (0, -7, 6.5)
    strip.rotation_euler = (Vector((0, 0, 0)) - strip.location).to_track_quat('-Z', 'Y').to_euler()
    for obj in (sun, strip):
        scene.collection.objects.link(obj)
    # Black flags give the metal and the glass their dark edges.
    black = bpy.data.materials.new('flag')
    black.use_nodes = True
    next(n for n in black.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.004, 0.005, 0.006, 1)
    for y, z, height in ((-9, 2.2, 1.8), (-5, -5.5, 3.6), (-1.5, 8, 2.5)):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(0, y, z))
        flag = bpy.context.object
        flag.scale = (160, height, 1)
        flag.rotation_euler = (-flag.location).to_track_quat('Z', 'Y').to_euler()
        flag.data.materials.append(black)
        flag.visible_camera = flag.visible_shadow = flag.visible_diffuse = False


def camera(scene, width, height, scale):
    """No perspective, so a part looks the same wherever it stands. The tube stays level on screen."""
    cam = bpy.data.objects.get('camera')
    if not cam:
        cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
        scene.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(width, height) / 100
    cam.data.clip_end = 200
    right = (Vector((1, 0, 0)) - FORWARD * FORWARD.x).normalized()
    up = right.cross(FORWARD)
    cam.matrix_world = Matrix((right, up, -FORWARD)).transposed().to_4x4()
    cam.location = -FORWARD * 50
    scene.camera = cam
    scene.render.resolution_x = round(width * scale)
    scene.render.resolution_y = round(height * scale)
    return cam


def render(scene, path):
    scene.render.filepath = path
    scene.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)


def show(objects, visible):
    for obj in objects:
        for o in (obj, *obj.children_recursive):
            o.hide_render = not visible


def front(scene, path, clear, core):
    """Only the metal that stands before a capsule, on a transparent ground. `core` is the capsule's radius."""
    for obj in clear:
        obj.visible_camera = False
    scene.render.film_transparent = True
    path_rod = rod('path', core, 60, None, bevel=0)
    path_rod.is_holdout = True
    path_rod.visible_glossy = path_rod.visible_diffuse = path_rod.visible_shadow = False
    render(scene, path)
    scene.render.film_transparent = False
    bpy.data.objects.remove(path_rod)
    for obj in clear:
        obj.visible_camera = True
