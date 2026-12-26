"""blender -b --factory-startup --python route.py -- OUT SCALE SAMPLES MARK_PNG BNB_PNG"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig  # noqa: E402

rig.WALL = 0.72

out, scale, samples, mark, bnb = sys.argv[sys.argv.index('--') + 1:]
scale = float(scale)
scene = rig.reset(int(samples))
m = rig.materials()
rig.light(scene)
back = rig.wall(m, 40)

R = 0.24
WIDTH, HEIGHT = 2600, 380
PITCH = 2.256 / rig.ALONG
STOPS = [(i - 2) * PITCH for i in range(5)]
rig.camera(scene, WIDTH, HEIGHT, scale)


def picture(path, size, at, rough=0.4):
    """A printed plate mark."""
    bpy.ops.mesh.primitive_plane_add(size=size, location=at, rotation=(math.pi / 2, 0, 0))
    obj = bpy.context.object
    mat, tree, bsdf = rig.nodes('print')
    tex = tree.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(path)
    tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    tree.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
    bsdf.inputs['Roughness'].default_value = rough
    obj.data.materials.append(mat)
    return obj


def housing(x, width, height, face, mat):
    depth = rig.WALL - face
    return rig.box('housing', (width, depth, height), mat, (x, face + depth / 2, 0), 0.05)


def port(x, side, half):
    """Where a tube enters a housing."""
    at = x + side * half
    return [rig.ring('port', 0.07, R + 0.004, R + 0.13, m['alu'], (at + side * 0.05, 0, 0), 0.016),
            rig.ring('gland', 0.03, R + 0.003, R + 0.07, m['rubber'], (at + side * 0.14, 0, 0), 0.008)]


def screws(x, w, h, face):
    for sx in (-1, 1):
        for sz in (-1, 1):
            rig.bolt(0.036, m, (x + sx * w, face, sz * h))


FACE = -0.4
# Quietpipe: the sending station. Its direct way out is capped.
x = STOPS[0]
housing(x, 1.16, 1.5, FACE, m['plate'])
rig.box('face', (0.9, 0.04, 1.2), m['card'], (x, FACE - 0.012, 0), 0.016)
picture(mark, 0.52, (x, FACE - 0.0345, 0.0))
screws(x, 0.5, 0.67, FACE)
port(x, 1, 0.58)
rig.rod('outlet', 0.17, 0.3, m['steel'], (x, 0.2, 0.88), 'z')
rig.rod('cap', 0.235, 0.2, m['dark'], (x, 0.2, 1.08), 'z', 0.03, 8)
rig.rod('nut', 0.1, 0.09, m['steel'], (x, 0.2, 1.21), 'z', 0.012, 6)

# Entry gateway and exit: a block with a sight glass.
for x in (STOPS[1], STOPS[3]):
    housing(x, 1.12, 1.24, FACE, m['plate'])
    screws(x, 0.47, 0.53, FACE)
    port(x, -1, 0.56)
    port(x, 1, 0.56)
    rig.rod('well', 0.3, 0.02, m['dark'], (x, FACE - 0.004, 0), 'y', 0, 96)
    bezel = rig.ring('bezel', 0.05, 0.29, 0.385, m['steel'], (0, 0, 0), 0.03)
    bezel.rotation_euler.z = math.pi / 2
    bezel.location = (x, FACE - 0.04, 0)
    load = rig.capsule(m, 'other', 0.125)
    load.location = (x, FACE - 0.1, 0)
    pane = rig.rod('pane', 0.29, 0.03, m['glass'], (x, FACE - 0.075, 0), 'y', 0.006, 96)
    load.scale = (1, 0.5, 1)

# Three relays, each a small mixer.
x = STOPS[2]
K, SPAN = 0.62, 0.3
clear = []
for n in (-1, 0, 1):
    at = x + n * 0.43
    barrel = rig.ring('barrel', SPAN / 2, K * 0.88, K * 0.94, m['glass'], (at, 0, 0), 0.005)
    clear.append(barrel)
    for side in (-1, 1):
        rig.ring('end', 0.036, R + 0.004, K, m['alu'], (at + side * (SPAN / 2 + 0.03), 0, 0), 0.012)
    for i in range(6):
        a = (i + 0.3 + n * 0.3) / 6 * math.tau
        load = rig.capsule(m, 'other', 0.095)
        load.scale.x = 0.8
        load.location = (at, K * 0.62 * math.cos(a), K * 0.62 * math.sin(a))
        rig.rod('tie', 0.018, SPAN, m['steel'], (at, K * 0.965 * math.cos(a + 0.5), K * 0.965 * math.sin(a + 0.5)))
    rig.rod('shaft', 0.06, SPAN, m['steel'], (at, 0, 0))
for side in (-1, 1):
    port(x, side, 0.61)
    rig.rod('post', 0.075, rig.WALL - K * 0.9, m['steel'], (x + side * 0.43, (rig.WALL + K * 0.9) / 2, 0), 'y')

# The BNB Chain server: drive sleds around its logo plate.
x = STOPS[4]
housing(x, 1.24, 1.62, FACE, m['dark'])
for z in (-0.57, 0.57):
    rig.box('sled', (1.1, 0.05, 0.36), m['plate'], (x, FACE - 0.02, z), 0.012)
    for i in range(12):
        rig.box('slot', (0.028, 0.02, 0.2), m['rubber'], (x - 0.47 + i * 0.052, FACE - 0.04, z), 0.006)
    rig.box('latch', (0.24, 0.03, 0.085), m['steel'], (x + 0.36, FACE - 0.05, z), 0.012)
picture(bnb, 0.5, (x, FACE - 0.006, 0.0))
port(x, -1, 0.62)

spans = [(STOPS[0] + 0.6, STOPS[1] - 0.6), (STOPS[1] + 0.6, STOPS[2] - 0.62), (STOPS[2] + 0.62, STOPS[3] - 0.6), (STOPS[3] + 0.6, STOPS[4] - 0.64)]
tubes = [rig.tube(m, a, b, R) for a, b in spans]
rig.render(scene, f'{out}/route.png')
panes = [o for o in bpy.data.objects if o.name.startswith('pane')]
rig.front(scene, f'{out}/route-front.png', [back, *tubes, *panes, *clear], R * 0.89)

for obj in list(bpy.data.objects):
    if obj.type == 'MESH' and obj not in (back,) and not obj.name.startswith('Plane') and obj.visible_camera:
        obj.hide_render = True
rig.tube(m, -20, 20, R)
rig.camera(scene, 260, HEIGHT, scale)
rig.render(scene, f'{out}/route-bare.png')
rig.capsule(m, 'nym', R * 0.88)
rig.render(scene, f'{out}/route-capsule.png')
