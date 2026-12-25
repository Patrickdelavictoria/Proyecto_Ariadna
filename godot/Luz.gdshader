shader_type canvas_item;
render_mode unshaded;
// Capa de luz sobre el escenario: círculo del explorador, niebla suave en su borde,
// parpadeo de fluorescente y viñeta. Todo en una sola pasada para no pesar en gl_compatibility.
uniform vec2 foco;
uniform vec2 inicio;
uniform vec2 horizontal;
uniform vec2 vertical;
uniform float radio=192.;
uniform float total=0.;
// Otra luz, para quien llega de visita (Visita.gd): sin ella, quien está al borde del círculo solo enseña los pies.
uniform vec2 foco2;
uniform float brillo2=0.; // de 0 a 1, según se abre
uniform float movimiento=1.;
uniform sampler2D visibilidad : filter_linear, repeat_disable;
float azar(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float ruido(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(azar(i),azar(i+vec2(1,0)),f.x),mix(azar(i+vec2(0,1)),azar(i+vec2(1,1)),f.x),f.y);
}
void fragment(){
 vec2 punto=inicio+horizontal*UV.x+vertical*UV.y;
 vec2 celda=punto/vec2(41.,29.)+vec2(.5);
 float limite=smoothstep(.54,.99,texture(visibilidad,celda).r);
 float r=48.*length(punto-foco)/radio;
 // Un fluorescente que falla de vez en cuando: dos o tres cuadros más oscuros. F9 lo apaga.
 float falla=step(.986,azar(vec2(floor(TIME*13.),3.)))*movimiento;
 // La visita alumbra un charco de suelo y, de los pies a la cabeza, su cuerpo: visto desde arriba queda «detrás» de ella.
 float otra=0.;
 if(brillo2>.01){
  vec2 v=punto-foco2,atras=-normalize(vertical);
  float cuerpo=1.-smoothstep(.45,1.15,length(v-atras*clamp(dot(v,atras),0.,1.7)));
  otra=max((1.-smoothstep(.3,1.,length(v)/3.4))*limite,cuerpo)*brillo2;
 }
 float luz=max(max((1.-smoothstep(.39,1.,r))*(1.-.28*falla),total)*limite,otra);
 float pulso=(.015*sin(TIME*5.)+.005*sin(TIME*19.))*movimiento;
 vec3 color=mix(vec3(.029,.024,.055),vec3(.40,.26,.10),pow(luz,4.));
 float alfa=1.-luz*(mix(.95,.98,total)+pulso);
 // Niebla: jirones lentos donde la luz se acaba, sobre el plano del suelo para que no resbale con la cámara.
 float borde=smoothstep(.2,.65,r)*(1.-smoothstep(.85,1.15,r))*(1.-total)*(1.-otra);
 float niebla=ruido(punto*.55+vec2(TIME*.07,TIME*.04)*movimiento)*.6+ruido(punto*1.3-vec2(TIME*.05,0.)*movimiento)*.4;
 color=mix(color,vec3(.22,.19,.27),borde*niebla*.7);
 alfa=mix(alfa,max(alfa,.55),borde*niebla*.5);
 // Viñeta: los bordes de la pantalla se apagan un poco para centrar la mirada.
 float vineta=smoothstep(.42,.86,length((UV-.5)*vec2(1.,.82)));
 COLOR=vec4(color*(1.-vineta*.4),max(alfa,vineta*.62));
}
