extends SceneTree
func _initialize(): call_deferred("_run")
func _run():
	var review = load("res://scenes/cat_review_v10.tscn").instantiate()
	root.add_child(review)
	await process_frame
	var sk: Skeleton3D = review.skeleton
	var meshes = review.cat.find_children("*","MeshInstance3D",true,false)
	review._pose(4)
	sk.force_update_all_bone_transforms()
	var count := 0
	var max_shift := 0.0
	var min_y := 1000.0
	var max_y := -1000.0
	var max_rest_error := 0.0
	var paw_max_y := -1000.0
	for m in meshes:
		if m.skin == null: continue
		var matrix: Array[Transform3D] = []
		var rest: Array[Transform3D] = []
		for b in m.skin.get_bind_count():
			var i: int = sk.find_bone(m.skin.get_bind_name(b))
			if i < 0: i = m.skin.get_bind_bone(b)
			matrix.append(sk.get_bone_global_pose(i) * m.skin.get_bind_pose(b))
			rest.append(sk.get_bone_global_rest(i) * m.skin.get_bind_pose(b))
		for surface in m.mesh.get_surface_count():
			var a = m.mesh.surface_get_arrays(surface)
			var vs: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
			var bi: PackedInt32Array = a[Mesh.ARRAY_BONES]
			var we: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
			if bi.is_empty(): continue
			var stride: int = bi.size()/vs.size()
			for v in vs.size():
				var p := Vector3.ZERO
				var r := Vector3.ZERO
				var source := vs[v]
				for k in stride:
					var w := we[v*stride+k]
					if w <= 0: continue
					var b := bi[v*stride+k]
					p += (matrix[b]*source)*w
					r += (rest[b]*source)*w
				max_rest_error = maxf(max_rest_error, source.distance_to(r))
				max_shift = maxf(max_shift, p.distance_to(r))
				min_y = minf(min_y,p.y)
				max_y = maxf(max_y,p.y)
				if source.x>0.06 and source.y<0.11 and source.z>0.35:
					paw_max_y = maxf(paw_max_y,p.y)
				count += 1
	print("SKIN CHECK vertices=",count, " max displacement=",max_shift," rest error=",max_rest_error, " y bounds=",min_y,",",max_y, " raised paw max y=",paw_max_y)
	if count == 0 or max_shift > 0.4 or max_rest_error > 0.01 or paw_max_y > 0.4:
		push_error("unexpected skin deformation"); quit(1); return
	quit(0)
