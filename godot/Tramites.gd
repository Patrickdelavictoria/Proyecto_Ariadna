extends RefCounted
# Lo que un jugador hace fuera de la pelea: crear su personaje, su ficha, narrar, tirar lo que pide su DM, abrir cajas, usar gachas, comprar,
# tratar con la gente que conoce y pedirle a su DM atacar a alguien.
# Cada trámite manda una intención a la mesa y devuelve lo que enseña Panel.gd. El resultado siempre es del servidor.
const ACCIONES=["narrar","actuar","lanzar","inspeccionar","dados","tirar","caja","abrir","gacha","girar","repetir","tienda","comprar","creacion","crear",
 "relaciones","acompanar","decir","atacar","retirar"]
const HORA=3600000.
var m        # Mesa.gd

func _init(mesa):m=mesa

func atender(b):return await call(b.accion,b)
func ficha():return m.mesa.sheets[str(m.seat)]

# Manda algo que cambia la mesa y devuelve por qué lo rechazó, o "" si salió bien.
func manda(cuerpo):
 var r=await m.pedir(cuerpo)
 if r.has("error"):
  # Si algo cambió entretanto, se relee para que el siguiente intento ya salga bien.
  m.leer()
  return str(r.error)
 m.actualizar({})
 return ""

func de_ficha(op,extra={}):
 var b={"kind":"sheet","op":op,"player":m.seat,"rev":int(ficha().rev)}
 b.merge(extra)
 return await manda(b)

# ---------- crear el personaje ----------
# null si ya está hecho. «recien» es el paso que se acaba de dar: lo que se tiró en él rueda.
func creacion(_b={},recien=""):
 var s=ficha()
 if s.get("creacion")==null:return null
 return {"tipo":"Creación","name":"Tu personaje","rev":s.rev,"creacion":s.creacion,"porcentajes":s.porcentajes,"formulas":s.get("formulas",{}),"razas":m.mesa.catalog.races,
  "elegida":s.get("razaElegida"),"raiz":s.raiz,"datos":{"name":s.name,"altura":s.get("altura"),"peso":s.get("peso"),"desc":s.desc},"recien":recien}

func crear(b):
 var x={}
 for k in ["paso","name","altura","peso","desc","race","stats"]:
  if b.has(k):x[k]=b[k]
 var fallo=await de_ficha("crear",x)
 return {"error":fallo} if fallo else creacion({},b.paso)

# ---------- la ficha y la mochila ----------
# Lo que se puede hacer desde ellas y los datos que acompañan a cada cosa. La misma lista está en godot/paneles.mjs.
const DE_FICHA={"equip":["uid","slot"],"unequip":["slot"],"use":["uid"],"suerte":["uid"],"almacen":["uid"],"light":[],"dualidad":[],"ability":["id"],"craft":["recipe"],"apple":[],"choose":["race"]}
const SUENAN={"use":"cura","suerte":"magia","dualidad":"magia","apple":"magia","choose":"magia","assign":"victoria","light":"click"}

func hoja(b):
 var op=b.accion
 var fallo=""
 var hizo=op=="assign" or DE_FICHA.has(op)
 var sabia=ficha().abilities.map(func(a):return a.id)
 if op=="assign":
  # Cada punto es una petición. Si una falla, las anteriores ya cuentan.
  for stat in b.stats:
   fallo=await de_ficha(op,{"stat":stat})
   if fallo:break
 elif hizo:
  var x={}
  for k in DE_FICHA[op]:
   if b.get(k)!=null:x[k]=b[k]
  var f=m.en_pelea()
  # En pelea, cambiar una pieza de equipo cuesta 1 PA y solo se puede en su turno.
  if f!=null and op in ["equip","unequip"]:fallo=await manda({"kind":"fight","fight":f.id,"rev":int(f.rev),"op":"gear","accion":op}.merged(x))
  else:fallo=await de_ficha(op,x)
 else:fallo=str((await m.pedir({"kind":"state"})).get("error",""))
 if fallo:return {"error":fallo}
 var s=ficha()
 var suena=SUENAN.get(op,"objeto") if hizo else ""
 if op in ["apple","choose"] and s.raza:
  return {"tipo":"Nueva raza","name":"Ahora eres "+s.raza,"raza":buscar(m.mesa.catalog.races,"name",s.raza),"aprende":s.abilities.filter(func(a):return not a.id in sabia),"suena":suena}
 var r=s.duplicate()
 # Sin raza elegida al crear el personaje, la manzana deja cinco para escoger: se escogen en la ficha.
 var elige=op=="apple"
 r.merge({"tipo":"Ficha" if op=="ficha" or elige or b.get("desde")=="Ficha" else "Mochila","elige":elige,"razas":m.mesa.catalog.races,"hecho":s.log[0].message if hizo else "","peleando":m.en_pelea()!=null,"suena":suena},true)
 return r

# ---------- narrar ----------
func ultimo():
 var t=m.mesa.get("turns",[])
 return t.back() if t.size() else null

# Qué le falta a su última acción: que tire, que conteste el DM o nada.
func espera():
 var t=ultimo()
 if t==null or t.get("final"):return ""
 return "dm" if t.get("roll") else "tirar"

# Para el aviso en pantalla.
func turno():
 var t=ultimo()
 var contesto=t!=null and t.get("final") and int(t.get("dm",0))>0
 return {"espera":espera(),"seq":seq(),"marca":marca(),"dm":contesto,"dice":t.final if contesto else ""}

func marca():return "%d%s"%[seq(),espera()]

func narrar(_b={},nueva=false):
 var hechos=m.mesa.get("turns",[]).filter(func(t):return t.get("final")).slice(-14)
 hechos.reverse()
 var r={"tipo":"Narrar","name":"¿Qué haces?","marca":marca(),"turno":ultimo() if espera() else null,"hechos":hechos}
 if espera()=="dm":r.tirada={"id":"turno-%d"%ultimo().seq,"lados":20,"valores":[ultimo().roll],"nueva":nueva}
 return r

func seq():return int(ultimo().seq) if ultimo() else 0

func actuar(b):
 var fallo=await manda({"kind":"act","action":str(b.get("texto","")),"last":seq()})
 return {"error":fallo} if fallo else narrar()

func lanzar(_b):
 var fallo=await manda({"kind":"roll","seq":seq()})
 return {"error":fallo} if fallo else narrar({},true)

# Lo que el juego no resuelve solo (un objeto, una puerta que no cede) es una acción para que conteste el DM.
func inspeccionar(b):
 if espera():return narrar()
 var fallo=await manda({"kind":"act","last":seq(),"interact":{"place":int(m.mapa.place),"token":b.get("token"),"x":int(b.x),"y":int(b.y)}})
 return {"error":fallo} if fallo else narrar()

# ---------- los dados que pide el DM ----------
func tiradas():return m.mesa.get("dice",[]).filter(func(d):return int(d.seat)==m.seat)

func dados(_b={},tirada=null):
 var pedidos=m.mesa.get("diceRequests",[])
 return {"tipo":"Dados","name":"Tu DM pide una tirada" if pedidos.size() and tirada==null else "Tus tiradas","pedidos":pedidos,"ultimas":tiradas().slice(0,10),"tirada":tirada}

static func lados(expr):
 var r=RegEx.create_from_string("d(\\d+)").search(str(expr))
 return int(r.get_string(1)) if r else 20

func tirar(b):
 var antes=tiradas()
 var ultima=int(antes[0].id) if antes.size() else 0
 var fallo=await manda({"kind":"dice","request":int(b.id)})
 if fallo:return {"error":fallo}
 for d in tiradas():
  if int(d.id)>ultima:return dados({},{"id":"dado-%d"%d.id,"lados":lados(d.expr),"valores":d.detail,"total":d.total,"expr":d.expr,"label":d.label,"nueva":true})
 return dados()

# ---------- cajas ----------
func ficha_del_mapa(id):
 for t in m.mapa.tokens:
  if t.id==id:return t
 return null

static func buscar(lista,clave,valor):
 for x in lista:
  if x.get(clave)==valor:return x
 return null

func caja(b,tipo=null,tirada=null):
 var t=ficha_del_mapa(b.token)
 var cual=t.get("container") if t else null
 if cual:tipo=buscar(m.mesa.get("loot",[]),"key",cual.key)
 if tipo==null:return {"error":"Eso ya no está aquí."}
 var rota=float(cual.get("brokenUntil") if cual and cual.get("brokenUntil") else 0)/1000.
 return {"tipo":"Caja","name":t.name if t and cual else tipo.name,"token":b.token,"costo":tipo.get("cost",{}),"unica":tipo.get("once",false),
  "texto":tipo.get("description",""),"nota":tipo.get("note",""),"tabla":tipo.summary,"queda":cual!=null and not cual.get("opened",false),
  "rota":rota if rota>Time.get_unix_time_from_system() else 0.,"salio":ficha().get("lastLoot") if tirada else null,"tirada":tirada}

func abrir(b):
 var t=ficha_del_mapa(b.token)
 if t==null or not t.get("container"):return {"error":"Eso ya no está aquí."}
 var tipo=buscar(m.mesa.get("loot",[]),"key",t.container.key)
 var fallo=await manda({"kind":"loot","op":"open","place":int(m.mapa.place),"token":b.token})
 if fallo:return {"error":fallo}
 var r=ficha().lastLoot
 var bono=int(r.get("bono",0))
 return caja(b,tipo,{"id":"caja-%d"%r.at,"lados":100,"valores":[r.natural if bono else r.roll],"total":r.roll,"bono":bono,"nueva":true})

# ---------- gachas ----------
func gacha(b,tirada=null):
 var g=buscar(m.mesa.get("gachas",[]),"id",b.gacha)
 if g==null:return {"tipo":"Resultado","name":"Máquina apagada","text":"Esta máquina está apagada. Busca otra en la Alianza, en el nivel 0."}
 var s=ficha()
 var ultima=s.get("lastGacha")
 if ultima and int(ultima.gacha)!=int(g.id):ultima=null
 var dado=0
 for i in s.inv:
  if str(i.id)=="dado_segunda":dado+=int(i.cant)
 return {"tipo":"Gacha","name":g.name,"gacha":int(g.id),"temporada":g.get("season",""),"termina":g.get("ends"),"texto":g.get("description",""),"cartel":g.get("banner"),
  "dado":int(g.die),"abierta":g.get("open",true),"vales":int(s.get("vales",{}).get(str(int(g.id)),0)) if s.get("vales") else 0,"ultima":ultima,"segunda":dado,
  "repite":ultima!=null and not ultima.get("rerolled") and dado>0 and Time.get_unix_time_from_system()*1000-float(ultima.at)<HORA,"tabla":g.summary,"tirada":tirada}

func girar(b):return await jugada(b,"gacha")
func repetir(b):return await jugada(b,"reroll")
func jugada(b,op):
 var fallo=await de_ficha(op,{"gacha":int(b.gacha)})
 if fallo:return {"error":fallo}
 var u=ficha().lastGacha
 var g=buscar(m.mesa.gachas,"id",b.gacha)
 return gacha(b,{"id":"gacha-%d"%u.at,"lados":int(g.die),"valores":[u.roll],"total":u.roll,"nueva":true,"llano":true})

# ---------- tiendas ----------
func tienda(b,compro=""):
 var lista=m.mapa.get("compras",[]).filter(func(o):return int(o.x)==int(b.x) and int(o.y)==int(b.y)) if m.mapa.get("compras") else []
 if lista.is_empty():return {"error":"Acércate al mostrador de la tienda."}
 return {"tipo":"Tienda","name":str(lista[0].name).get_slice(" · ",0),"x":int(b.x),"y":int(b.y),"dinero":ficha().dinero,"lista":lista,"compro":compro}

func comprar(b):
 var que=buscar(m.mapa.get("compras",[]),"item",b.item)
 var fallo=await manda({"kind":"comprar","rev":int(ficha().rev),"item":b.item,"x":int(b.x),"y":int(b.y)})
 if fallo:return {"error":fallo}
 return tienda(b,str(que.name).get_slice(" · ",1) if que else "Compra hecha")

# ---------- la gente ----------
# A quién conoce y qué los une. «firma» cambia cuando cambia algo de eso: Lobby.gd repinta la ventana.
func gente():return m.mesa.get("npcs",[])
func firma():return hash(gente())

func relaciones(_b={},hecho=""):
 var lugar=m.mesa.get("place")
 return {"tipo":"Relaciones","name":"Tu gente","gente":gente(),"firma":firma(),"aqui":int(lugar.id) if lugar else -1,"hecho":hecho}

func conocido(id):
 for n in gente():
  if id!=null and int(n.id)==int(id):return n
 return null

# La conversación abierta, tal como la mandó la mesa. A la ventana se le suma lo que se le puede pedir a esa persona.
# «dice» sustituye su última frase y «tirada» rueda el dado con que se le quiso convencer.
var habla=null
func platica(vista,dice="",tirada=null):
 habla=vista
 if vista==null:return null
 var c={"tipo":"Charla"}
 c.merge(vista)
 if dice:c.text=dice
 if tirada:c.tirada=tirada
 c.trato=trato(vista)
 return c

# Que acompañe, contratarlo, despedirse o atacarlo: lo que la mesa dice que se puede con cada quien (ofertas, en src/companeros.js).
# La gente del mundo vivo va de paso: no se queda a pelear.
func trato(v):
 var t=ficha_del_mapa(v.get("token")) if m.mapa else null
 var n=conocido(v.get("npc"))
 return {"espera":espera(),"puede":n.get("puede") if n else null,"sigue":n.get("sigue") if n else null,"dinero":int(ficha().get("dinero",0)),"pedido":pide(),
  "ataca":t!=null and t.get("kind")=="npc" and t.get("npc")!=null and not t.get("suceso")}

# Pedirle que acompañe (un D20 con su Carisma, una vez al día), contratarlo o despedirse. Lo resuelve la mesa.
func acompanar(b):
 var r=await m.pedir({"kind":"companion","op":str(b.modo),"npc":int(b.npc)})
 if r.has("error"):
  m.leer()
  return r
 # Quién acompaña a quién llega con el estado.
 await m.pedir({"kind":"state"})
 m.actualizar({})
 var dice=str(r.get("texto",""))
 if b.get("desde")=="Relaciones" or habla==null:return relaciones({},dice)
 var tirada=null
 if r.get("dado"):
  var bono=int(r.get("bono",0))
  tirada={"id":"convence-%d-%d"%[int(b.npc),Time.get_ticks_msec()],"lados":20,"valores":[int(r.dado)],"mod":bono,"total":int(r.dado)+bono,"nueva":true,"suena":"victoria" if r.get("ok") else "falla"}
  # Lo que salió se cuenta como un gesto, igual que en la web.
  dice="*Sacas %d%s.* %s"%[int(r.dado),(" + %d"%bono if bono>0 else " − %d"%-bono) if bono else "",dice]
 return platica(habla,dice,tirada)

# Lo que el diálogo no contempla: se le dice de palabra y contesta el DM, como cualquier otra acción.
func decir(b):
 if espera():return {"error":"Tu DM todavía no ha respondido tu acción anterior. Mírala en «Narrar»."}
 var fallo=await manda({"kind":"act","action":"Con %s: %s"%[habla.name if habla else "alguien",str(b.get("texto","")).strip_edges()],"last":seq()})
 if fallo:return {"error":fallo}
 await despedir()
 return narrar()

func despedir():
 if habla==null:return
 habla=null
 await m.pedir({"kind":"talk","op":"end"})

# ---------- atacar a alguien ----------
# El jugador lo pide junto a su objetivo y su DM decide si hay pelea. Nadie más se entera hasta entonces.
func pide():return not m.mesa.get("attacks",[]).is_empty()

func atacar(b):
 var fallo=await manda({"kind":"attack","op":"ask","token":str(b.get("token",""))})
 if fallo:return {"error":fallo}
 await despedir()
 return null

func retirar(_b={}):
 var fallo=await manda({"kind":"attack","op":"cancel"})
 if fallo:return {"error":fallo}
 return platica(habla) if habla!=null else null

# ---------- lo que hay a mano ----------
# Todo lo que queda a una casilla y lo que se puede hacer con ello. Lobby.gd ofrece lo que se tiene de frente y con Tab enseña el resto.
# «lado» marca lo que casi siempre está al lado, como quien acompaña: no tapa a lo demás. «aparte» es lo que no se hace
# sin querer, como atacar a otro jugador: solo sale en la lista de Tab, y pregunta antes.
func a_mano(p):
 var mapa=m.mapa
 var r=[]
 if mapa.get("locked") or ficha().get("dead") or m.en_pelea()!=null:return r
 var cols=int(mapa.cols)
 var libre=espera()==""
 var pon=func(id,x,y,nombre,ops,lado=false,aparte=false):r.append({"id":id,"x":int(x),"y":int(y),"nombre":nombre,"ops":ops,"lado":lado,"aparte":aparte})
 var pedido=pide()
 var sucesos={}
 var mundo=mapa.get("mundo") if mapa.get("mundo") else {}
 for e in mundo.get("eventos",[]):
  if e.get("interaccion"):sucesos[e.interaccion.ficha]=e
 for t in mapa.tokens:
  if t.get("mine") or m.dist(t,p)>1:continue
  var clase=t.get("kind","")
  if t.id=="tablon":pon.call(t.id,t.x,t.y,t.name,[{"texto":"Ver encargos","accion":"encargos"}])
  elif clase=="npc":
   var mio=t.get("sigue")!=null and int(t.sigue)==m.seat
   pon.call(t.id,t.x,t.y,t.name,[{"texto":"Hablar" if t.name=="Desconocido" else "Hablar con "+t.name,"accion":"open","token":t.id}],mio)
  elif sucesos.has(t.id):
   var e=sucesos[t.id]
   pon.call(t.id,t.x,t.y,t.name,e.interaccion.opciones.map(func(o):return {"texto":o.texto+("  ·  Dado" if o.get("tirada") else ""),"accion":"evento","id":e.id,"opcion":o.id}))
  elif t.get("expedicion") and clase=="object":pon.call(t.id,t.x,t.y,t.name,[{"texto":"Examinar "+t.name,"accion":"examinar","ficha":t.id}])
  elif t.get("container"):
   if not t.container.get("opened"):pon.call(t.id,t.x,t.y,t.name,[{"texto":("Abrir " if una_vez(t.container.key) else "Usar ")+t.name,"accion":"caja","token":t.id}])
  elif t.get("gacha"):pon.call(t.id,t.x,t.y,t.name,[{"texto":"Usar "+t.name,"accion":"gacha","gacha":t.gacha}])
  elif t.get("doma"):pon.call(t.id,t.x,t.y,t.name,[{"texto":"Domesticar","accion":"llevar","token":t.id}])
  elif clase=="player" and not pedido:
   pon.call(t.id,t.x,t.y,t.name,[{"texto":"Atacar a %s…"%t.name,"accion":"atacar","token":t.id,"pregunta":"¿Atacar a %s? Tu DM decide si empieza la pelea."%t.name,"no":"Mejor no","si":"Sí, atacar"}],false,true)
  elif clase=="object" and libre:pon.call(t.id,t.x,t.y,t.name,[{"texto":"Examinar "+t.name,"accion":"inspeccionar","token":t.id,"x":t.x,"y":t.y}])
 if pedido:pon.call("ataque",p.x,p.y,"Tu ataque",[{"texto":"Retirar la petición de ataque","accion":"retirar"}],false,true)
 var puestos={}
 for o in mapa.get("compras",[]):puestos[[int(o.x),int(o.y)]]=str(o.name).get_slice(" · ",0)
 for c in puestos:pon.call("",c[0],c[1],puestos[c],[{"texto":"Comprar en "+puestos[c],"accion":"tienda","x":c[0],"y":c[1]}])
 for y in range(maxi(0,int(p.y)-1),mini(int(mapa.rows),int(p.y)+2)):
  for x in range(maxi(0,int(p.x)-1),mini(cols,int(p.x)+2)):
   var i=y*cols+x
   if mapa.fog[i]!="1":continue
   var abierta=mapa.get("doors",[]).any(func(d):return int(d.x)==x and int(d.y)==y)
   if abierta:pon.call("",x,y,nombre_de_puerta(mapa,x,y),[{"texto":"Cruzar","accion":"cruzar","x":x,"y":y}])
   elif libre and (mapa.tiles[i]=="e" or mapa.props[i]=="J"):pon.call("",x,y,nombre_de_puerta(mapa,x,y),[{"texto":"Inspeccionar la puerta","accion":"inspeccionar","x":x,"y":y}])
 return r

func una_vez(clave):
 var t=buscar(m.mesa.get("loot",[]),"key",clave)
 return t==null or t.get("once",false)

static func nombre_de_puerta(mapa,x,y):
 for l in mapa.get("labels",[]):
  var texto=str(l.text).to_lower()
  if ("puerta" in texto or "salida" in texto) and absi(int(l.x)-x)<=5 and absi(int(l.y)-y)<=1:return l.text
 return "Puerta"
