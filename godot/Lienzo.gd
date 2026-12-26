extends CanvasLayer
# Lo que comparten las ventanas (Panel.gd) y la pelea (Combate.gd) para dibujarse: textos, tarjetas, botones, barras e imágenes.
# Cada ayuda añade lo suyo a «cuerpo».
const Tema=preload("res://Tema.gd")
const ORO=Tema.ORO
const MARFIL=Tema.MARFIL
var cuerpo
var primero=null       # lo que se enfoca al abrir, si no es el primer botón
var quieto=func():return false

func texto(valor,n=18,color=MARFIL,fuente=null):
 var l=Label.new()
 l.text=str(valor)
 l.add_theme_font_size_override("font_size",n)
 l.add_theme_color_override("font_color",color)
 if fuente:l.add_theme_font_override("font",fuente)
 elif color==ORO:l.add_theme_font_override("font",Tema.negrita())
 l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 cuerpo.add_child(l)
 return l

# Lo que dice un NPC. Entre asteriscos va lo que hace, y se distingue como en la web.
func dicho(valor,n):
 var l=RichTextLabel.new()
 l.fit_content=true
 l.scroll_active=false
 l.mouse_filter=Control.MOUSE_FILTER_IGNORE
 l.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 l.add_theme_font_override("normal_font",Tema.texto())
 l.add_theme_font_size_override("normal_font_size",n)
 l.add_theme_color_override("default_color",MARFIL)
 var va=0
 var s=str(valor)
 for m in RegEx.create_from_string("\\*([^*]+)\\*").search_all(s):
  l.add_text(s.substr(va,m.get_start()-va))
  l.push_font(Tema.cursiva(),n)
  l.push_color(Tema.TENUE)
  l.add_text(m.get_string(1))
  l.pop()
  l.pop()
  va=m.get_end()
 l.add_text(s.substr(va))
 cuerpo.add_child(l)
 return l

func cantidad(n):
 return str(n).trim_suffix(".0")

# C, P, O, Pt, E y D: cada moneda vale cien de la anterior. El dinero se guarda en cobre.
static func monedas(n):
 n=int(n)
 var r=[]
 for k in ["C","P","O","Pt","E","D"]:
  var v=n if k=="D" else n%100
  if v:r.push_front("%d %s"%[v,k])
  n=0 if k=="D" else int(n/100)
 return "  ·  ".join(r) if r else "0 C"

# Las imágenes de Maple están en lore/img y las demás del juego en media. null si no está en este equipo.
static var retratos={}
func imagen_de(nombre):
 if not nombre:return null
 nombre=str(nombre)
 if retratos.has(nombre):return retratos[nombre]
 # La dirección de una hoja animada lleva su versión.
 var limpia=nombre.get_slice("?",0)
 var suya=RegEx.create_from_string("^/media/(items|items/ropa|items/3d|gachas|vistas|chibi/combate|invocaciones/[a-z0-9-]+)/[a-z0-9_-]+[.](webp|png)$").search(limpia)!=null
 var ruta=ProjectSettings.globalize_path("res://.."+limpia if suya else "res://../lore/img/"+limpia.get_file())
 if FileAccess.file_exists(ruta):
  var img=Image.load_from_file(ruta)
  img.generate_mipmaps()
  retratos[nombre]=ImageTexture.create_from_image(img)
 return retratos.get(nombre)

# Lo que subió un DM y los retratos de los NPC no están en este equipo: se piden a la mesa y aparecen al llegar.
func pintar(foto,nombre):
 var ya=imagen_de(nombre)
 var suyo=RegEx.create_from_string("^/npc/[0-9]{1,9}[?]v=[0-9]+$").search(str(nombre))!=null
 if ya==null and (suyo or RegEx.create_from_string("^up-[0-9a-f]{24}[.](webp|png|jpg)$").search(str(nombre))) and get_parent().get("directo"):
  var r=await get_parent().directo.http(HTTPClient.METHOD_GET,nombre if suyo else "/banner/"+nombre,"",[],false)
  if r.estado==200:ya=textura(r.cuerpo)
  if ya:retratos[nombre]=ya
 if ya and is_instance_valid(foto):foto.texture=ya
 return ya!=null

static func textura(bytes,tope=1024):
 if bytes.is_empty():return null
 var img=Image.new()
 var err=ERR_INVALID_DATA
 match bytes[0]:
  82:err=img.load_webp_from_buffer(bytes)
  137:err=img.load_png_from_buffer(bytes)
  255:err=img.load_jpg_from_buffer(bytes)
 if err!=OK:return null
 var escala=float(tope)/max(img.get_width(),img.get_height())
 if escala<1.:img.resize(maxi(1,int(img.get_width()*escala)),maxi(1,int(img.get_height()*escala)),Image.INTERPOLATE_BILINEAR)
 return ImageTexture.create_from_image(img)

# Imagen de un objeto con su tono: algunos premios son el mismo dibujo en otro color.
func dibujo(nombre,lado,giro=null):
 var foto=estampa(null,Vector2(lado,lado))
 foto.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
 pintar(foto,nombre)
 if giro:
  foto.material=ShaderMaterial.new()
  foto.material.shader=preload("res://Tinte.gdshader")
  foto.material.set_shader_parameter("giro",float(giro))
 return foto

func suena(k):
 var a=get_parent().get("audio") if get_parent() else null
 if a:a.sonar(k)

func raya(alfa=.3):
 var r=ColorRect.new()
 r.color=Color(Tema.BORDE,alfa)
 r.custom_minimum_size=Vector2(0,1)
 cuerpo.add_child(r)

# ---------- cajas ----------
# Lo que «fn» escriba queda dentro de «caja».
func en(caja,fn):
 var normal=cuerpo
 cuerpo=caja
 fn.call()
 cuerpo=normal
 return caja

func vacia(caja):
 for c in caja.get_children():
  caja.remove_child(c)
  c.queue_free()

# Una zona que se desplaza por su cuenta. Al repintar la ventana, la del mismo nombre sigue por donde iba.
var rollo:ScrollContainer
var rollos={}
func rodillo(nombre=""):
 var sc=ScrollContainer.new()
 sc.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
 sc.size_flags_vertical=Control.SIZE_EXPAND_FILL
 cuerpo.add_child(sc)
 rollo=sc
 rollos[nombre]=sc
 cuerpo=VBoxContainer.new()
 cuerpo.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 cuerpo.add_theme_constant_override("separation",9)
 sc.add_child(cuerpo)

# Columnas que se reparten el ancho según su peso.
func columnas(pesos,aire=18):
 var fila=HBoxContainer.new()
 fila.size_flags_vertical=Control.SIZE_EXPAND_FILL
 fila.add_theme_constant_override("separation",aire)
 cuerpo.add_child(fila)
 return pesos.map(func(n):
  var c=VBoxContainer.new()
  c.size_flags_horizontal=Control.SIZE_EXPAND_FILL
  c.size_flags_stretch_ratio=n
  c.add_theme_constant_override("separation",9)
  fila.add_child(c)
  return c)

# Cosas seguidas que bajan de renglón cuando no caben.
func seguidas(aire=6):
 var f=HFlowContainer.new()
 for k in ["h_separation","v_separation"]:f.add_theme_constant_override(k,aire)
 cuerpo.add_child(f)
 return f

# Un recuadro con lo que «fn» escriba dentro.
func tarjeta(fn,fuerte=false,color=null,aire=11):
 var marco=PanelContainer.new()
 var s=Tema.caja(Tema.NOCHE_CLARA,Color(ORO,.65) if fuerte else Color(Tema.BORDE,.2),9,aire,0)
 # Una franja a la izquierda dice de qué familia es.
 if color:
  s.border_color=color
  s.set_border_width_all(0)
  s.border_width_left=4
 marco.add_theme_stylebox_override("panel",s)
 cuerpo.add_child(marco)
 var caja=VBoxContainer.new()
 caja.add_theme_constant_override("separation",4)
 marco.add_child(caja)
 en(caja,fn)
 return marco

# Un botón con lo que «fn» escriba dentro. Mide lo que haga falta, y nunca menos de «minimo».
func placa(pulsar,fn,elegida=false,borde=null,aire=10,minimo=Vector2.ZERO):
 var b=Button.new()
 b.pressed.connect(pulsar)
 if elegida or borde:Tema.resaltar(b,elegida,borde if borde else ORO)
 cuerpo.add_child(b)
 var marco=MarginContainer.new()
 marco.set_anchors_preset(Control.PRESET_FULL_RECT)
 for lado in ["left","right","top","bottom"]:marco.add_theme_constant_override("margin_"+lado,aire)
 b.add_child(marco)
 var caja=VBoxContainer.new()
 caja.alignment=BoxContainer.ALIGNMENT_CENTER
 caja.add_theme_constant_override("separation",3)
 marco.add_child(caja)
 en(caja,fn)
 for n in [marco]+marco.find_children("*","Control",true,false):n.mouse_filter=Control.MOUSE_FILTER_IGNORE
 var medir=func():b.custom_minimum_size=minimo.max(marco.get_combined_minimum_size())
 marco.minimum_size_changed.connect(medir)
 medir.call()
 return b

func pastillas(lista,color=MARFIL):
 var f=seguidas()
 for x in lista:
  if not x:continue
  var l=Label.new()
  l.text=str(x)
  l.add_theme_font_size_override("font_size",14)
  l.add_theme_color_override("font_color",color)
  var s=Tema.caja(Color("31263f"),Color(Tema.BORDE,.3),11,3,0)
  s.content_margin_left=10
  s.content_margin_right=10
  l.add_theme_stylebox_override("normal",s)
  f.add_child(l)

# Pestañas o filtros. Se ve cuál está puesto.
func pestanas(lista,actual,fn,letra=15):
 var f=seguidas(5)
 for k in lista:
  var b=pulsador(k,func():
   suena("click")
   fn.call(k))
  b.name="ir "+k
  b.add_theme_font_size_override("font_size",letra)
  if k==actual:
   Tema.resaltar(b)
   if primero==null:primero=b
  f.add_child(b)

func barra(parte,color,alto=7.,margen=0.):
 var b=Control.new()
 b.custom_minimum_size=Vector2(0,alto)
 b.draw.connect(func():
  var r=Rect2(margen,0,b.size.x-margen*2,alto)
  b.draw_rect(r,Color("2c2436"))
  b.draw_rect(Rect2(r.position,Vector2(r.size.x*clampf(parte,0,1),alto)),color))
 cuerpo.add_child(b)

# Una cantidad con su tope y su barra.
func medida(nombre,v,tope,color):
 var f=HBoxContainer.new()
 cuerpo.add_child(f)
 en(f,func():
  texto(nombre,15,Tema.TENUE).size_flags_horizontal=Control.SIZE_EXPAND_FILL
  texto("%s / %s"%[cantidad(v),cantidad(tope)],15,MARFIL,Tema.cifras()).autowrap_mode=TextServer.AUTOWRAP_OFF)
 barra(float(v)/maxf(1.,float(tope)),color)

# Un renglón con imagen, nombre, detalle y, si hace falta, algo a la derecha.
func renglon(img,nombre,nota="",derecha=null,giro=null,lado=44,fuerte=false):
 var marco=PanelContainer.new()
 marco.add_theme_stylebox_override("panel",Tema.caja(Tema.NOCHE_CLARA,Color(ORO,.65) if fuerte else Color(Tema.BORDE,.2),9,8,0))
 cuerpo.add_child(marco)
 var fila=HBoxContainer.new()
 fila.add_theme_constant_override("separation",12)
 marco.add_child(fila)
 if img:fila.add_child(dibujo(img,lado,giro))
 var normal=cuerpo
 cuerpo=VBoxContainer.new()
 cuerpo.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 cuerpo.size_flags_vertical=Control.SIZE_SHRINK_CENTER
 cuerpo.add_theme_constant_override("separation",2)
 fila.add_child(cuerpo)
 texto(nombre,18 if fuerte else 16,ORO if fuerte else MARFIL)
 if nota:texto(nota,14,Tema.TENUE)
 cuerpo=normal
 if derecha is String:
  var l=texto(derecha,16,ORO,Tema.cifras())
  l.reparent(fila)
  l.autowrap_mode=TextServer.AUTOWRAP_OFF
  l.size_flags_vertical=Control.SIZE_SHRINK_CENTER
 elif derecha:
  derecha.size_flags_vertical=Control.SIZE_SHRINK_CENTER
  fila.add_child(derecha)

# Un botón suelto, para ponerlo donde haga falta.
func pulsador(label,fn,vale=true):
 var b=Button.new()
 b.text=label
 b.disabled=not vale
 b.pressed.connect(fn)
 return b

func estampa(textura,lado):
 var foto=TextureRect.new()
 foto.texture=textura
 foto.custom_minimum_size=lado
 foto.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
 foto.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
 return foto

func boton(label,fn,imagen=""):
 var b=Button.new()
 b.text=label
 var icono=imagen_de(imagen)
 if icono:
  b.icon=icono
  b.add_theme_constant_override("icon_max_width",36)
  b.alignment=HORIZONTAL_ALIGNMENT_LEFT
 b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 if fn:b.pressed.connect(fn)
 cuerpo.add_child(b)
 return b

# Letra de rango de un jefe, de E a S. Cuanto más alto, más halo y más chispas. F9 la deja quieta.
const RANGOS={"S":["ffe680","ff2438",1.0],"A":["ffe0b0","ee7a1c",.75],"B":["f1d3ff","9a4be0",.55],"C":["cfe9ff","3f86d8",.4],"D":["d5f5d0","4fa05a",.25],"E":["eeeeee","8d8d96",.12]}
func rango(letra,fila):
 var r=RANGOS.get(letra,RANGOS.E)
 var mueve=0.0 if quieto.call() else 1.0
 var caja=Control.new()
 caja.custom_minimum_size=Vector2(62,58)
 caja.size_flags_vertical=Control.SIZE_SHRINK_CENTER
 caja.tooltip_text="Rango "+letra
 fila.add_child(caja)
 var color=Color(r[1])
 var luz=GradientTexture2D.new()
 luz.fill=GradientTexture2D.FILL_RADIAL
 luz.fill_from=Vector2(.5,.5)
 luz.fill_to=Vector2(1,.5)
 luz.gradient=Gradient.new()
 luz.gradient.set_color(0,Color(color,.25+.55*r[2]))
 luz.gradient.set_color(1,Color(color,0))
 var halo=TextureRect.new()
 halo.texture=luz
 halo.size=Vector2(78,78)
 halo.position=Vector2(-8,-10)
 halo.pivot_offset=halo.size/2
 halo.mouse_filter=Control.MOUSE_FILTER_IGNORE
 caja.add_child(halo)
 if mueve:
  var t=halo.create_tween().set_loops()
  t.tween_property(halo,"scale",Vector2.ONE*(1+.22*r[2]),.7).set_trans(Tween.TRANS_SINE)
  t.tween_property(halo,"scale",Vector2.ONE*.92,.7).set_trans(Tween.TRANS_SINE)
  if r[2]>.5:
   var chispas=CPUParticles2D.new()
   chispas.position=Vector2(31,46)
   chispas.amount=int(18*r[2])
   chispas.lifetime=1.1
   chispas.preprocess=1.1
   chispas.emission_shape=CPUParticles2D.EMISSION_SHAPE_RECTANGLE
   chispas.emission_rect_extents=Vector2(20,4)
   chispas.direction=Vector2.UP
   chispas.gravity=Vector2(0,-18)
   chispas.initial_velocity_min=14
   chispas.initial_velocity_max=34
   chispas.scale_amount_min=1.5
   chispas.scale_amount_max=3
   var apaga=Gradient.new()
   apaga.set_color(0,Color(r[0]))
   apaga.set_color(1,Color(color,0))
   chispas.color_ramp=apaga
   caja.add_child(chispas)
 var l=Label.new()
 l.text=letra
 l.size=Vector2(62,58)
 l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
 l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
 l.add_theme_font_size_override("font_size",46)
 l.add_theme_color_override("font_outline_color",Color("1a0a10"))
 l.add_theme_constant_override("outline_size",10)
 l.material=ShaderMaterial.new()
 l.material.shader=preload("res://Rango.gdshader")
 l.material.set_shader_parameter("arriba",Color(r[0]))
 l.material.set_shader_parameter("abajo",color)
 l.material.set_shader_parameter("fuerza",r[2])
 l.material.set_shader_parameter("movimiento",mueve)
 caja.add_child(l)
