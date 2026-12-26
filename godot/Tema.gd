extends RefCounted
# Aspecto común de la interfaz de Godot, con los mismos tonos de la web (public/world.css):
# noche violeta, oro #f3cf64, títulos con serifa y cifras de ancho fijo.
const ORO=Color("f3cf64")
const ORO_SUAVE=Color("cdb67a")
const MARFIL=Color("f4eedf")
const TENUE=Color("bfb4cf")
const NOCHE=Color("15111ef2")
const NOCHE_CLARA=Color("241c30f5")
const BORDE=Color("a88956")
const PELIGRO=Color("ff9886")
const BARRAS=[Color("e65c65"),Color("75c1fc"),Color("6bcd96")]

static var fuentes={}
static func fuente(nombre,peso=400):
 var k=nombre+str(peso)
 if fuentes.has(k):return fuentes[k]
 var archivo=FontFile.new()
 var ruta=ProjectSettings.globalize_path("res://fuentes/"+nombre+".ttf")
 if FileAccess.file_exists(ruta):archivo.load_dynamic_font(ruta)
 else:archivo=ThemeDB.fallback_font
 var f=FontVariation.new()
 f.base_font=archivo
 f.variation_opentype={TextServerManager.get_primary_interface().name_to_tag("wght"):peso}
 fuentes[k]=f
 return f

static func titulo():return fuente("Gelasio",600)
static func texto():return fuente("Arimo",400)
static func negrita():return fuente("Arimo",650)
static func cifras():return fuente("Inconsolata",600)
# Arimo no trae cursiva: se inclina la normal.
static func cursiva():
 if not fuentes.has("cursiva"):
  var f=texto().duplicate()
  f.variation_transform=Transform2D(Vector2(1,.2),Vector2(0,1),Vector2.ZERO)
  fuentes.cursiva=f
 return fuentes.cursiva

# Un día en la hora de este equipo, a partir de los segundos que da el servidor.
static func dia(segundos,con_hora=false):
 var f=Time.get_datetime_dict_from_unix_time(int(segundos)+int(Time.get_time_zone_from_system().bias)*60)
 return "%d de %s"%[f.day,["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"][f.month-1]]+(", %d:%02d"%[f.hour,f.minute] if con_hora else "")

static func caja(fondo=NOCHE,borde=Color(BORDE,.75),radio=10,margen=12,sombra=10):
 var s=StyleBoxFlat.new()
 s.bg_color=fondo
 s.border_color=borde
 s.set_border_width_all(1 if borde.a>0 else 0)
 s.set_corner_radius_all(radio)
 s.set_content_margin_all(margen)
 s.shadow_color=Color(0,0,0,.45)
 s.shadow_size=sombra
 s.shadow_offset=Vector2(0,3)
 s.anti_aliasing=true
 return s

# De lo común a lo que no debería existir, en el orden de RAREZAS (src/objetos.js).
const RAREZAS={"Común":"8f96a3","Raro":"5fa8ff","Excepcional":"a97bff","Extraordinario":"e07be0","Superior":"ffb84d","Heroico":"ff8a3d","Reliquia":"ffd75e","Maestro":"ff6b5e",
 "Obra Maestra":"ff6b5e","Legendario":"ff6b5e","Único":"7df0c0","Error404":"4dffd8"}
static func rareza(nombre):return Color(RAREZAS.get(nombre,"ff5da2")) if nombre else BORDE

# El elegido entre varios botones iguales, o uno con su propio color de borde.
static func resaltar(b,elegido=true,borde=ORO):
 for estado in ["normal","hover","pressed","focus"]:
  var s=caja(Color("40304c") if elegido else Color("2a2135"),borde,8,8,0)
  if estado=="focus":s.bg_color=Color(0,0,0,0)
  if estado in ["hover","focus"]:s.border_color=ORO
  s.set_border_width_all(2 if elegido or estado=="focus" else 1)
  s.content_margin_left=13
  s.content_margin_right=13
  b.add_theme_stylebox_override(estado,s)
 if elegido:b.add_theme_color_override("font_color",ORO)

# Tecla al estilo de la web: letra de ancho fijo en una placa clara.
static func tecla(h,pos,letra,tam=14):
 var f=cifras()
 var ancho=maxf(22,f.get_string_size(letra,HORIZONTAL_ALIGNMENT_LEFT,-1,tam).x+12)
 var r=Rect2(pos-Vector2(0,tam+5),Vector2(ancho,tam+9))
 var s=caja(Color("3a3046"),Color(ORO,.55),5,0,0)
 s.border_width_bottom=3
 s.draw(h.get_canvas_item(),r)
 h.draw_string(f,Vector2(r.position.x,r.position.y+r.size.y*.5+tam*.34-1),letra,HORIZONTAL_ALIGNMENT_CENTER,ancho,tam,ORO)
 return ancho

# Fila de atajos: [[tecla, texto], ...]. Devuelve el ancho para centrarla.
static func atajos(h,pos,lista,tam=14,medir=false):
 var x=pos.x
 for par in lista:
  var ancho=maxf(22,cifras().get_string_size(par[0],HORIZONTAL_ALIGNMENT_LEFT,-1,tam).x+12)
  if not medir:tecla(h,Vector2(x,pos.y),par[0],tam)
  x+=ancho+7
  if not medir:h.draw_string(texto(),Vector2(x,pos.y),par[1],HORIZONTAL_ALIGNMENT_LEFT,-1,tam+1,MARFIL)
  x+=texto().get_string_size(par[1],HORIZONTAL_ALIGNMENT_LEFT,-1,tam+1).x+20
 return x-pos.x-20

static func tema():
 var t=Theme.new()
 t.default_font=texto()
 t.default_font_size=17
 t.set_color("font_color","Label",MARFIL)
 t.set_stylebox("panel","PanelContainer",caja(NOCHE,Color(BORDE,.9),12,18,16))
 for estado in ["normal","hover","pressed","focus","disabled"]:
  var fondo={"normal":Color("2a2135"),"hover":Color("43324a"),"pressed":Color("5a3f3a"),"focus":Color("2a2135"),"disabled":Color("221b2b")}[estado]
  var borde={"normal":Color(BORDE,.25),"hover":Color(ORO,.8),"pressed":ORO,"focus":Color(ORO,.6),"disabled":Color(0,0,0,0)}[estado]
  var s=caja(fondo,borde,8,10,0)
  s.content_margin_left=14
  s.content_margin_right=14
  t.set_stylebox(estado,"Button",s)
 t.set_color("font_color","Button",MARFIL)
 t.set_color("font_hover_color","Button",ORO)
 t.set_color("font_pressed_color","Button",ORO)
 t.set_color("font_disabled_color","Button",Color(TENUE,.55))
 t.set_font_size("font_size","Button",16)
 for campo in ["TextEdit","LineEdit"]:
  t.set_stylebox("normal",campo,caja(Color("1b1524"),Color(BORDE,.5),8,10,0))
  t.set_stylebox("focus",campo,caja(Color(1,1,1,0),Color(ORO,.75),8,10,0))
  t.set_stylebox("read_only",campo,caja(Color("1b1524"),Color(BORDE,.2),8,10,0))
  t.set_color("font_color",campo,MARFIL)
  t.set_color("font_placeholder_color",campo,Color(TENUE,.62))
  t.set_color("caret_color",campo,ORO)
  t.set_color("selection_color",campo,Color(ORO,.3))
  t.set_font_size("font_size",campo,16)
 var riel=caja(Color("332a3d"),Color(0,0,0,0),4,0,0)
 riel.content_margin_top=4
 riel.content_margin_bottom=4
 t.set_stylebox("slider","HSlider",riel)
 for tramo in ["grabber_area","grabber_area_highlight"]:t.set_stylebox(tramo,"HSlider",caja(Color(ORO,.6 if tramo=="grabber_area" else .85),Color(0,0,0,0),4,0,0))
 var perilla=GradientTexture2D.new()
 perilla.width=20
 perilla.height=20
 perilla.fill=GradientTexture2D.FILL_RADIAL
 perilla.fill_from=Vector2(.5,.5)
 perilla.fill_to=Vector2(1,.5)
 perilla.gradient=Gradient.new()
 perilla.gradient.offsets=PackedFloat32Array([0,.84,1])
 perilla.gradient.colors=PackedColorArray([ORO,ORO,Color(ORO,0)])
 for k in ["grabber","grabber_highlight"]:t.set_icon(k,"HSlider",perilla)
 var barra=StyleBoxFlat.new()
 barra.bg_color=Color(ORO,.45)
 barra.set_corner_radius_all(4)
 barra.content_margin_left=4
 t.set_stylebox("grabber","VScrollBar",barra)
 var barra2=barra.duplicate()
 barra2.bg_color=ORO
 t.set_stylebox("grabber_highlight","VScrollBar",barra2)
 t.set_stylebox("grabber_pressed","VScrollBar",barra2)
 var fondo_barra=StyleBoxFlat.new()
 fondo_barra.bg_color=Color(1,1,1,.05)
 fondo_barra.set_corner_radius_all(4)
 fondo_barra.content_margin_left=4
 t.set_stylebox("scroll","VScrollBar",fondo_barra)
 t.set_color("font_color","TooltipLabel",MARFIL)
 t.set_stylebox("panel","TooltipPanel",caja(NOCHE,Color(ORO,.6),6,8,4))
 return t

# Pequeños dibujos para las barras de la ficha: corazón, gota y rayo, sin archivos.
static func icono(h,cual,centro,color):
 match cual:
  0:
   h.draw_circle(centro+Vector2(-2.6,-1.5),3.4,color)
   h.draw_circle(centro+Vector2(2.6,-1.5),3.4,color)
   h.draw_colored_polygon(PackedVector2Array([centro+Vector2(-5.8,-.6),centro+Vector2(5.8,-.6),centro+Vector2(0,6)]),color)
  1:
   h.draw_circle(centro+Vector2(0,2),4.2,color)
   h.draw_colored_polygon(PackedVector2Array([centro+Vector2(-3.7,.6),centro+Vector2(3.7,.6),centro+Vector2(0,-6)]),color)
  2:
   h.draw_colored_polygon(PackedVector2Array([centro+Vector2(1.5,-6.5),centro+Vector2(-4,1),centro+Vector2(-.3,1),centro+Vector2(-1.5,6.5),centro+Vector2(4,-1),centro+Vector2(.3,-1)]),color)
