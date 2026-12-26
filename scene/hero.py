"""blender -b --factory-startup --python hero.py -- OUT SCALE SAMPLES part..."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig  # noqa: E402

out, scale, samples, *parts = sys.argv[sys.argv.index('--') + 1:]
scale, samples = float(scale), int(samples)
scene = rig.reset(samples)
m = rig.materials()
rig.light(scene)
back = rig.wall(m, 40)

R, MIX, LENGTH = 0.4, 0.98, 2.1
HOLE = 0.262
WIDTH, HEIGHT = 2600, 440
FRAMES = 40
rig.camera(scene, WIDTH, HEIGHT, scale)
REACH = 1.75
clamps = [rig.clamp(m, x, R) for x in (-9.4, -3.84, 5.7, 10.4)]

if 'direct' in parts or 'capsules' in parts:
    straight = rig.tube(m, -30, 30, R)
    middle = [rig.clamp(m, -1.15, R)]
    if 'direct' in parts:
        rig.render(scene, f'{out}/direct.png')
        rig.front(scene, f'{out}/direct-front.png', [back, straight], R * 0.89)
    if 'capsules' in parts:
        rig.show(clamps + middle, False)
        rig.camera(scene, 360, HEIGHT, scale)
        rig.render(scene, f'{out}/bare.png')
        for kind in ('nym', 'direct'):
            own = rig.capsule(m, kind, R * 0.88)
            rig.render(scene, f'{out}/capsule-{kind}.png')
            rig.show([own], False)
if 'nym' in parts or 'turn' in parts:
    reach = LENGTH / 2 + 0.5
    ends = [rig.tube(m, -30, -reach, R), rig.tube(m, reach, 30, R)]
    body = rig.mixer(m, 0, MIX, LENGTH, R + 0.004)
    gear, orbit = rig.carousel(m, MIX, LENGTH, HOLE + 0.012, 6)
    spin = rig.group('spin', gear)
    slots = []
    for i in range(6):
        a = i / 6 * math.tau
        load = rig.capsule(m, 'nym' if i == 0 else 'other', HOLE)
        load.parent = spin
        load.location = ((0, -0.12, 0.09, 0, -0.12, 0.09)[i], orbit * math.cos(a), orbit * math.sin(a))
        slots.append(load)
    # Slot 3 stays free, so half a turn ends where it began.
    rig.show([slots[3]], False)
    start = math.radians(155)
    spin.rotation_euler.x = start
    if 'nym' in parts:
        rig.show([slots[0]], False)
        rig.render(scene, f'{out}/nym.png')
        inside = [o for o in spin.children_recursive if o.type == 'MESH']
        barrel = [o for o in body.children if o.name.startswith('barrel')]
        rig.front(scene, f'{out}/nym-front.png', [back, *ends, *inside, *barrel], R * 0.89)
        rig.show([slots[0]], True)
    if 'turn' in parts:
        rig.camera(scene, 420, HEIGHT, scale)
        only = os.environ.get('FRAMES')
        for f in ([int(v) for v in only.split(',')] if only else range(FRAMES)):
            t = f / (FRAMES - 1)
            eased = t * t * (3 - 2 * t)
            spin.rotation_euler.x = start + math.pi * eased
            x = -REACH + 2 * REACH * t
            # In through the neck, then out to its slot in the wheel, and back.
            near = min(max((1.0 - abs(x)) / 0.6, 0), 1)
            slots[0].location = (x, orbit * near * near * (3 - 2 * near), 0)
            rig.render(scene, f'{out}/turn-{f:02d}.png')
