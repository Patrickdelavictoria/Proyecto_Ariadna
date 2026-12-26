extends SceneTree
# Maneja el juego desde fuera para sacar fotos y medir movimientos, sin tocar su código. Se corre desde la raíz del repositorio:
#   godot --path godot -s ../arte3d/taller/rodaje.gd -- --fotos=<carpeta> "--ruta=listo:1;omite:1;zoom:7;foto:una" [opciones del juego: --mesa=… --como=… --modelo=… --borradores --2d]
# En una mesa con más gente o en pelea, mesa.mjs dirige a los demás.
# Órdenes, separadas por punto y coma:
#   espera:s · mapa:1 (ya hay nivel) · listo:1 (y se puede andar) · omite:1 (salta la cinemática) · elige:n · hace:clip · npc:quien,clip
#   anda:dx,dy,casillas (en el mapa) · va:x,y (en línea recta hasta esa casilla) · ve:quien (hasta quedar a su lado) · corre:1 · gira:dx,dy
#   sigue:s (por donde manda la misión, hasta que haya algo que elegir o una escena) · mira:dx,dy (hacia dónde mira la cámara) · alza:grados · lejos:metros · arriba:1 (la vista de arriba) · zoom:n · acerca:n,s
#   hud:0 · tecla:F10 · pide:pelea · boton:parte de su texto, de su nombre o de su rótulo · escribe:texto · baja:píxeles · cierra:1 · objetivo:quien · raton:quien,altura (mueve la ventana hasta que el puntero queda encima)
#   foto:nombre · serie:nombre,segundos,cada · traza:quien,segundos (qué movimiento lleva y a qué velocidad) · golpes:segundos (cada efecto de la pelea)
#   mide:segundos (cuadros por segundo y en qué se va el tiempo) · haz:expresión (sobre el juego, por ejemplo haz:escenario.sol.hide())
var l

func opcion(k,d=""):
 for a in OS.get_cmdline_user_args():
  if a.begins_with(k):return a.trim_prefix(k)
 return d

func _initialize():
 l=load("res://Lobby.tscn").instantiate()
 l.sin_raton=true      # el puntero de quien está usando el equipo no se toca
 root.add_child(l)
 guion()

func espera(s):await create_timer(float(s)).timeout

func de(q):
 if l.gente.cuerpos.has(q):return l.gente.cuerpos[q]
 for n in l.gente.cuerpos.values():
  if n.visible and n.get_meta("nombre").to_lower()==q.to_lower():return n
 return null

func guarda(nombre,ancho=0):
 await RenderingServer.frame_post_draw
 var im=root.get_texture().get_image()
 if ancho:im.resize(ancho,ancho*im.get_height()/im.get_width(),Image.INTERPOLATE_BILINEAR)
 im.save_png(opcion("--fotos=",".").path_join(nombre+".png"))

# En línea recta hacia un punto del mapa, hasta estar a menos de «cerca». Se rinde si no avanza.
var prisa:=1.
func camina(meta:Callable,cerca):
 var fin=Time.get_ticks_msec()+15000
 while Time.get_ticks_msec()<fin:
  var d=meta.call()-l.visual/l.T
  if d.length()<=cerca:break
  l.mando=d.normalized()*prisa
  await process_frame
 l.mando=Vector2.ZERO
 while l.andar.vel!=Vector2.ZERO or l.andar.pedidos.size() or l.andar.pendientes.size():await process_frame

func quienes():return l.gente.cuerpos.values().filter(func(n):return n.visible).map(func(n):return n.get_meta("nombre")+":"+n.actual)

func guion():
 await process_frame
 l.cine.reducir="--reducir" in OS.get_cmdline_user_args()
 for orden in opcion("--ruta=").split(";",false):
  var k=orden.get_slice(":",0)
  var v=orden.trim_prefix(k+":").split(",")
  match k:
   "espera":await espera(v[0])
   "listo":
    while not l.estado.has("x") or l.cine.ocupado:await process_frame
   "mapa":
    while not l.estado.has("x"):await process_frame
   "omite":
    await process_frame
    while l.cine.ocupado:
     l.cine.terminar()
     await process_frame
   "elige":l.elegir(int(v[0]))
   "anda":
    var hasta=l.visual/l.T+Vector2(float(v[0]),float(v[1]))*float(v[2])
    await camina(func():return hasta,.1)
   "va":
    var hasta=Vector2(float(v[0]),float(v[1]))
    await camina(func():return hasta,.1)
   "ve":
    var q=de(v[0])
    if q==null:print("NO SE VE A ",v[0]," · hay ",quienes())
    else:await camina(func():return l.posiciones[l.gente.cuerpos.find_key(q)]/l.T,1.2)
   "sigue":
    var fin=Time.get_ticks_msec()+float(v[0])*1000
    while Time.get_ticks_msec()<fin and l.estado.opciones.is_empty() and not l.cine.ocupado:
     l.mando=(Vector2(l.estado.x+l.estado.dx,l.estado.y+l.estado.dy)-l.visual/l.T).limit_length()
     await process_frame
    l.mando=Vector2.ZERO
   "corre":prisa=1.565 if v[0]=="1" else 1.
   "gira":l.mira=Vector2(float(v[0]),float(v[1])).normalized()
   "mira":l.escenario.lente.giro=l.escenario.lente.hacia(Vector2(float(v[0]),float(v[1])))
   "alza":l.escenario.lente.alza=deg_to_rad(float(v[0]))
   "lejos":l.escenario.lente.lejos=float(v[0])
   "arriba":l.desde_arriba=v[0]=="1"
   "haz":
    var x=Expression.new()
    if x.parse(orden.trim_prefix("haz:"))!=OK:print("NO SE ENTIENDE ",orden," ",x.get_error_text())
    else:print("HAZ ",x.execute([],l))
   "mide":await mide(float(v[0])*1000)
   "hace":de("yo").hacer(v[0])
   "npc":de(v[0]).hacer(v[1])
   "zoom":l.escenario.lente.zoom=float(v[0])
   "acerca":create_tween().set_trans(Tween.TRANS_SINE).tween_property(l.escenario.lente,"zoom" if l.escenario.lente.arriba else "lejos",float(v[0]),float(v[1]))
   "hud":l.interfaz_hud.visible=v[0]=="1"
   "tecla":
    var e=InputEventKey.new()
    e.keycode=OS.find_keycode_from_string(v[0])
    e.pressed=true
    Input.parse_input_event(e)
   "pide":l.enviar({"op":"panel","accion":v[0]})
   "boton":
    var todos=(l.panel.botones() if l.panel.visible else [])+l.combate.botones()
    var b=todos.filter(func(x):return x.text.contains(v[0]) or str(x.name).contains(v[0]) or x.tooltip_text.contains(v[0]))
    if b.is_empty():print("SIN BOTÓN ",v[0]," · hay ",todos.map(func(x):return x.text if x.text else str(x.name)))
    else:b[0].pressed.emit()
   "cierra":l.panel.hide()
   "escribe":
    var campos=l.panel.find_children("*","TextEdit",true,false)+l.panel.find_children("*","LineEdit",true,false)
    if campos.is_empty():print("SIN DÓNDE ESCRIBIR")
    else:
     campos[0].text=orden.trim_prefix("escribe:")
     campos[0].emit_signal("text_changed") if campos[0] is TextEdit else campos[0].emit_signal("text_changed",campos[0].text)
   "baja":l.panel.rollo.scroll_vertical=int(v[0])
   "objetivo":
    for x in l.golpes.luchadores.values():
     if x.name==v[0]:l.combate.objetivo=x.fid
    l.combate.armar()
   "clic":
    # Un clic de verdad en una casilla (x,y) o sobre alguien de la pelea, por su nombre.
    var en=donde(l,v)
    if en==null:print("SIN DÓNDE TOCAR ",v)
    else:
     var e=InputEventMouseButton.new()
     e.button_index=MOUSE_BUTTON_LEFT
     e.pressed=true
     e.position=root.get_final_transform()*en
     Input.parse_input_event(e)
     print("CLIC ",v," en ",en.round()," · tapado ",l.combate.tapado(en))
   "pelea":
    # Cómo está la pelea para quien juega.
    var f=l.combate.f
    if f==null:print("SIN PELEA · estado.pelea ",l.estado.get("pelea")," · botín ",l.estado.get("botin"))
    else:
     var yo=l.combate.yo
     print("PELEA ",f.id," rev ",f.rev," ",f.status," ",f.mode," ronda ",f.round," · turno de ",l.combate.luchador(f.turn).name if l.combate.luchador(f.turn) else f.turn," · pendiente ",f.get("pending")!=null," · yo en ",l.combate.sitio(yo)," PA ",yo.get("pa")," PM ",yo.get("pm")," · casillas ",l.combate.celdas.size()," · marcas ",l.combate.marcas.size()," · objetivo ",l.combate.luchador(l.combate.objetivo).name if l.combate.objetivo else "nadie")
     for x in f.fighters:print("   ",x.name," ",x.side," en ",l.combate.sitio(x)," PV ",x.pv,"/",x.maxPv," se ve ",l.golpes.vida(x)," ",x.st," ","caído" if x.dead else "")
   "puntero":
    # La ventana se mueve hasta dejar el puntero, que no se toca, sobre una casilla (x,y) o sobre alguien de la pelea.
    var en=donde(l,v)
    if en==null:print("SIN DÓNDE APUNTAR ",v)
    else:
     DisplayServer.window_set_position(DisplayServer.mouse_get_position()-Vector2i(root.get_final_transform()*en))
     for i in 4:await process_frame
   "raton":
    var q=de(v[0])
    var ahi=root.get_final_transform()*l.escenario.lente.unproject_position(q.position+q.basis.y*q.alto*float(v[1]))
    DisplayServer.window_set_position(DisplayServer.mouse_get_position()-Vector2i(ahi))
    for i in 4:await process_frame
   "foto":
    await guarda(v[0])
    print("FOTO ",v[0]," ",Engine.get_frames_per_second()," fps · en ",(l.visual/l.T).snappedf(.01)," casilla ",l.confirmado/l.T," · ",quienes())
   "serie":
    var fin=Time.get_ticks_msec()+float(v[1])*1000
    var n=0
    while Time.get_ticks_msec()<fin:
     await guarda("%s_%03d"%[v[0],n],960)
     n+=1
     await espera(v[2])
    print("SERIE ",v[0]," ",n," fotos")
   "traza":await traza(v[0],float(v[1])*1000)
   "golpes":await golpes(float(v[0])*1000)
   _:push_error("Orden desconocida "+k)
 quit(0)

# Dónde cae en la pantalla una casilla (x,y) o alguien de la pelea, por su nombre.
func donde(l,v):
 if v.size()>1:return l.escenario.pantalla(Vector2(float(v[0]),float(v[1])))
 for x in l.combate.f.fighters if l.combate.f!=null else []:
  var id=l.golpes.token_de(x.fid)
  if x.name==v[0] and l.golpes.lugar(id)!=null:return l.combate.cabeza(x,id,l.golpes.lugar(id),26)
 return null

func mide(ms):
 var n=0
 var peor=0.
 var antes=Time.get_ticks_usec()
 var empieza=antes
 var vista=root.get_viewport_rid()
 RenderingServer.viewport_set_measure_render_time(vista,true)
 var cpu=0.
 var gpu=0.
 var guion_ms=0.
 while Time.get_ticks_usec()-empieza<ms*1000.:
  await process_frame
  var t=Time.get_ticks_usec()
  peor=maxf(peor,t-antes)
  antes=t
  n+=1
  guion_ms+=Performance.get_monitor(Performance.TIME_PROCESS)*1000.
  cpu+=RenderingServer.viewport_get_measured_render_time_cpu(vista)+RenderingServer.get_frame_setup_time_cpu()
  gpu+=RenderingServer.viewport_get_measured_render_time_gpu(vista)
 print("MIDE %.0f fps · el cuadro más lento %.1f ms · código %.1f ms, dibujo %.1f, gráfica %.1f · %d dibujos · %d triángulos"%[n*1000./ms,peor/1000.,guion_ms/n,cpu/n,gpu/n,RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME),RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)])

# Un tirón se ve aquí como un cambio de movimiento que dura uno o dos cuadros.
func traza(quien,ms):
 var tramos=[]
 var antes=null
 var fin=Time.get_ticks_msec()+ms
 while Time.get_ticks_msec()<fin:
  await process_frame
  var q=de(quien)
  if q==null:continue
  var dt=root.get_process_delta_time()
  if tramos.is_empty() or tramos[-1][0]!=q.actual:tramos.append([q.actual,0,0.,0.])
  tramos[-1][1]+=1
  tramos[-1][2]+=dt
  if antes!=null:tramos[-1][3]=maxf(tramos[-1][3],q.position.distance_to(antes)/dt)
  antes=q.position
 for t in tramos:print("  %s · %d cuadros · %.2f s · hasta %.1f m/s"%t)

func golpes(ms):
 var visto=null
 var fin=Time.get_ticks_msec()+ms
 while Time.get_ticks_msec()<fin:
  await process_frame
  var a=l.golpes.actual
  if a==null or a==visto:continue
  visto=a
  print("  %s  %s → %s  quedan %d  %s"%[a.e.type,a.de,a.a,l.golpes.cola.size(),quienes()])
