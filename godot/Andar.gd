extends RefCounted
# Andar suelto. Quien juega se mueve en cualquier dirección y aquí se traduce a casillas: se avisa al servidor de las que va pisando, sin
# esperar su respuesta para dar el paso. Si niega alguna, el cuerpo vuelve resbalando a la última que dio por buena.
const CUERPO=.27        # lo que se separa de paredes y muebles
const CERCA=.06         # y de una casilla con alguien
const CAMBIO=.6         # se pasa a la casilla de al lado al alejarse esto del centro de la suya
const TOPE=6            # casillas por aviso (MOVE en src/maps.js)
const Terreno=preload("res://Terreno.gd")
var j
var libre:=Vector2.ZERO       # dónde está, en casillas
var vel:=Vector2.ZERO         # casillas por segundo
var pisa:=Vector2i.ZERO       # la casilla que pisa
var desde:=Vector2i.ZERO      # la última que confirmó el servidor
var pedidos:=[]               # pasos avisados y sin respuesta
var pendientes:=[]            # pasos por avisar
var resbala:=Vector2.ZERO     # lo que falta para verlo en su sitio tras una corrección
var ocupadas:={}              # casillas con alguien
var negadas:={}               # casillas que el servidor acaba de negar: hasta cuándo no se insiste
var espera:=0.

func _init(juego):
 j=juego

func donde():return libre+resbala

func poner(c:Vector2i):
 libre=c
 pisa=c
 desde=c
 vel=Vector2.ZERO
 resbala=Vector2.ZERO
 pedidos=[]
 pendientes=[]

# Quien acompaña al jugador no estorba: el servidor lo aparta.
func gente(actores):
 ocupadas.clear()
 for t in actores:
  if t.get("mio") or t.get("sale"):continue
  var r=int(t.get("radio",0))
  for y in range(-r,r+1):
   for x in range(-r,r+1):ocupadas[Vector2i(int(t.x)+x,int(t.y)+y)]=true

func firme(c):return j.escenario.terreno.es_firme(c.x,c.y)
func cerrada(c):return ocupadas.has(c) or negadas.get(c,-1.)>j.reloj

# d: hacia dónde, con largo 1 como mucho. rapidez: casillas por segundo.
func mover(d:Vector2,rapidez:float,dt:float):
 resbala*=exp(-9.*dt)
 if resbala.length()<.004:resbala=Vector2.ZERO
 vel=vel.move_toward(d*rapidez,dt*(45. if d!=Vector2.ZERO else 80.))
 if vel==Vector2.ZERO:return avisar()
 var antes=libre
 var n=ceili(vel.length()*dt/.18)
 for i in n:
  libre+=vel*dt/n
  apartar()
  pisar()
 # Contra una pared no se corre en el sitio.
 if libre.distance_to(antes)<vel.length()*dt*.2:vel=vel.limit_length(.2)
 avisar()

# Fuera de lo que no se pisa. Primero los lados y luego las esquinas.
func apartar():
 for d in Terreno.LADOS:
  var c=pisa+d
  var r=CUERPO if firme(c) else CERCA if cerrada(c) else 0.
  if r==0.:continue
  var v=libre-libre.clamp(Vector2(c)-Vector2(.5,.5),Vector2(c)+Vector2(.5,.5))
  var n=v.length()
  if n>=r:continue
  if n>.0001:libre+=v/n*(r-n)
  elif d.y==0 or d.x!=0 and absf(libre.x-c.x)>absf(libre.y-c.y):libre.x=c.x-d.x*(.5+r)
  else:libre.y=c.y-d.y*(.5+r)

func pisar():
 var v=libre-Vector2(pisa)
 if maxf(absf(v.x),absf(v.y))<=CAMBIO:return
 var d=Vector2i(int(signf(v.x)) if absf(v.x)>.45 else 0,int(signf(v.y)) if absf(v.y)>.45 else 0)
 # En diagonal solo si se pisan las dos casillas de al lado: es la regla de la mesa.
 if d.x and d.y and (firme(pisa+Vector2i(d.x,0)) or firme(pisa+Vector2i(0,d.y)) or firme(pisa+d) or cerrada(pisa+d)):
  if absf(v.x)>absf(v.y):d.y=0
  else:d.x=0
 pisa+=d
 pendientes.append([d.x,d.y])
 j.audio.paso(j.escenario.terreno.suelo(pisa.x,pisa.y))

func avisar():
 if pedidos.size() or pendientes.is_empty() or j.reloj<espera:return
 pedidos=pendientes.slice(0,TOPE)
 pendientes=pendientes.slice(TOPE)
 espera=j.reloj+.09
 j.enviar({"op":"andar","rev":j.estado.rev,"desde":[desde.x,desde.y],"camino":pedidos})

# Llega un estado del servidor. Devuelve true si hubo que colocarlo de golpe: una puerta, un agujero o el DM.
func llega(v):
 var c=Vector2i(int(v.x),int(v.y))
 var ruta=[desde]
 for d in pedidos:ruta.append(ruta[-1]+Vector2i(int(d[0]),int(d[1])))
 var responde=v.get("confirmacion",false) and pedidos.size()
 if responde:
  pedidos=[]
  if c==ruta[-1]:
   desde=c
   return false
  # Se quedó a medias: la casilla siguiente no se puede.
  var i=ruta.rfind(c)
  if i>=0:negadas[ruta[i+1]]=j.reloj+.6
 elif c in ruta:return false      # su respuesta viene en camino
 desde=c
 pedidos=[]
 pendientes=[]
 if Vector2(c).distance_to(libre)>3.5:
  poner(c)
  return true
 var antes=donde()
 pisa=c
 libre=libre.clamp(Vector2(c)-Vector2(.45,.45),Vector2(c)+Vector2(.45,.45))
 apartar()
 resbala=antes-libre
 return false
