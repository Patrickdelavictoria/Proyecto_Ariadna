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
 func en_pelea():return null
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
func pulsa(parte):
 pedido=null
 for b in panel.botones():
  if parte in b.text:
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
