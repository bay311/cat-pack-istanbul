shader_type spatial;
render_mode diffuse_toon, specular_disabled;

uniform vec3 water_deep : source_color = vec3(0.24, 0.37, 0.45);
uniform vec3 water_shallow : source_color = vec3(0.35, 0.50, 0.57);
uniform vec3 foam_color : source_color = vec3(0.76, 0.82, 0.84);

varying vec3 wpos;

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 34.45);
	return fract(p.x * p.y);
}

float vnoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
		mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
		f.y
	);
}

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	VERTEX.y += sin(wpos.x * 0.35 + TIME * 1.1) * 0.025;
}

void fragment() {
	vec2 uv_a = vec2(wpos.x * 0.26 + TIME * 0.12, wpos.z * 0.68 - TIME * 0.06);
	vec2 uv_b = vec2(wpos.x * 0.48 - TIME * 0.08, wpos.z * 1.25 + TIME * 0.05);
	float n = vnoise(uv_a) * 0.65 + vnoise(uv_b) * 0.35;
	vec3 col = mix(water_deep, water_shallow, smoothstep(0.32, 0.68, n));
	float glints = smoothstep(0.78, 0.88, vnoise(uv_b * 1.5 + vec2(TIME * 0.18, 0.0)));
	col = mix(col, foam_color, glints * 0.20);
	ALBEDO = col;
	ROUGHNESS = 0.52;
}
