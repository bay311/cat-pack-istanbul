extends SceneTree

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var scene = load("res://scenes/visual_v05.tscn").instantiate()
	root.add_child(scene)
	await process_frame
	if scene.cats.size() != 3 or scene.camera == null:
		push_error("Missing cats or camera")
		quit(1)
		return
	for cat in scene.cats:
		var skeletons: Array[Node] = cat.find_children("*", "Skeleton3D", true, false)
		var players: Array[Node] = cat.find_children("*", "AnimationPlayer", true, false)
		if skeletons.size() != 1 or skeletons[0].get_bone_count() < 25 or players.is_empty() or not players[0].is_playing():
			push_error("Missing weighted rig or playing idle: " + cat.name)
			quit(1)
			return
		var sk := skeletons[0] as Skeleton3D
		var meshes: Array[Node] = cat.find_children("*", "MeshInstance3D", true, false)
		var bound := false
		for mesh in meshes:
			if mesh.skin != null and mesh.skin.get_bind_count() >= 25:
				bound = true
		if not bound:
			push_error("Missing skin binding: " + cat.name)
			quit(1)
			return
		var head := sk.find_bone("head")
		var before := sk.get_bone_pose_rotation(head)
		players[0].seek(0.5, true)
		var after := sk.get_bone_pose_rotation(head)
		if before.is_equal_approx(after):
			push_error("Animation did not change head pose: " + cat.name)
			quit(1)
			return
		print("RIG: ", cat.name, " bones=", sk.get_bone_count(), " clip=", players[0].current_animation)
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
	print("VISUAL_V05_SMOKE_OK")
	quit(0)
