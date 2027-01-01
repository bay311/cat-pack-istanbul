# Character v0.7 — continuous anatomically shaped sculpture

Rebuilt the black-and-white hero's underlying geometry, rather than layering primitive masses. Body, head, forelegs, hindlegs and ear shells are generated as spline-controlled cross-sections in a single signed implicit field, using smooth blends and sculpt displacements for the nasal bridge, cheeks, whisker pads, eye sockets, toe clefts and cartilage. The tail is a continuous tapered sweep. The zero surface is triangulated, voxel-remeshed and polished in Blender. The eye globes are complete 3D spheres seated in carved orbital apertures; they are not eye-shaped overlays.

The high-density editable Blender source is art_source/visual_v07/tuxedo_rigged.blend. The runtime GLB uses material-aware mesh reduction. Shared 33-bone skeleton, facial controls and weighted skin retained, neutral standing pose and looped idle. Facial/gait animations and manual production retopology remain work in progress. Only the black-and-white cat is revised, the other two remain v0.5. No production game scene changes.

## Rebuild

Blender 4.3+ with numpy and scipy (the sculpt uses PCHIP spline profiles, implicit field and Gaussian polish).

    blender -b --python godot/tools/build_visual_v07_tuxedo.py
    blender -b art_source/visual_v07/tuxedo_rigged.blend --python godot/tools/optimize_visual_v07_tuxedo.py
    blender -b art_source/visual_v07/tuxedo_rigged.blend --python godot/tools/render_visual_v07_clay.py

Review scene: res://scenes/cat_review_v07.tscn with Front / 3/4 / Side / Face. Street opens the harbor and Model returns. Renders use the higher-density editable source. Clay render reveals the underlying form independently of coat. Test: res://tests/visual_v07_smoke.gd. iPhone FPS not yet measured.

Validation: runtime mesh 41,538 triangles, 33 skin joints, one continuous coat/skin surface (weld by position, one connected component). Godot headless smoke passed for weighted skin, idle motion, camera controls and street. Dummy renderer emitted null-material diagnostics at scene disposal, as in v0.6; real mobile render/FPS not yet verified.
