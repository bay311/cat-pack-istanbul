shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled;

uniform vec4 shadow_color : source_color = vec4(0.16, 0.17, 0.26, 0.42);
uniform float softness : hint_range(0.1, 1.0) = 0.65;
uniform float is_box = 0.0;

void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float mask = 0.0;
	if (is_box > 0.5) {
		vec2 d = abs(p);
		float edge = max(d.x, d.y);
		mask = 1.0 - smoothstep(1.0 - softness, 1.0, edge);
	} else {
		float dist = length(p);
		mask = 1.0 - smoothstep(1.0 - softness, 1.0, dist);
		mask = pow(mask, 1.35);
	}
	ALBEDO = shadow_color.rgb;
	ALPHA = shadow_color.a * mask;
}
