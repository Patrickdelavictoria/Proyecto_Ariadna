shader_type spatial;
// Objetos que aún no tienen pieza en 3D: su dibujo de la web, de pie y mirando a la cámara, o tendido en el suelo.
// INSTANCE_CUSTOM: qué dibujo es y 1 si va de pie.
render_mode unshaded, cull_disabled, shadows_disabled;
#include "res://Claridad.gdshaderinc"
uniform sampler2DArray capas : source_color, filter_nearest, repeat_disable;
varying flat float capa;
varying vec3 sitio;
varying float lejos;
void vertex(){
 capa=floor(INSTANCE_CUSTOM.x+.5);
 sitio=MODEL_MATRIX[3].xyz;
 vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 if(INSTANCE_CUSTOM.y>.5){
  vec3 arriba=normalize(mix(vec3(0.,1.,0.),INV_VIEW_MATRIX[1].xyz,ojo.x));
  p=sitio+(INV_VIEW_MATRIX[0].xyz*VERTEX.x-arriba*(VERTEX.z-.44))*length(MODEL_MATRIX[0].xyz);
 }
 vec4 v=VIEW_MATRIX*vec4(p,1.);
 lejos=-v.z;
 POSITION=PROJECTION_MATRIX*v;
}
void fragment(){
 vec4 c=texture(capas,vec3(UV,capa));
 if(c.a<.5 || estorba(lejos,FRAGCOORD.xy)) discard;
 vec4 n=noche(sitio);
 ALBEDO=mix(c.rgb*(vec3(.72,.69,.72)+lamparas(sitio.xz).rgb*.35),n.rgb,n.a);
}
