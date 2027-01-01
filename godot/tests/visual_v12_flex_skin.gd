extends SceneTree

# Validate all imported skin weights, positions, and actual CPU diagnostic
# geometry under moderate joint poses, not just bone rotations.
func _initialize(): call_deferred("_run")

func _run():
	var review = load("res://scenes/cat_review_v12.tscn").instantiate()
	root.add_child(review)
	await process_frame
	var sk: Skeleton3D = review.skeleton
	review._pose(4)
	for pose in review.POSES.size():
		if pose > 0: review._next_diagnostic_pose()
		await process_frame
		sk.force_update_all_bone_transforms()
		var count := 0
		var max_shift := 0.0
		var max_rest_error := 0.0
		var max_snapshot_error := 0.0
		var max_weight_error := 0.0
		var max_edge_ratio := 1.0
		var edge_stretch_count := 0
		var edge_count := 0
		var wrong_limb := 0
		for mi in review.original_meshes.size():
			var m: MeshInstance3D = review.original_meshes[mi]
			if m.skin == null: continue
			var matrix: Array[Transform3D] = []
			var rest: Array[Transform3D] = []
			var names: Array[String] = []
			for b in m.skin.get_bind_count():
				var i := sk.find_bone(m.skin.get_bind_name(b))
				if i < 0: i = m.skin.get_bind_bone(b)
				matrix.append(sk.get_bone_global_pose(i) * m.skin.get_bind_pose(b))
				rest.append(sk.get_bone_global_rest(i) * m.skin.get_bind_pose(b))
				names.append(sk.get_bone_name(i))
			if m.visible or not review.cpu_meshes[mi].visible:
				push_error("CPU diagnostic not visible"); quit(1); return
			for surface in m.mesh.get_surface_count():
				var a = m.mesh.surface_get_arrays(surface)
				var snap = review.cpu_meshes[mi].mesh.surface_get_arrays(surface)
				var vs: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
				var cpu: PackedVector3Array = snap[Mesh.ARRAY_VERTEX]
				var bi: PackedInt32Array = a[Mesh.ARRAY_BONES]
				var we: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
				if bi.is_empty(): continue
				var stride: int = bi.size()/vs.size()
				for v in vs.size():
					var p := Vector3.ZERO
					var r := Vector3.ZERO
					var source := vs[v]
					var total := 0.0
					var active := 0
					for k in stride:
						var w := we[v*stride+k]
						if w <= 0: continue
						var b := bi[v*stride+k]
						if b < 0 or b >= matrix.size():
							push_error("Invalid bone index"); quit(1); return
						p += (matrix[b]*source)*w
						r += (rest[b]*source)*w
						total += w
						active += 1
						# Detached lower limbs must never be anchored to torso or opposite legs.
						if source.y < 0.48 and source.y > 0.007 and w > 0.01:
							var prefix := "fore." if source.z>0.0 else "hind."
							var side := "L." if source.x>0.0 else "R."
							if not names[b].begins_with(prefix+side): wrong_limb += 1
					if active > 4 or not p.is_finite():
						push_error("Bad skin weights"); quit(1); return
					max_weight_error=maxf(max_weight_error,absf(total-1.0))
					max_rest_error = maxf(max_rest_error, source.distance_to(r))
					max_shift = maxf(max_shift, p.distance_to(r))
					max_snapshot_error = maxf(max_snapshot_error,p.distance_to(cpu[v]))
					count+=1
				var ids: PackedInt32Array = a[Mesh.ARRAY_INDEX]
				for t in range(0,ids.size(),3):
					for e in 3:
						var i := ids[t+e]
						var j := ids[t+(e+1)%3]
						var old := vs[i].distance_to(vs[j])
						if old < 0.006: continue
						edge_count+=1
						var ratio := cpu[i].distance_to(cpu[j])/old
						max_edge_ratio=maxf(max_edge_ratio,ratio)
						if ratio > 1.8: edge_stretch_count+=1
		print("POSE ",review.POSES[pose][0]," vertices=",count," weight_error=",max_weight_error," bind_error=",max_rest_error," snapshot_error=",max_snapshot_error," max_displacement=",max_shift," max_edge_ratio=",max_edge_ratio," stretched_edges=",edge_stretch_count,"/",edge_count," wrong_limb=",wrong_limb)
		if count == 0 or count > 2400 or max_weight_error > 0.002 or max_rest_error > 0.002 or max_snapshot_error > 0.0001 or max_shift>0.65 or max_edge_ratio>3.0 or wrong_limb>0:
			push_error("Invalid deformation in "+review.POSES[pose][0]); quit(1); return
	# GPU toggle restores original skinned mesh (comparison on device).
	review._toggle_skinning()
	await process_frame
	if not review.cpu_meshes.is_empty() or not review.original_meshes[0].visible:
		push_error("GPU toggle failed"); quit(1); return
	review._toggle_skinning()
	await process_frame
	review._pose(1)
	await process_frame
	if not review.cpu_meshes.is_empty() or not review.original_meshes[0].visible or not review.animation.is_playing():
		push_error("Idle restore failed"); quit(1); return
	print("ALL_FLEX_SURFACES_OK")
	quit()
