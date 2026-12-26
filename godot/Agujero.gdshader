shader_type spatial;
// Agujeros del suelo: el canto roto y, mirando hacia dentro, sus paredes hasta perderse en lo oscuro. En INSTANCE_CUSTOM.x viene qué casillas de
// alrededor también son agujero (norte, este, sur, oeste, noreste, sureste, suroeste y noroeste: 1, 2, 4… 128): varias juntas son uno solo.
render_mode unshaded, shadows_disabled;
#include "res://Claridad.gdshaderinc"
const vec2 LADOS[8]={vec2(0.,-1.),vec2(1.,0.),vec2(0.,1.),vec2(-1.,0.),vec2(1.,-1.),vec2(1.,1.),vec2(-1.,1.),vec2(-1.,-1.)};
varying flat float junto;
varying flat vec2 casilla;
varying vec3 mundo;
void vertex(){
 junto=INSTANCE_CUSTOM.x;
 casilla=MODEL_MATRIX[3].xz;
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
// Metros hasta el canto, desde un punto medido en su casilla: menos de cero, fuera del hueco.
float hueco(vec2 p,int vecinas){
 float d=9.;
 for(int i=0;i<8;i++) if((vecinas>>i&1)==0){
  vec2 q=abs(p-LADOS[i])-.5;
  d=min(d,length(max(q,vec2(0.)))+min(max(q.x,q.y),0.));
 }
 vec2 m=p+casilla;
 return d-.05-.075*ruido(m*5.)-.035*ruido(m*17.);
}
void fragment(){
 int vecinas=int(junto+.5);
 vec2 p=mundo.xz-casilla;
 float d=hueco(p,vecinas);
 if(d<-.05) discard;
 vec3 c;
 if(d<.012) c=mix(vec3(.30,.25,.16),vec3(.52,.46,.33),smoothstep(-.05,.0,d))*(.75+.5*azar(floor(mundo.xz*60.)));      // el canto de la losa
 else{
  // Se sigue la mirada hacia abajo hasta topar con una pared del hueco.
  vec3 v=-(INV_VIEW_MATRIX*vec4(VIEW,0.)).xyz;
  vec2 paso=v.xz/max(.06,-v.y)*.09;
  float hondo=0.;
  vec2 q=p;
  for(int i=0;i<20;i++){
   q+=paso;
   hondo+=.09;
   if(hueco(q,vecinas)<0.) break;
  }
  vec2 m=q+casilla;
  float veta=ruido(vec2((m.x+m.y)*6.,hondo*14.));
  vec3 pared=hondo<.2?vec3(.36,.32,.25):hondo<.55?vec3(.30,.24,.20):vec3(.20,.16,.20);
  c=pared*(.7+.5*veta)*exp(-hondo*1.7);
  // Al fondo, algo se mueve.
  float bruma=ruido(m*2.3+vec2(TIME*.23,-TIME*.17)*visita.w)*ruido(m*4.1-vec2(TIME*.31,TIME*.12)*visita.w);
  c+=vec3(.16,.10,.34)*smoothstep(.7,1.8,hondo)*(.25+1.6*bruma);
 }
 vec4 l=lamparas(mundo.xz);
 vec4 n=noche(mundo);
 ALBEDO=mix(c*(vec3(.72,.69,.72)+l.rgb*.35),n.rgb,n.a);
}
