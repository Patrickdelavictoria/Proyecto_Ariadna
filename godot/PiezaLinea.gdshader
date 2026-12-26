shader_type spatial;
// La línea de tinta de los muebles, como la de los personajes (Linea3D.gdshader): el mismo cuerpo un poco más gordo y visto por dentro.
// elegido: contorno dorado de lo que se puede abrir o usar desde donde está quien juega.
render_mode unshaded, cull_front, shadows_disabled;
#include "res://Claridad.gdshaderinc"
uniform sampler2D textura : source_color, filter_linear_mipmap, repeat_disable, hint_default_white;
uniform float corta = 0.;
uniform float baja = 0.;
uniform float techo = 0.;
uniform float elegido = 0.;
varying vec3 mundo;
void vertex(){
 vec3 n=COLOR.rgb*2.-1.;
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 mundo.y-=baja*ojo.x;
 if(corta>.5) mundo.y=min(mundo.y,ojo.y);
 float cabe=2./abs(PROJECTION_MATRIX[1][1]);
 if(PROJECTION_MATRIX[3][3]<.5) cabe*=-(VIEW_MATRIX*vec4(mundo,1.)).z;
 bool lleva=dot(n,n)>.2;
 if(lleva) mundo+=normalize(mat3(MODEL_MATRIX)*n)*(min(.0065,.0012+.0026*cabe)+elegido*.0042*cabe);
 // Un poco por detrás: una tela solo la enseña en su borde y lo plano no lleva.
 mundo+=normalize(mundo-CAMERA_POSITION_WORLD)*(lleva?.0025:.006);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(mundo,1.);
}
void fragment(){
 if(estorba(-VERTEX.z,FRAGCOORD.xy) || techo>.5 && ojo.x>.02) discard;
 vec3 c=texture(textura,UV).rgb;
 vec4 f=noche(mundo);
 ALBEDO=mix(mix(mix(vec3(.106,.055,.141),c*c*vec3(.42,.34,.40),.55),f.rgb,f.a),vec3(1.,.84,.45)*(.8+.2*sin(TIME*5.)),elegido);
}
