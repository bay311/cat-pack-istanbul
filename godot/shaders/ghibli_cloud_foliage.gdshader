shader_type spatial;
render_mode diffuse_toon, specular_disabled, cull_disabled;

uniform vec4 leaf_lit : source_color = vec4(0.38, 0.64, 0.28, 1.0);
uniform vec4 leaf_shadow : source_color = vec4(0.18, 0.38, 0.30, 1.0);
uniform float wind_speed : hint_range(0.0, 5.0) = 1.5;
uniform float wind_strength : hint_range(0.0, 0.4) = 0.06;
uniform float sphere_blend : hint_range(0.0, 1.0) = 0.72;

varying vec3 v_puff_normal;
varying float v_height_t;

void vertex() {
	vec3 world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float sway = sin(TIME * wind_speed + world_pos.x * 0.8 + world_pos.z * 0.65) * wind_strength;
	float h_factor = clamp(VERTEX.y * 0.35, 0.0, 1.2);
	VERTEX.x += sway * h_factor;
	VERTEX.z += cos(TIME * wind_speed * 0.8 + world_pos.z) * wind_strength * 0.6 * h_factor;

	vec3 puff_dir = normalize(vec3(VERTEX.x, max(VERTEX.y - 1.2, 0.15), VERTEX.z) + vec3(0.0, 0.25, 0.0));
	v_puff_normal = normalize(mix(NORMAL, puff_dir, sphere_blend));
	v_height_t = clamp((VERTEX.y - 0.5) * 0.35, 0.0, 1.0);
}

void fragment() {
	ALBEDO = mix(leaf_shadow.rgb, leaf_lit.rgb, smoothstep(0.1, 0.9, v_height_t));
	NORMAL = normalize((VIEW_MATRIX * MODEL_MATRIX * vec4(v_puff_normal, 0.0)).xyz);
	ROUGHNESS = 0.95;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float lit = smoothstep(-0.12, 0.22, ndl * ATTENUATION);
	float crown_glow = smoothstep(0.35, 0.75, ndl * ATTENUATION);
	vec3 col = mix(leaf_shadow.rgb, leaf_lit.rgb, lit);
	col = mix(col, leaf_lit.rgb * vec3(1.06, 1.02, 0.82), crown_glow * 0.28);
	float back = pow(clamp(dot(-LIGHT, VIEW), 0.0, 1.0), 3.0) * 0.14;
	DIFFUSE_LIGHT += (col * LIGHT_COLOR * 0.58) + leaf_lit.rgb * vec3(0.95, 0.90, 0.68) * back;
}
