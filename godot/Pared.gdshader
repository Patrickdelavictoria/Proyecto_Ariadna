shader_type spatial;
// Paredes con el mismo arte de la web (wallImg en public/tiles.js): la parte de arriba de la pieza va en la tapa
// y su cara de papel, azulejo o ladrillo en los lados. Sigue la luz de los fluorescentes como antes.
uniform sampler2D atlas : source_color, filter_nearest;
uniform vec4 region;
varying vec3 mundo;
varying vec3 normal_mundo;
void vertex(){
 mundo=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 normal_mundo=normalize(mat3(MODEL_MATRIX)*NORMAL);
}
void fragment(){
 vec2 uv;
 float sombra=1.;
 if(abs(normal_mundo.y)>.5){
  uv=vec2(fract(mundo.x+.5),.04+.26*fract(mundo.z+.5));
 }else{
  float u=abs(normal_mundo.x)>.5?fract(mundo.z+.5):fract(mundo.x+.5);
  float v=clamp(1.-mundo.y/2.2,0.,1.);
  uv=vec2(u,.36+.63*v);
  // Un poco más oscuro abajo, donde la pared toca el suelo.
  sombra=mix(1.,.72,smoothstep(.75,1.,v))*(abs(normal_mundo.x)>.5?.86:1.);
 }
 ALBEDO=texture(atlas,region.xy+region.zw*uv).rgb*sombra;
}
