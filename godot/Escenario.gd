extends Node3D
# Coordenadas de mapa en metros. Solo se construyen las celdas enviadas por Node.
var lente=Camera3D.new()
var zoom=9.8
var materiales={}
var lotes={}
var pendientes={}
var luces=[]
var sprites=[]
var usados=0
var base=PlaneMesh.new()
var cubo=BoxMesh.new()
var origen=Vector2.INF
var zona=[]
var foco=Vector2.ZERO
var corrimiento=Vector2.ZERO
var aumento=1.0
var temblor=Vector2.ZERO

func _ready():
 var ambiente=Environment.new()
 ambiente.background_mode=Environment.BG_COLOR
 ambiente.background_color=Color("080710")
 ambiente.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
 ambiente.ambient_light_color=Color("c5b6d0")
 ambiente.ambient_light_energy=.38
 lente.environment=ambiente
 lente.set_orthogonal(zoom,.1,70)
 lente.rotation_degrees=Vector3(-53,24,0)
 add_child(lente)
 var sol=DirectionalLight3D.new()
 sol.rotation_degrees=Vector3(-57,-35,0)
 sol.light_energy=.38
 sol.light_color=Color("ffeac9")
 sol.shadow_enabled=true
 sol.directional_shadow_max_distance=45
 sol.directional_shadow_mode=DirectionalLight3D.SHADOW_ORTHOGONAL
 add_child(sol)
 base.size=Vector2.ONE
 for i in 7:
  var l=OmniLight3D.new()
  l.light_color=Color("ffebbb")
  l.omni_range=5.7
  l.omni_attenuation=.8
  l.hide()
  add_child(l)
  luces.append(l)

func punto(p,y=0.):
 return Vector3(p.x,y,p.y)

func mirar(p,dt,panel):
 foco=p+corrimiento
 lente.size=lerpf(lente.size,zoom/aumento,1.-exp(-14.*dt))
 lente.position=punto(foco,.54)+lente.basis.z*26.
 lente.h_offset=lerpf(lente.h_offset,lente.size*.4 if panel else 0.,1.-exp(-10.*dt))+temblor.x*.01
 lente.v_offset=-temblor.y*.01

func mapa(pixel):
 var r=lente.project_ray_origin(pixel)
 var d=lente.project_ray_normal(pixel)
 var v=r-d*r.y/d.y
 return Vector2(v.x,v.z)

func pantalla(p):
 return lente.unproject_position(punto(p))

func material(k):
 if not materiales.has(k):
  var a=StandardMaterial3D.new()
  if k is Color:
   a.albedo_color=k
   if k.a<1:a.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
  else:
   var j=get_parent()
   if j.piezas.has(k):
    a.albedo_texture=ImageTexture.create_from_image(imagen.get_region(j.piezas[k]))
    a.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST
    if k[0]=="p":a.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
   else:a.albedo_color=Color("292234")
  materiales[k]=a
 return materiales[k]

var imagen
func pieza(k,p,medida=Vector3.ONE,plano=false):
 var id=[k,plano]
 if not pendientes.has(id):pendientes[id]=[]
 pendientes[id].append(Transform3D(Basis.from_scale(medida),p))

func aplicar():
 for id in lotes:lotes[id].visible_instance_count=0
 for id in pendientes:
  if not lotes.has(id):
   var nodo=MultiMeshInstance3D.new()
   var m=MultiMesh.new()
   m.transform_format=MultiMesh.TRANSFORM_3D
   m.mesh=base if id[1] else cubo
   nodo.multimesh=m
   nodo.material_override=material(id[0])
   add_child(nodo)
   lotes[id]=m
  var lote=lotes[id]
  var lista=pendientes[id]
  if lote.instance_count<lista.size():lote.instance_count=lista.size()+8
  lote.visible_instance_count=lista.size()
  for i in lista.size():lote.set_instance_transform(i,lista[i])
 pendientes.clear()

func construir(v):
 var centro=Vector2(v.x,v.y)
 if centro==origen and zona==v.zona:return
 origen=centro
 zona=v.zona
 if not imagen:imagen=get_parent().atlas.get_image()
 var lamparas=[]
 for i in zona.size():
  var k=zona[i]
  if k=="  ":continue
  var p=centro+Vector2(i%41-20,int(i/41)-9)
  var t=k[0]
  var prop=k[1]
  var variante=str(posmod(int(p.x*73+p.y*17+p.x*p.y),4))
  if t in "wklqgyNOP" or prop in ["C","R"]:
   var columna=prop in ["C","R"]
   var ancho=.68 if columna else 1.
   var d=p-centro
   var delante=d.dot(Vector2(.407,.914))
   var tapa=delante>0 and delante<2.7 and absf(d.dot(Vector2(.914,-.407)))<1.22
   var color=Color("c6a463") if t=="w" or columna else Color("888197")
   if tapa or t=="g":color.a=.22
   pieza("ta"+variante if not columna else "t"+t+variante,punto(p),Vector3.ONE,true)
   pieza(color,punto(p,1.1),Vector3(ancho,2.2,ancho))
   pieza(Color("493035"),punto(p,.09),Vector3(ancho+.01,.18,ancho+.01))
   if not tapa:
    pieza(Color("382439"),punto(p,2.22),Vector3(ancho+.005,.08,ancho+.005))
    for n in [-.25,.25]:
     pieza(Color("a58357"),punto(p,1.18)+Vector3(n,0,0),Vector3(.024,2,ancho+.004))
     pieza(Color("a58357"),punto(p,1.18)+Vector3(0,0,n),Vector3(ancho+.004,2,.024))
  else:
   pieza("t"+t+variante,punto(p),Vector3.ONE,true)
  if prop=="L":lamparas.append(p)
  elif prop not in [".","C","R"]:pieza("p"+prop,punto(p,.015),Vector3.ONE,true)
 aplicar()
 lamparas.sort_custom(func(a,b):return a.distance_squared_to(centro)<b.distance_squared_to(centro))
 for i in luces.size():
  luces[i].visible=i<lamparas.size()
  if luces[i].visible:luces[i].position=punto(lamparas[i],2.45)

func inicio(j):
 usados=0
 for l in luces:
  if l.visible:
   var p=Vector2i(l.position.x,l.position.z)
   l.light_energy=.95 if j.cine.reducir else (.58+.45*sin(j.reloj*9+p.x+p.y) if j.luces_mundo.has(p) else .96+.035*sin(j.reloj*4+p.x))

func sprite(tex,p,tam,rect=Rect2(),tinte=Color.WHITE):
 if usados==sprites.size():
  var a=Sprite3D.new()
  a.billboard=BaseMaterial3D.BILLBOARD_ENABLED
  a.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST
  add_child(a)
  sprites.append(a)
 var s=sprites[usados]
 usados+=1
 s.show()
 s.texture=tex
 s.region_enabled=rect.has_area()
 if s.region_enabled:s.region_rect=rect
 var medida=rect.size if rect.has_area() else tex.get_size()
 s.pixel_size=1./48.
 s.scale=Vector3(tam.x/medida.x,tam.y/medida.y,1)
 s.position=punto(p/48.)+lente.basis.y*tam.y*.44/48.
 s.modulate=tinte
 return s

func fin():
 for i in range(usados,sprites.size()):sprites[i].hide()
