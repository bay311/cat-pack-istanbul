extends Node3D
class_name GalataAlley

var toon_shader: Shader = preload("res://shaders/ghibli_toon.gdshader")
var sprite_shader: Shader = preload("res://shaders/cel_sprite_25d.gdshader")

var cobble_tex: Texture2D = preload("res://assets/textures/ghibli_cobble_clean.png")
var roof_tex: Texture2D = preload("res://assets/textures/ghibli_roof_clean.png")

var fac_peach: Texture2D = preload("res://assets/textures/facade_peach_clean.png")
var fac_cream: Texture2D = preload("res://assets/textures/facade_cream_clean.png")
var fac_blue: Texture2D = preload("res://assets/textures/facade_blue_clean.png")
var fac_sage: Texture2D = preload("res://assets/textures/facade_sage_clean.png")

var tex_lamp: Texture2D = preload("res://assets/textures/prop_lamp_clean.png")
var tex_bench: Texture2D = preload("res://assets/textures/prop_bench_clean.png")
var tex_pot_terra: Texture2D = preload("res://assets/textures/prop_pot_terra_clean.png")
var tex_pot_blue: Texture2D = preload("res://assets/textures/prop_pot_blue_clean.png")
var tex_boug: Texture2D = preload("res://assets/textures/prop_boug_clean.png")
var tex_vine: Texture2D = preload("res://assets/textures/prop_vine_clean.png")
var tex_cypress: Texture2D = preload("res://assets/textures/prop_cypress_clean.png")
var tex_mosque: Texture2D = preload("res://assets/textures/prop_mosque_vista.png")
var tex_bosphorus: Texture2D = preload("res://assets/textures/prop_bosphorus_vista.png")

var _mat_cache: Dictionary = {}

func _ready() -> void:
	_build_street()
	_build_ottoman_houses()
	_build_25d_props()
	_build_bosphorus_and_mosque()

func _toon_mat(color: Color, tex: Texture2D = null, uv_scale := Vector2.ONE, uv_offset := Vector2.ZERO, rim := 0.04) -> ShaderMaterial:
	var tex_id := tex.resource_path if tex != null else "none"
	var key := "%s_%s_%s_%s" % [color.to_html(), tex_id, str(uv_scale), str(uv_offset)]
	if _mat_cache.has(key):
		return _mat_cache[key]
	var m := ShaderMaterial.new()
	m.shader = toon_shader
	m.set_shader_parameter("albedo_color", color)
	m.set_shader_parameter("use_texture", tex != null)
	if tex != null:
		m.set_shader_parameter("albedo_tex", tex)
	m.set_shader_parameter("uv_scale", uv_scale)
	m.set_shader_parameter("uv_offset", uv_offset)
	m.set_shader_parameter("rim_strength", rim)
	_mat_cache[key] = m
	return m

func _sprite_mat(tex: Texture2D, tint := Color.WHITE, sway := 0.0, vista := 0.0) -> ShaderMaterial:
	var key := "sp_%s_%s_%.2f_%.2f" % [tex.resource_path, tint.to_html(), sway, vista]
	if _mat_cache.has(key):
		return _mat_cache[key]
	var m := ShaderMaterial.new()
	m.shader = sprite_shader
	m.set_shader_parameter("tex_albedo", tex)
	m.set_shader_parameter("tint_color", tint)
	m.set_shader_parameter("sway_strength", sway)
	m.set_shader_parameter("is_emissive_vista", vista)
	_mat_cache[key] = m
	return m

func _add_box(parent: Node3D, size: Vector3, pos: Vector3, mat: Material, rot_deg := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.material_override = mat
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	parent.add_child(mi)
	return mi

func _add_quad(parent: Node3D, size: Vector2, pos: Vector3, mat: Material, rot_deg := Vector3.ZERO, shadow := true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = size
	mi.mesh = qm
	mi.material_override = mat
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi

func _add_sprite_prop(pos: Vector3, tex: Texture2D, size: Vector2, rot_y := 0.0, tint := Color.WHITE, sway := 0.0, shadow := true, vista := 0.0) -> void:
	var mat := _sprite_mat(tex, tint, sway, vista)
	_add_quad(self, size, pos + Vector3(0.0, size.y * 0.5, 0.0), mat, Vector3(0.0, rot_y, 0.0), shadow)

func _build_street() -> void:
	# Clean sunlit sandstone cobblestones (low contrast so hero cats & soft shadows stand out)
	var cobble_mat := _toon_mat(Color(1.0, 0.99, 0.97), cobble_tex, Vector2(6.5, 28.0), Vector2.ZERO, 0.02)
	_add_box(self, Vector3(12.0, 0.2, 60.0), Vector3(0.0, -0.1, -21.0), cobble_mat)

	# Raised warm limestone sidewalks along both house rows
	var curb_mat := _toon_mat(Color(0.95, 0.91, 0.84), cobble_tex, Vector2(1.4, 24.0), Vector2.ZERO, 0.03)
	var edge_mat := _toon_mat(Color(0.84, 0.78, 0.69), null, Vector2.ONE, Vector2.ZERO, 0.02)
	for sx in [-3.4, 3.4]:
		_add_box(self, Vector3(1.6, 0.14, 56.0), Vector3(sx, 0.07, -20.0), curb_mat)
		_add_box(self, Vector3(0.10, 0.15, 56.0), Vector3(sx + (-0.78 if sx > 0 else 0.78), 0.075, -20.0), edge_mat)

	# Descending stone slope toward Bosphorus waterfront
	var slope_mat := _toon_mat(Color(0.96, 0.94, 0.90), cobble_tex, Vector2(5.5, 11.0), Vector2.ZERO, 0.02)
	_add_box(self, Vector3(16.0, 0.2, 26.0), Vector3(0.0, -1.6, -54.0), slope_mat, Vector3(-7.0, 0.0, 0.0))

func _build_ottoman_house(pos: Vector3, yaw_deg: float, width: float, fac_tex: Texture2D, wall_col: Color, roof_pitch_h := 1.45) -> void:
	var h := Node3D.new()
	h.position = pos
	h.rotation_degrees.y = yaw_deg
	add_child(h)

	var depth := 4.4
	var gh := 2.22
	var uh := 2.18
	var bay_proj := 0.48

	var side_mat := _toon_mat(wall_col)
	var plinth_mat := _toon_mat(Color(0.78, 0.71, 0.62))
	var wood_mat := _toon_mat(Color(0.45, 0.29, 0.19))
	var ink_trim := _toon_mat(Color(0.28, 0.18, 0.12))
	var roof_mat := _toon_mat(Color(1.0, 0.96, 0.93), roof_tex, Vector2(2.4, 1.5), Vector2.ZERO, 0.04)

	# Ground floor solid volume + front crisp UV facade (lower half v = 0.48..1.0)
	_add_box(h, Vector3(width, gh, depth), Vector3(0.0, gh * 0.5, 0.0), side_mat)
	_add_box(h, Vector3(width + 0.04, 0.36, depth + 0.04), Vector3(0.0, 0.18, 0.0), plinth_mat)
	var gf_mat := _toon_mat(Color(1.0, 1.0, 1.0), fac_tex, Vector2(1.0, 0.52), Vector2(0.0, 0.48), 0.02)
	_add_quad(h, Vector2(width, gh), Vector3(0.0, gh * 0.5, depth * 0.5 + 0.015), gf_mat)

	# Overhanging upper Cumba bay (projects +bay_proj toward street)
	var u_depth := depth + bay_proj
	var u_z := bay_proj * 0.5
	var u_y := gh + uh * 0.5
	_add_box(h, Vector3(width + 0.08, uh, u_depth), Vector3(0.0, u_y, u_z), side_mat)
	var uf_mat := _toon_mat(Color(1.0, 1.0, 1.0), fac_tex, Vector2(1.0, 0.48), Vector2(0.0, 0.0), 0.02)
	_add_quad(h, Vector2(width + 0.08, uh), Vector3(0.0, u_y, depth * 0.5 + bay_proj + 0.018), uf_mat)

	# Neat tucked wooden corbel brackets flush underneath the cumba ledge
	var num_c := 4
	for i in num_c:
		var cx := -width * 0.42 + (width * 0.84) * (float(i) / float(num_c - 1))
		_add_box(h, Vector3(0.11, 0.34, 0.30), Vector3(cx, gh - 0.15, depth * 0.5 + 0.14), wood_mat, Vector3(24.0, 0.0, 0.0))

	# Crisp overhanging terracotta barrel-tile roof eaves visible cleanly against the sky
	var roof_y := gh + uh
	_add_box(h, Vector3(width + 0.44, 0.14, u_depth + 0.85), Vector3(0.0, roof_y + 0.05, u_z + 0.32), ink_trim)
	_add_box(h, Vector3(width + 0.38, 0.18, (u_depth + 1.0) * 0.58), Vector3(0.0, roof_y + roof_pitch_h * 0.44, u_z + u_depth * 0.23), roof_mat, Vector3(30.0, 0.0, 0.0))
	_add_box(h, Vector3(width + 0.38, 0.18, (u_depth + 1.0) * 0.58), Vector3(0.0, roof_y + roof_pitch_h * 0.44, u_z - u_depth * 0.23), roof_mat, Vector3(-30.0, 0.0, 0.0))
	_add_box(h, Vector3(width + 0.40, 0.18, 0.26), Vector3(0.0, roof_y + roof_pitch_h * 0.72, u_z), wood_mat)
	_add_box(h, Vector3(0.46, 0.90, 0.46), Vector3(width * 0.26, roof_y + roof_pitch_h * 0.70 + 0.25, u_z - 0.4), side_mat)
	_add_box(h, Vector3(0.56, 0.12, 0.56), Vector3(width * 0.26, roof_y + roof_pitch_h * 0.70 + 0.70, u_z - 0.4), ink_trim)

func _build_ottoman_houses() -> void:
	var c_peach := Color(0.92, 0.67, 0.53)
	var c_cream := Color(0.94, 0.86, 0.70)
	var c_blue  := Color(0.70, 0.82, 0.90)
	var c_sage  := Color(0.75, 0.83, 0.71)

	# Left row
	_build_ottoman_house(Vector3(-6.25, 0.0,  -0.6), 90.0, 6.2, fac_peach, c_peach, 1.45)
	_build_ottoman_house(Vector3(-6.35, 0.0,  -7.0), 90.0, 6.0, fac_cream, c_cream, 1.30)
	_build_ottoman_house(Vector3(-6.20, 0.0, -13.2), 90.0, 5.9, fac_blue,  c_blue,  1.40)
	_build_ottoman_house(Vector3(-6.35, 0.0, -19.4), 90.0, 6.0, fac_peach, c_peach, 1.30)
	_build_ottoman_house(Vector3(-6.45, -0.35, -25.8), 90.0, 6.0, fac_sage, c_sage, 1.35)

	# Right row
	_build_ottoman_house(Vector3(6.25, 0.0,  -0.5), -90.0, 6.2, fac_cream, c_cream, 1.50)
	_build_ottoman_house(Vector3(6.30, 0.0,  -6.9), -90.0, 6.0, fac_peach, c_peach, 1.35)
	_build_ottoman_house(Vector3(6.20, 0.0, -13.1), -90.0, 5.9, fac_sage,  c_sage,  1.40)
	_build_ottoman_house(Vector3(6.35, 0.0, -19.3), -90.0, 6.0, fac_blue,  c_blue,  1.30)
	_build_ottoman_house(Vector3(6.45, -0.35, -25.7), -90.0, 6.0, fac_cream, c_cream, 1.35)

func _build_25d_props() -> void:
	_add_sprite_prop(Vector3(-2.72, 0.14, -2.75), tex_bench, Vector2(1.55, 1.16), 12.0, Color.WHITE, 0.0, true)

	_add_sprite_prop(Vector3(-2.82, 0.14,  -8.8), tex_lamp, Vector2(0.95, 2.85),  10.0, Color.WHITE, 0.0, true)
	_add_sprite_prop(Vector3( 2.82, 0.14,  -6.4), tex_lamp, Vector2(0.95, 2.85), -10.0, Color.WHITE, 0.0, true)
	_add_sprite_prop(Vector3( 2.82, 0.14, -16.6), tex_lamp, Vector2(0.88, 2.65), -10.0, Color.WHITE, 0.0, true)

	_add_sprite_prop(Vector3(-2.76, 0.14,   1.1), tex_pot_blue,  Vector2(0.95, 1.10),  12.0, Color.WHITE, 0.015, true)
	_add_sprite_prop(Vector3(-2.62, 0.14,   0.3), tex_pot_terra, Vector2(0.76, 0.88),  16.0, Color.WHITE, 0.012, true)
	_add_sprite_prop(Vector3(-2.80, 0.14,  -4.4), tex_pot_terra, Vector2(0.86, 1.00),  10.0, Color.WHITE, 0.014, true)
	_add_sprite_prop(Vector3(-2.82, 0.14, -10.8), tex_pot_blue,  Vector2(0.82, 0.96),  10.0, Color.WHITE, 0.012, true)
	_add_sprite_prop(Vector3(-2.80, 0.14, -16.8), tex_pot_terra, Vector2(0.78, 0.92),   8.0, Color.WHITE, 0.010, true)

	_add_sprite_prop(Vector3( 2.78, 0.14,   1.3), tex_pot_terra, Vector2(0.96, 1.12), -12.0, Color.WHITE, 0.015, true)
	_add_sprite_prop(Vector3( 2.66, 0.14,  -1.8), tex_pot_blue,  Vector2(0.84, 0.98), -14.0, Color.WHITE, 0.012, true)
	_add_sprite_prop(Vector3( 2.80, 0.14,  -7.9), tex_pot_terra, Vector2(0.84, 0.98), -10.0, Color.WHITE, 0.012, true)
	_add_sprite_prop(Vector3( 2.78, 0.14, -12.8), tex_pot_blue,  Vector2(0.80, 0.94),  -8.0, Color.WHITE, 0.010, true)

	# Lush bougainvillea & grapevines angled toward camera so blossoms read clearly
	_add_sprite_prop(Vector3(-3.26, 2.05,  0.2), tex_vine, Vector2(1.40, 1.85),  44.0, Color.WHITE, 0.035, true)
	_add_sprite_prop(Vector3(-3.32, 1.95, -5.8), tex_boug, Vector2(1.30, 1.75),  48.0, Color.WHITE, 0.030, true)
	_add_sprite_prop(Vector3( 3.26, 2.05,  0.1), tex_boug, Vector2(1.45, 1.90), -44.0, Color.WHITE, 0.035, true)
	_add_sprite_prop(Vector3( 3.32, 1.95, -5.6), tex_vine, Vector2(1.30, 1.75), -48.0, Color.WHITE, 0.030, true)
	_add_sprite_prop(Vector3( 3.30, 1.90,-11.4), tex_boug, Vector2(1.25, 1.65), -52.0, Color.WHITE, 0.028, true)

func _build_bosphorus_and_mosque() -> void:
	_add_sprite_prop(Vector3(-4.8, -0.7, -33.5), tex_cypress, Vector2(2.0, 5.8), 4.0,  Color.WHITE, 0.025, true)
	_add_sprite_prop(Vector3( 4.8, -0.7, -33.5), tex_cypress, Vector2(2.0, 5.8), -4.0, Color.WHITE, 0.025, true)
	_add_sprite_prop(Vector3(-4.0, -1.4, -45.5), tex_cypress, Vector2(1.8, 5.2), 2.0,  Color.WHITE, 0.020, true)
	_add_sprite_prop(Vector3( 4.0, -1.4, -45.5), tex_cypress, Vector2(1.8, 5.2), -2.0, Color.WHITE, 0.020, true)

	_add_sprite_prop(Vector3(0.0, -5.5, -74.0), tex_bosphorus, Vector2(68.0, 17.0), 0.0, Color(1.0, 1.0, 1.0), 0.0, false, 0.92)
	_add_sprite_prop(Vector3(-0.10, -1.6, -58.0), tex_mosque, Vector2(17.5, 11.0), 0.0, Color(1.0, 1.0, 1.0), 0.0, false, 0.88)
