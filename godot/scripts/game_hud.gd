class_name GameHUD
extends CanvasLayer

signal action_jump
signal action_pounce
signal action_meow
signal action_scent
signal switch_slot(slot_idx: int)
signal recruit_breed_chosen(breed_id: String)
signal back_to_menu

const FONT_BOLD := preload("res://assets/fonts/serif_bold.ttf")
const FONT_REG := preload("res://assets/fonts/serif_regular.ttf")
const CIRCLE_SHADER := preload("res://shaders/circle_portrait.gdshader")

const PORTRAITS := {
	"ragdoll": "res://assets/ui/portrait_ragdoll.png",
	"mainecoon": "res://assets/ui/portrait_maine_coon.png",
	"turkishvan": "res://assets/ui/portrait_turkish_van.png",
	"calico": "res://assets/ui/portrait_calico.png",
	"tuxedo": "res://assets/ui/portrait_tuxedo.png",
}

const BREED_CHOICES := [
	{"id": "calico", "name": "Калико"},
	{"id": "tuxedo", "name": "Смокинг"},
	{"id": "ragdoll", "name": "Рэгдолл"},
	{"id": "mainecoon", "name": "Мейн-кун"},
	{"id": "turkishvan", "name": "Турецкий ван"},
]

var joy_vector: Vector2 = Vector2.ZERO
var _joy_touch_idx: int = -1
var _joy_center: Vector2 = Vector2.ZERO
var _joy_max_r: float = 54.0

var _joy_ring: TextureRect
var _joy_knob: TextureRect
var _clock_hand: ColorRect
var _district_label: Label
var _quest_title: Label
var _quest_sub: Label
var _minimap_draw: _MinimapOverlay
var _toast_label: Label
var _toast_timer: float = 0.0
var _active_breed_tag: Label

var _slot_imgs: Array[TextureRect] = []
var _slot_mats: Array[ShaderMaterial] = []
var _slot_btns: Array[Button] = []
var _recruit_modal: PanelContainer
var _victory_modal: PanelContainer


func _ready() -> void:
	layer = 10
	_build_top_left()
	_build_top_right()
	_build_joystick()
	_build_pack_tray()
	_build_action_buttons()
	_build_toast()
	_build_recruit_modal()
	_build_victory_modal()


func _process(delta: float) -> void:
	if _toast_timer > 0.0:
		_toast_timer -= delta
		if _toast_timer <= 0.0 and _toast_label:
			_toast_label.visible = false


func _build_top_left() -> void:
	var root := Control.new()
	root.position = Vector2(14, 10)
	root.size = Vector2(300, 175)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	# Sundial
	var sundial := TextureRect.new()
	sundial.texture = load("res://assets/hud/hud_sundial.png")
	sundial.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	sundial.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	sundial.position = Vector2(0, 0)
	sundial.size = Vector2(142, 142)
	sundial.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(sundial)

	# Live rotating golden time-of-day needle
	var pivot := Control.new()
	pivot.position = Vector2(71, 71)
	pivot.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(pivot)
	_clock_hand = ColorRect.new()
	_clock_hand.color = Color(0.95, 0.78, 0.34, 0.92)
	_clock_hand.size = Vector2(4, 42)
	_clock_hand.position = Vector2(-2, -40)
	_clock_hand.pivot_offset = Vector2(2, 40)
	_clock_hand.mouse_filter = Control.MOUSE_FILTER_IGNORE
	pivot.add_child(_clock_hand)

	# Minimap ring
	var minimap := TextureRect.new()
	minimap.texture = load("res://assets/hud/hud_minimap.png")
	minimap.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	minimap.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	minimap.position = Vector2(138, 6)
	minimap.size = Vector2(92, 92)
	minimap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(minimap)

	_minimap_draw = _MinimapOverlay.new()
	_minimap_draw.position = Vector2(138, 6)
	_minimap_draw.size = Vector2(92, 92)
	_minimap_draw.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(_minimap_draw)

	# District ribbon ("КАРАКЁЙ • 15%")
	var ribbon := TextureRect.new()
	ribbon.texture = load("res://assets/hud/hud_district_ribbon.png")
	ribbon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	ribbon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	ribbon.position = Vector2(126, 98)
	ribbon.size = Vector2(132, 44)
	ribbon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(ribbon)

	_district_label = Label.new()
	_district_label.position = Vector2(130, 108)
	_district_label.size = Vector2(120, 24)
	_district_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_district_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_district_label.text = "КАРАКЁЙ • 20%"
	_district_label.add_theme_font_override("font", FONT_BOLD)
	_district_label.add_theme_font_size_override("font_size", 13)
	_district_label.add_theme_color_override("font_color", Color(0.24, 0.16, 0.11))
	root.add_child(_district_label)


func _build_top_right() -> void:
	var panel := Control.new()
	panel.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	panel.offset_left = -316
	panel.offset_top = 10
	panel.offset_right = -6
	panel.offset_bottom = 148
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(panel)

	var scroll := TextureRect.new()
	scroll.texture = load("res://assets/hud/hud_quest_scroll.png")
	scroll.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	scroll.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	scroll.position = Vector2(0, 0)
	scroll.size = Vector2(308, 120)
	scroll.mouse_filter = Control.MOUSE_FILTER_IGNORE
	panel.add_child(scroll)

	_quest_title = Label.new()
	_quest_title.position = Vector2(48, 28)
	_quest_title.size = Vector2(226, 22)
	_quest_title.text = "ЗАДАНИЕ:"
	_quest_title.add_theme_font_override("font", FONT_BOLD)
	_quest_title.add_theme_font_size_override("font_size", 15)
	_quest_title.add_theme_color_override("font_color", Color(0.24, 0.16, 0.10))
	panel.add_child(_quest_title)

	_quest_sub = Label.new()
	_quest_sub.position = Vector2(48, 50)
	_quest_sub.size = Vector2(228, 44)
	_quest_sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_quest_sub.text = "Зачисти подвал от мышей (0/5)"
	_quest_sub.add_theme_font_override("font", FONT_REG)
	_quest_sub.add_theme_font_size_override("font_size", 13)
	_quest_sub.add_theme_color_override("font_color", Color(0.30, 0.20, 0.14))
	panel.add_child(_quest_sub)

	var menu_btn := Button.new()
	menu_btn.text = "В меню"
	menu_btn.position = Vector2(216, 118)
	menu_btn.size = Vector2(84, 26)
	menu_btn.add_theme_font_override("font", FONT_BOLD)
	menu_btn.add_theme_font_size_override("font_size", 12)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.95, 0.90, 0.78, 0.92)
	sb.border_color = Color(0.54, 0.39, 0.23)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(8)
	menu_btn.add_theme_stylebox_override("normal", sb)
	menu_btn.add_theme_stylebox_override("hover", sb)
	menu_btn.add_theme_color_override("font_color", Color(0.24, 0.16, 0.10))
	menu_btn.pressed.connect(func(): emit_signal("back_to_menu"))
	panel.add_child(menu_btn)


func _build_joystick() -> void:
	var zone := Control.new()
	zone.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	zone.offset_left = 20
	zone.offset_top = -188
	zone.offset_right = 200
	zone.offset_bottom = -12
	zone.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(zone)

	_joy_ring = TextureRect.new()
	_joy_ring.texture = load("res://assets/hud/hud_joy_ring.png")
	_joy_ring.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_joy_ring.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_joy_ring.position = Vector2(14, 14)
	_joy_ring.size = Vector2(148, 148)
	_joy_ring.mouse_filter = Control.MOUSE_FILTER_IGNORE
	zone.add_child(_joy_ring)

	_joy_knob = TextureRect.new()
	_joy_knob.texture = load("res://assets/hud/hud_joy_knob.png")
	_joy_knob.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_joy_knob.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_joy_knob.size = Vector2(64, 64)
	_joy_center = Vector2(88, 88)
	_joy_knob.position = _joy_center - _joy_knob.size * 0.5
	_joy_knob.mouse_filter = Control.MOUSE_FILTER_IGNORE
	zone.add_child(_joy_knob)

	zone.gui_input.connect(func(ev: InputEvent):
		if ev is InputEventScreenTouch:
			var st := ev as InputEventScreenTouch
			if st.pressed and _joy_touch_idx == -1:
				_joy_touch_idx = st.index
				_update_joystick_pos(st.position)
			elif (not st.pressed) and st.index == _joy_touch_idx:
				_reset_joystick()
		elif ev is InputEventScreenDrag:
			var sd := ev as InputEventScreenDrag
			if sd.index == _joy_touch_idx:
				_update_joystick_pos(sd.position)
		elif ev is InputEventMouseButton:
			var mb := ev as InputEventMouseButton
			if mb.button_index == MOUSE_BUTTON_LEFT:
				if mb.pressed:
					_joy_touch_idx = -99
					_update_joystick_pos(mb.position)
				elif _joy_touch_idx == -99:
					_reset_joystick()
		elif ev is InputEventMouseMotion and _joy_touch_idx == -99:
			_update_joystick_pos((ev as InputEventMouseMotion).position)
	)


func _update_joystick_pos(local_pos: Vector2) -> void:
	var delta := local_pos - _joy_center
	if delta.length() > _joy_max_r:
		delta = delta.normalized() * _joy_max_r
	_joy_knob.position = _joy_center + delta - _joy_knob.size * 0.5
	joy_vector = delta / _joy_max_r


func _reset_joystick() -> void:
	_joy_touch_idx = -1
	joy_vector = Vector2.ZERO
	_joy_knob.position = _joy_center - _joy_knob.size * 0.5


func _build_pack_tray() -> void:
	var holder := Control.new()
	holder.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	holder.offset_top = -104
	holder.offset_bottom = 0
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(holder)

	var center_box := Control.new()
	center_box.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	center_box.offset_left = -150
	center_box.offset_right = 150
	center_box.offset_top = -84
	center_box.offset_bottom = 0
	center_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	holder.add_child(center_box)

	_active_breed_tag = Label.new()
	_active_breed_tag.position = Vector2(20, -20)
	_active_breed_tag.size = Vector2(260, 20)
	_active_breed_tag.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_active_breed_tag.text = "Лидер: Кремовый рэгдолл"
	_active_breed_tag.add_theme_font_override("font", FONT_BOLD)
	_active_breed_tag.add_theme_font_size_override("font_size", 13)
	_active_breed_tag.add_theme_color_override("font_color", Color(1.0, 0.96, 0.88))
	_active_breed_tag.add_theme_color_override("font_shadow_color", Color(0.14, 0.10, 0.08, 0.85))
	_active_breed_tag.add_theme_constant_override("shadow_offset_y", 1)
	center_box.add_child(_active_breed_tag)

	var tray := TextureRect.new()
	tray.texture = load("res://assets/hud/hud_pack_tray.png")
	tray.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tray.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	tray.position = Vector2(0, 2)
	tray.size = Vector2(300, 82)
	tray.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center_box.add_child(tray)

	# 3 Portrait Slots positioned directly over the 3 golden medallions of hud_pack_tray.png
	var slot_xs := [71.0, 150.0, 229.0]
	for i in 3:
		var slot_btn := Button.new()
		slot_btn.flat = true
		slot_btn.position = Vector2(slot_xs[i] - 31.0, 10.0)
		slot_btn.size = Vector2(62, 62)
		slot_btn.focus_mode = Control.FOCUS_NONE
		var idx := i
		slot_btn.pressed.connect(func(): emit_signal("switch_slot", idx))
		center_box.add_child(slot_btn)
		_slot_btns.append(slot_btn)

		var img := TextureRect.new()
		img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		img.position = Vector2(3, 3)
		img.size = Vector2(56, 56)
		img.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var smat := ShaderMaterial.new()
		smat.shader = CIRCLE_SHADER
		img.material = smat
		slot_btn.add_child(img)
		_slot_imgs.append(img)
		_slot_mats.append(smat)


func update_pack_slots(pack_breeds: Array, active_idx: int) -> void:
	for i in 3:
		if i < pack_breeds.size():
			var b_id: String = pack_breeds[i]
			_slot_imgs[i].texture = load(PORTRAITS.get(b_id, PORTRAITS["ragdoll"]))
			_slot_imgs[i].modulate = Color.WHITE
			_slot_mats[i].set_shader_parameter("highlight", 1.0 if i == active_idx else 0.0)
			_slot_btns[i].disabled = false
		else:
			_slot_imgs[i].texture = null
			_slot_mats[i].set_shader_parameter("highlight", 0.0)
			_slot_btns[i].disabled = true
	if active_idx >= 0 and active_idx < pack_breeds.size():
		var b_name: String = CatCharacter.BREED_META.get(pack_breeds[active_idx], {}).get("name", "")
		_active_breed_tag.text = "Лидер: %s  (Стая %d/3)" % [b_name, pack_breeds.size()]


func _build_action_buttons() -> void:
	var panel := Control.new()
	panel.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	panel.offset_left = -268
	panel.offset_top = -238
	panel.offset_right = -10
	panel.offset_bottom = -8
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(panel)

	var defs := [
		{"tex": "res://assets/hud/hud_btn_meow.png", "lbl": "МЯУ", "pos": Vector2(46, 20), "sz": 82, "sig": "action_meow", "fs": 12},
		{"tex": "res://assets/hud/hud_btn_scent.png", "lbl": "ЧУТЬЁ", "pos": Vector2(148, 0), "sz": 84, "sig": "action_scent", "fs": 11},
		{"tex": "res://assets/hud/hud_btn_jump.png", "lbl": "ПРЫЖОК", "pos": Vector2(10, 114), "sz": 88, "sig": "action_jump", "fs": 11},
		{"tex": "res://assets/hud/hud_btn_pounce.png", "lbl": "БРОСОК", "pos": Vector2(118, 102), "sz": 114, "sig": "action_pounce", "fs": 13},
	]
	for d in defs:
		var holder := TextureRect.new()
		holder.texture = load(d["tex"])
		holder.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		holder.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		holder.position = d["pos"]
		holder.size = Vector2(d["sz"], d["sz"])
		holder.pivot_offset = Vector2(d["sz"] * 0.5, d["sz"] * 0.5)
		holder.mouse_filter = Control.MOUSE_FILTER_STOP
		panel.add_child(holder)

		var lbl := Label.new()
		lbl.text = d["lbl"]
		lbl.position = Vector2(6, d["sz"] * 0.65)
		lbl.size = Vector2(d["sz"] - 12, 22)
		lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		lbl.add_theme_font_override("font", FONT_BOLD)
		lbl.add_theme_font_size_override("font_size", d["fs"])
		lbl.add_theme_color_override("font_color", Color(0.24, 0.16, 0.10))
		lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
		holder.add_child(lbl)

		var sig_name: String = d["sig"]
		holder.gui_input.connect(func(ev: InputEvent):
			var pressed := false
			var released := false
			if ev is InputEventScreenTouch:
				pressed = (ev as InputEventScreenTouch).pressed
				released = not pressed
			elif ev is InputEventMouseButton and (ev as InputEventMouseButton).button_index == MOUSE_BUTTON_LEFT:
				pressed = (ev as InputEventMouseButton).pressed
				released = not pressed
			if pressed:
				holder.scale = Vector2(0.92, 0.92)
				emit_signal(sig_name)
			elif released:
				holder.scale = Vector2.ONE
		)


func _build_toast() -> void:
	_toast_label = Label.new()
	_toast_label.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_toast_label.offset_left = -260
	_toast_label.offset_right = 260
	_toast_label.offset_top = 18
	_toast_label.offset_bottom = 54
	_toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_toast_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_toast_label.add_theme_font_override("font", FONT_BOLD)
	_toast_label.add_theme_font_size_override("font_size", 16)
	_toast_label.add_theme_color_override("font_color", Color(0.22, 0.14, 0.08))
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.98, 0.93, 0.80, 0.94)
	sb.border_color = Color(0.64, 0.45, 0.25)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(14)
	sb.content_margin_left = 14
	sb.content_margin_right = 14
	_toast_label.add_theme_stylebox_override("normal", sb)
	_toast_label.visible = false
	add_child(_toast_label)


func show_toast(msg: String, duration: float = 3.2) -> void:
	if _toast_label:
		_toast_label.text = msg
		_toast_label.visible = true
		_toast_timer = duration


func update_clock(time_of_day: float) -> void:
	if _clock_hand:
		_clock_hand.rotation = (time_of_day - 0.5) * TAU


func update_quest(title: String, subtitle: String, capture_pct: int) -> void:
	if _quest_title:
		_quest_title.text = title
	if _quest_sub:
		_quest_sub.text = subtitle
	if _district_label:
		_district_label.text = "КАРАКЁЙ • %d%%" % capture_pct


func update_minimap(player_pos: Vector3, player_yaw: float, pins: Array) -> void:
	if _minimap_draw:
		_minimap_draw.set_data(player_pos, player_yaw, pins)


func _build_recruit_modal() -> void:
	_recruit_modal = PanelContainer.new()
	_recruit_modal.set_anchors_preset(Control.PRESET_CENTER)
	_recruit_modal.offset_left = -265
	_recruit_modal.offset_right = 265
	_recruit_modal.offset_top = -125
	_recruit_modal.offset_bottom = 125
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.96, 0.91, 0.80, 0.96)
	sb.border_color = Color(0.56, 0.39, 0.22)
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(18)
	sb.set_content_margin_all(18)
	_recruit_modal.add_theme_stylebox_override("panel", sb)
	_recruit_modal.visible = false
	add_child(_recruit_modal)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	_recruit_modal.add_child(vb)

	var h := Label.new()
	h.text = "Новый союзник хочет в стаю!"
	h.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	h.add_theme_font_override("font", FONT_BOLD)
	h.add_theme_font_size_override("font_size", 20)
	h.add_theme_color_override("font_color", Color(0.24, 0.16, 0.10))
	vb.add_child(h)

	var sub := Label.new()
	sub.text = "Выбери породу и окрас нового члена стаи:"
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.add_theme_font_override("font", FONT_REG)
	sub.add_theme_font_size_override("font_size", 14)
	sub.add_theme_color_override("font_color", Color(0.36, 0.26, 0.18))
	vb.add_child(sub)

	var hb := HBoxContainer.new()
	hb.alignment = BoxContainer.ALIGNMENT_CENTER
	hb.add_theme_constant_override("separation", 10)
	vb.add_child(hb)

	for ch in BREED_CHOICES:
		var card := Button.new()
		card.custom_minimum_size = Vector2(90, 114)
		card.focus_mode = Control.FOCUS_NONE
		var csb := StyleBoxFlat.new()
		csb.bg_color = Color(0.99, 0.96, 0.89)
		csb.border_color = Color(0.68, 0.50, 0.28)
		csb.set_border_width_all(2)
		csb.set_corner_radius_all(12)
		card.add_theme_stylebox_override("normal", csb)
		card.add_theme_stylebox_override("hover", csb)
		var cvb := VBoxContainer.new()
		cvb.alignment = BoxContainer.ALIGNMENT_CENTER
		cvb.set_anchors_preset(Control.PRESET_FULL_RECT)
		cvb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		card.add_child(cvb)

		var pic := TextureRect.new()
		pic.texture = load(PORTRAITS[ch["id"]])
		pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		pic.custom_minimum_size = Vector2(68, 68)
		pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var pm := ShaderMaterial.new()
		pm.shader = CIRCLE_SHADER
		pic.material = pm
		cvb.add_child(pic)

		var nl := Label.new()
		nl.text = ch["name"]
		nl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		nl.add_theme_font_override("font", FONT_BOLD)
		nl.add_theme_font_size_override("font_size", 11)
		nl.add_theme_color_override("font_color", Color(0.24, 0.16, 0.10))
		nl.mouse_filter = Control.MOUSE_FILTER_IGNORE
		cvb.add_child(nl)

		var bid: String = ch["id"]
		card.pressed.connect(func():
			_recruit_modal.visible = false
			emit_signal("recruit_breed_chosen", bid)
		)
		hb.add_child(card)


func open_recruit_modal() -> void:
	if _recruit_modal:
		_recruit_modal.visible = true


func _build_victory_modal() -> void:
	_victory_modal = PanelContainer.new()
	_victory_modal.set_anchors_preset(Control.PRESET_CENTER)
	_victory_modal.offset_left = -230
	_victory_modal.offset_right = 230
	_victory_modal.offset_top = -95
	_victory_modal.offset_bottom = 95
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.97, 0.92, 0.80, 0.97)
	sb.border_color = Color(0.75, 0.54, 0.24)
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(18)
	sb.set_content_margin_all(20)
	_victory_modal.add_theme_stylebox_override("panel", sb)
	_victory_modal.visible = false
	add_child(_victory_modal)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	_victory_modal.add_child(vb)

	var t := Label.new()
	t.text = "Район Галата–Каракёй захвачен!"
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.add_theme_font_override("font", FONT_BOLD)
	t.add_theme_font_size_override("font_size", 20)
	t.add_theme_color_override("font_color", Color(0.24, 0.16, 0.10))
	vb.add_child(t)

	var d := Label.new()
	d.text = "Все миссии выполнены, стая собрана. Кошки правят набережной!"
	d.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	d.add_theme_font_override("font", FONT_REG)
	d.add_theme_font_size_override("font_size", 14)
	d.add_theme_color_override("font_color", Color(0.32, 0.22, 0.15))
	vb.add_child(d)

	var cont := Button.new()
	cont.text = "Продолжить прогулку"
	cont.add_theme_font_override("font", FONT_BOLD)
	cont.add_theme_font_size_override("font_size", 15)
	cont.pressed.connect(func(): _victory_modal.visible = false)
	vb.add_child(cont)


func show_victory() -> void:
	if _victory_modal:
		_victory_modal.visible = true


class _MinimapOverlay:
	extends Control
	var _p_pos: Vector3 = Vector3.ZERO
	var _p_yaw: float = 0.0
	var _pins: Array = []

	func set_data(p_pos: Vector3, p_yaw: float, pins: Array) -> void:
		_p_pos = p_pos
		_p_yaw = p_yaw
		_pins = pins
		queue_redraw()

	func _draw() -> void:
		var c := size * 0.5
		var rad := 34.0
		# Draw mission & pack pins relative to world (-24..24)
		for pin in _pins:
			var wp: Vector3 = pin["pos"]
			var rel := Vector2(wp.x / 24.0, wp.z / 26.0) * rad
			var pt := c + rel
			if (pt - c).length() <= rad:
				draw_circle(pt, 4.2, Color(0.2, 0.15, 0.1, 0.6))
				draw_circle(pt, 3.0, pin["color"])
		# Player marker
		var p_rel := Vector2(_p_pos.x / 24.0, _p_pos.z / 26.0) * rad
		if p_rel.length() > rad:
			p_rel = p_rel.normalized() * rad
		var pp := c + p_rel
		draw_circle(pp, 5.0, Color(0.15, 0.10, 0.06, 0.8))
		draw_circle(pp, 3.6, Color(0.28, 0.72, 0.98))
