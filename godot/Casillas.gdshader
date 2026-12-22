shader_type spatial;
render_mode unshaded, shadows_disabled, depth_draw_never;
void fragment(){
 float borde=max(abs(UV.x-.5),abs(UV.y-.5));
 ALBEDO=mix(vec3(.025,.27,.95),vec3(.39,.92,1.),step(.446,borde));
 ALPHA=(.41+.46*step(.446,borde))*(1.-step(.48,borde));
}
