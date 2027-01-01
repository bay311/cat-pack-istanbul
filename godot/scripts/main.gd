extends Node3D

const FONT_BOLD = preload("res://assets/fonts/serif_bold.ttf")

# Layered Concept Art Diorama (sliced cleanly from approved Start concept!)
const TEX_SKY_MOSQUE = preload("res://assets/scene/scene_sky_mosque.png")
const TEX_ALLEY_CLEAN = preload("res://assets/scene/scene_alley_clean.png")
const TEX_SUNBEAMS = preload("res://assets/scene/scene_sunbeams.png")
const SHADER_CAT_ANIM = preload("res://shaders/hero_cat_anim.gdshader")

# Seasonal Particle Textures
const PT_PETAL = preload("res://assets/scene/pt_petal.png")
const PT_MOTE = preload("res://assets/scene/pt_mote.png")
const PT_LEAF = preload("res://assets/scene/pt_leaf.png")
const PT_SNOW = preload("res://assets/scene/pt_snow.png")

# Hero Breed Cutouts
const HERO_RAGDOLL = preload("res://assets/scene/hero_ragdoll.png")
const HERO_MAINECOON = preload("res://assets/scene/hero_mainecoon.png")
const HERO_TURKISHVAN = preload("res://assets/scene/hero_turkishvan.png")

# Exact alpha-extracted UI sprites from concept_start_ghibli_ux_1798773719700.jpg
const TEX_RIBBON = preload("res://assets/ui/c_ribbon_banner.png")
const TEX_BACK = preload("res://assets/ui/c_btn_back.png")
const TEX_MENU = preload("res://assets/ui/c_btn_menu.png")
const TEX_ARROW_L = preload("res://assets/ui/c_arrow_left.png")
const TEX_ARROW_R = preload("res://assets/ui/c_arrow_right.png")
const TEX_FRAME = preload("res://assets/ui/c_medallion.png")
const TEX_FRAME_SEL = preload("res://assets/ui/c_medallion_selected.png")
const TEX_WAX = preload("res://assets/ui/c_wax_seal.png")
const TEX_BOTTOM_BAR = preload("res://assets/ui/c_bottom_bar.png")

const BREEDS := [
	{
		"id": 0,
		"name": "Кремовый рэгдолл",
		"portrait": preload("res://assets/ui/portrait_ragdoll.png"),
		"hero": HERO_RAGDOLL,
		"target_h": 214.0,
		"offset_x": 16.0,
		"warm_tint": 0.0,
	},
	{
		"id": 1,
		"name": "Рыжий мейн-кун",
		"portrait": preload("res://assets/ui/portrait_maine_coon.png"),
		"hero": HERO_MAINECOON,
		"target_h": 234.0,
		"offset_x": 18.0,
		"warm_tint": 0.0,
	},
	{
		"id": 2,
		"name": "Турецкий ван",
		"portrait": preload("res://assets/ui/portrait_turkish_van.png"),
		"hero": HERO_TURKISHVAN,
		"target_h": 220.0,
		"offset_x": 18.0,
		"warm_tint": 0.0,
	},
]

const SEASONS := [
	{"id": "spring", "label": "Весна (лепестки)", "tex": PT_PETAL, "count": 28, "gx": 22.0, "gy": 42.0, "vel": 28.0, "scale_min": 0.24, "scale_max": 0.44, "tint": Color(1.0, 0.96, 0.98, 0.92)},
	{"id": "summer", "label": "Лето (пыльца)",    "tex": PT_MOTE,  "count": 32, "gx": 10.0, "gy": -8.0, "vel": 16.0, "scale_min": 0.20, "scale_max": 0.42, "tint": Color(1.0, 0.97, 0.80, 0.78)},
	{"id": "autumn", "label": "Осень (листья)",   "tex": PT_LEAF,  "count": 26, "gx": 30.0, "gy": 56.0, "vel": 36.0, "scale_min": 0.30, "scale_max": 0.52, "tint": Color(1.0, 0.96, 0.90, 0.94)},
	{"id": "winter", "label": "Зима (снег)",      "tex": PT_SNOW,  "count": 46, "gx": 14.0, "gy": 38.0, "vel": 24.0, "scale_min": 0.22, "scale_max": 0.46, "tint": Color(0.95, 0.98, 1.0, 0.88)},
]

var _sky_layer: Sprite2D
var _alley_layer: Sprite2D
var _beams_layer: Sprite2D
var _cat_anchor: Node2D
var _cat_sprite: Sprite2D
var _cat_shadow: Sprite2D
var _cat_mat: ShaderMaterial
var _particles: CPUParticles2D
var _season_tint_rect: ColorRect

var _sky_base_pos := Vector2(640.0, 156.0)
var _alley_base_pos := Vector2(640.0, 298.0)
var _beams_base_pos := Vector2(640.0, 272.0)
var _cat_base_pos := Vector2(642.0, 514.0)

var _target_parallax := Vector2.ZERO
var _cur_parallax := Vector2.ZERO
var _time := 0.0

var _selected_breed: int = 0
var _season_idx: int = 0
var _medallion_nodes: Array[Dictionary] = []
var _menu_panel: PanelContainer
var _season_btns: Array[Button] = []
var _bg_canvas: CanvasLayer
var _ui_canvas: CanvasLayer
var _world: GameWorld

var _toast_label: Label
var _toast_panel: PanelContainer
var _toast_timer := 0.0

func _ready() -> void:
	_build_concept_diorama()
	_build_start_ui()
	_select_breed(0, false)
	_set_season(0)

func _process(delta: float) -> void:
	if _world != null:
		return
	_time += delta
	# Gentle idle organic breathing camera drift + mouse/touch parallax
	var auto_drift := Vector2(sin(_time * 0.45) * 0.35, cos(_time * 0.38) * 0.25)
	var goal := _target_parallax + auto_drift
	_cur_parallax = _cur_parallax.lerp(goal, minf(1.0, delta * 4.5))

	if _sky_layer != null:
		_sky_layer.position = _sky_base_pos + Vector2(_cur_parallax.x * 7.0, _cur_parallax.y * 3.5)
	if _alley_layer != null:
		_alley_layer.position = _alley_base_pos + Vector2(_cur_parallax.x * 16.0, _cur_parallax.y * 7.0)
	if _cat_anchor != null:
		_cat_anchor.position = _cat_base_pos + Vector2(_cur_parallax.x * 20.0, _cur_parallax.y * 8.5)
	if _beams_layer != null:
		_beams_layer.position = _beams_base_pos + Vector2(_cur_parallax.x * 26.0 + sin(_time * 0.6) * 14.0, _cur_parallax.y * 9.0)
		_beams_layer.modulate.a = 0.68 + 0.18 * sin(_time * 0.9)

	if _toast_timer > 0.0:
		_toast_timer -= delta
		if _toast_timer <= 0.0 and _toast_panel != null:
			_toast_panel.visible = false

func _build_concept_diorama() -> void:
	_bg_canvas = CanvasLayer.new()
	_bg_canvas.layer = 0
	add_child(_bg_canvas)
	var bg_canvas := _bg_canvas

	var stage := Control.new()
	stage.set_anchors_preset(Control.PRESET_FULL_RECT)
	stage.clip_contents = true
	stage.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bg_canvas.add_child(stage)

	# 1. Far Sky, Drifting Clouds & Ottoman Mosque
	_sky_layer = Sprite2D.new()
	_sky_layer.texture = TEX_SKY_MOSQUE
	_sky_layer.position = _sky_base_pos
	_sky_layer.scale = Vector2(1.01, 1.01)
	stage.add_child(_sky_layer)

	# 2. Galata Alleyway Midground (houses, cobblestones, bougainvillea, lanterns, bench)
	_alley_layer = Sprite2D.new()
	_alley_layer.texture = TEX_ALLEY_CLEAN
	_alley_layer.position = _alley_base_pos
	_alley_layer.scale = Vector2(0.995, 0.995)
	stage.add_child(_alley_layer)

	# Subtle seasonal atmosphere tint (warm golden for summer/autumn, crisp cool for winter)
	_season_tint_rect = ColorRect.new()
	_season_tint_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	_season_tint_rect.color = Color(1, 1, 1, 0)
	_season_tint_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	stage.add_child(_season_tint_rect)

	# 3. Hero Cat Showcase Anchor (grounded soft contact shadow + animated living cat cutout)
	_cat_anchor = Node2D.new()
	_cat_anchor.position = _cat_base_pos
	stage.add_child(_cat_anchor)

	_cat_shadow = Sprite2D.new()
	_cat_shadow.texture = _make_radial_shadow_tex()
	_cat_shadow.position = Vector2(0.0, -6.0)
	_cat_shadow.scale = Vector2(1.0, 0.28)
	_cat_shadow.modulate = Color(0.24, 0.16, 0.10, 0.42)
	_cat_anchor.add_child(_cat_shadow)

	_cat_mat = ShaderMaterial.new()
	_cat_mat.shader = SHADER_CAT_ANIM

	_cat_sprite = Sprite2D.new()
	_cat_sprite.centered = false
	_cat_sprite.material = _cat_mat
	_cat_anchor.add_child(_cat_sprite)

	# 4. Warm Diagonal Sunbeams
	_beams_layer = Sprite2D.new()
	_beams_layer.texture = TEX_SUNBEAMS
	_beams_layer.position = _beams_base_pos
	_beams_layer.scale = Vector2(1.05, 1.05)
	stage.add_child(_beams_layer)

	# 5. Seasonal Ambient Particles (Petals / Pollen / Leaves / Snowflakes)
	_particles = CPUParticles2D.new()
	_particles.position = Vector2(560.0, -24.0)
	_particles.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	_particles.emission_rect_extents = Vector2(720.0, 20.0)
	_particles.lifetime = 11.0
	_particles.preprocess = 5.5
	_particles.direction = Vector2(0.35, 1.0)
	_particles.spread = 28.0
	_particles.angular_velocity_min = -45.0
	_particles.angular_velocity_max = 45.0
	_particles.tangential_accel_min = -10.0
	_particles.tangential_accel_max = 10.0
	stage.add_child(_particles)

func _make_radial_shadow_tex() -> GradientTexture2D:
	var g := Gradient.new()
	g.colors = PackedColorArray([Color(0.2, 0.12, 0.06, 0.85), Color(0.2, 0.12, 0.06, 0.0)])
	g.offsets = PackedFloat32Array([0.0, 1.0])
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.width = 180
	gt.height = 180
	gt.fill = GradientTexture2D.FILL_RADIAL
	gt.fill_from = Vector2(0.5, 0.5)
	gt.fill_to = Vector2(0.5, 0.0)
	return gt

func _set_season(idx: int) -> void:
	_season_idx = clampi(idx, 0, SEASONS.size() - 1)
	var cfg: Dictionary = SEASONS[_season_idx]
	_particles.texture = cfg["tex"]
	_particles.amount = cfg["count"]
	_particles.gravity = Vector2(cfg["gx"], cfg["gy"])
	_particles.initial_velocity_min = float(cfg["vel"]) * 0.65
	_particles.initial_velocity_max = float(cfg["vel"]) * 1.25
	_particles.scale_amount_min = cfg["scale_min"]
	_particles.scale_amount_max = cfg["scale_max"]
	_particles.color = cfg["tint"]

	if cfg["id"] == "winter":
		_season_tint_rect.color = Color(0.75, 0.86, 0.98, 0.12)
		_particles.position = Vector2(600.0, -24.0)
	elif cfg["id"] == "autumn":
		_season_tint_rect.color = Color(1.0, 0.78, 0.52, 0.08)
		_particles.position = Vector2(520.0, -24.0)
	elif cfg["id"] == "summer":
		_season_tint_rect.color = Color(1.0, 0.93, 0.72, 0.06)
		_particles.position = Vector2(640.0, 320.0)
	else:
		_season_tint_rect.color = Color(1.0, 1.0, 1.0, 0.0)
		_particles.position = Vector2(540.0, -24.0)

	for i in _season_btns.size():
		var active: bool = (i == _season_idx)
		_season_btns[i].modulate = Color(1.0, 0.95, 0.80) if active else Color(0.86, 0.82, 0.76)

func _build_start_ui() -> void:
	_ui_canvas = CanvasLayer.new()
	_ui_canvas.layer = 2
	add_child(_ui_canvas)
	var canvas := _ui_canvas

	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	canvas.add_child(root)

	# --- Exact Concept Top-Left Back Button ---
	var btn_back := _make_icon_btn(TEX_BACK, Vector2(56, 56))
	btn_back.position = Vector2(30, 26)
	btn_back.pressed.connect(func(): _show_toast("Каракёй • Галата (Стамбул)"))
	root.add_child(btn_back)

	# --- Exact Concept Top-Right Menu Button (toggles Season / Info Popover!) ---
	var btn_menu := _make_icon_btn(TEX_MENU, Vector2(56, 56))
	btn_menu.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	btn_menu.offset_left = -86
	btn_menu.offset_right = -30
	btn_menu.offset_top = 26
	btn_menu.offset_bottom = 82
	btn_menu.pressed.connect(func():
		if _menu_panel != null:
			_menu_panel.visible = not _menu_panel.visible
	)
	root.add_child(btn_menu)

	# --- Exact Concept Arched Top Ribbon Banner ---
	var banner := TextureRect.new()
	banner.texture = TEX_RIBBON
	banner.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	banner.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	banner.set_anchors_preset(Control.PRESET_CENTER_TOP)
	banner.offset_left = -234
	banner.offset_right = 234
	banner.offset_top = 32
	banner.offset_bottom = 158
	banner.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(banner)

	var title := Label.new()
	title.text = "ВЫБЕРИ КОШКУ"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	title.set_anchors_preset(Control.PRESET_FULL_RECT)
	title.offset_top = -34
	title.add_theme_font_override("font", FONT_BOLD)
	title.add_theme_font_size_override("font_size", 30)
	title.add_theme_color_override("font_color", Color(0.25, 0.14, 0.06))
	banner.add_child(title)

	# --- Exact Concept Single Golden Arrows ---
	var arrow_l := _make_icon_btn(TEX_ARROW_L, Vector2(62, 72))
	arrow_l.set_anchors_preset(Control.PRESET_CENTER_LEFT)
	arrow_l.offset_left = 28
	arrow_l.offset_right = 90
	arrow_l.offset_top = -34
	arrow_l.offset_bottom = 38
	arrow_l.pressed.connect(func(): _select_breed((_selected_breed + 2) % 3, true))
	root.add_child(arrow_l)

	var arrow_r := _make_icon_btn(TEX_ARROW_R, Vector2(62, 72))
	arrow_r.set_anchors_preset(Control.PRESET_CENTER_RIGHT)
	arrow_r.offset_left = -90
	arrow_r.offset_right = -28
	arrow_r.offset_top = -34
	arrow_r.offset_bottom = 38
	arrow_r.pressed.connect(func(): _select_breed((_selected_breed + 1) % 3, true))
	root.add_child(arrow_r)

	# --- Exact Concept Bottom Storybook Parchment Bar ---
	var bar_h := 184.0
	var bar := Control.new()
	bar.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bar.offset_top = -bar_h
	bar.offset_bottom = 0
	root.add_child(bar)

	var bar_tex := TextureRect.new()
	bar_tex.texture = TEX_BOTTOM_BAR
	bar_tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bar_tex.stretch_mode = TextureRect.STRETCH_SCALE
	bar_tex.set_anchors_preset(Control.PRESET_FULL_RECT)
	bar_tex.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bar.add_child(bar_tex)

	var hbox := HBoxContainer.new()
	hbox.alignment = BoxContainer.ALIGNMENT_CENTER
	hbox.add_theme_constant_override("separation", 18)
	hbox.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	hbox.offset_left = -520
	hbox.offset_right = 520
	hbox.offset_top = -236
	hbox.offset_bottom = -8
	bar.add_child(hbox)

	for b in BREEDS:
		var m := _make_medallion(b["id"], b["name"], b["portrait"])
		hbox.add_child(m["root"])
		_medallion_nodes.append(m)

	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(54, 10)
	hbox.add_child(spacer)

	var wax_wrap := Control.new()
	wax_wrap.custom_minimum_size = Vector2(154, 212)
	hbox.add_child(wax_wrap)

	var wax_btn := TextureButton.new()
	wax_btn.texture_normal = TEX_WAX
	wax_btn.ignore_texture_size = true
	wax_btn.stretch_mode = TextureButton.STRETCH_KEEP_ASPECT_CENTERED
	wax_btn.position = Vector2(4, 52)
	wax_btn.size = Vector2(146, 146)
	wax_btn.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	wax_btn.pressed.connect(_on_play_pressed)
	wax_wrap.add_child(wax_btn)

	var wax_lbl := Label.new()
	wax_lbl.text = "ИГРАТЬ"
	wax_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	wax_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	wax_lbl.set_anchors_preset(Control.PRESET_FULL_RECT)
	wax_lbl.add_theme_font_override("font", FONT_BOLD)
	wax_lbl.add_theme_font_size_override("font_size", 24)
	wax_lbl.add_theme_color_override("font_color", Color(1.0, 0.90, 0.68))
	wax_lbl.add_theme_color_override("font_shadow_color", Color(0.32, 0.11, 0.03, 0.85))
	wax_lbl.add_theme_constant_override("shadow_offset_y", 2)
	wax_btn.add_child(wax_lbl)

	# Parchment Season Menu Popover (hidden until top-right menu icon is tapped)
	_menu_panel = PanelContainer.new()
	var mp_sb := StyleBoxFlat.new()
	mp_sb.bg_color = Color(0.97, 0.92, 0.81, 0.97)
	mp_sb.border_color = Color(0.36, 0.23, 0.13)
	mp_sb.set_border_width_all(2)
	mp_sb.set_corner_radius_all(14)
	mp_sb.content_margin_left = 14
	mp_sb.content_margin_right = 14
	mp_sb.content_margin_top = 12
	mp_sb.content_margin_bottom = 12
	_menu_panel.add_theme_stylebox_override("panel", mp_sb)
	_menu_panel.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	_menu_panel.offset_left = -256
	_menu_panel.offset_right = -28
	_menu_panel.offset_top = 92
	_menu_panel.offset_bottom = 266
	_menu_panel.visible = false
	root.add_child(_menu_panel)

	var mp_v := VBoxContainer.new()
	mp_v.add_theme_constant_override("separation", 6)
	_menu_panel.add_child(mp_v)

	var mp_title := Label.new()
	mp_title.text = "Сезон частиц"
	mp_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	mp_title.add_theme_font_override("font", FONT_BOLD)
	mp_title.add_theme_font_size_override("font_size", 15)
	mp_title.add_theme_color_override("font_color", Color(0.27, 0.16, 0.08))
	mp_v.add_child(mp_title)

	for i in SEASONS.size():
		var sc: Dictionary = SEASONS[i]
		var sbtn := Button.new()
		sbtn.text = sc["label"]
		sbtn.add_theme_font_override("font", FONT_BOLD)
		sbtn.add_theme_font_size_override("font_size", 13)
		sbtn.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		var idx := i
		sbtn.pressed.connect(func():
			_set_season(idx)
			_menu_panel.visible = false
			_show_toast("Сезон: %s" % sc["label"], 2.0)
		)
		mp_v.add_child(sbtn)
		_season_btns.append(sbtn)

	# Toast
	_toast_panel = PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.97, 0.92, 0.81, 0.95)
	sb.border_color = Color(0.36, 0.23, 0.13)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(18)
	sb.content_margin_left = 20
	sb.content_margin_right = 20
	sb.content_margin_top = 8
	sb.content_margin_bottom = 8
	_toast_panel.add_theme_stylebox_override("panel", sb)
	_toast_panel.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_toast_panel.offset_left = -240
	_toast_panel.offset_right = 240
	_toast_panel.offset_top = 166
	_toast_panel.offset_bottom = 206
	_toast_panel.visible = false
	root.add_child(_toast_panel)

	_toast_label = Label.new()
	_toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_toast_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_toast_label.add_theme_font_override("font", FONT_BOLD)
	_toast_label.add_theme_font_size_override("font_size", 15)
	_toast_label.add_theme_color_override("font_color", Color(0.27, 0.16, 0.08))
	_toast_panel.add_child(_toast_label)

func _make_icon_btn(tex: Texture2D, sz: Vector2) -> TextureButton:
	var b := TextureButton.new()
	b.texture_normal = tex
	b.ignore_texture_size = true
	b.stretch_mode = TextureButton.STRETCH_KEEP_ASPECT_CENTERED
	b.custom_minimum_size = sz
	b.size = sz
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	return b

func _make_medallion(breed_id: int, label_text: String, portrait_tex: Texture2D) -> Dictionary:
	var wrap := Control.new()
	wrap.custom_minimum_size = Vector2(216, 218)

	var port := TextureRect.new()
	port.texture = portrait_tex
	port.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	port.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	port.position = Vector2(42, 46)
	port.size = Vector2(132, 132)
	port.mouse_filter = Control.MOUSE_FILTER_IGNORE
	wrap.add_child(port)

	var frame := TextureRect.new()
	frame.texture = TEX_FRAME
	frame.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	frame.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	frame.position = Vector2(0, 0)
	frame.size = Vector2(216, 218)
	frame.mouse_filter = Control.MOUSE_FILTER_IGNORE
	wrap.add_child(frame)

	var lbl := Label.new()
	lbl.text = label_text
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lbl.position = Vector2(24, 165)
	lbl.size = Vector2(168, 34)
	lbl.add_theme_font_override("font", FONT_BOLD)
	lbl.add_theme_font_size_override("font_size", 14)
	lbl.add_theme_color_override("font_color", Color(0.24, 0.14, 0.06))
	wrap.add_child(lbl)

	var hit := Button.new()
	hit.flat = true
	hit.set_anchors_preset(Control.PRESET_FULL_RECT)
	hit.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	hit.pressed.connect(func(): _select_breed(breed_id, true))
	wrap.add_child(hit)

	return {
		"id": breed_id,
		"root": wrap,
		"frame": frame,
	}

func _select_breed(breed_id: int, animate := true) -> void:
	_selected_breed = clampi(breed_id, 0, BREEDS.size() - 1)
	var cfg: Dictionary = BREEDS[_selected_breed]
	var tex: Texture2D = cfg["hero"]
	_cat_sprite.texture = tex
	var sz: Vector2 = tex.get_size()
	var sc: float = float(cfg["target_h"]) / maxf(1.0, sz.y)
	_cat_sprite.scale = Vector2(sc, sc)
	_cat_sprite.position = Vector2(-sz.x * sc * 0.5 + float(cfg["offset_x"]), -sz.y * sc)
	_cat_mat.set_shader_parameter("warm_tint", cfg["warm_tint"])
	_cat_shadow.scale = Vector2((sz.x * sc) / 145.0, 0.28)

	if animate:
		_cat_anchor.scale = Vector2(1.06, 0.94)
		var tw := create_tween().set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_BACK)
		tw.tween_property(_cat_anchor, "scale", Vector2.ONE, 0.28)

	for m in _medallion_nodes:
		var is_sel: bool = (m["id"] == _selected_breed)
		var fr: TextureRect = m["frame"]
		if is_sel:
			fr.texture = TEX_FRAME_SEL
			fr.position = Vector2(-14, -9)
			fr.size = Vector2(244, 236)
		else:
			fr.texture = TEX_FRAME
			fr.position = Vector2(2, 0)
			fr.size = Vector2(212, 218)

func _on_play_pressed() -> void:
	if _world != null:
		return
	var breed_ids := ["ragdoll", "mainecoon", "turkishvan"]
	var chosen_id: String = breed_ids[clampi(_selected_breed, 0, 2)]
	_bg_canvas.visible = false
	_ui_canvas.visible = false
	_world = GameWorld.new()
	_world.initial_breed_id = chosen_id
	_world.initial_season_idx = _season_idx
	_world.return_to_menu.connect(_on_return_to_menu)
	add_child(_world)

func _on_return_to_menu() -> void:
	if _world != null:
		_world.queue_free()
		_world = null
	_bg_canvas.visible = true
	_ui_canvas.visible = true

func _show_toast(msg: String, duration := 2.6) -> void:
	if _toast_label != null and _toast_panel != null:
		_toast_label.text = msg
		_toast_panel.visible = true
		_toast_timer = duration

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion:
		var vp := get_viewport().get_visible_rect().size
		if vp.x > 0.0 and vp.y > 0.0:
			_target_parallax = Vector2(
				clampf((event.position.x / vp.x) * 2.0 - 1.0, -1.0, 1.0),
				clampf((event.position.y / vp.y) * 2.0 - 1.0, -1.0, 1.0)
			)
	elif event is InputEventScreenDrag:
		var vp2 := get_viewport().get_visible_rect().size
		if vp2.x > 0.0 and vp2.y > 0.0:
			_target_parallax = Vector2(
				clampf((event.position.x / vp2.x) * 2.0 - 1.0, -1.0, 1.0),
				clampf((event.position.y / vp2.y) * 2.0 - 1.0, -1.0, 1.0)
			)
