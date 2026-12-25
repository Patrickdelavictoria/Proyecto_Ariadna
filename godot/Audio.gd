extends Node
var muestras={}
var volumen=65
var silencio=false
var musica=AudioStreamPlayer.new()
var tema="lobby"

func _ready():
 add_child(musica)
 if FileAccess.file_exists("user://volumen"):
  volumen=clampi(FileAccess.open("user://volumen",FileAccess.READ).get_8(),0,100)
 ajustar(0)

# Sonidos horneados por godot/hornear.mjs con las recetas de public/sound.js.
func cargar_carpeta(dir):
 for archivo in DirAccess.get_files_at(dir):
  var k=archivo.get_basename()
  var s=null
  if archivo.ends_with(".ogg"):s=AudioStreamOggVorbis.load_from_file(dir+archivo)
  elif archivo.ends_with(".wav"):s=AudioStreamWAV.load_from_file(dir+archivo)
  if s==null:continue
  if k=="punto":k="."
  if k in ["lobby","batalla"]:
   if s is AudioStreamOggVorbis:s.loop=true
   else:
    s.loop_mode=AudioStreamWAV.LOOP_FORWARD
    s.loop_end=s.data.size()/2
  muestras[k]=s
 cambiar(tema)

func cambiar(nuevo):
 tema=nuevo
 if muestras.has(tema) and musica.stream!=muestras[tema]:
  musica.stream=muestras[tema]
  musica.volume_db=-5
  musica.play()

func ajustar(delta):
 volumen=clampi(volumen+delta,0,100)
 if delta:
  silencio=false
  FileAccess.open("user://volumen",FileAccess.WRITE).store_8(volumen)
 AudioServer.set_bus_mute(0,silencio or volumen==0)
 AudioServer.set_bus_volume_db(0,linear_to_db(maxf(.001,volumen/100.0)))

func sonar(k,db=0.):
 if silencio or volumen==0 or not muestras.has(k):return
 var fx=AudioStreamPlayer.new()
 add_child(fx)
 fx.stream=muestras[k]
 fx.volume_db=db
 fx.finished.connect(fx.queue_free)
 if k.length()==1:fx.pitch_scale=randf_range(.94,1.06)
 fx.play()

func paso(k):
 for grupo in ["auj","m","bvoz","sd","r","n","t","h","i","cfe"]:
  if k in grupo:
   sonar(grupo[0])
   return
 sonar(".")

var ambiente={}
var plazos={}
func sucesos(m):
 var activos={}
 for e in m.get("eventos",[]):
  for s in e.get("efectos",[]):
   if s.tipo!="sonido" or not muestras.has(s.clave):continue
   var id=str(e.id)+s.clave
   activos[id]=true
   if not ambiente.has(id):
    if not s.get("continuo") and not s.has("cada_s") and m.ahora-e.empezo>20000:continue
    var fx=AudioStreamPlayer.new()
    add_child(fx)
    fx.stream=muestras[s.clave]
    ambiente[id]=fx
    plazos[id]=0
   ambiente[id].volume_db=linear_to_db(maxf(.001,s.volumen))
   ambiente[id].set_meta("efecto",s)
 for id in ambiente.keys():
  if not activos.has(id):
   ambiente[id].queue_free()
   ambiente.erase(id)
   plazos.erase(id)

func _process(dt):
 for id in ambiente:
  plazos[id]-=dt
  if plazos[id]>0:continue
  var fx=ambiente[id]
  var s=fx.get_meta("efecto")
  fx.play()
  var intervalo=s.get("cada_s")
  plazos[id]=randf_range(intervalo[0],intervalo[1]) if intervalo else 1.0 if s.get("continuo") else INF

func detener():
 ambiente.clear()
 for fx in get_children():
  if fx is AudioStreamPlayer:
   fx.stop()
   fx.stream=null
