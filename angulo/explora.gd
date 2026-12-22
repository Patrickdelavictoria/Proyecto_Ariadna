# Desde angulo con las dependencias de Ariadna instaladas: node plano.mjs y godot --script explora.gd. Salida en user://
extends SceneTree
var scene=Node3D.new()
var cam=Camera3D.new()
var atlas=Image.load_from_file("res://atlas.png")
var m=JSON.parse_string(FileAccess.get_file_as_string("res://map.json"))
var mats={}
var paredes=[]
var actores=[]
var suelo=PlaneMesh.new()
func _initialize():
 root.add_child(scene)
 scene.add_child(cam)
 var env=Environment.new()
 env.background_mode=Environment.BG_COLOR
 env.background_color=Color("100e15")
 env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
 env.ambient_light_color=Color("a08798")
 env.ambient_light_energy=.19
 cam.environment=env
 suelo.size=Vector2.ONE
 call_deferred("prueba")

func mat(c):
 if mats.has(c):return mats[c]
 var a=StandardMaterial3D.new()
 if c.begins_with("#"):
  a.albedo_color=Color(c)
  if c=="#fff6bf" or c=="#f9b755":
   a.emission_enabled=true
   a.emission=Color(c)
   a.emission_energy_multiplier=1.2
 else:
  var i=m.keys.find(c)
  a.albedo_texture=ImageTexture.create_from_image(atlas.get_region(Rect2i(i%16*48,int(i/16)*48,48,48)))
  a.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST
 mats[c]=a
 return a
func poner(mesh,p,c,padre=scene):
 var g=MeshInstance3D.new()
 g.mesh=mesh
 g.material_override=mat(c)
 padre.add_child(g)
 g.position=p
 return g
func bloque(p,s,c,padre=scene):
 var b=BoxMesh.new()
 b.size=s
 return poner(b,p,c,padre)
func luz(p,v,r):
 var a=OmniLight3D.new()
 scene.add_child(a)
 a.position=p
 a.light_color=Color("ffe4af")
 a.light_energy=v
 a.omni_range=r
 a.omni_attenuation=.72
func actor(k,p,h,f):
 var a=Sprite3D.new()
 a.texture=ImageTexture.create_from_image(Image.load_from_file("res://../media/chibi/"+k+".png"))
 a.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST
 a.hframes=3
 a.vframes=4
 a.frame=f
 a.pixel_size=h/48
 a.billboard=BaseMaterial3D.BILLBOARD_ENABLED
 a.shaded=false
 scene.add_child(a)
 a.position=p
 actores.append([a,p,h])
 var b=CylinderMesh.new()
 b.top_radius=h*.24
 b.bottom_radius=b.top_radius
 b.height=.006
 poner(b,p+Vector3.UP*.013,"#372430").scale.z=.53
func prueba():
 for x in range(-16,17):
  for z in range(-16,17):
   var i=(z+115)*300+150+x
   var k=m.tiles[i]
   var p=Vector3(x,0,z)
   var prop=m.props[i]
   if k=="w":
    var g=Node3D.new()
    scene.add_child(g)
    g.position=p
    paredes.append(g)
    bloque(Vector3(0,1.15,0),Vector3(1,2.3,1),"#c6a463",g)
    bloque(Vector3(0,.11,0),Vector3(1.03,.22,1.03),"#513638",g)
    bloque(Vector3(0,.29,0),Vector3(1.01,.045,1.01),"#e9c382",g)
    bloque(Vector3(0,2.27,0),Vector3(1.025,.13,1.025),"#74513b",g)
    bloque(Vector3(0,2.37,0),Vector3(1.01,.08,1.01),"#342437",g)
    for j in [-.375,-.125,.125,.375]:
     bloque(Vector3(j,1.25,0),Vector3(.028,1.88,1.008),"#a07a44",g)
     bloque(Vector3(0,1.25,j),Vector3(1.008,1.88,.028),"#a07a44",g)
   else:
    poner(suelo,p,"t"+k+str(posmod(i*17+x*z,4)))
   if prop=="L" and p.length()<10:luz(p+Vector3.UP*2.7,1.15,5.5)
   if prop=="O":
    bloque(p+Vector3.UP*.04,Vector3(.64,.08,.64),"#412837")
    for lado in [-1,1]:
     var flecha=bloque(p+Vector3(.12*lado,.09,0),Vector3(.085,.03,.34),"#f9b755")
     flecha.rotation.y=lado*.82
   if k=="w" and m.tiles[i+300]!="w" and x%4==0:
    bloque(p+Vector3(0,1.91,.53),Vector3(.89,.18,.15),"#654330")
    bloque(p+Vector3(0,1.91,.62),Vector3(.76,.09,.07),"#fff6bf")
    luz(p+Vector3(0,1.8,1),.88,3.1)
 luz(Vector3(0,2,0),.72,5)
 actor("dranx/cuerpo",Vector3.ZERO,1.65,1)
 var j=0
 for v in [Vector2(-1.15,-1.63),Vector2(-1.8,-.92),Vector2(-1.44,-.25),Vector2(-2.34,-.21),Vector2(-2.24,-1.72)]:
  actor("combate/enemigo_21_hoja",Vector3(v.x,0,v.y),.64,6+j%3)
  j+=1
 var sombra=DirectionalLight3D.new()
 scene.add_child(sombra)
 sombra.rotation_degrees=Vector3(-57,-35,0)
 sombra.light_color=Color("ffeac9")
 sombra.light_energy=.16
 sombra.shadow_enabled=true
 for n in [0,1]:
  var rad=deg_to_rad(49 if n==0 else 57)
  var yaw=deg_to_rad(40 if n==0 else 10)
  var dir=Vector3(sin(yaw)*cos(rad),sin(rad),cos(yaw)*cos(rad))
  var centro=Vector3(0,.46,0)
  cam.position=centro+dir*17
  cam.look_at(centro)
  if n==0:cam.set_orthogonal(9,.1,70)
  else:cam.set_perspective(30,.1,70)
  for g in paredes:g.scale.y=.23 if g.position.dot(dir)>1 else 1.
  for a in actores:a[0].position=a[1]+cam.global_basis.y*a[2]*.45
  await create_timer(.55).timeout
  await RenderingServer.frame_post_draw
  root.get_texture().get_image().save_png("user://"+["Ariadna-Diagonal","Ariadna-Exploracion"][n]+".png")
 quit()
