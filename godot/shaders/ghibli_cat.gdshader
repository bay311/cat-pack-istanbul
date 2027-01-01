shader_type spatial;
render_mode diffuse_toon, specular_disabled;

uniform int breed_id = 0; // 0: Ragdoll, 1: Maine Coon, 2: Turkish Van
uniform float anim_time = 0.0;
uniform vec3 shadow_tint : source_color = vec3(0.84, 0.82, 0.87);
uniform vec3 highlight_tint : source_color = vec3(1.02, 1.00, 0.96);

varying vec3 v_local;
varying vec3 v_vcol;

void vertex() {
	v_local = VERTEX;
	v_vcol = COLOR.rgb;

	// Gentle living idle animation: soft tail sway + chest breathing
	float tail_w = smoothstep(-0.14, -0.34, VERTEX.x);
	float breath = sin(anim_time * 2.4) * 0.004 * smoothstep(-0.12, 0.08, VERTEX.x) * smoothstep(-0.10, 0.04, VERTEX.y);
	VERTEX.z += sin(anim_time * 2.1 + VERTEX.x * 4.5) * 0.028 * tail_w;
	VERTEX.y += cos(anim_time * 2.1) * 0.008 * tail_w + breath;
}

void fragment() {
	float x = v_local.x;
	float y = v_local.y;
	float z = v_local.z;
	vec3 c = v_vcol;
	float luma = dot(c, vec3(0.299, 0.587, 0.114));
	float ao = 0.89 + 0.11 * clamp((y + 0.14) / 0.22, 0.0, 1.0);

	// Clean per-breed eye socket bounds & smooth whisker roots
	float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
	float whisker_clean = smoothstep(0.125, 0.155, x) * (1.0 - smoothstep(0.012, 0.032, y)) * smoothstep(0.020, 0.040, abs(z));
	float clean_luma = mix(luma, max(luma, 0.82), whisker_clean);

	vec3 col = c;

	if (breed_id == 0) {
		// Fluffy Cream Ragdoll: warm ivory body, soft seal-taupe ears & bridge mask, cream cheeks, sapphire eyes
		bool rag_eye = (x > 0.188 && x < 0.214 && y > 0.021 && y < 0.044 && abs(z) > 0.012 && abs(z) < 0.028);
		if (rag_eye && (sat > 0.14 || luma < 0.04)) {
			col = (luma > 0.04) ? vec3(0.24, 0.60, 0.96) : vec3(0.08, 0.08, 0.11);
		} else {
			float bridge_f = smoothstep(0.145, 0.205, x) * smoothstep(0.008, 0.042, y) * (1.0 - smoothstep(0.016, 0.038, abs(z)));
			float ear_f = smoothstep(0.06, 0.12, x) * smoothstep(0.042, 0.078, y);
			float tail_f = smoothstep(-0.17, -0.29, x);
			float paw_f = smoothstep(-0.10, -0.155, y);
			float pt = max(max(bridge_f * 0.50, ear_f * 0.86), max(tail_f * 0.72, paw_f * 0.38));
			vec3 cream = vec3(0.98, 0.94, 0.87);
			vec3 point = vec3(0.76, 0.65, 0.55);
			float fur_tex = 0.94 + 0.08 * clamp(clean_luma * 1.4, 0.0, 1.0);
			col = mix(cream, point, pt) * fur_tex * ao;
		}
	} else if (breed_id == 1) {
		// Ginger Maine Coon: rich orange tabby with cream ruff/belly/paws & golden eyes
		bool mc_eye = (x > 0.256 && x < 0.280 && y > 0.050 && y < 0.072 && abs(z) > 0.016 && abs(z) < 0.032);
		if (mc_eye && (sat > 0.10 || luma < 0.05)) {
			col = (luma > 0.05) ? vec3(0.96, 0.72, 0.16) : vec3(0.08, 0.08, 0.10);
		} else {
			if (clean_luma > 0.52) {
				col = vec3(min(1.0, clean_luma * 1.16 + 0.08), min(1.0, clean_luma * 1.02 + 0.04), min(1.0, clean_luma * 0.82)) * ao;
			} else {
				float t = clamp(clean_luma / 0.52, 0.0, 1.0);
				col = vec3(0.46 + t * 0.50, 0.18 + t * 0.36, 0.05 + t * 0.12) * ao;
			}
		}
	} else {
		// Turkish Van: clean snow-white coat, auburn head cap/ears & tail, crisp heterochromia eyes
		bool van_eye = (x > 0.194 && x < 0.216 && y > 0.025 && y < 0.048 && abs(z) > 0.015 && abs(z) < 0.028);
		bool van_colored = (abs(c.r - c.b) > 0.10 || abs(c.g - c.b) > 0.10);
		if (van_eye && van_colored) {
			col = (z > 0.0) ? vec3(0.20, 0.64, 0.96) : vec3(0.94, 0.66, 0.14);
		} else if (van_eye && luma < 0.04) {
			col = vec3(0.09, 0.09, 0.11);
		} else {
			float head_p = smoothstep(0.09, 0.15, x) * smoothstep(0.036, 0.072, y) * smoothstep(0.006, 0.024, abs(z));
			float tail_p = smoothstep(-0.15, -0.24, x);
			float auburn = max(head_p, tail_p);
			col = mix(vec3(0.97, 0.95, 0.92), vec3(0.82, 0.33, 0.13), auburn) * ao;
		}
	}

	ALBEDO = col;
	ROUGHNESS = 0.92;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float band = smoothstep(-0.12, 0.06, ndl) * 0.55 + smoothstep(0.32, 0.48, ndl) * 0.45;
	vec3 shaded = mix(shadow_tint, highlight_tint, band);
	float fresnel = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	vec3 rim = vec3(1.0, 0.96, 0.88) * fresnel * 0.14;
	DIFFUSE_LIGHT += ALBEDO * shaded * LIGHT_COLOR * 0.52 + rim;
}
