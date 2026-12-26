shader_type spatial;
// Paredes, techos y molduras de un trozo de nivel, en una sola malla. El verde del vértice dice qué es: 1 techo, 2 pared, 3 luz, 4 moldura o
// rótulo y 5 techo de madera, que no coge cercos de humedad.
// Desde arriba las paredes se cortan (ojo.y) y el techo no se ve, porque mira hacia abajo.
// En una pared, UV.y trae los metros que mide de alto. Con azul en el vértice su imagen cubre dos metros y se repite; sin él es un dibujo de la
// web y la cubre entera, del rodapié a la cornisa.
render_mode unshaded;
#include "res://Claridad.gdshaderinc"
uniform sampler2DArray capas : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D manchas : filter_linear_mipmap, repeat_enable;      // desgaste (rojo), humedad (verde) y chorreaduras (azul)
varying vec3 mundo;
varying vec3 normal;
varying flat float capa;
varying flat float clase;
varying flat float metrica;
void vertex(){
 metrica=COLOR.b;
 capa=floor(COLOR.r*255.+.5);
 clase=floor(COLOR.g*8.+.5);
 if(clase==2.||clase==4.) VERTEX.y=min(VERTEX.y,ojo.y);
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 normal=NORMAL;
}
void fragment(){
 // Al subir la cámara, el techo se deshace en puntos.
 if((clase==1.||clase==3.||clase==5.) && ojo.x*6.>fract(52.9829189*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))))) discard;
 bool pared=abs(normal.y)<.5 && clase!=4.;
 vec2 donde=UV;
 if(pared) donde=metrica>.5?vec2(UV.x,-mundo.y*.5):vec2(UV.x,1.-mundo.y/UV.y);
 vec3 c=texture(capas,vec3(donde,capa)).rgb;
 if(metrica>.5){
  // Las paredes chorrean desde arriba y el techo tiene cercos de humedad.
  vec3 m=texture(manchas,pared?vec2(UV.x/6.,-mundo.y/9.):mundo.xz/12.).rgb;
  c*=.86+.24*m.r;
  if(pared) c*=mix(vec3(1.),vec3(.80,.71,.55),smoothstep(.52,.86,m.b)*smoothstep(.2,1.,mundo.y/UV.y)*.75);
  else if(clase==1.) c*=mix(vec3(1.),vec3(.74,.62,.42),smoothstep(.60,.68,m.g)*(1.-.45*smoothstep(.70,.76,m.g))*.7);
 }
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
