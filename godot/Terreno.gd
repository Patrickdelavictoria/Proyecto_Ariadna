extends RefCounted
# Lo que este jugador conoce del plano de su nivel: suelo, objeto y niebla de cada casilla, tal como los manda el servidor.
# Aquí solo se consulta. Por dónde se pasa lo decide el servidor; saberlo evita pedirle lo que va a rechazar.
const FIRME=1       # no se pisa
const OPACA=2       # tapa la vista
const PARED=4
const CONOCIDA=8
const NADA=FIRME|OPACA      # lo que no se conoce ni se pisa ni deja ver
const TECHO=3.      # metros del suelo al techo, donde no hay otra medida (alto)
const ALTO=4.4      # y donde más
const ZONAS=[2.7,3.,3.,3.5]
const PUERTA=2.1    # y al dintel de una puerta
const MAMPARA=1.5
const LADOS=[Vector2i(0,1),Vector2i(-1,0),Vector2i(1,0),Vector2i(0,-1),Vector2i(1,1),Vector2i(-1,1),Vector2i(1,-1),Vector2i(-1,-1)]
const SI=49         # «1» en la niebla: ya lo descubrió
const PUNTO=46      # «.»: ningún objeto
var cols:=0
var rows:=0
var nivel=null
var huella=null
var suelos:=PackedByteArray()
var objetos:=PackedByteArray()
var visto:=PackedByteArray()
var marca:=PackedByteArray()      # lo que es cada casilla, con las constantes de arriba
var _suelo:PackedByteArray
var _objeto:PackedByteArray
var _raso:PackedByteArray      # suelos a cielo abierto
var lobby:=false                  # es el Nivel 0
var cerradas:={}                  # puertas que ahora mismo no dejan ver
var _miradas:={}

func _init(t):
 _suelo=marcas([[t.firmes.suelos,FIRME],[t.opacas.suelos,OPACA],[t.paredes,PARED]])
 # El sello de la Alianza tapa la vista por regla, pero mide un palmo: ni la luz ni la cámara se topan con él.
 _objeto=marcas([[t.firmes.objetos,FIRME],[t.opacas.objetos.replace("s",""),OPACA]])
 _raso=marcas([["nthpx",1]])

static func marcas(l):
 var r=PackedByteArray()
 r.resize(256)
 for par in l:
  for c in par[0]:r[c.unicode_at(0)]|=par[1]
 return r

# Una capa vacía quiere decir que no hay nada en ella.
static func letras(texto,n)->PackedByteArray:
 return (texto if texto else ".".repeat(n)).to_ascii_buffer()

# Recibe el plano completo y devuelve las casillas que cambiaron, o null si es otro nivel y todo es nuevo.
func poner(m):
 if m.place==nivel and m.shape==huella:return []
 var otro=m.place!=nivel or int(m.cols)!=cols or int(m.rows)!=rows
 var s0=suelos
 var o0=objetos
 var f0=visto
 nivel=m.place
 huella=m.shape
 _miradas.clear()
 cols=int(m.cols)
 rows=int(m.rows)
 suelos=letras(m.tiles,cols*rows)
 objetos=letras(m.props,cols*rows)
 visto=letras(m.fog,cols*rows)
 if otro:
  marca=PackedByteArray()
  marca.resize(cols*rows)
  marca.fill(NADA)
  var i=visto.find(SI)
  while i>=0:
   marca[i]=_marca(i)
   i=visto.find(SI,i+1)
  return null
 var cambian=[]
 for y in rows:
  var a=y*cols
  var b=a+cols
  if visto.slice(a,b)==f0.slice(a,b) and suelos.slice(a,b)==s0.slice(a,b) and objetos.slice(a,b)==o0.slice(a,b):continue
  for i in range(a,b):
   if visto[i]==f0[i] and suelos[i]==s0[i] and objetos[i]==o0[i]:continue
   marca[i]=_marca(i) if visto[i]==SI else NADA
   cambian.append(Vector2i(i-a,y))
 return cambian

func _marca(i:int)->int:
 # Detrás de los mostradores del campamento el plano lleva pared, para que nadie quede encerrado. Aquí se ve como suelo.
 if lobby and suelos[i]==119 and en_campamento(i%cols,i/cols):return CONOCIDA|FIRME
 return CONOCIDA|_suelo[suelos[i]]|_objeto[objetos[i]]

# Dentro de la muralla de la Alianza. Es el octágono de src/campamento.js.
func en_campamento(x:int,y:int)->bool:
 var a=absi(x-150)
 var b=absi(y-150)
 return maxi(maxi(a,b),a+b-16)<23

func que(x:int,y:int)->int:
 return marca[y*cols+x] if x>=0 and y>=0 and x<cols and y<rows else NADA

func conocida(x,y):return que(x,y)&CONOCIDA!=0
func es_firme(x,y):return que(x,y)&FIRME!=0
func es_opaca(x,y):return que(x,y)&OPACA!=0
func es_pared(x,y):return que(x,y)&PARED!=0
func suelo(x,y):return char(suelos[y*cols+x]) if conocida(x,y) else " "
func objeto(x,y):return char(objetos[y*cols+x]) if conocida(x,y) else " "

# Se pisa y no tiene nada encima.
func libre(c):return que(c.x,c.y)&(CONOCIDA|FIRME)==CONOCIDA and objetos[c.y*cols+c.x]==PUNTO

# Metros del suelo al techo en esa casilla.
func alto(x:int,y:int)->float:
 if not conocida(x,y):return TECHO
 var l=suelos[y*cols+x]
 if l==99:return 4.2      # las naves de concreto
 if not lobby or _raso[l]:return TECHO
 # El campamento es una sola nave, con los techos más bajos dentro de cada local.
 if en_campamento(x,y):return ALTO if l in [97,115,102] else 3.2
 # En el resto del Nivel 0 el techo cambia de altura de una zona a otra.
 var f=floori(y/12.)
 var c=floori((x+f*5)/15.)
 return ZONAS[(c*7+f*3+c*f)&3]

# Metros hasta lo primero que hay por encima de la cabeza en esa casilla.
func cielo(x:int,y:int)->float:
 if not conocida(x,y):return TECHO
 if _raso[suelos[y*cols+x]]:return 99.
 return PUERTA if suelos[y*cols+x]==100 else alto(x,y)

# Altura de lo que la cámara no atraviesa: 0 si la casilla está abierta. Lo que no se conoce no se dibuja, así que tampoco estorba:
# en las zonas oscuras la cámara se queda en su sitio y no encima de quien juega.
func estorbo(x:int,y:int)->float:
 var q=que(x,y)
 if q&CONOCIDA==0:return 0.
 if q&PARED:return MAMPARA if suelos[y*cols+x]==121 else 99.
 return 99. if q&OPACA or cerradas.has(Vector2i(x,y)) else 0.

# Igual que lineOfSight en src/maps.js: los dos extremos no cuentan.
func ve(x0:int,y0:int,x1:int,y1:int)->bool:
 var dx=absi(x1-x0)
 var dy=absi(y1-y0)
 var sx=1 if x0<x1 else -1
 var sy=1 if y0<y1 else -1
 var err=dx-dy
 var x=x0
 var y=y0
 while x!=x1 or y!=y1:
  if (x!=x0 or y!=y0) and que(x,y)&OPACA:return false
  var e2=2*err
  if e2>-dy:
   err-=dy
   x+=sx
  if e2<dx:
   err+=dx
   y+=sy
 return true

# Metros abiertos desde una casilla hacia un lado, hasta un tope.
func abierto(x,y,d,tope)->float:
 var k=0
 var paso=1. if d.x==0 or d.y==0 else 1.41
 while k*paso<tope and not es_opaca(x+d.x*(k+1),y+d.y*(k+1)):k+=1
 return minf(tope,k*paso)

static func mejor(nota:Callable):
 var r=LADOS[0]
 var alta=-1.
 for d in LADOS:
  var n=nota.call(d)
  if n>alta+.01:
   alta=n
   r=d
 return Vector2(r).normalized()

# Hacia dónde se ve más lejos desde una casilla: ahí mira quien atiende un puesto.
func despeje(x,y):
 var c=y*cols+x
 if not _miradas.has(c):_miradas[c]=mejor(func(d):return abierto(x,y,d,9.))
 return _miradas[c]

# Hacia dónde mirar al llegar a un sitio: con vista por delante y hueco detrás para la cámara.
func rumbo(x,y):return mejor(func(d):return abierto(x,y,d,9.)+2.5*abierto(x,y,-d,4.))
