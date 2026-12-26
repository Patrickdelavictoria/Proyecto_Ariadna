extends Node3D
# La pelea en el escenario: golpes, habilidades, daño y caídas a partir de los efectos que ya manda Node
# (fx y fxSeq de cada pelea; los mismos que anima public/battle.js). Solo dibuja: el resultado lo decidió el servidor.
var j
var ultimo:={}
var cola:=[]
var actual=null
var flotantes:=[]
var estados:={}
var luchadores:={}
var pelea=null
var rev:=0
var suelo:={}      # a quién se ve ya caído
var seat:=0
var proyectil:MeshInstance3D
var objetivo_token:=""
var apunta_token:=""      # a quien se tiene bajo el puntero
var estrena=null          # la pelea que empezó estando ya en el nivel: se ve desde su primer golpe
var vistas:={}            # la vida que se ve de cada quien: baja cuando le llega el golpe, no cuando lo dice Node
var vidas:={}             # la misma, acercándose poco a poco para las barras

# Duración de cada efecto en segundos, como TIME en public/battle.js. Con muchos en espera van más deprisa: una bandada
# entera da veinte golpes en un turno.
const DURACION={"passive":.21,"attack":.375,"guard":.375,"hit":.38,"dodge":.42,"miss":.3,"heal":.52,"fall":.42,"cast":.42,"summon":.42,"flee":.35,"rescue":.5}
const SONIDO={"hit":"golpe","miss":"falla","dodge":"esquiva","heal":"cura","cast":"magia","summon":"invoca","fall":"cae","flee":"huye","rescue":"rescate"}
# Color de cada familia de habilidades (estilo en src/visual.js).
const COLORES={"portal":"b07cff","vida":"7dffa8","guarda":"7fc8ff","sangre":"e0304a","hielo":"aee9ff","fuego":"ff8a3d","rayo":"ffe45e","agua":"4fb2ff",
 "toxina":"9be35a","flora":"6fd36a","luz":"fff3b0","sombra":"8a5cc7","onda":"d8f0ff","roca":"c9a27a","corte":"f2f2f2","pasiva":"ffd27a","magia":"c58fff","aura":"ffd25e","impacto":"ffb36b"}

func _ready():
 proyectil=MeshInstance3D.new()
 var bola=SphereMesh.new()
 bola.radius=.13
 bola.height=.26
 bola.radial_segments=10
 bola.rings=5
 proyectil.mesh=bola
 var m=StandardMaterial3D.new()
 m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
 m.albedo_color=Color.WHITE
 proyectil.material_override=m
 proyectil.hide()
 add_child(proyectil)

func color_de(e):
 if e.type=="heal":return Color("7dffa8")
 return Color(COLORES.get(str(e.get("estilo","impacto")),"ffb36b"))

# Una pelea nueva no repite lo que ya pasó: solo se anima lo que llega después.
func recibir(f):
 if not f is Dictionary or not f.has("fighters") or not f.has("id"):return
 if f.get("seat")!=null:seat=int(f.seat)
 if str(f.id)!=str(pelea):
  luchadores.clear()
  vistas.clear()
  vidas.clear()
 pelea=f.id
 rev=int(f.get("rev",0))
 for x in f.fighters:luchadores[x.fid]=x
 var id=str(f.id)
 var seq=int(f.get("fxSeq",0))
 if not ultimo.has(id):
  ultimo[id]=0 if id==str(estrena) else seq
 for e in f.get("fx",[]):
  if int(e.k)>ultimo[id]:cola.append(e)
 cola=intercalar(cola)
 # Quien vuelve tras un corte no se queda mirando una pelea atrasada: ve el arranque y el final.
 if cola.size()>70:cola=cola.slice(0,2)+cola.slice(-40)
 ultimo[id]=maxi(ultimo[id],seq)

# De varios golpes de una misma mano llegan primero todos los ataques y luego todos los resultados. Se cuentan de uno en uno.
func intercalar(l):
 var r=[]
 var i=0
 while i<l.size():
  var n=1
  var igual=func(e):return e.type=="attack" and e.get("from")==l[i].get("from") and e.get("to")==l[i].get("to")
  while igual.call(l[i]) and i+n<l.size() and igual.call(l[i+n]):n+=1
  var j=i+n
  for k in n:
   r.append(l[i+k])
   while n>1 and j<l.size() and l[j].type in ["guard","hit","miss","dodge"] and l[j].get("to")==l[i].get("to"):
    r.append(l[j])
    j+=1
    if r[-1].type!="guard":break
  i=j
 return r

# Ya se vio todo lo que pasó.
func quietos():return actual==null and cola.is_empty()

const EFECTO={"hit":-1.,"heal":1.}
# Con cuánto empezó alguien de quien aún no se ha visto ningún golpe.
func de_antes(x):
 var n=float(x.pv)
 for e in cola:
  if e.get("to")==x.fid and e.get("amount"):n-=float(e.amount)*EFECTO.get(e.type,0.)
 return clampf(n,0.,x.maxPv)

func vida(x):return vistas.get(x.fid,float(x.pv))
func parte(x):return clampf(vidas.get(x.fid,vida(x))/maxf(1.,x.maxPv),0.,1.)

func token_de(fid):
 var x=luchadores.get(fid)
 if x==null:return ""
 if x.get("seat")!=null and int(x.seat)==seat and seat>0:return "yo"
 return str(x.get("token",""))

# Lo que se sabe de alguien en la pelea en curso, o null si no está en ella.
func luchador(token):
 if j.estado.get("pelea")==null or str(j.estado.pelea)!=str(pelea):return null
 for fid in luchadores:
  if token_de(fid)==token:return luchadores[fid]
 return null

func vencido(token):
 var x=luchador(token)
 return x!=null and x.get("dead",false)

# Node avisa de la caída antes de que se vea el golpe: hasta que le toca en pantalla, sigue de pie.
func en_suelo(token,caido):
 if caido and not suelo.get(token,false):
  var falta=j.estado.get("peleaRev")
  if falta!=null and rev<int(falta) or cola.any(func(e):return e.type=="fall" and token_de(e.get("to"))==token):return false
 suelo[token]=caido
 return caido

func lugar(token):
 if token=="yo":return j.visual
 if j.posiciones.has(token):return j.posiciones[token]
 for t in j.estado.get("actores",[]):
  if t.id==token:return Vector2(t.x,t.y)*j.T
 return null

func estado_de(token):
 if not estados.has(token):estados[token]={"destello":0.0,"empuje":Vector2.ZERO,"salto":0.0}
 return estados[token]

# Lo que Lobby.gd suma al dibujar una figura.
func ajuste(token):
 var e=estados.get(token)
 var r={"empuje":Vector2.ZERO,"destello":0.0,"contorno":0.0,"salto":0.0}
 if e:
  r.empuje=e.empuje
  r.salto=e.salto
  r.destello=e.destello
 if token!="" and token in [objetivo_token,apunta_token]:r.contorno=1.0
 return r

func _process(dt):
 for fid in luchadores:
  var x=luchadores[fid]
  if quietos():vistas[fid]=float(x.pv)
  elif not vistas.has(fid):vistas[fid]=de_antes(x)
  vidas[fid]=vistas[fid] if not vidas.has(fid) or j.cine.reducir else lerpf(vidas[fid],vistas[fid],1.-exp(-9.*dt))
 for k in estados:
  var e=estados[k]
  e.destello=move_toward(e.destello,0,dt*3.2)
  e.empuje=e.empuje.move_toward(Vector2.ZERO,dt*140)
  e.salto=move_toward(e.salto,0,dt*70)
 for f in flotantes:f.t+=dt
 flotantes=flotantes.filter(func(f):return f.t<1.1)
 if actual:
  actual.t+=dt
  var k=clampf(actual.t/actual.dur,0,1)
  avanzar(actual,k)
  if actual.t>=actual.dur:
   proyectil.hide()
   actual=null
 # Primero termina de llegar quien va caminando, como en la web.
 if actual==null and cola.size() and not j.cine.ocupado and not j.en_camino(token_de(cola[0].get("from"))) and not j.en_camino(token_de(cola[0].get("to"))):
  empezar(cola.pop_front())

# Los que se ven en 3D se encaran y dan el golpe con el cuerpo.
func encarar(de,a):
 var desde=lugar(de) if de else null
 var hacia=lugar(a) if a else null
 if desde==null or hacia==null or desde==hacia:return
 j.gente.mirar(de,hacia-desde)
 j.gente.mirar(a,desde-hacia)

var vistos:=0
func empezar(e):
 vistos+=1
 if EFECTO.has(e.type) and e.get("amount") and luchadores.has(e.get("to")):
  var x=luchadores[e.to]
  vistas[e.to]=clampf(vida(x)+float(e.amount)*EFECTO[e.type],0.,x.maxPv)
 var dur=DURACION.get(e.type,.3)*(1.35 if e.get("fuerte") else 1.0)/clampf(cola.size()/8.,1.,3.)
 var de=token_de(e.get("from"))
 var a=token_de(e.get("to"))
 actual={"e":e,"t":0.0,"dur":dur,"de":de,"a":a,"lejos":e.get("magic") or e.get("distancia") or e.get("estilo","impacto") not in ["impacto","corte","sangre"]}
 var s=SONIDO.get(e.type)
 if e.type=="hit" and e.get("crit"):s="golpeCritico"
 if e.type=="attack" and actual.lejos:s="magia"
 if s:j.audio.sonar(s)
 if e.type=="attack":
  encarar(de,a)
  j.gente.gesto(de,"golpe")
 alguien=a if a else de
 var p=lugar(a) if a else null
 var color=color_de(e)
 match e.type:
  "hit":
   if p!=null:
    var g=estado_de(a)
    g.destello=1.0
    var desde=lugar(de) if de else null
    if desde!=null and desde!=p:g.empuje=(p-desde).normalized()*(12 if e.get("crit") else 7)
    flotar(p,("¡−%d!" if e.get("crit") else "−%d")%int(e.get("amount",0)),Color("ffd25e") if e.get("crit") else Color("ff8a80"),26 if e.get("crit") else 21)
    chispas(p,Color("fff1c2") if e.get("crit") else Color("ffb36b"),18 if e.get("crit") else 10,.55)
    j.escenario.lente.sacudir(.34 if e.get("crit") else .16,9.0 if e.get("crit") else 4.0)
  "miss":if p!=null:flotar(p,"Falla",Color("d9d4c8"),17)
  "dodge":
   if p!=null:
    flotar(p,"¡Esquiva!",Color("7fe0ff"),18)
    estado_de(a).salto=10
  "heal":
   if p!=null and e.get("amount"):
    flotar(p,"+%d"%int(e.amount),Color("7dffa8"),21)
    chispas(p,color,16,.9,true)
  "guard":
   if p!=null:
    flotar(p,"Bloquea",Color("7fc8ff"),16)
    anillo(p,Color("7fc8ff"))
  "fall":
   if p!=null:
    flotar(p,"Cae",Color.WHITE,17)
    chispas(p,Color("8a8396"),12,.5)
  "flee":if p!=null:flotar(p,"Huye",Color("d9d4c8"),17)
  "rescue":
   if p!=null:
    flotar(p,"¡Rescate!",Color("ffd25e"),19)
    anillo(p,Color("ffd25e"))
  "cast","summon","passive":
   var q=lugar(de) if de else p
   if q!=null:
    anillo(q,color)
    chispas(q,color,14 if e.type!="passive" else 6,.8,true)
   if e.type=="summon" and p!=null:anillo(p,Color("b07cff"))

func avanzar(x,k):
 var e=x.e
 if e.type!="attack" or not x.de:return
 var desde=lugar(x.de)
 var hacia=lugar(x.a) if x.a else null
 if desde==null or hacia==null or desde==hacia:return
 if x.lejos:
  # Proyectil del color de la habilidad, de quien la lanza a quien la recibe.
  proyectil.show()
  proyectil.material_override.albedo_color=color_de(e)
  var p=desde.lerp(hacia,k)
  proyectil.position=Vector3(p.x/j.T,.55+sin(k*PI)*.45,p.y/j.T)
  if k>=1.0:chispas(hacia,color_de(e),12,.6)
 else:
  # Embestida corta hacia el objetivo y vuelta, como el «bump» de la web.
  estado_de(x.de).empuje=(hacia-desde).normalized()*sin(PI*k)*.45*j.T

var alguien=""
func flotar(p,texto,color,tam):
 # Si ya sube otro aviso sobre la misma figura, este sale un poco más arriba.
 var encima=flotantes.filter(func(f):return f.p.distance_to(p)<24 and f.t<.6).size()
 flotantes.append({"p":p,"quien":alguien,"texto":texto,"color":color,"tam":tam,"t":0.0,"alto":encima%5*22})

func chispas(p,color,cantidad,vida,sube=false):
 var c=CPUParticles3D.new()
 c.one_shot=true
 c.emitting=true
 c.amount=cantidad
 c.lifetime=vida
 c.explosiveness=.9
 c.position=Vector3(p.x/j.T,.6,p.y/j.T)
 c.direction=Vector3.UP
 c.spread=70 if sube else 180
 c.gravity=Vector3(0,1.2 if sube else -6,0)
 c.initial_velocity_min=.8
 c.initial_velocity_max=2.4
 c.scale_amount_min=.6
 c.scale_amount_max=1.2
 var q=QuadMesh.new()
 q.size=Vector2.ONE*.09
 var m=StandardMaterial3D.new()
 m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
 m.billboard_mode=BaseMaterial3D.BILLBOARD_ENABLED
 m.vertex_color_use_as_albedo=true
 m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
 q.material=m
 c.mesh=q
 var rampa=Gradient.new()
 rampa.set_color(0,color)
 rampa.set_color(1,Color(color,0))
 c.color_ramp=rampa
 add_child(c)
 get_tree().create_timer(vida+.3).timeout.connect(c.queue_free)

# Aro que se abre en el suelo: invocar, lanzar, proteger.
func anillo(p,color):
 var aro=MeshInstance3D.new()
 var t=TorusMesh.new()
 t.inner_radius=.38
 t.outer_radius=.46
 t.rings=24
 t.ring_segments=4
 aro.mesh=t
 var m=StandardMaterial3D.new()
 m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
 m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
 m.albedo_color=color
 aro.material_override=m
 aro.position=Vector3(p.x/j.T,.06,p.y/j.T)
 add_child(aro)
 var tw=aro.create_tween().set_parallel()
 tw.tween_property(aro,"scale",Vector3.ONE*1.8,.5).from(Vector3.ONE*.4).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
 tw.tween_property(m,"albedo_color:a",0.0,.5)
 tw.chain().tween_callback(aro.queue_free)

# Números y avisos sobre las figuras, en la capa de la interfaz.
func dibujar(h,fuente):
 for f in flotantes:
  if not j.escenario.a_la_vista(f.p/j.T):continue
  var k=f.t/1.1
  var pos=j.sobre(f.quien,f.p,74)-Vector2(100,4+f.alto+34*ease(k,.4))
  var c=Color(f.color,1.0-smoothstep(.6,1.0,k))
  var tam=int(f.tam*(1.0+.35*(1.0-smoothstep(0.,.18,k))))
  h.draw_string_outline(fuente,pos,f.texto,HORIZONTAL_ALIGNMENT_CENTER,200,tam,6,Color(0.06,0.03,0.09,c.a))
  h.draw_string(fuente,pos,f.texto,HORIZONTAL_ALIGNMENT_CENTER,200,tam,c)
