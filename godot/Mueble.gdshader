shader_type spatial;
// Muebles, hojas de puerta y piezas de media/3d/piezas. El color por instancia evita un material por tapizado; con alfa .5 es un marco de
// puerta y desde arriba se corta igual que las paredes.
render_mode unshaded;
#include "res://Claridad.gdshaderinc"
uniform sampler2D textura : source_color, filter_linear_mipmap_anisotropic, hint_default_white;
uniform vec3 tinte : source_color = vec3(1.);
uniform float brilla = 0.;      // 1: tiene luz propia
varying vec3 mundo;
varying vec3 normal;
void vertex(){
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 normal=normalize(MODEL_NORMAL_MATRIX*NORMAL);
 if(COLOR.a<.75) mundo.y=min(mundo.y,ojo.y);
 // Siempre: si se escribe solo a veces, el resto de los vértices se queda sin sitio.
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(mundo,1.);
}
void fragment(){
 if(estorba(-VERTEX.z,FRAGCOORD.xy)) discard;
 vec3 c=texture(textura,UV).rgb*tinte*COLOR.rgb;
 vec3 n=normalize(normal);
 vec4 l=lamparas(mundo.xz);
 float cara=.80+.16*n.y+.07*n.z-.05*n.x;
 c*=mix((vec3(.64,.61,.64)+l.rgb*.5)*cara*mix(.7,1.,smoothstep(0.,.3,mundo.y)),vec3(1.),brilla);
 vec4 f=noche(mundo);
 ALBEDO=mix(c,f.rgb,f.a);
}
