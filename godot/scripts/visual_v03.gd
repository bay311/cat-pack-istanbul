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
	var model := load("res://assets/visual_v03/" + kind + ".glb").instantiate() as Node3D
	var factor := 1.12
	model.scale = Vector3.ONE * factor
	model.position.y = 0.0
	cat.add_child(model)
	_matte_cat(model)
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
					if "vertex painted fur" in label or "iris radial" in label:
						m.vertex_color_use_as_albedo = true
					m.roughness = 0.36 if eye else 0.93
					m.metallic_specular = 0.22 if eye else 0.0
					m.specular_mode = BaseMaterial3D.SPECULAR_SCHLICK_GGX if eye else BaseMaterial3D.SPECULAR_DISABLED
					m.diffuse_mode = BaseMaterial3D.DIFFUSE_LAMBERT if eye else BaseMaterial3D.DIFFUSE_LAMBERT_WRAP
					mi.set_surface_override_material(i,m)
	for ch in n.get_children():
		_matte_cat(ch)

func _set_camera(idx: int) -> void:
	camera_index = idx
	var focus := Vector3(0, 3.0, -1)
	var offset := Vector3(25, 27, 34)
	camera.size = 26.5
	if idx == 1:
		focus = Vector3(0, 0.9, 1.8)
		offset = Vector3(3.5, 3.8, 11)
		camera.size = 4.8
	elif idx == 2:
		focus = Vector3(4, 0.1, 5.5)
		offset = Vector3(13, 13, 16)
		camera.size = 11
	elif idx == 3:
		focus = Vector3(0, 1.1, 0.8)
		offset = Vector3(8, 8.2, 13)
		camera.size = 10.5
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

func _button(row: HBoxContainer, title: String, action: Callable) -> void:
	var b := Button.new()
	b.text = title
	b.custom_minimum_size = Vector2(0,44)
	b.pressed.connect(action)
	row.add_child(b)

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(12,12)
	layer.add_child(panel)
	var stack := VBoxContainer.new()
	panel.add_child(stack)
	var label := Label.new()
	label.text = "Galata / Karaköy — Visual v0.3"
	stack.add_child(label)
	stats = Label.new()
	stack.add_child(stats)
	var row := HBoxContainer.new()
	stack.add_child(row)
	_button(row,"Play",func(): _set_camera(3))
	_button(row,"District",func(): _set_camera(0))
	_button(row,"Cats",func(): _set_camera(1))
	_button(row,"Pier",func(): _set_camera(2))
	var effects := HBoxContainer.new()
	stack.add_child(effects)
	_button(effects,"Shadows",func(): sun.shadow_enabled = not sun.shadow_enabled)
	_button(effects,"SSAO test",func(): environment.ssao_enabled = not environment.ssao_enabled)
	_button(effects,"Contact",func():
		for s in contacts: s.visible = not s.visible)
