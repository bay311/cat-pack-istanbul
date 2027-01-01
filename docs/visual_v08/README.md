# v0.8 — cheek and shoulder sculpt correction

A targeted correction to v0.7 based on visual feedback, preserving the standing pose, continuous implicit mesh, eyes, hindquarters and tail. Lower cheeks taper inward to the jaw; whisker-pad displacement and muzzle mask reduced. Anterior ribcage, lower neck and sternum are narrower and lifted. Forelimb attachment profile is refined, with a softer localized axillary groove and a less generous smooth union; a continuous shoulder-to-elbow sweep remains. No production scene or other cats changed.

Blender 4.3+ with numpy and scipy:

    blender -b --python godot/tools/build_visual_v08_tuxedo.py
    blender -b art_source/visual_v08/tuxedo_rigged.blend --python godot/tools/optimize_visual_v08_tuxedo.py
    blender -b art_source/visual_v08/tuxedo_rigged.blend --python godot/tools/render_visual_v08_clay.py

Review scene: res://scenes/cat_review_v08.tscn. Four camera presets and Street button; Model returns to review. Shared 33-bone skeleton and idle rig retained. Blinking, gait cycles, production retopology and device FPS remain unverified.

Godot headless smoke: pass for weighted skin, 33 joints, idle pose, four camera views, viewport layout, street. Null-material diagnostics from the headless dummy renderer appeared at disposal as before; physical iPhone/WebGL rendering and FPS remain to be checked.
