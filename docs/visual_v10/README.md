# v0.10 — rounder feline face and articulated elbows

A separate character review based on v0.9 (no changes to the production game).
The continuous sculpt revises the cranial profile, cheek-to-jaw taper, paired
whisker pads, smaller nose, more rounded socket apertures with sculpted orbital
tissue, thinner ears and finer, slightly asymmetric whiskers/coat blaze.
The pre-existing 33-bone quadruped hierarchy is retained. Elbow landmarks
remain behind the shoulder and wrist; the forelimb loft and shoulder blend
are smoother. Explicit joint-weight transitions replace nearest-bone switching
in the forelegs. The Blender armature uses preserve-volume skinning; the
exported glTF uses conventional linear skinning in Godot.

The experimental character review includes Front, 3/4, Side, Face and Flex
(a static actual skeletal elbow-flex test; not a complete walk cycle).
The other two cats and production game are unchanged.

Rebuild from the Godot project's parent directory:
    blender -b --python godot/tools/build_visual_v10_tuxedo.py
    blender -b art_source/visual_v10/tuxedo_rigged.blend --python godot/tools/optimize_visual_v10_tuxedo.py
    blender -b art_source/visual_v10/tuxedo_rigged.blend --python godot/tools/render_visual_v10_views.py
    blender -b art_source/visual_v10/tuxedo_rigged.blend --python godot/tools/render_visual_v10_clay.py
    blender -b art_source/visual_v10/tuxedo_rigged.blend --python godot/tools/render_visual_v10_elbow_pose.py

Full gait cycles, production retopology, eye/lid animation, IK and real mobile
FPS are not validated by this review. The reference is a visual direction,
not a claim of exact likeness.

Godot 4.8 headless smoke: passed (33 bones, skin bindings, imported elbow rest
coordinates, idle, four camera views, Flex and return to idle, street scene,
HUD at portrait/landscape/desktop). Runtime optimized mesh: 37,211 triangles.
The dummy renderer prints null material diagnostics at disposal, as on v0.9.

## v0.10.1 Flex hotfix

Godot 4 pose quaternions are parent-local absolute orientations, while the
Blender pose renderer applies a relative rotation. The v0.10 Flex button
overwrote the imported rest orientation, sending the paw above the shoulder.
Compose rest rotation with the relative delta instead. The smoke test now
compares six global joint positions against the measured Blender pose
(tolerance 0.002 m), checks repeated layout/selection and idle restoration.
The mesh and source rig are unchanged; the residual shoulder skin fold is
a separate art issue. Mobile visual performance still requires device testing.
