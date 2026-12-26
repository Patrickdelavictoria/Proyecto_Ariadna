extends RefCounted
# Lo que se consulta de una pelea: el registro por rondas, quiénes pelean y el reparto del botín.
# Se pinta con la pelea que ya mandó la mesa (d.pelea) y se repinta cuando llega otra versión.
const Tema=preload("res://Tema.gd")
const Combate=preload("res://Combate.gd")

static var pestana="Registro"

static func pintar(p,d):
 var f=d.pelea
 if d.tipo=="Botín":
  botin(p,f)
  return
 p.pestanas(["Registro","Quiénes pelean"],pestana,func(k):ir(p,d,k))
 if pestana=="Registro":registro(p,f)
 else:quienes(p,f)

static func ir(p,d,k):
 pestana=k
 p.mostrar(d)

# Lo último va arriba.
static func registro(p,f):
 if f.log.is_empty():
  p.texto("Todavía no ha pasado nada.",16,Tema.TENUE)
  return
 var ronda=-1
 for i in range(f.log.size()-1,-1,-1):
  var l=f.log[i]
  if int(Combate.num(l.get("round")))!=ronda:
   ronda=int(Combate.num(l.get("round")))
   p.texto("RONDA %d"%ronda,14,Tema.ORO,Tema.cifras())
  p.texto(str(l.text),15)

static func quienes(p,f):
 var mio=""
 for x in f.fighters:
  if x.seat!=null and int(x.seat)==int(f.seat):mio=x.side
 for propio in [true,false]:
  var lista=f.fighters.filter(func(x):return (x.side==mio)==propio)
  if lista.is_empty():continue
  p.texto("TU BANDO" if propio else "RIVALES",14,Tema.ORO,Tema.cifras())
  for x in lista:
   var nota="Huyó" if x.fled else "Fuera de combate" if x.dead else "   ·   ".join(x.st) if x.st else "Sin estados"
   var titulo=str(x.jefe.titulo) if x.get("jefe") and x.jefe.get("titulo") else ""
   p.renglon(null,str(x.name)+("   ·   "+titulo if titulo else ""),nota,"%d / %d"%[x.pv,x.maxPv],null,44,f.get("turn")==x.fid)
   if not x.dead and not x.fled:
    var k=float(x.pv)/maxf(1.,x.maxPv)
    p.barra(k,Combate.tono_vida(k),5.,4.)

static func de_plaza(f,plaza):
 for x in f.fighters:
  if x.seat!=null and int(x.seat)==int(plaza):return str(x.name)
 return "Alguien"

# Cada quien marca lo que quiere y su DM cierra el reparto.
static func botin(p,f):
 if f.status!="loot":
  p.texto("Aquí se reparte el botín cuando la pelea termina.",17)
  return
 var cosas=f.get("loot",[])
 if cosas.is_empty():p.texto("No hay botín.",18)
 else:p.texto("Marca lo que quieres. Si lo quiere más de uno, se sortea. Las monedas se reparten entre todos.",16)
 for it in cosas:
  if it.get("money"):
   p.renglon(it.get("img",""),str(it.nombre),"Se reparten entre todos",p.monedas(it.money),null,48)
   continue
  var votos=it.get("votes",[])
  var mio=votos.any(func(s):return int(s)==int(f.seat))
  var b=p.pulsador("Ya no lo quiero" if mio else "Lo quiero",func():p.pedido.emit({"accion":"vote","fight":f.id,"rev":f.rev,"loot":it.uid,"fondo":true}))
  b.name="voto "+str(it.nombre)
  if mio:Tema.resaltar(b)
  var nota=("Lo pidió " if votos.size()==1 else "Lo pidieron ")+Combate.junta(votos.map(func(s):return de_plaza(f,s))) if votos else "Nadie lo ha pedido"
  p.renglon(it.get("img",""),str(it.nombre)+("   ×%s"%p.cantidad(it.cant) if Combate.num(it.get("cant"))>1 else ""),"   ·   ".join([str(it.get("rareza","")),nota].filter(func(x):return x!="")),b,null,48,mio)
 p.texto("Tu DM cerrará la pelea y actualizará las fichas.",15,Tema.TENUE)
