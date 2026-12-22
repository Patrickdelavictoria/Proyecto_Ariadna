shader_type canvas_item;
render_mode unshaded;
uniform vec2 foco;
uniform vec2 centro;
uniform float radio=192.;
uniform float total=0.;
uniform sampler2D visibilidad : filter_linear, repeat_disable;
void fragment(){
 vec2 punto=UV*vec2(1280.,720.);
 vec2 celda=(punto-centro)/vec2(1968.,912.)+vec2(.5);
 float limite=smoothstep(.54,.99,texture(visibilidad,celda).r);
 float r=length(punto-foco)/radio;
 float luz=max(1.-smoothstep(.39,1.,r),total)*limite;
 float pulso=.015*sin(TIME*5.)+.005*sin(TIME*19.);
 COLOR=vec4(mix(vec3(.029,.024,.055),vec3(.40,.26,.10),pow(luz,4.)),1.-luz*(mix(.95,.98,total)+pulso));
}
