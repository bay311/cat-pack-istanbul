# Visual PoC v0.4 — cats and touch HUD

Run `res://scenes/visual_v04.tscn` in Godot 4.8, GL Compatibility. v0.2/v0.3 and the production scene are unchanged. The harbor and detail models are reused.

- Redesigned heads, cheeks, ears, paws, eyelids, eyes and curved tails. Distinct head/body proportions and tabby/van/tuxedo coat patterns. Cat review meshes: 35–36k triangles each; Godot import generates LODs, but real-device performance is unverified.
- Editable Blender source: `art_source/visual_v04/cat_sculpt_review.blend`; generator: `godot/tools/build_visual_v04_cats.py`. The review PNG is a Blender render, not a Godot screenshot.
- HUD: 54 CSS-pixel intended touch targets on Web, 19px text, 21px heading; bottom camera bar (Play / District / Cats / Pier) and separate expandable FX controls. Camera keeps the group visible on portrait screens. Contact and shadow toggle remain; SSAO toggle removed because GL Compatibility does not implement it.
- Headless smoke test validated movement, all camera presets, and HUD bounds/minimum touch size for 390×844, 844×390 and 1280×720. Exported and booted the single-thread Web pack in headless Godot.
- Still not final character art: no skeletal animation, grooming/texture maps or device 60 FPS validation. The stage remains isolated for visual review.
