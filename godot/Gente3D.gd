extends Node3D
# Quién se ve en 3D. Basta con que exista media/3d/<nombre>.glb; quien no lo tenga se dibuja en 2D como siempre.
# Los modelos se hacen en arte3d/. El nombre del archivo es el de la ficha o el del NPC, como en media/npcs: «Shiro Lin» es shiro-lin.
const Personaje3D=preload("res://Personaje3D.gd")
const Objeto3D=preload("res://Objeto3D.gd")
const Mesa=preload("res://Mesa.gd")
const PLANO="user://figuras2d"
const RECUESTA=.349      # radianes que el cuerpo se inclina hacia la cámara cuando se ve desde arriba
# Lo que se oye en mitad de un gesto: en qué segundo y qué sonido de media/godot/sonidos.
const SUENA={"gesto_poste":[5.15,"poste-golpe"]}
var j
var archivos={}
var claves={}
var cuerpos={}
var activo:=true

func _init(juego):
 j=juego
 activo=not FileAccess.file_exists(PLANO) and not "--2d" in OS.get_cmdline_user_args()
 var dir=ProjectSettings.globalize_path("res://").path_join("../media/3d").simplify_path()
 for f in DirAccess.get_files_at(dir):
  if f.ends_with(".glb"):archivos[f.trim_suffix(".glb")]=dir.path_join(f)
 # Para probar en el juego un modelo que aún no se aprueba.
 if "--borradores" in OS.get_cmdline_user_args():
  var taller=dir.path_join("../../arte3d/personajes").simplify_path()
  for n in DirAccess.get_directories_at(taller):
   if FileAccess.file_exists(taller.path_join(n+"/.gitignore")):archivos[n]=taller.path_join(n+"/"+n+".glb")

func _ready():
 suavizar()

func _exit_tree():
 Personaje3D.soltar()

# Los bordes de los modelos se suavizan. En 2D no hace falta y se ahorra.
func suavizar():
 get_viewport().msaa_3d=Viewport.MSAA_4X if activo and archivos.size() else Viewport.MSAA_DISABLED

func cambiar():
 activo=not activo
 if activo:DirAccess.remove_absolute(ProjectSettings.globalize_path(PLANO))
 else:FileAccess.open(PLANO,FileAccess.WRITE).store_8(1)
 suavizar()

func tiene(nombre):
 if not claves.has(nombre):claves[nombre]=Mesa.apodo(nombre)
 return activo and archivos.has(claves[nombre])

func cuerpo(id):
 var n=cuerpos.get(id)
 return n if n!=null and n.visible else null

# p en píxeles del mapa. Devuelve false si a este personaje le toca su figura 2D.
func poner(id,nombre,p,rumbo,anda,calma,efecto={},caido=false,frente=null):
 if not tiene(nombre):return false
 var n=cuerpos.get(id)
 if n!=null and n.get_meta("nombre")!=nombre:
  n.queue_free()
  n=null
 if n==null:
  n=Personaje3D.new()
  n.calma=calma
  add_child(n)
  if not n.poner(archivos[claves[nombre]]):
   archivos.erase(claves[nombre])
   n.queue_free()
   return false
  n.set_meta("nombre",nombre)
  # Quien aparece ya está mirando hacia donde le toca.
  if frente==null:frente=atan2(rumbo.x,rumbo.y) if rumbo!=Vector2.ZERO else 0.
  n.meta=frente
  n.giro=frente
  cuerpos[id]=n
 if not n.visible or n.process_mode==PROCESS_MODE_DISABLED:
  n.antes=null
  n.process_mode=PROCESS_MODE_INHERIT
  n.show()
 n.calma=calma
 n.set_meta("cuadro",Engine.get_process_frames())
 # Lo propio sale de la ficha, al momento. Lo de los demás, de lo que la mesa dice que llevan.
 n.equipar(j.estado.get("manos",[]) if id=="yo" else Objeto3D.de_viste(efecto.get("viste",[])))
 n.vestir(efecto.get("viste",[]))
 n.marcar(efecto.get("destello",0.),efecto.get("contorno",0.),efecto.get("velo",0.))
 var tranquilo=not j.estado.get("pelea") and not j.cine.reducir and not j.habla_con(id)
 n.colocar(j.escenario.punto(p/j.T,efecto.get("salto",0.)/j.T),rumbo,anda,j.escenario.lente,get_process_delta_time(),RECUESTA*smoothstep(0.,1.,j.escenario.lente.modo),caido,tranquilo,16. if j.estado.get("pelea") else 11. if anda else 5.)
 escuchar(n,p)
 return true

# Suena cuando el movimiento pasa por su segundo, más bajo cuanto más lejos.
func escuchar(n,p):
 var s=SUENA.get(n.actual)
 var t=n.anim.current_animation_position if s!=null and n.anim.is_playing() else 0.
 if s!=null and t>=s[0] and n.get_meta("oido",0.)<s[0]:j.audio.sonar(s[1],-4.-p.distance_to(j.visual)/j.T)
 n.set_meta("oido",t)

# Las cinemáticas y la ficha se dibujan en plano. El personaje se retrata aparte, sin fondo, y se usa como una imagen viva.
var cabina
var estudio
var posa
var ojo
var pedido:=0
func retrato(nombre):
 if not tiene(nombre):return null
 pedido=Engine.get_process_frames()
 if cabina==null:
  cabina=SubViewport.new()
  cabina.size=Vector2i(640,640)
  cabina.transparent_bg=true
  cabina.own_world_3d=true
  cabina.msaa_3d=Viewport.MSAA_4X
  cabina.render_target_update_mode=SubViewport.UPDATE_ALWAYS
  add_child(cabina)
  # Muy por debajo del mapa: ahí la oscuridad del nivel no cuenta (noche en Claridad.gdshaderinc).
  estudio=Node3D.new()
  estudio.position.y=-1000.
  cabina.add_child(estudio)
  ojo=Camera3D.new()
  ojo.set_orthogonal(3.,.1,20)
  estudio.add_child(ojo)
  var sol=DirectionalLight3D.new()
  sol.rotation_degrees=Vector3(-57,-35,0)
  cabina.add_child(sol)
  posa=Personaje3D.new()
  estudio.add_child(posa)
  if not posa.poner(archivos[claves[nombre]]):return null
 return cabina.get_texture()

# u de 0 a 1: de pie, pierde el suelo y cae de espaldas, braceando.
func caer(u):
 var k=smoothstep(.04,.34,u)
 encuadrar(3.,.95)
 posa.hacer("correr" if k>0. else "reposo",.42 if k>0. else 1.)
 var giro=Basis(Vector3.BACK,.5*sin(u*6.)*k)*Basis(Vector3.RIGHT,-1.05*k)*Basis(Vector3.UP,.35*k)
 var centro=Vector3(0,posa.alto*.5,0)
 posa.transform=Transform3D(giro,centro-giro*centro)

func encuadrar(alto,centro):
 estudio.rotation.y=j.escenario.brisa      # la luz de los personajes gira con la cámara del juego
 ojo.size=alto
 ojo.position=Vector3(0,centro,6)

# De pie, llenando el retrato y con lo que lleva en las manos.
func posar(giro):
 encuadrar(posa.alto*1.14,posa.alto*.5)
 posa.hacer("reposo")
 posa.equipar(j.estado.get("manos",[]))
 posa.vestir(j.estado.get("viste"))
 posa.transform=Transform3D(Basis(Vector3.UP,giro),Vector3.ZERO)

# Quien no salió en este cuadro se esconde y deja de gastar.
func fin():
 if cabina and Engine.get_process_frames()-pedido>30:
  cabina.queue_free()
  cabina=null
 for n in cuerpos.values():
  if n.visible and n.get_meta("cuadro")!=Engine.get_process_frames():
   n.hide()
   n.process_mode=PROCESS_MODE_DISABLED

func gesto(id,clip):
 var n=cuerpo(id)
 if n and not n.tendido:n.hacer(clip)

func mirar(id,d):
 var n=cuerpo(id)
 if n and d!=Vector2.ZERO:n.meta=atan2(d.x,d.y)

func alto(id):
 var n=cuerpo(id)
 return n.alto if n else 1.75

# Punto de la pantalla justo encima de su cabeza (o del cuerpo, si está en el suelo), o null si no se ve en 3D.
func sobre(id):
 var n=cuerpo(id)
 return j.escenario.lente.unproject_position(n.position+(n.basis.y*(n.alto+.1)).lerp(Vector3.UP*.6,n.tendido)) if n else null
