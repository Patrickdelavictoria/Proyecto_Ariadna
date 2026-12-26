shader_type spatial;
// El glb ya trae el color de cada cara. Las normales suaves quedan para la tinta.
render_mode unshaded, cull_disabled;
#include "res://Claridad.gdshaderinc"
varying flat vec3 origen;
void vertex(){ origen=MODEL_MATRIX[3].xyz; }
void fragment(){
 bool ficha=origen.y < -100.;
 if(!ficha && estorba(-VERTEX.z,FRAGCOORD.xy)) discard;
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 if(dot(n,VIEW)<0.) n=-n;
 vec3 sol=ficha ? vec3(-.44,.56,.70) : luz_gente.xyz;
 float l=dot(mat3(INV_VIEW_MATRIX)*n,sol);
 float paso=floor(clamp(l*.5+.5,0.,1.)*6.)/6.;
 vec3 c=COLOR.rgb*(.34+.79*paso);
 if(OUTPUT_IS_SRGB) c=a_pantalla(c);
 vec4 tapa=noche(origen);
 ALBEDO=mix(c,tapa.rgb,tapa.a);
}
