extends SceneTree
# Maneja el juego desde fuera para sacar fotos y medir movimientos, sin tocar su código. Se corre desde la raíz del repositorio:
#   godot --path godot -s ../arte3d/taller/rodaje.gd -- --fotos=<carpeta> "--ruta=listo:1;omite:1;zoom:7;foto:una" [opciones del juego: --mesa=… --como=… --modelo=… --borradores --2d]
# En una mesa con más gente o en pelea, mesa.mjs dirige a los demás.
# Órdenes, separadas por punto y coma:
#   espera:s · listo:1 (ya se ve el mapa) · omite:1 (salta la cinemática) · elige:n · anda:dx,dy,pasos · ve:quien (hasta quedar a su lado) · gira:dx,dy · hace:clip · npc:quien,clip
#   zoom:n · acerca:n,s · hud:0 · tecla:F10 · pide:pelea · boton:parte de su texto · cierra:1 · objetivo:quien · raton:quien,altura (mueve la ventana hasta que el puntero queda encima)
#   foto:nombre · serie:nombre,segundos,cada · traza:quien,segundos (qué movimiento lleva y a qué velocidad) · golpes:segundos (cada efecto de la pelea)
var l

func opcion(k,d=""):
 for a in OS.get_cmdline_user_args():
  if a.begins_with(k):return a.trim_prefix(k)
 return d

func _initialize():
 l=load("res://Lobby.tscn").instantiate()
 root.add_child(l)
 guion()

func espera(s):await create_timer(float(s)).timeout

func de(q):
 if l.gente.cuerpos.has(q):return l.gente.cuerpos[q]
 for n in l.gente.cuerpos.values():
  if n.visible and n.get_meta("nombre")==q:return n
 return null

func guarda(nombre,ancho=0):
 await RenderingServer.frame_post_draw
 var im=root.get_texture().get_image()
 if ancho:im.resize(ancho,ancho*im.get_height()/im.get_width(),Image.INTERPOLATE_BILINEAR)
 im.save_png(opcion("--fotos=",".").path_join(nombre+".png"))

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
   "omite":
    while l.cine.ocupado:
     l.cine.terminar()
     await process_frame
   "elige":l.elegir(int(v[0]))
   "anda":
    for i in int(v[2]):
     while l.esperando_paso:await process_frame
     l.caminar(int(v[0]),int(v[1]))
     await espera(.145)
   "ve":
    for i in 30:
     while l.esperando_paso:await process_frame
     var q=de(v[0])
     if q==null:break
     var d=l.posiciones[l.gente.cuerpos.find_key(q)]/l.T-l.confirmado/l.T
     if maxf(absf(d.x),absf(d.y))<1.5:break
     l.caminar(int(signf(roundf(d.x))),int(signf(roundf(d.y))))
     await espera(.145)
   "gira":de("yo").meta=atan2(float(v[0]),float(v[1]))
   "hace":de("yo").hacer(v[0])
   "npc":de(v[0]).hacer(v[1])
   "zoom":l.escenario.zoom=float(v[0])
   "acerca":create_tween().set_trans(Tween.TRANS_SINE).tween_property(l.escenario,"zoom",float(v[0]),float(v[1]))
   "hud":l.interfaz_hud.visible=v[0]=="1"
   "tecla":
    var e=InputEventKey.new()
    e.keycode=OS.find_keycode_from_string(v[0])
    e.pressed=true
    Input.parse_input_event(e)
   "pide":l.enviar({"op":"panel","accion":v[0]})
   "boton":
    var b=l.panel.find_children("*","Button",true,false).filter(func(x):return x.text.contains(v[0]))
    if b.is_empty():print("SIN BOTÓN ",v[0]," · hay ",l.panel.find_children("*","Button",true,false).map(func(x):return x.text))
    else:b[0].pressed.emit()
   "cierra":l.panel.hide()
   "objetivo":
    for x in l.golpes.luchadores.values():
     if x.name==v[0]:l.panel.objetivo=x.fid
   "raton":
    var q=de(v[0])
    var ahi=root.get_final_transform()*l.escenario.lente.unproject_position(q.position+q.basis.y*q.alto*float(v[1]))
    DisplayServer.window_set_position(DisplayServer.mouse_get_position()-Vector2i(ahi))
    for i in 4:await process_frame
   "foto":
    await guarda(v[0])
    print("FOTO ",v[0]," ",Engine.get_frames_per_second()," fps · en ",l.confirmado/l.T," · ",quienes())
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
