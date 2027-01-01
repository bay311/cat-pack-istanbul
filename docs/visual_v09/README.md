# v0.9 — anatomically located forelimb elbows

The v0.8 head, eyes, torso and hindquarters are preserved. The front limbs now have a posterior elbow at the lower edge of the ribcage: the humerus slopes back from the shoulder joint, the elbow has a restrained olecranon contour, and radius/ulna slope forward toward the carpus. The sweep remains a single continuous implicit surface with the same 33 named skeleton bones. The fore upper/lower/paw rest joints were moved to match the geometry. The Godot smoke test checks the actual imported rest geometry (elbow behind both shoulder and wrist) for both sides, in addition to idle and skin.

The optional elbow-pose.png is a controlled offline Blender flexion test of the same rig, not a completed locomotion animation. The production game scene and other cats are unchanged. The four-view character review remains available.

Rebuild:
    blender -b --python godot/tools/build_visual_v09_tuxedo.py
    blender -b art_source/visual_v09/tuxedo_rigged.blend --python godot/tools/optimize_visual_v09_tuxedo.py
    blender -b art_source/visual_v09/tuxedo_rigged.blend --python godot/tools/render_visual_v09_clay.py
    blender -b art_source/visual_v09/tuxedo_rigged.blend --python godot/tools/render_visual_v09_elbow_pose.py

Full gait cycles, IK, production retopology and mobile FPS remain to be tested.

Godot smoke passed, including both elbow rest checks, weighted skin, idle, four camera views and street. The controlled flex pose still shows a mild shoulder/axilla fold, to be refined during production weight painting. The headless dummy renderer reports null-material diagnostics on disposal; real mobile performance not verified.
