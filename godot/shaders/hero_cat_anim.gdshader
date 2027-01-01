shader_type canvas_item;

uniform float sway_strength : hint_range(0.0, 0.04) = 0.014;
uniform float breath_strength : hint_range(0.0, 0.03) = 0.012;
uniform float warm_tint : hint_range(0.0, 0.3) = 0.0;

void fragment() {
	vec2 uv = UV;
	// Gentle raised-tail sway in the upper-right quadrant (u > 0.60, v < 0.65)
	float tail_mask = smoothstep(0.56, 0.78, uv.x) * (1.0 - smoothstep(0.45, 0.72, uv.y));
	uv.x += sin(TIME * 2.2) * sway_strength * tail_mask;
	uv.y += cos(TIME * 2.2) * (sway_strength * 0.35) * tail_mask;

	// Subtle chest breathing swell in middle-upper torso (v < 0.75, paws stay planted!)
	float chest_mask = smoothstep(0.78, 0.38, uv.y) * (1.0 - tail_mask);
	float breath = sin(TIME * 2.5) * breath_strength * chest_mask;
	uv.y += breath;
	uv.x += (uv.x - 0.35) * (breath * 0.45);

	vec4 col = texture(TEXTURE, clamp(uv, vec2(0.0), vec2(1.0)));
	// Optional subtle warm afternoon Ghibli sunlight harmony
	col.rgb = mix(col.rgb, col.rgb * vec3(1.04, 0.99, 0.92), warm_tint);
	COLOR = col * COLOR;
}
