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
const T=48
const PASO=4.6          # casillas por segundo al andar
const CARRERA=7.2       # y con Mayús
var ws:=WebSocketPeer.new()
var puerto:=randi_range(32000,51000)
var clave:=Crypto.new().generate_random_bytes(24).hex_encode()
var proceso:=-1
var reloj:=0.0
var intento:=0.5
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
var andar=preload("res://Andar.gd").new(self)
var visual:=Vector2.ZERO        # dónde se ve a quien juega, en píxeles del mapa (T por casilla)
var confirmado:=Vector2.ZERO
var velocidad:=330.0
var mira:=Vector2.DOWN          # hacia dónde tiene la cara
var radio:=5.0
var total:=0.0
var desde_arriba:=false         # la vista de arriba, elegida con V
# El ratón gira la cámara al explorar. En las pruebas no se toca: sin_raton se pone antes de abrir la escena.
var sin_raton:=false
var suelto:=false               # Esc lo devuelve hasta el siguiente clic
var quieto_raton:=0.0           # desde cuándo no se mueve la cámara a mano
var mando:=Vector2.ZERO         # para manejarlo desde fuera (arte3d/taller/rodaje.gd): hacia dónde anda en el mapa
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

func foto(nombre):
 if not captura or guardadas.has(nombre):return
 guardadas[nombre]=true
 await RenderingServer.frame_post_draw
 var img=get_viewport().get_texture().get_image()
 img.save_png(OS.get_environment("ARIADNA_FOTOS").path_join(nombre+".png"))

func puede_andar():
 return not (prueba or estado.get("pelea") or estado.get("caida") or panel.visible or cine.ocupado or entrada or not estado.opciones.is_empty())

# Hacia dónde pide ir, en el mapa. Las teclas van con la cámara: W es lo que se tiene delante.
func rumbo():
 if not puede_andar():return Vector2.ZERO
 if mando!=Vector2.ZERO:return mando
 var x=int(Input.is_key_pressed(KEY_D))-int(Input.is_key_pressed(KEY_A))
 var y=int(Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP))-int(Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN))
 return (escenario.lente.derecha()*x+escenario.lente.frente()*y).limit_length()

# Al explorar, ratón y flechas giran la cámara. Andando de lado se acomoda sola, si nadie la está moviendo.
func girar_camara(dt,d):
 if desde_arriba or estado.get("pelea") or cine.ocupado or panel.visible:return
 var x=int(Input.is_key_pressed(KEY_RIGHT))-int(Input.is_key_pressed(KEY_LEFT)) if not prueba else 0
 if x:
  escenario.lente.girar(x*dt*2.1)
  quieto_raton=reloj
 elif d!=Vector2.ZERO and reloj-quieto_raton>1.5 and not cine.reducir:
  escenario.lente.girar(-sin(angle_difference(escenario.lente.giro,escenario.lente.hacia(d)))*dt*.9)

# El puntero se esconde solo mientras gira la cámara. Con una ventana abierta, en la vista de arriba o tras Esc vuelve a ser un puntero.
func atender_raton():
 if sin_raton or prueba or captura:return
 var toma=estado.has("x") and get_window().has_focus() and not (suelto or entrada or panel.visible or cine.ocupado or desde_arriba or estado.get("pelea") or not estado.opciones.is_empty())
 var modo=Input.MOUSE_MODE_CAPTURED if toma else Input.MOUSE_MODE_VISIBLE
 if Input.mouse_mode!=modo:Input.mouse_mode=modo

# A dónde se apunta: el puntero o, si está escondido, el centro de la pantalla.
func mirilla():
 return Vector2(640,330) if Input.mouse_mode==Input.MOUSE_MODE_CAPTURED else get_viewport().get_mouse_position()

# Lo que acorta cada paso el equipo que lleva puesto. Lo calcula el servidor.
func prisa():
 return 1.+float(estado.get("velocidad",0))/100.

var panel=preload("res://Panel.gd").new()
var golpes=preload("res://Golpes.gd").new()
var combate=preload("res://Combate.gd").new()
const NADA=[]
var gente=preload("res://Gente3D.gd").new(self)
var visita=preload("res://Visita.gd").new(self)
var platica:=0.0          # de 0 a 1: al hablar con alguien la cámara se acerca a los dos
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
 panel.pedido.connect(hacer)
 combate.j=self
 add_child(combate)
 # Cada jugada vuelve con la pelea entera, sin abrir ninguna ventana.
 combate.pedido.connect(func(b):
  b.op="panel"
  b.fondo=true
  enviar(b))
 add_child(cine)
 cine.instalar(audio,captura)
 panel.quieto=func():return cine.reducir
 combate.quieto=panel.quieto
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
 escenario.preparar(self,datos)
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
  combate.recibir(d.pelea)
  # El registro o el reparto que se tenga abierto se pone al día.
  if panel.visible and panel.datos.get("tipo") in ["Pelea","Botín"] and combate.f!=null:panel.mostrar(panel.datos.merged({"pelea":combate.f},true))
  if prueba_pelea:probar_pelea.call_deferred()
  if captura:verificar_turno()
  return
 if d.has("panel"):
  if d.panel is Dictionary and d.panel.get("regalo"):audio.sonar("objeto")
  if d.panel is Dictionary and d.panel.get("suena"):audio.sonar(d.panel.suena)
  if d.panel is Dictionary and d.panel.get("tipo") in ["Mochila","Ficha"]:
   estado.manos=preload("res://Objeto3D.gd").manos(d.panel)
  if d.panel is Dictionary and d.panel.get("tipo")=="Narrar":leida()
  # Terminó de crear su personaje.
  if d.panel==null and creando():cine.agregar([nacer(panel.datos.datos.name)])
  panel.mostrar(d.panel)
  return
 if d.has("error"):
  # Un rechazo del servidor es parte del juego («No llegas a ese objetivo»): se avisa en pantalla, no en la consola.
  avisar(d.error)
  combate.fallo()
  if panel.visible:panel.avisa(d.error)
 if d.has("web"):web=d.web
 if d.has("estado"):
  var v=d.estado
  if v.has("x"):
   # La Llegada de prueba manda solo lo que cambió del plano. Si parte de otro que aquí no se tiene, se pide entero.
   if not directo:
    plano=preload("res://Mesa.gd").unir_mapa(v.plano,plano)
    if plano==null:
     enviar({"op":"ver"})
     return
    v.plano=plano
   vestir(v)
   var nuevo=Vector2(v.x,v.y)*T
   var otro=escenario.construir(v.plano,nuevo/T,str(v.nivel)=="0")
   andar.gente(v.actores)
   # En pelea una jugada mueve varias casillas: se recorren. Fuera de ella, un salto así es una puerta o un agujero.
   if not estado.has("x") or otro or (confirmado.distance_to(nuevo)>T*12 if v.get("pelea") else andar.llega(v)):
    andar.poner(Vector2i(int(v.x),int(v.y)))
    visual=nuevo
    aviso_fin=0.
    posiciones.clear()
    rumbos.clear()
    mira=escenario.terreno.rumbo(int(v.x),int(v.y))
    escenario.lente.giro=escenario.lente.hacia(mira)
    escenario.lente.saltar()
    escenario.llegar(nuevo/T)
    audio.sonar("puerta")
   elif v.get("pelea"):
    if nuevo!=confirmado:
     velocidad=ritmo_de(nuevo-visual)
     audio.paso(escenario.terreno.suelo(int(v.x),int(v.y)))
    andar.poner(Vector2i(int(v.x),int(v.y)))
   lugar=nuevo
   confirmado=nuevo
   var r=v.get("rescate")
   if rescate_visto!=null and r and rescate_visto!=r.at:cine.agregar([despertar(r)])
   rescate_visto=r.at if r else 0
   if v.fin and not estado.get("fin",false) and not v.get("escenas",[]):audio.sonar("victoria")
   mensaje=v.aviso
  if v.get("pelea")!=estado.get("pelea"):
   if v.get("pelea"):
    # La que empieza estando ya en el nivel se ve desde su primer golpe. Lo que se tuviera abierto se cierra para verla.
    if estado.has("x"):golpes.estrena=v.pelea
    pelea_vista=-1
    if panel.visible and not creando():panel.cerrar()
   else:fin_de_pelea(v)
  var musica="batalla" if v.get("pelea") and v.get("fase","combat")=="combat" else "lobby"
  if audio.tema!=musica:audio.cambiar(musica)
  # Cada cambio de la pelea, o de su reparto, se pide entero: trae los golpes que faltan por ver.
  var viva=v.get("pelea") if v.get("pelea") else v.botin.id if v.get("botin") else null
  var su_rev=v.get("peleaRev") if v.get("pelea") else v.botin.rev if v.get("botin") else null
  if viva!=null and su_rev!=null and int(su_rev)!=pelea_vista:
   pelea_vista=int(su_rev)
   enviar({"op":"panel","accion":"pelea","fight":viva,"fondo":true})
  # Al cerrarla su DM, la ficha cuenta lo que se llevó.
  var cierre=v.get("cierre")
  if cierre_visto!=null and cierre and cierre.at!=cierre_visto:anunciar(cierre.texto,9.)
  if v.has("x"):cierre_visto=cierre.at if cierre else 0
  if v.has("turno"):del_dm(v,estado)
  # Pedir un ataque queda entre quien lo pide y su DM: se le dice cuando llega y cuando deja de estar pendiente.
  if estado.has("x") and v.has("x") and v.get("ataque",false)!=estado.get("ataque",false):
   if v.ataque:anunciar("Se lo pediste a tu DM. Nadie más lo sabe todavía.",6.)
   elif not v.get("pelea"):anunciar("Tu ataque ya no está pendiente.",5.)
  estado=v
  combate.remarcar()
  if v.get("compartida"):
   mundo_vivo(v)
   visita.recibir(v)
  if panel.visible:poner_al_dia(v)
  if v.get("creando") and not creando():enviar({"op":"panel","accion":"creacion"})

  if v.get("escenas",[]).size()>0:cine.agregar(v.escenas)
  if prueba and not cine.ocupado:
   if prueba_pelea:pass
   elif directo:prueba_mesa(v)
   else:avanzar_prueba(v)

# Una ventana abierta se repinta, o se cierra, cuando cambia lo que enseña.
func poner_al_dia(v):
 match panel.datos.get("tipo"):
  "Explorar":
   var quedan=cosas().filter(func(c):return panel.datos.cosas.any(func(o):return cual(o)==cual(c)))
   if quedan.is_empty():panel.cerrar()
   elif quedan!=panel.datos.cosas:explorar(quedan)
  "Encargos":
   if panel.datos.junto!=v.get("junto",false):panel.cerrar()
  "Relaciones":
   if v.has("conocidos") and v.conocidos!=panel.datos.get("firma"):enviar({"op":"panel","accion":"relaciones"})
  "Charla":
   # Quien se aleja ya no escucha. Y lo que se le puede pedir cambia con lo que pase entretanto.
   if v.get("compartida"):
    var quien=v.actores.filter(func(a):return a.id==panel.datos.get("token"))
    if quien.is_empty() or maxi(absi(int(quien[0].x)-int(v.x)),absi(int(quien[0].y)-int(v.y)))>1:panel.cerrar()
    elif v.get("trato")!=null and panel.datos.get("trato")!=null and v.trato!=panel.datos.trato and not panel.rodando():panel.mostrar(panel.datos.merged({"trato":v.trato},true))
  "Pelea":
   if not v.get("pelea"):panel.cerrar()
  "Botín":
   if not v.get("botin") and not v.get("pelea"):panel.cerrar()
  "Narrar":
   if panel.datos.marca!=v.turno.marca:enviar({"op":"panel","accion":"narrar"})
  "Dados":
   if panel.datos.pedidos!=v.dados and not panel.rodando():enviar({"op":"panel","accion":"dados"})
  "Ficha","Mochila":
   if v.has("ficha") and int(panel.datos.rev)!=v.ficha:enviar({"op":"panel","accion":panel.datos.tipo.to_lower()})
  "Creación":
   # Su DM también puede darla por terminada.
   if not v.get("creando"):panel.mostrar(null)
   elif int(panel.datos.rev)!=v.ficha and not panel.rodando():enviar({"op":"panel","accion":"creacion"})

func creando():return panel.visible and panel.datos.get("tipo")=="Creación"

# Quien acaba de crear su personaje abre los ojos.
func nacer(nombre):
 return {"id":"nacer","duracion":6.4,"pasos":[{"tipo":"fundido","t":0,"d":4.,"color":"05050b","desde":1.,"hasta":1.},{"tipo":"sonido","t":.15,"clave":"victoria"},
  {"tipo":"dice","t":.7,"d":4.4,"texto":"Te llamas %s. Lo que viene ahora todavía no está escrito."%nombre,"descifrar":false},{"tipo":"fundido","t":4.,"d":2.4,"color":"05050b","desde":1.,"hasta":0.}]}

# Avisa cuando el DM pide una tirada o contesta. Lo que contestó mientras no se estaba también cuenta.
var leido=-1
const LEIDO="user://leido.cfg"
func del_dm(v,antes):
 var guardado=ConfigFile.new()
 if leido<0:
  guardado.load(LEIDO)
  leido=int(guardado.get_value(mesa,v.nombre,v.turno.seq))
 var pedidos=antes.get("dados",[]).map(func(d):return d.id)
 if v.dados.any(func(d):return not d.id in pedidos):audio.sonar("aviso")
 if v.turno.dm and v.turno.seq>leido and antes.get("turno",{}).get("marca")!=v.turno.marca:
  audio.sonar("aviso")
  anunciar("Tu DM   ·   "+v.turno.dice,9.)

# Lo que aún espera al DM no cuenta como leído.
func leida():
 leido=maxi(leido,int(estado.turno.seq)-(0 if estado.turno.espera=="" else 1))
 if reloj<hasta and noticia.begins_with("Tu DM"):hasta=reloj
 var guardado=ConfigFile.new()
 guardado.load(LEIDO)
 guardado.set_value(mesa,estado.nombre,leido)
 guardado.save(LEIDO)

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

# El plano que ya se tiene en la Llegada de prueba.
var plano=null

# Con --mesa y --prueba: entra, se viste, da unos pasos y sale. Comprueba la vía directa sin Node local.
var inicio_mesa=Vector2.INF
func prueba_mesa(v):
 if not v.has("x") or inicio_mesa==Vector2(-9,-9):return
 if inicio_mesa==Vector2.INF:
  inicio_mesa=Vector2(v.x,v.y)
  print("Mesa directa ",v.nombre," ",v.x," ",v.y," actores ",v.actores.size()," plano ",v.plano.cols," × ",v.plano.rows)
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
 enviar({"op":"andar","rev":estado.rev,"desde":[estado.x,estado.y],"camino":[[d.x,d.y]]})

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

# Con --pelea: toca una casilla azul, ataca y espera a ver los golpes. Cada versión de la pelea que llega da un paso.
var probando=false
func probar_pelea():
 if probando or fase_pelea==3:return
 probando=true
 await paso_de_pelea()
 probando=false

func paso_de_pelea():
 var d=combate.f
 var yo=combate.yo
 # Tras el ataque da igual de quién sea el turno: pudo ser el último golpe de la pelea.
 if d==null or yo==null or fase_pelea<2 and d.turn!=yo.fid:return
 await get_tree().create_timer(.4).timeout
 if fase_pelea==0 and not combate.celdas.is_empty():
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
  for id in combate.celdas:
   var c=Vector2(id%col,int(id/col))
   var en=escenario.pantalla(c)
   # Que se pueda tocar: a la vista, sin un mando encima y sin nadie delante.
   if en.x<20 or en.x>940 or en.y<90 or en.y>530 or combate.tapado(en) or combate.apuntado(en)!=null:continue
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
  if casilla_pedida!=null:print("Clic en la casilla ",casilla_pedida," · Node la dejó en ",Vector2(estado.x,estado.y))
  fase_pelea=2
  var rival=null
  var habilidad=null
  for a in combate.habilidades():
   if habilidad==null and a.usable and not a.manual and not a.get("pide") and a.get("lado")!="yo":
    for x in d.fighters:
     if x.fid in a.get("targets",[]) and x.side!=yo.side and not x.dead:
      habilidad=a
      rival=x
  if rival==null or habilidad==null:
   push_error("Sin rival o sin habilidad para probar")
   get_tree().quit(1)
   return
  combate.elegida=int(habilidad.i)
  combate.objetivo=rival.fid
  combate.armar()
  await get_tree().create_timer(.5).timeout
  foto("Pelea objetivo")
  print("Ataque ",habilidad.name," contra ",rival.name)
  combate.usar(habilidad,rival.fid)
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
 if not directo and not entrada:puente()
 escenario.visible=estado.has("x")
 luz.visible=estado.has("x")
 if prueba and reloj>145:
  push_error("Tiempo agotado "+mensaje)
  get_tree().quit(1)
 atender_raton()
 if estado.has("x"):
  if estado.get("pelea"):visual=visual.move_toward(lugar,dt*velocidad)
  else:
   var d=rumbo()
   andar.mover(d,(CARRERA if Input.is_key_pressed(KEY_SHIFT) and not prueba else PASO)*prisa(),dt)
   visual=andar.donde()*T
   lugar=visual
   if andar.vel.length()>.4:mira=andar.vel.normalized()
   girar_camara(dt,d)
  mano=a_mano()
  radio=lerpf(radio,estado.alcance,1-exp(-8*dt))
  total=move_toward(total,1.0 if estado.get("total") else 0.0,dt*2.5)
  if cine.reducir or cine.ocupado or panel.visible or estado.get("pelea"):aviso_fin=0.
  enfocar(dt)
  escenario.avanzar(visual/T,dt)
  var foco=visita.foco()
  var brillo=visita.brillo
  # Lo que enseña una escena y con quien se habla también se ven bien.
  if escenario.lente.escena!=null:
   foco=visual/T+escenario.lente.escena.v
   brillo=escenario.lente.toma
  elif interlocutor()!=null:
   foco=interlocutor()/T
   brillo=platica
  escenario.iluminar(visual/T,radio,total,foco,brillo,cine.reducir,dt)
  var presentes={}
  var siguen={}
  for t in estado.actores:
   var pos=Vector2(t.x,t.y)*T
   var vieja=posiciones.get(t.id,pos)
   var tramo=pos-vieja
   # Las que van sueltas andan a su aire. La que acompaña a alguien, y todas en pelea, van al paso que traen.
   var suelta=t.tipo=="viruta" and t.clase=="enemy" and not estado.get("pelea")
   var lejos=90. if suelta else T*12.
   if tramo.length()>1 and tramo.length()<lejos:rumbos[t.id]=tramo.normalized()
   var va=pasos.get(t.id,[pos,64.,-9.])
   # Un NPC pasea si lo mueven de vez en cuando. Los jugadores, y todos en pelea, van al paso que traen.
   if va[0]!=pos:va=[pos,visita.PASO if t.get("sale") else ritmo_de(tramo,t.tipo!="jugador" and not estado.get("pelea") and reloj-va[2]>.6),reloj]
   siguen[t.id]=va
   var ritmo=RITMOS.get(t.get("animo"),64) if suelta else va[1]
   presentes[t.id]=vieja.move_toward(pos,dt*ritmo) if tramo.length()<lejos else pos
  posiciones=presentes
  pasos=siguen
  visita.avanzar()
  representar()
 else:gente.fin()
 interfaz_hud.queue_redraw()

# Dónde va la cámara en este cuadro.
func enfocar(dt):
 var lente=escenario.lente
 var otro=interlocutor()
 # Con el movimiento reducido no viaja: salta de un encuadre a otro.
 platica=move_toward(platica,1. if otro!=null else 0.,1. if cine.reducir else dt*2.2)
 if otro!=null:
  lente.charla=(otro-visual)/T
  # Las opciones de la Llegada tapan lo de abajo: se mira más bajo para que quede encima.
  lente.charla_alto=1.25 if panel.visible else .2 if tipo_de(estado.habla)=="caja" else .85
 if lente.escena!=null and not lente.escena.has("p"):lente.testigos=testigos()
 lente.junto=smoothstep(0.,1.,platica)
 visita.mirar(dt)
 lente.visita=visita.donde()
 lente.asomo=visita.u
 # El aviso de un acontecimiento la mueve un momento hacia un lado.
 if aviso_fin>reloj:
  lente.visita=aviso_rumbo*3.
  lente.asomo=.3*sin(PI*clampf((aviso_fin-reloj)/1.8,0.,1.))**2
 lente.panel=panel.tapa() if not cine.ocupado else 0.
 var tapan=combate.cubre()
 lente.cima=tapan[0]
 lente.bajo=tapan[1]
 lente.lado=tapan[2]
 lente.poner(estado.get("pelea")!=null or desde_arriba or lente.planta)
 lente.grupo=contendientes()
 if cine.reducir and lente.modo!=float(lente.arriba):lente.modo=float(lente.arriba)
 lente.seguir(escenario.punto(visual/T),gente.alto("yo"),mira,dt)

# Dónde está cada quien, en casillas.
func testigos():
 var r=[]
 for t in estado.actores:
  var p=posiciones.get(t.id,Vector2(t.x,t.y)*T)/T
  if t.tipo=="patrulla":
   for i in 3:r.append(p+puesto(Vector2i(int(t.x),int(t.y)),i))
  else:r.append(p)
 return r

# Los demás que pelean: dónde están desde quien juega, en casillas, y cuánto ocupan.
func contendientes():
 var r=[]
 if not estado.get("pelea") or str(estado.pelea)!=str(golpes.pelea):return r
 var ocupa={}
 for t in estado.actores:ocupa[t.id]=float(t.get("radio",0))
 for x in golpes.luchadores.values():
  var id=golpes.token_de(x.fid)
  if x.get("dead") or not ocupa.has(id) or not posiciones.has(id):continue
  var v=(posiciones[id]-visual)/T
  if v.length()<16.:r.append([v,ocupa[id]])
 return r

# Píxeles por segundo para cubrir un trecho. Como en la web, uno largo no se hace eterno.
func ritmo_de(tramo,paseo=false):
 var n=tramo.length()/T
 # Explorando se aprieta un poco más: si no, quien lleva buenos tenis se vería cada vez más atrás de donde está.
 return 64. if paseo and n<1.9 else tramo.length()/clampf(n*(.15 if estado.get("pelea") else .12),.19,.9)

# Con quién se está hablando ahora mismo: en la ventana de charla o, en la Llegada, quien espera una respuesta.
func hablando():
 if panel.visible:return panel.datos.get("token") if panel.datos.get("tipo")=="Charla" else null
 return estado.get("habla") if not cine.ocupado else null
func habla_con(id):return hablando()==id

# Dónde está esa persona, o null si no se habla con nadie.
func interlocutor():return posiciones.get(hablando())

func tipo_de(id):
 for t in estado.actores:
  if t.id==id:return t.tipo
 return ""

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
 if e is InputEventMouseMotion:
  if Input.mouse_mode==Input.MOUSE_MODE_CAPTURED:
   escenario.lente.girar(e.screen_relative.x*.0026,e.screen_relative.y*.0021)
   quieto_raton=reloj
  return
 if e is InputEventKey and e.pressed and not e.echo and e.keycode==KEY_F3:rendimiento=not rendimiento
 if e is InputEventKey and e.pressed and not e.echo and e.keycode==KEY_F10:
  gente.cambiar()
  avisar("Personajes en 3D" if gente.activo else "Personajes en 2D",1.4)
  return
 if e is InputEventMouseButton and e.pressed and e.button_index in [4,5] and not panel.visible and not combate.tapado(e.position):
  escenario.lente.rueda(-1 if e.button_index==4 else 1)
  return
 if e is InputEventKey and e.pressed and e.keycode in [KEY_F6,KEY_F7,KEY_F8]:
  if e.keycode==KEY_F6:audio.silencio=not audio.silencio
  audio.ajustar(0 if e.keycode==KEY_F6 else -5 if e.keycode==KEY_F7 else 5)
  avisar("Sonido apagado" if audio.silencio else "Volumen   %d %%"%audio.volumen,1.4)
  audio.sonar("click")
  return
 # Hasta terminar el personaje no hay nada detrás a lo que volver.
 if creando():return
 if panel.visible and e is InputEventKey and e.pressed and e.keycode==KEY_F2:panel.cerrar()
 var tecla=e.keycode if e is InputEventKey and e.pressed and not e.echo else 0
 if panel.visible:
  if tecla==KEY_ESCAPE:panel.cerrar()
  elif VENTANAS.has(tecla) and not escribiendo():
   get_viewport().set_input_as_handled()
   ventana(tecla)
  return
 if e is InputEventKey and e.keycode==KEY_F2:
  if e.pressed and not e.echo:abrir_web()
  return
 if not estado.has("x"):
  if VENTANAS.has(tecla):ventana(tecla)
  elif e is InputEventMouseButton and e.pressed and e.button_index==1:pulsar_atajo(e.position)
  return
 # En pelea, el teclado y el ratón son del tablero (Combate.gd).
 if estado.get("pelea"):
  if tecla and combate.tecla_de(tecla,e.shift_pressed):get_viewport().set_input_as_handled()
  elif tecla in [KEY_LEFT,KEY_RIGHT]:escenario.lente.rodar(1 if tecla==KEY_LEFT else -1)
  elif VENTANAS.has(tecla):ventana(tecla)
  elif e is InputEventMouseButton and e.pressed and e.button_index==1 and not combate.tapado(e.position) and not pulsar_atajo(e.position):
   if prueba_pelea:print("Clic en pantalla ",e.position," → casilla ",combate.casilla(e.position))
   combate.tocar(e.position)
  return
 if true:
  if e is InputEventMouseButton and e.pressed and suelto:
   suelto=false
   return
  if e is InputEventKey and e.pressed and not e.echo:
   if e.keycode==KEY_ESCAPE:suelto=true
   if e.keycode==KEY_V and not estado.get("pelea"):desde_arriba=not desde_arriba
   if e.keycode in [KEY_LEFT,KEY_RIGHT] and escenario.lente.arriba:escenario.lente.rodar(1 if e.keycode==KEY_LEFT else -1)
   if VENTANAS.has(tecla):ventana(tecla)
   if tecla==KEY_E and estado.get("caida") and estado.get("compartida"):enviar({"op":"panel","accion":"caida"})
   elif tecla==KEY_E and mano!=null:usar(mano)
   elif tecla==KEY_TAB:
    # Sin esto, el mismo Tab pasaría ya al segundo botón de la ventana.
    get_viewport().set_input_as_handled()
    explorar(cosas())
   elif tecla in [KEY_E,KEY_1,KEY_ENTER]:elegir(0)
   elif tecla==KEY_2:elegir(1)
  if e is InputEventMouseButton and e.pressed and e.button_index==1:
   if e.position.y>645 and e.position.x>=160 and e.position.x<1120: elegir(int((e.position.x-160)/480))
   pulsar_atajo(e.position)
  return

func pulsar_atajo(p):
 for z in zonas:
  if z[0].has_point(p):
   if z[1]=="F2":abrir_web()
   else:ventana(OS.find_keycode_from_string(z[1]))
   return true
 return false

# Cada ventana con su tecla. La misma tecla la cierra, y con una abierta se pasa a otra sin volver al juego.
const VENTANAS={KEY_C:["ficha","Ficha"],KEY_I:["mochila","Mochila"],KEY_P:["pelea","Pelea"],KEY_J:["encargos","Encargos"],KEY_T:["narrar","Narrar"],KEY_R:["dados","Dados"],KEY_N:["relaciones","Relaciones"]}
func ventana(k):
 var v=VENTANAS.get(k)
 # Mientras no se está en ningún nivel solo se puede mirar lo propio.
 if v==null or not (estado.has("x") or estado.has("fuera") and k in [KEY_C,KEY_I]):return
 # La P enseña el registro de la pelea o, cuando ya terminó, el reparto de su botín.
 if k==KEY_P:
  if panel.visible and panel.datos.get("tipo") in ["Pelea","Botín"]:panel.cerrar()
  elif combate.f!=null and (estado.get("pelea") or estado.get("botin")):abrir_pelea("Botín" if estado.get("botin") else "Pelea")
  return
 if panel.visible and panel.datos.get("tipo")==v[1]:
  panel.cerrar()
  return
 # La Llegada de prueba no tiene encargos, ni conocidos, ni un DM que conteste.
 if k in [KEY_J,KEY_T,KEY_R,KEY_N] and not estado.get("compartida"):return
 if k==KEY_J:
  if not estado.get("pelea"):abrir_diario()
 else:enviar({"op":"panel","accion":v[0]})

func escribiendo():
 var foco=get_viewport().gui_get_focus_owner()
 return foco is TextEdit or foco is LineEdit

# Se pintan con lo que ya se tiene de la pelea (panel/Pelea.gd).
func abrir_pelea(tipo):
 audio.sonar("click")
 panel.mostrar({"tipo":tipo,"name":str(combate.f.name),"pelea":combate.f})

# Ya se vio cómo acabó: se vuelve a andar mientras se reparte el botín.
func soltar(ver):
 enviar({"op":"soltar","pelea":combate.f.id})
 if ver and not prueba and combate.f.get("loot"):abrir_pelea("Botín")

# Dejó de estar en una pelea sin que quede nada por repartir: huyó, o su DM la quitó.
var cierre_visto=null
func fin_de_pelea(v):
 if v.get("botin"):return
 if v.get("huyo"):avisar("Escapaste de la pelea.",5.)
 elif v.get("compartida") and (v.get("cierre")==null or v.cierre.at==cierre_visto):avisar("Tu DM canceló la pelea.",5.)

# Una intención que sale de la pantalla. Casi todas las atiende la mesa y contesta con una ventana.
func hacer(b):
 audio.sonar("click")
 match b.accion:
  "encargos":abrir_diario()
  "cruzar":
   if panel.visible:panel.cerrar()
   enviar({"op":"cruzar","x":b.x,"y":b.y,"rev":estado.rev})
  _:
   b.op="panel"
   enviar(b)

# Lo que hay a una casilla y lo que se puede hacer con ello (Tramites.gd). La Llegada de prueba solo sabe de puertas y de gente.
func cosas():
 if estado.has("cerca"):return estado.cerca
 if estado.get("puerta"):return [{"id":"","x":estado.puerta.x,"y":estado.puerta.y,"nombre":"Puerta","ops":[{"texto":"Cruzar puerta","accion":"cruzar","x":estado.puerta.x,"y":estado.puerta.y}]}]
 if estado.get("npc"):return [{"id":estado.npc,"x":estado.x,"y":estado.y,"nombre":"","ops":[{"texto":"Hablar","accion":"open","token":estado.npc}]}]
 return []

static func cual(c):return c.id if c.id else "%d,%d"%[c.x,c.y]

# A cuál iría la mano: la que se tiene más de frente. Cuesta un poco cambiar de una a otra para que no baile.
var mano=null
func a_mano():
 if estado.get("pelea") or estado.get("caida") or panel.visible or not estado.opciones.is_empty():return null
 var frente=mira if desde_arriba else escenario.lente.frente()
 var mejor=null
 var nota=INF
 for c in cosas():
  # Lo que no se hace sin querer no va con la E: sale en la lista de Tab.
  if c.get("aparte"):continue
  var v=(posiciones.get(c.id,Vector2(c.x,c.y)*T)-visual)/T
  var n=v.length()-1.5*v.normalized().dot(frente)+(9. if c.get("lado") else 0.)-(.3 if mano!=null and cual(mano)==cual(c) else 0.)
  if n<nota:
   nota=n
   mejor=c
 return mejor

func usar(c):
 if c.ops.size()==1 and not c.ops[0].get("pregunta"):hacer(c.ops[0].duplicate())
 else:explorar([c])

func explorar(lista):
 if lista.is_empty() or estado.get("pelea"):return
 audio.sonar("click")
 panel.mostrar({"tipo":"Explorar","name":lista[0].nombre if lista.size()==1 else "Aquí al lado","cosas":lista})
 foto("Opciones")

# Fila de una hoja 2D para quien mira hacia d: 0 de cara a la cámara, 1 a la izquierda, 2 a la derecha y 3 de espaldas.
func fila_de(d):
 var x=d.dot(escenario.lente.derecha())
 var y=d.dot(escenario.lente.frente())
 return (1 if x<0. else 2) if absf(x)>=absf(y) else (3 if y>0. else 0)

func pieza(k,p):
 if piezas.has(k):escenario.sprite(atlas,p,Vector2.ONE*T,piezas[k])

func figura(k,p,fila=0,paso=1,tam=64,tinte=Color.WHITE):
 if arte.has(k):return escenario.sprite(arte[k],p,Vector2.ONE*tam,Rect2(paso*48,fila*48,48,48),tinte)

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
 escenario.sprite(arte[t.tipo],p,Vector2.ONE*tam,Rect2(int(reloj*5)%3*lado,fila_de(rumbos.get(t.id,visual-p))*lado if t.tipo=="enemigo_1013" else 0,lado,lado))

# Hacia dónde mira un trasto que se abre: a la sala, con la espalda en la pared. Las gachas de la plaza, unas a otras.
func frente_de(t,p,k):
 if t.tipo.begins_with("gacha"):
  var medio=0.
  var n=0
  for o in estado.actores:
   if o.tipo.begins_with("gacha"):
    medio+=o.x
    n+=1
  medio-=t.x*n
  if absf(medio)>.5*n:return PI*.5*signf(medio)
 return escenario.piezas.giro(escenario.piezas.cara(Vector2i(int(t.x),int(t.y)),k))

# Los tres de la patrulla no caben hombro con hombro en un pasillo: el hada y el neko van en las casillas libres de al lado.
var puestos={}
func puesto(c,i):
 if not puestos.has(c):
  var yo=(visual/T-Vector2(c)).normalized()
  var nota=func(d):
   var k=yo.dot(Vector2(d).normalized())
   return absf(k)+(1. if k>.6 else 0.)
  var lados=escenario.terreno.LADOS.filter(func(d):return escenario.terreno.libre(c+d))
  lados.sort_custom(func(a,b):return nota.call(a)<nota.call(b))
  puestos[c]=[Vector2.ZERO,Vector2(lados[1 if lados.size()>1 else 0])*.8 if lados else Vector2.ZERO,Vector2(lados[0])*.9 if lados else Vector2.ZERO]
 return puestos[c][i]

# Quien se cruza entre la cámara y quien juega se vuelve medio transparente. Con quien se habla, nunca.
var velos={}
func velo(id,p):
 var lente=escenario.lente
 var desde=Vector2(lente.position.x,lente.position.z)
 var va=visual/T-desde
 var q=p/T-desde
 var largo=maxf(.1,va.length())
 var u=q.dot(va)/(largo*largo)
 var tapa=lente.modo<.5 and u>0. and u<1.-.4/largo and absf(q.cross(va))/largo<.35+.35*u and not habla_con(id)
 velos[id]=move_toward(velos.get(id,0.),.75 if tapa else 0.,get_process_delta_time()*4.)
 return velos[id]

# Sin aspecto propio se viste con lo básico, pieza sobre pieza.
func hojas_de(aspecto):
 return [aspecto] if arte.has(aspecto) else ["cuerpo-humano/cuerpo","pantalon-basico/pantalon","camisa-basica/camisa","botas-basicas/calzado","cara-basica/cara","pelo-corto/pelo"]
func persona(p,fila,cuadro):
 for hoja in hojas_de(""):figura(hoja,p,fila,cuadro,68)

func representar():
 escenario.inicio(get_process_delta_time())
 escenario.marcar(combate.marcas if combate.visible else NADA)
 etiquetas.clear()
 gestos.clear()
 var raton=mirilla()
 # A quién iría la mano se ve antes de pulsar la tecla.
 var elegida=mano.id if mano!=null and mano.id else "-"
 for t in estado.actores:
  var p=posiciones.get(t.id,Vector2(t.x,t.y)*T)
  escenario.efecto={}
  var quien=t.tipo if t.get("clase")=="npc" else str(t.get("nombre","")) if t.tipo=="jugador" else ""
  # El modelo 3D ya da su propia sombra.
  if not gente.tiene(quien):escenario.huella(sombra,p,.48 if t.tipo=="viruta" else .8*(1+2*t.get("radio",0)))
  var ajuste=golpes.ajuste(t.id)
  ajuste.viste=t.get("viste")
  var suelo=golpes.en_suelo(t.id,t.get("caido",false))
  # Contorno dorado bajo el cursor: con quién se puede hablar o qué se puede abrir.
  if not estado.get("pelea") and t.get("clase","") in ["npc","player","object"] and p.distance_to(visual)<T*7. and escenario.a_la_vista(p/T) and Geometry2D.get_closest_point_to_segment(raton,escenario.pantalla(p/T,.35),sobre(t.id,p,25)).distance_to(raton)<27:
   ajuste.contorno=.9
  if elegida==t.id:ajuste.contorno=.9
  if t.get("clase","") in ["npc","player"]:ajuste.velo=velo(t.id,p)
  p+=ajuste.empuje
  escenario.efecto=ajuste
  if t.get("enEscena"):etiquetas.append([p,"▶ En escena"])
  if t.id=="tablon":
   # Detrás de quien lo atiende.
   var d=escenario.terreno.despeje(int(t.x),int(t.y))
   escenario.suelta("tablon",p-d*T*.62,escenario.piezas.giro(d))
  if t.get("especial"):
   if not estado.get("pelea") and cercano(p) and not habla_con(t.id):etiquetas.append([p,t.nombre,t.id])
   if t.clase=="object":
    var trasto="radio" if "radio" in t.nombre.to_lower() else "mochila" if "mochila" in t.nombre.to_lower() else ""
    if not (trasto and escenario.suelta(trasto,p,escenario.piezas.azar(Vector2i(int(t.x),int(t.y)))*TAU)):escenario.sprite(radio_mundo if trasto=="radio" else arte.bolsa,p,Vector2(36,38))
    continue
  if gente.tiene(quien):
   var falta=Vector2(t.x,t.y)*T-posiciones.get(t.id,p)
   var anda=falta.length()>1
   var hablan=habla_con(t.id)
   # Quien atiende un puesto mira hacia donde hay sitio, y a quien juega si se le acerca o si vino a verlo.
   var frente=escenario.terreno.despeje(int(t.x),int(t.y)) if t.get("clase")=="npc" and not estado.get("pelea") else Vector2.ZERO
   if frente!=Vector2.ZERO and p.distance_to(visual)<T*(9. if visita.vistos.has(t.id) else 3.2) and p!=visual:frente=visual-p
   if gente.poner(t.id,quien,p,falta if anda else visual-p if hablan else frente,anda,"reposo" if estado.get("pelea") else "pose",ajuste,suelo):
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
    if arte.has(hoja_t):figura(hoja_t,p,fila_de(rumbos.get(t.id,Vector2.DOWN)),paso,68)
    else:persona(p,fila_de(rumbos.get(t.id,Vector2.DOWN)),paso)
    if t.get("nombre") and p.distance_to(visual)<T*3.5:etiquetas.append([p,t.nombre])
   "caja","archivo","maquina","gacha0","gacha1","gacha2","gacha3","gacha4":
    if not (t.has("cartonAbierto") and gente.activo and escenario.caja_carton(p,t.cartonAbierto)):
     # El que se abre lleva un cajón salido o la luz roja: así se distingue de los que son decorado.
     var modelo={"archivo":"archivero-2","maquina":"maquina-2"}.get(t.tipo,t.tipo.replace("gacha","gacha-"))
     if not escenario.suelta(modelo,p,frente_de(t,p,"A" if t.tipo=="archivo" else "M")):pieza(t.tipo,p)
    # Si ya se le ofrece con la E, su nombre sobra.
    if not estado.get("pelea") and not t.get("especial") and elegida!=t.id and cercano(p):
     etiquetas.append([p,{"caja":"Caja","archivo":"Archivo","maquina":"Máquina"}.get(t.tipo,"Gacha")])
   "patrulla":
    for i in 3:
     figura(["combate/raza_13","combate/raza_24","combate/raza_01"][i],p+puesto(Vector2i(int(t.x),int(t.y)),i)*T,0,1,[82,44,66][i]).position.y+=.75+.1*sin(reloj*3) if i==1 else 0.
   _:
    if t.get("clase")=="enemy" or t.tipo.begins_with("enemigo_"):enemigo(t,p,suelo)
    elif arte.has(t.tipo):escenario.sprite(arte[t.tipo],p,Vector2(68,68))
    elif t.get("aspecto","") in arte:figura(t.aspecto,p,fila_de(rumbos.get(t.id,visual-p)),1,68)
    elif t.get("clase")=="npc":
     if arte.has("defecto"):figura("defecto",p,fila_de(rumbos.get(t.id,visual-p)),1,68)
     else:persona(p,0,1)
    else:escenario.sprite(arte.bolsa,p,Vector2(24,24))
 if cine.decorado.efecto.get("tipo")=="anda_a":
  var fx=cine.decorado.efecto
  var u=cine.decorado.avance
  var a=Vector2(fx.desde[0],fx.desde[1])
  var b=Vector2(fx.hasta[0],fx.hasta[1])
  var pos=visual+a.lerp(b,u)*T
  escenario.huella(sombra,pos,.48)
  figura("combate/enemigo_21_hoja",pos,fila_de((b-a).normalized()),int(u*11)%3,36)
 escenario.efecto={}
 var pj=visual
 var mi_modelo=mi_nombre()
 if not gente.tiene(mi_modelo):escenario.huella(sombra,pj,.92)
 var propio=golpes.ajuste("yo")
 propio.viste=estado.get("viste")
 pj+=propio.empuje
 escenario.efecto=propio
 # En pelea lo mueve Node: camina hacia la casilla que le confirmaron.
 var llevado=lugar-visual
 var anda_pj=llevado.length()>1 or andar.vel.length()>.25
 if llevado.length()>1:mira=llevado.normalized()
 var otro=interlocutor()
 if otro!=null and otro!=pj:mira=(otro-pj).normalized()
 # En una escena se vuelve hacia lo que se enseña.
 var escena=escenario.lente.escena
 if escena!=null:mira=escena.v.normalized()
 if not gente.poner("yo",mi_modelo,pj,mira if anda_pj or otro!=null or escena!=null or visita.u>0. else Vector2.ZERO,anda_pj,"reposo",propio,golpes.en_suelo("yo",golpes.vencido("yo") or estado.get("caida")!=null or cine.actual.get("id")=="rescate" and cine.edad<6.2),atan2(mira.x,mira.y)):
  var clave_actor=estado.get("aspecto",estado.nombre.to_lower()+"/cuerpo")
  var cuadro=[0,1,2,1][int(reloj*10)%4] if anda_pj else 1
  if arte.has(clave_actor):figura(clave_actor,pj,fila_de(mira),cuadro,68)
  else:persona(pj,fila_de(mira),cuadro)
 escenario.efecto={}
 gente.fin()
 escenario.fin()

func mi_nombre():
 return modelo_propio if modelo_propio else str(estado.nombre)

# Dónde va un rótulo sobre alguien: encima de su cabeza si se ve en 3D, a la altura de siempre si es una figura 2D (alto, a 73,5 por metro).
func sobre(id,p,alto):
 var cabeza=gente.sobre(id)
 return cabeza if cabeza!=null else escenario.pantalla(p/T,alto/73.5)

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
 if x!=null and x.has("maxPe"):return [[golpes.vida(x),x.maxPv],[x.pma,x.maxPma],[x.pe,x.maxPe]]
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
  zonas=[]
  if panel.visible:return
  h.draw_multiline_string(Tema.texto(),Vector2(240,384),"Tu personaje está listo. En cuanto tu DM te ponga en un nivel, despertarás ahí." if estado.has("fuera") else mensaje,HORIZONTAL_ALIGNMENT_CENTER,800,17,6,Tema.MARFIL)
  if estado.has("fuera"):atajos_hud(h,[["C","Ficha"],["I","Mochila"]],640,488)
  # Tres puntos que laten mientras se abre la mesa.
  for i in 3:h.draw_circle(Vector2(626+i*14,430),3.5,Color(Tema.ORO,.35+.65*absf(sin(reloj*3-i*.6))))
  return
 for g in gestos:
  if not escenario.a_la_vista(g[0]/T):continue
  var punto=escenario.pantalla(g[0]/T,g[1])-Vector2(18,0)
  h.draw_string_outline(Tema.negrita(),punto,g[2],HORIZONTAL_ALIGNMENT_CENTER,36,16,4,Tema.NOCHE)
  h.draw_string(Tema.negrita(),punto,g[2],HORIZONTAL_ALIGNMENT_CENTER,36,16,g[3])
 for par in etiquetas:
  if not escenario.a_la_vista(par[0]/T):continue
  var pos=sobre(par[2] if par.size()>2 else "",par[0],68)-Vector2(100,6)
  h.draw_string_outline(Tema.negrita(),pos,par[1],HORIZONTAL_ALIGNMENT_CENTER,200,14,5,Color("100b18"))
  h.draw_string(Tema.negrita(),pos,par[1],HORIZONTAL_ALIGNMENT_CENTER,200,14,Tema.ORO)
 combate.dibujar(h)
 golpes.dibujar(h,Tema.negrita())
 var pelea=estado.get("pelea")
 var libre=pendientes(h,84. if pelea else 154.)
 if rendimiento:
  placa(h,Rect2(20,libre,270,30),Tema.NOCHE,Color(0,0,0,0),6)
  rotulo(h,"%d FPS   ·   %.1f MiB"%[Engine.get_frames_per_second(),OS.get_static_memory_usage()/1048576.],32,libre+20,14,Tema.ORO,Tema.cifras())
 # En pelea la ficha baja junto a las habilidades, y arriba van los turnos y de quién es el momento (Combate.gd).
 ficha_hud(h,Vector2(20,578) if pelea else Vector2(20,18),false)
 if pelea:
  # Con una ventana abierta la pelea no se ve: que no se le pase su turno.
  var recado=combate.recado() if panel.visible else ""
  if recado:
   var w=Tema.negrita().get_string_size(recado,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+44
   placa(h,Rect2(20,18,w,40),Color(Tema.NOCHE,.94),Color(Tema.ORO,.85 if cine.reducir else .5+.4*absf(sin(reloj*2.6))),20)
   rotulo(h,recado,42,44,16,Tema.ORO,Tema.negrita())
 var lista=[["I","Mochila"],["C","Ficha"],["F2","Mesa web"]]
 if estado.get("compartida"):lista=[["T","Narrar"],["J","Encargos"],["N","Gente"],["I","Mochila"],["C","Ficha"],["F2","Web"]]
 if pelea:lista=[["P","Registro"]]+([["T","Narrar"]] if estado.get("compartida") else [])+[["I","Mochila"],["C","Ficha"]]
 var largo=Tema.atajos(h,Vector2.ZERO,lista,13,true)+28
 if not pelea:
  var nivel="NIVEL %s    ·    %d, %d"%[estado.nivel,estado.x,estado.y]
  var ancho_nivel=Tema.cifras().get_string_size(nivel,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+40
  # Va en el centro, salvo que los atajos de la derecha lleguen hasta ahí.
  var centro=640. if panel.visible else minf(640,1260-largo-12-ancho_nivel/2)
  placa(h,Rect2(centro-ancho_nivel/2,18,ancho_nivel,38),Color(Tema.NOCHE,.88),Color(Tema.BORDE,.45),19)
  rotulo(h,nivel,centro-ancho_nivel/2+20,43,15,Tema.ORO,Tema.cifras())
 zonas=[]
 if not panel.visible:atajos_hud(h,lista,1260-largo/2,18)
 if reloj<aviso_hasta and aviso_texto:
  var a=clampf((aviso_hasta-reloj)*2.5,0,1)
  var w=Tema.texto().get_string_size(aviso_texto,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+48
  var y=132 if pelea and not panel.visible else 72 if estado.get("compartida") or not estado.opciones.is_empty() or panel.visible else 176
  placa(h,Rect2(640-w/2,y,w,40),Color(Color("3a1d26"),.94*a),Color(Tema.PELIGRO,.7*a),20)
  h.draw_string(Tema.texto(),Vector2(640-w/2,y+26),aviso_texto,HORIZONTAL_ALIGNMENT_CENTER,w,16,Color(Tema.MARFIL,a))
 if pelea or panel.visible:return
 if reloj<hasta:
  var a=clampf((hasta-reloj)*1.5,0,1)*clampf((reloj-desde)*4,0,1)
  placa(h,Rect2(281,124,718,64),Color(Tema.NOCHE,.94*a),Color(Tema.ORO,.6*a))
  var cabe=Tema.texto().get_string_size(noticia,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x<680
  h.draw_multiline_string(Tema.texto(),Vector2(300,162 if cabe else 150),noticia,HORIZONTAL_ALIGNMENT_CENTER,680,16,2,Color(Tema.ORO,a))
 var accion=[]
 if estado.get("caida"):accion=[["E","Muerte definitiva" if estado.caida.muerto else "Tirada de supervivencia"]]
 elif mano!=null:
  accion=[["E",mano.ops[0].texto if mano.ops.size()==1 else "Examinar "+mano.nombre]]
  if cosas().size()>1:accion.append(["Tab","+%d"%(cosas().size()-1)])
 if accion and visita.u<.5:
  var w=Tema.atajos(h,Vector2.ZERO,accion,15,true)+36
  var centro=sobre("yo",visual,86)+Vector2(0,-26+3*sin(reloj*3))
  placa(h,Rect2(centro.x-w/2,centro.y-20,w,38),Color(Tema.NOCHE,.92),Color(Tema.ORO,.55),19)
  Tema.atajos(h,Vector2(centro.x-w/2+18,centro.y+5),accion,15)
 if estado.opciones.is_empty() and not estado.fin:
  # Por dónde sigue la misión: una flecha en el suelo, a un paso de quien juega.
  var meta=Vector2(estado.dx,estado.dy).normalized()
  if meta!=Vector2.ZERO:
   var q=visual/T+meta*(1.15+.06*sin(reloj*3))
   var p=escenario.pantalla(q)
   var rumbo=(escenario.pantalla(q+meta*.2)-p).normalized()
   # Si queda detrás de la cámara, se señala abajo hacia qué lado volverse.
   if not escenario.a_la_vista(q) or p.y>650 or rumbo==Vector2.ZERO:
    rumbo=Vector2(meta.dot(escenario.lente.derecha()),-meta.dot(escenario.lente.frente())).normalized()
    p=Vector2(640,600)+rumbo*Vector2(180,36)
   var n=rumbo.orthogonal()
   h.draw_colored_polygon(PackedVector2Array([p+rumbo*23,p-rumbo*10+n*15,p-rumbo*10-n*15]),Color("100b18"))
   h.draw_colored_polygon(PackedVector2Array([p+rumbo*18,p-rumbo*7+n*11.5,p-rumbo*7-n*11.5]),Tema.ORO)
 # Mientras se anda, la misión va arriba y abajo basta una línea: así se ve por dónde se pisa.
 if estado.opciones.is_empty():
  if not estado.get("compartida"):
   var alto=Tema.texto().get_multiline_string_size(estado.linea,HORIZONTAL_ALIGNMENT_LEFT,524,16).y
   placa(h,Rect2(360,66,560,48+alto),Color(Tema.NOCHE,.88),Color(Tema.BORDE,.6),12)
   h.draw_string(Tema.titulo(),Vector2(378,94),estado.titulo,HORIZONTAL_ALIGNMENT_LEFT,524,18,Tema.ORO)
   h.draw_multiline_string(Tema.texto(),Vector2(378,118),estado.linea,HORIZONTAL_ALIGNMENT_LEFT,524,16,-1,Tema.MARFIL)
  if mensaje:
   var w=Tema.texto().get_string_size(mensaje,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+48
   placa(h,Rect2(640-w/2,666,w,36),Color(Tema.NOCHE,.9),Color(Tema.PELIGRO,.5),18)
   rotulo(h,mensaje,640-w/2+24,690,15,Tema.PELIGRO)
  else:
   var ayuda=teclas()
   var w=Tema.atajos(h,Vector2.ZERO,ayuda,13,true)
   placa(h,Rect2(640-w/2-18,668,w+36,38),Color(Tema.NOCHE,.82),Color(Tema.BORDE,.35),19)
   Tema.atajos(h,Vector2(640-w/2,694),ayuda,13)
  return
 var caja=Rect2(146,540,988,166)
 placa(h,caja,Color(Tema.NOCHE,.95),Color(Tema.BORDE,.8),12)
 h.draw_rect(Rect2(caja.position+Vector2(22,0),Vector2(caja.size.x-44,2)),Tema.ORO)
 h.draw_string(Tema.titulo(),Vector2(172,576),estado.titulo,HORIZONTAL_ALIGNMENT_LEFT,-1,21,Tema.ORO)
 h.draw_multiline_string(Tema.texto(),Vector2(172,604),estado.linea,HORIZONTAL_ALIGNMENT_LEFT,936,17,2,Tema.MARFIL)
 for i in estado.opciones.size():
  var x=160+i*480
  var r=Rect2(x,644,466,48)
  var sobre=r.has_point(get_viewport().get_mouse_position())
  placa(h,r,Tema.ORO if i==0 else (Color("4a3858") if sobre else Color("33283f")),Color(Tema.ORO,.9 if sobre else .35),9)
  Tema.tecla(h,Vector2(x+16,674),"E" if i==0 else "2",14)
  rotulo(h,estado.opciones[i],x+52,675,17,Color("1a1226") if i==0 else Tema.MARFIL,Tema.negrita())

# Dónde quedó cada atajo, para quien usa el ratón.
var zonas=[]
func atajos_hud(h,lista,centro,y):
 var largo=Tema.atajos(h,Vector2.ZERO,lista,13,true)
 placa(h,Rect2(centro-largo/2-14,y,largo+28,38),Color(Tema.NOCHE,.88),Color(Tema.BORDE,.45),19)
 var x=centro-largo/2
 for par in lista:
  var w=Tema.atajos(h,Vector2(x,y+25),[par],13)
  zonas.append([Rect2(x-8,y,w+16,38),par[0]])
  x+=w+20

# Lo que espera una respuesta, con la tecla que lo abre. Devuelve hasta dónde llega.
func pendientes(h,y):
 var r=[]
 var dados=estado.get("dados",[])
 if dados.size():r.append(["R","Tu DM te pide "+dados[0].expr+("  ·  "+dados[0].label if dados[0].label else "")+("   +%d"%(dados.size()-1) if dados.size()>1 else ""),true])
 var t=estado.get("turno",{})
 match t.get("espera",""):
  "tirar":r.append(["T","Lanza el D20 de tu acción",true])
  "dm":r.append(["T","Tu DM está viendo tu acción",false])
  _:
   if t.get("dm") and t.seq>leido:r.append(["T","Tu DM contestó",true])
 if estado.get("botin"):r.append(["P","Botín por repartir" if combate.f!=null and combate.f.get("loot") else "Falta que tu DM cierre la pelea",true])
 if estado.get("ataque"):r.append(["Tab","Tu DM está decidiendo tu ataque",false])
 if estado.get("fijo"):r.append(["","Tu DM detuvo el movimiento",false])
 for x in r:
  var s=x[1]
  while Tema.texto().get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x>380:s=s.left(-2).strip_edges().trim_suffix("…")+"…"
  # El texto empieza después de su tecla, que no siempre es de una letra.
  var tecla=maxf(22,Tema.cifras().get_string_size(x[0],HORIZONTAL_ALIGNMENT_LEFT,-1,13).x+12)+12 if x[0] else 2.
  var w=Tema.texto().get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+32+tecla
  var late=.45+.4*absf(sin(reloj*2.6)) if x[2] and not cine.reducir else .85 if x[2] else .3
  placa(h,Rect2(20,y,w,36),Color(Tema.NOCHE,.92),Color(Tema.ORO,late),18)
  if x[0]:Tema.tecla(h,Vector2(34,y+23),x[0],13)
  rotulo(h,s,34+tecla,y+23,15,Tema.ORO if x[2] else Tema.MARFIL)
  y+=44
 return y

func teclas():
 # Si al lado solo hay cosas que no van con la E, se recuerda dónde están.
 var al_lado=[["Tab","Aquí al lado"]] if mano==null and not cosas().is_empty() else []
 if desde_arriba:return [["WASD","Caminar"],["← →","Girar"],["Rueda","Acercar"],["V","Vista en persona"]]+al_lado
 return [["WASD","Caminar"],["Mayús","Correr"],["Ratón","Mirar"],["V","Vista desde arriba"]]+([["Clic","Tomar el ratón"]] if suelto else [["Esc","Soltar el ratón"]])+al_lado

var aviso_fin=0.
var aviso_rumbo=Vector2.ZERO
var relatos={}
var noticia=""
var desde=0.0
var hasta=0.0

# Una noticia arriba, en el centro. Lo que no cabe en dos líneas se corta: entero está en su ventana.
func anunciar(texto,segundos=6.):
 noticia=texto if texto.length()<=165 else texto.left(160).strip_edges()+"…"
 desde=reloj
 hasta=reloj+segundos

func mundo_vivo(v):
 var m=v.get("mundo",{})
 audio.sucesos(m)
 var fallan={}
 for evento in m.get("eventos",[]):
  for fx in evento.efectos:
   if fx.tipo=="luces":
    for c in fx.luces:fallan[Vector2i(int(c[0]),int(c[1]))]=true
 escenario.parpadean(fallan)
 var r=v.get("relato")
 if r and not relatos.has(r.id):
  relatos[r.id]=true
  # El relato llega sin coordenadas. Desplazamiento breve, sin mover al jugador.
  aviso_rumbo={"temblor":Vector2(.23,.32),"jefe":Vector2(.24,-.62),"apagon":Vector2(-.45,-.22)}.get(r.get("tipo",""),Vector2(.45,-.36))
  aviso_fin=reloj+1.8
  if relatos.size()>128:relatos.erase(relatos.keys()[0])
  anunciar(str(r.get("titulo",""))+"   ·   "+str(r.get("texto","")))
 for e in v.get("expediciones",{}).get("mias",[]):
  if not e.get("aviso"):continue
  var id="exp-%d-%d"%[e.id,e.aviso.n]
  if relatos.has(id):continue
  relatos[id]=true
  anunciar(e.aviso.titulo+"   ·   "+e.aviso.texto)

func abrir_diario():
 audio.sonar("click")
 panel.mostrar({"tipo":"Encargos","name":"Alianza","expediciones":estado.expediciones,"junto":estado.junto})
 if captura:
  await get_tree().create_timer(.65).timeout
  foto("Encargos")

func cercano(p):
 return p.distance_to(visual)<T*2.2 or p.distance_to(visual)<T*7. and escenario.a_la_vista(p/T) and escenario.pantalla(p/T,.35).distance_to(mirilla())<27


func verificar_turno():
 await get_tree().create_timer(.75).timeout
 if not combate.visible or guardadas.has("Turno"):return
 var col=int(estado.cols)
 for id in combate.celdas:
  var p=Vector2(id%col,int(id/col))
  if escenario.mapa(escenario.pantalla(p)).round()!=p:
   push_error("La selección no coincide con la casilla "+str(p))
   return
 print("Casillas proyectadas y verificadas: ",combate.celdas.size())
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
 var atento=fila_de(p-visual if animo=="huye" else visual-p)
 var fila=fila_de(delta) if anda else atento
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
   fila=atento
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
   if rumbos.has(t.id):fila=fila_de(rumbos[t.id])
   salto=.13*absf(sin(fase*6))
 if t.danza:salto=.14*absf(sin(fase*5))
 if cine.reducir:salto=0.
 var paso=int(fase*velocidad)%3 if anda or t.danza else 1
 var hoja=arte.get("combate/enemigo_21_%s_hoja"%t.get("color",""),arte["combate/enemigo_21_hoja"])
 var b=escenario.sprite(hoja,p,tam,Rect2(paso*48,fila*48,48,48))
 b.position.y+=salto
 if GESTOS.has(animo) and not estado.get("pelea"):
  var marca=GESTOS[animo]
  gestos.append([p,tam.y/48.+salto,marca[0],marca[1]])
