shader_type canvas_item;
// Letra de rango: metal con degradado, brillo que la recorre y un pulso más fuerte cuanto más alto el rango.
uniform vec3 arriba:source_color=vec3(1.,.95,.8);
uniform vec3 abajo:source_color=vec3(.8,.5,.2);
uniform float fuerza=.5;
uniform float movimiento=1.;
varying vec2 lugar;
void vertex(){
 lugar=VERTEX;
 VERTEX.y+=sin(TIME*2.4+VERTEX.x*.06)*1.6*fuerza*movimiento;
}
void fragment(){
 // El contorno llega oscuro y se queda como está.
 float letra=step(.3,max(COLOR.r,max(COLOR.g,COLOR.b)));
 vec3 metal=mix(arriba,abajo,smoothstep(8.,46.,lugar.y));
 float paso=fract((lugar.x+lugar.y*.6)/150.-TIME*.42*movimiento);
 float brillo=(1.-smoothstep(0.,.09,abs(paso-.5)))*(.45+fuerza*.55)*movimiento;
 float pulso=1.+.22*fuerza*sin(TIME*4.2)*movimiento;
 COLOR.rgb=mix(COLOR.rgb,metal*pulso+vec3(brillo),letra);
}
