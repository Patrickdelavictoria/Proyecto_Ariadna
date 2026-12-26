extends CanvasLayer
signal pedido(datos)
const Tema=preload("res://Tema.gd")
const Objeto3D=preload("res://Objeto3D.gd")
const VisorObjeto=preload("res://VisorObjeto.gd")
const ORO=Tema.ORO
const MARFIL=Tema.MARFIL
var cuerpo
var aviso
var datos={}
var indice=0

func _ready():
 layer=7
 hide()

func estilo(color):
 return Tema.caja(color,Color(Tema.BORDE,.25),8,10,0)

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

# Las imágenes de Maple están en lore/img y las de los objetos nuevos en media/items. null si no está en este equipo.
var retratos={}
func imagen_de(nombre):
 if not nombre:return null
 var ruta=ProjectSettings.globalize_path("res://../media/items/" if str(nombre).begins_with("/media/items/") else "res://../lore/img/")+str(nombre).get_file()
 if not retratos.has(ruta) and FileAccess.file_exists(ruta):
  retratos[ruta]=ImageTexture.create_from_image(Image.load_from_file(ruta))
 return retratos.get(ruta)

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
 for c in get_children():
  remove_child(c)
  c.queue_free()
 var antes=visible
 visible=d!=null
 if not visible:return
 # Mismo panel con datos nuevos: sin animación. Recién abierto: entra deslizándose.
 var mismo=antes and datos.get("tipo")==d.get("tipo")
 datos=d
 var base=PanelContainer.new()
 base.theme=Tema.tema()
 base.position=Vector2(684,85)
 base.size=Vector2(560,590)
 add_child(base)
 if not mismo and not quieto.call():
  base.modulate.a=0
  base.position.x+=48
  var t=base.create_tween().set_parallel()
  t.tween_property(base,"position:x",684.0,.22).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
  t.tween_property(base,"modulate:a",1.0,.18)
 var col=VBoxContainer.new()
 col.add_theme_constant_override("separation",6)
 base.add_child(col)
 cuerpo=col
 texto(d.tipo.to_upper(),13,Tema.ORO_SUAVE,Tema.cifras())
 texto(str(d.get("name","")),25,ORO,Tema.titulo())
 var raya=ColorRect.new()
 raya.color=Color(Tema.BORDE,.55)
 raya.custom_minimum_size=Vector2(0,1)
 col.add_child(raya)
 aviso=texto("",15,Tema.PELIGRO)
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
  "Supervivencia":supervivencia(d)
  "Explorar":
   for o in d.acciones:boton(o.texto,func():pedido.emit(o.duplicate()))
  "Resultado":
   texto(d.text,20)
   if d.get("detalle"):texto(d.detalle,16,ORO)
  "Pelea":pelea(d)
  "Charla":
   charla(d)
   if d.get("regalo"):entrega(d.regalo)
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
   if d.get("mascota"):acompanante(d.mascota)
   texto("HABILIDADES",16,ORO)
   for item in d.usable:texto(item,16)
  "Mochila":
   if d.inv.is_empty():texto("La mochila está vacía.")
   else:
    indice=clampi(indice,0,d.inv.size()-1)
    var it=d.inv[indice]
    var foto=imagen_de(it.get("img"))
    var id=Objeto3D.numero(it.get("id"))
    var modelo=Objeto3D.cargar(id)
    if modelo:
     var visor=VisorObjeto.new()
     cuerpo.add_child(visor)
     visor.preparar(id,modelo,quieto)
     var pista=texto("Arrastra para girar · Doble clic para centrar",14,Tema.TENUE)
     pista.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
    elif foto:cuerpo.add_child(estampa(foto,Vector2(0,82)))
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

# Barra de vida bajo cada luchador: verde los tuyos, roja los rivales.
func vida(pv,maximo,aliado):
 var barra=Control.new()
 barra.custom_minimum_size=Vector2(0,5)
 barra.draw.connect(func():
  var r=Rect2(Vector2(4,0),Vector2(barra.size.x-8,5))
  barra.draw_rect(r,Color("2c2436"))
  barra.draw_rect(Rect2(r.position,Vector2(r.size.x*clampf(float(pv)/maxf(1,maximo),0,1),5)),Color("6bcd96") if aliado else Color("e65c65")))
 cuerpo.add_child(barra)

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
 texto("RONDA %d      ·      %d PA      %d PM      %d PMA"%[d.round,yo.pa,yo.pm,yo.pma],15,ORO,Tema.cifras())
 if yo.get("reservas"):texto("   ·   ".join(yo.reservas),14,Tema.TENUE)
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
  if not a.dead and not a.fled:vida(a.pv,a.maxPv,a.side==yo.side)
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

# Un botón que pregunta antes de hacer algo que no se deshace.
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

func salida_encargo(e):
 confirmar("Abandonar encargo…","¿Dejar «"+e.titulo+"»? No podrás volver. Si sales en último lugar, el encargo termina.","Conservar encargo","Sí, abandonar",func():pedido.emit({"accion":"abandonar","id":e.id}))

# A 0 PV: hasta cinco intentos. Las mismas metas y los mismos textos que la ficha de la web.
const METAS=[90,80,70,60,50]
func supervivencia(d):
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

# El servidor elige la imagen de cada intervención. Sin presentación no se consulta.
const CARAS={
 "neutral":["Neutral","cdb67a"],"alegre":["Alegre","8de7b3"],
 "serio":["Serio","9ccaff"],"enojado":["Enojado","ff866c"],
 "triste":["Triste","a1acfa"],"sorprendido":["Sorprendido","ffe493"],
 "tsundere":["Tsundere","ff96b4"]}
var caras={}
func charla(d):
 if not d.get("known"):
  dicho(d.text,21)
  return
 var gesto=CARAS.get(d.get("face"),CARAS.neutral)
 var fila=HBoxContainer.new()
 fila.add_theme_constant_override("separation",16)
 cuerpo.add_child(fila)
 var marco=PanelContainer.new()
 marco.add_theme_stylebox_override("panel",Tema.caja(Tema.NOCHE_CLARA,Color(gesto[1]),9,4,1))
 marco.custom_minimum_size=Vector2(150,188)
 marco.size_flags_vertical=Control.SIZE_SHRINK_BEGIN
 fila.add_child(marco)
 marco.hide()
 var foto=TextureRect.new()
 foto.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
 foto.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
 foto.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR
 marco.add_child(foto)
 var anterior=cuerpo
 cuerpo=VBoxContainer.new()
 cuerpo.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 cuerpo.add_theme_constant_override("separation",10)
 fila.add_child(cuerpo)
 if d.get("title"):texto(d.title,15,Tema.TENUE)
 texto(gesto[0].to_upper(),16,Color(gesto[1]),Tema.cifras())
 dicho(d.text,20)
 cuerpo=anterior
 var ruta=d.get("img","")
 if not RegEx.create_from_string("^/npc/[0-9]{1,9}[?]v=[0-9]+(&cara=[a-z]+)?$").search(ruta):return
 if not caras.has(ruta):
  var bytes=PackedByteArray()
  if d.get("retrato"):bytes=Marshalls.base64_to_raw(d.retrato)
  elif get_parent().directo:
   var r=await get_parent().directo.http(HTTPClient.METHOD_GET,ruta,"",[],false)
   if r.estado==200:bytes=r.cuerpo
  if bytes.is_empty() or not is_instance_valid(foto) or not foto.is_inside_tree():return
  var img=Image.new()
  var err=ERR_INVALID_DATA
  match bytes[0]:
   82:err=img.load_webp_from_buffer(bytes)
   137:err=img.load_png_from_buffer(bytes)
   255:err=img.load_jpg_from_buffer(bytes)
  if err!=OK:return
  if max(img.get_width(),img.get_height())>512:
   var escala=512./max(img.get_width(),img.get_height())
   img.resize(maxi(1,int(img.get_width()*escala)),maxi(1,int(img.get_height()*escala)),Image.INTERPOLATE_BILINEAR)
  if caras.size()>=16:caras.erase(caras.keys()[0])
  caras[ruta]=ImageTexture.create_from_image(img)
 foto.texture=caras[ruta]
 marco.show()
