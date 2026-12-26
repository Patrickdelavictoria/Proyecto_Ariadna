extends PanelContainer
# Bandeja de dados en 3D. El servidor ya decidió el resultado: aquí solo ruedan hasta quedar con esa cara arriba.
# Con F9 aparecen quietos. Una tirada que ya se vio no vuelve a rodar aunque se repinte la ventana.
signal caen
const Tema=preload("res://Tema.gd")
const VIOLETA=Color("6b4bb0")
const VINO=Color("a5325a")
const CANTO=Color("f0c869")
const ANCHO=2.45               # sitio de cada dado, en radios
static var solidos={}
static var vistas={}

var vista=SubViewport.new()
var camara=Camera3D.new()
var lamina=TextureRect.new()
var piezas=[]
var rodando=false
var reloj=0.
var tirada={}

# ---------- los sólidos ----------
static func puntos(n):
 var p=[]
 var f=(1.+sqrt(5.))/2.
 match n:
  4:p=[Vector3(1,1,1),Vector3(1,-1,-1),Vector3(-1,1,-1),Vector3(-1,-1,1)]
  8:p=[Vector3.RIGHT,Vector3.LEFT,Vector3.UP,Vector3.DOWN,Vector3.FORWARD,Vector3.BACK]
  10:
   # Diez cometas: un zigzag en el ecuador y dos puntas. Con esta altura cada cara queda plana.
   for k in 10:p.append(Vector3(cos(k*PI/5),.1056 if k%2 else -.1056,sin(k*PI/5)))
   p.append_array([Vector3.UP,Vector3.DOWN])
  12,20:
   for a in [-1.,1.]:
    for b in [-1.,1.]:
     if n==20:p.append_array([Vector3(0,a,b*f),Vector3(a,b*f,0),Vector3(b*f,0,a)])
     else:
      p.append_array([Vector3(0,a/f,b*f),Vector3(a/f,b*f,0),Vector3(b*f,0,a/f)])
      for c in [-1.,1.]:p.append(Vector3(a,b,c))
  _:
   for a in [-1.,1.]:
    for b in [-1.,1.]:
     for c in [-1.,1.]:p.append(Vector3(a,b,c))
 var lejos=0.
 for q in p:lejos=maxf(lejos,q.length())
 return p.map(func(q):return q/lejos*(1.12 if n in [4,6] else 1.))

# Las caras salen solas: son los planos que dejan todos los vértices a un lado.
static func caras(p):
 var r=[]
 for i in p.size():
  for j in range(i+1,p.size()):
   for k in range(j+1,p.size()):
    var n=(p[j]-p[i]).cross(p[k]-p[i])
    if n.length()<.0001:continue
    n=n.normalized()
    if n.dot(p[i])<0:n=-n
    var d=n.dot(p[i])
    if d<.001 or r.any(func(c):return c.n.dot(n)>.9999):continue
    var borde=[]
    var fuera=false
    for q in p:
     var s=n.dot(q)-d
     if s>.001:
      fuera=true
      break
     if s>-.001:borde.append(q)
    if not fuera:r.append(cara(n,borde))
 return r

static func cara(n,borde):
 var c=Vector3.ZERO
 for q in borde:c+=q
 c/=borde.size()
 var u=(borde[0]-c).normalized()
 var v=n.cross(u)
 borde.sort_custom(func(a,b):return atan2(v.dot(a-c),u.dot(a-c))<atan2(v.dot(b-c),u.dot(b-c)))
 # Hacia dónde queda lo alto del número: una punta, o un lado si la cara es cuadrada.
 var alto=borde[0]
 for q in borde:
  if borde.size()==4 and absf(q.y)>absf(alto.y):alto=q
 if borde.size()==4 and absf((borde[0]-c).length()-(borde[1]-c).length())<.001:alto=(borde[0]+borde[1])/2
 var dentro=INF
 for i in borde.size():
  var a=borde[i]
  var b=borde[(i+1)%borde.size()]
  dentro=minf(dentro,((a+b)/2-c).length())
 return {"n":n,"c":c,"borde":borde,"u":(alto-c-n*n.dot(alto-c)).normalized(),"dentro":dentro}

# Una moneda para lo que se tira con dos caras.
static func moneda():
 var r=[]
 var aro=[[],[]]
 for k in 28:
  for s in 2:aro[s].append(Vector3(cos(k*TAU/28),.13 if s else -.13,sin(k*TAU/28)))
 for s in [1,0]:
  var c=cara(Vector3.UP if s else Vector3.DOWN,aro[s].duplicate())
  c.dentro=.8
  r.append(c)
 for k in 28:
  var j=(k+1)%28
  var n=(aro[0][k]+aro[0][j]+aro[1][k]+aro[1][j]).normalized()
  r.append(cara(n,[aro[0][k],aro[0][j],aro[1][j],aro[1][k]]))
 return r

# Malla y numeración de un dado. Como en uno de verdad, lo que suman dos caras opuestas es siempre lo mismo.
static func solido(n):
 if solidos.has(n):return solidos[n]
 var lista=moneda() if n==2 else caras(puntos(n))
 var numeradas=lista.slice(0,n)
 if n>4:
  var azar=RandomNumberGenerator.new()
  azar.seed=77+n
  for i in range(numeradas.size()-1,0,-1):
   var j=azar.randi_range(0,i)
   var t=numeradas[i]
   numeradas[i]=numeradas[j]
   numeradas[j]=t
 var puestos={}
 var va=1
 for i in numeradas.size():
  if puestos.has(i):continue
  puestos[i]=va
  if n>4:
   for j in numeradas.size():
    if numeradas[j].n.dot(numeradas[i].n)<-.999:puestos[j]=n+1-va
  va+=1
 var por_numero={}
 for i in puestos:por_numero[puestos[i]]=numeradas[i]
 solidos[n]={"malla":malla(lista,n),"caras":por_numero}
 return solidos[n]

static func malla(lista,n):
 var st=SurfaceTool.new()
 st.begin(Mesh.PRIMITIVE_TRIANGLES)
 var filo=.9 if n!=2 else .93
 for c in lista:
  var m=c.borde.size()
  var plana=n==2 and m==4
  for i in m:
   var a=c.borde[i]
   var b=c.borde[(i+1)%m]
   var a2=c.c+(a-c.c)*filo
   var b2=c.c+(b-c.c)*filo
   if plana:
    a2=a
    b2=b
   # El canto dorado. Sus normales miran hacia fuera para que la luz lo redondee.
   else:
    for v in [[a,a.normalized()],[b2,c.n],[b,b.normalized()],[a,a.normalized()],[a2,c.n],[b2,c.n]]:
     st.set_color(Color(1,1,1,0))
     st.set_normal((v[1]+c.n*.6).normalized())
     st.add_vertex(v[0])
   # Godot pinta los triángulos que se ven girar como el reloj.
   for v in [c.c,b2,a2]:
    st.set_color(Color(1,1,1,0 if plana else 1))
    st.set_normal(c.n)
    st.add_vertex(v)
 return st.commit()

# ---------- la bandeja ----------
const PINTURA="shader_type spatial;
uniform vec3 cuerpo : source_color;
uniform vec3 canto : source_color;
uniform float brillo=0.;
varying float dentro;
void vertex(){dentro=COLOR.a;}
void fragment(){
 float d=step(.5,dentro);
 ALBEDO=mix(canto,cuerpo,d);
 METALLIC=0.;
 ROUGHNESS=mix(.3,.38,d);
 SPECULAR=.65;
 EMISSION=mix(canto*.3,vec3(0.),d)+canto*brillo*mix(1.,.22,d);
}"
static var tinta=null

func _init():
 custom_minimum_size=Vector2(0,188)
 add_theme_stylebox_override("panel",Tema.caja(Color("1c1428"),Color(Tema.BORDE,.55),12,2,0))
 lamina.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
 lamina.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_COVERED
 lamina.mouse_filter=Control.MOUSE_FILTER_IGNORE
 add_child(lamina)
 vista.size=Vector2i(1040,376)
 vista.transparent_bg=true
 vista.own_world_3d=true
 vista.msaa_3d=Viewport.MSAA_4X
 vista.render_target_update_mode=SubViewport.UPDATE_ONCE
 add_child(vista)
 lamina.texture=vista.get_texture()
 var luz=DirectionalLight3D.new()
 luz.basis=Basis.looking_at(Vector3(.5,-1.,-.55))
 luz.light_energy=1.05
 luz.light_color=Color("fff0d6")
 vista.add_child(luz)
 var otra=DirectionalLight3D.new()
 otra.basis=Basis.looking_at(Vector3(-.8,-.35,-.6))
 otra.light_energy=.3
 otra.light_color=Color("b9a4ff")
 vista.add_child(otra)
 var clima=WorldEnvironment.new()
 clima.environment=Environment.new()
 clima.environment.background_mode=Environment.BG_COLOR
 clima.environment.background_color=Color(0,0,0,0)
 clima.environment.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
 clima.environment.ambient_light_color=Color("8f7bb8")
 clima.environment.ambient_light_energy=.4
 vista.add_child(clima)
 vista.add_child(camara)
 set_process(false)

# Un 1d100 son dos dados de diez: decenas y unidades. «00» y «0» juntos son 100.
# Las gachas pueden pedir cualquier número de caras: con las que no existen se usa el de veinte y se rotula la que sale.
static func partes(lados,valor):
 if lados not in [2,4,6,8,10,12,20,100]:return [[20,20,"%d"%valor,VIOLETA]]
 if lados!=100:return [[lados,valor,"",VIOLETA]]
 if valor==null:return [[10,10,"decenas",VINO],[10,10,"unidades",VIOLETA]]
 var d=int(valor/10)%10
 var u=int(valor)%10
 return [[10,d if d else 10,"decenas",VINO],[10,u if u else 10,"unidades",VIOLETA]]

static func rotulo(k,tipo,lados):
 if tipo=="decenas":return "%02d"%(k%10*10)
 if tipo=="unidades":return str(k%10)
 if tipo!="":return tipo if k==20 else ""
 return str(k)+("." if lados>8 and k in [6,9] else "")

# t: {id, lados, valores}. Sin valores se enseñan quietos, a la espera de que se tiren.
# caja: lo que mide la bandeja, si no es la de siempre. llena: los dados se reparten a todo lo ancho, para que cada columna quede sobre lo suyo.
func poner(t,calma=false):
 tirada=t
 var mide=t.get("caja",Vector2(520,188))
 custom_minimum_size=Vector2(0,mide.y)
 vista.size=Vector2i(mide*2.)
 for p in piezas:p.nodo.queue_free()
 piezas=[]
 var lista=[]
 var valores=t.get("valores",[])
 for v in valores:lista.append_array(partes(int(t.lados),int(v)))
 if valores.is_empty():
  for i in mini(int(t.get("cantidad",1)),24):lista.append_array(partes(int(t.lados),null if int(t.lados)==100 else int(t.lados)))
 var n=lista.size()
 var filas=1 if n<=7 else 2 if n<=16 else 3 if n<=27 else 4
 var columnas=ceili(n/float(filas))
 var sitio=maxf(ANCHO,((filas*2.35+.75)*mide.x/mide.y-.4)/columnas) if t.get("llena") else ANCHO
 for i in n:
  var fila=int(i/float(columnas))
  var en_fila=columnas if fila<filas-1 else n-columnas*(filas-1)
  var x=(i%columnas-(en_fila-1)/2.)*sitio
  # Las dos mitades de un d100 van más juntas entre sí que con las de al lado.
  if int(t.lados)==100:x+=.12 if i%2==0 else -.12
  piezas.append(pieza(lista[i],Vector3(x,0,(fila-(filas-1)/2.)*2.35),n>6))
 var alto=maxf(filas*2.35+.75,(columnas*sitio+.4)*mide.y/mide.x)
 # Cuanto más ancha la bandeja, de más lejos se mira: así los dados de los lados no salen estirados.
 var abre=minf(tan(deg_to_rad(12.)),(.34 if t.get("llena") else .59)*mide.y/mide.x)
 camara.fov=rad_to_deg(2.*atan(abre))
 var lejos=alto/2./abre
 var hacia=Vector3(0,sin(deg_to_rad(56)),cos(deg_to_rad(56)))
 camara.position=Vector3(0,.5,0)+hacia*lejos
 camara.basis=Basis.looking_at(-hacia)
 var nueva=not valores.is_empty() and t.get("nueva",true) and not vistas.has(t.get("id"))
 if t.has("id"):vistas[t.id]=true
 rodando=nueva and not calma
 reloj=0.
 set_process(rodando)
 vista.render_target_update_mode=SubViewport.UPDATE_ALWAYS if rodando else SubViewport.UPDATE_ONCE
 acomodar()
 if not rodando:brillar()

func pieza(p,sitio,pocos):
 var s=solido(p[0])
 var nodo=Node3D.new()
 vista.add_child(nodo)
 var cuerpo=MeshInstance3D.new()
 cuerpo.mesh=s.malla
 if tinta==null:
  tinta=Shader.new()
  tinta.code=PINTURA
 var m=ShaderMaterial.new()
 m.shader=tinta
 m.set_shader_parameter("cuerpo",p[3])
 m.set_shader_parameter("canto",CANTO)
 cuerpo.material_override=m
 var cae=s.caras[p[1]]
 # El de cuatro se apoya en una cara y enseña la de delante. Los demás enseñan la de arriba.
 var y=cae.n
 var z=-cae.u
 if p[0]==4:
  # Descansa en la cara opuesta a la punta hacia la que se lee el número.
  var base=cae
  for c in s.caras.values():
   if c.n.dot(cae.u)<base.n.dot(cae.u):base=c
  y=-base.n
  z=(cae.n-y*y.dot(cae.n)).normalized()
 var final=Basis(y.cross(z),y,z).transposed()
 final=Basis(Vector3.UP,randf_range(-.16,.16))*final
 for k in s.caras:
  var c=s.caras[k]
  if pocos and (final*c.n).y<.1 and p[0]!=4:continue
  if rotulo(k,p[2],p[0])=="":continue
  var l=Label3D.new()
  l.set_meta("cara",k)
  l.text=rotulo(k,p[2],p[0])
  l.font=Tema.titulo()
  l.font_size=96
  l.outline_size=0
  l.modulate=Color("fff4d8")
  l.pixel_size=c.dentro*(1.5 if l.text.length()<2 else 1.12 if l.text.trim_suffix(".").length()<2 else 1.18 if l.text.length()<3 else 2.7/l.text.length())/96.
  l.double_sided=false
  l.alpha_cut=Label3D.ALPHA_CUT_OPAQUE_PREPASS
  l.basis=Basis(c.u.cross(c.n),c.u,c.n)
  l.position=c.c+c.n*.012
  cuerpo.add_child(l)
 nodo.add_child(cuerpo)
 var sombra=MeshInstance3D.new()
 sombra.mesh=PlaneMesh.new()
 sombra.mesh.size=Vector2(3.1,3.1)
 sombra.material_override=mancha()
 nodo.add_child(sombra)
 var suelo=INF
 for q in s.malla.get_faces():suelo=minf(suelo,(final*q).y)
 var viene=Vector3(randf_range(.75,1.),0,randf_range(-.5,.5)).normalized()
 return {"nodo":nodo,"cuerpo":cuerpo,"sombra":sombra,"material":m,"sitio":sitio,"final":final,"suelo":-suelo,"viene":viene,"sale":p[1],"tono":p[3],
  "eje":(viene.cross(Vector3.UP)+Vector3(randf_range(-.4,.4),randf_range(-.4,.4),randf_range(-.4,.4))).normalized(),
  "vueltas":randf_range(9.,13.),"tarde":piezas.size()*.055,"dura":randf_range(1.15,1.4)}

static var sombras=null
static func mancha():
 if sombras==null:
  var t=GradientTexture2D.new()
  t.fill=GradientTexture2D.FILL_RADIAL
  t.fill_from=Vector2(.5,.5)
  t.fill_to=Vector2(1,.5)
  t.gradient=Gradient.new()
  t.gradient.colors=PackedColorArray([Color(0,0,0,.72),Color(0,0,0,.5),Color(0,0,0,0)])
  t.gradient.offsets=PackedFloat32Array([0,.45,1])
  sombras=t
 var m=StandardMaterial3D.new()
 m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
 m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
 m.albedo_texture=sombras
 return m

func acomodar():
 for p in piezas:
  var u=clampf((reloj-p.tarde)/p.dura,0.,1.) if rodando else 1.
  var falta=pow(1.-u,2.4)
  var salto=absf(cos(u*PI*2.5))*pow(1.-u,1.3)*2.6 if u<1. else 0.
  p.nodo.position=p.sitio+p.viene*falta*13.
  p.cuerpo.position.y=p.suelo+salto
  p.cuerpo.basis=Basis(p.eje,p.vueltas*falta)*p.final
  p.sombra.position.y=.01
  p.sombra.scale=Vector3.ONE*(1.+salto*.25)
  p.sombra.material_override.albedo_color.a=1./(1.+salto*1.1)
  if rodando and u>=1. and not p.get("quieto"):
   p.quieto=true
   if get_parent():cae_uno()

func cae_uno():
 if piezas.all(func(p):return p.get("quieto")):
  rodando=false
  brillar()
  set_process(false)
  # Un cuadro más, ya quietos y con su brillo.
  vista.render_target_update_mode=SubViewport.UPDATE_ONCE
  caen.emit()

# Al quedar quietos, la cara que salió se distingue de las de al lado: en un dado de muchas caras la que mira
# hacia quien juega se lee casi mejor que la de arriba. Un 20 o un 1 naturales se notan además en el dado, solo si lo que se tiró fue 1d20.
func brillar():
 var v=tirada.get("valores",[])
 if v.is_empty():return
 for p in piezas:
  for l in p.cuerpo.get_children():
   if l is Label3D and l.get_meta("cara")!=p.sale:l.modulate=Color("fff4d8").lerp(p.tono,.62)
 if int(tirada.get("lados",0))!=20 or v.size()!=1 or tirada.get("llano"):return
 if int(v[0])==20:piezas[0].material.set_shader_parameter("brillo",.6)
 if int(v[0])==1:
  piezas[0].material.set_shader_parameter("cuerpo",Color("8c1c30"))
  piezas[0].material.set_shader_parameter("canto",Color("c4574b"))

func _process(dt):
 reloj+=minf(dt,.05)
 acomodar()
