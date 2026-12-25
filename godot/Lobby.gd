extends Node3D
var escenario=preload("res://Escenario.gd").new()
var rendimiento=false
var sombra=GradientTexture2D.new()
var etiquetas=[]
var gestos=[]
var radio_mundo=ImageTexture.new()
var interfaz_hud
const ORO=Color("ffd785")
const NOCHE=Color("141120f5")
const CENTRO=Vector2(640,330)
const T=48
var ws:=WebSocketPeer.new()
var puerto:=randi_range(32000,51000)
var clave:=Crypto.new().generate_random_bytes(24).hex_encode()
var proceso:=-1
var reloj:=0.0
var intento:=0.5
var pausa:=0.0
var latido:=0.0
var conectado:=false
var mensaje:="Preparando el Lobby…"
var estado:={}
var atlas:Texture2D
var piezas:={}
var arte:={}
var directo=null
var ropa=null
var web:=""
var cam:=Vector2.ZERO
var lugar:=Vector2.ZERO
var posiciones:={}
var pasos:={}      # de cada quien: a dónde va, a qué velocidad y desde cuándo
var prueba:="--prueba" in OS.get_cmdline_user_args()
var fase_test:=0
var pasos_test:=0
var ultimo_test:=-1
var luz:=ColorRect.new()
var cine=preload("res://Cine.gd").new()
var audio=preload("res://Audio.gd").new()
# Casillas que manda llegada.mjs: 20 a cada lado (la cámara se corre al abrir un panel) y 9 arriba y abajo.
const ANCHO=41
var mascara=Image.create(ANCHO,29,false,Image.FORMAT_R8)
var campo:ImageTexture
var visual:=Vector2.ZERO
var confirmado:=Vector2.ZERO
var esperando_paso:=false
var velocidad:=330.0
var radio:=180.0
var total:=0.0
# Mesa compartida: -- --mesa=http://localhost:3010 --como=kael
var mesa:=""
var como:="kael"
# Mesa real con Discord: -- --entrar abre la pantalla para el código de la web («Vincular Godot»).
# También -- --mesa=https://… --codigo=ABCD-EFGH-JKLM. Ver godot/Entrada.gd y src/enlace.js.
var codigo:=""
var entrada=null
var rumbos:={}
var captura:="--capturas" in OS.get_cmdline_user_args()
# Con --mesa, --prueba y --pelea: toca una casilla azul, ataca y espera a ver los golpes en el escenario.
var prueba_pelea:="--pelea" in OS.get_cmdline_user_args()
var fase_pelea:=0
var casilla_pedida=null
var guardadas:={}
var correr:=0.0
var intentado:=Vector2.ZERO
var tope=[]
var tope_hasta:=0.0

func foto(nombre):
 if not captura or guardadas.has(nombre):return
 guardadas[nombre]=true
 await RenderingServer.frame_post_draw
 var img=get_viewport().get_texture().get_image()
 img.save_png(OS.get_environment("ARIADNA_FOTOS").path_join(nombre+".png"))

# El servidor no confirmó el paso anticipado: el personaje vuelve a su casilla.
func soltar_paso():
 esperando_paso=false
 lugar=confirmado

func caminar(dx,dy):
 if estado.get("pelea") or esperando_paso or not estado.opciones.is_empty():return
 var d=Vector2(dx,dy)
 # Contra una pared no se insiste en cada cuadro, para que el personaje no tiemble.
 if tope==[confirmado,d] and reloj<tope_hasta:return
 intentado=d
 esperando_paso=true
 lugar=confirmado+d*T
 velocidad=330*d.length()*prisa()
 correr=.17
 enviar({"op":"andar","rev":estado.rev,"dx":dx,"dy":dy})

# Lo que acorta cada paso el equipo que lleva puesto. Lo calcula el servidor.
func prisa():
 return 1.+float(estado.get("velocidad",0))/100.

func iluminar(v):
 for i in v.zona.size():
  mascara.set_pixel(i%ANCHO,int(i/ANCHO),Color.BLACK if v.zona[i]=="  " else Color.WHITE)
 if not campo:
  campo=ImageTexture.create_from_image(mascara)
  luz.material.set_shader_parameter("visibilidad",campo)
 else:campo.update(mascara)


var panel=preload("res://Panel.gd").new()
var golpes=preload("res://Golpes.gd").new()
var gente=preload("res://Gente3D.gd").new(self)
var visita=preload("res://Visita.gd").new(self)
var platica:=0.0          # de 0 a 1: al hablar con alguien la cámara se acerca a los dos
var medio=Vector2.ZERO
const ENCUADRE=5.8        # metros de alto que se ven durante una charla
# Para probar un modelo de media/3d sin su ficha: -- --modelo=shiro-lin
var modelo_propio:=""
var pelea_vista=-1
func _ready():
 add_child(escenario)
 golpes.j=self
 add_child(golpes)
 add_child(gente)
 # El mismo aparato de la interacción web, en una textura de 36 píxeles.
 var img=Image.create(36,38,false,Image.FORMAT_RGBA8)
 for i in 15:img.fill_rect(Rect2i(25+i/2,14-i,2,2),ORO)
 img.fill_rect(Rect2i(0,12,36,26),ORO)
 img.fill_rect(Rect2i(1,13,34,24),NOCHE)
 img.fill_rect(Rect2i(4,16,28,18),Color("966847"))
 img.fill_rect(Rect2i(6,18,23,4),Color("ffd988"))
 for i in 4:img.fill_rect(Rect2i(6+i*3,25,2,7),NOCHE)
 img.fill_rect(Rect2i(23,25,6,6),NOCHE)
 radio_mundo=ImageTexture.create_from_image(img)
 sombra.fill=GradientTexture2D.FILL_RADIAL
 sombra.fill_from=Vector2(.5,.5)
 sombra.fill_to=Vector2(1,.5)
 sombra.gradient=Gradient.new()
 sombra.gradient.colors=PackedColorArray([Color("110722bb"),Color("11072200")])
 for dato in OS.get_cmdline_user_args():
  if dato.begins_with("--mesa="):mesa=dato.trim_prefix("--mesa=")
  if dato.begins_with("--como="):como=dato.trim_prefix("--como=")
  if dato.begins_with("--codigo="):codigo=dato.trim_prefix("--codigo=")
  if dato.begins_with("--modelo="):modelo_propio=dato.trim_prefix("--modelo=")
 if mesa:mensaje="Entrando en la mesa…"
 for k in ["combate/raza_13","combate/raza_24","combate/raza_01","dranx/cuerpo","vincere/cuerpo","combate/enemigo_21_hoja","combate/enemigo_21_blanca_hoja","combate/enemigo_21_ceniza_hoja","cuerpo-humano/cuerpo","pantalon-basico/pantalon","camisa-basica/camisa","botas-basicas/calzado","cara-basica/cara","pelo-corto/pelo"]:
  cargar(k,"chibi/"+k+".png")
 cargar("bolsa","items/bag.webp")
 cargar("libro","../lore/img/3c55d1ac879bb42e.webp")
 for archivo in DirAccess.get_files_at(ProjectSettings.globalize_path("res://../media/npcs")):
  if archivo.ends_with("-retro.png"):cargar(archivo.trim_suffix("-retro.png"),"npcs/"+archivo)
 cargar("enemigo_1013","chibi/combate/enemigo_1013_hoja.png")
 for archivo in DirAccess.get_files_at(ProjectSettings.globalize_path("res://../media/chibi/combate")):
  if archivo.begins_with("enemigo_") and archivo.ends_with("_quieto.png"):cargar(archivo.trim_suffix("_quieto.png"),"chibi/combate/"+archivo)
 add_child(audio)
 add_child(panel)
 panel.pedido.connect(func(b):
  audio.sonar("click")
  b.op="panel"
  enviar(b))
 add_child(cine)
 cine.instalar(audio,captura)
 panel.quieto=func():return cine.reducir
 cine.libre.connect(func():
  enviar({"op":"finCine"})
  if prueba:avanzar_prueba(estado))
 luz.size=Vector2(1280,720)
 luz.mouse_filter=Control.MOUSE_FILTER_IGNORE
 luz.material=ShaderMaterial.new()
 luz.material.shader=preload("res://Luz.gdshader")
 var interfaz=CanvasLayer.new()
 add_child(interfaz)
 interfaz.add_child(luz)
 var hud=Node2D.new()
 interfaz.add_child(hud)
 hud.draw.connect(dibujar_hud.bind(hud))
 hud.name="HUD"
 interfaz_hud=hud
 hornadas()
 ropa=preload("res://Ropa.gd").new(null)
 add_child(ropa)
 ropa.lista.connect(func(k,tex):arte[k]=tex)
 ropa.vestir("defecto",null)
 # Con --entrar, o una mesa que no es de este equipo y sin código, se piden la dirección y el código de la web.
 if "--entrar" in OS.get_cmdline_user_args() or mesa and not codigo and not preload("res://Mesa.gd").es_local(mesa):
  pedir_entrada()
  return
 # Con --mesa Godot entra solo, como la web. Sin ella abre la Llegada de prueba en un servidor de este equipo.
 if mesa:
  entrar_directo()
  return
 var node="node.exe" if OS.get_name()=="Windows" else "node"
 proceso=OS.create_process(node,[ProjectSettings.globalize_path("res://servidor.mjs"),str(puerto),clave,"prueba" if prueba else "normal"])
 if proceso<0: mensaje="Falta Node.js en PATH. Revisa los requisitos del README."

# Piezas y sonidos ya hechos por godot/hornear.mjs. Sin navegador ni Node.
func hornadas():
 var dir=ProjectSettings.globalize_path("res://../media/godot/")
 var img=Image.load_from_file(dir+"piezas.png")
 var datos=JSON.parse_string(FileAccess.get_file_as_string(dir+"piezas.json"))
 if img==null or not datos is Dictionary:
  mensaje="Faltan las piezas horneadas. Ejecuta: node godot/hornear.mjs"
  return
 atlas=ImageTexture.create_from_image(img)
 for i in datos.claves.size():piezas[datos.claves[i]]=Rect2(i%16*T,int(i/16)*T,T,T)
 opacas=datos.opacas
 audio.cargar_carpeta(dir+"sonidos/")
 if prueba:print("Muestras de audio ",audio.muestras.size())

var opacas={}
func pedir_entrada():
 mensaje="Esperando el código de la web…"
 entrada=preload("res://Entrada.gd").new()
 add_child(entrada)
 if mesa:entrada.direccion.text=mesa
 entrada.entrar.connect(func(d,c):
  mesa=d
  codigo=c
  entrar_directo())

func entrar_directo():
 directo=preload("res://Mesa.gd").new(opacas)
 add_child(directo)
 directo.llega.connect(atender)
 var fallo=""
 if codigo:fallo=await directo.vincular(mesa,codigo)
 else:fallo=await directo.entrar(mesa,como)
 codigo=""
 if entrada:
  entrada.resultado(fallo)
  if fallo:
   # Se intenta de nuevo desde la pantalla de entrada, con otro código.
   directo.cerrar()
   directo.queue_free()
   directo=null
   return
  entrada=null
 if fallo:
  mensaje=fallo
  return
 ropa.mesa=directo
 ropa.kit=null
 ropa.hechas.clear()
 ropa.vestir("defecto",null)
 conectado=true
 web=directo.origen+("/dev/login?as="+como.uri_encode() if directo.es_local(directo.origen) else "")
 directo.pide({})

# El aspecto de cada personaje llega como piezas y colores. Ropa.gd arma su hoja una sola vez.
func vestir(v):
 if ropa==null:return
 for t in [v]+v.get("actores",[]):
  if t.get("look")==null:continue
  t.aspecto=JSON.stringify(t.look)
  ropa.vestir(t.aspecto,t.look)
  t.erase("look")

func cargar(k,ruta):
 var img=Image.load_from_file(ProjectSettings.globalize_path("res://").path_join("../media/"+ruta).simplify_path())
 if img: arte[k]=ImageTexture.create_from_image(img)

func enviar(datos):
 if directo:
  directo.pide(datos)
  return
 if ws.get_ready_state()==WebSocketPeer.STATE_OPEN:
  ws.send_text(JSON.stringify(datos))

# F2 abre la mesa web en el navegador de este equipo, aparte de Godot.
func abrir_web():
 if web:OS.shell_open(web)

func _exit_tree():
 if directo:
  directo.cerrar()
  return
 enviar({"op":"salir"})
 ws.poll()
 ws.close()
 if not conectado and proceso>0 and OS.is_process_running(proceso): OS.kill(proceso)

func recibir():
 var d=JSON.parse_string(ws.get_packet().get_string_from_utf8())
 if d is Dictionary:atender(d)

func atender(d):
 if d.has("pelea"):
  golpes.recibir(d.pelea)
  if panel.visible and panel.datos.get("tipo")=="Pelea" and d.pelea.get("rev",-1)!=panel.revision:panel.mostrar(d.pelea)
  return
 if d.has("panel"):
  if d.panel is Dictionary and d.panel.get("regalo"):audio.sonar("objeto")
  if d.panel is Dictionary and d.panel.get("tipo")=="Pelea":
   golpes.recibir(d.panel)
   if prueba_pelea:probar_pelea.call_deferred(d.panel)
  panel.mostrar(d.panel)
  if captura and panel.visible and panel.datos.tipo=="Pelea":verificar_turno()
  return
 if d.has("error"):
  # Un rechazo del servidor es parte del juego («No llegas a ese objetivo»): se avisa en pantalla, no en la consola.
  soltar_paso()
  avisar(d.error)
  if panel.visible:panel.aviso.text=d.error
 if d.has("web"):web=d.web
 if d.has("estado"):
  var v=d.estado
  if not v.has("fuera"):
   if v.zona.is_empty(): v.zona=estado.zona
   vestir(v)
   var nuevo=Vector2(v.x,v.y)*T
   # En pelea una jugada mueve varias casillas: se recorren. Fuera de ella, un salto así es una puerta.
   var trecho=confirmado.distance_to(nuevo)
   if not estado.has("x") or trecho>(T*12 if v.get("pelea") else 100) or estado.get("nivel","")!=v.get("nivel",""):
    visual=nuevo
    cam=nuevo
    aviso_fin=0.
    posiciones.clear()
    rumbos.clear()
    audio.sonar("puerta")
   elif nuevo!=confirmado:
    if v.get("pelea"):velocidad=ritmo_de(nuevo-visual)
    audio.paso(v.zona[14*ANCHO+20][0])
   if v.get("confirmacion",false) and esperando_paso and nuevo==confirmado:
    tope=[confirmado,intentado]
    tope_hasta=reloj+.6
   if v.get("confirmacion",false) or nuevo!=confirmado or not esperando_paso:
    lugar=nuevo
    esperando_paso=false
   confirmado=nuevo
   iluminar(v)
   escenario.construir(v)
   var r=v.get("rescate")
   if rescate_visto!=null and r and rescate_visto!=r.at:cine.agregar([despertar(r)])
   rescate_visto=r.at if r else 0
   if v.fin and not estado.get("fin",false) and not v.get("escenas",[]):audio.sonar("victoria")
   mensaje=v.aviso
  else:soltar_paso()
  if v.get("pelea")!=estado.get("pelea"):
   audio.cambiar("batalla" if v.get("pelea") else "lobby")
   if v.get("pelea") and not prueba:enviar({"op":"panel","accion":"pelea"})
  # Cada cambio de la pelea trae sus golpes, con el panel abierto o cerrado.
  if v.get("pelea") and v.get("peleaRev")!=null and int(v.peleaRev)!=pelea_vista:
   pelea_vista=int(v.peleaRev)
   enviar({"op":"panel","accion":"pelea","fondo":true})
  estado=v
  if v.get("compartida"):
   mundo_vivo(v)
   visita.recibir(v)
   if panel.visible and panel.datos.tipo=="Explorar" and panel.datos.acciones!=v.get("acciones",[]):
    panel.cerrar()
   if panel.visible and panel.datos.tipo=="Encargos" and panel.datos.junto!=v.get("junto",false):
    panel.cerrar()

  if v.get("escenas",[]).size()>0:cine.agregar(v.escenas)
  if prueba and not cine.ocupado:
   if prueba_pelea:
    if v.get("pelea") and not panel.visible and fase_pelea==0:enviar({"op":"panel","accion":"pelea"})
   elif directo:prueba_mesa(v)
   else:avanzar_prueba(v)

# Quien ya no tenía nada que hacer despierta: el servidor elige qué pasó y dónde. Al entrar en la mesa no se repite.
var rescate_visto=null
func despertar(r):
 var negro=func(t,d,hasta):return {"tipo":"fundido","t":t,"d":d,"color":"05050b","desde":1.,"hasta":hasta}
 return {"id":"rescate","duracion":7.4,"pasos":[negro.call(0,4.6,1.),{"tipo":"sonido","t":.15,"clave":"fluorescente-corte"},
  {"tipo":"dice","t":.7,"d":6.,"texto":r.texto,"descifrar":false},{"tipo":"sonido","t":4.4,"clave":"zumbido"},negro.call(4.6,2.1,0.),{"tipo":"enfoque","t":4.6,"d":2.7}]}

func avanzar_prueba(v):
  if prueba and fase_test==0:
   foto("Llegada")
   print("Motor ",v.nombre," ",v.x," ",v.y," atlas ",piezas.size())
   fase_test=3
  if prueba and fase_test>=2 and ultimo_test!=v.rev:
   ultimo_test=int(v.rev)
   if v.fin:
    fase_test=-1
    print("Llegada completada en ",pasos_test," acciones")
    foto("Alianza")
    audio.detener()
    await get_tree().create_timer(.25).timeout
    get_tree().quit(0)
   elif pasos_test>500:
    push_error("Ruta interrumpida en "+v.titulo)
    get_tree().quit(1)
   elif not v.opciones.is_empty():
    if captura and v.titulo=="La ronda":
     await get_tree().create_timer(.6).timeout
     foto("Ronda")
    elegir(1 if v.titulo=="La ronda" else 0)
    pasos_test+=1
   elif v.dx or v.dy:
    enviar({"op":"andar","rev":v.rev,"dx":v.dx,"dy":v.dy})
    pasos_test+=1

# Con --mesa y --prueba: entra, se viste, da unos pasos y sale. Comprueba la vía directa sin Node local.
var inicio_mesa=Vector2.INF
func prueba_mesa(v):
 if v.has("fuera") or inicio_mesa==Vector2(-9,-9):return
 if inicio_mesa==Vector2.INF:
  inicio_mesa=Vector2(v.x,v.y)
  print("Mesa directa ",v.nombre," ",v.x," ",v.y," actores ",v.actores.size()," zona ",v.zona.size())
 var listos=arte.has(v.get("aspecto",""))
 if Vector2(v.x,v.y)!=inicio_mesa and listos:
  inicio_mesa=Vector2(-9,-9)
  print("Paso confirmado por la mesa en ",v.x," ",v.y,"  ·  hojas vestidas ",ropa.hechas.size(),"  ·  tiempo real ",directo.en_vivo)
  await get_tree().create_timer(.4).timeout
  foto("Mesa directa")
  get_tree().quit(0)
  return
 pasos_test+=1
 if pasos_test>40:
  push_error("La mesa no confirmó ningún paso")
  get_tree().quit(1)
  return
 await get_tree().create_timer(.3).timeout
 var d=[Vector2i(1,0),Vector2i(0,1),Vector2i(-1,0),Vector2i(0,-1)][pasos_test%4]
 enviar({"op":"andar","rev":estado.rev,"dx":d.x,"dy":d.y})

# Conexión con godot/servidor.mjs, que solo existe para la Llegada de prueba.
func puente():
 ws.poll()
 var status=ws.get_ready_state()
 if status==WebSocketPeer.STATE_CLOSED:
  if conectado: mensaje="Se cerró la partida. Pulsa F5 para reiniciar."
  elif intento<=0 and reloj<15:
   ws=WebSocketPeer.new()
   ws.inbound_buffer_size=4194304
   ws.handshake_headers=PackedStringArray(["Authorization: Bearer "+clave])
   ws.connect_to_url("ws://127.0.0.1:%d"%puerto)
   intento=0.45
  elif reloj>15: mensaje="No se pudo iniciar Node. Instala las dependencias de la raíz con npm ci."
 elif status==WebSocketPeer.STATE_OPEN:
  conectado=true
  if reloj>latido:
   enviar({"op":"presente"})
   latido=reloj+10
  while ws.get_available_packet_count(): recibir()

func probar_pelea(d):
 if fase_pelea==3:return
 var yo=null
 for a in d.fighters:
  if a.get("seat")!=null and int(a.seat)==int(d.seat):yo=a
 if yo==null or d.turn!=yo.fid:
  await get_tree().create_timer(.5).timeout
  enviar({"op":"panel","accion":"pelea"})
  return
 await get_tree().create_timer(.4).timeout
 if fase_pelea==0 and not panel.celdas.is_empty():
  # La casilla azul más cerca de un rival y, a la par, la que más se aleja en diagonal: ahí se notaría un corrimiento.
  var col=int(estado.cols)
  var rivales=[]
  for t in estado.actores:
   if t.clase=="enemy" and not t.get("caido"):rivales.append(Vector2(t.x,t.y))
  var nota=func(c):
   var cerca=INF
   for r in rivales:cerca=minf(cerca,maxf(absf(r.x-c.x),absf(r.y-c.y)))
   return cerca*100-absf(c.x-estado.x)-absf(c.y-estado.y)
  var mejor=null
  for id in panel.celdas:
   var c=Vector2(id%col,int(id/col))
   var en=escenario.pantalla(c)
   if en.x>=660 or en.x<20 or en.y<80 or en.y>690:continue
   if mejor==null or nota.call(c)<nota.call(mejor):mejor=c
  if mejor!=null:
   fase_pelea=1
   casilla_pedida=mejor
   var clic=InputEventMouseButton.new()
   clic.button_index=MOUSE_BUTTON_LEFT
   clic.pressed=true
   # Como un clic real: en píxeles de la ventana, que no mide lo mismo que la pantalla de 1280 × 720.
   clic.position=get_viewport().get_final_transform()*escenario.pantalla(mejor)
   print("Casilla pedida ",mejor," desde ",Vector2(estado.x,estado.y))
   Input.parse_input_event(clic)
   return
 if fase_pelea<=1:
  if casilla_pedida!=null:
   await get_tree().create_timer(.3).timeout
   print("Clic en la casilla ",casilla_pedida," · Node la dejó en ",Vector2(estado.x,estado.y))
  fase_pelea=2
  var rival=null
  var habilidad=null
  for a in yo.abilities:
   if habilidad==null and a.usable and not a.manual and not a.get("pide") and a.get("lado")!="yo":
    for x in d.fighters:
     if x.fid in a.get("targets",[]) and x.side!=yo.side and not x.dead:
      habilidad=a
      rival=x
  if rival==null or habilidad==null:
   push_error("Sin rival o sin habilidad para probar")
   get_tree().quit(1)
   return
  panel.objetivo=rival.fid
  panel.mostrar(d)
  await get_tree().create_timer(.5).timeout
  foto("Pelea objetivo")
  print("Ataque ",habilidad.name," contra ",rival.name)
  panel.turno(d,"use",{"ab":habilidad.i,"target":rival.fid})
  return
 if fase_pelea==2:
  fase_pelea=3
  for i in 30:
   await get_tree().create_timer(.05).timeout
   if golpes.actual and golpes.actual.e.type in ["hit","miss","dodge"]:
    await get_tree().create_timer(.12).timeout
    foto("Pelea golpe")
    break
  await get_tree().create_timer(1.2).timeout
  print("Golpes animados ",golpes.vistos," · en cola ",golpes.cola.size())
  foto("Pelea despues")
  get_tree().quit(0)

func _process(dt):
 reloj+=dt
 intento-=dt
 pausa-=dt
 if not directo and not entrada:puente()
 escenario.visible=estado.has("x")
 luz.visible=estado.has("x")
 if prueba and reloj>145:
  push_error("Tiempo agotado "+mensaje)
  get_tree().quit(1)
 if estado.has("x"):
  correr-=dt
  visual=visual.move_toward(lugar,dt*velocidad)
  cam=cam.lerp(visual+visual.direction_to(lugar)*minf(22,visual.distance_to(lugar)),1-exp(-10*dt))
  radio=lerpf(radio,estado.alcance*T,1-exp(-8*dt))
  luz.material.set_shader_parameter("radio",radio)
  total=move_toward(total,1.0 if estado.get("total") else 0.0,dt*2.5)
  luz.material.set_shader_parameter("total",total)
  luz.material.set_shader_parameter("movimiento",0.0 if cine.reducir else 1.0)
  if cine.reducir or cine.ocupado or panel.visible or estado.get("pelea"):aviso_fin=0.
  var pulso=clampf((aviso_fin-reloj)/1.8,0.,1.)
  var peso=sin(PI*pulso)**2
  var otro=interlocutor()
  platica=move_toward(platica,1. if otro!=null and not cine.reducir else 0.,dt*2.6)
  if otro!=null:medio=(otro-cam)/T*.5
  var junto=smoothstep(0.,1.,platica)
  var mirar=cam/T+aviso_rumbo*peso+visita.mirar(dt)+medio*junto
  if not cine.ocupado:escenario.aumento=lerpf(visita.cerca,maxf(1.,escenario.zoom/ENCUADRE),junto)
  escenario.mirar(mirar,dt,panel.visible and not cine.ocupado)
  var cero=escenario.mapa(Vector2.ZERO)
  luz.material.set_shader_parameter("inicio",cero-confirmado/T)
  luz.material.set_shader_parameter("horizontal",escenario.mapa(Vector2(1280,0))-cero)
  luz.material.set_shader_parameter("vertical",escenario.mapa(Vector2(0,720))-cero)
  luz.material.set_shader_parameter("foco",(visual-confirmado)/T)
  luz.material.set_shader_parameter("foco2",visita.foco())
  luz.material.set_shader_parameter("brillo2",visita.brillo)
  var presentes={}
  var siguen={}
  for t in estado.actores:
   var pos=Vector2(t.x,t.y)*T
   var vieja=posiciones.get(t.id,pos)
   var tramo=pos-vieja
   # Las que van sueltas andan a su aire. La que acompaña a alguien, y todas en pelea, van al paso que traen.
   var suelta=t.tipo=="viruta" and t.clase=="enemy" and not estado.get("pelea")
   var lejos=90. if suelta else T*12.
   if tramo.length()>1 and tramo.length()<lejos:rumbos[t.id]=(1 if tramo.x<0 else 2) if abs(tramo.x)>=abs(tramo.y) else (3 if tramo.y<0 else 0)
   var va=pasos.get(t.id,[pos,64.,-9.])
   # Un NPC pasea si lo mueven de vez en cuando. Los jugadores, y todos en pelea, van al paso que traen.
   if va[0]!=pos:va=[pos,visita.PASO if t.get("sale") else ritmo_de(tramo,t.tipo!="jugador" and not estado.get("pelea") and reloj-va[2]>.6),reloj]
   siguen[t.id]=va
   var ritmo=RITMOS.get(t.get("animo"),64) if suelta else va[1]
   presentes[t.id]=vieja.move_toward(pos,dt*ritmo) if tramo.length()<lejos else pos
  posiciones=presentes
  pasos=siguen
  visita.avanzar()
  if pausa<=0 and not estado.get("pelea") and not panel.visible and not cine.ocupado and not prueba and estado.opciones.is_empty():
   var dx=int(Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT))-int(Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT))
   var dy=int(Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN))-int(Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP))
   if dx or dy:
    caminar(dx,dy)
    pausa=maxf(-dt,pausa)+.145/prisa() # conserva el resto del cuadro: sin él hay un parón en cada casilla
  representar()
 interfaz_hud.queue_redraw()

# Píxeles por segundo para cubrir un trecho. Como en la web, uno largo no se hace eterno.
func ritmo_de(tramo,paseo=false):
 var n=tramo.length()/T
 # Explorando se aprieta un poco más: si no, quien lleva buenos tenis se vería cada vez más atrás de donde está.
 return 64. if paseo and n<1.9 else tramo.length()/clampf(n*(.15 if estado.get("pelea") else .12),.19,.9)

# Con quién se está hablando ahora mismo.
func habla_con(id):
 return panel.visible and panel.datos.get("tipo")=="Charla" and panel.datos.get("token")==id

# Dónde está esa persona, o null si no se habla con nadie.
func interlocutor():
 return posiciones.get(panel.datos.get("token")) if panel.visible and panel.datos.get("tipo")=="Charla" else null

func en_camino(id):
 if id=="yo":return visual.distance_to(lugar)>1
 return pasos.has(id) and posiciones.get(id,pasos[id][0]).distance_to(pasos[id][0])>1

func elegir(n):
 audio.sonar("click")
 if estado.has("opciones") and estado.opciones.size()>n: enviar({"op":"elegir","rev":estado.rev,"n":n})

func _input(e):
 if entrada:return
 if prueba and not (prueba_pelea and e is InputEventMouseButton):return
 if e is InputEventKey and e.pressed and not e.echo and e.keycode==KEY_F9:
  cine.cambiar()
  avisar("Movimiento reducido" if cine.reducir else "Movimiento completo",1.4)
  return
 if cine.ocupado:return
 if e is InputEventKey and e.pressed and not e.echo and e.keycode==KEY_F3:rendimiento=not rendimiento
 if e is InputEventKey and e.pressed and not e.echo and e.keycode==KEY_F10:
  gente.cambiar()
  avisar("Personajes en 3D" if gente.activo else "Personajes en 2D",1.4)
  return
 if e is InputEventMouseButton and e.pressed and e.button_index in [4,5] and not panel.visible:
  escenario.zoom=clampf(escenario.zoom+(-.8 if e.button_index==4 else .8),6.,10.)
  return
 if e is InputEventKey and e.pressed and e.keycode in [KEY_F6,KEY_F7,KEY_F8]:
  if e.keycode==KEY_F6:audio.silencio=not audio.silencio
  audio.ajustar(0 if e.keycode==KEY_F6 else -5 if e.keycode==KEY_F7 else 5)
  avisar("Sonido apagado" if audio.silencio else "Volumen   %d %%"%audio.volumen,1.4)
  audio.sonar("click")
  return
 if panel.visible and e is InputEventKey and e.pressed and e.keycode==KEY_F2:panel.cerrar()
 if panel.visible:
  if panel.datos.tipo=="Pelea" and e is InputEventMouseButton and e.pressed and e.button_index==1 and e.position.x<680:
   var pos=escenario.mapa(e.position).round()
   if prueba_pelea:print("Clic en pantalla ",e.position," → casilla ",pos," · en la lista ",int(pos.y*estado.cols+pos.x) in panel.celdas)
   if pos.x<0 or pos.x>=estado.cols or pos.y<0:return
   if not estado.get("pelea"):return
   if int(pos.y*estado.cols+pos.x) in panel.celdas:
    panel.turno(panel.datos,"move",{"x":pos.x,"y":pos.y})
  if e is InputEventKey and e.pressed and e.keycode==KEY_ESCAPE:panel.cerrar()
  return
 if e is InputEventKey and e.keycode==KEY_F2:
  if e.pressed and not e.echo:abrir_web()
  return
 if true:
  if e is InputEventKey and e.pressed and not e.echo:
   if estado.get("compartida") and not estado.get("pelea"):
    if e.keycode==KEY_J:
     abrir_diario()
     return
    if e.keycode==KEY_E and estado.get("caida"):
     enviar({"op":"panel","accion":"caida"})
     return
    if e.keycode==KEY_E and not estado.acciones.is_empty():
     audio.sonar("click")
     panel.mostrar({"tipo":"Explorar","name":"Nivel "+str(estado.nivel),"acciones":estado.acciones})
     foto("Opciones")
     return
   if e.keycode==KEY_P:enviar({"op":"panel","accion":"pelea"})
   if e.keycode in [KEY_C,KEY_I]:enviar({"op":"panel","accion":"ficha" if e.keycode==KEY_C else "mochila"})
   if e.keycode==KEY_E and estado.get("puerta") and estado.opciones.is_empty():
    enviar({"op":"cruzar","x":estado.puerta.x,"y":estado.puerta.y,"rev":estado.rev})
    return
   if e.keycode==KEY_E and estado.get("npc") and estado.opciones.is_empty():enviar({"op":"panel","accion":"open","token":estado.npc})
   elif e.keycode==KEY_E and a_mano():enviar({"op":"panel","accion":"llevar","token":a_mano()})
   if e.keycode in [KEY_E,KEY_1,KEY_ENTER]: elegir(0)
   if e.keycode==KEY_2: elegir(1)
   if e.keycode in [KEY_N,KEY_T]:abrir_web()
  if e is InputEventMouseButton and e.pressed and e.button_index==1:
   if estado.has("dx") and e.position.distance_to(escenario.pantalla(visual/T)+proyectar(Vector2(estado.dx,estado.dy))*74)<32 and not estado.fin:
    caminar(estado.dx,estado.dy)
   elif e.position.y>645 and e.position.x>=160 and e.position.x<1120: elegir(int((e.position.x-160)/480))
   elif e.position.y<65 and e.position.x>910:abrir_web()
  return

# De las criaturas que podrían irse con él, la que tiene más de frente. «» si no hay ninguna a mano.
func a_mano():
 var mejor=""
 var nota=INF
 for id in estado.get("domas",[]):
  var v=(posiciones.get(id,visual)-visual)/T
  var n=v.length()-1.5*v.normalized().dot(de_frente())
  if n<nota:
   nota=n
   mejor=id
 return mejor

func de_frente():
 return [Vector2(0,1),Vector2(-1,0),Vector2(1,0),Vector2(0,-1)][int(estado.get("direccion",0))]

func pj_dir(p):
 var d=visual-p
 return (1 if d.x<0 else 2) if abs(d.x)>abs(d.y) else (3 if d.y<0 else 0)

func pieza(k,p):
 if piezas.has(k):escenario.sprite(atlas,p,Vector2.ONE*T,piezas[k])

func figura(k,p,fila=0,paso=1,tam=64,tinte=Color.WHITE):
 if arte.has(k):escenario.sprite(arte[k],p,Vector2.ONE*tam,Rect2(paso*48,fila*48,48,48),tinte)

# Un jefe llena su huella de 2 × radio + 1 casillas, como en la web. Un semijefe (1,5) mide 1,5 veces lo que un personaje.
func enemigo(t,p,suelo):
 if not arte.has(t.tipo):
  figura("cuerpo-humano/cuerpo",p,0,1,T*(2*t.radio+1),Color("ff9180"))
  return
 var lado=arte[t.tipo].get_width()/3
 var tam=T*(2*t.radio+1) if t.radio>=1 else 68.*(2*t.radio+1)
 # Vencido queda aplastado en el suelo, como en la web.
 if suelo:
  escenario.sprite(arte[t.tipo],p,Vector2(tam,tam*.3),Rect2(0,0,lado,lado),Color(.75,.7,.75))
  return
 escenario.sprite(arte[t.tipo],p,Vector2.ONE*tam,Rect2(int(reloj*5)%3*lado,rumbos.get(t.id,0)*lado if t.tipo=="enemigo_1013" else 0,lado,lado))

func persona(p,fila,cuadro):
 for hoja in ["cuerpo-humano/cuerpo","pantalon-basico/pantalon","camisa-basica/camisa","botas-basicas/calzado","cara-basica/cara","pelo-corto/pelo"]:
  figura(hoja,p,fila,cuadro,68)

func representar():
 var marcado=panel.visible and panel.datos.get("tipo")=="Pelea" and panel.objetivo!=""
 golpes.objetivo_token=golpes.token_de(panel.objetivo) if marcado else ""
 escenario.inicio(self)
 escenario.marcar(panel.celdas if panel.visible and panel.datos.tipo=="Pelea" and estado.get("pelea") else [],int(estado.cols))
 etiquetas.clear()
 gestos.clear()
 var raton=get_viewport().get_mouse_position()
 # A quién iría la mano se ve antes de pulsar la tecla.
 var elegida=a_mano() if not estado.get("npc") and not estado.get("pelea") and not panel.visible else ""
 for t in estado.actores:
  var p=posiciones.get(t.id,Vector2(t.x,t.y)*T)
  escenario.efecto={}
  var quien=t.tipo if t.get("clase")=="npc" else str(t.get("nombre","")) if t.tipo=="jugador" else ""
  # El modelo 3D ya da su propia sombra.
  if not gente.tiene(quien):escenario.huella(sombra,p,.48 if t.tipo=="viruta" else .8*(1+2*t.get("radio",0)))
  var ajuste=golpes.ajuste(t.id)
  var suelo=golpes.en_suelo(t.id,t.get("caido",false))
  # Contorno dorado bajo el cursor: con quién se puede hablar o qué se puede abrir.
  if not estado.get("pelea") and t.get("clase","") in ["npc","player","object"] and Geometry2D.get_closest_point_to_segment(raton,escenario.pantalla(p/T)-Vector2(0,25),sobre(t.id,p,25)).distance_to(raton)<27:
   ajuste.contorno=.9
  if elegida==t.id:ajuste.contorno=.9
  p+=ajuste.empuje
  escenario.efecto=ajuste
  if t.get("enEscena"):etiquetas.append([p,"▶ En escena"])
  if t.id=="tablon" and piezas.has("pt"):
   escenario.sprite(atlas,p-Vector2(12,6),Vector2(65,65),piezas.pt)
  if t.get("especial"):
   if not estado.get("pelea") and cercano(p) and not habla_con(t.id):etiquetas.append([p,t.nombre,t.id])
   if t.clase=="object":
    escenario.sprite(radio_mundo if "radio" in t.nombre.to_lower() else arte.bolsa,p,Vector2(36,38))
    continue
  if gente.tiene(quien):
   var falta=Vector2(t.x,t.y)*T-posiciones.get(t.id,p)
   var anda=falta.length()>1
   var hablan=habla_con(t.id)
   if gente.poner(t.id,quien,p,falta if anda else visual-p if hablan else Vector2.ZERO,anda,"reposo" if estado.get("pelea") else "pose",ajuste,suelo):
    if hablan:continue      # su nombre ya está en la ventana
    if t.tipo=="jugador":
     if p.distance_to(visual)<T*3.5:etiquetas.append([p,t.nombre,t.id])
    elif not t.get("especial") and not estado.get("pelea") and cercano(p):etiquetas.append([p,quien.replace("-"," ").capitalize(),t.id])
    continue
  match t.tipo:
   "viruta":
    viruta(t,p)
   "jugador":
    var anda=posiciones.get(t.id,Vector2(t.x,t.y)*T).distance_to(Vector2(t.x,t.y)*T)>1
    var hoja_t=t.get("aspecto","")
    var paso=[0,1,2,1][int(reloj*10)%4] if anda else 1
    if arte.has(hoja_t):figura(hoja_t,p,rumbos.get(t.id,0),paso,68)
    else:persona(p,rumbos.get(t.id,0),paso)
    if t.get("nombre") and p.distance_to(visual)<T*3.5:etiquetas.append([p,t.nombre])
   "caja","archivo","maquina","gacha0","gacha1","gacha2","gacha3","gacha4":
    pieza(t.tipo,p)
    if not estado.get("pelea") and not t.get("especial") and cercano(p):
     etiquetas.append([p,{"caja":"Caja","archivo":"Archivo","maquina":"Máquina"}.get(t.tipo,"Gacha")])
   "patrulla":
    for i in 3:
     figura(["combate/raza_13","combate/raza_24","combate/raza_01"][i],p+Vector2(42*(i-1),-28+5*sin(reloj*3) if i==1 else 0),0,1,[82,44,66][i])
   _:
    if t.get("clase")=="enemy" or t.tipo.begins_with("enemigo_"):enemigo(t,p,suelo)
    elif arte.has(t.tipo):escenario.sprite(arte[t.tipo],p,Vector2(68,68))
    elif t.get("aspecto","") in arte:figura(t.aspecto,p,rumbos.get(t.id,0),1,68)
    elif t.get("clase")=="npc":
     if arte.has("defecto"):figura("defecto",p,rumbos.get(t.id,0),1,68)
     else:persona(p,0,1)
    else:escenario.sprite(arte.bolsa,p,Vector2(24,24))
 if cine.decorado.efecto.get("tipo")=="anda_a":
  var fx=cine.decorado.efecto
  var u=cine.decorado.avance
  var a=Vector2(fx.desde[0],fx.desde[1])
  var b=Vector2(fx.hasta[0],fx.hasta[1])
  var pos=visual+a.lerp(b,u)*T
  escenario.huella(sombra,pos,.48)
  figura("combate/enemigo_21_hoja",pos,2 if b.x>a.x else 1,int(u*11)%3,36)
 escenario.efecto={}
 var pj=visual
 var mi_modelo=mi_nombre()
 if not gente.tiene(mi_modelo):escenario.huella(sombra,pj,.92)
 var propio=golpes.ajuste("yo")
 pj+=propio.empuje
 escenario.efecto=propio
 # En pelea lo mueve Node: camina hacia la casilla que le confirmaron.
 var llevado=lugar-visual if correr<=0 else Vector2.ZERO
 var anda_pj=correr>0 or llevado.length()>1
 var otro=interlocutor()
 if not gente.poner("yo",mi_modelo,pj,intentado if correr>0 else llevado if anda_pj else otro-pj if otro!=null else Vector2.ZERO,anda_pj,"reposo",propio,golpes.en_suelo("yo",golpes.vencido("yo") or estado.get("caida")!=null or cine.actual.get("id")=="rescate" and cine.edad<6.2),[0.,-PI*.5,PI*.5,PI][int(estado.direccion)]):
  var clave_actor=estado.get("aspecto",estado.nombre.to_lower()+"/cuerpo")
  var cuadro=1 if correr<=0 else [0,1,2,1][int(reloj*10)%4]
  if arte.has(clave_actor):figura(clave_actor,pj,estado.direccion,cuadro,68)
  else:persona(pj,estado.direccion,cuadro)
 escenario.efecto={}
 gente.fin()
 escenario.fin()

func mi_nombre():
 return modelo_propio if modelo_propio else str(estado.nombre)

# Dónde va un rótulo sobre alguien: encima de su cabeza si se ve en 3D, a la altura de siempre si es una figura 2D.
func sobre(id,p,alto):
 var cabeza=gente.sobre(id)
 return cabeza if cabeza!=null else escenario.pantalla(p/T)-Vector2(0,alto)

const Tema=preload("res://Tema.gd")
func rotulo(h,s,x,y,n=16,color=Tema.MARFIL,fuente=null):
 h.draw_string(fuente if fuente else Tema.texto(),Vector2(x,y),s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,color)

# Avisos breves al pie: rechazos del servidor, volumen, cambios de la mesa.
var aviso_texto:=""
var aviso_hasta:=0.0
func avisar(texto,segundos=4.0):
 aviso_texto=str(texto)
 aviso_hasta=reloj+segundos

func placa(h,r,fondo=Tema.NOCHE,borde=Color(Tema.BORDE,.7),radio=9):
 Tema.caja(fondo,borde,radio,0,8).draw(h.get_canvas_item(),r)

# Las barras se acercan a su valor nuevo en lugar de saltar, como en la web.
var barras_vistas=[-1.0,-1.0,-1.0]
# En pelea manda lo que le queda al luchador: la ficha no cambia hasta que la pelea se cierra.
func medidas():
 var x=golpes.luchador("yo")
 if x!=null and x.has("maxPe"):return [[x.pv,x.maxPv],[x.pma,x.maxPma],[x.pe,x.maxPe]]
 return [[estado.cur.pv,estado.max[0]],[estado.cur.pma,estado.max[1]],[estado.cur.pe,estado.max[2]]]

func ficha_hud(h,pos,compacta):
 var datos=medidas()
 var ancho=250.0 if not compacta else 340.0
 var alto=124.0 if not compacta else 66.0
 placa(h,Rect2(pos,Vector2(ancho,alto)),Color(Tema.NOCHE,.9 if compacta else .94))
 h.draw_rect(Rect2(pos+Vector2(14,0),Vector2(ancho-28,2)),Color(Tema.ORO,.75))
 if not compacta:h.draw_string(Tema.titulo(),pos+Vector2(16,32),estado.nombre,HORIZONTAL_ALIGNMENT_LEFT,ancho-32,21,Tema.ORO)
 for i in 3:
  var v=float(datos[i][0])
  var m=maxf(1,float(datos[i][1]))
  barras_vistas[i]=v if barras_vistas[i]<0 else lerpf(barras_vistas[i],v,1-exp(-get_process_delta_time()*7))
  var y=(52.0+i*24) if not compacta else (14.0+i*17)
  var x=16.0
  var largo=(ancho-122) if not compacta else 150.0
  if compacta:
   if i==0:h.draw_string(Tema.titulo(),pos+Vector2(16,24),estado.nombre,HORIZONTAL_ALIGNMENT_LEFT,96,15,Tema.ORO)
   x=118
  Tema.icono(h,i,pos+Vector2(x+6,y+4),Tema.BARRAS[i])
  var barra=Rect2(pos+Vector2(x+18,y),Vector2(largo,8 if not compacta else 7))
  Tema.caja(Color("332a3d"),Color(0,0,0,0),4,0,0).draw(h.get_canvas_item(),barra)
  var lleno=Rect2(barra.position,Vector2(barra.size.x*clampf(barras_vistas[i]/m,0,1),barra.size.y))
  if lleno.size.x>1:
   Tema.caja(Tema.BARRAS[i],Color(0,0,0,0),4,0,0).draw(h.get_canvas_item(),lleno)
   h.draw_rect(Rect2(lleno.position+Vector2(2,1),Vector2(maxf(0,lleno.size.x-4),1)),Color(1,1,1,.28))
  h.draw_string(Tema.cifras(),pos+Vector2(x+26+largo,y+9),"%d/%d"%[int(v),int(m)],HORIZONTAL_ALIGNMENT_LEFT,-1,13,Tema.MARFIL)

func dibujar_hud(h):
 if cine.ocupado:return
 if not estado.has("x"):
  h.draw_string(Tema.titulo(),Vector2(0,300),"ARIADNA",HORIZONTAL_ALIGNMENT_CENTER,1280,42,Tema.ORO)
  h.draw_string(Tema.cifras(),Vector2(0,334),"E L    L O B B Y",HORIZONTAL_ALIGNMENT_CENTER,1280,15,Tema.ORO_SUAVE)
  h.draw_multiline_string(Tema.texto(),Vector2(240,384),"Regresa al Nivel 0 desde F2" if estado.has("fuera") else mensaje,HORIZONTAL_ALIGNMENT_CENTER,800,17,6,Tema.MARFIL)
  # Tres puntos que laten mientras se abre la mesa.
  for i in 3:h.draw_circle(Vector2(626+i*14,430),3.5,Color(Tema.ORO,.35+.65*absf(sin(reloj*3-i*.6))))
  return
 for g in gestos:
  var punto=escenario.pantalla(g[0]/T)-Vector2(18,g[1])
  h.draw_string_outline(Tema.negrita(),punto,g[2],HORIZONTAL_ALIGNMENT_CENTER,36,16,4,Tema.NOCHE)
  h.draw_string(Tema.negrita(),punto,g[2],HORIZONTAL_ALIGNMENT_CENTER,36,16,g[3])
 for par in etiquetas:
  var pos=sobre(par[2] if par.size()>2 else "",par[0],68)-Vector2(100,6)
  h.draw_string_outline(Tema.negrita(),pos,par[1],HORIZONTAL_ALIGNMENT_CENTER,200,14,5,Color("100b18"))
  h.draw_string(Tema.negrita(),pos,par[1],HORIZONTAL_ALIGNMENT_CENTER,200,14,Tema.ORO)
 golpes.dibujar(h,Tema.negrita())
 if rendimiento:
  placa(h,Rect2(20,646 if estado.get("pelea") else 156,270,30),Tema.NOCHE,Color(0,0,0,0),6)
  rotulo(h,"%d FPS   ·   %.1f MiB"%[Engine.get_frames_per_second(),OS.get_static_memory_usage()/1048576.],32,(666 if estado.get("pelea") else 176),14,Tema.ORO,Tema.cifras())
 var pelea=estado.get("pelea")
 # En pelea la ficha baja a una franja: arriba quedan libres los jefes grandes.
 ficha_hud(h,Vector2(20,640) if pelea else Vector2(20,18),pelea)
 var nivel="NIVEL %s    ·    %d, %d"%[estado.nivel,estado.x,estado.y]
 var ancho_nivel=Tema.cifras().get_string_size(nivel,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+40
 placa(h,Rect2(640-ancho_nivel/2,18,ancho_nivel,38),Color(Tema.NOCHE,.88),Color(Tema.BORDE,.45),19)
 rotulo(h,nivel,640-ancho_nivel/2+20,43,15,Tema.ORO,Tema.cifras())
 var lista=[["F2","Mesa web"],["I","Mochila"],["C","Ficha"]]
 if estado.get("compartida") and not pelea:lista.insert(1,["J","Encargos"])
 if pelea:lista=[["P","Combate"],["F2","Mesa web"]]
 if not panel.visible:
  var largo=Tema.atajos(h,Vector2(0,0),lista,13,true)
  placa(h,Rect2(1260-largo-28,18,largo+28,38),Color(Tema.NOCHE,.88),Color(Tema.BORDE,.45),19)
  Tema.atajos(h,Vector2(1260-largo-14,43),lista,13)
 if reloj<aviso_hasta and aviso_texto:
  var a=clampf((aviso_hasta-reloj)*2.5,0,1)
  var w=Tema.texto().get_string_size(aviso_texto,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+48
  placa(h,Rect2(640-w/2,72,w,40),Color(Color("3a1d26"),.94*a),Color(Tema.PELIGRO,.7*a),20)
  h.draw_string(Tema.texto(),Vector2(640-w/2,98),aviso_texto,HORIZONTAL_ALIGNMENT_CENTER,w,16,Color(Tema.MARFIL,a))
 if pelea or panel.visible:return
 if reloj<hasta:
  var a=clampf((hasta-reloj)*1.5,0,1)*clampf((reloj-(hasta-6))*4,0,1)
  placa(h,Rect2(281,124,718,64),Color(Tema.NOCHE,.94*a),Color(Tema.ORO,.6*a))
  var cabe=Tema.texto().get_string_size(noticia,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x<680
  h.draw_multiline_string(Tema.texto(),Vector2(300,162 if cabe else 150),noticia,HORIZONTAL_ALIGNMENT_CENTER,680,16,2,Color(Tema.ORO,a))
 var accion=""
 if estado.get("caida"):accion="Muerte definitiva" if estado.caida.muerto else "Tirada de supervivencia"
 elif not estado.get("acciones",[]).is_empty():accion="Examinar"
 elif estado.get("junto") and not estado.get("puerta"):accion="Ver encargos"
 elif estado.get("puerta") and estado.opciones.is_empty():accion="Cruzar puerta"
 elif estado.get("npc") and estado.opciones.is_empty():accion="Hablar"
 elif a_mano():accion="Domesticar"
 if accion and estado.opciones.is_empty():
  var tecla="J" if accion=="Ver encargos" else "E"
  var w=Tema.atajos(h,Vector2.ZERO,[[tecla,accion]],15,true)+36
  var centro=sobre("yo",visual,86)+Vector2(0,-26+3*sin(reloj*3))
  placa(h,Rect2(centro.x-w/2,centro.y-20,w,38),Color(Tema.NOCHE,.92),Color(Tema.ORO,.55),19)
  Tema.atajos(h,Vector2(centro.x-w/2+18,centro.y+5),[[tecla,accion]],15)
 if estado.opciones.is_empty() and not estado.fin:
  var rumbo=Vector2(estado.dx,estado.dy)
  if rumbo!=Vector2.ZERO:
   rumbo=proyectar(rumbo)
   var p=escenario.pantalla(visual/T)+rumbo*(74+4*sin(reloj*3))
   var n=rumbo.orthogonal()
   h.draw_colored_polygon(PackedVector2Array([p+rumbo*14,p-rumbo*6+n*9,p-rumbo*6-n*9]),Color("100b18"))
   h.draw_colored_polygon(PackedVector2Array([p+rumbo*11,p-rumbo*4+n*7,p-rumbo*4-n*7]),Tema.ORO)
 # Sin misión en marcha basta una línea: el mapa queda libre.
 if estado.get("compartida"):
  var linea=mensaje if mensaje else ""
  if linea:
   var w=Tema.texto().get_string_size(linea,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+48
   placa(h,Rect2(640-w/2,666,w,36),Color(Tema.NOCHE,.9),Color(Tema.PELIGRO,.5),18)
   rotulo(h,linea,640-w/2+24,690,15,Tema.PELIGRO)
  else:
   var ayuda=[["WASD","Caminar"],["Rueda","Acercar"],["F3","Rendimiento"]]
   var w=Tema.atajos(h,Vector2.ZERO,ayuda,13,true)
   placa(h,Rect2(640-w/2-18,668,w+36,38),Color(Tema.NOCHE,.82),Color(Tema.BORDE,.35),19)
   Tema.atajos(h,Vector2(640-w/2,694),ayuda,13)
  return
 var caja=Rect2(146,540,988,166)
 placa(h,caja,Color(Tema.NOCHE,.95),Color(Tema.BORDE,.8),12)
 h.draw_rect(Rect2(caja.position+Vector2(22,0),Vector2(caja.size.x-44,2)),Tema.ORO)
 h.draw_string(Tema.titulo(),Vector2(172,576),estado.titulo,HORIZONTAL_ALIGNMENT_LEFT,-1,21,Tema.ORO)
 h.draw_multiline_string(Tema.texto(),Vector2(172,604),estado.linea,HORIZONTAL_ALIGNMENT_LEFT,936,17,2,Tema.MARFIL)
 if estado.opciones.is_empty():
  if mensaje:rotulo(h,mensaje,172,684,15,Tema.PELIGRO)
  else:Tema.atajos(h,Vector2(172,686),[["WASD","Caminar"],["I","Inventario"],["C","Ficha"],["F2","Mesa web"]],13)
 for i in estado.opciones.size():
  var x=160+i*480
  var r=Rect2(x,644,466,48)
  var sobre=r.has_point(get_viewport().get_mouse_position())
  placa(h,r,Tema.ORO if i==0 else (Color("4a3858") if sobre else Color("33283f")),Color(Tema.ORO,.9 if sobre else .35),9)
  Tema.tecla(h,Vector2(x+16,674),"E" if i==0 else "2",14)
  rotulo(h,estado.opciones[i],x+52,675,17,Color("1a1226") if i==0 else Tema.MARFIL,Tema.negrita())

var luces_mundo={}
var aviso_fin=0.
var aviso_rumbo=Vector2.ZERO
var relatos={}
var noticia=""
var hasta=0.0

func mundo_vivo(v):
 var m=v.get("mundo",{})
 audio.sucesos(m)
 luces_mundo.clear()
 for evento in m.get("eventos",[]):
  for fx in evento.efectos:
   if fx.tipo=="luces":
    for c in fx.luces:luces_mundo[Vector2i(c[0],c[1])]=fx.parpadeo
 var r=v.get("relato")
 if r and not relatos.has(r.id):
  relatos[r.id]=true
  # El relato llega sin coordenadas. Desplazamiento breve, sin mover al jugador.
  aviso_rumbo={"temblor":Vector2(.23,.32),"jefe":Vector2(.24,-.62),"apagon":Vector2(-.45,-.22)}.get(r.get("tipo",""),Vector2(.45,-.36))
  aviso_fin=reloj+1.8
  if relatos.size()>128:relatos.erase(relatos.keys()[0])
  noticia=str(r.get("titulo",""))+"   ·   "+str(r.get("texto",""))
  hasta=reloj+6
 for e in v.get("expediciones",{}).get("mias",[]):
  if not e.get("aviso"):continue
  var id="exp-%d-%d"%[e.id,e.aviso.n]
  if relatos.has(id):continue
  relatos[id]=true
  noticia=e.aviso.titulo+"   ·   "+e.aviso.texto
  hasta=reloj+6

func abrir_diario():
 audio.sonar("click")
 panel.mostrar({"tipo":"Encargos","name":"Alianza","expediciones":estado.expediciones,"junto":estado.junto})
 if captura:
  await get_tree().create_timer(.65).timeout
  foto("Encargos")

func proyectar(d):
 return (escenario.pantalla(visual/T+d)-escenario.pantalla(visual/T)).normalized()

func cercano(p):
 return p.distance_to(visual)<T*2.2 or (escenario.pantalla(p/T)-Vector2(0,25)).distance_to(get_viewport().get_mouse_position())<27


func verificar_turno():
 await get_tree().create_timer(.75).timeout
 if not panel.visible or panel.datos.tipo!="Pelea":return
 for id in panel.celdas:
  var col=int(estado.cols)
  var p=Vector2(id%col,int(id/col))
  if escenario.mapa(escenario.pantalla(p)).round()!=p:
   push_error("La selección no coincide con la casilla "+str(p))
   return
 print("Casillas proyectadas y verificadas: ",panel.celdas.size())
 foto("Turno")

# Solo interpola hacia la posición confirmada. Node elige ánimo, destino y grupo.
const RITMOS={"huye":125,"sigue":82,"curiosa":48,"migra":94}
const GESTOS={
 "descansa":["z",Color("a9c8ff")],"curiosa":["?",Tema.ORO],
 "sigue":["+",Color("91ebba")],"huye":["!",Tema.PELIGRO],"migra":[">>",Color("bbadff")]}
func viruta(t,p):
 var animo=t.get("animo")
 var delta=Vector2(t.x,t.y)*T-posiciones.get(t.id,p)
 var anda=delta.length()>1
 var mira=pj_dir(p)
 if animo=="huye":mira=[3,2,1,0][mira]
 var fila=mira if not anda else (1 if delta.x<0 else 2) if abs(delta.x)>abs(delta.y) else (3 if delta.y<0 else 0)
 var fase=reloj+(0. if animo=="migra" else abs(hash(t.id)%13)*.13)
 var velocidad=6.
 var tam=Vector2(33,33)
 var salto=0.
 match animo:
  "descansa":
   tam=Vector2(34,21 if cine.reducir else 21+sin(fase*2))
   fila=0
   anda=false
  "curiosa":
   fila=mira
   tam=Vector2(30,37)
   salto=.14*pow(maxf(0,sin(fase*4)),4)
  "sigue":
   velocidad=8.
   salto=.09*absf(sin(fase*7))
  "huye":
   velocidad=13.
   tam=Vector2(37,28)
   salto=.075*absf(sin(fase*13))
  "migra":
   velocidad=9.
   fila=rumbos.get(t.id,fila)
   salto=.13*absf(sin(fase*6))
 if t.danza:salto=.14*absf(sin(fase*5))
 if cine.reducir:salto=0.
 var paso=int(fase*velocidad)%3 if anda or t.danza else 1
 var hoja=arte.get("combate/enemigo_21_%s_hoja"%t.get("color",""),arte["combate/enemigo_21_hoja"])
 var b=escenario.sprite(hoja,p,tam,Rect2(paso*48,fila*48,48,48))
 b.position.y+=salto
 if GESTOS.has(animo) and not estado.get("pelea"):
  var marca=GESTOS[animo]
  gestos.append([p,(tam.y/48.+salto)*720./escenario.lente.size,marca[0],marca[1]])
