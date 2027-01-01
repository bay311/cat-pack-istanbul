extends Node3D

const HERO := preload("res://assets/visual_v10/tuxedo.glb")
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

func _ready() -> void:
	var env := WorldEnvironment.new()
	env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR
	env.environment.background_color = Color("#a7aaa7")
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color = Color("#c9d4eb")
	env.environment.ambient_light_energy = 0.48
	add_child(env)
	var key := DirectionalLight3D.new()
	key.light_color = Color("#ffe2bc")
	key.light_energy = 1.0
	key.shadow_enabled = true
	key.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	key.directional_shadow_max_distance = 8.0
	key.shadow_normal_bias = 0.18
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
	plane.size = Vector2(200,200)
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

func _set_flex(enabled: bool) -> void:
	if enabled == flex_active:
		return
	flex_active = enabled
	if animation != null:
		animation.stop()
	skeleton.reset_bone_poses()
	if not enabled:
		if animation != null and idle_clip != &"":
			animation.play(idle_clip)
		return
	for data in [["fore.L.upper",0.20],["fore.L.lower",-0.55],["fore.L.paw",0.35]]:
		var idx := skeleton.find_bone(data[0])
		var axis := skeleton.get_bone_global_rest(idx).basis.inverse() * Vector3.RIGHT
		# Godot pose rotation is an absolute parent-local orientation,
		# not Blender's relative pose delta. Preserve imported rest rotation.
		var rest_rotation := skeleton.get_bone_rest(idx).basis.get_rotation_quaternion()
		var delta := Quaternion(axis.normalized(),float(data[1]))
		skeleton.set_bone_pose_rotation(idx, (rest_rotation * delta).normalized())
	skeleton.force_update_all_bone_transforms()
	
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
		offset = Vector3(4.8,0.8,4)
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
	var header := HBoxContainer.new()
	top.add_child(header)
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(col)
	var title := Label.new()
	title.text = "Tuxedo · v0.10.1"
	title.add_theme_font_size_override("font_size",21)
	col.add_child(title)
	var sub := Label.new()
	sub.text = "Character review"
	sub.add_theme_font_size_override("font_size",15)
	col.add_child(sub)
	var street := _button(header,"Street",func(): get_tree().change_scene_to_file("res://scenes/visual_v10.tscn"))
	street.custom_minimum_size.x = 76
	street.size_flags_horizontal = Control.SIZE_SHRINK_END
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
	top.size = Vector2(minf(300,v.x-20),0)
	top.position = Vector2(10,10)*ratio
	bottom.size = Vector2(minf(560,v.x-20),0)
	bottom.position = Vector2((v.x-bottom.size.x)/2,v.y-bottom.size.y-10)*ratio
	_pose(mode)
