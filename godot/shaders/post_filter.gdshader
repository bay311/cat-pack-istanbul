shader_type canvas_item;

uniform sampler2D screen_tex : hint_screen_texture, filter_linear;
// 0 = Clean AgX + SSAO only, 1 = Warm Ghibli Paper & Vignette, 2 = Sunny Tilt-Shift Diorama
uniform int preset_mode = 1;

float hash21(vec2 p) {
	p = fract(p * vec2(127.1, 311.7));
	p += dot(p, p + 41.3);
	return fract(p.x * p.y);
}

float luma(vec3 c) {
	return dot(c, vec3(0.299, 0.587, 0.114));
}

void fragment() {
	vec2 uv = SCREEN_UV;
	vec2 px = SCREEN_PIXEL_SIZE;
	vec3 col = texture(screen_tex, uv).rgb;

	if (preset_mode == 1) {
		// Clean Ghibli Watercolor: ultra-subtle warm paper texture, cool shadows / warm sunny highlights, gentle vignette
		float grain = (hash21(floor(uv / (px * 1.6))) - 0.5) * 0.020;
		float lum = luma(col);
		vec3 cool_sh = col * vec3(0.96, 0.98, 1.04);
		vec3 warm_hi = col * vec3(1.03, 1.01, 0.96);
		col = mix(cool_sh, warm_hi, smoothstep(0.25, 0.78, lum)) + vec3(grain);

		vec2 d = (uv - 0.5) * vec2(1.0, 0.88);
		float vig = smoothstep(0.36, 0.88, dot(d, d));
		col = mix(col, col * vec3(0.86, 0.84, 0.82), vig * 0.28);
	} else if (preset_mode == 2) {
		// Sunny Tilt-Shift Diorama: crisp middle focus band + gentle optical miniature blur at top/bottom edges
		float dist_y = abs(uv.y - 0.52);
		float blur_band = smoothstep(0.22, 0.50, dist_y);

		vec2 bo = px * (1.5 + blur_band * 4.0);
		vec3 bcol = (
			col * 0.36 +
			texture(screen_tex, uv + vec2( bo.x,  bo.y)).rgb * 0.16 +
			texture(screen_tex, uv + vec2(-bo.x,  bo.y)).rgb * 0.16 +
			texture(screen_tex, uv + vec2( bo.x, -bo.y)).rgb * 0.16 +
			texture(screen_tex, uv + vec2(-bo.x, -bo.y)).rgb * 0.16
		);
		col = mix(col, bcol, blur_band * 0.76);

		vec2 d = (uv - 0.5) * vec2(1.0, 0.90);
		float vig = smoothstep(0.38, 0.88, dot(d, d));
		col = mix(col, col * vec3(0.89, 0.88, 0.90), vig * 0.20);
	}

	COLOR = vec4(clamp(col, vec3(0.0), vec3(1.0)), 1.0);
}
