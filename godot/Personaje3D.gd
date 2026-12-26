extends Node3D
# Un personaje 3D: un .glb de media/3d, hecho en arte3d/. Elige solo entre reposo, caminar y correr según lo rápido que se mueva de verdad.
# El archivo trae el cuerpo, el maniquí que va debajo de la ropa (en trozos) y cada prenda por separado. Aquí se cosen en una sola malla las partes que se ven.
static var escenas={}
static var hechuras={}      # por archivo: sus partes, la ropa que trae de origen y lo que hace falta para coserlas
static var catalogo=null    # de qué modelo es cada prenda y en qué ranura va (lore/ropa.json)
# En estas ranuras cabe más de una cosa: lo que se trae de origen solo se quita cuando ya no queda sitio.
const CUPO={"hombrera":2,"anillo":8,"pulsera":2,"reliquia":5,"talisman":5,"especial":3}
var anim:AnimationPlayer
var modelo:Node3D
var archivo:=""
var figura:MeshInstance3D
var puesto=[]       # las prendas con figura que lleva según su ficha
const Objeto3D=preload("res://Objeto3D.gd")
var manos=Vector2i.ZERO
var soportes=[]
var esqueleto:Skeleton3D
var giro:=0.0
var meta:=0.0
var actual:=""
var calma:="reposo"
var paso={}      # metros por segundo de cada forma de andar
var rapidez:=0.0
var antes=null
var parado:=1.0     # segundos sin moverse
var gestos=[]       # lo suyo, para cuando está tranquilo: tomar café, mirar la hora (los movimientos «gesto_…» de su archivo)
var ocio:=0.0       # segundos que faltan para hacerlo
var ojos:AnimationPlayer      # solo parpadea, encima de los movimientos que no mueven los parpados
var con_ojos={}
var falta:=1.5
var mirada:Mirada
var alza:=12.0      # grados que levanta la cara hacia la cámara cuando está de frente; quien lleva visera trae los suyos en el .glb
var alto:=1.8       # metros hasta lo más alto del modelo, para los rótulos
var tendido:=0.0    # 0 de pie, 1 en el suelo
var fijo:=false     # se queda mirando hacia donde está mientras dura su gesto
var propios=[]      # materiales de este cuerpo solo: se copian la primera vez que recibe un golpe o lo eligen
var marca=Vector3.ZERO

# La cámara del juego mira desde arriba: el cuello y la cabeza se levantan un poco, y el pelo largo sigue colgando.
class Mirada extends SkeletonModifier3D:
 var giro:=0.0
 var cabeza:=-1
 var cuelgan:=[]
 func preparar(s):
  cabeza=s.find_bone("cabeza")
  for h in s.get_bone_children(cabeza) if cabeza>=0 else []:
   var n=s.get_bone_name(h)
   if s.get_bone_children(h).size() or n.begins_with("mechon") or n.begins_with("trencita"):cuelgan.append(h)
 func _process_modification():
  if cabeza<0 or giro<.004:return
  var s=get_skeleton()
  var antes=cuelgan.map(func(h):return s.get_bone_global_pose(h).basis)
  for x in [[s.get_bone_parent(cabeza),.35],[cabeza,.65]]:
   var g=s.get_bone_global_pose(x[0])
   g.basis=Basis(Vector3.RIGHT,-giro*x[1])*g.basis
   s.set_bone_global_pose(x[0],g)
  for i in cuelgan.size():
   var g=s.get_bone_global_pose(cuelgan[i])
   g.basis=antes[i]
   s.set_bone_global_pose(cuelgan[i],g)

static func abrir(ruta):
 if escenas.has(ruta):return escenas[ruta]
 var doc=GLTFDocument.new()
 var est=GLTFState.new()
 if doc.append_from_file(ruta,est)!=OK:
  push_error("No se pudo abrir "+ruta)
  return null
 var n=doc.generate_scene(est)
 var datos={}
 for m in est.json.get("materials",[]):datos[m.get("name","")]=m.get("extras",{})
 var extras=est.json.nodes[0].get("extras",{})
 var h={"partes":{},"pinturas":{},"ropa":extras.get("ropa",{}),"cabeza":extras.get("cabeza"),"cosidas":{},"ajenas":{},"huesos":n.find_children("*","Skeleton3D",true,false)[0]}
 var lienzo:MeshInstance3D
 for malla in n.find_children("*","MeshInstance3D",true,false):
  var tramos=[]
  for i in malla.mesh.get_surface_count():
   var o=malla.mesh.surface_get_material(i)
   if not h.pinturas.has(o.resource_name):h.pinturas[o.resource_name]=pintura(o.albedo_texture,datos.get(o.resource_name,{}))
   tramos.append([h.pinturas[o.resource_name],malla.mesh.surface_get_arrays(i)])
  h.partes[String(malla.name)]=tramos
  if lienzo==null:lienzo=malla
  else:malla.free()
 h.piel=lienzo.skin
 lienzo.name="figura"
 lienzo.mesh=coser(h,a_la_vista(h,h.ropa.keys(),{}))
 hechuras[ruta]=h
 var a=n.find_children("*","AnimationPlayer",true,false)[0]
 for x in est.json.get("animations",[]):
  if a.has_animation(x.name):a.get_animation(x.name).loop_mode=Animation.LOOP_LINEAR if x.get("extras",{}).get("bucle",true) else Animation.LOOP_NONE
 n.set_meta("ojos",completar(a,n.find_children("*","Skeleton3D",true,false)[0]))
 # La altura viene en el archivo: la malla con esqueleto no da su caja hasta que se dibuja.
 n.set_meta("alto",extras.get("alto",est.json.accessors[int(est.json.meshes[0].primitives[0].attributes.POSITION)].max[1]))
 n.set_meta("andar",extras.get("andar",{}))
 n.set_meta("alza",extras.get("alza",12.))
 escenas[ruta]=n
 return n

# Los modelos abiertos se guardan sueltos, fuera de la escena: hay que soltarlos al cerrar.
static func soltar():
 for n in escenas.values():
  if n:n.free()
 escenas.clear()
 hechuras.clear()

# Lo que se ve: el cuerpo, las prendas puestas y los trozos del maniquí que ninguna tapa del todo.
# La piel que su dueño enseña con una prenda (las piernas bajo su falda) va en lugar de esos trozos, salvo que otra cosa ya los tape todos.
# A otro personaje no le pasa: lleva la tela sobre su propio cuerpo base.
static func a_la_vista(h,puestas,tapa):
 for id in puestas:
  for t in h.ropa[id].get("tapa",[]):tapa[t]=true
 var l=["cuerpo"]
 var suya={}
 for id in puestas:
  var propia=h.ropa[id].get("piel",[])
  if propia.any(func(t):return not tapa.has(t)):
   l.append("piel_"+id)
   for t in propia:suya[t]=true
 for k in h.partes:
  if k.begins_with("maniqui_") and not tapa.has(k.substr(8)) and not suya.has(k.substr(8)):l.append(k)
 l.append_array(puestas)
 return l

# Una sola malla con las partes que se ven: así cada personaje es un dibujo y no uno por prenda. mas: tramos sueltos, de prendas de otro modelo.
static func coser(h,nombres,mas=[]):
 var tramos=[]
 for k in nombres:tramos.append_array(h.partes.get(k,[]))
 tramos.append_array(mas)
 var juntos={}
 for t in tramos:
  var a=t[1]
  if not juntos.has(t[0]):
   juntos[t[0]]=a.duplicate(true)
   continue
  var j=juntos[t[0]]
  var base=j[Mesh.ARRAY_VERTEX].size()
  var desde=j[Mesh.ARRAY_INDEX].size()
  for c in [Mesh.ARRAY_VERTEX,Mesh.ARRAY_NORMAL,Mesh.ARRAY_TEX_UV,Mesh.ARRAY_COLOR,Mesh.ARRAY_BONES,Mesh.ARRAY_WEIGHTS,Mesh.ARRAY_INDEX]:j[c].append_array(a[c])
  var ind=j[Mesh.ARRAY_INDEX]
  for i in range(desde,ind.size()):ind[i]+=base
  j[Mesh.ARRAY_INDEX]=ind
 var malla=ArrayMesh.new()
 for p in juntos:
  var a=juntos[p]
  a[Mesh.ARRAY_TANGENT]=null
  malla.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,a)
  malla.surface_set_material(malla.get_surface_count()-1,p)
 return malla

static func prenda(id):
 if catalogo==null:
  catalogo={}
  var f=FileAccess.open(ProjectSettings.globalize_path("res://").path_join("../lore/ropa.json").simplify_path(),FileAccess.READ)
  var j=JSON.parse_string(f.get_as_text()) if f else null
  for de in j.get("personajes",{}) if j is Dictionary else []:
   for p in j.personajes[de].get("prendas",[]):catalogo[p.id]={"de":de,"ranura":p.ranura}
 return catalogo.get(id)

static func union(h,i):
 var n=String(h.piel.get_bind_name(i))
 return n if n!="" else h.huesos.get_bone_name(h.piel.get_bind_bone(i))

# Una prenda hecha para otro cuerpo: cada punto sigue a sus huesos hasta donde este cuerpo los tiene. Lo que colgaba de un hueso que aquí no existe se queda con el más cercano de su rama.
# Las cabezas no miden lo mismo: lo que va en una pasa a la otra de cara a cara (ojos con ojos, coronilla con coronilla y a lo ancho de cada una) y queda fijo a la cabeza.
static func ajena(a,id,ruta):
 if a.ajenas.has(id):return a.ajenas[id]
 a.ajenas[id]=[]
 if not FileAccess.file_exists(ruta) or abrir(ruta)==null:return []
 var de=hechuras[ruta]
 var mias={}
 for i in a.piel.get_bind_count():mias[union(a,i)]=i
 var cab=de.huesos.find_bone("cabeza")
 var cara=null
 if cab>=0 and mias.has("cabeza") and de.get("cabeza") and a.get("cabeza"):
  var o=de.cabeza
  var w=a.cabeza
  var k=float(w.ancho)/float(o.ancho)
  var ky=(float(w.cima)-float(w.ojos[0]))/(float(o.cima)-float(o.ojos[0]))
  cara=a.huesos.get_bone_global_rest(a.huesos.find_bone("cabeza"))*Transform3D(Basis.from_scale(Vector3(k,ky,k)),Vector3(0.,float(w.ojos[0])-float(o.ojos[0])*ky,float(w.ojos[1])-float(o.ojos[1])*k))*de.huesos.get_bone_global_rest(cab).affine_inverse()
 var destino=[]
 var paso=[]
 for i in de.piel.get_bind_count():
  var b=de.huesos.find_bone(union(de,i))
  var arriba=b
  while cara!=null and arriba>=0 and arriba!=cab:arriba=de.huesos.get_bone_parent(arriba)
  if cara!=null and arriba==cab:
   destino.append(mias["cabeza"])
   paso.append(cara)
   continue
  while b>=0 and not mias.has(de.huesos.get_bone_name(b)):b=de.huesos.get_bone_parent(b)
  var n=de.huesos.get_bone_name(b) if b>=0 else ""
  destino.append(mias.get(n,0))
  paso.append(a.huesos.get_bone_global_rest(a.huesos.find_bone(n))*de.huesos.get_bone_global_rest(b).affine_inverse() if b>=0 else Transform3D())
 # Al estirar, las caras se inclinan al revés que los puntos.
 var derecho=paso.map(func(x):return x.basis.inverse().transposed())
 for t in de.partes.get(id,[]):
  var arr=t[1].duplicate(true)
  var puntos=arr[Mesh.ARRAY_VERTEX]
  var normales=arr[Mesh.ARRAY_NORMAL]
  var uniones=arr[Mesh.ARRAY_BONES]
  var pesos=arr[Mesh.ARRAY_WEIGHTS]
  var por=uniones.size()/puntos.size()
  for v in puntos.size():
   var p=Vector3.ZERO
   var d=Vector3.ZERO
   var total=0.
   for k in por:
    var w=pesos[v*por+k]
    var x=paso[uniones[v*por+k]]
    var g=derecho[uniones[v*por+k]]
    uniones[v*por+k]=destino[uniones[v*por+k]]
    if w<=0.:continue
    total+=w
    p+=x*puntos[v]*w
    d+=g*normales[v]*w
   if total>0.:
    puntos[v]=p/total
    normales[v]=d.normalized()
  arr[Mesh.ARRAY_VERTEX]=puntos
  arr[Mesh.ARRAY_NORMAL]=normales
  arr[Mesh.ARRAY_BONES]=uniones
  a.ajenas[id].append([t[0],arr])
 return a.ajenas[id]

# Cada movimiento lleva todas las pistas: lo que no toca vuelve a su sitio, y si se corta un grito la boca no se queda abierta.
# «deterministic» también lo hace, pero al pasar de un movimiento a otro enseña un poco la postura de armado: se abren los brazos y asoma lo que cada quien trae guardado.
# Devuelve los que ya movían los párpados. El parpadeo se queda como está: va encima de los demás.
static func completar(a,huesos):
 var clips={}
 var todas={}
 var con_ojos={}
 for k in a.get_animation_list():
  if k=="parpadeo":continue
  var x=a.get_animation(k)
  clips[x]={}
  for i in x.get_track_count():
   var p=[x.track_get_type(i),x.track_get_path(i)]
   clips[x][str(p)]=true
   todas[str(p)]=p
   if "parpado" in str(p[1]):con_ojos[k]=true
 for x in clips:
  for k in todas:
   if clips[x].has(k):continue
   var p=todas[k]
   var sitio=huesos.get_bone_rest(huesos.find_bone(p[1].get_concatenated_subnames()))
   var i=x.add_track(p[0])
   x.track_set_path(i,p[1])
   match p[0]:
    Animation.TYPE_POSITION_3D:x.position_track_insert_key(i,0.,sitio.origin)
    Animation.TYPE_ROTATION_3D:x.rotation_track_insert_key(i,0.,sitio.basis.get_rotation_quaternion())
    Animation.TYPE_SCALE_3D:x.scale_track_insert_key(i,0.,sitio.basis.get_scale())
 return con_ojos

# rampas: una fila por color, con 16 pasos de la oscuridad a la luz.
static func pintura(textura,x):
 var m=ShaderMaterial.new()
 m.shader=load("res://Personaje3D.gdshader")
 var r=x.get("rampas",[])
 var im=Image.create(16,maxi(1,r.size()),false,Image.FORMAT_RGBH)
 im.fill(Color.WHITE)
 for y in r.size():
  for k in 16:im.set_pixel(k,y,Color(r[y][k*3],r[y][k*3+1],r[y][k*3+2]))
 m.set_shader_parameter("rampas",ImageTexture.create_from_image(im))
 if textura:
  var t=textura.get_image()
  if not t.has_mipmaps():
   t.generate_mipmaps()
   textura=ImageTexture.create_from_image(t)
  m.set_shader_parameter("textura",textura)
 var linea=ShaderMaterial.new()
 linea.shader=load("res://Linea3D.gdshader")
 linea.set_shader_parameter("grosor",float(x.get("linea",.0085)))
 linea.set_shader_parameter("tinte",float(x.get("tinte",0.)))
 if textura:linea.set_shader_parameter("textura",textura)
 m.next_pass=linea
 return m

func poner(ruta):
 var n=abrir(ruta)
 if n==null:return false
 archivo=ruta
 modelo=n.duplicate()
 add_child(modelo)
 figura=modelo.find_children("figura","MeshInstance3D",true,false)[0]
 paso=n.get_meta("andar",{})
 alza=n.get_meta("alza",12.)
 alto=n.get_meta("alto",1.8)
 var huesos=modelo.find_children("*","Skeleton3D",true,false)[0]
 esqueleto=huesos
 mirada=Mirada.new()
 mirada.preparar(huesos)
 huesos.add_child(mirada)
 anim=modelo.find_children("*","AnimationPlayer",true,false)[0]
 con_ojos=n.get_meta("ojos",{})
 if anim.has_animation("parpadeo"):
  ojos=AnimationPlayer.new()
  anim.get_parent().add_child(ojos)
  ojos.root_node=ojos.get_path_to(anim.get_node(anim.root_node))
  ojos.add_animation_library("",anim.get_animation_library(""))
 hacer(calma)
 anim.seek(randf()*anim.current_animation_length)      # cada quien respira y parpadea a su tiempo
 gestos=Array(anim.get_animation_list()).filter(func(k):return k.begins_with("gesto_"))
 ocio=randf_range(5.,14.)
 return true

# ids: las prendas con figura que lleva puestas según su ficha. Cada una ocupa su ranura y quita de ahí la que el modelo traía de origen;
# lo demás de origen se queda. Donde nada tapa, se ve el cuerpo base.
func vestir(ids):
 var l=[]
 for x in ids if ids is Array else []:
  if x is String and prenda(x)!=null and not l.has(x):l.append(x)
 if l==puesto:return
 puesto=l
 var h=hechuras[archivo]
 var llenas={}
 var mias=[]
 var ajenas=[]
 for id in l:
  var r=prenda(id).ranura
  llenas[r]=llenas.get(r,0)+1
  if h.ropa.has(id):mias.append(id)
  else:ajenas.append(id)
 var suyas=[]
 for id in h.ropa:
  var r=h.ropa[id].ranura
  if id in mias:suyas.append(id)
  elif llenas.get(r,0)<CUPO.get(r,1):
   llenas[r]=llenas.get(r,0)+1
   suyas.append(id)
 ajenas.sort()
 var clave=",".join(suyas)+"|"+",".join(ajenas)
 if not h.cosidas.has(clave):
  var tapa={}
  var mas=[]
  for id in ajenas:
   var ruta=archivo.get_base_dir().path_join(prenda(id).de+".glb")
   mas.append_array(ajena(h,id,ruta))
   for t in hechuras[ruta].ropa.get(id,{}).get("tapa",[]) if hechuras.has(ruta) else []:tapa[t]=true
  h.cosidas[clave]=coser(h,a_la_vista(h,suyas,tapa),mas)
 figura.mesh=h.cosidas[clave]
 # El destello y el contorno iban en copias de la pintura de la malla anterior.
 for i in figura.get_surface_override_material_count():figura.set_surface_override_material(i,null)
 propios.clear()
 var v=marca
 marca=Vector3.ZERO
 marcar(v.x,v.y,v.z)

# La ficha manda. Cambiar de arma no reinicia la animación ni altera el inventario.
func equipar(ids):
 var par=Vector2i(ids[0],ids[1]) if ids.size()==2 else Vector2i.ZERO
 if par==manos:return
 manos=par
 for s in soportes:
  s.free()
 soportes.clear()
 if manos==Vector2i.ZERO:return
 # El primer hueco libre puede haberse llenado con el escudo antes que con el arma.
 var invertir=manos.x==Objeto3D.ESCUDO and manos.y!=Objeto3D.ESCUDO
 for i in 2:
  var s=Objeto3D.sujetar(esqueleto,manos[i],(i==1)!=invertir)
  if s:soportes.append(s)

func hacer(k,ritmo=1.0,mezcla=.16):
 if not anim.has_animation(k):k=calma
 if actual==k and anim.is_playing():
  anim.speed_scale=ritmo
  return
 # De caminar a correr se sigue con el mismo pie.
 var pie=anim.current_animation_position/anim.current_animation_length if anim.is_playing() and actual in ["caminar","correr"] and k in ["caminar","correr"] else -1.
 actual=k
 anim.speed_scale=ritmo
 anim.play(k,mezcla)
 if pie>=0.:anim.seek(pie*anim.current_animation_length)

func en_lo_suyo():
 return actual in gestos and anim.is_playing()

# De vez en cuando hace lo suyo. Devuelve false si le toca seguir quieto.
func entretener(dt):
 if en_lo_suyo():return true
 ocio-=dt
 if gestos.is_empty() or ocio>0.:return false
 ocio=randf_range(14.,28.)
 hacer(gestos.pick_random(),1.,.35)
 return true

func parpadear(dt):
 if ojos==null:return
 if con_ojos.has(actual):
  if ojos.is_playing():ojos.stop()
  return
 falta-=dt
 if falta<0.:
  falta=randf_range(2.2,5.7)
  ojos.play("parpadeo")

func andar():
 var c=float(paso.get("caminar",1.))
 var r=float(paso.get("correr",3.))
 var corte=(c*1.6+r*.5)/2.*(.88 if actual=="correr" else 1.12)
 var k="correr" if rapidez>corte else "caminar"
 hacer(k,clampf(rapidez/(r if k=="correr" else c),.6,1.7))

# Destello de golpe y contorno de elegido, como Figura.gdshader en las figuras 2D.
func marcar(destello,contorno,velo=0.):
 var v=Vector3(destello,contorno,velo)
 if v==marca:return
 marca=v
 if propios.is_empty():
  for i in figura.mesh.get_surface_count():
   var m=figura.mesh.surface_get_material(i).duplicate()
   m.next_pass=m.next_pass.duplicate()
   figura.set_surface_override_material(i,m)
   propios.append(m)
 for m in propios:
  m.set_shader_parameter("destello",destello)
  m.set_shader_parameter("velo",velo)
  m.next_pass.set_shader_parameter("contorno",contorno)
  m.next_pass.set_shader_parameter("velo",velo)

# d: hacia dónde camina en el mapa. El cuerpo se recuesta un poco hacia la cámara para que se le vea la cara. tranquilo: nadie pelea y puede hacer lo suyo.
func colocar(p,d,anda,lente,dt,recuesta,caido=false,tranquilo=false,viveza=16.):
 if antes!=null and dt>0.:
  var v=Vector2(p.x-antes.x,p.z-antes.z).length()/dt
  if v<25.:rapidez=lerpf(rapidez,v,1.-exp(-22.*dt))      # cruzar una puerta no cuenta como carrera
 antes=p
 if fijo and (anda or not en_lo_suyo()):fijo=false
 if d!=Vector2.ZERO and not fijo:meta=atan2(d.x,d.y)
 giro=lerp_angle(giro,meta,1.-exp(-viveza*dt))
 tendido=move_toward(tendido,1. if caido else 0.,dt*2.4)
 var k=smoothstep(0.,1.,tendido)
 var rumbo=Basis(Vector3.UP,giro)
 basis=Basis(lente.basis.x.normalized(),-recuesta*(1.-k))*rumbo*Basis(Vector3.RIGHT,-PI*.5*k)
 # Tendido boca arriba y centrado en su casilla, no de los pies hacia atrás.
 position=p+rumbo.z*alto*.45*k+Vector3.UP*.17*k
 var hacia=Vector2(lente.basis.z.x,lente.basis.z.z).normalized().dot(Vector2(sin(giro),cos(giro)))
 # En lo suyo mira lo que tiene en la mano, no a la cámara.
 mirada.giro=lerpf(mirada.giro,0. if en_lo_suyo() else deg_to_rad(alza)*smoothstep(0.,.8,hacia)*(1.-k)*lente.modo,1.-exp(-9.*dt))
 parpadear(dt)
 # Entre una casilla y la siguiente puede faltar un instante: no se corta el paso.
 parado=0. if anda else parado+dt
 if anda and ocio<5.:ocio=randf_range(5.,12.)
 if anda or parado<.1 and actual in ["caminar","correr"]:andar()
 elif actual in ["saludo","golpe"] and anim.is_playing():return
 elif tranquilo and soportes.is_empty() and tendido==0. and entretener(dt):return
 else:hacer(calma)
