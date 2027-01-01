shader_type canvas_item;

uniform float border_width : hint_range(0.0, 0.15) = 0.04;
uniform vec4 border_color : source_color = vec4(0.86, 0.72, 0.42, 1.0);
uniform float highlight : hint_range(0.0, 1.0) = 0.0;

void fragment() {
	vec2 d = UV - vec2(0.5);
	float r = length(d);
	if (r > 0.495) {
		discard;
	}
	vec4 tex = texture(TEXTURE, UV);
	float edge = smoothstep(0.495, 0.475, r);
	float rim = smoothstep(0.475 - border_width, 0.475, r);
	vec3 bcol = mix(border_color.rgb, vec3(1.0, 0.92, 0.48), highlight);
	vec3 col = mix(tex.rgb, bcol, rim);
	COLOR = vec4(col, tex.a * edge);
}
