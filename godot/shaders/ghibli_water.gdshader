shader_type spatial;
render_mode diffuse_toon, specular_disabled;

uniform vec3 water_deep : source_color = vec3(0.08, 0.28, 0.48);
uniform vec3 water_shallow : source_color = vec3(0.16, 0.48, 0.64);
uniform vec3 foam_color : source_color = vec3(0.86, 0.92, 0.96);

void vertex() {
	float w = sin(VERTEX.x * 0.45 + TIME * 1.4) * 0.05 + cos(VERTEX.z * 0.55 - TIME * 1.1) * 0.04;
	VERTEX.y += w;
}

void fragment() {
	vec2 uv1 = UV * vec2(22.0, 14.0) + vec2(TIME * 0.03, TIME * 0.02);
	vec2 uv2 = UV * vec2(32.0, 22.0) - vec2(TIME * 0.025, -TIME * 0.03);
	float r1 = sin(uv1.x * 6.28) * cos(uv1.y * 6.28);
	float r2 = sin(uv2.x * 6.28 + 1.4) * sin(uv2.y * 6.28);
	float ripple = (r1 + r2) * 0.5;
	float sparkle = smoothstep(0.72, 0.88, ripple);
	vec3 col = mix(water_deep, water_shallow, smoothstep(-0.35, 0.55, ripple));
	col = mix(col, foam_color, sparkle * 0.48);
	ALBEDO = col;
	ROUGHNESS = 0.35;
}
