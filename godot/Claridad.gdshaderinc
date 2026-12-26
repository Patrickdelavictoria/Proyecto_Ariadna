// La luz del nivel: el círculo de quien juega, las lámparas, lo que ya exploró y la oscuridad. Depende del sitio y no de la pantalla, así que
// vale igual detrás del personaje que desde arriba. La usan todos los materiales del mundo y Escenario.gd pone los valores en cada cuadro.
// En Compatibilidad los colores de un shader ya son los de la pantalla (sRGB): aquí se mezclan tal cual.
global uniform vec4 claro;       // dónde está quien juega (x, z), hasta dónde alcanza su luz y cuánto hay de vista total (campamento y pelea)
global uniform vec4 visita;      // dónde está quien llega de visita (x, z), su brillo y 1 si hay movimiento (F9)
global uniform vec4 ojo;         // 0 detrás del personaje y 1 desde arriba, altura a la que se cortan las paredes y tamaño del plano
global uniform vec4 luz_gente;   // de dónde les da la luz a los personajes: gira con la cámara. En w, a cuántos metros se deshace lo que tapa la vista
global uniform sampler2D mapa_luz : filter_linear, repeat_disable;     // luz de las lámparas en cada casilla y, en el alfa, lo macizo
global uniform sampler2D mapa_visto : filter_linear, repeat_disable;   // rojo, lo que se conoce; verde, qué parte de su luz viene de una lámpara que falla

vec3 a_pantalla(vec3 c){ return mix(1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055, c*12.92, lessThan(c,vec3(.0031308))); }
vec3 a_lineal(vec3 c){ return mix(pow((max(c,vec3(0.))+.055)/1.055,vec3(2.4)), c/12.92, lessThan(c,vec3(.04045))); }
float azar(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ruido(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(azar(i),azar(i+vec2(1,0)),f.x),mix(azar(i+vec2(0,1)),azar(i+vec2(1,1)),f.x),f.y);
}

// Color y fuerza de las lámparas en un punto del suelo. En el alfa, cuánta pared o mueble hay al lado: sirve para oscurecer los rincones.
vec4 lamparas(vec2 p){
 vec2 c=(p+.5)/ojo.zw;
 vec4 l=texture(mapa_luz,c);
 l.rgb*=mix(1.,.6+.45*sin(TIME*9.+p.x+p.y),texture(mapa_visto,c).g*visita.w);
 return l;
}

// Cuánta oscuridad hay sobre un punto: su color y, en el alfa, cuánto lo tapa.
vec4 noche(vec3 p){
 if(p.y<-100.) return vec4(0.);      // los retratos de las cinemáticas se hacen aparte y a plena luz
 vec2 c=(p.xz+.5)/ojo.zw;
 float conocido=smoothstep(.5,.96,texture(mapa_visto,c).r);
 float r=distance(p.xz,claro.xy)/claro.z;
 // Un fluorescente que falla de vez en cuando: dos o tres cuadros más oscuros.
 float falla=step(.986,azar(vec2(floor(TIME*13.),3.)))*visita.w;
 float luz=max((1.-mix(smoothstep(.6,1.15,r),smoothstep(.39,1.,r),ojo.x))*(1.-.28*falla),claro.w);
 // De lo que ya se exploró queda una penumbra, más clara bajo las lámparas.
 vec3 l=texture(mapa_luz,c).rgb;
 luz=max(luz,.09+.2*max(l.r,l.b));
 luz=max(luz,(1.-smoothstep(.3,1.,distance(p.xz,visita.xy)/3.4))*visita.z)*conocido;
 float pulso=(.015*sin(TIME*5.)+.005*sin(TIME*19.))*visita.w;
 vec3 color=mix(vec3(.029,.024,.055),vec3(.40,.26,.10),pow(luz,4.));
 float tapa=1.-luz*(mix(.95,.98,claro.w)+pulso);
 // Desde arriba, jirones de niebla donde la luz se acaba.
 float borde=smoothstep(.2,.65,r)*(1.-smoothstep(.85,1.15,r))*(1.-claro.w)*ojo.x;
 if(borde>.01){
  float niebla=ruido(p.xz*.55+vec2(TIME*.07,TIME*.04)*visita.w)*.6+ruido(p.xz*1.3-vec2(TIME*.05,0.)*visita.w)*.4;
  color=mix(color,vec3(.22,.19,.27),borde*niebla*.7);
  tapa=mix(tapa,max(tapa,.55),borde*niebla*.5);
 }
 // A lo lejos los pasillos se pierden.
 float fondo=smoothstep(14.,40.,distance(p.xz,claro.xy))*(1.-ojo.x);
 return vec4(mix(color,vec3(.029,.024,.055),fondo),mix(tapa,1.,fondo));
}

// Lo que queda pegado a la cámara se deshace en puntos para no tapar la vista.
float grano(vec2 pixel){ return fract(52.9829189*fract(dot(pixel,vec2(.06711056,.00583715)))); }
bool estorba(float lejos, vec2 pixel){
 return ojo.x<.5 && lejos<luz_gente.w && lejos*2./luz_gente.w-1.<grano(pixel);
}
// Y quien se cruza entre la cámara y quien juega se ve a medias.
bool deja_ver(float velo, vec2 pixel){ return velo>0. && velo>grano(pixel); }
