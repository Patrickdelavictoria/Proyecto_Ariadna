extends TextureRect
# Solo se dibuja al abrir o al girar. La lista conserva los iconos originales.
var vista=SubViewport.new()
var centro=Node3D.new()
var camara=Camera3D.new()
var base=Basis.IDENTITY
var arrastre=false

func preparar(id,mesh):
 expand_mode=TextureRect.EXPAND_IGNORE_SIZE
 stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
 custom_minimum_size=Vector2(0,210)
 mouse_default_cursor_shape=Control.CURSOR_DRAG
 mouse_filter=Control.MOUSE_FILTER_PASS
 texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR
 vista.size=Vector2i(960,420)
 vista.transparent_bg=true
 vista.own_world_3d=true
 vista.msaa_3d=Viewport.MSAA_4X
 add_child(vista)
 vista.add_child(centro)
 # Como los retratos de Gente3D, aparte de la niebla y las luces del mapa.
 centro.position.y=-1000.
 var objeto=MeshInstance3D.new()
 objeto.mesh=mesh
 var caja=mesh.get_aabb()
 objeto.position=-caja.get_center()
 centro.add_child(objeto)
 vista.add_child(camara)
 camara.position=centro.position+Vector3(0,0,4)
 camara.set_orthogonal(caja.size.length()*1.04,.1,8.)
 base=Basis.from_euler(Vector3(.25,.47,.09))
 if id in [13,51]:base=Basis.from_euler(Vector3(-.14,.27,-.78))
 elif id in [61,62]:base=Basis.from_euler(Vector3(.25,.43,-.06))
 elif id in [58,82]:base=Basis.from_euler(Vector3(.22,.39,-.1))
 textura_inicial()
 texture=vista.get_texture()

func textura_inicial():
 centro.basis=base
 vista.render_target_update_mode=SubViewport.UPDATE_ONCE

func _gui_input(e):
 if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT:
  arrastre=e.pressed
  if e.double_click:textura_inicial()
  accept_event()
 elif (e is InputEventMouseMotion and arrastre) or e is InputEventScreenDrag:
  var delta=e.relative*.014
  centro.basis=(Basis(Vector3.UP,delta.x)*Basis(Vector3.RIGHT,delta.y)*centro.basis).orthonormalized()
  vista.render_target_update_mode=SubViewport.UPDATE_ONCE
  accept_event()
