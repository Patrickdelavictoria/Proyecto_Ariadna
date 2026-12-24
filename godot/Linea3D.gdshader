shader_type spatial;
// Línea de tinta: el mismo cuerpo un poco más gordo y visto por dentro. El alfa del vértice la afina en las piezas pequeñas.
// tinte: de 0 (toda del color de la tinta) a 1 (un tono oscuro del color de cada parte: marrón en la piel, vino en el pelo).
// contorno: marca al elegido con el mismo dorado que Figura.gdshader.
render_mode unshaded, cull_front, shadows_disabled;
uniform vec4 tinta : source_color = vec4(.106,.055,.141,1.);
uniform sampler2D textura : source_color, filter_linear_mipmap_anisotropic, repeat_disable, hint_default_white;
uniform float grosor = .0085;
uniform float tinte = 0.;
uniform float contorno = 0.;
uniform vec4 contorno_color : source_color = vec4(1.,.84,.45,1.);
varying float ancho;
varying flat float limpia;
vec3 a_pantalla(vec3 c){ return mix(1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055, c*12.92, lessThan(c,vec3(.0031308))); }
vec3 a_lineal(vec3 c){ return mix(pow((max(c,vec3(0.))+.055)/1.055,vec3(2.4)), c/12.92, lessThan(c,vec3(.04045))); }
void vertex(){ ancho = COLOR.a >= .5 ? COLOR.a*2.-1. : COLOR.a/.49; limpia = step(.5, COLOR.g);
 // de cerca la linea se afina: su tope depende de los metros que caben a lo alto de la vista
 float cabe = 2./abs(PROJECTION_MATRIX[1][1]); if(PROJECTION_MATRIX[3][3] < .5) cabe *= -(MODELVIEW_MATRIX*vec4(VERTEX,1.)).z;
 VERTEX += NORMAL * (min(grosor * ancho, .0019 + .0035*cabe) + contorno*.0032*cabe); }
void fragment(){
 if(limpia > .5 && ancho < .02 && contorno == 0.) discard;      // en la cara, donde la linea mide 0 no hay linea
 vec3 c = texture(textura, UV).rgb, t = tinta.rgb;
 if(OUTPUT_IS_SRGB){ c = a_lineal(c); t = a_lineal(t); }
 c = mix(t, c*c*vec3(.13,.07,.07), tinte);
 if(OUTPUT_IS_SRGB) c = a_pantalla(c);
 ALBEDO = mix(c, contorno_color.rgb*(.75+.25*sin(TIME*6.)), contorno);
}
