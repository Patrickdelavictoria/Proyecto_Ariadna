extends RefCounted
# Crear el personaje, a pantalla completa: quién es, su raíz espiritual, la raza que será y sus estadísticas.
# La mesa tira cada dado y lo guarda (src/creacion.js). Aquí se ven rodar y se elige.
const Tema=preload("res://Tema.gd")
const Ficha=preload("res://panel/Ficha.gd")
const PASOS={"datos":"Quién eres","raiz":"Raíz espiritual","raza":"La raza que serás","dados":"Estadísticas"}
const ANCHO=890.      # lo que mide la parte de la derecha
const PARA={"FUE":"Pegar más fuerte","CON":"Aguantar más","AGI":"Esquivar y ser veloz","DES":"Tener puntería","INT":"Magia que daña","SAB":"Magia y voluntad","CAR":"Convencer a otros"}
const ELEMENTOS={"Fuego":"ff6a3d","Agua":"4fa8ff","Tierra":"b98552","Aire":"bfeee6","Luz":"ffe98a","Oscuridad":"7a4fc0","Metal":"b9c4d0","Madera":"8aa04a","Veneno":"9be35a","Sonido":"ff9ad5",
 "Electricidad":"ffe23d","Sangre":"d0283f","Bestia":"e08a3c","Mente":"d48bff","Inscripción":"e8d3a0","Invocación":"6fe0d0","Armamento":"9aa7b8","Constructo":"c7a06a","Artillería":"ff8f6b","Espíritu":"b8e0ff",
 "Información":"6fd0ff","Ilusión":"e6a0ff","Solar":"ffc04a","Lunar":"cfd8ff","Portal":"8a6bff","Dimensión":"6b7bff","Caos":"ff4f9a","Abismo":"5a4bb0","Glitch":"4dffd8"}
static var paso=""
static var borrador={}      # lo que se va escribiendo, aunque se repinte la ventana
static var reparto=[]       # a qué estadística va cada una de las siete tiradas
static var de_quien=""
static var tomada=-1
static var revela=Callable()

static func fondo(p,base):
 var g=GradientTexture2D.new()
 g.width=320
 g.height=180
 g.fill=GradientTexture2D.FILL_RADIAL
 g.fill_from=Vector2(.6,.36)
 g.fill_to=Vector2(1.1,1.12)
 g.gradient=Gradient.new()
 g.gradient.offsets=PackedFloat32Array([0,.5,1])
 g.gradient.colors=PackedColorArray([Color("32264a"),Color("1c142a"),Color("0c0914")])
 var s=StyleBoxTexture.new()
 s.texture=g
 s.content_margin_left=46
 s.content_margin_right=46
 s.content_margin_top=34
 s.content_margin_bottom=28
 base.add_theme_stylebox_override("panel",s)
 if p.quieto.call():return
 var motas=CPUParticles2D.new()
 motas.position=Vector2(640,740)
 motas.amount=46
 motas.lifetime=15.
 motas.preprocess=15.
 motas.emission_shape=CPUParticles2D.EMISSION_SHAPE_RECTANGLE
 motas.emission_rect_extents=Vector2(660,20)
 motas.direction=Vector2.UP
 motas.spread=14.
 motas.gravity=Vector2.ZERO
 motas.initial_velocity_min=16
 motas.initial_velocity_max=54
 motas.scale_amount_min=.8
 motas.scale_amount_max=2.4
 motas.color_ramp=Gradient.new()
 motas.color_ramp.offsets=PackedFloat32Array([0,.25,.7,1])
 motas.color_ramp.colors=PackedColorArray([Color(Tema.ORO,0),Color(Tema.ORO,.4),Color(Tema.ORO,.25),Color(Tema.ORO,0)])
 base.add_child(motas)

static func indice(k):return PASOS.keys().find(k)
# El primero que falta.
static func falta(d):
 var c=d.creacion
 return "datos" if not c.get("datos") else "raiz" if not c.get("raiz") else "raza" if not d.elegida else "dados"

static func pintar(p,d):
 var toca=falta(d)
 if paso=="" or d.recien=="datos" or indice(paso)>indice(toca):paso=toca
 var cols=p.columnas([.225,.775],42)
 # Los pasos de la izquierda no cuentan lo que salió hasta que los dados se paran.
 var calla=paso=="raiz" and d.recien=="raiz" and not p.quieto.call()
 p.en(cols[0],func():lado(p,d,"raiz" if calla else toca))
 revela=func():
  if calla:p.en(cols[0],func():
   p.vacia(cols[0])
   lado(p,d,toca))
 p.en(cols[1],func():{"datos":datos,"raiz":raiz,"raza":raza,"dados":dados}[paso].call(p,d))

static func repintar(p):
 p.datos.recien=""
 p.suena("click")
 p.mostrar(p.datos)

static func ir(p,k):
 paso=k
 repintar(p)

static func pide(p,cual,extra={}):p.pedido.emit({"accion":"crear","paso":cual}.merged(extra))

static func hueco(p):
 var c=Control.new()
 c.size_flags_vertical=Control.SIZE_EXPAND_FILL
 p.cuerpo.add_child(c)

static func lado(p,d,toca):
 p.texto("ARIADNA",14,Tema.ORO_SUAVE,Tema.cifras())
 p.texto("Tu personaje",31,Tema.ORO,Tema.titulo())
 p.texto("Todos llegan a los Backrooms siendo humanos, de nivel 0 y con una mochila.",16,Tema.TENUE)
 var raza_=Ficha.de_id(d.razas,d.elegida)
 var lleva={"datos":"%s, %d cm y %d kg"%[d.datos.name,d.datos.altura,d.datos.peso] if d.creacion.get("datos") else "","raiz":d.raiz if d.creacion.get("raiz") else "","raza":raza_.name if raza_ else "","dados":""}
 for k in PASOS:
  var i=indice(k)
  var hecho=i<indice(toca)
  if not hecho and i>=indice(toca):lleva[k]=""
  var b=p.placa(func():ir(p,k),func():
   p.texto(("✓   " if hecho else "%d   "%(i+1))+PASOS[k],17,Tema.ORO if hecho or paso==k else Tema.MARFIL if i==indice(toca) else Color(Tema.TENUE,.6))
   if lleva[k]:p.texto(lleva[k],14,Tema.TENUE)
  ,paso==k)
  b.name="paso "+k
  b.disabled=i>indice(toca)
 hueco(p)
 p.texto("Tus tiradas quedan guardadas: puedes salir y volver.",14,Tema.TENUE)

static func cabeza(p,titulo,nota):
 p.texto(titulo,29,Tema.ORO,Tema.titulo())
 p.texto(nota,17,Tema.TENUE)

# Lo que contesta la mesa y el botón para seguir, siempre abajo.
static func pie(p,label="",fn=null):
 hueco(p)
 p.aviso=p.texto("",16,Tema.PELIGRO)
 if not label:return
 var b=p.boton(label,fn)
 Tema.resaltar(b)
 p.primero=b

# ---------- 1 · quién es ----------
static func datos(p,d):
 cabeza(p,"¿Quién eres?","Antes de caer aquí tenías un nombre, un cuerpo y una vida.")
 if borrador.get("de")!=str(d.datos):
  borrador=d.datos.duplicate()
  borrador.merge({"de":str(d.datos),"name":str(d.datos.name) if d.datos.name else "","altura":int(d.datos.altura) if d.datos.altura else 170,"peso":int(d.datos.peso) if d.datos.peso else 65,"desc":str(d.datos.desc) if d.datos.desc else ""},true)
 var cols=p.columnas([.56,.44],38)
 var silueta=Silueta.new()
 silueta.quien=borrador
 silueta.size_flags_vertical=Control.SIZE_EXPAND_FILL
 cols[1].add_child(silueta)
 p.en(cols[0],func():
  p.texto("Nombre",15,Tema.TENUE)
  var nombre=LineEdit.new()
  nombre.name="Nombre"
  nombre.max_length=48
  nombre.text=borrador.name
  nombre.placeholder_text="Como te llamarán los demás"
  nombre.add_theme_font_size_override("font_size",20)
  nombre.text_changed.connect(func(t):borrador.name=t)
  p.cuerpo.add_child(nombre)
  deslizador(p,"Altura","cm",50,300,"altura",silueta)
  deslizador(p,"Peso","kg",10,400,"peso",silueta)
  p.texto("Quién eras antes de llegar (opcional)",15,Tema.TENUE)
  var historia=TextEdit.new()
  historia.name="Historia"
  historia.text=borrador.desc
  historia.placeholder_text="A qué te dedicabas, a quién dejaste, qué recuerdas de la caída…"
  historia.wrap_mode=TextEdit.LINE_WRAPPING_BOUNDARY
  historia.size_flags_vertical=Control.SIZE_EXPAND_FILL
  historia.custom_minimum_size=Vector2(0,110)
  historia.text_changed.connect(func():borrador.desc=historia.text)
  p.cuerpo.add_child(historia)
  p.aviso=p.texto("",16,Tema.PELIGRO)
  var b=p.boton("Guardar y seguir",func():
   if borrador.name.strip_edges():pide(p,"datos",{"name":borrador.name,"altura":borrador.altura,"peso":borrador.peso,"desc":borrador.desc.left(2000)})
   else:
    p.avisa("Escribe el nombre de tu personaje.")
    nombre.grab_focus())
  Tema.resaltar(b)
  p.primero=b if borrador.name else nombre)

# Se arrastra o se escribe.
static func deslizador(p,nombre,unidad,minimo,maximo,k,silueta):
 var f=HBoxContainer.new()
 f.add_theme_constant_override("separation",8)
 p.cuerpo.add_child(f)
 var campo=LineEdit.new()
 var s=HSlider.new()
 p.en(f,func():
  var l=p.texto(nombre,15,Tema.TENUE)
  l.size_flags_horizontal=Control.SIZE_EXPAND_FILL
  l.size_flags_vertical=Control.SIZE_SHRINK_CENTER
  campo.name=nombre
  campo.text=str(borrador[k])
  campo.max_length=3
  campo.alignment=HORIZONTAL_ALIGNMENT_CENTER
  campo.custom_minimum_size.x=74
  f.add_child(campo)
  l=p.texto(unidad,15,Tema.TENUE)
  l.custom_minimum_size.x=22
  l.autowrap_mode=TextServer.AUTOWRAP_OFF
  l.size_flags_vertical=Control.SIZE_SHRINK_CENTER)
 s.name=nombre+" deslizador"
 s.min_value=minimo
 s.max_value=maximo
 s.value=borrador[k]
 s.custom_minimum_size.y=22
 p.cuerpo.add_child(s)
 s.value_changed.connect(func(v):
  borrador[k]=int(v)
  if not campo.has_focus():campo.text=str(int(v))
  silueta.queue_redraw())
 campo.text_changed.connect(func(t):
  if int(t)>=minimo and int(t)<=maximo:s.value=int(t))
 campo.focus_exited.connect(func():campo.text=str(borrador[k]))

# Su talla junto a una puerta de 2,10 m.
class Silueta extends Control:
 var quien={}
 func _ready():
  custom_minimum_size=Vector2(300,380)
  resized.connect(queue_redraw)
 # De una redondez a otra, como un hueso con su carne.
 func tramo(a,ra,b,rb,color):
  var n=(b-a).orthogonal().normalized()
  draw_colored_polygon(PackedVector2Array([a+n*ra,b+n*rb,b-n*rb,a-n*ra]),color)
  for s in [-1.,1.]:draw_line(a+n*ra*s,b+n*rb*s,color,1.,true)
  draw_circle(a,ra,color,true,-1.,true)
  draw_circle(b,rb,color,true,-1.,true)
 # Cada parte: dónde empieza, cuánto mide ahí, dónde acaba y cuánto mide. En partes de su altura, desde el suelo.
 const CUERPO=[[.0,.87,.027,.0,.82,.03],[.03,.83,.026,.098,.797,.032],[.048,.765,.058,.036,.65,.05],[.036,.65,.05,.044,.53,.05],[.0,.74,.06,.0,.54,.06],
  [.11,.79,.029,.138,.635,.021],[.138,.635,.021,.156,.49,.0145],[.156,.485,.017,.156,.447,.011],
  [.05,.5,.049,.053,.29,.0305],[.053,.29,.0305,.056,.21,.033],[.056,.21,.033,.056,.06,.0185],[.058,.026,.02,.078,.014,.0135]]
 func persona(x,suelo,h,g,color,borde):
  for c in CUERPO:
   # Lo que engorda es sobre todo el tronco.
   var e=g if c[1]>.5 and c[0]<.1 else lerpf(1.,g,.75)
   for s in [-1.,1.]:tramo(Vector2(x+c[0]*g*s*h,suelo-c[1]*h),c[2]*e*h+borde,Vector2(x+c[3]*g*s*h,suelo-c[4]*h),c[5]*e*h+borde,color)
  if g>1.15:draw_circle(Vector2(x,suelo-.6*h),(.055+.05*(g-.8))*g*h+borde,color,true,-1.,true)
  # Cuanto más bajo, más grande se le ve la cabeza.
  var k=.064*clampf(pow(170./quien.altura,.7),.92,1.7)*h
  tramo(Vector2(x,suelo-h+k*.8),k*.8+borde,Vector2(x,suelo-h+k*1.5),k*.6+borde,color)
 func _draw():
  var suelo=size.y-34.
  var e=(suelo-10.)/305.            # píxeles por centímetro
  var x=size.x*.5
  draw_rect(Rect2(0,0,size.x,suelo),Color("2a2038"))
  draw_rect(Rect2(0,suelo,size.x,34),Color("171020"))
  # El papel pintado de siempre.
  for i in int(size.x/22.)+1:draw_line(Vector2(i*22,0),Vector2(i*22,suelo),Color("33284299"),1.)
  for m in [100,200,300]:
   draw_dashed_line(Vector2(0,suelo-m*e),Vector2(size.x,suelo-m*e),Color(Tema.TENUE,.22),1.,5.)
   draw_string(Tema.cifras(),Vector2(8,suelo-m*e-5),"%d m"%(m/100),HORIZONTAL_ALIGNMENT_LEFT,-1,13,Color(Tema.TENUE,.7))
  var puerta=Rect2(x-52*e,suelo-210*e,104*e,210*e)
  for i in 5:draw_rect(puerta.grow(5.+i*7.),Color(1,.88,.5,.035))
  draw_rect(puerta.grow_individual(7,7,7,0),Color("6e5639"))
  draw_rect(puerta,Color("e9cd7d"))
  draw_rect(Rect2(puerta.position,Vector2(puerta.size.x,puerta.size.y*.45)),Color(1,.95,.72,.35))
  draw_colored_polygon(PackedVector2Array([Vector2(x-52*e,suelo),Vector2(x+52*e,suelo),Vector2(x+92*e,size.y),Vector2(x-92*e,size.y)]),Color(1,.88,.5,.22))
  var h=quien.altura*e
  var ancho=clampf(sqrt(quien.peso/pow(quien.altura/100.,2)/21.5),.7,1.9)
  persona(x,suelo,h,ancho,Color(Tema.ORO,.95),1.7)
  persona(x,suelo,h,ancho,Color("1d1528"),0.)
  var alto=suelo-h
  draw_dashed_line(Vector2(x,alto),Vector2(size.x-66,alto),Tema.ORO,1.5,6.)
  draw_string(Tema.cifras(),Vector2(size.x-62,alto+5),"%.2f m"%(quien.altura/100.),HORIZONTAL_ALIGNMENT_LEFT,-1,16,Tema.ORO)

# ---------- 2 · raíz espiritual ----------
static func raiz(p,d):
 var c=d.creacion
 if not c.get("raiz"):
  cabeza(p,"Tu raíz espiritual","Es tu talento innato: las habilidades que coincidan con ella rinden el doble. Solo se tira una vez.")
  p.bandeja({"lados":100,"caja":Vector2(ANCHO,132)})
  var cols=p.columnas([1.,1.,1.],14)
  var tablas=[["TIPO DE RAÍZ",d.porcentajes.raiz],["AFINIDAD",d.porcentajes.afinidad],["SI SALE ESPECIAL",d.porcentajes.especial]]
  for i in 3:
   p.en(cols[i],func():
    p.texto(tablas[i][0],14,Tema.ORO)
    for x in tablas[i][1]:probabilidad(p,x))
  pie(p,"Tirar mi raíz",func():pide(p,"raiz"))
  return
 var r=c.raiz
 var nula=r.elementos.is_empty()
 cabeza(p,"Tu raíz espiritual","Las habilidades que coincidan con ella rinden el doble.")
 var cols=p.columnas([.36,.64],18)
 var abajo=p.cuerpo
 var salio=c.get("dadosRaiz") if c.get("dadosRaiz") else []
 var tira=func(k,valores,ancho):return {"id":"raiz-%s-%s"%[d.rev,k],"lados":100,"valores":valores,"nueva":d.recien=="raiz","caja":Vector2(ancho,176)}
 var tipo=func():
  centrado(p.texto(r.tipo,40,Tema.ORO,Tema.titulo()))
  centrado(p.texto("Sin afinidad: rinde el doble lo que no tenga elemento." if nula else "Una afinidad" if r.elementos.size()==1 else "%d afinidades"%r.elementos.size(),17,Tema.TENUE))
 var seguir=func():
  revela.call()
  p.en(abajo,func():pie(p,"Seguir",func():ir(p,"raza")))
 var gemas=func():
  var f=HBoxContainer.new()
  f.alignment=BoxContainer.ALIGNMENT_CENTER
  f.add_theme_constant_override("separation",16)
  p.cuerpo.add_child(f)
  for i in r.elementos.size():gema(p,f,r.elementos[i],salio[i+1] if salio.size()>i+1 else null,132 if r.elementos.size()<4 else 84)
  seguir.call()
 var afines=func():
  p.en(cols[1],func():
   if nula:seguir.call()
   elif salio.size()>1:p.bandeja(tira.call("afinidad",salio.slice(1),ANCHO*.62),gemas)
   else:gemas.call())
 # Primero cae el del tipo. Los de las afinidades se tiran después.
 var va={}
 p.en(cols[0],func():
  if salio.size():va.dado=p.bandeja(tira.call("tipo",salio.slice(0,1),ANCHO*.35),tipo)
  else:tipo.call())
 if va.has("dado") and va.dado.rodando:va.dado.caen.connect(afines)
 else:afines.call()

static func centrado(l):l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER

static func probabilidad(p,x):
 var f=HBoxContainer.new()
 f.add_theme_constant_override("separation",10)
 p.cuerpo.add_child(f)
 p.en(f,func():
  var l=p.texto(p.cantidad(x[1])+" %",15,Tema.ORO,Tema.cifras())
  l.custom_minimum_size.x=44
  l.autowrap_mode=TextServer.AUTOWRAP_OFF
  l.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
  p.texto(x[0]+(":  "+", ".join(x[2]) if x.size()>2 and x[2].size() else ""),15).size_flags_horizontal=Control.SIZE_EXPAND_FILL)

static func gema(p,fila,nombre,dado,lado_):
 var col=VBoxContainer.new()
 col.custom_minimum_size.x=lado_
 fila.add_child(col)
 p.en(col,func():
  var g=Gema.new()
  g.color=Color(ELEMENTOS.get(nombre,"c58fff"))
  g.custom_minimum_size=Vector2(lado_,lado_)
  col.add_child(g)
  centrado(p.texto(nombre,16 if lado_<100 else 20,g.color.lightened(.3)))
  if dado!=null:centrado(p.texto(p.cantidad(dado),14,Tema.TENUE,Tema.cifras())))

class Gema extends Control:
 var color=Color.WHITE
 func _draw():
  var c=size/2.
  var r=minf(size.x,size.y)*.4
  for i in 5:draw_circle(c,r*(1.02+i*.09),Color(color,.085),true,-1.,true)
  var fuera=[]
  var dentro=[]
  for i in 6:
   var a=Vector2.from_angle(-PI/2+i*TAU/6)
   fuera.append(c+a*r)
   dentro.append(c+a*r*.54)
  for i in 6:
   # La luz le llega de arriba a la izquierda.
   var luz=[-.08,-.28,-.42,-.3,-.05,.28][i]
   draw_colored_polygon(PackedVector2Array([fuera[i],fuera[(i+1)%6],dentro[(i+1)%6],dentro[i]]),color.lightened(luz) if luz>0 else color.darkened(-luz))
  draw_colored_polygon(PackedVector2Array(dentro),color.lightened(.32))
  draw_polyline(PackedVector2Array(fuera+[fuera[0]]),Color(1,1,1,.4),1.3,true)

# ---------- 3 · la raza que será ----------
static func raza(p,d):
 var c=d.creacion
 if not c.get("razas"):
  cabeza(p,"La raza que serás","Cinco tiradas entre las 50 razas y te quedas con una. Seguirás siendo humano hasta que consigas y comas la Manzana de las Esencias Raciales.")
  hueco(p)
  p.bandeja({"lados":50,"cantidad":5,"caja":Vector2(ANCHO,190),"llena":true})
  pie(p,"Tirar mis cinco opciones",func():pide(p,"razas"))
  return
 cabeza(p,"La raza que serás","Elige una. Serás humano hasta que comas la Manzana de las Esencias Raciales. Puedes cambiar hasta terminar tu personaje.")
 var suyas=c.razas.map(func(id):return Ficha.de_id(d.razas,id))
 # El número de la raza es el que salió en el dado.
 p.bandeja({"id":"razas-%s"%d.rev,"lados":50,"valores":c.razas.map(func(id):return int(id.get_slice("_",1))),"nueva":d.recien=="razas","caja":Vector2(ANCHO,150),"llena":true},func():
  Ficha.cartas(p,suyas,d.elegida,func(r):return "Elegida" if r.id==d.elegida else "Elegir",func(r):pide(p,"elegir",{"race":r.id}),128))
 pie(p,"Seguir" if d.elegida else "",func():ir(p,"dados"))

# ---------- 4 · estadísticas ----------
static func dados(p,d):
 var c=d.creacion
 if not c.get("dados"):
  cabeza(p,"Tus estadísticas","Siete tiradas de tres dados. Después repartes los resultados como quieras.")
  hueco(p)
  p.bandeja({"lados":6,"cantidad":21,"caja":Vector2(ANCHO,240),"llena":true})
  pie(p,"Tirar 7 × 3d6",func():pide(p,"dados"))
  return
 cabeza(p,"Tus estadísticas","Toca una y luego otra para cambiarlas de sitio.")
 if de_quien!=str(d.datos.name)+str(c.dados):
  de_quien=str(d.datos.name)+str(c.dados)
  reparto=Ficha.STATS.keys()
  tomada=-1
 var zona=VBoxContainer.new()
 zona.size_flags_vertical=Control.SIZE_EXPAND_FILL
 zona.add_theme_constant_override("separation",9)
 var ver=func():
  p.cuerpo.add_child(zona)
  p.en(zona,func():repartir(p,d,zona))
 if not c.get("tiradas"):
  ver.call()
  return
 # Una columna por tirada: los tres dados quedan encima de lo que suman.
 var valores=[]
 for i in 3:
  for t in c.tiradas:valores.append(int(t[i]))
 var caja=p.bandeja({"id":"stats-%s"%d.rev,"lados":6,"valores":valores,"nueva":d.recien=="dados","caja":Vector2(ANCHO,196),"llena":true},ver)
 zona.get_parent().size_flags_vertical=Control.SIZE_EXPAND_FILL

static func repartir(p,d,zona):
 p.vacia(zona)
 var cols=p.columnas([1.,1.,1.,1.,1.,1.,1.],8)
 cols[0].get_parent().size_flags_vertical=Control.SIZE_FILL
 for j in 7:
  p.en(cols[j],func():
   centrado(p.texto(p.cantidad(d.creacion.dados[j]),30,Tema.ORO,Tema.titulo()))
   var b=p.placa(func():
    if tomada<0 or tomada==j:tomada=j if tomada<0 else -1
    else:
     var t=reparto[j]
     reparto[j]=reparto[tomada]
     reparto[tomada]=t
     tomada=-1
    p.suena("click")
    p.en(zona,func():repartir(p,d,zona))
    var va=zona.find_child("tirada %d"%j,true,false)
    if va:va.grab_focus()
   ,func():
    centrado(p.texto(Ficha.STATS[reparto[j]],15,Tema.MARFIL,Tema.negrita()))
    centrado(p.texto(PARA[reparto[j]],13,Tema.TENUE))
   ,tomada==j,null,8,Vector2(0,84))
   b.name="tirada %d"%j)
 p.texto("ASÍ EMPEZARÁS",14,Tema.ORO)
 var r=resultado(d)
 var fila=p.columnas(r.map(func(_x):return 1.),6)
 fila[0].get_parent().size_flags_vertical=Control.SIZE_FILL
 for i in r.size():
  p.en(fila[i],func():
   var l=p.texto(r[i][0],12,Tema.TENUE)
   centrado(l)
   l.custom_minimum_size.y=32
   l.vertical_alignment=VERTICAL_ALIGNMENT_BOTTOM
   centrado(p.texto(p.cantidad(r[i][1]),21,Tema.MARFIL,Tema.cifras())))
 hueco(p)
 p.aviso=p.texto("",16,Tema.PELIGRO)
 p.confirmar("Terminar mi personaje","¿Terminar? Después ya no podrás cambiar el reparto.","Todavía no","Sí, terminar",func():
  var stats={}
  for j in 7:stats[reparto[j]]=int(d.creacion.dados[j])
  pide(p,"repartir",{"stats":stats}))

# Lo que darán esos números, con las mismas ecuaciones de la mesa. Una que Godot no sepa leer no se enseña.
static func resultado(d):
 var valores=[0]
 for k in Ficha.STATS:valores.append(float(d.creacion.dados[reparto.find(k)]))
 var r=[]
 for k in Ficha.DERIVADAS:
  if k in ["PA","PM","HAB"] or not d.formulas.has(k):continue
  var x=Expression.new()
  if x.parse(str(d.formulas[k]),PackedStringArray(["NIVEL"]+Ficha.STATS.keys()))!=OK:continue
  var n=x.execute(valores,null,false)
  if not x.has_execute_failed():r.append([Ficha.DERIVADAS[k],snappedf(float(n),.01)])
 return r
