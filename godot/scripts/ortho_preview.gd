extends Node3D

const GROUND_SHADER := preload("res://shaders/ghibli_street_ground.gdshader")
const WATER_SHADER := preload("res://shaders/ghibli_water.gdshader")
const HIDE_SHADER := preload("res://shaders/hide_discard.gdshader")
const CONTACT_SHADER := preload("res://shaders/contact_shadow.gdshader")
const POST_SHADER := preload("res://shaders/post_filter.gdshader")
const TEXTURED_TOON_SHADER := preload("res://shaders/ghibli_textured_toon.gdshader")
const PAVING_TEX := preload("res://assets/textures/istanbul_stone_paving.png")
const FONT_BOLD := preload("res://assets/fonts/serif_bold.ttf")

var _cam: Camera3D
var _sun: DirectionalLight3D
var _env: Environment
var _post_mat: ShaderMaterial
var _ground_mat: ShaderMaterial
var _preset_idx := 0
var _visual_idx := 1
var _ssao_on := false
var _hud_lbl: Label
var _hide_mat: ShaderMaterial
var _frame_check_acc := 0.0
var _frame_check_cnt := 0
var _fps_checked := false

const CAM_PRESETS := [
	{"pos": Vector3(17.5, 21.5, 19.5), "target": Vector3(-0.5, 1.0, 0.2), "size": 21.5, "name": "Ракурс 1 (общий квартал)"},
	{"pos": Vector3(10.0, 13.0, 11.5), "target": Vector3(-0.8, 0.8, -0.8), "size": 11.2, "name": "Ракурс 2 (коты, кафе и улочка)"},
	{"pos": Vector3(11.5, 13.5, 18.5), "target": Vector3(1.5, 0.4, 9.2), "size": 11.8, "name": "Ракурс 3 (причал, лодки и рыба)"},
]

const VISUAL_NAMES := [
	"Чистый Ghibli",
	"Акварель Ghibli (облака + бумага)",
	"Солнечный Tilt-Shift",
]


func _ready() -> void:
	var adapter := RenderingServer.get_video_adapter_name().to_lower()
	if OS.has_feature("web"):
		var gl_r := str(JavaScriptBridge.eval("(function(){try{var c=document.createElement('canvas'),g=c.getContext('webgl2')||c.getContext('webgl'),e=g&&g.getExtension('WEBGL_debug_renderer_info');return e?String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)):'';}catch(x){return '';}})()")).to_lower()
		adapter += " " + gl_r
	if "swiftshader" in adapter or "llvmpipe" in adapter or "software" in adapter:
		Engine.max_fps = 4
		_fps_checked = true
	else:
		Engine.max_fps = 60
		_fps_checked = true
	_hide_mat = ShaderMaterial.new()
	_hide_mat.shader = HIDE_SHADER
	_setup_env()
	_setup_camera()
	_build_ground_and_water()
	_build_istanbul_quarter()
	_build_cats()
	_build_post_filter()
	_build_overlay_hud()
	_apply_cam_preset(0)
	_apply_visual_preset(1)


func _process(_delta: float) -> void:
	pass


func _setup_env() -> void:
	# Oblique golden sun from NW (-X, -Z) casting sculptural shadows across street & roofs
	_sun = DirectionalLight3D.new()
	_sun.light_color = Color("#FFE6BE")
	_sun.light_energy = 1.12
	_sun.shadow_enabled = true
	_sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	_sun.directional_shadow_max_distance = 64.0
	_sun.shadow_bias = 0.025
	_sun.shadow_normal_bias = 0.50
	_sun.shadow_blur = 0.0
	_sun.rotation_degrees = Vector3(-34.0, -132.0, 0.0)
	add_child(_sun)

	_env = Environment.new()
	_env.background_mode = Environment.BG_COLOR
	_env.background_color = Color("#9BBDD1")
	_env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	_env.ambient_light_color = Color("#7FA4CA")
	_env.ambient_light_energy = 0.28

	_env.tonemap_mode = Environment.TONE_MAPPER_ACES
	_env.tonemap_exposure = 1.00

	# SSAO toggleable via HUD button (disabled on initial SwiftShader load)
	_env.ssao_enabled = _ssao_on
	_env.ssao_radius = 1.25
	_env.ssao_intensity = 2.0
	_env.ssao_power = 1.4
	_env.ssao_detail = 0.25
	_env.ssao_horizon = 0.08
	_env.ssao_sharpness = 0.75
	_env.ssao_light_affect = 0.25

	_env.glow_enabled = false

	_env.adjustment_enabled = true
	_env.adjustment_saturation = 0.94
	_env.adjustment_contrast = 1.05
	_env.adjustment_brightness = 1.00

	var we := WorldEnvironment.new()
	we.environment = _env
	add_child(we)


func _setup_camera() -> void:
	_cam = Camera3D.new()
	_cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	_cam.near = 0.5
	_cam.far = 150.0
	add_child(_cam)
	_cam.current = true


func _update_hud_title() -> void:
	if _hud_lbl:
		_hud_lbl.text = "%s | %s" % [VISUAL_NAMES[_visual_idx], CAM_PRESETS[_preset_idx]["name"]]


func _apply_cam_preset(idx: int) -> void:
	_preset_idx = clampi(idx, 0, CAM_PRESETS.size() - 1)
	var p: Dictionary = CAM_PRESETS[_preset_idx]
	_cam.position = p["pos"]
	_cam.size = p["size"]
	_cam.look_at(p["target"], Vector3.UP)
	_update_hud_title()


func _apply_visual_preset(v: int) -> void:
	_visual_idx = clampi(v, 0, 2)
	if _visual_idx == 0:
		_sun.light_energy = 1.12
		_env.adjustment_saturation = 0.95
		_env.adjustment_contrast = 1.06
		_ground_mat.set_shader_parameter("shadow_pattern_mode", 0)
	elif _visual_idx == 1:
		_sun.light_energy = 1.16
		_env.adjustment_saturation = 0.94
		_env.adjustment_contrast = 1.07
		_ground_mat.set_shader_parameter("shadow_pattern_mode", 1)
	else:
		_sun.light_energy = 1.22
		_env.adjustment_saturation = 1.00
		_env.adjustment_contrast = 1.08
		_ground_mat.set_shader_parameter("shadow_pattern_mode", 2)
	if _post_mat:
		_post_mat.set_shader_parameter("preset_mode", _visual_idx)
	_update_hud_title()


func _soft_mat(col: Color, _rough: float = 0.88) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = TEXTURED_TOON_SHADER
	m.set_shader_parameter("use_tex", false)
	m.set_shader_parameter("albedo_color", col)
	m.set_shader_parameter("rim_strength", 0.02)
	return m


func _add_contact_shadow(pos: Vector3, sz: Vector2, alpha: float = 0.32, is_box: bool = false) -> void:
	var sh := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = sz
	sh.mesh = pm
	var sm := ShaderMaterial.new()
	sm.shader = CONTACT_SHADER
	sm.set_shader_parameter("shadow_color", Color(0.14, 0.16, 0.22, alpha))
	sm.set_shader_parameter("softness", 0.58 if is_box else 0.72)
	sm.set_shader_parameter("is_box", 1.0 if is_box else 0.0)
	sh.material_override = sm
	sh.position = pos
	add_child(sh)


func _build_ground_and_water() -> void:
	# Wide enclosed street ground (68 x 54 m) so camera never sees floating edge!
	_ground_mat = ShaderMaterial.new()
	_ground_mat.shader = GROUND_SHADER
	_ground_mat.set_shader_parameter("stone_tex", PAVING_TEX)
	_ground_mat.set_shader_parameter("tile_scale", 0.19)
	_ground_mat.set_shader_parameter("stone_tint", Color(0.92, 0.90, 0.87))
	_ground_mat.set_shader_parameter("shadow_tint", Color(0.48, 0.55, 0.70))
	_ground_mat.set_shader_parameter("highlight_tint", Color(0.88, 0.85, 0.80))
	_ground_mat.set_shader_parameter("quay_z", 7.4)

	var street := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(72.0, 44.0)
	street.mesh = pm
	street.material_override = _ground_mat
	street.position = Vector3(0.0, 0.0, -14.0)
	add_child(street)

	# Upper Galata hillside terrace (Z = -19..-10.5) elevating Galata Tower & upper houses!
	var terrace := MeshInstance3D.new()
	var tm := BoxMesh.new()
	tm.size = Vector3(72.0, 2.2, 18.0)
	terrace.mesh = tm
	terrace.material_override = _soft_mat(Color("#B6AE9F"), 0.94)
	terrace.position = Vector3(0.0, 1.0, -18.5)
	add_child(terrace)

	# Raised stone curb & sidewalk along upper shops (Z = -5.5..-10.5)
	var sidewalk := MeshInstance3D.new()
	var swm := BoxMesh.new()
	swm.size = Vector3(72.0, 0.14, 5.2)
	sidewalk.mesh = swm
	sidewalk.material_override = _soft_mat(Color("#BFB7A8"), 0.92)
	sidewalk.position = Vector3(0.0, 0.06, -7.8)
	add_child(sidewalk)

	# Tram rails embedded along central street (Z = -3.8)
	var rail_mat := _soft_mat(Color("#5C5854"), 0.65)
	for rz in [-4.15, -3.45]:
		var rail := MeshInstance3D.new()
		var rm := BoxMesh.new()
		rm.size = Vector3(68.0, 0.04, 0.08)
		rail.mesh = rm
		rail.material_override = rail_mat
		rail.position = Vector3(0.0, 0.02, rz)
		add_child(rail)

	# Raised stone quay promenade curb (Z = 4.9)
	var curb := MeshInstance3D.new()
	var cm := BoxMesh.new()
	cm.size = Vector3(72.0, 0.16, 0.42)
	curb.mesh = cm
	curb.material_override = _soft_mat(Color("#ACA496"), 0.92)
	curb.position = Vector3(0.0, 0.07, 4.9)
	add_child(curb)

	# Waterfront Stone Quay Lip (Z: 7.4..9.4)
	var quay := MeshInstance3D.new()
	var qm := BoxMesh.new()
	qm.size = Vector3(72.0, 0.72, 2.2)
	quay.mesh = qm
	quay.material_override = _soft_mat(Color("#938C82"), 0.92)
	quay.position = Vector3(0.0, -0.28, 8.4)
	add_child(quay)

	# Stone bollards along quay edge
	for bx in range(-20, 22, 4):
		if absf(float(bx) - 2.0) < 2.2:
			continue
		var bol := MeshInstance3D.new()
		var bm := CylinderMesh.new()
		bm.top_radius = 0.16
		bm.bottom_radius = 0.20
		bm.height = 0.48
		bol.mesh = bm
		bol.material_override = _soft_mat(Color("#7D776E"), 0.90)
		bol.position = Vector3(float(bx), 0.28, 7.65)
		add_child(bol)

	# Wide Bosphorus Water (Z > 8.2)
	var water := MeshInstance3D.new()
	var wm := PlaneMesh.new()
	wm.size = Vector2(140.0, 80.0)
	wm.subdivide_width = 32
	wm.subdivide_depth = 20
	water.mesh = wm
	var wmat := ShaderMaterial.new()
	wmat.shader = WATER_SHADER
	water.material_override = wmat
	water.position = Vector3(0.0, -0.52, 45.0)
	add_child(water)


func _tune_pbr_materials(n: Node, is_cat: bool = false, is_pier: bool = false, strip_water_grass: bool = false) -> void:
	if n is MeshInstance3D:
		var mi := n as MeshInstance3D
		if mi.mesh:
			for s in mi.mesh.get_surface_count():
				var om := mi.mesh.surface_get_material(s)
				if om == null:
					continue
				var mname := om.resource_name.to_lower()
				if strip_water_grass and (mname == "agua" or mname == "grama" or mname == "terra"):
					mi.set_surface_override_material(s, _hide_mat)
					continue
				if om is BaseMaterial3D:
					var bm := om as BaseMaterial3D
					var sm := ShaderMaterial.new()
					sm.shader = TEXTURED_TOON_SHADER
					var col := bm.albedo_color
					if bm.albedo_texture != null:
						sm.set_shader_parameter("use_tex", true)
						sm.set_shader_parameter("albedo_tex", bm.albedo_texture)
						if is_pier and ("madeira" in mname or col.r > col.b):
							col = Color("#9B7E62")
						elif not is_cat:
							col = col.lerp(Color(0.92, 0.90, 0.86), 0.16)
					else:
						sm.set_shader_parameter("use_tex", false)
						if is_pier and ("madeira" in mname or col.r > col.b):
							col = Color("#9B7E62")
						elif not is_cat:
							col = Color.from_hsv(col.h, minf(col.s, 0.56), minf(col.v, 0.88))
					sm.set_shader_parameter("albedo_color", col)
					sm.set_shader_parameter("rim_strength", 0.14 if is_cat else 0.05)
					mi.set_surface_override_material(s, sm)
				else:
					mi.set_surface_override_material(s, om.duplicate())
	for ch in n.get_children():
		_tune_pbr_materials(ch, is_cat, is_pier, strip_water_grass)


func _spawn_v4(path: String, pos: Vector3, rot_y_deg: float, sc: float, min_y: float, is_cat: bool = false) -> Node3D:
	var holder := Node3D.new()
	holder.position = pos
	holder.rotation_degrees = Vector3(0.0, rot_y_deg, 0.0)
	add_child(holder)

	var inst: Node3D = load(path).instantiate()
	inst.scale = Vector3.ONE * sc
	inst.position = Vector3(0.0, -min_y * sc, 0.0)
	holder.add_child(inst)
	_tune_pbr_materials(inst, is_cat, false, false)
	return holder


func _spawn_prop(path: String, pos: Vector3, rot_y_deg: float, sc: float, y_off: float = 0.0, is_pier: bool = false, strip_wg: bool = false) -> Node3D:
	var inst: Node3D = load(path).instantiate()
	inst.position = pos + Vector3(0.0, y_off, 0.0)
	inst.rotation_degrees = Vector3(0.0, rot_y_deg, 0.0)
	inst.scale = Vector3.ONE * sc
	add_child(inst)
	_tune_pbr_materials(inst, false, is_pier, strip_wg)
	return inst


func _build_istanbul_quarter() -> void:
	# === 1. UPPER GALATA HILLSIDE (Y = 2.1, Z = -14..-11) ===
	_spawn_v4("res://assets/models_v4/buildings/galata_tower.glb", Vector3(-2.5, 2.1, -14.2), 18.0, 6.8, -0.950)
	_spawn_prop("res://assets/models_v2/buildings/3Story_Balcony_Mat.glb", Vector3(-11.0, 2.1, -13.2), 8.0, 1.35)
	_spawn_prop("res://assets/models_v2/buildings/2Story_Balcony_Mat.glb", Vector3(6.5, 2.1, -13.5), -10.0, 1.35)
	_spawn_prop("res://assets/models_v2/buildings/3Story_Slim_Mat.glb", Vector3(14.0, 2.1, -13.0), -15.0, 1.35)
	_spawn_prop("res://assets/models_v2/buildings/2Story_GableRoof_Mat.glb", Vector3(-18.0, 2.1, -12.8), 12.0, 1.35)

	# === 2. MAIN GALATA->KARAKOY STREET ROW (HQ models_v4 foreground, Y = 0.13 sidewalk, Z = -7.8) ===
	_spawn_v4("res://assets/models_v4/buildings/ottoman_house.glb", Vector3(-14.5, 0.13, -7.8), 0.0, 3.5, -0.946)
	_spawn_v4("res://assets/models_v4/buildings/italian_apartment.glb", Vector3(-7.8, 0.13, -7.8), 0.0, 3.8, -0.946)
	_spawn_v4("res://assets/models_v4/buildings/brick_bakery.glb", Vector3(-1.2, 0.13, -7.6), 0.0, 3.5, -0.947)
	_spawn_v4("res://assets/models_v4/buildings/flower_shop.glb", Vector3(5.2, 0.13, -7.6), 0.0, 3.3, -0.844)
	_spawn_v4("res://assets/models_v4/buildings/corner_cafe.glb", Vector3(12.0, 0.13, -7.4), -18.0, 3.4, -0.910)

	# === 3. SIDE ENCLOSING BUILDINGS (lightweight Quaternius buildings framing corners) ===
	_spawn_prop("res://assets/models_v2/buildings/2Story_Balcony_Mat.glb", Vector3(-14.5, 0.0, -0.5), 85.0, 1.32)
	_spawn_prop("res://assets/models_v2/buildings/1Story_RoundRoof_Mat.glb", Vector3(-15.0, 0.0, 5.2), 90.0, 1.32)
	_spawn_prop("res://assets/models_v2/buildings/2Story_GableRoof_Mat.glb", Vector3(13.0, 0.0, 0.2), -90.0, 1.32)
	_spawn_prop("res://assets/models_v2/buildings/1Story_RoundRoof_Mat.glb", Vector3(13.5, 0.0, 5.4), -85.0, 1.32)

	# === 4. NOSTALGIC ISTANBUL TRAM & KAMONDO STEPS ===
	_spawn_v4("res://assets/models_v4/props/nostalgic_tram.glb", Vector3(-6.2, 0.02, -3.8), 90.0, 2.2, -0.949)
	_add_contact_shadow(Vector3(-6.2, 0.022, -3.8), Vector2(4.4, 2.0), 0.34, true)
	var step_mat := _soft_mat(Color("#B2AA9B"), 0.92)
	for i in 5:
		var st := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(3.4, 0.24, 0.72)
		st.mesh = bm
		st.material_override = step_mat
		st.position = Vector3(-10.8 + sin(i * 0.7) * 0.35, 1.05 - i * 0.22, -6.2 + i * 0.68)
		add_child(st)

	# === 5. LUSH MEDITERRANEAN NATURE (2 HQ Olive trees + lightweight Ghibli cloud trees & bushes) ===
	_spawn_v4("res://assets/models_v4/nature/olive_tree.glb", Vector3(-4.4, 0.13, -5.8), 20.0, 2.3, -0.942)
	_add_contact_shadow(Vector3(-4.4, 0.145, -5.8), Vector2(2.6, 2.6), 0.30)
	_spawn_v4("res://assets/models_v4/nature/olive_tree.glb", Vector3(8.5, 0.13, -5.6), -35.0, 2.2, -0.942)
	_add_contact_shadow(Vector3(8.5, 0.145, -5.6), Vector2(2.5, 2.5), 0.30)
	_spawn_prop("res://assets/models_v2/nature/Tree1.glb", Vector3(-11.2, 0.0, 2.8), 45.0, 1.15)
	_spawn_prop("res://assets/models_v2/nature/Tree2.glb", Vector3(9.4, 0.0, 2.4), -15.0, 1.15)
	_spawn_prop("res://assets/models_v2/nature/Tree2.glb", Vector3(-6.2, 2.1, -12.6), 0.0, 1.25)
	_spawn_prop("res://assets/models_v2/nature/Tree1.glb", Vector3(1.5, 2.1, -12.8), 40.0, 1.30)
	_spawn_prop("res://assets/models_v2/nature/Bush1.glb", Vector3(-3.0, 0.13, -6.2), 10.0, 0.95)
	_spawn_prop("res://assets/models_v2/nature/Bush2.glb", Vector3(7.4, 0.13, -6.1), -25.0, 0.95)
	_spawn_prop("res://assets/models_v2/nature/Bush1.glb", Vector3(9.8, 0.0, 4.3), 15.0, 0.85)

	# === 6. STREET PROPS, MARKET, LAMPS & WARM LIGHTS ===
	_spawn_v4("res://assets/models_v4/props/market_stall.glb", Vector3(-5.2, 0.0, 3.2), 12.0, 1.85, -0.939)
	_add_contact_shadow(Vector3(-5.2, 0.015, 3.2), Vector2(3.0, 2.1), 0.30, true)
	_spawn_prop("res://assets/models_v2/buildings/MarketStand_1.glb", Vector3(-8.2, 0.0, 3.6), -8.0, 1.05)
	_spawn_prop("res://assets/models_v2/buildings/Well.glb", Vector3(2.8, 0.0, -2.0), 0.0, 0.72)
	_spawn_prop("res://assets/models_v2/buildings/Bench_1.glb", Vector3(5.6, 0.0, 4.1), 180.0, 0.85)
	_spawn_prop("res://assets/models_v2/buildings/Crate.glb", Vector3(-3.6, 0.0, 4.1), 22.0, 0.68)
	_spawn_prop("res://assets/models_v2/buildings/Barrel.glb", Vector3(-3.0, 0.0, 4.4), 0.0, 0.68)
	_spawn_prop("res://assets/models_v2/buildings/Barrel.glb", Vector3(3.4, -0.15, 9.6), 0.0, 0.65)
	_spawn_prop("res://assets/models_v2/props/Streetlight_Single.glb", Vector3(0.4, 0.13, -5.6), 0.0, 1.0)
	_spawn_prop("res://assets/models_v2/props/Streetlight_Single.glb", Vector3(-1.2, 0.0, 5.2), 0.0, 1.0)

	# === 7. WATERFRONT PIER, FISHING BOATS & SWIMMING FISH ===
	_spawn_prop("res://assets/models_v3/props/trapiche.glb", Vector3(2.0, -0.25, 10.6), 0.0, 3.0, 0.0, true, true)
	_spawn_v4("res://assets/models_v4/props/fishing_boat.glb", Vector3(-2.6, -0.50, 12.2), 32.0, 2.6, -0.789)
	_spawn_prop("res://assets/models_v2/props/Boat.glb", Vector3(7.2, -0.46, 11.8), -22.0, 1.15)
	for fpos in [Vector3(0.2, -0.42, 10.8), Vector3(3.8, -0.42, 11.2), Vector3(-1.2, -0.42, 10.5)]:
		var fish: Node3D = load("res://assets/models_v2/props/Fish1.glb").instantiate()
		fish.position = fpos
		fish.scale = Vector3.ONE * 0.24
		add_child(fish)
		_tune_pbr_materials(fish)


func _build_cats() -> void:
	var placements := [
		{"path": "res://assets/models_v4/cats/ragdoll.glb",     "minY": -0.723, "pos": Vector3(-3.4, 0.0, -0.4), "rot": 28.0,  "sc": 0.42},
		{"path": "res://assets/models_v4/cats/mainecoon.glb",   "minY": -0.847, "pos": Vector3(-0.8, 0.0, -0.9), "rot": -18.0, "sc": 0.40},
		{"path": "res://assets/models_v4/cats/turkish_van.glb", "minY": -0.950, "pos": Vector3(1.8, 0.0, -0.4),  "rot": 15.0,  "sc": 0.38},
		{"path": "res://assets/models_v4/cats/calico.glb",      "minY": -0.945, "pos": Vector3(4.3, 0.0, -0.8),  "rot": -28.0, "sc": 0.38},
		{"path": "res://assets/models_v4/cats/tuxedo.glb",      "minY": -0.798, "pos": Vector3(1.9, -0.15, 9.7), "rot": 12.0,  "sc": 0.42},
	]
	for p in placements:
		_spawn_v4(p["path"], p["pos"], p["rot"], p["sc"], p["minY"], true)
		_add_contact_shadow(p["pos"] + Vector3(0.0, 0.015, 0.0), Vector2(0.88, 1.05), 0.42)


func _build_post_filter() -> void:
	var post_layer := CanvasLayer.new()
	post_layer.layer = 1
	add_child(post_layer)

	var rect := ColorRect.new()
	rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_post_mat = ShaderMaterial.new()
	_post_mat.shader = POST_SHADER
	_post_mat.set_shader_parameter("preset_mode", 1)
	rect.material = _post_mat
	post_layer.add_child(rect)


func _build_overlay_hud() -> void:
	var cl := CanvasLayer.new()
	cl.layer = 2
	add_child(cl)
	_hud_lbl = Label.new()
	_hud_lbl.position = Vector2(18, 12)
	_hud_lbl.add_theme_font_override("font", FONT_BOLD)
	_hud_lbl.add_theme_font_size_override("font_size", 17)
	_hud_lbl.add_theme_color_override("font_color", Color(0.18, 0.12, 0.08))
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.98, 0.94, 0.84, 0.92)
	sb.border_color = Color(0.55, 0.40, 0.24)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	sb.set_content_margin_all(9)
	_hud_lbl.add_theme_stylebox_override("normal", sb)
	cl.add_child(_hud_lbl)

	var hbox := HBoxContainer.new()
	hbox.position = Vector2(18, 56)
	hbox.add_theme_constant_override("separation", 6)
	cl.add_child(hbox)
	for i in 3:
		var b := Button.new()
		b.text = "Ракурс %d" % (i + 1)
		b.add_theme_font_override("font", FONT_BOLD)
		var idx := i
		b.pressed.connect(func(): _apply_cam_preset(idx))
		hbox.add_child(b)

	var vbox := HBoxContainer.new()
	vbox.position = Vector2(18, 92)
	vbox.add_theme_constant_override("separation", 6)
	cl.add_child(vbox)
	var v_labels := ["Чистый AgX", "Акварель Ghibli", "Tilt-Shift"]
	for j in v_labels.size():
		var vb := Button.new()
		vb.text = v_labels[j]
		vb.add_theme_font_override("font", FONT_BOLD)
		var v_idx := j
		vb.pressed.connect(func(): _apply_visual_preset(v_idx))
		vbox.add_child(vb)

	var sb_btn := Button.new()
	sb_btn.text = "SSAO"
	sb_btn.add_theme_font_override("font", FONT_BOLD)
	sb_btn.pressed.connect(func():
		_ssao_on = not _ssao_on
		_env.ssao_enabled = _ssao_on
		if _hud_lbl:
			_hud_lbl.text = "%s (%s) | %s" % [VISUAL_NAMES[_visual_idx], "SSAO ВКЛ" if _ssao_on else "SSAO ВЫКЛ", CAM_PRESETS[_preset_idx]["name"]]
	)
	vbox.add_child(sb_btn)


func _unhandled_input(ev: InputEvent) -> void:
	if ev is InputEventKey and (ev as InputEventKey).pressed:
		var kc := (ev as InputEventKey).keycode
		if kc == KEY_1:
			_apply_cam_preset(0)
		elif kc == KEY_2:
			_apply_cam_preset(1)
		elif kc == KEY_3:
			_apply_cam_preset(2)
		elif kc == KEY_0:
			_apply_visual_preset(0)
		elif kc == KEY_4:
			_apply_visual_preset(1)
		elif kc == KEY_5:
			_apply_visual_preset(2)
		elif kc == KEY_6:
			_ssao_on = not _ssao_on
			_env.ssao_enabled = _ssao_on
