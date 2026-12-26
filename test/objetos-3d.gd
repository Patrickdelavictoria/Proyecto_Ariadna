extends SceneTree
# godot --headless --path godot --script ../test/objetos-3d.gd
const O=preload("res://Objeto3D.gd")
const P=preload("res://Personaje3D.gd")
const PanelJuego=preload("res://Panel.gd")
const Visor=preload("res://VisorObjeto.gd")

func _initialize():
 probar.call_deferred()

func probar():
 for id in O.ARMAS+O.LECTURA+[O.ESCUDO]:
  var m=O.cargar(id)
  assert(m!=null and m==O.cargar(id) and m.get_aabb().size.z>0)
 assert(O.cargar(0)==null and O.cargar(63)==null)
 var inv=[{"id":13.0,"uid":"a","nombre":"Papel","cant":1,"slot":"mano"},{"id":58,"uid":"b","nombre":"Escudo","cant":1,"slot":"secundaria"}]
 var d={"tipo":"Mochila","inv":inv,"equip":{"mano1":"b","mano2":"a"},"rev":2}
 assert(O.manos(d)==[58,13])
 var panel=PanelJuego.new()
 root.add_child(panel)
 panel.quieto=func():return true
 panel.mostrar(d)
 var visor=panel.find_children("*","TextureRect",true,false)[0]
 assert(visor is Visor)
 var e=InputEventScreenDrag.new()
 e.relative=Vector2(17,-11)
 visor._gui_input(e)
 assert(visor.centro.basis!=visor.base)
 visor.textura_inicial()
 assert(visor.centro.basis==visor.base)
 d.inv=[{"id":"bag","uid":"z","nombre":"Mochila","cant":1,"img":"/media/items/bag.webp"}]
 panel.mostrar(d)
 assert(panel.find_children("*","TextureRect",true,false)[0] is TextureRect and not panel.find_children("*","TextureRect",true,false)[0] is Visor)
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
 print("OK · Objetos 3D, mochila, dos manos y cuatro movimientos en ",cuantos," personajes")
 quit()
