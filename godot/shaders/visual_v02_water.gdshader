shader_type spatial;
render_mode diffuse_lambert, specular_disabled;
varying vec3 wp;
uniform vec4 deep : source_color = vec4(0.035,0.39,0.48,1.0);
uniform vec4 shallow : source_color = vec4(0.19,0.66,0.67,1.0);
void vertex(){wp=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;}
void fragment(){
    float w=sin(wp.x*1.13+wp.z*2.2+TIME*0.65);
    float v=sin(wp.x*2.3-wp.z*3.4-TIME*0.48);
    float shore=1.0-smoothstep(4.0,13.0,wp.z);
    ALBEDO=mix(deep.rgb,shallow.rgb,clamp(shore*.62+.13*w+.08*v,0.0,1.0));
    ALBEDO=mix(ALBEDO,shallow.rgb,smoothstep(.92,.99,w)*smoothstep(.2,.85,v)*.12);
    ROUGHNESS=1.0;
}
