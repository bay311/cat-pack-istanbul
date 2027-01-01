extends Node3D

const HERO := preload("res://assets/visual_v11/tuxedo.glb")
var cat: Node3D
var camera: Camera3D
var animation: AnimationPlayer
var buttons: Array[Button] = []
var top: PanelContainer
var bottom: PanelContainer
var mode := 1
var flex_active := false
var idle_clip: StringName
var skeleton: Skeleton3D
# Flex is a static diagnostic, so CPU skin once per selected pose, not per frame.
# A GPU/CPU switch deliberately exposes any device-specific skinning defect.
var cpu_mode := true
var pose_index := 0
var cpu_meshes: Array[MeshInstance3D] = []
var original_meshes: Array[MeshInstance3D] = []
var pose_status: Label
var flex_controls: HBoxContainer
var skin_button: Button
const POSES = [
	["Front L", [["fore.L.upper",0.20],["fore.L.lower",-0.55],["fore.L.paw",0.35]]],
	["Front R", [["fore.R.upper",0.20],["fore.R.lower",-0.55],["fore.R.paw",0.35]]],
	["Hind L", [["hind.L.upper",-0.20],["hind.L.lower",0.40],["hind.L.paw",-0.20]]],
	["Hind R", [["hind.R.upper",-0.20],["hind.R.lower",0.40],["hind.R.paw",-0.20]]],
	["Head / tail", [["head",0.17],["neck",-0.10],["ear.L",0.12],["ear.R",-0.12],["tail.00",0.18],["tail.01",0.18],["tail.02",0.18],["tail.03",0.18],["tail.04",0.18],["tail.05",0.18]]]
]

func _ready() -> void:
	var env := WorldEnvironment.new()
	env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR
	env.environment.background_color = Color("#a7aaa7")
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color = Color("#c9d4eb")
	env.environment.ambient_light_energy = 0.66
	add_child(env)
	var key := DirectionalLight3D.new()
	key.light_color = Color("#ffe2bc")
	key.light_energy = 1.0
	key.shadow_enabled = true
	key.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	key.directional_shadow_max_distance = 8.0
	key.shadow_normal_bias = 0.12
	key.shadow_blur = 1.5
	key.rotation_degrees = Vector3(-40,-38,0)
	add_child(key)
	var fill := DirectionalLight3D.new()
	fill.rotation_degrees = Vector3(-18,65,0)
	fill.light_color = Color("#c4d8fc")
	fill.light_energy = 0.38
	add_child(fill)
	var rim := DirectionalLight3D.new()
	rim.rotation_degrees = Vector3(-46,145,0)
	rim.light_color = Color("#ffcf90")
	rim.light_energy = 0.35
	add_child(rim)
	var floor_node := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(18,18)
	floor_node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	floor_node.mesh = plane
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("#a7a099")
	mat.roughness = 1.0
	floor_node.material_override = mat
	floor_node.position.y = -0.018
	add_child(floor_node)
	cat = HERO.instantiate() as Node3D
	add_child(cat)
	for node in cat.find_children("*","MeshInstance3D",true,false):
		var mesh := node as MeshInstance3D
		original_meshes.append(mesh)
		for i in mesh.mesh.get_surface_count():
			var m := mesh.mesh.surface_get_material(i)
			if m is BaseMaterial3D:
				m = m.duplicate() as BaseMaterial3D
				var eye := "iris" in m.resource_name.to_lower()
				if "painted" in m.resource_name.to_lower() or "eyelid" in m.resource_name.to_lower():
					m.vertex_color_use_as_albedo = true
				m.roughness = 0.24 if eye else 0.9
				m.metallic_specular = 0.41 if eye else 0.15
				if not eye:
					m.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
					m.diffuse_mode = BaseMaterial3D.DIFFUSE_LAMBERT_WRAP
				mesh.set_surface_override_material(i,m)
	skeleton = cat.find_children("*","Skeleton3D",true,false)[0] as Skeleton3D
	var anims := cat.find_children("*","AnimationPlayer",true,false)
	if not anims.is_empty():
		animation = anims[0] as AnimationPlayer
		for clip in animation.get_animation_list():
			if clip != "RESET":
				animation.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
				idle_clip = clip
				animation.play(clip)
				break
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.near = 0.05
	camera.far = 120
	add_child(camera)
	camera.current = true
	_build_hud()
	get_viewport().size_changed.connect(_layout)
	_layout()

func _clear_cpu() -> void:
	for m in cpu_meshes:
		m.hide()
		m.queue_free()
	cpu_meshes.clear()
	for m in original_meshes:
		m.show()

func _cpu_snapshot() -> void:
	_clear_cpu()
	if not cpu_mode or not flex_active:
		return
	for original in original_meshes:
		if original.skin == null:
			continue
		var matrices: Array[Transform3D] = []
		for b in original.skin.get_bind_count():
			var idx := skeleton.find_bone(original.skin.get_bind_name(b))
			if idx < 0:
				idx = original.skin.get_bind_bone(b)
			matrices.append(skeleton.get_bone_global_pose(idx) * original.skin.get_bind_pose(b))
		var baked := ArrayMesh.new()
		for surface in original.mesh.get_surface_count():
			var a := original.mesh.surface_get_arrays(surface)
			var vs: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
			var ns: PackedVector3Array = a[Mesh.ARRAY_NORMAL] if a[Mesh.ARRAY_NORMAL] != null else PackedVector3Array()
			var tang: PackedFloat32Array = a[Mesh.ARRAY_TANGENT] if a[Mesh.ARRAY_TANGENT] != null else PackedFloat32Array()
			var bi: PackedInt32Array = a[Mesh.ARRAY_BONES] if a[Mesh.ARRAY_BONES] != null else PackedInt32Array()
			var we: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS] if a[Mesh.ARRAY_WEIGHTS] != null else PackedFloat32Array()
			if not bi.is_empty():
				var stride := bi.size()/vs.size()
				for v in vs.size():
					var point := Vector3.ZERO
					var normal := Vector3.ZERO
					var tangent := Vector3.ZERO
					for j in stride:
						var weight := we[v*stride+j]
						if weight <= 0.0:
							continue
						var t := matrices[bi[v*stride+j]]
						point += (t*vs[v])*weight
						if not ns.is_empty():
							normal += (t.basis * ns[v])*weight
						if not tang.is_empty():
							tangent += (t.basis * Vector3(tang[v*4],tang[v*4+1],tang[v*4+2]))*weight
					vs[v]=point
					if not ns.is_empty():
						ns[v]=normal.normalized()
					if not tang.is_empty():
						tangent=tangent.normalized()
						tang[v*4]=tangent.x
						tang[v*4+1]=tangent.y
						tang[v*4+2]=tangent.z
				a[Mesh.ARRAY_VERTEX]=vs
				a[Mesh.ARRAY_NORMAL]=ns
				if not tang.is_empty():
					a[Mesh.ARRAY_TANGENT]=tang
				a[Mesh.ARRAY_BONES]=null
				a[Mesh.ARRAY_WEIGHTS]=null
			baked.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,a)
			var mat := original.get_surface_override_material(surface)
			if mat == null:
				mat = original.mesh.surface_get_material(surface)
			baked.surface_set_material(surface,mat)
		var snapshot := MeshInstance3D.new()
		snapshot.mesh=baked
		snapshot.skeleton=NodePath("")
		original.get_parent().add_child(snapshot)
		snapshot.transform=original.transform
		cpu_meshes.append(snapshot)
		original.hide()

func _apply_diagnostic_pose() -> void:
	skeleton.reset_bone_poses()
	for data in POSES[pose_index][1]:
		var idx := skeleton.find_bone(data[0])
		var axis := skeleton.get_bone_global_rest(idx).basis.inverse() * Vector3.RIGHT
		var rest_rotation := skeleton.get_bone_rest(idx).basis.get_rotation_quaternion()
		var delta := Quaternion(axis.normalized(),float(data[1]))
		skeleton.set_bone_pose_rotation(idx,(rest_rotation*delta).normalized())
	skeleton.force_update_all_bone_transforms()
	_cpu_snapshot()
	if pose_status != null:
		pose_status.text=POSES[pose_index][0]+" · "+("CPU" if cpu_mode else "GPU")
		skin_button.text="Show GPU" if cpu_mode else "Show CPU"

func _next_diagnostic_pose() -> void:
	pose_index=(pose_index+1)%POSES.size()
	_apply_diagnostic_pose()
	_pose(4)

func _toggle_skinning() -> void:
	cpu_mode=not cpu_mode
	_apply_diagnostic_pose()

func _set_flex(enabled: bool) -> void:
	if enabled == flex_active:
		return
	flex_active=enabled
	flex_controls.visible=enabled
	if animation != null:
		animation.stop()
	skeleton.reset_bone_poses()
	if not enabled:
		_clear_cpu()
		pose_status.text="Character review"
		if animation != null and idle_clip != &"":
			animation.play(idle_clip)
		return
	pose_index=0
	_apply_diagnostic_pose()

func _pose(index: int) -> void:
	mode = index
	_set_flex(index == 4)
	var target := Vector3(0,0.96,0.05)
	var offset := Vector3(0,0.6,6)
	var h := 2.45
	var w := 1.1
	if index == 1:
		offset = Vector3(3.5,0.85,5)
		w = 2.05
	elif index == 2:
		offset = Vector3(6,0.45,0)
		w = 2.85
	elif index == 3:
		offset = Vector3(0,0.06,5)
		target = Vector3(0,1.49,0.74)
		h = 1.05
		w = 0.83
	elif index == 4:
		offset = Vector3(-4.8 if pose_index in [1,3] else 4.8,0.8,4)
		w = 2.75
	var v := get_viewport().get_visible_rect().size
	camera.size = maxf(h,w / maxf(0.1,v.x/v.y))
	camera.position = target + offset
	camera.look_at(target)
	for i in buttons.size():
		buttons[i].set_pressed_no_signal(i == mode)

func _panel(layer: CanvasLayer) -> PanelContainer:
	var panel := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#f8f0e5")
	style.border_color = Color("#cbbca9")
	style.set_border_width_all(1)
	style.set_corner_radius_all(16)
	style.content_margin_left = 10
	style.content_margin_right = 10
	style.content_margin_top = 8
	style.content_margin_bottom = 8
	panel.add_theme_stylebox_override("panel",style)
	layer.add_child(panel)
	return panel

func _button(parent: HBoxContainer,title: String,action: Callable, toggle := false) -> Button:
	var button := Button.new()
	button.text = title
	button.custom_minimum_size = Vector2(0,54)
	button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	button.toggle_mode = toggle
	button.pressed.connect(action)
	parent.add_child(button)
	return button

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var theme := Theme.new()
	theme.default_font_size = 18
	theme.set_color("font_color","Label",Color("#263a34"))
	theme.set_color("font_color","Button",Color("#343e39"))
	theme.set_color("font_hover_color","Button",Color("#343e39"))
	theme.set_color("font_pressed_color","Button",Color("#fff8eb"))
	for state in ["normal","hover","pressed"]:
		var style := StyleBoxFlat.new()
		style.bg_color = Color("#e8e2d5") if state != "pressed" else Color("#497a6e")
		style.set_corner_radius_all(10)
		theme.set_stylebox(state,"Button",style)
	top = _panel(layer)
	top.theme = theme
	var header_col := VBoxContainer.new()
	top.add_child(header_col)
	var header := HBoxContainer.new()
	header_col.add_child(header)
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(col)
	var title := Label.new()
	title.text = "Tuxedo · v0.11"
	title.add_theme_font_size_override("font_size",21)
	col.add_child(title)
	pose_status = Label.new()
	pose_status.text = "Character review"
	pose_status.add_theme_font_size_override("font_size",15)
	col.add_child(pose_status)
	var street := _button(header,"Street",func(): get_tree().change_scene_to_file("res://scenes/visual_v11.tscn"))
	street.custom_minimum_size.x = 76
	street.size_flags_horizontal = Control.SIZE_SHRINK_END
	flex_controls=HBoxContainer.new()
	header_col.add_child(flex_controls)
	skin_button=_button(flex_controls,"Show GPU",_toggle_skinning)
	_button(flex_controls,"Next pose",_next_diagnostic_pose)
	flex_controls.hide()
	bottom = _panel(layer)
	bottom.theme = theme
	var row := HBoxContainer.new()
	bottom.add_child(row)
	for i in 5:
		var b := _button(row,["Front","3/4","Side","Face","Flex"][i],func(): _pose(i),true)
		buttons.append(b)

func _layout() -> void:
	var view := get_viewport().get_visible_rect().size
	var ratio := 1.0
	if OS.has_feature("web"):
		var css_width = JavaScriptBridge.eval("window.innerWidth")
		if css_width != null and float(css_width) > 0:
			ratio = clampf(view.x/float(css_width),0.5,4.0)
	var v := view/ratio
	for p in [top,bottom]:
		p.scale = Vector2.ONE * ratio
	top.size = Vector2(minf(340,v.x-20),0)
	top.position = Vector2(10,10)*ratio
	bottom.size = Vector2(minf(560,v.x-20),0)
	bottom.position = Vector2((v.x-bottom.size.x)/2,v.y-bottom.size.y-10)*ratio
	_pose(mode)
