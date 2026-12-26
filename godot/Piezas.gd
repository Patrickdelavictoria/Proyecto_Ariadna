extends RefCounted
# Los muebles y trastos en 3D. Cada modelo de media/3d/piezas se abre una sola vez; en cada trozo del nivel, todas las copias de una pieza van en
# un lote y su línea de tinta en otro. Aquí se decide qué pieza le toca a cada letra del plano y hacia dónde mira. Lo que no tiene pieza sigue
# con su dibujo de la web (Escenario.gd). El frente de un modelo mira a +Z.
const Terreno=preload("res://Terreno.gd")
const CUATRO=[Vector2i(0,1),Vector2i(1,0),Vector2i(0,-1),Vector2i(-1,0)]
const CORTADAS=["pilar","marco","marco-medio","marco-portal","marco-portal-medio"]      # desde arriba se cortan igual que las paredes
const RASAS=["lampara","hojas","baliza"]      # no hacen sombra
const BAJAN={"botiquin":.5,"placa":1.27}      # lo colgado de una pared baja estos metros desde arriba, para verse sobre la pared cortada
const PUESTOS="Nmif"
static var modelos={}
var terreno
var sitios={}      # pieza: dónde va cada copia dentro del trozo que se levanta
var _caras={}

# ---------- modelos ----------
# Devuelve {malla, tinta: malla de la línea, linea y dorada: sus materiales}, o null si no existe.
static func modelo(nombre):
 if modelos.has(nombre):return modelos[nombre]
 modelos[nombre]=null
 var ruta=ProjectSettings.globalize_path("res://../media/3d/piezas/%s.glb"%nombre).simplify_path()
 if not FileAccess.file_exists(ruta):return null
 var doc=GLTFDocument.new()
 var datos=GLTFState.new()
 if doc.append_from_file(ruta,datos)!=OK:return null
 var lista=datos.get_meshes()
 if lista.size()!=1 or lista[0].mesh==null:return null
 var malla=lista[0].mesh.get_mesh()
 var img=malla.surface_get_material(0).albedo_texture.get_image()
 img.generate_mipmaps()
 var tex=ImageTexture.create_from_image(img)
 var q={"malla":malla,"tinta":malla}
 for i in malla.get_surface_count():
  if malla.surface_get_material(i).resource_name=="vidrio":
   var v=ShaderMaterial.new()
   v.shader=preload("res://PiezaVidrio.gdshader")
   malla.surface_set_material(i,v)
   # El vidrio no lleva línea.
   q.tinta=ArrayMesh.new()
   q.tinta.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,malla.surface_get_arrays(0))
  else:malla.surface_set_material(i,_material(preload("res://Pieza.gdshader"),nombre,tex))
 q.linea=_material(preload("res://PiezaLinea.gdshader"),nombre,tex)
 q.dorada=q.linea.duplicate()
 q.dorada.set_shader_parameter("elegido",1.)
 modelos[nombre]=q
 return q

static func _material(shader,nombre,tex):
 var m=ShaderMaterial.new()
 m.shader=shader
 m.set_shader_parameter("textura",tex)
 m.set_shader_parameter("corta",1. if nombre in CORTADAS else 0.)
 m.set_shader_parameter("baja",BAJAN.get(nombre.get_slice("-",0),0.))
 if nombre=="lampara":m.set_shader_parameter("techo",1.)
 return m

# Abrirlas todas al empezar evita tirones al andar.
static func abrir():
 for f in DirAccess.get_files_at(ProjectSettings.globalize_path("res://../media/3d/piezas").simplify_path()):
  if f.ends_with(".glb"):modelo(f.get_basename())

# ---------- lotes ----------
func una(nombre:String,p:Vector2,giro:=0.,alto:=0.,escala:=Vector3.ONE):
 if not sitios.has(nombre):sitios[nombre]=[]
 sitios[nombre].append(Transform3D(Basis(Vector3.UP,giro).scaled_local(escala),Vector3(p.x,alto,p.y)))
 return true

# Una placa tendida sobre el tope de su pared cortada, para leerla desde arriba. Su material la baja con la cámara: mientras tanto queda
# a 2,3 metros, dentro del muro.
func acostada(nombre,p):
 if not sitios.has(nombre):sitios[nombre]=[]
 sitios[nombre].append(Transform3D(Basis(Vector3.RIGHT,-PI*.5),Vector3(p.x,1.09+BAJAN.placa+.46,p.y+1.88)))

# Pone en el trozo los lotes de lo que se fue anotando. La línea de tinta queda aparte: de lejos no se nota y Escenario.gd la esconde.
func lotes(trozo:Node3D):
 var tinta=Node3D.new()
 for nombre in sitios:
  var q=modelo(nombre)
  if q==null:continue
  var m=_lote(q.malla,sitios[nombre])
  var n=MultiMeshInstance3D.new()
  n.multimesh=m
  n.extra_cull_margin=1.5
  if nombre in RASAS:n.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  trozo.add_child(n)
  n=MultiMeshInstance3D.new()
  n.multimesh=m if q.tinta==q.malla else _lote(q.tinta,sitios[nombre])
  n.material_override=q.linea
  n.extra_cull_margin=1.5
  n.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  tinta.add_child(n)
 sitios={}
 trozo.add_child(tinta)
 trozo.set_meta("tinta",tinta)

static func _lote(malla,l):
 var m=MultiMesh.new()
 m.transform_format=MultiMesh.TRANSFORM_3D
 m.mesh=malla
 m.instance_count=l.size()
 for i in l.size():m.set_instance_transform(i,l[i])
 return m

# ---------- qué va en cada casilla y hacia dónde mira ----------
# Siempre el mismo número para la misma casilla: el nivel no cambia de una visita a otra.
static func azar(c:Vector2i,n:=0)->float:return fposmod(sin(c.x*12.9898+c.y*78.233+n*37.719)*43758.5453,1.)
static func giro(d)->float:return atan2(d.x,d.y)
static func torcido(c:Vector2i,grados:float)->float:return deg_to_rad((azar(c,7)*2.-1.)*grados)

func olvidar():_caras.clear()
func es(c:Vector2i,letras:String)->bool:return terreno.conocida(c.x,c.y) and terreno.objeto(c.x,c.y) in letras
func libre(c:Vector2i)->bool:return terreno.que(c.x,c.y)&(Terreno.CONOCIDA|Terreno.FIRME)==Terreno.CONOCIDA
func pared(c:Vector2i)->bool:return terreno.es_pared(c.x,c.y)

# k: la letra del objeto. c: su casilla. p: la misma dentro del trozo. Devuelve false si le toca su dibujo.
func poner(k:String,c:Vector2i,p:Vector2)->bool:
 var a=azar(c)
 match k:
  "L":return una("lampara",p,0.,terreno.alto(c.x,c.y))
  "R":return una("pilar",p,0.,0.,Vector3(1,terreno.alto(c.x,c.y)/3.,1))
  "O":return una("baliza",p)
  "D":return una("escritorio",p,giro(cara(c,k))+torcido(c,2.))
  "S":return una("silla",p,giro(cara(c,k))+torcido(c,16.))
  "A":return una("archivero",p,giro(cara(c,k))+torcido(c,2.))
  "H":return una("estanteria",p,giro(cara(c,k)))
  "1":return una("sofa",p,giro(cara(c,k))+torcido(c,3.))
  "2":return una("sillon",p,giro(cara(c,k))+torcido(c,12.))
  "3":return una("sillas",p,giro(cara(c,k))+torcido(c,9.))
  "0":return una("mesa",p,PI*.5 if (es(c+Vector2i(0,1),"0") or es(c-Vector2i(0,1),"0")) and not (es(c+Vector2i(1,0),"0") or es(c-Vector2i(1,0),"0")) else 0.)
  "c":return una("carrito",p,giro(cara(c,k))+torcido(c,24.))
  "P":return una("planta",p,a*TAU)
  "5":return una("hojas",p,a*TAU)
  "B":return una("cajas" if a<.55 else "cajas-2",p,floorf(azar(c,2)*4.)*PI*.5+torcido(c,9.))
  "k":return una("cajas-madera",p,floorf(a*4.)*PI*.5+torcido(c,4.))
  "b":return una("barriles",p,a*TAU)
  "N":return una("mostrador-2" if a<.28 else "mostrador",p,giro(cara(c,k)))
  "m","i","f":return una({"m":"tienda","i":"farmacia","f":"comedor"}[k],p,giro(cara(c,k)))
  "8":return una("puesto",p,giro(cara(c,k)))
  "z":return una("catre" if a<.5 else "catre-2",p,giro(cara(c,k)))
  "Q":return una("banco",p,giro(cara(c,k)))
  "V":return una("saco",p,giro(cara(c,k))+torcido(c,5.))
  "7":return una("carpa",p,giro(cara(c,k))+torcido(c,6.))
  "9":return una("farol",p,a*TAU)
  "j":return una("fotocopiadora",p,giro(cara(c,k)))
  "X":return una("mesa-mapas",p)
  "Y":return una("armero",p,giro(cara(c,k)))
  "Z":return una("muneco",p,giro(cara(c,k)))
  "M":return una("maquina",p,giro(cara(c,k)))
  "t":return una("tablon",p,giro(cara(c,k)))
  "I":return pared(c-cara(c,k)) and una("botiquin",p,giro(cara(c,k)))
  "4":return auto(c,p)
  "G":return bandera(c,p)
  "s":return sello(c,p)
 return false

# Hacia dónde da el frente de un mueble: una de las cuatro direcciones.
func cara(c:Vector2i,k:String)->Vector2i:
 if not _caras.has(c):_caras[c]=_cara(c,k)
 return _caras[c]

func _cara(c,k)->Vector2i:
 match k:
  # El escritorio mira a su silla, la silla a su mesa y el sofá a lo que tenga delante.
  "D":
   var d=junto(c,"S",2)
   if d!=null:return d
  "S":
   var d=junto(c,"D0XNq",2)
   return d if d!=null else CUATRO[int(azar(c,3)*4.)]
  "N","m","i","f":return publico(c)
  "z","V":return cama(c)
 # Lo demás da la espalda a una pared o a otro igual y deja sitio delante. Una fila entera mira al mismo lado.
 var r=CUATRO[0]
 var alta=-INF
 for d in CUATRO:
  var n=4. if pared(c-d) else 1.5 if es(c-d,k) else 0.
  if libre(c+d):n+=3.
  if k in "12" and junto_a(c,d,"012",3):n+=2.
  for i in [-3,-2,-1,1,2,3]:
   if es(c+Vector2i(d.y,d.x)*i,k):n+=.5
  n+=.4*terreno.abierto(c.x,c.y,d,4.)/4.+.3*azar(Vector2i(0,c.y) if d.x==0 else Vector2i(c.x,0),d.x+3*d.y)
  if n>alta:
   alta=n
   r=d
 return r

# El primero de esos objetos que haya en línea recta, a pocas casillas: hacia dónde queda.
func junto(c,letras,lejos):
 for n in range(1,lejos+1):
  for d in CUATRO:
   if es(c+d*n,letras):return d
 return null
func junto_a(c,d,letras,lejos):
 for n in range(1,lejos+1):
  if es(c+d*n,letras):return true
 return false

# Un mostrador atiende hacia el lado con menos trastos: detrás trabaja quien despacha. Vale igual para toda la fila.
func publico(c)->Vector2i:
 var e=Vector2i(1,0)
 if not es(c+e,PUESTOS) and not es(c-e,PUESTOS) and (es(c+Vector2i(0,1),PUESTOS) or es(c-Vector2i(0,1),PUESTOS)):e=Vector2i(0,1)
 var d=Vector2i(e.y,e.x)
 var a=c
 while es(a-e,PUESTOS):a-=e
 var nota=0.
 while es(a,PUESTOS):
  for n in range(1,5):
   for s in [-1,1]:
    var q=a+d*n*s
    if pared(q):nota+=s*.2/n
    elif terreno.conocida(q.x,q.y) and not terreno.objeto(q.x,q.y) in ".NLOS0":nota+=s*1./n
  a+=e
 return d if nota<=0. else -d

# Un catre se sale casi una casilla por los pies: ahí hace falta sitio. La cabecera, mejor contra la pared.
func cama(c)->Vector2i:
 var r=CUATRO[0]
 var alta=-1.
 for d in CUATRO:
  var n=(3. if libre(c+d) else 0.)+(2. if pared(c-d) else 0.)
  if n>alta:
   alta=n
   r=d
 return r

# Dos casillas seguidas son un solo auto. Uno suelto conserva su dibujo.
func auto(c,p)->bool:
 var n=0
 while es(c-Vector2i(n+1,0),"4"):n+=1
 if n%2==1:return true
 if terreno.conocida(c.x+1,c.y) and not es(c+Vector2i(1,0),"4"):return false
 return una("auto",p+Vector2(.5,0),(0. if azar(c)<.5 else PI)+torcido(c,3.))

# ---------- lo que ocupa varias casillas y es una sola cosa ----------
# Ancho y alto del bloque de letras iguales que empieza en esa casilla; cero si empieza en otra.
func medida(c,k)->Vector2i:
 if es(c-Vector2i(1,0),k) or es(c-Vector2i(0,1),k):return Vector2i.ZERO
 var t=Vector2i.ONE
 while es(c+Vector2i(t.x,0),k):t.x+=1
 while es(c+Vector2i(0,t.y),k):t.y+=1
 return t

# El sello de la Alianza: uno en el piso, del tamaño de todas sus casillas, y su bandera detrás. Los postes van donde los faroles del fondo.
func sello(c,p)->bool:
 var t=medida(c,"s")
 if t==Vector2i.ZERO:return true
 var lado=maxi(t.x,t.y)
 # De uno que aún no se ha visto entero solo se conoce una orilla: el resto queda del lado que falta por descubrir.
 if t.y<lado:
  if not terreno.conocida(c.x+t.x/2,c.y-1):p.y-=lado-t.y
  elif terreno.conocida(c.x+t.x/2,c.y+t.y):lado=t.y
 elif t.x<lado:
  if not terreno.conocida(c.x-1,c.y+t.y/2):p.x-=lado-t.x
  elif terreno.conocida(c.x+t.x,c.y+t.y/2):lado=t.x
 var e=lado/3.
 var m=p+Vector2(maxi(t.x,lado)-1,maxi(t.y,lado)-1)*.5
 una("sello",m,0.,0.,Vector3(e,minf(e,1.2),e))
 return una("gran-estandarte",m-Vector2(0,1.31*e),0.,0.,Vector3(e,minf(e,terreno.alto(c.x,c.y)/2.96),e))

# Banderas seguidas son una sola, a lo ancho de todas.
func bandera(c,p)->bool:
 var t=medida(c,"G")
 if t==Vector2i.ZERO:return true
 if t==Vector2i.ONE:return una("estandarte",p,giro(cara(c,"G")) if pared(c-cara(c,"G")) else 0.)
 var e=maxi(t.x,t.y)/3.
 var y=clampf(e,.8,terreno.alto(c.x,c.y)/2.96)
 return una("gran-estandarte",p+Vector2(t-Vector2i.ONE)*.5,0. if t.x>=t.y else PI*.5,0.,Vector3(maxf(e,.8),y,y))
