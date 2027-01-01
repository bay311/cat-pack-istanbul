class_name CatCharacter
extends CharacterBody3D

signal meowed(cat: CatCharacter)
signal pounced(cat: CatCharacter)
signal teleported_to_leader(cat: CatCharacter, pos: Vector3)

const CAT_SCENE := preload("res://assets/models_v2/cat/cat_animated.glb")
const TOON_SHADER := preload("res://shaders/ghibli_palette_toon.gdshader")

const BREED_META := {
	"ragdoll": {
		"name": "Кремовый рэгдолл",
		"coat": "res://assets/models_v2/cat/coat_ragdoll.png",
		"scale": 0.44,
		"speed_mul": 1.0,
		"jump_mul": 1.02,
	},
	"mainecoon": {
		"name": "Рыжий мейн-кун",
		"coat": "res://assets/models_v2/cat/coat_mainecoon.png",
		"scale": 0.49,
		"speed_mul": 0.98,
		"jump_mul": 1.08,
	},
	"turkishvan": {
		"name": "Турецкий ван",
		"coat": "res://assets/models_v2/cat/coat_turkishvan.png",
		"scale": 0.43,
		"speed_mul": 1.10,
		"jump_mul": 1.04,
	},
	"calico": {
		"name": "Калико (Стамбул)",
		"coat": "res://assets/models_v2/cat/coat_calico.png",
		"scale": 0.42,
		"speed_mul": 1.04,
		"jump_mul": 1.00,
	},
	"tuxedo": {
		"name": "Чёрно-белый смокинг",
		"coat": "res://assets/models_v2/cat/coat_tuxedo.png",
		"scale": 0.43,
		"speed_mul": 1.06,
		"jump_mul": 1.02,
	},
}

@export var breed_id: String = "ragdoll"
@export var is_leader: bool = false
@export var is_stray_npc: bool = false
@export var slot_index: int = 0

var leader_ref: CatCharacter = null
var follow_offset: Vector3 = Vector3(-1.5, 0.0, 1.5)
var assist_target_pos: Vector3 = Vector3.ZERO
var has_assist_target: bool = false

var _model_root: Node3D
var _anim: AnimationPlayer
var _current_anim: String = ""
var _facing_angle: float = PI  # face into alley (-Z) initially
var _pounce_timer: float = 0.0
var _meow_timer: float = 0.0
var _puff_particles: CPUParticles3D
var _shadow_blob: MeshInstance3D
var _beacon_ring: MeshInstance3D
var _coat_mat: ShaderMaterial

const GRAVITY := 22.0
const BASE_SPEED := 7.6
const BASE_JUMP := 9.6


func _ready() -> void:
	collision_layer = 2
	collision_mask = 1

	var col := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.34
	cap.height = 0.85
	col.shape = cap
	col.position = Vector3(0.0, 0.45, 0.0)
	add_child(col)

	_build_visual()
	_build_shadow_and_fx()
	set_breed(breed_id)


func _build_visual() -> void:
	_model_root = Node3D.new()
	add_child(_model_root)

	var inst: Node3D = CAT_SCENE.instantiate()
	_model_root.add_child(inst)
	_anim = _find_anim_player(inst)
	if _anim:
		_anim.playback_default_blend_time = 0.14
	_play_anim("Idle", 1.0)


func _build_shadow_and_fx() -> void:
	# Soft painted round ground contact shadow blob
	_shadow_blob = MeshInstance3D.new()
	var quad := PlaneMesh.new()
	quad.size = Vector2(1.0, 1.15)
	_shadow_blob.mesh = quad
	var g := Gradient.new()
	g.colors = PackedColorArray([Color(0.14, 0.16, 0.26, 0.42), Color(0.14, 0.16, 0.26, 0.0)])
	g.offsets = PackedFloat32Array([0.0, 1.0])
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.width = 96
	gt.height = 96
	gt.fill = GradientTexture2D.FILL_RADIAL
	gt.fill_from = Vector2(0.5, 0.5)
	gt.fill_to = Vector2(0.5, 0.0)
	var smat := StandardMaterial3D.new()
	smat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	smat.albedo_texture = gt
	smat.albedo_color = Color.WHITE
	smat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_shadow_blob.material_override = smat
	_shadow_blob.position = Vector3(0.0, 0.03, 0.0)
	add_child(_shadow_blob)

	# Teleport / bush-pop puff particles
	_puff_particles = CPUParticles3D.new()
	_puff_particles.emitting = false
	_puff_particles.one_shot = true
	_puff_particles.amount = 14
	_puff_particles.lifetime = 0.55
	_puff_particles.explosiveness = 0.92
	_puff_particles.direction = Vector3(0.0, 1.0, 0.0)
	_puff_particles.spread = 70.0
	_puff_particles.initial_velocity_min = 1.6
	_puff_particles.initial_velocity_max = 3.2
	_puff_particles.gravity = Vector3(0.0, 1.5, 0.0)
	var sphere := SphereMesh.new()
	sphere.radius = 0.11
	sphere.height = 0.22
	_puff_particles.mesh = sphere
	var pmat := StandardMaterial3D.new()
	pmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pmat.albedo_color = Color(0.82, 0.90, 0.68, 0.88)
	_puff_particles.material_override = pmat
	_puff_particles.position = Vector3(0.0, 0.35, 0.0)
	add_child(_puff_particles)

	# Stray NPC beacon ring
	_beacon_ring = MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.62
	torus.outer_radius = 0.72
	_beacon_ring.mesh = torus
	var bmat := StandardMaterial3D.new()
	bmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	bmat.albedo_color = Color(0.96, 0.76, 0.24, 0.85)
	bmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_beacon_ring.material_override = bmat
	_beacon_ring.position = Vector3(0.0, 0.08, 0.0)
	_beacon_ring.visible = is_stray_npc
	add_child(_beacon_ring)


func set_breed(new_breed: String) -> void:
	if not BREED_META.has(new_breed):
		new_breed = "ragdoll"
	breed_id = new_breed
	var meta: Dictionary = BREED_META[breed_id]
	var s: float = meta["scale"]
	if _model_root:
		_model_root.scale = Vector3.ONE * s
		var tex: Texture2D = load(meta["coat"])
		if _coat_mat == null:
			_coat_mat = ShaderMaterial.new()
			_coat_mat.shader = TOON_SHADER
			_coat_mat.set_shader_parameter("use_texture", true)
			_coat_mat.set_shader_parameter("albedo_color", Color(0.94, 0.91, 0.87))
			_coat_mat.set_shader_parameter("gradient_strength", 0.12)
			_coat_mat.set_shader_parameter("gradient_height", 2.2)
			_coat_mat.set_shader_parameter("shadow_tint", Color(0.52, 0.60, 0.78))
			_coat_mat.set_shader_parameter("highlight_tint", Color(0.94, 0.90, 0.84))
			_coat_mat.set_shader_parameter("rim_strength", 0.10)
		_coat_mat.set_shader_parameter("albedo_tex", tex)
		_apply_material_recursive(_model_root, _coat_mat)


func set_stray_npc(v: bool) -> void:
	is_stray_npc = v
	if _beacon_ring:
		_beacon_ring.visible = v


func _apply_material_recursive(n: Node, mat: Material) -> void:
	if n is MeshInstance3D:
		(n as MeshInstance3D).material_override = mat
	for ch in n.get_children():
		_apply_material_recursive(ch, mat)


func _find_anim_player(n: Node) -> AnimationPlayer:
	if n is AnimationPlayer:
		return n as AnimationPlayer
	for ch in n.get_children():
		var found := _find_anim_player(ch)
		if found:
			return found
	return null


func _play_anim(target: String, speed_scale: float = 1.0) -> void:
	if _anim == null:
		return
	var candidates := [target, target.to_lower(), "mixamo_com", "Armature|" + target]
	var chosen := ""
	for c in candidates:
		if _anim.has_animation(c):
			chosen = c
			break
	if chosen == "":
		for a_name in _anim.get_animation_list():
			if a_name.to_lower() == target.to_lower() or a_name.to_lower().ends_with(target.to_lower()):
				chosen = a_name
				break
	if chosen == "":
		return
	var anim_res := _anim.get_animation(chosen)
	if anim_res and chosen in ["Idle", "IdleAlert", "Walk", "Trot", "Run", "Sit", "Fall", "Sneak"]:
		anim_res.loop_mode = Animation.LOOP_LINEAR
	if _current_anim != chosen:
		_current_anim = chosen
		_anim.play(chosen, 0.14, speed_scale)
	else:
		_anim.speed_scale = speed_scale


func trigger_jump() -> void:
	if is_on_floor() or _pounce_timer > 0.18:
		var jmul: float = BREED_META[breed_id]["jump_mul"]
		velocity.y = BASE_JUMP * jmul
		_play_anim("Jump", 1.25)


func trigger_pounce() -> void:
	if _pounce_timer > 0.0:
		return
	_pounce_timer = 0.42
	var fwd := Vector3(sin(_facing_angle), 0.0, cos(_facing_angle))
	velocity.x = fwd.x * 12.8
	velocity.z = fwd.z * 12.8
	if is_on_floor():
		velocity.y = 5.4
	_play_anim("Bite", 1.45)
	emit_signal("pounced", self)


func trigger_meow() -> void:
	_meow_timer = 0.55
	_play_anim("Bark", 1.2)
	emit_signal("meowed", self)


func step_leader(delta: float, move_input: Vector2, jump_pressed: bool) -> void:
	if _pounce_timer > 0.0:
		_pounce_timer = maxf(0.0, _pounce_timer - delta)
	if _meow_timer > 0.0:
		_meow_timer = maxf(0.0, _meow_timer - delta)

	var smul: float = BREED_META[breed_id]["speed_mul"]
	if _pounce_timer <= 0.08:
		var dir := Vector3(move_input.x, 0.0, move_input.y)
		var mag := clampf(dir.length(), 0.0, 1.0)
		if mag > 0.06:
			dir = dir.normalized() * mag
			var target_v := dir * (BASE_SPEED * smul)
			velocity.x = lerpf(velocity.x, target_v.x, minf(1.0, delta * 11.0))
			velocity.z = lerpf(velocity.z, target_v.z, minf(1.0, delta * 11.0))
			var target_ang := atan2(dir.x, dir.z)
			_facing_angle = lerp_angle(_facing_angle, target_ang, minf(1.0, delta * 12.0))
		else:
			velocity.x = lerpf(velocity.x, 0.0, minf(1.0, delta * 12.0))
			velocity.z = lerpf(velocity.z, 0.0, minf(1.0, delta * 12.0))

	if jump_pressed:
		trigger_jump()

	_apply_gravity_and_move(delta)
	_update_locomotion_anim()


func step_follower(delta: float) -> void:
	if is_stray_npc:
		velocity.x = 0.0
		velocity.z = 0.0
		_apply_gravity_and_move(delta)
		if _beacon_ring:
			_beacon_ring.visible = true
			_beacon_ring.rotation.y += delta * 1.4
			var pulse := 1.0 + 0.1 * sin(Time.get_ticks_msec() * 0.005)
			_beacon_ring.scale = Vector3(pulse, 1.0, pulse)
		_play_anim("Sit", 1.0)
		return

	if _beacon_ring:
		_beacon_ring.visible = false
	if _pounce_timer > 0.0:
		_pounce_timer = maxf(0.0, _pounce_timer - delta)
	if _meow_timer > 0.0:
		_meow_timer = maxf(0.0, _meow_timer - delta)

	if leader_ref == null:
		_apply_gravity_and_move(delta)
		_update_locomotion_anim()
		return

	# Check distance & height mismatch -> bush/corner teleport catch-up (> 9m or |dy| > 2.2m)
	var dist_to_leader := global_position.distance_to(leader_ref.global_position)
	var dy := absf(global_position.y - leader_ref.global_position.y)
	if dist_to_leader > 9.5 or dy > 2.4:
		var back_dir := -Vector3(sin(leader_ref._facing_angle), 0.0, cos(leader_ref._facing_angle))
		var side_dir := Vector3(back_dir.z, 0.0, -back_dir.x)
		var slot_side := -1.3 if (slot_index % 2 == 1) else 1.3
		var spawn_pos := leader_ref.global_position + back_dir * 2.1 + side_dir * slot_side + Vector3(0.0, 0.25, 0.0)
		spawn_pos.x = clampf(spawn_pos.x, -21.0, 21.0)
		spawn_pos.z = clampf(spawn_pos.z, -24.0, 22.0)
		global_position = spawn_pos
		velocity = Vector3.ZERO
		_puff_particles.restart()
		_puff_particles.emitting = true
		emit_signal("teleported_to_leader", self, spawn_pos)

	# Destination: assist chasing nearby mouse OR keep formation near leader
	var dest: Vector3
	if has_assist_target:
		dest = assist_target_pos
	else:
		var l_fwd := Vector3(sin(leader_ref._facing_angle), 0.0, cos(leader_ref._facing_angle))
		var l_side := Vector3(l_fwd.z, 0.0, -l_fwd.x)
		dest = leader_ref.global_position - l_fwd * absf(follow_offset.z) + l_side * follow_offset.x

	var flat_delta := Vector3(dest.x - global_position.x, 0.0, dest.z - global_position.z)
	var dist := flat_delta.length()
	if dist > 0.65:
		var dir := flat_delta / dist
		var spd := 6.8 if dist < 4.5 else 8.4
		velocity.x = lerpf(velocity.x, dir.x * spd, minf(1.0, delta * 9.0))
		velocity.z = lerpf(velocity.z, dir.z * spd, minf(1.0, delta * 9.0))
		_facing_angle = lerp_angle(_facing_angle, atan2(dir.x, dir.z), minf(1.0, delta * 10.0))
		# Hop onto slight curbs if blocked horizontally
		if is_on_floor() and is_on_wall():
			trigger_jump()
	else:
		velocity.x = lerpf(velocity.x, 0.0, minf(1.0, delta * 10.0))
		velocity.z = lerpf(velocity.z, 0.0, minf(1.0, delta * 10.0))
		_facing_angle = lerp_angle(_facing_angle, leader_ref._facing_angle, minf(1.0, delta * 4.0))

	_apply_gravity_and_move(delta)
	_update_locomotion_anim()


func _apply_gravity_and_move(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= GRAVITY * delta
	move_and_slide()
	if _model_root:
		_model_root.rotation.y = _facing_angle
	# Keep contact shadow close to floor
	if _shadow_blob:
		_shadow_blob.visible = is_on_floor() or velocity.y > -8.0


func _update_locomotion_anim() -> void:
	if _meow_timer > 0.0:
		return
	if _pounce_timer > 0.0:
		return
	if not is_on_floor():
		if velocity.y > 1.0:
			_play_anim("Jump", 1.1)
		else:
			_play_anim("Fall", 1.0)
		return
	var hspeed := Vector2(velocity.x, velocity.z).length()
	if hspeed > 4.6:
		_play_anim("Run", clampf(hspeed / 6.2, 0.9, 1.45))
	elif hspeed > 0.65:
		_play_anim("Walk", clampf(hspeed / 3.2, 0.85, 1.35))
	else:
		_play_anim("Idle", 1.0)


func spawn_puff() -> void:
	if _puff_particles:
		_puff_particles.restart()
		_puff_particles.emitting = true
