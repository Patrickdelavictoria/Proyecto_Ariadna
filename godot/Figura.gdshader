shader_type spatial;
// Figuras planas de la mesa: cartel que mira a la cámara, destello al recibir un golpe y contorno del objetivo elegido.
// Va en el pipeline opaco con recorte de alfa, como el pixel art de la web: sin mezclas ni costos de orden.
render_mode unshaded, cull_disabled, depth_draw_opaque;
#include "res://Claridad.gdshaderinc"
uniform sampler2D textura : source_color, filter_nearest;
uniform float destello=0.;
uniform vec4 tinte_golpe : source_color=vec4(1.,.25,.2,1.);
uniform float contorno=0.;
uniform float velo=0.;
uniform vec4 contorno_color : source_color=vec4(1.,.84,.45,1.);
uniform vec2 pies;      // en qué punto del suelo está: ahí se mira cuánta luz le da
void vertex(){
 // De pie al explorar; desde arriba se recuesta para que se le vea entera.
 vec3 arriba=normalize(mix(vec3(0.,1.,0.),INV_VIEW_MATRIX[1].xyz,ojo.x)),lado=INV_VIEW_MATRIX[0].xyz;
 MODELVIEW_MATRIX=VIEW_MATRIX*mat4(vec4(lado*length(MODEL_MATRIX[0].xyz),0.),vec4(arriba*length(MODEL_MATRIX[1].xyz),0.),vec4(cross(lado,arriba),0.),MODEL_MATRIX[3]);
}
void fragment(){
 vec4 c=texture(textura,UV)*COLOR;
 vec3 color=c.rgb;
 float a=c.a;
 if(contorno>0. && a<.5){
  // Un píxel de la hoja alrededor de la silueta. Solo se calcula en la figura marcada.
  vec2 paso=1./vec2(textureSize(textura,0));
  float borde=0.;
  for(int i=0;i<4;i++){
   vec2 d=vec2(float(i==0)-float(i==1),float(i==2)-float(i==3))*paso;
   borde=max(borde,texture(textura,UV+d).a);
  }
  if(borde>.5){
   color=contorno_color.rgb*(.75+.25*sin(TIME*6.));
   a=contorno;
  }
 }
 if(a<.5 || estorba(-VERTEX.z,FRAGCOORD.xy) || deja_ver(velo,FRAGCOORD.xy)) discard;
 vec4 n=noche(vec3(pies.x,0.,pies.y));
 color=mix(color,n.rgb,n.a);
 // Primero blanco y después el color del golpe, como el parpadeo de la web.
 ALBEDO=mix(color,mix(tinte_golpe.rgb,vec3(1.),smoothstep(.55,1.,destello)),clamp(destello*1.15,0.,.92));
}
