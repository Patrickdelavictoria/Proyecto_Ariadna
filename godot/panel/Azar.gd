extends RefCounted
# Lo que se decide con un dado fuera de la pelea: las tiradas que pide el DM, las cajas y las gachas.
const Tema=preload("res://Tema.gd")
# Cuanto más raro, más fuerte suena.
const COMUNES=["","Común","Raro","Excepcional"]

static func signo(n):return ("  +  " if n>0 else "  −  ")+str(absi(n)) if n else ""

static func dados(p,d):
 var piden=func():
  for q in d.pedidos:
   p.renglon("",q.label if q.label else "Tirada sin motivo escrito",q.expr,p.pulsador("Tirar "+q.expr,func():p.pedido.emit({"accion":"tirar","id":q.id})),null,44,true)
 if d.tirada:
  var t=d.tirada
  var suma=0
  for v in t.valores:suma+=int(v)
  var solo=int(t.lados)==20 and t.valores.size()==1
  t.suena="golpeCritico" if solo and suma==20 else "falla" if solo and suma==1 else "cae"
  p.bandeja(t,func():
   p.resultado(t.total,t.label)
   if t.valores.size()>1 or suma!=int(t.total):
    p.texto(t.expr+"   =   "+"  +  ".join(t.valores.map(func(v):return str(int(v))))+signo(int(t.total)-suma),16,Tema.TENUE,Tema.cifras()).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
   piden.call())
 else:
  if d.pedidos.size():p.bandeja({"lados":d.pedidos[0].sides,"cantidad":d.pedidos[0].count})
  piden.call()
 if d.ultimas.is_empty():
  if d.pedidos.is_empty():p.texto("Aquí aparecen las tiradas que te pide tu DM.",17)
  return
 p.texto("ÚLTIMAS TIRADAS",15,Tema.ORO)
 for x in d.ultimas:
  # La que está rodando no se adelanta en la lista.
  if d.tirada and d.tirada.id=="dado-%d"%x.id:continue
  p.renglon("",x.label if x.label else "Tirada",x.expr,p.cantidad(x.total))

static func costo(p,c):
 var r=[]
 if c.get("energia"):r.append("%d de energía"%c.energia)
 if c.get("mana"):r.append("%d de maná"%c.mana)
 if c.get("cobre"):r.append(p.monedas(c.cobre))
 return " y ".join(r) if r else "gratis"

static func numeros(lista):
 var r=[]
 var a=int(lista[0])
 var b=a
 for x in lista.slice(1)+[null]:
  if x!=null and int(x)==b+1:
   b=int(x)
   continue
  r.append(str(a) if a==b else "%d–%d"%[a,b])
  if x!=null:
   a=int(x)
   b=a
 return ", ".join(r)

static func caja(p,d):
 var abre=func(otra):p.boton(("Usar otra vez" if otra else "Abrir" if d.unica else "Usar")+"    ·    "+costo(p,d.costo),func():p.pedido.emit({"accion":"abrir","token":d.token}))
 if d.tirada:
  var s=d.salio
  d.tirada.suena={"none":"falla","mimic":"risa","explosion":"golpeCritico","broken":"falla","evolve":"magia"}.get(s.effect,"objeto")
  p.bandeja(d.tirada,func():
   p.resultado(d.tirada.total,"%d%s"%[s.natural,signo(int(s.bono))] if s.get("bono") else "")
   p.renglon(s.get("img",""),s.text,"" if s.premio in s.text else s.premio,null,null,64,s.effect!="none")
   if d.queda and not d.rota:abre.call(true))
 else:
  if d.texto:p.texto(d.texto,16)
  p.bandeja({"lados":100})
  if d.rota:p.texto("Está descompuesta hasta el "+dia(d.rota)+".",17,Tema.PELIGRO)
  elif d.queda:abre.call(false)
  else:p.texto("Ya está abierta.",17)
 p.texto("PROBABILIDADES   ·   1d100",15,Tema.ORO)
 for x in d.tabla:p.renglon("",x.premio,numeros(x.numbers),p.cantidad(x.pct)+" %")
 if d.nota:p.texto(d.nota,14,Tema.TENUE)

static func dia(segundos):
 var f=Time.get_datetime_dict_from_unix_time(int(segundos))
 return "%d de %s"%[f.day,["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"][f.month-1]]

static func gacha(p,d):
 var jugar=func():
  p.texto("Tus vales para esta máquina    %d"%d.vales,18,Tema.ORO)
  if d.vales and d.abierta:p.boton("Tirar 1d%d    ·    1 vale"%d.dado,func():p.pedido.emit({"accion":"girar","gacha":d.gacha}))
  elif not d.vales:p.texto("Te los da tu DM por eventos, misiones o recompensas.",15,Tema.TENUE)
  if d.repite:p.confirmar("Usar un Dado de la Segunda Jugada    ·    tienes %d"%d.segunda,"Devuelves el premio anterior y tiras otra vez. Solo se puede una vez por tirada.","Me quedo el premio","Repetir la tirada",func():p.pedido.emit({"accion":"repetir","gacha":d.gacha}))
 if d.tirada:
  var u=d.ultima
  var fila=premio_de(d.tabla,u.roll)
  d.tirada.suena="objeto" if (fila.rareza if fila else u.get("rareza","")) in COMUNES else "victoria"
  p.bandeja(d.tirada,func():
   p.resultado(d.tirada.total,"Segunda jugada. Antes salió %d."%u.previous if u.get("rerolled") else "")
   p.renglon(u.img,"%s   ×%d"%[u.nombre,u.cant],"   ·   ".join([u.get("rareza",""),"Está en tu mochila"].filter(func(x):return x)),null,u.get("hue"),72,true)
   jugar.call())
 else:
  if d.texto:p.texto(d.texto,16)
  if d.temporada:p.texto(d.temporada+("   ·   Hasta el "+dia(d.termina/1000.) if d.termina else ""),14,Tema.TENUE)
  p.bandeja({"lados":d.dado})
  if d.ultima:p.renglon(d.ultima.img,"%s   ×%d"%[d.ultima.nombre,d.ultima.cant],"Tu última tirada   ·   %d"%d.ultima.roll,null,d.ultima.get("hue"))
  jugar.call()
 p.texto("PROBABILIDADES   ·   1d%d"%d.dado,15,Tema.ORO)
 for x in d.tabla:p.renglon(x.img,x.premio+("" if str(x.cant)=="1" else "   ("+str(x.cant)+")"),"   ·   ".join([x.rareza,numeros(x.numbers)].filter(func(y):return y)),p.cantidad(x.pct)+" %",x.get("hue"))
 # El cartel de la temporada, entero y del ancho de la ventana.
 if d.cartel:
  var cartel=p.estampa(null,Vector2.ZERO)
  cartel.expand_mode=TextureRect.EXPAND_FIT_HEIGHT_PROPORTIONAL
  cartel.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR
  p.cuerpo.add_child(cartel)
  p.pintar(cartel,d.cartel)

static func premio_de(tabla,n):
 for x in tabla:
  if x.numbers.any(func(k):return int(k)==int(n)):return x
 return null
