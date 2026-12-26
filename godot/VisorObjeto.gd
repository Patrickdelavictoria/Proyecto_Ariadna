extends TextureRect
# Solo se vuelve a dibujar al girar, salvo el micelio vivo de la espada.
var vista=SubViewport.new()
var centro=Node3D.new()
var camara=Camera3D.new()
var base=Basis.IDENTITY
var arrastre=false
var animado=false
var quieto:Callable

func preparar(id,mesh,reducir=Callable(),medida=Vector2i(960,420)):
 quieto=reducir
 var micelio=id==preload("res://Objeto3D.gd").MICELUNARA
 animado=micelio and not reducido()
 set_process(micelio and quieto.is_valid())
 expand_mode=TextureRect.EXPAND_IGNORE_SIZE
 stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
 custom_minimum_size=Vector2(0,210)
 mouse_default_cursor_shape=Control.CURSOR_DRAG
 mouse_filter=Control.MOUSE_FILTER_PASS
 texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR
 vista.size=medida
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
 base=pose(id,caja)
 textura_inicial()
 texture=vista.get_texture()

# Lo largo y fino (una espada, una lanza) se enseña en diagonal para que quepa grande.
static func pose(id,caja):
 if id in [61,62]:return Basis.from_euler(Vector3(.25,.43,-.06))
 if id in [58,82]:return Basis.from_euler(Vector3(.22,.39,-.1))
 if id in [13,51] or caja.size.y>2.4*maxf(caja.size.x,caja.size.z):return Basis.from_euler(Vector3(-.14,.27,-.78))
 return Basis.from_euler(Vector3(.25,.47,.09))

func reducido():
 return quieto.is_valid() and quieto.call()

# F9 también funciona con la mochila ya abierta.
func _process(_dt):
 var activo=not reducido()
 if animado!=activo:
  animado=activo
  refrescar()

func refrescar():
 vista.render_target_update_mode=SubViewport.UPDATE_WHEN_VISIBLE if animado else SubViewport.UPDATE_ONCE

func textura_inicial():
 centro.basis=base
 refrescar()

func _gui_input(e):
 if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT:
  arrastre=e.pressed
  if e.double_click:textura_inicial()
  accept_event()
 elif (e is InputEventMouseMotion and arrastre) or e is InputEventScreenDrag:
  var delta=e.relative*.014
  centro.basis=(Basis(Vector3.UP,delta.x)*Basis(Vector3.RIGHT,delta.y)*centro.basis).orthonormalized()
  refrescar()
  accept_event()
