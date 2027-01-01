shader_type spatial;
render_mode diffuse_toon, specular_disabled;

uniform sampler2D stone_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform float tile_scale : hint_range(0.05, 1.0) = 0.22;
uniform vec3 stone_tint : source_color = vec3(0.94, 0.92, 0.89);
uniform vec3 shadow_tint : source_color = vec3(0.50, 0.56, 0.70);
uniform vec3 highlight_tint : source_color = vec3(0.86, 0.83, 0.78);
uniform float quay_z = 7.4;
uniform int shadow_pattern_mode = 0; // 0 = off, 1 = soft moving clouds, 2 = dappled tree sunlight

varying vec3 w_pos;

float hash21(vec2 p) {
	p = fract(p * vec2(127.1, 311.7));
	p += dot(p, p + 34.12);
	return fract(p.x * p.y);
}

float vnoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash21(i);
	float b = hash21(i + vec2(1.0, 0.0));
	float c = hash21(i + vec2(0.0, 1.0));
	float d = hash21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void vertex() {
	w_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 uv = w_pos.xz * tile_scale;
	vec3 tex = texture(stone_tex, uv).rgb;
	vec3 col = tex * stone_tint;

	float n_broad = vnoise(w_pos.xz * 0.20);
	col *= mix(0.95, 1.03, n_broad);

	float path_mask = exp(-pow((w_pos.z - 0.2) / 3.4, 2.0));
	col = mix(col, col * 1.04, path_mask * 0.45);

	float n_detail = vnoise(w_pos.xz * 1.1);
	float moss_zone = smoothstep(-3.6, -6.5, w_pos.z) * smoothstep(0.60, 0.80, n_detail);
	col = mix(col, vec3(0.50, 0.54, 0.44), moss_zone * 0.24);

	float seam_line = exp(-pow((w_pos.z - 4.8) / 0.14, 2.0));
	col = mix(col, col * 0.88, seam_line * 0.55);

	float wet = smoothstep(quay_z - 1.2, quay_z + 0.6, w_pos.z);
	col = mix(col, col * vec3(0.82, 0.84, 0.86), wet * 0.65);

	ALBEDO = clamp(col, vec3(0.0), vec3(0.84));
	ROUGHNESS = mix(0.96, 0.72, wet);
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float atten = ATTENUATION;
	if (shadow_pattern_mode == 1) {
		float cloud = vnoise(w_pos.xz * 0.085 + vec2(TIME * 0.04, TIME * 0.02));
		atten *= mix(0.64, 1.06, smoothstep(0.30, 0.72, cloud));
	} else if (shadow_pattern_mode == 2) {
		float dap1 = vnoise(w_pos.xz * 0.42 + vec2(TIME * 0.05, -TIME * 0.03));
		float dap2 = vnoise(w_pos.xz * 0.95 - vec2(TIME * 0.03, TIME * 0.04));
		float sun_spot = smoothstep(0.34, 0.68, dap1 * 0.7 + dap2 * 0.3);
		atten *= mix(0.72, 1.14, sun_spot);
	}
	float lit = ndl * atten;

	float shadow_mask = smoothstep(-0.04, 0.14, lit);
	float hi_mask = smoothstep(0.35, 0.72, lit);

	vec3 shaded = mix(vec3(0.36, 0.43, 0.58), vec3(0.92, 0.89, 0.84), shadow_mask);
	shaded = mix(shaded, highlight_tint, hi_mask * 0.16);

	DIFFUSE_LIGHT += ALBEDO * shaded * LIGHT_COLOR * 0.62;
}
