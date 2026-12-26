extends RefCounted
# Lo que se lleva encima. A la izquierda se busca, se filtra y se ordena; a la derecha, lo elegido y lo que se puede hacer con ello.
const Tema=preload("res://Tema.gd")
const Mesa=preload("res://Mesa.gd")
const Ficha=preload("res://panel/Ficha.gd")
const Objeto3D=preload("res://Objeto3D.gd")
const VisorObjeto=preload("res://VisorObjeto.gd")
const ORDENES=["Como llegó","Por nombre","Más cantidad","Lo puesto primero"]
static var busca=""
static var clase="Todo"
static var orden=0
static var en_lista=false
static var elegido=""

static func pintar(p,d):
 var cols=p.columnas([.55,.45],16)
 if not clase in clases(d):clase="Todo"
 # Lo último que se eligió puede haberse gastado, o no estar entre lo que se filtra.
 var lista=escoge(d)
 if not lista.any(func(it):return it.uid==elegido) and lista.size():elegido=lista[0].uid
 p.en(cols[0],func():izquierda(p,d,cols[1]))
 p.en(cols[1],func():detalle(p,d))

static func categoria(it):
 if it.get("almacen"):return "Almacén"
 if it.get("slot"):return "Equipo"
 if it.get("libro"):return "Libros"
 if it.get("material") or "material" in str(it.get("tipo")).to_lower():return "Materiales"
 return "Consumibles" if it.get("consumible") or it.get("efecto") or str(it.id)=="apple" else "Otros"

static func clases(d):
 var hay=["Todo"]
 for k in ["Equipo","Libros","Consumibles","Materiales","Otros","Almacén"]:
  if d.inv.any(func(it):return categoria(it)==k):hay.append(k)
 if d.equip.values().any(func(u):return u!=null):hay.append("Puesto")
 return hay

static func recupera(it):
 var c=it.get("consumible") if it.get("consumible") else {}
 var r=[]
 for par in [["pv","PV"],["mana","maná"],["energia","energía"]]:
  if c.get(par[0]):r.append("%s %s"%[str(c[par[0]]).trim_suffix(".0"),par[1]])
 return " · ".join(r)

static func pide(p,accion,extra={}):p.pedido.emit({"accion":accion,"desde":"Mochila"}.merged(extra))

# ---------- la lista ----------
static func izquierda(p,d,derecha):
 var fila=HBoxContainer.new()
 p.cuerpo.add_child(fila)
 var campo=LineEdit.new()
 campo.name="Buscar"
 campo.text=busca
 campo.placeholder_text="Buscar…"
 campo.clear_button_enabled=true
 campo.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 fila.add_child(campo)
 var como=p.pulsador("Lista" if not en_lista else "Mosaico",func():
  en_lista=not en_lista
  p.suena("click")
  p.mostrar(p.datos))
 como.name="Vista"
 fila.add_child(como)
 var hay=clases(d)
 if hay.size()>2:p.pestanas(hay,clase,func(k):
  clase=k
  p.mostrar(p.datos),14)
 var cuenta=HBoxContainer.new()
 p.cuerpo.add_child(cuenta)
 var total=p.texto("",14,Tema.TENUE,Tema.cifras())
 total.reparent(cuenta)
 total.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 total.size_flags_vertical=Control.SIZE_SHRINK_CENTER
 var va=p.pulsador(ORDENES[orden]+"  ⇅",func():
  orden=(orden+1)%ORDENES.size()
  p.suena("click")
  p.mostrar(p.datos))
 va.name="Orden"
 va.flat=true
 va.add_theme_font_size_override("font_size",14)
 cuenta.add_child(va)
 p.rodillo("objetos")
 var zona=p.cuerpo
 var llenar=func():
  p.vacia(zona)
  var lista=escoge(d)
  total.text=("%d de %d"%[lista.size(),d.inv.size()] if lista.size()<d.inv.size() else "%d objetos"%lista.size() if lista.size()!=1 else "1 objeto")+"    "+p.monedas(d.dinero)
  p.en(zona,func():
   if lista.is_empty():p.texto("La mochila está vacía." if d.inv.is_empty() else "Nada coincide.",16,Tema.TENUE)
   var caja=zona if en_lista else p.seguidas(7)
   p.en(caja,func():
    for it in lista:celda(p,d,it,derecha)))
 llenar.call()
 campo.text_changed.connect(func(t):
  busca=t
  llenar.call())

static func escoge(d):
 var puestos=d.equip.values()
 var q=Mesa.apodo(busca)
 var lista=[]
 for i in d.inv.size():
  var it=d.inv[i]
  var suya=categoria(it)
  if clase=="Puesto":
   if not it.uid in puestos:continue
  elif clase!="Todo" and suya!=clase:continue
  if q and not q in Mesa.apodo(" ".join([it.nombre,it.get("tipo"),it.get("rareza"),it.get("slot"),recupera(it),suya].map(func(x):return str(x)))):continue
  lista.append([it,i])
 var nota=func(x):return [0,x[0].nombre.to_lower(),-int(x[0].cant),0 if x[0].uid in puestos else 1][orden]
 if orden:lista.sort_custom(func(a,b):return nota.call(a)<nota.call(b) if nota.call(a)!=nota.call(b) else a[1]<b[1])
 return lista.map(func(x):return x[0])

static func celda(p,d,it,derecha):
 var puesto=it.uid in d.equip.values()
 var borde=Color(Tema.rareza(it.get("rareza")),.55)
 var elige=func():
  elegido=it.uid
  p.suena("click")
  for b in p.rollos.objetos.find_children("obj *","Button",true,false):Tema.resaltar(b,b.name=="obj "+it.uid,b.get_meta("borde") if b.name!="obj "+it.uid else Tema.ORO)
  p.vacia(derecha)
  p.en(derecha,func():detalle(p,d))
 var b
 if en_lista:
  b=p.placa(elige,func():
   var f=HBoxContainer.new()
   f.add_theme_constant_override("separation",10)
   p.cuerpo.add_child(f)
   if it.get("img"):f.add_child(p.dibujo(it.img,34,it.get("hue")))
   var col=VBoxContainer.new()
   col.size_flags_horizontal=Control.SIZE_EXPAND_FILL
   col.add_theme_constant_override("separation",0)
   f.add_child(col)
   p.en(col,func():
    p.texto(it.nombre+("   ×"+p.cantidad(it.cant) if int(it.cant)>1 else ""),15)
    p.texto("   ·   ".join(["Puesto" if puesto else "",it.get("rareza",""),recupera(it)].filter(func(x):return x)),13,Tema.TENUE)),
   it.uid==elegido,borde if it.uid!=elegido else null,7)
 else:
  b=p.placa(elige,func():
   if it.get("img"):p.cuerpo.add_child(p.dibujo(it.img,50,it.get("hue")))
   else:p.texto(it.nombre.left(1),28,Tema.TENUE,Tema.titulo()).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER,
   it.uid==elegido,borde if it.uid!=elegido else null,8,Vector2(66,66))
  if int(it.cant)>1:esquina(b,"×"+p.cantidad(it.cant),Control.PRESET_BOTTOM_RIGHT,Tema.MARFIL)
  if puesto:esquina(b,"◆",Control.PRESET_TOP_LEFT,Tema.ORO)
 b.name="obj "+it.uid
 b.set_meta("borde",borde)
 b.tooltip_text=it.nombre
 if it.uid==elegido:p.primero=b

static func esquina(b,t,donde,color):
 var l=Label.new()
 l.text=t
 l.add_theme_font_override("font",Tema.cifras())
 l.add_theme_font_size_override("font_size",14)
 l.add_theme_color_override("font_color",color)
 l.add_theme_color_override("font_outline_color",Color("15101d"))
 l.add_theme_constant_override("outline_size",6)
 l.set_anchors_and_offsets_preset(donde,Control.PRESET_MODE_MINSIZE,5)
 b.add_child(l)

# ---------- lo elegido ----------
static func detalle(p,d):
 var it=null
 for x in d.inv:
  if x.uid==elegido:it=x
 if it==null:return
 var fuera=p.cuerpo
 p.rodillo("detalle")
 var id=Objeto3D.numero(it.get("id"))
 var modelo=Objeto3D.cargar(id)
 if modelo:
  var visor=VisorObjeto.new()
  p.cuerpo.add_child(visor)
  visor.preparar(id,modelo,p.quieto,Vector2i(600,400))
  visor.tooltip_text="Arrastra para girar. Doble clic para centrar."
 elif it.get("img"):p.cuerpo.add_child(p.dibujo(it.img,148,it.get("hue")))
 p.texto(it.nombre+("   ×"+p.cantidad(it.cant) if int(it.cant)>1 else ""),21,Tema.ORO,Tema.titulo())
 p.pastillas([it.get("rareza"),it.get("tipo"),"Rango "+str(it.rango) if it.get("rango") else ""])
 if it.get("descripcion"):p.texto(it.descripcion,16)
 for par in datos(p,it):
  var f=HBoxContainer.new()
  f.add_theme_constant_override("separation",10)
  p.cuerpo.add_child(f)
  p.en(f,func():
   var l=p.texto(par[0],14,Tema.TENUE)
   l.custom_minimum_size.x=92
   l.autowrap_mode=TextServer.AUTOWRAP_OFF
   p.texto(par[1],15).size_flags_horizontal=Control.SIZE_EXPAND_FILL)
 var parrafos=[["Efecto",it.get("efecto_base")],["Efectos secundarios",it.get("efectos_secundarios")],["Propiedades",it.get("propiedades")]]
 for h in it.tecnicas if it.get("tecnicas") else []:parrafos.append([h.name,h.desc])
 for par in parrafos:
  if not par[1] or par[1]=="Ninguno.":continue
  p.texto(par[0],15,Tema.ORO)
  p.texto(par[1],15)
 for x in it.info if it.get("info") else []:p.texto("·   "+x,15)
 p.cuerpo=fuera
 acciones(p,d,it)

static func datos(p,it):
 var numeros=func(v,nombres):
  var r=[]
  for k in nombres:
   if v and v.get(k):r.append("%s %s"%[p.cantidad(v[k]),nombres[k]])
  return " · ".join(r)
 var r=[["Daño" if it.get("dano_base") else "Tipo"," · ".join([it.get("dano_base"),it.get("tipo_dano"),it.get("elemento")].filter(func(x):return x).map(func(x):return str(x)))],["Crítico",it.get("critico")],
  ["Cuesta",numeros.call(it.get("coste"),{"pa":"PA","pm":"PM","mana":"de maná","energia":"de energía"})],["Recupera",recupera(it)],
  ["Bonos"," · ".join((it.bonos if it.get("bonos") else []).map(func(b):return "%s %s%s"%[b.stat,"+" if b.val>0 else "",p.cantidad(b.val)]))],
  ["Le quedan","%s usos"%p.cantidad(it.quedan) if it.get("quedan")!=null else ""],["Usos",it.get("usos")],["Recarga",it.get("recuperacion")],
  ["Enseña",", ".join(it.ensena) if it.get("ensena") else ""],["Peso",it.get("peso")],["Estado",it.get("estado")],["Clase",it.get("clasificacion")],["Subtipo",it.get("subtipo")],
  ["Origen",it.get("origen")],["Obtención",it.get("obtencion")],["Referencia",it.get("identificador")]]
 return r.filter(func(x):return x[1] and str(x[1])!="No aplica").map(func(x):return [x[0],p.cantidad(x[1])])

static func acciones(p,d,it):
 var pelea=d.get("peleando",false)
 var hueco=d.equip.find_key(it.uid)
 if str(it.id)=="apple" and not d.raza and d.offer.is_empty() and not pelea:
  var sera=Ficha.de_id(d.razas,d.get("razaElegida"))
  p.confirmar("Comer la manzana","Dejarás de ser humano y serás %s para siempre."%sera.name if sera else "Saldrán cinco razas para elegir y quedarán guardadas.","Todavía no","Sí, comerla",func():pide(p,"apple"))
 if str(it.id)=="lamp":p.boton("Apagar" if d.get("lit") else "Encender",func():pide(p,"light"))
 if it.get("suerte") and hueco and not pelea:
  if d.get("suerte"):p.texto("Activo: +%s en tu próximo contenedor."%p.cantidad(d.suerte),15,Tema.ORO)
  elif it.get("quedan")!=null and int(it.quedan)==0:p.texto("Ya no le quedan usos.",15,Tema.TENUE)
  else:p.boton("Activar   ·   +%s en tu próximo contenedor"%p.cantidad(it.suerte),func():pide(p,"suerte",{"uid":it.uid}))
 if it.get("slot"):
  if hueco:p.boton("Quitar",func():pide(p,"unequip",{"slot":hueco}))
  else:p.boton("Equipar",func():pide(p,"equip",{"uid":it.uid}))
  if pelea:p.texto("En pelea cuesta 1 PA y solo se puede en tu turno.",14,Tema.TENUE)
 var gasta=it.get("libro") or it.get("consumible") or it.get("efecto") and str(it.id)!="apple"
 if it.get("efecto") is Dictionary and it.efecto.get("reroll"):p.texto("Se usa en una máquina de premios, justo después de una tirada.",15,Tema.TENUE)
 elif gasta and pelea:p.texto("En pelea se usa desde tu turno, con P.",15,Tema.TENUE)
 elif gasta:p.boton("Leer y aprender" if it.get("libro") else "Usar",func():pide(p,"use",{"uid":it.uid}))
 if not pelea and (it.get("almacen") or it.get("material") and Ficha.tiene(d,Ficha.RAKUN)):p.boton("Sacar del almacén" if it.get("almacen") else "Guardar en el almacén",func():pide(p,"almacen",{"uid":it.uid}))
