extends SceneTree

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var scene = load("res://scenes/visual_v04.tscn").instantiate()
	root.add_child(scene)
	await process_frame
	if scene.cats.size() != 3 or scene.camera == null:
		push_error("Missing cats or camera")
		quit(1)
		return
	for i in 4:
		scene._set_camera(i)
		if scene.camera_index != i:
			push_error("Camera preset failed")
			quit(1)
			return
	var start: Vector3 = scene.cats[1].position
	scene.target = start + Vector3(0.6, 0, 0.4)
	scene.walking = true
	scene._process(0.25)
	if scene.cats[1].position.distance_to(start) < 0.1:
		push_error("Pack movement failed")
		quit(1)
		return
	for viewport_size in [Vector2i(390,844),Vector2i(844,390),Vector2i(1280,720)]:
		root.size = viewport_size
		await process_frame
		scene._layout_hud()
		await process_frame
		var bounds: Rect2 = scene.hud_bottom.get_global_rect()
		var view: Vector2 = root.get_visible_rect().size
		if bounds.position.x < -1 or bounds.position.y < -1 or bounds.end.x > view.x+1 or bounds.end.y > view.y+1:
			push_error("HUD bounds: %s in %s" % [bounds,view])
			quit(1)
			return
		for b in scene.camera_buttons:
			if b.size.y < 54:
				push_error("Button target too small")
				quit(1)
				return
		print("HUD viewport ", view, ": ", bounds, " button ", scene.camera_buttons[0].size)
	print("VISUAL_V04_SMOKE_OK")
	quit(0)
