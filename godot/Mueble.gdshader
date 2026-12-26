shader_type spatial;
// Los cubos de los muebles que aún no tienen pieza. El color por instancia evita un material por tapizado.
render_mode unshaded;
#include "res://Claridad.gdshaderinc"
varying vec3 mundo;
varying vec3 normal;
void vertex(){
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 normal=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
 if(estorba(-VERTEX.z,FRAGCOORD.xy)) discard;
 vec3 c=COLOR.rgb;
 vec3 n=normalize(normal);
 vec4 l=lamparas(mundo.xz);
 float cara=.80+.16*n.y+.07*n.z-.05*n.x;
 c*=(vec3(.64,.61,.64)+l.rgb*.5)*cara*mix(.7,1.,smoothstep(0.,.3,mundo.y));
 vec4 f=noche(mundo);
 ALBEDO=mix(c,f.rgb,f.a);
}
