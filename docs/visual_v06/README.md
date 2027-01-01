# Character v0.6 — Tuxedo standing study

Only the black-and-white hero is revised. The other two cats remain v0.5 until the new style is approved. The production scene is unchanged.

Changes: original continuous standing quadruped sculpt, slimmer limb proportions, narrower skull and cheek volumes, sculpted ear shells, recessed almond-shaped eye openings and separate skin/lid/iris geometry. Painted fur color, micro normal, tapered whiskers, muted nose. The Blender study is rendered with soft studio lights rather than in-engine lighting.

The shared 26-bone body rig is extended with 7 facial bones (two eyes, four lids, jaw). Rest pose is on four paws. Weighted skin and looped skeletal idle are verified in Godot. Facial controls are bound, but production blinking, eye movement, mouth deformation, gait cycles and IK are not yet tuned. Runtime GLB is approximately 41.5k triangles; no physical iPhone FPS measurement yet.

Review scene: res://scenes/cat_review_v06.tscn (Front / 3/4 / Side / Face). Street button opens the previous harbor with the new hero and two existing cats. Model button returns to review. The preview does not replace the main game scene.

Rebuild:
```
blender -b --python godot/tools/build_visual_v06_tuxedo.py
blender -b art_source/visual_v06/tuxedo_rigged.blend --python godot/tools/optimize_visual_v06_tuxedo.py
```
Test: Godot 4.8 headless script res://tests/visual_v06_smoke.gd. Render views in docs/visual_v06 are from the higher-density editable Blender source; Web uses a reduced mesh.
