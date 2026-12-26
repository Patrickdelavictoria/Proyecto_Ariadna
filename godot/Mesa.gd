extends Node
# Godot entra en la mesa como la web, sin programas intermedios: POST /api para actuar y /live para enterarse.
# Solo maneja lo que el servidor ya filtró para este jugador. No decide reglas ni guarda la partida.
# Es la versión en GDScript de godot/remota.mjs, godot/paneles.mjs, godot/combate.mjs y godot/mundo.mjs,
# que siguen como referencia y tienen sus pruebas en test/compartida-godot.test.js.
signal llega(datos)
const CORTE="Sin conexión con la mesa. Reintentando…"
const LEJOS=30      # a cuántas casillas se ve a alguien donde la vista es total: el campamento y las peleas

var origen:=""
var cookie:=""
var mesa:={}
var mapa=null
var seat:=0
var pedido:=0
var puesto:=0
var en_vivo:=false
var direccion:=0
var revision:=0
var cerrado:=false
var opacas:={"suelos":"","objetos":""}
var ws:=WebSocketPeer.new()
var espera:=0.9
var reconectar:=0.0
var vista:=""
var leyendo:=false
var otra:=false
var ocupado:=false
var ultimo:=0.0

# El acceso sin Discord existe solo en una mesa de demostración de este equipo.
static func es_local(o):
 var r=RegEx.create_from_string("^http://(localhost|127\\.0\\.0\\.1)(:\\d+)?$")
 return r.search(str(o))!=null

# Lo que no es moverse ni pelear: narrar, tirar, abrir, comprar… y lo que hay a mano para hacerlo.
const Tramites=preload("res://Tramites.gd")
var tramites=Tramites.new(self)

func _init(tablas={}):
 if tablas:opacas=tablas

# En Windows «localhost» se resuelve primero a ::1 y Godot no pasa a la siguiente dirección. La mesa local escucha
# en 127.0.0.1: se llama ahí y la cabecera Origin sigue siendo la de la mesa.
func destino():
 return origen.replace("//localhost","//127.0.0.1") if es_local(origen) else origen

# ---------- HTTP ----------
func http(metodo,ruta,cuerpo="",cabeceras=[],redirigir=true):
 var r=HTTPRequest.new()
 r.timeout=8
 r.use_threads=true
 r.body_size_limit=-1
 if not redirigir:r.max_redirects=0
 add_child(r)
 var h=PackedStringArray(cabeceras)
 if cookie:h.append("Cookie: "+cookie)
 var err=r.request(destino()+ruta,h,metodo,cuerpo)
 if err!=OK:
  r.queue_free()
  return {"estado":0,"cabeceras":[],"cuerpo":PackedByteArray()}
 var res=await r.request_completed
 r.queue_free()
 return {"estado":res[1],"cabeceras":res[2],"cuerpo":res[3],"fallo":res[0]}

func entrar(direccion_mesa,como):
 origen=direccion_mesa.trim_suffix("/")
 if not es_local(origen):return "Entrar sin Discord solo funciona en una mesa de este equipo."
 var r=await http(HTTPClient.METHOD_GET,"/dev/login?as="+como.uri_encode(),"",[],false)
 tomar_cookie(r)
 if r.estado==0:return "No se pudo llegar a la mesa. ¿Está abierto su servidor?"
 if r.estado!=303 or not cookie:return "La mesa no reconoce a «"+como+"»."
 return await abrir()

# Mesa real: el código de un solo uso de la web («Vincular Godot») se cambia por una sesión propia de Godot
# en POST /godot/enlace (src/enlace.js). Fuera de este equipo solo por https, para que la sesión no viaje a la vista.
static func origen_valido(o):
 return str(o).begins_with("https://") or es_local(o)

func vincular(direccion_mesa,codigo):
 origen=direccion_mesa.strip_edges().trim_suffix("/")
 cookie=""
 if not origen_valido(origen):return "La dirección de la mesa debe empezar con https://"
 var r=await http(HTTPClient.METHOD_POST,"/godot/enlace",JSON.stringify({"codigo":codigo.strip_edges()}),["Origin: "+origen,"X-Mesa: 1","Content-Type: application/json"],false)
 if r.estado==0:return "No se pudo llegar a la mesa. Revisa la dirección."
 tomar_cookie(r)
 if r.estado!=200 or not cookie:
  cookie=""
  var d=JSON.parse_string(r.cuerpo.get_string_from_utf8())
  return str(d.error) if d is Dictionary and d.has("error") else "La mesa no aceptó el código."
 return await abrir()

func tomar_cookie(r):
 for c in r.cabeceras:
  if c.to_lower().begins_with("set-cookie:"):cookie=c.substr(11).strip_edges().get_slice(";",0)

func abrir():
 var e=await pedir({"kind":"state"})
 if e.has("error"):return e.error
 if not mesa.get("sheets",{}).has(str(seat)) or seat>18:return "Ese acceso no es de un jugador con personaje."
 conectar()
 return ""

# Una sola petición a la vez, como la cola de la web. Una respuesta que se quedó atrás no pisa a otra más nueva.
func pedir(cuerpo:Dictionary):
 while ocupado:await get_tree().process_frame
 ocupado=true
 pedido+=1
 var n=pedido
 cuerpo=cuerpo.duplicate()
 cuerpo.mapShape=mapa.shape if mapa else ""
 var r=await http(HTTPClient.METHOD_POST,"/api",JSON.stringify(cuerpo),["Origin: "+origen,"X-Mesa: 1","Content-Type: application/json"])
 ocupado=false
 if r.estado==0:return {"error":CORTE,"corte":true}
 var datos=JSON.parse_string(r.cuerpo.get_string_from_utf8())
 if not datos is Dictionary:datos={}
 if r.estado>=400:return {"error":str(datos.get("error","La mesa no respondió.")),"estado":r.estado}
 if datos.has("sheets") and n>puesto:
  puesto=n
  mesa=datos
  seat=int(datos.seat)
  # Su DM lo sacó del nivel, o todavía no lo ha puesto en ninguno.
  if datos.get("map")==null:mapa=null
 if not poner(datos.get("map"),datos.has("sheets") and n==puesto):
  mapa=null
  return await pedir({"kind":"state"})
 return datos

# Mismo trato que keepShape en public/app.js. Devuelve null si el plano parte de otro que aquí no se tiene.
static func base36(s):
 var n=0
 for c in s:n=n*36+"0123456789abcdefghijklmnopqrstuvwxyz".find(c)
 return n

static func desempacar(s):
 var r=RegEx.create_from_string("(.)<([0-9a-z]+)>")
 var out=""
 var en=0
 for m in r.search_all(s):
  out+=s.substr(en,m.get_start()-en)+m.get_string(1).repeat(base36(m.get_string(2)))
  en=m.get_end()
 return out+s.substr(en)

static func coser(texto,tramos):
 var en=0
 var out=""
 for t in tramos:
  var i=int(t[0])
  out+=texto.substr(en,i-en)+t[1]
  en=i+t[1].length()
 return out+texto.substr(en)

static func unir_mapa(nuevo,previo):
 var desde=nuevo.shape if nuevo.get("shapeSame") else nuevo.get("patch",{}).get("from")
 if desde!=null and (previo==null or desde!=previo.get("shape")):return null
 var m=nuevo.duplicate()
 for k in ["fog","tiles","props"]:
  if m.get("packed") and m.has(k):m[k]=desempacar(m[k])
  var p=m.get("patch",{}).get(k)
  if p!=null:m[k]=p if p is String else coser(previo[k],p)
  elif not m.has(k):m[k]=previo[k]
 if not m.has("labels") and previo:m.labels=previo.get("labels",[])
 m.erase("packed")
 m.erase("patch")
 return m

func poner(nuevo,cambia_nivel=false):
 if nuevo==null:return true
 if mapa and nuevo.place!=mapa.place and not cambia_nivel:return true
 if mapa and mapa.place==nuevo.place and nuevo.rev<mapa.rev:return true
 var m=unir_mapa(nuevo,mapa)
 if m==null:return false
 mapa=m
 mirar()
 return true

# ---------- tiempo real ----------
func conectar():
 ws=WebSocketPeer.new()
 ws.handshake_headers=PackedStringArray(["Cookie: "+cookie,"Origin: "+origen])
 ws.inbound_buffer_size=4194304
 ws.connect_to_url(destino().replace("http","ws")+"/live")

func mirar():
 if ws.get_ready_state()!=WebSocketPeer.STATE_OPEN or mapa==null:return
 var clave=str(mapa.place)+"/"+str(mapa.shape)
 if clave==vista:return
 vista=clave
 ws.send_text(JSON.stringify({"type":"watch","place":mapa.place,"shape":mapa.shape,"rev":mapa.rev}))

# Los avisos juntos se atienden con una sola lectura.
func leer():
 if leyendo:
  otra=true
  return
 leyendo=true
 while true:
  otra=false
  await pedir({"kind":"state"})
  if not otra or cerrado:break
 leyendo=false
 if not cerrado:actualizar({})

func _process(dt):
 if not cookie or cerrado:return
 ultimo+=dt
 ws.poll()
 var s=ws.get_ready_state()
 if s==WebSocketPeer.STATE_OPEN:
  while ws.get_available_packet_count():
   var d=JSON.parse_string(ws.get_packet().get_string_from_utf8())
   if not d is Dictionary:continue
   if d.type=="ready":
    en_vivo=true
    espera=.9
    vista=""
    mirar()
    leer()
   elif d.type=="refresh":leer()
   elif d.type=="map" and d.get("seat")!=null and int(d.seat)==seat:
    if poner(d.map):actualizar({})
    else:leer()
 elif s==WebSocketPeer.STATE_CLOSED:
  if en_vivo:
   en_vivo=false
   actualizar({})
  reconectar-=dt
  if reconectar<=0:
   reconectar=espera
   espera=minf(15,espera*2)
   conectar()
 # El tiempo real avisa de casi todo. Esta lectura cubre un aviso perdido.
 if ultimo>16:
  ultimo=0
  leer()

func cerrar():
 cerrado=true
 ws.close()

# ---------- lo que ve el jugador ----------
static func dist(a,b):
 return maxi(absi(int(a.x)-int(b.x)),absi(int(a.y)-int(b.y)))

func deja_ver(m,x,y):
 var i=y*int(m.cols)+x
 return not (m.tiles[i] in opacas.suelos) and not (m.props[i] in opacas.objetos)

# Igual que lineOfSight en src/maps.js.
func linea(m,x0,y0,x1,y1):
 var dx=absi(x1-x0)
 var dy=absi(y1-y0)
 var sx=1 if x0<x1 else -1
 var sy=1 if y0<y1 else -1
 var err=dx-dy
 var x=x0
 var y=y0
 while x!=x1 or y!=y1:
  if (x!=x0 or y!=y0) and not deja_ver(m,x,y):return false
  var e2=2*err
  if e2>-dy:
   err-=dy
   x+=sx
  if e2<dx:
   err+=dx
   y+=sy
 return true

# Nombre del archivo de media/npcs que corresponde a un personaje (apodo en godot/llegada.mjs).
static func apodo(s):
 var t=str(s).to_lower().strip_edges()
 for par in [["áàäâ","a"],["éèëê","e"],["íìïî","i"],["óòöô","o"],["úùüû","u"],["ñ","n"],["ç","c"],["ō","o"],["ū","u"],["ā","a"]]:
  for c in par[0]:t=t.replace(c,par[1])
 return RegEx.create_from_string("\\s+").sub(t,"-",true)

# Dirección de la hoja con que el servidor dibuja a una criatura.
static func hoja(t):
 var s=t.get("sprite")
 if s is Dictionary:
  for a in s.get("anims",{}).values():return str(a.get("url",""))
 return ""

# Hay Virutas de otros colores, cada uno con su hoja: enemigo_21_blanca_hoja.
static func color(t):
 var r=RegEx.create_from_string("enemigo_\\d+_([a-z]+)_hoja").search(hoja(t))
 return r.get_string(1) if r else ""

static func tipo(t):
 if t.get("gacha"):return "gacha"+str(int(t.gacha)%5)
 if t.get("container"):return {"archivero":"archivo","maquina-expendedora":"maquina"}.get(t.container.get("key",""),"caja")
 # «figura» dice qué cuerpo tiene alguien a quien todavía no se conoce por su nombre.
 if t.get("kind")=="npc":return apodo(t.figura if t.get("figura") else t.name)
 if t.get("kind")=="player":return "jugador"
 var r=RegEx.create_from_string("enemigo_(\\d+)_").search(hoja(t))
 if r==null:return "otro"
 return "viruta" if r.get_string(1)=="21" else "enemigo_"+r.get_string(1)

# La pelea que tiene en pantalla. Quien huyó ya no está dentro.
var suelta=null         # la que ya se vio acabar: queda repartir el botín, pero se vuelve a andar
func en_pelea():
 for f in mesa.get("fights",[]):
  if f.status!="end" and f.id!=suelta and suyo(f)!=null and not suyo(f).get("fled"):return f
 return null

func suyo(f):
 for x in f.fighters:
  if x.get("seat")!=null and int(x.seat)==seat:return x
 return null

# El reparto que espera a su DM, y cómo salió de la última pelea: lo cuenta el registro de su ficha.
func botin():
 for f in mesa.get("fights",[]):
  if f.status=="loot" and f.id==suelta:return {"id":f.id,"rev":f.rev}
 return null

static func cierre(ficha):
 for x in ficha.get("log",[]).slice(0,4):
  if str(x.message).begins_with("Fin de «"):return {"at":x.created,"texto":x.message}
 return null

func yo():
 if mapa==null:return null
 for t in mapa.tokens:
  if t.get("mine"):return t
 return null

# Solo proyecta información ya filtrada en el mapa servido al jugador.
func entorno(m,p):
 var mundo=m.get("mundo",{})
 if mundo==null:mundo={}
 var expediciones=m.get("expediciones",{})
 if expediciones==null:expediciones={}
 var tablon=expediciones.get("tablon")
 var r={"mundo":mundo,"expediciones":expediciones,"junto":tablon!=null and dist(tablon,p)<=1,"cerca":tramites.a_mano(p),
  "dados":mesa.get("diceRequests",[]),"turno":tramites.turno(),"fijo":m.get("locked",false),
  "ataque":tramites.pide(),"conocidos":tramites.firma(),"trato":tramites.trato(tramites.habla) if tramites.habla!=null else null}
 if m.get("cine"):r.relato=m.cine
 return r

# A 0 PV fuera de una pelea: qué intento le toca. null si está en pie.
static func caida(ficha):
 if ficha.get("muerto"):return {"muerto":true}
 return {"muerto":false,"intento":int(ficha.get("intentos",0))+1} if ficha.get("dead") else null

func intenta(b):
 var aviso=""
 if int(b.get("rev",-1))!=revision or en_pelea()!=null or yo()==null:return ""
 var p=yo()
 if b.op=="cruzar":
  var r=await pedir({"kind":"map","op":"cross","place":mapa.place,"x":int(b.x),"y":int(b.y)})
  if r.has("error"):return r.error
  await pedir({"kind":"state"})
  revision+=1
 if b.op=="andar":
  var ruta=camino(b,p)
  if ruta.size():
   var u=b.camino[-1]
   direccion=1 if u[0]<0 else 2 if u[0]>0 else 3 if u[1]<0 else 0
   var r=await pedir({"kind":"map","op":"move","token":p.id,"path":ruta,"place":mapa.place,"mapOnly":true})
   if r.has("error"):
    if r.get("corte"):return CORTE
    aviso=r.error
   revision+=1
 return aviso

# Las casillas que ya pisó desde la última confirmada, en el mapa. Vacío si entretanto lo movieron.
static func camino(b,p):
 var x=int(p.x)
 var y=int(p.y)
 var ruta=[]
 if x!=int(b.desde[0]) or y!=int(b.desde[1]):return ruta
 for d in b.camino:
  x+=int(d[0])
  y+=int(d[1])
  ruta.append([x,y])
 return ruta

func estado(b={}):
 var aviso=""
 if b.get("op") in ["andar","cruzar"]:aviso=await intenta(b)
 var p=yo()
 var ficha=mesa.sheets[str(seat)]
 # Quien aún crea su personaje no entra al mundo hasta terminarlo, como en la web.
 if ficha.get("creacion")!=null:return {"creando":true,"ficha":int(ficha.rev),"nombre":ficha.name}
 if p==null:return {"fuera":true,"ficha":int(ficha.rev),"nombre":ficha.name}
 var m=mapa
 var pelea=en_pelea()
 var alcance=int(m.get("sight",5)) if m.get("sight") else 5
 # Con visión manual no hay círculo: se ve lo que el DM haya descubierto.
 var total=pelea!=null or m.get("total",false) or not m.get("vision",true)
 var cols=int(m.cols)
 var abierta=func(t):return m.fog[int(t.y)*cols+int(t.x)]=="1"
 var visible=func(t):
  if total:return dist(t,p)<=LEJOS and abierta.call(t)
  return dist(t,p)<=alcance+1 and linea(m,int(p.x),int(p.y),int(t.x),int(t.y))
 var caidos={}
 if pelea:
  for f in pelea.fighters:
   if f.get("dead"):caidos[f.token]=true
 var lugar=mesa.get("place") if mesa.get("place") and mesa.place.get("id")==m.place else null
 var actores=[]
 for t in m.tokens:
  if t==p or not visible.call(t):continue
  var especial=t.get("suceso") or t.get("expedicion") or t.id=="tablon"
  var a={"id":t.id,"x":t.x,"y":t.y,"clase":t.get("kind",""),"radio":t.get("radio",0),"enEscena":t.get("enEscena",false),
   "tipo":tipo(t),"color":color(t),"danza":t.get("danza",false),"caido":caidos.has(t.id),"animo":t.get("animo"),"gesto":t.get("gesto"),"especial":especial,"look":t.get("look"),"viste":t.get("viste")}
  if t.get("kind")=="object" and t.get("container") and t.container.get("key")=="caja-carton":
   a.cartonAbierto=t.container.get("opened",false)
  if t.get("kind")=="player" or especial:a.nombre=t.name
  # Los compañeros de quien juega se apartan a su paso.
  if t.get("sigue")!=null and int(t.sigue)==seat:a.mio=true
  actores.append(a)
 var v=entorno(m,p)
 v.merge({"ficha":int(ficha.rev),"peleaRev":pelea.rev if pelea else null,"pelea":pelea.id if pelea else null,"fase":pelea.status if pelea else null,"botin":botin(),"cierre":cierre(ficha),
  "huyo":mesa.get("fights",[]).any(func(f):return f.status!="end" and suyo(f)!=null and suyo(f).get("fled")),"cols":cols,"nivel":lugar.get("code","") if lugar else "",
  "caida":caida(ficha) if pelea==null else null,"rescate":ficha.get("rescate"),"confirmacion":b.get("op")=="andar","compartida":true,"titulo":lugar.name if lugar else "Exploración","linea":"","opciones":[],
  "actores":actores,"look":p.get("look"),"viste":p.get("viste"),"x":p.x,"y":p.y,"dx":0,"dy":0,"rev":revision,"alcance":alcance,"total":total,"direccion":direccion,
  "aviso":aviso if aviso else ("" if en_vivo else CORTE),"nombre":ficha.name,"manos":preload("res://Objeto3D.gd").manos(ficha),"velocidad":ficha.get("velocidad",0),"cur":ficha.cur,"max":[ficha.max.pv,ficha.max.pma,ficha.max.pe],"fin":false,"plano":m,
  "web":origen})
 return v

# ---------- lo que Lobby.gd pide ----------
var cola:=[]
var trabajando:=false
func pide(b:Dictionary):
 cola.append(b)
 if trabajando:return
 trabajando=true
 while cola.size():
  var x=cola.pop_front()
  var r=await atender(x)
  if r:llega.emit(r)
 trabajando=false

func actualizar(b):pide(b)

func atender(b):
 if b.get("op")=="panel":
  var r=await panel(b)
  if r is Dictionary and r.has("error"):return {"error":r.error}
  # Despedirse de una charla no trae nada que enseñar: su ventana ya se cerró sola y puede haber otra abierta.
  if b.get("accion")=="end":return null
  return {"pelea":r} if b.get("fondo") else {"panel":r}
 if b.has("op") and not b.op in ["andar","cruzar","ver","soltar"]:return null
 if b.get("op")=="soltar":suelta=b.pelea
 return {"estado":await estado(b)}

# Puente limitado a intenciones del jugador. Nunca se manda un asiento o un rol elegido aquí.
func panel(b):
 var op=b.get("accion","")
 if op in ["evento","examinar","aceptar","cobrar","abandonar"]:return await resolver(b)
 if op=="pelea" or b.get("fight")!=null:return await combate(b)
 if op in Tramites.ACCIONES:return await tramites.atender(b)
 # «choose» también es elegir raza, desde la ficha.
 if op in ["open","choose","end"] and not b.has("race"):
  var t=await pedir({"kind":"talk","op":op,"token":b.get("token"),"node":b.get("node"),"i":b.get("i")})
  if t.has("error"):return t
  return tramites.platica(t.get("talk") if op!="end" else null)
 if op in ["caida","sobrevivir"]:return await supervivencia(op)
 if op in ["llevar","soltar"]:
  var r=await pedir({"kind":"mascota","op":op,"token":b.get("token")})
  leer()
  return r if r.has("error") else {"tipo":"Resultado","name":r.mascota.nombre,"text":r.mascota.texto}
 return await tramites.hoja(b)

# El 1d100 lo tira el servidor. Si despierta en otro sitio lo cuenta la escena de Lobby.gd y aquí no hay nada que enseñar.
func supervivencia(op):
 var s=mesa.sheets[str(seat)]
 var antes=s.get("rescate")
 var salio=""
 var tirada=null
 if op=="sobrevivir":
  var r=await pedir({"kind":"sheet","op":op,"player":seat,"rev":s.rev})
  if not r.has("error"):r=await pedir({"kind":"state"})
  if r.has("error"):return r
  s=mesa.sheets[str(seat)]
  salio=s.log[0].message
  var n=RegEx.create_from_string("intento \\d+: (\\d+)").search(salio)
  if n:tirada={"id":"vida-%d"%s.rev,"lados":100,"valores":[int(n.get_string(1))],"nueva":true}
  actualizar({})
  if s.get("rescate")!=antes:return null
 var c=caida(s)
 if c==null:return {"tipo":"Resultado","name":"Sigues con vida","text":salio,"tirada":tirada} if salio else null
 c.merge({"tipo":"Supervivencia","name":"Muerte definitiva" if c.muerto else "Entre la vida y la muerte","salio":salio,"tirada":tirada})
 return c

# Cada jugada y los datos que la acompañan. «que» es la acción que se declara. La misma lista está en godot/combate.mjs.
const JUGADAS={"use":["ab","target","x","y","otros","cant"],"end":[],"flee":[],"move":["x","y"],"dodge":["esquivar","contra","todos"],
 "declare":["fid","que","ab","target","x","y","otros","cant","esquivar"],"vote":["loot"],"seguir":[]}

# Devuelve la pelea tal como la ve este jugador. Sin jugada, la que ya trajo la última lectura.
func combate(b):
 if JUGADAS.has(b.accion):
  if not (b.get("rev") is float or b.get("rev") is int):return {"error":"Actualiza el turno"}
  var cuerpo={"kind":"fight","op":b.accion,"fight":b.fight,"rev":int(b.rev),"approach":true}
  for k in JUGADAS[b.accion]:
   if b.get(k)!=null:cuerpo["accion" if k=="que" else k]=int(b[k]) if k in ["ab","x","y"] else b[k]
  var r=await pedir(cuerpo)
  # Si algo cambió entretanto, se relee para que el siguiente intento ya salga bien.
  if r.has("error"):
   leer()
   return r
  actualizar({})
 # La que se pidió por su número: sigue ahí mientras se reparte el botín. Si no, la que tiene en pantalla.
 var suya=en_pelea()
 for f in mesa.get("fights",[]):
  if b.get("fight")!=null and f.id==b.fight and suyo(f)!=null:suya=f
 return suya.merged({"seat":seat}) if suya!=null else {"fighters":[]}

func resolver(b):
 var r
 if b.accion=="evento":
  var x=await pedir({"kind":"mundo","op":"interactuar","id":b.id,"opcion":b.opcion})
  if x.has("error"):return x
  x=x.mundo
  var dado=x.get("tirada")
  var detalle=[]
  if dado:detalle.append("%s · %s contra %s"%[dado.stat,dado.total,dado.dif])
  if x.get("premio"):detalle.append(x.premio.texto)
  r={"tipo":"Resultado","name":x.nombre,"text":x.texto,"detalle":"   ".join(detalle)}
  if dado:r.tirada={"id":"mundo-%d"%Time.get_ticks_msec(),"lados":20,"valores":[dado.dado],"mod":dado.get("mod",0),"total":dado.total,"nueva":true}
 else:
  var op="interactuar" if b.accion=="examinar" else b.accion
  var x=await pedir({"kind":"expedicion","op":op,"id":b.get("id"),"ficha":b.get("ficha")})
  if x.has("error"):return x
  x=x.expedicion
  var pago=x.get("paga","")
  r={"tipo":"Resultado","name":"Expediciones","text":x.get("texto",x.get("titulo","Encargo actualizado")),"detalle":pago.get("texto","") if pago is Dictionary else str(pago) if pago else ""}
 leer()
 return r
