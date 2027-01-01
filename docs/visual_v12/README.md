# v0.12 — mobile low-poly derivative

The v0.11 source and preview were preserved in `backup/visual-v0.11-before-lowpoly` before editing. Only the experimental black-and-white cat is updated, not the production scene or the other cats.

| Metric | v0.11 | v0.12 |
| --- | ---: | ---: |
| Imported vertices (Godot 4.8) | 23,399 | 2,202 |
| GLB triangles | 37,255 | 2,831 |
| Bones | 33 | 33 |

The low-poly Blender mesh has 1,466 vertices before UV/material/normal splits. QEM simplification preserves the sculpt silhouette; this is not manually authored quad retopology. New 512x512 albedo and tangent-space normal maps transfer detail from the original; the iris uses a 128x128 texture. Four normalized bone influences maximum. The idle animation and skeleton are retained.

Godot skin regression: all five diagnostic poses pass with zero wrong-limb influences and zero tested edges above 1.8x stretch; worst edge ratio 1.456. A 2,400-imported-vertex cap is applied to the test. The full gait cycle, actual Safari GPU rendering and on-device 60 FPS remain unverified. This is a preview for art and rig approval.

Rebuild from the preserved v0.11 source:

    blender -b art_source/visual_v11/tuxedo_rigged.blend --python godot/tools/build_visual_v12_lowpoly.py
    blender -b art_source/visual_v12/tuxedo_lowpoly.blend --python godot/tools/render_visual_v12_views.py
    blender -b art_source/visual_v12/tuxedo_lowpoly.blend --python godot/tools/render_visual_v12_wire.py
    blender -b art_source/visual_v12/tuxedo_lowpoly.blend --python godot/tools/render_visual_v12_diagnostics.py
