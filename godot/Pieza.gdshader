shader_type spatial;
// Muebles y trastos de media/3d/piezas (los pone Piezas.gd). En el color de cada vértice vienen hacia dónde engorda la línea de tinta (rojo, verde
// y azul) y si esa parte tiene luz propia (alfa).
render_mode unshaded;
#include "res://Claridad.gdshaderinc"
uniform sampler2D textura : source_color, filter_linear_mipmap_anisotropic, repeat_disable, hint_default_white;
uniform float corta = 0.;       // 1: desde arriba se corta igual que las paredes (columnas y marcos)
uniform float baja = 0.;        // lo colgado de una pared baja estos metros desde arriba, para verse sobre la pared cortada
uniform float techo = 0.;       // 1: cuelga del techo y se deshace al subir la cámara
varying vec3 mundo;
varying flat vec3 tono;         // cuánta luz recibe esta cara y de qué color
varying flat float brilla;
void vertex(){
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 vec3 n=normalize(mat3(MODEL_MATRIX)*NORMAL);
 mundo.y-=baja*ojo.x;
 if(corta>.5) mundo.y=min(mundo.y,ojo.y);
 brilla=COLOR.a;
 // La cara que mira hacia la lámpara más cercana, o hacia quien juega, es la más clara.
 vec2 c=(MODEL_MATRIX[3].xz+.5)/ojo.zw,p=1.2/ojo.zw;
 vec3 l=textureLod(mapa_luz,c,0.).rgb;
 vec2 d=vec2(dot(textureLod(mapa_luz,c+vec2(p.x,0.),0.).rgb-l,vec3(1.)),dot(textureLod(mapa_luz,c+vec2(0.,p.y),0.).rgb-l,vec3(1.)));
 vec2 q=claro.xy-MODEL_MATRIX[3].xz;
 d+=q/max(length(q),1.)*.35*(1.-claro.w)+vec2(-.06,.10);
 tono=(vec3(.66,.63,.66)+l*.52)*(.80+.17*n.y+.19*dot(n.xz,d/max(1.,length(d))));
 // Siempre: si se escribe solo a veces, el resto de los vértices se queda sin sitio.
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(mundo,1.);
}
void fragment(){
 if(estorba(-VERTEX.z,FRAGCOORD.xy)) discard;
 if(techo>.5 && ojo.x*6.>fract(52.9829189*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))))) discard;
 vec3 c=texture(textura,UV).rgb;
 vec4 f=noche(mundo);
 if(brilla>.5){
  c*=mix(1.,.6+.45*sin(TIME*9.+mundo.x+mundo.z),texture(mapa_visto,(mundo.xz+.5)/ojo.zw).g*visita.w);
  // Lo encendido se ve desde lejos aunque su sala quede en penumbra.
  f.a*=.45;
 }else c*=tono*mix(mix(.74,1.,smoothstep(0.,.22,mundo.y)),1.,techo);
 ALBEDO=mix(c,f.rgb,f.a);
}
