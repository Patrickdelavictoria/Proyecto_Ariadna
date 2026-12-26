shader_type spatial;
// Línea de tinta: el mismo cuerpo un poco más gordo y visto por dentro. El alfa del vértice la afina en las piezas pequeñas.
// tinte: de 0 (toda del color de la tinta) a 1 (un tono oscuro del color de cada parte: marrón en la piel, vino en el pelo).
// contorno: marca al elegido con el mismo dorado que Figura.gdshader.
render_mode unshaded, cull_front, shadows_disabled;
#include "res://Claridad.gdshaderinc"
uniform vec4 tinta : source_color = vec4(.106,.055,.141,1.);
uniform sampler2D textura : source_color, filter_linear_mipmap_anisotropic, repeat_disable, hint_default_white;
uniform float grosor = .0085;
uniform float tinte = 0.;
uniform float contorno = 0.;
uniform float velo = 0.;
uniform vec4 contorno_color : source_color = vec4(1.,.84,.45,1.);
varying float ancho;
varying flat vec3 pies;
void vertex(){ pies = MODEL_MATRIX[3].xyz; ancho = COLOR.a >= .5 ? COLOR.a*2.-1. : COLOR.a/.49;
 // de cerca la linea se afina: su tope depende de los metros que caben a lo alto de la vista
 float cabe = 2./abs(PROJECTION_MATRIX[1][1]); if(PROJECTION_MATRIX[3][3] < .5) cabe *= -(MODELVIEW_MATRIX*vec4(VERTEX,1.)).z;
 VERTEX += NORMAL * (min(grosor * ancho, .0019 + .0035*cabe) + contorno*.0032*cabe); }
void fragment(){
 if(estorba(-VERTEX.z, FRAGCOORD.xy) || deja_ver(velo, FRAGCOORD.xy)) discard;
 if(ancho < .02 && contorno == 0.) discard;      // donde la linea mide 0 no hay linea (en las hojas de dos caras se veia encima)
 vec3 c = texture(textura, UV).rgb, t = tinta.rgb;
 if(OUTPUT_IS_SRGB){ c = a_lineal(c); t = a_lineal(t); }
 c = mix(t, c*c*vec3(.13,.07,.07), tinte);
 if(OUTPUT_IS_SRGB) c = a_pantalla(c);
 vec4 tapa = noche(pies);
 ALBEDO = mix(mix(c, tapa.rgb, tapa.a), contorno_color.rgb*(.75+.25*sin(TIME*6.)), contorno);
}
