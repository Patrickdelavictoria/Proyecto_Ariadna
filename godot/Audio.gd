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

func cargar(banco):
 for k in banco:
  var s=AudioStreamWAV.new()
  s.format=AudioStreamWAV.FORMAT_16_BITS
  s.mix_rate=22050
  s.data=Marshalls.base64_to_raw(banco[k])
  if k in ["lobby","batalla"]:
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

func sonar(k):
 if silencio or volumen==0 or not muestras.has(k):return
 var fx=AudioStreamPlayer.new()
 add_child(fx)
 fx.stream=muestras[k]
 fx.finished.connect(fx.queue_free)
 if k.length()==1:fx.pitch_scale=randf_range(.94,1.06)
 fx.play()

func paso(k):
 for grupo in ["auj","m","bvoz","sd","r","n","t","h","i","cfe"]:
  if k in grupo:
   sonar(grupo[0])
   return
 sonar(".")
