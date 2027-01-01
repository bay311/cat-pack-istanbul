shader_type spatial;
render_mode diffuse_lambert, specular_disabled;
varying vec3 wp;
uniform vec4 deep : source_color = vec4(0.035,0.34,0.46,1.0);
uniform vec4 shallow : source_color = vec4(0.14,0.61,0.62,1.0);
uniform vec4 crest : source_color = vec4(0.57,0.82,0.78,1.0);
void vertex(){wp=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;}
void fragment(){
	vec2 p=wp.xz;
	float coast=1.0-smoothstep(4.0,14.0,p.y);
	float w=sin(p.y*4.8+p.x*.63+sin(p.x*.9+TIME*.19)*1.5+TIME*.55);
	float v=sin(p.y*2.6-p.x*.92+TIME*.37);
	float broad=sin(p.y*.43+p.x*.41+TIME*.16)*.06;
	ALBEDO=mix(deep.rgb,shallow.rgb,clamp(coast*.72+.08*w+.06*v+broad,0.0,1.0));
	float foam=smoothstep(.93,.995,w)*smoothstep(.30,.84,v);
	ALBEDO=mix(ALBEDO,crest.rgb,foam*(.10+.09*coast));
	ROUGHNESS=.96;
}
