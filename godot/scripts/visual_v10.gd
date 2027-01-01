extends Node3D

const HARBOR := preload("res://assets/visual_v02/harbor.glb")
const DETAILS := preload("res://assets/visual_v03/harbor_details.glb")
const SEA := preload("res://shaders/visual_v03_water.gdshader")
const SURFACE := preload("res://shaders/visual_v02_surface.gdshader")
const CONTACT := preload("res://shaders/contact_shadow.gdshader")
var camera: Camera3D
var sun: DirectionalLight3D
var environment: Environment
var cats: Array[Node3D] = []
var target := Vector3.ZERO
var walking := false
var camera_index := 0
var contacts: Array[MeshInstance3D] = []
var stats: Label
var timer := 0.0
var surface_cache: Dictionary = {}
var hud_top: PanelContainer
var hud_bottom: PanelContainer
var hud_effects: PanelContainer
var camera_buttons: Array[Button] = []
var hud_theme: Theme

func _ready() -> void:
	var harbor := HARBOR.instantiate() as Node3D
	add_child(harbor)
	_prepare_world(harbor)
	var detail := DETAILS.instantiate() as Node3D
	add_child(detail)
	_prepare_world(detail)
	var world := WorldEnvironment.new()
	environment = Environment.new()
	environment.background_mode = Environment.BG_COLOR
	environment.background_color = Color("#86B5C8")
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color("#D0DFEE")
	environment.ambient_light_energy = 0.53
	environment.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	environment.ssao_enabled = false
	environment.ssao_radius = 0.55
	environment.ssao_intensity = 0.65
	world.environment = environment
	add_child(world)
	sun = DirectionalLight3D.new()
	sun.light_color = Color("#FFE7C6")
	sun.light_energy = 0.84
	sun.rotation_degrees = Vector3(-49, -28, 0)
	sun.shadow_enabled = true
	sun.shadow_blur = 1.4
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 45.0
	sun.shadow_normal_bias = 0.35
	add_child(sun)
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.near = 0.2
	camera.far = 120.0
	add_child(camera)
	camera.current = true
	_set_camera(3)
	_spawn_cat("van", Vector3(-1.65, 0.08, 1.8))
	_spawn_cat("tuxedo", Vector3(0.0, 0.08, 2.0))
	_spawn_cat("ginger", Vector3(1.65, 0.08, 1.75))
	_build_hud()

func _prepare_world(n: Node) -> void:
	if n is MeshInstance3D:
		var mesh_node := n as MeshInstance3D
		if "Sea" in mesh_node.name:
			var m := ShaderMaterial.new()
			m.shader = SEA
			mesh_node.material_override = m
			mesh_node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		elif mesh_node.mesh:
			for i in mesh_node.mesh.get_surface_count():
				var old := mesh_node.mesh.surface_get_material(i)
				if not old is BaseMaterial3D:
					continue
				var label := old.resource_name.to_lower()
				if not ("plaster" in label or "limestone" in label or "roof" in label or "cedar" in label or "paving" in label):
					continue
				var key := old.get_instance_id()
				if not surface_cache.has(key):
					var m := ShaderMaterial.new()
					m.shader = SURFACE
					m.set_shader_parameter("base_color", old.albedo_color)
					m.set_shader_parameter("detail", 0.035 if "paving" in label else 0.085)
					surface_cache[key] = m
				mesh_node.set_surface_override_material(i,surface_cache[key])
	for child in n.get_children():
		_prepare_world(child)

func _spawn_cat(kind: String, p: Vector3) -> void:
	var cat := Node3D.new()
	cat.name = kind
	cat.position = p
	add_child(cat)
	var model := load("res://assets/visual_v10/tuxedo.glb" if kind == "tuxedo" else "res://assets/visual_v05/" + kind + ".glb").instantiate() as Node3D
	var factor := 1.18
	model.scale = Vector3.ONE * factor
	model.position.y = 0.0
	cat.add_child(model)
	_matte_cat(model)
	var players := model.find_children("*", "AnimationPlayer", true, false)
	for node in players:
		var player := node as AnimationPlayer
		for clip in player.get_animation_list():
			if "idle" in clip.to_lower() or clip == "Animation":
				player.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
				player.play(clip)
				break
	cats.append(cat)
	var shadow := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(0.95, 1.2)
	shadow.mesh = plane
	var material := ShaderMaterial.new()
	material.shader = CONTACT
	material.set_shader_parameter("shadow_color", Color(0.18,0.19,0.23,0.33))
	shadow.material_override = material
	shadow.position = Vector3(0, 0.015, 0)
	shadow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	cat.add_child(shadow)
	contacts.append(shadow)

func _matte_cat(n: Node) -> void:
	if n is MeshInstance3D:
		var mi := n as MeshInstance3D
		if mi.mesh:
			for i in mi.mesh.get_surface_count():
				var old := mi.mesh.surface_get_material(i)
				if old is BaseMaterial3D:
					var m := old.duplicate() as BaseMaterial3D
					m.metallic = 0.0
					var label := m.resource_name.to_lower()
					var eye := "iris" in label or "pupil" in label or "glint" in label
					if "short fur painted" in label or "iris painted globe" in label:
						m.vertex_color_use_as_albedo = true
					m.roughness = 0.24 if eye else 0.91
					m.metallic_specular = 0.42 if eye else 0.10
					m.specular_mode = BaseMaterial3D.SPECULAR_SCHLICK_GGX if eye else BaseMaterial3D.SPECULAR_DISABLED
					m.diffuse_mode = BaseMaterial3D.DIFFUSE_LAMBERT if eye else BaseMaterial3D.DIFFUSE_LAMBERT_WRAP
					if "short fur painted" in label and m.normal_enabled:
						m.normal_scale = 0.38
					mi.set_surface_override_material(i,m)
	for ch in n.get_children():
		_matte_cat(ch)

func _set_camera(idx: int) -> void:
	camera_index = idx
	for i in camera_buttons.size():
		camera_buttons[i].set_pressed_no_signal([3,0,1,2][i] == idx)
	var focus := Vector3(0, 3.0, -1)
	var offset := Vector3(25, 27, 34)
	camera.size = 26.5
	if idx == 1:
		focus = Vector3(0, 0.9, 1.8)
		offset = Vector3(1.5, 2.7, 11)
		camera.size = 4.4
	elif idx == 2:
		focus = Vector3(4, 0.1, 5.5)
		offset = Vector3(13, 13, 16)
		camera.size = 11
	elif idx == 3:
		focus = Vector3(0, 1.1, 0.8)
		offset = Vector3(8, 8.2, 13)
		camera.size = 9.6
	var v := get_viewport().get_visible_rect().size
	if v.x < v.y:
		camera.keep_aspect = Camera3D.KEEP_WIDTH
		camera.size = {0:24.0,1:5.3,2:10.2,3:7.3}[idx]
	else:
		camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.position = focus + offset
	camera.look_at(focus)

func _unhandled_input(event: InputEvent) -> void:
	var point := Vector2.ZERO
	if event is InputEventScreenTouch and event.pressed:
		point = event.position
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		point = event.position
	else:
		return
	var ray := camera.project_ray_normal(point)
	var origin := camera.project_ray_origin(point)
	if absf(ray.y) < 0.001:
		return
	var t := (0.08 - origin.y) / ray.y
	var hit := origin + ray * t
	if t > 0 and hit.x >= -3.0 and hit.x <= 3.0 and hit.z >= 0.8 and hit.z <= 3.4:
		target = hit
		walking = true

func _process(delta: float) -> void:
	if walking and cats.size() == 3:
		var leader := cats[1]
		var dir := target - leader.position
		if dir.length() < 0.06:
			walking = false
		else:
			leader.position = leader.position.move_toward(target, delta * 1.7)
			for i in [0,2]:
				var goal := leader.position + Vector3(-1.25 if i == 0 else 1.25, 0, 0.25)
				goal.x = clampf(goal.x,-3.6,3.6)
				goal.z = clampf(goal.z,0.8,3.4)
				cats[i].position = cats[i].position.move_toward(goal,delta * 1.6)
	timer += delta
	if timer > 0.5:
		timer = 0.0
		stats.text = "%d FPS  |  %d draws" % [Engine.get_frames_per_second(),RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)]

func _style(bg: Color, border: Color, radius: int = 14) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = bg
	box.border_color = border
	box.set_border_width_all(1)
	box.set_corner_radius_all(radius)
	box.content_margin_left = 12
	box.content_margin_right = 12
	box.content_margin_top = 8
	box.content_margin_bottom = 8
	return box

func _button(row: HBoxContainer, title: String, action: Callable, is_toggle := false) -> Button:
	var b := Button.new()
	b.text = title
	b.custom_minimum_size = Vector2(0,54)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.toggle_mode = is_toggle
	b.pressed.connect(action)
	row.add_child(b)
	return b

func _hud_panel(layer: CanvasLayer) -> PanelContainer:
	var panel := PanelContainer.new()
	panel.theme = hud_theme
	panel.add_theme_stylebox_override("panel", _style(Color("#f8f0e5"), Color("#d1c0a8"), 18))
	layer.add_child(panel)
	return panel

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	hud_theme = Theme.new()
	hud_theme.default_font_size = 19
	hud_theme.default_font = ThemeDB.fallback_font
	hud_theme.set_color("font_color", "Label", Color("#303e3b"))
	for state in ["font_color","font_hover_color","font_focus_color"]:
		hud_theme.set_color(state,"Button",Color("#33443e"))
	hud_theme.set_color("font_pressed_color","Button",Color("#fff8ec"))
	hud_theme.set_stylebox("normal","Button",_style(Color("#f8f0e5"),Color("#c8bba8"),12))
	hud_theme.set_stylebox("hover","Button",_style(Color("#e6e4ce"),Color("#a9ad91"),12))
	hud_theme.set_stylebox("pressed","Button",_style(Color("#48786c"),Color("#3c675d"),12))
	hud_theme.set_stylebox("focus","Button",_style(Color(0,0,0,0),Color("#6b9587"),12))
	hud_theme.set_constant("separation","HBoxContainer",6)
	hud_theme.set_constant("separation","VBoxContainer",4)

	hud_top = _hud_panel(layer)
	var header := HBoxContainer.new()
	hud_top.add_child(header)
	var stack := VBoxContainer.new()
	stack.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(stack)
	var title := Label.new()
	title.text = "Cat Pack · v0.10.1"
	title.add_theme_font_size_override("font_size",21)
	stack.add_child(title)
	stats = Label.new()
	stats.text = "Visual preview"
	stats.add_theme_font_size_override("font_size",15)
	stack.add_child(stats)
	var fx := _button(header,"Model",func(): get_tree().change_scene_to_file("res://scenes/cat_review_v10.tscn"))
	fx.size_flags_horizontal = Control.SIZE_SHRINK_END
	fx.custom_minimum_size = Vector2(82,54)

	hud_bottom = _hud_panel(layer)
	var row := HBoxContainer.new()
	hud_bottom.add_child(row)
	for idx in [3,0,1,2]:
		var labels := {3:"Play",0:"District",1:"Cats",2:"Pier"}
		var b := _button(row,labels[idx],func(): _set_camera(idx),true)
		camera_buttons.append(b)
	_set_camera(camera_index)

	hud_effects = _hud_panel(layer)
	var effects := HBoxContainer.new()
	hud_effects.add_child(effects)
	var sh := _button(effects,"Shadows",func(): sun.shadow_enabled = not sun.shadow_enabled,true)
	sh.set_pressed_no_signal(true)
	var co := _button(effects,"Contact",func():
		for ss in contacts: ss.visible = not ss.visible,true)
	co.set_pressed_no_signal(true)
	hud_effects.hide()
	get_viewport().size_changed.connect(_layout_hud)
	_layout_hud()

func _layout_hud() -> void:
	var view := get_viewport().get_visible_rect().size
	_set_camera(camera_index)
	var ratio := 1.0
	# Web canvases use device pixels, but touch targets need CSS-pixel sizing.
	if OS.has_feature("web"):
		var css_width = JavaScriptBridge.eval("window.innerWidth")
		if css_width != null and float(css_width) > 0.0:
			ratio = clampf(view.x / float(css_width),0.5,4.0)
	var logical := view / ratio
	var margin := 10.0
	for panel in [hud_top,hud_bottom,hud_effects]:
		panel.scale = Vector2.ONE * ratio
	var max_width := maxf(0.0,logical.x - margin * 2)
	hud_top.size = Vector2(minf(280.0,max_width),0)
	hud_top.position = Vector2(margin,margin) * ratio
	# Four large camera buttons stay within the safe viewport even in portrait.
	hud_bottom.size = Vector2(minf(680.0,max_width),0)
	hud_bottom.position = Vector2((logical.x-hud_bottom.size.x)*0.5, logical.y-hud_bottom.size.y-margin) * ratio
	hud_effects.size = Vector2(minf(280.0,max_width),0)
	hud_effects.position = Vector2(margin,margin+hud_top.size.y+6) * ratio
