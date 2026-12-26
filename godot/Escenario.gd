extends Node3D
# El nivel en 3D: una casilla, un metro. Se levanta por trozos de 12 × 12 con lo que quien juega conoce (Terreno.gd): primero lo cercano y
# sin gastar más que unos milisegundos por cuadro. En cada trozo los suelos son una malla, las paredes y los techos otra, los muebles un lote
# de cubos y los dibujos planos otro. Las puertas van sueltas porque se mueven. La luz de todos está en Claridad.gdshaderinc.
const Terreno=preload("res://Terreno.gd")
const LADO=12
const VISTA=46.         # metros a la redonda que se tienen levantados
const TECHO=Terreno.TECHO
const PUERTA=Terreno.PUERTA
const HUELGO=.002       # las piezas vecinas se pisan esto, para que no asome el fondo entre ellas
const SUELOS="uv.fjamocbrnthpxesiz"
const PAREDES="ABCDEFGHwklqyNOP"
const MUEBLES="12lAHkB0DNXwqz"
const TENDIDOS="WT5VK6O"
const COLGADOS="Exg"
var j
var terreno
var lente=preload("res://Camara.gd").new()
var sol=DirectionalLight3D.new()
var trozos={}           # casilla de la rejilla: lo que hay levantado ahí
var sucios={}           # trozos por rehacer
var apagados={}         # trozos con la luz por calcular
var hojas={}            # puertas
var usados=0
var sprites=[]
var base=PlaneMesh.new()
var cubo=BoxMesh.new()
var malla_hoja
var obra=ShaderMaterial.new()
var alzado=ShaderMaterial.new()
var vidrio=ShaderMaterial.new()
var enseres=ShaderMaterial.new()
var portal=ShaderMaterial.new()
var dibujos=ShaderMaterial.new()
var capa_suelo:=PackedInt32Array()
var capa_pared:=PackedInt32Array()
var capa_objeto:=PackedInt32Array()
var capa_techo:=0
var capa_tapa:=0
var capa_tubo:=0
var capa_marco:=0
var foco:=PackedFloat32Array()      # hasta dónde alumbra cada letra de objeto; el suelo va en foco_suelo
var foco_suelo:=PackedFloat32Array()
var tono:=PackedColorArray()
var tono_suelo:=PackedColorArray()
var img_luz:Image
var tex_luz:ImageTexture
var img_visto:Image
var tex_visto:ImageTexture
var luz_nueva:=false
var visto_nuevo:=false
var asoman={}           # casillas recién descubiertas: aparecen poco a poco
var cerca=[]
var centro=null
var brisa:=0.0

func _ready():
 add_child(lente)
 sol.rotation_degrees=Vector3(-68,-35,0)
 sol.light_energy=1.
 sol.shadow_enabled=true
 sol.directional_shadow_mode=DirectionalLight3D.SHADOW_ORTHOGONAL
 add_child(sol)
 base.size=Vector2.ONE
 obra.shader=load("res://Obra.gdshader")
 alzado.shader=load("res://Alzado.gdshader")
 vidrio.shader=load("res://Vidrio.gdshader")
 dibujos.shader=load("res://Cartel.gdshader")
 enseres.shader=load("res://Mueble.gdshader")
 portal.shader=enseres.shader
 portal.set_shader_parameter("tinte",Color("b98cff"))

# ---------- lo que se pinta una vez ----------
# tablas: media/godot/piezas.json. Las capas salen por ahora del pixel art de la web, a 2 metros por imagen.
func preparar(juego,tablas):
 j=juego
 terreno=Terreno.new(tablas)
 lente.terreno=terreno
 var atlas=j.atlas.get_image()
 atlas.convert(Image.FORMAT_RGBA8)
 for l in [capa_suelo,capa_pared,capa_objeto]:
  l.resize(256)
  l.fill(-1)
 var capas:Array[Image]=[]
 for k in SUELOS:
  capa_suelo[k.unicode_at(0)]=capas.size()
  var m=Image.create(96,96,false,Image.FORMAT_RGBA8)
  for v in 4:m.blit_rect(atlas,Rect2i(j.piezas["t"+k+str(v)]),Vector2i(v%2*48,v/2*48))
  capas.append(m)
 # Sin construir: en la web se ve la imagen del nivel; aquí, concreto.
 capa_suelo[46]=capa_suelo[99]
 for k in PAREDES:
  capa_pared[k.unicode_at(0)]=capas.size()
  if es_placa(k.unicode_at(0)):
   capas.append(atlas.get_region(Rect2i(j.piezas["t"+k+"0"])))
   continue
  var m=Image.create(96,30,false,Image.FORMAT_RGBA8)
  for v in 2:
   var r=j.piezas["t"+k+str(v)]
   m.blit_rect(atlas,Rect2i(r.position.x,r.position.y+17,48,30),Vector2i(v*48,0))
  capas.append(m)
 capa_techo=capas.size()
 var t=Image.create(96,96,false,Image.FORMAT_RGBA8)
 t.fill(Color("cfc494"))
 for i in [0,48]:
  t.fill_rect(Rect2i(i,0,1,96),Color("a89c6c"))
  t.fill_rect(Rect2i(0,i,96,1),Color("a89c6c"))
 capas.append(t)
 for c in ["2b2233","fffbe0","8f8a72"]:
  var m=Image.create(4,4,false,Image.FORMAT_RGBA8)
  m.fill(Color(c))
  capas.append(m)
 capa_tapa=capa_techo+1
 capa_tubo=capa_techo+2
 capa_marco=capa_techo+3
 for m in capas:
  m.convert(Image.FORMAT_RGB8)
  m.resize(480,480,Image.INTERPOLATE_NEAREST)
  m.generate_mipmaps()
 var arte=Texture2DArray.new()
 arte.create_from_images(capas)
 obra.set_shader_parameter("capas",arte)
 alzado.set_shader_parameter("capas",arte)
 var planos:Array[Image]=[]
 for k in j.piezas:
  if k[0]!="p" or k.length()!=2:continue
  capa_objeto[k.unicode_at(1)]=planos.size()
  planos.append(atlas.get_region(Rect2i(j.piezas[k])))
 arte=Texture2DArray.new()
 arte.create_from_images(planos)
 dibujos.set_shader_parameter("capas",arte)
 for l in [foco,foco_suelo]:l.resize(256)
 for l in [tono,tono_suelo]:l.resize(256)
 for par in [[tablas.luces.objetos,foco,tono],[tablas.luces.suelos,foco_suelo,tono_suelo]]:
  for k in par[0]:
   par[1][k.unicode_at(0)]=5.5 if k=="L" else 3.5
   par[2][k.unicode_at(0)]=Color(par[0][k])
 malla_hoja=hoja_de_puerta()

# De la bisagra (x 0) al canto (x 1): se estira a lo ancho de cada puerta.
func hoja_de_puerta():
 var st=SurfaceTool.new()
 st.begin(Mesh.PRIMITIVE_TRIANGLES)
 var pon=func(c,x,y,z,sx,sy,sz):
  st.set_color(Color(c))
  var b=BoxMesh.new()
  b.size=Vector3(sx,sy,sz)
  var a=b.get_mesh_arrays()
  for i in a[Mesh.ARRAY_INDEX]:
   st.set_normal(a[Mesh.ARRAY_NORMAL][i])
   st.set_uv(Vector2.ZERO)
   st.add_vertex(a[Mesh.ARRAY_VERTEX][i]+Vector3(x,y,z))
 pon.call("9a6238",.5,1.025,0.,1.,2.05,.045)
 for y in [.55,1.47]:
  pon.call("7e4c2a",.5,y,0.,.68,.74 if y<1. else .8,.055)
  pon.call("a96f42",.5,y,0.,.56,.62 if y<1. else .68,.062)
 for z in [-.055,.055]:pon.call("e2b45c",.9,1.,z,.055,.06,.05)
 return st.commit()

# ---------- el plano ----------
# Devuelve true si es otro nivel.
func construir(plano,p:Vector2):
 var cambian=terreno.poner(plano)
 if cambian==null:
  for t in trozos.values():t.queue_free()
  for h in hojas.values():h.nodo.queue_free()
  trozos.clear()
  hojas.clear()
  sucios.clear()
  apagados.clear()
  asoman.clear()
  fallan={}
  cerca=[]
  img_luz=Image.create(terreno.cols,terreno.rows,false,Image.FORMAT_RGBA8)
  img_visto=Image.create(terreno.cols,terreno.rows,false,Image.FORMAT_RG8)
  var i=terreno.visto.find(Terreno.SI)
  while i>=0:
   img_visto.set_pixel(i%terreno.cols,i/terreno.cols,Color.RED)
   i=terreno.visto.find(Terreno.SI,i+1)
  tex_luz=ImageTexture.create_from_image(img_luz)
  tex_visto=ImageTexture.create_from_image(img_visto)
  RenderingServer.global_shader_parameter_set("mapa_luz",tex_luz)
  RenderingServer.global_shader_parameter_set("mapa_visto",tex_visto)
  llegar(p)
  return true
 for c in cambian:
  if terreno.conocida(c.x,c.y):
   if img_visto.get_pixel(c.x,c.y).r==0.:asoman[c]=0.
  else:
   asoman.erase(c)
   img_visto.set_pixel(c.x,c.y,Color.BLACK)
   visto_nuevo=true
  for d in [Vector2i(-1,-1),Vector2i(1,-1),Vector2i(-1,1),Vector2i(1,1)]:
   sucios[trozo_de(c+d)]=true
   apagados[trozo_de(c+d*6)]=true
 return false

func trozo_de(c):return Vector2i(floori(c.x/float(LADO)),floori(c.y/float(LADO)))

# Lo que se tiene delante al llegar se levanta de una vez; el resto, en los cuadros siguientes.
func llegar(p:Vector2):
 rodear(p)
 for c in cerca:
  if (Vector2(c)*LADO+Vector2(5.5,5.5)).distance_to(p)<19.:
   levantar(c)
   alumbrar(c)

func rodear(p:Vector2):
 var c=trozo_de(Vector2i(p.round()))
 if c==centro and cerca.size():return
 centro=c
 cerca=[]
 var r=ceili(VISTA/LADO)
 for y in range(-r,r+1):
  for x in range(-r,r+1):
   var k=c+Vector2i(x,y)
   if Vector2(x,y).length()<=r+.3 and k.x>=0 and k.y>=0 and k.x*LADO<terreno.cols and k.y*LADO<terreno.rows:cerca.append(k)
 cerca.sort_custom(func(a,b):return Vector2(a-c).length_squared()<Vector2(b-c).length_squared())
 for k in trozos.keys():
  var n=Vector2(k-c).length()
  if n>r+3.:
   for h in trozos[k].get_meta("puertas",[]):
    hojas[h].nodo.queue_free()
    hojas.erase(h)
   trozos[k].queue_free()
   trozos.erase(k)
  else:trozos[k].visible=n<=r+.3

# En cada cuadro. p: dónde está quien juega, en casillas.
func avanzar(p:Vector2,dt:float):
 rodear(p)
 var fin=Time.get_ticks_usec()+5000
 for c in cerca:
  if trozos.has(c) and not sucios.has(c):continue
  levantar(c)
  if Time.get_ticks_usec()>fin:break
 if Time.get_ticks_usec()<fin:
  for c in cerca:
   if not apagados.has(c):continue
   alumbrar(c)
   if Time.get_ticks_usec()>fin:break
 if asoman.size():
  visto_nuevo=true
  for c in asoman.keys():
   asoman[c]+=dt/.35
   img_visto.set_pixel(c.x,c.y,Color(minf(1.,asoman[c]),img_visto.get_pixel(c.x,c.y).g,0))
   if asoman[c]>=1.:asoman.erase(c)
 if luz_nueva:tex_luz.update(img_luz)
 if visto_nuevo:tex_visto.update(img_visto)
 luz_nueva=false
 visto_nuevo=false

# Las lámparas que fallan por un acontecimiento: casilla → true.
var fallan={}
func parpadean(luces):
 if luces.keys()==fallan.keys() or img_visto==null:return
 var toca={}
 for l in [fallan,luces]:
  for c in l:
   for y in range(c.y-5,c.y+6):
    for x in range(c.x-5,c.x+6):toca[Vector2i(x,y)]=0.
 for c in luces:
  for y in range(c.y-5,c.y+6):
   for x in range(c.x-5,c.x+6):
    var k=Vector2i(x,y)
    toca[k]=maxf(toca[k],1.-Vector2(k-c).length()/6.)
 fallan=luces.duplicate()
 for c in toca:
  if c.x>=0 and c.y>=0 and c.x<terreno.cols and c.y<terreno.rows:img_visto.set_pixel(c.x,c.y,Color(img_visto.get_pixel(c.x,c.y).r,minf(1.,toca[c]*1.6),0))
 visto_nuevo=true

# ---------- un trozo ----------
class Malla:
 var v:=PackedVector3Array()
 var n:=PackedVector3Array()
 var u:=PackedVector2Array()
 var c:=PackedColorArray()
 var i:=PackedInt32Array()
 # Cuatro esquinas en el sentido del reloj, vistas de frente.
 func cara(a:Vector3,b:Vector3,d:Vector3,e:Vector3,normal:Vector3,ua:Vector2,ub:Vector2,ud:Vector2,ue:Vector2,capa:int,clase:int):
  var k=v.size()
  var color=Color8(capa,clase*32,0)
  v.append(a);v.append(b);v.append(d);v.append(e)
  u.append(ua);u.append(ub);u.append(ud);u.append(ue)
  for q in 4:
   n.append(normal)
   c.append(color)
  i.append(k);i.append(k+1);i.append(k+2);i.append(k);i.append(k+2);i.append(k+3)
 # Un rectángulo tendido: mira hacia arriba o, si es un techo, hacia abajo.
 func plano(x0:float,x1:float,z0:float,z1:float,y:float,capa:int,clase:int,abajo:=false):
  var ua=Vector2(x0+.5,z0+.5)*.5
  var ub=Vector2(x1+.5,z0+.5)*.5
  var ud=Vector2(x1+.5,z1+.5)*.5
  var ue=Vector2(x0+.5,z1+.5)*.5
  if abajo:cara(Vector3(x0,y,z0),Vector3(x0,y,z1),Vector3(x1,y,z1),Vector3(x1,y,z0),Vector3.DOWN,ua,ue,ud,ub,capa,clase)
  else:cara(Vector3(x0,y,z0),Vector3(x1,y,z0),Vector3(x1,y,z1),Vector3(x0,y,z1),Vector3.UP,ua,ub,ud,ue,capa,clase)
 # Un dibujo entero en su rectángulo.
 func lamina(a:Vector3,b:Vector3,d:Vector3,e:Vector3,normal:Vector3,capa:int,clase:int):
  cara(a,b,d,e,normal,Vector2(0,0),Vector2(1,0),Vector2(1,1),Vector2(0,1),capa,clase)
 # Un tramo de pared entre a y b, de izquierda a derecha para quien la mira. alto: lo que mide su dibujo entero.
 func lienzo(a:Vector2,b:Vector2,y0:float,y1:float,alto:float,capa:int):
  var l=(b-a).normalized()
  # La u sigue al mapa: así el dibujo continúa de un tramo al siguiente.
  var u0=(a.dot(l)+.5*(l.x+l.y))*.5
  var u1=u0+a.distance_to(b)*.5
  cara(Vector3(a.x,y1,a.y),Vector3(b.x,y1,b.y),Vector3(b.x,y0,b.y),Vector3(a.x,y0,a.y),Vector3(-l.y,0,l.x),Vector2(u0,alto),Vector2(u1,alto),Vector2(u1,alto),Vector2(u0,alto),capa,2)
 func hecha():
  var a=[]
  a.resize(Mesh.ARRAY_MAX)
  a[Mesh.ARRAY_VERTEX]=v
  a[Mesh.ARRAY_NORMAL]=n
  a[Mesh.ARRAY_TEX_UV]=u
  a[Mesh.ARRAY_COLOR]=c
  a[Mesh.ARRAY_INDEX]=i
  var m=ArrayMesh.new()
  m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,a)
  return m

var cubos=[]
var tintes=[]
var planos=[]
var estampas=[]
func levantar(c:Vector2i):
 sucios.erase(c)
 var t=trozos.get(c)
 if t==null:
  t=Node3D.new()
  t.position=Vector3(c.x*LADO,0,c.y*LADO)
  add_child(t)
  trozos[c]=t
  apagados[c]=true
 for n in t.get_children():
  t.remove_child(n)
  n.queue_free()
 var suelo=Malla.new()
 var alto=Malla.new()
 var cristal=Malla.new()
 cubos.clear()
 tintes.clear()
 planos.clear()
 estampas.clear()
 var x0=c.x*LADO
 var y0=c.y*LADO
 var puertas=[]
 # Letra de cada casilla del trozo y de las que lo rodean, y qué es: 0 sin conocer, 1 abierta, 2 maciza.
 var w=LADO+2
 var s:=PackedByteArray()
 s.resize(w*w)
 var o:=PackedByteArray()
 o.resize(w*w)
 var q:=PackedByteArray()
 q.resize(w*w)
 var hay=false
 for y in w:
  for x in w:
   var k:int=terreno.que(x0+x-1,y0+y-1)
   if k&Terreno.CONOCIDA==0:continue
   hay=true
   var i:int=(y0+y-1)*terreno.cols+x0+x-1
   var n=y*w+x
   s[n]=terreno.suelos[i]
   o[n]=terreno.objetos[i]
   q[n]=2 if k&Terreno.PARED and s[n]!=103 and s[n]!=121 else 1
 if hay:
  # Suelo y techo, por tiras de la misma pieza.
  for y in range(1,LADO+1):
   var x=1
   while x<=LADO:
    var n=y*w+x
    if q[n]==0:
     x+=1
     continue
    var x1=x
    if q[n]==2:
     if es_placa(s[n]):
      # Desde arriba, la placa de un edificio se lee sobre su pared cortada.
      alto.lamina(Vector3(x-1.5,TECHO,y-1.5),Vector3(x-.5,TECHO,y-1.5),Vector3(x-.5,TECHO,y-.5),Vector3(x-1.5,TECHO,y-.5),Vector3.UP,capa_pared[s[n]],2)
      x+=1
      continue
     while x1<LADO and q[n+x1-x+1]==2 and not es_placa(s[n+x1-x+1]):x1+=1
     alto.plano(x-1.5,x1-.5,y-1.5,y-.5,TECHO,capa_tapa,2)
     x=x1+1
     continue
    var l=piso(s,q,n,w)
    var techo=con_techo(s[n])
    while x1<LADO and q[n+x1-x+1]==1 and piso(s,q,n+x1-x+1,w)==l and con_techo(s[n+x1-x+1])==techo:x1+=1
    suelo.plano(x-1.5-HUELGO,x1-.5+HUELGO,y-1.5-HUELGO,y-.5+HUELGO,0.,capa_suelo[l],0)
    if techo:alto.plano(x-1.5-HUELGO,x1-.5+HUELGO,y-1.5-HUELGO,y-.5+HUELGO,TECHO,capa_techo,1,true)
    x=x1+1
  # Paredes: cada cara la pone la casilla abierta que la mira, también por tiras.
  for d in [Vector2i(0,-1),Vector2i(0,1),Vector2i(-1,0),Vector2i(1,0)]:
   var dn:int=d.y*w+d.x
   var paso:int=1 if d.x==0 else w      # por dónde sigue la tira
   for fila in range(1,LADO+1):
    var k=1
    while k<=LADO:
     var n=fila*w+k if d.x==0 else k*w+fila
     var l=muro(s,q,n,dn,w)
     if l==0:
      k+=1
      continue
     var k1=k
     while k1<LADO and muro(s,q,n+(k1-k+1)*paso,dn,w)==l:k1+=1
     # De izquierda a derecha para quien la mira.
     var a=Vector2(k-1.5,fila-1+d.y*.5) if d.x==0 else Vector2(fila-1+d.x*.5,k-1.5)
     var b=Vector2(k1-.5,fila-1+d.y*.5) if d.x==0 else Vector2(fila-1+d.x*.5,k1-.5)
     if d.y>0 or d.x<0:
      var z=a
      a=b
      b=z
     var letra=l&255
     if l&256:alto.lienzo(a,b,PUERTA,TECHO+.02,TECHO,capa_pared[letra])
     elif letra==121:alto.lienzo(a,b,-.02,Terreno.MAMPARA,Terreno.MAMPARA,capa_pared[letra])
     else:alto.lienzo(a,b,-.02,TECHO+.02,TECHO,capa_pared[letra])
     k=k1+1
  # Lo que hay en cada casilla.
  for y in range(1,LADO+1):
   for x in range(1,LADO+1):
    var n=y*w+x
    var p=Vector2(x-1,y-1)
    if q[n]==2 and es_placa(s[n]):placa(alto,q,s[n],n,w,p)
    if q[n]!=1:continue
    match s[n]:
     100:
      alto.plano(p.x-.5-HUELGO,p.x+.5+HUELGO,p.y-.5-HUELGO,p.y+.5+HUELGO,PUERTA,capa_pared[119],2,true)
      puertas.append(umbral(Vector2i(x0+x-1,y0+y-1),p,false))
     103:ventana(cristal,s,q,n,w,p)
     121:alto.plano(p.x-.5,p.x+.5,p.y-.5,p.y+.5,Terreno.MAMPARA,capa_tapa,2)
    if o[n]!=46:objeto(char(o[n]),p,Vector2i(x0+x-1,y0+y-1),alto,puertas)
 for par in [[suelo,obra],[alto,alzado],[cristal,vidrio]]:
  if par[0].v.is_empty():continue
  var m=MeshInstance3D.new()
  m.mesh=par[0].hecha()
  m.material_override=par[1]
  m.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  t.add_child(m)
 if cubos.size():t.add_child(lote(cubo,enseres,cubos,tintes,false))
 if planos.size():t.add_child(lote(base,dibujos,planos,estampas,true))
 for h in t.get_meta("puertas",[]):
  if h not in puertas and hojas.has(h):
   hojas[h].nodo.queue_free()
   hojas.erase(h)
 t.set_meta("puertas",puertas)

func lote(malla,material,sitios,datos,propios):
 var m=MultiMesh.new()
 m.transform_format=MultiMesh.TRANSFORM_3D
 m.use_colors=not propios
 m.use_custom_data=propios
 m.mesh=malla
 m.instance_count=sitios.size()
 for i in sitios.size():
  m.set_instance_transform(i,sitios[i])
  if propios:m.set_instance_custom_data(i,datos[i])
  else:m.set_instance_color(i,datos[i])
 var n=MultiMeshInstance3D.new()
 n.multimesh=m
 n.material_override=material
 n.custom_aabb=AABB(Vector3(-1.5,-.1,-1.5),Vector3(LADO+2,TECHO+.6,LADO+2))
 if propios:n.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 return n

# Las placas de los edificios (A a H) son un tramo de su pared con el rótulo colgado, por cada lado desde el que se ve.
func es_placa(l:int)->bool:return l>=65 and l<=72
func placa(alto,q,l,n,w,p):
 for d in [Vector2(0,1),Vector2(1,0),Vector2(0,-1),Vector2(-1,0)]:
  if q[n+int(d.y)*w+int(d.x)]!=1:continue
  var c=p+d*.52
  var a=c-Vector2(d.y,-d.x)*.43
  var b=c+Vector2(d.y,-d.x)*.43
  alto.lamina(Vector3(a.x,2.3,a.y),Vector3(b.x,2.3,b.y),Vector3(b.x,1.44,b.y),Vector3(a.x,1.44,a.y),Vector3(d.x,0,d.y),capa_pared[l],4)

func con_techo(l:int)->bool:return l!=100 and l not in [110,116,104,112,120]

# Bajo una puerta, un cristal o una mampara sigue el suelo de al lado.
func piso(s:PackedByteArray,q:PackedByteArray,n:int,w:int)->int:
 var l=s[n]
 if l!=100 and l!=103 and l!=121:return l
 for d in [1,-1,w,-w]:
  var m=n+d
  if m<0 or m>=s.size() or q[m]!=1:continue
  var k=s[m]
  if k!=100 and k!=103 and k!=121:return k
 return 97

# Qué pared ve la casilla n hacia d: su letra, 0 si no hay, y con 256 si es el paño que va encima de una puerta.
func muro(s:PackedByteArray,q:PackedByteArray,n:int,d:int,w:int)->int:
 if q[n]!=1:return 0
 var m=n+d
 if q[m]==2:
  if not es_placa(s[m]):return s[m]
  for k in [m+1,m-1,m+w,m-w]:
   if k>=0 and k<q.size() and q[k]==2 and not es_placa(s[k]):return s[k]
  return 113
 if q[m]==0 or s[n]==121:return 0
 if s[m]==121:return 121
 if s[m]!=100 or s[n]==100:return 0
 # La pared que sigue a los lados de la puerta, saltando su pareja.
 var l=1 if absi(d)==w else w
 for k in [m+l,m-l,m+2*l,m-2*l]:
  if k>=0 and k<q.size() and q[k]==2:return s[k]|256
 return 0

# El cristal va por el medio de su casilla, en la dirección de sus vecinos.
func ventana(cristal,s,q,n,w,p):
 var une=func(m):return q[m]==2 or s[m]==103
 var x=une.call(n-1) or une.call(n+1)
 var z=une.call(n-w) or une.call(n+w)
 if x or not z:cristal.lienzo(p-Vector2(.5,0),p+Vector2(.5,0),0.,TECHO,TECHO,0)
 if z:cristal.lienzo(p-Vector2(0,.5),p+Vector2(0,.5),0.,TECHO,TECHO,0)

func bloque(p,color,x,y,z,sx,sy,sz,cortado=false):
 cubos.append(Transform3D(Basis.from_scale(Vector3(sx,sy,sz)),Vector3(p.x+x,y,p.y+z)))
 # Los marcos de las puertas se cortan desde arriba igual que las paredes.
 tintes.append(Color(Color(color),.5 if cortado else 1.))

# Un dibujo de la web: tendido en el suelo o sobre una mesa, o de pie y mirando a la cámara.
func dibujo(p,k,y=.012,de_pie=0.,lado=1.):
 var i=capa_objeto[k.unicode_at(0)]
 if i<0:return
 planos.append(Transform3D(Basis.from_scale(Vector3(lado,1,lado)),Vector3(p.x,y,p.y)))
 estampas.append(Color(i,de_pie,0,0))

func objeto(k,p,casilla,alto,puertas):
 match k:
  "L":
   alto.plano(p.x-.62,p.x+.62,p.y-.32,p.y+.32,TECHO-.008,capa_marco,1,true)
   alto.plano(p.x-.56,p.x+.56,p.y-.26,p.y+.26,TECHO-.016,capa_tubo,3,true)
  "C","R","h":
   var capa=capa_pared[119 if k=="C" else 107]
   for d in [Vector2(0,1),Vector2(1,0),Vector2(0,-1),Vector2(-1,0)]:
    var l=Vector2(d.y,-d.x)*.34
    alto.lienzo(p+d*.34-l,p+d*.34+l,-.02,TECHO+.02,TECHO,capa)
   alto.plano(p.x-.34,p.x+.34,p.y-.34,p.y+.34,TECHO,capa_tapa,2)
   if k=="h":
    for i in 4:bloque(p,"e0b13a" if i%2 else "26232b",0,.12+i*.2,0,.7,.2,.7)
  "J":puertas.append(umbral(casilla,p,true))
  "s":
   # El sello ocupa 3 × 3 y se dibuja una vez, desde la casilla del medio.
   var medio=true
   for d in [Vector2i(-1,-1),Vector2i(1,-1),Vector2i(-1,1),Vector2i(1,1)]:medio=medio and terreno.objeto(casilla.x+d.x,casilla.y+d.y)=="s"
   if medio:dibujo(p,"s",.014,0.,3.)
  "6":
   dibujo(p,"6")
   # Se unen los agujeros vecinos.
   for d in [Vector2i(1,0),Vector2i(0,1),Vector2i(-1,0),Vector2i(0,-1)]:
    if terreno.objeto(casilla.x+d.x,casilla.y+d.y)=="6":bloque(p,"0b0814",d.x*.27,.008,d.y*.27,.56,.012,.56)
  _:
   if k in MUEBLES:mueble(p,k)
   elif k in TENDIDOS:dibujo(p,k)
   else:dibujo(p,k,1.6 if k in COLGADOS else .9 if k=="I" else .0,1.)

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
   dibujo(p,k,alto+.009)

# ---------- puertas ----------
# c: su casilla. p: la misma dentro del trozo. Devuelve c.
func umbral(c:Vector2i,p:Vector2,es_portal:bool):
 var tope=func(d):return terreno.es_pared(c.x+d.x,c.y+d.y) or terreno.suelo(c.x+d.x,c.y+d.y)=="d"
 var otra=func(d):return terreno.objeto(c.x+d.x,c.y+d.y)=="J" if es_portal else terreno.suelo(c.x+d.x,c.y+d.y)=="d"
 # A lo largo: la hoja va de norte a sur y se cruza de este a oeste.
 var a_lo_largo=tope.call(Vector2i(0,-1)) and tope.call(Vector2i(0,1)) and not (tope.call(Vector2i(-1,0)) and tope.call(Vector2i(1,0)))
 if es_portal:
  var v=otra.call(Vector2i(0,-1)) or otra.call(Vector2i(0,1))
  var h=otra.call(Vector2i(-1,0)) or otra.call(Vector2i(1,0))
  if v!=h:a_lo_largo=v
 var eje=Vector2i(0,1) if a_lo_largo else Vector2i(1,0)
 var antes=otra.call(-eje)
 var despues=otra.call(eje)
 # Dos puertas seguidas son una de dos hojas: cada una gira en su lado y no hay marco en medio.
 var doble=antes!=despues
 var signo=-1 if antes and not despues else 1
 var marco="3d2360" if es_portal else "5a3720"
 var e=Vector2(eje)
 for lado in [-1,1]:
  if doble and lado==signo:continue
  var q=e*lado*.47
  bloque(p,marco,q.x,PUERTA*.5,q.y,.2 if a_lo_largo else .06,PUERTA,.06 if a_lo_largo else .2,true)
 bloque(p,marco,0,PUERTA-.02,0,.2 if a_lo_largo else 1.,.06,1. if a_lo_largo else .2,true)
 if es_portal:bloque(p,"bf96ff",0,.006,0,.1 if a_lo_largo else .94,.012,.94 if a_lo_largo else .1)
 var nodo=hojas[c].nodo if hojas.has(c) else null
 if nodo==null:
  nodo=MeshInstance3D.new()
  nodo.mesh=malla_hoja
  add_child(nodo)
 nodo.material_override=portal if es_portal else enseres
 var giro=(-PI*.5 if a_lo_largo else 0.)+(PI if signo<0 else 0.)
 var g=hojas[c] if hojas.has(c) else {"abre":0.,"hacia":1.}
 hojas[c]={"nodo":nodo,"par":c+eje*signo if doble else c,"bisagra":Vector2(c)-e*signo*.44,"giro":giro,"ancho":.93 if doble else .88,"abre":g.abre,"hacia":g.hacia}
 colgar(hojas[c])
 return c

func colgar(h):
 h.nodo.position=Vector3(h.bisagra.x,0,h.bisagra.y)
 h.nodo.rotation.y=h.giro+h.hacia*1.5*smoothstep(0.,1.,h.abre)
 # Desde arriba baja a la altura de las paredes cortadas.
 h.nodo.scale=Vector3(h.ancho,lerpf(1.,.52,lente.modo),1.)

# Se abren cuando alguien se acerca, hacia el otro lado, y siguen abiertas mientras la cámara mire por ellas.
func girar(dt:float):
 var yo=j.visual/j.T
 var ojo=Vector2(lente.position.x,lente.position.z)
 var pasan=[yo]
 for t in j.estado.actores:
  if t.get("clase") in ["npc","player","enemy","ally"]:pasan.append(j.posiciones.get(t.id,Vector2(t.x,t.y)*j.T)/j.T)
 for c in hojas:
  var h=hojas[c]
  var p=Vector2(c)
  if h.abre==0. and p.distance_squared_to(yo)>(260. if lente.modo==0. else 900.):continue
  var medio=(p+Vector2(h.par))*.5
  var quien=null
  for q in pasan:
   if q.distance_squared_to(medio)<2.1:
    quien=q
    break
  var abre=quien!=null or h.abre>0. and lente.modo<.5 and Geometry2D.get_closest_point_to_segment(medio,yo,ojo).distance_squared_to(medio)<.8
  if quien!=null and h.abre==0.:
   h.hacia=-1. if (quien-medio).dot(Vector2(-sin(h.giro),-cos(h.giro)))>0. else 1.
   if not c<h.par:j.audio.sonar("puerta",-p.distance_to(yo)*1.4)
  h.abre=move_toward(h.abre,1. if abre else 0.,dt*(3.4 if abre else 2.2))
  colgar(h)

# ---------- luz ----------
# Cuánto alumbran las lámparas cada casilla del trozo, y en el alfa lo macizo que es.
func alumbrar(c:Vector2i):
 apagados.erase(c)
 var cols:int=terreno.cols
 var rows:int=terreno.rows
 var x0=c.x*LADO
 var y0=c.y*LADO
 var x1=mini(x0+LADO,cols)
 var y1=mini(y0+LADO,rows)
 if x0<0 or y0<0 or x1<=x0 or y1<=y0:return
 var luz:=PackedVector3Array()
 luz.resize(LADO*LADO)
 var marca:PackedByteArray=terreno.marca
 for y in range(maxi(0,y0-5),mini(rows,y1+5)):
  for x in range(maxi(0,x0-5),mini(cols,x1+5)):
   var i=y*cols+x
   if marca[i]&Terreno.CONOCIDA==0:continue
   var f=foco[terreno.objetos[i]]
   var color=tono[terreno.objetos[i]]
   if f==0.:
    f=foco_suelo[terreno.suelos[i]]
    if f==0.:continue
    color=tono_suelo[terreno.suelos[i]]
   var fuerza=Vector3(color.r,color.g,color.b)
   var r=int(f)
   for b in range(maxi(y0,y-r),mini(y1,y+r+1)):
    for a in range(maxi(x0,x-r),mini(x1,x+r+1)):
     var d=float((a-x)*(a-x)+(b-y)*(b-y))/(f*f)
     if d>=1. or marca[b*cols+a]&Terreno.CONOCIDA==0 or not terreno.ve(x,y,a,b):continue
     luz[(b-y0)*LADO+a-x0]+=fuerza*(1.-d)*(1.-d)
 for y in range(y0,y1):
  for x in range(x0,x1):
   var q=marca[y*cols+x]
   if q&Terreno.CONOCIDA==0:continue
   var l=luz[(y-y0)*LADO+x-x0]
   var solido=q&Terreno.OPACA!=0
   # La pared recibe la mitad: así no se cuela del otro lado.
   if solido:l*=.5
   img_luz.set_pixel(x,y,Color(minf(1.,l.x),minf(1.,l.y),minf(1.,l.z),1. if solido else .4 if q&Terreno.FIRME else 0.))
 luz_nueva=true

# En cada cuadro: el círculo de quien juega, la visita, el corte de las paredes y de dónde les da la luz a los personajes.
func iluminar(p:Vector2,radio:float,total:float,otro:Vector2,brillo:float,quieto:bool,dt:float):
 var pon=RenderingServer.global_shader_parameter_set
 pon.call("claro",Vector4(p.x,p.y,radio,total))
 pon.call("visita",Vector4(otro.x,otro.y,brillo,0. if quieto else 1.))
 pon.call("ojo",Vector4(smoothstep(0.,1.,lente.modo),lente.corte(),terreno.cols,terreno.rows))
 brisa=lerp_angle(brisa,lente.rotation.y,1.-exp(-6.*dt))
 var d=Vector3(cos(brisa),0,-sin(brisa))*-.565+Vector3.UP*.73+Vector3(sin(brisa),0,cos(brisa))*.384
 pon.call("luz_gente",Vector4(d.x,d.y,d.z,lente.roce))
 sol.directional_shadow_max_distance=lerpf(16.,40.,lente.modo)

# ---------- puntos ----------
func punto(p,y=0.):return Vector3(p.x,y,p.y)

# Casilla del suelo bajo un punto de la pantalla. INF si ahí no hay suelo.
func mapa(pixel):
 var r=lente.project_ray_origin(pixel)
 var d=lente.project_ray_normal(pixel)
 if d.y>-.01:return Vector2.INF
 var v=r-d*r.y/d.y
 return Vector2(v.x,v.z)

func pantalla(p,alto=0.):return lente.unproject_position(punto(p)+lente.crece*alto)
func a_la_vista(p):return not lente.is_position_behind(punto(p,.5))

# ---------- figuras planas ----------
func inicio(dt):
 girar(dt)
 usados=0
 cajas_usadas=0

# Una instancia por caja a la vista. Se reutilizan igual que las figuras del plano.
var cajas=[]
var cajas_usadas:=0
var cajas_marcadas={}
func caja_carton(p,abierta):
 var malla=preload("res://Objeto3D.gd").carton(abierta)
 if not malla:return false
 if cajas_usadas==cajas.size():
  var n=MeshInstance3D.new()
  add_child(n)
  cajas.append(n)
 var caja=cajas[cajas_usadas]
 cajas_usadas+=1
 if caja.mesh!=malla:caja.mesh=malla
 caja.position=punto(p/48.,efecto.get("salto",0.)/48.)
 # La tinta dorada no debe pasar de la caja señalada a las otras.
 if efecto.get("contorno",0.)>0.:
  if not cajas_marcadas.has(abierta):
   var mat=malla.surface_get_material(0).duplicate()
   mat.next_pass=mat.next_pass.duplicate()
   mat.next_pass.set_shader_parameter("contorno",.9)
   cajas_marcadas[abierta]=mat
  caja.material_override=cajas_marcadas[abierta]
 else:caja.material_override=null
 caja.show()
 return true

# Lo que Lobby.gd marca en la figura que va a dibujar: destello de golpe y contorno del objetivo.
var efecto={}
var figura_shader=preload("res://Figura.gdshader")
func sprite(tex,p,tam,rect=Rect2(),tinte=Color.WHITE):
 if usados==sprites.size():
  var a=Sprite3D.new()
  a.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST
  a.extra_cull_margin=1.
  a.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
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
 m.set_shader_parameter("pies",p/48.)
 s.rotation=Vector3.ZERO
 usados+=1
 s.show()
 s.texture=tex
 s.region_enabled=rect.has_area()
 if s.region_enabled:s.region_rect=rect
 var medida=rect.size if rect.has_area() else tex.get_size()
 s.pixel_size=1./48.
 s.scale=Vector3(tam.x/medida.x,tam.y/medida.y,1)
 s.position=punto(p/48.,efecto.get("salto",0.)/48.)+lente.crece*tam.y*.44/48.
 s.modulate=tinte
 return s

func fin():
 for i in range(usados,sprites.size()):sprites[i].hide()
 for i in range(cajas_usadas,cajas.size()):cajas[i].hide()

# Sombra de contacto: siempre tendida en el suelo.
func huella(textura,p,diametro):
 var s=sprite(textura,p,Vector2(48,34)*diametro)
 s.material_override=null
 s.rotation.x=-PI/2.
 s.position=punto(p/48.,.028)

# Casillas a las que se puede ir en un turno.
var destinos
var claves=[]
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
  var p=Vector2(int(ids[i])%cols,int(ids[i]/cols))
  m.set_instance_transform(i,Transform3D(Basis.IDENTITY,punto(p,.042)))
