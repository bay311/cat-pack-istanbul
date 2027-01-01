shader_type spatial;
render_mode diffuse_toon, specular_disabled;

uniform vec4 albedo_color : source_color = vec4(0.85, 0.78, 0.68, 1.0);
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform bool use_texture = false;
uniform vec2 uv_scale = vec2(1.0, 1.0);
uniform float gradient_strength : hint_range(0.0, 0.6) = 0.20;
uniform float gradient_height : hint_range(0.5, 16.0) = 5.0;
uniform vec3 shadow_tint : source_color = vec3(0.46, 0.54, 0.76);
uniform vec3 highlight_tint : source_color = vec3(0.92, 0.88, 0.80);
uniform float rim_strength : hint_range(0.0, 0.6) = 0.08;
uniform float emission_boost : hint_range(0.0, 2.0) = 0.0;

varying vec3 local_pos;

void vertex() {
	local_pos = VERTEX;
}

void fragment() {
	vec3 col = albedo_color.rgb;
	if (use_texture) {
		col *= texture(albedo_tex, UV * uv_scale).rgb;
	}
	// Painterly vertical gradient (sun-warmed upper surfaces, grounded shaded bases)
	float h_t = clamp(local_pos.y / max(gradient_height, 0.2), 0.0, 1.0);
	col *= mix(1.0 - gradient_strength * 0.65, 1.0 + gradient_strength * 0.16, h_t);
	ALBEDO = clamp(col, vec3(0.0), vec3(0.95));
	ROUGHNESS = 0.94;
	if (emission_boost > 0.001) {
		EMISSION = col * emission_boost;
	}
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float atten = ATTENUATION;
	float lit = ndl * atten;

	float shadow_mask = smoothstep(-0.08, 0.14, lit);
	float hi_mask = smoothstep(0.36, 0.64, lit);
	vec3 shaded = mix(shadow_tint, vec3(0.76, 0.74, 0.70), shadow_mask);
	shaded = mix(shaded, highlight_tint, hi_mask * 0.35);

	float fresnel = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.6);
	vec3 rim = vec3(0.98, 0.92, 0.78) * fresnel * rim_strength * max(0.2, atten);

	DIFFUSE_LIGHT += ALBEDO * shaded * LIGHT_COLOR * 0.56 + rim;
}
