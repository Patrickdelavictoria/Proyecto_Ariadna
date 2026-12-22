extends CanvasLayer
signal pedido(datos)
const ORO=Color("ffd581")
const MARFIL=Color("f7eedf")
var cuerpo
var aviso
var datos={}
var indice=0

func _ready():
 layer=7
 hide()

func estilo(color):
 var s=StyleBoxFlat.new()
 s.bg_color=color
 s.set_corner_radius_all(7)
 s.set_content_margin_all(12)
 return s

func texto(valor,n=18,color=MARFIL):
 var l=Label.new()
 l.text=str(valor)
 l.add_theme_font_size_override("font_size",n)
 l.add_theme_color_override("font_color",color)
 l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 cuerpo.add_child(l)
 return l

func cantidad(n):
 return str(n).trim_suffix(".0")

var retratos={}
func boton(label,fn,imagen=""):
 var b=Button.new()
 b.text=label
 if imagen:
  var ruta=ProjectSettings.globalize_path("res://../lore/img/")+str(imagen).get_file()
  if not retratos.has(ruta) and FileAccess.file_exists(ruta):
   retratos[ruta]=ImageTexture.create_from_image(Image.load_from_file(ruta))
  if retratos.has(ruta):
   b.icon=retratos[ruta]
   b.add_theme_constant_override("icon_max_width",36)
   b.alignment=HORIZONTAL_ALIGNMENT_LEFT
 b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 b.add_theme_stylebox_override("normal",estilo(Color("322738")))
 b.add_theme_stylebox_override("hover",estilo(Color("64423d")))
 b.add_theme_font_size_override("font_size",17)
 b.pressed.connect(fn)
 cuerpo.add_child(b)

func cerrar():
 if datos.get("tipo")=="Charla":pedido.emit({"accion":"end","token":datos.token})
 hide()

func mostrar(d):
 for c in get_children():
  remove_child(c)
  c.queue_free()
 visible=d!=null
 if not visible:return
 datos=d
 var base=PanelContainer.new()
 base.position=Vector2(684,85)
 base.size=Vector2(560,590)
 var fondo=estilo(Color("14101ff9"))
 fondo.border_color=Color("a88956")
 fondo.set_border_width_all(2)
 fondo.shadow_size=12
 base.add_theme_stylebox_override("panel",fondo)
 add_child(base)
 var col=VBoxContainer.new()
 base.add_child(col)
 cuerpo=col
 texto("✦   "+d.tipo.to_upper()+"    /    "+str(d.get("name","")),23,ORO)
 aviso=texto("",15,Color("ff9886"))
 var sc=ScrollContainer.new()
 sc.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
 sc.size_flags_vertical=Control.SIZE_EXPAND_FILL
 col.add_child(sc)
 cuerpo=VBoxContainer.new()
 cuerpo.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 cuerpo.add_theme_constant_override("separation",9)
 sc.add_child(cuerpo)
 match d.tipo:
  "Encargos":diario(d)
  "Explorar":
   for o in d.acciones:boton(o.texto,func():pedido.emit(o.duplicate()))
  "Resultado":
   texto(d.text,20)
   if d.get("detalle"):texto(d.detalle,16,ORO)
  "Pelea":pelea(d)
  "Charla":
   texto(d.text,21)
   for o in d.get("options",[]):
    boton(o.text,func():pedido.emit({"accion":"choose","token":d.token,"node":d.node,"i":o.i}))
  "Ficha":
   texto("%s   ·   %s    /    Nivel %s"%[d.raza,d.raiz,cantidad(d.nivel)],20)
   texto("Experiencia   %s / %s     ·     Monedas   %s"%[cantidad(d.xp),cantidad(d.xpMax),cantidad(d.dinero)],17,ORO)
   for grupo in [d.stats,d.derived]:
    var linea=""
    for k in grupo:
     if k in d.stats and grupo==d.derived:continue
     linea+=k+"   "+cantidad(grupo[k])+"      "
    texto(linea)
   texto("HABILIDADES",16,ORO)
   for item in d.usable:texto(item,16)
  "Mochila":
   if d.inv.is_empty():texto("La mochila está vacía.")
   else:
    indice=clampi(indice,0,d.inv.size()-1)
    var it=d.inv[indice]
    var ruta=ProjectSettings.globalize_path("res://../lore/img/")+str(it.get("img","")).get_file()
    if FileAccess.file_exists(ruta):
     var icon=TextureRect.new()
     icon.texture=ImageTexture.create_from_image(Image.load_from_file(ruta))
     icon.custom_minimum_size.y=82
     icon.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
     icon.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
     cuerpo.add_child(icon)
    texto(it.nombre,21,ORO)
    for k in ["rareza","descripcion","efecto_base","efectos_secundarios","propiedades"]:
     if it.get(k):texto(it[k],16)
    var slot=d.equip.find_key(it.uid)
    if it.get("slot"):
     boton("Quitar" if slot else "Equipar",func():pedido.emit({"accion":"unequip" if slot else "equip","slot":slot,"uid":it.uid,"rev":d.rev}))
    if it.get("consumible"):boton("Usar",func():pedido.emit({"accion":"use","uid":it.uid,"rev":d.rev}))
    texto("OBJETOS   /   "+str(d.inv.size()),16,ORO)
    for j in d.inv.size():
     var r=d.inv[j]
     boton(("◆  " if d.equip.values().has(r.uid) else "")+r.nombre+"   × "+cantidad(r.cant),func():indice=j;mostrar(d),r.get("img"))
 cuerpo=col
 boton("Cerrar    ·    Esc",cerrar)

var objetivo=""
var habilidad=-1
var revision=-1
var pelea_id=0
var celdas=[]

func turno(d,op,extra={}):
 var b={"accion":op,"fight":d.id,"rev":d.rev}
 b.merge(extra)
 pedido.emit(b)

# Letra de rango de un jefe, de E a S. Cuanto más alto, más halo y más chispas. F9 la deja quieta.
const RANGOS={"S":["ffe680","ff2438",1.0],"A":["ffe0b0","ee7a1c",.75],"B":["f1d3ff","9a4be0",.55],"C":["cfe9ff","3f86d8",.4],"D":["d5f5d0","4fa05a",.25],"E":["eeeeee","8d8d96",.12]}
var quieto=func():return false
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

func pelea(d):
 celdas=[]
 if d.fighters.is_empty():
  texto("No hay una pelea activa.")
  return
 var yo=null
 for a in d.fighters:
  if a.seat==d.seat:yo=a
 if not yo:return
 if pelea_id!=d.id:objetivo=""
 if revision!=d.rev or pelea_id!=d.id:
  pelea_id=d.id
  habilidad=-1
  revision=d.rev
 # El objetivo se conserva entre golpes mientras siga en pie.
 if d.fighters.any(func(a):return a.fid==objetivo and (a.dead or a.fled)):objetivo=""
 texto("RONDA %d      ·      %d PA      %d PM      %d PMA"%[d.round,yo.pa,yo.pm,yo.pma],16,ORO)
 if d.log.size():texto(d.log.back().text,16)
 for a in d.fighters:
  var nombre=("▶  " if a.fid==d.turn else "")+a.name+"     %d / %d PV"%[a.pv,a.maxPv]
  var lista=cuerpo
  if a.get("jefe") and not a.dead and not a.fled:
   cuerpo=HBoxContainer.new()
   lista.add_child(cuerpo)
   rango(str(a.jefe.grado),cuerpo)
  if not a.dead and not a.fled:
   boton(("◆   " if objetivo==a.fid else "")+nombre,func():objetivo=a.fid;mostrar(d),a.get("img"))
  else:texto(nombre,15)
  if cuerpo!=lista:cuerpo.get_child(-1).size_flags_horizontal=Control.SIZE_EXPAND_FILL
  cuerpo=lista
 if d.status!="combat" or d.mode!="tactica":
  texto("Continúa en F2 para el reparto o la declaración.")
 elif d.pending:
  if d.pending.mine:
   boton("Esquivar",func():turno(d,"dodge",{"esquivar":true}))
   boton("Recibir",func():turno(d,"dodge",{"esquivar":false}))
  else:texto("Esperando reacción…")
 elif d.turn==yo.fid:
  # JSON entrega decimales y «in» distingue 5 de 5.0.
  celdas=yo.get("cells",[]).map(func(c):return int(c))
  if not celdas.is_empty():texto("Toca una casilla azul para moverte.",15,ORO)
  if objetivo.is_empty():texto("Elige un objetivo arriba.",16,ORO)
  if habilidad>=0:
   for a in yo.abilities:
    if a.i!=habilidad:continue
    texto(a.desc,16)
    var destino=yo.fid if a.get("lado")=="yo" else objetivo
    if destino!="":boton("Usar   ·   "+a.name,func():turno(d,"use",{"ab":habilidad,"target":destino}))
  boton("Finalizar turno",func():turno(d,"end"))
  for a in yo.abilities:
   if a.usable and not a.manual and not a.get("pide"):
    boton(a.name+"    ·    %d PA"%a.pa,func():habilidad=a.i;mostrar(d))
   else:texto(a.name+"   ·   "+str(a.blocked if a.get("blocked") else "F2"),15)
 else:texto("Esperando turno…")
 boton("Actualizar",func():pedido.emit({"accion":"pelea"}))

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
   if d.junto and (grupo=="ofertas" or e.get("cobrar")):
    var op="aceptar" if grupo=="ofertas" else "cobrar"
    boton(op.capitalize(),func():pedido.emit({"accion":op,"id":e.id}))
