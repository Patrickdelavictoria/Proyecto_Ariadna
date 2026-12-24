shader_type spatial;
// Dibujo por facetas. La imagen da el color; la fila de sombras (rojo del vertice) da cuanto se oscurece en 16 pasos.
// Alfa del vertice: cara plana (>=.5), con una sola luz por cara, o lisa. Verde: pieza limpia (el rostro), que no recibe sombras de otras.
// Azul: piel, con la sombra difuminada entre un paso y otro en vez de cortada.
render_mode cull_back, ambient_light_disabled, specular_disabled;
uniform sampler2D textura : source_color, filter_linear_mipmap_anisotropic, repeat_disable, hint_default_white;
uniform sampler2D rampas : filter_nearest, repeat_disable, hint_default_white;
uniform vec3 luz = vec3(-.36,.73,.58);
uniform float destello = 0.;
uniform vec4 tinte_golpe : source_color = vec4(1.,.25,.2,1.);
varying flat int fila;
varying flat float limpia;
varying flat float plana;
varying flat float suave;
varying vec3 al_sol;

vec3 a_pantalla(vec3 c){ return mix(1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055, c*12.92, lessThan(c,vec3(.0031308))); }
vec3 a_lineal(vec3 c){ return mix(pow((max(c,vec3(0.))+.055)/1.055,vec3(2.4)), c/12.92, lessThan(c,vec3(.04045))); }
vec3 paso(int k, int f){ return texelFetch(rampas, ivec2(clamp(k,0,15), f), 0).rgb; }
vec3 tono(float v, float e, int f, float s){
 if(s > .5){ float u = max(v-.5, 0.), k = floor(u); return mix(paso(int(k),f), paso(int(k)+1,f), u-k); }
 float b = clamp(floor(v+.5), 0., 16.);
 return mix(paso(int(b)-1,f), paso(int(b),f), clamp((v-b)/e+.5, 0., 1.));
}
void vertex(){ fila = int(COLOR.r*255.+.5); limpia = step(.5, COLOR.g); suave = step(.5, COLOR.b); plana = step(.5, COLOR.a); }
void fragment(){
 vec3 n = normalize(NORMAL);
 if(plana > .5){
  n = normalize(cross(dFdx(VERTEX), dFdy(VERTEX)));
  if(dot(n, VIEW) < 0.) n = -n;
 }
 n = normalize((INV_VIEW_MATRIX * vec4(n, 0.)).xyz);
 vec3 base = texture(textura, UV).rgb;
 if(OUTPUT_IS_SRGB) base = a_lineal(base);
 float cae = dot(n, normalize(luz))*16.;
 float e = max(fwidth(cae)*1.2, .008);
 vec3 oscuro = base * tono(cae*.62, e, fila, suave), claro = base * tono(max(cae, cae*.62), e, fila, suave);
 if(OUTPUT_IS_SRGB){ oscuro = a_pantalla(oscuro); claro = a_pantalla(claro); }
 // El sol se suma en una segunda pasada: aqui va lo que le falta al tono en sombra para llegar al iluminado.
 al_sol = claro - oscuro;
 if(OUTPUT_IS_SRGB) al_sol = a_lineal(al_sol);
 ALBEDO = vec3(1.);
 // Primero blanco y después el color del golpe, igual que en Figura.gdshader.
 float golpe = clamp(destello*1.15, 0., .92);
 al_sol *= 1.-golpe;
 EMISSION = mix(oscuro, mix(tinte_golpe.rgb, vec3(1.), smoothstep(.55, 1., destello)), golpe);
}
void light(){
 if(LIGHT_IS_DIRECTIONAL) DIFFUSE_LIGHT += al_sol * max(limpia, smoothstep(.3, .7, ATTENUATION));
}
