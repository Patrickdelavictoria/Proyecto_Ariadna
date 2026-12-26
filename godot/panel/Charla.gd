extends RefCounted
# Hablar con alguien: lo que dice y con qué gesto, lo que se le contesta y, en una mesa con DM, lo que se le puede pedir
# además (que acompañe, contratarlo, despedirse, atacarlo) y decirle otra cosa, que contesta el DM en «Narrar».
const Tema=preload("res://Tema.gd")
# El servidor elige la imagen de cada intervención. Sin presentación no se consulta.
const CARAS={
 "neutral":["Neutral","cdb67a"],"alegre":["Alegre","8de7b3"],
 "serio":["Serio","9ccaff"],"enojado":["Enojado","ff866c"],
 "triste":["Triste","a1acfa"],"sorprendido":["Sorprendido","ffe493"],
 "tsundere":["Tsundere","ff96b4"]}
# El vínculo con cada quien, con los colores de la web (public/npcs.js).
const LAZOS={"Aliado":"5fbf7f","Amistoso":"93c4a2","Neutral":"c9c6b8","Desconfiado":"e0b23a","Hostil":"e05656","Desconocida":"8d8c84"}
const LARGO=480
static var caras={}
static var borrador={}      # lo que se le iba escribiendo a cada quien, por si la ventana se repinta

static func lazo(nombre):return Color(LAZOS.get(nombre,"cccccc"))

# Hasta cuándo acompaña alguien. Sin fecha, mientras el DM no diga otra cosa.
static func plazo(hasta):
 return "hasta el "+Tema.dia(float(hasta)/1000.,true) if hasta else "sin plazo"

# Si se tiró un dado para convencerle, nada se ve hasta que cae.
static func pintar(p,d):
 if d.get("tirada"):p.bandeja(d.tirada,func():todo(p,d))
 else:todo(p,d)

static func todo(p,d):
 dice(p,d)
 if d.get("regalo"):p.entrega(d.regalo)
 for o in d.get("options",[]):
  # Se avisa antes de elegir si con eso se presenta o si la charla acaba ahí.
  var nota="Te presentas" if o.get("presenta") else "Termina la charla" if o.get("fin") else ""
  p.boton(str(o.text)+("     ·   "+nota if nota else ""),func():p.pedido.emit({"accion":"choose","token":d.token,"node":d.node,"i":o.i}))
 var t=d.get("trato")
 if t==null:return
 decir(p,d,t)
 pedir(p,d,t)

static func dice(p,d):
 if not d.get("known"):
  p.dicho(d.text,21)
  return
 var gesto=CARAS.get(d.get("face"),CARAS.neutral)
 var fila=HBoxContainer.new()
 fila.add_theme_constant_override("separation",16)
 p.cuerpo.add_child(fila)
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
 var caja=VBoxContainer.new()
 caja.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 caja.add_theme_constant_override("separation",10)
 fila.add_child(caja)
 p.en(caja,func():
  if d.get("title"):p.texto(d.title,15,Tema.TENUE)
  if d.get("relation"):p.pastillas([d.relation],lazo(d.relation))
  p.texto(gesto[0].to_upper(),16,Color(gesto[1]),Tema.cifras())
  p.dicho(d.text,20))
 var ruta=str(d.get("img",""))
 if not RegEx.create_from_string("^/npc/[0-9]{1,9}[?]v=[0-9]+(&cara=[a-z]+)?$").search(ruta):return
 if not caras.has(ruta):
  var bytes=PackedByteArray()
  var mesa=p.get_parent().get("directo") if p.get_parent() else null
  if d.get("retrato"):bytes=Marshalls.base64_to_raw(d.retrato)
  elif mesa:
   var r=await mesa.http(HTTPClient.METHOD_GET,ruta,"",[],false)
   if r.estado==200:bytes=r.cuerpo
  var cara=p.textura(bytes,512)
  if cara==null or not is_instance_valid(foto) or not foto.is_inside_tree():return
  if caras.size()>=16:caras.erase(caras.keys()[0])
  caras[ruta]=cara
 foto.texture=caras[ruta]
 marco.show()

# Lo que el diálogo no contempla sigue siendo cosa del DM: se le escribe aquí y contesta en «Narrar».
static func decir(p,d,t):
 p.raya()
 if t.get("espera"):
  p.texto("Antes lanza el D20 de tu acción anterior, en «Narrar» (T)." if t.espera=="tirar" else "Tu DM todavía no ha respondido tu acción anterior. Mírala en «Narrar» (T).",14,Tema.TENUE)
  return
 p.texto("¿Otra cosa? Escríbela: te contesta tu DM." if d.get("options",[]).size() else "Dile algo: te contesta tu DM.",14,Tema.TENUE)
 var fila=HBoxContainer.new()
 fila.add_theme_constant_override("separation",8)
 p.cuerpo.add_child(fila)
 var campo=LineEdit.new()
 campo.name="Decir"
 campo.max_length=LARGO
 campo.placeholder_text="Le pregunto por…"
 campo.text=borrador.get(d.token,"")
 campo.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 fila.add_child(campo)
 campo.text_changed.connect(func(s):borrador[d.token]=s)
 var enviar=func(_s=""):
  var s=campo.text.strip_edges()
  if s=="":
   p.avisa("Escribe primero qué le dices.")
   return
  borrador.erase(d.token)
  p.pedido.emit({"accion":"decir","token":d.token,"texto":s})
 campo.text_submitted.connect(enviar)
 fila.add_child(p.pulsador("Decir",enviar))

# Lo que se le puede pedir además de hablar. Qué se ofrece con cada quien lo dice la mesa (ofertas, en src/companeros.js).
static func pedir(p,d,t):
 var puede=t.get("puede")
 var sigue=t.get("sigue")
 var mio=sigue!=null and sigue.get("mio",false)
 if puede==null and not mio and not t.get("ataca") and not t.get("pedido"):return
 p.raya()
 var va=func(modo):p.pedido.emit({"accion":"acompanar","modo":modo,"npc":d.npc})
 if mio:
  p.texto("Te acompaña   ·   "+plazo(sigue.get("hasta")),14,Tema.ORO_SUAVE)
  p.confirmar("Que deje de acompañarme…","¿Despedirte? Se quedará donde está.","Que siga conmigo","Sí, despedirme",func():va.call("leave"))
 if puede!=null:
  if puede.get("convencer"):
   var ya=puede.get("intentado",false)
   p.boton("Hoy ya se lo pediste" if ya else "Pedirle que me acompañe",func():va.call("ask")).disabled=ya
  if puede.get("contratar")!=null:
   var precio=int(puede.contratar)
   var dias=int(puede.get("dias",1))
   var cuanto="%s por %s"%[p.monedas(precio),"un día" if dias==1 else "%d días"%dias]
   if int(t.get("dinero",0))<precio:p.boton("Contratar   ·   %s   ·   No te alcanza"%cuanto,null).disabled=true
   else:p.confirmar("Contratar   ·   "+cuanto,"¿Contratar a %s por %s?"%[d.name,p.monedas(precio)],"Todavía no","Sí, contratar",func():va.call("hire"))
 if t.get("pedido"):
  p.texto("Tu DM está decidiendo tu ataque.",14,Tema.TENUE)
  p.boton("Retirar la petición",func():p.pedido.emit({"accion":"retirar"}))
 elif t.get("ataca"):
  var b=p.confirmar("Atacar…","¿Atacar a %s? Tu DM decide si empieza la pelea."%d.name,"Mejor no","Sí, atacar",func():p.pedido.emit({"accion":"atacar","token":d.token}))
  # Que no se confunda con lo demás.
  Tema.resaltar(b,false,Color(Tema.PELIGRO,.55))
  b.add_theme_color_override("font_color",Tema.PELIGRO)
