extends RefCounted
# La hoja del personaje, por pestañas. Qué se puede hacer lo decide la mesa: aquí se ve y se pide.
const Tema=preload("res://Tema.gd")
const Golpes=preload("res://Golpes.gd")
const Mesa=preload("res://Mesa.gd")
const STATS={"FUE":"Fuerza","CON":"Constitución","AGI":"Agilidad","DES":"Destreza","INT":"Inteligencia","SAB":"Sabiduría","CAR":"Carisma"}
const DERIVADAS={"PV":"Vida","PMA":"Maná","PE":"Energía","ATKF":"Ataque físico","ATKM":"Ataque mágico","DEFF":"Defensa física","DEFM":"Defensa mágica","ESQ":"Esquiva",
 "PREF":"Precisión física","PREM":"Precisión mágica","INI":"Iniciativa","PA":"PA por ronda","PM":"PM por ronda","HAB":"Habilidades a la vez"}
const BONOS=["FUE","AGI","DES","CON","INT","SAB","CAR"]      # el orden en que el catálogo escribe los de cada raza
const TIPOS={"fisico":"Física","magico":"Mágica","efecto":"De efecto","invocacion":"Invocación","mixto":"Mixta","verdadero":"Daño verdadero","cura":"Curación"}
# Las de Joyería y Especiales se repiten: se enseñan las ocupadas y una libre de cada clase.
const CASILLAS={"Cabeza":{"casco":"Casco","cara":"Cara"},
 "Cuerpo":{"armadura":"Armadura","capa":"Capa","hombro_i":"Hombrera izq.","hombro_d":"Hombrera der.","guantes":"Guantes","cinturon":"Cinturón","piernas":"Piernas","botas":"Botas"},
 "Armas":{"mano1":"Mano 1","mano2":"Mano 2"},"Joyería":{"anillo":["Anillo",8],"pulsera":["Pulsera",2]},
 "Especiales":{"foco":"Foco o grimorio","reliquia":["Reliquia",5],"talisman":["Talismán",5],"especial":["Especial",3]}}
# Lo que algunas razas llevan fuera de la pelea.
const RAKUN="RAC-RAKUN-PAS-002"
const KITSUNE="RAC-KITSUNE-PAS-002"
const HOBBIT="RAC-HOBBIT-ACT-002"
const HAMUSUTA="RAC-HAMUSUTA-PAS-002"

static var pestana="Personaje"
static var puntos={}           # reparto sin confirmar
static var abiertas={}         # habilidades con su descripción entera
static var grupo="Todas"
static var casilla=""

static func pintar(p,d):
 var hojas=["Personaje","Estadísticas","Habilidades","Equipo"]
 if d.recetas.size():hojas.append("Recetas")
 if vigentes(d).size() or [RAKUN,KITSUNE,HOBBIT,HAMUSUTA].any(func(c):return tiene(d,c)):hojas.append("Raza")
 hojas.append("Registro")
 if d.get("elige") or not pestana in hojas:pestana="Personaje"
 p.pestanas(hojas,pestana,func(k):ir(p,k))
 if pestana!="Equipo":p.rodillo(pestana)
 match pestana:
  "Personaje":personaje(p,d)
  "Estadísticas":estadisticas(p,d)
  "Habilidades":habilidades(p,d)
  "Equipo":equipo(p,d)
  "Recetas":recetas(p,d)
  "Raza":raza(p,d)
  "Registro":
   for x in d.log:
    p.texto(x.message,16)
    p.texto(("Tu DM" if int(x.actor)>18 else "Tú")+"   ·   "+Tema.dia(x.created/1000.,true),13,Tema.TENUE)
    p.raya()

static func ir(p,k):
 pestana=k
 p.datos.erase("elige")
 repintar(p)

static func repintar(p):
 p.datos.hecho=""
 p.mostrar(p.datos)

static func pide(p,accion,extra={}):p.pedido.emit({"accion":accion,"desde":"Ficha"}.merged(extra))
static func tiene(d,codigo):return d.abilities.any(func(a):return codigo in str(a.get("codigo",""))+str(a.get("desc","")))
static func vigentes(d):return d.get("st",[]).filter(func(x):return float(x.get("caduca") if x.get("caduca") else 0)>Time.get_unix_time_from_system()*1000)
static func con_signo(n,p):return ("+" if n>=0 else "−")+p.cantidad(absf(snappedf(n,.01)))
static func de_id(lista,id):
 for x in lista:
  if str(x.id)==str(id):return x
 return null

# ---------- personaje ----------
static func personaje(p,d):
 if d.offer.size():ofrece(p,d)
 if d.get("puntosLibres"):
  p.renglon("","Tienes %d puntos por repartir"%d.puntosLibres,"Cada uno sube una estadística para siempre.",p.pulsador("Repartir",func():ir(p,"Estadísticas")),null,44,true)
 for x in d.get("pendientes",[]):p.renglon("",x.nombre,"Tu DM registrará lo que aprendes." if x.get("libro") else "Tu DM diseñará contigo la habilidad.",null,null,44,true)
 var cols=p.columnas([.36,.64])
 p.en(cols[0],func():retrato(p,d))
 p.en(cols[1],func():
  var sera=de_id(d.razas,d.get("razaElegida"))
  p.pastillas([d.raza if d.raza else "Humano   ·   será "+sera.name if sera else "Humano","Nivel "+p.cantidad(d.nivel),
   "%d cm"%d.altura if d.get("altura") else "","%d kg"%d.peso if d.get("peso") else "",d.raiz,d.clases])
  if raiz(d.raiz):p.texto(raiz(d.raiz),15,Tema.TENUE)
  p.medida("Experiencia",d.xp,d.xpMax,Tema.ORO)
  for i in 3:p.medida(["Vida","Maná","Energía"][i],d.cur[["pv","pma","pe"][i]],d.max[["pv","pma","pe"][i]],Tema.BARRAS[i])
  if d.dead:p.texto("Está a 0 PV.",16,Tema.PELIGRO)
  p.texto("Llevas   "+p.monedas(d.dinero),17,Tema.ORO,Tema.cifras()))
 if d.get("mascota"):p.acompanante(d.mascota)
 for par in [["CÓMO ERES",d.rasgos],["QUIÉN ERAS",d.desc],["NOTAS",d.notas],["SECUELAS",d.secuelas],["ALIADOS",d.aliados],["RESISTES",d.res],["TE HACE MÁS DAÑO",d.deb],["NO TE AFECTA",d.inm]]:
  if not par[1]:continue
  p.texto(par[0],14,Tema.ORO)
  for renglon in str(par[1]).split("\n",false):
   var bueno=renglon.begins_with("Ventaja:")
   var malo=renglon.begins_with("Debilidad:")
   if bueno or malo:renglon=("+   " if bueno else "−   ")+renglon.substr(renglon.find(":")+1).strip_edges()
   p.texto(renglon,16,Color("9fdcb4") if bueno else Color("f0a79b") if malo else Tema.MARFIL,Tema.texto())

# Qué potencia la raíz espiritual (el cálculo está en pasivaRaiz, src/creacion.js).
static func raiz(t):
 if str(t).to_lower().begins_with("nula"):return "Tu raíz duplica tu daño sin elemento."
 var de=str(t).get_slice("(",1).trim_suffix(")") if "(" in str(t) else ""
 return "Tu raíz duplica tu daño de %s."%de.to_lower() if de else ""

# El propio personaje, de pie. Se gira arrastrando.
class Retrato extends TextureRect:
 var gente
 var nombre=""
 var giro=.38
 func _process(_dt):
  texture=gente.retrato(nombre)
  if texture:gente.posar(giro)
 func _gui_input(e):
  if e is InputEventMouseMotion and e.button_mask&MOUSE_BUTTON_MASK_LEFT:
   giro+=e.relative.x*.012
   accept_event()

static func retrato(p,d):
 var j=p.get_parent()
 var gente=j.get("gente")
 var foto=Retrato.new()
 foto.gente=gente
 foto.nombre=d.name
 foto.custom_minimum_size=Vector2(0,292)
 foto.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
 foto.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_COVERED
 var en_3d=gente!=null and gente.tiene(d.name)
 foto.set_process(en_3d)
 if en_3d:foto.mouse_default_cursor_shape=Control.CURSOR_DRAG
 else:
  foto.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
  # Quien aún no tiene cuerpo en 3D enseña su lámina o, si no hay, la figura con que se le ve en el mapa.
  if d.get("img"):p.pintar(foto,d.img)
  elif j.has_method("hojas_de"):
   foto.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
   foto.draw.connect(func():
    for k in j.hojas_de(j.estado.get("aspecto","")):
     if j.arte.has(k):foto.draw_texture_rect_region(j.arte[k],Rect2((foto.size-Vector2(240,240))/2,Vector2(240,240)),Rect2(48,0,48,48)))
 p.tarjeta(func():p.cuerpo.add_child(foto))

# ---------- razas ----------
static func imagen_de_raza(p,id,lado):
 var foto=p.dibujo("/media/vistas/"+str(id).replace("_","-")+".png",lado)
 foto.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
 p.cuerpo.add_child(foto)

static func bonos(r):
 var lista=[]
 for i in 7:
  if r.bonus[i]:lista.append("%s\u00a0+%d"%[BONOS[i],r.bonus[i]])
 return lista

# Una carta por raza, para elegir. «rotulo» dice qué pone el botón de cada una. Sus dibujos miden 96 px.
static func cartas(p,razas,marcada,rotulo,fn,lado=96):
 var cols=p.columnas(razas.map(func(_r):return 1.),10)
 for i in razas.size():
  var r=razas[i]
  p.en(cols[i],func():
   p.tarjeta(func():
    imagen_de_raza(p,r.id,lado)
    p.texto(r.name,18,Tema.ORO).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
    if lado>100:p.pastillas(bonos(r))
    else:p.texto("   ".join(bonos(r)),14,Tema.TENUE).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
    var aire=Control.new()
    aire.size_flags_vertical=Control.SIZE_EXPAND_FILL
    p.cuerpo.add_child(aire)
    var b=p.boton(rotulo.call(r),func():fn.call(r))
    b.name="raza "+r.id
    if r.id==marcada:Tema.resaltar(b)
   ,r.id==marcada).size_flags_vertical=Control.SIZE_EXPAND_FILL)

# Las cinco de la manzana, para quien no eligió la suya al crear el personaje.
static var elegida=""
static func ofrece(p,d):
 p.texto("Elige una de tus cinco razas",21,Tema.ORO,Tema.titulo())
 p.texto("Se conservan aunque cierres esta ventana. La elección es para siempre.",15,Tema.TENUE)
 cartas(p,d.offer.map(func(id):return de_id(d.razas,id)),elegida,func(r):return "Elegida" if r.id==elegida else "Elegir",func(r):
  elegida=r.id
  repintar(p))
 var r=de_id(d.razas,elegida) if elegida in d.offer else null
 if r:p.confirmar("Convertirme en "+r.name,"¿Elegir %s para siempre?"%r.name,"Lo pienso un poco más","Sí, soy "+r.name,func():pide(p,"choose",{"race":r.id}))
 p.raya()

# Lo que cambia al tomar una raza.
static func estreno(p,d):
 imagen_de_raza(p,d.raza.id,192)
 p.texto("Dejas de ser humano. Tu cuerpo ya no es el que cayó aquí.",18).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
 p.pastillas(bonos(d.raza),Tema.ORO)
 if d.aprende.size():p.texto("APRENDES",15,Tema.ORO)
 for a in d.aprende:p.renglon("",a.name,limpia(a))

# ---------- estadísticas ----------
static func estadisticas(p,d):
 var libres=int(d.puntosLibres) if d.get("puntosLibres") else 0
 var puestos=0
 for k in puntos:puestos+=puntos[k]
 if puestos>libres:
  puntos={}
  puestos=0
 if libres:
  p.tarjeta(func():
   p.texto("Puntos por repartir   %d"%(libres-puestos),19,Tema.ORO)
   if puestos==0:p.texto("Cada uno sube una estadística para siempre. Súbelas con + y confirma al final.",15,Tema.TENUE)
   else:
    var van=puntos.keys().filter(func(k):return puntos[k]).map(func(k):return "%s +%d"%[STATS[k],puntos[k]])
    p.texto("   ·   ".join(van),16)
    p.confirmar("Confirmar el reparto","¿Poner %s? No se puede deshacer."%", ".join(van),"Todavía no","Sí, repartir",func():
     var lista=[]
     for k in puntos:
      for i in puntos[k]:lista.append(k)
     puntos={}
     pide(p,"assign",{"stats":lista}))
  ,true,null,8)
 var cols=p.columnas([.58,.42])
 p.en(cols[0],func():
  p.cuerpo.add_theme_constant_override("separation",6)
  renglon_de_stat(p,"",["Base","Bonos","Total"],14)
  for k in STATS:
   var suma=puntos.get(k,0)
   var total=float(d.derived[k])+suma
   var bono=total-float(d.stats[k])
   p.tarjeta(func():renglon_de_stat(p,k,[p.cantidad(d.stats[k]),con_signo(bono,p) if absf(bono)>.001 else "·",p.cantidad(snappedf(total,.01))],17,libres,libres>puestos,suma),suma>0,null,5 if libres else 9))
 p.en(cols[1],func():
  p.tarjeta(func():
   for k in DERIVADAS:par(p,DERIVADAS[k],p.cantidad(snappedf(float(d.derived.get(k,0)),.01)))))
 var de={}
 for b in d.bonos:
  if not de.has(b.src):de[b.src]={}
  de[b.src][b.stat]=de[b.src].get(b.stat,0)+b.val
 if de.size():p.texto("DE DÓNDE SALEN TUS BONOS",14,Tema.ORO)
 for src in de:p.renglon("",src,"   ·   ".join(de[src].keys().map(func(k):return k+" "+con_signo(de[src][k],p))))

# Un nombre y, al otro lado, cuánto.
static func par(p,nombre,cuanto):
 var f=HBoxContainer.new()
 p.cuerpo.add_child(f)
 p.en(f,func():
  p.texto(nombre,15,Tema.TENUE).size_flags_horizontal=Control.SIZE_EXPAND_FILL
  p.texto(cuanto,16,Tema.MARFIL,Tema.cifras()).autowrap_mode=TextServer.AUTOWRAP_OFF)

static func renglon_de_stat(p,k,valores,letra,libres=0,queda=false,suma=0):
 var f=HBoxContainer.new()
 f.add_theme_constant_override("separation",6)
 p.cuerpo.add_child(f)
 p.en(f,func():
  var nombre=p.texto(STATS.get(k,""),16)
  nombre.size_flags_horizontal=Control.SIZE_EXPAND_FILL
  nombre.size_flags_vertical=Control.SIZE_SHRINK_CENTER
  for i in 3:
   var l=p.texto(valores[i],letra+(4 if i==2 and k else 0),Tema.TENUE if k=="" or i<2 else Tema.ORO,Tema.cifras())
   l.custom_minimum_size.x=52
   l.autowrap_mode=TextServer.AUTOWRAP_OFF
   l.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
   l.size_flags_vertical=Control.SIZE_SHRINK_CENTER
  if not libres:return
  for paso in [-1,1]:
   var b=p.pulsador("−" if paso<0 else "+",func():
    puntos[k]=puntos.get(k,0)+paso
    p.suena("click")
    repintar(p),suma>0 if paso<0 else queda)
   b.name=("menos " if paso<0 else "mas ")+k
   b.tooltip_text=("Quitar un punto de " if paso<0 else "Sumar un punto a ")+STATS[k]
   f.add_child(b))

# ---------- habilidades ----------
static func habilidades(p,d):
 var tope=int(floorf(float(d.derived.get("HAB",6))))
 p.texto("Equipadas   %d de %d"%[d.abEquip.size(),tope],17,Tema.ORO,Tema.cifras())
 p.texto("Las equipadas se usan en pelea. El golpe básico siempre está.",15,Tema.TENUE)
 if d.abilities.is_empty():
  p.texto("Todavía no tienes habilidades propias.",17)
  return
 p.pestanas(["Todas","Equipadas","Guardadas","Activas","Pasivas"],grupo,func(k):
  grupo=k
  repintar(p),14)
 var lista=d.abilities.filter(func(a):return {"Equipadas":a.equipped,"Guardadas":not a.equipped,"Activas":not a.pasiva,"Pasivas":a.pasiva}.get(grupo,true))
 if lista.is_empty():p.texto("Ninguna de este grupo.",16)
 for a in lista:
  p.tarjeta(func():
   var f=HBoxContainer.new()
   f.add_theme_constant_override("separation",12)
   p.cuerpo.add_child(f)
   var col=VBoxContainer.new()
   col.size_flags_horizontal=Control.SIZE_EXPAND_FILL
   col.add_theme_constant_override("separation",3)
   f.add_child(col)
   p.en(col,func():
    p.texto(a.name,18,Tema.ORO if a.equipped else Tema.MARFIL,Tema.negrita())
    p.texto(coste(a),14,Tema.TENUE))
   if not d.get("peleando"):
    var b=p.pulsador("Guardar" if a.equipped else "Equipar",func():pide(p,"ability",{"id":a.id}),a.equipped or d.abEquip.size()<tope)
    b.name="hab "+str(a.id)
    b.size_flags_vertical=Control.SIZE_SHRINK_CENTER
    f.add_child(b)
   var que=limpia(a)
   var entera=abiertas.has(a.id)
   if entera and familia(a):p.texto(familia(a),14,Tema.TENUE)
   if que=="":return
   var l=p.texto(que,15)
   if que.length()<150 and not familia(a):return
   if not entera:
    l.max_lines_visible=2
    l.text_overrun_behavior=TextServer.OVERRUN_TRIM_WORD_ELLIPSIS
   var mas=p.pulsador("Ver menos" if entera else "Ver todo",func():
    if entera:abiertas.erase(a.id)
    else:abiertas[a.id]=true
    repintar(p))
   mas.name="ver "+str(a.id)
   mas.flat=true
   mas.add_theme_font_size_override("font_size",14)
   mas.size_flags_horizontal=Control.SIZE_SHRINK_BEGIN
   p.cuerpo.add_child(mas)
  ,false,Color(Golpes.COLORES.get(str(a.get("estilo","")),"8d7bb0")))

# La descripción sin su código de catálogo ni las familias con que empiezan las antiguas («Racial / Activa / Potenciación.»).
static func limpia(a):
 var t=RegEx.create_from_string("^[A-ZÑ]+(-[A-ZÑ0-9]+)+[.]\\s*").sub(str(a.get("desc") if a.get("desc") else ""),"")
 return t.substr(familia(a,t).length()).strip_edges()
static func familia(a,t=null):
 if t==null:t=RegEx.create_from_string("^[A-ZÑ]+(-[A-ZÑ0-9]+)+[.]\\s*").sub(str(a.get("desc") if a.get("desc") else ""),"")
 var m=RegEx.create_from_string("^([^./]{2,60}( / [^./]{2,80})+[.]\\s*)+").search(t)
 return m.get_string() if m else ""

static func coste(a):
 var r=["Pasiva" if a.pasiva else TIPOS.get(a.tipo,str(a.tipo).capitalize())]
 for par in [["pa","%s PA"],["mana","%s de maná"],["en","%s de energía"],["recarga","recarga %s turnos"],["usos","%s por combate"]]:
  if a.get(par[0]):r.append(par[1]%str(a[par[0]]).trim_suffix(".0"))
 if a.get("dias"):r.append("%d al día"%(a.por_dia if a.get("por_dia") else 1) if int(a.dias)==1 else "%d cada %d días"%[a.por_dia if a.get("por_dia") else 1,a.dias])
 if a.get("base") and str(a.base)!="0":r.append("daño base "+str(a.base))
 if a.get("aprendida"):r.append("aprendida, rinde al %d %%"%a.eficacia)
 return "   ·   ".join(r)

# ---------- equipo ----------
static func en_casilla(d,k):
 var uid=d.equip.get(k)
 for it in d.inv:
  if uid and it.uid==uid:return it
 return null

# Las armas de dos manos y los escudos también van en las manos (slotKeys en src/rules.js).
static func cabe(it,k):
 var t=str(it.get("slot") if it.get("slot") else "")
 if k in ["mano1","mano2"]:return t in ["mano","secundaria","dosmanos","pesada"]
 if k.begins_with("hombro"):return t=="hombrera"
 return t!="" and t==k.rstrip("0123456789")

# A la izquierda las casillas; a la derecha, la elegida y lo que se le puede poner.
static func equipo(p,d):
 var grupos={}
 var todas={}
 for g in CASILLAS:
  grupos[g]=[]
  for k in CASILLAS[g]:
   var nombre=CASILLAS[g][k]
   if nombre is String:
    grupos[g].append([k,nombre])
    continue
   var libre=false
   for i in range(1,nombre[1]+1):
    var ocupada=en_casilla(d,k+str(i))!=null
    if ocupada or not libre:grupos[g].append([k+str(i),nombre[0]])
    libre=libre or not ocupada
  for x in grupos[g]:todas[x[0]]=x[1]
 if not todas.has(casilla):
  # Se empieza por algo que ya lleve puesto.
  var puestas=todas.keys().filter(func(k):return en_casilla(d,k)!=null)
  casilla=puestas[0] if puestas.size() else "mano1"
 var cols=p.columnas([.62,.38],16)
 p.en(cols[0],func():
  p.rodillo("casillas")
  for g in grupos:
   p.texto(g.to_upper(),13,Tema.ORO)
   p.en(p.seguidas(7),func():
    for x in grupos[g]:hueco(p,d,x[0],x[1])))
 p.en(cols[1],func():probador(p,d,casilla,todas[casilla]))

static func hueco(p,d,k,nombre):
 var it=en_casilla(d,k)
 var b=p.placa(func():
  casilla=k
  p.suena("click")
  repintar(p)
 ,func():
  if it:p.cuerpo.add_child(p.dibujo(it.get("img"),46,it.get("hue")))
  var l=p.texto(it.nombre if it else nombre,13,Tema.MARFIL if it else Tema.TENUE,Tema.texto())
  l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
  l.max_lines_visible=2
  l.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
 ,casilla==k,Color(Tema.rareza(it.get("rareza")),.6) if it and casilla!=k else null,7,Vector2(100,92) if it else Vector2(100,46))
 b.name="casilla "+k
 b.tooltip_text=nombre+("   ·   "+it.nombre if it else "   ·   vacía")

static func probador(p,d,k,nombre):
 var it=en_casilla(d,k)
 p.texto(nombre,21,Tema.ORO,Tema.titulo())
 if d.get("peleando"):p.texto("En pelea, cambiar una pieza cuesta 1 PA y solo se puede en tu turno.",14,Tema.ORO)
 p.rodillo("puesto")
 if it:
  p.cuerpo.add_child(p.dibujo(it.get("img"),128,it.get("hue")))
  p.texto(it.nombre,18,Tema.MARFIL,Tema.negrita())
  if resumen(it):p.texto(resumen(it),14,Tema.TENUE)
  p.boton("Quitar",func():pide(p,"unequip",{"slot":k}))
 var puestos=d.equip.values()
 var lista=d.inv.filter(func(x):return cabe(x,k) and not x.uid in puestos and not x.get("almacen"))
 if lista.is_empty():p.texto("No llevas nada%s que vaya aquí."%(" más" if it else ""),15,Tema.TENUE)
 else:p.texto("CAMBIAR POR" if it else "TOCA LO QUE TE QUIERAS PONER",13,Tema.ORO)
 for x in lista:
  var b=p.placa(func():pide(p,"equip",{"uid":x.uid,"slot":k}),func():
   var f=HBoxContainer.new()
   f.add_theme_constant_override("separation",10)
   p.cuerpo.add_child(f)
   if x.get("img"):f.add_child(p.dibujo(x.img,40,x.get("hue")))
   var col=VBoxContainer.new()
   col.size_flags_horizontal=Control.SIZE_EXPAND_FILL
   col.add_theme_constant_override("separation",0)
   f.add_child(col)
   p.en(col,func():
    p.texto(x.nombre,15)
    if resumen(x):p.texto(resumen(x),13,Tema.TENUE))
  ,false,Color(Tema.rareza(x.get("rareza")),.55),8)
  b.name="poner "+x.uid

static func resumen(it):
 var r=[it.get("rareza",""),"Daño "+str(it.dano_base) if it.get("dano_base") else ""]
 for b in it.bonos if it.get("bonos") else []:r.append("%s %s%s"%[b.stat,"+" if b.val>0 else "",str(b.val).trim_suffix(".0")])
 return "   ·   ".join(r.filter(func(x):return x))

# ---------- recetas ----------
# La mesa tampoco distingue «Flecha» de «Flechas» (nkey en src/rules.js).
static func sin_plural(t):return Array(Mesa.apodo(t).split("-")).map(func(x):return x.trim_suffix("s"))
static func recetas(p,d):
 p.texto("Lo que sabes fabricar y cuánto llevas de cada cosa.",15,Tema.TENUE)
 for r in d.recetas:
  var tiene_=r.ingredientes.map(func(g):
   var n=0
   for it in d.inv:
    if sin_plural(it.nombre)==sin_plural(g.objeto):n+=int(it.cant)
   return n)
  var alcanza=range(tiene_.size()).all(func(i):return tiene_[i]>=int(r.ingredientes[i].cant))
  p.renglon("","%s   ×%d"%[r.resultado.objeto,r.resultado.cant],"   +   ".join(range(tiene_.size()).map(func(i):return "%s  %d/%d"%[r.ingredientes[i].objeto,tiene_[i],r.ingredientes[i].cant])),
   p.pulsador("Fabricar",func():pide(p,"craft",{"recipe":r.id}),alcanza and not d.get("peleando")))

# ---------- raza ----------
static func raza(p,d):
 var dura=vigentes(d)
 if dura.size():p.texto("LLEVAS ENCIMA",14,Tema.ORO)
 for x in dura:p.renglon("",x.nombre,"Hasta el "+Tema.dia(x.caduca/1000.,true))
 if tiene(d,KITSUNE):p.renglon("","Colas","Ganas otra cada 7 días.","%d de 9"%(d.reservas.get("colas",1) if d.get("reservas") else 1))
 if tiene(d,HAMUSUTA):
  var dual=d.get("dualidad") if d.get("dualidad") else {}
  var mal=dual.get("mal",false)
  var vuelve=float(dual.get("desde") if dual.get("desde") else 0)/1000.+43200.
  p.texto("PERSONALIDAD",14,Tema.ORO)
  p.texto("Hámster del Mal" if mal else "Adorable",20)
  if vuelve>Time.get_unix_time_from_system():p.texto("Puedes volver a cambiar el %s."%Tema.dia(vuelve,true),15,Tema.TENUE)
  elif not d.get("peleando"):p.confirmar("Cambiar de personalidad","Dura 12 horas.","Me quedo así","Sí, cambiar",func():pide(p,"dualidad"))
 if tiene(d,HOBBIT):
  var guarda=d.get("monstruos") if d.get("monstruos") else []
  p.texto("MONSTRUOS EN EL ALMACÉN",14,Tema.ORO)
  if guarda.is_empty():p.texto("Ninguno. Los que sobreviven a una pelea se guardan solos.",15,Tema.TENUE)
  for x in guarda:p.renglon("",x.nombre,"",p.cantidad(x.vida)+" / "+p.cantidad(x.max)+" PV")
 if tiene(d,RAKUN):
  var obras=d.get("estructuras") if d.get("estructuras") else []
  p.texto("ESTRUCTURAS   ·   %d DE 8"%obras.size(),14,Tema.ORO)
  if obras.is_empty():p.texto("Ninguna todavía. Tu DM la registra cuando la construyes.",15,Tema.TENUE)
  for x in obras:p.renglon("",x.nombre,("Viva   ·   %s PV al terminar su última pelea"%p.cantidad(x.vida) if x.get("viva") else "Sin animar   ·   %s PV propios"%p.cantidad(x.max))+("   ·   resistencia "+p.cantidad(x.defensa) if x.get("defensa") else ""))
  var cosas=d.inv.filter(func(it):return it.get("almacen"))
  p.texto("MATERIALES   ·   %d DE 50"%cosas.size(),14,Tema.ORO)
  if cosas.is_empty():p.texto("Vacío. Guarda aquí materiales y herramientas desde tu mochila.",15,Tema.TENUE)
  for it in cosas:p.renglon(it.get("img"),it.nombre,"×"+p.cantidad(it.cant),p.pulsador("Sacar",func():pide(p,"almacen",{"uid":it.uid}),not d.get("peleando")),it.get("hue"))
