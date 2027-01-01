shader_type spatial;
render_mode cull_disabled, diffuse_toon, specular_disabled;

uniform sampler2D tex_albedo : source_color, filter_linear_mipmap, repeat_disable;
uniform vec4 tint_color : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform float sway_strength : hint_range(0.0, 0.25) = 0.0;
uniform float sway_speed : hint_range(0.1, 4.0) = 1.4;
uniform float is_emissive_vista : hint_range(0.0, 1.0) = 0.0;
uniform vec3 shadow_tint : source_color = vec3(0.84, 0.85, 0.92);
uniform vec3 highlight_tint : source_color = vec3(1.03, 1.00, 0.95);

void vertex() {
	if (sway_strength > 0.001) {
		float h = clamp(1.0 - UV.y, 0.0, 1.0);
		VERTEX.x += sin(TIME * sway_speed + NODE_POSITION_WORLD.z * 0.9) * sway_strength * h * h;
	}
}

void fragment() {
	vec4 tex = texture(tex_albedo, UV);
	if (tex.a < 0.42) {
		discard;
	}
	ALBEDO = tex.rgb * tint_color.rgb;
	ROUGHNESS = 1.0;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float band = smoothstep(-0.20, 0.12, ndl) * 0.65 + smoothstep(0.35, 0.55, ndl) * 0.35;
	band = mix(band, 0.95, is_emissive_vista);
	vec3 shaded = mix(shadow_tint, highlight_tint, band);
	DIFFUSE_LIGHT += ALBEDO * shaded * LIGHT_COLOR * (ATTENUATION * 0.55 + 0.45) * 0.65;
}
