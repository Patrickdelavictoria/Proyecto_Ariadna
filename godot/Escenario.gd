extends Node3D
# El nivel en 3D: una casilla, un metro. Se levanta por trozos de 12 × 12 con lo que quien juega conoce (Terreno.gd): primero lo cercano y
# sin gastar más que unos milisegundos por cuadro. En cada trozo los suelos son una malla, las paredes y los techos otra, los muebles van en
# lotes por modelo (Piezas.gd) y lo que aún no lo tiene, en uno de cubos y otro de dibujos planos. Las puertas van sueltas porque se mueven.
# La luz de todos está en Claridad.gdshaderinc.
const Terreno=preload("res://Terreno.gd")
const Piezas=preload("res://Piezas.gd")
const LADO=12
const VISTA=46.         # metros a la redonda que se tienen levantados
const PUERTA=Terreno.PUERTA
const MAMPARA=Terreno.MAMPARA
const HUELGO=.002       # las piezas vecinas se pisan esto, para que no asome el fondo entre ellas
const SUELOS="uv.fjamocbrnthpxesiz"
const PAREDES="wklqyNOP"
# Las imágenes de media/3d/superficies. Las demás letras siguen con el pixel art de la web.
const SUELO={"a":"alfombra","m":"humeda","e":"salida","j":"neblina","u":"ciruela","s":"tablones","f":"ruta","o":"oficina","v":"terracota","i":"mojado","c":"concreto","b":"azulejo","z":"damero"}
const PARED={"w":"papel","q":"ladrillo","k":"concreto","l":"azulejo","y":"mampara"}
const METRICA=256       # en el número de una capa: su imagen cubre dos metros
const MUEBLES="lwq"
const TENDIDOS="WT5VK6O"
const COLGADOS="Exg"
var j
var terreno
var piezas=Piezas.new()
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
var obra=ShaderMaterial.new()
var alzado=ShaderMaterial.new()
var vidrio=ShaderMaterial.new()
var enseres=ShaderMaterial.new()
var dibujos=ShaderMaterial.new()
var hoyo=ShaderMaterial.new()
var capa_suelo:=PackedInt32Array()
var capa_pared:=PackedInt32Array()
var capa_objeto:=PackedInt32Array()
var capa_techo:=0
var capa_nave:=0
var capa_zocalo:=0
var capa_cornisa:=0
var capa_tapa:=0
var capa_perfil:=0
var foco:=PackedFloat32Array()      # hasta dónde alumbra cada letra de objeto; el suelo va en foco_suelo
var foco_suelo:=PackedFloat32Array()
var tono:=PackedColorArray()
var tono_suelo:=PackedColorArray()
var img_luz:Image
var tex_luz:ImageTexture
var img_visto:Image
var tex_visto:ImageTexture
var charcos:=false      # en el Nivel 0 la moqueta húmeda son manchas sobre la alfombra de al lado; en los demás, un suelo como otro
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
 hoyo.shader=load("res://Agujero.gdshader")

# ---------- lo que se pinta una vez ----------
# tablas: media/godot/piezas.json. Cada capa cubre 2 × 2 metros.
func preparar(juego,tablas):
 j=juego
 terreno=Terreno.new(tablas)
 lente.terreno=terreno
 piezas.terreno=terreno
 Piezas.abrir()
 var atlas=j.atlas.get_image()
 atlas.convert(Image.FORMAT_RGBA8)
 for l in [capa_suelo,capa_pared,capa_objeto]:
  l.resize(256)
  l.fill(-1)
 var capas:Array[Image]=[]
 var dir=ProjectSettings.globalize_path("res://../media/3d/superficies").simplify_path()
 var imagen=func(n):
  capas.append(Image.load_from_file(dir.path_join(n+".jpg")))
  return capas.size()-1|METRICA
 for k in SUELOS:
  if SUELO.has(k):
   capa_suelo[k.unicode_at(0)]=imagen.call("suelo-"+SUELO[k])
   continue
  capa_suelo[k.unicode_at(0)]=capas.size()
  var m=Image.create(96,96,false,Image.FORMAT_RGBA8)
  for v in 4:m.blit_rect(atlas,Rect2i(j.piezas["t"+k+str(v)]),Vector2i(v%2*48,v/2*48))
  capas.append(m)
 # Sin construir: en la web se ve la imagen del nivel; aquí, concreto.
 capa_suelo[46]=capa_suelo[99]
 for k in PAREDES:
  if PARED.has(k):
   capa_pared[k.unicode_at(0)]=imagen.call("pared-"+PARED[k])
   continue
  capa_pared[k.unicode_at(0)]=capas.size()
  var m=Image.create(96,30,false,Image.FORMAT_RGBA8)
  for v in 2:
   var r=j.piezas["t"+k+str(v)]
   m.blit_rect(atlas,Rect2i(r.position.x,r.position.y+17,48,30),Vector2i(v*48,0))
  capas.append(m)
 capa_techo=imagen.call("techo-paneles")
 capa_nave=imagen.call("techo-nave")
 capa_zocalo=imagen.call("moldura-madera")
 capa_cornisa=imagen.call("moldura-techo")
 capa_tapa=capas.size()
 capa_perfil=capa_tapa+1
 for c in ["2b2233","9aa0ac"]:
  var m=Image.create(4,4,false,Image.FORMAT_RGBA8)
  m.fill(Color(c))
  capas.append(m)
 for m in capas:
  m.convert(Image.FORMAT_RGB8)
  if m.get_width()!=512:m.resize(512,512,Image.INTERPOLATE_NEAREST)
  m.generate_mipmaps()
 var arte=Texture2DArray.new()
 arte.create_from_images(capas)
 obra.set_shader_parameter("capas",arte)
 obra.set_shader_parameter("encharcado",float(capa_suelo[105]&255))
 alzado.set_shader_parameter("capas",arte)
 var sucio=Image.load_from_file(dir.path_join("manchas.jpg"))
 sucio.generate_mipmaps()
 sucio=ImageTexture.create_from_image(sucio)
 obra.set_shader_parameter("manchas",sucio)
 alzado.set_shader_parameter("manchas",sucio)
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

# ---------- el plano ----------
# Devuelve true si es otro nivel.
func construir(plano,p:Vector2,lobby:bool):
 terreno.lobby=lobby and int(plano.cols)==300 and int(plano.rows)==300
 var cambian=terreno.poner(plano)
 charcos=lobby
 if cambian==null or cambian.size():piezas.olvidar()
 if cambian==null:
  for t in trozos.values():t.queue_free()
  for h in hojas.values():h.nodo.queue_free()
  trozos.clear()
  hojas.clear()
  terreno.cerradas.clear()
  sucios.clear()
  apagados.clear()
  asoman.clear()
  fallan={}
  cerca=[]
  img_luz=Image.create(terreno.cols,terreno.rows,false,Image.FORMAT_RGBA8)
  img_visto=Image.create(terreno.cols,terreno.rows,false,Image.FORMAT_RGB8)
  var i=terreno.visto.find(Terreno.SI)
  while i>=0:
   anotar(Vector2i(i%terreno.cols,i/terreno.cols),1.,0.)
   i=terreno.visto.find(Terreno.SI,i+1)
  tex_luz=ImageTexture.create_from_image(img_luz)
  tex_visto=ImageTexture.create_from_image(img_visto)
  RenderingServer.global_shader_parameter_set("mapa_luz",tex_luz)
  RenderingServer.global_shader_parameter_set("mapa_visto",tex_visto)
  llegar(p)
  return true
 for c in cambian:
  if terreno.conocida(c.x,c.y):
   var antes=img_visto.get_pixel(c.x,c.y)
   if antes.r==0.:asoman[c]=0.
   else:anotar(c,antes.r,antes.g)
  else:
   asoman.erase(c)
   anotar(c,0.,0.)
   visto_nuevo=true
  # Lo que ocupa varias casillas lo pone la primera, que puede estar en otro trozo.
  var n=3 if terreno.objeto(c.x,c.y) in "sGp" else 1
  for d in [Vector2i(-1,-1),Vector2i(1,-1),Vector2i(-1,1),Vector2i(1,1)]:
   sucios[trozo_de(c+d*n)]=true
   apagados[trozo_de(c+d*6)]=true
 return false

# Lo que leen los shaders de cada casilla: en rojo, si se conoce; en verde, cuánto falla su luz; en azul, si la alfombra está mojada.
func anotar(c,rojo,verde):
 img_visto.set_pixel(c.x,c.y,Color(rojo,verde,1. if charcos and terreno.suelos[c.y*terreno.cols+c.x]==109 else 0.))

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
   for h in trozos[k].get_meta("puertas",[]):quitar_hoja(h)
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
 # Más lejos, la línea de tinta mide menos que un punto de la pantalla.
 var trazo=15. if lente.modo>0. else 7.
 for c in cerca:
  var t=trozos.get(c)
  if t!=null:t.get_meta("tinta").visible=Rect2(Vector2(c*LADO),Vector2(LADO,LADO)).grow(trazo).has_point(p)
 if asoman.size():
  visto_nuevo=true
  for c in asoman.keys():
   asoman[c]+=dt/.35
   anotar(c,minf(1.,asoman[c]),img_visto.get_pixel(c.x,c.y).g)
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
  if c.x>=0 and c.y>=0 and c.x<terreno.cols and c.y<terreno.rows:anotar(c,img_visto.get_pixel(c.x,c.y).r,minf(1.,toca[c]*1.6))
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
  var color=Color8(capa&255,clase*32,255 if capa&METRICA else 0)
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
 # Un listón pegado a ese mismo tramo: su frente y el canto que queda a la vista, el de arriba o el de abajo. Sobra por los lados para que
 # dos se encuentren en las esquinas.
 func liston(a:Vector2,b:Vector2,y0:float,y1:float,fondo:float,capa:int,arriba:=true):
  var l=(b-a).normalized()
  var f=Vector2(-l.y,l.x)*fondo
  var u0=(a.dot(l)+.5*(l.x+l.y))*.5
  var u1=u0+a.distance_to(b)*.5
  a-=l*fondo
  b+=l*fondo
  var p=a+f
  var q=b+f
  cara(Vector3(p.x,y1,p.y),Vector3(q.x,y1,q.y),Vector3(q.x,y0,q.y),Vector3(p.x,y0,p.y),Vector3(-l.y,0,l.x),Vector2(u0,0),Vector2(u1,0),Vector2(u1,1),Vector2(u0,1),capa,4)
  if arriba:cara(Vector3(a.x,y1,a.y),Vector3(b.x,y1,b.y),Vector3(q.x,y1,q.y),Vector3(p.x,y1,p.y),Vector3.UP,Vector2(u0,.02),Vector2(u1,.02),Vector2(u1,.08),Vector2(u0,.08),capa,4)
  else:cara(Vector3(p.x,y0,p.y),Vector3(q.x,y0,q.y),Vector3(b.x,y0,b.y),Vector3(a.x,y0,a.y),Vector3.DOWN,Vector2(u0,.98),Vector2(u1,.98),Vector2(u1,.9),Vector2(u0,.9),capa,4)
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
var hoyos=[]
var orillas=[]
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
 hoyos.clear()
 orillas.clear()
 var x0=c.x*LADO
 var y0=c.y*LADO
 var puertas=[]
 # Letra de cada casilla del trozo y de las que lo rodean, y qué es: 0 sin conocer, 1 abierta, 2 maciza. De las abiertas, su techo.
 var w=LADO+2
 var s:=PackedByteArray()
 s.resize(w*w)
 var o:=PackedByteArray()
 o.resize(w*w)
 var q:=PackedByteArray()
 q.resize(w*w)
 var h:=PackedFloat32Array()
 h.resize(w*w)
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
   if q[n]==1:h[n]=terreno.alto(x0+x-1,y0+y-1)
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
     while x1<LADO and q[n+x1-x+1]==2:x1+=1
     alto.plano(x-1.5,x1-.5,y-1.5,y-.5,Terreno.ALTO,capa_tapa,2)
     x=x1+1
     continue
    var l=piso(s,q,n,w)
    while x1<LADO and q[n+x1-x+1]==1 and piso(s,q,n+x1-x+1,w)==l:x1+=1
    suelo.plano(x-1.5-HUELGO,x1-.5+HUELGO,y-1.5-HUELGO,y-.5+HUELGO,0.,capa_suelo[l],0)
    x=x1+1
   x=1
   while x<=LADO:
    var n=y*w+x
    if q[n]!=1 or not con_techo(s[n]):
     x+=1
     continue
    var l=techo_de(s[n],h[n])
    var x1=x
    while x1<LADO and q[n+x1-x+1]==1 and h[n+x1-x+1]==h[n] and con_techo(s[n+x1-x+1]) and techo_de(s[n+x1-x+1],h[n])==l:x1+=1
    alto.plano(x-1.5-HUELGO,x1-.5+HUELGO,y-1.5-HUELGO,y-.5+HUELGO,h[n],l,5 if l==capa_nave else 1,true)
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
     var y0_=0.
     if l==0:
      # El escalón entre dos techos de distinta altura.
      if q[n]!=1 or q[n+dn]!=1 or h[n+dn]>=h[n] or s[n+dn]==100 or s[n]==100 or not con_techo(s[n]) or not con_techo(s[n+dn]):
       k+=1
       continue
      y0_=h[n+dn]
     var k1=k
     if l:
      while k1<LADO and muro(s,q,n+(k1-k+1)*paso,dn,w)==l and h[n+(k1-k+1)*paso]==h[n]:k1+=1
     # De izquierda a derecha para quien la mira.
     var a=Vector2(k-1.5,fila-1+d.y*.5) if d.x==0 else Vector2(fila-1+d.x*.5,k-1.5)
     var b=Vector2(k1-.5,fila-1+d.y*.5) if d.x==0 else Vector2(fila-1+d.x*.5,k1-.5)
     if d.y>0 or d.x<0:
      var z=a
      a=b
      b=z
     var letra=l&255 if l else 113 if es_nave(h[n]) else 119
     var tope=h[n]
     alto.lienzo(a,b,PUERTA if l&256 else y0_ if l==0 else -.02,tope+.02,tope,capa_pared[letra])
     if letra==119:alto.liston(a,b,tope-.10,tope,.035,capa_cornisa,false)
     if l and l<256 and letra in [119,113]:alto.liston(a,b,0.,.13,.028,capa_zocalo)
     k=k1+1
  # Lo que hay en cada casilla.
  for y in range(1,LADO+1):
   for x in range(1,LADO+1):
    var n=y*w+x
    var p=Vector2(x-1,y-1)
    if q[n]==2 and es_placa(s[n]):placa(q,s[n],n,w,p)
    if q[n]!=1:continue
    match s[n]:
     100:
      alto.plano(p.x-.5-HUELGO,p.x+.5+HUELGO,p.y-.5-HUELGO,p.y+.5+HUELGO,PUERTA,capa_pared[119],2,true)
      puertas.append(umbral(Vector2i(x0+x-1,y0+y-1),p,false))
     103:ventana(cristal,s,q,n,w,p,h[n])
     121:mampara(alto,s,q,n,w,p)
    if o[n]!=46:objeto(char(o[n]),p,Vector2i(x0+x-1,y0+y-1),alto,puertas,h[n])
 for par in [[suelo,obra],[alto,alzado],[cristal,vidrio]]:
  if par[0].v.is_empty():continue
  var m=MeshInstance3D.new()
  m.mesh=par[0].hecha()
  m.material_override=par[1]
  m.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  t.add_child(m)
 if cubos.size():t.add_child(lote(cubo,enseres,cubos,tintes,false))
 if planos.size():t.add_child(lote(base,dibujos,planos,estampas,true))
 if hoyos.size():t.add_child(lote(base,hoyo,hoyos,orillas,true))
 piezas.lotes(t)
 for k in t.get_meta("puertas",[]):
  if k not in puertas:quitar_hoja(k)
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
 n.custom_aabb=AABB(Vector3(-1.5,-.1,-1.5),Vector3(LADO+2,Terreno.ALTO+.6,LADO+2))
 if propios:n.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 return n

# Las placas de los edificios (A a H) son un tramo de su pared con el rótulo colgado, por cada lado desde el que se ve.
func es_placa(l:int)->bool:return l>=65 and l<=72
func placa(q,l,n,w,p):
 var nombre="placa-"+char(l+32)
 for d in Piezas.CUATRO:
  if q[n+d.y*w+d.x]==1:piezas.una(nombre,p+Vector2(d),Piezas.giro(d))
 # Desde arriba se lee tendida sobre su pared cortada. Hasta que baja con la cámara, esta copia queda dentro del muro.
 piezas.acostada(nombre,p)

func con_techo(l:int)->bool:return l!=100 and l not in [110,116,104,112,120]
# Las alturas vienen de una lista de decimales cortos: 4,4 ya no es exactamente 4,4.
func es_nave(alto:float)->bool:return alto>Terreno.ALTO-.1
func techo_de(l:int,alto:float)->int:return capa_pared[107] if l==99 else capa_nave if es_nave(alto) else capa_techo

# Bajo una puerta, un cristal o una mampara sigue el suelo de al lado. Una «w» abierta está detrás de un mostrador (Terreno._marca).
func piso(s:PackedByteArray,q:PackedByteArray,n:int,w:int)->int:
 if propio(s[n]):return s[n]
 for d in [1,-1,w,-w,2,-2,2*w,-2*w]:
  var m=n+d
  if m>=0 and m<s.size() and q[m]==1 and propio(s[m]):return s[m]
 return 97
func propio(l:int)->bool:return l!=100 and l!=103 and l!=121 and l!=119 and not (charcos and l==109)

# Qué pared ve la casilla n hacia d: su letra, 0 si no hay, y con 256 si es el paño que va encima de una puerta.
func muro(s:PackedByteArray,q:PackedByteArray,n:int,d:int,w:int)->int:
 if q[n]!=1:return 0
 var m=n+d
 if q[m]==2:
  if not es_placa(s[m]):return s[m]
  for k in [m+1,m-1,m+w,m-w]:
   if k>=0 and k<q.size() and q[k]==2 and not es_placa(s[k]):return s[k]
  return 113
 if q[m]==0 or s[m]!=100 or s[n]==100:return 0
 # La pared que sigue a los lados de la puerta, saltando su pareja.
 var l=1 if absi(d)==w else w
 for k in [m+l,m-l,m+2*l,m-2*l]:
  if k>=0 and k<q.size() and q[k]==2:return s[k]|256
 return 0

# El cristal va por el medio de su casilla, en la dirección de sus vecinos.
func ventana(cristal,s,q,n,w,p,alto):
 var une=func(m):return q[m]==2 or s[m]==103
 var x=une.call(n-1) or une.call(n+1)
 var z=une.call(n-w) or une.call(n+w)
 if x or not z:cristal.lienzo(p-Vector2(.5,0),p+Vector2(.5,0),0.,alto,alto,0)
 if z:cristal.lienzo(p-Vector2(0,.5),p+Vector2(0,.5),0.,alto,alto,0)

# Una mampara es un panel delgado del centro de su casilla a cada vecina con la que sigue, con un perfil de metal arriba y abajo.
func mampara(alto,s,q,n,w,p):
 var lados=[]
 for d in Piezas.CUATRO:
  var m=n+d.y*w+d.x
  if q[m]==2 or q[m]==1 and s[m] in [103,121]:lados.append(d)
 if lados.is_empty():lados=[Vector2i(1,0),Vector2i(-1,0)]
 var g=.045
 for d in lados:
  # Dos brazos enfrentados son un solo tramo recto.
  var recto=lados.has(-d)
  if recto and (d.x<0 or d.y<0):continue
  var e=Vector2(d)
  var a=p-e*(.5 if recto else g)
  var b=p+e*.5
  var o=Vector2(-e.y,e.x)*g
  for t in [[a+o,b+o],[b-o,a-o]]:
   alto.lienzo(t[0],t[1],0.,MAMPARA,MAMPARA,capa_pared[121])
   alto.liston(t[0],t[1],MAMPARA-.05,MAMPARA,.012,capa_perfil)
   alto.liston(t[0],t[1],0.,.06,.012,capa_perfil)
  alto.lienzo(a-o,a+o,0.,MAMPARA,MAMPARA,capa_perfil)
  var r=Rect2(a-o,Vector2.ZERO).expand(b+o).expand(a+o)
  alto.plano(r.position.x,r.end.x,r.position.y,r.end.y,MAMPARA,capa_perfil,2)

func bloque(p,color,x,y,z,sx,sy,sz):
 cubos.append(Transform3D(Basis.from_scale(Vector3(sx,sy,sz)),Vector3(p.x+x,y,p.y+z)))
 tintes.append(Color(color))

# Un dibujo de la web: tendido en el suelo o sobre una mesa, o de pie y mirando a la cámara.
func dibujo(p,k,y=.012,de_pie=0.,lado=1.):
 var i=capa_objeto[k.unicode_at(0)]
 if i<0:return
 planos.append(Transform3D(Basis.from_scale(Vector3(lado,1,lado)),Vector3(p.x,y,p.y)))
 estampas.append(Color(i,de_pie,0,0))

func objeto(k,p,casilla,alto,puertas,tope):
 if piezas.poner(k,casilla,p):return
 match k:
  "C","h":
   var capa=capa_pared[119 if k=="C" else 107]
   for d in [Vector2(0,1),Vector2(1,0),Vector2(0,-1),Vector2(-1,0)]:
    var l=Vector2(d.y,-d.x)*.34
    alto.lienzo(p+d*.34-l,p+d*.34+l,-.02,tope+.02,tope,capa)
    if k=="C":
     alto.liston(p+d*.34-l,p+d*.34+l,0.,.13,.028,capa_zocalo)
     alto.liston(p+d*.34-l,p+d*.34+l,tope-.10,tope,.035,capa_cornisa,false)
   alto.plano(p.x-.34,p.x+.34,p.y-.34,p.y+.34,Terreno.ALTO,capa_tapa,2)
   if k=="h":
    for i in 4:bloque(p,"e0b13a" if i%2 else "26232b",0,.12+i*.2,0,.7,.2,.7)
  "J":puertas.append(umbral(casilla,p,true))
  "p":
   # El pabellón ocupa 3 × 3 y es uno solo.
   var t=piezas.medida(casilla,"p")
   if t!=Vector2i.ZERO:dibujo(p+Vector2(t-Vector2i.ONE)*.5,"p",.0,1.,maxi(t.x,t.y))
  "6":
   # Qué casillas de alrededor también son agujero: varias juntas forman uno solo.
   var junto=0
   for i in 8:
    var d=[Vector2i(0,-1),Vector2i(1,0),Vector2i(0,1),Vector2i(-1,0),Vector2i(1,-1),Vector2i(1,1),Vector2i(-1,1),Vector2i(-1,-1)][i]
    if terreno.objeto(casilla.x+d.x,casilla.y+d.y)=="6":junto|=1<<i
   hoyos.append(Transform3D(Basis.IDENTITY,Vector3(p.x,.006,p.y)))
   orillas.append(Color(junto,0,0,0))
  _:
   if k in MUEBLES:mueble(p,k)
   elif k in TENDIDOS:dibujo(p,k)
   else:dibujo(p,k,1.6 if k in COLGADOS else .0,1.)

# Lo que aún no tiene pieza: el gabinete del diner y dos mesas de trabajo.
func mueble(p,k):
 var borde="452333"
 if k=="l":
  bloque(p,borde,0,.11,0,.90,.22,.62)
  bloque(p,"278988",0,.49,-.29,.96,.56,.18)
  bloque(p,"e3c794",0,.7,-.19,.88,.026,.02)
  for s in [-1,1]:
   bloque(p,"278988",s*.19,.29,.04,.36,.17,.53)
   bloque(p,"278988",s*.42,.35,.02,.12,.32,.61)
  return
 for x in [-.32,.32]:
  for z in [-.2,.2]:bloque(p,borde,x,.29,z,.08,.58,.08)
 bloque(p,"83442c",0,.525,0,.82,.11,.62)
 bloque(p,"bc7944",0,.55,.31,.82,.035,.014)
 dibujo(p,k,.589)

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
 var e=Vector2(eje)
 var giro=(-PI*.5 if a_lo_largo else 0.)+(PI if signo<0 else 0.)
 piezas.una(("marco-portal" if es_portal else "marco")+("-medio" if doble else ""),p,giro)
 var nodo=hojas[c].nodo if hojas.has(c) else null
 if nodo==null:
  nodo=pieza_suelta()
 vestir_suelta(nodo,Piezas.modelo("portal" if es_portal else "puerta"),false)
 var g=hojas[c] if hojas.has(c) else {"abre":0.,"hacia":1.}
 hojas[c]={"nodo":nodo,"par":c+eje*signo if doble else c,"bisagra":Vector2(c)-e*signo*.44,"giro":giro,"ancho":.93 if doble else .88,"abre":g.abre,"hacia":g.hacia}
 colgar(hojas[c])
 return c

func quitar_hoja(c):
 if not hojas.has(c):return
 hojas[c].nodo.queue_free()
 hojas.erase(c)
 terreno.cerradas.erase(c)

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
  if h.abre<.3:terreno.cerradas[c]=true
  else:terreno.cerradas.erase(c)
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
 sueltas_usadas=0

# Una pieza con su línea de tinta, fuera de los lotes: las hojas de las puertas y lo que se abre o aparece en el mapa.
func pieza_suelta():
 var n=MeshInstance3D.new()
 var linea=MeshInstance3D.new()
 linea.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 n.add_child(linea)
 add_child(n)
 return n

func vestir_suelta(n,q,elegida):
 n.mesh=q.malla
 n.get_child(0).mesh=q.tinta
 n.get_child(0).material_override=q.dorada if elegida else q.linea

# Las que pone Lobby.gd en cada cuadro. giro: hacia dónde mira. Devuelve false si no existe esa pieza.
var sueltas=[]
var sueltas_usadas:=0
func suelta(nombre,p,giro):
 var q=Piezas.modelo(nombre)
 if q==null:return false
 if sueltas_usadas==sueltas.size():sueltas.append(pieza_suelta())
 var n=sueltas[sueltas_usadas]
 sueltas_usadas+=1
 vestir_suelta(n,q,efecto.get("contorno",0.)>0.)
 n.position=punto(p/48.,efecto.get("salto",0.)/48.)
 n.rotation.y=giro
 n.show()
 return true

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
 m.set_shader_parameter("velo",efecto.get("velo",0.0))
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
 for i in range(sueltas_usadas,sueltas.size()):sueltas[i].hide()

# Sombra de contacto: siempre tendida en el suelo.
func huella(textura,p,diametro):
 var s=sprite(textura,p,Vector2(48,34)*diametro)
 s.material_override=null
 s.rotation.x=-PI/2.
 s.position=punto(p/48.,.028)

# Lo que se marca en el suelo durante una pelea: a dónde se puede ir, a quién se alcanza, zonas y turno.
# Cada marca es [centro, lado en casillas, color, relleno], y las de después van encima. Lobby.gd pasa la misma lista hasta que cambia.
var tinta_suelo
var marcadas=[]
func marcar(lista):
 if is_same(lista,marcadas):return
 marcadas=lista
 if tinta_suelo==null:
  tinta_suelo=MultiMeshInstance3D.new()
  add_child(tinta_suelo)
  var m=MultiMesh.new()
  m.transform_format=MultiMesh.TRANSFORM_3D
  m.use_colors=true
  m.use_custom_data=true
  m.mesh=base
  tinta_suelo.multimesh=m
  var tinta=ShaderMaterial.new()
  tinta.render_priority=-8
  tinta.shader=preload("res://Casillas.gdshader")
  tinta_suelo.material_override=tinta
 var m=tinta_suelo.multimesh
 m.instance_count=lista.size()
 for i in lista.size():
  var x=lista[i]
  m.set_instance_transform(i,Transform3D(Basis.IDENTITY.scaled(Vector3(x[1],1.,x[1])),punto(x[0],.042)))
  m.set_instance_color(i,x[2])
  m.set_instance_custom_data(i,Color(x[1],x[3],0,0))

# La casilla que se tiene bajo el puntero, o null.
var encima=null:
 set(c):
  if c==encima:return
  encima=c
  if tinta_suelo:tinta_suelo.material_override.set_shader_parameter("encima",c if c!=null else Vector2(-99,-99))
