extends Node3D
var escenario=preload("res://Escenario.gd").new()
var rendimiento=false
var sombra=GradientTexture2D.new()
var etiquetas=[]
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
var modo:="mapa"
var mensaje:="Preparando el Lobby…"
var estado:={}
var atlas:Texture2D
var piezas:={}
var arte:={}
var pantalla:ImageTexture
var esperando:=0.0
var cam:=Vector2.ZERO
var lugar:=Vector2.ZERO
var posiciones:={}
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
var rumbos:={}
var captura:="--capturas" in OS.get_cmdline_user_args()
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
 velocidad=330*d.length()
 correr=.17
 enviar({"op":"andar","rev":estado.rev,"dx":dx,"dy":dy})

func iluminar(v):
 for i in v.zona.size():
  mascara.set_pixel(i%ANCHO,int(i/ANCHO),Color.BLACK if v.zona[i]=="  " else Color.WHITE)
 if not campo:
  campo=ImageTexture.create_from_image(mascara)
  luz.material.set_shader_parameter("visibilidad",campo)
 else:campo.update(mascara)


var panel=preload("res://Panel.gd").new()
func _ready():
 add_child(escenario)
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
 if mesa:mensaje="Entrando en la mesa…"
 for k in ["combate/raza_13","combate/raza_24","combate/raza_01","dranx/cuerpo","vincere/cuerpo","combate/enemigo_21_hoja","cuerpo-humano/cuerpo","pantalon-basico/pantalon","camisa-basica/camisa","botas-basicas/calzado","cara-basica/cara","pelo-corto/pelo"]:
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
 var node="node.exe" if OS.get_name()=="Windows" else "node"
 proceso=OS.create_process(node,[ProjectSettings.globalize_path("res://servidor.mjs"),str(puerto),clave,"prueba" if prueba else "normal"]+([mesa,como] if mesa else []))
 if proceso<0: mensaje="Falta Node.js en PATH. Revisa los requisitos del README."

func cargar(k,ruta):
 var img=Image.load_from_file(ProjectSettings.globalize_path("res://").path_join("../media/"+ruta).simplify_path())
 if img: arte[k]=ImageTexture.create_from_image(img)

func enviar(datos):
 if ws.get_ready_state()==WebSocketPeer.STATE_OPEN:
  ws.send_text(JSON.stringify(datos))

func _exit_tree():
 enviar({"op":"salir"})
 ws.poll()
 ws.close()
 if not conectado and proceso>0 and OS.is_process_running(proceso): OS.kill(proceso)

func recibir():
 var bytes=ws.get_packet()
 if not ws.was_string_packet():
  esperando=0
  if modo=="mapa": return
  var img=Image.new()
  if img.load_jpg_from_buffer(bytes)==OK:
   if pantalla: pantalla.update(img)
   else: pantalla=ImageTexture.create_from_image(img)
   if prueba and fase_test==1:
    fase_test=2
    enviar({"op":"modo","valor":"mapa"})
  return
 var d=JSON.parse_string(bytes.get_string_from_utf8())
 if d.has("panel"):
  if d.panel and d.panel.tipo=="Pelea" and d.panel.get("rev",0)>panel.revision and panel.visible:
   audio.sonar("golpe")
  panel.mostrar(d.panel)
  if captura and panel.visible and panel.datos.tipo=="Pelea":verificar_turno()
  return
 if d.has("error"):
  soltar_paso()
  mensaje=d.error
  if panel.visible:panel.aviso.text=mensaje
  push_error(mensaje)
 if d.has("audio"):
  audio.cargar(d.audio)
  if prueba:print("Muestras de audio ",audio.muestras.size())
 if d.has("atlas"):
  var img=Image.new()
  img.load_png_from_buffer(Marshalls.base64_to_raw(d.atlas.png))
  atlas=ImageTexture.create_from_image(img)
  for i in d.atlas["keys"].size(): piezas[d.atlas["keys"][i]]=Rect2(i%16*T,int(i/16)*T,T,T)
 if d.has("ropa"):
  for k in d.ropa:
   var hoja=Image.new()
   if hoja.load_png_from_buffer(Marshalls.base64_to_raw(d.ropa[k]))==OK:arte[k]=ImageTexture.create_from_image(hoja)
 if d.has("modo"):
  modo=d.modo
  if modo!="mapa":audio.sucesos({})
  if modo!="mapa":panel.hide()
  esperando=0
  pantalla=null
 if d.has("estado"):
  var v=d.estado
  if not v.has("fuera"):
   if v.zona.is_empty(): v.zona=estado.zona
   var nuevo=Vector2(v.x,v.y)*T
   if not estado.has("x") or confirmado.distance_to(nuevo)>100 or estado.get("nivel","")!=v.get("nivel",""):
    visual=nuevo
    cam=nuevo
    posiciones.clear()
    rumbos.clear()
    audio.sonar("puerta")
   elif nuevo!=confirmado:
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
   if v.fin and not estado.get("fin",false) and not v.get("escenas",[]):audio.sonar("victoria")
   mensaje=v.aviso
  else:soltar_paso()
  if v.get("pelea")!=estado.get("pelea"):
   audio.cambiar("batalla" if v.get("pelea") else "lobby")
   if v.get("pelea") and not prueba:enviar({"op":"panel","accion":"pelea"})
  if panel.visible and panel.datos.get("tipo")=="Pelea" and v.get("peleaRev",-1)!=panel.revision and v.get("pelea"):
   enviar({"op":"panel","accion":"pelea"})
  estado=v
  if v.get("compartida"):
   mundo_vivo(v)
   if panel.visible and panel.datos.tipo=="Explorar" and panel.datos.acciones!=v.get("acciones",[]):
    panel.cerrar()
   if panel.visible and panel.datos.tipo=="Encargos" and panel.datos.junto!=v.get("junto",false):
    panel.cerrar()

  if v.get("escenas",[]).size()>0:cine.agregar(v.escenas)
  if prueba and not cine.ocupado:avanzar_prueba(v)

func avanzar_prueba(v):
  if prueba and fase_test==0:
   foto("Llegada")
   print("Motor ",v.nombre," ",v.x," ",v.y," atlas ",piezas.size())
   fase_test=1
   enviar({"op":"modo","valor":"mesa"})
  elif prueba and fase_test>=2 and ultimo_test!=v.rev:
   ultimo_test=int(v.rev)
   if fase_test==2:
    print("Interfaz web recibida y vuelta al mapa")
    fase_test=3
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

func _process(dt):
 reloj+=dt
 intento-=dt
 pausa-=dt
 esperando-=dt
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
  elif reloj>15: mensaje="No se pudo iniciar Node. Instala las dependencias en la raíz y en godot."
 elif status==WebSocketPeer.STATE_OPEN:
  conectado=true
  if reloj>latido:
   enviar({"op":"presente"})
   latido=reloj+10
  while ws.get_available_packet_count(): recibir()
 escenario.visible=modo=="mapa" and estado.has("x")
 luz.visible=modo=="mapa" and estado.has("x")
 if prueba and reloj>145:
  push_error("Tiempo agotado "+mensaje)
  get_tree().quit(1)
 if modo!="mapa":
  if esperando<=0:
   enviar({"op":"cuadro"})
   esperando=1
 elif estado.has("x"):
  correr-=dt
  visual=visual.move_toward(lugar,dt*velocidad)
  cam=cam.lerp(visual+visual.direction_to(lugar)*minf(22,visual.distance_to(lugar)),1-exp(-10*dt))
  radio=lerpf(radio,estado.alcance*T,1-exp(-8*dt))
  luz.material.set_shader_parameter("radio",radio)
  total=move_toward(total,1.0 if estado.get("total") else 0.0,dt*2.5)
  luz.material.set_shader_parameter("total",total)
  escenario.mirar(cam/T,dt,panel.visible and not cine.ocupado)
  var cero=escenario.mapa(Vector2.ZERO)
  luz.material.set_shader_parameter("inicio",cero-confirmado/T)
  luz.material.set_shader_parameter("horizontal",escenario.mapa(Vector2(1280,0))-cero)
  luz.material.set_shader_parameter("vertical",escenario.mapa(Vector2(0,720))-cero)
  luz.material.set_shader_parameter("foco",(visual-confirmado)/T)
  var presentes={}
  for t in estado.actores:
   var pos=Vector2(t.x,t.y)*T
   var vieja=posiciones.get(t.id,pos)
   var tramo=pos-vieja
   if tramo.length()>1 and tramo.length()<90:rumbos[t.id]=(1 if tramo.x<0 else 2) if abs(tramo.x)>=abs(tramo.y) else (3 if tramo.y<0 else 0)
   presentes[t.id]=vieja.move_toward(pos,dt*64) if vieja.distance_to(pos)<90 else pos
  posiciones=presentes
  if pausa<=0 and not estado.get("pelea") and not panel.visible and not cine.ocupado and not prueba and estado.opciones.is_empty():
   var dx=int(Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT))-int(Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT))
   var dy=int(Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN))-int(Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP))
   if dx or dy:
    caminar(dx,dy)
    pausa=maxf(-dt,pausa)+.145 # conserva el resto del cuadro: sin él hay un parón en cada casilla
  representar()
 interfaz_hud.queue_redraw()

func elegir(n):
 audio.sonar("click")
 if estado.has("opciones") and estado.opciones.size()>n: enviar({"op":"elegir","rev":estado.rev,"n":n})

func _input(e):
 if prueba:return
 if e is InputEventKey and e.pressed and not e.echo and e.keycode==KEY_F9:
  cine.cambiar()
  return
 if cine.ocupado:return
 if e is InputEventKey and e.pressed and not e.echo and e.keycode==KEY_F3:rendimiento=not rendimiento
 if modo=="mapa" and e is InputEventMouseButton and e.pressed and e.button_index in [4,5] and not panel.visible:
  escenario.zoom=clampf(escenario.zoom+(-.8 if e.button_index==4 else .8),6.,10.)
  return
 if e is InputEventKey and e.pressed and e.keycode in [KEY_F6,KEY_F7,KEY_F8]:
  if e.keycode==KEY_F6:audio.silencio=not audio.silencio
  audio.ajustar(0 if e.keycode==KEY_F6 else -5 if e.keycode==KEY_F7 else 5)
  audio.sonar("click")
  return
 if panel.visible and e is InputEventKey and e.pressed and e.keycode==KEY_F2:panel.cerrar()
 if panel.visible:
  if panel.datos.tipo=="Pelea" and e is InputEventMouseButton and e.pressed and e.button_index==1 and e.position.x<680:
   var pos=escenario.mapa(e.position).round()
   if pos.x<0 or pos.x>=estado.cols or pos.y<0:return
   if not estado.get("pelea"):return
   if int(pos.y*estado.cols+pos.x) in panel.celdas:
    panel.turno(panel.datos,"move",{"x":pos.x,"y":pos.y})
  if e is InputEventKey and e.pressed and e.keycode==KEY_ESCAPE:panel.cerrar()
  return
 if e is InputEventKey and e.keycode in [KEY_F1,KEY_F2]:
  if e.pressed and not e.echo: enviar({"op":"modo","valor":{KEY_F1:"mapa",KEY_F2:"mesa"}[e.keycode]})
  return
 if modo=="mapa":
  if e is InputEventKey and e.pressed and not e.echo:
   if estado.get("compartida") and not estado.get("pelea"):
    if e.keycode==KEY_J:
     abrir_diario()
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
   if e.keycode in [KEY_E,KEY_1,KEY_ENTER]: elegir(0)
   if e.keycode==KEY_2: elegir(1)
   if e.keycode in [KEY_N,KEY_T]:
    enviar({"op":"modo","valor":"mesa"})
    enviar({"op":"entrada","tipo":"tecla","key":OS.get_keycode_string(e.keycode).to_lower()})
    enviar({"op":"entrada","tipo":"soltar","key":OS.get_keycode_string(e.keycode).to_lower()})
  if e is InputEventMouseButton and e.pressed and e.button_index==1:
   if estado.has("dx") and e.position.distance_to(escenario.pantalla(visual/T)+proyectar(Vector2(estado.dx,estado.dy))*74)<32 and not estado.fin:
    caminar(estado.dx,estado.dy)
   elif e.position.y>645 and e.position.x>=160 and e.position.x<1120: elegir(int((e.position.x-160)/480))
   elif e.position.y<65 and e.position.x>910: enviar({"op":"modo","valor":"mesa"})
  return
 if e is InputEventMouse:
  var info={"op":"entrada","tipo":"mover","x":e.position.x,"y":e.position.y}
  if e is InputEventMouseButton:
   if e.button_index in [4,5]:
    if not e.pressed:return
    info.tipo="rueda"
    info.delta=-125 if e.button_index==4 else 125
   elif e.button_index==1: info.tipo="bajar" if e.pressed else "subir"
   else:return
  enviar(info)
 if e is InputEventKey:
  var k=OS.get_keycode_string(e.keycode)
  k={"Left":"ArrowLeft","Right":"ArrowRight","Down":"ArrowDown","Up":"ArrowUp","Ctrl":"Control","Space":"Space"}.get(k,k)
  if k.length()==1:k=k.to_lower()
  if e.unicode>127 and e.pressed:
   enviar({"op":"entrada","tipo":"texto","key":String.chr(e.unicode)})
  elif k.length()==1 or k in ["ArrowUp","ArrowLeft","ArrowDown","ArrowRight","Shift","Control","Escape","Tab","Enter","Space","Backspace","Delete","Alt","Home","End"]:
   enviar({"op":"entrada","tipo":"tecla" if e.pressed else "soltar","key":k})

func pj_dir(p):
 var d=visual-p
 return (1 if d.x<0 else 2) if abs(d.x)>abs(d.y) else (3 if d.y<0 else 0)

func pieza(k,p):
 if piezas.has(k):escenario.sprite(atlas,p,Vector2.ONE*T,piezas[k])

func figura(k,p,fila=0,paso=1,tam=64,tinte=Color.WHITE):
 if arte.has(k):escenario.sprite(arte[k],p,Vector2.ONE*tam,Rect2(paso*48,fila*48,48,48),tinte)

# Un jefe llena su huella de 2 × radio + 1 casillas, como en la web. Un semijefe (1,5) mide 1,5 veces lo que un personaje.
func enemigo(t,p):
 if not arte.has(t.tipo):
  figura("cuerpo-humano/cuerpo",p,0,1,T*(2*t.radio+1),Color("ff9180"))
  return
 var lado=arte[t.tipo].get_width()/3
 var tam=T*(2*t.radio+1) if t.radio>=1 else 68.*(2*t.radio+1)
 # Vencido queda aplastado en el suelo, como en la web.
 if t.get("caido"):
  escenario.sprite(arte[t.tipo],p,Vector2(tam,tam*.3),Rect2(0,0,lado,lado),Color(.75,.7,.75))
  return
 escenario.sprite(arte[t.tipo],p,Vector2.ONE*tam,Rect2(int(reloj*5)%3*lado,rumbos.get(t.id,0)*lado if t.tipo=="enemigo_1013" else 0,lado,lado))

func persona(p,fila,cuadro):
 for hoja in ["cuerpo-humano/cuerpo","pantalon-basico/pantalon","camisa-basica/camisa","botas-basicas/calzado","cara-basica/cara","pelo-corto/pelo"]:
  figura(hoja,p,fila,cuadro,68)

func representar():
 escenario.inicio(self)
 escenario.marcar(panel.celdas if panel.visible and panel.datos.tipo=="Pelea" and estado.get("pelea") else [],int(estado.cols))
 etiquetas.clear()
 for t in estado.actores:
  var p=posiciones.get(t.id,Vector2(t.x,t.y)*T)
  escenario.huella(sombra,p,.48 if t.tipo=="viruta" else .8*(1+2*t.get("radio",0)))
  if t.get("enEscena"):etiquetas.append([p,"▶ En escena"])
  if t.id=="tablon" and piezas.has("pt"):
   escenario.sprite(atlas,p-Vector2(12,6),Vector2(65,65),piezas.pt)
  if t.get("especial"):
   if not estado.get("pelea") and cercano(p):etiquetas.append([p,t.nombre])
   if t.clase=="object":
    escenario.sprite(radio_mundo if "radio" in t.nombre.to_lower() else arte.bolsa,p,Vector2(36,38))
    continue
  match t.tipo:
   "viruta":
    var delta=Vector2(t.x,t.y)*T-posiciones.get(t.id,Vector2(t.x,t.y)*T)
    var mira=pj_dir(p)
    if t.get("animo")=="huye":mira=[3,2,1,0][mira]
    if t.get("animo")=="descansa":
     figura("combate/enemigo_21_hoja",p,0,1,27)
     continue
    var fila=mira if delta.length()<1 else (1 if delta.x<0 else 2) if abs(delta.x)>abs(delta.y) else (3 if delta.y<0 else 0)
    var salto=abs(sin(reloj*5))*.14 if t.danza and not cine.reducir else 0.
    var paso=int(reloj*6)%3 if t.danza or delta.length()>1 else 1
    var b=escenario.sprite(arte["combate/enemigo_21_hoja"],p,Vector2(33,33),Rect2(paso*48,fila*48,48,48))
    b.position.y+=salto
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
    if t.get("clase")=="enemy" or t.tipo.begins_with("enemigo_"):enemigo(t,p)
    elif arte.has(t.tipo):escenario.sprite(arte[t.tipo],p,Vector2(68,68))
    elif t.get("aspecto","") in arte:figura(t.aspecto,p,rumbos.get(t.id,0),1,68)
    elif t.get("clase")=="npc":persona(p,0,1)
    else:escenario.sprite(arte.bolsa,p,Vector2(24,24))
 if cine.decorado.efecto.get("tipo")=="anda_a":
  var fx=cine.decorado.efecto
  var u=cine.decorado.avance
  var a=Vector2(fx.desde[0],fx.desde[1])
  var b=Vector2(fx.hasta[0],fx.hasta[1])
  var pos=visual+a.lerp(b,u)*T
  escenario.huella(sombra,pos,.48)
  figura("combate/enemigo_21_hoja",pos,2 if b.x>a.x else 1,int(u*11)%3,36)
 var pj=visual
 escenario.huella(sombra,pj,.92)
 var clave_actor=estado.get("aspecto",estado.nombre.to_lower()+"/cuerpo")
 var cuadro=1 if correr<=0 else [0,1,2,1][int(reloj*10)%4]
 if arte.has(clave_actor):figura(clave_actor,pj,estado.direccion,cuadro,68)
 else:persona(pj,estado.direccion,cuadro)

 escenario.fin()

func rotulo(h,s,x,y,n=16,color=Color.WHITE):
 h.draw_string(ThemeDB.fallback_font,Vector2(x,y),s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,color)

func dibujar_hud(h):
 if cine.ocupado:return
 if modo!="mapa":
  h.draw_rect(Rect2(0,0,1280,720),NOCHE)
  if pantalla:h.draw_texture(pantalla,Vector2.ZERO)
  if not pantalla:rotulo(h,"Abriendo la mesa…    F1 para volver",470,360)
  return
 if not estado.has("x"):
  rotulo(h,"ARIADNA     /     EL LOBBY",490,300,22,ORO)
  h.draw_multiline_string(ThemeDB.fallback_font,Vector2(160,350),"Regresa al Nivel 0 desde F2" if estado.has("fuera") else mensaje,HORIZONTAL_ALIGNMENT_CENTER,960,16,6)
  return
 for par in etiquetas:
  var pos=escenario.pantalla(par[0]/T)-Vector2(100,74)
  h.draw_string_outline(ThemeDB.fallback_font,pos,par[1],HORIZONTAL_ALIGNMENT_CENTER,200,14,4,NOCHE)
  h.draw_string(ThemeDB.fallback_font,pos,par[1],HORIZONTAL_ALIGNMENT_CENTER,200,14,ORO)
 if rendimiento:rotulo(h,"%d FPS  ·  %.1f MiB (Godot)"%[Engine.get_frames_per_second(),OS.get_static_memory_usage()/1048576.],22,245,16)
 h.draw_rect(Rect2(20,18,235,154),NOCHE)
 rotulo(h,"F6   ♪  %d%%    F7 −   F8 +"%(0 if audio.silencio else audio.volumen),30,164,14,ORO)
 rotulo(h,estado.nombre,38,46,20,ORO)
 for i in 3:
  var v=int(estado.cur[["pv","pma","pe"][i]])
  var m=int(estado.max[i])
  var y=66+i*25
  rotulo(h,["PV","PM","PE"][i],38,y+4,13)
  h.draw_rect(Rect2(68,y-6,100,9),Color("37303f"))
  h.draw_rect(Rect2(68,y-6,100*clampf(float(v)/max(1,m),0,1),9),[Color("e65c65"),Color("75c1fc"),Color("6bcd96")][i])
  rotulo(h,"%d / %d"%[v,m],178,y+4,13)
 h.draw_rect(Rect2(912,18,348,46),NOCHE)
 rotulo(h,"F2   Mesa      I   Mochila      C   Ficha",934,47,17,ORO)
 h.draw_rect(Rect2(495,18,290,46),NOCHE)
 rotulo(h,"NIVEL %s      ·      %d, %d"%[estado.nivel,estado.x,estado.y],511,47,15,ORO)
 if estado.get("pelea"):
  h.draw_rect(Rect2(20,180,260,36),NOCHE)
  rotulo(h,"P    Combate     ·     F2    Mesa",35,205,17,ORO)
  return
 if panel.visible:return
 if reloj<hasta:
  h.draw_rect(Rect2(281,84,718,64),NOCHE)
  h.draw_multiline_string(ThemeDB.fallback_font,Vector2(300,110),noticia,HORIZONTAL_ALIGNMENT_CENTER,680,16,2,ORO)
 if (not estado.get("acciones",[]).is_empty() or estado.get("puerta") or estado.get("npc")) and estado.opciones.is_empty():h.draw_rect(Rect2(540,402,210,34),NOCHE)
 if not estado.get("acciones",[]).is_empty():rotulo(h,"E    Examinar",575,425,17,ORO)
 elif estado.get("junto") and not estado.get("puerta"):rotulo(h,"J    Ver encargos",568,425,17,ORO)
 elif estado.get("puerta") and estado.opciones.is_empty():rotulo(h,"E    Cruzar puerta",565,425,17,ORO)
 elif estado.get("npc") and estado.opciones.is_empty():rotulo(h,"E    Hablar",585,425,17,ORO)
 if estado.opciones.is_empty() and not estado.fin:
  var rumbo=Vector2(estado.dx,estado.dy)
  if rumbo!=Vector2.ZERO:
   rumbo=proyectar(rumbo)
   var p=escenario.pantalla(visual/T)+rumbo*(74+4*sin(reloj*3))
   var n=rumbo.orthogonal()
   h.draw_colored_polygon(PackedVector2Array([p+rumbo*12,p-rumbo*5+n*8,p-rumbo*5-n*8]),ORO)
 # Sin misión en marcha basta una línea: el mapa queda libre.
 if estado.get("compartida"):
  h.draw_rect(Rect2(300,672,680,36),NOCHE)
  h.draw_string(ThemeDB.fallback_font,Vector2(300,696),mensaje if mensaje else "WASD   Caminar     J   Encargos     I   Mochila     C   Ficha     F2   Mesa",HORIZONTAL_ALIGNMENT_CENTER,680,15,ORO if mensaje else Color("cebfdc"))
  return
 h.draw_rect(Rect2(146,548,988,160),NOCHE)
 h.draw_rect(Rect2(146,548,988,2),ORO)
 rotulo(h,estado.titulo,170,580,19,ORO)
 h.draw_multiline_string(ThemeDB.fallback_font,Vector2(170,607),estado.linea,HORIZONTAL_ALIGNMENT_LEFT,938,16,2)
 if estado.opciones.is_empty():
  rotulo(h,mensaje if mensaje else "WASD   Caminar       I   Inventario       C   Ficha       F1   Regresar desde la mesa",170,679,15,Color("cebfdc"))
 for i in estado.opciones.size():
  var x=160+i*480
  h.draw_rect(Rect2(x,646,466,47),ORO if i==0 else Color("473654"))
  rotulo(h,("E   " if i==0 else "2   ")+estado.opciones[i],x+18,676,17,NOCHE if i==0 else Color.WHITE)

var luces_mundo={}
var relatos={}
var noticia=""
var hasta=0.0

func mundo_vivo(v):
 var m=v.get("mundo",{})
 audio.sucesos(m if modo=="mapa" else {})
 luces_mundo.clear()
 for evento in m.get("eventos",[]):
  for fx in evento.efectos:
   if fx.tipo=="luces":
    for c in fx.luces:luces_mundo[Vector2i(c[0],c[1])]=fx.parpadeo
 var r=v.get("relato")
 if r and not relatos.has(r.id):
  relatos[r.id]=true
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
