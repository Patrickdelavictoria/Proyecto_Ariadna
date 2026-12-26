shader_type canvas_item;
render_mode unshaded;
// Viñeta: los bordes de la pantalla se apagan un poco para centrar la mirada. La luz del nivel está en Claridad.gdshaderinc.
void fragment(){
 COLOR=vec4(.02,.016,.035,.55*smoothstep(.42,.9,length((UV-.5)*vec2(1.,.82))));
}
