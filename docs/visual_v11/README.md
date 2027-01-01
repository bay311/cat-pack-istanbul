# v0.11 — facial proportions and skin deformation diagnostic

Experimental only; the production game and other two cats are unchanged.
The v0.10/v0.10.1 source and commits remain available.

## Art
- Narrower, closer-set eyes, more rounded cheek/cranial contour, stronger
  brow and nasal bridge, smaller nose, continuous sculpted muzzle and throat.
  Taller, thinner ears and continuous white chin-to-bib paint.
- The source is still a sculpt prototype rather than final likeness. The
  supplied concept shows only a limited set of views; facial expression,
  fine fur detail and ears need further art review.

## Skinning
The previous foreleg field left medial vertices anchored to the torso;
the first v0.11 stress test also found excessive stretching at the hind
crotch and tail/torso boundary. The new region weights blend continuously
at shoulder, hind thigh, neck, and tail root, with fully limb-local weights
on free lower limbs. Runtime decimation is followed by explicit
normalization and four-influence capping (including free-limb classification).
The 33-bone rig and idle animation are retained.

Flex now offers five diagnostic poses (front left/right, hind left/right,
head/neck/ears/tail) and explicit CPU/GPU skinning comparison. CPU presents
an actual static mesh calculated from the imported skin matrices and
weights, without relying on GPU skinning. GPU mode shows the original
animated mesh, not a replacement. CPU calculation happens only on pose or
mode change. This is not production animation or a guaranteed mobile fix;
Safari's WebGL2 rendering still needs device verification. The preview floor
does not cast shadows and uses a compact plane to address observed self-shadow stripes.

## Rebuild

    blender -b --python godot/tools/build_visual_v11_tuxedo.py
    blender -b art_source/visual_v11/tuxedo_rigged.blend --python godot/tools/repaint_visual_v11_throat.py
    blender -b art_source/visual_v11/tuxedo_rigged.blend --python godot/tools/reweight_visual_v11.py
    blender -b art_source/visual_v11/tuxedo_rigged.blend --python godot/tools/optimize_visual_v11_tuxedo.py
    blender -b art_source/visual_v11/tuxedo_rigged.blend --python godot/tools/render_visual_v11_views.py
    blender -b art_source/visual_v11/tuxedo_rigged.blend --python godot/tools/render_visual_v11_diagnostics.py
    blender -b art_source/visual_v11/tuxedo_rigged.blend --python godot/tools/render_visual_v11_clay.py

Runtime mesh: 37,255 triangles before vertex splitting. Full gait cycles,
production retopology, eyelid/eye/jaw animation, iOS GPU verification,
and sustained mobile FPS are not validated here.

Godot 4.8 import + mesh regression passes over 23,399 imported vertices and
105,158 tested triangle edges in each of five poses: normalized weights,
bind-pose error below 0.0001, CPU snapshot matches calculated vertices,
zero wrong-limb influences below the free-limb boundary (above 1%),
zero tested edges stretched beyond 1.8x. Maximum edge ratio:
1.696 / 1.517 / 1.547 / 1.668 / 1.356 (front L/R, hind L/R, head/tail).
The tests establish CPU geometry behavior; actual iPhone GPU rendering has
not been verified. The review provides both paths explicitly to compare.
