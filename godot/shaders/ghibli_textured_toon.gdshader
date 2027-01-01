shader_type spatial;
render_mode diffuse_toon, specular_disabled;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform bool use_tex = true;
uniform vec4 albedo_color : source_color = vec4(1.0);
uniform vec3 shadow_tint : source_color = vec3(0.46, 0.54, 0.72);
uniform vec3 highlight_tint : source_color = vec3(0.98, 0.93, 0.82);
uniform float rim_strength : hint_range(0.0, 0.4) = 0.08;

void fragment() {
	vec3 col = albedo_color.rgb;
	if (use_tex) {
		col *= texture(albedo_tex, UV).rgb;
	}
	ALBEDO = clamp(col, vec3(0.0), vec3(0.92));
	ROUGHNESS = 0.92;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float lit = smoothstep(-0.06, 0.16, ndl * ATTENUATION);
	float hi = smoothstep(0.38, 0.72, ndl * ATTENUATION);
	vec3 shaded = mix(shadow_tint, vec3(0.90, 0.87, 0.82), lit);
	shaded = mix(shaded, highlight_tint, hi * 0.22);
	float fresnel = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.6);
	vec3 rim = highlight_tint * fresnel * rim_strength * max(0.15, ATTENUATION);
	DIFFUSE_LIGHT += ALBEDO * shaded * LIGHT_COLOR * 0.60 + rim;
}
