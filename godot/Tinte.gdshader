shader_type canvas_item;
// Gira el tono de una imagen igual que hue-rotate() en la web: hay premios que son el mismo dibujo en otro color.
uniform float giro=0.;

void fragment(){
 float s=sin(radians(giro));
 float c=cos(radians(giro));
 mat3 m=mat3(
  vec3(.213+c*.787-s*.213,.213-c*.213+s*.143,.213-c*.213-s*.787),
  vec3(.715-c*.715-s*.715,.715+c*.285+s*.140,.715-c*.715+s*.715),
  vec3(.072-c*.072+s*.928,.072-c*.072-s*.283,.072+c*.928+s*.072));
 COLOR.rgb=clamp(m*COLOR.rgb,0.,1.);
}
