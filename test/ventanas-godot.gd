extends SceneTree
# godot --headless --path godot --script ../test/ventanas-godot.gd
# Dados: cada sólido tiene sus caras, las opuestas suman lo mismo y queda a la vista la que salió.
# Ventanas: cada una se abre con lo que arma Tramites.gd a partir de una mesa de mentira y sus botones piden lo que dicen.
# Gente: a quién se conoce, la charla con lo que se le puede pedir a cada quien, decirle otra cosa y pedir un ataque.
# Pelea: Combate.gd con peleas de mentira, tal como las manda la mesa: lo que se toca y se teclea pide la jugada que toca.
const Dados=preload("res://Dados.gd")
const PanelJuego=preload("res://Panel.gd")
const Tramites=preload("res://Tramites.gd")
const Combate=preload("res://Combate.gd")
const Golpes=preload("res://Golpes.gd")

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
 await pelea()
 await gente()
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
# Lo que dice alguien en una charla.
func cuenta(parte):return panel.find_children("*","RichTextLabel",true,false).any(func(l):return parte in l.get_parsed_text())
func boton_de(parte):
 for b in panel.find_children("*","Button",true,false):
  if parte in b.text:return b
 return null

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

func gente():
 var m=mesa_falsa()
 var t=Tramites.new(m)
 var yo=m.mesa.sheets["2"]
 m.mesa.place={"id":1.,"code":"0","name":"Lobby"}
 panel=PanelJuego.new()
 root.add_child(panel)
 panel.quieto=func():return true
 panel.pedido.connect(func(b):pedido=b)
 # A quién conoce, por el vínculo que los une.
 panel.mostrar(t.relaciones())
 bien(dice("Todavía no conoces a nadie"),"sin conocidos lo dice")
 m.mesa.npcs=[
  {"id":3.,"name":"Brando","title":"Guardia","raza":"Tora","img":"","description":"Vigila la puerta norte.","place":1.,"updated":5.,"relation":"Amistoso","note":"Te debe una.","sigue":{"mio":true,"hasta":null,"modo":"dm"}},
  {"id":4.,"name":"Edwin","title":null,"raza":null,"img":"","description":"","place":2.,"updated":5.,"relation":"Aliado","note":"","puede":{"convencer":true,"intentado":false,"contratar":50.,"dias":2.}},
  {"id":5.,"name":"Noire","title":"","raza":"","img":"","description":"","place":null,"updated":5.,"relation":"Hostil","note":"","caido":true}]
 panel.mostrar(t.relaciones())
 var rotulos=panel.find_children("*","Label",true,false).map(func(l):return l.text)
 bien(rotulos.find("ALIADOS   1")>=0 and rotulos.find("ALIADOS   1")<rotulos.find("AMISTADES   1") and rotulos.find("AMISTADES   1")<rotulos.find("ENEMISTADES   1"),"agrupa por vínculo, de aliados a enemistades")
 bien(dice("Te acompaña   ·   sin plazo") and dice("Podría acompañarte") and dice("Fuera de combate.") and dice("Está en tu nivel.") and dice("Te debe una.") and dice("Tora   ·   Guardia"),"cuenta quién es cada quien y cómo está")
 bien(not dice("Vigila la puerta norte."),"lo que se sabe de alguien va plegado")
 pulsa("sabe 3")
 bien(dice("Vigila la puerta norte."),"y se despliega")
 pulsa("Despedirme")
 bien(pulsa("Sí, despedirme")=={"accion":"acompanar","modo":"leave","npc":3,"desde":"Relaciones"},"despedirse pregunta antes")
 m.cambia=func(c):
  if c.kind!="companion":return null
  m.mesa.npcs[0].erase("sigue")
  return {"texto":"Brando se queda aquí."}
 panel.mostrar(await t.atender({"accion":"acompanar","modo":"leave","npc":3,"desde":"Relaciones"}))
 bien(m.pedidos.slice(-2)==[{"kind":"companion","op":"leave","npc":3},{"kind":"state"}] and not dice("Te acompaña") and panel.aviso.text=="Brando se queda aquí.","la mesa lo despide y la lista se pone al día")
 # La charla: lo que dice, lo que se le contesta y lo que se le puede pedir.
 m.cambia=func(_c):pass
 m.mapa.tokens.append_array([{"id":"n4","kind":"npc","npc":4.,"name":"Edwin","x":5.,"y":4.},{"id":"mundo-9","kind":"npc","npc":null,"name":"Desconocido","x":4.,"y":5.,"suceso":9.}])
 var vista={"token":"n4","npc":4.,"known":true,"name":"Edwin","title":"Herrero","relation":"Aliado","img":"","face":"alegre","node":"p1","text":"*Sonríe.* Hola, Dranx.",
  "options":[{"i":0.,"text":"¿Quién eres?","presenta":true},{"i":1.,"text":"Adiós.","fin":true}]}
 panel.mostrar(t.platica(vista))
 bien(dice("ALEGRE") and dice("Aliado") and cuenta("Sonríe. Hola, Dranx.") and boton_de("Te presentas")!=null and boton_de("Termina la charla")!=null,"se ve su gesto, el vínculo y a dónde lleva cada respuesta")
 bien(pulsa("¿Quién eres?")=={"accion":"choose","token":"n4","node":"p1","i":0.},"contesta lo que se elige")
 bien(pulsa("Pedirle que me acompañe")=={"accion":"acompanar","modo":"ask","npc":4.},"se le puede pedir que acompañe")
 m.cambia=func(c):
  if c.kind!="companion":return null
  m.mesa.npcs[1].erase("puede")
  m.mesa.npcs[1].sigue={"mio":true,"hasta":1767000000000.,"modo":"carisma"}
  return {"ok":true,"dado":14.,"bono":2.,"texto":"Edwin acepta ir contigo 2 días."}
 panel.mostrar(await t.atender({"accion":"acompanar","modo":"ask","npc":4.}))
 bien(panel.datos.tirada.valores==[14] and panel.datos.tirada.total==16 and cuenta("Sacas 14 + 2. Edwin acepta ir contigo") and dice("Te acompaña   ·   hasta el") and boton_de("Pedirle")==null,"se ve el D20, lo que contesta y que ya le acompaña")
 pulsa("Que deje de acompañarme")
 bien(pulsa("Sí, despedirme")=={"accion":"acompanar","modo":"leave","npc":4.},"en la charla también se le puede despedir")
 m.mesa.npcs[1].erase("sigue")
 m.mesa.npcs[1].puede={"convencer":true,"intentado":true,"contratar":50.,"dias":2.}
 panel.mostrar(t.platica(vista))
 bien(boton_de("Hoy ya se lo pediste")!=null and boton_de("Hoy ya se lo pediste").disabled,"solo se le pide una vez al día")
 pulsa("Contratar")
 bien(dice("¿Contratar a Edwin por 50 C?") and pulsa("Sí, contratar")=={"accion":"acompanar","modo":"hire","npc":4.},"contratar dice el precio y pregunta antes")
 yo.dinero=20.
 panel.mostrar(t.platica(vista))
 bien(boton_de("No te alcanza")!=null and boton_de("No te alcanza").disabled,"sin dinero no se contrata")
 yo.dinero=60.
 # Atacarle es una petición a su DM. Mientras está pendiente solo se puede retirar.
 panel.mostrar(t.platica(vista))
 pulsa("Atacar")
 bien(dice("¿Atacar a Edwin? Tu DM decide si empieza la pelea.") and pulsa("Sí, atacar")=={"accion":"atacar","token":"n4"},"atacar pregunta antes")
 m.cambia=func(c):
  if c.kind=="attack":m.mesa.attacks=[{"id":"a1","player":2.,"target":null,"npc":4.,"place":1.}] if c.op=="ask" else []
 bien((await t.atender({"accion":"atacar","token":"n4"}))==null and m.pedidos.slice(-2)==[{"kind":"attack","op":"ask","token":"n4"},{"kind":"talk","op":"end"}] and t.habla==null and t.pide(),"lo pide a su DM y la charla termina")
 panel.mostrar(t.platica(vista))
 bien(dice("Tu DM está decidiendo tu ataque.") and boton_de("Atacar")==null and pulsa("Retirar la petición")=={"accion":"retirar"},"con una petición pendiente solo se puede retirar")
 panel.mostrar(await t.atender({"accion":"retirar"}))
 bien(m.pedidos.back()=={"kind":"attack","op":"cancel"} and not t.pide() and boton_de("Atacar")!=null,"al retirarla se puede volver a pedir")
 # Quien va de paso no acompaña ni se queda a pelear.
 panel.mostrar(t.platica({"token":"mundo-9","known":false,"name":"Desconocido","relation":"","img":"","face":"neutral","node":"","text":"Sigue su ronda.","options":[]}))
 bien(boton_de("Atacar")==null and boton_de("acompañe")==null and dice("Dile algo: te contesta tu DM."),"a quien va de paso solo se le habla")
 # Decirle otra cosa: la recibe el DM como una acción.
 panel.mostrar(t.platica(vista))
 var campo=panel.find_child("Decir",true,false)
 pedido=null
 campo.text_submitted.emit("")
 bien(pedido==null and panel.aviso.text=="Escribe primero qué le dices.","sin texto no manda nada")
 campo.text="¿Has visto a Brando?"
 campo.text_changed.emit(campo.text)
 panel.mostrar(t.platica(vista))
 campo=panel.find_child("Decir",true,false)
 bien(campo.text=="¿Has visto a Brando?","lo que se iba escribiendo sigue ahí si la ventana se repinta")
 campo.text_submitted.emit(campo.text)
 bien(pedido=={"accion":"decir","token":"n4","texto":"¿Has visto a Brando?"},"Enter manda lo escrito")
 m.cambia=func(c):
  if c.kind=="act":m.mesa.turns.append({"seq":8.,"action":c.action,"skill":"Carisma","roll":null,"final":null})
 panel.mostrar(await t.atender({"accion":"decir","token":"n4","texto":"¿Has visto a Brando?"}))
 bien(m.pedidos.slice(-2)==[{"kind":"act","action":"Con Edwin: ¿Has visto a Brando?","last":0},{"kind":"talk","op":"end"}] and panel.datos.tipo=="Narrar" and pulsa("Lanzar")=={"accion":"lanzar"},"el DM lo recibe como una acción y falta tirar")
 panel.mostrar(t.platica(vista))
 bien(panel.find_child("Decir",true,false)==null and dice("Antes lanza el D20"),"con una acción a medias no se le dice otra cosa")
 m.mesa.turns[0].roll=12.
 panel.mostrar(t.platica(vista))
 bien(panel.find_child("Decir",true,false)==null and dice("Tu DM todavía no ha respondido"),"ni mientras el DM no conteste")
 bien((await t.atender({"accion":"decir","token":"n4","texto":"x"})).has("error"),"y la mesa no recibe otra")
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
 # Otro jugador al lado: pedir atacarle va aparte, solo en la lista, y pregunta antes.
 m.mapa.locked=false
 m.mapa.tokens.append({"id":"p3","kind":"player","seat":3.,"name":"Mira","x":3.,"y":5.})
 var otra=t.a_mano(p).filter(func(c):return c.id=="p3")
 bien(otra.size()==1 and otra[0].aparte and otra[0].ops[0].accion=="atacar" and "¿Atacar a Mira?" in otra[0].ops[0].pregunta,"a otro jugador se le puede pedir atacar, aparte")
 bien(t.a_mano(p).filter(func(c):return not c.aparte).map(func(c):return c.ops[0].accion)==["open","gacha","tienda","cruzar"],"y lo demás sigue igual")
 panel=PanelJuego.new()
 root.add_child(panel)
 panel.quieto=func():return true
 panel.pedido.connect(func(b):pedido=b)
 panel.mostrar({"tipo":"Explorar","name":"Aquí al lado","cosas":t.a_mano(p)})
 pulsa("Atacar a Mira")
 var pide=pulsa("Sí, atacar")
 bien(pide.get("accion")=="atacar" and pide.get("token")=="p3","en la lista pregunta antes de pedirlo")
 panel.free()
 m.mesa.attacks=[{"id":"a1","player":2.,"target":3.,"npc":null,"place":1.}]
 bien(not t.a_mano(p).any(func(c):return c.id=="p3") and t.a_mano(p).any(func(c):return c.id=="ataque" and c.aparte and c.ops[0].accion=="retirar"),"con una petición pendiente se ofrece retirarla")

# Hace de Lobby.gd para Combate.gd: lo justo para que la pelea se arme, se toque y se dibuje. Una casilla mide 10 píxeles.
class Lente:
 var basis=Basis.IDENTITY
 func unproject_position(v):return Vector2(v.x,v.z)*10.-Vector2(0,v.y*10.)
 func derecha():return Vector2(1,0)
 func frente():return Vector2(0,-1)
class Suelo:
 var lente=Lente.new()
 var encima=null
 func mapa(p):return p/10.
 func pantalla(c):return c*10.
 func a_la_vista(_c):return true
 func punto(c,alto):return Vector3(c.x,alto,c.y)
class Cine:
 var ocupado=false
 var reducir=true
class Tapa:
 var visible=false
class Juego extends Node:
 const T=48
 var estado={}
 var reloj=100.
 var cine=Cine.new()
 var panel=Tapa.new()
 var escenario=Suelo.new()
 var golpes
 var arte={}
 var posiciones={}
 var visual=Vector2.ZERO
 var avisos=[]
 var sueltas=[]
 func avisar(t,_s=3.):avisos.append(t)
 func placa(h,r,color,_borde=null,_radio=0):h.draw_rect(r,color)
 func sobre(_id,en_mapa,alto):return en_mapa/T*10.-Vector2(0,alto*.2)
 func soltar(ver):sueltas.append(ver)

func luchador(fid,token,lado,nombre,extra={}):
 return {"fid":fid,"token":token,"side":lado,"seat":null,"name":nombre,"img":"","look":null,"sprite":null,"dead":false,"fled":false,"pv":30.,"maxPv":40.,"st":[],"objeto":false,"npc":false,"auto":false,"torreta":false}.merged(extra,true)

func habilidad(i,nombre,extra={}):
 return {"i":float(i),"estilo":"corte","manual":false,"name":nombre,"tipo":"activa","pa":1.,"lado":"enemigo","objetivo":"uno","desc":"Pega.","usable":true,"range":1.,"targets":["e1"],"reach":["e1","e2"]}.merged(extra,true)

# La pelea 7 vista desde la plaza 2: Dranx y una Viruta contra dos Pudercerdos. Los números llegan con decimales, como en JSON.
func pelea_falsa(extra={},suyas=null):
 var mias=suyas if suyas!=null else [habilidad(0,"Golpe"),habilidad(1,"Aullido",{"usable":false,"blocked":"Se recarga: 2 turnos","objetivo":"todos"}),habilidad(2,"Curitas",{"lado":"yo","targets":["yo1"],"reach":["yo1"]})]
 var yo=luchador("yo1","ty","A","Dranx",{"seat":2.,"cells":[1011.,1110.],"reservas":[],"pma":20.,"maxPma":55.,"pe":30.,"maxPe":78.,"pa":4.,"pm":5.,"maxPa":4.,"maxPm":5.,"abilities":mias})
 return {"id":7.,"rev":3.,"seat":2.,"name":"Prueba","mode":"tactica","status":"combat","round":1.,"turn":"yo1","order":["yo1","a1","e1","e2"],
  "fighters":[yo,luchador("a1","ta","A","Viruta",{"auto":true}),luchador("e1","t1","B","Pudercerdo 1"),luchador("e2","t2","B","Pudercerdo 2",{"st":["Sangrado"]})],
  "pending":null,"fx":[],"fxSeq":0.,"log":[{"round":1.,"text":"Ronda 1. Iniciativa: Dranx 16  [d20=3]"}],"loot":[],"zonas":[],"decl":{},"declared":[]}.merged(extra,true)

func pelea():
 var j=Juego.new()
 root.add_child(j)
 j.golpes=Golpes.new()
 j.golpes.j=j
 j.add_child(j.golpes)
 j.golpes.set_process(false)
 var c=Combate.new()
 c.j=j
 j.add_child(c)
 c.quieto=func():return true
 var pedidos=[]
 c.pedido.connect(func(b):pedidos.append(b))
 j.estado={"pelea":7.,"cols":100.,"x":10.,"y":10.,"actores":[{"id":"ta","x":9.,"y":10.,"clase":"npc"},{"id":"t1","x":12.,"y":10.,"clase":"enemy","tipo":"pudercerdo"},{"id":"t2","x":15.,"y":10.,"clase":"enemy","tipo":"pudercerdo"}]}
 j.visual=Vector2(10,10)*j.T
 # Como en Lobby.gd: la pelea que manda la mesa pasa por los golpes y por la pantalla.
 var llega=func(f):
  j.golpes.recibir(f)
  c.recibir(f)
  c._process(0.)
 # Lo último que pidió. La mesa «contesta», y así puede pedir otra cosa.
 var ultimo=func():
  c.fallo()
  return pedidos.pop_back() if pedidos else null
 var nombres=func():return c.botones().map(func(b):return str(b.name))
 var toca=func(n):
  for b in c.botones():
   if str(b.name)==n:
    b.pressed.emit()
    return true
  return false
 var lee=func(parte):return c.base.find_children("*","Label",true,false).any(func(l):return parte in l.text)

 # Su turno: ve a dónde llega y a quién alcanza, y lo que toca es la jugada.
 llega.call(pelea_falsa())
 bien(c.visible and c.actor()!=null and c.celdas==[1011,1110],"en su turno puede actuar y ve a dónde llega")
 bien(c.habilidad()!=null and c.habilidad().name=="Golpe" and c.objetivo=="e1","arma lo primero que pega y apunta a quien tiene a tiro")
 bien(c.marcas.size()==5,"en el suelo van dos casillas, dos rivales y de quién es el turno: %d"%c.marcas.size())
 bien(["hab 1","Usar","Terminar turno","Huir"].all(func(n):return n in nombres.call()),"tiene sus mandos: %s"%[nombres.call()])
 c.tocar(Vector2(11,10)*10.)
 bien(ultimo.call()=={"accion":"move","fight":7.,"rev":3.,"x":11,"y":10},"tocar una casilla azul es ir")
 c.tocar(Vector2(12,10)*10.)
 bien(ultimo.call()=={"accion":"use","fight":7.,"rev":3.,"ab":0,"target":"e1"},"tocar a un rival es atacarle")
 bien(c.tecla_de(KEY_TAB) and c.objetivo=="e2","Tab apunta al siguiente")
 bien(c.tecla_de(KEY_ENTER) and ultimo.call()=={"accion":"use","fight":7.,"rev":3.,"ab":0,"target":"e2"},"Enter usa lo armado sobre quien se apunta")
 c.tocar(Vector2(11,10)*10.)
 c.tocar(Vector2(12,10)*10.)
 bien(pedidos.size()==1,"hasta que la mesa contesta no sale otra jugada")
 ultimo.call()
 bien(c.tecla_de(KEY_3) and c.tecla_de(KEY_ENTER) and ultimo.call()=={"accion":"use","fight":7.,"rev":3.,"ab":2,"target":"yo1"},"lo que es para uno mismo se usa con el botón")
 bien(c.tecla_de(KEY_1) and c.tecla_de(KEY_F) and ultimo.call()=={"accion":"end","fight":7.,"rev":3.},"F termina el turno")
 bien(toca.call("Huir") and c.dudando and toca.call("Sí, huir") and ultimo.call()=={"accion":"flee","fight":7.,"rev":3.},"huir se pregunta antes")
 c.elegir(1)
 bien(c.mirada==1 and c.habilidad().name=="Golpe" and "Se recarga" in j.avisos.back() and not "Usar" in nombres.call(),"la que no se puede usar se lee con su porqué, y sigue armada la de antes")
 bien(c.tecla_de(KEY_ESCAPE) and c.mirada==-1 and "Usar" in nombres.call(),"Esc vuelve a la armada")
 c.tecla_de(KEY_D)
 j.reloj+=.1
 c._process(0.)
 bien(ultimo.call()=={"accion":"move","fight":7.,"rev":3.,"x":11,"y":10},"D da un paso hacia la derecha de la pantalla")
 c.tecla_de(KEY_W)
 j.reloj+=.1
 c._process(0.)
 bien(pedidos.is_empty() and "no llegas" in j.avisos.back(),"y no pide ir a donde no llega")

 # Turno de otro, y golpes de otro que aún se están viendo.
 llega.call(pelea_falsa({"turn":"e1","rev":4.}))
 c.tocar(Vector2(11,10)*10.)
 bien(c.actor()==null and pedidos.is_empty() and j.avisos.back()=="Espera tu turno." and c.momento()[1]=="rival" and c.celdas.is_empty(),"en turno ajeno no pide nada y se le dice")
 llega.call(pelea_falsa({"rev":5.,"fxSeq":2.,"fx":[{"k":1.,"type":"attack","from":"e1","to":"a1"},{"k":2.,"type":"hit","from":"e1","to":"a1","amount":4.}]}))
 bien(c.viendo()!=null and c.viendo().fid=="e1" and c.actor()==null and c.espera()=="Todavía actúa Pudercerdo 1." and c.momento()[2]=="Turno enemigo:  Pudercerdo 1","mientras se ven los golpes de otro, el momento es suyo")
 bien(j.golpes.de_antes(c.luchador("a1"))==34.,"y la vida que se ve es la de antes del golpe")
 j.golpes.cola.clear()
 c._process(0.)
 bien(c.actor()!=null and c.celdas.size()==2 and c.por_decir.any(func(x):return x[0]=="Es tu turno") or c.cartel!=null and c.cartel[0]=="Es tu turno","al acabar de verlos vuelve a ser su turno, y se le avisa")

 # Le atacan: decide con una tecla.
 llega.call(pelea_falsa({"rev":6.,"turn":"e1","pending":{"atk":"e1","tgt":"yo1","ab":"Embestida","crit":true,"uso":"u1","mine":true,"puede":true,"contra":{"nombre":"Contragolpe","vida":3.,"vuelve":9.},"final":5.,"lleno":9.,"mortal":true,"unica":true,"quedan":3.}}))
 bien(c.momento()[1]=="decide" and c.opciones().size()==5 and c.recado().begins_with("¡Te atacan!"),"le atacan: tiene que decidir")
 bien(lee.call("Es a vida o muerte") and lee.call("¡Crítico!"),"y se le dice lo que se juega")
 bien(c.tecla_de(KEY_1) and ultimo.call()=={"accion":"dodge","fight":7.,"rev":6.,"esquivar":false},"1 lo recibe")
 bien(c.tecla_de(KEY_3) and ultimo.call()=={"accion":"dodge","fight":7.,"rev":6.,"contra":true},"3 lo devuelve")
 bien(toca.call("Esquivar los 3") and ultimo.call()=={"accion":"dodge","fight":7.,"rev":6.,"esquivar":true,"todos":true},"y puede decidir de una vez todos los golpes")
 llega.call(pelea_falsa({"rev":7.,"pending":{"atk":"yo1","tgt":"e1","ab":"Golpe","mine":false,"final":5.,"lleno":5.,"mortal":false,"unica":false,"quedan":1.}}))
 bien(c.actor()==null and c.momento()[2]=="Esperando a Pudercerdo 1" and c.espera().begins_with("Falta que alguien decida"),"mientras otro decide, espera")

 # Golpes que se reparten, cantidades a elegir y casillas donde colocar.
 llega.call(pelea_falsa({"rev":8.},[habilidad(0,"Lluvia",{"reparte":3.,"range":4.,"targets":["e1","e2"]})]))
 c.tocar(Vector2(12,10)*10.)
 c.tocar(Vector2(15,10)*10.)
 bien(c.marcados==["e1","e2"] and pedidos.is_empty(),"los golpes que se reparten se marcan antes")
 bien(c.tecla_de(KEY_ENTER) and ultimo.call()=={"accion":"use","fight":7.,"rev":8.,"ab":0,"target":"e1","otros":["e2"]},"y se lanzan juntos")
 var sangre=habilidad(0,"Armas de sangre",{"pide":{"cant":[0.,1.],"fijo":{"mana":2.},"lista":[{"nombre":"Daga","max":3.,"vida":4.,"paso":1.},{"nombre":"Lanza","max":20.,"mana":1.}]}})
 llega.call(pelea_falsa({"rev":9.},[sangre]))
 bien(toca.call("más 0") and c.elige_cuanto(sangre)==[1,1] and c.suma(sangre).vida==4. and c.suma(sangre).mana==3.,"elige cuánto gastar y ve lo que suma")
 c.tocar(Vector2(12,10)*10.)
 bien(ultimo.call()=={"accion":"use","fight":7.,"rev":9.,"ab":0,"target":"e1","cant":[1,1]},"y lo manda con la jugada")
 c.elegida=-1
 llega.call(pelea_falsa({"rev":10.},[habilidad(0,"Invocar planta",{"tipo":"invocacion","lado":"yo","spots":[1012.,1013.],"targets":["yo1"],"reach":["yo1"]})]))
 bien(c.habilidad()==null,"una invocación no se arma sola")
 c.elegir(0)
 bien(c.marcas.filter(func(m):return m[2]==Combate.VERDE).size()==2,"enseña dónde se puede colocar")
 c.tocar(Vector2(12,10)*10.)
 bien(ultimo.call()=={"accion":"use","fight":7.,"rev":10.,"ab":0,"target":"yo1","x":12,"y":10},"se coloca tocando la casilla")
 c.elegir(0)
 bien(c.tecla_de(KEY_ENTER) and ultimo.call()=={"accion":"use","fight":7.,"rev":10.,"ab":0,"target":"yo1"},"o al azar con el botón")

 # Ronda declarada: todos eligen y su DM resuelve.
 llega.call(pelea_falsa({"rev":11.,"mode":"declarada","turn":null,"round":2.}))
 bien(c.momento()[2]=="Elige tu acción","en una ronda declarada todos eligen a la vez")
 c.tocar(Vector2(11,10)*10.)
 bien(ultimo.call()=={"accion":"declare","fight":7.,"rev":11.,"fid":"yo1","que":"mover","esquivar":"auto","x":11,"y":10},"declara a dónde va")
 c.tocar(Vector2(15,10)*10.)
 bien(ultimo.call()=={"accion":"declare","fight":7.,"rev":11.,"fid":"yo1","que":"atacar","esquivar":"auto","ab":0,"target":"e2"},"o a quién ataca, aunque quede lejos")
 bien(c.tecla_de(KEY_F) and ultimo.call()=={"accion":"declare","fight":7.,"rev":11.,"fid":"yo1","que":"nada","esquivar":"auto"},"o que no hace nada")
 llega.call(pelea_falsa({"rev":12.,"mode":"declarada","turn":null,"round":2.,"declared":["yo1"],"decl":{"yo1":{"accion":"atacar","ab":0.,"target":"e2","esquivar":"auto"}}}))
 bien(c.momento()[2]=="Ya elegiste" and lee.call("Declaraste «Golpe» sobre Pudercerdo 2."),"se ve lo que declaró")
 bien(toca.call("si me atacan si") and ultimo.call()=={"accion":"declare","fight":7.,"rev":12.,"fid":"yo1","que":"atacar","esquivar":"si","ab":0.,"target":"e2"},"y puede cambiar qué hará si le atacan")

 # Lo que va sobre las figuras se dibuja con cualquiera de ellas.
 var lienzo=Control.new()
 var pintadas=[0]
 lienzo.draw.connect(func():
  c.dibujar(lienzo)
  pintadas[0]+=1)
 root.add_child(lienzo)
 var jefe=pelea_falsa({"rev":13.,"turn":"e1","zonas":[{"nombre":"Niebla","x":12.,"y":10.,"radio":1.,"quedan":2.,"side":"B"}]})
 jefe.fighters[2].jefe={"grado":"A","titulo":"El Gran Maestro","pizza":true}
 var vistas_=[pelea_falsa({"rev":13.}),jefe,pelea_falsa({"rev":14.,"mode":"declarada","turn":null}),pelea_falsa({"rev":15.,"turn":"e1","pending":{"atk":"e1","tgt":"yo1","ab":"Embestida","mine":true,"puede":false,"final":5.,"lleno":9.,"mortal":false,"unica":false,"quedan":1.}})]
 for f in vistas_:
  llega.call(f)
  lienzo.queue_redraw()
  await process_frame
  await process_frame
 bien(pintadas[0]>=vistas_.size(),"se dibuja en cada caso: %d de %d"%[pintadas[0],vistas_.size()])
 bien(c.cubre()[0]==.11,"sin jefe a la vista, arriba solo tapa la fila de turnos")
 llega.call(jefe)
 bien(c.jefe=="e1" and c.cubre()[0]==.18 and c.lider.get_child_count()==1,"el jefe lleva su barra arriba")
 lienzo.free()

 # El final: se dice cómo acabó y se suelta a quien juega para repartir.
 llega.call(pelea_falsa({"rev":16.,"status":"loot","turn":null,"loot":[{"uid":"b1","nombre":"Patas","cant":2.,"img":"","rareza":"Común","votes":[]}]}))
 bien(Combate.final_de(c.f,2)=="¡Victoria!" and c.por_decir.any(func(x):return x[0]=="¡Victoria!") and j.sueltas.is_empty() and c.jefe=="","al acabar dice cómo terminó, y la barra del jefe se va")
 j.reloj+=3.
 c._process(0.)
 bien(j.sueltas==[true],"y un momento después suelta a quien juega para repartir el botín")
 bien(Combate.final_de({"tregua":true},2)=="Tregua" and Combate.final_de({"defeat":true},2)=="Derrota" and Combate.final_de({"fled":true},2)=="El grupo escapó","cada final tiene su nombre")
 var duelo={"pvp":true,"ganan":"B","fighters":[{"seat":2.,"side":"A"},{"seat":3.,"side":"B"}]}
 bien(Combate.final_de(duelo,2)=="Derrota" and Combate.final_de(duelo,3)=="¡Victoria!","entre jugadores cada bando ve el suyo")
 bien(Combate.breve("Dranx usa Golpe: Pudercerdo 1: 4 de daño (4 tras defensa) · sangra  [d20=7]")=="Dranx usa Golpe" and Combate.limpio("Esquiva (8 > 5)  [d100=7]")=="Esquiva (8 > 5)","lo último del registro va sin dados ni detalle")
 bien(Combate.renglones("uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce",60,13).size()==2,"y no pasa de dos renglones")
 bien(Combate.junta(["a","b","c"])=="a, b y c" and Combate.contados(["x","x","y"])==["x ×2","y"],"los nombres se juntan y se cuentan")
 # La que se encuentra ya acabada al entrar no se anuncia: se suelta enseguida.
 var d=Combate.new()
 d.j=j
 j.add_child(d)
 d.quieto=c.quieto
 j.sueltas.clear()
 d.recibir(pelea_falsa({"id":8.,"status":"loot","turn":null}))
 j.estado.pelea=8.
 d._process(0.)
 d._process(0.)
 bien(j.sueltas==[false] and d.por_decir.is_empty(),"la que ya estaba acabada se suelta sin anunciarla")
 j.free()

 # El registro y el reparto del botín (panel/Pelea.gd).
 panel=PanelJuego.new()
 root.add_child(panel)
 panel.quieto=func():return true
 panel.pedido.connect(func(b):pedido=b)
 panel.mostrar({"tipo":"Pelea","name":"Prueba","pelea":pelea_falsa({"round":2.,"log":[{"round":1.,"text":"Ronda 1. Iniciativa: Dranx 16"},{"round":1.,"text":"Dranx usa Golpe"},{"round":2.,"text":"Ronda 2."}]})})
 bien(dice("Dranx usa Golpe") and dice("RONDA 2") and dice("RONDA 1"),"el registro va por rondas")
 pulsa("Quiénes")
 bien(dice("Pudercerdo 2") and dice("Sangrado") and dice("TU BANDO") and dice("RIVALES"),"y se ve quién pelea y cómo está")
 pulsa("Registro")
 var reparto=pelea_falsa({"status":"loot","loot":[{"uid":"m","nombre":"Monedas","money":150.,"img":""},{"uid":"b1","nombre":"Patas de Pudercerdo","cant":2.,"img":"","rareza":"Común","votes":[]}]})
 panel.mostrar({"tipo":"Botín","name":"Prueba","pelea":reparto})
 bien(dice("Nadie lo ha pedido") and dice("Se reparten entre todos") and pulsa("voto Patas")=={"accion":"vote","fight":7.,"rev":3.,"loot":"b1","fondo":true},"lo que quiere del botín se pide")
 reparto.loot[1].votes=[2.,3.]
 panel.mostrar({"tipo":"Botín","name":"Prueba","pelea":reparto})
 bien(botones().any(func(b):return "Ya no lo quiero" in b) and dice("Lo pidieron Dranx y Alguien"),"y se ve quién más lo pidió")
 panel.mostrar({"tipo":"Botín","name":"Prueba","pelea":pelea_falsa()})
 bien(dice("cuando la pelea termina"),"antes de acabar no hay nada que repartir")
 panel.free()
