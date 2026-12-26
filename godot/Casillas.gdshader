shader_type spatial;
render_mode unshaded, shadows_disabled, depth_draw_never;
// Lo que se marca en el suelo durante una pelea. Cada marca trae su color, cuántos metros mide y cuánto se rellena.
uniform vec2 encima=vec2(-99.);   // la casilla que se tiene bajo el puntero
varying flat vec2 dato;
varying vec2 mapa;
void vertex(){
 dato=INSTANCE_CUSTOM.xy;
 mapa=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
}
void fragment(){
 vec2 q=(.5-abs(UV-.5))*dato.x;
 float orilla=min(q.x,q.y);
 float linea=1.-smoothstep(.052,.064,orilla);
 vec2 lejos=abs(mapa-encima);
 float puntero=step(max(lejos.x,lejos.y),.5)*step(dato.x,1.5);
 // El relleno deja ver el suelo y se carga hacia la orilla.
 float relleno=mix(dato.y,.6,puntero)*(.72+.6*(1.-smoothstep(.05,.45,orilla)));
 ALBEDO=mix(COLOR.rgb,vec3(1.),max(linea*.38,puntero*.25));
 ALPHA=min(.94,mix(relleno,clamp(dato.y*3.2+puntero,.2,.88),linea))*smoothstep(.016,.026,orilla);
}
