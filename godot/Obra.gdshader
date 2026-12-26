shader_type spatial;
// Suelos de un trozo de nivel, en una sola malla. Cada pieza es una capa de la misma textura y su número va en el rojo del vértice.
// Aquí sí llega la luz de arriba (sol): es donde se ven las sombras de personajes y muebles.
render_mode ambient_light_disabled, specular_disabled;
#include "res://Claridad.gdshaderinc"
uniform sampler2DArray capas : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float encharcado=-1.;      // la capa que tiene charcos: el concreto del estacionamiento
uniform sampler2D manchas : filter_linear_mipmap, repeat_enable;      // desgaste (rojo) y humedad (verde), a 12 metros por imagen
varying vec3 mundo;
varying flat float capa;
varying vec3 al_sol;
void vertex(){
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 capa=floor(COLOR.r*255.+.5);
}
void fragment(){
 vec4 l=lamparas(mundo.xz);
 vec3 m=texture(manchas,mundo.xz/12.).rgb;
 vec3 c=texture(capas,vec3(UV,capa)).rgb*(1.-.5*smoothstep(.03,.6,l.a));
 // Las imágenes cubren dos metros: el desgaste, mucho más ancho, disimula que se repiten.
 c*=.80+.34*m.r-.16*smoothstep(.55,.85,m.g);
 if(capa==encharcado){
  float agua=smoothstep(.555,.60,texture(manchas,mundo.zx/9.3+.37).g);
  // De lado un charco refleja; desde arriba solo oscurece.
  c=mix(c,mix(c*.52,vec3(.44,.49,.54),.06+.60*pow(1.-clamp(dot(NORMAL,VIEW),0.,1.),3.)),agua);
 }
 // La humedad de la alfombra: manchas de borde irregular, no casillas.
 float moja=texture(mapa_visto,(mundo.xz+.5)/ojo.zw).b;
 if(moja>.02){
  float r=ruido(mundo.xz*2.3)*.62+ruido(mundo.xz*6.1)*.38;
  moja=smoothstep(.36,.50,moja+(r-.5)*.62);
  c*=mix(vec3(1.),vec3(.62,.57,.50),moja);
  c+=vec3(.10,.10,.08)*moja*smoothstep(.62,.80,r);
 }
 vec4 n=noche(mundo);
 ALBEDO=vec3(1.);
 EMISSION=mix(c*(vec3(.47,.44,.47)+l.rgb*.42),n.rgb,n.a);
 al_sol=a_lineal(c*.2*(1.-n.a));
}
void light(){ if(LIGHT_IS_DIRECTIONAL) DIFFUSE_LIGHT+=al_sol*ATTENUATION; }
