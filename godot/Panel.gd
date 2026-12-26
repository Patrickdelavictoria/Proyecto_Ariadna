extends "res://Lienzo.gd"
signal pedido(datos)
const Objeto3D=preload("res://Objeto3D.gd")
const VisorObjeto=preload("res://VisorObjeto.gd")
const Dados=preload("res://Dados.gd")
const Narrar=preload("res://panel/Narrar.gd")
const Azar=preload("res://panel/Azar.gd")
const Tienda=preload("res://panel/Tienda.gd")
const Ficha=preload("res://panel/Ficha.gd")
const Mochila=preload("res://panel/Mochila.gd")
const Creacion=preload("res://panel/Creacion.gd")
const Pelea=preload("res://panel/Pelea.gd")
const Charla=preload("res://panel/Charla.gd")
const Relaciones=preload("res://panel/Relaciones.gd")
var aviso
var datos={}
# Dónde va cada ventana: a la derecha, y más ancha la que lleva mucho. La creación ocupa toda la pantalla.
const SITIO=Rect2(684,85,560,590)
const SITIOS={"Ficha":Rect2(500,68,744,632),"Mochila":Rect2(500,68,744,632),"Creación":Rect2(0,0,1280,720)}

func _ready():
 layer=7
 hide()

# Qué parte de la pantalla tapa, para que la cámara deje a la vista lo importante.
func tapa():
 return 1.-SITIOS.get(datos.tipo,SITIO).position.x/1280. if visible else 0.

func rodando():
 return find_children("*","PanelContainer",true,false).any(func(n):return n is Dados and n.rodando)

# Una bandeja con los dados de la tirada. «luego» escribe lo que salió y no se ve hasta que caen.
func bandeja(t,luego=Callable()):
 var b=Dados.new()
 cuerpo.add_child(b)
 var caja=VBoxContainer.new()
 caja.add_theme_constant_override("separation",9)
 cuerpo.add_child(caja)
 b.poner(t,quieto.call())
 if luego.is_valid():
  var normal=cuerpo
  cuerpo=caja
  luego.call()
  cuerpo=normal
 if b.rodando:
  caja.hide()
  suena("dado")
  b.caen.connect(func():
   caja.show()
   suena(t.get("suena","cae")))
 return b

# Lo que salió, en grande.
func resultado(n,nota="",color=ORO):
 var l=texto(cantidad(n),46,color,Tema.titulo())
 l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
 if nota:
  l=texto(nota,17)
  l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER

# Lo que contestó la mesa, arriba de la ventana.
func avisa(t,bien=false):
 if not is_instance_valid(aviso):return
 aviso.text=t
 aviso.add_theme_color_override("font_color",Tema.ORO_SUAVE if bien else Tema.PELIGRO)

func cerrar():
 if datos.get("tipo")=="Charla":pedido.emit({"accion":"end","token":datos.token})
 if not visible:return
 # Se desliza hacia la derecha antes de ocultarse.
 var base=get_child(0) if get_child_count() else null
 if base and not quieto.call():
  var t=base.create_tween().set_parallel()
  t.tween_property(base,"position:x",base.position.x+40,.14).set_ease(Tween.EASE_IN)
  t.tween_property(base,"modulate:a",0.0,.14)
  await t.finished
 hide()

func mostrar(d):
 # Al repintarla con datos nuevos se queda por donde se iba leyendo. Una tirada nueva se ve desde arriba.
 var mismo=visible and d!=null and datos.get("tipo")==d.get("tipo")
 var bajados={}
 var foco=-1
 var suyo=""
 if mismo:
  var tenia=get_viewport().gui_get_focus_owner()
  foco=botones().find(tenia)
  # Los que tienen nombre se buscan por él: la lista de botones pudo cambiar.
  if tenia and not str(tenia.name).begins_with("@"):suyo=str(tenia.name)
  if not (d.get("tirada") and d.tirada.get("nueva",true) and not Dados.vistas.has(d.tirada.id)):
   for k in rollos:
    if is_instance_valid(rollos[k]):bajados[k]=rollos[k].scroll_vertical
 vacia(self)
 visible=d!=null
 if not visible:return
 datos=d
 rollos={}
 primero=null
 var sitio=SITIOS.get(d.tipo,SITIO)
 var base=PanelContainer.new()
 base.theme=Tema.tema()
 base.position=sitio.position
 base.size=sitio.size
 add_child(base)
 # Mismo panel con datos nuevos: sin animación. Recién abierto: entra deslizándose.
 if not mismo and not quieto.call():
  base.modulate.a=0
  var t=base.create_tween().set_parallel()
  t.tween_property(base,"modulate:a",1.0,.18)
  if sitio.position.x:
   base.position.x+=48
   t.tween_property(base,"position:x",sitio.position.x,.22).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
 if d.tipo=="Creación":Creacion.fondo(self,base)
 var col=VBoxContainer.new()
 col.add_theme_constant_override("separation",6)
 base.add_child(col)
 cuerpo=col
 if d.tipo=="Creación":Creacion.pintar(self,d)
 # Las anchas reparten su sitio ellas mismas y llevan arriba, en un solo renglón, su título, lo que contesta la mesa y cómo cerrarlas.
 elif SITIOS.has(d.tipo):
  var cima=HBoxContainer.new()
  cima.add_theme_constant_override("separation",16)
  col.add_child(cima)
  en(cima,func():
   texto("Mochila" if d.tipo=="Mochila" else d.name,25,ORO,Tema.titulo()).autowrap_mode=TextServer.AUTOWRAP_OFF
   aviso=texto("",15,Tema.PELIGRO)
   aviso.size_flags_horizontal=Control.SIZE_EXPAND_FILL
   aviso.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
   aviso.max_lines_visible=2)
  raya(.55)
  dentro(d)
  # Va al final para que el teclado empiece por lo de dentro.
  var cierra=pulsador("Cerrar  ·  Esc",cerrar)
  cierra.name="Cerrar"
  cierra.add_theme_font_size_override("font_size",15)
  cierra.size_flags_vertical=Control.SIZE_SHRINK_CENTER
  cima.add_child(cierra)
  if d.get("hecho"):avisa(d.hecho,true)
 else:
  texto(d.tipo.to_upper(),13,Tema.ORO_SUAVE,Tema.cifras())
  texto(str(d.get("name","")),25,ORO,Tema.titulo())
  raya(.55)
  aviso=texto("",15,Tema.PELIGRO)
  if d.get("hecho"):avisa(d.hecho,true)
  rodillo()
  dentro(d)
  cuerpo=col
  boton("Cerrar    ·    Esc",cerrar)
 var va=find_child(suyo,true,false) if suyo else null
 if va and not va.get("disabled"):
  va.grab_focus()
  if va is LineEdit:va.caret_column=va.text.length()
 elif foco<0 and primero:primero.grab_focus()
 else:enfocar(foco)
 var mios=rollos.duplicate()
 if bajados:
  await get_tree().process_frame
  for k in bajados:
   if mios.has(k) and is_instance_valid(mios[k]):mios[k].scroll_vertical=bajados[k]
 for sc in mios.values():
  if is_instance_valid(sc):sc.set_deferred("follow_focus",true)

func dentro(d):
 match d.tipo:
  "Encargos":diario(d)
  "Supervivencia":supervivencia(d)
  "Explorar":
   for c in d.cosas:
    if d.cosas.size()>1 and c.ops.size()>1:texto(c.nombre,18,ORO)
    for o in c.ops:
     # Lo que no se hace sin querer pregunta antes.
     if o.get("pregunta"):confirmar(o.texto,o.pregunta,o.get("no","No"),o.get("si","Sí"),func():pedido.emit(o.duplicate()))
     else:boton(o.texto,func():pedido.emit(o.duplicate()))
  "Resultado":
   var cuenta=func():
    texto(d.text,20)
    if d.get("detalle"):texto(d.detalle,16,ORO)
   if d.get("tirada"):bandeja(d.tirada,cuenta)
   else:cuenta.call()
  "Narrar":Narrar.pintar(self,d)
  "Dados":Azar.dados(self,d)
  "Caja":Azar.caja(self,d)
  "Gacha":Azar.gacha(self,d)
  "Tienda":Tienda.pintar(self,d)
  "Pelea","Botín":Pelea.pintar(self,d)
  "Charla":Charla.pintar(self,d)
  "Relaciones":Relaciones.pintar(self,d)
  "Ficha":Ficha.pintar(self,d)
  "Mochila":Mochila.pintar(self,d)
  "Nueva raza":Ficha.estreno(self,d)

func botones():return find_children("*","Button",true,false).filter(func(b):return b.is_visible_in_tree() and not b.disabled)

# Con el teclado: Tab o las flechas pasan de un botón a otro y Enter pulsa. Empieza en el primero, que casi siempre es lo que se vino a hacer.
func enfocar(n):
 var lista=botones()
 if lista.size() and not get_viewport().gui_get_focus_owner() is TextEdit:lista[clampi(n,0,lista.size()-1)].grab_focus()

# Lo que un NPC acaba de dar. El texto ya lo dice; aquí se ve.
func entrega(r):
 var marco=PanelContainer.new()
 marco.add_theme_stylebox_override("panel",Tema.caja(Tema.NOCHE_CLARA,Color(ORO,.65),9,8,1))
 cuerpo.add_child(marco)
 var fila=HBoxContainer.new()
 fila.add_theme_constant_override("separation",14)
 marco.add_child(fila)
 var foto=imagen_de(r.get("img"))
 if foto:fila.add_child(estampa(foto,Vector2(76,76)))
 var normal=cuerpo
 cuerpo=VBoxContainer.new()
 cuerpo.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 cuerpo.size_flags_vertical=Control.SIZE_SHRINK_CENTER
 fila.add_child(cuerpo)
 texto(r.nombre,20,ORO)
 texto("   ·   ".join([r.get("tipo",""),r.get("rareza",""),"Está en tu mochila"].filter(func(x):return x!="")),15)
 cuerpo=normal

# Un botón que pregunta antes de hacer algo que no se deshace. Devuelve el botón, por si hay que darle otro aspecto.
func confirmar(label,pregunta,no,si,fn):
 var normal=cuerpo
 boton(label,null)
 var abrir=normal.get_child(-1)
 var duda=VBoxContainer.new()
 normal.add_child(duda)
 duda.hide()
 cuerpo=duda
 texto(pregunta,16,ORO)
 boton(no,func():
  duda.hide()
  abrir.show()
  abrir.grab_focus())
 var cancelar=duda.get_child(-1)
 boton(si,func():
  duda.hide()
  abrir.show()
  fn.call())
 cuerpo=normal
 abrir.pressed.connect(func():
  abrir.hide()
  duda.show()
  cancelar.grab_focus())
 return abrir

func salida_encargo(e):
 confirmar("Abandonar encargo…","¿Dejar «"+e.titulo+"»? No podrás volver. Si sales en último lugar, el encargo termina.","Conservar encargo","Sí, abandonar",func():pedido.emit({"accion":"abandonar","id":e.id}))

# A 0 PV: hasta cinco intentos. Las mismas metas y los mismos textos que la ficha de la web.
const METAS=[90,80,70,60,50]
func supervivencia(d):
 if d.get("tirada"):bandeja(d.tirada,intento.bind(d))
 else:intento(d)

func intento(d):
 if d.get("tirada"):resultado(d.tirada.valores[0])
 if d.salio:texto(d.salio,17,ORO)
 if d.muerto:
  texto("Tu personaje no sobrevivió al quinto intento. Habla con tu DM para crear otro.",20)
  return
 texto("Intento %d de 5: necesitas %d o más en 1d100. %s"%[d.intento,METAS[d.intento-1],"Si falla, queda una secuela permanente." if d.intento<5 else "Si falla, es la muerte definitiva."],20)
 boton("Tirar 1d100",func():pedido.emit({"accion":"sobrevivir"}))

# La criatura que domesticó (src/mascotas.js).
func acompanante(m):
 texto("TE ACOMPAÑA",16,ORO)
 var falta=ceili((float(m.get("herida",0))/1000-Time.get_unix_time_from_system())/60)
 texto(m.nombre+"   ·   Nivel "+cantidad(m.nivel)+("   ·   Descansa %d min antes de volver a pelear"%falta if falta>0 else ""))
 confirmar("Dejarla ir…","¿Dejar ir a tu "+m.nombre+"? Para que vuelva contigo tendrás que ganarte otra vez su confianza.","Que se quede","Sí, dejarla ir",func():pedido.emit({"accion":"soltar"}))

func diario(d):
 var lista=d.expediciones
 texto("Tablón cercano   ·   Puedes aceptar y cobrar." if d.junto else "Visita el tablón del campamento para aceptar encargos y cobrar.",16,ORO if d.junto else MARFIL)
 for grupo in ["mias","ofertas"]:
  var entradas=lista.get(grupo,[])
  texto("EN CAMINO" if grupo=="mias" else "EN EL TABLÓN",15,ORO)
  if entradas.is_empty():texto("Sin encargos activos." if grupo=="mias" else "No hay ofertas a la vista.",16)
  for e in entradas:
   texto(e.titulo+"    ·    "+e.paga,20,ORO)
   texto(e.texto,16)
   var plazo="   ·   %d min"%ceil(e.quedan_s/60.0) if e.has("quedan_s") else ""
   texto(e.get("sector","")+"   ·   "+e.get("estado","Disponible").replace("_"," ")+plazo,16)
   for o in e.get("objetivos",[]):
    var pista="   ·   "+o.rumbo+" / "+o.distancia if o.has("rumbo") else ""
    texto(("✓  " if o.listo else "◇  ")+o.texto+"   %d/%d"%[o.hecho,o.total]+pista,17)
   if grupo=="mias" and e.get("estado")=="en_curso":salida_encargo(e)
   if d.junto and (grupo=="ofertas" or e.get("cobrar")):
    var op="aceptar" if grupo=="ofertas" else "cobrar"
    boton(op.capitalize(),func():pedido.emit({"accion":op,"id":e.id}))
