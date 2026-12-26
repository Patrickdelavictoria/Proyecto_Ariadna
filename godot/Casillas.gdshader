shader_type spatial;
render_mode unshaded, shadows_disabled, depth_draw_never;
void fragment(){
 float borde=max(abs(UV.x-.5),abs(UV.y-.5));
 float linea=smoothstep(.436,.448,borde);
 // El relleno deja ver el suelo y se carga hacia la orilla.
 ALBEDO=mix(vec3(.07,.36,1.),vec3(.42,.93,1.),linea);
 ALPHA=mix(.17+.20*smoothstep(.05,.45,borde),.84,linea)*(1.-smoothstep(.474,.484,borde));
}
