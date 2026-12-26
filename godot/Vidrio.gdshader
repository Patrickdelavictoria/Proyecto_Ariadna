shader_type spatial;
// Cristales: se ve a través, con un brillo que corre al moverse.
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled;
#include "res://Claridad.gdshaderinc"
varying vec3 mundo;
void vertex(){
 VERTEX.y=min(VERTEX.y,ojo.y);
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
 float reflejo=smoothstep(.93,1.,sin((mundo.x+mundo.z)*1.6+mundo.y*1.1+VIEW.x*3.));
 float marco=step(.94,abs(fract(mundo.x+mundo.z)*2.-1.))+step(mundo.y,.1)+step(min(UV.y,ojo.y)-.08,mundo.y);
 vec4 n=noche(mundo);
 vec3 c=mix(vec3(.62,.86,.92),vec3(.30,.36,.42),min(marco,1.));
 ALBEDO=mix(c,n.rgb,n.a);
 ALPHA=mix(.14+.2*reflejo,.95,min(marco,1.));
}
