extends SceneTree
# godot --headless --path godot --script ../test/objetos-3d.gd
const O=preload("res://Objeto3D.gd")
const P=preload("res://Personaje3D.gd")
const PanelJuego=preload("res://Panel.gd")
const Visor=preload("res://VisorObjeto.gd")

func _initialize():
 probar.call_deferred()

# Las listas que se desplazan traen también sus propias imágenes.
func visores(panel):return panel.find_children("*","TextureRect",true,false).filter(func(x):return x is Visor)

func probar():
 for id in O.ARMAS+O.LECTURA+[O.ESCUDO]:
  var m=O.cargar(id)
  assert(m!=null and m==O.cargar(id) and m.get_aabb().size.z>0)
 # Tiene modelo todo objeto con archivo, sea su id un número o una palabra. Lo que no es un id no llega al disco.
 assert(O.cargar(0)==null and O.cargar(-3)==null and O.cargar(13.5)==null and O.cargar("tenis_no_paso_nada")==null)
 for raro in ["","caja-carton","../3d/alice","13.glb","a b",null,[13]]:assert(O.clave(raro)=="" and O.cargar(raro)==null)
 assert(O.cargar(90)!=null and O.cargar("90")==O.cargar(90.0) and O.cargar("apple")!=null and O.cargar("caramelo_AGI")!=null)
 var carpeta=ProjectSettings.globalize_path("res://../media/items/3d").simplify_path()
 var modelos=0
 for f in DirAccess.get_files_at(carpeta):
  if not f.ends_with(".glb") or f.begins_with("caja-carton"):continue
  var m=O.cargar(f.get_basename())
  assert(m!=null and m.get_aabb().size.length()>.01,f)
  modelos+=1
 assert(modelos>=130)
 # Lo largo se enseña en diagonal, como las espadas.
 assert(Visor.pose(0,O.cargar(97).get_aabb())==Visor.pose(13,O.cargar(13).get_aabb()))
 assert(Visor.pose(0,O.cargar(90).get_aabb())!=Visor.pose(13,O.cargar(13).get_aabb()))
 var escenario=preload("res://Escenario.gd").new()
 root.add_child(escenario)
 var cerrada=O.carton(false)
 var abierta=O.carton(true)
 assert(cerrada and abierta and cerrada!=abierta)
 for caja in [abierta,cerrada]:
  var limites=caja.get_aabb()
  assert(is_zero_approx(limites.position.y))
  assert(limites.position.x>=-.5 and limites.end.x<=.5 and limites.position.z>=-.5 and limites.end.z<=.5)
 escenario.efecto={"contorno":.9}
 assert(escenario.caja_carton(Vector2(48,96),false))
 escenario.efecto={}
 assert(escenario.caja_carton(Vector2(96,96),false))
 var a=escenario.cajas[0]
 var b=escenario.cajas[1]
 assert(a.position==Vector3(1,0,2) and a.mesh==cerrada and a.material_override)
 assert(b.mesh==cerrada and b.material_override==null)
 escenario.cajas_usadas=0
 assert(escenario.caja_carton(Vector2(48,96),true))
 escenario.fin()
 assert(a.mesh==abierta and a.material_override==null and not b.visible)
 escenario.cajas_usadas=0
 escenario.fin()
 assert(not a.visible)
 escenario.free()
 var inv=[{"id":13.0,"uid":"a","nombre":"Papel","cant":1,"slot":"mano"},{"id":58,"uid":"b","nombre":"Escudo","cant":1,"slot":"secundaria"}]
 var d={"tipo":"Mochila","inv":inv,"equip":{"mano1":"b","mano2":"a"},"rev":2,"dinero":0,"raza":null,"razas":[],"offer":[]}
 assert(O.manos(d)==[58,13])
 var panel=PanelJuego.new()
 root.add_child(panel)
 var ajuste={"reducir":true}
 panel.quieto=func():return ajuste.reducir
 panel.mostrar(d)
 assert(visores(panel).size()==1)
 var visor=visores(panel)[0]
 var e=InputEventScreenDrag.new()
 e.relative=Vector2(17,-11)
 visor._gui_input(e)
 assert(visor.centro.basis!=visor.base)
 visor.textura_inicial()
 assert(visor.centro.basis==visor.base)
 d.inv=[{"id":51.0,"uid":"m","nombre":"Micelunara","cant":1}]
 panel.mostrar(d)
 visor=visores(panel)[0]
 assert(not visor.animado)
 ajuste.reducir=false
 await process_frame
 await process_frame
 assert(visor.animado and visor.vista.render_target_update_mode==SubViewport.UPDATE_WHEN_VISIBLE)
 ajuste.reducir=true
 await process_frame
 await process_frame
 assert(not visor.animado)
 d.inv=[{"id":"tenis_no_paso_nada","uid":"z","nombre":"Tenis","cant":1,"img":"/media/items/tenis-no-paso-nada.webp"}]
 panel.mostrar(d)
 assert(visores(panel).is_empty())
 d.inv=[{"id":"bag","uid":"y","nombre":"Mochila","cant":1,"img":"/media/items/bag.webp"}]
 panel.mostrar(d)
 assert(visores(panel).size()==1)
 panel.free()
 var dir=ProjectSettings.globalize_path("res://../media/3d").simplify_path()
 var cuantos=0
 for f in DirAccess.get_files_at(dir):
  if not f.ends_with(".glb"):continue
  var n=P.new()
  root.add_child(n)
  assert(n.poner(dir.path_join(f)))
  n.equipar([58.0,13.0])
  assert(n.soportes.size()==2)
  assert(n.soportes[0].bone_name=="mano_izq" and n.soportes[1].bone_name=="mano_der")
  var copia=n.soportes[0]
  n.equipar([58,13])
  assert(n.soportes[0]==copia)
  n.marcar(.4,.2)
  for pareja in [[51,58],[61,62],[13,13]]:
   n.equipar(pareja)
   assert(n.soportes.size()==2)
   for clip in ["reposo","caminar","correr","golpe"]:
    n.anim.play(clip)
    n.anim.advance(n.anim.current_animation_length*.4)
    await process_frame
    for s in n.soportes:
     var pieza=s.get_child(0)
     assert(s.bone_idx>=0 and pieza.global_transform.is_finite())
     assert(is_equal_approx(pieza.basis.determinant(),1.0))
     assert(s.global_transform.is_equal_approx(n.esqueleto.global_transform*n.esqueleto.get_bone_global_pose(s.bone_idx)))
  n.equipar([28,82])
  assert(n.soportes.is_empty())
  n.equipar([13,0])
  assert(n.soportes.size()==1)
  n.equipar([])
  assert(n.soportes.is_empty())
  n.free()
  cuantos+=1
 for n in P.escenas.values():n.free()
 P.escenas.clear()
 assert(cuantos>0)
 print("OK · Objetos 3D (",modelos," modelos), mochila, dos manos y cuatro movimientos en ",cuantos," personajes")
 quit()
