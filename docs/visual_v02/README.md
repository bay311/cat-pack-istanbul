# Cat Pack Istanbul — Visual vertical slice v0.2
Base commit: b1bf765 (experiment/ortho-preview). Additive experiment, no changes to main.tscn, main game scripts, renderer or export presets. Do not merge into the production scene without the owner's visual approval.

## Run
From the repository root with Godot 4.8:
```sh
godot --headless --path godot --editor --import
godot --path godot res://scenes/visual_v02.tscn
godot --headless --path godot --script res://tests/visual_v02_smoke.gd
```
Or open the scene and F6. Three camera presets, visual effects toggles, FPS/draw telemetry. Tap/click the central plaza to move the pack; their present models are unrigged sitting placeholders and slide rather than walk. There is deliberately no route or collision system in this isolated scene.

## Assets and style
- Original deterministic Blender generator, seven modular houses, rendered roof tiles, frame/window trim, stone terraces, Galata-inspired tower, plants, piers and boats.
- Three original rounded cat model variations (Van-inspired, tuxedo and ginger), each merged into a single mesh with multiple material surfaces.
- Shared material palette; built-in Lambert and restrained procedural surface variation without custom light(), low-contrast paving, animated opaque water shader.
- Single shadowed sun, ambient lighting, cat contact quads and optional SSAO. No baked lightmap or AO atlas in this version.
- Static GLB source counts (not actual visible draw calls): harbor 101442 triangles / 222 material primitives; cats 31318 triangles / 20 material primitives. Total approx. 133k triangles, 242 material primitives before shadows and culling. Actual frame performance on iPhone/Android is unmeasured.

## Source
`art_source/visual_v02/harbor_source.blend` is an editable Blender file. To regenerate models and offline previews:
```sh
blender -b -t 8 --python godot/tools/build_visual_v02.py
```
The Blender previews in this folder are offline Cycles renders, not Godot screenshots. Their indirect lighting cannot be assumed to match real-time GL Compatibility. The preview renderer here has no GPU or OIDN denoiser; some grain is visible.

## Review and next pass
The target references are a richly textured painterly harbor, varied natural façades, rounded cinematic cats with cohesive anatomy and delicate fur detail. This v0.2 is a geometry/layout and palette blockout, not visual parity. Next: add hand-painted texture atlases and UVs; refine architectural proportions, stonework, Galata tower details, typography and clutter; replace or sculpt/rig the toy-like prototype cats with anatomically coherent meshes and painted coat patterns; bake static lighting and AO; add a mobile benchmark. Do not claim 60 FPS until tested on devices. Web export is not packaged: install matching Godot 4.8 Web templates and export a separate PoC entry scene.

## Tests
Imported and started isolated Godot 4.8 GL Compatibility project in headless mode. Headless dummy renderer does not validate real GPU shader execution, soft shadow appearance or SSAO. Blender geometry was rendered offline and inspected. No production files changed.
