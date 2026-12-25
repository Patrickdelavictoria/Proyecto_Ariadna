extends RefCounted
# Quien llega de visita con un acontecimiento (efecto «visita» de src/mundo/efectos.js): entra andando, hace su gesto a la vista,
# la cámara lo acompaña mientras tanto y, al terminar, se va andando.
# El servidor solo dice en qué casilla está. Esto es adorno: no cambia dónde se le habla ni por dónde se pasa.
const PASO=84.          # píxeles por segundo al entrar y al irse
const RECIENTE=15000.   # quien llega tarde al acontecimiento ya no lo ve entrar
const LADOS=[Vector2i(1,0),Vector2i(-1,0),Vector2i(0,1),Vector2i(0,-1),Vector2i(1,1),Vector2i(-1,-1),Vector2i(1,-1),Vector2i(-1,1)]
var j
var vistos={}      # ficha: su actor, su acontecimiento y si está a la vista
var pendientes={}  # ficha: el gesto que hará al llegar a su casilla
var salen={}       # ficha: el actor que se aleja
var mira={}        # a quién acompaña la cámara
var asomo:=0.0     # 0 con el jugador, 1 con quien llega
var cerca:=1.0     # cuánto se acerca la cámara
var brillo:=0.0    # su propia luz (Luz.gdshader), encendida mientras está

func _init(juego):
 j=juego

# Con cada estado nuevo. Añade a v.actores a quien se está yendo.
func recibir(v):
 var m=v.get("mundo",{})
 var vienen={}
 for e in m.get("eventos",[]):
  for fx in e.efectos:
   if fx.tipo=="visita":vienen[fx.ficha]=e
 for id in vistos:vistos[id].aqui=false
 for t in v.actores:
  if not vienen.has(t.id):continue
  if not vistos.has(t.id):llegar(v,t,m.ahora-vienen[t.id].empezo<RECIENTE)
  vistos[t.id]={"actor":t,"suceso":vienen[t.id].id,"aqui":true}
  salen.erase(t.id)
 for f in m.get("terminados",[]):
  for id in vistos.keys():
   if vistos[id].suceso==f.id:despedir(v,id,f.get("texto"))
 for id in salen:v.actores.append(salen[id])

func llegar(v,t,entra):
 if v.get("pelea"):return
 if t.get("gesto"):pendientes[t.id]=t.gesto
 mira={"id":t.id,"hasta":j.reloj+16.,"lugar":j.lugar,"desde":-9.}
 if entra and not j.cine.reducir:j.posiciones[t.id]=Vector2(casilla(t)+camino(v,casilla(t),4))*j.T

func despedir(v,id,texto):
 var t=vistos[id].actor
 vistos.erase(id)
 pendientes.erase(id)
 if texto:
  j.noticia=texto
  j.hasta=j.reloj+6
  if t.get("gesto"):despues(2.6,j.gente.SUENA.get(t.gesto),-17.)
 var va=casilla(t)+camino(v,casilla(t),7)
 if va==casilla(t) or v.get("pelea") or j.cine.reducir or not j.posiciones.has(id):return
 var a=t.duplicate()
 a.merge({"x":va.x,"y":va.y,"sale":true},true)
 salen[id]=a

func despues(segundos,suena,db):
 if suena!=null:j.get_tree().create_timer(segundos).timeout.connect(func():j.audio.sonar(suena[1],db))

# En cada cuadro, cuando ya se sabe dónde está cada quien.
func avanzar():
 for id in salen.keys():
  if j.pasos.has(id) and not j.en_camino(id):
   j.estado.actores.erase(salen[id])
   salen.erase(id)
 for id in pendientes.keys():
  if not j.pasos.has(id) or j.en_camino(id) or j.estado.get("pelea"):continue
  var n=j.gente.cuerpo(id)
  if n==null and j.gente.tiene(j.gente.Mesa.apodo(vistos[id].actor.tipo)):continue      # su cuerpo se abre en el cuadro siguiente
  var gesto=pendientes[id]
  pendientes.erase(id)
  if j.habla_con(id):continue
  # En 2D o con el movimiento reducido queda el sonido.
  if n==null or j.cine.reducir:despues(1.4,j.gente.SUENA.get(gesto),-7.)
  else:
   n.meta=j.gente.FRENTE      # de cara a la cámara, venga de donde venga
   n.hacer(gesto,1.,.35)
   n.ocio=randf_range(18.,30.)

# Cuánto se corre la cámara hacia quien llega, en casillas. Andar, abrir un panel o pelear la devuelve con el jugador.
func mirar(dt):
 var esta=j.pasos.has(mira.get("id"))
 if esta:mira.donde=j.posiciones.get(mira.id,mira.get("donde",j.cam))
 brillo=move_toward(brillo,1. if esta and not j.estado.get("pelea") else 0.,dt)
 var sigue=acompana()
 asomo=move_toward(asomo,1. if sigue else 0.,dt/(1.2 if sigue else .6))
 var u=smoothstep(0.,1.,asomo)
 cerca=1.+.35*u
 if asomo<=0.:return Vector2.ZERO
 # Un poco por detrás de sus pies: así queda en el centro ella y no el suelo que pisa.
 var fondo=j.escenario.lente.basis.z
 return ((mira.donde-j.cam)/j.T*.78-Vector2(fondo.x,fondo.z).normalized()*.7)*u

func foco():
 return (mira.get("donde",j.confirmado)-j.confirmado)/j.T

func acompana():
 if mira.is_empty() or j.reloj>mira.hasta or not j.pasos.has(mira.id):return false
 if j.lugar!=mira.lugar:
  mira.lugar=j.lugar
  mira.desde=j.reloj
 if j.reloj-mira.desde<.9 or j.cine.reducir or j.cine.ocupado or j.panel.visible or j.estado.get("pelea"):return false
 var n=j.gente.cuerpo(mira.id)
 return pendientes.has(mira.id) or not salen.has(mira.id) and j.en_camino(mira.id) or n!=null and n.en_lo_suyo()

func casilla(t):
 return Vector2i(int(t.x),int(t.y))

# El tramo recto y despejado que más aleja del jugador, de hasta n casillas. Cero si no hay ni dos.
func camino(v,c,n):
 var yo=Vector2i(int(v.x),int(v.y))
 var mejor=Vector2i.ZERO
 var nota=0.
 for d in LADOS:
  var k=0
  while k<n and despejada(v,c+d*(k+1)) and despejada(v,c+d*k+Vector2i(d.x,0)) and despejada(v,c+d*k+Vector2i(0,d.y)):k+=1
  var lejos=Vector2(c+d*k-yo).length()
  if k>1 and lejos>nota:
   nota=lejos
   mejor=d*k
 return mejor

# Suelo a la vista y sin nada encima.
func despejada(v,c):
 var x=c.x-int(v.x)+20
 var y=c.y-int(v.y)+14
 if x<0 or y<0 or x>=j.ANCHO or y>=29:return false
 var z=v.zona[y*j.ANCHO+x]
 return z[0]!=" " and z[1]=="." and not (z[0] in j.opacas.suelos)
