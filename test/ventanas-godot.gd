extends SceneTree
# godot --headless --path godot --script ../test/ventanas-godot.gd
# Dados: cada sólido tiene sus caras, las opuestas suman lo mismo y queda a la vista la que salió.
# Ventanas: cada una se abre con lo que arma Tramites.gd a partir de una mesa de mentira y sus botones piden lo que dicen.
const Dados=preload("res://Dados.gd")
const PanelJuego=preload("res://Panel.gd")
const Tramites=preload("res://Tramites.gd")

# Hace de Mesa.gd: guarda lo que se le pide y cambia lo que haga falta.
class Falsa:
 var mesa={}
 var mapa={}
 var seat=2
 var pedidos=[]
 var cambia=func(_c):pass
 func pedir(c):
  pedidos.append(c)
  var r=cambia.call(c)
  return r if r is Dictionary else {}
 func actualizar(_b):pass
 func leer():pass
 var pelea=null
 func en_pelea():return pelea
 func dist(a,b):return maxi(absi(int(a.x)-int(b.x)),absi(int(a.y)-int(b.y)))

var fallos=0
var vistas=0
func bien(vale,que):
 vistas+=1
 if vale:return
 fallos+=1
 printerr("FALLA · ",que)

func _initialize():
 probar.call_deferred()

func probar():
 dados()
 await ventanas()
 await personaje()
 await creacion()
 a_mano()
 print("OK · Dados y ventanas de Godot, %d comprobaciones"%vistas if fallos==0 else "%d de %d comprobaciones fallan"%[fallos,vistas])
 quit(1 if fallos else 0)

func dados():
 for n in [2,4,6,8,10,12,20]:
  var s=Dados.solido(n)
  bien(s.caras.size()==n,"el dado de %d tiene %d caras"%[n,s.caras.size()])
  for k in s.caras:
   if n>4:bien(s.caras.values().any(func(c):return c.n.dot(s.caras[k].n)<-.999 and c==s.caras[n+1-k]),"d%d: la cara %d no tiene enfrente la %d"%[n,k,n+1-k])
  var b=Dados.new()
  root.add_child(b)
  for v in range(1,n+1):
   b.poner({"lados":n,"valores":[v]},true)
   var f=b.piezas[0].final
   if n==4:
    # El de cuatro enseña de frente el que salió: su cara mira hacia quien juega y no es la que se apoya.
    var cara=f*s.caras[v].n
    bien(cara.z>.7 and cara.y>.1,"d4: no se lee el %d"%v)
   else:
    var arriba=s.caras.keys().filter(func(k):return (f*s.caras[k].n).y>.99)
    bien(arriba==[v],"d%d: pide %d y enseña %s"%[n,v,arriba])
  b.free()
 bien(Dados.partes(100,47).map(func(p):return p[1])==[4,7],"47 son decenas 40 y unidades 7")
 bien(Dados.partes(100,100).map(func(p):return p[1])==[10,10],"100 es 00 y 0")
 bien(Dados.partes(100,5).map(func(p):return p[1])==[10,5],"5 es 00 y 5")
 bien(Dados.partes(37,31)[0].slice(0,3)==[20,20,"31"],"un dado que no existe rotula lo que salió")
 var r=Dados.new()
 root.add_child(r)
 r.poner({"id":"a","lados":20,"valores":[20]})
 bien(r.rodando,"una tirada nueva rueda")
 r.poner({"id":"a","lados":20,"valores":[20]})
 bien(not r.rodando,"la que ya se vio no vuelve a rodar")
 r.poner({"id":"b","lados":20,"valores":[3],"nueva":false})
 bien(not r.rodando,"una tirada vieja no rueda")
 r.poner({"id":"c","lados":6,"valores":[1,2,3]},true)
 bien(not r.rodando and r.piezas.size()==3,"con el movimiento reducido aparecen quietos")
 r.free()

var panel
var pedido=null
func botones():return panel.botones().map(func(b):return b.text)
# Por lo que dice o, si lleva dibujos en vez de texto, por su nombre.
func pulsa(parte):
 pedido=null
 for b in panel.botones():
  if parte in b.text or parte in str(b.name):
   b.pressed.emit()
   return pedido
 bien(false,"no hay botón «%s» en %s"%[parte,botones()])
 return {}
func dice(parte):return panel.find_children("*","Label",true,false).any(func(l):return parte in l.text)

func mesa_falsa():
 var m=Falsa.new()
 m.mesa={"turns":[],"dice":[],"diceRequests":[],
  "loot":[{"key":"caja-carton","name":"Caja de cartón","description":"Puede estar vacía.","cost":{"energia":3.},"once":true,"note":"","summary":[{"premio":"Vacío","numbers":[2.,3.,5.],"pct":75.},{"premio":"Monedas","numbers":[1.],"pct":25.}]}],
  "gachas":[{"id":1.,"name":"Ruleta","season":"Permanente","description":"Caramelos.","banner":"","die":100.,"open":true,"ends":null,"summary":[{"premio":"Caramelo","cant":"1","img":"","hue":null,"rareza":"Raro","pct":100.,"numbers":[7.,8.]}]}],
  "sheets":{"2":{"rev":4.,"dinero":60.,"inv":[{"uid":"d","id":"dado_segunda","cant":2.}],"vales":{"1":2.},"lastGacha":null,"lastLoot":null}}}
 m.mapa={"place":1.,"cols":9.,"rows":9.,"fog":"1".repeat(81),"tiles":"a".repeat(81),"props":".".repeat(81),"tokens":[{"id":"yo","kind":"player","seat":2.,"mine":true,"x":4.,"y":4.}],"compras":[],"doors":[]}
 return m

func ventanas():
 var m=mesa_falsa()
 var t=Tramites.new(m)
 var yo=m.mesa.sheets["2"]
 panel=PanelJuego.new()
 root.add_child(panel)
 panel.quieto=func():return true
 panel.pedido.connect(func(b):pedido=b)
 # Narrar: se escribe, se tira y contesta el DM.
 panel.mostrar(t.narrar())
 var campo=panel.find_children("*","TextEdit",true,false)[0]
 campo.text="Miro la puerta"
 campo.text_changed.emit()
 bien(pulsa("Enviar")=={"accion":"actuar","texto":"Miro la puerta"},"envía lo escrito")
 m.cambia=func(_c):m.mesa.turns.append({"seq":7.,"action":"Miro la puerta","skill":"Percepción","roll":null,"final":null})
 panel.mostrar(await t.atender({"accion":"actuar","texto":"Miro la puerta"}))
 bien(m.pedidos.back()=={"kind":"act","action":"Miro la puerta","last":0},"la mesa recibe la acción")
 bien(t.espera()=="tirar" and pulsa("Lanzar")=={"accion":"lanzar"},"falta tirar")
 m.cambia=func(_c):m.mesa.turns[0].roll=1.
 panel.mostrar(await t.atender({"accion":"lanzar"}))
 bien(t.espera()=="dm" and dice("Pifia"),"espera al DM y se ve que salió 1")
 m.mesa.turns[0].merge({"final":"Está cerrada.","damage":2.,"dm":1.},true)
 panel.mostrar(t.narrar())
 bien(t.turno().dm and dice("Está cerrada.") and dice("−2 PV") and panel.find_children("*","TextEdit",true,false)[0].text=="","se ve lo que contestó y el campo queda vacío")
 # Dados que pide el DM.
 m.mesa.diceRequests=[{"id":3.,"count":2.,"sides":6.,"mod":1.,"label":"Daño","expr":"2d6+1"}]
 panel.mostrar(t.dados())
 bien(pulsa("Tirar 2d6")=={"accion":"tirar","id":3.},"tira lo que le pidieron")
 m.cambia=func(_c):
  m.mesa.diceRequests=[]
  m.mesa.dice.push_front({"id":9.,"seat":2.,"label":"Daño","expr":"2d6+1","total":8.,"detail":[3.,4.]})
 panel.mostrar(await t.atender({"accion":"tirar","id":3.}))
 bien(m.pedidos.back()=={"kind":"dice","request":3} and dice("2d6+1   =   3  +  4  +  1"),"enseña la suma con su modificador")
 # Una caja: se abre una vez.
 m.mapa.tokens.append({"id":"c1","kind":"object","name":"Caja de cartón","x":4.,"y":3.,"container":{"key":"caja-carton","opened":false}})
 panel.mostrar(await t.atender({"accion":"caja","token":"c1"}))
 bien(dice("2–3, 5") and pulsa("Abrir")=={"accion":"abrir","token":"c1"},"enseña sus números y se puede abrir")
 m.cambia=func(_c):
  m.mapa.tokens[1].container.opened=true
  yo.lastLoot={"at":100.,"roll":5.,"natural":5.,"bono":0.,"premio":"Vacío","text":"Vacío: no había nada.","effect":"none"}
 panel.mostrar(await t.atender({"accion":"abrir","token":"c1"}))
 bien(dice("no había nada") and not botones().any(func(b):return "Abrir" in b),"una vez abierta ya no se ofrece")
 # Gacha con vale y segunda jugada.
 panel.mostrar(await t.atender({"accion":"gacha","gacha":1}))
 bien(pulsa("Tirar 1d100")=={"accion":"girar","gacha":1},"gasta un vale")
 m.cambia=func(_c):
  yo.vales["1"]=1.
  yo.lastGacha={"gacha":1.,"roll":7.,"nombre":"Caramelo","cant":1.,"img":"","rareza":"Raro","at":Time.get_unix_time_from_system()*1000,"rerolled":false}
 panel.mostrar(await t.atender({"accion":"girar","gacha":1}))
 bien(m.pedidos.back()=={"kind":"sheet","op":"gacha","player":2,"rev":4,"gacha":1} and dice("Caramelo   ×1"),"enseña el premio")
 pulsa("Segunda Jugada")
 bien(pulsa("Repetir la tirada")=={"accion":"repetir","gacha":1},"pide confirmar antes de repetir")
 # Una tienda.
 m.mapa.compras=[{"x":5.,"y":4.,"item":"lamp","precio":25.,"name":"Mercado · Linterna"},{"x":5.,"y":4.,"item":"bag","precio":95.,"name":"Mercado · Mochila"}]
 panel.mostrar(await t.atender({"accion":"tienda","x":5,"y":4}))
 bien(botones().filter(func(b):return "Comprar" in b).size()==1 and pulsa("Comprar")=={"accion":"comprar","item":"lamp","x":5,"y":4},"solo se puede comprar lo que se puede pagar")
 m.cambia=func(_c):return {"error":"La ficha cambió."}
 bien((await t.atender({"accion":"comprar","item":"lamp","x":5,"y":4}))=={"error":"La ficha cambió."},"un rechazo de la mesa llega como error")
 bien(PanelJuego.monedas(0)=="0 C" and PanelJuego.monedas(12345)=="1 O  ·  23 P  ·  45 C","las monedas suben de cien en cien")
 panel.free()

const RAZAS=[{"id":"raza_01","name":"Neko","bonus":[0.,4.,3.,0.,0.,0.,1.]},{"id":"raza_07","name":"Inu","bonus":[3.,3.,0.,2.,0.,0.,0.]},{"id":"raza_16","name":"Elfo","bonus":[0.,3.,3.,0.,0.,2.,0.]},{"id":"raza_22","name":"Koizoku","bonus":[0.,0.,0.,2.,4.,2.,0.]},{"id":"raza_50","name":"Ryūzoku","bonus":[3.,0.,0.,2.,0.,0.,3.]}]

# Una ficha como la que manda la mesa: los números llegan con decimales.
func hoja_falsa(m):
 m.mesa.catalog={"races":RAZAS}
 var s=m.mesa.sheets["2"]
 s.merge({"name":"Dranx","raza":"Tora","raiz":"Primordial (Bestia)","clases":"","img":"","nivel":1.,"xp":20.,"xpMax":100.,"cur":{"pv":90.,"pma":50.,"pe":70.},"max":{"pv":93.,"pma":55.,"pe":78.},
  "stats":{"FUE":14.,"CON":12.,"AGI":12.,"DES":9.,"INT":7.,"SAB":9.,"CAR":8.},"derived":{"FUE":17.,"CON":13.,"AGI":14.,"DES":9.,"INT":9.,"SAB":9.,"CAR":8.,"PV":93.,"HAB":2.},
  "bonos":[{"src":"Tora","stat":"FUE","val":3.}],"puntosLibres":2.,"pendientes":[],"offer":[],"dead":false,"st":[],"equip":{},"recetas":[{"id":86.,"nombre":"Flechas","ingredientes":[{"objeto":"Pata de Pudercerdo","cant":2.}],"resultado":{"objeto":"Flecha","cant":1.}}],
  "abilities":[{"id":1.,"name":"Zarpazo","desc":"RAC-TORA-ACT-001. Racial / Activa. Araña dos veces.","tipo":"fisico","pasiva":false,"equipped":true,"pa":1.,"estilo":""},{"id":2.,"name":"Rugido","desc":"Asusta.","tipo":"efecto","pasiva":false,"equipped":true,"pa":2.},{"id":3.,"name":"Piel dura","desc":"Aguanta más.","tipo":"efecto","pasiva":true,"equipped":false}],
  "abEquip":[1.,2.],"log":[{"message":"Descanso completo","actor":19.,"created":1766700000000.}],"rasgos":"Ventaja: ve de noche\nDebilidad: odia el agua","desc":"","notas":"","secuelas":"","aliados":"","res":"","deb":"","inm":"",
  "inv":[{"uid":"esp","id":"32","nombre":"Espada corta","cant":1.,"slot":"mano","rareza":"Raro","bonos":[{"stat":"ATKF","val":2.}]},{"uid":"pat","id":"6","nombre":"Patas de Pudercerdo","cant":1.,"material":true,"tipo":"Material"},
   {"uid":"cur","id":"79","nombre":"Curitas","cant":3.,"tipo":"Consumible","consumible":{"pv":15.},"rareza":"Común"},{"uid":"man","id":"apple","nombre":"Manzana","cant":1.,"tipo":"Consumible"}]},true)
 return s

func personaje():
 var m=mesa_falsa()
 var s=hoja_falsa(m)
 var t=Tramites.new(m)
 var hoja=func(b):panel.mostrar(await t.hoja(b))
 panel=PanelJuego.new()
 root.add_child(panel)
 panel.quieto=func():return true
 panel.pedido.connect(func(b):pedido=b)
 await hoja.call({"accion":"ficha"})
 bien(panel.datos.tipo=="Ficha" and dice("20 / 100") and dice("Tu raíz duplica tu daño de bestia.") and dice("+   ve de noche"),"la ficha enseña su vida, su raíz y sus rasgos")
 bien(not botones().has("Raza"),"sin nada que dure días no hay pestaña de raza")
 # Repartir puntos: se marcan y se confirman juntos.
 pulsa("Repartir")
 pulsa("mas FUE")
 pulsa("mas CON")
 bien(dice("Puntos por repartir   0") and not panel.botones().any(func(b):return str(b.name)=="mas AGI"),"no deja poner más puntos de los que hay")
 pulsa("menos CON")
 pulsa("mas FUE")
 pulsa("Confirmar el reparto")
 bien(pulsa("Sí, repartir")=={"accion":"assign","desde":"Ficha","stats":["FUE","FUE"]},"confirma el reparto entero")
 m.pedidos.clear()
 s.log.push_front({"message":"Sube FUE","actor":2.,"created":0.})
 await hoja.call(pedido)
 bien(m.pedidos==[{"kind":"sheet","op":"assign","player":2,"rev":4,"stat":"FUE"},{"kind":"sheet","op":"assign","player":2,"rev":4,"stat":"FUE"}] and panel.aviso.text=="Sube FUE","un punto por petición, y se ve lo que contestó la mesa")
 # Habilidades: con las dos casillas llenas no cabe otra.
 pulsa("ir Habilidades")
 bien(dice("Araña dos veces.") and not dice("Racial / Activa") and not panel.botones().any(func(b):return str(b.name)=="hab 3"),"la descripción sale limpia y no deja pasarse del tope")
 bien(pulsa("hab 1")=={"accion":"ability","desde":"Ficha","id":1.},"guarda una habilidad")
 # Equipo.
 pulsa("ir Equipo")
 pulsa("casilla mano1")
 bien(pulsa("poner esp")=={"accion":"equip","desde":"Ficha","uid":"esp","slot":"mano1"},"se pone la espada en la mano")
 m.pedidos.clear()
 m.cambia=func(_c):s.equip={"mano1":"esp"}
 await hoja.call(pedido)
 bien(m.pedidos==[{"kind":"sheet","op":"equip","player":2,"rev":4,"uid":"esp","slot":"mano1"}] and pulsa("Quitar")=={"accion":"unequip","desde":"Ficha","slot":"mano1"},"una vez puesta se puede quitar")
 m.pedidos.clear()
 m.pelea={"id":7.,"rev":3.}
 await hoja.call(pedido)
 bien(m.pedidos[0]=={"kind":"fight","fight":7.,"rev":3,"op":"gear","accion":"unequip","slot":"mano1"},"en pelea el cambio pasa por el turno")
 m.pelea=null
 # Recetas: solo se fabrica con todo lo que pide.
 pulsa("ir Recetas")
 bien(dice("Pata de Pudercerdo  1/2") and not botones().has("Fabricar"),"cuenta lo que falta aunque cambie el plural")
 # Mochila: se busca, se elige y se usa.
 await hoja.call({"accion":"mochila"})
 var celdas=func():return panel.botones().filter(func(b):return str(b.name).begins_with("obj ")).map(func(b):return str(b.name))
 bien(celdas.call()==["obj esp","obj pat","obj cur","obj man"] and dice("4 objetos"),"la mochila enseña lo que lleva")
 var busca=panel.find_child("Buscar",true,false)
 busca.text="curi"
 busca.text_changed.emit("curi")
 bien(celdas.call()==["obj cur"] and dice("1 de 4"),"al buscar queda lo que coincide")
 pulsa("obj cur")
 bien(dice("15 PV") and pulsa("Usar")=={"accion":"use","desde":"Mochila","uid":"cur"},"se usa lo elegido")
 busca.text=""
 busca.text_changed.emit("")
 pulsa("ir Equipo")
 bien(celdas.call()==["obj esp"] and dice("Espada corta"),"al filtrar se elige algo de lo que queda")
 pulsa("ir Todo")
 # La manzana: pregunta antes, y sin raza elegida deja cinco.
 bien(not botones().has("Comer la manzana"),"quien ya tiene raza no la come")
 s.raza=""
 await hoja.call({"accion":"mochila"})
 pulsa("obj man")
 pulsa("Comer la manzana")
 bien(pulsa("Sí, comerla")=={"accion":"apple","desde":"Mochila"},"pregunta antes de comerla")
 m.cambia=func(_c):s.offer=RAZAS.map(func(r):return r.id)
 await hoja.call(pedido)
 bien(panel.datos.tipo=="Ficha" and dice("Elige una de tus cinco razas") and dice("AGI\u00a0+4"),"las cinco se escogen en la ficha")
 pulsa("raza raza_07")
 pulsa("Convertirme en Inu")
 bien(pulsa("Sí, soy Inu")=={"accion":"choose","desde":"Ficha","race":"raza_07"},"pregunta antes de elegir para siempre")
 m.cambia=func(_c):
  s.raza="Inu"
  s.offer=[]
  s.abilities.append({"id":9.,"name":"Olfato","desc":"Rastrea.","tipo":"efecto","pasiva":true,"equipped":true})
 await hoja.call(pedido)
 bien(panel.datos.tipo=="Nueva raza" and dice("Ahora eres Inu") and dice("Olfato") and not dice("Zarpazo"),"enseña lo que cambia y lo que aprende")
 m.cambia=func(_c):return {"error":"No llevas eso."}
 bien((await t.hoja({"accion":"use","uid":"x"}))=={"error":"No llevas eso."},"un rechazo llega como error")
 panel.free()

func creacion():
 var m=mesa_falsa()
 var s=hoja_falsa(m)
 s.merge({"name":"","raza":"","raiz":"","altura":null,"peso":null,"creacion":{},"razaElegida":null,"porcentajes":{"raiz":[["Primordial",74.],["Nula",5.]],"afinidad":[["Básico",60.,["Fuego","Agua"]],["Especial",1.,[]]],"especial":[["Solar",20.]]},
  "formulas":{"PV":"CON*6+FUE*2","ATKF":"FUE","RARA":"no(se,lee"}},true)
 var t=Tramites.new(m)
 var paso=func(b,cambio):
  m.cambia=func(_c):
   s.rev+=1.
   cambio.call()
  panel.mostrar(await t.atender(b))
 panel=PanelJuego.new()
 root.add_child(panel)
 panel.quieto=func():return true
 panel.pedido.connect(func(b):pedido=b)
 bien(t.creacion()!=null,"una ficha recién nacida se está creando aunque no lleve ningún paso")
 panel.mostrar(t.creacion())
 bien(panel.tapa()==1. and not botones().has("Cerrar  ·  Esc"),"ocupa la pantalla y no se cierra")
 bien(pulsa("Guardar y seguir")==null and "nombre" in panel.aviso.text,"sin nombre no sigue")
 var nombre=panel.find_child("Nombre",true,false)
 nombre.text="Alba"
 nombre.text_changed.emit("Alba")
 panel.find_child("Altura deslizador",true,false).value=182
 bien(panel.find_child("Altura",true,false).text=="182" and pulsa("Guardar y seguir")=={"accion":"crear","paso":"datos","name":"Alba","altura":182,"peso":65,"desc":""},"guarda quién es")
 await paso.call(pedido,func():
  s.merge({"name":"Alba","altura":182.,"peso":65.},true)
  s.creacion.datos=true)
 bien(m.pedidos[0]=={"kind":"sheet","op":"crear","player":2,"rev":4,"paso":"datos","name":"Alba","altura":182,"peso":65,"desc":""} and dice("Alba, 182 cm y 65 kg") and dice("Fuego, Agua"),"pasa a la raíz y enseña sus porcentajes")
 bien(pulsa("Tirar mi raíz")=={"accion":"crear","paso":"raiz"},"tira su raíz")
 await paso.call(pedido,func():
  s.raiz="Dual (Fuego, Solar)"
  s.creacion.merge({"raiz":{"tipo":"Dual","elementos":["Fuego","Solar"]},"dadosRaiz":[80.,12.,100.]}))
 bien(dice("Dual") and dice("2 afinidades") and dice("Solar") and dice("Dual (Fuego, Solar)"),"se ve su raíz con sus afinidades")
 pulsa("Seguir")
 bien(pulsa("Tirar mis cinco opciones")=={"accion":"crear","paso":"razas"},"tira sus cinco razas")
 await paso.call(pedido,func():s.creacion.razas=RAZAS.map(func(r):return r.id))
 bien(not botones().has("Seguir") and pulsa("raza raza_22")=={"accion":"crear","paso":"elegir","race":"raza_22"},"no sigue hasta elegir una")
 await paso.call(pedido,func():s.razaElegida="raza_22")
 pulsa("Seguir")
 bien(pulsa("Tirar 7")=={"accion":"crear","paso":"dados"},"tira sus estadísticas")
 await paso.call(pedido,func():s.creacion.merge({"tiradas":[[6.,6.,6.],[1.,1.,1.],[2.,2.,2.],[3.,3.,3.],[4.,4.,4.],[5.,5.,5.],[1.,2.,3.]],"dados":[18.,3.,6.,9.,12.,15.,6.]}))
 # FUE 18 y CON 3; al cambiarlas de sitio, al revés.
 bien(dice("54") and dice("18"),"enseña con qué empezaría")
 pulsa("tirada 0")
 pulsa("tirada 1")
 bien(dice("114"),"al cambiarlas de sitio cambian los números")
 pulsa("Terminar mi personaje")
 bien(pulsa("Sí, terminar")=={"accion":"crear","paso":"repartir","stats":{"CON":18,"FUE":3,"AGI":6,"DES":9,"INT":12,"SAB":15,"CAR":6}},"reparte los siete resultados")
 await paso.call(pedido,func():s.creacion=null)
 bien(not panel.visible,"al terminar se cierra")
 # Volver a un paso anterior no borra nada.
 s.creacion={"datos":true}
 s.raiz=""
 panel.mostrar(t.creacion())
 pulsa("paso datos")
 bien(panel.find_child("Nombre",true,false).text=="Alba","se puede volver a cambiar quién es")
 panel.free()

func a_mano():
 var m=mesa_falsa()
 var t=Tramites.new(m)
 var p={"x":4,"y":4}
 bien(t.a_mano(p).is_empty(),"sin nada al lado no ofrece nada")
 m.mapa.tokens.append_array([
  {"id":"n1","kind":"npc","name":"Edwin","x":5.,"y":5.},{"id":"lejos","kind":"npc","name":"Noire","x":7.,"y":4.},
  {"id":"o1","kind":"object","name":"Libreta","x":3.,"y":4.},{"id":"g1","kind":"object","name":"Ruleta","x":4.,"y":5.,"gacha":1.}])
 m.mapa.compras=[{"x":5.,"y":4.,"item":"lamp","precio":25.,"name":"Mercado · Linterna"}]
 m.mapa.doors=[{"x":3.,"y":3.}]
 var ops=func():return t.a_mano(p).map(func(c):return c.ops[0].accion)
 bien(ops.call()==["open","inspeccionar","gacha","tienda","cruzar"],"ofrece todo lo que está al lado: %s"%[ops.call()])
 m.mesa.turns=[{"seq":1.,"action":"x","skill":"x","roll":null,"final":null}]
 bien(not "inspeccionar" in ops.call(),"con una acción pendiente no se inspecciona otra cosa")
 m.mapa.locked=true
 bien(ops.call().is_empty(),"con el mapa detenido no hay nada que hacer")
