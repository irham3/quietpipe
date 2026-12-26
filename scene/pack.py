"""python3 pack.py RENDERS SITE_FOLDER: turns the renders into the site's pictures."""
import glob
import os
import sys

import numpy as np
from PIL import Image

src, out = sys.argv[1:3]
os.makedirs(f'{out}/turn', exist_ok=True)


def load(name):
    return Image.open(f'{src}/{name}.png')


def save(image, name, quality=84):
    image.save(f'{out}/{name}.webp', quality=quality, method=6, alpha_quality=90)


def cut(with_capsule, without, name):
    """Keeps what the capsule changes: itself, its reflections and its shadow."""
    a = np.asarray(load(with_capsule).convert('RGB'), float)
    b = np.asarray(load(without).convert('RGB'), float)
    diff = np.abs(a - b).max(axis=2)
    alpha = np.clip((diff - 2.5) / 26, 0, 1)
    # Solves a = b * (1 - alpha) + colour * alpha.
    colour = np.where(alpha[..., None] > 0, (a - b * (1 - alpha[..., None])) / np.maximum(alpha[..., None], 1e-3), a)
    alpha = np.where((colour.min(axis=2) < 0) | (colour.max(axis=2) > 255), np.maximum(alpha, np.clip(diff / 60, 0, 1)), alpha)
    colour = np.where(alpha[..., None] > 0, (a - b * (1 - alpha[..., None])) / np.maximum(alpha[..., None], 1e-3), a)
    rgba = np.dstack([np.clip(colour, 0, 255), alpha * 255]).round().astype('uint8')
    save(Image.fromarray(rgba, 'RGBA'), name, 90)


for plate in ('nym', 'direct', 'route'):
    save(load(plate).convert('RGB'), plate)
    save(load(f'{plate}-front'), f'{plate}-front')
for kind in ('nym', 'direct'):
    cut(f'capsule-{kind}', 'bare', f'capsule-{kind}')
cut('route-capsule', 'route-bare', 'route-capsule')
for kind in ('empty', 'plug'):
    cut(f'jack-{kind}', 'jack-bare', f'jack-{kind}')

# The timing lanes reuse a clear stretch of the tube and the two capsules.
tube = load('direct').convert('RGB')
unit = tube.width / 2600
save(tube.crop([round(v * unit) for v in (520, 178, 860, 262)]), 'lane')
for kind in ('nym', 'direct'):
    small = Image.open(f'{out}/capsule-{kind}.webp').crop([round(v * unit) for v in (112, 178, 248, 262)])
    save(small.resize((small.width // 2, small.height // 2), Image.LANCZOS), f'lane-{kind}', 90)
for path in sorted(glob.glob(f'{src}/turn-*.png')):
    save(Image.open(path).convert('RGB'), 'turn/' + os.path.basename(path)[5:7], 78)

wall = np.asarray(load('nym').convert('RGB'))
print('wall top', wall[2].mean(axis=0).round(), 'bottom', wall[-2].mean(axis=0).round())
