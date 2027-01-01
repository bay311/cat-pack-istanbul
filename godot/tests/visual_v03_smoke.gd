extends SceneTree

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var scene = load("res://scenes/visual_v03.tscn").instantiate()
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
	print("VISUAL_V03_SMOKE_OK")
	quit(0)
