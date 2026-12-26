shader_type spatial;
// Paredes, techos y lámparas de un trozo de nivel, en una sola malla. El verde del vértice dice qué es: 1 techo, 2 pared, 3 luz, 4 rótulo.
// Desde arriba las paredes se cortan (ojo.y) y el techo no se ve, porque mira hacia abajo.
// En una pared, UV.y trae los metros que mide de alto: su dibujo la cubre entera, del rodapié a la cornisa.
render_mode unshaded;
#include "res://Claridad.gdshaderinc"
uniform sampler2DArray capas : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
varying vec3 mundo;
varying vec3 normal;
varying flat float capa;
varying flat float clase;
void vertex(){
 capa=floor(COLOR.r*255.+.5);
 clase=floor(COLOR.g*8.+.5);
 if(clase==2.||clase==4.) VERTEX.y=min(VERTEX.y,ojo.y);
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 normal=NORMAL;
}
void fragment(){
 // Al subir la cámara, el techo se deshace en puntos.
 if((clase==1.||clase==3.) && ojo.x*6.>fract(52.9829189*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))))) discard;
 bool pared=abs(normal.y)<.5 && clase!=4.;
 vec3 c=texture(capas,vec3(pared?vec2(UV.x,1.-mundo.y/UV.y):UV,capa)).rgb;
 vec4 l=lamparas(mundo.xz+normal.xz*.45);
 float rincon=1.-.45*smoothstep(.03,.6,l.a);
 if(pared) rincon*=(abs(normal.x)>.5?.87:1.)*mix(.72,1.,smoothstep(0.,.45,mundo.y))*mix(.84,1.,smoothstep(0.,.4,UV.y-mundo.y));
 if(clase==3.) c*=mix(1.,.6+.45*sin(TIME*9.+mundo.x+mundo.z),texture(mapa_visto,(mundo.xz+.5)/ojo.zw).g*visita.w);
 else c*=(vec3(.58,.55,.57)+l.rgb*.5)*rincon;
 vec4 n=noche(mundo);
 // Un tubo encendido se ve desde lejos aunque su sala quede en penumbra.
 if(clase==3.) n.a*=.45;
 ALBEDO=mix(c,n.rgb,n.a);
}
