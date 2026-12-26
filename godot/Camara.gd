extends Camera3D
# La vista del juego: por detrás de quien juega al explorar y desde arriba, sin perspectiva, en una pelea. Pasa de una a otra alejándose
# mientras cierra el campo de visión, así que a mitad de camino sigue siendo la misma cámara y nada salta.
const CAMPO=.4663       # tangente de medio campo de visión al explorar (50°)
const PLANO=.012        # la misma desde arriba: casi sin perspectiva
const PICADO=-.908      # cuánto mira hacia abajo la vista de arriba
const HOMBRO=.35        # al explorar va un poco a la derecha de quien juega
const ACERCA=3.3        # a cuánto se queda de quien llega de visita
const CUERPO=.2         # lo que ocupa la cámara al chocar con una pared
const CAMBIO=1.1        # segundos que tarda en pasar de una vista a la otra
const CORTE=1.05        # altura a la que se cortan las paredes desde arriba
const Terreno=preload("res://Terreno.gd")
var terreno
var giro:=0.0           # hacia dónde mira al explorar: 0 es el norte del mapa. Lo mueven el ratón y las flechas
var alza:=-.2           # y cuánto hacia arriba
var lejos:=4.4          # metros que se queda por detrás (rueda)
var zoom:=9.8           # metros que caben de arriba abajo en la vista de arriba (rueda)
var diagonal:=.785      # hacia dónde mira desde arriba: siempre una diagonal del mapa
var arriba:=false       # qué vista toca
var modo:=0.0           # 0 detrás del personaje, 1 desde arriba
# Lo que mueve Cine.gd: cuánto se corre en casillas, cuánto se acerca y el temblor de un golpe.
var corrimiento:=Vector2.ZERO
var aumento:=1.0
var temblor:=Vector2.ZERO
var escena=null         # al explorar, el sitio que enseña una cinemática (ensenar)
var toma:=0.0           # y cuánto se ha ido hacia él, de 0 a 1
var planta:=false       # la escena se ve desde arriba
var testigos:=[]        # dónde está cada quien, para que en la escena salgan los que rodean a ese sitio
# Y Lobby.gd: dónde está respecto a quien juega la persona con la que habla, y a quién hay que mirar porque llega de visita.
var charla:=Vector2.ZERO
var charla_alto:=1.3    # a qué altura está lo que se mira: la cara de alguien o una caja en el suelo
var junto:=0.0
var visita:=Vector2.ZERO
var asomo:=0.0
var panel:=0.           # qué parte de la pantalla tapa una ventana a la derecha: lo importante se deja a la izquierda
var grupo:=[]           # en pelea, dónde están los demás desde quien juega y cuánto ocupan
var cima:=0.            # qué parte tapan arriba y abajo los mandos de la pelea
var bajo:=0.
var lado:=0.            # y a la derecha, en alturas de pantalla
var a_mano:=false       # la rueda manda sobre el encuadre de la pelea
var crece:=Vector3.UP   # hacia dónde crecen las figuras planas
var roce:=1.0           # a menos de estos metros un cuerpo se deshace para no tapar la vista
var _pie=null
var _tope:=9.0
var _sube:=0.0
var _mano:=1.0
var _hombro:=1.0
var _cara=null
var _lado:=0.0
var _pan:=0.0
var _baja:=0.0
var _diag:=.785
var _vista:=9.8
var _medio:=Vector2.ZERO

func _init():
 fov=50
 near=.05
 far=64
 var ambiente=Environment.new()
 ambiente.background_mode=Environment.BG_COLOR
 ambiente.background_color=Color(.029,.024,.055)
 environment=ambiente

static func hacia(d):return atan2(-d.x,-d.y)

# El ratón o las flechas.
func girar(x,y=0.):
 giro=wrapf(giro-x,-PI,PI)
 alza=clampf(alza-y,-1.05,.45)

# Desde arriba se gira de cuarto en cuarto de vuelta.
func rodar(n):diagonal+=n*PI*.5

func rueda(n):
 if arriba:
  if not a_mano:zoom=_vista
  a_mano=true
  zoom=clampf(zoom+n*.8,6.,17.)
 else:lejos=clampf(lejos+n*.4,2.4,6.)

func poner(desde_arriba):
 if desde_arriba==arriba:return
 arriba=desde_arriba
 a_mano=false
 if arriba:
  diagonal=PI*.25+PI*.5*roundf((giro-PI*.25)/(PI*.5))
  if modo==0.:_diag=diagonal
 else:giro=wrapf(diagonal,-PI,PI)

# Tras una puerta o un agujero no se viaja hasta allí: se empieza de nuevo.
func saltar():
 _pie=null
 _tope=9.

func sacudir(duracion,fuerza):
 create_tween().tween_method(func(x):temblor=Vector2(sin(x*50),cos(x*59))*fuerza*(1-x),0.,1.,duracion)

# Adelante y derecha de la pantalla, sobre el mapa.
func frente():return Vector2(-sin(rotation.y),-cos(rotation.y))
func derecha():return Vector2(cos(rotation.y),-sin(rotation.y))

func corte():return 100. if modo<=0. else lerpf(Terreno.ALTO,CORTE,smoothstep(0.,.55,modo))

# Qué parte del tramo está despejada para la cámara.
func despejado(a:Vector3,b:Vector3)->float:
 var n=ceili(a.distance_to(b)/.1)
 for i in range(1,n+1):
  if choca(a.lerp(b,float(i)/n)):return float(i-1)/n
 return 1.

# De varios giros posibles, el que deja a la cámara más lejos. Si empatan, el primero.
func con_aire(p:Vector3,pica:float,metros:float,giros:Array)->float:
 var mejor=giros[0]
 var nota=-1.
 for g in giros:
  var n=despejado(p,p+Basis.from_euler(Vector3(pica,g,0)).z*metros)
  if n>nota+.05:
   nota=n
   mejor=g
 return mejor

func choca(q:Vector3)->bool:
 if q.y<.22:return true
 for x in [q.x-CUERPO,q.x+CUERPO]:
  for z in [q.z-CUERPO,q.z+CUERPO]:
   if terreno.estorbo(roundi(x),roundi(z))>q.y-.1 or terreno.cielo(roundi(x),roundi(z))<q.y+CUERPO:return true
 return false

# Con una puerta detrás, la cámara baja para mirar por debajo del dintel en lugar de pegarse a la espalda.
func dintel(b:Vector3,atras:Vector2,d:float)->float:
 var tope=9.
 var s=.4
 while s<d+.3:
  if terreno.cielo(roundi(b.x+atras.x*s),roundi(b.z+atras.y*s))==Terreno.PUERTA:tope=minf(tope,maxf(0.,(Terreno.PUERTA-CUERPO-.04-b.y)/s))
  s+=.15
 return -atan(tope)

# v: el sitio, en casillas desde quien juega. metros: a cuánto quedarse. alto: a qué altura del suelo mirar. de_lado: que se les vea a los dos.
func ensenar(v:Vector2,metros:float,alto:=.6,pica:=-.3,de_lado:=false):
 escena={"v":v,"d":metros,"alto":alto,"a":pica,"lado":de_lado}

# Se busca el ángulo con más aire que no deje a quien juega por delante.
func situar():
 var p=_pie+Vector3(escena.v.x,escena.alto,escena.v.y)
 var yo=Vector2(_pie.x,_pie.z)
 var nota=-INF
 for i in range(-12,13):
  var corre=i*.15+(PI*.5*signf(i+.5) if escena.lado else 0.)
  var g=hacia(escena.v)+corre
  var atras=Basis.from_euler(Vector3(escena.a,g,0)).z
  var libre=escena.d*despejado(p,p+atras*escena.d)
  var n=libre-absf(i)*.06
  var ojo=p+atras*libre
  var o=Vector2(ojo.x,ojo.z)
  if escena.lado:n-=2.*(1.-despejado(ojo,_pie+Vector3.UP*1.2))
  elif Geometry2D.get_closest_point_to_segment(yo,o,Vector2(p.x,p.z)).distance_to(yo)<.75:n-=1.5
  # Que salgan los que hay alrededor, y no uno tapando a otro.
  var salen=[]
  for t in testigos:
   var q=t-o
   var fondo=-q.dot(Vector2(atras.x,atras.z).normalized())
   var x=q.cross(Vector2(atras.x,atras.z).normalized())/maxf(.1,fondo)
   if t.distance_to(Vector2(p.x,p.z))>3.2 or fondo<.5 or absf(x)>.75 or not terreno.ve(roundi(o.x),roundi(o.y),roundi(t.x),roundi(t.y)):continue
   n+=.45
   for otra in salen:
    if absf(otra-x)<.28:n-=.4
   salen.append(x)
  if n>nota:
   nota=n
   escena.g=g
   escena.libre=libre
 escena.p=p

# En pelea caben todos los que pelean, mientras no estén demasiado lejos. Devuelve los metros a lo alto y el centro, en el plano de la pantalla.
func encuadre():
 # El centro de lo que queda libre entre los mandos.
 var sube=Vector2(lado*.5,(cima-bajo)*.5)
 if grupo.is_empty() or a_mano:return [zoom,sube*zoom]
 var r=Basis.from_euler(Vector3(PICADO,_diag,0))
 var caja=Rect2(-1.,-.8,2.,2.6)
 for q in grupo:
  var v=Vector3(q[0].x,0,q[0].y)
  caja=caja.merge(Rect2(v.dot(r.x)-1.-q[1],v.dot(r.y)-.8-q[1],2.+2.*q[1],2.6+2.*q[1]))
 var ancho=1.6-1.55*panel-lado
 var alza_util=minf(.8,.95-cima-bajo)
 var alto=clampf(maxf(caja.size.x/ancho,caja.size.y/alza_util),minf(zoom,9.8),17.)
 # Quien juega nunca se sale.
 var sobra=(Vector2(alto*ancho,alto*alza_util)-Vector2(2.,2.6)).max(Vector2.ZERO)*.5
 return [alto,caja.get_center().clamp(-sobra,sobra)+sube*alto]

# p: dónde pisa quien juega. alto: lo que mide. mira: hacia dónde tiene la cara.
func seguir(p:Vector3,alto:float,mira:Vector2,dt:float):
 modo=move_toward(modo,1. if arriba else 0.,dt/CAMBIO)
 var m=smoothstep(0.,1.,modo)
 var llega=_pie==null
 _pie=p if _pie==null or _pie.distance_to(p)>3. else _pie.lerp(p,1.-exp(-18.*dt))
 _pan=lerpf(_pan,.62*panel*(1.-junto),1.-exp(-7.*dt))
 _diag=lerp_angle(_diag,diagonal,1.-exp(-8.*dt))
 if escena!=null and not escena.has("p"):situar()
 # Al explorar.
 var g=giro
 var d=lejos/aumento
 var h=HOMBRO
 var a=alza
 var b:Vector3=_pie+Vector3.UP*alto*.82
 _baja=lerpf(_baja,maxf(0.,dintel(b,-frente(),d)-a),1.-exp(-9.*dt))
 a+=_baja
 # Sin sitio detrás se sube por encima de la cabeza: así el cuerpo no tapa lo que hay delante.
 var cabe_atras=d*despejado(b,b+Basis.from_euler(Vector3(a,g,0)).z*d)
 _sube=lerpf(_sube,1.-smoothstep(.7,1.9,cabe_atras),1. if llega else 1.-exp(-6.*dt))
 b.y=minf(b.y+(alto*.18+.32)*_sube,maxf(b.y,terreno.cielo(roundi(b.x),roundi(b.z))-CUERPO-.1))
 a-=.3*_sube
 if junto>0.:
  # De perfil a los dos: quien juega cerca y a la izquierda, y al fondo la otra persona, de cara.
  if junto>=1.:
   giro=hacia(charla)
   alza=-.16
  g=lerp_angle(g,hacia(charla),junto)
  a=lerpf(a,-atan((1.46-charla_alto)/(1.7+charla.length())),junto)
  d=lerpf(d,1.7,junto)
  h=lerpf(h,1.12,junto)
  b.y=lerpf(b.y,1.42,junto)
 elif escena!=null and toma>0.:
  g=lerp_angle(g,escena.g,toma)
  a=lerpf(a,escena.a,toma)
  d=lerpf(d,escena.libre,toma)
  h*=1.-toma
  b=b.lerp(escena.p,toma)
  if toma>=1. and not escena.lado:giro=hacia(escena.v)
 elif asomo>0.:
  # Pasa al lado de quien juega, para no llevárselo por delante, y se queda a unos metros de quien llega.
  g=lerp_angle(g,hacia(visita),asomo)
  a=lerpf(a,-.1,asomo)
  d=lerpf(d,ACERCA,asomo)
  h=lerpf(h,.75,smoothstep(0.,.5,asomo))
  b.y=lerpf(b.y,.98,asomo)
  var va=Vector3(visita.x,0,visita.y)*asomo
  b+=va*despejado(b,b+va)
  if asomo>=1.:giro=hacia(visita)
 # Muy de cerca se le ve la cara a quien juega.
 var retrato=smoothstep(1.7,2.5,aumento)
 if retrato<=0.:_cara=null
 else:
  b.y=lerpf(b.y,_pie.y+alto*.84,retrato)
  if _cara==null:_cara=con_aire(_pie+Vector3.UP*alto*.84,-.05,1.8,[.4,-.4,.75,-.75,0.,1.1,-1.1].map(func(x):return hacia(-mira)+x))
  g=lerp_angle(g,_cara,retrato)
  a=lerpf(a,-.05,retrato)
 roce=lerpf(1.,.4,retrato)
 var eje=Basis.from_euler(Vector3(a,g,0))
 # Al hombro que tenga sitio.
 var der=despejado(b,b+eje.x*h)
 var izq=despejado(b,b-eje.x*h)
 if _mano>0. and der<.7 and izq>der+.3:_mano=-1.
 elif _mano<0. and (der>.98 or der>izq+.3):_mano=1.
 _hombro=lerpf(_hombro,_mano,1. if llega else 1.-exp(-5.*dt))
 b+=eje.x*h*_hombro*(der if _hombro>0. else izq)
 var libre=d*despejado(b,b+eje.z*d)
 _tope=libre if libre<_tope else lerpf(_tope,libre,1.-exp(-5.*dt))
 d=maxf(.05,minf(d,_tope))
 # Desde arriba.
 var cabe=encuadre()
 var suave=1. if modo<=0. else 1.-exp(-3.*dt)
 _vista=lerpf(_vista,cabe[0],suave)
 _medio=_medio.lerp(cabe[1],suave)
 var vista=lerpf(_vista/aumento,minf(zoom,5.8),junto)
 _lado=lerpf(_lado,vista*.86*panel,1.-exp(-10.*dt))
 var c=_pie+Vector3(corrimiento.x+visita.x*asomo*.78+charla.x*.5*junto,.54,corrimiento.y+visita.y*asomo*.78+charla.y*.5*junto)
 # Entre una y otra: los metros que caben a lo alto y el campo de visión cambian a la par.
 var metros=exp(lerpf(log(2.*d*CAMPO),log(vista),m))
 var campo=exp(lerpf(log(CAMPO),log(PLANO),m))
 basis=Basis.from_euler(Vector3(lerpf(a,PICADO,m),lerp_angle(g,_diag,m),0))
 var atras=metros/(2.*campo)
 if modo>=1.:
  projection=PROJECTION_ORTHOGONAL
  size=vista
  atras=26.
  near=.1
  far=70.
 else:
  projection=PROJECTION_PERSPECTIVE
  fov=rad_to_deg(2.*atan(campo))
  near=maxf(.05,atras-16.)
  far=atras+60.
 position=b.lerp(c,m)+basis.z*atras+basis.x*((_lado+_medio.x)*m+temblor.x*lerpf(.004,.01,m))+basis.y*(_medio.y*m-temblor.y*lerpf(.004,.01,m))
 # Cuanto más cerrado el campo de visión, menos hay que girar para correrse lo mismo.
 basis=Basis(Vector3.UP,-_pan*(1.-m)*campo/CAMPO)*basis
 crece=Vector3.UP.lerp(basis.y,m).normalized()
