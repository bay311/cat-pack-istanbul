# Visual PoC v0.3 — sculpted cats and harbor detail

Separate visual test scene: `res://scenes/visual_v03.tscn`. GL Compatibility; no Forward+ features. v0.2 remains intact.

- Three original, smooth, voxel-fused cat sculpts with vertex-painted coat patterns, sculpted ears, paws and tails, almond eyes and whiskers. 28,454 triangles and 14 material primitives per cat before engine import; these are review meshes, not final mobile LODs.
- Café furniture, lanterns, flower boxes, ropes, barrel details, signage, tower gallery: 26,868 triangles / 11 primitives in one detail GLB.
- Closer default Play camera, District/Cats/Pier presets, gentle animated water, contact shadows and matte surroundings.
- `cats-review.png` and `harbor-review.png` are offline Blender review renders, not screenshots of the Web renderer.
- Final editable Blender source: `art_source/visual_v03/harbor_v03_source.blend`. Rebuild in order using `godot/tools/build_visual_v03_cats.py` then `build_visual_v03_details.py` (the former produces the intermediate .blend).
- Headless Godot 4.8 test: scene loads, 3 cats, all four cameras and movement pass. Single-thread Web PCK built and checked. Actual iPhone WebGL2 shading and 60 FPS still require device measurements. Models are not skinned/rigged yet; the preview moves/bobs the static cat models.
