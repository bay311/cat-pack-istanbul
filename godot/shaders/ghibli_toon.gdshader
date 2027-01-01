shader_type spatial;
render_mode diffuse_toon, specular_disabled;

uniform vec4 albedo_color : source_color = vec4(0.95, 0.90, 0.80, 1.0);
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform bool use_texture = false;
uniform vec2 uv_scale = vec2(1.0, 1.0);
uniform vec2 uv_offset = vec2(0.0, 0.0);
uniform vec3 shadow_tint : source_color = vec3(0.64, 0.68, 0.82);
uniform vec3 highlight_tint : source_color = vec3(0.96, 0.93, 0.88);
uniform float rim_strength : hint_range(0.0, 0.5) = 0.04;

void fragment() {
	vec3 col = albedo_color.rgb;
	if (use_texture) {
		col *= texture(albedo_tex, UV * uv_scale + uv_offset).rgb;
	}
	ALBEDO = col;
	ROUGHNESS = 0.96;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float atten = ATTENUATION;
	float lit = ndl * atten;

	float shadow_mask = smoothstep(-0.06, 0.08, lit);
	float hi_mask = smoothstep(0.36, 0.54, lit);
	vec3 shaded = mix(shadow_tint, vec3(0.88, 0.87, 0.85), shadow_mask);
	shaded = mix(shaded, highlight_tint, hi_mask * 0.55);

	float fresnel = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.6);
	vec3 rim = vec3(1.0, 0.96, 0.86) * fresnel * rim_strength * max(0.0, atten);

	DIFFUSE_LIGHT += ALBEDO * shaded * LIGHT_COLOR * 0.48 + rim;
}
