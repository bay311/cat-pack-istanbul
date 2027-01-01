extends Node3D
class_name CatShowcase

var cat_shader: Shader = preload("res://shaders/ghibli_cat.gdshader")
var outline_shader: Shader = preload("res://shaders/ink_outline.gdshader")
var cats_pack: PackedScene = preload("res://assets/models/animals-cats.glb")
var barn_pack: PackedScene = preload("res://assets/models/animals-barnCats.glb")

const BREED_MODELS := {
	0: { "pack": "cats", "needle": "persian-cat", "scale": 2.9 },
	1: { "pack": "cats", "needle": "norwegian-forest-cat", "scale": 2.25 },
	2: { "pack": "barn", "needle": "white-cat", "scale": 2.75 },
}

var current_breed: int = 0
var yaw: float = -0.58
var auto_rotate: bool = false
var _holder: Node3D
var _cat_mat: ShaderMaterial
var _outline_mat: ShaderMaterial
var _time: float = 0.0

func _ready() -> void:
	_holder = Node3D.new()
	add_child(_holder)

	_outline_mat = ShaderMaterial.new()
	_outline_mat.shader = outline_shader
	_outline_mat.set_shader_parameter("outline_color", Color(0.31, 0.19, 0.11, 1.0))
	_outline_mat.set_shader_parameter("outline_width", 0.0024)

	_cat_mat = ShaderMaterial.new()
	_cat_mat.shader = cat_shader
	_cat_mat.next_pass = _outline_mat

	show_breed(0)

func _process(delta: float) -> void:
	_time += delta
	_cat_mat.set_shader_parameter("anim_time", _time)
	_outline_mat.set_shader_parameter("anim_time", _time)
	if auto_rotate:
		yaw += delta * 0.25
	_holder.rotation.y = yaw

func show_breed(breed_id: int) -> void:
	current_breed = clampi(breed_id, 0, 2)
	for c in _holder.get_children():
		c.queue_free()

	var cfg: Dictionary = BREED_MODELS[current_breed]
	var src_scene: PackedScene = cats_pack if cfg["pack"] == "cats" else barn_pack
	var inst := src_scene.instantiate()
	var target_mesh := _find_mesh_by_needle(inst, cfg["needle"])
	if target_mesh == null:
		target_mesh = _find_first_mesh(inst)
	if target_mesh != null:
		var dup := MeshInstance3D.new()
		dup.mesh = target_mesh.mesh
		_cat_mat.set_shader_parameter("breed_id", current_breed)
		dup.material_override = _cat_mat
		var s: float = cfg["scale"]
		dup.scale = Vector3.ONE * s
		# Align paws flush to y = 0 using mesh AABB bottom
		var aabb: AABB = dup.mesh.get_aabb()
		dup.position = Vector3(0.0, -aabb.position.y * s, 0.0)
		# Rotate so local +X (cat head) faces +Z (toward camera) when yaw == 0
		dup.rotation.y = -PI * 0.5
		dup.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		_holder.add_child(dup)
	inst.queue_free()

func _find_mesh_by_needle(root: Node, needle: String) -> MeshInstance3D:
	if root is MeshInstance3D:
		var norm := root.name.to_lower().replace("_", "-")
		if norm.contains(needle) and not norm.contains("kitten"):
			return root
	for child in root.get_children():
		var found := _find_mesh_by_needle(child, needle)
		if found != null:
			return found
	return null

func _find_first_mesh(root: Node) -> MeshInstance3D:
	if root is MeshInstance3D:
		return root
	for child in root.get_children():
		var found := _find_first_mesh(child)
		if found != null:
			return found
	return null
