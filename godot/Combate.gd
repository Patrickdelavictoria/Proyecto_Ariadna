extends "res://Lienzo.gd"
# La pelea de quien juega: el orden de turnos, de quién es el momento, sus habilidades y lo que cada una le deja hacer.
# El tablero queda a la vista y ahí se juega: se toca a un rival o una casilla. Aquí se elige y se pide; qué se puede y qué
# pasa lo decide la mesa. Es public/battle.js para Godot.
signal pedido(datos)
const Golpes=preload("res://Golpes.gd")
const Ficha=preload("res://panel/Ficha.gd")
const TONO={"mio":Color("7fe3a0"),"rival":Color("ff8f82"),"aliado":Color("8fc7ff"),"decide":Color("ffcf5e"),"espera":Color("d9cfbd")}
const HABILIDADES=Rect2(282,578,666,124)
const MIA=Rect2(20,578,250,124)       # la ficha, que dibuja Lobby.gd
const CABEN=7                         # cuántos salen en la fila de turnos
const AZUL=Color("2d8cff")
const VERDE=Color("58e07c")
const ROJO=Color("ff4a3d")

var j
var f=null               # la pelea tal como la mandó la mesa
var yo=null              # el luchador de quien juega
var elegida=-1           # la habilidad armada. Con -1, la que más convenga
var mirada=-1            # una que ahora no se puede usar, pero se está leyendo
var objetivo=""          # a quién se apunta
var marcados=[]          # entre quiénes se reparten los golpes
var gastos={}            # cuánto gastar en las habilidades que lo dejan elegir
var esquiva=""           # en una ronda declarada, qué hacer si le atacan
var dudando=false        # se le pregunta si de verdad quiere huir
var enviada=-99.         # cuándo salió la última jugada: hasta que la mesa contesta no sale otra
var celdas=[]            # a dónde puede ir, por número de casilla
var marcas=[]            # lo que se pinta en el suelo (Escenario.marcar)
var base:Control
var lider:Control        # la barra del jefe, que no se rehace en cada golpe
var jefe=""
var macizos=[]           # recuadros que se quedan con el toque
var tranquila=true       # ya se vieron todos los golpes
var contado=[]           # lo último del registro, cuando ya se vio pasar

func _ready():
 layer=6
 base=capa()
 lider=capa()
 hide()

func capa():
 var c=Control.new()
 c.size=Vector2(1280,720)
 c.mouse_filter=Control.MOUSE_FILTER_IGNORE
 c.theme=Tema.tema()
 add_child(c)
 return c

# ---------- lo que se sabe ----------
static func num(v):return float(v) if v is float or v is int else 0.
static func vivo(x):return x!=null and not x.dead and not x.fled

func luchador(fid):
 for x in f.fighters:
  if x.fid==fid:return x
 return null

func en_combate():return f!=null and f.status=="combat"
func rival(x):return yo!=null and x.side!=yo.side

# La mesa resuelve de golpe lo que en pantalla tarda en verse. Mientras aún actúa otro, el momento es suyo: quién es.
func viendo():
 if f==null or yo==null:return null
 if j.golpes.actual!=null and ajeno(j.golpes.actual.e)!=null:return ajeno(j.golpes.actual.e)
 for e in j.golpes.cola:
  if ajeno(e)!=null:return ajeno(e)
 return null
func ajeno(e):
 var x=luchador(e.get("from")) if e.get("from")!=null else null
 return x if x!=null and x.fid!=yo.fid else null

# Quien juega, si ahora puede hacer algo.
func actor():
 if not en_combate() or not vivo(yo) or f.get("pending")!=null or viendo()!=null:return null
 return yo if f.mode=="declarada" or f.turn==yo.fid else null

# A quién se señala: quien actúa en pantalla, quien tiene que decidir o quien tiene el turno.
func senalado():
 var v=viendo()
 return v if v!=null else luchador(f.pending.tgt if f.get("pending")!=null else f.turn)

# Por qué ahora no puede hacer nada.
func espera():
 var d=f.get("pending")
 var v=viendo()
 if not vivo(yo):return "Estás fuera de combate."
 if v!=null:return "Todavía actúa %s."%v.name
 if d!=null:return "Decide antes cómo recibes el ataque." if d.mine else "Falta que alguien decida cómo recibe el ataque."
 return "Espera tu turno."

func habilidades():
 return yo.abilities.filter(func(a):return a.tipo!="pasiva") if yo!=null and yo.has("abilities") else []

# La armada, si se puede usar. Si no, la primera que alcance a un rival.
func habilidad():
 var lista=habilidades()
 for a in lista:
  if int(a.i)==elegida and (a.usable or actor()==null):return a
 var pegan=lista.filter(func(a):return a.usable and a.get("lado")=="enemigo" and a.tipo!="invocacion")
 for a in pegan:
  if a.get("reach"):return a
 return pegan[0] if pegan else null

# La que se enseña: la que se está leyendo o, si no, la armada.
func leida():
 for a in habilidades():
  if int(a.i)==mirada:return a
 return habilidad()

# Las que no apuntan a nadie en concreto se usan con el botón.
static func directa(a):return a.get("lado")=="yo" or a.get("objetivo") in ["todos","fila","aleatorio","cruz"]
func encaja(a,x):
 var lado=a.get("lado")
 if lado=="yo":return x.fid==yo.fid
 return lado=="cualquiera" or (lado=="aliado")==(x.side==yo.side)

# A quiénes llega, de más cerca a más lejos. En una ronda declarada el alcance lo mira la mesa al resolverla.
func blancos(a):
 var r=f.fighters.filter(func(x):return vivo(x) and encaja(a,x) and (f.mode=="declarada" or a.get("reach")==null or x.fid in a.reach))
 var lejos={}
 for x in r:
  var d=sitio(x)
  lejos[x.fid]=(d-sitio(yo)).length()+(0. if a.get("targets")==null or x.fid in a.targets else 100.) if d!=null and sitio(yo)!=null else 999.
 r.sort_custom(func(x,y):return lejos[x.fid]<lejos[y.fid])
 return r

func ficha_de(x):
 var id=j.golpes.token_de(x.fid)
 if id=="yo":return j.estado
 for t in j.estado.get("actores",[]):
  if t.id==id:return t
 return null

# En qué casilla está, y cuánto ocupa a cada lado.
func sitio(x):
 var t=ficha_de(x)
 return Vector2(t.x,t.y) if t!=null and t.has("x") else null
func radio(x):
 var t=ficha_de(x)
 return float(t.get("radio",0)) if t!=null and t.has("tipo") else 0.

# ---------- lo que manda la mesa ----------
func recibir(d):
 enviada=-99.
 var antes=f
 f=d if d.get("fighters") else null
 yo=null
 if f!=null:
  for x in f.fighters:
   if x.seat!=null and int(x.seat)==int(f.seat):yo=x
 if f==null or yo==null:
  f=null
  armar()
  return
 if antes==null or antes.id!=f.id:
  elegida=-1
  objetivo=""
  gastos={}
  esquiva=""
  llamado=""
  por_decir=[]
  contado=[]
  vista=false
  acabo=-1.
  soltada=false
  # La que empieza estando ya en el nivel se presenta. La que se encuentra al entrar, no.
  if f.status=="combat" and str(j.golpes.estrena)==str(f.id):
   por_decir=[[str(f.name),"Contra "+junta(contados(f.fighters.filter(rival).map(func(x):return x.name))),Tema.ORO,"aviso"]]
 if antes==null or antes.id!=f.id or antes.turn!=f.turn or antes.round!=f.round:
  marcados=[]
  mirada=-1
  dudando=false
 if f.status=="combat":vista=true
 marcados=marcados.filter(func(k):return vivo(luchador(k)))
 llamar()
 armar()

static func junta(l):
 if l.size()>4:return ", ".join(l.slice(0,3))+" y %d más"%(l.size()-3)
 return ", ".join(l.slice(0,-1))+" y "+l[-1] if l.size()>1 else l[0] if l else "nadie"

# Los nombres repetidos se cuentan: «Pudercerdo ×2».
static func contados(l):
 var n={}
 for x in l:n[x]=n.get(x,0)+1
 return n.keys().map(func(k):return k if n[k]==1 else "%s ×%d"%[k,n[k]])

# La mesa no aceptó la jugada.
func fallo():enviada=-99.
func esperando():return j.reloj-enviada<6.

func manda(op,extra={}):
 if esperando() or f==null:return
 enviada=j.reloj
 pedido.emit({"accion":op,"fight":f.id,"rev":f.rev}.merged(extra))

# De quién es el momento, dicho sin rodeos: [clave, tono, título, detalle].
func momento():
 if not en_combate() or yo==null:return null
 var otro=viendo()
 if otro!=null:
  if f.mode=="declarada":return ["v%d"%f.round,"espera","Se resuelve la ronda",""]
  return ["v%s%d"%[otro.fid,f.round],"rival" if rival(otro) else "aliado",("Turno enemigo:  " if rival(otro) else "Turno aliado:  ")+otro.name,""]
 var p=f.get("pending")
 if p!=null:
  var quien=luchador(p.atk)
  var a_quien=luchador(p.tgt)
  var clave="d%s%s%d"%[p.atk,p.tgt,f.round]
  if p.mine:return [clave,"decide","¡Te atacan!","%s usa %s"%[quien.name if quien else "Alguien",p.ab]]
  return [clave,"espera","Esperando a "+(str(a_quien.name) if a_quien else "alguien"),"Decide cómo recibe el ataque de "+(str(quien.name) if quien else "su rival")]
 if f.mode=="declarada":
  if not vivo(yo):return ["e%d"%f.round,"espera","Estás fuera de combate","Espera a que tu DM resuelva la ronda"]
  if yo.fid in f.declared:return ["e%d"%f.round,"espera","Ya elegiste","Espera a que tu DM resuelva la ronda"]
  return ["m%d"%f.round,"mio","Elige tu acción","Todos actúan a la vez"]
 var cur=luchador(f.turn)
 if cur==null:return null
 var clave="%d/%s"%[f.round,cur.fid]
 if cur.fid==yo.fid:return [clave,"mio","Es tu turno",""]
 var falta_="Estás fuera de combate"
 if vivo(yo):
  var turnos=f.order.filter(func(k):return vivo(luchador(k)))
  var n=posmod(turnos.find(yo.fid)-turnos.find(cur.fid),maxi(1,turnos.size()))
  falta_="Después te toca a ti" if n==1 else "Faltan %d turnos para el tuyo"%n
 return [clave,"rival" if rival(cur) else "aliado",("Turno enemigo:  " if rival(cur) else "Turno aliado:  ")+cur.name,falta_]

# Con una ventana abierta la pelea no se ve: lo que no puede esperar se dice aparte.
func recado():
 var m=momento()
 if m==null or not m[1] in ["mio","decide"]:return ""
 return "¡Te atacan!   Cierra la ventana para decidir" if m[1]=="decide" else m[2]

# A quién se tiene delante cuando nadie ha elegido.
func apuntar():
 var a=habilidad()
 if actor()==null or a==null or directa(a) or a.get("reparte") or a.get("spots"):
  objetivo=""
  return
 var l=blancos(a).map(func(x):return x.fid)
 if not objetivo in l:objetivo=l[0] if l else ""

# ---------- la pantalla ----------
func armar():
 var bajado=rollos.habilidades.scroll_vertical if rollos.has("habilidades") and is_instance_valid(rollos.habilidades) else 0
 vacia(base)
 rollos={}
 macizos=[]
 celdas=[]
 marcas=[]
 mandar_jefe()
 if f==null:return
 celdas=yo.cells.map(func(c):return int(c)) if actor()!=null and yo.get("cells") else []
 if j.golpes.quietos():contado=f.log.slice(-3).map(func(l):return renglones(breve(l.text),242,13))
 apuntar()
 fila()
 if en_combate() and vivo(yo):
  if f.get("pending")!=null and f.pending.mine and viendo()==null:decision()
  else:
   puntos()
   mano()
   mandos()
 for b in base.find_children("*","BaseButton",true,false)+base.find_children("*","Slider",true,false):b.focus_mode=Control.FOCUS_NONE
 marcas=suelo()
 if bajado:
  await get_tree().process_frame
  if rollos.has("habilidades") and is_instance_valid(rollos.habilidades):rollos.habilidades.scroll_vertical=bajado

# Las posiciones cambiaron sin que cambiara la pelea.
func remarcar():
 if f!=null:marcas=suelo()

# Un sitio fijo de la pantalla. Lo que se escriba dentro se apila; con «abajo» crece hacia arriba.
func hueco(r:Rect2,abajo=false,aire=6):
 var c=VBoxContainer.new()
 c.position=r.position
 c.size=r.size
 c.mouse_filter=Control.MOUSE_FILTER_IGNORE
 c.add_theme_constant_override("separation",aire)
 if abajo:c.alignment=BoxContainer.ALIGNMENT_END
 base.add_child(c)
 cuerpo=c
 return c

func en_fila(aire=6):
 var c=HBoxContainer.new()
 c.add_theme_constant_override("separation",aire)
 c.mouse_filter=Control.MOUSE_FILTER_IGNORE
 cuerpo.add_child(c)
 return c

# Botón con su tecla escrita.
func con_tecla(letra,label,fn,vale=true,fuerte=false,alto=40,ancho=0.):
 var largo=label.length()>22 and ancho==0.
 var b=placa(fn,func():
  var c=en_fila(9)
  c.alignment=BoxContainer.ALIGNMENT_CENTER
  if letra:c.add_child(tecla(letra))
  en(c,func():
   var l=texto(label,17 if fuerte else 15,(Color("1a1226") if fuerte else MARFIL) if vale else Color(Tema.TENUE,.6),Tema.negrita() if fuerte else Tema.texto())
   l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
   l.max_lines_visible=2
   l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART if largo else TextServer.AUTOWRAP_OFF
   if largo:l.size_flags_horizontal=Control.SIZE_EXPAND_FILL)
 ,false,null,6,Vector2(ancho,alto))
 b.name=label
 b.disabled=not vale
 b.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 if fuerte and vale:
  for k in ["normal","hover","pressed"]:b.add_theme_stylebox_override(k,Tema.caja({"normal":Tema.ORO,"hover":Color("ffe597"),"pressed":Color("d9b34c")}[k],Color("fff3c4"),9,6,6))
 macizos.append(b)
 return b

func tecla(letra,tam=13):
 var c=Control.new()
 c.custom_minimum_size=Vector2(maxf(22.,Tema.cifras().get_string_size(letra,HORIZONTAL_ALIGNMENT_LEFT,-1,tam).x+12.),tam+10)
 c.size_flags_vertical=Control.SIZE_SHRINK_CENTER
 c.draw.connect(func():Tema.tecla(c,Vector2(0,tam+5),letra,tam))
 return c

# Los que siguen, empezando por quien tiene el turno. Tocar una cara es apuntarle.
func fila():
 var orden=f.order.map(luchador)
 if orden.is_empty():orden=f.fighters
 orden=orden.filter(func(x):return x!=null and (vivo(x) or not x.fled and cayendo(x)))
 var va=viendo().fid if viendo()!=null and f.mode=="tactica" else f.turn
 var n=orden.find_custom(func(x):return x.fid==va)
 if n>0:orden=orden.slice(n)+orden.slice(0,n)
 var c=HBoxContainer.new()
 c.position=Vector2(20,18)
 c.mouse_filter=Control.MOUSE_FILTER_IGNORE
 c.add_theme_constant_override("separation",5)
 base.add_child(c)
 cuerpo=c
 for i in mini(CABEN,orden.size()):cara(orden[i],52 if orden[i].fid==va and f.mode=="tactica" else 44)
 if orden.size()>CABEN:
  var l=texto("+%d"%(orden.size()-CABEN),16,Tema.TENUE,Tema.cifras())
  l.autowrap_mode=TextServer.AUTOWRAP_OFF

# Node dice que cayó antes de que se vea el golpe.
func cayendo(x):return j.golpes.cola.any(func(e):return e.type in ["hit","fall"] and e.get("to")==x.fid)

func cara(x,lado):
 var b=Button.new()
 b.custom_minimum_size=Vector2(lado,lado)
 b.size_flags_vertical=Control.SIZE_SHRINK_BEGIN
 b.clip_contents=true
 b.name="cara "+str(x.name)
 b.tooltip_text="%s   ·   %d / %d PV"%[x.name,x.pv,x.maxPv]
 var borde=TONO.rival if rival(x) else TONO.aliado if x.fid!=yo.fid else TONO.mio
 for k in ["normal","hover","pressed"]:
  var s=Tema.caja(Tema.NOCHE_CLARA,Tema.ORO if k=="hover" else borde,8,2,4)
  s.set_border_width_all(3 if lado>50 else 2)
  b.add_theme_stylebox_override(k,s)
 b.pressed.connect(func():mirar_a(x.fid))
 cuerpo.add_child(b)
 macizos.append(b)
 var foto=retrato(x)
 foto.position=Vector2(3,3)
 foto.size=Vector2(lado-6,lado-6)
 foto.mouse_filter=Control.MOUSE_FILTER_IGNORE
 b.add_child(foto)
 var vida=Control.new()
 vida.size=Vector2(lado,lado)
 vida.mouse_filter=Control.MOUSE_FILTER_IGNORE
 var listo=f.mode=="declarada" and x.fid in f.declared
 vida.draw.connect(func():
  var k=j.golpes.parte(x)
  vida.draw_rect(Rect2(3,lado-9,lado-6,6),Color("120e1a"))
  vida.draw_rect(Rect2(3,lado-8,(lado-6)*k,5),tono_vida(k))
  # Ya declaró lo que hará esta ronda.
  if listo:vida.draw_polyline(PackedVector2Array([Vector2(lado-18,10),Vector2(lado-13,15),Vector2(lado-5,5)]),TONO.mio,3.,true))
 b.add_child(vida)
 vida.set_meta("late",true)
 return b

static func tono_vida(k):return Color("6cc98a") if k>.5 else Color("e5b643") if k>.25 else Color("e05a52")

# El primer cuadro de su figura o su inicial y, cuando llega, su lámina.
func retrato(x):
 var foto=estampa(null,Vector2.ZERO)
 foto.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_COVERED
 foto.clip_contents=true
 var s=x.get("sprite")
 var a=s.get("anims",{}).get("quieto") if s is Dictionary else null
 var hoja=imagen_de(a.url) if a!=null else null
 var region=Rect2()
 if hoja!=null:region=Rect2(Vector2.ZERO,hoja.get_size()/Vector2(maxf(1.,num(a.get("frames"))),maxf(1.,num(s.get("filas")))))
 else:
  # Quien va vestido por piezas tiene su hoja hecha (Ropa.gd).
  var t=ficha_de(x)
  hoja=j.arte.get(t.get("aspecto","")) if t!=null else null
  if hoja!=null:region=Rect2(48,0,48,48)
 if hoja!=null:
  var cuadro=AtlasTexture.new()
  cuadro.atlas=hoja
  cuadro.region=region
  foto.texture=cuadro
  foto.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
 else:
  var l=Label.new()
  l.text=str(x.name).left(1)
  l.set_anchors_preset(Control.PRESET_FULL_RECT)
  l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
  l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
  l.add_theme_font_override("font",Tema.titulo())
  l.add_theme_font_size_override("font_size",24)
  l.add_theme_color_override("font_color",ORO)
  foto.add_child(l)
 if x.get("img"):lamina(foto,x.img)
 return foto

func lamina(foto,img):
 if not await pintar(foto,img) or not is_instance_valid(foto):return
 foto.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
 for c in foto.get_children():c.queue_free()

# Con varios jefes a la vez sale el que tiene el turno o, si no, el primero.
func mandar_jefe():
 var x=null
 if f!=null and f.status!="end":
  for y in f.fighters:
   if y.get("jefe") and rival(y) and (vivo(y) or not y.fled and cayendo(y)) and (x==null or y.fid==f.turn):x=y
 if (x.fid if x else "")==jefe:return
 jefe=x.fid if x else ""
 vacia(lider)
 if x==null:return
 var c=HBoxContainer.new()
 c.position=Vector2(400,66)
 c.size=Vector2(480,58)
 c.mouse_filter=Control.MOUSE_FILTER_IGNORE
 c.add_theme_constant_override("separation",12)
 lider.add_child(c)
 rango(str(x.jefe.grado),c)
 var v=Control.new()
 v.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 v.mouse_filter=Control.MOUSE_FILTER_IGNORE
 v.set_meta("late",true)
 var nombre=str(x.name)+("   ·   "+str(x.jefe.titulo) if x.jefe.get("titulo") else "")
 v.draw.connect(func():
  var y=luchador(jefe) if f!=null else null
  if y==null:return
  var k=j.golpes.parte(y)
  v.draw_string_outline(Tema.titulo(),Vector2(0,24),nombre,HORIZONTAL_ALIGNMENT_LEFT,300,19,6,Color("100b18"))
  v.draw_string(Tema.titulo(),Vector2(0,24),nombre,HORIZONTAL_ALIGNMENT_LEFT,300,19,Tema.ORO)
  var pv="%d / %d"%[roundi(k*y.maxPv),y.maxPv]
  v.draw_string_outline(Tema.cifras(),Vector2(0,24),pv,HORIZONTAL_ALIGNMENT_RIGHT,v.size.x,16,6,Color("100b18"))
  v.draw_string(Tema.cifras(),Vector2(0,24),pv,HORIZONTAL_ALIGNMENT_RIGHT,v.size.x,16,MARFIL)
  Tema.caja(Color("1a1220"),Color(Tema.BORDE,.8),6,0,6).draw(v.get_canvas_item(),Rect2(0,34,v.size.x,16))
  if k>0.:v.draw_rect(Rect2(2,36,(v.size.x-4)*k,12),tono_vida(k)))
 c.add_child(v)

# Lo que le queda para este turno, de un vistazo, y lo que lleva encima.
var gasto={}
func puntos():
 for k in ["pa","pm"]:
  var n=int(num(yo.get(k)))
  if gasto.has(k) and gasto[k][0]!=n and gasto[k][2]==f.round:gasto[k]=[n,n-gasto[k][0],f.round,j.reloj]
  elif not gasto.has(k) or gasto[k][2]!=f.round:gasto[k]=[n,0,f.round,-9.]
 var c=Control.new()
 c.position=Vector2(HABILIDADES.position.x,544)
 c.size=Vector2(HABILIDADES.size.x,28)
 c.mouse_filter=Control.MOUSE_FILTER_IGNORE
 c.set_meta("late",true)
 base.add_child(c)
 var encima="   ·   ".join(yo.get("reservas",[])+yo.st)
 var pares=[["ACCIÓN","pa","maxPa",Tema.ORO],["MOVIMIENTO","pm","maxPm",Color("7cc4ff")]]
 c.draw.connect(func():
  if yo==null:return
  var largo=8.
  for p in pares:largo+=ancho_de(p[0],13)+10.+(num(yo.get(p[2]))*15. if num(yo.get(p[2]))<=10 else 0.)+62.
  Tema.caja(Color(Tema.NOCHE,.86),Color(Tema.BORDE,.4),14,0,4).draw(c.get_canvas_item(),Rect2(0,0,largo,28))
  var x=14.
  for p in pares:
   var n=int(num(yo.get(p[1])))
   var tope=int(num(yo.get(p[2])))
   c.draw_string(Tema.negrita(),Vector2(x,19),p[0],HORIZONTAL_ALIGNMENT_LEFT,-1,13,Tema.TENUE)
   x+=ancho_de(p[0],13)+10.
   if tope<=10:
    for i in tope:
     if i<n:c.draw_circle(Vector2(x+5.,14.5),5.,p[3],true,-1.,true)
     else:c.draw_circle(Vector2(x+5.,14.5),4.4,Color(p[3],.4),false,1.4,true)
     x+=15.
   c.draw_string(Tema.cifras(),Vector2(x+3.,19),"%d/%d"%[n,tope],HORIZONTAL_ALIGNMENT_LEFT,-1,14,MARFIL)
   # Lo que acaba de gastar sube un momento.
   var g=gasto[p[1]]
   if g[1] and j.reloj-g[3]<1.6:
    var sube=0. if quieto.call() else 12.*(j.reloj-g[3])
    var s=("−%d" if g[1]<0 else "+%d")%absi(g[1])
    c.draw_string_outline(Tema.negrita(),Vector2(x+6.,-6.-sube),s,HORIZONTAL_ALIGNMENT_LEFT,-1,17,5,Color("100b18"))
    c.draw_string(Tema.negrita(),Vector2(x+6.,-6.-sube),s,HORIZONTAL_ALIGNMENT_LEFT,-1,17,p[3])
   x+=62.
  if encima:
   var sobra=c.size.x-largo-12.
   c.draw_string_outline(Tema.texto(),Vector2(largo+8.,19),encima,HORIZONTAL_ALIGNMENT_RIGHT,sobra,14,5,Color("100b18"))
   c.draw_string(Tema.texto(),Vector2(largo+8.,19),encima,HORIZONTAL_ALIGNMENT_RIGHT,sobra,14,Color("d5bcff")))

static func ancho_de(s,n):return Tema.negrita().get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,n).x

# Sus habilidades, siempre en el mismo sitio y con la misma tecla. Las que ahora no se pueden usar quedan apagadas.
func mano():
 macizos.append(hueco(HABILIDADES))
 rodillo("habilidades")
 var g=GridContainer.new()
 g.columns=4
 g.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 for k in ["h_separation","v_separation"]:g.add_theme_constant_override(k,6)
 cuerpo.add_child(g)
 cuerpo=g
 var ahora=leida()
 var lista=habilidades()
 for i in lista.size():
  var a=lista[i]
  var suya=ahora!=null and int(a.i)==int(ahora.i)
  var b=placa(func():elegir(i),func():
   var c=en_fila(7)
   if i<10:c.add_child(tecla(str((i+1)%10),12))
   var v=VBoxContainer.new()
   v.add_theme_constant_override("separation",0)
   v.size_flags_horizontal=Control.SIZE_EXPAND_FILL
   v.size_flags_vertical=Control.SIZE_SHRINK_CENTER
   c.add_child(v)
   en(v,func():
    corta(texto(a.name,13,ORO if suya else MARFIL,Tema.negrita()),2)
    corta(texto(a.blocked if a.get("blocked") else coste(a,{},true),12,Tema.PELIGRO if a.get("blocked") else Tema.TENUE),1))
  ,suya,Color(Golpes.COLORES.get(str(a.get("estilo","")),"8d7bb0")),6,Vector2(160,59))
  b.name="hab %d"%(i+1)
  b.tooltip_text=str(a.name)+"\n"+coste(a)+"   ·   "+alcance(a)
  if not a.usable or actor()==null:b.modulate.a=.66 if suya else .5

static func corta(l,renglones):
 l.max_lines_visible=renglones
 l.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
 if renglones==1:
  l.autowrap_mode=TextServer.AUTOWRAP_OFF
  l.clip_text=true

# «cuesta» cambia lo que cuesta por lo que se ha elegido gastar. En corto, lo que cabe en un botón.
func coste(a,cuesta={},corto=false):
 var v=a.merged(cuesta,true)
 var r=[]
 for p in [["pa","%s PA"],["pm","%s mov." if corto else "%s de movimiento"],["mana","%s maná"],["en","%s en." if corto else "%s energía"],["vida","%s PV"]]:
  if v.get(p[0]):r.append(p[1]%cantidad(v[p[0]]))
 if not corto:
  if a.get("usos")!=null:r.append("%s uso%s"%[cantidad(a.usos),"" if a.usos==1 else "s"])
  if a.get("tiros")!=null:r.append("quedan "+cantidad(a.tiros))
 return " · ".join(r) if r else "Gratis"

func alcance(a):
 if a.get("spots"):return "Elige casilla"
 if a.get("lado")=="yo":return "Sobre ti"
 return "Alcance "+cantidad(a.range) if num(a.get("range"))>1 else "Cuerpo a cuerpo"

# Lo que no tiene para pagarla.
func falta(a):
 var r=[]
 for p in [["pa","pa","PA"],["pm","pm","movimiento"],["mana","pma","maná"],["en","pe","energía"]]:
  if num(a.get(p[0]))>num(yo.get(p[1])):r.append(p[2])
 if a.get("vida") and num(a.vida)>=yo.pv:r.append("vida")
 return r

# ---------- cuánto gastar ----------
func elige_cuanto(a):
 var n=[]
 var elegido=gastos.get(int(a.i),a.pide.cant)
 for k in a.pide.lista.size():n.append(clampi(int(elegido[k]),0,int(a.pide.lista[k].max)))
 return n

func suma(a):
 var n=elige_cuanto(a)
 var r={"vida":0.,"mana":num(a.pide.fijo.get("mana")),"en":num(a.pide.fijo.get("en"))}
 for k in n.size():
  for c in r:r[c]+=num(a.pide.lista[k].get(c))*n[k]
 return r

func le_alcanza(a):
 if not a.get("pide"):return true
 var t=suma(a)
 return elige_cuanto(a).any(func(n):return n>0) and t.mana<=yo.pma and t.en<=yo.pe and (not t.vida or t.vida<yo.pv)

func gastar(a,k,v):
 var n=elige_cuanto(a)
 n[k]=clampi(int(v),0,int(a.pide.lista[k].max))
 gastos[int(a.i)]=n

func cuantos(a):
 var total=texto("",14)
 var decir=func():
  var hay=elige_cuanto(a).any(func(n):return n>0)
  total.text="Total   "+coste(a,suma(a))+("" if le_alcanza(a) else "   ·   no te alcanza" if hay else "   ·   elige cuánto")
  total.add_theme_color_override("font_color",MARFIL if le_alcanza(a) else Tema.PELIGRO)
 for k in a.pide.lista.size():
  var o=a.pide.lista[k]
  var paso=maxi(1,int(num(o.get("paso"))))
  var cifra=Label.new()
  cifra.text=str(elige_cuanto(a)[k])
  cifra.custom_minimum_size.x=30
  cifra.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
  cifra.add_theme_font_override("font",Tema.cifras())
  cifra.add_theme_font_size_override("font_size",16)
  cifra.add_theme_color_override("font_color",ORO)
  var pon=func(v):
   gastar(a,k,v)
   cifra.text=str(elige_cuanto(a)[k])
   decir.call()
  var c=en_fila(8)
  en(c,func():
   var l=texto(str(o.nombre)+("   %s PV"%cantidad(o.vida) if o.get("vida") else ""),14)
   corta(l,1)
   l.size_flags_horizontal=Control.SIZE_EXPAND_FILL)
  if o.max>12:
   # Muchas unidades se eligen arrastrando.
   c.add_child(cifra)
   var s=HSlider.new()
   s.name="cuánto %d"%k
   s.max_value=o.max
   s.step=paso
   s.value=elige_cuanto(a)[k]
   s.custom_minimum_size=Vector2(0,24)
   s.value_changed.connect(pon)
   s.drag_ended.connect(func(_x):armar())
   cuerpo.add_child(s)
  else:
   for d in [-1,0,1]:
    if d==0:
     c.add_child(cifra)
     continue
    var b=pulsador("−" if d<0 else "+",func():
     suena("click")
     pon.call(elige_cuanto(a)[k]+d*paso)
     armar())
    b.name=("menos %d" if d<0 else "más %d")%k
    b.custom_minimum_size=Vector2(34,30)
    c.add_child(b)
 cuerpo.move_child(total,-1)
 decir.call()

# ---------- la columna de la derecha ----------
func mandos():
 hueco(Rect2(960,132,300,570),true,8)
 var a=leida()
 if a!=null:carta(a)
 if dudando:
  duda()
  return
 if f.mode=="declarada":declaracion()
 if actor()==null:return
 principal(habilidad())
 var c=en_fila(8)
 en(c,func():
  if f.mode=="declarada":con_tecla("F","No actuar",terminar)
  else:con_tecla("F","Terminar turno",terminar,true,habilidad()==null)
  con_tecla("","Huir",func():dudar(true),true,false,40,84.).size_flags_horizontal=Control.SIZE_FILL)

# Qué hace la que se está mirando, lo que cuesta y por qué no se puede.
func carta(a):
 var toca=actor()!=null
 var lleva=func():
  texto(a.name,17,ORO,Tema.negrita())
  texto(coste(a)+"   ·   "+alcance(a),14,Tema.TENUE)
  if a.get("blocked"):texto(a.blocked,15,Tema.PELIGRO)
  elif toca and falta(a):texto("Te falta "+junta(falta(a))+".",15,Tema.PELIGRO)
  var que=Ficha.limpia(a)
  if que:corta(texto(que,15),11)
  if a.get("nota"):texto(str(a.nota),14,Tema.TENUE)
  if a.get("manual"):texto("Su efecto lo resuelve tu DM.",14,Tema.TENUE)
  if a.get("pide") and toca and a.usable:cuantos(a)
 macizos.append(tarjeta(lleva,false,Color(Golpes.COLORES.get(str(a.get("estilo","")),"8d7bb0"))))

func duda():
 var si=func():
  dudando=false
  if f.mode=="declarada":declarar("huir")
  else:manda("flee")
  armar()
 var lleva=func():
  texto("¿Intentar huir? Si falla, pierdes el turno." if f.mode=="tactica" else "¿Declarar que huyes?",16,ORO)
  var c=en_fila(8)
  en(c,func():
   con_tecla("Esc","Me quedo",func():dudar(false))
   con_tecla("","Sí, huir",si))
 macizos.append(tarjeta(lleva,true))

func principal(a):
 var decl=f.mode=="declarada"
 if mirada>=0:
  con_tecla("","Ahora no se puede usar",actuar,false,true,46)
  return
 if a==null:
  if decl or num(yo.get("pa"))>0:con_tecla("","No te queda nada que usar",actuar,false,true,46)
  return
 var y=luchador(objetivo)
 var label="Nadie a tu alcance"
 var vale=true
 if not le_alcanza(a):
  label="Elige cuánto gastar" if a.get("pide") else "No te alcanza"
  vale=false
 elif a.get("spots"):label="Colocar al azar"
 elif a.get("reparte"):
  label="Lanzar a %d"%marcados.size() if marcados else "Marca a tus objetivos"
  vale=marcados.size()>0
 elif directa(a):label="Declarar" if decl else "Usar"
 elif y!=null:label=("Declarar contra " if decl else "Atacar a " if a.get("lado")=="enemigo" else "Usar en ")+(str(y.name) if y.fid!=yo.fid else "ti")
 else:vale=false
 con_tecla("Enter" if vale else "",label,actuar,vale,true,46).name="Usar"

# Todos eligen a la vez y su DM resuelve la ronda.
func declaracion():
 var d=f.get("decl",{}).get(yo.fid)
 var dije="Elige una habilidad y a quién, o una casilla."
 if d!=null:
  var nombre=""
  for x in habilidades():
   if d.get("ab")!=null and int(x.i)==int(d.ab):nombre=x.name
  var blanco=luchador(d.get("target"))
  match d.accion:
   "atacar":dije="Declaraste «%s»"%nombre+(" en la casilla marcada." if d.get("x")!=null else " sobre %s."%(blanco.name if blanco!=null and blanco.fid!=yo.fid else "ti"))
   "mover":dije="Declaraste moverte."
   "huir":dije="Declaraste huir."
   _:dije="Declaraste no actuar."
 var faltan=f.fighters.filter(func(x):return (x.side=="A" or x.seat!=null) and not x.auto and vivo(x) and not x.fid in f.declared).map(func(x):return x.name)
 var puesta=esquiva if esquiva else str(d.get("esquivar","auto")) if d!=null else "auto"
 var lleva=func():
  texto(dije,15,ORO)
  texto("Falta "+junta(faltan)+"." if faltan else "Todos declararon.",14,Tema.TENUE)
  texto("Si me atacan",14,Tema.TENUE)
  var c=en_fila(5)
  for p in [["auto","Decidir solo"],["si","Esquivar"],["no","Recibir"]]:
   var b=pulsador(p[1],func():
    esquiva=p[0]
    if d!=null:declarar(d.accion,d)
    else:armar())
   b.name="si me atacan "+p[0]
   b.add_theme_font_size_override("font_size",13)
   if p[0]==puesta:Tema.resaltar(b)
   c.add_child(b)
 macizos.append(tarjeta(lleva))

func declarar(que,datos={}):
 var x={"fid":yo.fid,"que":que,"esquivar":esquiva if esquiva else str(f.get("decl",{}).get(yo.fid,{}).get("esquivar","auto"))}
 for k in ["ab","target","x","y","otros","cant"]:
  if datos.get(k)!=null:x[k]=datos[k]
 manda("declare",x)

# Le atacan: o lo recibe con su defensa o se arriesga a esquivar.
func decision():
 var p=f.pending
 var quien=luchador(p.atk)
 hueco(Rect2(282,300,666,402),true,8)
 var lleva=func():
  texto(("¡Crítico!   " if p.get("crit") else "")+"%s te ataca con %s"%[quien.name if quien else "Alguien",p.ab],19,ORO,Tema.titulo())
  if p.get("mortal"):texto("Es a vida o muerte"+(": puedes intentar tu única esquiva de la pelea." if p.get("unica") and p.get("puede") else "."),16,Tema.PELIGRO,Tema.negrita())
  var s="Recibirlo con tu defensa quita %s."%cantidad(p.final)
  if p.get("puede"):s+=" Si fallas al esquivar, quita %s."%cantidad(p.lleno)
  if p.get("contra"):s+=" «%s» cuesta 1 PA y %s PV, y le quita %s."%[p.contra.nombre,cantidad(p.contra.vida),cantidad(p.contra.vuelve)]
  texto(s,16)
  var l=opciones()
  var c=seguidas(8)
  en(c,func():
   for i in l.size():
    # Van seguidos y bajan de renglón si no caben: cada uno mide lo que dice.
    var b=con_tecla(str(i+1),l[i][0],func():decidir(i),true,false,42,minf(620.,Tema.texto().get_string_size(l[i][0],HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+66.))
    b.size_flags_horizontal=Control.SIZE_FILL)
 macizos.append(tarjeta(lleva,true))

# Lo que se puede contestar a un ataque: [texto, lo que se manda].
func opciones():
 var p=f.pending
 var r=[["Recibir   −"+cantidad(p.final),{"esquivar":false}]]
 if p.get("puede"):r.append(["Esquivar",{"esquivar":true}])
 if p.get("contra"):r.append([str(p.contra.nombre),{"contra":true}])
 if num(p.get("quedan"))>1:
  r.append(["Recibir los "+cantidad(p.quedan),{"esquivar":false,"todos":true}])
  if p.get("puede"):r.append(["Esquivar los "+cantidad(p.quedan),{"esquivar":true,"todos":true}])
 return r

# ---------- lo que hace quien juega ----------
func avisar(t):j.avisar(t)

func elegir(i):
 var lista=habilidades()
 if i<0 or i>=lista.size() or f.get("pending")!=null and f.pending.mine:return
 suena("click")
 var a=lista[i]
 dudando=false
 marcados=[]
 # La que ahora no se puede usar se queda a la vista con su porqué, y sigue armada la de antes.
 if actor()!=null and not a.usable:
  mirada=int(a.i)
  avisar(str(a.name)+":  "+(str(a.blocked) if a.get("blocked") else "te falta "+junta(falta(a)) if falta(a) else "ahora no se puede usar"))
 else:
  mirada=-1
  elegida=int(a.i)
 armar()

# Apuntar a alguien sin atacarle todavía.
func mirar_a(fid):
 var x=luchador(fid)
 var a=habilidad()
 if x==null or a==null or actor()==null:return
 if a.get("reparte"):tocar_a(x)
 elif not directa(a) and not a.get("spots") and blancos(a).any(func(y):return y.fid==fid):
  suena("click")
  objetivo=fid
  armar()

func siguiente(paso):
 var a=habilidad()
 if actor()==null or a==null or directa(a) or a.get("spots"):return
 var l=blancos(a).map(func(x):return x.fid)
 if l.is_empty():return
 suena("click")
 # Con golpes a repartir marca a uno más y, cuando ya están todos, empieza otra vez.
 if a.get("reparte"):marcados=[] if marcados.size()>=l.size() else marcados+[l.filter(func(k):return not k in marcados)[0]]
 else:objetivo=l[posmod(l.find(objetivo)+paso,l.size())]
 armar()

func usar(a,quien,c=null):
 var b={"ab":int(a.i),"target":quien}
 if c!=null:b.merge({"x":int(c.x),"y":int(c.y)})
 elif a.get("reparte"):b.otros=marcados.filter(func(k):return k!=quien)
 if a.get("pide"):b.cant=elige_cuanto(a)
 marcados=[]
 # Tras colocar algo, el siguiente toque vuelve a ser andar o atacar.
 if a.get("spots"):elegida=-1
 if f.mode=="declarada":declarar("atacar",b)
 else:manda("use",b)

# El botón grande, o Enter.
func actuar():
 if mirada>=0:
  mirada=-1
  armar()
  return
 var a=habilidad()
 if actor()==null or a==null or esperando():return
 if not le_alcanza(a):avisar("No te alcanza para esa cantidad.")
 elif a.get("spots"):usar(a,yo.fid)
 elif a.get("reparte"):
  if marcados:usar(a,marcados[0])
  else:avisar("Marca antes a quiénes.")
 elif directa(a):
  var l=blancos(a)
  if l.is_empty() and a.get("lado")!="yo":avisar("No alcanzas a nadie con «%s»."%a.name)
  else:usar(a,yo.fid if a.get("lado")=="yo" else l[0].fid)
 elif objetivo:usar(a,objetivo)
 else:avisar("No alcanzas a nadie con «%s». Acércate primero."%a.name)

func terminar():
 if actor()==null:return
 suena("click")
 if f.mode=="declarada":declarar("nada")
 else:manda("end")

func dudar(si):
 suena("click")
 dudando=si
 armar()

func decidir(i):
 var l=opciones()
 if i<l.size() and viendo()==null:manda("dodge",l[i][1])

func botones():return base.find_children("*","BaseButton",true,false).filter(func(b):return b.is_visible_in_tree() and not b.disabled)

func tapado(p):
 return visible and (MIA.has_point(p) or macizos.any(func(n):return is_instance_valid(n) and n.is_visible_in_tree() and n.get_global_rect().has_point(p)))

# Un punto sobre alguien, a «alto» de una figura corriente. Los grandes miden más.
func cabeza(x,id,en_mapa,alto):
 var r=radio(x)
 return j.sobre(id,en_mapa,alto*(2.*r+1.)*(.7 if r>=1. else 1.))

# A quién se tiene bajo el puntero. La figura manda sobre la casilla que le queda detrás.
func apuntado(p):
 var mejor=null
 var nota=1.
 var lente=j.escenario.lente
 for x in f.fighters:
  if not vivo(x):continue
  var id=j.golpes.token_de(x.fid)
  var en_mapa=j.golpes.lugar(id)
  if en_mapa==null or not j.escenario.a_la_vista(en_mapa/j.T):continue
  var pie=j.escenario.punto(en_mapa/j.T,.1)
  var metro=lente.unproject_position(pie+lente.basis.x).distance_to(lente.unproject_position(pie))
  var n=Geometry2D.get_closest_point_to_segment(p,lente.unproject_position(pie),cabeza(x,id,en_mapa,50)).distance_to(p)/((.34+radio(x))*metro)
  if n<nota:
   nota=n
   mejor=x
 return mejor

func casilla(p):
 var c=j.escenario.mapa(p)
 if not c.is_finite():return null
 c=c.round()
 return c if c.x>=0 and c.y>=0 and c.x<j.estado.cols else null

# Un toque en el tablero.
func tocar(p):
 if not en_combate() or yo==null or esperando():return
 if actor()==null:
  avisar(espera())
  return
 if mirada>=0:
  mirada=-1
  armar()
 var a=habilidad()
 var x=apuntado(p) if a==null or not a.get("spots") else null
 if x!=null:tocar_a(x)
 elif casilla(p)!=null:tocar_casilla(casilla(p))

func tocar_a(x):
 var a=habilidad()
 if a==null:avisar("No te queda ninguna acción que puedas pagar.")
 elif not encaja(a,x):
  if x.fid!=yo.fid:avisar("«%s» no se usa sobre %s."%[a.name,x.name])
 elif not blancos(a).any(func(y):return y.fid==x.fid):avisar("%s queda lejos de «%s» en este turno. Acércate primero."%[x.name,a.name])
 elif a.get("reparte"):
  suena("click")
  if x.fid in marcados:marcados.erase(x.fid)
  else:marcados.append(x.fid)
  armar()
 elif not le_alcanza(a):avisar("No te alcanza para esa cantidad.")
 else:
  objetivo=x.fid
  usar(a,x.fid)

func tocar_casilla(c):
 var a=habilidad()
 var n=int(c.y*j.estado.cols+c.x)
 if a!=null and a.get("spots") and a.spots.any(func(k):return int(k)==n):usar(a,yo.fid,c)
 elif n in celdas:
  if f.mode=="declarada":declarar("mover",{"x":int(c.x),"y":int(c.y)})
  else:manda("move",{"x":int(c.x),"y":int(c.y)})
 elif a!=null and a.get("spots"):avisar("Elige una de las casillas verdes.")
 elif num(yo.get("pm"))>0:avisar("Ahí no llegas: te quedan %s de movimiento."%cantidad(yo.pm))
 else:avisar("Ya no te queda movimiento en este turno.")

# Un paso por pulsación, en la dirección que se ve. Dos teclas a la vez dan el que queda entre ellas.
var rumbo={}
var paso_en=0.
func dar_paso():
 var x=int(rumbo.has(KEY_D))-int(rumbo.has(KEY_A))
 var y=int(rumbo.has(KEY_W))-int(rumbo.has(KEY_S))
 rumbo={}
 var lente=j.escenario.lente
 var v=(lente.derecha()*x+lente.frente()*y).normalized()
 if v==Vector2.ZERO or esperando() or not en_combate() or sitio(yo)==null:return
 if actor()==null:avisar(espera())
 else:tocar_casilla(sitio(yo)+v.round())

# Devuelve si la tecla era de la pelea.
func tecla_de(k,mayus=false):
 if not visible or not en_combate() or yo==null:return false
 var n=[KEY_1,KEY_2,KEY_3,KEY_4,KEY_5,KEY_6,KEY_7,KEY_8,KEY_9,KEY_0].find(k)
 if n<0:n=[KEY_KP_1,KEY_KP_2,KEY_KP_3,KEY_KP_4,KEY_KP_5,KEY_KP_6,KEY_KP_7,KEY_KP_8,KEY_KP_9,KEY_KP_0].find(k)
 if f.get("pending")!=null and f.pending.mine:
  if n>=0:decidir(n)
  return n>=0
 if n>=0:elegir(n)
 elif k==KEY_TAB:siguiente(-1 if mayus else 1)
 elif k in [KEY_ENTER,KEY_KP_ENTER,KEY_SPACE,KEY_E]:
  if not dudando:actuar()
 elif k==KEY_F:terminar()
 elif k==KEY_ESCAPE:
  if dudando:dudar(false)
  elif mirada>=0:actuar()
 elif k in [KEY_W,KEY_A,KEY_S,KEY_D]:
  if rumbo.is_empty():paso_en=j.reloj+.07
  rumbo[k]=true
 else:return false
 return true

# ---------- el tablero ----------
# Lo que se pinta en el suelo: [centro, lado, color, relleno].
func suelo():
 var r=[]
 if not en_combate() or not j.estado.has("cols"):return r
 var cols=int(j.estado.cols)
 var en_mapa=func(c):return Vector2(int(c)%cols,int(c)/cols)
 for z in f.get("zonas",[]):
  if z.get("x")!=null:r.append([Vector2(z.x,z.y),2.*z.radio+1.,Color("78c8ff") if z.get("side")==yo.side else Color("ff785a"),.10])
 var a=habilidad() if actor()!=null else null
 for c in celdas:r.append([en_mapa.call(c),1.,AZUL,.26])
 if a!=null:
  if a.get("spots"):
   for c in a.spots:r.append([en_mapa.call(c),1.,VERDE,.34])
  elif a.get("lado")!="yo":
   for y in blancos(a):
    if sitio(y)==null:continue
    # Más suave a quien solo se llega acercándose.
    var cerca=a.get("targets")==null or y.fid in a.targets
    r.append([sitio(y),2.*radio(y)+1.,ORO if y.fid in marcados else ROJO if rival(y) else VERDE,.45 if y.fid in marcados or y.fid==objetivo else .3 if cerca else .1])
 var d=f.get("decl",{}).get(yo.fid)
 if f.mode=="declarada" and d!=null and d.get("x")!=null:r.append([Vector2(d.x,d.y),1.,ORO,.2])
 var cur=senalado()
 var m=momento()
 if f.mode=="tactica" and cur!=null and sitio(cur)!=null and m!=null:r.append([sitio(cur),2.*radio(cur)+1.,TONO[m[1]],.12])
 return r

# Cuánto tapan los mandos arriba, abajo y a la derecha (en alturas de pantalla), para que la cámara deje a la vista lo que importa.
func cubre():
 if not visible or not en_combate() or yo==null:return [0.,0.,0.]
 return [.18 if jefe else .11,.25 if vivo(yo) else .05,.44 if vivo(yo) else 0.]

# ---------- avisos grandes ----------
var llamado=""          # el turno que ya se anunció
var por_decir=[]        # los que esperan a que acaben los golpes: [título, detalle, color, sonido]
var cartel=null
var desde=0.
# Los turnos de los demás ya se ven arriba: en grande solo va lo que le pide algo a quien juega.
func llamar():
 var m=momento()
 var clave=m[0] if m!=null else ""
 if clave==llamado:return
 llamado=clave
 por_decir=por_decir.filter(func(x):return x[0]==str(f.name))
 if m!=null and m[1] in ["mio","decide"]:por_decir.append([m[2],m[3],TONO[m[1]],"aviso"])

# Cómo terminó, visto por quien mira: entre jugadores, cada bando tiene su propio final.
static func final_de(p,seat):
 if p.get("tregua"):return "Tregua"
 if not p.get("pvp"):return "Derrota" if p.get("defeat") else "El grupo escapó" if p.get("fled") else "¡Victoria!"
 for x in p.fighters:
  if p.get("ganan") and x.seat!=null and int(x.seat)==int(seat):return "¡Victoria!" if x.side==p.ganan else "Derrota"
 return "Nadie queda en pie"

var miraba=""           # a quién se veía actuar
var vista=false         # se vio en combate, y no ya acabada
var acabo=-1.
var soltada=false
var quieta=-1.          # desde cuándo espera una pelea que juega sola la máquina
var pedida=-1
func _process(_dt):
 var suya=f!=null and str(j.estado.get("pelea"))==str(f.id)
 visible=suya and not j.cine.ocupado and not j.panel.visible
 if not suya:return
 var calma=j.golpes.quietos()
 var otro=viendo()
 # Quien cayó sale de la fila cuando se ha visto su último golpe, y el momento cambia cuando deja de actuar otro.
 if calma and not tranquila or (otro.fid if otro!=null else "")!=miraba:
  miraba=otro.fid if otro!=null else ""
  llamar()
  armar()
 tranquila=calma
 for c in base.get_children()+lider.get_children():refrescar(c)
 if rumbo and j.reloj>=paso_en:dar_paso()
 if cartel!=null and j.reloj-desde>cartel[4]:cartel=null
 if j.cine.ocupado or not calma:return
 if cartel==null and por_decir:
  cartel=por_decir.pop_front()
  cartel.append(1.9 if cartel[0]==str(f.name) else 1.5)
  desde=j.reloj
  if cartel[3]:suena(cartel[3])
 if f.status=="loot":acabar()
 elif f.get("sigue") and en_combate():reanudar()

# Lo que se mueve por dentro se redibuja solo.
func refrescar(c):
 if c.has_meta("late"):c.queue_redraw()
 for h in c.get_children():refrescar(h)

# Tras el último golpe se dice cómo acabó y, un momento después, se vuelve a andar y se reparte el botín.
func acabar():
 if acabo<0.:
  acabo=j.reloj
  if vista:
   var como=final_de(f,f.seat)
   por_decir=[[como,"" if f.get("loot") else "No hay botín.",TONO.rival if como=="Derrota" else ORO,"cae" if como=="Derrota" else "victoria"]]
 elif not soltada and (not vista or j.reloj-acabo>2.6):
  soltada=true
  j.soltar(vista)

# Una pelea que juega sola la máquina se para cada tantos golpes. Al terminar de verlos la pide seguir cualquiera que esté en
# ella, cada quien un poco más tarde según su plaza para no pedirlo a la vez.
func reanudar():
 if pedida==int(f.rev):return
 if quieta<0. or pedida!=-int(f.rev)-2:
  quieta=j.reloj
  pedida=-int(f.rev)-2
 var plazas=f.fighters.filter(func(x):return x.seat!=null).map(func(x):return int(x.seat))
 plazas.sort()
 if j.reloj-quieta<2.5+1.5*plazas.find(int(f.seat)):return
 pedida=int(f.rev)
 manda("seguir")

# ---------- lo que va sobre las figuras ----------
func dibujar(h):
 var suya=f!=null and str(j.estado.get("pelea"))==str(f.id)
 var raton=h.get_viewport().get_mouse_position()
 var libre=suya and visible and en_combate() and not tapado(raton)
 var a=habilidad() if suya and actor()!=null else null
 var encima=apuntado(raton) if libre and (a==null or not a.get("spots")) else null
 j.golpes.apunta_token=j.golpes.token_de(encima.fid) if encima!=null and a!=null and encaja(a,encima) else ""
 j.golpes.objetivo_token=j.golpes.token_de(objetivo) if suya and actor()!=null and objetivo else ""
 j.escenario.encima=casilla(raton) if libre and actor()!=null and encima==null else null
 if not suya:return
 for x in f.fighters:barra_de(h,x,encima!=null and encima.fid==x.fid or actor()!=null and x.fid==objetivo)
 var m=momento()
 if m!=null and f.mode=="tactica":flecha(h,m)
 if m!=null and visible:pildora(h,m)
 if visible:registro(h)
 if encima!=null:etiqueta(h,encima,raton)
 for z in f.get("zonas",[]) if en_combate() else []:
  if z.get("x")!=null and j.escenario.a_la_vista(Vector2(z.x,z.y)):letrero(h,"%s   ·   %d"%[z.nombre,z.quedan],j.escenario.pantalla(Vector2(z.x,z.y-z.radio-.5)),13,Color("e8f4ff"))
 if cartel!=null and visible:anuncio(h)

static func letrero(h,s,p,n,color):
 h.draw_string_outline(Tema.negrita(),p-Vector2(150,0),s,HORIZONTAL_ALIGNMENT_CENTER,300,n,5,Color("100b18",color.a))
 h.draw_string(Tema.negrita(),p-Vector2(150,0),s,HORIZONTAL_ALIGNMENT_CENTER,300,n,color)

# Vida y estados sobre la cabeza de cada quien. El jefe que ya tiene su barra arriba no la repite.
func barra_de(h,x,con_nombre):
 if x.fled or x.fid==jefe:return
 var id=j.golpes.token_de(x.fid)
 var p=j.golpes.lugar(id)
 if p==null or not j.escenario.a_la_vista(p/j.T) or j.golpes.suelo.get(id,x.dead):return
 var k=j.golpes.parte(x)
 var ancho=54.*(1.+minf(2.,radio(x)))
 var c=cabeza(x,id,p,70)+Vector2(0,-12)
 h.draw_rect(Rect2(c.x-ancho/2-2,c.y-2,ancho+4,10),Color("0a0810",.88))
 h.draw_rect(Rect2(c.x-ancho/2,c.y,ancho*k,6),tono_vida(k))
 h.draw_rect(Rect2(c.x-ancho/2-2,c.y+8,ancho+4,2),TONO.mio if x.fid==yo.fid else TONO.rival if rival(x) else TONO.aliado)
 var y=c.y-6.
 if x.st:
  letrero(h," · ".join(x.st.slice(0,2))+("  +%d"%(x.st.size()-2) if x.st.size()>2 else ""),Vector2(c.x,y),12,Color("d5bcff"))
  y-=15.
 if con_nombre:letrero(h,x.name,Vector2(c.x,y),15,ORO)

func flecha(h,m):
 var x=senalado()
 if x==null or x.fid==objetivo:return
 var id=j.golpes.token_de(x.fid)
 var p=j.golpes.lugar(id)
 if p==null or not j.escenario.a_la_vista(p/j.T):return
 var c=cabeza(x,id,p,70)-Vector2(0,38.+(14. if x.st else 0.)+(0. if quieto.call() else 5.*absf(sin(j.reloj*3.3))))
 h.draw_colored_polygon(PackedVector2Array([c+Vector2(-11,-9),c+Vector2(11,-9),c+Vector2(0,7)]),Color("0a0810"))
 h.draw_colored_polygon(PackedVector2Array([c+Vector2(-8,-7.5),c+Vector2(8,-7.5),c+Vector2(0,4)]),TONO[m[1]])
 letrero(h,{"mio":"TU TURNO","decide":"¡DECIDE!"}.get(m[1],"SU TURNO"),c-Vector2(0,15),13,TONO[m[1]])

func pildora(h,m):
 var detalle="Ronda %d"%f.round+("   ·   "+m[3] if m[3] else "")
 var w=maxf(Tema.negrita().get_string_size(m[2],HORIZONTAL_ALIGNMENT_LEFT,-1,18).x,Tema.texto().get_string_size(detalle,HORIZONTAL_ALIGNMENT_LEFT,-1,13).x)+52.
 j.placa(h,Rect2(640-w/2,12,w,46),Color(Tema.NOCHE,.93),Color(TONO[m[1]],.85),14)
 h.draw_string(Tema.negrita(),Vector2(640-w/2,33),m[2],HORIZONTAL_ALIGNMENT_CENTER,w,18,TONO[m[1]])
 h.draw_string(Tema.texto(),Vector2(640-w/2,50),detalle,HORIZONTAL_ALIGNMENT_CENTER,w,13,MARFIL)

# Lo último que pasó, sobre la ficha. Entero está en el registro (P).
func registro(h):
 var y=571.
 for i in range(contado.size()-1,-1,-1):
  var c=Color(MARFIL,[.5,.72,1.][i+3-contado.size()])
  for k in range(contado[i].size()-1,-1,-1):
   y-=16.
   h.draw_string_outline(Tema.texto(),Vector2(24,y+12),contado[i][k],HORIZONTAL_ALIGNMENT_LEFT,-1,13,5,Color("100b18",c.a))
   h.draw_string(Tema.texto(),Vector2(24,y+12),contado[i][k],HORIZONTAL_ALIGNMENT_LEFT,-1,13,c)
  y-=3.

# Partido en renglones que caben a lo ancho. Lo que pase de «tope» se corta con puntos.
static func renglones(s,ancho,n,tope=2):
 var r=[""]
 for p in str(s).split(" ",false):
  var junto=p if r[-1]=="" else r[-1]+" "+p
  if r[-1]=="" or Tema.texto().get_string_size(junto,HORIZONTAL_ALIGNMENT_LEFT,-1,n).x<=ancho:r[-1]=junto
  elif r.size()<tope:r.append(p)
  else:
   r[-1]+="…"
   break
 return r

# Sin los dados de la mesa ni el detalle de cada golpe.
static func breve(t):
 var s=limpio(t).get_slice(" · ",0)
 # «Fulano usa Tal: lo que hizo» se queda en quién y qué: lo que hizo sale en los renglones que siguen.
 return s.get_slice(": ",0) if " usa " in s else s
static func limpio(t):return RegEx.create_from_string("\\s*\\[d\\d+=[^\\]]*\\]").sub(str(t),"",true)

# Junto al puntero: a quién se tiene delante y qué haría un clic.
func etiqueta(h,x,p):
 var hace=""
 var color=Tema.TENUE
 var a=habilidad()
 if actor()!=null and a!=null and encaja(a,x):
  if blancos(a).any(func(y):return y.fid==x.fid):
   hace=("Quitar la marca" if x.fid in marcados else "Marcar") if a.get("reparte") else str(a.name)+("" if a.get("targets")==null or x.fid in a.targets else "  ·  te acercas")
   color=TONO.rival if rival(x) else TONO.mio
  else:hace="Queda lejos"
 var renglones=[[str(x.name),15,ORO,Tema.negrita()],["%d / %d PV"%[x.pv,x.maxPv],13,MARFIL,Tema.cifras()]]
 if hace:renglones.append([hace,14,color,Tema.texto()])
 var w=0.
 for r in renglones:w=maxf(w,r[3].get_string_size(r[0],HORIZONTAL_ALIGNMENT_LEFT,-1,r[1]).x)
 var alto=12.+18.*renglones.size()
 var q=Vector2(minf(p.x+20.,1270.-w-24.),clampf(p.y+14.,70.,540.-alto))
 j.placa(h,Rect2(q,Vector2(w+24.,alto)),Color(Tema.NOCHE,.95),Color(color,.6),8)
 for i in renglones.size():h.draw_string(renglones[i][3],q+Vector2(12,19+18*i),renglones[i][0],HORIZONTAL_ALIGNMENT_LEFT,-1,renglones[i][1],renglones[i][2])

func anuncio(h):
 var t=j.reloj-desde
 var a=clampf(t*5.,0.,1.)*clampf((cartel[4]-t)*3.5,0.,1.)
 var corre=0. if quieto.call() else 26.*pow(1.-clampf(t*4.,0.,1.),2.)
 var y=236.
 for i in 24:
  var u=1.-absf(i-11.5)/12.
  h.draw_rect(Rect2(0,y-46.+i*4.2,1280,4.3),Color("0a0712",.62*a*smoothstep(0.,.45,u)))
 h.draw_string_outline(Tema.titulo(),Vector2(-corre,y+(8. if cartel[1] else 18.)),cartel[0],HORIZONTAL_ALIGNMENT_CENTER,1280,46,10,Color("100b18",a))
 h.draw_string(Tema.titulo(),Vector2(-corre,y+(8. if cartel[1] else 18.)),cartel[0],HORIZONTAL_ALIGNMENT_CENTER,1280,46,Color(cartel[2],a))
 if cartel[1]:
  h.draw_string_outline(Tema.texto(),Vector2(corre,y+38.),cartel[1],HORIZONTAL_ALIGNMENT_CENTER,1280,18,6,Color("100b18",a))
  h.draw_string(Tema.texto(),Vector2(corre,y+38.),cartel[1],HORIZONTAL_ALIGNMENT_CENTER,1280,18,Color(MARFIL,a))
