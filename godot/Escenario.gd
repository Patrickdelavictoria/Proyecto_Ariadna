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
var nivel_actual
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
 sol.directional_shadow_max_distance=36 # lo justo para la vista: así la sombra de los personajes sale nítida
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

func sacudir(duracion,fuerza):
 var t=create_tween()
 t.tween_method(func(x):temblor=Vector2(sin(x*50),cos(x*59))*fuerza*(1-x),0.,1.,duracion)

func punto(p,y=0.):
 return Vector3(p.x,y,p.y)

func mirar(p,dt,panel):
 foco=p+corrimiento
 lente.size=lerpf(lente.size,zoom/aumento,1.-exp(-14.*dt))
 lente.position=punto(foco,.54)+lente.basis.z*26.+lente.basis.x*temblor.x*.01
 lado=lerpf(lado,lente.size*.4 if panel else 0.,1.-exp(-10.*dt))
 lente.position+=lente.basis.x*lado-lente.basis.y*temblor.y*.01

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
  if k is String and k=="interior":
   a.vertex_color_use_as_albedo=true
   a.vertex_color_is_srgb=true
   a.roughness=.83
  elif k is Color:
   a.albedo_color=k
   if k.a<1:a.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
  elif k[0]=="W":
   var j=get_parent()
   a=ShaderMaterial.new()
   a.shader=preload("res://Pared.gdshader")
   a.set_shader_parameter("atlas",j.atlas)
   var r=j.piezas["t"+k.substr(1)]
   var tam=j.atlas.get_size()
   a.set_shader_parameter("region",Vector4(r.position.x/tam.x,r.position.y/tam.y,r.size.x/tam.x,r.size.y/tam.y))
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
   m.use_colors=id[0] is String and id[0]=="interior"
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
  if lote.use_colors:
   for i in tintes.size():lote.set_instance_color(i,tintes[i])
 tintes.clear()
 pendientes.clear()

# Un lote opaco para todos los muebles. El color por instancia evita un material por tapizado.
var tintes=[]
func bloque(p,color,x,y,z,sx,sy,sz):
 pieza("interior",punto(p,y)+Vector3(x,0,z),Vector3(sx,sy,sz))
 tintes.append(Color(color))

func mueble(p,k):
 var madera="83442c"
 var borde="452333"
 var laton="e5aa56"
 match k:
  "1","2","l":
   var tono={"1":"af3940","2":"375d91","l":"278988"}[k]
   var ancho=.78 if k=="2" else .96
   bloque(p,borde,0,.11,0,ancho-.06,.22,.62)
   bloque(p,tono,0,.49,-.29,ancho,.56,.18)
   bloque(p,"e3c794",0,.7,-.19,ancho-.08,.026,.02)
   for s in [-1,1]:
    bloque(p,tono,s*ancho*.195,.29,.04,ancho*.38,.17,.53)
    bloque(p,tono,s*ancho*.44,.35,.02,ancho*.12,.32,.61)
  "A","H":
   var metal=k=="A"
   bloque(p,"444355" if metal else borde,0,.59,0,.8,1.18,.54)
   for n in 3:
    var y=.21+n*.37
    if metal:
     bloque(p,"888ba0",0,y,.28,.72,.31,.05)
     bloque(p,"343040",0,y+.04,.32,.24,.05,.04)
    else:
     bloque(p,madera,0,y-.14,.29,.79,.054,.08)
     for b in 6:
      bloque(p,["487b84","ad4651","d09b4e"][(b+n)%3],b*.11-.29,y,.28,.094,.21+.05*((b+n)%2),.09)
   bloque(p,"a2a3af" if metal else madera,0,1.2,0,.84,.06,.58)
  "k","B":
   bloque(p,madera if k=="k" else "c18a56",0,.29,0,.71,.58,.65)
   for x in [-.26,.26]:
    bloque(p,borde if k=="k" else "dfac74",x,.3,0,.063,.61,.68)
   bloque(p,laton,0,.4,.33,.21,.115,.02)
  _:
   var alto=.32 if k=="z" else .76 if k=="N" else .58
   var ancho=.98 if k=="N" else .82
   for x in [-.32,.32]:
    for z in [-.2,.2]:bloque(p,borde,x,alto*.5,z,.08,alto,.08)
   if k=="N":
    bloque(p,"22345e",0,.34,0,.95,.68,.44)
    bloque(p,laton,0,.13,.23,.93,.032,.03)
   bloque(p,madera,0,alto-.055,0,ancho,.11,.62)
   bloque(p,"bc7944",0,alto-.03,.31,ancho,.035,.014)
   pieza("p"+k,punto(p,alto+.009),Vector3.ONE,true)

func construir(v):
 var centro=Vector2(v.x,v.y)
 if nivel_actual!=v.nivel:
  for h in hojas.values():h.nodo.queue_free()
  hojas.clear()
  origen=Vector2.INF
  nivel_actual=v.nivel
 if centro==origen and zona==v.zona:return
 origen=centro
 zona=v.zona
 if not imagen:imagen=get_parent().atlas.get_image()
 var lamparas=[]
 var actuales={}
 for i in zona.size():
  var k=zona[i]
  if k=="  ":continue
  var p=centro+Vector2(i%41-20,int(i/41)-14)
  var t=k[0]
  var prop=k[1]
  var variante=str(posmod(int(p.x*73+p.y*17+p.x*p.y),4))
  if t=="d" or prop=="J":
   var vertical=umbral(p,i,prop=="J",actuales)
   if t=="d":
    t="a"
    for salto in ([1,-1] if vertical else [41,-41]):
     var suelo=vecino(i,salto)[0]
     if suelo not in " dwklqgyNOP":
      t="a" if suelo=="j" else suelo
      break
  if t in "wklqgyNOP" or prop in ["C","R"]:
   var columna=prop in ["C","R"]
   var ancho=.68 if columna else 1.
   var d=p-centro
   var delante=d.dot(Vector2(.407,.914))
   var tapa=delante>0 and delante<2.7 and absf(d.dot(Vector2(.914,-.407)))<1.22
   var color=Color({"w":"c6a463","q":"925957","l":"91aeb3","N":"e154ac","O":"40c5dd","P":"8556cc"}.get(t,"888197"))
   if tapa or t=="g":color.a=.22
   pieza("ta"+variante if not columna else "t"+t+variante,punto(p),Vector3.ONE,true)
   # Las paredes enteras llevan su arte. El vidrio y las que tapan al personaje siguen translúcidas.
   var con_arte=not columna and not tapa and t!="g" and get_parent().piezas.has("t"+t+variante)
   pieza("W"+t+variante if con_arte else color,punto(p,1.1),Vector3(ancho,2.2,ancho))
   if not con_arte:pieza(Color("493035"),punto(p,.09),Vector3(ancho+.01,.18,ancho+.01))
   if not tapa and not con_arte:
    pieza(Color("382439"),punto(p,2.22),Vector3(ancho+.005,.08,ancho+.005))
    for n in [-.25,.25]:
     pieza(Color("a58357"),punto(p,1.18)+Vector3(n,0,0),Vector3(.024,2,ancho+.004))
     pieza(Color("a58357"),punto(p,1.18)+Vector3(0,0,n),Vector3(ancho+.004,2,.024))
  else:
   pieza("t"+t+variante,punto(p),Vector3.ONE,true)
  if prop=="6":
   hueco(p,i)
  elif prop=="J":pass
  elif prop=="L":lamparas.append(p)
  elif prop in "12lAHkB0DNXwqz":mueble(p,prop)
  elif prop not in [".","C","R"]:pieza("p"+prop,punto(p,.015),Vector3.ONE,true)
 for pos in hojas:
  if not actuales.has(pos):hojas[pos].nodo.queue_free()
 hojas=actuales
 aplicar()
 lamparas.sort_custom(func(a,b):return a.distance_squared_to(centro)<b.distance_squared_to(centro))
 for i in luces.size():
  luces[i].visible=i<lamparas.size()
  if luces[i].visible:luces[i].position=punto(lamparas[i],2.45)

func inicio(j):
 girar(j)
 usados=0
 for l in luces:
  if l.visible:
   var p=Vector2i(l.position.x,l.position.z)
   l.light_energy=.95 if j.cine.reducir else (.58+.45*sin(j.reloj*9+p.x+p.y) if j.luces_mundo.has(p) else .96+.035*sin(j.reloj*4+p.x))

# Lo que Lobby.gd marca en la figura que va a dibujar: destello de golpe y contorno del objetivo.
var efecto={}
var figura_shader=preload("res://Figura.gdshader")
func sprite(tex,p,tam,rect=Rect2(),tinte=Color.WHITE):
 if usados==sprites.size():
  var a=Sprite3D.new()
  a.billboard=BaseMaterial3D.BILLBOARD_ENABLED
  a.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST
  var m=ShaderMaterial.new()
  m.shader=figura_shader
  a.set_meta("figura",m)
  add_child(a)
  sprites.append(a)
 var s=sprites[usados]
 var m=s.get_meta("figura")
 s.material_override=m
 m.set_shader_parameter("textura",tex)
 m.set_shader_parameter("destello",efecto.get("destello",0.0))
 m.set_shader_parameter("contorno",efecto.get("contorno",0.0))
 s.billboard=BaseMaterial3D.BILLBOARD_ENABLED
 s.rotation=Vector3.ZERO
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

# Se conectan únicamente los bordes visibles de agujeros vecinos.
func vecino(i,d):
 var n=i+d
 if n<0 or n>=zona.size() or abs(i%41-n%41)>1:return "  "
 return zona[n]

func hueco(p,i):
 pieza("p6",punto(p,.012),Vector3.ONE,true)
 for d in [-1,1,-41,41]:
  if vecino(i,d)[1]!="6":continue
  var eje=Vector2(sign(d),0) if abs(d)==1 else Vector2(0,sign(d))
  pieza(Color("090713"),punto(p+eje*.27,.02),Vector3(.56,1,.56),true)

var hojas={}
func umbral(p,i,portal,actuales):
 var firmes="dwklqgyNOP"
 var vertical=vecino(i,-41)[0] in firmes and vecino(i,41)[0] in firmes and not (vecino(i,-1)[0] in firmes and vecino(i,1)[0] in firmes)
 if portal:
  var par_vertical=vecino(i,-41)[1]=="J" or vecino(i,41)[1]=="J"
  var par_horizontal=vecino(i,-1)[1]=="J" or vecino(i,1)[1]=="J"
  if par_vertical!=par_horizontal:vertical=par_vertical
 var d=41 if vertical else 1
 var previo=vecino(i,-d)
 var siguiente=vecino(i,d)
 var antes=previo[1]=="J" if portal else previo[0]=="d"
 var despues=siguiente[1]=="J" if portal else siguiente[0]=="d"
 var otra=antes and not despues
 var par=p
 if antes!=despues:par+=(Vector2.DOWN if vertical else Vector2.RIGHT)*(-1 if otra else 1)
 if portal:
  pieza(Color("bf96ff"),punto(p,.022),Vector3(.1,1,.94) if vertical else Vector3(.94,1,.1),true)
 var signo=-1 if otra else 1
 var ancho=38 if vertical else 24 if portal else 28
 var alto=27 if vertical else 40
 var marco=Color("392154") if portal else Color("502e1e")
 for lado in [-1,1]:
  var borde=Vector2(0,lado*22) if vertical else Vector2(lado*(24+ancho*.5)/2,0)
  var medidas=Vector3(18,alto,4) if vertical else Vector3((48-ancho)/2,alto,11)
  pieza(marco,punto(p+borde/48.,alto/96.),medidas/48.)
 var nodo
 if hojas.has(p):nodo=hojas[p].nodo
 else:
  nodo=MeshInstance3D.new()
  nodo.mesh=cubo
  add_child(nodo)
 nodo.material_override=material(Color("7852aa") if portal else Color("a9673c"))
 var ancla=Vector2(0,22 if otra else -16) if vertical else Vector2(-signo*ancho*.5,20 if portal else 22)
 actuales[p]={"par":par,"nodo":nodo,"vertical":vertical,"ancla":p+ancla/48.,"signo":signo,"ancho":ancho,"alto":alto,"giro":hojas[p].giro if hojas.has(p) else 0.}

 return vertical

func cerca_hoja(pos,p,h):
 return pos.distance_squared_to(p*48)<pow(1.3*48,2) or (h.par!=p and pos.distance_squared_to(h.par*48)<pow(1.3*48,2))

func girar(j):
 for p in hojas:
  var h=hojas[p]
  var cerca=cerca_hoja(j.visual,p,h)
  if not cerca:
   for t in j.estado.actores:
    if t.get("clase") in ["npc","player","enemy","ally"] and cerca_hoja(j.posiciones.get(t.id,Vector2(t.x,t.y)*48),p,h):
     cerca=true
     break
  if cerca and h.giro==0 and not p<h.par:j.audio.sonar("puerta")
  h.giro=move_toward(h.giro,1. if cerca else 0.,get_process_delta_time()*4)
  var a=smoothstep(0.,1.,h.giro)*1.48
  # doorLeaf de public/tiles.js, extremos en el plano XZ a 48 px por metro.
  var eje=Vector2(26*sin(a),h.signo*38*cos(a)) if h.vertical else Vector2(h.signo*h.ancho*cos(a),-13*sin(a))
  h.nodo.position=punto(h.ancla+eje/96.,h.alto/96.)
  h.nodo.rotation.y=-eje.angle()
  h.nodo.scale=Vector3(eje.length(),h.alto,4)/48.

# Sombras de contacto horizontales, independientes del billboard y del fotograma.
func huella(textura,p,diametro):
 var s=sprite(textura,p,Vector2(48,34)*diametro)
 s.material_override=null
 s.billboard=BaseMaterial3D.BILLBOARD_DISABLED
 s.rotation.x=-PI/2.
 s.position=punto(p/48.,.028)

var destinos
var claves=[]
var lado=0.
func marcar(ids,cols):
 if ids==claves:return
 claves=ids.duplicate()
 if destinos==null:
  destinos=MultiMeshInstance3D.new()
  add_child(destinos)
  var m=MultiMesh.new()
  m.transform_format=MultiMesh.TRANSFORM_3D
  m.mesh=base
  destinos.multimesh=m
  var azul=ShaderMaterial.new()
  azul.render_priority=-8
  azul.shader=preload("res://Casillas.gdshader")
  destinos.material_override=azul
 var m=destinos.multimesh
 m.instance_count=ids.size()
 for i in ids.size():
  var p=Vector2(ids[i]%cols,int(ids[i]/cols))
  m.set_instance_transform(i,Transform3D(Basis.IDENTITY,punto(p,.042)))
