shader_type spatial;
// Suelos de un trozo de nivel, en una sola malla. Cada pieza es una capa de la misma textura y su número va en el rojo del vértice.
// Aquí sí llega la luz de arriba (sol): es donde se ven las sombras de personajes y muebles.
render_mode ambient_light_disabled, specular_disabled;
#include "res://Claridad.gdshaderinc"
uniform sampler2DArray capas : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
varying vec3 mundo;
varying flat float capa;
varying vec3 al_sol;
void vertex(){
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 capa=floor(COLOR.r*255.+.5);
}
void fragment(){
 vec4 l=lamparas(mundo.xz);
 vec3 c=texture(capas,vec3(UV,capa)).rgb*(1.-.5*smoothstep(.03,.6,l.a));
 vec4 n=noche(mundo);
 ALBEDO=vec3(1.);
 EMISSION=mix(c*(vec3(.47,.44,.47)+l.rgb*.42),n.rgb,n.a);
 al_sol=a_lineal(c*.2*(1.-n.a));
}
void light(){ if(LIGHT_IS_DIRECTIONAL) DIFFUSE_LIGHT+=al_sol*ATTENUATION; }
