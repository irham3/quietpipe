# Pictures of the tube

The tube on the site is modelled in Python and rendered with Cycles in Blender 5.3. `rig.py` holds the parts, materials, light and camera. `hero.py` renders the first screen, `route.py` the five stops, `jack.py` the sockets.

```sh
blender -b --factory-startup --python hero.py -- OUT 2 128 nym direct capsules turn
blender -b --factory-startup --python route.py -- OUT 2 128 MARK.png BNB.png
blender -b --factory-startup --python jack.py -- OUT 160
python3 pack.py OUT ../public/scene
```

The camera has no perspective, so one capsule picture fits anywhere along the tube. If you change sizes or the camera angle, change `src/web/scene/rig.ts` too.

The surfaces are procedural. The studio light is `studio.exr`, which ships with Blender (Poly Haven, CC0). `MARK.png` and `BNB.png` are 512 px copies of `public/favicon.svg` and the BNB Chain symbol in `public/brand/partners`.
