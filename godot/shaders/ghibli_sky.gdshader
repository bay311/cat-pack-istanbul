shader_type sky;

uniform vec3 sky_top : source_color = vec3(0.20, 0.54, 0.86);
uniform vec3 sky_mid : source_color = vec3(0.45, 0.78, 0.95);
uniform vec3 sky_horizon : source_color = vec3(0.84, 0.92, 0.96);
uniform vec3 cloud_lit : source_color = vec3(1.0, 0.99, 0.96);
uniform vec3 cloud_shade : source_color = vec3(0.76, 0.85, 0.94);
uniform float sunset_mix : hint_range(0.0, 1.0) = 0.0;
uniform float night_mix : hint_range(0.0, 1.0) = 0.0;

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash21(i);
	float b = hash21(i + vec2(1.0, 0.0));
	float c = hash21(i + vec2(0.0, 1.0));
	float d = hash21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < 4; i++) {
		v += a * noise(p);
		p *= 2.05;
		a *= 0.5;
	}
	return v;
}

void sky() {
	vec3 dir = normalize(EYEDIR);
	float h = clamp(dir.y, 0.0, 1.0);

	vec3 s_top = mix(sky_top, vec3(0.28, 0.30, 0.56), sunset_mix);
	vec3 s_mid = mix(sky_mid, vec3(0.86, 0.54, 0.48), sunset_mix);
	vec3 s_hor = mix(sky_horizon, vec3(0.99, 0.78, 0.50), sunset_mix);

	s_top = mix(s_top, vec3(0.05, 0.08, 0.19), night_mix);
	s_mid = mix(s_mid, vec3(0.10, 0.15, 0.30), night_mix);
	s_hor = mix(s_hor, vec3(0.16, 0.22, 0.38), night_mix);

	vec3 col = mix(s_hor, s_mid, smoothstep(0.0, 0.15, h));
	col = mix(col, s_top, smoothstep(0.15, 0.52, h));

	// Painterly flat-bottomed Studio Ghibli cumulus clouds above the horizon
	if (dir.y > 0.02) {
		float az = atan(dir.x, -dir.z);
		vec2 cuv = vec2(az * 2.6 + TIME * 0.004, dir.y * 5.0);
		float n = fbm(cuv);
		float base_cut = smoothstep(0.05, 0.12, dir.y);
		float top_fade = 1.0 - smoothstep(0.28, 0.48, dir.y);
		float density = (n + 0.18 * top_fade - 0.52) * base_cut;
		float cloud_mask = smoothstep(0.02, 0.08, density);
		float shade_band = smoothstep(0.09, 0.23, dir.y + (n - 0.5) * 0.16);

		vec3 c_lit = mix(cloud_lit, vec3(1.0, 0.80, 0.64), sunset_mix);
		vec3 c_shd = mix(cloud_shade, vec3(0.62, 0.46, 0.58), sunset_mix);
		c_lit = mix(c_lit, vec3(0.24, 0.30, 0.46), night_mix);
		c_shd = mix(c_shd, vec3(0.12, 0.16, 0.28), night_mix);

		vec3 ccol = mix(c_shd, c_lit, shade_band);
		col = mix(col, ccol, cloud_mask * (0.95 - night_mix * 0.35));

		if (night_mix > 0.15) {
			float st = hash21(floor(vec2(az * 60.0, dir.y * 90.0)));
			float star = step(0.992, st) * smoothstep(0.12, 0.4, dir.y) * (1.0 - cloud_mask);
			col += vec3(0.95, 0.96, 1.0) * star * night_mix * 0.9;
		}
	}

	COLOR = col;
}
