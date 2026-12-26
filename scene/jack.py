"""blender -b --factory-startup --python jack.py -- OUT SAMPLES: an empty and a filled socket"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig  # noqa: E402

out, samples = sys.argv[sys.argv.index('--') + 1:]
scene = rig.reset(int(samples))
m = rig.materials()
rig.light(scene)


def facing(obj):
    """Lathe work is made along x; this turns its front to the viewer."""
    obj.rotation_euler.z = -math.pi / 2
    return obj


rig.box('panel', (60, 0.5, 40), m['wall'], (0, 0.25, 0), 0)

rig.camera(scene, 96, 96, 3)
rig.render(scene, f'{out}/jack-bare.png')

facing(rig.ring('nut', 0.04, 0.145, 0.235, m['alu'], (0, -0.04, 0), 0.014))
facing(rig.ring('collar', 0.045, 0.135, 0.185, m['steel'], (0, -0.12, 0), 0.01))
rig.rod('bottom', 0.142, 0.01, m['rubber'], (0, -0.006, 0), 'y', 0)
rig.render(scene, f'{out}/jack-empty.png')

knob = [(0, 0), (0, 0.17), (0.03, 0.18), (0.13, 0.18), (0.165, 0.165), (0.185, 0.13), (0.19, 0.07), (0.19, 0)]
facing(rig.lathe('plug', knob, m['dark'], (0, -0.14, 0)))
facing(rig.ring('band', 0.014, 0.176, 0.186, m['other'], (0, -0.2, 0), 0.003))
rig.render(scene, f'{out}/jack-plug.png')
