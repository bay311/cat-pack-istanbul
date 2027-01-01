extends SceneTree

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var review = load("res://scenes/cat_review_v12.tscn").instantiate()
	root.add_child(review)
	await process_frame
	var skeletons: Array[Node] = review.cat.find_children("*","Skeleton3D",true,false)
	var meshes: Array[Node] = review.cat.find_children("*","MeshInstance3D",true,false)
	if skeletons.size() != 1 or skeletons[0].get_bone_count() != 33 or meshes.is_empty() or review.animation == null or not review.animation.is_playing():
		push_error("Hero rig not imported"); quit(1); return
	var sk := skeletons[0] as Skeleton3D
	for name in ["root","pelvis","head","fore.L.paw","hind.R.paw","tail.05","eye.L","eye.R","lid.upper.L","lid.lower.R","jaw"]:
		if sk.find_bone(name) < 0:
			push_error("Missing bone "+name); quit(1); return
	# Blender -Y is Godot +Z: the elbow must sit behind both shoulder and wrist.
	for lr in ["L","R"]:
		var shoulder := sk.get_bone_global_rest(sk.find_bone("fore."+lr+".upper")).origin
		var elbow := sk.get_bone_global_rest(sk.find_bone("fore."+lr+".lower")).origin
		var wrist := sk.get_bone_global_rest(sk.find_bone("fore."+lr+".paw")).origin
		if not (shoulder.y > elbow.y and elbow.y > wrist.y and elbow.z < shoulder.z-0.05 and elbow.z < wrist.z-0.05):
			push_error("Forelimb elbow rest geometry not anatomical: "+lr); quit(1); return
		print("Elbow ",lr," shoulder=",shoulder," elbow=",elbow," wrist=",wrist)
	var bound := false
	for m in meshes:
		if m.skin != null and m.skin.get_bind_count() >= 33: bound = true
	if not bound:
		push_error("Missing skin binding"); quit(1); return
	var old := sk.get_bone_pose_rotation(sk.find_bone("head"))
	review.animation.seek(0.5,true)
	if old.is_equal_approx(sk.get_bone_pose_rotation(sk.find_bone("head"))):
		push_error("Idle not deforming"); quit(1); return
	for size in [Vector2i(390,844),Vector2i(844,390),Vector2i(1280,720)]:
		root.size = size
		await process_frame
		review._layout()
		await process_frame
		for i in 5:
			review._pose(i)
			if review.mode != i or not review.buttons[i].button_pressed:
				push_error("View switch failed"); quit(1); return
		if not review.flex_active or review.animation.is_playing():
			push_error("Flex pose not applied"); quit(1); return
		# Reference positions measured from the actual Blender pose, converted
		# Blender (x,y,z) -> Godot (x,z,-y). Checking the actual chain catches
		# the absolute-quaternion bug that a nonidentity rotation cannot detect.
		var expected := {
			"fore.L.upper": Vector3(0.145, 0.85, 0.378),
			"fore.L.lower": Vector3(0.145, 0.571013, 0.193904),
			"fore.L.paw": Vector3(0.151, 0.255032, 0.509380),
			"fore.R.upper": Vector3(-0.145, 0.85, 0.378),
			"fore.R.lower": Vector3(-0.145, 0.54, 0.253),
			"fore.R.paw": Vector3(-0.151, 0.135, 0.441)
		}
		for name in expected:
			var actual := sk.get_bone_global_pose(sk.find_bone(name)).origin
			if actual.distance_to(expected[name]) > 0.002:
				push_error("Flex differs from Blender: "+name+" "+str(actual)); quit(1); return
		# Re-layout and reselect must not accumulate rotations.
		review._layout()
		review._pose(4)
		for name in expected:
			if sk.get_bone_global_pose(sk.find_bone(name)).origin.distance_to(expected[name]) > 0.002:
				push_error("Flex pose drift: "+name); quit(1); return
		review._pose(0)
		if review.flex_active or not review.animation.is_playing():
			push_error("Idle not restored after flex"); quit(1); return
		sk.force_update_all_bone_transforms()
		for name in expected:
			var i := sk.find_bone(name)
			if not sk.get_bone_pose_rotation(i).is_equal_approx(sk.get_bone_rest(i).basis.get_rotation_quaternion()):
				push_error("Limb not restored: "+name); quit(1); return
		var bounds: Rect2 = review.bottom.get_global_rect()
		if bounds.position.x < -1 or bounds.position.y < -1 or bounds.end.x > root.size.x + 1 or bounds.end.y > root.size.y + 1:
			push_error("HUD overflow"); quit(1); return
		print("Viewport ",size, " HUD ",bounds)
	review.queue_free()
	await process_frame
	var street = load("res://scenes/visual_v12.tscn").instantiate()
	root.add_child(street)
	await process_frame
	if street.cats.size() != 3 or street.cats[1].find_children("*","Skeleton3D",true,false)[0].get_bone_count() != 33:
		push_error("Street hero rig missing"); quit(1); return
	print("VISUAL_V12_SMOKE_OK, 33 bones, weighted skin, idle pose, four camera views, flex pose matches Blender, street")
	quit(0)
