class_name GameWorld
extends Node3D

signal return_to_menu

const TOON_SHADER := preload("res://shaders/ghibli_palette_toon.gdshader")
const FOLIAGE_SHADER := preload("res://shaders/ghibli_cloud_foliage.gdshader")
const WATER_SHADER := preload("res://shaders/ghibli_water.gdshader")
const SKY_SHADER := preload("res://shaders/ghibli_sky.gdshader")

var initial_breed_id: String = "ragdoll"
var initial_season_idx: int = 0

var _hud: GameHUD
var _cam: Camera3D
var _sun: DirectionalLight3D
var _env: Environment
var _sky_mat: ShaderMaterial
var _lamp_mats: Array[ShaderMaterial] = []
var _window_mats: Array[ShaderMaterial] = []
var _bobbing_boats: Array[Dictionary] = []

# Day-night cycle (calm 360 seconds = 6 min per full day)
var _time_of_day: float = 0.36
const DAY_CYCLE_SECONDS := 360.0

# Pack & Characters
var _pack: Array[CatCharacter] = []
var _active_slot: int = 0
var _strays: Array[CatCharacter] = []
var _pending_stray: CatCharacter = null

# Missions state
var _mice: Array[Dictionary] = []  # {node, pos, dir, speed, alive}
var _mice_caught: int = 0
const TOTAL_MICE := 5

var _milkman_node: Node3D
var _milkman_anim: AnimationPlayer
var _milkman_pos := Vector3(9.5, 0.0, 6.5)
var _milk_can: Node3D
var _milk_can_pos := Vector3(11.0, -0.32, -14.2)
var _has_milk_can: bool = false
var _milk_done: bool = false

var _scent_nodes: Array[MeshInstance3D] = []
var _scent_timer: float = 0.0
var _fx_rings: Array[Dictionary] = []
var _victory_shown: bool = false
var _breath_t: float = 0.0


func _ready() -> void:
	_setup_environment_and_lights()
	_setup_camera()
	_build_karakoy_terrain()
	_build_bosphorus_waterfront()
	_build_istanbul_buildings()
	_build_foliage_and_props()
	_build_missions()
	_setup_pack()
	_setup_hud()
	_refresh_quest_and_minimap()


func _setup_environment_and_lights() -> void:
	_sun = DirectionalLight3D.new()
	_sun.light_color = Color("#FFF0CC")
	_sun.light_energy = 0.88
	_sun.shadow_enabled = true
	_sun.shadow_bias = 0.04
	_sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	_sun.directional_shadow_blend_splits = true
	_sun.directional_shadow_max_distance = 58.0
	_sun.rotation_degrees = Vector3(-42.0, -32.0, 0.0)
	add_child(_sun)

	_sky_mat = ShaderMaterial.new()
	_sky_mat.shader = SKY_SHADER
	var sky := Sky.new()
	sky.sky_material = _sky_mat

	_env = Environment.new()
	_env.background_mode = Environment.BG_SKY
	_env.sky = sky
	_env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	_env.ambient_light_color = Color("#7FA8D6")
	_env.ambient_light_energy = 0.48
	_env.tonemap_mode = Environment.TONE_MAPPER_ACES
	_env.glow_enabled = true
	_env.glow_hdr_threshold = 1.18
	_env.glow_intensity = 0.22
	_env.glow_bloom = 0.04
	_env.fog_enabled = true
	_env.fog_light_color = Color("#8EB8E0")
	_env.fog_density = 0.0065

	var we := WorldEnvironment.new()
	we.environment = _env
	add_child(we)


func _setup_camera() -> void:
	_cam = Camera3D.new()
	_cam.fov = 38.0
	_cam.near = 0.2
	_cam.far = 160.0
	_cam.position = Vector3(0.0, 4.8, 17.0)
	add_child(_cam)
	_cam.current = true


func _make_toon_mat(col: Color, tex: Texture2D = null, uv_s: Vector2 = Vector2.ONE, grad_h: float = 5.0, rim: float = 0.08) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = TOON_SHADER
	m.set_shader_parameter("albedo_color", col)
	if tex != null:
		m.set_shader_parameter("use_texture", true)
		m.set_shader_parameter("albedo_tex", tex)
		m.set_shader_parameter("uv_scale", uv_s)
	m.set_shader_parameter("gradient_height", grad_h)
	m.set_shader_parameter("gradient_strength", 0.20)
	m.set_shader_parameter("shadow_tint", Color(0.46, 0.54, 0.76))
	m.set_shader_parameter("highlight_tint", Color(0.92, 0.88, 0.80))
	m.set_shader_parameter("rim_strength", rim)
	return m


func _add_static_box(center: Vector3, sz: Vector3, mat: Material, rot_deg: Vector3 = Vector3.ZERO) -> void:
	var sb := StaticBody3D.new()
	sb.position = center
	sb.rotation_degrees = rot_deg
	var cs := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = sz
	cs.shape = bs
	sb.add_child(cs)
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = sz
	mi.mesh = bm
	mi.material_override = mat
	sb.add_child(mi)
	add_child(sb)


func _add_floor_plane(center: Vector3, size_xz: Vector2, mat: Material) -> void:
	var sb := StaticBody3D.new()
	sb.position = center
	var cs := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = Vector3(size_xz.x, 1.0, size_xz.y)
	cs.shape = bs
	cs.position = Vector3(0.0, -0.5, 0.0)
	sb.add_child(cs)
	var mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = size_xz
	mi.mesh = pm
	mi.material_override = mat
	sb.add_child(mi)
	add_child(sb)


func _build_karakoy_terrain() -> void:
	var cobble_tex: Texture2D = load("res://assets/textures/ghibli_cobble_clean.png")
	var wood_tex: Texture2D = load("res://assets/textures/ghibli_wood.png")
	var stone_tex: Texture2D = load("res://assets/textures/ghibli_stone_wall.png")
	# Warm muted Ghibli sandstone/cobble tiled densely so cats read with sharp contrast
	var cobble_main := _make_toon_mat(Color(0.68, 0.59, 0.50), cobble_tex, Vector2(18.0, 22.0), 2.0, 0.02)
	var cobble_side := _make_toon_mat(Color(0.68, 0.59, 0.50), cobble_tex, Vector2(9.0, 8.0), 2.0, 0.02)
	var cobble_strip := _make_toon_mat(Color(0.68, 0.59, 0.50), cobble_tex, Vector2(3.5, 8.0), 2.0, 0.02)
	var terrace_mat := _make_toon_mat(Color(0.64, 0.57, 0.49), cobble_tex, Vector2(26.0, 3.0), 2.0, 0.03)
	var cellar_floor_mat := _make_toon_mat(Color(0.46, 0.44, 0.42), cobble_tex, Vector2(6.5, 8.5), 2.0, 0.03)
	var stone_wall_mat := _make_toon_mat(Color(0.76, 0.70, 0.62), stone_tex, Vector2(4.0, 1.0), 2.5, 0.06)
	var ramp_mat := _make_toon_mat(Color(0.66, 0.59, 0.51), wood_tex, Vector2(14.0, 1.0), 2.0, 0.03)

	# Upper Karakoy Plaza & Main Street (Y = 0.0) using PlaneMesh for clean square UV tiling
	_add_floor_plane(Vector3(7.0, 0.0, 4.0), Vector2(30.0, 36.0), cobble_main)       # X: -8..22, Z: -14..22
	_add_floor_plane(Vector3(-15.0, 0.0, -8.0), Vector2(14.0, 12.0), cobble_side)    # X: -22..-8, Z: -14..-2
	_add_floor_plane(Vector3(-15.0, 0.0, 16.0), Vector2(14.0, 12.0), cobble_side)    # X: -22..-8, Z: 10..22
	_add_floor_plane(Vector3(-19.5, 0.0, 4.0), Vector2(5.0, 12.0), cobble_strip)     # X: -22..-17, Z: -2..10

	# Sunken Basement Cellar Courtyard (X: -17..-8, Z: -2..10, floor at Y = -1.35)
	_add_floor_plane(Vector3(-12.5, -1.35, 4.0), Vector2(9.2, 12.2), cellar_floor_mat)
	# Retaining stone walls around cellar (leaving South stairs open at X: -13..-9, Z: 10)
	_add_static_box(Vector3(-12.5, -0.65, -2.1), Vector3(9.2, 1.4, 0.4), stone_wall_mat)
	_add_static_box(Vector3(-17.1, -0.65, 4.0), Vector3(0.4, 1.4, 12.2), stone_wall_mat)
	_add_static_box(Vector3(-7.9, -0.65, 4.0), Vector3(0.4, 1.4, 12.2), stone_wall_mat)
	_add_static_box(Vector3(-15.1, -0.65, 10.1), Vector3(4.0, 1.4, 0.4), stone_wall_mat)
	# Smooth stone stair ramp into cellar (X: -13..-9, Z: 7.4..10.2)
	for step_i in 6:
		var t := float(step_i) / 5.0
		var sy := lerpf(-0.14, -1.22, t)
		var sz := lerpf(9.9, 7.6, t)
		_add_static_box(Vector3(-11.0, sy, sz), Vector3(4.0, 0.28, 0.65), stone_wall_mat)

	# Waterfront Lower Promenade (X: -22..22, Z: -18.5..-14, Y = -0.22) + smooth gentle walkable ramp!
	_add_floor_plane(Vector3(0.0, -0.22, -16.25), Vector2(44.0, 4.5), terrace_mat)
	_add_static_box(Vector3(0.0, -0.14, -14.2), Vector3(40.0, 0.16, 1.6), ramp_mat, Vector3(-8.0, 0.0, 0.0))

	# Invisible boundary rails so cats stay cleanly inside the sunlit district
	_add_invisible_wall(Vector3(-22.5, 2.0, 2.0), Vector3(1.0, 6.0, 44.0))
	_add_invisible_wall(Vector3(22.5, 2.0, 2.0), Vector3(1.0, 6.0, 44.0))
	_add_invisible_wall(Vector3(0.0, 2.0, 22.5), Vector3(46.0, 6.0, 1.0))
	_add_invisible_wall(Vector3(0.0, 2.0, -24.8), Vector3(46.0, 6.0, 1.0))


func _add_invisible_wall(center: Vector3, sz: Vector3) -> void:
	var sb := StaticBody3D.new()
	sb.position = center
	var cs := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = sz
	cs.shape = bs
	sb.add_child(cs)
	add_child(sb)


func _build_bosphorus_waterfront() -> void:
	# Sparkling Ghibli Bosphorus Bay (Z < -18.5)
	var water := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(180.0, 90.0)
	pm.subdivide_width = 36
	pm.subdivide_depth = 18
	water.mesh = pm
	var wmat := ShaderMaterial.new()
	wmat.shader = WATER_SHADER
	water.material_override = wmat
	water.position = Vector3(0.0, -1.10, -62.0)
	add_child(water)

	# Textured Wooden Quay Pier (X: -5.2..+5.2, Z: -24.2..-18.5, top Y = -0.22)
	var wood_tex: Texture2D = load("res://assets/textures/ghibli_wood.png")
	var wood_mat := _make_toon_mat(Color(0.68, 0.48, 0.34), wood_tex, Vector2(3.0, 2.0), 1.5, 0.08)
	var post_mat := _make_toon_mat(Color(0.46, 0.30, 0.19), null, Vector2.ONE, 1.5, 0.08)
	_add_static_box(Vector3(0.0, -0.45, -21.3), Vector3(10.4, 0.46, 5.8), wood_mat)
	for px in [-4.6, 0.0, 4.6]:
		_add_static_box(Vector3(px, -0.6, -23.9), Vector3(0.36, 1.6, 0.36), post_mat)

	# Docked Fishing Boats bobbing gently on the Bosphorus right beside the pier
	var boat1 := _spawn_prop("res://assets/models_v2/props/Boat.glb", Vector3(-7.6, -1.00, -21.2), Vector3(0, 22, 0), 1.35, Color(0.82, 0.75, 0.64), Color(0.24, 0.50, 0.70))
	_bobbing_boats.append({"node": boat1, "base_y": -1.00, "phase": 0.0})
	var boat2 := _spawn_prop("res://assets/models_v2/props/BoatWSail.glb", Vector3(8.2, -1.00, -22.4), Vector3(0, -32, 0), 1.4, Color(0.86, 0.80, 0.70), Color(0.76, 0.38, 0.28))
	_bobbing_boats.append({"node": boat2, "base_y": -1.00, "phase": 2.1})
	var boat3 := _spawn_prop("res://assets/models_v2/props/BoatWSail.glb", Vector3(-13.0, -1.00, -34.0), Vector3(0, 62, 0), 1.75, Color(0.88, 0.84, 0.76), Color(0.80, 0.46, 0.32))
	_bobbing_boats.append({"node": boat3, "base_y": -1.00, "phase": 4.2})

	# Small Swimming Fish near the pier
	var fish: Node3D = load("res://assets/models_v2/props/Fish1.glb").instantiate()
	fish.position = Vector3(-3.2, -0.95, -19.8)
	fish.scale = Vector3.ONE * 0.14
	add_child(fish)
	_bobbing_boats.append({"node": fish, "base_y": -0.95, "phase": 1.2, "orbit": true})


func _spawn_building(glb_path: String, pos: Vector3, rot_y_deg: float, sc: float, wall_col: Color, roof_col: Color, trim_col: Color = Color(0.84, 0.78, 0.68)) -> void:
	var inst: Node3D = load(glb_path).instantiate()
	inst.position = pos
	inst.rotation_degrees = Vector3(0.0, rot_y_deg, 0.0)
	inst.scale = Vector3.ONE * sc
	add_child(inst)

	var wall_m := _make_toon_mat(wall_col, null, Vector2.ONE, 6.0, 0.08)
	var roof_m := _make_toon_mat(roof_col, null, Vector2.ONE, 6.0, 0.10)
	var trim_m := _make_toon_mat(trim_col, null, Vector2.ONE, 5.0, 0.06)
	var wood_m := _make_toon_mat(Color(0.42, 0.27, 0.18), null, Vector2.ONE, 5.0, 0.06)
	var stone_m := _make_toon_mat(Color(0.62, 0.58, 0.54), null, Vector2.ONE, 4.0, 0.06)
	var win_m := _make_toon_mat(Color(0.32, 0.36, 0.44), null, Vector2.ONE, 3.0, 0.10)
	_window_mats.append(win_m)

	_restyle_building_recursive(inst, wall_m, roof_m, trim_m, wood_m, stone_m, win_m)

	if absf(pos.x) < 23.0 and pos.z > -20.0 and pos.z < 22.0:
		var sb := StaticBody3D.new()
		sb.position = pos + Vector3(0.0, 2.2, 0.0)
		sb.rotation_degrees = Vector3(0.0, rot_y_deg, 0.0)
		var cs := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = Vector3(3.4 * sc / 2.0, 4.4, 3.4 * sc / 2.0)
		cs.shape = bs
		sb.add_child(cs)
		add_child(sb)


func _restyle_building_recursive(n: Node, wall_m: Material, roof_m: Material, trim_m: Material, wood_m: Material, stone_m: Material, win_m: Material) -> void:
	if n is MeshInstance3D:
		var mi := n as MeshInstance3D
		if mi.mesh:
			for s in mi.mesh.get_surface_count():
				var orig_m := mi.mesh.surface_get_material(s)
				var mname := ""
				if orig_m:
					mname = orig_m.resource_name.to_lower()
				if "roof" in mname or "bricks" in mname:
					mi.set_surface_override_material(s, roof_m)
				elif "window" in mname or "glass" in mname:
					mi.set_surface_override_material(s, win_m)
				elif "wood" in mname:
					mi.set_surface_override_material(s, wood_m)
				elif "stone" in mname or "dark" in mname or "black" in mname:
					mi.set_surface_override_material(s, stone_m)
				elif "white" in mname or "light" in mname:
					mi.set_surface_override_material(s, trim_m)
				else:
					mi.set_surface_override_material(s, wall_m)
	for ch in n.get_children():
		_restyle_building_recursive(ch, wall_m, roof_m, trim_m, wood_m, stone_m, win_m)


func _build_istanbul_buildings() -> void:
	# West Row framing the alley cleanly (leaving cellar courtyard X:-17..-8, Z:-2..10 open!)
	_spawn_building("res://assets/models_v2/buildings/2Story_Balcony_Mat.glb", Vector3(-16.2, 0.0, 14.5), 90, 1.75, Color("#DE9F76"), Color("#B85038"))
	_spawn_building("res://assets/models_v2/buildings/House_1.glb", Vector3(-11.2, 0.0, -7.8), 90, 1.75, Color("#DFCFAF"), Color("#B64E36"))
	_spawn_building("res://assets/models_v2/buildings/3Story_Balcony_Mat.glb", Vector3(-17.8, 0.0, -11.5), 65, 1.65, Color("#6FA5C4"), Color("#B44E36"))

	# East Market Row framing right side of alley while leaving Milkman market stall clear!
	_spawn_building("res://assets/models_v2/buildings/Inn.glb", Vector3(13.8, 0.0, 11.2), -90, 1.7, Color("#E3D0AE"), Color("#BA5238"))
	_spawn_building("res://assets/models_v2/buildings/House_3.glb", Vector3(14.5, 0.0, 1.0), -90, 1.75, Color("#8EB482"), Color("#B54F38"))
	_spawn_building("res://assets/models_v2/buildings/2Story_GableRoof_Mat.glb", Vector3(11.4, 0.0, -9.2), -105, 1.75, Color("#DC9680"), Color("#B54D35"))

	# South Row behind start spawn framing the alley entrance
	_spawn_building("res://assets/models_v2/buildings/House_2.glb", Vector3(-6.2, 0.0, 18.8), 180, 1.75, Color("#E6D7B8"), Color("#B8523A"))
	_spawn_building("res://assets/models_v2/buildings/House_4.glb", Vector3(6.8, 0.0, 18.8), 180, 1.75, Color("#76ABC8"), Color("#B95038"))

	# Iconic Galata Tower & Bosphorus opposite-shore horizon silhouettes!
	_spawn_building("res://assets/models_v2/buildings/Bell_Tower.glb", Vector3(17.5, -0.5, -24.5), -35, 2.35, Color("#CEBEA4"), Color("#3E6278"))
	_spawn_building("res://assets/models_v2/buildings/3Story_Slim_Mat.glb", Vector3(-19.0, -0.5, -24.0), 40, 2.1, Color("#DFB99B"), Color("#B4543B"))


func _spawn_tree(glb_path: String, pos: Vector3, sc: float, lit_col: Color, shd_col: Color) -> void:
	var inst: Node3D = load(glb_path).instantiate()
	inst.position = pos
	inst.rotation_degrees = Vector3(0.0, randf() * 360.0, 0.0)
	inst.scale = Vector3.ONE * sc
	add_child(inst)

	var leaf_m := ShaderMaterial.new()
	leaf_m.shader = FOLIAGE_SHADER
	leaf_m.set_shader_parameter("leaf_lit", lit_col)
	leaf_m.set_shader_parameter("leaf_shadow", shd_col)
	var trunk_m := _make_toon_mat(Color(0.50, 0.34, 0.22), null, Vector2.ONE, 3.0, 0.08)

	_apply_foliage_recursive(inst, leaf_m, trunk_m)


func _apply_foliage_recursive(n: Node, leaf_m: Material, trunk_m: Material) -> void:
	if n is MeshInstance3D:
		var mi := n as MeshInstance3D
		if mi.mesh:
			for s in mi.mesh.get_surface_count():
				var om := mi.mesh.surface_get_material(s)
				var mn := om.resource_name.to_lower() if om else ""
				if "tree" in mn or "trunk" in mn or "bark" in mn or "wood" in mn:
					mi.set_surface_override_material(s, trunk_m)
				else:
					mi.set_surface_override_material(s, leaf_m)
	for ch in n.get_children():
		_apply_foliage_recursive(ch, leaf_m, trunk_m)


func _spawn_prop(glb_path: String, pos: Vector3, rot_deg: Vector3, sc: float, main_col: Color, accent_col: Color) -> Node3D:
	var inst: Node3D = load(glb_path).instantiate()
	inst.position = pos
	inst.rotation_degrees = rot_deg
	inst.scale = Vector3.ONE * sc
	add_child(inst)
	var m1 := _make_toon_mat(main_col, null, Vector2.ONE, 3.0, 0.12)
	var m2 := _make_toon_mat(accent_col, null, Vector2.ONE, 3.0, 0.14)
	_restyle_simple_recursive(inst, m1, m2)
	return inst


func _restyle_simple_recursive(n: Node, m1: Material, m2: Material) -> void:
	if n is MeshInstance3D:
		var mi := n as MeshInstance3D
		if mi.mesh:
			for s in mi.mesh.get_surface_count():
				mi.set_surface_override_material(s, m1 if s % 2 == 0 else m2)
	for ch in n.get_children():
		_restyle_simple_recursive(ch, m1, m2)


func _build_foliage_and_props() -> void:
	# Cloud-foliage Mediterranean cypress/olive trees & bougainvillea bushes
	_spawn_tree("res://assets/models_v2/nature/Tree2.glb", Vector3(-16.0, 0.0, 12.2), 1.45, Color("#4D8C36"), Color("#235036"))
	_spawn_tree("res://assets/models_v2/nature/Tree4.glb", Vector3(11.8, 0.0, -5.0), 1.4, Color("#56963D"), Color("#265638"))
	_spawn_tree("res://assets/models_v2/nature/Tree1.glb", Vector3(-6.2, 0.0, -10.5), 1.35, Color("#468536"), Color("#204B34"))
	_spawn_tree("res://assets/models_v2/nature/Tree3.glb", Vector3(12.2, 0.0, 13.0), 1.4, Color("#5C983E"), Color("#285438"))
	_spawn_tree("res://assets/models_v2/nature/Bush1.glb", Vector3(-6.6, 0.0, 6.2), 1.15, Color("#52903C"), Color("#245238"))
	_spawn_tree("res://assets/models_v2/nature/Bush2.glb", Vector3(6.8, 0.0, -11.5), 1.25, Color("#C65278"), Color("#6C2A4F"))  # Bougainvillea bush!
	_spawn_tree("res://assets/models_v2/nature/Bush3.glb", Vector3(-7.0, 0.0, 11.2), 1.15, Color("#CC5A7E"), Color("#722E53"))
	_spawn_tree("res://assets/models_v2/nature/Bush2.glb", Vector3(6.4, 0.0, 8.8), 1.1, Color("#C8567B"), Color("#6D2C50"))

	# Central Stone Well / Fountain landmark (X: 0.5, Z: -2.0)
	_spawn_prop("res://assets/models_v2/buildings/Well.glb", Vector3(0.5, 0.0, -2.0), Vector3(0, 18, 0), 1.45, Color("#BEB29E"), Color("#B04C34"))

	# Cozy Benches
	_spawn_prop("res://assets/models_v2/buildings/Bench_1.glb", Vector3(-6.8, 0.0, 12.6), Vector3(0, 65, 0), 1.3, Color("#6C452A"), Color("#483C35"))
	_spawn_prop("res://assets/models_v2/buildings/Bench_2.glb", Vector3(-2.6, -0.35, -15.5), Vector3(0, 0, 0), 1.3, Color("#6C452A"), Color("#483C35"))
	_spawn_prop("res://assets/models_v2/buildings/Bench_1.glb", Vector3(5.8, 0.0, 4.5), Vector3(0, -80, 0), 1.25, Color("#6C452A"), Color("#483C35"))

	# Market Stands (Milkman's stall + Spice/Fish stand)
	_spawn_prop("res://assets/models_v2/buildings/MarketStand_1.glb", Vector3(10.8, 0.0, 6.2), Vector3(0, -90, 0), 1.45, Color("#7A4C2E"), Color("#C45838"))
	_spawn_prop("res://assets/models_v2/buildings/MarketStand_2.glb", Vector3(11.0, 0.0, 1.2), Vector3(0, -90, 0), 1.4, Color("#7A4C2E"), Color("#3E7498"))

	# Alley & Cellar Crates & Barrels
	_spawn_prop("res://assets/models_v2/buildings/Barrel.glb", Vector3(-5.8, 0.0, 7.6), Vector3.ZERO, 1.15, Color("#75482B"), Color("#44464C"))
	_spawn_prop("res://assets/models_v2/buildings/Crate.glb", Vector3(6.6, 0.0, 11.4), Vector3(0, -15, 0), 1.15, Color("#8C5D36"), Color("#644024"))
	_spawn_prop("res://assets/models_v2/buildings/Barrel.glb", Vector3(-15.5, -1.35, 0.0), Vector3.ZERO, 1.25, Color("#75482B"), Color("#44464C"))
	_spawn_prop("res://assets/models_v2/buildings/Barrel.glb", Vector3(-14.3, -1.35, -0.4), Vector3.ZERO, 1.15, Color("#75482B"), Color("#44464C"))
	_spawn_prop("res://assets/models_v2/buildings/Crate.glb", Vector3(-9.5, -1.35, 1.5), Vector3(0, 22, 0), 1.2, Color("#8C5D36"), Color("#644024"))
	_spawn_prop("res://assets/models_v2/buildings/Crate.glb", Vector3(10.8, -0.35, -15.5), Vector3(0, -18, 0), 1.3, Color("#8C5D36"), Color("#644024"))

	# Warm Street Lamps (glow softly at dusk/night)
	for lp in [Vector3(-6.2, 0.0, 10.0), Vector3(6.2, 0.0, 9.0), Vector3(-6.5, 0.0, -7.0), Vector3(6.5, 0.0, -8.5), Vector3(-15.8, -1.35, 5.5)]:
		var lamp: Node3D = load("res://assets/models_v2/props/Streetlight_Single.glb").instantiate()
		lamp.position = lp
		lamp.scale = Vector3.ONE * 1.15
		add_child(lamp)
		var l_iron := _make_toon_mat(Color(0.24, 0.27, 0.32), null, Vector2.ONE, 3.0, 0.1)
		var l_glow := _make_toon_mat(Color(1.0, 0.90, 0.58), null, Vector2.ONE, 2.0, 0.2)
		_lamp_mats.append(l_glow)
		_restyle_simple_recursive(lamp, l_iron, l_glow)


func _build_missions() -> void:
	# Mission 1: 5 Scurrying Mice in the Basement Cellar (Y = -1.35, X: -16..-9, Z: -1..8)
	var mouse_spots := [
		Vector3(-14.5, -1.35, 1.2),
		Vector3(-11.2, -1.35, 2.8),
		Vector3(-15.2, -1.35, 5.8),
		Vector3(-10.0, -1.35, 5.2),
		Vector3(-13.0, -1.35, 0.2),
	]
	for mp in mouse_spots:
		var m_node: Node3D = load("res://assets/models_v2/props/pet_mouse.glb").instantiate()
		m_node.position = mp
		m_node.scale = Vector3.ONE * 0.36
		add_child(m_node)
		# Gentle toon shader on mouse so it looks clean
		var m_mat := _make_toon_mat(Color(0.68, 0.64, 0.62), null, Vector2.ONE, 1.0, 0.22)
		_restyle_simple_recursive(m_node, m_mat, m_mat)
		_mice.append({
			"node": m_node,
			"origin": mp,
			"phase": randf() * TAU,
			"alive": true,
		})

	# Mission 2: Milkman NPC & Lost Milk Can near Pier
	_milkman_node = load("res://assets/models_v2/props/Milkman.glb").instantiate()
	_milkman_node.position = _milkman_pos
	_milkman_node.rotation_degrees = Vector3(0.0, -110.0, 0.0)
	_milkman_node.scale = Vector3.ONE * 0.95
	add_child(_milkman_node)
	_milkman_anim = _find_anim(_milkman_node)
	if _milkman_anim and _milkman_anim.has_animation("Idle"):
		_milkman_anim.get_animation("Idle").loop_mode = Animation.LOOP_LINEAR
		_milkman_anim.play("Idle")
	_spawn_beacon_on(_milkman_node, Color(0.45, 0.85, 1.0, 0.8))

	_milk_can = load("res://assets/models_v2/props/bucket_water.gltf").instantiate()
	_milk_can.position = _milk_can_pos
	_milk_can.scale = Vector3.ONE * 1.45
	add_child(_milk_can)
	var milk_mat := _make_toon_mat(Color(0.96, 0.94, 0.86), null, Vector2.ONE, 1.2, 0.30)
	milk_mat.set_shader_parameter("emission_boost", 0.18)
	_restyle_simple_recursive(_milk_can, milk_mat, milk_mat)
	_spawn_beacon_on(_milk_can, Color(1.0, 0.92, 0.45, 0.85))

	# Mission 3: 3 Recruitable Stray Cats around Karakoy
	var stray_spots := [
		{"pos": Vector3(-5.2, -0.35, -15.5), "breed": "calico"},
		{"pos": Vector3(3.2, 0.0, 0.5), "breed": "tuxedo"},
		{"pos": Vector3(-13.2, 0.0, 14.2), "breed": "turkishvan"},
	]
	for s in stray_spots:
		var cat := CatCharacter.new()
		cat.breed_id = s["breed"]
		cat.is_stray_npc = true
		cat.position = s["pos"]
		add_child(cat)
		_strays.append(cat)


func _spawn_beacon_on(parent: Node3D, col: Color) -> void:
	var torus := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.55
	tm.outer_radius = 0.64
	torus.mesh = tm
	var bm := StandardMaterial3D.new()
	bm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	bm.albedo_color = col
	bm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	torus.material_override = bm
	torus.position = Vector3(0.0, 0.15, 0.0)
	torus.name = "QuestBeacon"
	parent.add_child(torus)


func _find_anim(n: Node) -> AnimationPlayer:
	if n is AnimationPlayer:
		return n as AnimationPlayer
	for ch in n.get_children():
		var r := _find_anim(ch)
		if r:
			return r
	return null


func _setup_pack() -> void:
	var starter := CatCharacter.new()
	starter.breed_id = initial_breed_id
	starter.is_leader = true
	starter.slot_index = 0
	starter.position = Vector3(0.0, 0.2, 9.5)
	add_child(starter)
	starter.meowed.connect(_on_cat_meowed)
	starter.pounced.connect(_on_cat_pounced)
	starter.teleported_to_leader.connect(_on_cat_teleported)
	_pack.append(starter)
	_active_slot = 0


func _setup_hud() -> void:
	_hud = GameHUD.new()
	add_child(_hud)
	_hud.action_jump.connect(func():
		if not _pack.is_empty():
			_pack[_active_slot].trigger_jump()
	)
	_hud.action_pounce.connect(func():
		if not _pack.is_empty():
			_pack[_active_slot].trigger_pounce()
	)
	_hud.action_meow.connect(func():
		if not _pack.is_empty():
			_pack[_active_slot].trigger_meow()
	)
	_hud.action_scent.connect(_trigger_scent_trail)
	_hud.switch_slot.connect(_switch_active_slot)
	_hud.recruit_breed_chosen.connect(_on_recruit_breed_chosen)
	_hud.back_to_menu.connect(func(): emit_signal("return_to_menu"))
	_sync_pack_hud()
	_hud.show_toast("Добро пожаловать в Каракёй! Наведи порядок и собери стаю.", 4.0)


func _sync_pack_hud() -> void:
	var ids: Array = []
	for c in _pack:
		ids.append(c.breed_id)
	_hud.update_pack_slots(ids, _active_slot)


func _switch_active_slot(idx: int) -> void:
	if idx < 0 or idx >= _pack.size() or idx == _active_slot:
		return
	_pack[_active_slot].is_leader = false
	_active_slot = idx
	var new_leader := _pack[_active_slot]
	new_leader.is_leader = true
	new_leader.leader_ref = null
	for i in _pack.size():
		if i != _active_slot:
			_pack[i].leader_ref = new_leader
			_pack[i].follow_offset = Vector3(-1.4 if i % 2 == 1 else 1.4, 0.0, 1.8 + 0.7 * i)
	_spawn_ring(new_leader.global_position, Color(1.0, 0.88, 0.40))
	_sync_pack_hud()
	_hud.show_toast("Лидер стаи: %s" % CatCharacter.BREED_META[new_leader.breed_id]["name"], 2.2)


func _on_cat_meowed(cat: CatCharacter) -> void:
	_spawn_ring(cat.global_position, Color(1.0, 0.86, 0.48))
	_check_recruit_stray(cat.global_position, 4.0)


func _on_cat_pounced(cat: CatCharacter) -> void:
	_spawn_ring(cat.global_position, Color(0.95, 0.56, 0.34))
	_check_catch_mice(cat.global_position, 2.3)


func _on_cat_teleported(_cat: CatCharacter, pos: Vector3) -> void:
	_spawn_ring(pos, Color(0.70, 0.94, 0.58))


func _spawn_ring(pos: Vector3, col: Color) -> void:
	var torus := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.45
	tm.outer_radius = 0.55
	torus.mesh = tm
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color = col
	torus.material_override = mat
	torus.position = pos + Vector3(0.0, 0.14, 0.0)
	add_child(torus)
	_fx_rings.append({"node": torus, "mat": mat, "t": 0.0, "base_col": col})


func _trigger_scent_trail() -> void:
	for sn in _scent_nodes:
		if is_instance_valid(sn):
			sn.queue_free()
	_scent_nodes.clear()
	if _pack.is_empty():
		return
	var target := _get_nearest_objective_pos()
	var start := _pack[_active_slot].global_position + Vector3(0.0, 0.35, 0.0)
	var steps := 12
	for i in range(1, steps + 1):
		var t := float(i) / float(steps)
		var orb := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 0.14
		sm.height = 0.28
		orb.mesh = sm
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color = Color(1.0, 0.88, 0.35, 0.92)
		orb.material_override = mat
		orb.position = start.lerp(target + Vector3(0.0, 0.45, 0.0), t) + Vector3(0.0, sin(t * PI) * 0.6, 0.0)
		add_child(orb)
		_scent_nodes.append(orb)
	_scent_timer = 5.0
	_hud.show_toast("Чутьё указывает путь к ближайшей цели!", 2.5)


func _get_nearest_objective_pos() -> Vector3:
	if _pack.is_empty():
		return Vector3.ZERO
	var p := _pack[_active_slot].global_position
	var best := Vector3.ZERO
	var best_d := 99999.0
	for m in _mice:
		if m["alive"]:
			var d := p.distance_to((m["node"] as Node3D).global_position)
			if d < best_d:
				best_d = d
				best = (m["node"] as Node3D).global_position
	if not _milk_done:
		var m_tgt := _milkman_pos if _has_milk_can else _milk_can_pos
		var dm := p.distance_to(m_tgt)
		if dm < best_d:
			best_d = dm
			best = m_tgt
	for s in _strays:
		if is_instance_valid(s) and s.is_stray_npc:
			var ds := p.distance_to(s.global_position)
			if ds < best_d:
				best_d = ds
				best = s.global_position
	return best


func _process(delta: float) -> void:
	_breath_t += delta
	_update_day_night(delta)
	_update_boats(delta)
	_update_mice(delta)
	_update_fx(delta)
	_update_camera(delta)
	_check_world_interactions()


func _physics_process(delta: float) -> void:
	if _pack.is_empty():
		return
	var leader := _pack[_active_slot]

	# Keyboard + Virtual Joystick (non-inverted, simultaneous Jump/Pounce!)
	var kb := Vector2(
		Input.get_axis("ui_left", "ui_right"),
		Input.get_axis("ui_up", "ui_down")
	)
	if Input.is_key_pressed(KEY_A):
		kb.x -= 1.0
	if Input.is_key_pressed(KEY_D):
		kb.x += 1.0
	if Input.is_key_pressed(KEY_W):
		kb.y -= 1.0
	if Input.is_key_pressed(KEY_S):
		kb.y += 1.0
	var move := kb + _hud.joy_vector
	if move.length() > 1.0:
		move = move.normalized()

	var jump_now := Input.is_action_just_pressed("ui_accept") or Input.is_key_pressed(KEY_SPACE)
	leader.step_leader(delta, move, jump_now)

	# Followers: assist near cellar mice if nearby, otherwise follow leader with bush-teleport catch-up
	for i in _pack.size():
		if i == _active_slot:
			continue
		var f := _pack[i]
		f.leader_ref = leader
		f.has_assist_target = false
		for m in _mice:
			if m["alive"]:
				var mp: Vector3 = (m["node"] as Node3D).global_position
				if f.global_position.distance_to(mp) < 4.5:
					f.assist_target_pos = mp
					f.has_assist_target = true
					break
		f.step_follower(delta)
		if f.has_assist_target:
			_check_catch_mice(f.global_position, 1.35)


func _unhandled_input(ev: InputEvent) -> void:
	if ev is InputEventKey and (ev as InputEventKey).pressed and not (ev as InputEventKey).echo:
		var kc := (ev as InputEventKey).keycode
		if kc == KEY_E or kc == KEY_F or kc == KEY_SHIFT:
			if not _pack.is_empty():
				_pack[_active_slot].trigger_pounce()
		elif kc == KEY_Q or kc == KEY_R:
			if not _pack.is_empty():
				_pack[_active_slot].trigger_meow()
		elif kc == KEY_C or kc == KEY_TAB:
			_trigger_scent_trail()
		elif kc == KEY_1:
			_switch_active_slot(0)
		elif kc == KEY_2:
			_switch_active_slot(1)
		elif kc == KEY_3:
			_switch_active_slot(2)


func _update_day_night(delta: float) -> void:
	_time_of_day = fmod(_time_of_day + delta / DAY_CYCLE_SECONDS, 1.0)
	_hud.update_clock(_time_of_day)

	# 0.0 = midnight, 0.25 = dawn, 0.5 = midday, 0.75 = sunset
	var day_curve := clampf(sin((_time_of_day - 0.18) * TAU) * 0.5 + 0.5, 0.0, 1.0)
	var sunset := clampf(1.0 - absf(_time_of_day - 0.77) * 8.0, 0.0, 1.0) + clampf(1.0 - absf(_time_of_day - 0.23) * 8.0, 0.0, 1.0)
	sunset = clampf(sunset, 0.0, 1.0)
	var night := clampf(1.0 - day_curve * 1.4, 0.0, 1.0)

	_sky_mat.set_shader_parameter("sunset_mix", sunset)
	_sky_mat.set_shader_parameter("night_mix", night)

	# Sun color & elevation (rich warm Ghibli golden-cream without blowing out highlights)
	var sun_col := Color("#FFECC4").lerp(Color("#FF9858"), sunset).lerp(Color("#5C78C4"), night)
	_sun.light_color = sun_col
	_sun.light_energy = lerpf(0.88, 0.36, night)
	var pitch := lerpf(-42.0, -18.0, sunset)
	_sun.rotation_degrees = Vector3(pitch, -32.0 + _time_of_day * 55.0, 0.0)

	# Cool sky-lavender ambient & soft depth fog
	_env.ambient_light_color = Color("#7FA8D6").lerp(Color("#9D7AA8"), sunset * 0.5).lerp(Color("#324572"), night)
	_env.ambient_light_energy = lerpf(0.48, 0.34, night)
	_env.fog_light_color = Color("#8EB8E0").lerp(Color("#D99B78"), sunset * 0.65).lerp(Color("#223254"), night)

	var glow_boost := (night * 0.85 + sunset * 0.35)
	for lm in _lamp_mats:
		lm.set_shader_parameter("emission_boost", glow_boost * 1.2)
	for wm in _window_mats:
		wm.set_shader_parameter("emission_boost", glow_boost * 0.55)


func _update_boats(delta: float) -> void:
	for b in _bobbing_boats:
		var node: Node3D = b["node"]
		var ph: float = b["phase"]
		if b.get("orbit", false):
			node.position.x = -3.2 + sin(_breath_t * 0.8 + ph) * 2.0
			node.position.z = -19.8 + cos(_breath_t * 0.8 + ph) * 1.2
			node.rotation.y = -atan2(cos(_breath_t * 0.8 + ph), -sin(_breath_t * 0.8 + ph))
		else:
			node.position.y = b["base_y"] + sin(_breath_t * 1.3 + ph) * 0.08
			node.rotation.z = sin(_breath_t * 1.1 + ph) * 0.035


func _update_mice(delta: float) -> void:
	for m in _mice:
		if not m["alive"]:
			continue
		var n: Node3D = m["node"]
		var org: Vector3 = m["origin"]
		var ph: float = m["phase"] + _breath_t * 2.4
		var nx := org.x + sin(ph) * 1.65
		var nz := org.z + cos(ph * 0.85) * 1.45
		var dx := nx - n.position.x
		var dz := nz - n.position.z
		n.position = Vector3(nx, org.y, nz)
		if absf(dx) + absf(dz) > 0.001:
			n.rotation.y = atan2(dx, dz)


func _update_fx(delta: float) -> void:
	if _scent_timer > 0.0:
		_scent_timer -= delta
		for i in _scent_nodes.size():
			var orb := _scent_nodes[i]
			if is_instance_valid(orb):
				orb.position.y += sin(_breath_t * 4.0 + i * 0.5) * 0.006
		if _scent_timer <= 0.0:
			for orb in _scent_nodes:
				if is_instance_valid(orb):
					orb.queue_free()
			_scent_nodes.clear()

	for i in range(_fx_rings.size() - 1, -1, -1):
		var r: Dictionary = _fx_rings[i]
		r["t"] += delta * 2.2
		var t: float = r["t"]
		var node: MeshInstance3D = r["node"]
		var mat: StandardMaterial3D = r["mat"]
		var s := 1.0 + t * 2.8
		node.scale = Vector3(s, 1.0, s)
		var bc: Color = r["base_col"]
		mat.albedo_color = Color(bc.r, bc.g, bc.b, maxf(0.0, 1.0 - t))
		if t >= 1.0:
			node.queue_free()
			_fx_rings.remove_at(i)


func _update_camera(delta: float) -> void:
	if _pack.is_empty():
		return
	var leader := _pack[_active_slot]
	# Fixed 2.5D 3/4 framing matching concept HUD + subtle breathing shift
	var breath := Vector3(sin(_breath_t * 0.55) * 0.12, cos(_breath_t * 0.40) * 0.06, 0.0)
	var desired_pos := leader.global_position + Vector3(0.0, 4.4, 7.2) + breath
	_cam.global_position = _cam.global_position.lerp(desired_pos, minf(1.0, delta * 5.5))
	var look_tgt := leader.global_position + Vector3(0.0, 0.95, -2.6) + breath * 0.35
	_cam.look_at(look_tgt, Vector3.UP)


func _check_world_interactions() -> void:
	if _pack.is_empty():
		return
	var leader := _pack[_active_slot]
	var lp := leader.global_position

	# 1. Catch mice on contact
	_check_catch_mice(lp, 1.45)

	# 2. Milkman & Lost Milk Can mission
	if not _milk_done:
		if not _has_milk_can and lp.distance_to(_milk_can_pos) < 1.85:
			_has_milk_can = true
			if is_instance_valid(_milk_can):
				_milk_can.visible = false
			_spawn_ring(_milk_can_pos, Color(0.45, 0.92, 1.0))
			_hud.show_toast("Бидон молока найден! Отнеси его молочнику на рынок.", 3.5)
			_refresh_quest_and_minimap()
		elif _has_milk_can and lp.distance_to(_milkman_pos) < 2.4:
			_milk_done = true
			if _milkman_anim and _milkman_anim.has_animation("Cheer"):
				_milkman_anim.play("Cheer")
			var b := _milkman_node.get_node_or_null("QuestBeacon")
			if b:
				b.visible = false
			_spawn_ring(_milkman_pos, Color(1.0, 0.88, 0.35))
			_hud.show_toast("Молочник благодарен! +25% контроля над Каракёем.", 3.5)
			_refresh_quest_and_minimap()

	# 3. Auto-greet nearby stray cat
	_check_recruit_stray(lp, 1.9)
	_refresh_quest_and_minimap()


func _check_catch_mice(pos: Vector3, radius: float) -> void:
	for m in _mice:
		if not m["alive"]:
			continue
		var n: Node3D = m["node"]
		if pos.distance_to(n.global_position) <= radius:
			m["alive"] = false
			n.visible = false
			_mice_caught += 1
			_spawn_ring(n.global_position, Color(0.95, 0.72, 0.38))
			if _mice_caught >= TOTAL_MICE:
				_hud.show_toast("Подвал очищен от мышей! +25% контроля над районом.", 3.5)
			else:
				_hud.show_toast("Поймана мышь (%d/%d)!" % [_mice_caught, TOTAL_MICE], 1.8)
			_refresh_quest_and_minimap()


func _check_recruit_stray(pos: Vector3, radius: float) -> void:
	if _pending_stray != null:
		return
	for s in _strays:
		if is_instance_valid(s) and s.is_stray_npc:
			if pos.distance_to(s.global_position) < radius:
				_pending_stray = s
				_hud.open_recruit_modal()
				return


func _on_recruit_breed_chosen(breed_id: String) -> void:
	if _pending_stray == null:
		return
	var s := _pending_stray
	_pending_stray = null
	s.set_stray_npc(false)
	s.set_breed(breed_id)
	s.spawn_puff()
	if _pack.size() < 3:
		s.slot_index = _pack.size()
		s.leader_ref = _pack[_active_slot]
		s.follow_offset = Vector3(-1.4 if s.slot_index % 2 == 1 else 1.4, 0.0, 1.8 + 0.6 * s.slot_index)
		s.meowed.connect(_on_cat_meowed)
		s.pounced.connect(_on_cat_pounced)
		s.teleported_to_leader.connect(_on_cat_teleported)
		_pack.append(s)
		_hud.show_toast("В стаю вступил %s! Переключай котов внизу." % CatCharacter.BREED_META[breed_id]["name"], 3.5)
	else:
		# Already 3 cats in pack: swap next companion slot breed cleanly
		var swap_idx := (_active_slot + 1) % 3
		_pack[swap_idx].set_breed(breed_id)
		_pack[swap_idx].spawn_puff()
		s.queue_free()
		_hud.show_toast("Стая обновлена: %s теперь в отряде!" % CatCharacter.BREED_META[breed_id]["name"], 3.0)
	_sync_pack_hud()
	_refresh_quest_and_minimap()


func _refresh_quest_and_minimap() -> void:
	if _hud == null or _pack.is_empty():
		return
	var pct := 15
	if _mice_caught >= TOTAL_MICE:
		pct += 30
	else:
		pct += _mice_caught * 4
	if _milk_done:
		pct += 25
	elif _has_milk_can:
		pct += 10
	pct += (_pack.size() - 1) * 15
	pct = mini(100, pct)

	var q_title := "ЗАДАНИЕ:"
	var q_sub := ""
	if _mice_caught < TOTAL_MICE:
		q_sub = "Подвал пекарни: поймай мышей (%d/%d)" % [_mice_caught, TOTAL_MICE]
	elif not _milk_done:
		q_sub = "Отнеси бидон молочнику на рынок" if _has_milk_can else "Найди бидон молока у причала"
	elif _pack.size() < 3:
		q_sub = "Собери кошачью стаю (%d/3)" % _pack.size()
	else:
		q_title = "ПОБЕДА!"
		q_sub = "Район Каракёй под защитой стаи!"

	_hud.update_quest(q_title, q_sub, pct)

	var pins: Array = []
	for m in _mice:
		if m["alive"]:
			pins.append({"pos": (m["node"] as Node3D).global_position, "color": Color(0.86, 0.42, 0.72)})
	if not _milk_done:
		pins.append({"pos": _milkman_pos if _has_milk_can else _milk_can_pos, "color": Color(0.32, 0.76, 0.96)})
	for s in _strays:
		if is_instance_valid(s) and s.is_stray_npc:
			pins.append({"pos": s.global_position, "color": Color(0.98, 0.80, 0.25)})

	var leader := _pack[_active_slot]
	_hud.update_minimap(leader.global_position, 0.0, pins)

	if pct >= 100 and not _victory_shown:
		_victory_shown = true
		_hud.show_victory()
