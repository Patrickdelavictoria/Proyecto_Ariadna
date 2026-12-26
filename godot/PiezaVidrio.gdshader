shader_type spatial;
// El vidrio de las piezas (vitrinas, globos): se ve a través, con el canto más claro y un brillo que corre al moverse.
render_mode unshaded, depth_draw_never, shadows_disabled;
#include "res://Claridad.gdshaderinc"
varying vec3 mundo;
varying vec3 suave;      // la dirección de la línea de tinta redondea un globo hecho de caras planas
void vertex(){
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 vec3 s=COLOR.rgb*2.-1.;
 suave=mat3(MODEL_MATRIX)*(dot(s,s)>.2?s:NORMAL);
}
void fragment(){
 if(estorba(-VERTEX.z,FRAGCOORD.xy)) discard;
 vec3 v=normalize(CAMERA_POSITION_WORLD-mundo),n=normalize(suave);
 float canto=pow(1.-clamp(dot(v,n),0.,1.),2.5);
 float brillo=smoothstep(.80,.95,dot(reflect(-v,n),normalize(vec3(-.45,.75,.5))))+.35*smoothstep(.90,1.,sin((mundo.x+mundo.z)*3.+mundo.y*2.6+v.x*4.));
 vec4 l=lamparas(mundo.xz);
 vec4 f=noche(mundo);
 ALBEDO=mix(vec3(.80,.93,.97)*(vec3(.70)+l.rgb*.35)+brillo*.4,f.rgb,f.a);
 ALPHA=clamp(.07+.40*canto+.55*brillo,0.,.85)*(1.-.6*f.a);
}
