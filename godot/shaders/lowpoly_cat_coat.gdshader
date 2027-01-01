shader_type spatial;
render_mode diffuse_toon, specular_disabled;

// 0=Ragdoll, 1=MaineCoon, 2=TurkishVan, 3=Calico, 4=Tuxedo
uniform int breed_id = 0;
uniform vec3 shadow_tint : source_color = vec3(0.50, 0.58, 0.78);
uniform float rim_strength : hint_range(0.0, 0.5) = 0.14;

varying vec3 v_loc;

void vertex() {
	v_loc = VERTEX;
}

void fragment() {
	// low_poly_cat.glb bounds: X[-0.46..0.46], Y[-0.94..0.94], Z[-0.91..0.92] (+Z = face/front)
	float ear_w = smoothstep(0.60, 0.76, v_loc.y) * smoothstep(0.18, 0.42, v_loc.z);
	float face_w = smoothstep(0.54, 0.74, v_loc.z) * smoothstep(0.15, 0.42, v_loc.y) * (1.0 - smoothstep(0.24, 0.42, abs(v_loc.x)));
	float paw_w = 1.0 - smoothstep(-0.88, -0.58, v_loc.y);
	float tail_w = 1.0 - smoothstep(-0.78, -0.38, v_loc.z);
	float chest_w = smoothstep(0.28, 0.56, v_loc.z) * (1.0 - smoothstep(0.08, 0.35, v_loc.y)) * (1.0 - smoothstep(0.18, 0.34, abs(v_loc.x)));
	float stripe = 0.5 + 0.5 * sin(v_loc.z * 16.0 + abs(v_loc.x) * 8.0);

	vec3 col = vec3(0.94, 0.90, 0.82);

	if (breed_id == 0) {
		// Cream Ragdoll: ivory coat + chocolate seal points on ears, face mask, paws, tail
		vec3 cream = vec3(0.95, 0.91, 0.84);
		vec3 seal = vec3(0.36, 0.27, 0.21);
		float pts = clamp(max(max(ear_w, face_w * 0.75), max(paw_w * 0.85, tail_w)), 0.0, 1.0);
		col = mix(cream, seal, pts);
	} else if (breed_id == 1) {
		// Ginger Maine Coon: warm ginger tabby + cream chest ruff & paws
		vec3 g1 = vec3(0.86, 0.46, 0.20);
		vec3 g2 = vec3(0.68, 0.30, 0.14);
		vec3 ginger = mix(g2, g1, stripe);
		vec3 ruff = vec3(0.96, 0.89, 0.76);
		col = mix(ginger, ruff, clamp(chest_w * 0.85 + paw_w * 0.45, 0.0, 1.0));
	} else if (breed_id == 2) {
		// Turkish Van: pure snow white + auburn ears, forehead flame & ringed tail
		vec3 snow = vec3(0.97, 0.96, 0.93);
		vec3 auburn = vec3(0.80, 0.39, 0.19);
		float cap = ear_w + smoothstep(0.62, 0.78, v_loc.y) * smoothstep(0.45, 0.65, v_loc.z) * 0.6;
		float van = clamp(max(cap, tail_w * (0.65 + 0.35 * sin(v_loc.z * 18.0))), 0.0, 1.0);
		col = mix(snow, auburn, van);
	} else if (breed_id == 3) {
		// Calico: snow white + ginger & espresso organic patches
		vec3 snow = vec3(0.96, 0.94, 0.90);
		vec3 ginger = vec3(0.84, 0.44, 0.20);
		vec3 dark = vec3(0.22, 0.19, 0.20);
		float p1 = smoothstep(0.15, 0.38, sin(v_loc.x * 5.2 + v_loc.z * 3.1) * cos(v_loc.y * 4.5));
		float p2 = smoothstep(0.22, 0.46, cos(v_loc.x * 4.4 - v_loc.z * 3.6) * sin(v_loc.y * 4.0 + 1.1));
		col = mix(snow, ginger, p1);
		col = mix(col, dark, max(p2, tail_w * 0.75));
	} else {
		// Tuxedo: sleek charcoal coat + crisp white bib, muzzle & paws
		vec3 ink = vec3(0.20, 0.21, 0.26);
		vec3 white = vec3(0.96, 0.95, 0.92);
		float bib = clamp(max(chest_w, paw_w * 0.90), 0.0, 1.0);
		col = mix(ink, white, bib);
	}

	// Crisp geometric eyes + cute pink nose on front face (+Z)
	if (v_loc.z > 0.62) {
		vec2 p_eye_l = vec2(v_loc.x - 0.135, v_loc.y - 0.44);
		vec2 p_eye_r = vec2(v_loc.x + 0.135, v_loc.y - 0.44);
		float eye_d = min(length(p_eye_l), length(p_eye_r));
		if (eye_d < 0.068) {
			vec3 eye_col = (breed_id == 0 || breed_id == 2) ? vec3(0.24, 0.58, 0.92) : vec3(0.38, 0.78, 0.34);
			col = (eye_d < 0.036) ? vec3(0.10, 0.10, 0.14) : eye_col;
		}
		vec2 p_nose = vec2(v_loc.x, v_loc.y - 0.33);
		if (length(p_nose) < 0.045) {
			col = vec3(0.88, 0.54, 0.56);
		}
	}

	ALBEDO = col;
	ROUGHNESS = 0.88;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float lit = smoothstep(-0.08, 0.16, ndl * ATTENUATION);
	float hi = smoothstep(0.38, 0.68, ndl * ATTENUATION);
	vec3 shaded = mix(shadow_tint, vec3(0.84, 0.82, 0.78), lit);
	shaded = mix(shaded, vec3(0.96, 0.93, 0.88), hi * 0.32);
	float fresnel = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.4);
	vec3 rim = vec3(1.0, 0.96, 0.86) * fresnel * rim_strength * max(0.2, ATTENUATION);
	DIFFUSE_LIGHT += ALBEDO * shaded * LIGHT_COLOR * 0.64 + rim;
}
