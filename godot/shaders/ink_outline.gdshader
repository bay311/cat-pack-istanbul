shader_type spatial;
render_mode cull_front, unshaded;

uniform vec4 outline_color : source_color = vec4(0.36, 0.23, 0.14, 1.0);
uniform float outline_width : hint_range(0.0, 0.02) = 0.0018;
uniform float anim_time = 0.0;

varying float v_discard_mask;

void vertex() {
	float tail_w = smoothstep(-0.14, -0.34, VERTEX.x);
	float breath = sin(anim_time * 2.4) * 0.004 * smoothstep(-0.12, 0.08, VERTEX.x) * smoothstep(-0.10, 0.04, VERTEX.y);
	VERTEX.z += sin(anim_time * 2.1 + VERTEX.x * 4.5) * 0.028 * tail_w;
	VERTEX.y += cos(anim_time * 2.1) * 0.008 * tail_w + breath;

	// Discard outline entirely on cheek/muzzle whiskers and eye sockets
	float cheek_zone = smoothstep(0.11, 0.135, VERTEX.x) * (1.0 - smoothstep(0.028, 0.046, VERTEX.y)) * smoothstep(0.015, 0.032, abs(VERTEX.z));
	v_discard_mask = cheek_zone;
	float w = outline_width * (1.0 - cheek_zone);
	VERTEX += NORMAL * w;
}

void fragment() {
	if (v_discard_mask > 0.2) {
		discard;
	}
	ALBEDO = outline_color.rgb;
}
