shader_type spatial;
render_mode cull_disabled, diffuse_toon, specular_disabled;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap;
uniform vec4 tint_color : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform vec3 shadow_tint : source_color = vec3(0.72, 0.78, 0.86);
uniform vec3 highlight_tint : source_color = vec3(1.04, 1.00, 0.92);

void fragment() {
	vec4 tex = texture(albedo_tex, UV);
	if (tex.a < 0.42) {
		discard;
	}
	ALBEDO = tex.rgb * tint_color.rgb;
	ROUGHNESS = 0.95;
}

void light() {
	float ndl = abs(dot(NORMAL, LIGHT));
	float lit = ndl * ATTENUATION;
	float band = smoothstep(0.15, 0.45, lit);
	vec3 shaded = mix(shadow_tint, highlight_tint, band);
	DIFFUSE_LIGHT += ALBEDO * shaded * LIGHT_COLOR * 0.46;
}
