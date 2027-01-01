shader_type spatial;
render_mode diffuse_toon, specular_disabled;

uniform vec4 albedo_color : source_color = vec4(0.72, 0.66, 0.58, 1.0);
uniform int surface_kind = 0; // 0 = plaster/wood/stone wall, 1 = roof tiles
uniform sampler2D roof_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform float roof_tile_scale : hint_range(0.05, 2.0) = 0.44;
uniform vec3 shadow_tint : source_color = vec3(0.50, 0.56, 0.70);
uniform vec3 highlight_tint : source_color = vec3(0.86, 0.83, 0.78);
uniform float ao_strength : hint_range(0.0, 0.6) = 0.22;
uniform int shadow_pattern_mode = 0; // 0 = off, 1 = soft moving clouds, 2 = dappled tree sunlight

varying vec3 w_pos;
varying vec3 w_nrm;

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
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
	w_nrm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
	vec3 col = albedo_color.rgb;
	vec3 n = normalize(w_nrm);

	if (surface_kind == 1) {
		vec2 horiz = vec2(n.x, n.z);
		float hlen = length(horiz);
		vec2 roof_uv;
		if (hlen > 0.08) {
			vec3 ridge_dir = normalize(vec3(-n.z, 0.0, n.x));
			vec3 slope_dir = normalize(cross(n, ridge_dir));
			roof_uv = vec2(dot(w_pos, ridge_dir), -dot(w_pos, slope_dir)) * roof_tile_scale;
		} else {
			roof_uv = w_pos.xz * roof_tile_scale;
		}

		vec3 tile_tex = texture(roof_tex, roof_uv).rgb;
		col = mix(tile_tex, tile_tex * (col * 1.12), 0.35);

		float wash = vnoise(w_pos.xz * 0.45);
		col *= mix(0.93, 1.05, wash);

		float height_fade = clamp(w_pos.y * 0.16, 0.0, 1.0);
		col *= mix(0.90, 1.01, height_fade);
	} else {
		float p1 = vnoise(w_pos.xz * 1.2 + w_pos.y * 0.8);
		float p2 = vnoise(w_pos.xy * 2.6 + w_pos.z * 2.0);
		col *= mix(0.94, 1.03, p1 * 0.65 + p2 * 0.35);

		float ground_ao = smoothstep(0.0, 1.3, max(w_pos.y, 0.0));
		col *= mix(1.0 - ao_strength, 1.0, ground_ao);
	}

	ALBEDO = clamp(col, vec3(0.0), vec3(0.86));
	ROUGHNESS = 0.96;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float atten = ATTENUATION;
	if (shadow_pattern_mode == 1) {
		float cloud = vnoise(w_pos.xz * 0.085 + vec2(TIME * 0.04, TIME * 0.02));
		atten *= mix(0.68, 1.06, smoothstep(0.30, 0.72, cloud));
	} else if (shadow_pattern_mode == 2) {
		float dap1 = vnoise(w_pos.xz * 0.42 + vec2(TIME * 0.05, -TIME * 0.03));
		float dap2 = vnoise(w_pos.xz * 0.95 - vec2(TIME * 0.03, TIME * 0.04));
		float sun_spot = smoothstep(0.35, 0.68, dap1 * 0.7 + dap2 * 0.3);
		atten *= mix(0.76, 1.12, sun_spot);
	}
	float lit = ndl * atten;

	float shadow_mask = smoothstep(-0.04, 0.14, lit);
	float hi_mask = smoothstep(0.35, 0.72, lit);

	vec3 shaded = mix(vec3(0.36, 0.43, 0.58), vec3(0.92, 0.89, 0.84), shadow_mask);
	shaded = mix(shaded, highlight_tint, hi_mask * 0.20);

	DIFFUSE_LIGHT += ALBEDO * shaded * LIGHT_COLOR * 0.62;
}
